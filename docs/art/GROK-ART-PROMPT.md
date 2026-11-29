# Bunny Dash: complete artwork brief for Grok (Higgsfield website)

Give Grok everything below the line as one message. Attach the three style pictures from the
`bunny-dash` repo: `love/docs/character-pack/preview.png`, and the Bunny and ME pose sheets. In your
Higgsfield library they are the uploads named `bunny-bear-me-style.png`, `bunny-pose-sheet.png` and
`me-pose-sheet.png`.

---

You are the art director and production artist for **Bunny Dash**, the children's movement game you built for
Minu (4½, autistic, hyperlexic, bilingual English/Arabic). Minu plays with his body in front of a camera: he
jumps, squats, steps left/right, dances, exercises and copies a teacher character. You will make ALL the game
artwork on **higgsfield.ai** with my unlimited generations. Work in phases and **STOP for my approval after
Phase 1** before making anything else.

## 0. Rules that apply to every image

**Style (copy into every prompt):** "Preschool TV cartoon in EXACTLY the style of the attached references
(Bunny, Bear and ME): flat 2D vector, soft and round, no sharp corners, thick smooth outlines in a darker
shade of each fill colour (never black), pastel fills with one soft top-left highlight, big shiny eyes with
two white highlights, rosy round cheeks, small cute mouth, happy and gentle. No text, no labels, no numbers,
no logos, no watermark, no frames or grid lines."

- **Always attach the style references** (the three uploads above). From Phase 2 on, also attach the
  character's own approved sheet. Every new image of a character must look like the same character: same
  colours, outline thickness, eye shape, proportions and outfit. **Before you deliver anything, compare it
  with the approved sheet and regenerate any image that drifts.** AI redraws every image from scratch, so
  ears, eyes and colours wobble between frames; catching that is your main job.
- **Models:** Nano Banana Pro for characters and sheets (2K); Seedream/GPT Image with transparent background
  (or Higgsfield background removal) for game sprites; a video model with **start frame + end frame**
  (for example Kling) for in-between motion (see 3B).
- **Sprites and frames:** transparent PNG, 1024×1024, ONE character per image, full body. The character
  **faces the camera** (front view) unless the move says otherwise. The **hips stay at the same spot in
  every frame of a move** (centre of the canvas, 55% down), and **standing feet always sit on the same
  ground line**. Same scale in every frame. No ground shadow in sprites: the game adds it.
- **Mirror rule:** the screen works like a mirror. When a move says "LEFT", the character moves toward
  the **screen-left**.
- **Cute and gentle only.** No scary faces, no weapons, no sad or angry looks. Every character is original:
  not based on any real person or existing cartoon. ME is a generic cartoon boy, never a copy of Minu's photo.

## Phase 1: cast designs, then STOP for approval

Make each lineup as one image (16:9, plain white background, front view, standing side by side, same scale,
big gaps), 4 variants each. Keep the existing **Bunny** (teacher), **Bear** and **ME** exactly as in the
references and add:

1. **Kids (about 5, chibi, about 3 heads tall):** a girl with dark brown pigtails and yellow bows, light
   olive skin, pink heart t-shirt, purple leggings; a girl with a curly black puff and mint headband, warm
   brown skin, yellow polka-dot dress; a boy with a straight black fringe, light skin, green leaf hoodie,
   orange shorts; a boy with short curly dark hair, deep brown skin, red star t-shirt, navy shorts.
2. **Teens and grown-ups (cute, teens about 4 heads tall, adults about 4.5):** teen girl about 14 (long dark
   brown ponytail, lavender sweatshirt, jeans); teen boy about 14 (wavy brown hair, teal lightning-bolt
   t-shirt, grey joggers); mom in a neat soft coral hijab, cream cardigan, sky-blue top, long navy skirt;
   mom with shoulder-length wavy brown hair, mustard sweater, jeans; dad with short black hair and a short
   neat beard, green polo, beige trousers.
3. **Cute animals A (standing on two legs like Bunny and Bear, chibi):** ginger kitten with a lilac scarf;
   white puppy with one caramel ear and eye patch and a red collar; panda cub with a bamboo-green bandana;
   orange fox cub with a big fluffy tail and blue bow tie; baby elephant in grey-blue with a tiny yellow hat.
4. **Cute animals B:** lion cub with a soft round golden mane; baby penguin with pink earmuffs; yellow
   duckling with a blue sailor collar; pink piglet in green overalls; white unicorn foal with a pastel rainbow
   mane and a small golden horn.

Show me all variants, numbered. **Wait for my approval.** I will name the characters I want; only those go
on to Phase 2.

## Phase 2: per approved character, the model sheet and the parts sheet

**2A. Model sheet** (16:9, white background), the same size in every drawing:
- Row 1, turnaround: front, three-quarter (facing screen-left), side profile (facing screen-left), back.
- Row 2, expressions (head and shoulders): happy smile, big laugh with eyes closed (^ ^), surprised "O",
  talking with open mouth, blinking (eyes closed), proud smile, sleepy, cheering.
- Rows 3–4, key poses (full body, front): idle, wave, jump (knees tucked, arms up), hands up, hands on head,
  hands on shoulders, hands on knees, touching toes, clap, high five, disco point, dancing, cheering (arms in
  a V).

**2B. Cut-out parts sheet (THE MOST IMPORTANT DELIVERABLE).** In the game, the player's character must follow
the child's real body, at any position, 30 times a second. Whole-body images cannot do that; separate
**parts** moved on a skeleton can, and they never flicker. Draw the character as a **cut-out puppet**: every
part separate, with big gaps, transparent or flat white background, same scale as the model sheet, each part
a closed shape with its full outline, limbs drawn hanging straight down, with rounded ends at the joints so
they overlap cleanly when rotated:
- head front with NO eyes and NO mouth (cheeks and nose only), head side, head back;
- eyes: open, blinking, happy (^ ^); mouths: closed smile, open "ah", wide smile, small "O";
- ears left and right (animals), or hair tuft or ponytail (people); tail (animals);
- torso front, side and back; upper arm; lower arm; left and right hands, each as a round paw/fist and as an
  open palm; upper leg; lower leg; left and right feet (shoes for people).
Match the layout of the existing Bunny/Bear/ME parts in `love/assets/characters/<name>/png/`, so the
game's skeleton (`rig.json`) fits the new parts directly.

## Phase 3: motion frames for every move (the teacher's demonstrations)

Make every move as a **sequence of numbered frames**, as smooth as possible. **"Head, shoulders, knees and
toes" is not four pictures:** the hands must travel from the head DOWN to the shoulders, DOWN to the knees,
DOWN to the toes, in many small steps, so a child can follow them.

**3A. Key poses first.** For every move below, generate the KEY poses listed, with the approved sheet
attached, following the sprite rules in section 0.

**3B. In-betweens with video.** For each pair of neighbouring key poses, run a **start-frame → end-frame**
video generation (1–2 s, plain background, the camera locked, no zoom, no cuts, the character staying in
place unless the move travels). Export the video at **24 frames per second**, keep every frame, remove the
background, and check each frame against the sheet (drop or regenerate any that drift). That gives **24–48
frames per transition**, smooth enough to follow the dots. If a video drifts, use more key poses and shorter
clips.

**Moves (key poses → in-between transitions):**

| Game mode | Move | Key poses (in order) | Loop? |
|---|---|---|---|
| All | idle breathing | stand → stand slightly lower (knees soft) → stand | loop |
| All | blink, talk | eyes open → blink; mouths closed / open / smile / O (for lip sync) | — |
| Running game (back view) | run | back view: left foot forward → passing → right foot forward → passing | loop |
| Running game | jump | crouch → take-off → highest point (knees tucked, ears/hair flying) → falling → landing squash → stand | no |
| Running game | float (assisted jump) | highest point gently bobbing up and down | loop |
| Running game | duck / slide | stand → squat low and squashed → stand | no |
| Running game | lane change | lean and hop to screen-left; the same to screen-right | no |
| Running game | bump (gentle, no pain) | small wobble with a surprised "O" face → back to happy | no |
| Running game | win / word complete | cheer jumping with arms in a V | loop |
| Copy the Bunny | wave hello | arm down → arm up open palm → wave left → wave right | loop |
| Copy the Bunny | jump in place | as Running-game jump, front view | no |
| Copy the Bunny | jump to the LEFT / RIGHT | crouch → in the air travelling to screen-left (or right) → land at the new place → stand | no |
| Copy the Bunny | hands up | arms down → arms half up → arms straight up, open palms | no |
| Copy the Bunny | hands down | arms up → arms half down → arms by the sides | no |
| Copy the Bunny | hands on head | arms down → hands rising → both palms on top of the head | no |
| Copy the Bunny | turn around | front → three-quarter → side → back → side → three-quarter → front | no |
| Head, Shoulders, Knees & Toes | the song | hands on head → (travelling) → hands on shoulders → (travelling, bending) → hands on knees → (bending further) → touching toes → back up to knees → toes; then eyes, ears, mouth, nose (fingers touching each) | yes, at 3 speeds |
| Dance Party | dance moves | hands up; big wings (arms straight out); disco A (one arm up diagonal, other hand on hip); disco B (mirrored); clap; sway left; sway right; hands on head; wiggle (hips side to side); cheer; wave; star jump | each a short loop |
| Exercise | jumping jacks | feet together arms down → feet apart arms up → back | loop |
| Exercise | squats | stand → knees bent, arms forward → stand | loop |
| Exercise | arms up and down | arms down → arms up → arms down | loop |
| Exercise | bunny hops | small hops in place | loop |
| Exercise | side hops | hop to screen-left → back to the middle → hop to screen-right → back | loop |
| Family (2 players) | high five | two characters facing each other side by side: arms rising → palms meet (with a sparkle) → arms down | no |
| Family | jump together | two characters jumping at the same time | no |
| Family | winner | wearing a small golden crown, cheering (and a version without the crown, clapping happily) | loop |
| Calm Down | stretches | reach up high slowly; big wings; sway left and right; hug your head; deep breath (chest up, shoulders down); yawn and "good night" (sleepy eyes, small wave) | slow loops |

Do Phase 3 **for Bunny first** (the teacher), then for every approved character. Name the files
`<character>/<move>/<move>_0001.png`, `_0002.png`, … in order.

## Phase 4: scenery, props and interface (same style)

- **Backgrounds, 1920×1080, as separate transparent layers:** sky, sun, clouds, far hills, near hills, grass
  with flowers (a meadow); the same set as sunset, a purple dance-party night with soft light beams, and a
  calm starry night with a smiling moon. The hills and grass must run to the bottom edge.
- **Running game:** a three-lane pastel road (pink, yellow, blue) seen from behind and above; side scenery
  (round trees, pine trees, bushes, flowers, mushrooms, fences, small houses); obstacles: a log with
  mushrooms, a flowering hedge (both jump), a rainbow arch, a leafy branch (both duck), a giant mushroom, a
  gift box, a friendly smiling rock pile (block a lane); collectibles: a star, a carrot, a golden carrot, an
  apple, an orange, a banana, and the letters A–Z on white rounded cards with a pink border (one image per
  letter).
- **Interface (transparent PNG, 512×512):** gear, speaker on/off, music on/off, home, play, star, crown,
  trophy, medal, heart, thumbs up, arrows up/down/left/right on rounded tiles, a check mark, a big friendly
  "box" frame for standing in, confetti pieces, sparkle bursts.

## Delivery

Put everything in one ZIP with this layout and give it to me:

```
art/
  cast/                  lineups (Phase 1) and the approved picks
  characters/<name>/     model_sheet.png, parts/ (one PNG per part, named as in section 2B), <move>/frames
  backgrounds/<theme>/   sky.png, sun.png, clouds.png, hills_far.png, hills_near.png, grass.png
  props/                 road, scenery, obstacles, collectibles, letters/A.png … Z.png
  ui/                    icons
  PROMPTS.md             every prompt you used, per image, so anything can be redone the same way
```

Report at the end: what you made, which characters, how many frames per move, and anything you could not
make or that still drifts.
