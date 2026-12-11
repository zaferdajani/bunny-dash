# Character cutter

Turns the generated parts sheets (`art/characters/<name>/parts_sheet.jpg`) into game rigs in
`love/assets/characters/<name>/` (PNG parts plus `rig.json`).

    bash fetch_sheets.sh      # full-resolution PNG sheets -> art/source-png/ (gitignored)
    python3 build.py          # all characters, or: python3 build.py lion fox
    cd ../.. && xvfb-run -a love . --posesheet --cast --kind=lion,fox,me --out=check   # look at them

Needs Python 3 with numpy, Pillow and opencv-python. Running it again on the same sheets gives
byte-identical output.

How it works:

- **Skeleton, poses and animations are ME's.** Every new character copies `me/rig.json`, so all
  game modes, the teaching poses and the proportion corrections work without changes.
- **The tool finds each piece itself.** `seg.py` cuts each sheet into numbered pieces (anything
  that isn't white).
- **`map.json` says which piece is which part.** It was filled in by hand after looking at each
  numbered sheet. Its options:
  - `{"i": n, "y": [a, b]}` crops a piece;
  - `"mN"` mirrors piece N;
  - `"MN"` takes the piece from the model sheet instead of the parts sheet;
  - `ov` adds overlays such as ears and earmuffs;
  - `side_flip`, `side_eye`, `mouth_drop`, `limb` and `head_scales` are per-character fixes.
- **Heads, faces, torsos, hands, feet and tails are the generated art.** Arms and legs are drawn
  as ME-proportioned capsules in colours taken from the sheet. The generated limb pieces were too
  inconsistent to use directly: hands came attached, trousers came as one piece.
- **Eyes and mouth are placed from the cheeks.** The pink blush is found on the front head, and
  the eyes and mouth go where ME's sit relative to ME's cheeks.
- **Hands are recoloured to the forearm colour only when they differ**, for example the purple
  mittens on one sheet.
- **Shoulder height stays at ME's** (-45 units), so arm reach matches the teaching poses.
  `tests/test_proportions.lua` checks this for every character.
