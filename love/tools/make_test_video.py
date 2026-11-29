"""Build a synthetic test clip from one real full-body photo: stand 3 s, 10 small hops, 20 s standing with sway.
Each hop lifts the whole person (both feet) by `--hop` of the frame height for ~200 ms, like a 4-year-old's hop."""
import argparse, math, cv2, numpy as np
ap = argparse.ArgumentParser(); ap.add_argument("photo"); ap.add_argument("out"); ap.add_argument("--hop", type=float, default=0.025); ap.add_argument("--cal", type=int, default=0, help="extra calibration hops (1.5 s apart) before the 10 test hops"); ap.add_argument("--stand", type=float, default=3)
a = ap.parse_args()
img = cv2.imread(a.photo); H, W = 720, 1280
s = H * 0.9 / img.shape[0]; img = cv2.resize(img, None, fx=s, fy=s)
canvas_bg = cv2.resize(img[:20, :20], (W, H))  # flat sky-ish background
fps = 30; vw = cv2.VideoWriter(a.out, cv2.VideoWriter_fourcc(*"mp4v"), fps, (W, H))
def frame(dx, dy):
    c = canvas_bg.copy(); y0 = int(H * 0.06 + dy); x0 = int((W - img.shape[1]) / 2 + dx)
    ys, xs = max(0, y0), max(0, x0); ye, xe = min(H, y0 + img.shape[0]), min(W, x0 + img.shape[1])
    c[ys:ye, xs:xe] = img[ys - y0:ye - y0, xs - x0:xe - x0]; return c
n = 0
for i in range(int(a.stand * fps)): vw.write(frame(0, 0)); n += 1
for h in range(a.cal):
    for i in range(45):
        t = i / fps; vw.write(frame(0, -a.hop * H * math.sin(t / 0.2 * math.pi) if t < 0.2 else 0)); n += 1
for h in range(10):
    for i in range(36):                      # 1.2 s per hop, airborne for the first 0.2 s
        t = i / fps
        dy = -a.hop * H * math.sin(t / 0.2 * math.pi) if t < 0.2 else 0
        vw.write(frame(0, dy)); n += 1
for i in range(20 * fps):                    # standing, gentle sway (no hop)
    vw.write(frame(6 * math.sin(i / fps * 2), 2 * math.sin(i / fps * 5))); n += 1
vw.release(); print("frames", n)
