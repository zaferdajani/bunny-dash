import AVFoundation
import Vision
import UIKit
import CoreImage
#if canImport(MediaPipeTasksVision)
import MediaPipeTasksVision
#endif

/// The scanner, done by the phone itself: Apple's camera (AVFoundation) and body tracking that runs on this phone.
/// Every camera frame is looked at here and thrown away. Only body-point numbers leave this file.
///
/// Body tracking has two engines:
/// 1. MediaPipe Pose Landmarker (Google, Apache-2.0), built into the app: 33 real points per person, the same
///    engine and the same points as the web game, so hands, feet and face are measured.
/// 2. Apple Vision as the stand-by if MediaPipe cannot start: 17 real points, the small ones (hands, feet, mouth)
///    worked out from the joints next to them.
final class PoseCamera: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    static let shared = PoseCamera()

    let session = AVCaptureSession()          // also feeds the live camera boxes (CamOverlay)
    private let queue = DispatchQueue(label: "bd.camera", qos: .userInitiated)
    private let output = AVCaptureVideoDataOutput()
    private var input: AVCaptureDeviceInput?
    private let request = VNDetectHumanBodyPoseRequest()
    // A real person detector (Apple's, on the Neural Engine) checks every body the pose model reports: the pose model's
    // own finder keys on face-like shapes, so it can latch onto a picture, a toy or a chair. Bodies that are not inside a
    // detected person are dropped; a person once confirmed is kept through short detector misses (about a second).
    private let people: VNDetectHumanRectanglesRequest = { let r = VNDetectHumanRectanglesRequest(); if #available(iOS 15.0, *) { r.upperBodyOnly = false }; return r }()
    private var personRects: [CGRect] = []          // top-left origin, normalised
    private var confirmed: [(x: Double, y: Double, t: Double)] = []
    private let ci = CIContext()
    private var orientTimer: Timer?
    private var orientation: AVCaptureVideoOrientation = .landscapeRight
    private var frameN = 0
    private var lrVotes = 0          // which side Vision calls "left" is checked against people facing the camera
    private var lrLocked = false
    private var lrSwap = false

    private var engineName = "apple-vision"
    private var times: [Int] = []
    #if canImport(MediaPipeTasksVision)
    private var mp: PoseLandmarker?
    private var mpKind = ""            // "lite" or "full"
    private var mpGPU = true
    private var mpFails = 0
    private var mpLastTs = 0
    private var mpTriedFull = false
    #endif

    var maxPeople = 4
    /// auto framing (the scan screen turns it on): zoom in from the widest picture until the players fill it well,
    /// always keeping a margin round everyone; zoom back out when someone gets near an edge. Games keep the zoom fixed.
    /// On the back cameras the phone's lens group is used, so zooming moves across ultra-wide, wide and telephoto.
    var autoZoom = false { didSet { if !autoZoom { frameT = 0 } } }
    private var frameT: CFTimeInterval = 0
    private var noOneSince: CFTimeInterval = 0
    private weak var device: AVCaptureDevice?
    var panelWanted = false                      // the phone's own camera picture (TV mode)
    var pagePreviewUntil: CFTimeInterval = 0     // the small aiming picture inside the game (phone-only mode)
    /// body points as JSON, on the camera queue: {"a":aspect,"ms":n,"P":[[x,y,v × 33], …]}
    var onPose: ((String) -> Void)?
    /// small pictures, on the camera queue: (picture with dots for the phone panel, 0 nobody / 1 partly / 2 whole body, JPEG for the game page)
    var onPicture: ((UIImage?, Int, String?) -> Void)?
    /// every look, on the camera queue: the bodies for the live boxes' body lines, and the picture's width / height
    var onBodies: (([[(Double, Double, Double)]], Double) -> Void)?
    /// the picture's turn, for the live boxes
    var onOrientation: ((AVCaptureVideoOrientation) -> Void)?

    // MARK: start / stop
    func start(want: String, done: @escaping (Bool, [String: Any]) -> Void) {
        AVCaptureDevice.requestAccess(for: .video) { ok in
            guard ok else { DispatchQueue.main.async { done(false, ["error": "camera not allowed"]) }; return }
            self.queue.async {
                let r = self.configure(want: want)
                if r.0 && !self.session.isRunning { self.session.startRunning() }
                Hub.audioOn()
                DispatchQueue.main.async {
                    if r.0 { self.watchOrientation() }
                    done(r.0, r.1)
                }
            }
        }
    }
    func stop() {
        orientTimer?.invalidate(); orientTimer = nil
        queue.async { if self.session.isRunning { self.session.stopRunning() } }
    }

    private func configure(want: String) -> (Bool, [String: Any]) {
        let front = want == "front"
        // back: the phone's lens group first (it switches lenses by itself as the zoom changes), then single lenses
        let types: [AVCaptureDevice.DeviceType] = front ? [.builtInTrueDepthCamera, .builtInWideAngleCamera]
            : [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera, .builtInUltraWideCamera, .builtInWideAngleCamera]
        let found = AVCaptureDevice.DiscoverySession(deviceTypes: types, mediaType: .video, position: front ? .front : .back).devices
        var picked: AVCaptureDevice?
        for t in types { if let d = found.first(where: { $0.deviceType == t }) { picked = d; break } }
        guard let device = picked ?? AVCaptureDevice.default(for: .video) else { return (false, ["error": "no camera"]) }
        guard let inp = try? AVCaptureDeviceInput(device: device) else { return (false, ["error": "camera busy"]) }

        // front camera on phones that have Center Stage: let it keep the players framed by itself
        if front, #available(iOS 14.5, *), device.formats.contains(where: { $0.isCenterStageSupported }) {
            AVCaptureDevice.centerStageControlMode = .cooperative
            AVCaptureDevice.isCenterStageEnabled = true
        }
        self.device = device
        session.automaticallyConfiguresApplicationAudioSession = false   // the camera must not take the game's sound away
        session.beginConfiguration()
        if let old = input { session.removeInput(old); input = nil }
        guard session.canAddInput(inp) else { session.commitConfiguration(); return (false, ["error": "camera refused"]) }
        session.addInput(inp); input = inp
        // the whole sensor (4:3, so heads and feet are not cut off), at 60 frames a second where the lens can
        let (fmt, fps) = PoseCamera.bestFormat(device)
        if fmt != nil, session.canSetSessionPreset(.inputPriority) { session.sessionPreset = .inputPriority }
        else if session.canSetSessionPreset(.hd1280x720) { session.sessionPreset = .hd1280x720 }
        if !session.outputs.contains(output) {
            output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: Int(kCVPixelFormatType_32BGRA)]
            output.alwaysDiscardsLateVideoFrames = true
            output.setSampleBufferDelegate(self, queue: queue)
            if session.canAddOutput(output) { session.addOutput(output) }
        }
        session.commitConfiguration()
        applyOrientation()

        var useFps = 30.0
        do {
            try device.lockForConfiguration()
            if let f = fmt { device.activeFormat = f; useFps = min(60, fps) }
            // "back wide" starts on the widest lens; "back" starts on the main (1x) lens
            let main = device.virtualDeviceSwitchOverVideoZoomFactors.first.map { CGFloat(truncating: $0) } ?? device.minAvailableVideoZoomFactor
            let hasUltra = device.constituentDevices.contains { $0.deviceType == .builtInUltraWideCamera }
            device.videoZoomFactor = (want == "back" && hasUltra) ? main : device.minAvailableVideoZoomFactor
            let fd = CMTime(value: 1, timescale: CMTimeScale(useFps.rounded()))
            device.activeVideoMinFrameDuration = fd; device.activeVideoMaxFrameDuration = fd
            // a short exposure, so a child in mid-jump is sharp, not a smear (the camera raises its gain instead)
            if device.isExposureModeSupported(.continuousAutoExposure) {
                device.exposureMode = .continuousAutoExposure
                let f = device.activeFormat, want = CMTime(value: 1, timescale: 100)
                device.activeMaxExposureDuration = CMTimeMaximum(f.minExposureDuration, CMTimeMinimum(want, f.maxExposureDuration))
            }
            if device.isLowLightBoostSupported { device.automaticallyEnablesLowLightBoostWhenAvailable = false }
            device.unlockForConfiguration()
        } catch { }

        lrVotes = 0; lrLocked = false; lrSwap = false; frameN = 0; times = []
        startEngine()
        let landscape = orientation == .landscapeLeft || orientation == .landscapeRight
        let dim = CMVideoFormatDescriptionGetDimensions(device.activeFormat.formatDescription)
        let big = Int(max(dim.width, dim.height)), small = Int(min(dim.width, dim.height))
        return (true, ["w": landscape ? big : small, "h": landscape ? small : big, "how": "app camera: \(device.localizedName) · \(big)×\(small) · \(Int(useFps)) fps",
                       "label": device.localizedName, "facing": front ? "user" : "environment", "model": engineName])
    }

    /// 4:3 first (the full sensor height), then 60 fps, then the smallest such picture (less work per look)
    static func bestFormat(_ d: AVCaptureDevice) -> (AVCaptureDevice.Format?, Double) {
        var best: AVCaptureDevice.Format?, bestScore = -1.0, bestFps = 30.0
        for f in d.formats {
            let dim = CMVideoFormatDescriptionGetDimensions(f.formatDescription)
            let w = Double(dim.width), h = Double(dim.height)
            guard w >= 960, w <= 2016, h > 0 else { continue }
            let sub = CMFormatDescriptionGetMediaSubType(f.formatDescription)
            guard sub == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange || sub == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange else { continue }
            let fps = f.videoSupportedFrameRateRanges.map { $0.maxFrameRate }.max() ?? 0
            guard fps >= 29 else { continue }
            let four3 = abs(w / h - 4.0 / 3.0) < 0.03
            var score = (four3 ? 1000.0 : 0) + (fps >= 59 ? 500 : 0) - w * 0.1
            if f.isVideoBinned { score += 40 }      // binned pictures are brighter and less noisy indoors
            if score > bestScore { bestScore = score; best = f; bestFps = fps }
        }
        return (best, bestFps)
    }

    // MARK: MediaPipe
    private static func modelPath(_ kind: String) -> String? {
        guard let u = Bundle.main.resourceURL?.appendingPathComponent("models/pose_landmarker_\(kind).task"),
              FileManager.default.fileExists(atPath: u.path) else { return nil }
        return u.path
    }
    /// the light model first (fast on every phone); the full model takes over on phones that are quick enough
    private func startEngine() {
        engineName = "apple-vision"
        #if canImport(MediaPipeTasksVision)
        mp = nil; mpFails = 0; mpLastTs = 0; mpTriedFull = false
        for kind in ["full", "lite"] {
            for gpu in [true, false] where mp == nil { _ = makeLandmarker(kind, gpu: gpu) }
            if mp != nil { break }
        }
        #endif
    }
    /// build check (simulator): does the tracking engine start with the models packed in the app?
    func selfTest() {
        queue.async {
            self.startEngine()
            NSLog("BD engine: \(self.engineName) lite=\(PoseCamera.modelPath("lite") != nil) full=\(PoseCamera.modelPath("full") != nil)")
        }
    }
    #if canImport(MediaPipeTasksVision)
    @discardableResult
    private func makeLandmarker(_ kind: String, gpu: Bool) -> Bool {
        guard let path = PoseCamera.modelPath(kind) else { return false }
        var o = PoseLandmarkerOptions()
        o.baseOptions.modelAssetPath = path
        o.baseOptions.delegate = gpu ? .gpu : .cpu
        o.runningMode = .video
        o.numPoses = maxPeople
        o.minPoseDetectionConfidence = 0.3     // children, a few metres away, living-room light
        o.minPosePresenceConfidence = 0.4
        o.minTrackingConfidence = 0.5
        guard let lm = try? PoseLandmarker(options: o) else { return false }
        mp = lm; mpKind = kind; mpGPU = gpu; mpFails = 0; mpLastTs = 0; times = []
        engineName = "mediapipe-\(kind)/" + (gpu ? "GPU" : "CPU")
        return true
    }
    private func mediapipe(_ pb: CVPixelBuffer, _ sb: CMSampleBuffer) -> [Body]? {
        guard let lm = mp else { return nil }
        do {
            let img = try MPImage(pixelBuffer: pb)
            var ts = Int(CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sb)) * 1000)
            if ts <= mpLastTs { ts = mpLastTs + 1 }
            mpLastTs = ts
            let res = try lm.detect(videoFrame: img, timestampInMilliseconds: ts)
            mpFails = 0
            var out: [Body] = []
            for person in res.landmarks where person.count >= 33 {
                var b = Body()
                var top = 1.0, bottom = 0.0
                for i in 0..<33 {
                    let p = person[i]
                    let v = Double(p.visibility ?? 1)
                    b.x[i] = Double(p.x); b.y[i] = Double(p.y); b.v[i] = v
                    if v > 0.3 { top = min(top, b.y[i]); bottom = max(bottom, b.y[i]) }
                }
                b.size = max(0, bottom - top)
                out.append(b)
            }
            return out
        } catch {
            mpFails += 1
            if mpFails >= 5 {   // this engine does not work on this phone: step down (graphics chip → processor → Apple Vision)
                let kind = mpKind
                mp = nil
                if !(mpGPU && makeLandmarker(kind, gpu: false)) { mp = nil; engineName = "apple-vision" }
            }
            return nil
        }
    }
    /// after two seconds of looks: a quick phone moves up to the full model, a phone that struggles with it moves back
    private func tuneEngine() {
        guard mp != nil, times.count >= 60 else { return }
        let med = times.sorted()[times.count / 2]
        // once only: a phone that needs more than 30 ms a look with the full model moves to the light one and stays there
        if mpKind == "full" && !mpTriedFull && med > 30 { mpTriedFull = true; let g = mpGPU; if !makeLandmarker("lite", gpu: g) { times = [] } }
        else { mpTriedFull = true; times.removeFirst(30) }
    }
    #endif

    // the picture is turned upright by the camera itself, following how the phone is held
    private func applyOrientation() {
        guard let c = output.connection(with: .video) else { return }
        if c.isVideoOrientationSupported { c.videoOrientation = orientation }
        let o = orientation; DispatchQueue.main.async { self.onOrientation?(o) }
        if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = false }
    }
    private func watchOrientation() {
        orientTimer?.invalidate()
        let look = { [weak self] in
            guard let self = self else { return }
            guard let io = Hub.shared.phone?.view.window?.windowScene?.interfaceOrientation else { return }
            let o: AVCaptureVideoOrientation
            switch io {
            case .portrait: o = .portrait
            case .portraitUpsideDown: o = .portraitUpsideDown
            case .landscapeLeft: o = .landscapeLeft
            case .landscapeRight: o = .landscapeRight
            default: return
            }
            self.queue.async {
                let want = self.flip180 ? PoseCamera.turned(o) : o
                if want != self.orientation { self.orientation = want; self.applyOrientation() }
            }
        }
        look()
        orientTimer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in look() }
    }

    // MARK: every camera frame
    /// keeps the bodies that a person detector agrees are people (see `people` above)
    private func onlyPeople(_ bodies: [Body], _ pb: CVPixelBuffer) -> [Body] {
        if bodies.isEmpty { return bodies }
        let now = CACurrentMediaTime()
        if frameN % 2 == 0 {   // every second frame is plenty: people don't jump across the room in 1/30 s
            let handler = VNImageRequestHandler(cvPixelBuffer: pb, orientation: .up, options: [:])
            if (try? handler.perform([people])) != nil {
                personRects = (people.results ?? []).filter { $0.confidence > 0.3 }.map { o in
                    let b = o.boundingBox   // Vision: bottom-left origin
                    return CGRect(x: b.minX, y: 1 - b.maxY, width: b.width, height: b.height).insetBy(dx: -b.width * 0.18, dy: -b.height * 0.12)
                }
            }
        }
        confirmed.removeAll { now - $0.t > 1.0 }
        var keep: [Body] = []
        for b in bodies {
            var sx = 0.0, sy = 0.0, n = 0.0
            for i in [11, 12, 23, 24, 0] where b.v[i] > 0.3 { sx += b.x[i]; sy += b.y[i]; n += 1 }
            if n == 0 { continue }
            let c = (x: sx / n, y: sy / n)
            let inPerson = personRects.contains { $0.contains(CGPoint(x: c.x, y: c.y)) }
            let known = confirmed.contains { abs($0.x - c.x) < 0.12 && abs($0.y - c.y) < 0.15 }
            if inPerson || known {
                keep.append(b)
                // a confirmed person stays confirmed while followed frame to frame (crouching or a turned back can fool the detector);
                // what was never seen as a person can't get in this way
                confirmed.removeAll { abs($0.x - c.x) < 0.12 && abs($0.y - c.y) < 0.15 }; confirmed.append((c.x, c.y, now))
            }
        }
        return keep
    }

    private struct Body {
        var x = [Double](repeating: 0, count: 33)
        var y = [Double](repeating: 0, count: 33)
        var v = [Double](repeating: 0, count: 33)
        var size = 0.0
    }
    private static let joints: [(Int, Int, VNHumanBodyPoseObservation.JointName)] = [
        // (index when Vision's "left" is the person's left, index when it is the other way round, Vision's joint)
        (0, 0, .nose), (2, 5, .leftEye), (5, 2, .rightEye), (7, 8, .leftEar), (8, 7, .rightEar),
        (11, 12, .leftShoulder), (12, 11, .rightShoulder), (13, 14, .leftElbow), (14, 13, .rightElbow),
        (15, 16, .leftWrist), (16, 15, .rightWrist), (23, 24, .leftHip), (24, 23, .rightHip),
        (25, 26, .leftKnee), (26, 25, .rightKnee), (27, 28, .leftAnkle), (28, 27, .rightAnkle),
    ]

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let pb = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let t0 = CACurrentMediaTime()
        let w = CVPixelBufferGetWidth(pb), h = CVPixelBufferGetHeight(pb)
        var bodies: [Body] = []
        var found = false
        #if canImport(MediaPipeTasksVision)
        if let r = mediapipe(pb, sampleBuffer) { bodies = r; found = true }
        #endif
        if !found {
            let handler = VNImageRequestHandler(cvPixelBuffer: pb, orientation: .up, options: [:])
            do {
                try handler.perform([request])
                for o in request.results ?? [] {
                    guard let pts = try? o.recognizedPoints(.all) else { continue }
                    if let b = body(from: pts) { bodies.append(b) }
                }
            } catch { /* one bad frame */ }
        }
        if found { bodies = onlyPeople(bodies, pb) }
        bodies.sort { $0.size > $1.size }                       // the biggest (nearest) people are the players
        if bodies.count > maxPeople { bodies.removeLast(bodies.count - maxPeople) }
        let ms = Int((CACurrentMediaTime() - t0) * 1000)

        times.append(ms)
        if times.count > 90 { times.removeFirst(times.count - 90) }
        #if canImport(MediaPipeTasksVision)
        tuneEngine()
        #endif
        // no person is upside down in a living room: a figure found head-below-hips is a picture or a mistake, not a player
        bodies.removeAll { b in b.v[0] > 0.4 && b.v[23] > 0.4 && b.v[24] > 0.4 && b.y[0] > (b.y[23] + b.y[24]) / 2 }
        onBodies?(bodies.map { b in (0..<33).map { (b.x[$0], b.y[$0], b.v[$0]) } }, Double(w) / Double(max(1, h)))
        if autoZoom { frame(bodies) }
        let shot = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sampleBuffer)) * 1000   // when the camera took this frame
        var s = String(format: "{\"a\":%.4f,\"ms\":%d,\"t\":%.1f,\"m\":\"%@\",\"P\":[", Double(w) / Double(max(1, h)), ms, shot.isFinite ? shot : 0, engineName)
        for (n, b) in bodies.enumerated() {
            if n > 0 { s += "," }
            s += "["
            for i in 0..<33 {
                if i > 0 { s += "," }
                s += "\(Int((b.x[i] * 10000).rounded())),\(Int((b.y[i] * 10000).rounded())),\(Int((b.v[i] * 100).rounded()))"
            }
            s += "]"
        }
        s += "]}"
        onPose?(s)

        frameN += 1
        let pageWants = t0 < pagePreviewUntil
        if frameN % 6 == 0 && (panelWanted || pageWants) { pictures(pb, bodies, page: pageWants) }   // about 10 small pictures a second
    }

    /// auto framing, about twice a second: everyone's box should fill about 70% of the picture's height,
    /// with at least 8% margin on every side. Zoom is round the middle of the picture, so an off-centre player
    /// limits how far it can go in. Slow, smooth moves only; with nobody seen for 3 s it goes back to the widest.
    private func frame(_ bodies: [Body]) {
        guard let d = device, d.position == .back else { return }
        let now = CACurrentMediaTime()
        guard now - frameT > 0.5 else { return }
        frameT = now
        let zMin = d.minAvailableVideoZoomFactor, zMax = min(d.maxAvailableVideoZoomFactor, zMin * 6)
        var z = d.videoZoomFactor
        var x0 = 1.0, x1 = 0.0, y0 = 1.0, y1 = 0.0
        for b in bodies { for i in 0..<33 where b.v[i] > 0.4 { x0 = min(x0, b.x[i]); x1 = max(x1, b.x[i]); y0 = min(y0, b.y[i]); y1 = max(y1, b.y[i]) } }
        if bodies.isEmpty || x1 <= x0 {
            if noOneSince == 0 { noOneSince = now }
            if now - noOneSince > 3 { z = zMin }
        } else {
            noOneSince = 0
            let h = y1 - y0; y0 -= h * 0.12; y1 += h * 0.04             // room above the head and below the feet
            let m = 0.08
            var k = 0.70 / max(0.05, y1 - y0)                              // grow until the players are 70% of the height
            for e in [x0, x1, y0, y1] { let off = abs(e - 0.5); if off > 0.001 { k = min(k, (0.5 - m) / off) } }   // never past a margin
            k = max(0.6, min(1.25, k))                                     // gentle steps
            if k > 0.95 && k < 1.06 { return }                             // close enough: hold still
            z = max(zMin, min(zMax, z * CGFloat(k)))
        }
        if abs(z - d.videoZoomFactor) < 0.02 { return }
        do { try d.lockForConfiguration(); d.ramp(toVideoZoomFactor: z, withRate: 1.5); d.unlockForConfiguration() } catch { }
    }
    /// if the picture reaches the tracker upside down (heads below hips), turn it the right way up and keep it so
    private var upsideVotes = 0
    private var flip180 = false
    private func uprightCheck(_ bodies: [Body]) {
        guard let b = bodies.first, b.v[0] > 0.5, b.v[23] > 0.5, b.v[24] > 0.5 else { return }
        let headBelow = b.y[0] > (b.y[23] + b.y[24]) / 2
        upsideVotes = max(-20, min(20, upsideVotes + (headBelow ? 1 : -1)))
        if upsideVotes >= 15 {
            upsideVotes = -20; flip180.toggle()
            orientation = PoseCamera.turned(orientation); applyOrientation()
            NSLog("BD camera: picture was upside down, turned")
        }
    }
    static func turned(_ o: AVCaptureVideoOrientation) -> AVCaptureVideoOrientation {
        switch o {
        case .landscapeLeft: return .landscapeRight
        case .landscapeRight: return .landscapeLeft
        case .portrait: return .portraitUpsideDown
        default: return .portrait
        }
    }
    private func body(from pts: [VNHumanBodyPoseObservation.JointName: VNRecognizedPoint]) -> Body? {
        func p(_ j: VNHumanBodyPoseObservation.JointName) -> (Double, Double, Double) {
            guard let q = pts[j], q.confidence > 0.05 else { return (0, 0, 0) }
            return (Double(q.location.x), 1 - Double(q.location.y), min(1, Double(q.confidence) * 1.2))   // Vision counts y from the bottom
        }
        // A person facing the camera (nose and both eyes seen) has their own left shoulder on the right of the picture.
        // That settles, once, whether Vision's "left" means the person's left.
        if !lrLocked {
            let n = p(.nose), le = p(.leftEye), re = p(.rightEye), ls = p(.leftShoulder), rs = p(.rightShoulder)
            if n.2 > 0.4 && le.2 > 0.4 && re.2 > 0.4 && ls.2 > 0.4 && rs.2 > 0.4 && abs(ls.0 - rs.0) > 0.02 {
                lrVotes += ls.0 > rs.0 ? 1 : -1
                lrSwap = lrVotes < -4
                if abs(lrVotes) >= 40 { lrLocked = true }
            }
        }
        var b = Body()
        var seen = 0, top = 1.0, bottom = 0.0
        for (a, sw, j) in PoseCamera.joints {
            let q = p(j), i = lrSwap ? sw : a
            b.x[i] = q.0; b.y[i] = q.1; b.v[i] = q.2
            if q.2 > 0.3 { seen += 1; top = min(top, q.1); bottom = max(bottom, q.1) }
        }
        guard seen >= 4 else { return nil }
        b.size = bottom - top

        func copy(_ i: Int, _ from: Int) { b.x[i] = b.x[from]; b.y[i] = b.y[from]; b.v[i] = b.v[from] }
        func ext(_ i: Int, _ a: Int, _ t: Int, _ k: Double) {      // carry on past joint t along the line a → t
            guard b.v[a] > 0, b.v[t] > 0 else { return }
            b.x[i] = b.x[t] + (b.x[t] - b.x[a]) * k; b.y[i] = b.y[t] + (b.y[t] - b.y[a]) * k; b.v[i] = min(b.v[a], b.v[t]) * 0.9
        }
        copy(1, 2); copy(3, 2); copy(4, 5); copy(6, 5)                     // eye corners sit on the eyes
        if b.v[0] > 0 && b.v[2] > 0 && b.v[5] > 0 {                        // mouth: below the nose, as far as the eyes are above it
            let ex = (b.x[2] + b.x[5]) / 2, ey = (b.y[2] + b.y[5]) / 2
            let mx = b.x[0] + (b.x[0] - ex) * 0.9, my = b.y[0] + (b.y[0] - ey) * 0.9
            b.x[9] = mx + (b.x[2] - ex) * 0.6; b.y[9] = my + (b.y[2] - ey) * 0.6; b.v[9] = b.v[0] * 0.9
            b.x[10] = mx + (b.x[5] - ex) * 0.6; b.y[10] = my + (b.y[5] - ey) * 0.6; b.v[10] = b.v[0] * 0.9
        }
        for (hand, elbow, wrist) in [([17, 19, 21], 13, 15), ([18, 20, 22], 14, 16)] {   // hands: a little past the wrist
            for i in hand { ext(i, elbow, wrist, 0.3) }
        }
        ext(29, 25, 27, 0.10); ext(31, 25, 27, 0.20)                       // heels and toes: a little past the ankle
        ext(30, 26, 28, 0.10); ext(32, 26, 28, 0.20)
        return b
    }

    // MARK: small pictures (they never leave the phone)
    private func pictures(_ pb: CVPixelBuffer, _ bodies: [Body], page: Bool) {
        var jpeg: String?
        if page {
            let src = CIImage(cvPixelBuffer: pb)
            let k = 280 / max(1, src.extent.width)
            let small = src.transformed(by: CGAffineTransform(scaleX: k, y: k))
            if let cg = ci.createCGImage(small, from: small.extent), let d = UIImage(cgImage: cg).jpegData(compressionQuality: 0.4) {
                jpeg = "data:image/jpeg;base64," + d.base64EncodedString()
            }
        }
        let panel: UIImage? = nil
        var state = 0
        if panelWanted {
            for b in bodies {
                let whole = b.v[11] > 0.35 && b.v[12] > 0.35 && b.v[23] > 0.35 && b.v[24] > 0.35 && (b.v[27] > 0.3 || b.v[28] > 0.3) && b.v[0] > 0.3
                state = max(state, whole ? 2 : 1)
            }
        }
        onPicture?(panel, state, jpeg)
    }
}
