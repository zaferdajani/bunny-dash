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

    // Screen Mirroring shows this phone's screen on the TV, exactly like Safari does. The app no longer takes the TV
    // as a separate screen: iOS's web engine treats a web view moved into a TV-only window as hidden and silences
    // all of its sound (no music, songs or voice on the phone or the TV). Mirroring keeps the sound.
    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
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
