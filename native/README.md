# Bunny Dash native apps (iOS + Android)

The game is one web app (`../web`). These files wrap it in a real app with [Capacitor](https://capacitorjs.com):
the whole game (code, art, sound, the body-tracking model) is inside the app, so it works with no internet.
The camera is used through the web view's own camera API, so the game code is identical in the browser and in the app.

**Status: not built or run yet.** The config and the Android workflow were written without an Android or iOS
toolchain to try them on. Treat the first build as a test.

## Android (phone, tablet, Android TV / Google TV box)

Build on GitHub: Actions → **Android app** → Run workflow. It produces `BunnyDash-debug.apk` (install by opening the
file on the device; allow "install unknown apps"). Or locally, with Android Studio installed:

    cd native && npm install && npx cap add android && npm run android

After `npx cap add android`, add the camera permission to `android/app/src/main/AndroidManifest.xml`
(the workflow does this automatically):

    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />

## iPhone / iPad

Needs a Mac with Xcode (or a macOS GitHub runner) and, for the App Store, a paid Apple Developer account:

    cd native && npm install && npx cap add ios && npm run ios

Add to `ios/App/App/Info.plist`: `NSCameraUsageDescription` = "Bunny Dash uses the camera to see you move.
The picture stays on this device."

The older shell in `../ios` is separate: it loads the game from the website and already does the
"TV shows only the game over AirPlay, phone shows the camera and buttons" trick. Keep using it for the LG TV
until the same second-screen code is moved into the Capacitor iOS project.

## TV screen from the native app

- **AirPlay / HDMI / Smart View / Chromecast screen mirroring:** mirror the device; the game fills the TV.
- **TV with a web browser or the Android app on a TV box:** open the game there, choose nothing; on the phone choose
  *PHONE = CAMERA, TV = GAME* and type the 4-digit number the TV shows. Only body-point numbers travel.
- A native shell can also hand body points to a second web view itself: define `window.BDNative = { send(msg),
  onMessage(fn) }` before the game loads (see `web/js/engine/link.js`).
