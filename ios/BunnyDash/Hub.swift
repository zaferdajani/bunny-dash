import UIKit
import WebKit
import AVFoundation

/// Owns the one game web view and moves it between the phone and the TV.
/// The game keeps running (camera, body tracking, sound) while it moves, so nothing restarts.
final class Hub: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    static let shared = Hub()
    static let siteURL = URL(string: "https://zaferdajani.github.io/bunny-dash/web/index.html?app=ios")!   // the new game (web/)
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
        let ucc = WKUserContentController()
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
    }

    func start() {
        guard !started else { return }
        started = true
        // ask for the camera once, up front, on the phone (so no question ever pops up on the TV)
        AVCaptureDevice.requestAccess(for: .video) { _ in
            DispatchQueue.main.async { self.load() }
        }
    }
    func load() { webView.load(URLRequest(url: Hub.siteURL, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 25)) }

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
        if let u = URL(string: "https://zaferdajani.github.io/bunny-dash/web/index.html?app=ios") { webView.load(URLRequest(url: u)) }   // then: PHONE = CAMERA, TV = GAME, and type the TV's number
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
