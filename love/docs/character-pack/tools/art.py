"""Part art for the cute cutout characters. Every part is drawn in its own local
coordinates with the PIVOT at (0,0). Limbs hang DOWN (+y) at angle 0.
1 unit = 1 px at 1x (PNGs are exported at 2x)."""

W = 4.6  # outline width (thick, soft)

# ---------- shared skeleton (same for all three characters -> shared poses) ----------
SK = dict(
    neck=(0, -54),          # head pivot, in torso space
    shoulder=27, shoulder_y=-45,
    hip=15, hip_y=4,
    up_arm=27, lo_arm=24, arm_w=18, lo_arm_w=18, hand_c=8,
    up_leg=22, lo_leg=20, leg_w=22, lo_leg_w=22,
)

PAL = {
 'bunny': dict(fill='#FFFFFF', light='#FFFFFF', dark='#E9E1F6', line='#8C79C9',
               inner='#FFB3CB', belly='#FFE3EE', accent='#FF6FA3', accent_line='#D9467F',
               nose='#FF86AC', cheek='#FF8FB3', eye='#2B2350', eye2='#5E4CA8', mouth='#7A2846',
               tongue='#FF7E9C', pad='#FFC2D6'),
 'bear':  dict(fill='#E5A869', light='#F6CB93', dark='#C98A4B', line='#7A4A22',
               inner='#F7B9A1', belly='#FCE8CB', accent='#5FD3B5', accent_line='#2E9C80',
               nose='#4A2C1A', cheek='#FF8C7A', eye='#2E1C14', eye2='#6B4430', mouth='#6E2630',
               tongue='#FF7E8C', pad='#FCE8CB'),
 'me':    dict(fill='#FFD9B8', light='#FFE9D6', dark='#F4BE96', line='#A86A4A',
               hair='#7A4A2A', hair_light='#9C6440', hair_line='#47291A',
               shirt='#5BB2FF', shirt_light='#93D0FF', shirt_dark='#3B92E8', shirt_line='#2A62B4',
               pants='#4A68BE', pants_light='#6585D6', pants_dark='#36509A', pants_line='#263B78',
               shoe='#FF6F9A', shoe_light='#FF9BBA', shoe_line='#B53B64', star='#FFD54D', star_line='#D99A1E',
               cheek='#FF8FA0', eye='#3A2216', eye2='#8A5530', mouth='#7A2A36', tongue='#FF7E92',
               nose='#F0A07E'),
}

def grad(gid, light, base, dark, cx=.38, cy=.32):
    return (f'<radialGradient id="{gid}" cx="{cx}" cy="{cy}" r=".78">'
            f'<stop offset="0" stop-color="{light}"/><stop offset=".62" stop-color="{base}"/>'
            f'<stop offset="1" stop-color="{dark}"/></radialGradient>')

def cheek_grad(gid, col):
    return (f'<radialGradient id="{gid}"><stop offset="0" stop-color="{col}" stop-opacity=".85"/>'
            f'<stop offset=".55" stop-color="{col}" stop-opacity=".55"/>'
            f'<stop offset="1" stop-color="{col}" stop-opacity="0"/></radialGradient>')

def S(fill, line, w=W):
    return f'fill="{fill}" stroke="{line}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"'

class Part:
    def __init__(self, uid):
        self.uid = uid; self.defs = []; self.body = []
    def g(self, name, light, base, dark, **k):
        gid = f'{self.uid}_{name}'; self.defs.append(grad(gid, light, base, dark, **k)); return f'url(#{gid})'
    def cg(self, name, col):
        gid = f'{self.uid}_{name}'; self.defs.append(cheek_grad(gid, col)); return f'url(#{gid})'
    def add(self, s): self.body.append(s)
    def svg(self):
        return (f'<defs>{"".join(self.defs)}</defs>' if self.defs else '') + ''.join(self.body)

# ---------------- generic shapes ----------------
def capsule(p, L, w, fill, line, open_top=False, extra=''):
    r = w / 2
    path = f'M {-r} 0 L {-r} {L} A {r} {r} 0 0 0 {r} {L} L {r} 0 A {r} {r} 0 0 0 {-r} 0 Z'
    if not open_top:
        p.add(f'<path d="{path}" {S(fill, line)}/>' + extra)
    else:  # seamless joint: fill whole capsule, but stroke only sides + bottom
        p.add(f'<path d="{path}" fill="{fill}"/>' + extra)
        y0 = 4.6
        p.add(f'<path d="M {-r} {y0} L {-r} {L} A {r} {r} 0 0 0 {r} {L} L {r} {y0}" fill="none" '
              f'stroke="{line}" stroke-width="{W}" stroke-linecap="round"/>')

def shine(p, x, y, rx, ry, op=.55, rot=-25):
    p.add(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="#FFFFFF" opacity="{op}" transform="rotate({rot} {x} {y})"/>')

def big_eye(p, cx, cy, rx, ry, c, c2, gid):
    gr = p.g(gid, c2, c, c, cx=.5, cy=.85)
    p.add(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{gr}"/>')
    p.add(f'<circle cx="{cx+rx*.32:.2f}" cy="{cy-ry*.38:.2f}" r="{rx*.42:.2f}" fill="#FFFFFF"/>')
    p.add(f'<circle cx="{cx-rx*.36:.2f}" cy="{cy+ry*.36:.2f}" r="{rx*.2:.2f}" fill="#FFFFFF" opacity=".9"/>')

# ---------------- eyes / mouth (shared look, per-char colours) ----------------
def eyes(ch, state, uid, spread=17, rx=9.2, ry=11.6):
    P = PAL[ch]; p = Part(uid)
    for s in (-1, 1):
        x = s * spread
        if state == 'open':
            big_eye(p, x, 0, rx, ry, P['eye'], P['eye2'], f'e{s}')
        elif state == 'blink':
            p.add(f'<path d="M {x-rx} -1 Q {x} {ry*.75} {x+rx} -1" fill="none" stroke="{P["eye"]}" stroke-width="4" stroke-linecap="round"/>')
        elif state == 'happy':
            p.add(f'<path d="M {x-rx} 4 Q {x} {-ry*.8} {x+rx} 4" fill="none" stroke="{P["eye"]}" stroke-width="4.2" stroke-linecap="round"/>')
    if ch == 'bunny' and state == 'open':  # tiny lashes
        for s in (-1, 1):
            x = s * spread
            p.add(f'<path d="M {x+s*rx*.75} {-ry*.6} l {s*4} -3.2" stroke="{P["eye"]}" stroke-width="2.4" stroke-linecap="round"/>')
    return p

def mouth(ch, state, uid):
    P = PAL[ch]; p = Part(uid); m, t = P['mouth'], P['tongue']
    if state == 'closed':
        if ch == 'bunny':
            p.add(f'<path d="M -8 -2 Q -4 4 0 -0.5 Q 4 4 8 -2" fill="none" stroke="{m}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
        else:
            p.add(f'<path d="M -7 -1.5 Q 0 5.5 7 -1.5" fill="none" stroke="{m}" stroke-width="3.2" stroke-linecap="round"/>')
    elif state == 'open':
        p.add(f'<path d="M -8 -3 Q 0 -5 8 -3 Q 8 9 0 10.5 Q -8 9 -8 -3 Z" fill="{m}" stroke="{m}" stroke-width="1.5" stroke-linejoin="round"/>')
        p.add(f'<ellipse cx="0" cy="6.5" rx="5" ry="3.4" fill="{t}"/>')
        if ch == 'bunny': p.add('<rect x="-3.6" y="-3.6" width="7.2" height="4.4" rx="1.2" fill="#FFFFFF"/>')
    elif state == 'smile':
        p.add(f'<path d="M -12 -3.5 Q 0 -1.5 12 -3.5 Q 10 12 0 12.5 Q -10 12 -12 -3.5 Z" fill="{m}" stroke="{m}" stroke-width="1.5" stroke-linejoin="round"/>')
        p.add(f'<ellipse cx="0" cy="8" rx="6.5" ry="3.8" fill="{t}"/>')
        if ch == 'bunny': p.add('<path d="M -4.4 -2.6 L 4.4 -2.6 L 4.1 2.2 Q 0 3 -4.1 2.2 Z" fill="#FFFFFF"/><path d="M 0 -2.4 L 0 2.4" stroke="#E6DDF2" stroke-width="1"/>')
        else: p.add('<path d="M -8 -2.8 Q 0 -1.4 8 -2.8 L 7 0.6 Q 0 1.8 -7 0.6 Z" fill="#FFFFFF"/>')
    elif state == 'O':
        p.add(f'<ellipse cx="0" cy="3" rx="5.4" ry="6.8" fill="{m}" stroke="{m}" stroke-width="1.2"/>')
        p.add(f'<ellipse cx="0" cy="6.4" rx="3.4" ry="2.2" fill="{t}"/>')
    return p

# ---------------- heads ----------------
HEAD_PATH = 'M -45 -40 C -45 -67 -25 -82 0 -82 C 25 -82 45 -67 45 -40 C 45 -13 27 -1 0 -1 C -27 -1 -45 -13 -45 -40 Z'

def cheeks(p, P, x, y, rx=9.5, ry=6.4):
    c = p.cg('ck', P['cheek'])
    for s in (-1, 1):
        p.add(f'<ellipse cx="{s*x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}"/>')

def head(ch, view, uid):
    P = PAL[ch]; p = Part(uid)
    if ch in ('bunny', 'bear'):
        f = p.g('h', P['light'], P['fill'], P['dark'])
        if view == 'front':
            if ch == 'bunny':  # fluffy fur tuft on top
                p.add(f'<path d="M -10 -78 Q -9 -91 -1 -86 Q 3 -95 9 -85 Q 16 -88 12 -77 Z" {S(P["fill"], P["line"])}/>')
            p.add(f'<path d="{HEAD_PATH}" {S(f, P["line"])}/>')
            shine(p, -22, -63, 11, 6, .7)
            if ch == 'bear':
                p.add(f'<ellipse cx="0" cy="-22" rx="18" ry="13" {S(P["belly"], P["line"], 3)}/>')
                p.add(f'<path d="M -6.5 -28.5 Q 0 -33 6.5 -28.5 Q 6 -23 0 -21.5 Q -6 -23 -6.5 -28.5 Z" fill="{P["nose"]}"/>')
                p.add('<ellipse cx="-2" cy="-29" rx="2.4" ry="1.3" fill="#FFFFFF" opacity=".8"/>')
                cheeks(p, P, 31, -27)
            else:
                cheeks(p, P, 29, -25)
                p.add(f'<path d="M -4.5 -29 Q 0 -31.5 4.5 -29 Q 3.5 -24.5 0 -23.5 Q -3.5 -24.5 -4.5 -29 Z" fill="{P["nose"]}"/>')
                p.add('<ellipse cx="-1.4" cy="-28.6" rx="1.6" ry="0.9" fill="#FFFFFF" opacity=".85"/>')
                # whisker dots
                for s in (-1, 1):
                    for dx, dy in ((14, -21), (18, -18)):
                        p.add(f'<circle cx="{s*dx}" cy="{dy}" r="1.1" fill="{P["line"]}" opacity=".55"/>')
        elif view == 'back':
            if ch == 'bunny':
                p.add(f'<path d="M -10 -78 Q -9 -91 -1 -86 Q 3 -95 9 -85 Q 16 -88 12 -77 Z" {S(P["fill"], P["line"])}/>')
            p.add(f'<path d="{HEAD_PATH}" {S(f, P["line"])}/>')
            shine(p, 20, -63, 11, 6, .6, 25)
            p.add(f'<path d="M -16 -10 Q 0 -4 16 -10" fill="none" stroke="{P["dark"]}" stroke-width="3" stroke-linecap="round" opacity=".8"/>')
        else:  # side, facing screen-right
            if ch == 'bunny':
                p.add(f'<path d="M -12 -77 Q -13 -90 -4 -86 Q -1 -95 6 -85 Q 12 -87 9 -76 Z" {S(P["fill"], P["line"])}/>')
                p.add(f'<path d="M -36 -42 C -36 -68 -18 -82 4 -82 C 28 -82 42 -64 44 -44 C 46 -32 44 -20 34 -10 C 26 -3 14 -1 2 -1 C -22 -1 -36 -18 -36 -42 Z" {S(f, P["line"])}/>')
                p.add(f'<path d="M 40.5 -33 Q 45 -33 45.5 -29 Q 43 -26 40 -27.5 Z" fill="{P["nose"]}"/>')
                c = p.cg('ck', P['cheek']); p.add(f'<ellipse cx="22" cy="-24" rx="9" ry="6" fill="{c}"/>')
                big_eye(p, 20, -42, 8, 11.4, P['eye'], P['eye2'], 'se')
                p.add(f'<path d="M 33 -18 Q 36 -14 40 -17" fill="none" stroke="{P["mouth"]}" stroke-width="2.6" stroke-linecap="round"/>')
            else:
                p.add(f'<path d="M -40 -40 C -40 -67 -22 -82 2 -82 C 24 -82 38 -70 41 -52 C 44 -46 52 -44 56 -38 C 60 -31 57 -21 48 -18 C 42 -16 38 -16 34 -12 C 26 -4 14 -1 0 -1 C -24 -1 -40 -16 -40 -40 Z" {S(f, P["line"])}/>')
                p.add(f'<path d="M 36 -40 C 44 -44 54 -40 56 -32 C 57 -24 50 -19 42 -18 C 36 -18 32 -24 33 -30 Z" fill="{P["belly"]}"/>')
                p.add(f'<ellipse cx="54.5" cy="-35" rx="4.8" ry="4.2" fill="{P["nose"]}"/>')
                c = p.cg('ck', P['cheek']); p.add(f'<ellipse cx="20" cy="-24" rx="9" ry="6" fill="{c}"/>')
                big_eye(p, 22, -46, 8, 11, P['eye'], P['eye2'], 'se')
                p.add(f'<path d="M 42 -22 Q 46 -19 50 -21" fill="none" stroke="{P["mouth"]}" stroke-width="2.6" stroke-linecap="round"/>')
            shine(p, -14, -64, 10, 5.5, .7)
        return p
    # ---- ME (cartoon boy) ----
    skin = p.g('h', P['light'], P['fill'], P['dark'])
    hair = p.g('hr', P['hair_light'], P['hair'], P['hair'])
    if view == 'front':
        for s in (-1, 1):
            p.add(f'<ellipse cx="{s*42}" cy="-36" rx="8" ry="10" {S(P["fill"], P["line"])}/>')
            p.add(f'<ellipse cx="{s*42}" cy="-36" rx="3.5" ry="5" fill="{P["dark"]}"/>')
        p.add(f'<path d="M -42 -40 C -42 -66 -23 -80 0 -80 C 23 -80 42 -66 42 -40 C 42 -14 25 -1 0 -1 C -25 -1 -42 -14 -42 -40 Z" {S(skin, P["line"])}/>')
        p.add(f'<path d="M -44.5 -36 C -49 -66 -26 -86 0 -86 C 26 -86 49 -66 44.5 -36 C 41 -46 37 -52 31 -55 C 27 -50 19 -49 13 -56 C 7 -49 -4 -49 -9 -57 C -15 -50 -26 -50 -31 -55 C -37 -52 -41 -46 -44.5 -36 Z" {S(hair, P["hair_line"])}/>')
        shine(p, -18, -73, 10, 4.5, .35, -15)
        for s in (-1, 1):
            p.add(f'<path d="M {s*24} -53.5 Q {s*17} -57 {s*10} -54" fill="none" stroke="{P["hair_line"]}" stroke-width="2.6" stroke-linecap="round"/>')
        cheeks(p, P, 27, -23)
        p.add(f'<path d="M -2.5 -28 Q 0 -25 2.5 -28" fill="none" stroke="{P["nose"]}" stroke-width="2.6" stroke-linecap="round"/>')
    elif view == 'back':
        for s in (-1, 1):
            p.add(f'<ellipse cx="{s*42}" cy="-34" rx="8" ry="10" {S(P["fill"], P["line"])}/>')
        p.add(f'<path d="M -42 -40 C -42 -66 -23 -80 0 -80 C 23 -80 42 -66 42 -40 C 42 -14 25 -1 0 -1 C -25 -1 -42 -14 -42 -40 Z" {S(skin, P["line"])}/>')
        p.add(f'<path d="M -44.5 -34 C -49 -66 -26 -86 0 -86 C 26 -86 49 -66 44.5 -34 C 42 -22 34 -12 24 -9 Q 12 -14 0 -9 Q -12 -14 -24 -9 C -34 -12 -42 -22 -44.5 -34 Z" {S(hair, P["hair_line"])}/>')
        p.add(f'<path d="M -2 -60 q 5 6 0 12 M 10 -40 q 4 5 1 10 M -14 -42 q 4 5 1 10" fill="none" stroke="{P["hair_line"]}" stroke-width="2" stroke-linecap="round" opacity=".6"/>')
        shine(p, 18, -73, 10, 4.5, .3, 15)
    else:
        p.add(f'<path d="M -38 -40 C -38 -66 -20 -80 2 -80 C 26 -80 41 -64 41 -44 C 41 -40 46 -36 45 -32 C 44 -28 40 -28 40 -26 C 39 -12 24 -1 2 -1 C -22 -1 -38 -16 -38 -40 Z" {S(skin, P["line"])}/>')
        p.add(f'<path d="M -41 -34 C -46 -66 -22 -86 4 -86 C 28 -86 46 -70 42 -50 C 36 -56 28 -58 22 -55 C 16 -60 8 -58 4 -56 C -2 -52 -6 -46 -10 -40 C -14 -30 -22 -22 -30 -18 C -36 -22 -40 -27 -41 -34 Z" {S(hair, P["hair_line"])}/>')
        p.add(f'<ellipse cx="-12" cy="-34" rx="7.5" ry="9.5" {S(P["fill"], P["line"])}/>')
        p.add(f'<ellipse cx="-12" cy="-34" rx="3.2" ry="4.6" fill="{P["dark"]}"/>')
        c = p.cg('ck', P['cheek']); p.add(f'<ellipse cx="22" cy="-21" rx="9" ry="6" fill="{c}"/>')
        big_eye(p, 22, -39, 8, 11, P['eye'], P['eye2'], 'se')
        p.add(f'<path d="M 26 -53 Q 20 -56 14 -53" fill="none" stroke="{P["hair_line"]}" stroke-width="2.6" stroke-linecap="round"/>')
        p.add(f'<path d="M 30 -14 Q 34 -10 38 -14" fill="none" stroke="{P["mouth"]}" stroke-width="2.6" stroke-linecap="round"/>')
        shine(p, -6, -73, 10, 4.5, .35, -15)
    return p

# ---------------- ears / tuft / tail ----------------
def ear(ch, side, view, uid):
    P = PAL[ch]; p = Part(uid)
    f = p.g('e', P['light'], P['fill'], P['dark'])
    if ch == 'bunny':
        p.add(f'<path d="M -13 6 C -18 -24 -15 -56 0 -64 C 15 -56 18 -24 13 6 Z" {S(f, P["line"])}/>')
        if view == 'front':
            p.add(f'<path d="M -6.5 0 C -9 -22 -8 -44 0 -52 C 8 -44 9 -22 6.5 0 Z" fill="{P["inner"]}"/>')
            p.add('<ellipse cx="-2.5" cy="-38" rx="2" ry="7" fill="#FFFFFF" opacity=".55"/>')
    else:  # bear round ear
        p.add(f'<circle cx="0" cy="-9" r="14" {S(f, P["line"])}/>')
        if view == 'front':
            p.add(f'<circle cx="0" cy="-8" r="7.5" fill="{P["inner"]}"/>')
    return p

def tuft(ch, uid):
    P = PAL[ch]; p = Part(uid)
    hair = p.g('t', P['hair_light'], P['hair'], P['hair'])
    p.add(f'<path d="M -9 4 C -12 -8 -6 -20 4 -22 C 12 -23 16 -16 11 -11 C 8 -8 3 -11 5 -14 C 0 -12 -1 -4 9 4 Z" {S(hair, P["hair_line"])}/>')
    return p

def tail(ch, uid):
    P = PAL[ch]; p = Part(uid)
    if ch == 'bunny':
        f = p.g('t', '#FFFFFF', '#FFFFFF', P['dark'])
        p.add(f'<path d="M 0 -13 Q 7 -16 10 -9 Q 16 -6 12 2 Q 14 10 5 11 Q 0 16 -5 11 Q -14 10 -12 2 Q -16 -6 -10 -9 Q -7 -16 0 -13 Z" {S(f, P["line"])}/>')
    else:
        f = p.g('t', P['light'], P['fill'], P['dark'])
        p.add(f'<circle cx="0" cy="0" r="9" {S(f, P["line"])}/>')
    return p

# ---------------- torso ----------------
TORSO = 'M -23 -57 C -34 -52 -37 -24 -34 -4 C -32 10 -17 13 0 13 C 17 13 32 10 34 -4 C 37 -24 34 -52 23 -57 C 13 -61 -13 -61 -23 -57 Z'
def torso(ch, view, uid):
    P = PAL[ch]; p = Part(uid)
    if ch in ('bunny', 'bear'):
        f = p.g('b', P['light'], P['fill'], P['dark'])
        p.add(f'<path d="{TORSO}" {S(f, P["line"])}/>')
        if view == 'front':
            p.add(f'<ellipse cx="0" cy="-16" rx="19" ry="22" fill="{P["belly"]}"/>')
            shine(p, -16, -40, 6, 10, .5, 20)
            if ch == 'bunny':  # bow tie
                p.add(f'<path d="M 0 -50 L -15 -58 Q -19 -50 -15 -42 Z M 0 -50 L 15 -58 Q 19 -50 15 -42 Z" {S(P["accent"], P["accent_line"], 3)}/>')
                p.add(f'<circle cx="0" cy="-50" r="5" {S(P["accent"], P["accent_line"], 3)}/>')
                p.add('<circle cx="-10" cy="-52" r="1.6" fill="#FFFFFF" opacity=".8"/><circle cx="10" cy="-52" r="1.6" fill="#FFFFFF" opacity=".8"/>')
            else:  # mint bandana
                p.add(f'<path d="M -24 -56 Q 0 -46 24 -56 L 20 -48 Q 0 -30 -20 -48 Z" {S(P["accent"], P["accent_line"], 3)}/>')
                p.add('<circle cx="-6" cy="-46" r="2" fill="#FFFFFF" opacity=".8"/><circle cx="7" cy="-44" r="2" fill="#FFFFFF" opacity=".8"/><circle cx="0" cy="-38" r="1.8" fill="#FFFFFF" opacity=".8"/>')
        elif view == 'side':
            p.add(f'<ellipse cx="14" cy="-16" rx="13" ry="21" fill="{P["belly"]}"/>')
        else:
            shine(p, 14, -40, 6, 10, .4, -20)
        return p
    # ME: t-shirt + shorts
    f = p.g('b', P['shirt_light'], P['shirt'], P['shirt_dark'])
    pf = p.g('p', P['pants_light'], P['pants'], P['pants_dark'])
    p.add(f'<path d="M -29 -6 L 29 -6 L 30 8 C 18 15 -18 15 -30 8 Z" {S(pf, P["pants_line"])}/>')
    p.add(f'<path d="M -24 -57 C -33 -53 -35 -30 -33 -6 Q 0 0 33 -6 C 35 -30 33 -53 24 -57 C 13 -61 -13 -61 -24 -57 Z" {S(f, P["shirt_line"])}/>')
    if view == 'front':
        p.add(f'<path d="M -9 -58 Q 0 -50 9 -58" fill="none" stroke="{P["shirt_line"]}" stroke-width="3" stroke-linecap="round"/>')
        # star badge
        import math
        pts = []
        for i in range(10):
            r = 11 if i % 2 == 0 else 5
            a = -math.pi / 2 + i * math.pi / 5
            pts.append(f'{r*math.cos(a):.2f},{-27 + r*math.sin(a):.2f}')
        p.add(f'<polygon points="{" ".join(pts)}" {S(P["star"], P["star_line"], 2.6)}/>')
        shine(p, -18, -42, 5, 9, .45, 20)
    elif view == 'back':
        shine(p, 16, -42, 5, 9, .35, -20)
    return p

# ---------------- limbs ----------------
def upper_arm(ch, uid):
    P = PAL[ch]; p = Part(uid)
    if ch == 'me':
        f = p.g('a', P['shirt_light'], P['shirt'], P['shirt_dark'])
        capsule(p, SK['up_arm'] - 6, SK['arm_w'] + 1, P['fill'], P['line'])  # skin under sleeve
        p.add(f'<path d="M -11 0 A 11 11 0 0 1 11 0 L 12.5 15 Q 0 19 -12.5 15 Z" {S(f, P["shirt_line"])}/>')
        return p
    f = p.g('a', P['light'], P['fill'], P['dark'])
    capsule(p, SK['up_arm'], SK['arm_w'], f, P['line'])
    return p

def lower_arm(ch, uid):
    P = PAL[ch]; p = Part(uid)
    f = p.g('a', P['light'], P['fill'], P['dark'])
    capsule(p, SK['lo_arm'], SK['lo_arm_w'], f, P['line'], open_top=True)
    return p

def hand(ch, side, state, uid):
    """side: 'L' = screen-left. thumb points toward the body (inside)."""
    P = PAL[ch]; p = Part(uid); s = 1 if side == 'L' else -1  # +x = toward body for left hand
    f = p.g('hd', P['light'], P['fill'], P['dark'])
    c = SK['hand_c']
    if state == 'rest':
        p.add(f'<ellipse cx="{s*5.5}" cy="{c+1}" rx="4.6" ry="6" transform="rotate({s*-30} {s*5.5} {c+1})" {S(f, P["line"], 3.6)}/>')
        p.add(f'<circle cx="0" cy="{c+2}" r="11.2" {S(f, P["line"])}/>')
        if ch == 'me':
            p.add(f'<path d="M {-s*3} {c+9} q 3 3 6 0" fill="none" stroke="{P["line"]}" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>')
        else:
            pad = P['pad'] if ch == 'bunny' else P['belly']
            p.add(f'<ellipse cx="0" cy="{c+6}" rx="4" ry="2.4" fill="{pad}" opacity=".9"/>')
    else:  # open palm / paw facing the viewer
        if ch == 'me':
            for a in (-36, -12, 12, 34):
                p.add(f'<ellipse cx="0" cy="{c+13}" rx="3.6" ry="7.5" transform="rotate({a} 0 {c+2})" {S(f, P["line"], 3.4)}/>')
            p.add(f'<ellipse cx="{s*11}" cy="{c+3}" rx="3.6" ry="6.5" transform="rotate({s*-58} {s*11} {c+3})" {S(f, P["line"], 3.4)}/>')
            p.add(f'<circle cx="0" cy="{c+2}" r="10.5" fill="{f}"/>')
            p.add(f'<path d="M -10.5 {c+2} A 10.5 10.5 0 0 0 10.5 {c+2}" fill="none" stroke="{P["line"]}" stroke-width="{W}" stroke-linecap="round" opacity="0"/>')
            p.add(f'<path d="M -9.6 {c-2} A 10.5 10.5 0 0 1 9.6 {c-2}" fill="none" stroke="{P["line"]}" stroke-width="{W}" stroke-linecap="round"/>')
        else:
            p.add(f'<circle cx="0" cy="{c+4}" r="13" {S(f, P["line"])}/>')
            pad = P['pad'] if ch == 'bunny' else P['belly']
            p.add(f'<ellipse cx="0" cy="{c+7}" rx="6" ry="4.6" fill="{pad}"/>')
            for dx in (-6.5, 0, 6.5):
                p.add(f'<circle cx="{dx}" cy="{c-1.5 if dx==0 else c}" r="2.4" fill="{pad}"/>')
    return p

def upper_leg(ch, uid):
    P = PAL[ch]; p = Part(uid)
    if ch == 'me':
        f = p.g('l', P['pants_light'], P['pants'], P['pants_dark'])
        capsule(p, SK['up_leg'], SK['leg_w'], f, P['pants_line'])
    else:
        f = p.g('l', P['light'], P['fill'], P['dark'])
        capsule(p, SK['up_leg'], SK['leg_w'], f, P['line'])
    return p

def lower_leg(ch, uid):
    P = PAL[ch]; p = Part(uid)
    if ch == 'me':
        f = p.g('l', P['pants_light'], P['pants'], P['pants_dark'])
        capsule(p, SK['lo_leg'] - 6, SK['lo_leg_w'], f, P['pants_line'], open_top=True)
        sk = p.g('s', P['light'], P['fill'], P['dark'])
        p.add(f'<rect x="-6.5" y="{SK["lo_leg"]-8}" width="13" height="10" rx="4" {S(sk, P["line"], 3.4)}/>')
        p.add(f'<path d="M -11.5 {SK["lo_leg"]-10} Q 0 {SK["lo_leg"]-6} 11.5 {SK["lo_leg"]-10} L 11.6 {SK["lo_leg"]-5} Q 0 {SK["lo_leg"]-1} -11.6 {SK["lo_leg"]-5} Z" {S(P["pants_light"], P["pants_line"], 3.4)}/>')
    else:
        f = p.g('l', P['light'], P['fill'], P['dark'])
        capsule(p, SK['lo_leg'], SK['lo_leg_w'], f, P['line'], open_top=True)
    return p

def foot(ch, side, uid):
    P = PAL[ch]; p = Part(uid); s = -1 if side == 'L' else 1  # toes point outward
    if ch == 'me':
        f = p.g('f', P['shoe_light'], P['shoe'], P['shoe'])
        p.add(f'<path d="M {s*-12} 2 C {s*-14} 14 {s*-6} 17 {s*6} 17 C {s*20} 17 {s*24} 11 {s*20} 5 C {s*16} -1 {s*4} -4 {s*-12} 2 Z" {S(f, P["shoe_line"])}/>')
        p.add(f'<path d="M {s*-12.5} 12 C {s*-6} 17.5 {s*14} 18 {s*22} 11" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>')
        p.add(f'<circle cx="{s*4}" cy="4.5" r="1.8" fill="#FFFFFF"/><circle cx="{s*9}" cy="5.5" r="1.8" fill="#FFFFFF"/>')
        shine(p, s*10, 8, 4, 2, .5, 0)
    else:
        f = p.g('f', P['light'], P['fill'], P['dark'])
        if ch == 'bunny':
            p.add(f'<path d="M {s*-12} 2 C {s*-15} 14 {s*-6} 17 {s*7} 17 C {s*22} 17 {s*25} 11 {s*21} 5 C {s*16} -1 {s*4} -4 {s*-12} 2 Z" {S(f, P["line"])}/>')
            for dx in (3, 9, 15):
                p.add(f'<ellipse cx="{s*dx}" cy="12.5" rx="2.6" ry="2" fill="{P["pad"]}"/>')
        else:
            p.add(f'<path d="M {s*-13} 3 C {s*-15} 14 {s*-6} 17 {s*6} 17 C {s*20} 17 {s*22} 10 {s*18} 4 C {s*13} -2 {s*0} -4 {s*-13} 3 Z" {S(f, P["line"])}/>')
            p.add(f'<ellipse cx="{s*6}" cy="11" rx="7" ry="3.6" fill="{P["pad"]}"/>')
    return p
