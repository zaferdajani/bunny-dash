"""Render the Bunny warm-up preview (MP4 + GIF) from the rig, with easing, squash/stretch, ear springs, blinks, lip sync."""
import os, copy, math, subprocess, shutil, sys
from PIL import Image, ImageDraw, ImageFont
import rig, render
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
FONT = '/usr/share/fonts/truetype/sand-box/google/Baloo 2/Baloo2-VariableFont_wght.ttf'
FPS = 30; Wf, Hf = 1280, 720; K = 1.9; GROUND = 668
CH = sys.argv[1] if len(sys.argv) > 1 else 'bunny'
P = rig.build_poses()

def pose(name, x=0.0):
    p = copy.deepcopy(P[name]); p['root']['x'] += x; return p

keys = []   # dict(p, dur, ease, xease, label, flip, talk)
def add(name, dur, ease='inOutSine', x=0.0, label=None, xease=None, flip=False, talk=False):
    keys.append(dict(p=pose(name, x), dur=dur, ease=ease, xease=xease or ease, label=label, flip=flip, talk=talk))
def hold(sec, talk=False):
    k = copy.deepcopy(keys[-1]); k.update(dur=sec, ease='linear', xease='linear', label=None, flip=False, talk=talk); keys.append(k)
def hop(dx0, dx1, air, label):
    add('jump_crouch', .2, 'outQuad', dx0, label)
    a = pose(air, 0); a['root']['x'] = (dx0 + dx1) / 2 + (a['root']['x'] - a['root']['x'])
    keys.append(dict(p=a, dur=.3, ease='outQuad', xease='linear', label=None, flip=False, talk=False))
    add('land', .3, 'inQuad', dx1, xease='linear'); add('idle', .28, 'outBack', dx1)

add('idle', 0, 'linear', label='Hello!')
add('idle_down', .45); add('idle', .45)
add('wave_a', .4, 'outBack', talk=True)
for _ in range(3): add('wave_b', .28, talk=True); add('wave_a', .28, talk=True)
add('idle', .4); hold(.3)
hop(0, 0, 'jump', 'Jump!'); hop(0, 0, 'jump', None); hold(.3)
hop(0, -130, 'jump_left', 'Jump left!'); hold(.35)
hop(-130, 0, 'jump_right', 'Jump right!'); hold(.35)
add('hands_up', .5, 'outBack', label='Hands up!'); hold(.9)
add('hands_down', .5, 'outBack', label='Hands down!'); hold(.7)
add('hands_on_head', .55, 'outBack', label='Hands on head!'); hold(.9)
add('shoulders', .5, 'inOutSine', label='Shoulders!'); hold(.8)
add('knees', .5, 'inOutSine', label='Knees!'); hold(.8)
add('toes', .6, 'inOutSine', label='Toes!'); hold(.8)
add('idle', .5, 'outBack'); hold(.2)
add('turn_2_side', .34, 'inOutSine', label='Turn around!', flip=True)
add('turn_3_back', .34, 'inOutSine', flip=True); hold(.15)
add('turn_4_side', .34, 'inOutSine', flip=True)
add('turn_1_front', .34, 'inOutSine', flip=True); hold(.3)
add('clap_open', .35, 'outQuad', label='Clap clap!')
for _ in range(4): add('clap', .16, 'inQuad'); add('clap_open', .2, 'outQuad')
add('idle', .35); hold(.15)
add('high_five', .45, 'outBack', label='High five!'); hold(.9)
add('disco_a', .4, 'inOutCubic', label='Disco!')
for _ in range(2): add('disco_b', .5, 'inOutCubic'); add('disco_a', .5, 'inOutCubic')
add('dance_1', .35, label='Dance!')
for _ in range(2):
    for n in ('dance_2', 'dance_3', 'dance_4', 'dance_1'): add(n, .3)
add('jump_crouch', .2, 'outQuad', label='Yay!'); add('cheer', .32, 'outBack'); hold(1.0)
add('idle', .5, 'inOutSine'); hold(.6)

# time table
t = 0.0
for k in keys: t += k['dur']; k['t'] = t
TOTAL = t

def sample(tt):
    i = 1
    while i < len(keys) - 1 and keys[i]['t'] < tt: i += 1
    a, b = keys[i - 1], keys[i]
    u = 0 if b['dur'] <= 0 else (tt - a['t']) / b['dur']; u = min(1, max(0, u))
    e = rig.ease(b['ease'], u)
    p = rig.lerp_pose(a['p'], b['p'], e)
    p['root']['x'] = a['p']['root']['x'] + (b['p']['root']['x'] - a['p']['root']['x']) * rig.ease(b['xease'], u)
    if b['flip'] and a['p']['variants'].get('head', 'front') != b['p']['variants'].get('head', 'front'):
        src = a['p'] if e < .5 else b['p']
        p['root']['sx'] = src['root']['sx'] * max(0.06, abs(1 - 2 * e))
        p['scale'] = copy.deepcopy(src['scale'])
    lab = None
    for k in keys[:i + 1]:
        if k['label']: lab = k['label']
    return p, lab, b['talk']

class Spring:
    def __init__(s, k=170., d=11.): s.x = 0.; s.v = 0.; s.k = k; s.d = d
    def step(s, target, dt):
        s.v += (s.k * (target - s.x) - s.d * s.v) * dt; s.x += s.v * dt; return s.x

def font(sz):
    f = ImageFont.truetype(FONT, sz)
    try: f.set_variation_by_name('ExtraBold')
    except Exception:
        try: f.set_variation_by_name('Bold')
        except Exception: pass
    return f
F = font(86)

def main():
    bg = Image.open(f'{ROOT}/backgrounds/background_full_preview.png').convert('RGBA').resize((Wf, Hf), Image.LANCZOS)
    fdir = f'/tmp/frames_{CH}'; shutil.rmtree(fdir, ignore_errors=True); os.makedirs(fdir)
    n = int(TOTAL * FPS) + 1; dt = 1 / FPS
    sL, sR, sT = Spring(), Spring(), Spring(120, 8)
    prev = None; mouths = ['open', 'O', 'smile', 'open', 'closed', 'O', 'smile', 'closed']
    for f in range(n):
        tt = f * dt
        p, lab, talk = sample(tt)
        held = abs(p['root']['y']) < 14
        p['root']['y'] += 1.2 * math.sin(2 * math.pi * tt / 1.1) * (1 if held else 0)
        if prev is None: prev = p
        vy = (p['root']['y'] - prev['root']['y']) / dt
        vr = ((p['root']['rot'] + p['angles'].get('head', 0)) - (prev['root']['rot'] + prev['angles'].get('head', 0))) / dt
        prev = p
        tL = max(-28, min(28, 0.07 * vy - 0.05 * vr)); tR = max(-28, min(28, -0.07 * vy - 0.05 * vr))
        extra = {'earL': sL.step(tL, dt), 'earR': sR.step(tR, dt), 'tuft': sT.step(max(-25, min(25, -0.06 * vr + 0.03 * vy)), dt)}
        if talk: p['variants']['mouth'] = mouths[int(tt / 0.11) % len(mouths)]
        if p['variants'].get('eyes', 'open') == 'open' and (tt % 2.7) < 0.13: p['variants']['eyes'] = 'blink'
        cx, cy = Wf / 2, GROUND - (rig.GROUND_ANKLE + 17) * K
        vb = (-cx / K, -cy / K, Wf / K, Hf / K)
        ch = render.render_pose(CH, p, scale=K, vb=vb, extra=extra)
        fr = bg.copy(); fr.alpha_composite(ch)
        if lab:
            d = ImageDraw.Draw(fr)
            d.text((Wf / 2, 70), lab, font=F, fill='#FF5C93', anchor='mm', stroke_width=7, stroke_fill='#FFFFFF')
        fr.convert('RGB').save(f'{fdir}/{f:05d}.png')
    out = f'{ROOT}/preview'; os.makedirs(out, exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{fdir}/%05d.png', '-c:v', 'libx264',
                    '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', f'{out}/{CH}-warmup-preview.mp4'], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{fdir}/%05d.png', '-vf',
                    'fps=15,scale=640:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4',
                    f'{out}/{CH}-warmup-preview.gif'], check=True)
    print('frames', n, 'seconds', round(TOTAL, 1))

if __name__ == '__main__':
    main()
