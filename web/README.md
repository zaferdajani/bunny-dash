# Bunny Dash: Move & Play (web build, v2)

Body-controlled games for children on a phone and a TV, with no console. **The phone's camera is the scanner**
(MediaPipe Pose, 33 body points per person, up to 4 people, all on the device). **The TV shows only the game.**
One code base runs in a phone browser, as an installable web app, and inside the native iOS / Android shells.

This build is a port of the LÖVE reference game in `../love` (same rules, numbers, characters and voices),
extended to 1–4 players and thirteen games, so it finally runs on the phone itself.

## Play it

    cd web/tests && npm install && node serve.mjs        # then open http://localhost:8123

A camera needs **https** (or localhost). On a phone, open the published page, tap START, then:

| Choice | What it is for |
|---|---|
| **PLAY ON THIS SCREEN** | The phone is camera and game. Mirror the phone to the TV (AirPlay, Smart View, Chromecast screen cast, HDMI). In the iPhone app (`../ios`) the TV shows only the game and the phone keeps the camera and buttons. |
| **PHONE = CAMERA, TV = GAME** | Open `tv.html` in the TV's browser (or the Android app on a TV box). It shows a 4-digit number; type it on the phone. Only body-point numbers and button presses travel, peer to peer on the home Wi-Fi. The phone becomes a remote with the TV's own buttons. In Chrome, **CAST** opens the TV page on a Cast device by itself. |
| **PLAY WITHOUT CAMERA** | Touch, keyboard (arrows / space) or a TV remote. A stick figure does the moves. |
| **WATCH A DEMO** | Simulated players play by themselves. |

First run with a camera: **room scan** (counts the people it sees head to toes, up to 4) and four easy calibration
moves: stand still, reach up, three little jumps, one step to the side. Every step times out kindly.

Put the body-tracking model inside the build so it works offline (otherwise it is fetched from Google once and cached):

    node native/fetch-models.mjs web/vendor/models

## The games

| Game | Players | What it practises |
|---|---|---|
| Bunny Run | 1–4 | jump / duck / side-step on a spoken + written cue; spelling a word from collected letters |
| Copy the Bunny | 1–4 | motor imitation of a model: show, say, write; three kind tries; never a fail |
| Bunny Says | 1–4 | following a spoken + written direction with the picture prompt faded (Bunny shows only if needed) |
| Bubble Pop | 1–4 | reaching high / wide / low, cause and effect (youngest players) |
| Word Catch | 1–4 | reading for meaning: picture+word → word alone → "what" question → answer modelled as a sentence |
| Number Hop | 1–4 | numbers in the body: Bunny shows a move (jump, clap, stomp, turn around, hands up) and counts aloud with each one the camera sees, then cheers; every third round is a number bubble (numeral match → how many → what comes next → adding) |
| Head, Shoulders, Knees & Toes | 1–4 | body parts, rhythm, speeding up |
| My Feelings Song | 1–4 | feeling words tied to one action each, in the first person ("I feel happy!") |
| Dance Party / Dance Battle | 1–4 | holding a shape; pose matching |
| Freeze Dance | 1–4 | stopping on a signal (inhibition) |
| Exercise / Exercise Race | 1–4 | counted reps: arms, hops, squats, jumping jacks, side hops |
| Play Together | 2–4 | high five, jump together, **Mirror Me** (copy a real person; the leader rotates) |
| Calm Corner | 1–4 | slow stretches, three yoga shapes, paced breathing, to end a session |

Grown-ups corner (hold the gear 1 s, or `P`): level (3–5 / 6–10 / 11+), speed, body sensitivity, which moves,
voice / music / sounds, easy timing, calm visuals, big words, crowns on/off, camera lens, flip, language (EN / AR),
break reminder, characters per player, and **today's progress per skill** (tries and successes).

## Design rules that never bend

1. Never a fail: no buzzer, no "wrong", no lives, no game over. A miss gets another model, then "Good try!".
2. Show, say, write: the move's word appears only while that move is being shown.
3. Spoken lines that a child may echo are written from the child's side ("I did it!", "I feel happy!").
4. Not being seen is a camera fact, never the child's fault: "Come back so I can see you!", and the game waits.
5. Privacy: the camera picture never leaves the device; no accounts, no analytics, no ads. Settings and progress
   are stored on the device only.
6. Short sessions: a break is offered after 10 minutes (adjustable).

## How it is built

    js/core/     pure logic, no DOM: oneeuro, classifier (jump/duck/lane), checker (hold moves, clap, stomp, hug...),
                 pose (similarity, ruler), rig (stick poses, demos, songs), cutrig (cut-out skeleton maths),
                 i18n (all text + every spoken line), settings (+ progress), audio
    js/engine/   tracker (camera + MediaPipe), players (1-4 slots), sim (simulated people), autopilot, link (TV)
    js/render/   stage (canvas, buttons, particles), cutout (the 22 characters)
    js/games/    start, hub, scan, parent, sensor (phone remote) and the thirteen games
    assets/      characters (22 rigs), bg, props (cut from the Higgsfield sheets by tools/cut_sheets.py), audio, fonts
    vendor/      MediaPipe Tasks Vision (Apache-2.0), PeerJS (MIT)
    tools/       cut_sheets.py, make_voice.py (Bunny's voice), dump_lines.mjs, manifest.py

Mirror convention (the bug that bit twice before): pose space x is mirrored, so **−x is the player's own left
and screen-left**; a step to the own left makes the raw camera x larger and gives lane −1. There is a test for it.

## Tests

    cd web/tests && npm install
    node unit.mjs                 # 14 logic tests (no browser)
    node serve.mjs & node play.mjs   # 24 whole-game playthroughs in headless Chrome

Simulated players are stick people turned into 33 landmarks and pushed through the same path as the real camera.
The playthroughs include controls where the player only stands still (those must earn nothing), so the tests can fail.

**Not covered by these tests** (needs a real device): the real pose model on a real camera, frame rate on the
family's phone, the PeerJS link between two devices, AirPlay / Chromecast, and the native builds.

## Measuring how well a move is done

`js/core/form.js` rates measured moves (arms up, squats, high knees, toe touch) instead of only detecting them. The
method follows the Gym Form Coach skill: one signal per move, reps found by turning points with hysteresis, each rep
given a range against a target and an evenness against the player's own reps, and no result when the working joints
are hidden or out of the picture ("Step back so I can see all of you"). Changed for children seen from the front:
signals that survive a front view (hip drop, knee height, hand travel, shoulder angle), no points for slow lowering,
and no failing: a small move counts, a full move earns gold, two small ones get one spoken tip.
The targets (130 degrees, 0.45 torso, 55%, 60%) are this game's own starting values, not a medical standard.
The tracker also brightens the frame for the pose model in a dim room, and loads the bundled model before the network.

## Arms and shoulders

`js/core/cutrig.js` holds the joint rules, applied to every character whether a stored pose or a live player drives it:
shoulder lift 0–155° (a "V" beside the head, because these heads are wider than the shoulders) and 45° across the chest;
the shoulder point rises and moves in as the arm lifts (shoulder-blade rhythm, 1° for every 2° after the first 30°);
the elbow is a hinge, 0–150°, never backwards; wrists ±45°; blends swing the arm round the outside, not through the body.
Arms keep their drawn length up to shoulder height and lengthen by at most 38% overhead (it was 70%).
`tests/poses.html` draws a contact sheet of arm positions for any character: `/tests/poses.html?kinds=bunny,me,mom`.

## Voices and music

- English: Bunny's voice is Kokoro-82M `af_heart` (Apache-2.0), speed 0.95, +3.5 semitones: the same voice as
  the first game. All 208 English lines are recorded (`tools/make_voice.py`).
- Arabic: no recorded clips are bundled. The earlier Piper `ar_JO-kareem` clips were removed (unlicensed training
  data). Every Arabic line is read by the device's own offline Arabic voice until a licensed voice is recorded.
- Music and sound effects: CC0. Every asset and its licence is listed in `CREDITS.md`. The sing-along tunes are synthesised.
- Optional theme song: drop `assets/audio/music/theme.m4a` in and the start page uses it.
