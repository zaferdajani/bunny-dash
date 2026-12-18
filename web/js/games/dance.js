// DANCE PARTY: Bunny holds a dance move, the big word names it, and each player's own character glows when their
//   body matches. With 2-4 players it is a friendly battle: everyone who copies gets a star, the closest copy
//   also gets the crown for that move.
// FREEZE DANCE: dance while the music plays, stand like a statue when it stops. (Stopping on a signal is the
//   skill; nobody is ever "out".)
import { W, H, COL, PCOL } from '../render/stage.js';
import { P as STICK, DANCE } from '../core/rig.js';
import { similarity, motion } from '../core/pose.js';
import { t, state as lang } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, bigWord, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import * as A from '../core/audio.js';

const GOOD = 0.72, SHOW = { UP: 'up', HEAD: 'head' };
export class Dance {
  constructor(app, o) {
    this.app = app; this.freeze = o.id === 'freeze'; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.phase = 'intro'; this.pt = 0; this.mi = -1; this.best = [0, 0, 0, 0]; this.sim = [0, 0, 0, 0]; this.got = []; this.crowns = [0, 0, 0, 0]; this.crown = -1; this.ended = false;
    this.beat = 0.5; this.beats = settings.level === 'little' ? 6 : 4; this.total = settings.level === 'big' ? 16 : 12;
    this.round = 0; this.rounds = settings.level === 'little' ? 5 : 7; this.prev = []; this.energy = [0, 0, 0, 0]; this.moved = [];
    A.playMusic('dance', 0.4); this.cast.bunnyShow('dance'); A.say(this.freeze ? 'freeze_intro' : (app.players.n > 1 ? 'danceBattle' : 'dance'));
  }
  playable = true;
  move() { return DANCE[this.mi % DANCE.length]; }
  startMove(i) { this.mi = i; this.phase = 'move'; this.pt = 0; this.best = [0, 0, 0, 0]; this.got = [false, false, false, false]; const m = this.move(); this.cast.bunnyShow(SHOW[m[0]] || m[0], 'd' + i); A.drum('kick', 0.25); }
  want(i) {
    if (this.freeze) return this.phase === 'dance' ? { key: 'dance' + this.round, loop: ['wiggle', 'jacks', 'clap', 'wave'][(i + this.round) % 4] } : null;
    return this.phase === 'move' ? { key: 'm' + this.mi, pose: this.move()[0], react: 0.3 + 0.2 * i } : null;
  }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.presence.update(dt)) return;
    this.pt += dt;
    // how much each player is moving (body units per second, smoothed)
    for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (pl.pose && this.prev[k] && pl.pose !== this.prev[k]) { const m = motion(this.prev[k], pl.pose) / Math.max(dt, 1 / 60); this.energy[k] += (Math.min(6, m) - this.energy[k]) * Math.min(1, dt * 6); } else if (!pl.lm) this.energy[k] *= 0.9; this.prev[k] = pl.pose; }
    if (this.freeze) return this.updateFreeze(dt);
    if (this.phase === 'intro') { if (this.pt > 2.4) this.startMove(0); return; }
    if (this.phase === 'move') {
      const target = STICK[this.move()[0]], dur = this.beat * this.beats;
      for (let k = 0; k < P.n; k++) {
        const pl = P.p[k]; this.sim[k] = pl.pose && pl.lm ? similarity(pl.pose.pose, target) : 0;
        if (this.pt > this.beat) { this.best[k] = Math.max(this.best[k], this.sim[k]); if (!this.got[k] && this.sim[k] >= GOOD) { this.got[k] = true; praise(app, this.cast, k, { quiet: true, voice: false }); record(app.gameId, 'dance_' + this.move()[0], true); } }
        if (this.sim[k] >= GOOD) this.cast.glow[k] = Math.max(this.cast.glow[k], 0.7);
      }
      if (Math.floor(this.pt / this.beat) !== Math.floor((this.pt - dt) / this.beat)) A.drum(Math.floor(this.pt / this.beat) % 2 ? 'clap' : 'kick', 0.14);
      if (this.pt >= dur) {
        // the crown: the best copy by a clear margin (ties share nothing, nobody loses anything)
        if (P.n > 1 && settings.crowns) { let who = -1, b = -1, tie = false; for (let k = 0; k < P.n; k++) { const s = this.best[k]; if (s > b + 0.03) { b = s; who = k; tie = false; } else if (Math.abs(s - b) <= 0.03) tie = true; } this.crown = (!tie && b >= GOOD) ? who : -1; if (this.crown >= 0) this.crowns[this.crown]++; }
        for (let k = 0; k < P.n; k++) if (!this.got[k] && P.seen(k)) record(app.gameId, 'dance_' + this.move()[0], false);
        if (this.mi + 1 < this.total) this.startMove(this.mi + 1);
        else { this.phase = 'end'; this.ended = true; this.cast.bunnyShow('cheer'); A.sfx('party'); A.say('we_did'); app.stage.confetti(W / 2, 240, 70); }
      }
    }
  }
  updateFreeze(dt) {
    const app = this.app, P = app.players;
    if (this.phase === 'intro') { if (this.pt > 1.5 && !A.speaking() || this.pt > 7) this.startDance(); return; }
    if (this.phase === 'dance') {
      for (let k = 0; k < P.n; k++) if (this.energy[k] > 1.2) this.cast.glow[k] = Math.max(this.cast.glow[k], 0.35);
      if (this.pt > this.len) { this.phase = 'freeze'; this.pt = 0; this.moved = [false, false, false, false]; A.pauseMusic(true); A.sfx('boop'); A.say('freeze'); this.cast.bunnyShow('TPOSE'); this.hold = settings.level === 'little' ? 2.2 : settings.level === 'kid' ? 3 : 4; }
      return;
    }
    if (this.phase === 'freeze') {
      // half a second of grace to come to a stop, then stillness counts
      if (this.pt > 0.7) for (let k = 0; k < P.n; k++) if (this.energy[k] > 1.0) this.moved[k] = true;
      if (this.pt > this.hold + 0.7) {
        let any = false; for (let k = 0; k < P.n; k++) if (P.seen(k) || app.inputKind() !== 'camera') { const ok = !this.moved[k]; record('freeze', 'freeze', ok); if (ok) { any = true; praise(app, this.cast, k, { voice: false }); } }
        if (any) A.say('freeze_ok');
        this.phase = 'gap'; this.pt = 0; A.pauseMusic(false);
      }
      return;
    }
    if (this.phase === 'gap' && this.pt > 1.8) { this.round++; if (this.round >= this.rounds) { this.phase = 'end'; this.ended = true; this.cast.bunnyShow('cheer'); A.sfx('party'); A.say('i_did'); app.stage.confetti(W / 2, 240, 70); } else this.startDance(); }
  }
  startDance() { this.phase = 'dance'; this.pt = 0; this.len = 5 + Math.random() * 5; this.cast.bunnyShow(['dance', 'disco', 'clap'][this.round % 3]); A.say('freeze_go'); A.pauseMusic(false); }
  exit() { A.pauseMusic(false); }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, 'dance_night');
    this.cast.draw(g, { crown: this.phase === 'move' && this.pt < 1.2 ? this.crown : -1 });
    if (this.freeze) {
      if (this.phase === 'dance') bigWord(app, t('dance'), { color: COL.yellow, y: 220, size: 110 });
      if (this.phase === 'freeze') { bigWord(app, t('freeze'), { color: '#9adfff', y: 220, size: 130 }); for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (a) st.ring(a.x, GROUND + 62, 20, this.moved[k] ? 0 : Math.min(1, Math.max(0, this.pt - 0.7) / this.hold), this.moved[k] ? '#ccc' : PCOL[k]); } }
      for (let r = 0; r < this.rounds; r++) { g.fillStyle = r < this.round ? COL.green : r === this.round ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (this.rounds - 1) * 15 + r * 30, H - 50, 8, 0, Math.PI * 2); g.fill(); }
    } else if (this.phase === 'move') {
      const m = this.move(); bigWord(app, lang.lang === 'ar' ? m[2] : m[1], { color: COL.yellow, y: 214, size: 96 });
      for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (!a) continue; if (this.got[k]) st.sprite('star', a.x, GROUND + 62, 46, { center: true }); else st.ring(a.x, GROUND + 62, 20, Math.max(0, (this.sim[k] - 0.4) / (GOOD - 0.4)), PCOL[k]); }
      st.bar(W / 2 - 220, H - 26, 440, 12, this.pt / (this.beat * this.beats), COL.pink);
      const n = this.total; for (let k = 0; k < n; k++) { g.fillStyle = k < this.mi ? COL.green : k === this.mi ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (n - 1) * 13 + k * 26, H - 50, 7, 0, Math.PI * 2); g.fill(); }
    }
    hud(app, { title: t(this.freeze ? 'g_freeze' : (P.n > 1 ? 'battle' : 'g_dance')), titleColor: '#fff' });
    this.presence.draw();
    if (this.phase === 'end') { let c = -1; if (P.n > 1 && !this.freeze) { const mx = Math.max(...this.crowns); if (mx > 0 && this.crowns.filter(x => x === mx).length === 1) c = this.crowns.indexOf(mx); } const e = endScreen(app, this.cast, { crown: c }); if (e === 'again') app.goto(app.gameId); if (e === 'home') app.goto('hub'); }
  }
}
