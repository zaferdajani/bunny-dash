// Start page, like a kids' game: Bunny and one big round play button, nothing else for the child.
// One tap (browsers need it before any sound) and the game picks how to play by itself: an upright phone goes to
// Phone mode (selfie camera), anything else plays with the camera on this screen (mirrored to a TV or not).
// If the camera can't open, it plays by touch. TV pairing, no-camera and demo live in the grown-ups corner.
// On the TV page it shows the pairing number and waits for the phone.
import { W, H, COL } from '../render/stage.js';
import { Character } from '../render/cutout.js';
import { t, state as lang, setLang } from '../core/i18n.js';
import { settings, save } from '../core/settings.js';
import { newCode } from '../engine/link.js';
import * as A from '../core/audio.js';
import { musicButton } from './common.js';

export class Start {
  constructor(app, o) {
    this.app = app; this.bunny = new Character('bunny'); this.step = o.step === 'code' ? 'code' : 'tap'; this.msg = ''; this.code = ''; this.busy = false; this.t = 0;
    if (app.role === 'screen') {
      this.step = 'tv';
      const again = app.link.role === 'screen' && app.link.code && app.link.state !== 'off';   // back on the code screen: same number, still listening
      this.tvCode = again ? app.link.code : (app.q.get('tv') || '').match(/^\d{4}$/) ? app.q.get('tv') : newCode();
      app.link.onState = s => { if (s === 'taken') { this.tvCode = newCode(); app.link.close(); app.link.host(this.tvCode); } if (s === 'open') { A.say('tv_ok'); } };
      if (!again) app.link.host(this.tvCode);
      if (o.code === 'fresh' && again) { this.tvCode = newCode(); app.link.close(); app.link.host(this.tvCode); }
    }
  }
  update(dt) {
    this.t += dt; this.bunny.show('wave', { anim: true, loop: true }); this.bunny.talk(A.voiceLevel()); this.bunny.update(dt);
    const app = this.app;
    if (app.demo && this.t > 0.2) { app.demo = false; app.useSim(app.players.n, true); app.goto('hub'); }
    // the phone is already on the TV (Screen Mirroring, screen share, HDMI) while the number is being typed: no number needed
    if ((app.onTV || app.mirrored) && this.step === 'code' && !this.busy) { this.tvT = (this.tvT || 0) + dt; this.msg = t('tvFound'); if (this.tvT > 1.5) this.playHere(); } else this.tvT = 0;
    if (this.failT != null) { this.failT -= dt; if (this.failT <= 0) { this.failT = null; this.noCamera(false); } }
    if (this.step === 'tv' && app.link.state === 'open' && app.source === 'link') { this.goT = (this.goT || 0) + dt; if (this.goT > 1.2) app.goto('hub'); }
  }
  // the one play button: sound on, then the right way to play for this device
  go() {
    const app = this.app; if (this.busy) return;
    A.unlock(); A.preloadSfx(['chime', 'star', 'pop', 'tick', 'jump', 'great', 'boop', 'party']); A.playMusic('theme', 0.3, 'menu');
    if (!app.welcomed) { A.say('welcome'); app.welcomed = true; }
    if (app.q.has('nocam')) { this.noCamera(false); return; }   // ?nocam: touch play (also used by the automatic tests)
    const upright = innerHeight > innerWidth * 1.15 && !app.onTV && !app.mirrored;
    if (upright && !app.noPhone) { app.goto('phone'); return; }
    this.playHere();
  }
  async playHere() {
    const app = this.app; if (this.busy) return; this.busy = true; this.msg = t('loading');
    try { await app.startCamera(); app.goto('scan', { next: 'hub' }); }
    catch (e) { console.warn(e); this.msg = t('camFail'); this.failT = 2.2; }   // no camera: play by touch in a moment
  }
  noCamera(auto) { const app = this.app; app.useSim(auto ? Math.max(2, app.players.n) : 1, auto); app.goto('hub'); }
  async joinTv() {
    const app = this.app; if (this.busy || this.code.length < 4) return; this.busy = true; this.msg = t('loading');
    app.role = 'sensor'; app.goto('sensor', { code: this.code });
  }
  draw(g) {
    const app = this.app, st = app.stage;
    st.cover('bg/meadow_day.jpg');
    this.bunny.draw(g, this.step === 'code' ? 190 : 250, 640, 400);
    const cx = 800;
    st.text(t('title'), cx, 96, { size: 112, color: COL.pink, sw: 22 });
    st.text(t('sub'), cx, 178, { size: 46, color: COL.purple });
    if (this.step === 'tap') {
      const r = 128 + Math.sin(this.t * 3) * 5, bx = cx, by = 400;   // one big round play button, gently breathing
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(bx, by, r + 26, 0, Math.PI * 2); g.fill();
      if (st.button('start', '', bx - r, by - r, r * 2, r * 2, { color: COL.green, r })) this.go();
      g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 6; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(bx - r * 0.3, by - r * 0.45); g.lineTo(bx + r * 0.5, by); g.lineTo(bx - r * 0.3, by + r * 0.45); g.closePath(); g.stroke(); g.fill();
      if (this.msg) st.text(this.msg, bx, by + r + 60, { size: 30, color: COL.purple, stroke: false, maxW: 700 });
      if (st.button('lang', lang.lang === 'ar' ? 'English' : 'عربي', 24, 24, 150, 60, { color: COL.pink, size: 30 })) { settings.lang = lang.lang === 'ar' ? 'en' : 'ar'; setLang(settings.lang); save(); }
      if (st.button('gear', '', W - 102, 18, 84, 76, { icon: 'gear', color: '#9ad7ff', hold: 1 })) app.openParent();
      musicButton(app, W - 196, 18);
      if (st.useFocus && !st.focus) st.focus = 'start';
    } else if (this.step === 'code') {
      st.panel(cx - 330, 210, 660, 480);
      st.text(t('useTvSub'), cx, 246, { size: 26, stroke: false, maxW: 620 });
      for (let i = 0; i < 4; i++) { st.panel(cx - 190 + i * 98, 276, 86, 96, { r: 18, fill: '#f3ecff', border: i === this.code.length ? COL.purple : '#d9ccff' }); if (this.code[i]) st.text(this.code[i], cx - 147 + i * 98, 326, { size: 64, stroke: false }); }
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '<', '0', 'ok'];
      keys.forEach((k, i) => {
        const x = cx - 240 + (i % 6) * 82, y = 396 + Math.floor(i / 6) * 86;
        if (st.button('k' + k, k === '<' ? '⌫' : k === 'ok' ? '' : k, x, y, 72, 72, { color: k === 'ok' ? COL.green : k === '<' ? COL.orange : COL.blue, size: 40, icon: k === 'ok' ? 'check' : null, r: 18 })) {
          if (k === '<') this.code = this.code.slice(0, -1); else if (k === 'ok') this.joinTv(); else if (this.code.length < 4) this.code += k;
        }
      });
      if (st.button('codeback', t('back'), cx - 300, 590, 180, 70, { color: COL.pink, size: 28 })) this.step = 'tap';
      // a phone browser can't tell that it is being mirrored: say what to do instead of typing a number
      if (!this.app.onTV && !this.app.mirrored) st.text(t('mirroringHint'), cx, 706, { size: 20, stroke: false, maxW: 900 });
      if ('PresentationRequest' in window && st.button('cast', 'CAST', cx + 120, 590, 180, 70, { color: COL.purple, size: 28, icon: 'right' })) this.cast();
      if (this.msg) st.text(this.msg, cx, 676, { size: 22, stroke: false, color: COL.red });
    } else if (this.step === 'tv') {
      st.panel(cx - 350, 220, 700, 400);
      st.text(t('tvCode'), cx, 262, { size: 28, stroke: false, maxW: 660 });
      const url = (location.host + location.pathname).replace(/(index|tv)\.html$/, '');
      st.text(url, cx, 308, { size: 30, color: COL.blue, stroke: false, maxW: 660, ar: false });
      for (let i = 0; i < 4; i++) { st.panel(cx - 220 + i * 114, 346, 100, 124, { r: 20, fill: '#fff6d8', border: COL.yellow }); st.text(this.tvCode[i], cx - 170 + i * 114, 410, { size: 92, color: COL.orange, stroke: false, ar: false }); }
      const ok = app.link.state === 'open';
      st.text(ok ? t('tvOk') : t('tvWait'), cx, 512, { size: 34, color: ok ? COL.green : COL.ink, stroke: false, alpha: ok ? 1 : 0.6 + 0.4 * Math.sin(this.t * 3) });
      if (!A.audioState.unlocked) st.text(t('soundOn'), cx, 566, { size: 24, color: COL.purple, stroke: false });
      if (st.button('tvnocam', t('noCam'), cx - 200, 636, 400, 64, { color: COL.orange, size: 24 })) { A.unlock(); this.noCamera(false); }
      if (st.button('tvnew', t('newCode'), cx + 360, 560, 200, 60, { color: COL.purple, size: 22 })) app.goto('start', { code: 'fresh' });
    }
  }
  key(k) { if (k === 'Enter' && this.step === 'tv') A.unlock(); if (this.step === 'code' && /^\d$/.test(k) && this.code.length < 4) this.code += k; }
  // Chrome can open the TV page on a Cast device / second display by itself (Presentation API)
  async cast() {
    try {
      const code = newCode(), url = new URL('index.html?tv=' + code, location.href).href;
      const req = new PresentationRequest([url]); await req.start();
      this.code = code; this.joinTv();
    } catch (e) { this.msg = 'Cast: ' + (e && e.message || e); }
  }
}
