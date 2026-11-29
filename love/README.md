# Bunny Dash: LÖVE edition

A body-controlled runner and "Copy the Bunny" warm-up for Minu, rebuilt in LÖVE 11.5 (Lua) from the
Bunny Dash handover (29 Nov 2026). Minu jumps, ducks and steps left or right in real life. A webcam and
the camera helper turn that into body points, and the bunny does the same on the TV.

This is **Route A** of the handover: a Windows laptop with a webcam, plugged into the TV by HDMI. It works
with both TVs and needs no AirPlay.

## Play it (Windows laptop)

1. Install **Python 3.12** from python.org once, and tick "Add python.exe to PATH" during setup.
2. Unzip `BunnyDash-Windows.zip` anywhere.
3. Plug the laptop into the TV (HDMI). Put the webcam 2–3 m from Minu so it sees him head to feet.
   A wide webcam (90° or more) is best.
4. Double-click **`PLAY Bunny Dash.bat`**. The first time, the camera window installs MediaPipe, which
   takes a few minutes. After that it starts at once.
5. Press **F11** for full screen. Choose **PLAY WITH MY BODY**, **TOUCH** (keyboard or mouse), **WARM-UP**
   or **WATCH ONLY**.

If a different camera is picked, close the camera window and run `camera-helper\start-camera.bat --cam 1`.
Add `--show` to see the camera picture with dots on the laptop.

**Grown-ups corner:** hold the gear for 1 second, or press **P**. It has speed, body sensitivity, which
moves, easy timing, spoken cues, music, the small skeleton picture, flip left/right, language,
"Small hops", "Recalibrate" and "Start screen".

**Keyboard:** arrows / WASD / space to play, Esc goes back, M toggles sound, H means "he did it" in the
warm-up. A TV remote or gamepad D-pad moves between buttons.

## The games (start screen)

Every movement game has two characters: **Bunny** shows the move, and **Minu's own character** (**ME**, a
cartoon boy, by default; player 2 is **Bear**) moves exactly the way Minu moves, like a puppet. When he lifts
a hand, his character lifts its hand. *Character* also offers Bunny and the Kenney animal-head characters.

The characters come from the family's character pack (`assets/characters`, see
`docs/character-pack/README.md`): separate parts on one skeleton, animated by tweening joint angles with
anticipation, squash and overshoot, springy ears and tuft, blinking, and mouths that follow the voice. Bunny
plays the authored poses; the players' characters are driven by converting the body points into joint angles
on the same skeleton (`systems/cutrig.lua`, round trip tested to 0.00°). The dance and the sing-along score
the child against exactly the pose Bunny shows.

| Tile | What happens |
|---|---|
| **RUNNING GAME** | The original runner: jump, duck and step left or right to clear obstacles and collect letters. |
| **COPY THE BUNNY** | The warm-up: Bunny's song, then 11 moves to copy. Never a fail. |
| **HEAD, SHOULDERS, KNEES & TOES** | Sing-along to the traditional tune. Each word lights up; touching that part in time earns a star. Three rounds, each faster. |
| **DANCE PARTY** | Bunny dances; copying each move fills a meter, makes the character glow and earns a star. |
| **EXERCISE** | Jumping jacks, squats, arms up, bunny hops, side hops. Counted out loud to 10. |
| **FAMILY (2 PLAYERS)** | Two people, two characters, each standing where the person really stands. *High five!* (touch hands), *Jump together!*, plus the **dance battle**, **sing battle** and **exercise race**: both players always get stars, and the better copy gets the crown. |
| **CALM DOWN** | Slow stretches to a music-box lullaby: a gentle way to end a session. |

The camera helper tracks up to two people (`--players 1` for one). In the one-player games, a grown-up
standing beside him does not take over: the game follows the person where Minu has been standing.

## First: the camera test (Step 0 of the handover)

Start screen → **CAMERA TEST**. Minu stands in the box for 3 s. Then:
- **10 HOPS TEST**: he does 10 small hops. Pass = 9 or more counted.
- **60 s STILL TEST**: he stands, waves and marches for a minute. Pass = 0 jumps.

The screen also shows frames per second (need 30), body points seen (33) and the helper-to-game delay
(need under 100 ms). Results are saved to `camtest-results.txt` in the game's save folder
(`%APPDATA%\LOVE\bunnydash` on Windows).

## Privacy (unchanged from the web game)

The camera picture never reaches the game. The helper sends only 33 body-point numbers, and on the laptop
they never leave the computer. There are no cloud services and no analytics. Settings and his
learned hop size are saved in the local save folder.

## What is in this build

| Piece | Where | Status |
|---|---|---|
| Move classifier, One Euro filter, warm-up checker | `systems/classifier.lua`, `oneeuro.lua`, `warmup_checker.lua` | From the handover, unchanged; its tests pass |
| Runner rules (§3.3: speeds, gaps, cues, assist, no-fail, letters/words) | `systems/game.lua` | Pure Lua, tested |
| Pseudo-3D track with the web camera's exact projection | `systems/road.lua`, `render/world.lua` | Tested |
| UDP pose input (`p`, `c`, `s`, `hello` messages of §5.8) | `systems/netpose.lua` | Tested end to end |
| Calibration (box, 3 s still) + "3 little jumps" (thresholds saved per child) | `states/calib.lua` | Tested end to end |
| Run: HUD, cues, banners, PiP skeleton, pause when lost 1.2 s | `states/run.lua` | Tested end to end |
| Warm-up: song + karaoke, 11 moves, 3 tries, never a fail, grown-up "he did it" | `states/warmup.lua`, `systems/rig.lua` | Every move tested |
| English / Arabic with real Arabic letter joining, right to left | `core/arabic.lua`, `core/i18n.lua` | Tested |
| Procedural music + sound effects (the web recipes) | `audio/sfx.lua` | |
| Voices: Bunny's 24 warm-up lines (from the web game) + 61 new runner cues | `assets/voice`, `assets/cues` | Cues made with the same voices: Kokoro af_heart +3.5 st, Piper ar_JO +5 st (`tools/make_cues.py`) |
| Camera helper: MediaPipe Pose lite/full auto-switch, as in §4.1; up to 2 people | `companion/pose_server.py` | Tested with the real model (2 people found in 90/90 frames) |
| Character puppets: live body -> character pose, pose matching | `systems/pose.lua`, `render/figures.lua` | Tested |
| Movement games: sing-along, dance, exercise, family, calm down | `states/sing.lua`, `dance.lua`, `exercise.lua`, `family.lua` | Each played end to end |
| Rep counters, high five, jump together, challenge scoring | `systems/reps.lua`, `systems/duo.lua`, `systems/players.lua` | Tested |
| Art, music, sound effects (Kenney + OpenGameArt, CC0) | `assets/art`, `assets/music`, `assets/sfx` | Credits: `assets/art/CREDITS.md` |

## Tests

`tests/run_all.sh` runs all of them (`--all` also plays every game mode end to end) (luajit; the end-to-end part also needs `love` and `xvfb-run`).

- Unit: classifier, warm-up checker, game rules, projection, rig moves, Arabic shaping.
- End to end, `love . --test=body`: a synthetic child plays through real UDP: calibration, 3 hops,
  65 s of play answering the cues, leaving and coming back. Last result: 20 obstacles cleared, 0 bumps.
- Real model, `tools/make_test_video.py` + `companion/pose_server.py --video … --dump …` +
  `tests/replay.lua`: a real photo of a person moved in small hops, run through the real MediaPipe model.
  Hops of 3.8 % of body height: 10/10 detected, 0 false jumps. Hops of 2.8 %: missed by default, then
  10/10 after the "3 little jumps" calibration. Live into the running game: 9/10 in the window measured,
  0 false, 28 fps, 24 ms helper-to-game delay.

These used synthetic movement. **The real check is Minu on the real camera: run the CAMERA TEST.**

## Not in this build

- **Camera on the iPhone.** LÖVE has no camera module (re-checked 29 Nov 2026: still 11.5, no camera in
  12.0). The handover recommends **Unity 6 + MediaPipe Unity Plugin** for the iPhone and AirPlay second
  screen. That needs a Unity account and a cloud Mac build, and cannot be built or tested from here.
- **Google TV with the phone as the sensor** (Route B): the game already listens for phone points on
  UDP port 47800. The phone sender app is not built yet.
- Remote-control phone page (`c` commands are handled by the game; no phone UI yet).

## Licences

Art, music and sound effects: see `assets/art/CREDITS.md` (all CC0). LÖVE (zlib) · rxi/json.lua (MIT) · Fredoka, Baloo 2 and Noto Naskh Arabic (SIL OFL 1.1, `assets/fonts/OFL-*.txt`) ·
"Children's March Theme" by Cleyton Kauffman (CC0) · "Well Done" clapping by qubodup (CC0) ·
MediaPipe Pose Landmarker model (Apache-2.0, downloaded on first run) · Kokoro-82M voice (Apache-2.0) ·
Piper `ar_JO-kareem` voice (its training data has no stated licence: fine for family use, check before
any public release).
