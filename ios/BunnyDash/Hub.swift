import UIKit
import WebKit
import AVFoundation

/// Serves the game that is packed inside the app (the "webroot" folder), so it runs with no internet and no website.
final class BundleServer: NSObject, WKURLSchemeHandler {
    static let scheme = "bunnydash"
    static let root: URL? = Bundle.main.resourceURL?.appendingPathComponent("webroot", isDirectory: true).standardizedFileURL
    static var hasGame: Bool {
        guard let r = root else { return false }
        return FileManager.default.fileExists(atPath: r.appendingPathComponent("index.html").path)
    }
    private static let types: [String: String] = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "json": "application/json; charset=utf-8", "webmanifest": "application/manifest+json",
        "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp", "svg": "image/svg+xml", "gif": "image/gif",
        "m4a": "audio/mp4", "mp3": "audio/mpeg", "ogg": "audio/ogg", "wav": "audio/wav", "mp4": "video/mp4",
        "ttf": "font/ttf", "otf": "font/otf", "woff": "font/woff", "woff2": "font/woff2", "wasm": "application/wasm", "txt": "text/plain; charset=utf-8",
    ]
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let root = BundleServer.root else { task.didFailWithError(URLError(.badURL)); return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path), let data = try? Data(contentsOf: file, options: .mappedIfSafe),
              let ok = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": BundleServer.types[file.pathExtension.lowercased()] ?? "application/octet-stream",
                "Content-Length": "\(data.count)", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-cache"]) else {
            if let no = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"]) {
                task.didReceive(no); task.didReceive(Data("not found".utf8)); task.didFinish()
            } else { task.didFailWithError(URLError(.fileDoesNotExist)) }
            return
        }
        task.didReceive(ok); task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { }
}

/// Owns the one game view and moves it between the phone and the TV.
/// The game keeps running (body tracking, sound) while it moves, so nothing restarts.
/// The game itself is inside the app; the camera and the body tracking are the phone's own (PoseCamera).
extension Notification.Name { static let bdAudioWake = Notification.Name("bdAudioWake") }

extension Hub {
    /// game sound plays even with the silent switch on, goes to the TV over AirPlay, and comes back after anything interrupts it
    static func audioOn() {
        let s = AVAudioSession.sharedInstance()
        try? s.setCategory(.playback, mode: .default, options: [])
        try? s.setActive(true)
        DispatchQueue.main.async { NotificationCenter.default.post(name: .bdAudioWake, object: nil) }
    }
}

final class Hub: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    static let shared = Hub()
    static let webURL = URL(string: "https://zaferdajani.github.io/bunny-dash/web/index.html?app=ios")!   // only used if the packed game is missing
    static let siteURL = BundleServer.hasGame ? URL(string: BundleServer.scheme + "://app/index.html?app=ios")! : Hub.webURL
    static let demoTV = ProcessInfo.processInfo.arguments.contains("-BDDemoTV")       // CI screenshots only
    static let demoTap = ProcessInfo.processInfo.arguments.contains("-BDDemoTap")

    let webView: WKWebView
    weak var phone: PhoneViewController?
    private(set) var tvWindow: UIWindow?
    private var started = false
    private var snapTimer: Timer?
    var isOnTV: Bool { tvWindow != nil || Hub.demoTV }

    override init() {
        let cfg = WKWebViewConfiguration()
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.allowsAirPlayForMediaPlayback = true
        cfg.allowsPictureInPictureMediaPlayback = false
        cfg.websiteDataStore = .default()
        cfg.setURLSchemeHandler(BundleServer(), forURLScheme: BundleServer.scheme)
        let ucc = WKUserContentController()
        // tells the game, before it starts, that the phone's own camera and body tracking are there
        ucc.addUserScript(WKUserScript(source: "window.BDNative={camera:true,platform:'ios'};", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if let url = Bundle.main.url(forResource: "Inject", withExtension: "js"), let js = try? String(contentsOf: url) {
            ucc.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        cfg.userContentController = ucc
        webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 960, height: 540), configuration: cfg)
        super.init()
        ucc.add(self, name: "bd")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 1, green: 0.98, blue: 0.94, alpha: 1)
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        if #available(iOS 16.4, *) { webView.isInspectable = true }

        NotificationCenter.default.addObserver(forName: .bdAudioWake, object: nil, queue: .main) { [weak self] _ in
            self?.webView.evaluateJavaScript("window.__bdAudioWake&&window.__bdAudioWake()", completionHandler: nil)
        }
        NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { n in
            if let v = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, v == AVAudioSession.InterruptionType.ended.rawValue { Hub.audioOn() }
        }
        NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { _ in Hub.audioOn() }
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in Hub.audioOn() }
        PoseCamera.shared.onBodies = { [weak self] bodies, a in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if let o = self.pageCam, !o.isHidden { o.show(bodies: bodies, aspect: a) }
                if let p = self.phone, self.isOnTV { p.camLive.show(bodies: bodies, aspect: a) }
            }
        }
        PoseCamera.shared.onOrientation = { [weak self] o in self?.pageCam?.setMirror(o); self?.phone?.camLive.setMirror(o) }
        PoseCamera.shared.onPose = { [weak self] json in DispatchQueue.main.async { self?.sendPose(json) } }
        PoseCamera.shared.onPicture = { [weak self] panel, state, jpeg in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if PoseCamera.shared.panelWanted { self.phone?.showCameraNative(panel, state: state) }
                if let j = jpeg { self.webView.evaluateJavaScript("window.__bdPreview&&window.__bdPreview('\(j)')", completionHandler: nil) }
            }
        }
    }

    // body points go to the game as numbers; if the game is still busy with the last ones, this look is skipped
    // body points go to the game as numbers. While the game is busy with the last ones, new ones wait and go
    // together in the next call: none is dropped, so the game sees every look at the right time.
    private var posePending = false
    private var pageCam: CamOverlay?
    private var poseQueue: [String] = []
    private func sendPose(_ json: String) {
        poseQueue.append(json)
        if poseQueue.count > 6 { poseQueue.removeFirst(poseQueue.count - 6) }
        flushPose()
    }
    private func flushPose() {
        guard !posePending, !poseQueue.isEmpty else { return }
        posePending = true
        let batch = "[" + poseQueue.joined(separator: ",") + "]"
        poseQueue.removeAll()
        webView.evaluateJavaScript("window.__bdPose&&window.__bdPose(\(batch))") { [weak self] _, _ in
            self?.posePending = false
            self?.flushPose()
        }
    }
    /// the tracking test: a file of body-point numbers the grown-up can send (no pictures in it)
    private func share(name: String, text: String) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        guard (try? text.write(to: url, atomically: true, encoding: .utf8)) != nil else { return }
        guard let host: UIViewController = phone ?? UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.keyWindow?.rootViewController }).first else { return }
        let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = host.view
        vc.popoverPresentationController?.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
        var top: UIViewController = host
        while let p = top.presentedViewController { top = p }
        top.present(vc, animated: true)
    }

    func start() {
        guard !started else { return }
        started = true
        if Hub.demoTV { PoseCamera.shared.selfTest() }
        // Screen Mirroring on or off: tell the game, so it skips the TV number and starts playing
        NotificationCenter.default.addObserver(forName: UIScreen.capturedDidChangeNotification, object: nil, queue: .main) { [weak self] _ in self?.sendMirrored(); Hub.audioOn() }
        // ask for the camera once, up front, on the phone (so no question ever pops up on the TV)
        AVCaptureDevice.requestAccess(for: .video) { _ in
            DispatchQueue.main.async { self.load() }
        }
    }
    /// true while this phone's screen is shown on a TV (AirPlay Screen Mirroring or a cable)
    static var mirrored: Bool { UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.contains { $0.screen.isCaptured } || UIScreen.screens.count > 1 }
    func sendMirrored() {
        webView.evaluateJavaScript("window.__bdMirrored && window.__bdMirrored(\(Hub.mirrored ? "true" : "false"))", completionHandler: nil)
    }
    func load() {
        PoseCamera.shared.stop(); posePending = false; poseQueue.removeAll()
        webView.load(URLRequest(url: Hub.siteURL, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 25))
    }

    // MARK: TV
    func attachTV(scene: UIWindowScene) -> UIWindow {
        let w = UIWindow(windowScene: scene)
        let vc = TVViewController()
        w.rootViewController = vc
        w.isHidden = false
        tvWindow = w
        put(webView, in: vc.view)
        start()
        applyMode()
        phone?.layoutForMode()
        return w
    }
    func detachTV() {
        tvWindow?.isHidden = true
        tvWindow = nil
        applyMode()
        phone?.layoutForMode()
    }
    func put(_ v: WKWebView, in host: UIView, scaleToWidth: CGFloat? = nil) {
        v.removeFromSuperview()
        v.transform = .identity
        if let w = scaleToWidth {   // demo "pretend TV": a 960x540 game shrunk to fit
            v.frame = CGRect(x: 0, y: 0, width: 960, height: 540)
            v.autoresizingMask = []
            let s = w / 960
            v.transform = CGAffineTransform(scaleX: s, y: s)
            v.center = CGPoint(x: w / 2, y: 540 * s / 2)
        } else {
            v.frame = host.bounds
            v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        }
        host.addSubview(v)
    }
    func applyMode() {
        let on = isOnTV
        PoseCamera.shared.panelWanted = on
        if on { pageCam?.isHidden = true }
        Hub.audioOn()
        webView.evaluateJavaScript("window.__bdSetTV && window.__bdSetTV(\(on ? "true" : "false"))", completionHandler: nil)
        snapTimer?.invalidate(); snapTimer = nil
        if on {
            snapTimer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self] _ in self?.snapshot() }
        }
    }
    private var snapping = false
    private func snapshot() {
        guard !snapping, let phone = phone, phone.view.window != nil else { return }
        snapping = true
        let c = WKSnapshotConfiguration()
        c.snapshotWidth = 480
        c.afterScreenUpdates = false
        webView.takeSnapshot(with: c) { [weak self] img, _ in
            self?.snapping = false
            if let img = img { self?.phone?.showTVPicture(img) }
        }
    }

    /// G-Guard / Google TV: the TV opens the game in its own web browser; this phone runs remote.html (camera + buttons).
    func openTVBrowserRemote() {
        load()   // back to the start page; then: PHONE = CAMERA, TV = GAME, and type the TV's number
    }
    // MARK: remote control from the phone
    func tap(_ fx: CGFloat, _ fy: CGFloat, _ phase: String) {
        webView.evaluateJavaScript(String(format: "window.__bdTap && window.__bdTap(%.4f,%.4f,'%@')", fx, fy, phase), completionHandler: nil)
    }
    func action(_ name: String, done: ((String) -> Void)? = nil) {
        webView.evaluateJavaScript("window.__bdAction ? window.__bdAction('\(name)') : 'not ready'") { r, _ in done?((r as? String) ?? "") }
    }

    // MARK: messages from the page
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let t = m["t"] as? String else { return }
        switch t {
        case "cam":
            if let s = m["d"] as? String, let comma = s.firstIndex(of: ","),
               let data = Data(base64Encoded: String(s[s.index(after: comma)...])), let img = UIImage(data: data) {
                phone?.showCamera(img, live: (m["live"] as? Bool) ?? false, dot: (m["dot"] as? String) ?? "")
            }
        case "camStart":
            PoseCamera.shared.maxPeople = (m["max"] as? Int) ?? 4
            PoseCamera.shared.start(want: (m["want"] as? String) ?? "wide") { [weak self] ok, info in
                let d = (try? JSONSerialization.data(withJSONObject: info)) ?? Data("{}".utf8)
                let js = String(data: d, encoding: .utf8) ?? "{}"
                self?.webView.evaluateJavaScript("window.__bdCamReady&&window.__bdCamReady(\(ok ? "true" : "false"),\(js))", completionHandler: nil)
            }
        case "autoZoom":
            PoseCamera.shared.autoZoom = (m["on"] as? Bool) ?? false
        case "camBox":   // where the game draws its camera box (page points): the live camera goes exactly there
            let show = (m["show"] as? Bool) ?? false
            if show && !isOnTV, let x = m["x"] as? Double, let y = m["y"] as? Double, let w = m["w"] as? Double, let h = m["h"] as? Double {
                if pageCam == nil { let o = CamOverlay(session: PoseCamera.shared.session); webView.addSubview(o); pageCam = o }
                pageCam?.frame = CGRect(x: x, y: y, width: w, height: h); pageCam?.isHidden = false
            } else { pageCam?.isHidden = true }
        case "share":
            if let n = m["name"] as? String, let t = m["text"] as? String { share(name: n, text: t) }
        case "camStop":
            PoseCamera.shared.stop()
        case "camPreview":
            PoseCamera.shared.pagePreviewUntil = CACurrentMediaTime() + 0.6
        case "page":
            applyMode()
            phone?.pageChanged((m["page"] as? String) ?? "")
        case "tvhelp":
            phone?.showTVHelp()
        case "retry":
            load()
        default: break
        }
    }

    // MARK: navigation
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        applyMode()
        sendMirrored()
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) {   // one line in the log: did the packed game start?
            webView.evaluateJavaScript("location.protocol+' '+JSON.stringify(window.__bdState?window.__bdState():{started:false})+' native='+!!(window.BDNative&&window.BDNative.camera)+' sound='+(window.__bdSound?window.__bdSound():'?')+' err='+(window.app&&window.app.lastError||'')") { r, e in
                NSLog("BD game: \(String(describing: r)) \(e.map { String(describing: $0) } ?? "")")
            }
        }
        if let i = ProcessInfo.processInfo.arguments.firstIndex(of: "-BDJoin"), i + 1 < ProcessInfo.processInfo.arguments.count {
            let code = ProcessInfo.processInfo.arguments[i + 1]   // test: act like a parent typing the TV's number
            DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
                webView.evaluateJavaScript("window.app.role='sensor'; window.app.goto('sensor',{code:'\(code)'}); 'joining'") { r, e in NSLog("BD join: \(String(describing: r)) \(e.map { String(describing: $0) } ?? "")") }
            }
            for s in [10.0, 20.0, 35.0] {
                DispatchQueue.main.asyncAfter(deadline: .now() + s) {
                    webView.evaluateJavaScript("'link='+(window.app&&app.link&&app.link.state)+' rtc='+(typeof RTCPeerConnection)+' secure='+window.isSecureContext+' peer='+(typeof window.Peer)+' via='+(app.link&&app.link.via||'')") { r, _ in NSLog("BD join state: \(String(describing: r))") }
                }
            }
        }
        if let i = ProcessInfo.processInfo.arguments.firstIndex(of: "-BDSong"), i + 1 < ProcessInfo.processInfo.arguments.count {
            let n = ProcessInfo.processInfo.arguments[i + 1]   // test: open one of the Arabic songs and check the track really plays
            DispatchQueue.main.asyncAfter(deadline: .now() + 5) {
                webView.evaluateJavaScript("window.app.useSim(1,true); window.app.goto('songs',{song:\(n)}); 'song'") { _, _ in }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 22) {
                webView.evaluateJavaScript("var s=app.scene; 'song='+(s.song&&s.song.title[1])+' file='+s.path+' playing='+(s.t0!=null)+' time='+(s.time&&s.time().toFixed(1))+' line='+s.li+' words='+(s.line()&&s.line()[2])") { r, _ in NSLog("BD song: \(String(describing: r))") }
            }
        }
        if Hub.demoTap {
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) {
                webView.evaluateJavaScript("window.__bdTapAtId && window.__bdTapAtId('btnTouch')") { r, _ in NSLog("BD demo tap: \(String(describing: r))") }
            }
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { showOffline(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { showOffline(error) }
    private func showOffline(_ error: Error) {
        if (error as NSError).code == NSURLErrorCancelled { return }
        let html = """
        <html><head><meta name=viewport content="width=device-width,initial-scale=1"><style>
        body{margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fff8ef;font:700 22px -apple-system,sans-serif;color:#5a4a3a;text-align:center}
        .b{font-size:80px} button{margin-top:24px;font:800 26px -apple-system;padding:16px 40px;border:0;border-radius:40px;background:#4cc46a;color:#fff}
        </style></head><body><div class=b>🐰📶</div><p>Bunny needs the internet.<br>Connect to Wi-Fi, then press Try again.</p>
        <button onclick="webkit.messageHandlers.bd.postMessage({t:'retry'})">Try again</button></body></html>
        """
        webView.loadHTMLString(html, baseURL: nil)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }

    // camera inside the game: always yes (the app already asked the phone's permission), so no popup lands on the TV
    @available(iOS 15.0, *)
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(.grant)
    }
    // the game's own alerts show on the phone
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard let p = phone else { completionHandler(); return }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        p.present(a, animated: true)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard let p = phone else { completionHandler(false); return }
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        p.present(a, animated: true)
    }
}

final class TVViewController: UIViewController {
    override func viewDidLoad() { super.viewDidLoad(); view.backgroundColor = .black }
    override var prefersStatusBarHidden: Bool { true }
}
