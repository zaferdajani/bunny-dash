# Bunny Dash: Technical Handover

A body-controlled runner and "Copy the Bunny" warm-up for Minu (4½, autistic, hyperlexic): he jumps, ducks and steps in real life to play. Documented from the shipped web source for a rebuild in LÖVE (Lua) or a better-suited engine.

Prepared for Zafer Al Dajani, 29 November 2026, to hand to a coding AI (Claude). The Lua reference files are in `lua-reference/` beside this file.

## Contents

- How to use this document
- 1 Overview, audience and therapy goals
    - 1.1 Who the game is for
    - 1.2 Therapy design rules (keep these in any engine)
    - 1.3 The web codebase this document describes
- 2 Camera & engine decision
    - 2.1 The family's real set-up (design for this)
    - 2.2 Can LÖVE get camera and pose? (findings)
    - 2.3 Engines with first-class camera, pose, mic and speech (comparison)
    - 2.4 Recommendation for Bunny Dash
    - 2.5 Sources (checked 28–29 November 2026)
- 3 Bunny Dash game spec (engine-neutral)
    - 3.1 Features and modes
    - 3.2 Screen flow and state machine
    - 3.3 Game rules and timings
    - 3.4 UI layout
    - 3.5 Warm-up "Copy the Bunny"
    - 3.6 Settings (grown-ups corner) and stored data
    - 3.7 Audio and assets
- 4 Algorithms (engine-neutral, exact parameters)
    - 4.1 Camera, lens and pose model (Bunny Dash)
    - 4.2 Landmarks and visibility gates
    - 4.3 One Euro filter
    - 4.4 Body features and stand-still calibration
    - 4.5 Jump detector (small hops of a 4-year-old)
    - 4.6 Duck and lane-step detection
    - 4.7 Warm-up move checks
- 5 Port guide: LÖVE 2D (Lua), and mapping to other engines
    - 5.1 What maps directly
    - 5.2 What LÖVE does not have, and what to do instead
    - 5.3 Camera and pose input: three ways
    - 5.4 Audio: procedural music and sound effects
    - 5.5 Graphics: pseudo-3D track or real 3D
    - 5.6 Project structure (LÖVE)
    - 5.7 Module APIs (what each piece promises)
    - 5.8 Network protocol (JSON over UDP)
    - 5.9 Build order with acceptance tests
    - 5.10 Platform notes
    - 5.11 If you switch engine: where each piece goes
- 6 Known issues, lessons learned and untested items
    - 6.1 Lessons from the web versions (do not repeat these)
    - 6.2 Untested or uncertain items
- Appendix A: warm-up routine (exact content)
    - A.1 Bunny Dash warm-up routine (11 steps, in order)
- Appendix B: warm-up voice lines (EN / AR)
- Appendix C: licences
- Appendix D: files in the pack


# How to use this document

This is a self-contained brief for **Bunny Dash**. A coding agent should be able to rebuild the game without opening the original JavaScript. Read it in this order:

1. **Chapter 1** (audience and therapy goals). These are design rules, not decoration. A port that breaks them (a buzzer on a wrong answer, long sessions, uploading the child's voice or picture) is a failed port.
2. **Chapter 2 (camera & engine decision)** starts with an **instruction block for Claude**. Follow it before writing game code: check the research, prototype the camera path, then choose LÖVE or the recommended engine.
3. **Chapters 3 and 4** are **ENGINE-NEUTRAL**: the game spec (screens, state machine, rules, timings, warm-up, settings, assets) and the algorithms (camera and lens, landmarks, One Euro filter, calibration, jump/duck/lane detection, warm-up checks) with exact constants and tested Lua.
4. **Chapter 5** is the LÖVE port guide, plus a table that maps every piece to Unity, Godot and Defold.
5. **Chapter 6** lists lessons from real iPhones and TVs and what is still untested; the **appendices** hold the content lists, licences and the files in the pack.

**Conventions.** Pose coordinates are MediaPipe-normalised: `x` and `y` in 0..1 of the *raw, un-mirrored* camera image, `y` grows downward. "Torso" = vertical distance between the shoulder midpoint and the hip midpoint. Times are milliseconds unless marked `s`.


# 1 Overview, audience and therapy goals

## 1.1 Who the game is for
Minu is 4½, autistic and **hyperlexic**: he reads words early (often before he understands them) and he is **echolalic** (he repeats what he hears). Speech therapy for children like him relies on lots of short, repeated, playful practice with toys, picture cards and movement games. Both games turn that practice into play he wants to repeat, at home, on a phone mirrored to the TV, with a parent next to him.

| Game | What it trains | Core loop |
|---|---|---|
| **Talking Me** | Spoken words and phrases, requesting, answering WH and yes/no questions, pronouns (I/you), self-modelling | His own photo becomes a talking face. The game (a bear or bunny buddy) asks or shows; he says or taps the answer; his face replays *his own recording* in a cute higher voice while the written words light up. |
| **Bunny Dash** | Gross-motor imitation, following spoken directions (jump, left, right, hands up…), body awareness, early reading of action words | A 3D endless runner: the bunny runs down a three-lane road; the child **jumps, squats, or steps left/right in real life** (camera body tracking) to clear obstacles and collect letters that spell words. A "Copy the Bunny" warm-up with a song comes first. |

## 1.2 Therapy design rules (keep these in any engine)
These come from the research page written for the project ("Talking Me speech-therapy plan for Minu") and are baked into the shipped code.

1. **Model what the child should say, from his side.** The game says "I want juice", never "Do you want juice?". An echolalic child repeats what he hears, so the thing he hears must be the right thing to say. The Me & You mode, the "I clap!" line after a Bunny Says move, and the full-sentence answers after YES/NO all follow this.
2. **Show the written words while they are spoken** (hyperlexia support). Every modelled phrase is displayed big, word by word, with a karaoke highlight timed to the audio. Always pair words with a picture and a meaning.
3. **Self-modelling.** Children learn well from watching themselves do a skill correctly. Talking Me plays back *his own* voice and face; the best tries are kept (on the device) and replayed in the Star Show.
4. **No-fail design.** There is never a buzzer, a "wrong", a score loss or a game over. A miss gets a soft two-note "boop", "Try again!", the answer modelled again, and after 2 tries "Good try! ⭐" and the game moves on as if he succeeded. In Bunny Dash a bump only wobbles the bunny and slows it briefly; an "assist" mode makes the bunny float over an obstacle as soon as any jump is detected.
5. **Reward functional phrases, not empty repetition.** Requests get the thing (the toy flies out and animates), answers get praise, actions get applause.
6. **Short sessions with a grown-up.** Talking Me shows a break reminder after 10 minutes of activity play ("short sessions (5–10 minutes) work best"). WHO guidance: at most 1 hour of screen time a day under 5. The games are designed to be played together.
7. **Grown-up escape hatches everywhere.** "⭐ He said it!" / "👍 He did it" buttons let the parent accept an answer the machine missed. Settings sit behind a **1-second press-and-hold on ⚙️** so the child cannot open them.
8. **Bilingual: English and Arabic** (Jordanian/Levantine wording in the warm-up). Every line, card and voice clip exists in both. Arabic UI is right-to-left. One language at a time.
9. **Privacy: everything stays on the device.** The face photo, his voice recordings and the camera picture are never uploaded. Speech checking runs on the device (Whisper in WebAssembly). The TV link sends only body-point numbers, never video. Keep this in the port: no cloud speech APIs, no analytics.

## 1.3 The web codebase this document describes

| | Bunny Dash (web build) |
|---|---|
| Tech | three.js r16x 3D scene + Canvas 2D overlay; MediaPipe Tasks Vision 0.10.14 Pose Landmarker (lite/full, float16, VIDEO mode) |
| Files | `src/1-head.html` (markup/CSS), `src/2-classifier.js` (move classifier, ~320 lines), `src/3-game.js` (game, ~900 lines), `src/4-tv.js` (AirPlay attempt), `src/5-screen.js` (TV-browser mode); `src/warmup/*` (warm-up page); `build.sh`/`build-warmup.sh` concatenate into `index.html` / `warmup.html`; `remote.html`, `tv.html` |
| Tests | Node unit tests (`classifier.test.js`, `warmup-moves.test.js`, `jump-bench.js`) + Puppeteer screenshot / e2e tests with synthetic skeletons |
| Wrappers | iOS app (UIKit + WKWebView, external-display scene) built unsigned by GitHub Actions, sideloaded with Sideloadly |


# 2 Camera & engine decision


**INSTRUCTION TO CLAUDE (read before writing any game code)**

1. **Check and update this research first.** It was done in late November 2026. Engines, plugins and OS versions move fast. Open every source in §2.5, check the current versions, and search for anything newer (a LÖVE camera module, a Defold MediaPipe extension, a new Unity or Godot pose plugin, iOS/Android changes). Write down what changed before you choose.
2. **Build the camera path first, as a throw-away prototype, before any gameplay.** Acceptance: on the target device (the iPhone, and the laptop webcam if used), **33 body points per frame at ≥ 30 fps with < 100 ms delay** from a movement to the updated point, and the ported jump detector finds **≥ 9 of 10 small hops** with **0 false jumps** in 60 s of standing and marching.
3. **If LÖVE cannot pass that test on the target device, stop using LÖVE for that part.** Switch to the recommended engine in §2.4 and port the spec. Chapters marked **ENGINE-NEUTRAL** (game spec, algorithms, content, lessons) describe *behaviour and numbers*, not engine code, and apply unchanged to any engine. The Lua modules are a tested reference implementation; translate them line by line (C#, GDScript, Swift or Dart) and reuse their test cases.
4. Keep the privacy rules in every engine: camera frames, the photo and voice recordings never leave the device; only body-point numbers may travel over the home Wi-Fi.



## 2.1 The family's real set-up (design for this)

| Device | What it means for the build |
|---|---|
| **iPhone on iOS 18.7** | The main camera and microphone. Any iPhone app must be built on a Mac with Xcode: the family has no Mac, so builds run on a **cloud Mac** (GitHub Actions `macos` runner, which the current Bunny Dash repo already uses to make an unsigned `.ipa`, or Unity Build Automation) and are installed with **Sideloadly** from the Windows laptop (free Apple ID: re-install every 7 days). The exact iPhone model is unknown: on-device Whisper with Metal needs iPhone 12 or newer (whisper.unity); MediaPipe Pose lite runs ~18 ms/frame on an iPhone 12 CPU. |
| **Windows laptop** | Development machine. Can run Unity, Godot, Defold, LÖVE and Python companions natively, build Android/Android-TV APKs and Windows games, and drive a TV by **HDMI** (works with both TVs, no AirPlay needed). Cannot build or sign iOS apps by itself. |
| **LG TV with AirPlay 2** | Can show an iPhone app's **second screen** (Screen Mirroring turns the TV into an external display; an app that supports external displays shows *only the game* there while the phone shows camera and grown-up buttons). Plain mirroring of a single-screen app shows the phone screen with black bars. |
| **G-Guard Google TV (no AirPlay)** | Runs Android TV apps (sideloaded APK). Has no camera, so the iPhone (or an Android phone) must act as the sensor and send body points over Wi-Fi, or the laptop drives it by HDMI. |


## 2.2 Can LÖVE get camera and pose? (findings)

**Short answer: not by itself.** LÖVE has no camera module in 11.5 (the current stable release, December 2023) and none is listed for the unreleased 12.0. Its modules cover audio *recording*, graphics, sound, threads, touch and video *files* (Ogg Theora only), but no camera capture, and there is no maintained community camera library; forum attempts (2011, 2016) were Windows-only patches that never landed. Every route below therefore adds native code or a second program.

| Route | How it works | Platforms | Smoothness / delay | App-store / sideload | Verdict |
|---|---|---|---|---|---|
| **A. Companion process on a PC** | `pose_server.py` (MediaPipe Tasks for Python + OpenCV webcam) sends 33 points per frame over UDP (or ENet) to LÖVE on `127.0.0.1` | Windows/macOS/Linux | Good: pose lite ~10–20 ms, UDP on localhost < 1 ms; total ~50–80 ms camera-to-screen; LÖVE renders at 60 fps independently | Not an app; runs on the laptop. TV by HDMI | **Works well, easiest.** Needs the laptop next to the TV and a webcam (≥ 90° lens best) |
| **B. Phone as sensor + LÖVE on laptop / Android TV** | A small native phone app (Swift + MediaPipeTasksVision, or the existing iOS WKWebView wrapper plus a UDP bridge) sends points over Wi-Fi to LÖVE | iPhone sensor; LÖVE on Windows or Android TV | Good to fair: + 10–60 ms Wi-Fi jitter; use the sender's timestamp for velocities | Phone app: sideload via Sideloadly (built on a cloud Mac). LÖVE APK sideloaded on the Google TV | Works; two apps to maintain |
| **C. Native plugin inside LÖVE on the phone** | Add Obj-C/Swift (iOS) or Kotlin/C++ (Android) camera + MediaPipe code to the love-ios Xcode / love-android Gradle project; expose C functions and call them with **LuaJIT FFI** (`ffi.cdef` + `ffi.C`), or send to `127.0.0.1` UDP from a native thread | iOS, Android | Can be smooth (same MediaPipe speed), but you own the camera session, threading, rotation and permissions | iOS: LÖVE must be built from source in Xcode (cloud Mac), then sideloaded. LuaJIT runs without its JIT on iOS (interpreter mode), which is fast enough for this game logic. The zlib licence is App-Store-friendly; a store release needs a paid Apple Developer account (US$99/year) | **Possible but the most custom work**; no examples of MediaPipe-in-LÖVE exist |
| **D. LuaJIT FFI to MediaPipe C/C++ or OpenCV directly** | Build MediaPipe's C API / OpenCV as shared libraries and call them from Lua | Desktop mostly | Fine on desktop | Building MediaPipe for each platform is hard (Bazel); OpenCV alone has no 33-point pose model | Not recommended: Route A gives the same result with far less work |
| **E. love.js (LÖVE in the browser) + JavaScript MediaPipe** | love.js runs LÖVE compiled to WebAssembly; Love.js-Api-Player lets Lua call JavaScript (e.g. `getUserMedia`, MediaPipe web) through a promise bridge | Any browser | Worse than today's web game: love.js uses plain Lua (no LuaJIT/FFI), the bridge passes data through files, threads need special headers | Web only | **No gain** over the current JavaScript games |

**Result for LÖVE:** the camera problem has a solid answer only on a **PC with a webcam (Route A)**. A phone-only LÖVE game needs Route C (custom native MediaPipe code in Obj-C/Swift and Kotlin), which is exactly the work that other engines already provide as ready plugins. This is a weak point of LÖVE for this project.


## 2.3 Engines with first-class camera, pose, mic and speech (comparison)

Ratings: ●●● ready-made and maintained, ●● possible with a plugin or some native code, ● only with significant custom native work.

**Table 1: camera, pose, face and speech**

| Engine (language) | Camera + body pose (33 points?) | Face landmarks | Mic + on-device speech-to-text |
|---|---|---|---|
| **LÖVE 11.5 (Lua)** | ● no camera; PC companion (Route A) or own native plugin | ● (companion or manual dots) | Mic ●●● (`RecordingDevice`); STT ● (whisper.cpp via FFI, own build) |
| **Defold 1.14 (Lua)** | ●● official `extension-camera` (macOS, iOS, Android; **not Windows**), frames as a buffer in Lua; **no MediaPipe extension**: write one (native extensions accept CocoaPods/SPM and Gradle deps, so `MediaPipeTasksVision` / `tasks-vision` can be pulled in) | ●● same custom extension | Mic ●● (needs an extension); STT ● |
| **Unity 6 (C#)** | ●●● **MediaPipe Unity Plugin** (homuler, v0.16.3 Nov 2025, MediaPipe 0.10.22, Unity 6): PoseLandmarker on iOS, Android, Windows (Windows experimental), same 33 points; alternatives: ARKit body tracking via AR Foundation (A12+, rear camera only, 91 joints), Sentis/Inference Engine for own ONNX models | ●●● FaceLandmarker in the same plugin; ARKit face tracking (TrueDepth, front) | Mic ●●● (`Microphone`, iOS "Prepare for recording"); STT ●●● **whisper.unity** (whisper.cpp; iOS Metal on iPhone 12+, Android ARM64) |
| **Godot 4.7 (GDScript/C#)** | ●● `CameraFeed`: Linux, macOS, Android (since 4.5), iOS with the official camera plugin; **not Windows**. Pose via **GDMP** (MediaPipe GDExtension, v0.6 Sep 2025, Android/iOS/desktop) | ●● GDMP FaceLandmarker | Mic ●●● (`AudioEffectCapture`); STT ●● (community whisper.cpp GDExtensions; verify) |
| **Solar2D (Lua)** | ● camera preview/photo plugins only, no live frames or pose | ● | ●● |
| **Flutter + Flame (Dart)** | ●● `camera` + `google_mlkit_pose_detection` (33 points, iOS 15+ and Android) | ● ML Kit **face mesh is Android-only**; face *detection* contours on both | Mic ●● (`record` pkgs); STT ●● (whisper.cpp bindings) |
| **Native Swift + SpriteKit/SceneKit (iOS only)** | ●●● Apple Vision `VNDetectHumanBodyPoseRequest` (19 joints, no heels/toes) or MediaPipeTasksVision via Swift Package Manager (33 points); ARKit body (A12+) | ●●● Vision face landmarks, ARKit face, MediaPipe | Mic ●●● (AVAudioEngine); STT ●●● **WhisperKit** (v1.1.1 Oct 2026) or Apple's speech recognizer (may go online) |
| **React Native / Expo (TypeScript)** | ●● VisionCamera v5 (Nov 2026) + community frame-processor pose plugins (`vision-camera-pose-landmarks-plugin`, `expo-pose-landmarks`; small projects) | ●● | ●● |

**Table 2: platforms, TV, smoothness, cost and ease**

| Engine (language) | iOS / Android / Windows | TV: AirPlay 2nd screen / Android TV | Smoothness | Licence / cost | Easy for Claude? |
|---|---|---|---|---|---|
| **LÖVE 11.5 (Lua)** | ●● / ●● / ●●● (mobile builds from source) | ● / ●● (APK runs on Android TV) | ●●● for 2D; 3D via g3d etc. | zlib, free | ●●● for game code, ● for native parts |
| **Defold 1.14 (Lua)** | ●●● / ●●● / ●●● (iOS bundling only on a Mac) | ● (no second-screen API) / ●● | ●●● 2D, good 3D | Defold License, free | ●● (Lua game code; native extension in Obj-C/Kotlin) |
| **Unity 6 (C#)** | ●●● / ●●● / ●●● (iOS via cloud Mac) | ●●● `Display.displays[1]` gives the AirPlay screen as a second display on iOS / ●●● Android TV build option | ●●● 3D and 2D, 60 fps on phones | Personal free up to US$200k revenue; Runtime Fee cancelled; splash optional in Unity 6 | ●●● (huge docs and examples; C#) |
| **Godot 4.7 (GDScript/C#)** | ●●● / ●●● / ●●● (iOS export needs a Mac) | ● no external-display support on iOS / ●● Android | ●●● | MIT, free | ●● (good docs; GDMP is a one-person project) |
| **Solar2D (Lua)** | ●● / ●● / ●● | ● | ●● | MIT, free | ● |
| **Flutter + Flame (Dart)** | ●●● / ●●● / ●● | ● (needs native code for AirPlay 2nd screen) / ●● | ●● 2D (Flame); 3D weak | BSD/MIT, free | ●●● |
| **Native Swift + SpriteKit/SceneKit (iOS only)** | ●●● / — / — | ●●● `UIScreen` external display / — (needs a separate Android TV app) | ●●● | Apple tools free; sideload | ●●● Swift, but iOS only |
| **React Native / Expo (TypeScript)** | ●●● / ●●● / ● | ● / ●● | ●● (games are not its strength) | MIT, free | ●●● |

**What the table shows:** only **Unity** has *every* piece ready-made and maintained for this project: MediaPipe pose with the same 33 points (so every threshold in this document stays valid), face landmarks, on-device Whisper, microphone, a real AirPlay second screen on iPhone, and Android TV and Windows builds from one project. Godot is close but lacks the AirPlay second screen and relies on a one-person MediaPipe plugin. Defold is the only *Lua* engine that is a real option, but its MediaPipe part must be written by hand. Native Swift is excellent on the iPhone but cannot serve the Google TV or the laptop.


## 2.4 Recommendation for Bunny Dash

**Bunny Dash needs live, smooth, full-body tracking at 30 fps with low delay. LÖVE alone cannot provide that on the iPhone. Recommended engine: Unity 6 (C#) with the MediaPipe Unity Plugin.**

- **Why Unity:** the plugin gives the *same* MediaPipe Pose Landmarker (lite/full, 33 points, VIDEO mode) that the web game uses, so every number in §4 works unchanged. Unity renders the 3D runner smoothly (no need for a pseudo-3D road), and one project builds for **iPhone, Android TV (G-Guard), Android phones and Windows**. On the iPhone, `Display.displays[1]` gives the **AirPlay screen as a second display**: the LG TV shows only the game while the phone shows the camera picture and grown-up buttons. That is the "TV shows only the game" behaviour the family wanted and the web version could never reach.
- **Set-up 1 (main): iPhone + LG TV (AirPlay).** The iPhone app runs camera, pose and game; Screen Mirroring to the LG TV makes it the second display.
- **Set-up 2: G-Guard Google TV.** Install the Android TV build of the same project on the TV (sideload the APK). The iPhone app switches to "sensor mode" and sends body points over Wi-Fi with the protocol in §5.8; the TV app runs the game.
- **Set-up 3: Windows laptop + webcam + HDMI** (testing, or play on either TV): the Windows build uses the plugin's webcam input (Windows support is marked experimental: check it in the prototype; if weak, use the Python companion from Route A over UDP).
- **iPhone builds:** export from Unity on Windows, build the `.ipa` on a cloud Mac (GitHub Actions `macos` runner, as the current repo already does, or Unity Build Automation), install with Sideloadly.
- **If the owner wants to stay with Lua:** (1) **LÖVE on the Windows laptop + Python companion + webcam + HDMI** (Route A) is smooth and cheap but needs the laptop by the TV, and the phone is not the camera. (2) **Defold** is the only Lua engine that can run the camera on the phone (official camera extension), but someone must write the MediaPipe native extension (Obj-C/Swift for iOS, Kotlin for Android), and it has no AirPlay second-screen API (the TV would show a mirrored phone screen). Choose Defold only if keeping Lua matters more than ready-made parts.

```mermaid
flowchart TB
    subgraph P["iPhone app (Unity)"]
      CAM[Back camera<br/>ultra-wide] --> MP[MediaPipe Pose lite<br/>33 points, 30 fps]
      MP --> CL[Move classifier<br/>jump / duck / lane]
      CL --> GAME[Runner game]
      GAME --> D1[Phone screen:<br/>camera + grown-up buttons]
      GAME --> D2[Display 2 = LG TV<br/>via AirPlay: game only]
      MP -. sensor mode, UDP Wi-Fi .-> GT
    end
    subgraph G["G-Guard Google TV (Unity Android TV build)"]
      GT[Receive points] --> CL2[Same classifier] --> GAME2[Runner game]
    end
```


## 2.5 Sources (checked 28–29 November 2026)

| Topic | Source |
|---|---|
| LÖVE modules (no camera) | https://www.love2d.org/wiki/love · LÖVE 12.0 (unreleased) changes: https://www.love2d.org/wiki/12.0 · latest release 11.5 (Dec 2023): https://github.com/love2d/love/releases |
| LÖVE camera attempts | https://love2d.org/forums/viewtopic.php?t=3632 · https://love2d.org/forums/viewtopic.php?t=82946 |
| LÖVE iOS native code via FFI | https://love2d.org/forums/viewtopic.php?t=82925 · love-android 11.5a: https://github.com/love2d/love-android |
| love.js JavaScript bridge | https://github.com/MrcSnm/Love.js-Api-Player |
| MediaPipe Pose Landmarker (iOS, Android, Python) | https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker · iOS guide: https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/ios · releases: https://github.com/google-ai-edge/mediapipe/releases |
| MediaPipe speed on iPhone | https://dev.to/diyoraharshit52/mediapipe-on-ios-what-the-docs-leave-out-22bl (lite ≈ 18 ms/frame on iPhone 12 CPU) |
| MediaPipe Unity Plugin | https://github.com/homuler/MediaPipeUnityPlugin · v0.16.3 (8 Nov 2025): https://github.com/homuler/MediaPipeUnityPlugin/releases/tag/v0.16.3 |
| Unity on-device inference (Sentis / Inference Engine) | https://docs.unity3d.com/Packages/com.unity.ai.inference@2.5/manual/upgrade-guide.html |
| Unity iOS second display (AirPlay) | https://discussions.unity.com/t/ios-and-multidisplay-does-it-work-at-all/1553142 · https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/display |
| whisper.unity | https://github.com/Macoron/whisper.unity (1.4.0, iOS Metal, Android ARM64) |
| Unity pricing | https://unity.com/products/unity-personal · https://unity.com/blog/unity-is-canceling-the-runtime-fee |
| Unity iOS builds from Windows | https://docs.unity.com/en-us/build-automation · https://docs.github.com/en/actions/how-tos/deploy/deploy-to-third-party-platforms/sign-xcode-applications |
| ARKit body tracking | https://developer.apple.com/documentation/arkit/arbodytrackingconfiguration |
| Godot camera | https://docs.godotengine.org/en/4.5/classes/class_camerafeed.html · Android CameraFeed PR: https://github.com/godotengine/godot/pull/106094 · iOS plugins: https://github.com/godotengine/godot-ios-plugins |
| Godot + MediaPipe (GDMP) | https://github.com/j20001970/GDMP/releases · demo: https://github.com/j20001970/GDMP-demo |
| Godot iOS external display (not supported) | https://forum.godotengine.org/t/external-monitor-support-on-ios-exports/93923 |
| Defold camera extension | https://defold.com/extension-camera/ · https://github.com/defold/extension-camera |
| Defold native extensions | https://defold.com/manuals/extensions/ · iOS bundling needs a Mac: https://defold.com/llms/manuals/ios.md · release 1.14.1: https://defold.com/2026/11/10/Defold-1-14-1/ · licence: https://defold.com/license/ |
| Solar2D camera plugins | https://www.solar2dplugins.com/plugins/android-custom-camera-preview |
| Flutter ML Kit | https://pub.dev/packages/google_mlkit_pose_detection · face mesh (Android only): https://pub.dev/packages/google_mlkit_face_mesh_detection |
| Apple Vision body pose | https://developer.apple.com/documentation/vision/vndetecthumanbodypose3drequest · WWDC23: https://developer.apple.com/videos/play/wwdc2023/111241/ |
| WhisperKit | https://github.com/argmaxinc/WhisperKit |
| whisper.cpp | https://github.com/ggml-org/whisper.cpp |
| React Native VisionCamera + pose | https://github.com/mrousavy/react-native-vision-camera · https://www.npmjs.com/package/vision-camera-pose-landmarks-plugin |


# 3 Bunny Dash game spec (engine-neutral)

**ENGINE-NEUTRAL.** This chapter describes what the player sees and the exact rules and timings of the shipped web game. It applies to any engine. Where the port should deliberately differ, the text says **PORT**.


## 3.1 Features and modes

| Mode / feature | Description |
|---|---|
| **PLAY WITH MY BODY** | Camera body tracking. Calibration (stand still in a box for 3 s) → "3 little jumps" hop calibration (skippable) → the run. Moves: real jump → bunny jumps; real squat → bunny ducks; step/hop left or right → bunny changes lane. |
| **TOUCH** | Same game with taps and swipes (tap or swipe up = jump, swipe down = duck, swipe left/right = lane) and keyboard (arrows / WASD / space). Also the automatic fallback if the camera or the pose model fails. |
| **🐰 WARM-UP ("Copy the Bunny")** | Separate page (`warmup.html`). Bunny's intro song (19.5 s), then Bunny demonstrates 11 moves while a cartoon "ME" mirrors the child live; each move is checked and celebrated. Ends with "You are ready! Let's play!" and returns to the game with one big LET'S PLAY button. Also a **WATCH ONLY** dance-along mode with no camera. |
| **Word game inside the run** | A target word (MINU, CAT, SUN, JUMP, STAR, BUNNY, DOG, RUN, HOP, MOON, TREE, FROG) is shown in the HUD. Floating letters appear on the road; collecting the next letter lights it; completing the word shows it huge with confetti and the voice spells it ("M, I, N, U. minu!"). |
| **Spoken cues** | 2.1–3.2 s before an obstacle, a big arrow + word appears (⬆ JUMP! orange, ⬇ DUCK! purple, ⬅ LEFT! pink, ➡ RIGHT! blue) and the phone's voice says "Jump!", "Duck!", "Go left!", "Go right!" (EN) or "اقفز", "انزل", "يسار", "يمين" (AR). |
| **TV display** | (a) Screen Mirroring (AirPlay) from Safari; (b) the iOS app moves the game to the external display and keeps camera + controls on the phone; (c) **TV-browser mode** for Google TV / Android TV: the TV opens `tv.html`, the phone opens `remote.html`, a 4-digit code pairs them over WebRTC and only body points travel. |
| **Grown-ups corner** | Press-and-hold ⚙️ for 1 s. See §3.6. |
| **Languages** | English / Arabic toggle (ع / EN button). |


## 3.2 Screen flow and state machine

```mermaid
stateDiagram-v2
    [*] --> Setup
    Setup --> Play_touch: TOUCH
    Setup --> CameraStart: PLAY WITH MY BODY
    Setup --> Warmup: WARM-UP (warmup.html)
    CameraStart --> Play_touch: camera or model failed<br/>("Let's play with touch!")
    CameraStart --> Calib_stand
    Calib_stand --> Calib_stand: moved / out of box (timer resets)
    Calib_stand --> Calib_hops: 3 s still in box<br/>+ calibrate() ok
    Calib_stand --> CantSee: 20 s without success<br/>(TRY AGAIN / TOUCH buttons)
    Calib_hops --> Play_body: 3 hops, or >=2 hops after 12 s,<br/>or 14 s timeout, or Skip
    Play_body --> Paused: child not seen for 1.2 s<br/>("Come back in the box!")
    Paused --> Play_body: seen again for 0.5 s
    Play_body --> Setup: grown-ups: Start screen
    Play_touch --> Setup: grown-ups: Start screen
    Warmup --> Setup_go: "Let's play!" -> index.html?go=body
    Setup_go --> CameraStart: tap LET'S PLAY
```

Game mode values in code: `setup | calib | play | paused`. `G.input` is `touch | body`. The world keeps scrolling slowly (speed 3) on the setup screen with the bunny turned toward the viewer and swaying.


## 3.3 Game rules and timings

**World.** Three lanes at x = −2.2, 0, +2.2 (`LANE = 2.2`). The bunny stays at z = 0; objects spawn at z = −72 and move toward +z at the current speed. Fog from 45 to 80 units, horizon colour `#fff3d6`. Camera: perspective FOV 55° (62° if aspect < 1.5), at (0, 4.9, 7.6) looking at (0, 0.6, −10); it follows the bunny sideways (`camera.x → 0.35·bunny.x`, look-at x = 0.25·bunny.x).

| Parameter | slow (default) | normal | fast |
|---|---|---|---|
| Run speed (units/s) | 6.5 | 9 | 12 |
| Gap between obstacles (s) | 4.6 | 3.5 | 2.7 |
| Cue warning before arrival (s) | 3.2 | 2.6 | 2.1 |

- **Speed** = base × `boost` × (0.55 while slowed). `boost` starts at 1 and grows +0.015 per cleared obstacle, capped at 1.25. A bump slows the run to 55% for 1.4 s.
- **Spawning.** First obstacle after 2.2 s. Next obstacle every `GAP / boost` seconds; items spawn halfway between obstacles. Obstacle type comes from a **shuffle bag** containing every enabled type twice (`jump`, `duck`, `block`), refilled when empty, so types are balanced and never long streaks.
- **Obstacles.** `jump`: a log with mushrooms or a flowering hedge across all lanes. `duck`: a rainbow arch (bars at y 1.55–2.2) or a leafy branch at y 1.75. `block`: a giant mushroom, gift box or friendly rock pile in **the lane the bunny is in**; at normal/fast speed, 35% chance a second adjacent lane is blocked too.
- **Resolution** happens when an obstacle reaches z ≥ −0.2: jump cleared if `cleared` (assist) or bunny y > 0.55; duck cleared if ducking; block cleared if the bunny's lane is not blocked. Clear → sparkle burst, "great" chime, every 3rd clear the banner "GREAT!" and voice. Fail → "OOPS!" banner, wobble, slow-down, the obstacle squishes away. **No lives, no game over.**
- **Cue logic.** The nearest unresolved obstacle within `CUE_T` seconds shows its cue; for a block the cue points to the nearest free lane. A cue is spoken once per obstacle.
- **Bunny physics.** Jump: `vy = 9.2`, gravity 24 units/s². **Easy timing (assist, default on):** if a jump happens while a jump obstacle is pending inside `CUE_T + 0.4 s`, the obstacle is marked cleared and the bunny *floats* at y ≈ 1.75 (bobbing) until the obstacle passes z > 1.2. Same for duck: the duck is held until the obstacle passes. Touch duck lasts 0.9 s. Lane change eases with `x += (target − x)·min(1, 9·dt)`, tilting the bunny.
- **Items.** Between obstacles: 45% a letter (only if no letter is pending) at y 1.3, 25% a fruit, otherwise a row of 4 stars 2.2 units apart; lane random (or centre if sideways moves are off). Collect radius: |z| < 0.8, |x − lane| < 1.1, |bunnyY + 0.9 − itemY| < 1.4. Star +1, fruit +2, letter +3 stars. Correct next letter advances the word; a finished word shows the big word 2.4 s, confetti, party sound, spelled by voice, next word after 1.8 s.


## 3.4 UI layout

- **Setup screen:** title, three numbered steps (mirror the phone to the TV; put the phone 2–3 m away facing Minu, screen toward you; step back until the whole body is in the box), big green **PLAY WITH MY BODY**, **TOUCH**, pink **🐰 WARM-UP**, 📺 TV help, ع/EN, a grown-up privacy note ("the camera picture stays on this phone").
- **HUD while playing:** star counter (top-left, pulses on collect), the word with collected letters coloured and the next letter highlighted (top centre), 🔊 mute and ⚙️ hold-button (top-right), the cue arrow+word (centre; shifted to 33% / 67% for left/right), banners ("GO!", "GREAT!", "OOPS!"), a picture-in-picture camera view (30 vw wide for 16:9) with the skeleton, a dashed lane-zone guide and a yellow hip baseline.
- **Calibration overlay:** the camera picture large, a dashed box (x 28–72%, y 4–96% of the picture) that is pink until the child is inside and green when OK, a big message ("Stand in the box", "Move to the middle", "Step back – show your feet", "Stand still…") and a 3-2-1 countdown with ticks.
- **Paused overlay:** "Come back in the box!".
- Landscape is required ("Turn the phone sideways" overlay in portrait).


## 3.5 Warm-up "Copy the Bunny"

**Stage:** a 2D canvas split in two: **BUNNY** (left stage, cartoon bunny rig that performs demo animations) and **ME** (right stage, a cartoon kid driven live by the child's pose, with a cute face that blinks and grins on success). Top: progress dots (one per routine step), star counter. Big word label with an icon for the current move (e.g. "🙌 HANDS UP"). A progress ring under ME fills while a hold pose is held.

**Sequence:**

```mermaid
flowchart TD
    A[START tapped] --> B[Bunny's Song 19.5 s<br/>Bunny hops in, dances, lyrics light up word by word]
    B --> C["Bunny waves: 'Hi! I'm Bunny! Let's move together. Do it like me!'"]
    C --> D{Child visible?}
    D -- no --> D1["hint 'Step back so I can see you!'<br/>repeat spoken line every 8 s<br/>(grown-up 👍 skips)"] --> D
    D -- yes --> E[Next move in ROUTINE]
    E --> F[Bunny demos the move + says the line<br/>first 2 moves add 'Do it like me!']
    F --> G{Checker done within<br/>6.5 s / 7.5 s / 7.5 s?}
    G -- yes --> H["Praise: chime + clap + confetti + star flies<br/>Bunny claps, ME grins, 'Yay! Great job!' (cycles 5 lines)"]
    G -- no, attempt 1 --> I["'Watch me again!' + demo at 0.8x speed"] --> G
    G -- no, attempt 2 --> J["'Let's do it together!' + demo"] --> G
    G -- no, attempt 3 --> K["'Good try! Next one!' (never a fail)"]
    H --> L{More moves?}
    K --> L
    L -- yes --> E
    L -- no --> M["Bunny dances, confetti, star total<br/>'You are ready! Let's play!' → LET'S PLAY / AGAIN"]
```

**Routine order** (owner's order first): JUMP, LEFT, RIGHT, HANDS ON HEAD, HANDS UP, HANDS DOWN, TURN AROUND, then the song block "Head, shoulders, knees and toes!" → HEAD, SHOULDERS, KNEES, TOES (Appendix A.8).

**Song:** `assets/song-en.m4a` / `song-ar.m4a`, 19.47 s, bar = 2.667 s (90 bpm, 4/4) over the CC0 "Children's March Theme". Six lyric lines with start times (s) 2.747, 5.413, 8.08, 10.747, 13.413, 16.08 (see `song.json`): "Hop, hop, hop! Here comes Bunny!", "Bunny, Bunny, bouncy and funny!", "Jump up high and touch the sky!", "Hop to the left, hop to the right!", "Clap your hands, one, two, three!", "Come and move along with me!". Bunny's animation plan follows the song (enter → dance → jump → leftright → clap). Words light up in proportion to elapsed time within each line.

**Demo animation system:** each demo is a list of keyframes `[time, pose, {ox, oy, sx}]` (pose = 13 rig joints in body units, origin hip middle, torso = 1, y down; `ox/oy` = body offset, `sx` = horizontal scale used to fake turning around). Interpolation uses smoothstep easing; the last keyframe time is the loop length. A hop is: STAND → CROUCH (0.25 s) → AIR (0.45 s, oy −0.75) → CROUCH (0.65 s) → STAND (0.9 s). Sideways hops move `ox` by ±1.7 body units. Full keyframe tables are in `src/warmup/2-moves.js` (`STAND`, `UP`, `HALFUP`, `HEAD`, `SHOULD`, `KNEES`, `TOES`, `CROUCH`, `AIR`, `CLAP_A/B`, `WAVE_A/B` and `DEMOS`); port them verbatim as Lua tables.

**ME avatar:** built from the live landmarks: points are converted to square units (x × image aspect), mirrored (so the child sees himself like a mirror; ⇄ flip swaps), normalised to the standing torso, and side jumps are exaggerated a little so they read on screen. The face is drawn procedurally (big round head, hair cap with tuft, sparkly eyes with highlights, rosy cheeks, small nose, smile); expressions `happy | blink | win`.


## 3.6 Settings (grown-ups corner) and stored data

Opened by holding ⚙️ for 1 s (a fill bar shows progress; key `p` on desktop).

| Setting | Values (default **bold**) | Effect |
|---|---|---|
| Speed | **slow** / normal / fast | Table in §3.3 |
| Moves | jump ✓, duck ✓, sides ✓ | Which obstacle types spawn; sides off locks the centre lane |
| Body sensitivity | low / **normal** / high | Multiplies all body thresholds: low ×1.35, normal ×1, high ×0.72 (warm-up checker: ×1.25 / ×1 / ×0.75) |
| Helpers | easy timing ✓, spoken cues ✓, music ✓ | Assist float/hold; voice cues; music loop |
| Which camera | **back wide 0.5×** / back normal / front | Lens choice (see §4.1) |
| Camera | small picture ✓, skeleton ✓, flip left/right ✗ | PiP, skeleton overlay, swap lane direction |
| Language | **English** / العربية | |
| Buttons | 🎯 small hops (redo hop calibration), recalibrate, Start screen, Back to play | |
| Info lines | live stats (stars, clears, bumps, counts per move, current rise vs needed threshold, side offset) and camera info (lens label, resolution, zoom and min zoom, model + ms per frame, dots seen /33) | |

**Stored on the device** (`localStorage`): `bd_settings` = JSON of all settings above (`speed, sens, mJump, mDuck, mSide, assist, voice, music, sound, pip, skel, flip, cam, lang`, shared by the game and the warm-up); `bd_tv_result`, `bd_tv_video` (AirPlay test answers); `bd_remote_code`, `bd_remote_lens` (phone remote); `sessionStorage bd_screen`, `bd_code` (TV-browser role/code). Hop calibration is kept in memory for the session only. **PORT:** persist settings with `love.filesystem.write("settings.json", …)`; also persist the hop thresholds per child.


## 3.7 Audio and assets

| Asset | Source / how made | Licence | Notes for LÖVE |
|---|---|---|---|
| Game music (runner) | Synthesised live: 4-bar loop, C major, 120 bpm, 8th notes (0.25 s), triangle melody + sine octave, sine bass on beats 1 and 3 (+fifth), high-passed noise shaker on off-beats; music bus gain 0.22, master 0.5 | own code | Render once to OGG, or synthesise into a `SoundData` at startup and loop a static Source. Melody/bass MIDI tables are in `3-game.js` (`MEL`, `BASS`). |
| SFX (jump, dash, duck, star, fruit, letter, great, bump, party, tick) | Synthesised oscillator blips with pitch slides (e.g. jump = 380→900 Hz sine 0.25 s + 760→1500 Hz triangle) | own code | Pre-render to small WAVs or generate `SoundData` procedurally (§5.4). |
| Spoken cues in the run | Phone TTS (`speechSynthesis`, rate 0.95, pitch 1.3) | — | **PORT:** replace with pre-recorded clips from the same TTS pipeline as the warm-up (Kokoro EN, Piper AR). |
| `assets/music-march.m4a` | "Children's March Theme", Cleyton Kauffman, opengameart.org/content/childrens-march-theme; loops seamlessly every 64 s | **CC0** | Warm-up background; ducked to 0.10 while Bunny talks, 0.30 otherwise. Convert to OGG (LÖVE cannot decode AAC/m4a). |
| `assets/clap.m4a` | "Well Done" (people clapping), qubodup, opengameart.org/content/well-done | **CC0** (relicensed from CC-BY 3.0 by the author 2024-10-05) | Convert to OGG/WAV. |
| `assets/song-en.m4a`, `song-ar.m4a` + `song.json` | Bunny's Song: TTS-sung lines laid over the march | march CC0; voices see below | Convert to OGG; keep `song.json` timings. |
| `voice-warmup/en|ar/*.mp3` (24 lines each: hello, see, like, up, down, jump, left, right, turn, onhead, song, head, shoulders, knees, toes, yay1–5, again, together, try, ready) | EN: **Kokoro-82M** voice `af_heart`, pitched +3.5 semitones (child-like). AR: **Piper** `ar_JO-kareem-medium`, pitched +5 semitones | Kokoro model **Apache-2.0**; Piper engine MIT; the *kareem* voice's training data (github.com/AliMokhammad/arabicttstrain) has **no licence stated**: fine for family use, check before any commercial release | LÖVE 11 decodes MP3; OGG is safer on all platforms. Text of every line: Appendix B. |
| `tv/airplay-check.mp4` | 12 s bunny test video for the AirPlay test | own | Not needed in the port. |
| 3D models | All procedural three.js primitives (spheres, boxes, cylinders, cones, flat-shaded Lambert): bunny with ears, feet, arms, fluffy tail and a red backpack with a star; trees, flowers, mushrooms, fences, clouds, hills; obstacles listed in §3.3 | own code | **PORT:** draw as 2D sprites (pre-render once, or paint simple vector art) for the pseudo-3D road (§5.5). |


# 4 Algorithms (engine-neutral, exact parameters)

**ENGINE-NEUTRAL.** The numbers and rules here apply to any engine. The Lua code is a complete, tested reference: `oneeuro.lua`, `classifier.lua` and `warmup_checker.lua` (in `lua-reference/`) were run against synthetic skeletons and matched the original JavaScript on the same sequences (standing still: 0 events; 3 small hops of ~4% body height: 3 jumps; marching: 0 jumps; squat: 1 duck; a step to his left: lane −1). In another engine, translate them line by line and reuse the test cases.


## 4.1 Camera, lens and pose model (Bunny Dash)

- **Lens choice** (`cam` setting). *wide* (default): open the back camera (`facingMode: environment`, 1280×720 ideal, 30 fps). After permission, list the video devices and switch to the widest back lens by label: "Back Ultra Wide Camera" first, else "Back Dual Wide Camera" / "Back Triple Camera". Then apply the **minimum zoom** the track reports (0.5× on lenses that expose it). *back*: back camera at zoom 1. *front*: selfie camera. The browser hands frames **un-mirrored for every lens**; mirroring is only a display choice.
- **Placement:** phone in landscape 2–3 m from the child, back camera facing him, whole body (head to feet) in view.
- **Pose model:** MediaPipe Pose Landmarker **lite** float16 at **30 fps** on its own timer, separate from the 60 fps render loop (`setTimeout(loop, max(5, 1000/30 − processing time))`). Options: VIDEO mode, 1 pose, detection / presence / tracking confidence 0.4 (low so a small, far child is still found). GPU delegate with CPU fallback. If after 6 s of calibration the whole body was never seen, quietly load the **full** model; if the full model's median frame time over 40 frames exceeds 80 ms (< ~12 fps), switch back to lite. (Warm-up: same. Talking Me Bunny Says: lite, confidence 0.5, ≥ 55 ms between frames, front camera 480×360 by default.)
- **Why MediaPipe Pose:** 33 landmarks including heels and toes (needed for "both feet off the ground"), per-point visibility, runs on phones in real time, Apache-2.0. For the port, use the same model via MediaPipe Tasks (Python, Android, iOS) so every threshold here stays valid.


## 4.2 Landmarks and visibility gates

MediaPipe index → use:

| Index | Point | Used for |
|---|---|---|
| 0 | nose | head height, body height, CoM (weight 0.15), "touch your nose", head centre fallback, facing check (turn) |
| 1–6 | eye points | head top (body height) |
| 7, 8 | ears | head centre (hands on head) |
| 11, 12 | shoulders | torso, CoM (0.25), duck, lane centre, turn (shoulder width sign), shoulders target |
| 13, 14 | elbows | avatar only |
| 15, 16 | wrists | all hand moves (up/down/head/shoulders/knees/toes, clap, wave, plane, nose) |
| 23, 24 | hips | torso, CoM (0.5), jump rise, duck, lane centre |
| 25, 26 | knees | knees/toes targets, avatar |
| 27, 28 | ankles | foot lift (flight), CoM (0.1 when feet visible), body height |
| 29–32 | heels, foot index | foot lift fallback, lowest foot (body height), "feet visible" |

**Visibility gates:** body core requires 11, 12, 23, 24 with visibility > 0.35; feet/head points count when > 0.3; warm-up checker uses > 0.2; Bunny Says > 0.4.


## 4.3 One Euro filter

Each tracked scalar (hip y, shoulder y, nose y, ankle y, CoM y) goes through its own One Euro filter with **minCutoff = 1.5 Hz, beta = 0.45, dCutoff = 1.0 Hz**. dt is clamped to [1/120, 0.12] s; a gap > 150 ms snaps to the new value with zero velocity ("snap, don't spike"). The filter's derivative is reused as the vertical velocity.

*File: `lua-reference/oneeuro.lua`*

```lua
-- One Euro filter (Casiez et al. 2012), exactly as tuned in Bunny Dash.
-- Times are in milliseconds (like the web code); values are image-normalised y.
local OneEuro = {}
OneEuro.__index = OneEuro

local function alpha(dt, cutoff)
  local tau = 1 / (2 * math.pi * cutoff)
  return 1 / (1 + tau / math.max(dt, 1e-3))
end

-- Bunny Dash uses OneEuro.new(1.5, 0.45, 1.0) for hip, shoulder, nose, ankle and centre-of-mass y.
function OneEuro.new(minCutoff, beta, dCutoff)
  return setmetatable({minCutoff = minCutoff or 1.4, beta = beta or 0.4, dCutoff = dCutoff or 1.0,
                       x = nil, dx = 0, t0 = nil, primed = false}, OneEuro)
end

function OneEuro:reset(x, t) self.x, self.dx, self.t0, self.primed = x, 0, t, x ~= nil end

function OneEuro:filter(x, t)
  if x == nil or x ~= x then return self.x end                 -- nil or NaN: keep last value
  if not self.primed or self.t0 == nil then
    self.x, self.dx, self.t0, self.primed = x, 0, t, true; return x
  end
  local gap = (t - self.t0) / 1000
  if gap > 0.15 then self.x, self.dx, self.t0 = x, 0, t; return x end   -- long gap: snap, don't spike
  local dt = math.max(1 / 120, math.min(0.12, gap))
  self.t0 = t
  local rawDx = (x - self.x) / dt
  self.dx = self.dx + alpha(dt, self.dCutoff) * (rawDx - self.dx)
  local cutoff = self.minCutoff + self.beta * math.abs(self.dx)
  self.x = self.x + alpha(dt, cutoff) * (x - self.x)
  return self.x
end

function OneEuro:value() return self.x end
function OneEuro:vel() return self.dx end        -- units per second (image y grows DOWN, so + = moving down)

return OneEuro
```


## 4.4 Body features and stand-still calibration

Per frame (`feat`): `sh` = mean shoulder y, `hip` = mean hip y, `cx` = mean x of the four core points, `torso = |hip − sh|` (reject if < 0.02), `feet` visible = an ankle visible and ≥ 2 foot points visible and the lowest one above y 0.99, `head` visible = any of 0, 1, 4, 7, 8 visible. `bodyH = lowestFoot − headTop` when head and feet are visible, else `2.8 × torso` (min 0.05). Centre of mass proxy `com` = weighted mean of hip (0.5), shoulders (0.25), nose (0.15), ankles (0.1, only when the feet are visible).

**Calibration:** during the "stand in the box" phase, keep the last 1.5 s of features. "In the box" = `0.28 < cx < 0.72`. The 3-second countdown runs only while the child is seen and in the box (reset if not OK for > 0.4 s). At 3 s, `calibrate()` needs ≥ 8 frames and a hip-y spread < 0.3 torso (else "Stand still" and restart); the baseline is the average of every feature. The baseline then **slowly follows** the child (rate 0.02 per frame, 0.01 for x) only while he stands still in the middle lane.


## 4.5 Jump detector (small hops of a 4-year-old)

A 4-year-old's hop is 3–5 cm and lasts ~150 ms. The detector is relative and multi-cue:

- **Rise** of CoM, hip and shoulders above the *standing baseline*, divided by body height (distance-independent). The larger of the One-Euro-filtered rise and a lag-free **3-frame median** of the raw value is used.
- **Upward velocity** in body heights/s: the larger of the filter derivative and 0.85 × a raw finite difference over the 280 ms history window.
- **Flight:** with feet visible, **both** ankles must rise above `ank` threshold *and* CoM rise > 0.8 × disp. One foot up (marching, stepping) is not a jump.
- **Thresholds** (× sensitivity: low 1.35, normal 1, high 0.72): `disp = 0.030` body heights (≈ 3 cm on a 105 cm child, min 0.016), `vel = 0.17` body heights/s (min 0.10), `ank = 0.8 × disp`. After hop calibration they come from his own hops.
- **Fire** when `(strong or hopped)` and > 500 ms since the last jump (refractory period), where `strong = rise > disp and vel > velT and hip rise > 0.45·disp and shoulder rise > 0.35·disp and (feet not visible or flight)`, `hopped = flight and rise > 0.9·disp and vel > 0.7·velT and the same hip/shoulder rise`. One extra confirming frame is required unless `hopped` or `rise > 1.25 × disp` (≈ 1 frame of latency).
- **Air state** ends after ≥ 200 ms when rise < 0.45 × disp, or after 1.2 s. Ducks cannot start within 400 ms of a jump/landing.

```mermaid
stateDiagram-v2
    [*] --> idle: calibrated
    idle --> air: JUMP: rise and speed over threshold,<br/>hips + shoulders up, both feet up,<br/>>500 ms since last jump
    air --> idle: landed (>200 ms and<br/>rise <0.45 disp) or 1.2 s
    idle --> duck: DUCK: shoulders drop<br/>>0.38 torso, 2 frames
    duck --> idle: drop <0.2 torso,<br/>2 frames
```

**Hop calibration ("Now do 3 little jumps"):** right after stand-still calibration (skippable; also from the grown-ups corner "🎯 small hops"). While on, jumps are not fired; instead each hop's **peak rise and peak velocity** are recorded. A hop starts when `rise > min(0.016, 0.7·disp)` and `vel > 0.05`; its peak is recorded when the rise falls below half the peak, at least 350 ms after the previous peak. It finishes at 3 peaks, or after 12 s with ≥ 2 peaks, or at 14 s. With ≥ 2 peaks: `disp = clamp(0.55 × smallest peak rise, 0.018, 0.07)`, `vel = clamp(0.45 × smallest peak velocity, 0.10, 0.5)`. "I learned your jump!" is shown.


## 4.6 Duck and lane-step detection

Measured in **torso units** against the baseline, × sensitivity `s`:

- **Duck on:** shoulder drop > 0.38 s and (hip drop > 0.12 s or shoulder drop > 0.65 s), for 2 consecutive frames, not within 400 ms of a jump. **Duck off:** shoulder drop < 0.2 s for 2 frames. Losing the child for > 1 s releases a held duck.
- **Lanes:** `dx = (cx − baseline cx) / torso`; positive `dx` (picture right) is the **child's own left** for both front and back cameras looking at him, so lane = −sign(dx) (⇄ flip negates). From the centre, enter a side when |dx| > 0.6 s; from a side, go back to the centre when the offset toward that side drops below 0.35 s, or jump straight to the other side when it passes 0.6 s the other way. A new zone must hold for 2 frames. Zone edges are drawn in the PiP for the grown-up.

*File: `lua-reference/classifier.lua`*

```lua
-- Bunny Dash move classifier, ported 1:1 from src/2-classifier.js.
-- Input: 33 MediaPipe pose landmarks {x=,y=,visibility=} (1-based Lua index = MediaPipe index + 1),
--        raw (NOT mirrored) camera image coordinates 0..1, y down. t in milliseconds.
-- Output events: {type="jump"} | {type="duck", on=bool} | {type="lane", lane=-1|0|1}
--                | {type="hopcal", event="peak"|"done", ...}
local OneEuro = require("oneeuro")
local C = {}
C.__index = C

local SENS = {low = 1.35, normal = 1.0, high = 0.72}
local function lm_(lm, i) return lm[i + 1] end          -- MediaPipe index -> Lua table slot
local function median3(arr, x)
  arr[#arr + 1] = x; if #arr > 3 then table.remove(arr, 1) end
  local s = {}; for i = 1, #arr do s[i] = arr[i] end; table.sort(s)
  return s[math.floor(#s / 2) + 1]
end

function C.new(opts)
  local o = {sensitivity = "normal", flip = false, minVis = 0.35, footVis = 0.3}
  for k, v in pairs(opts or {}) do o[k] = v end
  return setmetatable({o = o, base = nil, calib = {}, state = "idle", zone = 0, cand = 0, candN = 0,
    duckN = 0, upN = 0, lastJump = -1e9, airEnd = -1e9, hist = {}, lastSeen = -1e9, pend = 0,
    hopThresh = nil, hopVel = nil, hopPeaks = {}, hopOn = false, hop = nil, filt = nil,
    rawCom = {}, rawHip = {}, rawSh = {}, debug = nil}, C)
end

function C:k() return SENS[self.o.sensitivity] or 1 end

local function vis(lm, i) local p = lm_(lm, i); if not p then return 0 end; return p.visibility or 1 end

-- Body features from one frame. Returns nil if shoulders/hips are not trustworthy.
function C:feat(lm)
  if not lm or #lm < 29 then return nil end
  local o = self.o
  local function v(i) return vis(lm, i) > o.minVis end
  local function fv(i) return vis(lm, i) > o.footVis end
  if not (v(11) and v(12) and v(23) and v(24)) then return nil end
  local L = function(i) return lm_(lm, i) end
  local sh  = (L(11).y + L(12).y) / 2
  local hip = (L(23).y + L(24).y) / 2
  local cx  = (L(11).x + L(12).x + L(23).x + L(24).x) / 4
  local torso = math.abs(hip - sh)
  if torso < 0.02 then return nil end                      -- a far child on the ultra-wide lens can be ~0.05 tall
  local footY = {}
  for _, i in ipairs({27, 28, 29, 30, 31, 32}) do if fv(i) then footY[#footY + 1] = L(i).y end end
  local maxFoot = -1; for _, y in ipairs(footY) do if y > maxFoot then maxFoot = y end end
  local feet = (fv(27) or fv(28)) and #footY >= 2 and maxFoot < 0.99
  local head = false
  for _, i in ipairs({0, 1, 4, 7, 8}) do if fv(i) and L(i).y > 0.01 then head = true end end
  local nose = v(0) and L(0).y or (fv(1) and L(1).y or (sh - torso * 0.5))
  local ankL = fv(27) and L(27).y or (fv(29) and L(29).y or (fv(31) and L(31).y or nil))
  local ankR = fv(28) and L(28).y or (fv(30) and L(30).y or (fv(32) and L(32).y or nil))
  local ank = (ankL and ankR) and (ankL + ankR) / 2 or (ankL or ankR)
  local headY = nose
  for _, i in ipairs({0, 1, 2, 4, 5}) do if vis(lm, i) > o.footVis and L(i).y < headY then headY = L(i).y end end
  local footLo = (#footY > 0) and maxFoot or ank
  local bodyH = (head and feet and footLo) and math.max(0.05, footLo - headY) or math.max(0.05, torso * 2.8)
  -- centre-of-mass proxy: hips carry most weight, ankles help confirm a hop
  local s, w = 0, 0
  local function add(y, wt) if y then s = s + y * wt; w = w + wt end end
  add(hip, 0.5); add(sh, 0.25); add(nose, 0.15); add(ank, feet and 0.1 or 0)
  local com = (w > 0) and s / w or hip
  return {sh = sh, hip = hip, cx = cx, torso = torso, full = feet and head, nose = nose,
          ank = ank, ankL = ankL, ankR = ankR, bodyH = bodyH, com = com, feetVis = (feet and ank ~= nil) or false}
end

function C:thresh()
  local s = self:k()
  local disp = (self.hopThresh or 0.030) * s
  local vel  = (self.hopVel or 0.17) * s
  return {disp = math.max(0.016, disp),                    -- fraction of standing body height (~3 cm on a 105 cm child)
          vel  = math.max(0.10, vel),                      -- body heights per second
          ank  = math.max(0.016, (self.hopThresh or 0.030) * 0.80 * s)}
end

function C:resetFilt(b, t)
  local f = function() return OneEuro.new(1.5, 0.45, 1.0) end
  self.filt = {hip = f(), sh = f(), nose = f(), ank = f(), com = f()}
  if not b then return end
  t = t or 0
  self.filt.hip:reset(b.hip, t); self.filt.sh:reset(b.sh, t)
  self.filt.nose:reset(b.nose or b.sh, t)
  self.filt.ank:reset(b.ank or (b.hip + b.torso), t)
  self.filt.com:reset(b.com or b.hip, t)
end

-- ---- stand-still calibration: call every frame for ~3 s while the child stands in the box ----
function C:addCalibFrame(lm, t)
  local f = self:feat(lm)
  if not f then return {seen = false, full = false, inBox = false} end
  f.t = t; self.calib[#self.calib + 1] = f
  while #self.calib > 0 and t - self.calib[1].t > 1500 do table.remove(self.calib, 1) end
  return {seen = true, full = f.full, inBox = f.cx > 0.28 and f.cx < 0.72}
end

function C:calibrate()
  local s = self.calib
  if #s < 8 then return false end
  local function avg(key)
    local sum, n = 0, 0
    for _, b in ipairs(s) do if b[key] ~= nil then sum = sum + b[key]; n = n + 1 end end
    return n > 0 and sum / n or nil
  end
  local torso = math.max(avg("torso"), 0.025)
  local lo, hi = math.huge, -math.huge
  for _, b in ipairs(s) do lo = math.min(lo, b.hip); hi = math.max(hi, b.hip) end
  if hi - lo > 0.3 * torso then return false end           -- was moving: try again
  local bodyH = math.max(avg("bodyH") or torso * 2.8, 0.05)
  self.base = {sh = avg("sh"), hip = avg("hip"), cx = avg("cx"), torso = torso, bodyH = bodyH, nose = avg("nose"),
               ank = avg("ank"), ankL = avg("ankL"), ankR = avg("ankR"), com = avg("com") or avg("hip")}
  self.state, self.zone, self.cand, self.candN = "idle", 0, 0, 0
  self.hist, self.calib, self.pend, self.duckN, self.upN = {}, {}, 0, 0, 0
  self.rawCom, self.rawHip, self.rawSh = {}, {}, {}
  self:resetFilt(self.base, s[#s].t)
  return true
end

-- ---- small-hop calibration ("now do 3 little jumps") ----
function C:startHopCalib(t)
  if not self.base then return false end
  self.hopOn = true
  self.hop = {peaks = {}, t0 = t or 0, lastPeak = -1e9, up = false, peak = 0, peakVel = 0}
  self.state, self.pend = "idle", 0
  return true
end

function C:applyHopPeaks(peaks)
  if not peaks or #peaks < 2 then return false end
  local d, v = {}, {}
  for i, p in ipairs(peaks) do d[i] = p.disp; v[i] = p.vel end
  table.sort(d); table.sort(v)
  -- a little under the smallest hop, so the next one still counts, but above jitter
  self.hopThresh = math.max(0.018, math.min(0.07, d[1] * 0.55))
  self.hopVel    = math.max(0.10,  math.min(0.5,  v[1] * 0.45))
  self.hopPeaks = peaks
  return true
end

function C:finishHopCalib()
  local hops = self.hop and self.hop.peaks or {}
  self.hopOn = false
  local ok = self:applyHopPeaks(hops)
  self.hop = nil
  return {type = "hopcal", event = "done", ok = ok, n = #hops, thresh = self.hopThresh, vel = self.hopVel}
end

-- ---- live update: call once per pose frame (~30 fps) ----
function C:update(lm, t)
  local ev = {}
  if not self.base then return ev end
  local f = self:feat(lm)
  if not f then
    if t - self.lastSeen > 1000 then                        -- lost the child: release held moves
      if self.state == "duck" then ev[#ev + 1] = {type = "duck", on = false} end
      self.state, self.hist, self.duckN, self.upN, self.pend = "idle", {}, 0, 0, 0
    end
    return ev
  end
  self.lastSeen = t
  local b, s, th = self.base, self:k(), self:thresh()
  if not self.filt then self:resetFilt(b, t) end
  local F = self.filt
  local hip  = F.hip:filter(f.hip, t)
  local sh   = F.sh:filter(f.sh, t)
  F.nose:filter(f.nose, t)
  if f.ank then F.ank:filter(f.ank, t) end
  local com  = F.com:filter(f.com, t)
  local bodyH = math.max(b.bodyH or 0, f.bodyH, b.torso * 2.5, 0.05)
  -- low-lag 3-point median of the raw points (One Euro is a little late on a 150 ms hop)
  local comMed, hipMed, shMed = median3(self.rawCom, f.com), median3(self.rawHip, f.hip), median3(self.rawSh, f.sh)
  local riseCom  = math.max((b.com - com) / bodyH, (b.com - comMed) / bodyH)   -- + = up, in body heights
  local riseHipH = math.max((b.hip - hip) / bodyH, (b.hip - hipMed) / bodyH)
  local riseShH  = math.max((b.sh - sh) / bodyH, (b.sh - shMed) / bodyH)
  local riseL = (f.ankL and b.ankL) and (b.ankL - f.ankL) / bodyH or nil
  local riseR = (f.ankR and b.ankR) and (b.ankR - f.ankR) / bodyH or nil
  local velCom = -F.com:vel() / bodyH                       -- + = up, body heights per second
  -- short raw window (low lag) in case the filter is a frame behind a tiny hop
  self.hist[#self.hist + 1] = {t = t, com = com}
  while #self.hist > 0 and t - self.hist[1].t > 280 do table.remove(self.hist, 1) end
  local older = self.hist[1]                               -- oldest sample in the 280 ms window
  local rawVel = velCom
  if older and (t - older.t) > 40 then rawVel = (older.com - com) / bodyH / ((t - older.t) / 1000) end
  local vel = math.max(velCom, rawVel * 0.85)
  -- BOTH feet must be off the floor (a march lifts only one)
  local flight = f.feetVis and riseL ~= nil and riseR ~= nil and riseL > th.ank and riseR > th.ank
                 and riseCom > th.disp * 0.80 or false
  local riseHipT, riseShT = (b.hip - hip) / b.torso, (b.sh - sh) / b.torso   -- torso units (duck / lane)
  local dropSh, dropHip = -riseShT, -riseHipT
  local dx = (f.cx - b.cx) / b.torso; if self.o.flip then dx = -dx end
  self.debug = {rise = riseCom, vel = vel, dx = dx, flight = flight, thresh = th.disp, state = self.state}

  -- hop calibration: record peaks, do not fire game jumps
  if self.hopOn and self.hop then
    local h = self.hop
    if (t - h.t0 > 12000 and #h.peaks >= 2) or t - h.t0 > 14000 then ev[#ev + 1] = self:finishHopCalib(); return ev end
    if riseCom > math.min(0.016, th.disp * 0.7) and vel > 0.05 then
      if not h.up then h.up, h.peak, h.peakVel = true, riseCom, vel
      else h.peak = math.max(h.peak, riseCom); h.peakVel = math.max(h.peakVel, vel) end
    elseif h.up and riseCom < h.peak * 0.5 and t - h.lastPeak >= 350 then
      h.peaks[#h.peaks + 1] = {disp = h.peak, vel = h.peakVel, t = t}
      h.lastPeak, h.up, h.peak, h.peakVel = t, false, 0, 0
      ev[#ev + 1] = {type = "hopcal", event = "peak", n = #h.peaks}
      if #h.peaks >= 3 then ev[#ev + 1] = self:finishHopCalib() end
    end
    return ev
  end

  -- jumps: a rise above the STANDING baseline plus upward velocity, or both feet clearly off the ground
  local bothRise = riseHipH > th.disp * 0.45 and riseShH > th.disp * 0.35
  local strong = riseCom > th.disp and vel > th.vel and bothRise and ((not f.feetVis) or flight)
  local hopped = flight and riseCom > th.disp * 0.9 and vel > th.vel * 0.7 and bothRise
  if self.state ~= "duck" then
    if (strong or hopped) and t - self.lastJump > 500 then
      -- one extra confirming frame unless the feet are clearly off the ground
      self.pend = self.pend + 1
      if hopped or self.pend >= 2 or riseCom > th.disp * 1.25 then
        self.state, self.lastJump, self.pend = "air", t, 0
        ev[#ev + 1] = {type = "jump"}
      end
    elseif self.state == "idle" then self.pend = 0 end
    if self.state == "air" and t - self.lastJump > 200 and (riseCom < th.disp * 0.45 or t - self.lastJump > 1200) then
      self.state, self.airEnd, self.pend = "idle", t, 0
    end
  end

  -- duck: a real squat (shoulders drop a lot), 2 frames to enter and 2 to leave
  if self.state == "idle" then
    if dropSh > 0.38 * s and (dropHip > 0.12 * s or dropSh > 0.65 * s) and t - self.airEnd > 400 and t - self.lastJump > 400 then
      self.duckN = self.duckN + 1
      if self.duckN >= 2 then self.state, self.duckN, self.upN = "duck", 0, 0; ev[#ev + 1] = {type = "duck", on = true} end
    else self.duckN = 0 end
  elseif self.state == "duck" then
    if dropSh < 0.2 * s then
      self.upN = self.upN + 1
      if self.upN >= 2 then self.state, self.upN = "idle", 0; ev[#ev + 1] = {type = "duck", on = false} end
    else self.upN = 0 end
  end

  -- sideways: zones with hysteresis + 2-frame debounce. Child's own left appears on the RIGHT of the raw image.
  local enter, exit = 0.6 * s, 0.35 * s
  local want = self.zone
  if self.zone == 0 then
    if dx > enter then want = -1 elseif dx < -enter then want = 1 end
  else
    local away = (self.zone == -1) and dx or -dx
    if away < -enter then want = -self.zone elseif away < exit then want = 0 end
  end
  if want ~= self.zone then
    if self.cand == want then self.candN = self.candN + 1 else self.cand, self.candN = want, 1 end
    if self.candN >= 2 then self.zone, self.candN = want, 0; ev[#ev + 1] = {type = "lane", lane = want} end
  else self.cand, self.candN = self.zone, 0 end

  -- slowly follow the child if they drift (only when standing still in the middle)
  if self.state == "idle" and self.zone == 0 and math.abs(riseCom) < th.disp * 0.5
     and math.abs(vel) < th.vel * 0.5 and math.abs(dx) < 0.25 then
    local a = 0.02
    b.hip = b.hip + (f.hip - b.hip) * a; b.sh = b.sh + (f.sh - b.sh) * a; b.torso = b.torso + (f.torso - b.torso) * a
    b.cx = b.cx + (f.cx - b.cx) * 0.01
    b.com = b.com + (f.com - b.com) * a
    if b.nose then b.nose = b.nose + (f.nose - b.nose) * a end
    if f.ank and b.ank then b.ank = b.ank + (f.ank - b.ank) * a end
    if f.ankL and b.ankL then b.ankL = b.ankL + (f.ankL - b.ankL) * a end
    if f.ankR and b.ankR then b.ankR = b.ankR + (f.ankR - b.ankR) * a end
    b.bodyH = b.bodyH + (f.bodyH - b.bodyH) * a
  end
  return ev
end

return C
```


## 4.7 Warm-up move checks

Body ruler `S` = the 90th percentile of the shoulder-to-hip distance over the last 3 s (so bending forward does not shrink it), at least 0.9 × the calibrated torso. Hold moves must test true continuously for **500 ms** (a dropout shorter than **180 ms** is forgiven). Sensitivity multiplier `kk`: low 1.25, normal 1, high 0.75. Hands needed: both (high sensitivity: one). Touches needed: one (low sensitivity: two).

| Move | Test (per frame; `sh` = shoulder midpoint, `head` = ear midpoint − 0.08 S, else nose) |
|---|---|
| HANDS UP | wrist.y < sh.y − 0.7·S·kk |
| HANDS DOWN | wrist.y > sh.y + 0.55·S·kk |
| HANDS ON HEAD / HEAD | dist(wrist, head) < 0.62·S/kk and wrist.y < sh.y − 0.2·S |
| SHOULDERS | dist(wrist, nearest shoulder) < 0.42·S/kk and head.y + 0.3·S < wrist.y < sh.y + 0.45·S |
| KNEES | kneeY − 0.45·S/kk < wrist.y < kneeY + 0.4·shin and |wrist.x − nearest knee x| < 0.6·S/kk |
| TOES | wrist.y > kneeY + max(0.15·S, 0.45·(ankleY − kneeY))·kk |
| JUMP | a runner `jump` event (before calibration: hip rises > 0.22 S within 400 ms) |
| LEFT / RIGHT | runner `lane` event −1 / +1, or already standing in that zone 0.9 s after the prompt |
| TURN AROUND | shoulder width ratio `r = (x11 − x12) / (80th-percentile facing width over 4 s)`; "away" when r < 0.3/kk or nose visibility < 0.3 (or body lost 0.25–4 s); success = ≥ 2 away frames, then facing again (r > 0.6) for 200 ms |

The warm-up calibrates the runner classifier quietly whenever the child stands still, so jump/left/right use the same detector as the game.

*File: `lua-reference/warmup_checker.lua`*

```lua
-- "Copy the Bunny" move checker, ported from src/warmup/2-moves.js (createWarmupChecker).
-- Hold moves must be held for 0.5 s (180 ms grace for one-frame dropouts).
-- jump / left / right come from the runner classifier's events; turn = facing away then back.
local W = {}
W.__index = W
local K = {low = 1.25, normal = 1.0, high = 0.75}

function W.new(opts)
  local o = {sensitivity = "normal", minVis = 0.2, holdMs = 500, graceMs = 180}
  for k, v in pairs(opts or {}) do o[k] = v end
  return setmetatable({o = o, move = nil, torsoHist = {}, shwHist = {}}, W)
end
function W:k() return K[self.o.sensitivity] or 1 end
local function P(lm, i) return lm[i + 1] end
local function vis(lm, i) local p = P(lm, i); return p and (p.visibility or 1) or 0 end
local function mid(a, b) return {x = (a.x + b.x) / 2, y = (a.y + b.y) / 2} end
local function d(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2) end
local function pct(list, q) local s = {}; for i, e in ipairs(list) do s[i] = e.v end; table.sort(s); return s[math.floor(#s * q) + 1] end

-- body ruler: the standing torso (90th percentile over 3 s), so bending forward does not shrink it
function W:size(lm, t, base)
  local tor = d(mid(P(lm, 11), P(lm, 12)), mid(P(lm, 23), P(lm, 24)))
  self.torsoHist[#self.torsoHist + 1] = {t = t, v = tor}
  while #self.torsoHist > 0 and t - self.torsoHist[1].t > 3000 do table.remove(self.torsoHist, 1) end
  return math.max(0.02, pct(self.torsoHist, 0.9) or tor, (base and base.torso) and base.torso * 0.9 or 0)
end

function W:test(id, lm, S)
  local o, kk = self.o, self:k()
  local ok = function(i) return vis(lm, i) > o.minVis end
  local sh = mid(P(lm, 11), P(lm, 12))
  local wr = {}; for _, i in ipairs({15, 16}) do if ok(i) then wr[#wr + 1] = P(lm, i) end end
  local needHands = (o.sensitivity == "high") and 1 or 2
  local needTouch = (o.sensitivity == "low") and 2 or 1
  local function count(pred) local n = 0; for _, w in ipairs(wr) do if pred(w) then n = n + 1 end end; return n end
  local hc
  if ok(7) and ok(8) then hc = mid(P(lm, 7), P(lm, 8)) elseif ok(0) then hc = P(lm, 0) else hc = {x = sh.x, y = sh.y - 0.55 * S} end
  local head = {x = hc.x, y = hc.y - 0.08 * S}
  if id == "up" then return count(function(w) return w.y < sh.y - 0.7 * S * kk end) >= needHands
  elseif id == "down" then
    local n = 0; for _, i in ipairs({15, 16}) do if ok(i) and P(lm, i).y > sh.y + 0.55 * S * kk then n = n + 1 end end
    return n >= needHands
  elseif id == "head" then return count(function(w) return d(w, head) < 0.62 * S / kk and w.y < sh.y - 0.2 * S end) >= needTouch
  elseif id == "shoulders" then
    return count(function(w) return math.min(d(w, P(lm, 11)), d(w, P(lm, 12))) < 0.42 * S / kk
                                   and w.y > head.y + 0.3 * S and w.y < sh.y + 0.45 * S end) >= needTouch
  elseif id == "knees" or id == "toes" then
    local kn = {}; for _, i in ipairs({25, 26}) do if ok(i) then kn[#kn + 1] = P(lm, i) end end
    if #kn == 0 then return false end
    local kneeY = 0; for _, q in ipairs(kn) do kneeY = kneeY + q.y end; kneeY = kneeY / #kn
    local ids = (id == "knees") and {27, 28} or {27, 28, 29, 30, 31, 32}
    local an = {}; for _, i in ipairs(ids) do if ok(i) then an[#an + 1] = P(lm, i) end end
    local ankY = nil; if #an > 0 then ankY = 0; for _, q in ipairs(an) do ankY = ankY + q.y end; ankY = ankY / #an end
    if id == "knees" then
      local shin = ankY and math.max(0.25 * S, ankY - kneeY) or 0.7 * S
      return count(function(w)
        local dx = math.huge; for _, q in ipairs(kn) do dx = math.min(dx, math.abs(q.x - w.x)) end
        return w.y > kneeY - 0.45 * S / kk and w.y < kneeY + 0.4 * shin and dx < 0.6 * S / kk end) >= needTouch
    else
      ankY = ankY or kneeY + 0.7 * S
      return count(function(w) return w.y > kneeY + math.max(0.15 * S, 0.45 * (ankY - kneeY)) * kk end) >= needTouch
    end
  end
  return false
end

function W:start(move, t)
  self.move = move
  self.st = {t0 = t, holdStart = -1, lastTrue = -1e9, done = false, progress = 0, sawAway = 0, frontSince = -1, lostSince = -1, jumpHist = {}}
end

-- lm may be nil; events = runner classifier events this frame; cls = the runner classifier
function W:update(lm, t, events, cls)
  local m, st, o = self.move, self.st, self.o
  if not m or st.done then return st end
  local okBody = lm and vis(lm, 11) > o.minVis and vis(lm, 12) > o.minVis and vis(lm, 23) > o.minVis and vis(lm, 24) > o.minVis
  local function finish(why) st.done, st.progress, st.why = true, 1, why end
  if m.id == "jump" or m.id == "left" or m.id == "right" then
    for _, e in ipairs(events or {}) do
      if m.id == "jump" and e.type == "jump" then finish("jump") end
      if m.id == "left" and e.type == "lane" and e.lane == -1 then finish("lane -1") end
      if m.id == "right" and e.type == "lane" and e.lane == 1 then finish("lane +1") end
    end
    if not st.done and cls and cls.base and t - st.t0 > 900 and ((m.id == "left" and cls.zone == -1) or (m.id == "right" and cls.zone == 1)) then finish("already there") end
    if not st.done and m.id == "jump" and okBody and not (cls and cls.base) then   -- fallback before calibration
      local S = self:size(lm, t); local hy = (P(lm, 23).y + P(lm, 24).y) / 2
      st.jumpHist[#st.jumpHist + 1] = {t = t, y = hy}
      while #st.jumpHist > 0 and t - st.jumpHist[1].t > 400 do table.remove(st.jumpHist, 1) end
      local low = -math.huge; for _, q in ipairs(st.jumpHist) do low = math.max(low, q.y) end
      if #st.jumpHist > 3 and (low - hy) / S > 0.22 * self:k() then finish("fallback hop") end
    end
    st.progress = st.done and 1 or 0; return st
  end
  if m.id == "turn" then
    if not okBody then
      if st.lostSince < 0 then st.lostSince = t end
      if t - st.lostSince > 250 and t - st.lostSince < 4000 then st.sawAway = math.max(st.sawAway, 1) end
      return st
    end
    st.lostSince = -1
    local w = P(lm, 11).x - P(lm, 12).x                      -- + when facing the camera
    if w > 0 then
      self.shwHist[#self.shwHist + 1] = {t = t, v = w}
      while #self.shwHist > 0 and t - self.shwHist[1].t > 4000 do table.remove(self.shwHist, 1) end
    end
    local base = pct(self.shwHist, 0.8) or math.abs(w); if not base or base == 0 then base = 0.05 end
    local r = w / base
    if r < 0.3 / self:k() or vis(lm, 0) < 0.3 then st.sawAway = st.sawAway + 1; st.frontSince = -1
    elseif st.sawAway >= 2 and r > 0.6 then
      if st.frontSince < 0 then st.frontSince = t end
      if t - st.frontSince > 200 then finish("turned") end
    end
    st.progress = st.done and 1 or (st.sawAway >= 2 and 0.5 or 0); return st
  end
  -- hold moves
  if not okBody then
    if t - st.lastTrue > o.graceMs then st.holdStart, st.progress = -1, 0 end
    return st
  end
  local S = self:size(lm, t, cls and cls.base)
  if self:test(m.id, lm, S) then
    if st.holdStart < 0 then st.holdStart = t end; st.lastTrue = t
  elseif t - st.lastTrue > o.graceMs then st.holdStart = -1 end
  st.progress = (st.holdStart < 0) and 0 or math.min(1, (t - st.holdStart) / o.holdMs)
  if st.progress >= 1 then finish("held") end
  return st
end

return W
```


# 5 Port guide: LÖVE 2D (Lua), and mapping to other engines

This chapter is the **LÖVE-specific** port guide (target LÖVE 11.5: LuaJIT, Lua 5.1 syntax, so no `//`, no `string.pack`, no integer division). Read §2 first: if the camera prototype fails in LÖVE, use §5.11 to place each piece in the recommended engine instead. The LÖVE glue files in `lua-reference/love/` and the Python companions are sketches that were syntax-checked but **not run** in LÖVE or against a real camera.


## 5.1 What maps directly

| Web feature | LÖVE equivalent | Notes |
|---|---|---|
| `requestAnimationFrame` loop, game states | `love.update(dt)` / `love.draw()` + a small state stack (`states/*.lua` each with `enter/leave/update/draw/touch`) | Keep the state names from §3.2 so the spec reads 1:1 |
| Canvas 2D drawing (cards, HUD, avatar, buddy, confetti, stars) | `love.graphics` rectangles, circles, polygons, `arc`, `print`/`printf`, `Canvas` for off-screen layers, `setScissor`, `push/pop` transforms | Rounded rects: `love.graphics.rectangle("fill", x, y, w, h, r)` |
| CSS buttons and menus | Own tiny UI module: hit-tested rectangles, big touch targets (≥ 88 px), `love.touchpressed` + `love.mousepressed` | Grown-up menus behind a 1-second press-and-hold on ⚙️, as in the web versions |
| `localStorage` settings and progress | `love.filesystem.write("settings.json", json.encode(t))` in the save folder | Use rxi/json.lua (MIT). Same keys as §3.6 |
| WebAudio oscillators (music, SFX) | Procedural `SoundData` filled sample by sample at startup (§5.4) | Or pre-render to OGG |
| `<audio>` MP3/M4A files | `love.audio.newSource(path, "static"/"stream")` | **No AAC/m4a decoder**: convert all `.m4a` to OGG Vorbis. MP3 works in 11.x but OGG is the safe choice |
| Timers (`setTimeout`) | A timer list updated in `love.update` (or hump.timer, MIT) | Cancel timers on every state change: the web bugs in §6 came from stale timers |
| JSON / WebRTC messages | LuaSocket UDP (bundled with LÖVE) or lua-enet (bundled) | §5.8 |


## 5.2 What LÖVE does not have, and what to do instead

| Missing in LÖVE | Why it matters | Recommended solution |
|---|---|---|
| **Camera access** | Bunny Dash is controlled by the child's body | A **pose companion** process/app runs MediaPipe and sends 33 landmarks per frame over UDP (§5.3). LÖVE never sees video, only numbers, which also keeps privacy simple |
| **MediaPipe / any ML runtime** | Pose landmarks | Pose companion or native plugin (§5.3, §2.2) |
| **Real 3D scene** (three.js) | Bunny Dash track | Pseudo-3D road with scaled sprites (recommended, §5.5) or a small 3D library (g3d, Menori, 3DreamEngine) |
| **Text shaping / right-to-left** | Arabic letters must join and run right-to-left | LÖVE 11 draws each code point separately, left to right. Pre-shape Arabic strings (map to Arabic Presentation Forms-B by position: isolated/initial/medial/final, then reverse the order for display) with a small Lua reshaper, or pre-render all Arabic UI lines to PNG at build time. Test with "الأرنب السريع" before anything else |
| **Colour emoji** | Cards, treats, buttons use emoji (🐄 🍎 🍌 ⭐) | FreeType in LÖVE does not draw colour emoji. Use a sprite atlas: Twemoji (graphics CC-BY 4.0, credit required) or OpenMoji (CC-BY-SA 4.0) |
| **Text-to-speech** | The runner speaks cues ("Jump!", "Go left!") | Pre-render every line with the same TTS pipeline as the warm-up (Kokoro EN af_heart +3.5 st, Piper ar_JO-kareem +5 st) into OGG. All texts are in Appendix A/B. |
| **Video playback of m4a/mp4** | Only the AirPlay test video used it | Not needed (LÖVE plays Ogg Theora only) |


## 5.3 Camera and pose input: three ways

All three send the **same message** (`{"t":"p","seq":n,"ts":ms,"w":W,"h":H,"l":[x,y,z,vis ×33]}`, raw un-mirrored image coordinates 0..1, y down) to UDP port 47800, so the game code is identical. `netpose.lua` receives it and returns `lm[1..33]` in the shape `classifier.lua` and `warmup_checker.lua` expect.

```mermaid
flowchart TB
    subgraph A["Option A: PC or mini-PC on the TV (recommended to start)"]
      CAM1[USB webcam] --> PY[pose_server.py<br/>MediaPipe Pose lite/full] -- UDP 127.0.0.1:47800 --> L1[LÖVE game<br/>fullscreen on HDMI TV]
    end
    subgraph B["Option B: phone as sensor, LÖVE on TV / PC / Android TV"]
      PH[Phone camera 2-3 m from child<br/>native app or WKWebView wrapper] -- UDP over Wi-Fi :47800 --> L2[LÖVE game on the big screen]
      L2 -- "t:'s' state (page, say, stars)" --> PH
    end
    subgraph C["Option C: all on one phone/tablet"]
      NAT[Native MediaPipe thread<br/>inside the LÖVE Android/iOS app] -- UDP localhost or FFI --> L3[LÖVE game]
    end
```

- **Option A: PC with a webcam (start here).** `lua-reference/companion/pose_server.py` (MediaPipe Tasks for Python, OpenCV) sends landmarks to `127.0.0.1:47800`. Use a wide-angle webcam (≥ 90° field of view) at 2–3 m. Plug the PC into the TV by HDMI: this also solves the TV problem (no AirPlay or casting needed). Easiest to debug; same model, same thresholds.
- **Option B: phone as the sensor.** The phone runs pose detection and sends numbers over Wi-Fi to the LÖVE game on a PC, laptop or Android TV box. A plain web page cannot do this (browsers cannot send UDP; an https page cannot open `ws://` to the LAN; the camera needs https). Two workable phone sides: (1) **reuse the existing iOS wrapper** (`bunny-dash-repo/ios`, a WKWebView running the web pose code): add a `WKScriptMessageHandler` that receives the `t:'p'` objects already built by `remote.html` and sends them with Network.framework `NWConnection` UDP; add `NSLocalNetworkUsageDescription` to Info.plist. (2) A small native app with MediaPipe Tasks (iOS `MediaPipeTasksVision` pod, Android `com.google.mediapipe:tasks-vision`) doing exactly what `pose_server.py` does. Pairing: keep the 4-digit code idea: the LÖVE game shows a code and listens for a UDP broadcast `{"t":"hello","code":"1234"}` on port 47800, then replies with its address.
- **Option C: everything on one device.** LÖVE for Android (love-android Gradle project) or iOS (love-ios Xcode project) plus a native camera + MediaPipe thread in the same app that sends to `127.0.0.1:47800` (simplest; no FFI). The child then plays on the phone/tablet screen.

**Camera rules to keep:** back camera facing the child, widest lens, minimum zoom; frames un-mirrored; full body in view; 30 fps; lite model, full when the body is never found within 6 s, back to lite when full runs below ~12 fps (§4.1). Use the sender's `ts` (capture time, ms) as `t` for the classifier, not the receive time, so Wi-Fi jitter does not distort velocities. Drop frames with a lower `seq`. If no frame arrives for 1.2 s, show "I can't see you" and pause, exactly like a lost body.


## 5.4 Audio: procedural music and sound effects

**Procedural music and SFX** (Bunny Dash). Generate once at load time:

```lua
-- one "blip" with a pitch slide, like the web oscillator SFX (jump = 380->900 Hz sine, 0.25 s)
local function blip(f0, f1, dur, wave, vol)
  local sr = 44100; local n = math.floor(sr * dur)
  local sd = love.sound.newSoundData(n, sr, 16, 1)
  local ph = 0
  for i = 0, n - 1 do
    local t = i / n
    local f = f0 * (f1 / f0) ^ t                      -- exponential slide
    ph = ph + 2 * math.pi * f / sr
    local s = (wave == "tri") and (2 / math.pi) * math.asin(math.sin(ph)) or math.sin(ph)
    local env = math.min(1, i / (0.005 * sr)) * (1 - t) ^ 2   -- 5 ms attack, quick decay
    sd:setSample(i, s * env * vol)
  end
  return love.audio.newSource(sd, "static")
end
SFX.jump = blip(380, 900, 0.25, "sine", 0.5)        -- play overlapping copies with SFX.jump:clone():play()
```

The runner music loop (4 bars, C major, 120 bpm, triangle melody + sine bass + noise shaker, tables `MEL`/`BASS` in `3-game.js`) is rendered the same way into one 8-second `SoundData` and played with `setLooping(true)`. Do the heavy loops in a `love.thread` if start-up takes more than ~200 ms.

Bunny Dash does not use the microphone. Spoken cues are pre-rendered clips (§3.7).


## 5.5 Graphics: pseudo-3D track or real 3D

**Pseudo-3D road (recommended for Bunny Dash).** The web game is three lanes on a straight track seen from behind and above; that is exactly the classic "OutRun" road. Draw the ground as horizontal stripes projected from world z, then draw every object (logs, birds, carrots, letters, trees) as a sprite scaled by `s = f / (camZ − z)`, sorted far to near. `lua-reference/love/road.lua` has the projection with the same camera numbers (height 4.9, distance 7.6, fov 55°/62°). Objects keep their world speed (6.5 / 9 / 12 units/s) and spawn distance (z = −72), so all timings in §3.3 stay the same. The bunny is a sprite sheet: run (4–6 frames), jump (up/apex/down), duck (squashed), slide left/right, bump, happy.

**If a real 3D look is wanted:** g3d (MIT, small, loads .obj, perspective camera; easiest), Menori (MIT, scene graph, glTF), or 3DreamEngine (MIT, heavier, lighting/shadows). Model the bunny and props in Blender from the procedural description in §3.7, export .obj/.glb.


## 5.6 Project structure (LÖVE)

```
bunnydash/
  main.lua  conf.lua
  lib/            json.lua (rxi, MIT), optional hump.timer, g3d
  core/           state.lua ui.lua timer.lua save.lua i18n.lua (EN/AR + Arabic reshaper) sprites.lua
  systems/        netpose.lua (UDP points, §5.3)
                  oneeuro.lua classifier.lua warmup_checker.lua   -- tested, from lua-reference/
                  road.lua (pseudo-3D projection)
  audio/          sfx.lua (procedural blips + music loop)  voice.lua (pre-rendered cues, music ducking)
  states/         menu.lua calibrate.lua hopcal.lua run.lua paused.lua warmup.lua results.lua settings.lua cantsee.lua touch.lua
  assets/         audio/{en,ar}/*.ogg  music/*.ogg  sprites/*.png  fonts/*.ttf  content/warmup.lua (Appendix A)
  companion/      pose_server.py
```


## 5.7 Module APIs (what each piece promises)

| Module | API | Notes |
|---|---|---|
| `netpose` | `n = netpose.new(port)`; `lm = n:poll(onCommand)`; `n:sendState(t)`; fields `n.ts`, `n.lastT` | `lm` = `lm[1..33]` with `x, y, z, visibility`; `nil` until first frame |
| `classifier` | `c = classifier.new{sensitivity=, flip=}`; `c:addCalibFrame(lm, t)` → `{seen, full, inBox}`; `c:calibrate()` → true / false (false = too few frames or he moved); `c:startHopCalib(t)`; `events = c:update(lm, t)` | Events `{type="jump"}`, `{type="duck", on}`, `{type="lane", lane=-1/0/1}`, `{type="hopcal", event="peak"/"done"}`. `t` in ms |
| `warmup_checker` | `w = warmup_checker.new{sensitivity=}`; `w:start(move, t)`; `st = w:update(lm, t, events, classifier)` | `st.progress` 0..1 for the ring, `st.done` |
| `oneeuro` | `f = OneEuro.new(1.5, 0.45, 1.0)`; `f:filter(x, tSeconds)`; `f:vel()` | |


## 5.8 Network protocol (JSON over UDP)

One JSON object per datagram, UTF-8, < 1400 bytes (a pose frame with 4-decimal numbers is ~1.1 KB). Ports: **47800** game (pose + commands). The message names are the ones the web TV mode already uses, plus `seq`/`ts`/`id`.

| Message | Direction | Fields |
|---|---|---|
| `hello` | phone → game (broadcast) | `code` (4 digits shown on the big screen), `name` |
| `p` pose | sensor → game, 30/s | `seq`, `ts` (capture ms), `w`, `h`, `l` (132 numbers: x, y, z, visibility per landmark, un-mirrored 0..1), `none` = true when no body |
| `c` command | phone remote → game | `id`, `a` = `play` / `warm` / `did` (he did it) / `home` / `sound` / `lang` / `flip` / `sens` / `touch` (+ `x`, `y` 0..1) |
| `ack` | game → phone | `id`, `a` |
| `s` state | game → phone, on change and every 1 s | `page`, `say` (≤ 120 chars on screen), `flip`, `sens` (`low`/`normal`/`high`), `stars` |

Note a small bug in the web remote to **not** copy: `remote.html` / `5-screen.js` cycle sensitivity through `low / mid / high`, but the classifier expects `normal`; `mid` silently falls back to ×1. Use `low / normal / high` everywhere.


## 5.9 Build order with acceptance tests

Step 0 is the camera prototype from the instruction in §2. Do not start step 1 before it passes.

| Step | Build | Accept when |
|---|---|---|
| 0 | Camera path prototype on the target device(s): points in, dots drawn, `classifier` running | ≥ 30 fps, < 100 ms movement-to-dot delay, 10 small hops → ≥ 9 jumps, 60 s standing/marching → 0 jumps |
| 1 | Skeleton app: state stack, UI buttons, save/load JSON, EN/AR strings with Arabic shaping, sprite atlas | Arabic title renders joined and right-to-left; settings survive a restart |
| 2 | Port and run the tested modules' test cases (`oneeuro`, `classifier`, `warmup_checker`) | Same results as the Lua tests ("ALL OK", "WARMUP OK") |
| 3 | Debug view: 33 dots + lane-zone lines + live rise/velocity numbers | Dots not mirrored (his right hand on picture-left with the back camera facing him) |
| 4 | Calibration (box, 3 s still) and hop calibration ("Now do 3 little jumps") | "I learned your jump!" after 3 small hops; 20 s without success shows "I can't see you" |
| 5 | Track, bunny, obstacles, items with the §3.3 numbers; keyboard controls first | One 90 s round playable by keyboard; speeds and gaps match the table |
| 6 | Body controls drive the bunny; pause when the body is lost 1.2 s | ≥ 9/10 hops register; arm waving and marching give no jumps; one side step = one lane change |
| 7 | Audio: procedural SFX, music loop, pre-rendered cues, ducking | No clicks at the loop point; voice clearly above music |
| 8 | Warm-up "Copy the Bunny" (Appendix A), progress ring, avatar, song | Every move completes for an adult; "Try again" after the attempt time; never stuck |
| 9 | Big screen: AirPlay second display (Unity) or HDMI (laptop), and the Google TV + phone-sensor mode with the `c`/`s` messages | 10 minutes of play from the couch without touching the phone or laptop |


## 5.10 Platform notes

- `conf.lua`: `t.identity = "bunnydash"`, `t.window.fullscreen = true`, `t.window.highdpi = true`, `t.window.resizable = true` for desktop testing; landscape on phones (`t.window.width > height`).
- Android TV: LÖVE APKs run on Android TV boxes; add the leanback launcher category in the manifest and support D-pad/remote keys (`love.keypressed`: `up/down/left/right/return/escape`) for every menu. TVs have no camera: use Option B.
- iOS: LÖVE for iOS must be built in Xcode from source; sideloading with a free Apple ID expires every 7 days (as with the current wrapper app). Microphone and local-network usage strings are required in Info.plist.
- Privacy (keep the web rules): no network calls except the local LAN messages; settings and progress stay in the LÖVE save folder. No video ever leaves the camera device.


## 5.11 If you switch engine: where each piece goes

The spec chapters are engine-neutral. This is how the main pieces map (Unity is the recommended alternative, §2.4).

| Piece | LÖVE (this guide) | Unity 6 (C#) | Godot 4.7 | Defold (Lua) |
|---|---|---|---|---|
| Body points | companion / native plugin → `netpose.lua` | MediaPipe Unity Plugin `PoseLandmarker` (VIDEO or LIVE_STREAM) | GDMP `MediaPipePoseLandmarker` + `CameraFeed` | `extension-camera` + own MediaPipe native extension |
| Face points (photo) | companion or 4 dots | Plugin `FaceLandmarker` (IMAGE mode) | GDMP `MediaPipeFaceLandmarker` | own extension or 4 dots |
| Filters, classifier, rules | tested Lua modules | translate to C# line by line, keep the tests | GDScript port | use the Lua modules as they are |
| Mic + VAD | `RecordingDevice` + `vad.lua` | `Microphone.Start` + C# port of `vad.lua` | `AudioEffectCapture` | own extension |
| Cute voice | `wsola.lua` + `Source:setPitch` | C# WSOLA + `AudioSource.pitch` | `AudioStreamPlayer.pitch_scale` | `speed` property of the sound component (check) |
| Whisper | FFI to whisper.cpp / companion | whisper.unity | community GDExtension | own extension |
| Face warp | LÖVE `Shader` (`facewarp.glsl`) | Unity shader (HLSL port of the same GLSL) | Godot shader (GLSL-like) | Defold material (GLSL) |
| Runner track | pseudo-3D or g3d | real 3D scene | real 3D scene | 3D models |
| TV | HDMI / Android TV APK | iOS `Display.displays[1]` (AirPlay) / Android TV build | Android TV build (no AirPlay 2nd screen) | Android build |
| Network | LuaSocket UDP | `UdpClient` | `PacketPeerUDP` | LuaSocket (built in) |


# 6 Known issues, lessons learned and untested items

## 6.1 Lessons from the web versions (do not repeat these)

| Problem seen | Cause | What fixed it / what to do in LÖVE |
|---|---|---|
| Bunny Dash: adult-size jump thresholds missed his small hops | A 4-year-old hops 3–5 cm | Body-height-normalised thresholds, both-feet-off-ground check, 3-hop calibration (§4.5) |
| Bunny Dash: marching or stepping fired jumps | One foot lifting looked like a rise | Require both ankles up (when feet visible) and hips + shoulders rising together |
| Bunny Dash: "Send to TV" over AirPlay shows nothing | iPhone Safari cannot AirPlay a `<video>` whose source is a live MediaStream (WebKit bug 281693, still open) | Screen Mirroring, or the iOS wrapper app (TV shows only the game via the external display scene). In the port: HDMI PC or LÖVE on Android TV (§5.3) |
| G-Guard TV: no AirPlay at all | It is a Google TV (Chromecast built in, no AirPlay) | Web TV page in the TV Bro browser + phone remote paired by a 4-digit code over WebRTC (only body dots sent). In the port: LÖVE APK on the TV + phone sensor (Option B) |
| Remote sensitivity cycled `low / mid / high` | `mid` is not a classifier value (falls back to ×1) | Use `low / normal / high` (§5.8) |
| Emoji differ between phones | System emoji fonts | Sprite atlas in the port (§5.2) |


## 6.2 Untested or uncertain items

- **Real-child validation:** the jump/duck/lane thresholds were tuned with synthetic skeletons and adult tests; the hop calibration exists because a real 4-year-old's hops vary. Re-check with him: ≥ 9/10 hops detected, 0 false jumps in 60 s of standing/marching.
- **The LÖVE glue code in this document** (`love/netpose.lua`, `love/road.lua`) and `companion/pose_server.py` were written for this handover and syntax-checked only; they have not run inside LÖVE or against a real camera/model. The pure-Lua modules (`oneeuro`, `classifier`, `warmup_checker`) were run and pass their tests.
- **Arabic voice licence:** Piper `ar_JO-kareem` training data has no stated licence; fine for family use, check before publishing.
- **Phone-as-sensor latency** over home Wi-Fi: expect 30–80 ms; use capture timestamps (`ts`) for velocities. Not measured.
- **Lens choice** depends on what each phone exposes; ultra-wide is iPhone-label based in the web version. A native sensor app can pick the ultra-wide lens directly (AVFoundation `builtInUltraWideCamera`, Android Camera2 lowest focal length).


# Appendix A: warm-up routine (exact content)

## A.1 Bunny Dash warm-up routine (11 steps, in order)

| Step | id | Kind | Label EN | Label AR | Icon |
|---|---|---|---|---|---|
| 1 | jump | event | JUMP | انط | ⬆️ |
| 2 | left | event | LEFT | شمال | ⬅️ |
| 3 | right | event | RIGHT | يمين | ➡️ |
| 4 | head | hold | HANDS ON HEAD | إيدين عالراس | 🙆 |
| 5 | up | hold | HANDS UP | إيدين لفوق | 🙌 |
| 6 | down | hold | HANDS DOWN | إيدين لتحت | 👇 |
| 7 | turn | event | TURN AROUND | لف | 🔄 |
| 8 | head (song) | hold | HEAD | راس | 🙆 |
| 9 | shoulders | hold | SHOULDERS | كتاف | 🤷 |
| 10 | knees | hold | KNEES | ركب | 🦵 |
| 11 | toes | hold | TOES | أصابع | 🦶 |


# Appendix B: warm-up voice lines (EN / AR)

The 24 lines Bunny says in "Copy the Bunny" (`LINES` in `runner/src/warmup/3-warmup.js`). Pre-rendered clips: `voice-warmup/{en,ar}/<key>.mp3`. EN Kokoro-82M `af_heart` +3.5 semitones; AR Piper `ar_JO-kareem-medium` +5 semitones.


| Key | English | Arabic |
|---|---|---|
| `hello` | Hi! I'm Bunny! Let's move together. Do it like me! | <span dir="rtl" lang="ar">مرحبا! أنا أرنوب! يلّا نتحرك مع بعض. اعمل مثلي!</span> |
| `see` | Step back, so I can see all of you! | <span dir="rtl" lang="ar">ارجع لورا شوي، حتى أشوفك كلك!</span> |
| `like` | Do it like me! | <span dir="rtl" lang="ar">اعمل مثلي!</span> |
| `up` | Put your hands up! | <span dir="rtl" lang="ar">ارفع إيديك لفوق!</span> |
| `down` | Put your hands down! | <span dir="rtl" lang="ar">نزّل إيديك لتحت!</span> |
| `jump` | Jump! Jump in place! | <span dir="rtl" lang="ar">انط! انط مكانك!</span> |
| `left` | Jump to the left! | <span dir="rtl" lang="ar">انط على الشمال!</span> |
| `right` | Jump to the right! | <span dir="rtl" lang="ar">انط على اليمين!</span> |
| `turn` | Turn around! | <span dir="rtl" lang="ar">لف حوالين حالك!</span> |
| `onhead` | Put your hands on your head! | <span dir="rtl" lang="ar">حط إيديك على راسك!</span> |
| `song` | Head, shoulders, knees and toes! | <span dir="rtl" lang="ar">راس، كتاف، ركب، وأصابع!</span> |
| `head` | Head! | <span dir="rtl" lang="ar">راس!</span> |
| `shoulders` | Shoulders! | <span dir="rtl" lang="ar">كتاف!</span> |
| `knees` | Knees! | <span dir="rtl" lang="ar">ركب!</span> |
| `toes` | Toes! | <span dir="rtl" lang="ar">أصابع!</span> |
| `yay1` | Yay! Great job! | <span dir="rtl" lang="ar">يا سلام! برافو!</span> |
| `yay2` | You did it! | <span dir="rtl" lang="ar">عملتها!</span> |
| `yay3` | Super! | <span dir="rtl" lang="ar">شاطر!</span> |
| `yay4` | Wow! Like me! | <span dir="rtl" lang="ar">واو! مثلي تمام!</span> |
| `yay5` | High five! | <span dir="rtl" lang="ar">كفك!</span> |
| `again` | Watch me again! | <span dir="rtl" lang="ar">شوفني مرة كمان!</span> |
| `together` | Let's do it together! | <span dir="rtl" lang="ar">يلّا نعملها مع بعض!</span> |
| `try` | Good try! Next one! | <span dir="rtl" lang="ar">محاولة حلوة! اللي بعدها!</span> |
| `ready` | You are ready! Let's play! | <span dir="rtl" lang="ar">إنت جاهز! يلّا نلعب!</span> |


# Appendix C: licences

| Item | Licence | Notes |
|---|---|---|
| LÖVE 11.5 | zlib | Free for any use |
| rxi/json.lua | MIT | Keep the licence header |
| Unity 6 (recommended alternative) | Unity Personal: free up to US$200k revenue/funding; splash screen optional in Unity 6 | Check the current terms |
| MediaPipe Unity Plugin (homuler) | MIT (bundles MediaPipe, Apache-2.0, and OpenCV, Apache-2.0) | |
| Godot 4 / GDMP | MIT / MIT | |
| Defold / extension-camera | Defold License (free, keep the notice) / MIT | |
| MediaPipe models and Tasks | Apache-2.0 | |
| three.js, PeerJS (web build only) | MIT | Not needed in the port |
| Kokoro-82M (English voice clips) | Apache-2.0 | |
| Piper engine | MIT | |
| Piper `ar_JO-kareem-medium` voice | Training data **unlicensed** (github.com/AliMokhammad/arabicttstrain) | Family use OK; check before release |
| "Children's March Theme", Cleyton Kauffman (opengameart.org/content/childrens-march-theme) | CC0 | Convert m4a → OGG |
| "Well Done" clapping, qubodup (opengameart.org/content/well-done) | CC0 (relicensed from CC-BY 3.0 on 2024-10-05) | Convert m4a → OGG |
| Runner music and SFX | Own code (procedural) | |
| g3d / Menori / 3DreamEngine (optional, LÖVE) | MIT | |
| Twemoji (if used for sprites) | Graphics CC-BY 4.0 | Credit in an About screen |
| Fonts: Baloo 2, Noto Sans, Noto Naskh Arabic | SIL OFL 1.1 | Bundle with their licence |


# Appendix D: files in the pack

```
Bunny-Dash-Handover-Pack.zip
  Bunny-Dash-Handover.pdf      -- this document
  Bunny-Dash-Handover.md       -- the same text in Markdown (paste into an AI chat)
  lua-reference/
    oneeuro.lua  classifier.lua  warmup_checker.lua      -- tested
    test_classifier.lua  test_warmup.lua
    love/netpose.lua  love/road.lua                      -- LÖVE sketches (not run)
    companion/pose_server.py                             -- Python pose companion (not run)
```

Run the tests from inside `lua-reference/` with any Lua 5.1 / LuaJIT (`luajit test_classifier.lua`). The original web sources (`runner/` in the `bunny-dash` repo) remain the ground truth for anything this document does not cover.

