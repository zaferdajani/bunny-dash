import os, copy
from PIL import Image, ImageDraw, ImageFont
import rig, render
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FONT = '/usr/share/fonts/truetype/sand-box/google/Baloo 2/Baloo2-VariableFont_wght.ttf'
def font(sz):
    f = ImageFont.truetype(FONT, sz)
    try: f.set_variation_by_name('Bold')
    except Exception: pass
    return f
NAMES = {'bunny': 'Bunny (teacher)', 'bear': 'Bear (friend)', 'me': 'ME (kid avatar)'}
COL = {'bunny': '#FF5C93', 'bear': '#C9822F', 'me': '#3E8FE6'}

def sheet(ch):
    poses = rig.build_poses(); names = list(poses)
    sc = 1.5; vb = (-125, -250, 250, 335); cw, chh = int(vb[2] * sc), int(vb[3] * sc)
    cols = 6; rows = (len(names) + cols - 1) // cols
    head_h = 120; exp_h = 460; lab = 46
    Wd = cols * cw + 40; Hd = head_h + rows * (chh + lab) + exp_h + 30
    im = Image.new('RGBA', (Wd, Hd), '#F4FAFF'); d = ImageDraw.Draw(im)
    d.text((30, 20), f'{NAMES[ch]} - pose sheet', font=font(64), fill=COL[ch])
    for i, n in enumerate(names):
        x, y = 20 + (i % cols) * cw, head_h + (i // cols) * (chh + lab)
        d.rounded_rectangle((x + 6, y + 6, x + cw - 6, y + chh + lab - 6), 28, fill='#E3F3FF')
        d.rounded_rectangle((x + 6, y + chh - 40, x + cw - 6, y + chh + lab - 6), 28, fill='#BFE7A8')
        rx = poses[n]['root']['x'] * 0.85
        im.alpha_composite(render.render_pose(ch, poses[n], scale=sc, vb=(vb[0] + rx, vb[1], vb[2], vb[3])), (x, y))
        d.text((x + cw / 2, y + chh + 14), n, font=font(30), fill='#3B4A6B', anchor='mm')
    # expressions strip: head close-ups
    y0 = head_h + rows * (chh + lab) + 10
    d.text((30, y0), 'Eyes and mouths (lip sync: closed / open / smile / O)', font=font(36), fill='#3B4A6B')
    combos = [('open', 'closed'), ('open', 'open'), ('open', 'smile'), ('open', 'O'), ('blink', 'closed'), ('happy', 'smile')]
    hv = (-60, -150, 120, 112); hs = 2.3
    for i, (e, m) in enumerate(combos):
        p = rig.build_poses()['idle']; p['variants'].update({'eyes': e, 'mouth': m})
        img = render.render_pose(ch, p, scale=hs, vb=(-62, -218, 124, 166), shadow=False)
        x = 30 + i * (img.width + 22)
        d.rounded_rectangle((x - 4, y0 + 50, x + img.width + 4, y0 + 56 + img.height), 26, fill='#E3F3FF')
        im.alpha_composite(img, (x, y0 + 54))
        d.text((x + img.width / 2, y0 + 64 + img.height), f'{e} / {m}', font=font(24), fill='#3B4A6B', anchor='mt')
    out = f'{ROOT}/characters/{ch}/{ch}-pose-sheet.png'
    im = im.crop((0, 0, Wd, y0 + 110 + img.height)); im.convert('RGB').save(out, optimize=True); return out

if __name__ == '__main__':
    for ch in rig.CHARS: print(sheet(ch))
