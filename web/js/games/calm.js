// CALM CORNER: a gentle way to end. Slow stretches and three small yoga shapes to a lullaby, with a breathing
// circle (in for four, out for four). No timer bar, no confetti, no counting: only a soft glow when a shape matches.
import { W, H, COL } from '../render/stage.js';
import { P as STICK, CALM } from '../core/rig.js';
import { similarity } from '../core/pose.js';
import { t, state as lang } from '../core/i18n.js';
import { record } from '../core/settings.js';
import { Cast, hud, Presence, endScreen, backdrop } from './common.js';
import * as A from '../core/audio.js';

export class Calm {
  constructor(app) {
    this.app = app; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.i = -1; this.pt = 0; this.phase = 'intro'; this.len = 8; this.got = []; this.ended = false; this.breath = 0;
    A.playMusic('lullaby', 0.42); this.cast.bunnyIdle(); A.say('calm');
  }
  want(i) { return this.phase === 'move' ? { key: 'c' + this.i, pose: CALM[this.i][0], react: 1.2 + i * 0.3 } : null; }
  start(i) { this.i = i; this.phase = 'move'; this.pt = 0; this.got = [false, false, false, false]; this.cast.bunnyShow(CALM[i][0], 'c' + i); }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt); this.breath += dt;
    if (this.presence.update(dt)) return;
    this.pt += dt;
    const ph = (this.breath % 8) / 8; if (Math.floor(this.breath / 4) !== Math.floor((this.breath - dt) / 4) && this.phase === 'move' && !A.speaking()) A.say(ph < 0.5 ? 'calm_in' : 'calm_out');
    if (this.phase === 'intro') { if (this.pt > 5) this.start(0); return; }
    if (this.phase === 'move') {
      const target = STICK[CALM[this.i][0]], still = CALM[this.i][0] === 'STAND';
      for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (!pl.pose || !pl.lm) continue; const s = similarity(pl.pose.pose, target); if (s >= 0.68 && !still) { this.cast.glow[k] = Math.max(this.cast.glow[k], 0.55); if (!this.got[k] && this.pt > 2) { this.got[k] = true; pl.stars++; record('calm', 'calm_' + CALM[this.i][0], true); A.bell(79, 1.2, 0.08); } } }
      if (this.pt > this.len) { if (this.i + 1 < CALM.length) this.start(this.i + 1); else { this.phase = 'end'; this.ended = true; this.cast.bunnyIdle(); A.say('calm_end'); } }
    }
  }
  draw(g) {
    const app = this.app, st = app.stage;
    backdrop(app, 'calm_starry');
    // the breathing circle
    const ph = (this.breath % 8) / 8, k = ph < 0.5 ? ph * 2 : 2 - ph * 2, e = k * k * (3 - 2 * k), r = 44 + 50 * e, cy = 236;
    const grad = g.createRadialGradient(W / 2, cy, r * 0.2, W / 2, cy, r); grad.addColorStop(0, 'rgba(190,225,255,0.85)'); grad.addColorStop(1, 'rgba(190,225,255,0.12)');
    g.fillStyle = grad; g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.fill();
    st.text(t(ph < 0.5 ? 'breatheIn' : 'breatheOut'), W / 2, cy, { size: 24, color: '#35406b', stroke: 'rgba(255,255,255,0.7)', sw: 5 });
    this.cast.draw(g, {});
    if (this.phase === 'move') st.text(lang.lang === 'ar' ? CALM[this.i][2] : CALM[this.i][1], W / 2, 112, { size: 54, color: '#fff7c9', stroke: '#35406b', sw: 12 });
    hud(app, { title: t('g_calm'), titleColor: '#fff', stars: false });
    this.presence.draw();
    if (this.phase === 'end') { const e2 = endScreen(app, this.cast, { title: t('allDone') }); if (e2 === 'again') app.goto('calm'); if (e2 === 'home') app.goto('hub'); }
  }
}
