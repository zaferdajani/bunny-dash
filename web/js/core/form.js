// Form meter: HOW WELL a move was done, not just whether it happened.
// The ideas come from the Gym Form Coach skill (scripts/analyze.py), rebuilt to run live, on children, seen from the front:
//   - one number per move that follows the working joint (their joint_angle / choose_joint),
//   - reps found by turning points with hysteresis, so wobble never counts and a tracking glitch is thrown away
//     (their turning_points / find_reps, incl. "back 75% of the way to rest" before a rep is closed),
//   - every rep gets a range compared with a target for that move, and an evenness compared with the player's own
//     other reps (their score_reps: range + evenness),
//   - the result is only trusted when the working joints are clearly seen and inside the picture (their warnings).
// What was deliberately NOT taken over: the 40 points for lowering slowly over 1.5 s. That is a rule for adults lifting
// weights; children should move at their own speed. And nothing here can fail a child: a small move still counts,
// a full move earns gold.
// Landmarks are MediaPipe's 33 points {x, y, v} in picture units (y down); S is the player's torso length in the same units.
const vis = (lm, i) => lm && lm[i] ? (lm[i].v ?? 1) : 0;
const inside = p => p.x > -0.02 && p.x < 1.02 && p.y > -0.02 && p.y < 1.04;
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };

// angle at b between a and c, in degrees, in true picture proportions
export function angle(lm, a, b, c, aspect = 16 / 9) {
  const ux = (lm[a].x - lm[b].x) * aspect, uy = lm[a].y - lm[b].y, vx = (lm[c].x - lm[b].x) * aspect, vy = lm[c].y - lm[b].y;
  const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) + 1e-9);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
}

// ---------- the signals: one number per move, 0 near rest and growing as the move gets bigger ----------
// Each is chosen to stay readable from the FRONT (a knee angle is not: the thigh points at the camera and collapses).
export const MOVES = {
  // both arms from hanging to overhead: the angle hip-shoulder-wrist, 0-180 degrees
  arms: { need: [11, 12, 15, 16, 23, 24], target: 130, unit: 'deg', tip: 'tip_arms',
    read: (lm, S, A) => (angle(lm, 23, 11, 15, A) + angle(lm, 24, 12, 16, A)) / 2 },
  // squat depth: how far the hips come down towards the ankles, in torso lengths (a thigh is about 0.8 of a torso)
  squats: { need: [23, 24, 27, 28], target: 0.45, unit: 'torso', tip: 'tip_squats',
    read: (lm, S, A, m) => { const leg = (lm[27].y + lm[28].y) / 2 - (lm[23].y + lm[24].y) / 2; m.base = Math.max((m.base || 0) * 0.9995, leg); return (m.base - leg) / S; } },
  // high knees: the higher knee, as a share of the way up to hip height (1 = knee level with the hip)
  knees: { need: [23, 24, 25, 26], target: 0.55, unit: 'share', tip: 'tip_knees', fast: true,
    read: (lm, S, A, m) => { let best = 0; for (const [h, k] of [[23, 25], [24, 26]]) { const d = lm[k].y - lm[h].y; m['b' + k] = Math.max((m['b' + k] || 0) * 0.9995, d); best = Math.max(best, 1 - d / (m['b' + k] || 1e-6)); } return best; } },
  // toe touch: how far the hands travel from the hips down to the ankles (0 = at the hips, 1 = at the ankles)
  toes: { need: [15, 16, 23, 24, 27, 28], target: 0.6, unit: 'share', tip: 'tip_toes',
    read: lm => { const hip = (lm[23].y + lm[24].y) / 2, ank = (lm[27].y + lm[28].y) / 2, w = (lm[15].y + lm[16].y) / 2; return Math.max(0, (w - hip) / Math.max(1e-6, ank - hip)); } },
};

// ---------- reps from a live signal ----------
export class RepMeter {
  // target: the range of a full rep; a rep counts from minFrac of it; minHalfMs: anything faster is a tracking glitch
  constructor({ target, minFrac = 0.4, minHalfMs = 150, tau = 90 }) {
    this.target = target; this.minFrac = minFrac; this.minHalfMs = minHalfMs; this.tau = tau;
    this.raw = []; this.x = null; this.tPrev = 0; this.state = 'rest'; this.lo = null; this.hi = null; this.tLo = 0; this.tHi = 0; this.ranges = []; this.level = 0;
  }
  // feed one reading; returns null, or the rep that just finished: { range, q (0..1 of target), big, ms, even (0..1) }
  push(v, t) {
    if (v == null || !isFinite(v)) return null;
    this.raw.push(v); if (this.raw.length > 3) this.raw.shift();
    const m = median(this.raw), a = this.x == null ? 1 : Math.min(1, (t - this.tPrev) / this.tau);     // drop 1-frame spikes, then smooth
    this.x = this.x == null ? m : this.x + (m - this.x) * a; this.tPrev = t;
    const x = this.x, thr = Math.max(this.minFrac * this.target * 0.75, this.ranges.length ? 0.4 * median(this.ranges) : 0);
    if (this.lo == null) { this.lo = x; this.tLo = t; }
    let rep = null;
    if (this.state === 'rest') {
      if (x < this.lo) { this.lo = x; this.tLo = t; }
      if (x - this.lo >= thr) { this.state = 'work'; this.hi = x; this.tHi = t; this.t0 = this.tLo; }
    } else {
      if (x > this.hi) { this.hi = x; this.tHi = t; }
      const range = this.hi - this.lo;
      if (this.hi - x >= Math.max(thr, 0.75 * range)) {                     // back three quarters of the way: the rep is over
        const up = this.tHi - this.t0, down = t - this.tHi;
        if (up >= this.minHalfMs && down >= this.minHalfMs * 0.5 && range >= this.minFrac * this.target) {
          const med = this.ranges.length ? median(this.ranges) : range;
          rep = { range, q: Math.min(1, range / this.target), big: range >= 0.85 * this.target, ms: t - this.t0, even: Math.max(0, 1 - Math.abs(range - med) / (med || 1)) };
          this.ranges.push(range); if (this.ranges.length > 12) this.ranges.shift();
        }
        this.state = 'rest'; this.lo = x; this.tLo = t;
      }
    }
    this.level = Math.max(0, Math.min(1, (x - this.lo) / this.target));     // for the live bar: how far into the move right now
    return rep;
  }
}

// one player doing one measured move: counts, quality, and whether the camera can really see the working joints
export class FormCounter {
  constructor(id, sens = 'normal') {
    const k = { low: 1.2, normal: 1, high: 0.8 }[sens] || 1;                 // "high" sensitivity = smaller moves count as full
    this.id = id; this.m = MOVES[id]; this.meter = new RepMeter({ target: this.m.target * k, minHalfMs: this.m.fast ? 80 : 150, tau: this.m.fast ? 40 : 90 });
    this.mem = {}; this.count = 0; this.big = 0; this.small = 0; this.last = null; this.hiddenMs = 0; this.tSeen = null; this.problem = null;
  }
  get level() { return this.meter.level; }
  // returns the finished rep or null. P.t is the frame time in ms.
  update(lm, S, aspect, t) {
    const need = this.m.need, dt = this.tSeen == null ? 0 : Math.min(200, t - this.tSeen); this.tSeen = t;
    const hidden = !lm || need.some(i => vis(lm, i) < 0.45), out = !hidden && need.some(i => !inside(lm[i]));
    if (hidden || out) { this.hiddenMs += dt; this.problem = this.hiddenMs > 1500 ? (out || !lm ? 'out' : 'hidden') : null; return null; }
    this.hiddenMs = 0; this.problem = null;
    const rep = this.meter.push(this.m.read(lm, S || 0.12, aspect, this.mem), t);
    if (rep) { this.count++; this.last = rep; if (rep.big) { this.big++; this.small = 0; } else this.small++; }
    return rep;
  }
}
