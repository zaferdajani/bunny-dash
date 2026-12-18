// Bunny Dash move classifier: a line-by-line port of love/systems/classifier.lua (which came from the first web game).
// Input: 33 MediaPipe pose landmarks [{x, y, v}] in raw (NOT mirrored) camera coordinates 0..1, y down. t in ms.
// Output events: {type:'jump'} | {type:'duck', on} | {type:'lane', lane:-1|0|1} | {type:'hopcal', event:'peak'|'done'}
import { OneEuro } from './oneeuro.js';

const SENS = { low: 1.35, normal: 1.0, high: 0.72 };
const vis = (lm, i) => (lm[i] ? (lm[i].v ?? 1) : 0);
function median3(arr, x) {
  arr.push(x); if (arr.length > 3) arr.shift();
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

export class Classifier {
  constructor(opts = {}) {
    this.o = Object.assign({ sensitivity: 'normal', flip: false, minVis: 0.35, footVis: 0.3 }, opts);
    this.base = null; this.calib = []; this.state = 'idle'; this.zone = 0; this.cand = 0; this.candN = 0;
    this.duckN = 0; this.upN = 0; this.lastJump = -1e9; this.airEnd = -1e9; this.hist = []; this.lastSeen = -1e9;
    this.pend = 0; this.hopThresh = null; this.hopVel = null; this.hopOn = false; this.hop = null; this.filt = null;
    this.rawCom = []; this.rawHip = []; this.rawSh = []; this.debug = null;
  }
  k() { return SENS[this.o.sensitivity] || 1; }

  // Body features from one frame; null if shoulders/hips are not trustworthy.
  feat(lm) {
    if (!lm || lm.length < 29) return null;
    const o = this.o;
    const v = i => vis(lm, i) > o.minVis, fv = i => vis(lm, i) > o.footVis;
    if (!(v(11) && v(12) && v(23) && v(24))) return null;
    const sh = (lm[11].y + lm[12].y) / 2, hip = (lm[23].y + lm[24].y) / 2;
    const cx = (lm[11].x + lm[12].x + lm[23].x + lm[24].x) / 4;
    const torso = Math.abs(hip - sh);
    if (torso < 0.02) return null;
    const footY = [];
    for (const i of [27, 28, 29, 30, 31, 32]) if (fv(i)) footY.push(lm[i].y);
    const maxFoot = footY.length ? Math.max(...footY) : -1;
    const feet = (fv(27) || fv(28)) && footY.length >= 2 && maxFoot < 0.99;
    let head = false;
    for (const i of [0, 1, 4, 7, 8]) if (fv(i) && lm[i].y > 0.01) head = true;
    const nose = v(0) ? lm[0].y : (fv(1) ? lm[1].y : sh - torso * 0.5);
    const pick = (...ids) => { for (const i of ids) if (fv(i)) return lm[i].y; return null; };
    const ankL = pick(27, 29, 31), ankR = pick(28, 30, 32);
    const ank = (ankL != null && ankR != null) ? (ankL + ankR) / 2 : (ankL ?? ankR);
    let headY = nose;
    for (const i of [0, 1, 2, 4, 5]) if (vis(lm, i) > o.footVis && lm[i].y < headY) headY = lm[i].y;
    const footLo = footY.length ? maxFoot : ank;
    const bodyH = (head && feet && footLo != null) ? Math.max(0.05, footLo - headY) : Math.max(0.05, torso * 2.8);
    let s = 0, w = 0;
    const add = (y, wt) => { if (y != null) { s += y * wt; w += wt; } };
    add(hip, 0.5); add(sh, 0.25); add(nose, 0.15); add(ank, feet ? 0.1 : 0);
    const com = w > 0 ? s / w : hip;
    return { sh, hip, cx, torso, full: feet && head, nose, ank, ankL, ankR, bodyH, com, feetVis: !!(feet && ank != null) };
  }

  thresh() {
    const s = this.k();
    return {
      disp: Math.max(0.016, (this.hopThresh || 0.030) * s),      // fraction of standing body height
      vel: Math.max(0.10, (this.hopVel || 0.17) * s),            // body heights per second
      ank: Math.max(0.016, (this.hopThresh || 0.030) * 0.80 * s),
    };
  }

  resetFilt(b, t = 0) {
    const f = () => new OneEuro(1.5, 0.45, 1.0);
    this.filt = { hip: f(), sh: f(), nose: f(), ank: f(), com: f() };
    if (!b) return;
    this.filt.hip.reset(b.hip, t); this.filt.sh.reset(b.sh, t);
    this.filt.nose.reset(b.nose ?? b.sh, t);
    this.filt.ank.reset(b.ank ?? (b.hip + b.torso), t);
    this.filt.com.reset(b.com ?? b.hip, t);
  }

  // ---- stand-still calibration: call every frame while the player stands still ----
  addCalibFrame(lm, t) {
    const f = this.feat(lm);
    if (!f) return { seen: false, full: false, inBox: false };
    f.t = t; this.calib.push(f);
    while (this.calib.length && t - this.calib[0].t > 1500) this.calib.shift();
    return { seen: true, full: f.full, inBox: f.cx > 0.04 && f.cx < 0.96, cx: f.cx };
  }
  calibrate() {
    const s = this.calib;
    if (s.length < 8) return false;
    const avg = key => { let sum = 0, n = 0; for (const b of s) if (b[key] != null) { sum += b[key]; n++; } return n ? sum / n : null; };
    const torso = Math.max(avg('torso'), 0.025);
    let lo = Infinity, hi = -Infinity;
    for (const b of s) { lo = Math.min(lo, b.hip); hi = Math.max(hi, b.hip); }
    if (hi - lo > 0.3 * torso) return false;                    // was moving: try again
    const bodyH = Math.max(avg('bodyH') || torso * 2.8, 0.05);
    this.base = { sh: avg('sh'), hip: avg('hip'), cx: avg('cx'), torso, bodyH, nose: avg('nose'),
      ank: avg('ank'), ankL: avg('ankL'), ankR: avg('ankR'), com: avg('com') ?? avg('hip') };
    this.state = 'idle'; this.zone = 0; this.cand = 0; this.candN = 0;
    this.hist = []; this.calib = []; this.pend = 0; this.duckN = 0; this.upN = 0;
    this.rawCom = []; this.rawHip = []; this.rawSh = [];
    this.resetFilt(this.base, s[s.length - 1].t);
    return true;
  }

  // ---- small-hop calibration ("now do 3 little jumps") ----
  startHopCalib(t = 0) {
    if (!this.base) return false;
    this.hopOn = true;
    this.hop = { peaks: [], t0: t, lastPeak: -1e9, up: false, peak: 0, peakVel: 0 };
    this.state = 'idle'; this.pend = 0;
    return true;
  }
  applyHopPeaks(peaks) {
    if (!peaks || peaks.length < 2) return false;
    const d = peaks.map(p => p.disp).sort((a, b) => a - b), v = peaks.map(p => p.vel).sort((a, b) => a - b);
    this.hopThresh = Math.max(0.018, Math.min(0.07, d[0] * 0.55));
    this.hopVel = Math.max(0.10, Math.min(0.5, v[0] * 0.45));
    return true;
  }
  finishHopCalib() {
    const hops = this.hop ? this.hop.peaks : [];
    this.hopOn = false;
    const ok = this.applyHopPeaks(hops);
    this.hop = null;
    return { type: 'hopcal', event: 'done', ok, n: hops.length, thresh: this.hopThresh, vel: this.hopVel };
  }

  // ---- live update: call once per pose frame (~30 fps) ----
  update(lm, t) {
    const ev = [];
    if (!this.base) return ev;
    const f = this.feat(lm);
    if (!f) {
      if (t - this.lastSeen > 1000) {                           // lost the player: release held moves
        if (this.state === 'duck') ev.push({ type: 'duck', on: false });
        this.state = 'idle'; this.hist = []; this.duckN = 0; this.upN = 0; this.pend = 0;
      }
      return ev;
    }
    this.lastSeen = t;
    const b = this.base, s = this.k(), th = this.thresh();
    if (!this.filt) this.resetFilt(b, t);
    const F = this.filt;
    const hip = F.hip.filter(f.hip, t), sh = F.sh.filter(f.sh, t);
    F.nose.filter(f.nose, t);
    if (f.ank != null) F.ank.filter(f.ank, t);
    const com = F.com.filter(f.com, t);
    const bodyH = Math.max(b.bodyH || 0, f.bodyH, b.torso * 2.5, 0.05);
    const comMed = median3(this.rawCom, f.com), hipMed = median3(this.rawHip, f.hip), shMed = median3(this.rawSh, f.sh);
    const riseCom = Math.max((b.com - com) / bodyH, (b.com - comMed) / bodyH);    // + = up, in body heights
    const riseHipH = Math.max((b.hip - hip) / bodyH, (b.hip - hipMed) / bodyH);
    const riseShH = Math.max((b.sh - sh) / bodyH, (b.sh - shMed) / bodyH);
    const riseL = (f.ankL != null && b.ankL != null) ? (b.ankL - f.ankL) / bodyH : null;
    const riseR = (f.ankR != null && b.ankR != null) ? (b.ankR - f.ankR) / bodyH : null;
    const velCom = -F.com.vel() / bodyH;
    this.hist.push({ t, com });
    while (this.hist.length && t - this.hist[0].t > 280) this.hist.shift();
    const older = this.hist[0];
    let rawVel = velCom;
    if (older && (t - older.t) > 40) rawVel = (older.com - com) / bodyH / ((t - older.t) / 1000);
    const vel = Math.max(velCom, rawVel * 0.85);
    // BOTH feet must be off the floor (a march lifts only one)
    const flight = !!(f.feetVis && riseL != null && riseR != null && riseL > th.ank && riseR > th.ank && riseCom > th.disp * 0.80);
    const riseHipT = (b.hip - hip) / b.torso, riseShT = (b.sh - sh) / b.torso;
    const dropSh = -riseShT, dropHip = -riseHipT;
    let dx = (f.cx - b.cx) / b.torso; if (this.o.flip) dx = -dx;
    this.debug = { rise: riseCom, vel, dx, flight, thresh: th.disp, state: this.state, riseL, riseR };

    if (this.hopOn && this.hop) {
      const h = this.hop;
      if ((t - h.t0 > 12000 && h.peaks.length >= 2) || t - h.t0 > 14000) { ev.push(this.finishHopCalib()); return ev; }
      if (riseCom > Math.min(0.016, th.disp * 0.7) && vel > 0.05) {
        if (!h.up) { h.up = true; h.peak = riseCom; h.peakVel = vel; }
        else { h.peak = Math.max(h.peak, riseCom); h.peakVel = Math.max(h.peakVel, vel); }
      } else if (h.up && riseCom < h.peak * 0.5 && t - h.lastPeak >= 350) {
        h.peaks.push({ disp: h.peak, vel: h.peakVel, t });
        h.lastPeak = t; h.up = false; h.peak = 0; h.peakVel = 0;
        ev.push({ type: 'hopcal', event: 'peak', n: h.peaks.length });
        if (h.peaks.length >= 3) ev.push(this.finishHopCalib());
      }
      return ev;
    }

    // jumps: a rise above the STANDING baseline plus upward velocity, or both feet clearly off the ground
    const bothRise = riseHipH > th.disp * 0.45 && riseShH > th.disp * 0.35;
    const strong = riseCom > th.disp && vel > th.vel && bothRise && (!f.feetVis || flight);
    const hopped = flight && riseCom > th.disp * 0.9 && vel > th.vel * 0.7 && bothRise;
    if (this.state !== 'duck') {
      if ((strong || hopped) && t - this.lastJump > 500) {
        this.pend++;
        if (hopped || this.pend >= 2 || riseCom > th.disp * 1.25) {
          this.state = 'air'; this.lastJump = t; this.pend = 0;
          ev.push({ type: 'jump' });
        }
      } else if (this.state === 'idle') this.pend = 0;
      if (this.state === 'air' && t - this.lastJump > 200 && (riseCom < th.disp * 0.45 || t - this.lastJump > 1200)) {
        this.state = 'idle'; this.airEnd = t; this.pend = 0;
      }
    }

    // duck: a real squat (shoulders drop a lot), 2 frames to enter and 2 to leave
    if (this.state === 'idle') {
      if (dropSh > 0.38 * s && (dropHip > 0.12 * s || dropSh > 0.65 * s) && t - this.airEnd > 400 && t - this.lastJump > 400) {
        if (++this.duckN >= 2) { this.state = 'duck'; this.duckN = 0; this.upN = 0; ev.push({ type: 'duck', on: true }); }
      } else this.duckN = 0;
    } else if (this.state === 'duck') {
      if (dropSh < 0.2 * s) {
        if (++this.upN >= 2) { this.state = 'idle'; this.upN = 0; ev.push({ type: 'duck', on: false }); }
      } else this.upN = 0;
    }

    // sideways: zones with hysteresis + 2-frame debounce. The player's own left appears on the RIGHT of the raw image.
    const enter = 0.6 * s, exit = 0.35 * s;
    let want = this.zone;
    if (this.zone === 0) { if (dx > enter) want = -1; else if (dx < -enter) want = 1; }
    else {
      const away = (this.zone === -1) ? dx : -dx;
      if (away < -enter) want = -this.zone; else if (away < exit) want = 0;
    }
    if (want !== this.zone) {
      if (this.cand === want) this.candN++; else { this.cand = want; this.candN = 1; }
      if (this.candN >= 2) { this.zone = want; this.candN = 0; ev.push({ type: 'lane', lane: want }); }
    } else { this.cand = this.zone; this.candN = 0; }

    // slowly follow the player if they drift (only when standing still in the middle)
    if (this.state === 'idle' && this.zone === 0 && Math.abs(riseCom) < th.disp * 0.5 && Math.abs(vel) < th.vel * 0.5 && Math.abs(dx) < 0.25) {
      const a = 0.02;
      b.hip += (f.hip - b.hip) * a; b.sh += (f.sh - b.sh) * a; b.torso += (f.torso - b.torso) * a;
      b.cx += (f.cx - b.cx) * 0.01; b.com += (f.com - b.com) * a;
      if (b.nose != null) b.nose += (f.nose - b.nose) * a;
      for (const k of ['ank', 'ankL', 'ankR']) if (f[k] != null && b[k] != null) b[k] += (f[k] - b[k]) * a;
      b.bodyH += (f.bodyH - b.bodyH) * a;
    }
    return ev;
  }
}
