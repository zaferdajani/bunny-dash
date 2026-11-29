# ChatGPT image prompts: full character sheets (Bunny, Bear, ME)

**How to use:** open a new ChatGPT chat with image generation. Attach `preview.png` and the character's
`characters/<name>/<name>-pose-sheet.png` as style references, then paste the MAIN PROMPT. After that, send the
follow-up for one character at a time (one sheet per message). Ask for the **landscape, high-resolution** size.

> **Important: image sheets drift.** Every image ChatGPT makes is redrawn from scratch, so the ears, eye size,
> colours and proportions change a little from pose to pose and from sheet to sheet. Playing those images one after
> another will wobble and flicker. **Use generated sheets as art reference only** (expressions, new outfits,
> marketing pictures). In the game, the smooth motion should come from the **rigged parts** in this pack
> (`rig.json` + PNG parts), which never drift. If you like a generated look, have its parts redrawn into the
> same separate-parts layout (the "parts sheet" prompt below) and re-cut them to the same pivots.

---

## MAIN PROMPT (paste once)

```
You are a children's TV character designer. Create clean character model sheets in ONE consistent style for a
preschool learning game (ages 3–6), similar in feel to Cocomelon / Pinkfong / Baby Shark YouTube cartoons.

STYLE BIBLE (apply to every image):
- Flat 2D vector cartoon, soft and round, no sharp corners anywhere. Simple shapes kids can read on a TV.
- Thick, smooth, rounded outlines (about 2.5% of character height), coloured a darker shade of the fill
  (never black). Rounded line caps.
- Pastel fills with one soft radial highlight (top-left) and a gentle darker edge. No textures, no noise,
  no harsh cel shadows, no gradients on outlines.
- Chibi proportions: total height ≈ 3 heads (with ears ≈ 3.6). Head width ≈ 1.3× torso width. The head sits ON
  the shoulders and NEVER covers the arms. Short legs, short rounded arms, mitten-like round hands.
- Big shiny eyes: tall dark ovals, each with one big white highlight top-right and one small highlight bottom-left.
  Rosy round cheek blush (soft-edged). Small cute mouth.
- Happy, friendly, gentle personality. Front-facing poses are symmetrical unless the pose says otherwise.
- Clean background: plain flat white #FFFFFF (or transparent if you can), even lighting, no shadows except a soft
  oval ground shadow under the feet. NO text, NO labels, NO numbers, NO logos, NO watermark, NO frames or grid lines.
- Keep the SAME proportions, colours, eye shape, outline thickness and size in every drawing on the sheet.
  Every figure is drawn at the same scale, standing on the same invisible ground line, evenly spaced with
  generous gaps so each figure can be cut out on its own.

THE CAST (exact colours):
1) BUNNY – the main teacher. White fur #FFFFFF with lavender outline #8C79C9 and a soft lilac edge #E9E1F6.
   Two tall upright ears with pink inner ear #FFB3CB (the right ear tilted slightly outward). A small three-tuft fur
   fluff on top of the head between the ears. Pale pink oval belly #FFE3EE. Hot-pink bow tie #FF6FA3 with tiny
   white dots. Tiny pink heart-shaped nose #FF86AC, little buck teeth when smiling, two tiny lashes on each eye,
   navy-violet eyes #2B2350. Round white feet with three tiny pink toe beans #FFC2D6. Small round fluffy tail.
2) BEAR – a friend. Honey-caramel fur #E5A869 (highlight #F6CB93, edge #C98A4B), dark brown outline #7A4A22.
   Round ears with peach inner #F7B9A1. Cream muzzle #FCE8CB with a dark brown nose #4A2C1A. Cream oval belly.
   Mint-green bandana #5FD3B5 with white polka dots tied at the neck. Cream paw pads. Small round tail.
3) ME – the child player's avatar: a cute generic cartoon boy about 4 years old (not based on any real child).
   Peach skin #FFD9B8 with warm brown outline #A86A4A, chestnut-brown hair #7A4A2A with a rounded fringe
   and ONE curly tuft sticking up on top. Big brown eyes, small brown eyebrows, rosy cheeks, small button nose.
   Sky-blue t-shirt #5BB2FF with a yellow star #FFD54D on the chest, navy shorts/trousers #4A68BE, short white
   socks, bubble-gum pink sneakers #FF6F9A with white soles and white laces.
```

## FOLLOW-UP 1: full model sheet (send once per character, replacing NAME)

```
Make the full character model sheet for NAME, landscape 16:9, in the exact style bible above. Draw these rows:
Row 1 – TURNAROUND at the same size: front, three-quarter (facing left), side profile (facing left), back.
Row 2 – EXPRESSIONS (head and shoulders only): happy smile, big laugh with eyes closed (^ ^), surprised "O" mouth,
        talking with open mouth, eyes closed blinking, gentle proud smile, sleepy, cheering.
Row 3 – POSES (full body, front view): idle standing, waving hello (one arm up, open palm), jumping in the air
        (knees tucked, both arms up, ears/hair flying), jumping to the left, jumping to the right, hands up high,
        hands down by the sides, both hands on top of the head.
Row 4 – POSES (full body, front view): hands on shoulders, bending down with hands on knees, squatting and touching toes,
        clapping (hands together at chest), high five (one open palm raised), disco (one arm pointing up diagonally,
        other hand on hip), dancing (body tilted, arms swinging, one knee bent), cheering (both arms in a V, tiny hop).
Every figure is the same height and proportions, evenly spaced, nothing overlapping, plain white background, no text.
```

## FOLLOW-UP 2: separate-parts sheet for rigging (per character)

```
Now draw NAME as a CUT-OUT PUPPET PARTS SHEET for 2D animation, same style and colours, plain flat white background,
no text. Lay the parts out separately with big gaps, all at the same scale as the model sheet, each part a closed
clean shape with its full outline:
- head (front) with NO eyes and NO mouth (just cheeks and nose), head (side profile), head (back)
- eyes: open pair, blinking pair (closed curves), happy pair (^ ^)
- mouths: closed smile, open "ah", wide smile with tongue, small round "O"
- ears separately (left, right) [Bunny/Bear] / hair curl tuft separately [ME]
- torso (front, with belly/bow tie/bandana/star), torso (back), tail [Bunny/Bear]
- upper arm, lower arm (each a straight rounded capsule hanging down), left hand and right hand (round paw / fist),
  left and right open palm
- upper leg, lower leg (straight rounded capsules), left foot and right foot (toes pointing outward)
Limbs are drawn perfectly straight and vertical with rounded ends so they can rotate at the joints.
```

## SHORT FOLLOW-UPS (one line each)

* **Bunny:** `Do the full model sheet for BUNNY, the white teacher bunny with the pink bow tie. Keep the tall pink-lined ears and the lavender outline exactly the same in every drawing.`
* **Bear:** `Do the full model sheet for BEAR, the honey-caramel bear with the mint polka-dot bandana. Keep the round ears, cream muzzle and dark brown outline exactly the same in every drawing.`
* **ME:** `Do the full model sheet for ME, the generic cartoon boy in the blue star t-shirt, navy trousers and pink sneakers, with one curly hair tuft. Do not base him on any real child or photo.`
* **All three together:** `Draw Bunny, Bear and ME standing side by side, front view, same ground line, each waving, same style bible, plain white background, no text.`

## Fixing drift (use when a sheet comes back inconsistent)
```
Redo the sheet. Keep every figure identical in proportions to the first front-view figure: same head size, same eye
size and highlights, same outline thickness, same colours (use the hex colours above), same height. No text.
```

### Privacy note
ME is a generic avatar. Don't upload Minu's photos or voice to ChatGPT or any other service.
