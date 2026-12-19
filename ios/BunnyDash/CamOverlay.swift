import UIKit
import AVFoundation

/// The live camera box: the phone's own live picture (every camera frame, no delay) shown as a mirror,
/// with the body lines drawn on top each time the tracker finds the body. Used inside the game's scan box
/// and on the phone's panel while the game is on the TV. The picture never leaves the phone.
final class CamOverlay: UIView {
    private let preview: AVCaptureVideoPreviewLayer
    private let bones = CAShapeLayer()
    private let joints = CAShapeLayer()
    private var aspect: CGFloat = 4.0 / 3.0
    static let BONES: [(Int, Int)] = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24), (23, 25), (25, 27),
                                      (24, 26), (26, 28), (27, 31), (28, 32), (15, 19), (16, 20), (0, 2), (0, 5)]

    init(session: AVCaptureSession) {
        preview = AVCaptureVideoPreviewLayer(session: session)
        super.init(frame: .zero)
        isUserInteractionEnabled = false
        clipsToBounds = true
        layer.cornerRadius = 12
        backgroundColor = UIColor(red: 0.15, green: 0.19, blue: 0.29, alpha: 1)
        preview.videoGravity = .resizeAspect
        layer.addSublayer(preview)
        for l in [bones, joints] { l.fillColor = UIColor.clear.cgColor; l.lineCap = .round; l.lineJoin = .round; layer.addSublayer(l) }
        bones.strokeColor = UIColor.white.withAlphaComponent(0.95).cgColor; bones.lineWidth = 5
        joints.fillColor = UIColor(red: 1, green: 0.44, blue: 0.63, alpha: 1).cgColor
        joints.strokeColor = UIColor.white.cgColor; joints.lineWidth = 2
        setMirror()
    }
    required init?(coder: NSCoder) { fatalError() }

    func setMirror(_ o: AVCaptureVideoOrientation? = nil) {
        guard let c = preview.connection else { return }
        if let o = o, c.isVideoOrientationSupported { c.videoOrientation = o }
        if c.isVideoMirroringSupported { c.automaticallyAdjustsVideoMirroring = false; c.isVideoMirrored = true }   // a mirror: move right, see right
    }
    override func layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin(); CATransaction.setDisableActions(true)
        preview.frame = bounds; bones.frame = bounds; joints.frame = bounds
        CATransaction.commit()
    }
    /// where the picture sits inside the box (aspect fit)
    private func pictureRect() -> CGRect {
        let b = bounds; guard b.width > 0, b.height > 0 else { return b }
        var w = b.width, h = w / aspect
        if h > b.height { h = b.height; w = h * aspect }
        return CGRect(x: b.midX - w / 2, y: b.midY - h / 2, width: w, height: h)
    }
    /// bodies: per person 33 × (x, y, visibility), x and y 0…1 in the upright camera picture
    func show(bodies: [[(Double, Double, Double)]], aspect a: Double) {
        if a > 0 { aspect = CGFloat(a) }
        let r = pictureRect(), bp = UIBezierPath(), jp = UIBezierPath()
        func pt(_ p: (Double, Double, Double)) -> CGPoint { CGPoint(x: r.minX + (1 - CGFloat(p.0)) * r.width, y: r.minY + CGFloat(p.1) * r.height) }
        for b in bodies where b.count >= 33 {
            for (i, j) in CamOverlay.BONES where b[i].2 > 0.35 && b[j].2 > 0.35 { bp.move(to: pt(b[i])); bp.addLine(to: pt(b[j])) }
            for i in [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28] where b[i].2 > 0.35 {
                let c = pt(b[i]); jp.append(UIBezierPath(ovalIn: CGRect(x: c.x - 5, y: c.y - 5, width: 10, height: 10)))
            }
        }
        CATransaction.begin(); CATransaction.setDisableActions(true)
        bones.path = bp.cgPath; joints.path = jp.cgPath
        CATransaction.commit()
    }
}
