// Simulated players: stick people who stand in front of an imaginary camera and do moves. They feed the exact
// same path as the real camera (33 landmarks per person -> Players), so they are used for the automated
// playthroughs, the "watch a demo" mode and for trying the games on a computer without a camera.
import { P as STICK, DEMOS, track, mix } from '../core/rig.js';
import { toLandmarks } from '../core/pose.js';

export class Sim {
  constructor(n = 1, opts = {}) {
    this.aspect = opts.aspect || 16 / 9; this.t = 0; this.listeners = []; this.on = false; this.skill = opts.skill ?? 1;
    this.setCount(n);
  }
  setCount(n) {
    this.n = n; this.who = [];
    for (let i = 0; i < n; i++) {
      // spread across the picture; player 1 is screen-left in the mirror view = larger raw x
      const cx = n === 1 ? 0.5 : 0.5 + (0.5 - (i + 0.5) / n) * (n === 2 ? 0.56 : 0.78);
      this.who.push({ cx, cy: 0.56, torso: n > 2 ? 0.115 : 0.14, act: null, t0: 0, hold: STICK.STAND, ox: 0, hidden: false, target: null, wobble: Math.random() * 6, reach: null });
    }
  }
  onFrame(fn) { this.listeners.push(fn); }
  // do a named move once (DEMOS key), then stand
  act(i, name, speed = 1) { const w = this.who[i]; if (!w || !DEMOS[name]) return; if (w.act && w.act.name === name && this.t - w.t0 < 0.3) return; w.act = { name, keys: DEMOS[name], speed, loop: false, ox: ['jump', 'hops', 'duck'].includes(name) && w.cur ? w.cur.ox : 0 }; w.t0 = this.t; if (!w.act.ox) w.target = null; }   // a jump happens where the person stands
  loop(i, name, speed = 1) { const w = this.who[i]; if (!w || !DEMOS[name]) return; if (w.act && w.act.name === name && w.act.loop) return; w.act = { name, keys: DEMOS[name], speed, loop: true }; w.t0 = this.t; w.target = null; }
  // hold a stick pose (object or STICK name) until told otherwise
  pose(i, p, o = {}) { const w = this.who[i]; if (!w) return; w.act = null; w.target = typeof p === 'string' ? STICK[p] : p; w.tox = o.ox || 0; w.toy = o.oy || 0; }
  stand(i) { this.pose(i, STICK.STAND); }
  hide(i, on) { if (this.who[i]) this.who[i].hidden = on; }
  // reach one hand toward a point in pose space (for bubbles): [x, y]
  reach(i, pt) { if (this.who[i]) this.who[i].reach = pt; }
  busy(i) { const w = this.who[i]; return !!(w && w.act && !w.act.loop && (this.t - w.t0) * w.act.speed < w.act.keys[w.act.keys.length - 1][0]); }

  _poseOf(w, dt) {
    let cur;
    if (w.act) {
      const tt = (this.t - w.t0) * w.act.speed, T = w.act.keys[w.act.keys.length - 1][0];
      if (!w.act.loop && tt >= T) { w.act = null; cur = { pose: STICK.STAND, ox: 0, oy: 0, sx: 1 }; }
      else { cur = track(w.act.keys, tt, w.act.loop); if (w.act.ox) cur.ox += w.act.ox; }
    } else cur = { pose: w.target || STICK.STAND, ox: w.tox || 0, oy: w.toy || 0, sx: 1 };
    // ease the held pose so a simulated person does not teleport
    w.cur = w.cur || { pose: STICK.STAND, ox: 0, oy: 0, sx: 1 };
    const k = w.act ? 1 : Math.min(1, dt * 7);
    w.cur = { pose: k >= 1 ? cur.pose : lerpPose(w.cur.pose, cur.pose, k), ox: w.cur.ox + (cur.ox - w.cur.ox) * k, oy: w.cur.oy + (cur.oy - w.cur.oy) * k, sx: cur.sx };
    let pose = w.cur.pose;
    if (w.reach) {   // nearest hand goes to the point (shoulder -> straight arm, clamped to arm length)
      const side = w.reach[0] < 0 ? [11, 13, 15] : [12, 14, 16];
      const sh = pose[side[0]], dx = w.reach[0] - sh[0], dy = w.reach[1] - sh[1], d = Math.hypot(dx, dy) || 1, L = Math.min(d, 1.25);
      pose = Object.assign({}, pose, { [side[1]]: [sh[0] + dx / d * L * 0.5, sh[1] + dy / d * L * 0.5], [side[2]]: [sh[0] + dx / d * L, sh[1] + dy / d * L] });
    }
    return { pose, ox: w.cur.ox, oy: w.cur.oy, sx: w.cur.sx };
  }
  // advance and emit one frame (call at ~30 fps with dt seconds)
  step(dt) {
    this.t += dt;
    const people = [];
    for (const w of this.who) {
      if (w.hidden) continue;
      const c = this._poseOf(w, dt);
      // tiny natural sway so the filters see real-looking data
      const sway = Math.sin(this.t * 1.3 + w.wobble) * 0.004 * (2 - this.skill);
      people.push(toLandmarks(c.pose, { cx: w.cx + sway, cy: w.cy, torso: w.torso, aspect: this.aspect, ox: c.ox, oy: c.oy, sx: c.sx }));
    }
    const frame = { ts: this.t * 1000, w: 1280, h: 720, aspect: this.aspect, people, ms: 12, model: 'sim' };
    for (const fn of this.listeners) fn(frame);
    return frame;
  }
}
function lerpPose(a, b, k) { const o = {}; for (const j in b) o[j] = [a[j][0] + (b[j][0] - a[j][0]) * k, a[j][1] + (b[j][1] - a[j][1]) * k]; return o; }
