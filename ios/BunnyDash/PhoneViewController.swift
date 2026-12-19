import UIKit

/// The phone screen.
/// - No TV: the whole game, like in Safari, plus a tip to turn on Screen Mirroring.
/// - TV connected: the game is on the TV; the phone shows a small live TV picture (tap it to press the TV's buttons),
///   the camera with Minu's dots, and big grown-up buttons.
final class PhoneViewController: UIViewController {
    private let gameHost = UIView()
    private let tip = UIButton(type: .system)
    private var tipHideWork: DispatchWorkItem?

    private let panel = UIScrollView()
    private let stack = UIStackView()
    private let fakeTV = UIView()                 // CI screenshots only (-BDDemoTV)
    private let tvPic = TouchMirrorView()
    private let camPic = UIImageView()
    let camLive = CamOverlay(session: PoseCamera.shared.session)
    private let camLabel = UILabel()
    private let pageLabel = UILabel()

    static let cream = UIColor(red: 1, green: 0.973, blue: 0.937, alpha: 1)
    static let ink = UIColor(red: 0.33, green: 0.27, blue: 0.22, alpha: 1)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = PhoneViewController.cream
        Hub.shared.phone = self

        gameHost.frame = view.bounds
        gameHost.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(gameHost)

        // tip pill
        tip.setTitle("📺  Turn on Screen Mirroring to your TV", for: .normal)
        tip.titleLabel?.font = .systemFont(ofSize: 17, weight: .heavy)
        tip.titleLabel?.adjustsFontSizeToFitWidth = true
        tip.setTitleColor(.white, for: .normal)
        tip.backgroundColor = UIColor(red: 0.18, green: 0.55, blue: 0.95, alpha: 0.95)
        tip.layer.cornerRadius = 22
        tip.contentEdgeInsets = UIEdgeInsets(top: 10, left: 18, bottom: 10, right: 18)
        tip.addTarget(self, action: #selector(showTVHelp), for: .touchUpInside)
        tip.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(tip)
        NSLayoutConstraint.activate([
            tip.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            tip.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -12),
            tip.widthAnchor.constraint(lessThanOrEqualTo: view.widthAnchor, constant: -24),
            tip.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
        ])

        buildPanel()
        layoutForMode()
    }

    // MARK: modes
    func layoutForMode() {
        guard isViewLoaded else { return }
        let onTV = Hub.shared.isOnTV
        panel.isHidden = !onTV
        gameHost.isHidden = onTV
        if onTV {
            hideTip()
            if Hub.demoTV {
                fakeTV.isHidden = false
                view.layoutIfNeeded()
                Hub.shared.put(Hub.shared.webView, in: fakeTV, scaleToWidth: max(200, fakeTV.bounds.width))
            }
        } else {
            Hub.shared.put(Hub.shared.webView, in: gameHost)
            showTip(seconds: 12)
        }
        view.bringSubviewToFront(tip)
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if Hub.demoTV, Hub.shared.webView.superview === fakeTV, fakeTV.bounds.width > 0 {
            let s = fakeTV.bounds.width / 960
            if abs(Hub.shared.webView.transform.a - s) > 0.001 { Hub.shared.put(Hub.shared.webView, in: fakeTV, scaleToWidth: fakeTV.bounds.width) }
        }
    }

    func showTip(seconds: Double) {
        tipHideWork?.cancel()
        tip.isHidden = false; tip.alpha = 1
        let w = DispatchWorkItem { [weak self] in UIView.animate(withDuration: 0.4, animations: { self?.tip.alpha = 0 }) { _ in self?.tip.isHidden = true } }
        tipHideWork = w
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: w)
    }
    func hideTip() { tipHideWork?.cancel(); tip.isHidden = true }

    @objc func showTVHelp() {
        let a = UIAlertController(title: "Show Bunny on the TV",
            message: "For an AirPlay TV (like LG):\n1. Put the iPhone and the LG TV on the same Wi-Fi.\n2. Swipe down from the top-right corner of the iPhone.\n3. Tap Screen Mirroring (two rectangles) and pick your LG TV.\n4. Come back to Bunny Dash. The TV shows only the game. The phone becomes the camera and the controls.\n\nTip: stand the phone 2 to 3 metres from Minu, back camera facing him.\n\nG-Guard or another Google TV without AirPlay: tap “My TV has no AirPlay”. The TV opens Bunny Dash in its web browser and this phone becomes the camera.",
            preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "My TV has no AirPlay (G-Guard)", style: .default) { _ in Hub.shared.openTVBrowserRemote() })
        a.addAction(UIAlertAction(title: "OK", style: .cancel))
        (presentedViewController ?? self).present(a, animated: true)
    }

    // MARK: TV-mode panel
    private func buildPanel() {
        panel.frame = view.bounds
        panel.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        panel.backgroundColor = PhoneViewController.cream
        panel.alwaysBounceVertical = true
        view.addSubview(panel)

        stack.axis = .vertical
        stack.spacing = 12
        stack.translatesAutoresizingMaskIntoConstraints = false
        panel.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: panel.contentLayoutGuide.topAnchor, constant: 14),
            stack.bottomAnchor.constraint(equalTo: panel.contentLayoutGuide.bottomAnchor, constant: -24),
            stack.leadingAnchor.constraint(equalTo: panel.frameLayoutGuide.leadingAnchor, constant: 14),
            stack.trailingAnchor.constraint(equalTo: panel.frameLayoutGuide.trailingAnchor, constant: -14),
        ])

        let title = UILabel()
        title.text = "📺  Bunny is on the TV"
        title.font = .systemFont(ofSize: 26, weight: .black)
        title.textColor = PhoneViewController.ink
        title.textAlignment = .center
        stack.addArrangedSubview(title)

        if Hub.demoTV {
            fakeTV.backgroundColor = .black
            fakeTV.clipsToBounds = true
            fakeTV.layer.cornerRadius = 10
            fakeTV.heightAnchor.constraint(equalTo: fakeTV.widthAnchor, multiplier: 9.0 / 16.0).isActive = true
            stack.addArrangedSubview(caption("Pretend TV (test only):"))
            stack.addArrangedSubview(fakeTV)
        }

        stack.addArrangedSubview(caption("The TV now. Tap this picture to press buttons on the TV:"))
        tvPic.backgroundColor = .black
        tvPic.contentMode = .scaleAspectFit
        tvPic.layer.cornerRadius = 12
        tvPic.clipsToBounds = true
        tvPic.heightAnchor.constraint(equalTo: tvPic.widthAnchor, multiplier: 9.0 / 16.0).isActive = true
        stack.addArrangedSubview(tvPic)

        let grid = UIStackView()
        grid.axis = .vertical; grid.spacing = 8; grid.distribution = .fillEqually
        let rows: [[(String, String)]] = [
            [("▶️  PLAY", "play"), ("🐰  WARM-UP", "warm"), ("👍  He did it", "did")],
            [("⚙️  Settings", "gear"), ("🔊  Sound", "sound"), ("ع / EN", "lang")],
            [("🏠  Start", "home"), ("👆  Tap play", "touch"), ("❓  TV help", "help")],
        ]
        for r in rows {
            let h = UIStackView(); h.axis = .horizontal; h.spacing = 8; h.distribution = .fillEqually
            for (label, act) in r { h.addArrangedSubview(bigButton(label, act)) }
            grid.addArrangedSubview(h)
        }
        stack.addArrangedSubview(grid)

        stack.addArrangedSubview(caption("Camera (only on the phone). Stand Minu so all his dots show:"))
        camPic.backgroundColor = UIColor(red: 0.13, green: 0.15, blue: 0.23, alpha: 1)
        camPic.contentMode = .scaleAspectFit
        camPic.layer.cornerRadius = 12
        camPic.clipsToBounds = true
        camPic.transform = CGAffineTransform(scaleX: -1, y: 1)   // a mirror, like the game on the TV: move right, see right
        camPic.heightAnchor.constraint(equalTo: camPic.widthAnchor, multiplier: 9.0 / 16.0).isActive = true
        stack.addArrangedSubview(camPic)
        // the live camera (every frame) with the body lines, over the old still picture
        camLive.translatesAutoresizingMaskIntoConstraints = false
        camPic.superview?.addSubview(camLive)
        NSLayoutConstraint.activate([camLive.leadingAnchor.constraint(equalTo: camPic.leadingAnchor), camLive.trailingAnchor.constraint(equalTo: camPic.trailingAnchor),
                                     camLive.topAnchor.constraint(equalTo: camPic.topAnchor), camLive.bottomAnchor.constraint(equalTo: camPic.bottomAnchor)])
        camLabel.text = "Camera starts when you press PLAY or WARM-UP."
        camLabel.font = .systemFont(ofSize: 17, weight: .bold)
        camLabel.textColor = PhoneViewController.ink
        camLabel.numberOfLines = 0
        camLabel.textAlignment = .center
        stack.addArrangedSubview(camLabel)
        pageLabel.font = .systemFont(ofSize: 13, weight: .regular)
        pageLabel.textColor = .gray
        pageLabel.textAlignment = .center
        stack.addArrangedSubview(pageLabel)

        tvPic.onTouch = { fx, fy, phase in Hub.shared.tap(fx, fy, phase) }
    }
    private func caption(_ s: String) -> UILabel {
        let l = UILabel(); l.text = s; l.numberOfLines = 0
        l.font = .systemFont(ofSize: 15, weight: .semibold); l.textColor = PhoneViewController.ink.withAlphaComponent(0.8)
        return l
    }
    private func bigButton(_ title: String, _ act: String) -> UIButton {
        let b = UIButton(type: .system)
        b.setTitle(title, for: .normal)
        b.titleLabel?.font = .systemFont(ofSize: 17, weight: .heavy)
        b.titleLabel?.adjustsFontSizeToFitWidth = true
        b.titleLabel?.minimumScaleFactor = 0.6
        b.setTitleColor(.white, for: .normal)
        let colors: [String: UIColor] = ["play": UIColor(red: 0.30, green: 0.77, blue: 0.42, alpha: 1), "warm": UIColor(red: 1, green: 0.44, blue: 0.63, alpha: 1)]
        b.backgroundColor = colors[act] ?? UIColor(red: 0.18, green: 0.55, blue: 0.95, alpha: 1)
        b.layer.cornerRadius = 16
        b.heightAnchor.constraint(equalToConstant: 58).isActive = true
        b.accessibilityIdentifier = act
        b.addAction(UIAction { [weak self] _ in
            if act == "help" { self?.showTVHelp(); return }
            Hub.shared.action(act) { r in NSLog("BD action \(act): \(r)") }
        }, for: .touchUpInside)
        return b
    }

    // MARK: updates from the hub
    func showTVPicture(_ img: UIImage) { tvPic.image = img }
    func showCamera(_ img: UIImage, live: Bool, dot: String) {
        camPic.image = img
        let d = dot.replacingOccurrences(of: " ", with: "").lowercased()
        if !live { camLabel.text = "Camera starts when you press PLAY or WARM-UP." }
        else if d.contains("4cc46a") || d.contains("76,196,106") { camLabel.text = "✅  I can see Minu." }
        else if d.contains("ffd23f") || d.contains("255,210,63") { camLabel.text = "🟡  Step back so I can see all of him, head to feet." }
        else if d.contains("ff6b6b") || d.contains("255,107,107") { camLabel.text = "🔴  I can't see Minu. Point the camera at him." }
        else { camLabel.text = "📷  Camera is on." }
    }
    /// the phone's own camera picture with the body dots (0 nobody, 1 partly seen, 2 whole body)
    func showCameraNative(_ img: UIImage?, state: Int) {
        camLabel.text = state == 2 ? "✅  I can see Minu." : state == 1 ? "🟡  Step back so I can see all of him, head to feet." : "🔴  I can't see Minu. Point the camera at him."
    }
    func pageChanged(_ page: String) {
        if !Hub.shared.isOnTV && page == "game" { showTip(seconds: 15) }
        pageLabel.text = page == "warmup" ? "Now: Copy the Bunny warm-up" : page == "game" ? "Now: Bunny Dash" : "" }
}

/// Image view that reports touches as 0..1 positions on the picture (ignoring the black bars).
final class TouchMirrorView: UIImageView {
    var onTouch: ((CGFloat, CGFloat, String) -> Void)?
    override init(frame: CGRect) { super.init(frame: frame); isUserInteractionEnabled = true; isMultipleTouchEnabled = false }
    convenience init() { self.init(frame: .zero) }
    required init?(coder: NSCoder) { fatalError() }
    private func norm(_ t: UITouch) -> (CGFloat, CGFloat) {
        let p = t.location(in: self)
        var r = bounds
        if let img = image, img.size.width > 0, img.size.height > 0 {
            let s = min(bounds.width / img.size.width, bounds.height / img.size.height)
            let w = img.size.width * s, h = img.size.height * s
            r = CGRect(x: (bounds.width - w) / 2, y: (bounds.height - h) / 2, width: w, height: h)
        }
        return (min(1, max(0, (p.x - r.minX) / r.width)), min(1, max(0, (p.y - r.minY) / r.height)))
    }
    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) { if let t = touches.first { let (x, y) = norm(t); flash(); onTouch?(x, y, "down") } }
    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) { if let t = touches.first { let (x, y) = norm(t); onTouch?(x, y, "move") } }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { if let t = touches.first { let (x, y) = norm(t); onTouch?(x, y, "up") } }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { if let t = touches.first { let (x, y) = norm(t); onTouch?(x, y, "up") } }
    private func flash() { alpha = 0.7; UIView.animate(withDuration: 0.25) { self.alpha = 1 } }
}
