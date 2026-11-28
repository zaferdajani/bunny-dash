import UIKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // play the game's music and voice even when the silent switch is on
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)
        return true
    }

    // The phone gets the camera + controls. When Screen Mirroring is on, iOS hands us the TV as its own screen.
    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        if connectingSceneSession.role == .windowExternalDisplayNonInteractive {
            let c = UISceneConfiguration(name: "TV", sessionRole: connectingSceneSession.role)
            c.delegateClass = TVSceneDelegate.self
            return c
        }
        let c = UISceneConfiguration(name: "Phone", sessionRole: connectingSceneSession.role)
        c.delegateClass = PhoneSceneDelegate.self
        return c
    }
}

final class PhoneSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let ws = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: ws)
        let vc = PhoneViewController()
        w.rootViewController = vc
        w.makeKeyAndVisible()
        window = w
        UIApplication.shared.isIdleTimerDisabled = true
        Hub.shared.start()
    }
    func sceneDidBecomeActive(_ scene: UIScene) { UIApplication.shared.isIdleTimerDisabled = true }
}

/// The TV (AirPlay / cable) as a second screen: it shows only the game.
final class TVSceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let ws = scene as? UIWindowScene else { return }
        window = Hub.shared.attachTV(scene: ws)
    }
    func sceneDidDisconnect(_ scene: UIScene) {
        Hub.shared.detachTV()
        window = nil
    }
}
