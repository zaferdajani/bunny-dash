# Bunny Dash

> **New (Dec 2026): the phone + TV build with 12 games and 1–4 players is in [`web/`](web/README.md).** The files below are the first web prototype; `love/` is the laptop reference build.

A gentle running game for young children that doubles as exercise. A cute bunny runs down a 3-lane road; the child **jumps**, **ducks** and **steps left/right** to get past logs, rainbow bars and giant mushrooms, while collecting stars, fruit and letters that spell words.

- **Body mode**: the phone's front camera sees the child's moves (mirror the phone to a TV, stand it sideways by the TV facing the child, step back 2–3 m into the box). Body tracking runs in the browser; the camera picture stays on the device.
- **Touch mode**: tap to jump, swipe left/right/down (arrow keys work too).
- No game over, slow/normal/fast speeds, big English/Arabic cue words, grown-ups corner (hold ⚙️).

One self-contained `index.html`.

## Copy the Bunny (warm-up) — `warmup.html`

Tap **🐰 WARM-UP** on the start screen. It starts with **Bunny's Song** (about 19 s): Bunny hops in, sings six short lines while the words light up, then gives the moves one at a time — **jump, jump left, jump right, hands on head, hands up, hands down, turn around, then head-shoulders-knees-and-toes**. Two characters on screen: Bunny shows each move, and a cartoon "ME" copies the child's real body live (MediaPipe Pose, all 33 points). Each move is checked from the wrists, elbows, shoulders, hips, knees, ankles and head, scaled to the child's size and held for about half a second (jumps and side jumps use the game's own jump detector). A correct move gets claps, a star chime, a cheer line and a star. No fails: Bunny shows it again (twice), then says "Good try!" and moves on. Grown-up 👍 = "he did it" (skips a move or the song); hold ⚙️ for camera, flip, sensitivity, language and music. At the end, **LET'S PLAY!** goes to the game.

Sources: `src/warmup/*` (built with `build-warmup.sh` in the working folder). Sounds and voice: CC0 music and claps (see `assets/LICENSES.md`), Bunny's voice made ahead of time with the open-source Kokoro (English) and Piper (Arabic) voices (see `voice-warmup/LICENSES.md`).

## TV video test
`tv/airplay-check.mp4` is a real 12-second Bunny video (H.264, 1280x720). The "📼 Test: bunny video on the TV" button in the Send to TV popup sends it over AirPlay to check that the TV accepts AirPlay videos. A live game can't be sent this way, because AirPlay makes the TV download the video itself. The game still goes to the TV through Screen Mirroring.

## TV with a web browser (G-Guard, Google TV, Android TV — no AirPlay needed)
- On the TV: open a web browser (e.g. **TV Bro** from Google Play) and go to `zaferdajani.github.io/bunny-dash/tv.html`. The TV shows a 4-digit number and runs the whole game (sound, scoring, warm-up).
- On the phone: open `zaferdajani.github.io/bunny-dash/remote.html` (Safari) or, in the iPhone app, tap 📺 → **My TV has no AirPlay (G-Guard)**. Type the number. The phone is the camera and the remote (PLAY, WARM-UP, He did it, Start, Sound, ع/EN, Flip, Sensitivity).
- Only the 33 body dots (small numbers, ~30 per second) go from the phone to the TV, peer-to-peer over the home Wi-Fi (WebRTC data channel). The free public PeerJS server is used only to say hello. No video leaves the phone; nothing is paid for.
- Sources: `src/5-screen.js` (TV side, appended to the game and the warm-up), `src/remote.html` (phone side).
