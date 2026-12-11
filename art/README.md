# Bunny Dash artwork (generated 2026-12-11)

These are source sheets made from the approved cast: **A1 kids, B1 family, C4 + D2 animals**.
They were generated with Higgsfield (Nano Banana Pro, 2K, 16:9). The style references were
the Bunny/Bear/ME style plate and pose sheets.

The art is original, made for this game. It contains no stock footage and no photo of Minu.

All files are saved as JPEG quality 92 to keep the repo small. The full-resolution PNG
originals can be downloaded again from `prompts/result_urls.txt`: prefix each stem with
`https://d8j0ntlcm91z4.cloudfront.net/user_3BjvcrADoxYuH58IuugwsdUfAHK/hf_20261211_` and add
`.png` to the end.

| Folder | Contents |
| --- | --- |
| `cast/` | The four final lineups: kids, family (chibi proportions), animals A and animals B |
| `characters/<name>/model_sheet.jpg` | Turnaround (front, 3/4, side facing screen-left, back) and 6 expressions |
| `characters/<name>/parts_sheet.jpg` | Cut-out puppet parts: heads (front with a blank face, side, back), eyes ×3, mouths ×4, torsos, limbs, hands, feet |
| `backgrounds/` | calm starry night, dance stage, meadow day, meadow sunset, 3-lane runner road |
| `props/` | scenery, obstacles, collectibles |
| `ui/` | button icons |
| `fx/` | sparkles, confetti, speech bubble, frame, notes, hearts |
| `contact-sheets/` | Overview images for quick review |
| `prompts/` | Prompt generator (`prompts.py`), job IDs, result URL stems |

There are 19 characters: girl_pigtails, girl_puff, boy_fringe, boy_curly, teen_girl,
teen_boy, mom_hijab, mom, dad, kitten, puppy, panda, fox, elephant, lion, penguin, duckling,
piglet, unicorn.

## Known limits — read before rigging

- **The parts sheets are raw material, not finished sprites.** Each piece has to be cut out,
  the white background removed, and a pivot point set. Some sheets bend the rules:
  - dad: the lower arm still has a hand on it, the trousers are drawn as one pair instead of
    upper and lower leg, and there is a second back-of-head view.
  - girl_puff: one torso view has a leg piece attached.
  - teen_boy: the trousers are drawn as a full pair.
  - Fix these while cutting (split or crop); don't regenerate.
- The adults are drawn chibi, roughly the same height as the kids. This was deliberate, so
  one rig scale fits everyone.
- The UI sheet has no left arrow. Mirror the right arrow.
- The girl_pigtails model sheet shows the side view twice.
- There are no animation frames (the old "Phase 3"). The game animates the cut-out parts on a
  rig driven by the player's real movement, so generated frames would fight the real motion.
- These sheets are now in the game. `love/tools/cut_characters/` cut them into rigs in
  `love/assets/characters/<name>/` (see its README). They are chosen with the grown-ups'
  "character" button, which cycles through the cast.
