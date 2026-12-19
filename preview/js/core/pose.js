// Live body -> pose space, pose similarity, smoothing, the body ruler, and pose space -> fake landmarks (for the
// simulated players used by the tests and the demo mode). Port of love/systems/pose.lua.
import { J, P as STICK } from './rig.js';

const vis = (lm, i) => (lm && lm[i] ? (lm[i].v ?? 1) : 0);

// landmarks (raw camera, 0..1) -> { pose:{j:[x,y]}, ox, oy, sx, torso, hip }. aspect = camera w/h.
// torso = the body ruler in image-height units. base (optional): standing hip middle [x, y].
export function fromLandmarks(lm, aspect = 16 / 9, torso, base) {
  if (!lm || !lm[11] || !lm[23]) return null;
  const hx = (lm[23].x + lm[24].x) / 2, hy = (lm[23].y + lm[24].y) / 2;
  torso = torso || Math.abs((lm[11].y + lm[12].y) / 2 - hy);
  if (torso < 0.01) return null;
  const pose = {};
  for (const j of J) { const p = lm[j]; pose[j] = [-(p.x - hx) * aspect / torso, (p.y - hy) / torso]; }
  const r = { pose, ox: 0, oy: 0, sx: 1, torso, hip: [hx, hy] };
  if (base) { r.ox = -(hx - base[0]) * aspect / torso; r.oy = (hy - base[1]) / torso; }
  // facing away (turned around): shoulders swap sides in the picture -> show the character's back
  if (lm[11].x - lm[12].x < 0 || vis(lm, 0) < 0.3) r.sx = -1;
  // extra points the games use (hands for popping bubbles, feet)
  r.hands = [19, 20].map((i, k) => { const p = lm[i] && vis(lm, i) > 0.2 ? lm[i] : lm[15 + k]; return [-(p.x - hx) * aspect / torso, (p.y - hy) / torso, vis(lm, 15 + k)]; });
  return r;
}

// segments that carry a pose: arms count double (most moves are arm moves for a small child)
export const SEGMENTS = [[11, 13, 2], [13, 15, 2], [12, 14, 2], [14, 16, 2], [23, 25, 1], [25, 27, 1], [24, 26, 1], [26, 28, 1]];
const angle = (pose, a, b) => Math.atan2(pose[b][1] - pose[a][1], pose[b][0] - pose[a][0]);
const adiff = (x, y) => { const d = Math.abs(x - y) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };

// 0..1: how well `live` copies `target`. Segments are weighted by how much the TARGET changes them from standing,
// so standing still never "copies" a dance move just because the legs match.
export function similarity(live, target, ref = STICK.STAND) {
  let sum = 0, w = 0;
  for (const s of SEGMENTS) {
    const d = adiff(angle(live, s[0], s[1]), angle(target, s[0], s[1]));
    const change = Math.min(1, adiff(angle(target, s[0], s[1]), angle(ref, s[0], s[1])) / (Math.PI / 4));
    const wt = s[2] * (0.15 + change);
    sum += Math.max(0, 1 - d / (Math.PI / 2)) * wt; w += wt;
  }
  const shY = p => (p[11][1] + p[12][1]) / 2;
  const bendAmt = Math.min(1, Math.abs(shY(target) - shY(ref)) / 0.4);
  const wt = 0.5 + 4 * bendAmt;
  sum += Math.max(0, 1 - Math.abs(shY(live) - shY(target)) / 0.6) * wt; w += wt;
  return sum / w;
}

// how much a pose moved since the last one (for "freeze!"): mean joint travel in body units
export function motion(a, b) {
  if (!a || !b) return 1;
  let s = 0; for (const j of J) s += Math.hypot(a.pose[j][0] - b.pose[j][0], a.pose[j][1] - b.pose[j][1]);
  return s / J.length + Math.hypot(a.ox - b.ox, a.oy - b.oy);
}

export function smooth(prev, cur, k) {
  if (!prev) return cur;
  const o = { pose: {}, ox: prev.ox + (cur.ox - prev.ox) * k, oy: prev.oy + (cur.oy - prev.oy) * k, sx: cur.sx, torso: cur.torso, hip: cur.hip };
  for (const j of J) { const a = prev.pose[j], b = cur.pose[j]; o.pose[j] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  o.hands = cur.hands && prev.hands ? cur.hands.map((h, i) => [prev.hands[i][0] + (h[0] - prev.hands[i][0]) * Math.min(1, k * 1.3), prev.hands[i][1] + (h[1] - prev.hands[i][1]) * Math.min(1, k * 1.3), h[2]]) : cur.hands;
  return o;
}

// a stable body ruler: 90th percentile of the shoulder-hip distance over the last 3 s (image-height units)
export class Ruler {
  constructor(aspect = 16 / 9) { this.hist = []; this.value = null; this.aspect = aspect; }
  update(lm, t) {
    const sy = (lm[11].y + lm[12].y) / 2, hy = (lm[23].y + lm[24].y) / 2, sx = (lm[11].x + lm[12].x) / 2, hx = (lm[23].x + lm[24].x) / 2;
    const tor = Math.hypot((sx - hx) * this.aspect, sy - hy);
    this.hist.push({ t, v: tor });
    while (this.hist.length && t - this.hist[0].t > 3000) this.hist.shift();
    const s = this.hist.map(e => e.v).sort((a, b) => a - b);
    this.value = Math.max(0.02, s[Math.min(s.length - 1, Math.floor(s.length * 0.9))] || tor);
    return this.value;
  }
}

// ---- pose space -> 33 fake landmarks (the simulated player) ----
// cx, cy = where the hip middle is in the picture (0..1); torso = torso length in image-height units.
export function toLandmarks(pose, { cx = 0.5, cy = 0.55, torso = 0.14, aspect = 16 / 9, ox = 0, oy = 0, sx = 1, v = 0.95 } = {}) {
  const lm = new Array(33);
  const put = (i, x, y, vv = v) => { lm[i] = { x: cx - (x * sx + ox) * torso / aspect, y: cy + (y + oy) * torso, v: vv }; };
  for (const j of J) put(j, pose[j][0], pose[j][1]);
  const [nx, ny] = pose[0];
  const back = sx < 0;
  put(0, nx, ny, back ? 0.1 : v);
  for (const [i, dx, dy] of [[1, -.06, -.08], [2, -.09, -.08], [3, -.12, -.08], [4, .06, -.08], [5, .09, -.08], [6, .12, -.08], [7, -.2, -.02], [8, .2, -.02], [9, -.05, .08], [10, .05, .08]]) put(i, nx + dx, ny + dy, back && i < 7 ? 0.1 : v);
  // hands: pinky, index, thumb a little beyond the wrist along the forearm
  for (const [w, e, ids] of [[15, 13, [17, 19, 21]], [16, 14, [18, 20, 22]]]) {
    const dx = pose[w][0] - pose[e][0], dy = pose[w][1] - pose[e][1], l = Math.hypot(dx, dy) || 1;
    for (const i of ids) put(i, pose[w][0] + dx / l * 0.14, pose[w][1] + dy / l * 0.14);
  }
  // feet: heel just under the ankle, toe a little forward (down in the picture)
  for (const [a, heel, toe] of [[27, 29, 31], [28, 30, 32]]) { put(heel, pose[a][0], pose[a][1] + 0.08); put(toe, pose[a][0] * 1.1, pose[a][1] + 0.14); }
  return lm;
}
