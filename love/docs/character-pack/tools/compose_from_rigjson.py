"""Reference implementation that uses ONLY rig.json + the PNG parts (what a game engine does).
Usage: python compose_from_rigjson.py <character> <pose> out.png"""
import json, math, sys, os
import numpy as np
from PIL import Image

def mat(tx=0, ty=0, rot=0, sx=1, sy=1):
    r = math.radians(rot); c, s = math.cos(r), math.sin(r)
    return np.array([[c * sx, -s * sy, tx], [s * sx, c * sy, ty], [0, 0, 1.]])

def compose(cdir, pose_name, canvas=(600, 760), origin=(300, 560)):
    rig = json.load(open(os.path.join(cdir, 'rig.json')))
    k = rig['pngScale']; pose = rig['poses'][pose_name]; parts = {p['name']: p for p in rig['parts']}
    r = pose['root']
    root = np.array([[1, 0, origin[0]], [0, 1, origin[1]], [0, 0, 1.]]) @ mat(r['x'] * k, r['y'] * k, r['rot'], r['sx'], r['sy'])
    noscale, world, own = {'root': root}, {}, {'root': (1, 1)}
    def get(n):
        if n in world: return
        p = parts[n]; par = p['parent']
        if par != 'root': get(par)
        off = pose.get('offsets', {}).get(n, p['offset'])
        ps = own[par]
        W = noscale[par] @ mat(off[0] * ps[0] * k, off[1] * ps[1] * k, pose['angles'].get(n, 0))
        noscale[n] = W; s = tuple(pose['scale'].get(n, [1, 1])); own[n] = s
        world[n] = W @ mat(sx=s[0], sy=s[1])
    for n in parts: get(n)
    out = Image.new('RGBA', canvas, (0, 0, 0, 0))
    for n in rig['drawOrders'][pose.get('drawOrder', 'default')]:
        if n not in parts or n in pose.get('hide', []): continue
        p = parts[n]
        info = p['variants'][pose['variants'].get(n, p['default'])] if 'variants' in p else p
        img = Image.open(os.path.join(cdir, info['png'])).convert('RGBA')
        M = world[n] @ np.array([[1, 0, -info['pivot'][0]], [0, 1, -info['pivot'][1]], [0, 0, 1.]])
        inv = np.linalg.inv(M)
        layer = img.transform(canvas, Image.AFFINE, (inv[0, 0], inv[0, 1], inv[0, 2], inv[1, 0], inv[1, 1], inv[1, 2]), resample=Image.BICUBIC)
        out.alpha_composite(layer)
    return out

if __name__ == '__main__':
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'characters'))
    compose(os.path.join(root, sys.argv[1]), sys.argv[2]).save(sys.argv[3])
