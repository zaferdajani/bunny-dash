// Phone mode: the phone stands upright, the selfie camera sees the child, and the child sees themselves dressed as a
// bunny (ears, hood, onesie, gloves drawn on the live picture, following every move). Bunny, at the top, shows and says
// one simple move at a time; when the child does it, stars burst around them. Then a short dance with Bunny.
// Never a fail: a move that doesn't come within a few seconds gets "good try" and the next one.
// Only the head, shoulders and hands are needed (an upright phone close to a child rarely sees the hips).
import { COL } from '../render/stage.js';
import { musicButton } from './common.js';
import { t, state as lang } from '../core/i18n.js';
import { record, settings } from '../core/settings.js';
import { Tracker } from '../engine/tracker.js';
import * as A from '../core/audio.js';

export const PW = 720, PH = 1280;
let CAM = { x: 24, y: 400, w: 672, h: 760 };   // the live picture (its height follows the phone's shape)
const ANIM = 'assets/characters/bunny/anim/';
const SHEET = {   // which of Bunny's drawn moves to show, and the frames that loop
  clap: ['clap', [5, 6, 7, 8, 9, 2, 3, 4], 0.09], up: ['handsup', [4, 5], 0.3], head: ['head', [4, 5, 6], 0.22],
  face: ['face', [1, 2, 3, 4, 5, 6, 7, 8], 0.12], wave: ['wave', [3, 4, 5, 6], 0.14], wide: ['wide', [3, 4, 5, 6, 7], 0.18],
  hug: ['tummy', [3, 4, 5, 6], 0.2], shoulders: ['shoulders', [3, 4, 5, 6], 0.2], jump: ['jump', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.07],
  dance: ['dance', [1, 2, 3, 4, 5, 6, 7, 8], 0.11], idle: ['idle', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.12],
};
const frames = {};
function bunnyFrame(sheet, i) {
  const k = sheet + '/' + i; let im = frames[k];
  if (!im) { im = frames[k] = new Image(); im.src = new URL('../../' + ANIM + k + '.webp', import.meta.url).href; }
  return im.complete && im.naturalWidth ? im : null;
}
// the moves, in order: easy first. word = what is shown big (read it, hear it, do it)
const ROUND = [
  { id: 'up', say: 'up', word: ['HANDS UP', 'إيدين لفوق'] },
  { id: 'clap', say: 'm_clap', word: ['CLAP', 'صفّق'] },
  { id: 'head', say: 'onhead', word: ['HANDS ON HEAD', 'إيدين عالراس'] },
  { id: 'face', say: 'w_nose', word: ['TOUCH YOUR NOSE', 'المس منخارك'] },
  { id: 'wave', say: 'm_wave', word: ['WAVE', 'لوّح'] },
  { id: 'wide', say: 'm_wide', word: ['BIG WINGS', 'جناحين'] },
  { id: 'shoulders', say: 'shoulders', word: ['SHOULDERS', 'كتاف'] },
  { id: 'hug', say: 'm_hug', word: ['BIG HUG', 'حضن كبير'] },
  { id: 'jump', say: 'jump', word: ['JUMP', 'انط'] },
];
const DANCE_S = 22;
// cheers: a shuffled bag, so the same one never comes twice in a row
const CHEERS = ['yay1', 'yay2', 'yay3', 'yay4', 'yay5', 'bravo1', 'bravo2', 'bravo3', 'great', 'highfive'];
let bag = [];
const cheer = () => { if (!bag.length) bag = CHEERS.slice().sort(() => Math.random() - 0.5); return bag.pop(); };
// a short word clip for moves that have one (used once the child knows the move)
const SHORT = { head: 'head', shoulders: 'shoulders', face: 'w_nose', jump: 'JUMP' };
// how well this child knows each move: 0 = new (whole sentence), 1-2 = "Like this!", 3+ = Bunny just shows it
const KNOW = 'bd2_know';
function known(id) { try { return (JSON.parse(localStorage.getItem(KNOW) || '{}'))[id] || 0; } catch (e) { return 0; } }
function learnt(id) { try { const k = JSON.parse(localStorage.getItem(KNOW) || '{}'); k[id] = (k[id] || 0) + 1; localStorage.setItem(KNOW, JSON.stringify(k)); } catch (e) { /* ignore */ } }

// Bunny hears the child: a level meter on the microphone, on this device only. Nothing is recorded or sent.
// Echo cancellation keeps Bunny's own voice from counting as the child's.
export class Ears {
  async start() {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
      const AC = window.AudioContext || window.webkitAudioContext; this.ac = new AC();
      const src = this.ac.createMediaStreamSource(this.stream); this.an = this.ac.createAnalyser(); this.an.fftSize = 512; src.connect(this.an);
      this.buf = new Float32Array(this.an.fftSize); this.floor = 0.01; this.level = 0; this.on = true; this.talkT = 0; this.quietT = 9;
    } catch (e) { this.on = false; console.warn('no microphone', e && e.name); }
    return this.on;
  }
  update(dt) {
    if (!this.on) return false;
    this.an.getFloatTimeDomainData(this.buf); let s = 0; for (const v of this.buf) s += v * v; const rms = Math.sqrt(s / this.buf.length);
    this.level = this.level * 0.7 + rms * 0.3;
    if (this.level < this.floor * 1.5) this.floor = this.floor * 0.98 + this.level * 0.02; else this.floor = Math.min(0.05, this.floor * 1.0005);
    const loud = this.level > Math.max(0.02, this.floor * 3.2);
    if (loud) { this.talkT += dt; this.quietT = 0; } else { this.quietT += dt; if (this.quietT > 0.6) this.talkT = 0; }
    return this.talkT > 0.25;   // the child is talking
  }
  stop() { try { this.stream && this.stream.getTracks().forEach(t => t.stop()); this.ac && this.ac.close(); } catch (e) { /* ignore */ } this.on = false; }
}

// ---- the move check, from the head, shoulders and hands only; S = shoulder width ----
const V = (lm, i) => lm && lm[i] && (lm[i].v ?? 1) > 0.35;
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export class UpperChecker {
  start(id) { this.id = id; this.hold = 0; this.reps = 0; this.phase = 0; this.dirs = []; this.lastX = null; this.noseHist = []; this.done = false; this.near = false; this.close = false; this.newRep = 0; }
  update(lm, dt, tt) {
    if (this.done || !lm || !V(lm, 11) || !V(lm, 12) || !V(lm, 0)) { this.hold = Math.max(0, this.hold - dt); return this.done; }
    const L = lm[15], R = lm[16], sL = lm[11], sR = lm[12], nose = lm[0], S = Math.max(0.04, D(sL, sR));
    const hL = V(lm, 15), hR = V(lm, 16), both = hL && hR;
    const eyeY = V(lm, 2) && V(lm, 5) ? (lm[2].y + lm[5].y) / 2 : nose.y - 0.15 * S;
    let on = false; this.near = false; this.close = S > 0.5;   // close = the child fills the picture: step back
    const above = (h, sh) => h.y < sh.y - 0.1 * S;
    switch (this.id) {
      case 'up': on = both && L.y < eyeY - 0.35 * S && R.y < eyeY - 0.35 * S; this.near = !on && hL && hR && above(L, sL) && above(R, sR); break;
      case 'head': this.near = both && above(L, sL) && above(R, sR); on = both && L.y < eyeY + 0.1 * S && R.y < eyeY + 0.1 * S && L.y > eyeY - 1.3 * S && R.y > eyeY - 1.3 * S && Math.abs((L.x + R.x) / 2 - nose.x) < 0.9 * S; break;
      case 'face': on = (hL && D(L, nose) < 0.55 * S) || (hR && D(R, nose) < 0.55 * S); this.near = !on && ((hL && D(L, nose) < 1.1 * S) || (hR && D(R, nose) < 1.1 * S)); break;
      case 'shoulders': on = both && D(L, sL) < 0.55 * S && D(R, sR) < 0.55 * S; break;
      case 'wide': on = both && Math.abs(L.x - R.x) > 2.4 * S && Math.abs(L.y - sL.y) < 0.8 * S && Math.abs(R.y - sR.y) < 0.8 * S; this.near = !on && both && Math.abs(L.x - R.x) > 1.5 * S; break;
      case 'hug': on = both && D(L, sR) < 0.75 * S && D(R, sL) < 0.75 * S; break;
      case 'clap': {
        if (!both) break;
        const d = D(L, R) / S;
        if (this.phase === 0 && d < 0.45 && L.y < sL.y + 1.6 * S) this.phase = 1;
        else if (this.phase === 1 && d > 0.9) { this.phase = 0; this.reps++; this.newRep = this.reps; }
        if (this.reps >= 3) this.done = true;
        return this.done;
      }
      case 'wave': {   // a hand up by the head going side to side
        const up = [hL && L.y < sL.y - 0.2 * S ? L : null, hR && R.y < sR.y - 0.2 * S ? R : null].filter(Boolean)[0];
        if (!up) return false;
        this.near = this.dirs.length < 2;
        if (this.lastX != null) { const dx = up.x - this.lastX; if (Math.abs(dx) > 0.04 * S) { const s = Math.sign(dx); if (this.dirs[this.dirs.length - 1] !== s) this.dirs.push(s); this.lastX = up.x; } }
        else this.lastX = up.x;
        if (this.dirs.length >= 4) this.done = true;
        return this.done;
      }
      case 'jump': {   // the head pops up above where it has been resting
        this.noseHist.push({ tt, y: nose.y }); while (this.noseHist.length && tt - this.noseHist[0].tt > 1.5) this.noseHist.shift();
        const ys = this.noseHist.map(q => q.y).sort((a, b) => a - b), rest = ys[Math.floor(ys.length * 0.7)] ?? nose.y;
        if (this.noseHist.length > 6 && rest - nose.y > 0.32 * S) this.done = true;
        return this.done;
      }
    }
    this.hold = on ? this.hold + dt : Math.max(0, this.hold - dt * 2);
    if (this.hold > 0.45) this.done = true;
    return this.done;
  }
  progress() { return this.done ? 1 : this.id === 'clap' ? this.reps / 3 : this.id === 'wave' ? this.dirs.length / 4 : Math.min(1, this.hold / 0.45); }
}

export class Phone {
  constructor(app) {
    this.app = app; app.cast = null;
    // fill the whole phone: 720 wide, as tall as the screen's shape asks (no dark bands on tall phones)
    this.H = Math.max(1180, Math.min(1700, Math.round(PW * innerHeight / Math.max(1, innerWidth))));
    app.stage.setDesign(PW, this.H); CAM = { x: 24, y: 400, w: 672, h: this.H - 400 - 120 };
    for (const k of Object.keys(SHEET)) for (const i of SHEET[k][1]) bunnyFrame(SHEET[k][0], i);   // load Bunny's moves now
    this.phase = 'start'; this.pt = 0; this.i = -1; this.stars = 0; this.chk = new UpperChecker(); this.bursts = [];
    this.lm = null; this.camErr = null; this.motion = 0; this.lastLm = null;
    this.pace = 3.5;   // seconds this child usually takes; Bunny waits and hints by it
    this.hint = ''; this.hintT = 0; this.voiceHints = 0; this.listening = false; this.lostT = 0;
    this.ears = new Ears(); if (settings.listen !== false) this.ears.start();
    A.playMusic('family', 0.18);
    this.openCamera();
  }
  playable = true;
  async openCamera() {
    const app = this.app;
    try {
      // the web camera, even inside the app: the live picture has to be drawn under the bunny costume
      if (app.tracker && app.tracker.on) app.tracker.stop();
      this.prevTracker = app.tracker;
      const tr = this.tr = new Tracker(app.video); tr.maxPeople = 1; tr.wantMask = true;
      tr.onFrame(f => { if (this.tr === tr) { app.source = 'phone'; app.lastFrame = f; this.lm = f.people && f.people[0] || null; this.frameAt = performance.now(); if (f.mask && this.lm) this.dress(f.mask, this.lm); } });
      await tr.start('front');
      this.camOk = true;
    } catch (e) { console.warn('phone camera', e); this.camErr = t('camFail'); }
  }
  exit() { this.ears.stop(); if (this.tr) { this.tr.stop(); this.tr = null; } this.app.tracker = this.prevTracker || this.app.tracker; if (this.app.source === 'phone') this.app.source = 'none'; A.stopMusic(); }

  next() {
    this.i++; this.pt = 0;
    if (this.i >= ROUND.length) { this.phase = 'dance'; A.playMusic('dance', 0.45); A.say('dance'); return; }
    const m = ROUND[this.i]; this.phase = 'show'; this.chk.start(m.id); this.hint = ''; this.voiceHints = 0; this.helped = false;
    const k = known(m.id);
    if (k === 0) A.say(m.say);                                   // new move: the whole sentence
    else if (k < 3) A.say(SHORT[m.id] || 'says_show');           // knows it a little: the word, or "Like this!"
    else A.sfx('pop');                                           // knows it well: Bunny just shows it
  }
  // a short spoken tip, at most two per move and never on top of Bunny already talking
  tip(text, key) { this.hint = text; this.hintT = 2.4; if (key && this.voiceHints < 2 && !A.speaking()) { A.say(key); this.voiceHints++; } }
  update(dt) {
    this.pt += dt; this.hintT = Math.max(0, this.hintT - dt);
    const lm = this.lm && performance.now() - (this.frameAt || 0) < 700 ? this.lm : null;
    // Bunny listens: when the child starts talking, Bunny stops and waits, then carries on
    const talking = this.ears.update(dt);
    if (talking && !this.listening) { this.listening = true; if (A.speaking()) A.stopVoice(); }
    else if (!talking && this.listening && this.ears.quietT > 0.8) { this.listening = false; if (this.phase === 'do') this.pt = Math.min(this.pt, this.pace); }
    if (this.listening) return;   // the game waits while the child talks
    // can't see the child for a while: say so once, kindly
    this.lostT = lm ? 0 : this.lostT + dt;
    if (this.lostT > 2.5 && this.phase === 'do' && !this.saidLost) { this.saidLost = true; this.tip(t('pmSee'), 'see'); }
    if (lm) this.saidLost = false;
    // how much the child is moving (wrists and nose), for the dance
    if (lm && this.lastLm) { let s = 0; for (const k of [0, 15, 16]) if (V(lm, k) && V(this.lastLm, k)) s += D(lm[k], this.lastLm[k]); this.motion = this.motion * 0.9 + s * 0.1 / Math.max(dt, 0.016) * 0.016; }
    this.lastLm = lm;
    if (this.phase === 'start') { if (this.pt > 1.2 && (lm || this.pt > 6)) { A.say('hello'); this.phase = 'hello'; this.pt = 0; } return; }
    if (this.phase === 'hello') { if (this.pt > 2.5 && !A.speaking() || this.pt > 7) this.next(); return; }
    // pace: quick children get a quicker game, slower ones more time and a hint before "good try"
    const fast = this.pace < 2.2, slow = this.pace > 5;
    if (this.phase === 'show') { if (this.pt > (fast ? 0.35 : slow ? 1.2 : 0.8)) { this.phase = 'do'; this.pt = 0; } return; }
    if (this.phase === 'do') {
      const m = ROUND[this.i], c = this.chk;
      if (c.update(lm, dt, this.app.stage.time)) {
        this.stars++; record('phone', m.id, true); learnt(m.id); this.burst(); A.sfx('star');
        this.pace = this.pace * 0.7 + Math.max(0.8, this.pt) * 0.3;
        if (!A.speaking()) A.say(cheer());
        this.phase = 'yay'; this.pt = 0; this.hint = '';
      } else {
        // react to what the camera sees
        if (c.newRep) { const n = c.newRep; c.newRep = 0; if (n < 3) A.say('n' + n); this.hint = `${n}…`; this.hintT = 1.2; }   // count the claps along with the child
        else if (lm && c.close && this.hintT <= 0 && this.pt > 1.2) this.tip(t('pmBack'), 'step_back');
        else if (lm && c.near && this.hintT <= 0 && this.pt > 1) {
          const H = { up: [t('pmHigher'), 'tip_arms'], head: [t('pmOnHead'), 'onhead'], face: [t('pmNose'), 'w_nose'], wide: [t('pmWider'), 'm_wide'], wave: [t('pmSide'), null] }[m.id];
          if (H) this.tip(H[0], H[1]);
        }
        const helpAt = Math.max(3.5, this.pace * 1.4), giveUp = Math.max(8, this.pace * 2.6);
        if (!this.helped && this.pt > helpAt) { this.helped = true; this.tip(t('pmTogether'), 'together'); }   // Bunny does it with them
        if (this.pt > giveUp) { record('phone', m.id, false); this.pace = this.pace * 0.7 + giveUp * 0.3; A.say('try'); this.phase = 'yay'; this.pt = 0; this.hint = ''; }
      }
      return;
    }
    if (this.phase === 'yay') { if (this.pt > (fast ? 1.0 : slow ? 2.0 : 1.5)) this.next(); return; }
    if (this.phase === 'dance') {
      if (this.motion > 0.012 && Math.random() < dt * 3) { this.burst(0.5); if (Math.random() < 0.3) this.stars++; }
      if (this.pt > DANCE_S) { this.phase = 'end'; this.pt = 0; A.stopMusic(); A.sfx('party'); A.say('i_did'); this.burst(1.5); }
      return;
    }
  }
  burst(k = 1) {   // stars from around the child
    const c = this.head() || { x: CAM.x + CAM.w / 2, y: CAM.y + CAM.h * 0.35 };
    for (let n = 0; n < 14 * k; n++) { const a = Math.random() * Math.PI * 2, s = 240 + Math.random() * 380; this.bursts.push({ x: c.x, y: c.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 200, t: 0, c: [COL.yellow, COL.pink, COL.blue, COL.green][n % 4], r: 10 + Math.random() * 12 }); }
  }

  // ---- where a body point is on screen: the picture fills CAM (cover), mirrored like a mirror ----
  fit() {
    const v = this.app.video, vw = v.videoWidth || 720, vh = v.videoHeight || 1280;
    const s = Math.max(CAM.w / vw, CAM.h / vh); return { vw, vh, s, ox: CAM.x + (CAM.w - vw * s) / 2, oy: CAM.y + (CAM.h - vh * s) / 2 };
  }
  P(p) { const f = this._f; return { x: CAM.x + CAM.w - ((p.x * f.vw) * f.s + f.ox - CAM.x), y: p.y * f.vh * f.s + f.oy }; }
  head() { const lm = this.lm; if (!lm || !V(lm, 0)) return null; this._f = this.fit(); return this.P(lm[0]); }

  draw(g, dt) {
    const st = this.app.stage, rtl = lang.lang === 'ar';
    // background
    const gr = g.createLinearGradient(0, 0, 0, this.H); gr.addColorStop(0, '#bfe6ff'); gr.addColorStop(1, '#ffe3f1'); g.fillStyle = gr; g.fillRect(0, 0, PW, this.H);
    // ---- Bunny and the word at the top ----
    const m = ROUND[this.i], key = this.phase === 'dance' ? 'dance' : this.phase === 'end' ? 'dance' : m && (this.phase === 'show' || this.phase === 'do') ? m.id : 'idle';
    const [sheet, loop, sp] = SHEET[key] || SHEET.idle, fi = loop[Math.floor(st.time / sp) % loop.length], bf = bunnyFrame(sheet, fi);
    if (bf) { const h = this.helped && this.phase === 'do' ? 390 : 360, w = h * bf.naturalWidth / bf.naturalHeight; g.drawImage(bf, 140 - w / 2, 372 - h * (523 / 560), w, h); }
    st.panel(270, 70, 426, 250, { r: 30, fill: 'rgba(255,255,255,0.95)', border: COL.purple });
    let word = '', sub = '';
    if (this.phase === 'start' || this.phase === 'hello') { word = rtl ? 'يلّا نلعب!' : 'LET’S PLAY!'; sub = this.lm ? '' : t('pmSee'); }
    else if (m && (this.phase === 'show' || this.phase === 'do' || this.phase === 'yay')) { word = m.word[rtl ? 1 : 0]; sub = this.phase === 'yay' ? t('pmYay') : t('pmDo'); }
    else if (this.phase === 'dance') { word = rtl ? 'ارقص معي!' : 'DANCE WITH ME!'; sub = `${Math.max(0, Math.ceil(DANCE_S - this.pt))}`; }
    else if (this.phase === 'end') { word = rtl ? 'برافو!' : 'YOU DID IT!'; sub = `⭐ ${this.stars}`; }
    st.text(word, 483, 170, { size: word.length > 12 ? 46 : 62, color: COL.ink, stroke: false, maxW: 400 });
    if (this.listening) sub = t('pmListen');
    else if (this.hint && this.hintT > 0) sub = this.hint;
    if (sub) st.text(sub, 483, 260, { size: 30, color: this.listening ? COL.green : COL.purple, stroke: false, maxW: 400 });
    // progress ring under the word while the child is doing it
    if (this.phase === 'do') { g.fillStyle = '#e8e0ff'; g.fillRect(320, 296, 326, 14); g.fillStyle = COL.green; g.fillRect(320, 296, 326 * this.chk.progress(), 14); }
    // ---- the live picture, with the bunny costume on the child ----
    g.save(); g.beginPath(); roundRect(g, CAM.x, CAM.y, CAM.w, CAM.h, 34); g.clip();
    const v = this.app.video; this._f = this.fit(); const f = this._f;
    if (this.camOk && v.readyState >= 2) {
      // Safari ignores a mirrored canvas when it draws a live video (WebKit bug 244199), so the frame is first copied
      // into a plain canvas, and that copy is drawn mirrored: the same mirror image on every phone and browser
      const vc = this.vc || (this.vc = document.createElement('canvas'));
      if (vc.width !== f.vw || vc.height !== f.vh) { vc.width = f.vw; vc.height = f.vh; }
      vc.getContext('2d').drawImage(v, 0, 0, f.vw, f.vh);
      g.save(); g.translate(CAM.x + CAM.w, 0); g.scale(-1, 1); g.drawImage(vc, f.ox - CAM.x, f.oy, f.vw * f.s, f.vh * f.s);
      if (this.cc && performance.now() - this.ccAt < 600) { g.imageSmoothingQuality = 'high'; g.drawImage(this.cc, f.ox - CAM.x, f.oy, f.vw * f.s, f.vh * f.s); }
      g.restore();
    }
    else { g.fillStyle = '#2b2440'; g.fillRect(CAM.x, CAM.y, CAM.w, CAM.h); st.text(this.camErr || t('loading'), PW / 2, CAM.y + CAM.h / 2, { size: 30, color: '#fff', stroke: false, maxW: 600 }); }
    if (this.lm && this.cc && performance.now() - this.ccAt < 600) this.drawEars(g, this.lm);
    g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); roundRect(g, CAM.x, CAM.y, CAM.w, CAM.h, 34); g.stroke();
    // stars
    for (const b of this.bursts) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 700 * dt; g.globalAlpha = Math.max(0, 1 - b.t / 1.2); star(g, b.x, b.y, b.r, b.c); }
    g.globalAlpha = 1; this.bursts = this.bursts.filter(b => b.t < 1.2);
    // ---- buttons ----
    const by = this.H - 94; st.text(`⭐ ${this.stars}`, 620, by + 36, { size: 40, color: COL.orange });
    if (st.button('pm_home', '', 24, by, 84, 76, { color: COL.pink, icon: 'home', r: 22 })) this.app.goto('start');
    musicButton(this.app, PW - 108, 24);
    if (this.phase === 'end') {
      if (st.button('pm_again', t('again'), 150, by, 220, 76, { color: COL.green, size: 30 })) this.app.goto('phone');
      if (st.button('pm_tv', t('pmTV'), 384, by, 200, 76, { color: COL.blue, size: 24 })) { this.app.noPhone = true; this.app.goto('start'); }
    }
  }

  // ---- the bunny onesie made from the child's own clothes ----
  // The person outline from the body model marks every pixel of the child. Those pixels (minus the face and the
  // hands) are recoloured into white fleece that keeps the real folds and shadows (the picture's own brightness)
  // and the room's light colour, so it looks like a real hoodie onesie, legs and all. The hair becomes the hood.
  // Made at half size in camera space, then drawn mirrored with the picture.
  dress(mask, lm) {
    const v = this.app.video; if (!v.videoWidth) return;
    const K = 2, W = Math.round(mask.w / K), H = Math.round(mask.h / K);
    const sc = this.sc || (this.sc = document.createElement('canvas')), cc = this.cc || (this.cc = document.createElement('canvas'));
    if (sc.width !== W || sc.height !== H) { sc.width = cc.width = W; sc.height = cc.height = H; this.noise = null; }
    const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(v, 0, 0, W, H);
    const src = sg.getImageData(0, 0, W, H).data, cg = cc.getContext('2d'), out = cg.createImageData(W, H), o = out.data;
    if (!this.noise) { this.noise = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) this.noise[y * W + x] = (((x >> 1) * 73856093 ^ (y >> 1) * 19349663) % 1000 / 1000 - 0.5) * 0.025; }   // a soft fleece grain, 2x2 blocks
    const ok = i => lm[i] && (lm[i].v ?? 1) > 0.35, X = i => lm[i].x * W, Y = i => lm[i].y * H;
    if (!ok(0) || !ok(11) || !ok(12)) return;
    // the face (the hood's opening) as an ellipse, from eyes, ears, nose and mouth
    const ear = ok(7) && ok(8) ? Math.hypot(X(7) - X(8), Y(7) - Y(8)) : Math.hypot(X(11) - X(12), Y(11) - Y(12)) * 0.45;
    const eyeY = ok(2) && ok(5) ? (Y(2) + Y(5)) / 2 : Y(0) - ear * 0.15, mouthY = ok(9) && ok(10) ? (Y(9) + Y(10)) / 2 : Y(0) + ear * 0.3;
    const fcx = X(0), fcy = (eyeY + mouthY) / 2 + ear * 0.02, frx = ear * 0.47, fry = ear * 0.62;
    const roll = ok(2) && ok(5) ? Math.atan2(Y(2) - Y(5), X(2) - X(5)) : 0, cr = Math.cos(-roll), sr = Math.sin(-roll);
    // hands stay the child's own: a circle around each hand
    const hands = [];
    for (const [w, a, b] of [[15, 17, 19], [16, 18, 20]]) if (ok(w)) { const px = ok(a) && ok(b) ? (X(w) + X(a) + X(b)) / 3 : X(w), py = ok(a) && ok(b) ? (Y(w) + Y(a) + Y(b)) / 3 : Y(w); hands.push([px, py, Math.max(ear * 0.42, ok(b) ? Math.hypot(X(b) - X(w), Y(b) - Y(w)) * 1.15 : 0)]); }
    // the tummy patch
    const hipY = ok(23) && ok(24) ? (Y(23) + Y(24)) / 2 : (Y(11) + Y(12)) / 2 + ear * 2.6;
    const tcx = (X(11) + X(12)) / 2, tcy = (Y(11) + Y(12)) / 2 + (hipY - (Y(11) + Y(12)) / 2) * 0.58, trx = Math.abs(X(11) - X(12)) * 0.3, try_ = (hipY - (Y(11) + Y(12)) / 2) * 0.36;
    // the room's light: its average colour tints the white, and the child's own average brightness sets the shading
    let lr = 0, lg = 0, lb = 0, n = 0, bodyL = 0, bn = 0; const md = mask.data, mw = mask.w;
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const p = (y * W + x) * 4; lr += src[p]; lg += src[p + 1]; lb += src[p + 2]; n++; if (md[(y * K) * mw + x * K] > 0.5) { bodyL += 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]; bn++; } }
    lr /= n; lg /= n; lb /= n; const mx = Math.max(lr, lg, lb, 1); const tr_ = 0.82 + 0.18 * lr / mx, tg = 0.82 + 0.18 * lg / mx, tb = 0.82 + 0.18 * lb / mx;
    const room = Math.min(1, Math.max(0.78, (0.299 * lr + 0.587 * lg + 0.114 * lb) / 115));   // a dim room gives a dimmer white
    const mean = Math.max(20, bodyL / Math.max(1, bn));
    // brightness blurred over 6x6 blocks: big folds and shadows stay, small prints on the clothes disappear
    const B = 3, GW = Math.ceil(W / B), GH = Math.ceil(H / B), lum = new Float32Array(GW * GH), cnt = new Float32Array(GW * GH);
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const p = (y * W + x) * 4, gi = ((y / B) | 0) * GW + ((x / B) | 0); lum[gi] += 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]; cnt[gi]++; }
    for (let i = 0; i < lum.length; i++) lum[i] /= Math.max(1, cnt[i]);
    const lumAt = (x, y) => { const gx = Math.min(GW - 1.001, Math.max(0, x / B - 0.5)), gy = Math.min(GH - 1.001, Math.max(0, y / B - 0.5)), x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0;
      return (lum[y0 * GW + x0] * (1 - fx) + lum[y0 * GW + x0 + 1] * fx) * (1 - fy) + (lum[(y0 + 1) * GW + x0] * (1 - fx) + lum[(y0 + 1) * GW + x0 + 1] * fx) * fy; };
    // the hood: a soft dome bigger than the head, around the face opening
    const hcx = fcx, hcy = fcy - fry * 0.18, hrx = frx * 2.0, hry = fry * 1.62;
    const y0 = Math.max(0, Math.floor(hcy - hry - 2)), y1 = Math.min(H, Math.ceil(hcy + hry + 2)), x0 = Math.max(0, Math.floor(hcx - hrx - 2)), x1 = Math.min(W, Math.ceil(hcx + hrx + 2));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = y * W + x; let m = md[(y * K) * mw + x * K];
      let hood = 0, hx = 0, hy = 0;
      if (y >= y0 && y < y1 && x >= x0 && x < x1) { const ax = (x - hcx) / hrx, ay = (y - hcy) / hry, hd = Math.sqrt(ax * ax + ay * ay); hx = ax; hy = ay; if (hd < 1) hood = Math.min(1, (1 - hd) / 0.12); }
      if (hood > 0) m = Math.max(m, 0.3 + 0.7 * hood);
      if (m < 0.3) continue;
      let a = Math.min(1, (m - 0.3) / 0.35);
      // face: fully clear inside, a soft edge where the hood's lip meets the skin
      const dx = x - fcx, dy = y - fcy, ex = (dx * cr - dy * sr) / frx, ey = (dx * sr + dy * cr) / fry, e = Math.sqrt(ex * ex + ey * ey);
      if (e < 1) continue; const lip = e < 1.18 ? (e - 1) / 0.18 : 1; a *= lip;
      for (const [hx, hy, hr] of hands) { const d = Math.hypot(x - hx, y - hy) / hr; if (d < 1) { a *= Math.max(0, (d - 0.75) / 0.25); } }
      if (a <= 0.01) continue;
      const p = q * 4;
      let sh;
      if (hood > 0) sh = (1.04 - 0.16 * Math.max(0, hy) - 0.08 * hx * hx) * room + this.noise[q] * 0.6;   // the hood: lit from above, rounder at the sides
      else { sh = 0.9 + 0.5 * (lumAt(x, y) / mean - 1); sh = Math.min(1.12, Math.max(0.62, sh)) * room + this.noise[q]; }
      if (e < 1.35) sh *= 0.9 + 0.1 * Math.min(1, (e - 1.18) / 0.17);                   // the hood's lip is thicker and a little shaded
      let r = 250, gg = 247, b = 250;
      const tx = (x - tcx) / trx, ty = (y - tcy) / try_, td = tx * tx + ty * ty;
      if (td < 1) { const k = Math.min(1, (1 - td) / 0.25); r = 250 - 6 * k; gg = 247 - 47 * k; b = 250 - 30 * k; }   // pink tummy, soft edge
      o[p] = Math.min(255, r * tr_ * sh); o[p + 1] = Math.min(255, gg * tg * sh); o[p + 2] = Math.min(255, b * tb * sh); o[p + 3] = 255 * a;
    }
    cg.putImageData(out, 0, 0); this.ccAt = performance.now();
    this.hood = { fcx: fcx / W, fcy: fcy / H, frx: frx / W, fry: fry / H, hcy: hcy / H, hrx: hrx / W, hry: hry / H, roll, light: [tr_ * room, tg * room, tb * room] };
  }
  // bunny ears on the hood, shaded with the room's light, standing behind the head top
  drawEars(g, lm) {
    const h = this.hood; if (!h) return;
    const top = this.P({ x: h.fcx, y: h.hcy - h.hry * 0.82 }), c = this.P({ x: h.fcx, y: h.hcy }), side = this.P({ x: h.fcx + h.hrx, y: h.hcy });
    const fw = Math.abs(side.x - c.x) * 1.15, [lr, lg, lb] = h.light, col = (r, gg, b, k = 1) => `rgb(${Math.round(Math.min(255, r * lr * k))},${Math.round(Math.min(255, gg * lg * k))},${Math.round(Math.min(255, b * lb * k))})`;
    g.save(); g.translate(top.x, top.y); g.rotate(-h.roll);
    for (const sg of [-1, 1]) {
      g.save(); g.translate(sg * fw * 0.34, fw * 0.08); g.rotate(sg * 0.2);
      const L = fw * 1.25, Wd = fw * 0.27;
      const gr = g.createLinearGradient(-Wd, 0, Wd, 0); gr.addColorStop(0, col(235, 232, 236, 0.86)); gr.addColorStop(0.5, col(252, 250, 252)); gr.addColorStop(1, col(235, 232, 236, 0.8));
      g.shadowColor = 'rgba(40,30,60,0.25)'; g.shadowBlur = fw * 0.08; g.shadowOffsetY = fw * 0.03;
      g.fillStyle = gr; g.beginPath(); g.ellipse(0, -L * 0.5, Wd, L * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.shadowColor = 'transparent';
      const gi = g.createLinearGradient(0, -L, 0, 0); gi.addColorStop(0, col(255, 196, 214)); gi.addColorStop(1, col(240, 160, 188, 0.9));
      g.fillStyle = gi; g.beginPath(); g.ellipse(0, -L * 0.5, Wd * 0.5, L * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.restore();
  }
}

function roundRect(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
