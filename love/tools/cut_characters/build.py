# Cut the generated parts sheets into a cut-out rig for each character, reusing ME's skeleton,
# poses and animations so every game mode works unchanged.
import cv2, numpy as np, json, os, sys, copy
from PIL import Image
import seg, blush

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '../../..'))
DL = os.environ.get('CUT_SRC', os.path.join(REPO, 'art/source-png'))   # full-resolution PNG sheets (fetch_sheets.sh)
GAME = os.path.join(REPO, 'love/assets/characters')
MAP = json.load(open(os.path.join(HERE, 'map.json')))
ME = json.load(open(f'{GAME}/me/rig.json'))
BEAR = json.load(open(f'{GAME}/bear/rig.json'))

HEAD_SIZE = 212      # sqrt(w*h) of the front head, 2x px (ME is 202)
TORSO_H = 150        # torso height, 2x px
TORSO_WMAX = 178

_sheets = {}
def sheet(name, model=False):
    key = (name, model)
    if key not in _sheets:
        img = cv2.imread(f'{DL}/{name}_{"model" if model else "parts"}.png')
        m = seg.mask_of(img)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
        comps = []
        for i in range(1, n):
            x, y, w, h, a = st[i]
            if a < (2000 if model else 150): continue
            comps.append((int(x), int(y), int(w), int(h), int(a), i))
        if model:
            comps.sort(key=lambda b: (round((b[1] + b[3] / 2) / 400), b[0]))
        else:
            comps.sort(key=lambda b: (round((b[1] + b[3] / 2) / 170), b[0]))
        _sheets[key] = (img, lab, comps)
    return _sheets[key]

def piece(char, spec):
    """RGBA numpy array (premultiplied-free) of one component. spec: int | 'm5' | 'M5' | {'i':..,'y':[a,b],'x':[a,b]}"""
    crop = None
    if isinstance(spec, dict):
        crop = spec; spec = spec['i']
    mirror = False; model = False
    if isinstance(spec, str):
        if spec.startswith('m'): mirror = True; spec = spec[1:]
        if spec.startswith('M'): model = True; spec = spec[1:]
        spec = int(spec)
    img, lab, comps = sheet(char, model)
    x, y, w, h, a, li = comps[spec]
    sub = img[y:y + h, x:x + w][:, :, ::-1]
    alpha = (lab[y:y + h, x:x + w] == li)
    # fill interior holes of this component only
    ff = alpha.astype(np.uint8).copy(); z = np.zeros((h + 2, w + 2), np.uint8)
    ff = np.pad(ff, 1); z = np.zeros((h + 4, w + 4), np.uint8)
    cv2.floodFill(ff, z, (0, 0), 1)
    holes = (ff[1:-1, 1:-1] == 0)
    alpha = alpha | holes
    rgba = np.dstack([sub, (alpha * 255).astype(np.uint8)])
    if crop:
        if 'y' in crop: rgba = rgba[int(crop['y'][0] * h):int(crop['y'][1] * h)]
        if 'x' in crop: rgba = rgba[:, int(crop['x'][0] * w):int(crop['x'][1] * w)]
        if crop.get('fade'):
            n = int(crop['fade']); r = np.linspace(1, 0, n) ** 1.5
            rgba = rgba.copy(); rgba[-n:, :, 3] = (rgba[-n:, :, 3] * r[:, None]).astype(np.uint8)
    rgba = soften(trim(rgba))
    if mirror: rgba = rgba[:, ::-1].copy()
    return rgba

def soften(rgba):
    # anti-alias the cut edge: blend the hard mask into a slightly feathered one and
    # pull the white fringe toward the outline colour
    a = rgba[:, :, 3].astype(np.float32) / 255
    a2 = cv2.GaussianBlur(a, (3, 3), 0.7)
    a2 = np.minimum(a, a2) * 0.5 + a * 0.5
    a2 = cv2.GaussianBlur(a2, (3, 3), 0.6)
    out = rgba.copy(); out[:, :, 3] = np.clip(a2 * 255, 0, 255).astype(np.uint8)
    # whiten fringe: where the pixel is very light on the edge, darken toward neighbour colour
    edge = (a > 0) & (cv2.erode(a, np.ones((3, 3))) == 0)
    light = rgba[:, :, :3].min(axis=2) > 225
    out[edge & light, 3] = (out[edge & light, 3] * 0.35).astype(np.uint8)
    return out

def trim(rgba, pad=2):
    ys, xs = np.nonzero(rgba[:, :, 3] > 8)
    if len(ys) == 0: return rgba
    r = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return np.pad(r, ((pad, pad), (pad, pad), (0, 0)))

def scale(rgba, f):
    h, w = rgba.shape[:2]
    nw, nh = max(1, round(w * f)), max(1, round(h * f))
    im = Image.fromarray(rgba, 'RGBA')
    # premultiply to avoid dark/white halos when resizing
    pm = im.convert('RGBa').resize((nw, nh), Image.LANCZOS).convert('RGBA')
    return np.array(pm)

def composite(base, overlays):
    """overlays: list of (rgba, cx_frac, cy_frac) relative to base bbox; grows the canvas."""
    h, w = base.shape[:2]
    boxes = [(0, 0, w, h)]
    places = []
    for ov, fx, fy in overlays:
        oh, ow = ov.shape[:2]
        x0 = int(fx * w - ow / 2); y0 = int(fy * h - oh / 2)
        places.append((ov, x0, y0)); boxes.append((x0, y0, x0 + ow, y0 + oh))
    X0 = min(b[0] for b in boxes); Y0 = min(b[1] for b in boxes)
    X1 = max(b[2] for b in boxes); Y1 = max(b[3] for b in boxes)
    canvas = Image.new('RGBA', (X1 - X0, Y1 - Y0), (0, 0, 0, 0))
    canvas.alpha_composite(Image.fromarray(base, 'RGBA'), (-X0, -Y0))
    for ov, x0, y0 in places:
        canvas.alpha_composite(Image.fromarray(ov, 'RGBA'), (x0 - X0, y0 - Y0))
    return np.array(canvas), (-X0, -Y0)

def merge(pieces_with_pos):
    """pieces placed at their original sheet positions (for eye pairs)."""
    xs = [p[1] for p in pieces_with_pos]; ys = [p[2] for p in pieces_with_pos]
    X0 = min(xs); Y0 = min(ys)
    X1 = max(p[1] + p[0].shape[1] for p in pieces_with_pos); Y1 = max(p[2] + p[0].shape[0] for p in pieces_with_pos)
    canvas = Image.new('RGBA', (X1 - X0, Y1 - Y0), (0, 0, 0, 0))
    for rgba, x, y in pieces_with_pos: canvas.alpha_composite(Image.fromarray(rgba, 'RGBA'), (x - X0, y - Y0))
    return trim(np.array(canvas))

def clusters(char, specs):
    """eye pieces -> (left, right) RGBA, each cluster kept at its sheet layout (eye + lashes). 'mN' mirrors N."""
    placed = []
    for sp in specs:
        if isinstance(sp, str) and sp.startswith('m'): continue
        img, lab, comps = sheet(char)
        x, y, w, h, a, li = comps[sp]
        placed.append((piece(char, sp), x, y))
    xs = sorted(p[1] + p[0].shape[1] / 2 for p in placed)
    mid = (xs[0] + xs[-1]) / 2
    L = [p for p in placed if p[1] + p[0].shape[1] / 2 <= mid]
    R = [p for p in placed if p[1] + p[0].shape[1] / 2 > mid]
    for sp in specs:
        if isinstance(sp, str) and sp.startswith('m'):
            R = [(piece(char, sp), 0, 0)]
    if not R: R = [(p[0][:, ::-1].copy(), p[1], p[2]) for p in L]
    return merge(L), merge(R)

def pair(left, right, dist):
    """two eyes with their centres `dist` px apart, vertically centred on each other."""
    h = max(left.shape[0], right.shape[0])
    W = int(dist + left.shape[1] / 2 + right.shape[1] / 2) + 4
    canvas = Image.new('RGBA', (W, h + 4), (0, 0, 0, 0))
    canvas.alpha_composite(Image.fromarray(left, 'RGBA'), (2, 2 + (h - left.shape[0]) // 2))
    canvas.alpha_composite(Image.fromarray(right, 'RGBA'), (int(2 + left.shape[1] / 2 + dist - right.shape[1] / 2), 2 + (h - right.shape[0]) // 2))
    return np.array(canvas)

def dominant(rgba, region=None):
    px = rgba[:, :, :3][rgba[:, :, 3] > 250]
    if region is not None: pass
    # ignore the dark outline and the white highlight
    lum = px.mean(axis=1)
    keep = (lum > 70) & (px.min(axis=1) < 250)
    bright = keep & (lum > 0.62 * np.percentile(lum[keep], 90))
    px = px[bright] if bright.sum() > 50 else px[keep]
    q = (px // 12).astype(np.int32)
    keys = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]
    vals, counts = np.unique(keys, return_counts=True)
    k = vals[counts.argmax()]
    sel = px[keys == k]
    return sel.mean(axis=0)

def colour(char, spec):
    if isinstance(spec, dict): return np.array(spec['rgb'], np.float64)
    i, y0, y1 = spec
    p = piece(char, i)
    h = p.shape[0]
    return dominant(p[int(y0 * h):max(int(y1 * h), int(y0 * h) + 2)])

def recolor(rgba, target):
    src = dominant(rgba)
    if np.abs(np.array(target) - src).sum() < 70: return rgba     # already the right colour (skin hands)
    f = np.clip(np.array(target) / np.maximum(src, 1), 0, 4)
    out = rgba.copy().astype(np.float32)
    out[:, :, :3] = np.clip(out[:, :, :3] * f, 0, 255)
    return out.astype(np.uint8)

def capsule(w, h, fill, pivot_y=None):
    """ME-style limb: rounded capsule, darker outline, soft top-left highlight. Drawn at 4x and reduced."""
    S = 4
    W, H = w * S, h * S
    im = np.zeros((H, W, 4), np.uint8)
    fill = np.array(fill, np.float64)
    line = fill * 0.62
    r = W // 2 - 2 * S
    def caps(img, rr, col):
        cv2.circle(img, (W // 2, rr + 2 * S + (r - rr)), rr, col, -1, cv2.LINE_AA)
        cv2.circle(img, (W // 2, H - (rr + 2 * S + (r - rr))), rr, col, -1, cv2.LINE_AA)
        cv2.rectangle(img, (W // 2 - rr, rr + 2 * S + (r - rr)), (W // 2 + rr, H - (rr + 2 * S + (r - rr))), col, -1)
    col = tuple(int(c) for c in line[::-1]) + (255,)
    caps(im, r, col)
    caps(im, r - 5 * S, tuple(int(c) for c in fill[::-1]) + (255,))
    # highlight
    hl = np.zeros_like(im)
    hc = tuple(int(min(255, c + 0.45 * (255 - c))) for c in fill[::-1]) + (255,)
    cv2.ellipse(hl, (W // 2 - r // 3, r + 4 * S + H // 7), (max(2, r // 4), H // 7), 0, 0, 360, hc, -1, cv2.LINE_AA)
    a = hl[:, :, 3:4] / 255.0 * 0.55 * (im[:, :, 3:4] > 0)
    im[:, :, :3] = (im[:, :, :3] * (1 - a) + hl[:, :, :3] * a).astype(np.uint8)
    im = cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA)
    return im[:, :, [2, 1, 0, 3]]

def cheeks(rgba):
    """centres of the two pink blush blobs on a front head (2x px), or None."""
    r, g, b, a = [rgba[:, :, k].astype(np.int32) for k in range(4)]
    pink = (a > 200) & (r > 190) & (r - g > 35) & (r - b > 15) & (g < 205)
    h, w = pink.shape
    pink[: int(h * 0.3)] = False
    m = pink.astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    blobs = sorted([(st[i][4], cen[i]) for i in range(1, n) if st[i][4] > 40], key=lambda t: -t[0])[:2]
    if len(blobs) < 2: return None
    (a1, c1), (a2, c2) = blobs
    if a2 < 0.3 * a1: return None
    if abs(c1[0] - c2[0]) < w * 0.2: return None
    return sorted([c1, c2], key=lambda c: c[0])

def save(rgba, path):
    Image.fromarray(rgba, 'RGBA').save(path, optimize=True)

def ankle_pivot(rgba):
    a = rgba[:, :, 3] > 128
    h, w = a.shape
    top = a[: max(3, int(h * 0.3))]
    ys, xs = np.nonzero(top)
    return float(xs.mean()), float(h * 0.18)

def me_calibration():
    im = np.array(Image.open(f'{GAME}/me/png/head_front.png').convert('RGBA'))
    c = cheeks(im)
    return im.shape, c

def build(char):
    M = MAP[char]
    out = f'{GAME}/{char}'; os.makedirs(f'{out}/png', exist_ok=True)
    files = {}
    # ---------- head group ----------
    heads = [piece(char, s) for s in M['head']]
    hs = HEAD_SIZE / np.sqrt(heads[0].shape[0] * heads[0].shape[1])
    ovs = M.get('ov', {})
    names = ['front', 'side', 'back']
    headinfo = {}
    if M.get('side_flip'): heads[1] = heads[1][:, ::-1].copy()
    for k, f in enumerate(M.get('head_scales', [1, 1, 1])):
        if f != 1: heads[k] = scale(heads[k], f)
    for k, nm in enumerate(names):
        base = heads[k]
        shift = (0, 0)
        if ovs.get(nm):
            base, shift = composite(base, [(scale(piece(char, o[0]), o[3]), o[1], o[2]) for o in ovs[nm]])
        base = scale(base, hs)
        shift = (shift[0] * hs, shift[1] * hs)
        h, w = base.shape[:2]
        a = base[:, :, 3] > 128
        if nm == 'side':
            # chin/neck: centre of the bottom 18% of the original head (without overlays)
            ys, xs = np.nonzero(a[int(shift[1] + heads[k].shape[0] * hs * 0.8): int(shift[1] + heads[k].shape[0] * hs)])
            px = float(xs.mean()) if len(xs) else w / 2
        else:
            px = shift[0] + heads[k].shape[1] * hs / 2
        fade = (M['head'][k].get('fade', 0) if isinstance(M['head'][k], dict) else 0) * hs
        py = shift[1] + heads[k].shape[0] * hs - 8 - fade
        save(base, f'{out}/png/head_{nm}.png')
        headinfo[nm] = {'size': [w, h], 'pivot': [round(px), round(py)], 'shift': shift}
    hf = headinfo['front']
    front_img = np.array(Image.open(f'{out}/png/head_front.png'))
    # eye / mouth anchors from the cheeks (calibrated on ME), else face proportions
    hh0 = heads[0].shape[0] * hs; hw0 = heads[0].shape[1] * hs; sx0, sy0 = hf['shift']
    ck = blush.cheeks(front_img) if not M.get('no_cheeks') else None
    # ME: cheeks 108 px apart at y=134.6; eyes 30 px above, mouth 19 px below; eye centres 0.63 x spread apart
    if ck is not None:
        cx = (ck[0][0] + ck[1][0]) / 2; cy = (ck[0][1] + ck[1][1]) / 2
        spread = abs(ck[1][0] - ck[0][0])
    else:
        cx = sx0 + hw0 / 2; spread = 0.5 * hw0; cy = sy0 + hh0 * 0.72
    k = spread / 108.0
    eye = (cx, cy - 30 * k * M.get('eye_lift', 1.0)); mouth = (cx, cy + 19.4 * k * M.get('mouth_drop', 1.0))
    if 'eye_at' in M: eye = (sx0 + M['eye_at'][0] * heads[0].shape[1] * hs, sy0 + M['eye_at'][1] * hh0)
    if 'mouth_at' in M: mouth = (sx0 + M['mouth_at'][0] * heads[0].shape[1] * hs, sy0 + M['mouth_at'][1] * hh0)
    hp = hf['pivot']
    rig = copy.deepcopy(ME)
    rig['character'] = char
    rig['about'] = 'Generated from art/characters/%s/parts_sheet.jpg by the cut tool; skeleton, poses and animations are ME\'s.' % char
    P = {p['name']: p for p in rig['parts']}
    P['head']['variants'] = {nm: {'png': f'png/head_{nm}.png', 'size': headinfo[nm]['size'], 'pivot': headinfo[nm]['pivot']} for nm in names}
    # eyes
    def blank(path):
        save(np.zeros((4, 4, 4), np.uint8), path)
    esrc = M.get('eyes_from', char)
    if M.get('eyes'):
        ev = {}
        oL, oR = clusters(esrc, M['eyes']['open'])
        ef = (0.33 * spread) / ((oL.shape[1] + oR.shape[1]) / 2 - 4) * M.get('eye_scale', 1.0)
        for v in ['open', 'blink', 'happy']:
            L, R = clusters(esrc, M['eyes'][v])
            im = pair(scale(L, ef), scale(R, ef), 0.63 * spread * M.get('eye_spread', 1.0))
            save(im, f'{out}/png/eyes_{v}.png')
            ev[v] = {'png': f'png/eyes_{v}.png', 'size': [im.shape[1], im.shape[0]], 'pivot': [im.shape[1] // 2, im.shape[0] // 2]}
        P['eyes']['variants'] = ev
    else:
        blank(f'{out}/png/eyes_none.png')
        P['eyes']['variants'] = {v: {'png': 'png/eyes_none.png', 'size': [4, 4], 'pivot': [2, 2]} for v in ['open', 'blink', 'happy']}
    if M.get('side_eye') and M.get('eyes'):
        fx = M['side_eye'] if not isinstance(M['side_eye'], bool) else 0.72
        sp = f'{out}/png/head_side.png'; side = Image.open(sp).convert('RGBA')
        hsd = headinfo['side']; sh = hsd['shift']
        ey = sh[1] + (eye[1] - sy0)                     # same height on the head as the front eyes
        ex = sh[0] + fx * (heads[1].shape[1] * hs)
        e = Image.fromarray(scale(oR, ef), 'RGBA')
        side.alpha_composite(e, (int(ex - e.width / 2), int(ey - e.height / 2)))
        side.save(sp, optimize=True)
    P['eyes']['offset'] = [round((eye[0] - hp[0]) / 2, 1), round((eye[1] - hp[1]) / 2, 1)]
    if M.get('mouth'):
        mv = {}
        mf = (0.55 * spread * M.get('mouth_scale', 1.0)) / piece(char, M['mouth']['smile']).shape[1]
        for v in ['closed', 'open', 'smile', 'O']:
            im = scale(piece(char, M['mouth'][v]), mf)
            save(im, f'{out}/png/mouth_{v}.png')
            mv[v] = {'png': f'png/mouth_{v}.png', 'size': [im.shape[1], im.shape[0]], 'pivot': [im.shape[1] // 2, im.shape[0] // 2]}
        P['mouth']['variants'] = mv
    else:
        blank(f'{out}/png/mouth_none.png')
        P['mouth']['variants'] = {v: {'png': 'png/mouth_none.png', 'size': [4, 4], 'pivot': [2, 2]} for v in ['closed', 'open', 'smile', 'O']}
    P['mouth']['offset'] = [round((mouth[0] - hp[0]) / 2, 1), round((mouth[1] - hp[1]) / 2, 1)]
    # ---------- torso ----------
    tors = [piece(char, s) for s in M['torso']]
    th, tw = tors[0].shape[:2]
    ts = min(TORSO_H / th, TORSO_WMAX / tw)
    tv = {}
    for k, nm in enumerate(names):
        im = scale(tors[k], ts)
        save(im, f'{out}/png/torso_{nm}.png')
        h, w = im.shape[:2]
        tv[nm] = {'png': f'png/torso_{nm}.png', 'size': [w, h], 'pivot': [w // 2, h - 22]}
    P['torso']['variants'] = tv
    tpy = tv['front']['pivot'][1]; tw2 = tv['front']['size'][0]
    P['head']['offset'] = [0, round(-(tpy - 6) / 2, 1)]
    sh_x = round(min(0.34 * tw2, 62) / 2, 1); sh_y = -45.0   # ME's shoulder height: arm reach stays what the teaching poses expect
    P['upperArmL']['offset'] = [-sh_x, sh_y]; P['upperArmR']['offset'] = [sh_x, sh_y]
    # ---------- limbs (ME-proportioned capsules in the character's colours) ----------
    C = {k: colour(char, v) for k, v in M['col'].items()}
    lk = M.get('limb', 1.0)
    for nm, (w, h, piv, key) in {'upperArm': (54, 104, (27, 27), 'ua'), 'lowerArm': (50, 97, (25, 22), 'la'),
                                  'upperLeg': (60, 106, (30, 31), 'ul'), 'lowerLeg': (58, 90, (29, 26), 'll')}.items():
        w = int(round(w * lk)); piv = (w // 2, piv[1])
        im = capsule(w, h, C[key])
        save(im, f'{out}/png/{nm}.png')
        for side in 'LR':
            p = P[nm + side]; p['png'] = f'png/{nm}.png'; p['size'] = [w, h]; p['pivot'] = list(piv)
            p.pop('svg', None); p.pop('pivot_svg', None)
    # ---------- hands ----------
    hand_col = C.get('hand', C['la'])
    for v, spec, width in [('rest', M['hand_rest'], 62), ('open', M['hand_open'], 74)]:
        im = recolor(piece(char, spec), hand_col)
        im = scale(im, width / max(im.shape[0], im.shape[1]))
        h, w = im.shape[:2]
        save(im, f'{out}/png/handL_{v}.png'); save(im[:, ::-1].copy(), f'{out}/png/handR_{v}.png')
        for side in 'LR':
            P['hand' + side]['variants'][v] = {'png': f'png/hand{side}_{v}.png', 'size': [w, h], 'pivot': [w // 2, round(h * 0.16)]}
    # ---------- feet: toes point outward ----------
    f = piece(char, M['foot'])
    f = scale(f, 86 / f.shape[1])
    if f.shape[0] > 62: f = scale(f, 62 / f.shape[0])
    ax, ay = ankle_pivot(f)
    mass_left = (f[:, : int(ax), 3] > 128).sum(); mass_right = (f[:, int(ax):, 3] > 128).sum()
    if mass_right > mass_left: f = f[:, ::-1].copy(); ax = f.shape[1] - ax
    h, w = f.shape[:2]
    save(f, f'{out}/png/footL.png'); save(f[:, ::-1].copy(), f'{out}/png/footR.png')
    P['footL'].update({'png': 'png/footL.png', 'size': [w, h], 'pivot': [round(ax), round(ay)]})
    P['footR'].update({'png': 'png/footR.png', 'size': [w, h], 'pivot': [round(w - ax), round(ay)]})
    for s in ('footL', 'footR'): P[s].pop('svg', None); P[s].pop('pivot_svg', None)
    # ---------- no tuft; optional tail ----------
    rig['parts'] = [p for p in rig['parts'] if p['name'] != 'tuft']
    for k in rig['drawOrders']: rig['drawOrders'][k] = [n for n in rig['drawOrders'][k] if n != 'tuft']
    if M.get('tail') is not None:
        t = scale(piece(char, M['tail']), ts * 0.9)
        h, w = t.shape[:2]
        if h > 120 or w > 120: t = scale(t, 120 / max(h, w)); h, w = t.shape[:2]
        ys, xs = np.nonzero(t[:, :, 3] > 128)
        k = np.argmax(ys - xs)       # the bottom-left end is where the tail meets the body
        save(t, f'{out}/png/tail.png')
        rig['parts'].append({'name': 'tail', 'parent': 'torso', 'offset': [14, -10], 'z': 0, 'png': 'png/tail.png',
                             'size': [w, h], 'pivot': [int(xs[k]) + 4, int(ys[k]) - 4], 'secondary': True})
        for k2 in rig['drawOrders']:
            if k2 == 'back': rig['drawOrders'][k2].append('tail')
            else: rig['drawOrders'][k2].insert(0, 'tail')
    for p in rig['parts']:
        for v in (p.get('variants') or {}).values(): v.pop('svg', None); v.pop('pivot_svg', None)
        p.pop('svg', None); p.pop('pivot_svg', None)
    json.dump(rig, open(f'{out}/rig.json', 'w'), indent=1)
    return rig

if __name__ == '__main__':
    for c in (sys.argv[1:] or MAP.keys()):
        build(c); print('built', c)
