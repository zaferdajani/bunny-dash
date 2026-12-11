import cv2, numpy as np
def cheeks(rgba):
    rgb = rgba[:, :, :3].copy(); a = rgba[:, :, 3]
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(np.float32)
    L, A = lab[:, :, 0], lab[:, :, 1]
    h, w = a.shape
    face = (a > 200) & (L > 60)
    band = np.zeros_like(face); band[int(h * 0.4):int(h * 0.92), int(w * 0.1):int(w * 0.9)] = True
    region = face & band
    if region.sum() < 100: return None
    med = np.median(A[region])
    m = (region & (A > med + 9)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab2, st, cen = cv2.connectedComponentsWithStats(m, 8)
    bl = [(st[i][4], cen[i]) for i in range(1, n) if st[i][4] > 30 and st[i][2] < w * 0.35 and st[i][3] < h * 0.25]
    left = [b for b in bl if b[1][0] < w * 0.47]; right = [b for b in bl if b[1][0] > w * 0.53]
    if not left or not right: return None
    l = max(left, key=lambda t: t[0]); r = max(right, key=lambda t: t[0])
    if abs(l[1][1] - r[1][1]) > h * 0.08: return None
    return [l[1], r[1]]
