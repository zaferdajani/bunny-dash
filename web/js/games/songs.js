// Our Songs: ten original Arabic children's songs (studio recordings owned by the game's creator).
// Each song comes in three versions and the grown-ups choose once in settings: with music, duf only, or voice only
// (music-free nasheed). While a song plays, its words are shown line by line; when a line asks for a move
// ("clap like this", "put it on your head"), Bunny shows it and each child's try is counted. Never a fail.
import { W, H, COL } from '../render/stage.js';
import { MOVES, } from '../core/rig.js';
import { t, rtl, state as lang } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import { SONGS, songFile } from '../core/songs_ar.js';
import * as A from '../core/audio.js';

const BG = ['meadow_day', 'meadow_sunset', 'meadow_day', 'meadow_sunset'];

export class Songs {
  constructor(app, o) {
    this.app = app; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.picking = true; this.si = -1; this.li = -1; this.done = []; this.stars = []; this.ended = false; this.t0 = null; this.paused = 0;
    A.playMusic('menu', 0.2); this.cast.bunnyShow('wave');
    if (o && o.song != null) this.choose(o.song);
  }
  playable = true;
  exit() { A.stopClip(); }
  get song() { return SONGS[this.si]; }
  choose(i) {
    this.si = i; this.picking = false; this.li = -1; this.ended = false; this.t0 = null; this.stars = [];
    this.path = songFile(this.song, settings.songStyle || 'music');
    A.stopMusic(); A.preloadClip(this.path); this.wait = 0;
    this.cast.bunnyShow('wave');
  }
  time() { return this.t0 == null ? 0 : A.now() - this.t0; }
  line() { return this.li >= 0 ? this.song.lines[this.li] : null; }
  move() { const l = this.line(); return l && l[3] && MOVES[l[3]] ? l[3] : null; }
  want(i) {
    const m = this.move(); if (!m || this.done[i]) return null; const M = MOVES[m];
    return M.reps ? { key: 'l' + this.li, loop: m } : { key: 'l' + this.li, move: M.check === 'duck' ? 'duck' : M.check, react: 0.5 };
  }
  assist() { const P = this.app.players; if (this.move()) for (let k = 0; k < P.n; k++) if (!this.done[k]) this.hit(k); }
  hit(k) { this.done[k] = true; this.stars[k] = (this.stars[k] || 0) + 1; praise(this.app, this.cast, k, { voice: false, quiet: true }); }
  startLine(i) {
    const P = this.app.players; this.li = i; const m = this.move();
    for (let k = 0; k < P.n; k++) this.done[k] = false;
    if (m) {
      const M = MOVES[m]; this.cast.bunnyShow(m, 'l' + i);
      for (let k = 0; k < P.n; k++) P.p[k].chk.start({ id: M.check, reps: M.reps ? 2 : 0, holdMs: Math.min(M.holdMs || level().hold, 600) }, P.t);
    } else this.cast.bunnyIdle();   // between moves Bunny just bounces to the music
  }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.picking) return;
    // everyone walked away: the song stops where it is and picks up from the same place when they come back
    if (this.presence.update(dt)) { if (this.t0 != null) { this.paused = this.time(); A.stopClip(); this.t0 = null; this.resume = true; } return; }
    if (this.ended) return;
    if (this.t0 == null) {
      this.wait += dt;
      if (!A.hasClip(this.path)) A.preloadClip(this.path);   // the sound may have been locked when the song was picked
      if (A.hasClip(this.path) && !A.speaking()) { this.t0 = A.playClip(this.path, 1, 0.95, this.resume ? Math.max(0, this.paused - 1) : 0); this.resume = false; }
      return;
    }
    const s = this.song, tm = this.time();
    let i = this.li; while (i + 1 < s.lines.length && tm >= s.lines[i + 1][0]) i++;
    if (i !== this.li) this.startLine(i);
    const m = this.move(), l = this.line();
    if (m && tm <= l[1] + 1.2) for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (!this.done[k] && pl.lm) { const st = pl.chk.update(pl.lm, P.t, pl.events, pl.cls); if (st.done) { this.hit(k); record('songs', m, true); } } }
    if (tm >= s.dur - 0.3) { this.ended = true; A.stopClip(); this.cast.bunnyShow('cheer'); A.sfx('party'); app.stage.confetti(W / 2, 240, 60); A.say('i_did'); }
  }

  drawPicker(g, st) {
    st.text(t('songsPick'), W / 2, 150, { size: 46, color: COL.purple });
    const cols = 5, cw = 230, ch = 170, gap = 22, x0 = W / 2 - (cols * cw + (cols - 1) * gap) / 2, y0 = 200;
    SONGS.forEach((s, i) => {
      const c = i % cols, r = Math.floor(i / cols); let x = x0 + c * (cw + gap); if (rtl()) x = W - x - cw; const y = y0 + r * (ch + gap);
      if (st.button('song_' + i, '', x, y, cw, ch, { color: s.color })) this.choose(i);
      st.sprite(s.icon, x + cw / 2, y + 62, 84, { center: true });
      st.text(s.title[1], x + cw / 2, y + 128, { size: 28, stroke: false, color: '#fff', maxW: cw - 20, ar: true });
      if (lang.lang !== 'ar') st.text(s.title[0], x + cw / 2, y + 156, { size: 17, stroke: false, color: 'rgba(255,255,255,0.9)', maxW: cw - 20 });
    });
    const style = settings.songStyle || 'music';
    st.text(t('songStyle_' + style), W / 2, y0 + 2 * (ch + gap) + 30, { size: 22, stroke: false, color: COL.ink });
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, this.si >= 0 ? BG[this.si % BG.length] : 'meadow_day');
    if (this.picking) { this.drawPicker(g, st); hud(app, { title: t('g_songs') }); return; }
    this.cast.draw(g, {});
    const l = this.line(), m = this.move(), tm = this.time();
    if (this.t0 == null && !this.ended) st.text(this.song.title[1], W / 2, 220, { size: 70, color: this.song.color, ar: true });
    if (l && !this.ended) {
      // the line being sung, word by word: words light up as the singer reaches them
      const words = l[2].split(' '), sizes = words.map(w => st.measure(w, 44, true) + 20), total = sizes.reduce((a, b) => a + b, 0);
      const frac = Math.max(0, Math.min(1, (tm - l[0]) / Math.max(0.5, (l[1] - l[0])))), lit = Math.ceil(frac * words.length);
      st.panel(W / 2 - total / 2 - 30, 124, total + 60, 84, { r: 34 });
      let x = W / 2 + total / 2;   // Arabic reads right to left
      words.forEach((w, k) => { const wd = sizes[k]; st.text(w, x - wd / 2, 166, { size: 44, color: k < lit ? this.song.color : COL.ink, stroke: false, ar: true }); x -= wd; });
      if (m) {
        const M = MOVES[m];
        st.text(lang.lang === 'ar' ? M.ar : M.en, W / 2, 262, { size: 64, color: COL.orange, sw: 14, ar: lang.lang === 'ar' });
        for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (a && this.done[k]) st.sprite('check', a.x, GROUND + 62, 44, { center: true }); }
      }
    }
    // how far through the song
    const f = Math.min(1, tm / this.song.dur); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(W / 2 - 240, H - 58, 480, 12); g.fillStyle = this.song.color; g.fillRect(rtl() ? W / 2 + 240 - 480 * f : W / 2 - 240, H - 58, 480 * f, 12);
    const r = hud(app, { title: this.song.title[lang.lang === 'ar' ? 1 : 0], did: !!m, stars: true });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.ended) { const e = endScreen(app, this.cast); if (e === 'again') app.goto('songs', { song: this.si }); if (e === 'home') app.goto('songs'); }
  }
}
