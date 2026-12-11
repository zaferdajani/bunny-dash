# Bunny Dash: build-from-scratch prompt for an AI agent (any platform)

> **How to use this file.** Paste everything below the line into the agent as its task. Give it read access
> to the `zaferdajani/bunny-dash` repository: the working LÖVE (Lua) build in `love/` is the **reference
> implementation**, and every number in this prompt comes from that code. If this prompt and the code ever
> disagree, the code wins, and the agent must say so.

---

## 0. Your job

You are building **Bunny Dash**, a body-controlled movement game for one specific child, as a **native app**
on the platform named in your assignment (Unity 6, Godot 4, Flutter, native iOS/Android, or the web). The
child moves in real life: jumps, ducks, steps left and right, raises hands, touches head, shoulders, knees and
toes. A camera watches, on-device body tracking turns the picture into 33 body points, and characters on
screen respond.

A complete, tested reference build already exists in LÖVE 11.5 (`love/` in the repo). **Port its behaviour,
rules, numbers, art, sounds and tests exactly.** Do not redesign the rules; they were tuned for this child.

You are done when:
1. every mode in §6 works on the target platform with a real camera;
2. every acceptance test in §13 passes (automated where the platform allows, otherwise a written manual run);
3. the side-by-side check in §13.4 shows the characters moving like the real person;
4. you have reported anything you could not do, with the reason.

Work without asking the owner technical questions. He is a parent and clinician, not a developer. Ask only
about things only he can do (accounts, signing, secrets), and state each as one concrete action.

## 1. Who it is for, and the rules that never bend

**Minu** is 4½, autistic, hyperlexic (reads words before he follows speech, so **every move is also shown as
a big written word**), and bilingual **English / Jordanian Arabic**. He plays on a TV or tablet with a
grown-up nearby, sometimes with a parent as player 2.

Therapy and design rules (from the handover; all are enforced in the reference build):
1. **Never a fail.** No buzzers, no "wrong", no lives, no score loss, no game over. A bump only slows Bunny
   and shows "oops". A warm-up move that he cannot do still counts after 3 tries ("Good try! Next one!").
2. **Show, then say, then write.** Bunny demonstrates, the voice names it, the word appears in big letters.
   **The word appears only when Bunny starts that same move, and disappears when the praise starts.** (This
   was a real bug: the previous move's word showed over the praise. It is now an automated test, §13.3.)
3. **Teaching poses must be unmistakable and anatomically real** (§8.4). A child copies exactly what he sees.
   "Hands up" means arms straight above the head, not hands near the ears.
4. **Predictable and calm.** Short sessions, a gentle Calm Down mode, consistent voice and colours, no
   flashing effects.
5. **Privacy.** Camera frames, photos and voice recordings **never leave the device**. Only body-point numbers
   may move, and only between the camera code and the game on the same device or home network. No cloud
   speech, no analytics, no accounts, no ads, no network calls except optional asset downloads at build time.
6. **ME**, the player's own character, is a **generic cartoon boy**. Never generate it from Minu's photo.
7. Touch / remote control play must always work as a fallback when the camera fails.
8. Use the delivered character art. Never redraw characters as code-drawn shapes.

## 2. How the pieces fit

```
camera ──► body tracking (MediaPipe Pose, 33 points, up to 2 people) ──► per-frame landmarks
       ──► One Euro filter ──► classifier (jump / duck / lane)            ──► runner
                          └──► pose matching (similarity, checker, reps)  ──► warm-up, sing, dance, exercise, family
                          └──► puppet (landmarks ─► joint angles ─► cut-out rig) ──► the player's character
```

Keep the **game logic pure and engine-free** (classifier, filter, checker, reps, duo, similarity, runner rules,
rig maths) so it can be unit-tested headless, exactly as the reference does (`love/systems/*.lua`, tests in
`love/tests/`). Rendering and camera code sit on top.

On a phone/tablet/TV the camera and tracking run in-process (MediaPipe Tasks / the MediaPipe Unity Plugin /
ML Kit). The reference build runs tracking in a separate Python helper that sends UDP JSON to the game; you
do not need that split, but keep the **message shape** (§4.2) as your internal frame type, because the tests
and recorded clips use it.

## 3. Conventions that caused real bugs: read before writing code

- **Mirror space.** The child sees the screen like a mirror. Raw camera x is not mirrored. In the game's pose
  space, x is mirrored: `x = -(p.x - hipX) * aspect / torso`. **+x (and +ox) is the child's own RIGHT**, lane
  +1. When he steps to his own left, raw camera x increases. The reference test child once had this sign
  backwards and the tests still passed (blocks leave other lanes free), so there is now an explicit check that
  LEFT cues produce left moves (§13.2).
- **Landmark indices.** MediaPipe Pose indices 0-32. (Lua is 1-based, so the reference writes `lm[i+1]`.)
  Shoulders 11/12, elbows 13/14, wrists 15/16, index fingers 19/20, hips 23/24, knees 25/26, ankles 27/28,
  heels 29/30, foot tips 31/32, nose 0, ears 7/8.
- **Time.** Use the capture timestamp from the tracker, not the time a frame reached the game logic.
- **The art is chibi** (head ≈ twice an arm's length). Joint angles copied straight onto it look wrong in
  some poses; §8.4 says exactly how this was solved. Read it before animating anything.
- **Settings value `mid`** is legacy; treat it as `normal`.

## 4. Body tracking

### 4.1 Model and settings
- MediaPipe **Pose Landmarker**, VIDEO / LIVE_STREAM mode, `num_poses = 2` (1 for single-player screens is
  fine). Model **lite** by default; switch to **full** if no full body has been seen after 6 s; back to lite
  if the median inference time over 40 frames exceeds 80 ms.
- `min_pose_detection_confidence = min_pose_presence_confidence = min_tracking_confidence = 0.4`.
- "Full body seen": shoulders and hips visibility > 0.35, an ankle > 0.3, and nose or an ear > 0.3.
- Camera request 1280×720 at 30 fps. Front camera on phones/tablets.
- Sort people biggest first by `abs(hip.y - shoulder.y)`.

### 4.2 Frame message (keep this shape internally)
```json
{"t":"p","seq":123,"ts":4100,"cap":1733900000000.0,"w":1280,"h":720,"model":"lite","ms":21.4,
 "l":[x,y,z,vis, ... 33 points, 4 dp], "l2":[second person, if any]}
```
No body: `"l":[]`, `"none":true`. Drop frames with `seq <= last` (unless seq jumped back by > 1000: the
sender restarted). Latency = receive time − `cap`; keep the median of the last 90.

### 4.3 One Euro filter
`tau = 1/(2π·cutoff)`, `alpha = 1/(1 + tau/max(dt,1e-3))`, `dt` clamped to [1/120, 0.12] s; a gap > 0.15 s
snaps to the new value with zero velocity; derivative filtered at `dCutoff`; `cutoff = minCutoff + beta·|dx|`;
NaN/missing keeps the last value. The classifier uses **minCutoff 1.5, beta 0.45, dCutoff 1.0**.

### 4.4 Players
- Two players: **player 1 = the person with the larger raw hip x** (screen-left in the mirrored view).
- One player: follow the person nearest to where player 1 was last (else the calibrated centre, else 0.5),
  so a grown-up standing beside him never takes over.
- A player unseen for 600 ms has no landmarks; the classifier still updates so a held duck is released.
- Quiet auto-calibration after 45 consecutive full-body frames.

## 5. Move classifier (runner, exercise, warm-up jump/left/right)

All distances are fractions of body height unless stated. Sensitivity multiplier `s`: low 1.35, normal 1.0,
high 0.72 (higher = harder to trigger). Visibility: body 0.35, feet 0.3.

**Features per frame:** need shoulders and hips; `sh` = mean shoulder y, `hip` = mean hip y, `cx` = mean x of
the four, `torso = |hip − sh|` (reject < 0.02). Feet visible = ankle visible and ≥ 2 foot points and lowest
foot y < 0.99. `headY` = min y of points 0,1,2,4,5. `bodyH = footLo − headY` if head and feet visible, else
`2.8·torso` (min 0.05). Centre of mass weights: hip 0.5, shoulders 0.25, nose 0.15, ankle 0.1.

**Thresholds:** `disp = max(0.016, (hopThresh or 0.030)·s)`, `vel = max(0.10, (hopVel or 0.17)·s)`,
`ank = max(0.016, 0.024·s)`.

**Stand-still calibration:** 1500 ms window, body centred (0.28 < cx < 0.72), ≥ 8 frames, hip spread ≤
0.3·torso; baseline = mean of features; torso floored at 0.025.

**Hop calibration (3 small hops):** hop starts at rise > min(0.016, 0.7·disp) and vel > 0.05; a peak is
recorded when rise falls below half the peak, ≥ 350 ms after the previous one; finish at 3 peaks (or 12 s with
2, or 14 s). Then `hopThresh = clamp(0.55·smallest peak, 0.018, 0.07)`, `hopVel = clamp(0.45·smallest peak
velocity, 0.10, 0.5)`; save them.

**Jump:** rise = max(filtered, 3-sample median) of hip/shoulder/com/ankle rise ÷ bodyH; `vel = max(com
velocity, 0.85·raw velocity over 280 ms)`. flight = feet visible, both ankles rose > ank, com rise > 0.8·disp.
bothRise = hip rise > 0.45·disp and shoulder rise > 0.35·disp. strong = rise > disp and vel > th.vel and
bothRise and (no feet visible or flight). hopped = flight and rise > 0.9·disp and vel > 0.7·th.vel and
bothRise. **Fire** when not ducking, > 500 ms after the last jump, after 2 consecutive strong frames (or
immediately if hopped, or rise > 1.25·disp). Air ends > 200 ms after rise < 0.45·disp, or at 1200 ms.

**Duck** (torso units × s): on when shoulder drop > 0.38 and (hip drop > 0.12 or shoulder drop > 0.65), not
within 400 ms of a jump, held 2 frames; off when shoulder drop < 0.2 for 2 frames.

**Lane:** `dx = (cx − base.cx)/torso` (negated if the parent's *flip* setting is on). Enter at 0.6·s, exit at
0.35·s; **dx > enter → lane −1 (his own left)**; dx < −enter → lane +1; held 2 frames; may jump straight to
the opposite side. **Drift-follow** the baseline (rate 0.02, cx 0.01) only when idle, lane 0, rise < 0.5·disp,
|vel| < 0.5·th.vel and |dx| < 0.25. After > 1 s lost, release duck and reset.

Required results (reference `tests/test_classifier.lua`): standing still → 0 events; 3 hops → 3 jumps;
marching on the spot → 0 jumps; squat → 1 duck; step left → lane −1. Live: hops of ~4 % of body height are
detected 10/10; 60 s of standing, waving and marching → 0 false jumps.

## 6. The modes

Start screen tiles: **Running game, Copy the Bunny, Head Shoulders Knees & Toes, Dance Party, Exercise, Family
(2 players), Calm Down, Camera test**, plus the grown-ups corner (hold the gear 1 s). Every movement mode shows
two characters: **Bunny** demonstrates; the **player's own character** (ME for player 1, Bear for player 2,
selectable) is a live puppet of the child (§8.3).

### 6.1 Running game
Pseudo-3D track, three lanes 2.2 units apart, objects spawn at z = −72.

| | slow (default) | normal | fast |
|---|---|---|---|
| speed | 6.5 | 9 | 12 |
| seconds between obstacles | 4.6 | 3.5 | 2.7 |
| cue lead time (s) | 3.2 | 2.6 | 2.1 |

- Obstacles: a shuffle bag with each enabled type twice (jump, duck, block). A block fills his current lane;
  above slow there is a 35 % chance that an adjacent lane is blocked too. Items between obstacles: 45 % the
  next letter of the current word, else 25 % fruit, else a line of 4 stars.
- Words: MINU, CAT, SUN, JUMP, STAR, BUNNY, DOG, RUN, HOP, MOON, TREE, FROG. A completed word shows big for
  2.4 s and is spelled aloud letter by letter, then said.
- Points: star +1, fruit +2, letter +3. Each clear: speed boost +0.015 (max 1.25); every 3rd clear "Great!".
- Bump: wobble, 0.55× speed for 1.4 s, "oops". Nothing is ever lost.
- Jump physics: vy 9.2, gravity 24. **Assist mode** (default on): once he jumps or ducks within cue time +0.4 s,
  the obstacle counts as cleared and Bunny floats/ducks until it has passed.
- Cues: the nearest unresolved obstacle within cue time; JUMP orange, DUCK purple, LEFT pink at 33 % width,
  RIGHT blue at 67 %; for a block the cue points to the nearest free lane; spoken once per obstacle, at most
  one voice cue per 0.9 s.
- Pauses when the body is lost for 1.2 s; resumes after 0.5 s seen.
- Camera: FOV 55° (62° if aspect < 1.5), eye (camX, 4.9, 7.6) looking at (0.25·x, 0.6, −10),
  camX eases to 0.35·x; linear fog 45→80, horizon colour #fff3d6.
- Touch: tap = jump, swipe up/down = jump/duck, swipe sideways = lane. Keys: arrows/WASD/space.
- Start flow: stand in the box (3-2-1, quiet calibration) → 3 small hops (hop calibration, skippable) → run.
  If no camera frames for 6 s: "camera not found" and touch play after 3 s.

### 6.2 Copy the Bunny (warm-up)
1. **Bunny's song** (19.5 s, CC0 "Children's March Theme"): Bunny enters, dances, jumps, steps left-right,
   claps, dances; lyrics light up word by word (karaoke).
2. **11 moves**, each: wait until he is visible (else "Step back, so I can see all of you!" every 8 s) →
   Bunny demonstrates while the word shows and the voice says the line → he has 6.5 s (attempt 1), 7.5 s
   (attempt 2: "Watch me again!", demo at 0.8 speed), 7.5 s (attempt 3: "Let's do it together!"). Success =
   chime, clap, confetti, star, Bunny claps, a "yay" line (cycling yay1-5). After 3 misses: "Good try! Next
   one!" and it counts.

| # | id | kind | EN word | AR word | voice line |
|---|---|---|---|---|---|
| 1 | jump | event | JUMP | انط | Jump! Jump in place! |
| 2 | left | event | LEFT | شمال | Jump to the left! |
| 3 | right | event | RIGHT | يمين | Jump to the right! |
| 4 | head | hold | HANDS ON HEAD | إيدين عالراس | Put your hands on your head! |
| 5 | up | hold | HANDS UP | إيدين لفوق | Put your hands up! |
| 6 | down | hold | HANDS DOWN | إيدين لتحت | Put your hands down! |
| 7 | turn | event | TURN AROUND | لف | Turn around! |
| 8 | head (song) | hold | HEAD | راس | Head, shoulders, knees and toes! / Head! |
| 9 | shoulders | hold | SHOULDERS | كتاف | Shoulders! |
| 10 | knees | hold | KNEES | ركب | Knees! |
| 11 | toes | hold | TOES | أصابع | Toes! |

3. End: Bunny dances, "You are ready! Let's play!", buttons LET'S PLAY / AGAIN.

**Checker** (`warmup_checker.lua`): sensitivity k = low 1.25 / normal 1 / high 0.75; a hold must last
**500 ms** (dropouts < 180 ms tolerated); ruler S = 90th percentile torso over 3 s (≥ 0.9·base torso). Both
hands needed (1 on high). Head point = ear midpoint (or nose) minus 0.08·S.
- up: wrist.y < shoulder.y − 0.7·S·k · down: wrist.y > shoulder.y + 0.55·S·k
- head: wrist within 0.62·S/k of the head point and above shoulder − 0.2·S
- shoulders: within 0.42·S/k of a shoulder and between head + 0.3·S and shoulder + 0.45·S
- knees: wrist y within [knee − 0.45·S/k, knee + 0.4·shin], |dx| < 0.6·S/k
- toes: wrist y > knee + max(0.15·S, 0.45·(ankle − knee))·k
- jump/left/right: classifier events (or already in that zone after 900 ms)
- turn: shoulder width ratio to its 80th-percentile base drops below 0.3/k (or nose lost), then returns above
  0.6 for 200 ms.

### 6.3 Head, Shoulders, Knees & Toes (sing-along)
Traditional tune (public domain), 3 rounds at **90, 110, 132 bpm**. Each word lights up as it is sung; a bell
plays the melody note, a kick on odd words and a clap on even ones; Bunny eases to the touch pose
(`max(0.12, 0.35·word duration)`). A correct touch at any time during the word = 1 star. Eyes/ears/mouth/nose
use the face touch. "Faster!" between rounds (2.2 s). Melody (MIDI): 67 69 66 67 64 67 67 67 | 67 69 66 67 62
67 67 67 | 60 64 67 72 74 72 71 72 | 69 71 67 69 71 72 72 72.

### 6.4 Dance Party and Calm Down
Beat 0.5 s (120 bpm). Each dance move lasts 4 beats (calm: 8 beats, lullaby music, played once). Scoring starts
1 beat into the move and keeps the best pose similarity (§7). Similarity ≥ **0.72** = star and glow. Two
players: both can get stars; the crown goes to the better copy by more than 0.03, else a tie (no crown).

### 6.5 Exercise
Five exercises, 10 reps each, counted aloud "1…10": **bunny hops** (classifier jump), **squats** (duck off),
**side hops** (a lane change different from the last), **arms up** (both wrists above nose − 0.1·S, then both
below shoulder + 0.2·S, counted home→out→home), **jumping jacks** (out = arms up and feet apart > 1.7× hip
width; home = arms down and feet < 1.5× hip width). Two players: first to 10 gets the crown.

### 6.6 Family (2 players)
Each player's character stands where that person really stands. 45 s games:
- **High five:** counts only when **one raised hand of each player** (wrist or index finger at least 0.2·S
  above its own shoulder) meet: distance < 0.45·S; hands must separate past 1.2·S before the next one counts.
  Hands touching at shoulder height (a T-pose) do **not** count. Bunny shows the move in the corner (one arm
  raised high, palm open). Sparkles at the meeting point.
- **Jump together:** both jump within 450 ms of each other; a solo jump earns nothing.
- **Battles:** dance battle, sing battle and exercise race. **Both players always get stars**; the better one
  gets the crown (tie margin 0.03).

### 6.7 Camera test and grown-ups corner
- Camera test: stand still 3 s, then **10 hops in 30 s** (pass ≥ 9), then **60 s standing/waving/marching**
  (pass: 0 false jumps, ≥ 28 fps, latency < 100 ms). Save the results locally.
- Grown-ups corner (hold the gear 1 s, or P / a long press on the remote): speed (slow), sensitivity (normal),
  which obstacles (all on), assist (on), voice / music / sound (on), skeleton picture (on), flip left-right
  (off), language (EN), characters (ME / Bear), redo hops, recalibrate, start screen. Persist locally.

## 7. Pose similarity (dance, sing, battles)

Pose space: hip midpoint origin, torso length = 1, mirrored x. Compare 8 limb segments: arms (11-13, 13-15,
12-14, 14-16) weight 2, legs (23-25, 25-27, 24-26, 26-28) weight 1. For each segment: `change = min(1,
|target angle − standing angle| / 45°)`, weight `w·(0.15 + change)`, score `max(0, 1 − |angle diff|/90°)`. Plus
a shoulder-height term (weight `0.5 + 4·min(1, |Δ shoulder y|/0.4)`, score `max(0, 1 − |diff|/0.6)`).
Similarity = weighted mean. The weighting matters: without it, standing still scored 0.75 against dance moves.
Standing still must stay under the 0.72 line for every dance move (a test).

## 8. Characters

### 8.1 The art pack
`love/assets/characters/{bunny,bear,me}/`: one PNG per body part plus `rig.json`. Style: thick outlines in a
darker shade of the fill (never black), pastel fills, big eyes. Family-owned art.

**The cast (19 more, approved 2026-12-11):** girl_pigtails, girl_puff, boy_fringe, boy_curly, teen_girl,
teen_boy, mom_hijab, mom, dad, kitten, puppy, panda, fox, elephant, lion, penguin, duckling, piglet, unicorn.
Their source sheets are in `art/` (see `art/README.md`). They were cut into rigs by
`love/tools/cut_characters/` (read its README before changing one).
- **Each rig copies ME's skeleton, poses and animations exactly.** Only the art, eye/mouth offsets, shoulder
  x, head offset and an optional tail differ, so every mode works with any character.
- **Arms and legs are drawn capsules in the character's colours.** The generated limb pieces were unusable.
- **Ears or earmuffs are baked into the head views**, so there are no ear parts. There is no tuft.
- **The list lives in `render/figures.lua` `F.CAST`.** The grown-ups' "character" button cycles `F.ORDER`
  (me, bear, bunny, the cast, then monkey and frog, which still use the Kenney CC0 picture heads).
- **Fix a character in `map.json` and rebuild; never hand-edit its PNGs or rig.** Then look at
  `love . --posesheet --cast --kind=<name>,me` before trusting it. `tests/test_cutrig.lua` and
  `tests/test_proportions.lua` run over the whole cast.

### 8.2 rig.json (cut-out skeleton)
- `conventions`: y down; **angles in degrees, clockwise positive, local to the parent; 0 = hanging straight
  down**; L/R = screen-left/right; `groundY` 63, `ankleY` 46; `pngScale` 2.
- `parts`: name, parent, offset (in parent space), z, png + size + pivot, or `default` + `variants`
  (head/torso front/side/back; eyes open/blink/happy; mouth closed/open/smile/O; ears front/back; hands
  rest/open). A part's own scale is **not inherited**, but it scales its children's offsets.
- `drawOrders`: default, armsFront, back, side.
- `poses` (29): `{root{x,y,rot,sx,sy}, angles, scale, offsets, variants, hide, drawOrder}`.
- `animations` (17): keys `[poseName, seconds, easing]`, `loop`; `turn_around` uses a card flip (squeeze
  root.sx to ~0.08 over the first half, swap the art to the back view, open again).
- Forward kinematics: `N = N[parent] · T(offset · parentScale · u) · R(angle)`, draw with `N · S(ownScale)`.
  Blends interpolate numbers and switch discrete choices (variants, draw order) at the halfway point. **A
  blend must copy tables, never share them** (a shared offsets table caused floating arms).
- Life: ear/tail springs (k 170, d 11; tuft k 120, d 8), breathing bob 1.2·sin(2πt/1.1), blinks 0.12 s every
  2.2-4 s (20 % double), mouth follows the voice level (attack 0.5, release 0.15; < 0.02 none, < 0.06 smile,
  < 0.12 O, else open).

### 8.3 The live puppet (landmarks → joint angles)
`fromJoints`: pose space joints → torso angle (clamped ±35°) → for each limb `upper = angle(shoulder→elbow) −
parent`, `lower = angle(elbow→wrist) − angle(shoulder→elbow)` with `angle = atan2(−dx, dy)` in degrees; legs the
same from the hips; feet kept flat; head tilt = clamp(0.6·shoulder-line angle − 0.3·torso, ±15°); the body
sinks when shoulders come toward hips (squat); hands use the open variant above the shoulder; facing away
(shoulders swapped or nose lost) shows the back art. Round trip pose → joints → pose must be exact (0.00°).

### 8.4 Real-body corrections (the lesson that cost the most)
The owner watched a gameplay video and said, rightly, that the arm motions were not real and would confuse
his children: "hands up" looked like hands on head, the high five was two T-poses, and the arms looked like
sticks. Causes and fixes, all in `love/systems/proportions.lua`, applied to **every** pose before drawing
(teaching poses and the live puppet alike):
1. **Arm length follows arm height.** Chibi arms are too short to reach above the big head. The arm stretches
   ×1.7 when raised and is drawn as the artist drew it (×1.0) when hanging, with a smoothstep between 40° and
   120° of upper-arm angle. (A constant ×1.9 fixed "hands up" but made hanging hands reach the shoes.) Legs
   ×1.15.
2. **Touch poses are solved by where the hand must be**, with two-bone IK, elbows always bending outward:
   hands on head = palms on the crown, upright (never crouch to touch the head); shoulders = palm on top of
   the same shoulder; knees and toes = bend forward (shorten the torso) only as far as needed to reach.
3. **Joint limits:** elbows fold at most 162°, knees 150°.
4. **Shoulders rise** up to 6 rig units when the arm goes above 90°.
5. **Clear teaching poses:** hands up = both arms 170° (straight, open palms, fingertips well above the head
   and ears); high five = ONE arm raised high (160°), palm open, the other relaxed.
6. **Scoring targets stay human.** Touch poses and the T-pose are scored against human-proportioned stick
   poses, not against the chibi art's angles.

Tests: fingertips of "hands up" at least 8 units above the head top; every touch pose within 6 units of its
target with the elbow outward; hanging fingertips no lower than the knee; limits respected; source poses
never modified.

## 9. Graphics and screens

- 1280×720 design space, scaled by `min(W/1280, H/720)`; must also fit phones in landscape, tablets and TVs
  (TV: everything reachable with a D-pad).
- Palette (RGB 0-1): ink .24 .17 .32 · green .30 .77 .42 · pink 1 .44 .63 · yellow 1 .82 .25 · blue .35 .66 .94
  · purple .48 .36 1 · orange 1 .54 0 · panels white at 92 % · soft shadows black at 18 %.
- Fonts (SIL OFL): **Fredoka SemiBold** (Latin), **Noto Naskh Arabic** (Arabic).
- Scenes: soft meadow (sky, clouds, sun, hills, flowers) for the movement modes; themes meadow / party /
  sunset / night. Big rounded buttons, star counter top centre, gear top right, big outlined move words.
- Effects: confetti, sparkle bursts, gentle glow on a good copy, a crown for the battle winner.
- Assets and licences (keep `CREDITS.md` up to date): characters and backgrounds family-owned; Kenney packs
  (animal heads, scene, items, icons, effects) CC0; OpenGameArt music and SFX CC0 (titles in CREDITS.md).

## 10. Sound and voice

- Pre-rendered voice clips: `assets/voice/{en,ar}/<key>.ogg` (24 warm-up lines) and `assets/cues/{en,ar}/`
  (runner cues, letters, words, numbers). EN: Kokoro-82M `af_heart` (Apache-2.0), speed 0.95, pitched up 3.5
  semitones. AR: Piper `ar_JO-kareem-medium` pitched up 5 semitones. **The Piper Arabic voice's training data
  has no licence: family use only; replace it before any public release.** No runtime TTS, no cloud speech.
- A missing Arabic clip falls back to English. Cues: at most one per 0.9 s.
- Music volumes: menu/run 0.35, dance 0.45, exercise/family 0.40, lullaby 0.45; music ducks to ×0.35 (warm-up:
  0.10) while a voice plays. Formats: Ogg Vorbis (no m4a).

Voice lines (EN / AR):

| key | English | Arabic |
|---|---|---|
| hello | Hi! I'm Bunny! Let's move together. Do it like me! | مرحبا! أنا أرنوب! يلّا نتحرك مع بعض. اعمل مثلي! |
| see | Step back, so I can see all of you! | ارجع لورا شوي، حتى أشوفك كلك! |
| like | Do it like me! | اعمل مثلي! |
| up | Put your hands up! | ارفع إيديك لفوق! |
| down | Put your hands down! | نزّل إيديك لتحت! |
| jump | Jump! Jump in place! | انط! انط مكانك! |
| left | Jump to the left! | انط على الشمال! |
| right | Jump to the right! | انط على اليمين! |
| turn | Turn around! | لف حوالين حالك! |
| onhead | Put your hands on your head! | حط إيديك على راسك! |
| song | Head, shoulders, knees and toes! | راس، كتاف، ركب، وأصابع! |
| head / shoulders / knees / toes | Head! / Shoulders! / Knees! / Toes! | راس! / كتاف! / ركب! / أصابع! |
| yay1-5 | Yay! Great job! / You did it! / Super! / Wow! Like me! / High five! | يا سلام! برافو! / عملتها! / شاطر! / واو! مثلي تمام! / كفك! |
| again | Watch me again! | شوفني مرة كمان! |
| together | Let's do it together! | يلّا نعملها مع بعض! |
| try | Good try! Next one! | محاولة حلوة! اللي بعدها! |
| ready | You are ready! Let's play! | إنت جاهز! يلّا نلعب! |

## 11. Language and text

English and Arabic, switchable in the grown-ups corner. Every on-screen string has both
(`love/core/i18n.lua`). Arabic must be shaped and right-to-left; most engines do this natively (Unity needs
RTL support, e.g. TextMeshPro with an RTL plugin; Godot/Flutter/web/native handle it). Keep digits and Latin
left-to-right inside Arabic text. The big move words are the most important text in the game.

## 12. Platform notes

- **Unity 6 (the owner's chosen native route):** MediaPipe Unity Plugin (homuler) for Pose Landmarker on
  Android, Android TV and iOS; URP 2D; sprites per part with a transform hierarchy that mirrors `rig.json`;
  build Android (APK/AAB) and Android TV first, iPhone via GitHub Actions macOS runners (game-ci). Build
  secrets the owner must add to the repo: `UNITY_LICENSE`, `UNITY_EMAIL`, `UNITY_PASSWORD`. Without a paid
  Apple account, iPhone installs are via Sideloadly with a free Apple ID (reinstall every 7 days).
- **Godot 4:** Pose via a GDExtension wrapping MediaPipe Tasks (Android/iOS), or a companion process sending
  the §4.2 messages over UDP; Skeleton2D or a Node2D hierarchy for the rig.
- **Flutter:** `google_mlkit_pose_detection` (33 landmarks, same indices) or MediaPipe Tasks via platform
  channels; CustomPainter for the rig. ML Kit does not give the same visibility scale: re-check every
  visibility threshold against recorded clips.
- **Native iOS / Android:** MediaPipe Tasks Vision (both platforms). Apple Vision's body pose has 19 joints,
  not 33: if used, map explicitly and re-validate the classifier.
- **Web:** `@mediapipe/tasks-vision` PoseLandmarker in the browser (the original web prototype in this repo
  does this); Canvas/WebGL rendering.
- **TV:** Android TV needs a USB/UVC webcam or a phone acting as the camera sending §4.2 messages over the home
  network (the reference build supports exactly this with `--host`). Never send pictures over the network.
- Performance target: 30 fps tracking, ≤ 100 ms camera-to-screen latency, stable on a mid-range Android phone.

## 13. Acceptance tests

Port the reference tests (`love/tests/*.lua`, `love/states/autotest.lua`). They drive the game with
**synthetic children**: 33-point skeletons generated from stick poses and fed through the real input path.

### 13.1 Unit
classifier scenarios (§5) · warm-up checker detects every hold move · runner rules (speeds, spawning,
assist, never losing) · projection · rig round trip 0.00° · every warm-up move completes from Bunny's own
demonstration · Arabic shaping · similarity (standing still < 0.72 for every dance move), rep counters,
high five (raised hands meeting count, T-pose touching does not, each touch counts once, hands must part),
jump together within 450 ms, crown/tie rules · proportions (§8.4).

### 13.2 Playthroughs (whole game, synthetic child)
- **Runner:** calibrate, hop-calibrate, play 65 s with a body-controlled child that obeys cues after 0.4 s:
  ≥ 8 clears, ≤ 1 bump, every LEFT cue answered by a move to his own left and every RIGHT by a move right;
  hiding for 1.6 s pauses, returning resumes.
- **Warm-up:** completes all 11 moves.
- **Sing:** child 1 earns ≥ 85 % of stars; with a weaker child 2, child 1 wins.
- **Dance:** ≥ 85 % stars; two players: the better copier gets more crowns.
- **Exercise:** all 5 exercises reach 10.
- **Family:** 4 of 4 raised-hand high fives; 4 of 4 jump-together stars and 2 solo jumps that do not count.

### 13.3 Label sync
Throughout the warm-up, on every frame where a move word is on screen, Bunny must be demonstrating that same
move. Zero mismatched frames. (The old code had 457.)

### 13.4 Real-movement check (do this before showing anyone a video)
Run the body tracker on **real videos of real people** doing each move (hands up, high five, wave, clap, jump,
squat, side step, turn, toe touch), drive the game's character from those landmarks, and render a side-by-side:
**real person, mirrored, with body points | the character | Bunny's teaching pose**. Look at it. The character
must copy the person's arms and legs, and Bunny's teaching pose must look like what the real person does.
Reference tooling: `love/states/replay.lua` (`love . --replay=dump.jsonl --out=prefix --move=hands_up`) with
dumps made by `companion/pose_server.py --video clip.mp4 --dump dump.jsonl`. Measured in the reference build:
character arm angles equal the real arm angles (0° mean difference, elbows under 1° mean); a real adult's
"hands up" peaks at ~154° with slightly bent elbows, and Bunny teaches 170° straight. Use stock clips only for
internal checking and never commit them to the repo. Check each clip's licence: Mixkit has two (the Free
licence allows commercial use; the Restricted licence is personal or educational use only, so never ship
those clips or train on them). Free stock has no full-body front-on clips for high five, head-shoulders-
knees-and-toes, waving or clapping; film the family's own front-on reference clips for those.

### 13.5 Live
With a real camera: 10 small hops → ≥ 9 counted; 60 s standing, waving, marching → 0 false jumps; ≥ 28 fps;
latency < 100 ms.

## 14. Mistakes already made: do not repeat them

1. **Inventing movement.** Poses typed in by hand for the test children looked unreal. Validate against real
   people (§13.4), not against your own assumptions.
2. **Chibi proportions taken literally.** Copying angles onto a big-head body makes "hands up" read as "hands on
   head". Use §8.4.
3. **Labels out of sync with the demonstration.** Set the word on the same frame the demo starts; clear it
   when praise starts.
4. **A high five that is not a high five.** Require raised hands, show one raised hand, test that a T-pose
   touch does not count.
5. **Mirror sign errors.** Keep one convention (§3) and test direction explicitly.
6. **Shared mutable pose tables** between blends: copy.
7. **Tests that cannot fail.** Every important test was checked by running it against the broken code and
   confirming it fails. Do the same for yours.
8. **Two processes on one port** in the test runner made a passing test fail; give tools their own port.
9. **Rejecting no-input as patient behaviour.** "Not detected" is a statement about the camera (framing,
   light, distance), never about the child; show the "step back" hint, never blame.

## 15. Suggested order of work
1. Camera + tracking on the target device; show the 33 points; record test clips (local only).
2. Pure logic ports with their unit tests (§13.1).
3. Rig loader and renderer for the three characters; poses, animations, live puppet; §8.4 corrections.
4. Copy the Bunny (the core teaching loop), then the runner, then sing, dance, calm, exercise, family.
5. Audio, voice, Arabic.
6. Grown-ups corner, camera test, touch/remote fallback.
7. Playthrough tests, the real-movement side-by-side, a live camera test, packaged builds.
