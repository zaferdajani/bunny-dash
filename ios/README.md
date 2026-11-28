# Bunny Dash iPhone app

A real iPhone app version of Bunny Dash. When Screen Mirroring to the TV is on, **the TV shows only the game**, and the phone shows the camera, Minu's dots and big grown-up buttons. Without a TV it works on the phone alone, like the website.

Download the newest app file: **https://github.com/zaferdajani/bunny-dash/releases/latest/download/BunnyDash.ipa**

## Install on the iPhone from a Windows laptop

**One-time setup (about 10 minutes)**

1. On the laptop, open the **Microsoft Store**, search **Apple Devices** and install it. (Or install **iTunes** from apple.com/itunes, *not* from the Microsoft Store.) This lets the laptop talk to the iPhone.
2. Download **Sideloadly for Windows** from **https://sideloadly.io** and install it.
3. Download **BunnyDash.ipa** from the link above.

**Put the app on the iPhone**

4. Plug the iPhone into the laptop with its cable. Unlock the iPhone. If it asks **"Trust This Computer?"**, tap **Trust** and type your passcode.
5. Open **Sideloadly**. Your iPhone shows at the top.
6. **Drag BunnyDash.ipa** into the big box in Sideloadly.
7. Type your normal **Apple ID email** in the Apple ID box, then press **Start**. Type your Apple ID password when it asks (and the 6-digit code if your phone shows one). Wait for **Done**.

**First time only, on the iPhone**

8. **Developer Mode:** Settings → **Privacy & Security** → scroll to the bottom → **Developer Mode** → turn it on → **Restart**. After the restart, tap **Turn On** and type your passcode.
9. **Trust the app:** Settings → **General** → **VPN & Device Management** → tap your Apple ID email → **Trust** → **Trust**.
10. Open **Bunny Dash** from the Home Screen. Tap **OK** when it asks for the camera.

**Every 7 days**

With a free Apple ID, the app stops opening after 7 days. Just plug in the iPhone, open Sideloadly, drag in BunnyDash.ipa and press Start again (steps 4 to 7). It takes about a minute, and Minu's settings stay.

## Mac instead

Same steps, but skip step 1: download **Sideloadly for Mac** from sideloadly.io, plug in the iPhone, drag in the .ipa, type your Apple ID and press Start. Then do steps 8 to 10 on the iPhone.

## Playing on the TV

1. iPhone and LG TV on the same Wi-Fi.
2. Swipe down from the top-right corner of the iPhone → **Screen Mirroring** → pick the LG TV.
3. Open Bunny Dash. The TV shows only the game. The phone shows "Bunny is on the TV", a small picture of the TV (tap it to press the TV's buttons), the camera with Minu's dots, and buttons: PLAY, WARM-UP, He did it, Settings, Sound, ع / EN, Start.
4. Stand the phone 2 to 3 metres from Minu, back camera facing him.

## G-Guard TV (Google TV, no AirPlay)

G-Guard TVs run Google TV with Chromecast built in, but no AirPlay, so the "TV shows only the game" trick above does not work on them. Use the TV's web browser instead:

1. On the G-Guard TV: open the **Google Play Store**, search **TV Bro**, install it (free). Open TV Bro and type `zaferdajani.github.io/bunny-dash/tv.html` (do this once, then save it as a bookmark).
2. The TV shows a 4-digit number.
3. On the iPhone: open Bunny Dash, tap the 📺 button on the start screen → **My TV has no AirPlay (G-Guard)**. (Or in Safari: `zaferdajani.github.io/bunny-dash/remote.html`.) Type the number.
4. Press **OK** on the TV remote once so the TV can play sound.
5. Use the phone buttons (PLAY, WARM-UP, He did it…). Stand the phone 2–3 m from Minu, back camera facing him.

The phone and the TV must be on the same Wi-Fi. Only body dots (numbers) go to the TV, no video.

## How it works (for developers)

- `BunnyDash/` UIKit app, iOS 16+. One `WKWebView` runs the live web game (https://zaferdajani.github.io/bunny-dash/, MediaPipe Pose from its CDN), so game updates reach the app without reinstalling. It needs the internet.
- When iOS gives the app an external display scene (`UIWindowSceneSessionRoleExternalDisplayNonInteractive`, i.e. Screen Mirroring / AirPlay), the same web view moves to the TV window. The game keeps running there, including the camera. `Inject.js` hides the small camera picture on the TV and sends a small camera + skeleton picture to the phone every 0.18 s. The phone shows a live snapshot of the TV and forwards taps on it as pointer events and clicks.
- `.github/workflows/ios.yml` builds an unsigned `.ipa` on a macOS runner (XcodeGen + xcodebuild, `CODE_SIGNING_ALLOWED=NO`), takes simulator screenshots, uploads both as artifacts and attaches the .ipa to a GitHub Release.
- Test-only launch arguments: `-BDDemoTV` (pretend TV inside the phone screen), `-BDDemoTap` (presses Tap play through the remote-tap path).
