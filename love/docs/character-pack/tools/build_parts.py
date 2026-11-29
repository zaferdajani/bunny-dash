"""Export every part as SVG + 2x PNG (cropped) with its pivot, and write rig.json per character."""
import os, json, io
import numpy as np
from PIL import Image
import rig, render

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SCALE = 2; HALF = 170

def export(ch):
    cdir = os.path.join(ROOT, 'characters', ch); os.makedirs(cdir + '/svg', exist_ok=True); os.makedirs(cdir + '/png', exist_ok=True)
    tree = rig.parts_tree(ch); files = {}
    for name in tree:
        vars_ = rig.VARIANTS.get(name, [None])
        for v in vars_:
            fname = rig.part_file(name, v)
            if fname in files: continue
            frag = rig.part_art(ch, name, v).svg()
            big = render.png(render.svg_doc(frag, (-HALF, -HALF, 2 * HALF, 2 * HALF), 2 * HALF * SCALE, 2 * HALF * SCALE))
            a = np.array(big)[:, :, 3]; ys, xs = np.nonzero(a > 0); ys = ys.tolist(); xs = xs.tolist()
            pad = 4
            x0, x1 = max(0, min(xs) - pad), min(a.shape[1], max(xs) + pad + 1)
            y0, y1 = max(0, min(ys) - pad), min(a.shape[0], max(ys) + pad + 1)
            big.crop((x0, y0, x1, y1)).save(f'{cdir}/png/{fname}.png')
            px, py = HALF * SCALE - x0, HALF * SCALE - y0
            vb = (x0 / SCALE - HALF, y0 / SCALE - HALF, (x1 - x0) / SCALE, (y1 - y0) / SCALE)
            with open(f'{cdir}/svg/{fname}.svg', 'w') as f:
                f.write(render.svg_doc(frag, vb, f'{vb[2]:g}', f'{vb[3]:g}').replace('<svg ', f'<svg data-pivot="{-vb[0]:g},{-vb[1]:g}" ', 1))
            files[fname] = dict(png=f'png/{fname}.png', svg=f'svg/{fname}.svg', size=[x1 - x0, y1 - y0], pivot=[px, py],
                                pivot_svg=[round(-vb[0], 2), round(-vb[1], 2)])
    parts = []
    order = rig.draw_orders(ch)
    for name, (par, off) in tree.items():
        entry = dict(name=name, parent=par, offset=[off[0], off[1]], z=order['default'].index(name))
        if name in rig.VARIANTS:
            entry['default'] = rig.DEFAULT_VAR[name]
            entry['variants'] = {v: files[rig.part_file(name, v)] for v in rig.VARIANTS[name]}
        else:
            entry.update(files[rig.part_file(name)])
        if name.startswith('ear') or name in ('tuft', 'tail'): entry['secondary'] = True
        if name.endswith('R') and any(name.startswith(k) for k in ('upperArm', 'lowerArm', 'upperLeg', 'lowerLeg')):
            entry['note'] = 'same art as the L part'
        parts.append(entry)
    poses = rig.build_poses()
    for p in poses.values():  # keep only angles for parts this character has
        p['angles'] = {k: v for k, v in p['angles'].items() if k in tree}
        p['hide'] = [k for k in p['hide'] if k in tree]
    data = {
        'character': ch,
        'about': 'Cute 2D cutout rig. See README-for-Claude.md.',
        'units': '1 unit = 1 px at 1x. PNG parts are exported at 2x, so multiply offsets by 2 when you draw the PNGs at their native size.',
        'pngScale': SCALE,
        'conventions': {
            'axes': 'x right, y DOWN (screen). Origin of the rig (root) = middle of the hips.',
            'angles': 'degrees, clockwise-positive on screen, LOCAL to the parent. 0 = the art as drawn (limbs hang straight down).',
            'L_R': 'L = the part on the SCREEN-LEFT, R = SCREEN-RIGHT (mirror view, like the warm-up game).',
            'pivot': 'pixel inside the PNG (top-left = 0,0) that sits on the joint. pivot_svg = same point in SVG user units.',
            'offset': "where this part's pivot sits in the parent's local space (units), measured from the parent's pivot. "
                      "Multiply it by the parent's OWN pose scale (scale is NOT inherited by children, only root scale is).",
            'groundY': rig.GROUND_ANKLE + 17,
            'ankleY': rig.GROUND_ANKLE,
        },
        'parts': parts,
        'drawOrders': order,
        'drawOrderNote': "Use the pose's drawOrder. 'armsFront' draws the arms ABOVE the head (raised arms, hands on head/shoulders/knees/toes).",
        'poses': poses,
        'animations': rig.ANIMS,
        'easings': ['linear', 'inOutSine', 'inOutCubic', 'outQuad', 'inQuad', 'outBack'],
    }
    with open(f'{cdir}/rig.json', 'w') as f: json.dump(data, f, indent=1)
    return data

if __name__ == '__main__':
    for ch in rig.CHARS:
        d = export(ch); print(ch, len(d['parts']), 'parts', len(os.listdir(os.path.join(ROOT, 'characters', ch, 'png'))), 'pngs')
