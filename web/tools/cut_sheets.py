"""Cut the generated prop / icon sheets (art/props, art/ui, art/fx) into transparent PNG sprites.
usage: python3 cut_sheets.py annotate <art_dir> <out_dir>      -> numbered previews + comps.json
       python3 cut_sheets.py cut <art_dir> <names.json> <out_dir>
"""
import cv2, numpy as np, json, sys, os

SHEETS = {"obstacles": "props/obstacles.jpg", "collectibles": "props/collectibles.jpg", "scenery": "props/scenery.jpg",
          "icons": "ui/icons.jpg", "fx": "fx/effects.jpg"}

def mask_of(img, thr=20):
    d = 255 - img.min(axis=2).astype(np.int16)
    m = (d > thr).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    ff = m.copy(); h, w = m.shape; z = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(ff, z, (0, 0), 1)
    return (m | (ff == 0)).astype(np.uint8)

def comps(img, merge=28, min_area=900):
    m = mask_of(img)
    # merge nearby fragments (sparkles, confetti, a sun and its rays) into one sprite
    mm = cv2.dilate(m, np.ones((merge, merge), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(mm, 8)
    out = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < min_area: continue
        sub = m[y:y + h, x:x + w] * (lab[y:y + h, x:x + w] == i)
        ys, xs = np.nonzero(sub)
        if len(xs) == 0: continue
        out.append([int(x + xs.min()), int(y + ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)])
    out.sort(key=lambda b: (round((b[1] + b[3] / 2) / 260), b[0]))
    return m, out

def annotate(art, out):
    os.makedirs(out, exist_ok=True); allc = {}
    for name, rel in SHEETS.items():
        img = cv2.imread(os.path.join(art, rel)); m, c = comps(img); allc[name] = c
        vis = img.copy()
        for k, (x, y, w, h) in enumerate(c):
            cv2.rectangle(vis, (x, y), (x + w, y + h), (0, 0, 255), 4)
            cv2.putText(vis, str(k), (x + 6, y + 52), cv2.FONT_HERSHEY_SIMPLEX, 2.0, (255, 0, 0), 6)
        cv2.imwrite(os.path.join(out, f"ann_{name}.jpg"), cv2.resize(vis, (1376, 768)), [cv2.IMWRITE_JPEG_QUALITY, 80])
        print(name, len(c))
    json.dump(allc, open(os.path.join(out, "comps.json"), "w"))

def cut(art, names_path, out):
    names = json.load(open(names_path)); os.makedirs(out, exist_ok=True)
    for sheet, mapping in names.items():
        img = cv2.imread(os.path.join(art, SHEETS[sheet])); m, c = comps(img)
        # soft alpha: distance from white, so anti-aliased edges keep no white fringe
        d = (255 - img.min(axis=2)).astype(np.float32)
        soft = np.clip(d / 40.0, 0, 1)
        inner = cv2.erode(m, np.ones((5, 5), np.uint8)).astype(np.float32)
        alpha = np.maximum(soft * m, inner)
        alpha = cv2.GaussianBlur(alpha, (0, 0), 0.8)
        for idx, nm in mapping.items():
            x, y, w, h = c[int(idx)]; p = 6
            x0, y0, x1, y1 = max(0, x - p), max(0, y - p), min(img.shape[1], x + w + p), min(img.shape[0], y + h + p)
            rgb = img[y0:y1, x0:x1].astype(np.float32); a = alpha[y0:y1, x0:x1][..., None]
            # un-premultiply the white background out of edge pixels
            rgb = np.where(a > 0.02, (rgb - 255 * (1 - a)) / np.maximum(a, 0.02), rgb)
            rgba = np.dstack([np.clip(rgb, 0, 255), a[..., 0] * 255]).astype(np.uint8)
            mx = 512.0 / max(rgba.shape[:2])
            if mx < 1: rgba = cv2.resize(rgba, None, fx=mx, fy=mx, interpolation=cv2.INTER_AREA)
            cv2.imwrite(os.path.join(out, nm + ".png"), rgba)
        print(sheet, len(mapping))

if __name__ == "__main__":
    if sys.argv[1] == "annotate": annotate(sys.argv[2], sys.argv[3])
    else: cut(sys.argv[2], sys.argv[3], sys.argv[4])
