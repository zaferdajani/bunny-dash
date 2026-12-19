// Move checker: "did this player do the move?" Port of love/systems/warmup_checker.lua, plus clap / stomp / wide / hug.
// Hold moves must be held for holdMs (dropouts under graceMs are forgiven). jump / left / right come from the
// classifier's events; turn = facing away then back.
const K = { low: 1.25, normal: 1.0, high: 0.75 };
const vis = (lm, i) => (lm && lm[i] ? (lm[i].v ?? 1) : 0);
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const pct = (list, q) => { const s = list.map(e => e.v).sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };

export class Checker {
  constructor(opts = {}) {
    this.o = Object.assign({ sensitivity: 'normal', minVis: 0.2, holdMs: 500, graceMs: 180, aspect: 16 / 9 }, opts);
    this.move = null; this.torsoHist = []; this.shwHist = []; this.st = null;
  }
  k() { return K[this.o.sensitivity] || 1; }
  d(a, b) { return Math.hypot((a.x - b.x) * this.o.aspect, a.y - b.y); }     // distance in image-height units

  // body ruler: the standing torso (90th percentile over 3 s), so bending forward does not shrink it
  size(lm, t, base) {
    const tor = this.d(mid(lm[11], lm[12]), mid(lm[23], lm[24]));
    this.torsoHist.push({ t, v: tor });
    while (this.torsoHist.length && t - this.torsoHist[0].t > 3000) this.torsoHist.shift();
    return Math.max(0.02, pct(this.torsoHist, 0.9) || tor, base && base.torso ? base.torso * 0.9 : 0);
  }

  test(id, lm, S) {
    const o = this.o, kk = this.k(), A = o.aspect;
    const ok = i => vis(lm, i) > o.minVis;
    const sh = mid(lm[11], lm[12]);
    const wr = [15, 16].filter(ok).map(i => lm[i]);
    const needHands = o.sensitivity === 'high' ? 1 : 2;
    const needTouch = o.sensitivity === 'low' ? 2 : 1;
    const count = pred => wr.filter(pred).length;
    let hc;
    if (ok(7) && ok(8)) hc = mid(lm[7], lm[8]); else if (ok(0)) hc = lm[0]; else hc = { x: sh.x, y: sh.y - 0.55 * S };
    const head = { x: hc.x, y: hc.y - 0.08 * S };
    switch (id) {
      case 'up': return count(w => w.y < sh.y - 0.7 * S * kk) >= needHands;
      case 'down': return [15, 16].filter(i => ok(i) && lm[i].y > sh.y + 0.55 * S * kk).length >= needHands;
      case 'head': return count(w => this.d(w, head) < 0.62 * S / kk && w.y < sh.y - 0.2 * S) >= needTouch;
      case 'shoulders': return count(w => Math.min(this.d(w, lm[11]), this.d(w, lm[12])) < 0.42 * S / kk
        && w.y > head.y + 0.3 * S && w.y < sh.y + 0.45 * S) >= needTouch;
      case 'face': { const nz = ok(0) ? lm[0] : hc; return count(w => this.d(w, nz) < 0.45 * S / kk) >= needTouch; }
      case 'knees': case 'toes': {
        const kn = [25, 26].filter(ok).map(i => lm[i]);
        if (!kn.length) return false;
        const kneeY = kn.reduce((s, q) => s + q.y, 0) / kn.length;
        const an = (id === 'knees' ? [27, 28] : [27, 28, 29, 30, 31, 32]).filter(ok).map(i => lm[i]);
        let ankY = an.length ? an.reduce((s, q) => s + q.y, 0) / an.length : null;
        if (id === 'knees') {
          const shin = ankY != null ? Math.max(0.25 * S, ankY - kneeY) : 0.7 * S;
          return count(w => {
            const dx = Math.min(...kn.map(q => Math.abs(q.x - w.x) * A));
            return w.y > kneeY - 0.45 * S / kk && w.y < kneeY + 0.4 * shin && dx < 0.6 * S / kk;
          }) >= needTouch;
        }
        ankY = ankY ?? kneeY + 0.7 * S;
        return count(w => w.y > kneeY + Math.max(0.15 * S, 0.45 * (ankY - kneeY)) * kk) >= needTouch;
      }
      // hands together in front of the chest (a clap, or "hands together")
      case 'clap': return ok(15) && ok(16) && this.d(lm[15], lm[16]) < 0.45 * S / kk && lm[15].y < sh.y + 1.0 * S && lm[15].y > sh.y - 0.9 * S;
      // arms out wide like wings (both wrists far out at about shoulder height)
      case 'wide': return ok(15) && ok(16) && Math.abs(lm[15].x - lm[16].x) * A > 2.4 * S * kk
        && Math.abs(lm[15].y - sh.y) < 0.6 * S && Math.abs(lm[16].y - sh.y) < 0.6 * S;
      // a self-hug: wrists crossed over the chest (each wrist past the body's midline, near the shoulders)
      case 'hug': return ok(15) && ok(16) && (lm[15].x - lm[16].x) * (lm[11].x - lm[12].x) < 0
        && Math.abs(lm[15].y - sh.y) < 0.7 * S && Math.abs(lm[16].y - sh.y) < 0.7 * S;
      // one hand up (wave / "pick me" / high five)
      case 'oneup': return count(w => w.y < sh.y - 0.5 * S * kk) >= 1;
      // one foot off the floor (stomp, march, flamingo)
      case 'footup': {
        if (!(ok(27) && ok(28))) return false;
        return Math.abs(lm[27].y - lm[28].y) > 0.22 * S * kk;
      }
    }
    return false;
  }

  start(move, t) {
    this.move = typeof move === 'string' ? { id: move } : move;
    this.st = { t0: t, holdStart: -1, lastTrue: -1e9, done: false, progress: 0, sawAway: 0, frontSince: -1, lostSince: -1,
      jumpHist: [], reps: 0, phase: 0 };
    return this.st;
  }

  // lm may be null; events = this player's classifier events this frame; cls = the player's classifier
  update(lm, t, events = [], cls = null) {
    const m = this.move, st = this.st, o = this.o;
    if (!m || st.done) return st;
    const okBody = lm && vis(lm, 11) > o.minVis && vis(lm, 12) > o.minVis && vis(lm, 23) > o.minVis && vis(lm, 24) > o.minVis;
    const finish = why => { st.done = true; st.progress = 1; st.why = why; };
    const id = m.id;
    if (id === 'jump' || id === 'left' || id === 'right' || id === 'duck') {
      for (const e of events) {
        if (id === 'jump' && e.type === 'jump') finish('jump');
        if (id === 'duck' && e.type === 'duck' && e.on) finish('duck');
        if (id === 'left' && e.type === 'lane' && e.lane === -1) finish('lane -1');
        if (id === 'right' && e.type === 'lane' && e.lane === 1) finish('lane +1');
      }
      if (!st.done && cls && cls.base && t - st.t0 > 900 && ((id === 'left' && cls.zone === -1) || (id === 'right' && cls.zone === 1))) finish('already there');
      if (!st.done && id === 'duck' && cls && cls.state === 'duck' && t - st.t0 > 600) finish('already down');
      if (!st.done && id === 'jump' && okBody && !(cls && cls.base)) {   // fallback before calibration
        const S = this.size(lm, t), hy = (lm[23].y + lm[24].y) / 2;
        st.jumpHist.push({ t, y: hy });
        while (st.jumpHist.length && t - st.jumpHist[0].t > 400) st.jumpHist.shift();
        const low = Math.max(...st.jumpHist.map(q => q.y));
        if (st.jumpHist.length > 3 && (low - hy) / S > 0.22 * this.k()) finish('fallback hop');
      }
      st.progress = st.done ? 1 : 0; return st;
    }
    if (id === 'turn') {
      if (!okBody) {
        if (st.lostSince < 0) st.lostSince = t;
        if (t - st.lostSince > 250 && t - st.lostSince < 4000) st.sawAway = Math.max(st.sawAway, 1);
        return st;
      }
      st.lostSince = -1;
      const w = lm[11].x - lm[12].x;                             // + when facing the camera
      if (w > 0) { this.shwHist.push({ t, v: w }); while (this.shwHist.length && t - this.shwHist[0].t > 4000) this.shwHist.shift(); }
      const base = (this.shwHist.length ? pct(this.shwHist, 0.8) : Math.abs(w)) || 0.05;
      const r = w / base;
      if (r < 0.3 / this.k() || vis(lm, 0) < 0.3) { st.sawAway++; st.frontSince = -1; }
      else if (st.sawAway >= 2 && r > 0.6) {
        if (st.frontSince < 0) st.frontSince = t;
        if (t - st.frontSince > 200) finish('turned');
      }
      st.progress = st.done ? 1 : (st.sawAway >= 2 ? 0.5 : 0); return st;
    }
    // repeated moves: clap ×n, stomp ×n (count transitions true -> false)
    if (m.reps) {
      if (!okBody) return st;
      const S = this.size(lm, t, cls && cls.base);
      const on = this.test(id === 'stomp' ? 'footup' : id, lm, S);
      if (on && st.phase === 0) st.phase = 1;
      else if (!on && st.phase === 1) { st.phase = 0; st.reps++; st.repAt = t; }
      st.progress = Math.min(1, (st.reps + (st.phase ? 0.5 : 0)) / m.reps);
      if (st.reps >= m.reps) finish('reps');
      return st;
    }
    // hold moves
    if (!okBody) { if (t - st.lastTrue > o.graceMs) { st.holdStart = -1; st.progress = 0; } return st; }
    const S = this.size(lm, t, cls && cls.base);
    if (this.test(id, lm, S)) { if (st.holdStart < 0) st.holdStart = t; st.lastTrue = t; }
    else if (t - st.lastTrue > o.graceMs) st.holdStart = -1;
    const need = m.holdMs || o.holdMs;
    st.progress = st.holdStart < 0 ? 0 : Math.min(1, (t - st.holdStart) / need);
    if (st.progress >= 1) finish('held');
    return st;
  }
}
