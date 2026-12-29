// Room scan + calibration. The phone looks at the room, counts the people it can see head to toes (up to 4), and
// asks for a few easy moves so every later game fits THIS body: stand still (baseline), reach up (arm span),
// three little jumps (how small a hop to accept), one step to the side (lane width). Every step times out kindly.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, pick } from '../core/i18n.js';
import { settings, save } from '../core/settings.js';
import { fullBody } from '../engine/tracker.js';
import { Cast, GROUND, musicButton } from './common.js';
import * as A from '../core/audio.js';

const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [27, 29], [28, 30], [15, 19], [16, 20]];

// draw the camera picture (only on the phone itself, never on the TV) and/or the body points, mirrored
export function drawView(app, x, y, w, h, o = {}) {
  const st = app.stage, g = st.g, v = app.video, fr = app.lastFrame;
  const asp = (fr && fr.aspect) || 16 / 9;
  let vw = w, vh = w / asp; if (vh > h) { vh = h; vw = h * asp; }
  const vx = x + (w - vw) / 2, vy = y + (h - vh) / 2;
  g.save(); st.rrect(vx, vy, vw, vh, 24); g.clip();
  g.fillStyle = '#26304a'; g.fillRect(vx, vy, vw, vh);
  const wantPic = settings.skel && app.source === 'tracker' && !app.onTV && o.picture !== false;
  const nat = wantPic && app.tracker && app.tracker.native;
  if (nat) app.tracker.box(vx, vy, vw, vh, st);   // the app puts its live camera over this box
  const pic = !wantPic || nat ? null : (v && v.readyState >= 2 ? v : null);
  const showPic = !!pic;
  if (showPic) { g.save(); g.translate(vx + vw, vy); g.scale(-1, 1); g.drawImage(pic, 0, 0, vw, vh); g.restore(); g.fillStyle = 'rgba(20,20,50,0.18)'; g.fillRect(vx, vy, vw, vh); }
  const P = app.players;
  const people = (fr && performance.now() - P.lastFrameAt < 800) ? fr.people : [];
  people.forEach(lm => {
    let col = '#ffffff';
    for (let i = 0; i < P.n; i++) if (P.p[i].lm === lm) col = PCOL[i];
    const X = p => vx + (1 - p.x) * vw, Y = p => vy + p.y * vh;
    g.lineCap = 'round'; g.lineWidth = Math.max(4, vw * 0.012); g.strokeStyle = col;
    for (const [a, b] of BONES) { const p = lm[a], q = lm[b]; if ((p.v ?? 1) > 0.3 && (q.v ?? 1) > 0.3) { g.beginPath(); g.moveTo(X(p), Y(p)); g.lineTo(X(q), Y(q)); g.stroke(); } }
    g.fillStyle = '#fff';
    for (let i = 0; i < 33; i++) { const p = lm[i]; if ((p.v ?? 1) > 0.3) { g.beginPath(); g.arc(X(p), Y(p), Math.max(2.5, vw * 0.006), 0, Math.PI * 2); g.fill(); } }
    if ((lm[0].v ?? 1) > 0.3) { g.strokeStyle = col; g.lineWidth = Math.max(4, vw * 0.01); g.beginPath(); g.arc(X(lm[0]), Y(lm[0]), Math.abs(lm[11].x - lm[12].x) * vw * 0.42 + 6, 0, Math.PI * 2); g.stroke(); }
  });
  g.restore();
  g.strokeStyle = o.border || '#fff'; g.lineWidth = 8; st.rrect(vx, vy, vw, vh, 24); g.stroke();
  return { vx, vy, vw, vh, people };
}

const STEPS = ['find', 'still', 'up', 'hops', 'side', 'done'];
export class Scan {
  constructor(app, o) {
    this.app = app; this.next = o.next || 'hub'; this.step = 'find'; this.t = 0; this.stepT = 0; this.stable = 0; this.count = 0; this.done = [false, false, false, false];
    this.cast = new Cast(app); app.cast = this.cast; this.said = {}; this.hint = '';
    A.playMusic('menu', 0.2);
    if (app.inputKind() !== 'camera') { this.quick = true; }      // simulated players calibrate themselves quietly
    else { app.players.resetCalibration(); A.say('scan_find'); }
  }
  set(step) { this.step = step; this.stepT = 0; this.done = [false, false, false, false]; const P = this.app.players;
    if (step === 'still') { A.say('still'); }
    if (step === 'up') { A.say('scan_up'); for (let i = 0; i < P.n; i++) P.p[i].chk.start({ id: 'up', holdMs: 400 }, P.t); }
    if (step === 'hops') { A.say('hops'); for (let i = 0; i < P.n; i++) P.p[i].cls.startHopCalib(P.t); }
    if (step === 'side') { A.say('scan_side'); }
    if (step === 'done') { A.say('scan_done'); A.sfx('party'); this.app.stage.confetti(W / 2, 260, 50); }
  }
  update(dt) {
    const app = this.app, P = app.players; this.t += dt; this.stepT += dt; this.cast.update(dt);
    if (this.quick) { if (this.t > 0.3) app.goto(this.next); return; }
    const people = (app.lastFrame && P.live()) ? app.lastFrame.people : [];
    const full = people.filter(fullBody).length;
    if (this.step === 'find') {
      // hints: nobody / only part of a body / dim picture
      const vis = people.length ? people[0].reduce((s, p) => s + (p.v ?? 1), 0) / 33 : 0;
      this.hint = !people.length ? t('scan1') : full === 0 ? t('scanBack') : vis < 0.45 ? t('scanLight') : '';
      const n = Math.min(4, full);
      if (n > 0 && n === this.count) this.stable += dt; else { this.stable = 0; this.count = n; }
      if (this.stable > 2.2 && n > 0) {
        if (n !== P.n) app.setPlayers(n);
        A.say(['scan_one', 'scan_two', 'scan_three', 'scan_four'][n - 1]); A.sfx('chime');
        P.resetCalibration(); this.set('still');
      }
    } else if (this.step === 'still') {
      let all = true; for (let i = 0; i < P.n; i++) { this.done[i] = P.calibrated(i); all = all && this.done[i]; }
      if ((all && this.stepT > 1.5) || this.stepT > 14) this.set('up');
    } else if (this.step === 'up') {
      let all = true;
      for (let i = 0; i < P.n; i++) { const pl = P.p[i]; if (!this.done[i]) { const s = pl.chk.update(pl.lm, P.t, pl.events, pl.cls); if (s.done) { this.done[i] = true; A.sfx('star'); this.cast.cheer(i); pl.reach = pl.lm ? Math.abs(pl.lm[15].y - (pl.lm[11].y + pl.lm[12].y) / 2) / P.rulerOf(i) : null; } } all = all && this.done[i]; }
      if ((all && this.stepT > 1.2) || this.stepT > 9) this.set('hops');
    } else if (this.step === 'hops') {
      let all = true;
      for (let i = 0; i < P.n; i++) { const pl = P.p[i]; for (const e of pl.events) { if (e.type === 'hopcal' && e.event === 'peak') A.sfx('tick'); if (e.type === 'hopcal' && e.event === 'done') { this.done[i] = true; if (e.ok) { A.sfx('star'); this.cast.cheer(i); settings.hop['p' + i] = { thresh: e.thresh, vel: e.vel }; save(); } } } if (!pl.cls.hopOn) this.done[i] = true; all = all && this.done[i]; }
      if (all || this.stepT > 15) { for (let i = 0; i < P.n; i++) if (P.p[i].cls.hopOn) P.p[i].cls.finishHopCalib(); if (all && this.stepT > 1) A.say('hopGo'); this.set('side'); }
    } else if (this.step === 'side') {
      let all = true;
      for (let i = 0; i < P.n; i++) { for (const e of P.p[i].events) if (e.type === 'lane' && e.lane !== 0) { if (!this.done[i]) { A.sfx('star'); this.cast.cheer(i); } this.done[i] = true; } all = all && this.done[i]; }
      if ((all && this.stepT > 2.5) || this.stepT > 9) this.set('done');
    } else if (this.step === 'done' && this.stepT > 2.2) app.goto(this.next);
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    st.cover('bg/meadow_day.jpg');
    st.text(t('scanT'), W / 2, 44, { size: 40, color: COL.purple });
    // steps as dots
    STEPS.forEach((s, i) => { const on = STEPS.indexOf(this.step) >= i; g.fillStyle = on ? COL.green : 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(W / 2 - 100 + i * 40, 86, 11, 0, Math.PI * 2); g.fill(); });
    const view = drawView(app, 40, 120, 560, 380, { border: this.step === 'done' ? COL.green : '#fff' });
    // big instruction
    const msg = { find: this.hint || (this.count ? `${t('scanFound')} ${this.count} ${this.count === 1 ? t('p1') : t('pn')}` : t('scan1')), still: t('scanStill'), up: t('scanUp'), hops: t('scanHops'), side: t('scanSide'), done: t('scanDone') }[this.step];
    st.panel(40, 520, 560, 110); st.text(msg, 320, 576, { size: 34, stroke: false, maxW: 520, color: this.step === 'done' ? COL.green : COL.ink });
    if (app.tracker && app.source === 'tracker') st.text(`${app.tracker.fps()} fps · ${view.people.length ? Math.round(view.people[0].filter(p => (p.v ?? 1) > 0.3).length) : 0}/33 ${t('points')} · ${app.tracker.model}`, 320, 656, { size: 18, stroke: false, alpha: 0.7, ar: false });
    // the players' own characters copy them live: the proof that the scan works
    const L = this.cast.draw(g, { teacher: false, tags: true, area: [640, 1250, 330] });
    for (let i = 0; i < P.n; i++) {
      const a = this.cast.anchor[i]; if (!a) continue;
      const x = L.slots[i].x, y = 170;
      if (this.done[i] || this.step === 'done') st.sprite('check', x, y, 64, { center: true });
      else if (this.step === 'still') st.ring(x, y, 26, P.p[i].calibN / 45, PCOL[i]);
      else if (this.step === 'up') st.ring(x, y, 26, (P.p[i].chk.st && P.p[i].chk.st.progress) || 0, PCOL[i]);
      else if (this.step === 'hops') { const h = P.p[i].cls.hop; for (let k = 0; k < 3; k++) { g.fillStyle = h && h.peaks.length > k ? PCOL[i] : 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(x - 34 + k * 34, y, 13, 0, Math.PI * 2); g.fill(); } }
    }
    if (this.step === 'find') {
      st.text(t('players'), 1010, 560, { size: 24, color: COL.ink });
      for (let k = 1; k <= 4; k++) if (st.button('sn' + k, String(k), 880 + (k - 1) * 68, 584, 60, 56, { color: k === P.n ? COL.green : '#b9c6d8', size: 30, r: 16 })) { app.setPlayers(k); }
    }
    if (st.button('skip', t(this.step === 'find' ? 'next' : 'skip'), W - 230, H - 96, 200, 72, { color: COL.orange, size: 30 })) {
      if (this.step === 'find') { P.resetCalibration(); this.set('still'); } else if (this.step === 'done') app.goto(this.next); else this.set(STEPS[STEPS.indexOf(this.step) + 1]);
    }
    if (st.button('back', '', 22, 18, 78, 70, { icon: 'home', color: COL.blue })) app.goto('hub');
    musicButton(app, W - 100, 18, 78, 70);
    // which camera: back wide (default), back, or the front (selfie) camera; one press goes to the next
    if (app.source === 'tracker' && app.tracker) {
      const CAMS = ['wide', 'back', 'front'], name = { wide: 'camWide', back: 'camBack', front: 'camFront' };
      const now = app.camNow || settings.cam;
      if (st.button('camsw', '📷 ' + t(name[now] || 'camWide'), 112, 18, 250, 70, { color: COL.teal, size: 24 })) {
        const next = app.phoneScreen ? (now === 'front' ? 'back' : 'front') : CAMS[(CAMS.indexOf(now) + 1) % CAMS.length];
        app.camNow = next;
        if (app.phoneScreen) app.camThisTime = next; else { settings.cam = next; save(); }   // phone screen: this session only
        app.tracker.openCamera(next).catch(e => console.warn(e));
      }
      // while the scan is on screen the app may zoom in to frame the players well; games then keep that framing fixed
      if (app.tracker.native) app.tracker.autoZoom(true);
    }
  }
  exit() { const tr = this.app.tracker; if (tr && tr.native) tr.autoZoom(false); }
}
