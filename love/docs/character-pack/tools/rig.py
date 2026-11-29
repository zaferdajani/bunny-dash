import math, json, copy
import numpy as np
import art
from art import SK

CHARS = ['bunny', 'bear', 'me']
SIDES = ['L', 'R']   # L = SCREEN-left

def face_offsets(ch):
    return dict(bunny=dict(eyes=(0, -42), mouth=(0, -18.5)),
                bear=dict(eyes=(0, -46), mouth=(0, -15.5)),
                me=dict(eyes=(0, -38), mouth=(0, -13.5)))[ch]

def parts_tree(ch):
    """name -> (parent, offset in parent's space (units))"""
    fo = face_offsets(ch)
    t = {
        'torso': ('root', (0, 0)),
        'head': ('torso', SK['neck']),
        'eyes': ('head', fo['eyes']),
        'mouth': ('head', fo['mouth']),
    }
    if ch == 'bunny':
        t['earL'] = ('head', (-17, -72)); t['earR'] = ('head', (17, -72)); t['tail'] = ('torso', (0, -6))
    elif ch == 'bear':
        t['earL'] = ('head', (-33, -66)); t['earR'] = ('head', (33, -66)); t['tail'] = ('torso', (0, -4))
    else:
        t['tuft'] = ('head', (3, -83))
    for s, sg in (('L', -1), ('R', 1)):
        t['upperArm' + s] = ('torso', (sg * SK['shoulder'], SK['shoulder_y']))
        t['lowerArm' + s] = ('upperArm' + s, (0, SK['up_arm']))
        t['hand' + s] = ('lowerArm' + s, (0, SK['lo_arm']))
        t['upperLeg' + s] = ('root', (sg * SK['hip'], SK['hip_y']))
        t['lowerLeg' + s] = ('upperLeg' + s, (0, SK['up_leg']))
        t['foot' + s] = ('lowerLeg' + s, (0, SK['lo_leg']))
    return t

ARM = lambda s: ['upperArm' + s, 'lowerArm' + s, 'hand' + s]
LEG = lambda s: ['upperLeg' + s, 'lowerLeg' + s, 'foot' + s]
FACE = ['eyes', 'mouth']

def draw_orders(ch):
    ears = ['earL', 'earR'] if ch != 'me' else []
    tail = ['tail'] if ch != 'me' else []
    tuft = ['tuft'] if ch == 'me' else []
    legs = LEG('L') + LEG('R'); arms = ARM('L') + ARM('R')
    return {
        'default':    tail + legs + ears + ['torso'] + arms + ['head'] + FACE + tuft,
        'armsFront':  tail + legs + ears + ['torso', 'head'] + FACE + tuft + arms,
        'back':       legs + arms + ['torso'] + tail + ears + ['head'] + tuft,
        'side':       ARM('L') + tail + legs + ears + ['torso', 'head'] + tuft + ARM('R'),
    }

# ---------------- variants ----------------
VARIANTS = {'head': ['front', 'side', 'back'], 'torso': ['front', 'side', 'back'],
            'eyes': ['open', 'blink', 'happy'], 'mouth': ['closed', 'open', 'smile', 'O'],
            'earL': ['front', 'back'], 'earR': ['front', 'back'],
            'handL': ['rest', 'open'], 'handR': ['rest', 'open']}
DEFAULT_VAR = {'head': 'front', 'torso': 'front', 'eyes': 'open', 'mouth': 'smile',
               'earL': 'front', 'earR': 'front', 'handL': 'rest', 'handR': 'rest'}

def part_art(ch, name, var=None):
    uid = f'{ch}_{name}_{var or "x"}'
    if name == 'head': return art.head(ch, var, uid)
    if name == 'torso': return art.torso(ch, var, uid)
    if name == 'eyes': return art.eyes(ch, var, uid, **({'spread': 18} if ch == 'bear' else {}))
    if name == 'mouth': return art.mouth(ch, var, uid)
    if name.startswith('ear'): return art.ear(ch, name[-1], var, uid)
    if name == 'tuft': return art.tuft(ch, uid)
    if name == 'tail': return art.tail(ch, uid)
    if name.startswith('upperArm'): return art.upper_arm(ch, uid)
    if name.startswith('lowerArm'): return art.lower_arm(ch, uid)
    if name.startswith('hand'): return art.hand(ch, name[-1], var, uid)
    if name.startswith('upperLeg'): return art.upper_leg(ch, uid)
    if name.startswith('lowerLeg'): return art.lower_leg(ch, uid)
    if name.startswith('foot'): return art.foot(ch, name[-1], uid)
    raise KeyError(name)

def part_file(name, var=None):
    shared = {'upperArmL': 'upperArm', 'upperArmR': 'upperArm', 'lowerArmL': 'lowerArm', 'lowerArmR': 'lowerArm',
              'upperLegL': 'upperLeg', 'upperLegR': 'upperLeg', 'lowerLegL': 'lowerLeg', 'lowerLegR': 'lowerLeg'}
    base = shared.get(name, name)
    return f'{base}_{var}' if var else base

# ---------------- IK helpers (authoring only; rig.json stores plain angles) ----------------
def ang_of(dx, dy):  # angle (deg) that rotates the down vector (0,1) onto (dx,dy); +ve = clockwise on screen
    return math.degrees(math.atan2(-dx, dy))

def dir_of(a):
    r = math.radians(a); return (-math.sin(r), math.cos(r))

def two_bone(base, target, L1, L2, bend_sign):
    dx, dy = target[0] - base[0], target[1] - base[1]
    D = max(abs(L1 - L2) + 1e-3, min(L1 + L2 - 1e-3, math.hypot(dx, dy)))
    phi = ang_of(dx, dy)
    a = math.degrees(math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)))
    best = None
    for sgn in (1, -1):
        a1 = phi + sgn * a
        e = (base[0] + L1 * dir_of(a1)[0], base[1] + L1 * dir_of(a1)[1])
        score = e[0] * bend_sign
        if best is None or score > best[0]: best = (score, a1, e)
    _, a1, e = best
    a2w = ang_of(target[0] - e[0], target[1] - e[1])
    a2 = (a2w - a1 + 540) % 360 - 180
    return a1, a2, e

HAND_L2 = SK['lo_arm'] + SK['hand_c'] + 2
def arm_ik(s, target, torso_scale=(1, 1)):
    sg = -1 if s == 'L' else 1
    sh = (sg * SK['shoulder'] * torso_scale[0], SK['shoulder_y'] * torso_scale[1])
    a1, a2, _ = two_bone(sh, target, SK['up_arm'], HAND_L2, sg)
    return {'upperArm' + s: a1, 'lowerArm' + s: a2, 'hand' + s: 0}

def leg_ik(s, ankle):
    sg = -1 if s == 'L' else 1
    hip = (sg * SK['hip'], SK['hip_y'])
    a1, a2, knee = two_bone(hip, ankle, SK['up_leg'], SK['lo_leg'], sg)
    return {'upperLeg' + s: a1, 'lowerLeg' + s: a2, 'foot' + s: -(a1 + a2)}, knee

GROUND_ANKLE = SK['hip_y'] + SK['up_leg'] + SK['lo_leg']   # 46: ankle y when standing, root space

def base_pose():
    a = {k: 0.0 for k in ['torso', 'head', 'eyes', 'mouth', 'earL', 'earR', 'tuft', 'tail']}
    for s in SIDES:
        for p in ARM(s) + LEG(s): a[p] = 0.0
    a.update({'upperArmL': 9, 'lowerArmL': -5, 'upperArmR': -9, 'lowerArmR': 5, 'earL': -9, 'earR': 13, 'tuft': 0})
    return dict(root=dict(x=0, y=0, rot=0, sx=1, sy=1), angles=a, scale={}, offsets={}, variants={}, hide=[], drawOrder='default')

def P(**kw):
    p = base_pose()
    for k, v in kw.items():
        if k == 'angles': p['angles'].update(v)
        elif k == 'root': p['root'].update(v)
        else: p[k] = v
    return p

def grounded_legs(rooty, spread=0, rootx=0):
    a = {}
    for s, sg in (('L', -1), ('R', 1)):
        la, _ = leg_ik(s, (sg * (SK['hip'] + spread) - rootx, GROUND_ANKLE - rooty)); a.update(la)
    return a

def knees_pos(rooty, spread):
    out = {}
    for s, sg in (('L', -1), ('R', 1)):
        _, k = leg_ik(s, (sg * (SK['hip'] + spread), GROUND_ANKLE - rooty)); out[s] = k
    return out

def build_poses():
    poses = {}
    poses['idle'] = P(variants={'mouth': 'smile'})
    a = grounded_legs(3); a.update({'head': 2, 'earL': -6, 'earR': 16})
    poses['idle_down'] = P(root={'y': 3}, angles=a, scale={'torso': [1.04, 0.95]})
    poses['wave_a'] = P(angles={'upperArmR': -142, 'lowerArmR': -32, 'handR': -6, 'head': -4},
                        variants={'handR': 'open', 'mouth': 'open'}, drawOrder='armsFront')
    poses['wave_b'] = P(angles={'upperArmR': -138, 'lowerArmR': 22, 'handR': 8, 'head': -4},
                        variants={'handR': 'open', 'mouth': 'smile'}, drawOrder='armsFront')
    a = grounded_legs(11, 3); a.update({'upperArmL': 38, 'lowerArmL': 10, 'upperArmR': -38, 'lowerArmR': -10, 'head': 0})
    poses['jump_crouch'] = P(root={'y': 11}, angles=a, scale={'torso': [1.08, 0.9]})
    def air(x=0, rot=0, ears=(-24, 28)):
        a = {}
        for s, sg in (('L', -1), ('R', 1)):
            la, _ = leg_ik(s, (sg * 23, 33)); a.update(la)
        a.update({'upperArmL': 150, 'lowerArmL': 12, 'upperArmR': -150, 'lowerArmR': -12,
                  'earL': ears[0], 'earR': ears[1]})
        return P(root={'y': -48, 'x': x, 'rot': rot}, angles=a, scale={'torso': [0.95, 1.06]},
                 variants={'eyes': 'happy', 'mouth': 'smile', 'handL': 'open', 'handR': 'open'}, drawOrder='armsFront')
    poses['jump'] = air()
    poses['jump_left'] = air(-60, -10, (-4, 34))
    poses['jump_right'] = air(60, 10, (-30, 6))
    a = grounded_legs(8, 2); a.update({'upperArmL': 30, 'upperArmR': -30})
    poses['land'] = P(root={'y': 8}, angles=a, scale={'torso': [1.1, 0.9]}, variants={'eyes': 'happy'})
    poses['hands_up'] = P(angles={'upperArmL': 162, 'lowerArmL': 6, 'upperArmR': -162, 'lowerArmR': -6, 'earL': -14, 'earR': 16},
                          variants={'handL': 'open', 'handR': 'open', 'mouth': 'open'}, drawOrder='armsFront')
    poses['hands_down'] = P(angles={'upperArmL': 4, 'lowerArmL': -2, 'upperArmR': -4, 'lowerArmR': 2}, variants={'mouth': 'closed'})
    a = {}; a.update(arm_ik('L', (-36, -104))); a.update(arm_ik('R', (36, -104)))
    a.update({'handL': -150, 'handR': 150})
    poses['hands_on_head'] = P(angles=a, variants={'mouth': 'O'}, drawOrder='armsFront')
    a = {}; a.update(arm_ik('L', (-17, -55))); a.update(arm_ik('R', (17, -55)))
    a.update({'handL': 160, 'handR': -160})
    poses['shoulders'] = P(angles=a, variants={'mouth': 'smile'}, drawOrder='armsFront')
    ry, sp, ts = 13, 4, (1.06, 0.93)
    a = grounded_legs(ry, sp); kn = knees_pos(ry, sp)
    for s in SIDES:
        k = kn[s]; tgt = (k[0] * 0.9, (k[1] + ry - ry) - 5)  # root space == torso space (torso unrotated)
        a.update(arm_ik(s, (tgt[0], tgt[1] - 2), ts))
    poses['knees'] = P(root={'y': ry}, angles=a, scale={'torso': list(ts)}, variants={'mouth': 'smile'}, drawOrder='armsFront')
    ry, sp, ts = 30, 9, (1.08, 0.88)
    a = grounded_legs(ry, sp)
    for s, sg in (('L', -1), ('R', 1)):
        a.update(arm_ik(s, (sg * (SK['hip'] + sp + 6), GROUND_ANKLE - ry + 3), ts))
    a.update({'earL': -26, 'earR': 30, 'head': 0})
    poses['toes'] = P(root={'y': ry}, angles=a, scale={'torso': list(ts)}, variants={'eyes': 'happy', 'mouth': 'smile'}, drawOrder='armsFront')
    # turn around: front, side (facing screen-right), back, side (facing screen-left)
    poses['turn_1_front'] = P(variants={'mouth': 'smile'})
    side = dict(root={'sx': 0.74}, scale={'head': [1 / 0.74, 1]}, drawOrder='side',
                variants={'head': 'side', 'torso': 'side'}, hide=['eyes', 'mouth', 'earL'],
                angles={'upperArmR': -4, 'lowerArmR': -10, 'upperArmL': 6, 'earR': 8},
                offsets={'upperArmR': [2, -45], 'upperArmL': [-4, -45], 'upperLegL': [-6, 4], 'upperLegR': [6, 4]})
    poses['turn_2_side'] = P(**copy.deepcopy(side))
    poses['turn_3_back'] = P(variants={'head': 'back', 'torso': 'back', 'earL': 'back', 'earR': 'back'},
                             hide=['eyes', 'mouth'], drawOrder='back')
    s2 = copy.deepcopy(side); s2['root'] = {'sx': -0.74}
    poses['turn_4_side'] = P(**s2)
    a = {}; a.update(arm_ik('L', (-33, -27))); a.update(arm_ik('R', (33, -27))); a.update({'handL': -70, 'handR': 70})
    poses['clap_open'] = P(angles=a, variants={'eyes': 'happy', 'mouth': 'smile'})
    a = {}; a.update(arm_ik('L', (-9.5, -31))); a.update(arm_ik('R', (9.5, -31))); a.update({'handL': -95, 'handR': 95})
    poses['clap'] = P(angles=a, variants={'eyes': 'happy', 'mouth': 'open'})
    poses['high_five'] = P(root={'rot': 5}, angles={'upperArmR': -128, 'lowerArmR': -22, 'handR': -4, 'head': -6, 'earL': -14, 'earR': 22},
                           scale={'handR': [1.2, 1.2]}, variants={'handR': 'open', 'mouth': 'smile'}, drawOrder='armsFront')
    def disco(s):
        sg = -1 if s == 'L' else 1; o = 'R' if s == 'L' else 'L'
        a = {}
        a.update(arm_ik(o, (-sg * 37, -6)))
        a.update({'upperArm' + s: sg * -148, 'lowerArm' + s: sg * -6, 'hand' + s: 0, 'head': sg * -8})
        a['hand' + o] = sg * 60
        a.update(grounded_legs(4, 3))
        a['upperLeg' + o] += -sg * 10; a['lowerLeg' + o] += sg * 22
        return P(root={'y': 4, 'rot': sg * 6}, angles=a, variants={'mouth': 'smile', 'eyes': 'happy'}, drawOrder='armsFront')
    poses['disco_a'] = disco('R'); poses['disco_b'] = disco('L')
    def dance(k):
        if k in (1, 3):
            sg = -1 if k == 1 else 1
            a = grounded_legs(5, 2, sg * -8)
            a.update({'upperArmL': 120 if sg < 0 else 40, 'lowerArmL': 40 if sg < 0 else -60,
                      'upperArmR': -40 if sg < 0 else -120, 'lowerArmR': 60 if sg < 0 else -40, 'head': sg * 8,
                      'earL': -9 - sg * 10, 'earR': 13 - sg * 10})
            return P(root={'x': sg * 8, 'y': 5, 'rot': sg * 8}, angles=a, variants={'mouth': 'smile', 'eyes': 'happy'}, drawOrder='armsFront')
        if k == 2:
            a = grounded_legs(9, 4); a.update({'upperArmL': 70, 'lowerArmL': 60, 'upperArmR': -70, 'lowerArmR': -60})
            return P(root={'y': 9}, angles=a, scale={'torso': [1.05, 0.94]}, variants={'mouth': 'open'})
        a = {'upperArmL': 130, 'lowerArmL': -30, 'upperArmR': -130, 'lowerArmR': 30}
        return P(root={'y': -6}, angles=a, scale={'torso': [0.97, 1.04]}, variants={'mouth': 'smile', 'handL': 'open', 'handR': 'open'}, drawOrder='armsFront')
    for k in (1, 2, 3, 4): poses[f'dance_{k}'] = dance(k)
    poses['cheer'] = P(root={'y': -12}, angles={'upperArmL': 140, 'lowerArmL': 18, 'upperArmR': -140, 'lowerArmR': -18,
                                                'earL': -20, 'earR': 24, 'head': 0},
                       scale={'torso': [0.96, 1.05]}, variants={'eyes': 'happy', 'mouth': 'smile', 'handL': 'open', 'handR': 'open'},
                       drawOrder='armsFront')
    # round + tidy
    for p in poses.values():
        p['angles'] = {k: round(v, 1) for k, v in p['angles'].items()}
        p['root'] = {k: round(v, 3) for k, v in p['root'].items()}
        p['scale'] = {k: [round(x, 3) for x in v] for k, v in p['scale'].items()}
    return poses

# sequences: [pose, seconds to reach it, easing]
ANIMS = {
    'idle_bounce': dict(loop=True, keys=[['idle', 0.0, 'inOutSine'], ['idle_down', 0.45, 'inOutSine'], ['idle', 0.45, 'inOutSine']]),
    'wave': dict(loop=True, keys=[['wave_a', 0.0, 'inOutSine'], ['wave_b', 0.28, 'inOutSine'], ['wave_a', 0.28, 'inOutSine']]),
    'jump': dict(loop=False, keys=[['idle', 0, 'linear'], ['jump_crouch', 0.18, 'outQuad'], ['jump', 0.26, 'outQuad'],
                                   ['land', 0.26, 'inQuad'], ['idle', 0.24, 'outBack']]),
    'jump_left': dict(loop=False, keys=[['idle', 0, 'linear'], ['jump_crouch', 0.18, 'outQuad'], ['jump_left', 0.28, 'outQuad'],
                                        ['land', 0.28, 'inQuad'], ['idle', 0.24, 'outBack']], note='land/idle keep the root x of jump_left: add root.x'),
    'jump_right': dict(loop=False, keys=[['idle', 0, 'linear'], ['jump_crouch', 0.18, 'outQuad'], ['jump_right', 0.28, 'outQuad'],
                                         ['land', 0.28, 'inQuad'], ['idle', 0.24, 'outBack']], note='land/idle keep the root x of jump_right'),
    'hands_up': dict(loop=False, keys=[['idle', 0, 'linear'], ['hands_up', 0.45, 'outBack']]),
    'hands_down': dict(loop=False, keys=[['hands_up', 0, 'linear'], ['hands_down', 0.45, 'outBack']]),
    'hands_on_head': dict(loop=False, keys=[['idle', 0, 'linear'], ['hands_on_head', 0.5, 'outBack']]),
    'shoulders': dict(loop=False, keys=[['idle', 0, 'linear'], ['shoulders', 0.45, 'outBack']]),
    'knees': dict(loop=False, keys=[['idle', 0, 'linear'], ['knees', 0.5, 'inOutSine']]),
    'toes': dict(loop=False, keys=[['idle', 0, 'linear'], ['toes', 0.6, 'inOutSine']]),
    'turn_around': dict(loop=False, flip=True, keys=[['turn_1_front', 0, 'linear'], ['turn_2_side', 0.3, 'inOutSine'],
                                                     ['turn_3_back', 0.3, 'inOutSine'], ['turn_4_side', 0.3, 'inOutSine'],
                                                     ['turn_1_front', 0.3, 'inOutSine']],
                        note='flip=True: when the head/torso variant changes, squeeze root.sx to ~0.08 over the first half, swap the art, then open it again'),
    'clap': dict(loop=True, keys=[['clap_open', 0, 'linear'], ['clap', 0.16, 'inQuad'], ['clap_open', 0.18, 'outQuad']]),
    'high_five': dict(loop=False, keys=[['idle', 0, 'linear'], ['high_five', 0.4, 'outBack']]),
    'disco': dict(loop=True, keys=[['disco_a', 0, 'linear'], ['disco_b', 0.5, 'inOutCubic'], ['disco_a', 0.5, 'inOutCubic']]),
    'dance': dict(loop=True, keys=[['dance_1', 0, 'linear'], ['dance_2', 0.3, 'inOutSine'], ['dance_3', 0.3, 'inOutSine'],
                                   ['dance_4', 0.3, 'inOutSine'], ['dance_1', 0.3, 'inOutSine']]),
    'cheer': dict(loop=False, keys=[['idle', 0, 'linear'], ['jump_crouch', 0.15, 'outQuad'], ['cheer', 0.3, 'outBack']]),
}

# ---------------- easing ----------------
def ease(name, t):
    t = min(1, max(0, t))
    if name == 'linear': return t
    if name == 'inOutSine': return 0.5 - 0.5 * math.cos(math.pi * t)
    if name == 'inOutCubic': return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
    if name == 'outQuad': return 1 - (1 - t) ** 2
    if name == 'inQuad': return t * t
    if name == 'outBack':
        c1 = 1.70158; c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
    return t

def lerp_pose(a, b, t, var_t=0.5):
    p = copy.deepcopy(a if t < var_t else b)
    p['root'] = {k: a['root'][k] + (b['root'][k] - a['root'][k]) * t for k in a['root']}
    p['angles'] = {k: a['angles'].get(k, 0) + (b['angles'].get(k, 0) - a['angles'].get(k, 0)) * t
                   for k in set(a['angles']) | set(b['angles'])}
    sc = {}
    for k in set(a['scale']) | set(b['scale']):
        sa, sb = a['scale'].get(k, [1, 1]), b['scale'].get(k, [1, 1])
        sc[k] = [sa[0] + (sb[0] - sa[0]) * t, sa[1] + (sb[1] - sa[1]) * t]
    p['scale'] = sc
    return p

# ---------------- composition ----------------
def M_T(x, y): return np.array([[1, 0, x], [0, 1, y], [0, 0, 1.]])
def M_R(a):
    r = math.radians(a); c, s = math.cos(r), math.sin(r)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def M_S(sx, sy): return np.array([[sx, 0, 0], [0, sy, 0], [0, 0, 1.]])

def world(ch, pose):
    tree = parts_tree(ch); r = pose['root']
    Wroot = M_T(r['x'], r['y']) @ M_R(r['rot']) @ M_S(r['sx'], r['sy'])
    noscale = {'root': Wroot}; out = {}; own = {'root': (1, 1)}
    def get(n):
        if n in out: return
        par, off = tree[n]
        off = pose.get('offsets', {}).get(n, off)
        if par != 'root': get(par)
        ps = own[par]
        W = noscale[par] @ M_T(off[0] * ps[0], off[1] * ps[1]) @ M_R(pose['angles'].get(n, 0))
        noscale[n] = W
        s = tuple(pose['scale'].get(n, [1, 1])); own[n] = s
        out[n] = W @ M_S(*s)
    for n in tree: get(n)
    return out

_cache = {}
def frag(ch, name, var):
    k = (ch, name, var)
    if k not in _cache: _cache[k] = part_art(ch, name, var).svg()
    return _cache[k]

def pose_svg_group(ch, pose, extra=None):
    """extra: dict part->angle delta (secondary motion)"""
    if extra:
        pose = copy.deepcopy(pose)
        for k, v in extra.items(): pose['angles'][k] = pose['angles'].get(k, 0) + v
    W = world(ch, pose); order = draw_orders(ch)[pose.get('drawOrder', 'default')]
    out = []
    for n in order:
        if n in pose.get('hide', []) or n not in W: continue
        var = pose['variants'].get(n, DEFAULT_VAR.get(n)) if n in VARIANTS else None
        m = W[n]
        out.append(f'<g transform="matrix({m[0,0]:.5f} {m[1,0]:.5f} {m[0,1]:.5f} {m[1,1]:.5f} {m[0,2]:.3f} {m[1,2]:.3f})">{frag(ch, n, var)}</g>')
    return ''.join(out)
