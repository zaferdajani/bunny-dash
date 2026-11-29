# Step 1 of the handover: research re-checked (29 Nov 2026)

| Claim in the handover | Now |
|---|---|
| LÖVE 11.5 latest, 12.0 unreleased, no camera | Confirmed. 12.0 adds `love.sensor` (motion sensors) and HTTPS, not a webcam. |
| MediaPipe Unity Plugin v0.16.3 (MediaPipe 0.10.22, Unity 6; Windows experimental) | Confirmed; still the latest. No GPU mode on Windows/macOS. |
| Unity iOS `Display.displays[1]` = AirPlay screen | Docs show iOS multi-display but do not mention AirPlay: must be tested on the iPhone. |
| whisper.unity 1.4.0 | Confirmed. |
| Godot 4.7, no CameraFeed on Windows, GDMP v0.6 | Confirmed (4.7.2 current); GDMP not confirmed on 4.7. |
| Defold 1.14.1, camera extension not on Windows, no MediaPipe extension | Confirmed; 1.14.2 in beta. |
| MediaPipe for Python | **Changed:** now 1.2.3 (1.x since Jul 2026). PoseLandmarker VIDEO mode unchanged; old `mp.solutions` removed. `pose_server.py` uses the Tasks API and was run with 1.2.3. |
| WhisperKit 1.1.1, Unity Personal US$200k / no runtime fee | Confirmed (Personal seats now unlimited). |
| React Native VisionCamera v5 | **Changed:** current v5.2.5 (25 Nov 2026). |
| Free-Apple-ID sideloading (7 days), AirPlay external display | No change found. |

Nothing found changes the engine decision: LÖVE works for the laptop + webcam + HDMI set-up (built here);
the iPhone camera path still points to Unity 6 + MediaPipe Unity Plugin.
