#!/usr/bin/env python3
"""Take the painted-on sleeves off a character's shirt picture.

Some shirts were drawn as a whole T-shirt or hoodie (body AND sleeves), while each arm piece carries its own sleeve.
With both, a raised arm leaves the painted sleeve hanging on the shirt: a double sleeve. This cuts the shirt picture
down to a sleeveless body: everything outside the shoulder joints is removed along a gently curved armhole, and the
cut edge gets the shirt's own outline. No new art is made; pixels are only removed and the outline redrawn.

  python3 tools/sleeveless.py assets/characters/girl_pigtails [more character folders]
Writes png/torso_<view>_sleeveless.png and points rig.json at it. The original pictures stay in place.
"""
import json, math, sys
from pathlib import Path
import numpy as np
from PIL import Image

MARGIN = 1.0      # rig units kept outside the shoulder joint
BULGE = 0.8       # rig units the armhole curves inwards


def rim_of(a):
    """outline thickness and colour, read along the bottom hem at the middle column"""
    h, w = a.shape[:2]; x = w // 2; y = h - 1
    while y > 0 and a[y, x, 3] < 200: y -= 1
    col = a[y, x, :3].astype(int); n = 0
    while y - n > 0 and np.abs(a[y - n, x, :3].astype(int) - col).sum() < 70: n += 1
    return max(3, min(12, n)), col


def cut(img, pivot_x, shoulder_px, bulge_px):
    a = np.array(img.convert('RGBA')); h, w = a.shape[:2]; op = a[..., 3] > 40
    rim, col = rim_of(a); out = a.copy(); removed = 0
    for side in (-1, 1):
        edge = pivot_x + side * shoulder_px                                   # the cut line (before the curve)
        over = np.array([(op[y, :int(edge)].sum() if side < 0 else op[y, int(edge) + 1:].sum()) for y in range(h)])
        rows = np.where(over > 4)[0]
        if len(rows) < 6: continue
        y0 = rows[0]; y1 = y0                                                 # the sleeve: from its first row down while it sticks out
        for y in range(y0, h):
            if over[y] > 4: y1 = y
            elif y - y1 > 6: break
        y1 = min(h - 1, y1 + rim + 3)                                         # ...and the sleeve's own lower outline
        if y1 >= h - rim - 2: y1 = h - 1                                      # a long sleeve that reaches the hem
        for y in range(y0, y1 + 1):
            t = (y - y0) / max(1, y1 - y0); cx = edge - side * bulge_px * math.sin(math.pi * min(1, t * 1.15))
            xs = np.arange(w); gone = (xs < cx) if side < 0 else (xs > cx)
            removed += int((out[y, gone, 3] > 40).sum()); out[y, gone, 3] = 0
            band = ((xs >= cx) & (xs < cx + rim)) if side < 0 else ((xs <= cx) & (xs > cx - rim))   # the new edge gets the outline
            band &= op[y]
            out[y, band, :3] = col; out[y, band, 3] = 255
    return Image.fromarray(out), removed


def main():
    for folder in sys.argv[1:]:
        d = Path(folder); rig = json.loads((d / 'rig.json').read_text()); k = rig.get('pngScale', 2)
        parts = {p['name']: p for p in rig['parts']}; torso = parts['torso']; sx = abs(parts['upperArmL']['offset'][0])
        for view in ('front', 'back'):
            info = (torso.get('variants') or {}).get(view)
            if not info: continue
            src = d / info['png'].replace('_sleeveless', '')
            img, n = cut(Image.open(src), info['pivot'][0], (sx + MARGIN) * k, BULGE * k)
            if n < 200: print(f'{d.name} {view}: no sleeves found'); continue
            dst = src.with_name(src.stem + '_sleeveless.png'); img.save(dst); info['png'] = str(dst.relative_to(d)).replace('\\', '/')
            print(f'{d.name} {view}: removed {n} px -> {dst.name}')
        (d / 'rig.json').write_text(json.dumps(rig, indent=1, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    main()
