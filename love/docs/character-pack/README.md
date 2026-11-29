# Character pack: Bunny, Bear and ME (cute 2D cutout rig)

This pack replaces the stiff placeholder characters in the Bunny Dash warm-up and Talking Me.
**Use these files as they are. Don't redraw the characters in code.** Every character is a set of
separate transparent parts (PNG at 2x plus SVG source), held together by a skeleton in `rig.json`.
Smooth motion comes from **tweening joint angles** between the poses stored in `rig.json`,
not from swapping whole-body images.

```
character-pack/
  characters/<bunny|bear|me>/
     rig.json              skeleton, pivots, draw orders, 29 pose keyframes, animation sequences
     png/*.png             2x transparent parts (crop-tight, pivot given in rig.json)
     svg/*.svg             vector source of each part (data-pivot="x,y" in SVG units)
     <name>-pose-sheet.png every pose + eyes/mouth close-ups (rendered from rig.json)
  backgrounds/             sky.png (opaque base), sun.png, clouds.png, hills_far.png, hills_near.png, grass.png (+ svg/)
  preview/bunny-warmup-preview.mp4 / .gif   the warm-up moves, rendered from the rig
  preview.png              all three characters
  tools/                   the Python generator + a reference renderer (compose_from_rigjson.py)
```

The three characters share **one skeleton**, so all three play every pose and animation. `me` has a
hair `tuft` and no `earL`/`earR`/`tail`. Angles for parts a character doesn't have are already removed.

---------------------------------------------------------------------------------------------------
## 1. Conventions (read this first)

* **Units:** 1 unit = 1 px at 1x. PNGs are 2x (`pngScale: 2`), so a unit is 2 PNG pixels.
  A character is about 300 units tall with the ears and about 150 units wide. Choose a display scale, for example
  `unitsToScreen = 1.9` on a 720p screen.
* **Axes:** x is right and **y is down** (screen space). The rig origin (`root`) is the middle of the hips.
  When standing, the ankles are at `ankleY = 46` and the soles are on the ground at `groundY = 63`.
* **Angles:** degrees, **clockwise-positive on screen**, and **local to the parent**. Angle 0 is the art as drawn,
  with limbs hanging straight down.
* **L / R** means **screen-left / screen-right** (mirror view, the same as the warm-up camera).
* **pivot** is the pixel inside the PNG (top-left = 0,0) that sits on the joint.
* **offset** is where a part's pivot sits in its parent's local space (units), measured from the parent's pivot.
* **Scale:**
  * `root.sx / root.sy` is inherited by everything. Use it for whole-body squash and stretch, and for the turn flip.
  * A part's own `scale` (in `pose.scale`) is **not inherited**. It only stretches that part's art, but it
    **does move its children**: multiply the child's offset by the parent's own scale. This lets the torso squash
    without squashing the head.
* `pose.offsets` (rare, side views only) replaces a part's default offset for that pose.

### World transform (exact; the same code renders the pose sheets)
```
Root      = Translate(screenX + root.x*u, screenY + root.y*u) * Rotate(root.rot) * Scale(root.sx, root.sy)
for each part (parents first):
   off    = pose.offsets[part] or part.offset
   ps     = ownScale[parent]                 (1,1 for root)
   N[part]= N[parent] * Translate(off.x*ps.x*u, off.y*ps.y*u) * Rotate(angle[part])     (N = no-own-scale)
   World  = N[part] * Scale(pose.scale[part] or (1,1))
draw PNG with World * Scale(u/pngScale) * Translate(-pivot.x, -pivot.y)
```
Here `u` = screen pixels per unit. `tools/compose_from_rigjson.py` is a 60-line reference that uses only
`rig.json` and the PNGs. Its output matches the vector renders.

### Draw order and layers
`rig.json → drawOrders` has four lists. Each pose names one in `pose.drawOrder`:
* `default`: legs → ears → torso → arms → head → eyes → mouth → tuft. Arms sit behind the head; they don't overlap it when down.
* `armsFront`: **arms are drawn ABOVE the head**. Use it for raised arms, wave, high five, hands on head, shoulders, knees, toes, cheer and dance.
* `back`: for the turn-around back frame. The tail is in front, the eyes and mouth are hidden.
* `side`: the far arm is behind the body, the near arm in front.
Switch the order at the moment the pose changes (or at 50 % of the tween).

### Variants (art swaps)
| part | variants |
|---|---|
| head, torso | `front`, `side` (profile facing screen-right; mirror with root.sx < 0), `back` |
| eyes | `open`, `blink`, `happy` (^ ^) |
| mouth | `closed`, `open`, `smile`, `O`: the lip-sync set |
| earL/earR | `front`, `back` |
| handL/handR | `rest` (round paw/fist), `open` (palm: wave, high five, hands up) |

`pose.variants` overrides the defaults. `pose.hide` lists parts not to draw (for example the eyes and mouth in the back view).

---------------------------------------------------------------------------------------------------
## 2. Poses and animations in rig.json

Poses (all with complete angles):
`idle, idle_down, wave_a, wave_b, jump_crouch, jump, jump_left, jump_right, land, hands_up, hands_down,
hands_on_head, shoulders, knees, toes, turn_1_front, turn_2_side, turn_3_back, turn_4_side, clap_open, clap,
high_five, disco_a, disco_b, dance_1..dance_4, cheer`.

The feet stay planted on the ground in every grounded pose (solved with IK when the pack was built), so a
plain angle tween won't make the feet slide.

`animations` are sequences `[poseName, secondsToReachIt, easing]`:
`idle_bounce, wave, jump, jump_left, jump_right, hands_up, hands_down, hands_on_head, shoulders, knees, toes,
turn_around, clap, high_five, disco, dance, cheer`. Loop the ones marked `loop: true`.
* **Sideways jumps:** add the travel distance to `root.x` of every key after take-off. Tween `root.x`
  **linearly** across the air time while y uses outQuad/inQuad. This gives a nice arc.
* **turn_around** (`flip: true`): over each step, set `root.sx *= max(0.06, |1 - 2e|)`, where `e` is the eased progress.
  Swap the head/torso/ear art and the own-scales at e = 0.5. This is the classic cartoon "card flip" turn.

### Tweening recipe (this is what makes it look like a cartoon video)
1. Interpolate `root.x/y/rot/sx/sy`, every angle, and every own-scale. Use this exact easing:
   `inOutSine = 0.5-0.5*cos(pi t)`, `outQuad = 1-(1-t)^2`, `inQuad = t^2`,
   `inOutCubic`, and `outBack(t) = 1 + 2.70158(t-1)^3 + 1.70158(t-1)^2` for poses that snap into place with a small overshoot.
2. **Anticipation and squash/stretch:** jumps always go `jump_crouch` (torso 1.08 × 0.90) → air (0.95 × 1.06) →
   `land` (1.1 × 0.9) → idle with outBack. Keep sx·sy ≈ 1 so the volume stays the same.
3. **Holds are never frozen.** While a pose is held, add a breathing bob: `root.y += 1.2*sin(2πt/1.1)`.
4. **Overlapping motion** on ears, tuft and tail uses one damped spring per part (dt = 1/60–1/30):
   ```
   vy = d(root.y)/dt (units/s); vr = d(root.rot + head)/dt (deg/s)
   targetL = clamp( 0.07*vy - 0.05*vr, -28, 28)     // ears flop outward when the body rises
   targetR = clamp(-0.07*vy - 0.05*vr, -28, 28)
   tuft    = clamp(-0.06*vr + 0.03*vy, -25, 25)
   spring: v += (170*(target - x) - 11*v)*dt ; x += v*dt      (tuft: k=120, d=8)
   angle[earL] = poseAngle + xL   (same for earR, tuft, tail)
   ```
5. Tween over 0.3–0.6 s for big pose changes and 0.15–0.2 s for claps. Hold for 0.6–1 s so a 4-year-old can copy it.

### Blinking
Use eyes `blink` for 0.12 s every 2.2–4.0 s (random), only while the pose's eyes are `open`. Now and then do a double blink.

### Lip sync (mouth variants: closed / open / smile / O)
* **With a TTS clip or text timing:** map letters or phonemes to mouths. A/E/I/H → `open`; O/U/W/Q → `O`;
  M/B/P/pauses → `closed`; everything else → `smile`. Hold each shape for at least 60 ms. About 10–12 changes a second looks natural.
* **Amplitude only** (simplest; works for the pre-made Kokoro/Piper clips): every 1/30 s, smooth the RMS
  (attack 0.5, release 0.15) and pick `rms < 0.02 → closed`, `< 0.06 → smile`, `< 0.12 → O`, `else → open`.
  Add hysteresis so it doesn't flicker.
* Between sentences, return to `closed`, or to `smile` when happy.

---------------------------------------------------------------------------------------------------
## 3. Backgrounds
`sky.png` is the opaque base layer. All the other layers are transparent 1920×1080 PNGs (and SVGs). The hills and grass
**run all the way to the bottom edge**, so there is no white strip behind the hills. Draw them in this order: sky → sun →
clouds → hills_far → hills_near → grass → characters. For gentle parallax, move clouds 6 px/s, hills_far 0, and
hills_near 0. Scale with "cover" (fill the screen and crop), never "contain", so no bars appear.

---------------------------------------------------------------------------------------------------
## 4. Unity example (C#, 2D)
Unity is y-up and counter-clockwise-positive, so **negate y and every angle**. Each part is a GameObject with
a child "art" object that holds the SpriteRenderer, so the own-scale isn't inherited.
```csharp
// Import the PNGs as Sprite (Single), Pixels Per Unit = 2 (1 rig unit = 1 Unity unit), Mesh Type = Full Rect.
// The sprite pivot (normalised) = (pivot.x / width, 1 - pivot.y / height). Set it on import or with Sprite.Create.
public class CutoutRig : MonoBehaviour {
  public TextAsset rigJson; public string folder = "bunny"; // PNGs in Resources/<folder>/png/
  class Bone { public Transform t, art; public SpriteRenderer sr; public Vector2 off; public string parent; }
  Dictionary<string, Bone> bones = new();  RigData rig; // RigData = JsonUtility/Newtonsoft classes mirroring rig.json
  void Awake() {
    rig = Newtonsoft.Json.JsonConvert.DeserializeObject<RigData>(rigJson.text);
    foreach (var p in rig.parts) {
      var go = new GameObject(p.name); var art = new GameObject("art"); art.transform.SetParent(go.transform, false);
      var b = new Bone { t = go.transform, art = art.transform, sr = art.AddComponent<SpriteRenderer>(),
                         off = new Vector2(p.offset[0], -p.offset[1]), parent = p.parent };
      bones[p.name] = b;
    }
    foreach (var b in bones.Values) b.t.SetParent(b.parent == "root" ? transform : bones[b.parent].t, false);
  }
  public void Apply(Pose a, Pose b, float t) {             // t already eased
    transform.localPosition = new Vector3(Mathf.Lerp(a.root.x, b.root.x, t), -Mathf.Lerp(a.root.y, b.root.y, t));
    transform.localEulerAngles = new Vector3(0, 0, -Mathf.Lerp(a.root.rot, b.root.rot, t));
    transform.localScale = new Vector3(Mathf.Lerp(a.root.sx, b.root.sx, t), Mathf.Lerp(a.root.sy, b.root.sy, t), 1);
    var pose = t < .5f ? a : b; var order = rig.drawOrders[pose.drawOrder];
    foreach (var kv in bones) {
      var n = kv.Key; var bn = kv.Value;
      Vector2 ps = bn.parent == "root" ? Vector2.one : OwnScale(a, b, bn.parent, t);
      Vector2 off = pose.offsets != null && pose.offsets.ContainsKey(n) ? new Vector2(pose.offsets[n][0], -pose.offsets[n][1]) : bn.off;
      bn.t.localPosition = new Vector3(off.x * ps.x, off.y * ps.y, 0);
      bn.t.localEulerAngles = new Vector3(0, 0, -Mathf.Lerp(a.Angle(n), b.Angle(n), t));   // + spring offsets for ears
      var s = OwnScale(a, b, n, t); bn.art.localScale = new Vector3(s.x, s.y, 1);
      bn.sr.sprite = SpriteFor(n, pose);                    // variant lookup -> Resources.Load<Sprite>
      bn.sr.enabled = !pose.hide.Contains(n);
      bn.sr.sortingOrder = order.IndexOf(n);                // draw order per pose
    }
  }
}
```
For Unity, the warm-up can also use a **Sorting Group** on the character so its parts sort together.
(Unity's own 2D Animation package / PSD Importer would also work, but `rig.json` already has everything you need.)

---------------------------------------------------------------------------------------------------
## 5. LÖVE example (Lua)
```lua
local json = require "dkjson"                    -- or rxi/json.lua
local Rig = {}
function Rig.load(dir)
  local r = json.decode(love.filesystem.read(dir .. "/rig.json"))
  r.img, r.byName = {}, {}
  for _, p in ipairs(r.parts) do
    r.byName[p.name] = p
    local function load(info) r.img[info.png] = love.graphics.newImage(dir .. "/" .. info.png); r.img[info.png]:setFilter("linear","linear") end
    if p.variants then for _, v in pairs(p.variants) do load(v) end else load(p) end
  end
  return r
end
-- pose = a tweened table {root=..., angles=..., scale=..., offsets=..., variants=..., hide=..., drawOrder=...}
function Rig.draw(r, pose, x, y, u)              -- u = screen px per rig unit
  local k = r.pngScale
  local root = love.math.newTransform(x + pose.root.x*u, y + pose.root.y*u, math.rad(pose.root.rot), pose.root.sx, pose.root.sy)
  local N, W, own = { root = root }, {}, { root = {1,1} }
  local function get(n)
    if W[n] then return end
    local p = r.byName[n]; if p.parent ~= "root" then get(p.parent) end
    local off = (pose.offsets and pose.offsets[n]) or p.offset
    local ps = own[p.parent]
    local t = N[p.parent]:clone():translate(off[1]*ps[1]*u, off[2]*ps[2]*u):rotate(math.rad(pose.angles[n] or 0))
    N[n] = t
    local s = (pose.scale and pose.scale[n]) or {1,1}; own[n] = s
    W[n] = t:clone():scale(s[1], s[2])
  end
  for n in pairs(r.byName) do get(n) end
  local hidden = {}; for _, h in ipairs(pose.hide or {}) do hidden[h] = true end
  for _, n in ipairs(r.drawOrders[pose.drawOrder or "default"]) do
    local p = r.byName[n]
    if p and not hidden[n] then
      local info = p.variants and p.variants[(pose.variants and pose.variants[n]) or p.default] or p
      love.graphics.push(); love.graphics.applyTransform(W[n])
      love.graphics.draw(r.img[info.png], 0, 0, 0, u/k, u/k, info.pivot[1], info.pivot[2])
      love.graphics.pop()
    end
  end
end
-- tween: lerp every number in root/angles/scale with the easing; take variants/hide/drawOrder from b when e >= 0.5
```
For speed, pack the PNGs into one atlas and use a SpriteBatch (Quads with the same pivots). If you use canvas
scaling for TV output, use `love.graphics.setDefaultFilter("linear","linear")` and mipmaps.

---------------------------------------------------------------------------------------------------
## 6. Changing or adding art
* All the art comes from `tools/art.py` (shapes and colours) and `tools/rig.py` (skeleton, poses, IK).
  Run `python tools/build_parts.py && python tools/sheets.py && python tools/anim.py bunny`
  (needs `cairosvg pillow numpy`, plus ffmpeg for the video).
* New poses: add them in `rig.py → build_poses()`. Use `arm_ik(side, handTarget)` and `grounded_legs(rootY)`
  so the hands land exactly and the feet stay planted.
* Keep the style rules: thick soft coloured outlines (4.6 units, a darker shade of the fill, never black), pastel
  radial-gradient fills, big dark eyes with two white highlights, rosy cheek gradients, and a head ≈ 1.3× the body width.
* **ME** is a generic cartoon boy. It is **not** made from any photo of Minu. Keep it that way. Minu's real photo and voice
  stay on the phone and are never uploaded or used to make art.
