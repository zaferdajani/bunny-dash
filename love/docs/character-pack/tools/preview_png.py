import os
from PIL import Image, ImageDraw
import rig, render, sheets
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
W, H = 2400, 1350; K = 1.75
bg = Image.open(f'{ROOT}/backgrounds/background_full_preview.png').convert('RGBA').resize((W, H), Image.LANCZOS)
d = ImageDraw.Draw(bg)
d.text((W / 2, 70), 'Bunny, Bear & ME', font=sheets.font(96), fill='#FF5C93', anchor='mm', stroke_width=8, stroke_fill='#FFFFFF')
P = rig.build_poses()
rows = [[('bunny', 'hands_up'), ('bear', 'wave_a'), ('me', 'cheer'), ('bunny', 'disco_a'), ('bear', 'high_five')],
        [('me', 'wave_b'), ('bear', 'jump'), ('bunny', 'hands_on_head'), ('me', 'disco_b'), ('bunny', 'clap')]]
NM = {'bunny': 'Bunny', 'bear': 'Bear', 'me': 'ME'}; COL = {'bunny': '#FF5C93', 'bear': '#C9822F', 'me': '#3E8FE6'}
for ri, row in enumerate(rows):
    gy = 650 + ri * 600
    for ci, (ch, pn) in enumerate(row):
        cx = 240 + ci * 480
        p = P[pn]; ox = -p['root']['x']
        cyp = gy - (rig.GROUND_ANKLE + 17) * K
        vb = (-cx / K + ox * 0, -cyp / K, W / K, H / K)
        img = render.render_pose(ch, p, scale=K, vb=(vb[0] - ox, vb[1], vb[2], vb[3]))
        bg.alpha_composite(img)
        d.text((cx, gy + 40), NM[ch], font=sheets.font(54), fill=COL[ch], anchor='mm', stroke_width=6, stroke_fill='#FFFFFF')
bg.convert('RGB').save(f'{ROOT}/preview.png', optimize=True); print('ok')
