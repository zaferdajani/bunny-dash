// Up to four tracked players. Each owns a move classifier (jumps, ducks, side steps), a body ruler, a learned
// standing baseline, a checker for hold moves and a smoothed pose that drives their character.
//  * one player: follow the person nearest where the player has been standing (a grown-up beside the child does
//    not take over); before that, the biggest person in the middle.
//  * 2-4 players: slot 1 = screen-LEFT in the mirror view (largest raw x), then left to right. After the first
//    assignment each slot follows the nearest person to where its player last was, so two children who lean
//    toward each other do not swap characters.
import { Classifier } from '../core/classifier.js';
import { Checker } from '../core/checker.js';
import { Ruler, fromLandmarks, smooth } from '../core/pose.js';

const hipX = lm => (lm[23].x + lm[24].x) / 2;
const usable = lm => lm && lm[11] && lm[23] && (lm[11].v ?? 1) > 0.3 && (lm[12].v ?? 1) > 0.3 && (lm[23].v ?? 1) > 0.25 && (lm[24].v ?? 1) > 0.25;
const size = lm => Math.abs((lm[23].y + lm[24].y) / 2 - (lm[11].y + lm[12].y) / 2);

function newPlayer(sens, aspect) {
  return { cls: new Classifier({ sensitivity: sens }), chk: new Checker({ sensitivity: sens, aspect }), ruler: new Ruler(aspect), calibN: 0,
    pose: null, lm: null, x: null, seenAt: -1e9, events: [], jumpAt: -1e9, stars: 0 };
}

export class Players {
  constructor(opts = {}) {
    this.n = opts.players || 1; this.sens = opts.sensitivity || 'normal'; this.aspect = opts.aspect || 16 / 9; this.flip = !!opts.flip;
    this.t = 0; this.p = []; this.locked = false; this.frames = 0; this.lastFrameAt = 0; this.people = [];
    for (let i = 0; i < 4; i++) this.p.push(newPlayer(this.sens, this.aspect));
  }
  setCount(n) { if (n !== this.n) { this.n = Math.max(1, Math.min(4, n)); this.locked = false; for (const pl of this.p) pl.x = null; } }
  setSensitivity(s) { this.sens = s; for (const pl of this.p) { pl.cls.o.sensitivity = s; pl.chk.o.sensitivity = s; } }
  setFlip(f) { this.flip = f; for (const pl of this.p) pl.cls.o.flip = f; }
  resetCalibration() { for (const pl of this.p) { pl.cls.base = null; pl.cls.calib = []; pl.calibN = 0; } this.locked = false; for (const pl of this.p) pl.x = null; }

  // who is who this frame: returns an array of length n (landmarks or null)
  assign(people) {
    const list = people.filter(usable).map(lm => ({ lm, x: hipX(lm), s: size(lm) }));
    const out = new Array(this.n).fill(null);
    if (this.n === 1) {
      if (!list.length) return out;
      const pl = this.p[0];
      const ref = pl.x ?? (pl.cls.base ? pl.cls.base.cx : null);
      if (ref == null) list.sort((a, b) => (b.s - Math.abs(b.x - 0.5) * 0.2) - (a.s - Math.abs(a.x - 0.5) * 0.2));
      else list.sort((a, b) => Math.abs(a.x - ref) - Math.abs(b.x - ref));
      out[0] = list[0].lm; return out;
    }
    if (!this.locked) {
      // biggest n people, then left to right in the mirror view
      list.sort((a, b) => b.s - a.s); const top = list.slice(0, this.n).sort((a, b) => b.x - a.x);
      top.forEach((c, i) => { out[i] = c.lm; });
      if (top.length === this.n) { this.lockN = (this.lockN || 0) + 1; if (this.lockN > 12) this.locked = true; } else this.lockN = 0;
      return out;
    }
    // locked: greedy nearest match between each slot's last place and the people seen now
    const pairs = [];
    for (let i = 0; i < this.n; i++) for (let j = 0; j < list.length; j++) if (this.p[i].x != null) pairs.push([Math.abs(list[j].x - this.p[i].x), i, j]);
    pairs.sort((a, b) => a[0] - b[0]);
    const usedI = new Set(), usedJ = new Set();
    for (const [d, i, j] of pairs) { if (usedI.has(i) || usedJ.has(j) || d > 0.22) continue; usedI.add(i); usedJ.add(j); out[i] = list[j].lm; }
    // someone new walks in: give them the slot that has been empty longest
    for (let j = 0; j < list.length; j++) {
      if (usedJ.has(j)) continue;
      let best = -1; for (let i = 0; i < this.n; i++) if (!usedI.has(i) && this.t - this.p[i].seenAt > 1500 && (best < 0 || this.p[i].seenAt < this.p[best].seenAt)) best = i;
      if (best >= 0) { usedI.add(best); usedJ.add(j); out[best] = list[j].lm; }
    }
    return out;
  }

  // feed one tracker frame; fills p[i].events / pose / lm
  frame(fr) {
    this.t = fr.ts; this.frames++; this.lastFrameAt = performance.now(); this.people = fr.people;
    if (fr.aspect && Math.abs(fr.aspect - this.aspect) > 0.01) { this.aspect = fr.aspect; for (const pl of this.p) { pl.chk.o.aspect = fr.aspect; pl.ruler.aspect = fr.aspect; } }
    const who = this.assign(fr.people);
    for (let i = 0; i < 4; i++) {
      const pl = this.p[i], lm = i < this.n ? who[i] : null;
      let evs = [];
      const f = lm && pl.cls.feat(lm);
      if (lm) {
        // seen = shoulders and hips are visible. (A child bent over to touch their toes has almost no torso
        // height in the picture, so the classifier has no features for a moment; they are still there.)
        pl.seenAt = fr.ts; pl.lm = lm; pl.x = hipX(lm); pl.full = f ? f.full : pl.full;
        const S = f ? pl.ruler.update(lm, fr.ts) : (pl.ruler.value || Math.max(0.03, size(lm)));
        if (f && !pl.cls.base) {
          // learn the standing baseline quietly: ~1.5 s standing still, whole body in view
          const r = pl.cls.addCalibFrame(lm, fr.ts);
          pl.calibN = r.full ? pl.calibN + 1 : 0;
          if (pl.calibN >= 45) { if (!pl.cls.calibrate()) pl.calibN = 20; }
        } else if (pl.cls.base) evs = pl.cls.update(lm, fr.ts);
        const base = pl.cls.base ? [pl.cls.base.cx, pl.cls.base.hip] : null;
        const cur = fromLandmarks(lm, this.aspect, S, base);
        if (cur) { if (this.flip) { cur.ox = -cur.ox; } pl.pose = smooth(pl.pose, cur, 0.55); }
        for (const e of evs) if (e.type === 'jump') pl.jumpAt = fr.ts;
      } else {
        if (pl.cls.base) evs = pl.cls.update(lm, fr.ts);          // lets the classifier release held moves
        if (fr.ts - pl.seenAt > 600) { pl.lm = null; pl.full = false; }
      }
      if (evs.length) pl.events.push(...evs);
    }
  }
  // call once per drawn frame after the games have read the events
  endFrame() { for (const pl of this.p) if (pl.events.length) pl.events = []; }
  seen(i) { return !!this.p[i].lm; }
  anySeen() { for (let i = 0; i < this.n; i++) if (this.p[i].lm) return true; return false; }
  allSeen() { for (let i = 0; i < this.n; i++) if (!this.p[i].lm) return false; return true; }
  seenCount() { let c = 0; for (let i = 0; i < this.n; i++) if (this.p[i].lm) c++; return c; }
  rulerOf(i) { return this.p[i].ruler.value || 0.12; }
  calibrated(i) { return !!this.p[i].cls.base; }
  live() { return performance.now() - this.lastFrameAt < 1500; }      // are camera frames arriving at all?
}
