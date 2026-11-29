import os, math, random
import render
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'backgrounds'); os.makedirs(OUT + '/svg', exist_ok=True)
W, H = 1920, 1080

def cloud(cx, cy, s):
    bumps = [(-60, 8, 38), (-22, -18, 48), (24, -28, 54), (66, -4, 40), (90, 16, 28), (-88, 22, 26)]
    shp = ''.join(f'<circle cx="{cx+dx*s:.1f}" cy="{cy+dy*s:.1f}" r="{r*s:.1f}"/>' for dx, dy, r in bumps)
    base = f'<rect x="{cx-96*s:.1f}" y="{cy+4*s:.1f}" width="{192*s:.1f}" height="{44*s:.1f}" rx="{22*s:.1f}"/>'
    return (f'<g fill="#DCEFFC" transform="translate(0 {7*s:.1f})">{shp}{base}</g>'
            f'<g fill="#FFFFFF">{shp}{base}</g>'
            f'<ellipse cx="{cx-20*s:.1f}" cy="{cy-30*s:.1f}" rx="{22*s:.1f}" ry="{9*s:.1f}" fill="#FFFFFF" opacity=".9"/>')

def layers():
    L = {}
    L['sky'] = ('<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7CC8FF"/>'
                '<stop offset=".6" stop-color="#B9E3FF"/><stop offset="1" stop-color="#E4F5FF"/></linearGradient></defs>'
                f'<rect x="0" y="0" width="{W}" height="{H}" fill="url(#sky)"/>')
    sun = ('<defs><radialGradient id="glow"><stop offset=".45" stop-color="#FFF3A6" stop-opacity=".9"/>'
           '<stop offset="1" stop-color="#FFF3A6" stop-opacity="0"/></radialGradient>'
           '<radialGradient id="sunf" cx=".4" cy=".35"><stop offset="0" stop-color="#FFF6B0"/><stop offset="1" stop-color="#FFD23F"/></radialGradient></defs>'
           '<circle cx="1640" cy="190" r="170" fill="url(#glow)"/>')
    for i in range(12):
        a = i * 30
        sun += f'<rect x="1632" y="40" width="16" height="44" rx="8" fill="#FFE27A" transform="rotate({a} 1640 190)"/>'
    sun += '<circle cx="1640" cy="190" r="92" fill="url(#sunf)" stroke="#FFC22E" stroke-width="8"/>'
    L['sun'] = sun
    L['clouds'] = cloud(330, 170, 1.15) + cloud(900, 120, 0.8) + cloud(1290, 300, 0.95) + cloud(600, 360, 0.6) + cloud(1820, 420, 0.7)
    # far hills: shapes run all the way to the bottom edge -> no gaps / white strips
    L['hills_far'] = (f'<path d="M -12 646 C 240 520 460 520 700 610 C 900 680 1080 560 1300 540 C 1520 520 1720 600 {W+12} 556 L {W+12} {H+12} L -12 {H+12} Z" '
                      'fill="#B6E58A" stroke="#93CF6A" stroke-width="6"/>'
                      '<ellipse cx="460" cy="575" rx="90" ry="14" fill="#C9EEA2" opacity=".9"/><ellipse cx="1380" cy="555" rx="110" ry="14" fill="#C9EEA2" opacity=".9"/>')
    L['hills_near'] = (f'<path d="M -12 724 C 300 640 560 660 860 720 C 1140 776 1400 660 1700 660 C 1800 660 1880 680 {W+12} 702 L {W+12} {H+12} L -12 {H+12} Z" '
                       'fill="#97D96A" stroke="#76C14D" stroke-width="6"/>')
    random.seed(7)
    g = (f'<defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86D35C"/><stop offset="1" stop-color="#6CC04A"/></linearGradient></defs>'
         f'<path d="M -12 800 C 400 770 800 790 1200 780 C 1500 772 1750 790 {W+12} 785 L {W+12} {H+12} L -12 {H+12} Z" fill="url(#gr)" stroke="#5FAE3E" stroke-width="6"/>')
    for i in range(60):
        x = random.uniform(10, W - 10); y = random.uniform(820, H - 10); s = random.uniform(.7, 1.3)
        g += f'<path d="M {x-8*s:.1f} {y:.1f} Q {x-6*s:.1f} {y-14*s:.1f} {x-2*s:.1f} {y-18*s:.1f} Q {x:.1f} {y-8*s:.1f} {x+1*s:.1f} {y:.1f} Q {x+4*s:.1f} {y-12*s:.1f} {x+9*s:.1f} {y-15*s:.1f} Q {x+7*s:.1f} {y-6*s:.1f} {x+8*s:.1f} {y:.1f} Z" fill="#5DB43C" opacity=".8"/>'
    cols = ['#FF8FB3', '#FFD54D', '#FFFFFF', '#B79CFF', '#FF9E6B']
    for i in range(26):
        x = random.uniform(20, W - 20); y = random.uniform(830, H - 30); c = random.choice(cols); s = random.uniform(.8, 1.2)
        g += f'<path d="M {x:.1f} {y:.1f} l 0 {14*s:.1f}" stroke="#4E9E31" stroke-width="3" stroke-linecap="round"/>'
        for k in range(5):
            a = k * 72
            g += f'<circle cx="{x:.1f}" cy="{y-7*s:.1f}" r="{5*s:.1f}" fill="{c}" stroke="#E27D9C" stroke-width="1.2" transform="rotate({a} {x:.1f} {y:.1f})"/>'
        g += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{4*s:.1f}" fill="#FFC93C"/>'
    L['grass'] = g
    return L

if __name__ == '__main__':
    from PIL import Image
    L = layers(); full = Image.new('RGBA', (W, H))
    for name in ['sky', 'sun', 'clouds', 'hills_far', 'hills_near', 'grass']:
        svg = render.svg_doc(L[name], (0, 0, W, H), W, H)
        open(f'{OUT}/svg/{name}.svg', 'w').write(svg)
        im = render.png(svg); im.save(f'{OUT}/{name}.png'); full.alpha_composite(im)
    full.convert('RGB').save(f'{OUT}/background_full_preview.png')
    print('ok')
