// Our Songs: ten original Arabic children's songs (studio recordings owned by the game's creator).
// Each song comes in three versions and the grown-ups choose once in settings: with music, duf only, or voice only
// (music-free nasheed). While a song plays, its words are shown line by line; when a line asks for a move
// ("clap like this", "put it on your head"), Bunny shows it and each child's try is counted. Never a fail.
import { W, H, COL } from '../render/stage.js';
import { MOVES, } from '../core/rig.js';
import { t, rtl, state as lang } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import { SONGS, BEATS, songFile } from '../core/songs_ar.js';
import { DEMOS } from '../core/rig.js';
import * as A from '../core/audio.js';
import { drawCostume, loadCostume, costumeHas } from '../core/face.js';

// Bunny is drawn, not a puppet: every move is a 10-frame key-frame sheet of Bunny made from her model sheet (same size,
// same ground line in every frame), cut into frames. Each move plays its "in" frames over the first beat of its line,
// then loops its "loop" frames over `beats` beats of the song; `abs` loops are locked to the song's beat itself, so for
// the clap the frame where the paws meet (the first loop frame) is drawn exactly on every beat.
const MOTION = {
  clap: { sheet: 'clap', loop: [5, 6, 7, 8, 9, 2, 3, 4], beats: 1, abs: true },
  wave: { sheet: 'wave', in: [1, 2], loop: [3, 4, 5, 6], beats: 2 },
  up: { sheet: 'handsup', in: [1, 2, 3], loop: [4, 5], beats: 2 },
  down: { sheet: 'handsup', in: [6, 7, 8], loop: [9], beats: 1 },
  headw: { sheet: 'head', in: [1, 2, 3], loop: [4, 5, 6], beats: 2 },
  shoulders: { sheet: 'shoulders', in: [1, 2], loop: [3, 4, 5, 6], beats: 2 },
  knees: { sheet: 'knees', in: [1, 2], loop: [3, 4, 5, 6], beats: 2 },
  toes: { sheet: 'toes', in: [1, 2, 3], loop: [4, 5, 6], beats: 2 },
  face: { sheet: 'face', loop: [1, 2, 3, 4, 5, 6, 7, 8], beats: 8 },
  hug: { sheet: 'tummy', in: [1, 2], loop: [3, 4, 5, 6], beats: 2 },
  jump: { sheet: 'jump', loop: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], beats: 2, abs: true },
  stomp: { sheet: 'march', loop: [1, 2, 3, 4, 5, 6, 7, 8], beats: 4, abs: true },
  turn: { sheet: 'turn', in: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], inBeats: 4, loop: [9], beats: 1 },
  wide: { sheet: 'wide', in: [1, 2], loop: [3, 4, 5, 6, 7], beats: 4 },
  none: { sheet: 'dance', loop: [1, 2, 3, 4, 5, 6, 7, 8], beats: 4, abs: true },
};
const SHEETS = {};
function loadSheets() {
  for (const m of Object.values(MOTION)) if (!SHEETS[m.sheet]) SHEETS[m.sheet] = Array.from({ length: 10 }, (_, i) => { const im = new Image(); im.src = `assets/characters/bunny/anim/${m.sheet}/${i}.webp`; return im; });
}
const FRAME_GROUND = 523 / 560;   // where the feet stand in every frame (same for every sheet)
const BG = ['meadow_day', 'meadow_sunset', 'meadow_day', 'meadow_sunset'];

export class Songs {
  constructor(app, o) {
    this.app = app; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.picking = true; this.si = -1; this.li = -1; this.done = []; this.stars = []; this.ended = false; this.t0 = null; this.paused = 0;
    A.playMusic('menu', 0.2); this.cast.bunnyShow('wave'); loadSheets();
    if (o && o.song != null) this.choose(o.song);
  }
  playable = true;
  exit() { A.stopClip(); }
  get song() { return SONGS[this.si]; }
  choose(i) {
    this.si = i; this.picking = false; this.li = -1; this.bi = -1; this.per = 0; this.moveBeat = null; this.ended = false; this.t0 = null; this.stars = [];
    this.path = songFile(this.song, settings.songStyle || 'music');
    A.stopMusic(); A.preloadClip(this.path); this.wait = 0;
    this.cast.bunnyShow('wave');
  }
  time() { if (window.__songClock != null) return window.__songClock; return this.t0 == null ? 0 : A.now() - this.t0; }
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
      const M = MOVES[m];
      for (let k = 0; k < P.n; k++) P.p[k].chk.start({ id: M.check, reps: M.reps ? 2 : 0, holdMs: Math.min(M.holdMs || level().hold, 600) }, P.t);
    }
  }
  // Bunny dances on the song's own beat: every clap, wave and step lands on a beat of the music, and slow songs get
  // slow moves. Held moves (hands on head, shoulders, knees...) go into place on the first beat of their line and stay.
  beat(tm) {
    const B = BEATS[this.song.id] || []; let bi = this.bi ?? -1;
    // each move starts a little before its beat so the moment that counts (hands meeting, landing, the foot down)
    // falls exactly on the beat: the lead is that moment's place in the move, as a share of its length in beats
    if (!this.per) this.per = B.length > 2 ? (B[B.length - 1] - B[0]) / (B.length - 1) : 0.6;
    const LEAD = { clap: [0.47, 1], wave: [0.5, 1], jump: [0.76, 2], stomp: [0.25, 2] }, mv = this.move(), L = LEAD[mv];
    const tv = tm + (L ? L[0] * L[1] * this.per : 0);
    while (bi + 1 < B.length && tv >= B[bi + 1]) bi++;
    if (bi === this.bi || bi < 0) return;
    this.bi = bi; const per = (B[bi + 1] || B[bi] + this.per) - B[bi];
    const c = this.cast, b = c.bunny, m = this.move(), M = m && MOVES[m], first = this.moveBeat !== this.li; this.moveBeat = this.li;
    c.bunnyStick = null; c.celebrateT = 0; b.wanted = null;
    const once = (anim, cycle, beats = 1) => b.play(anim, { loop: false, speed: cycle / (per * beats) });
    if (!M) { if (bi % 2 === 0) once('dance', 1.2, 2); return; }                     // between moves: dance, one step a beat
    if (m === 'clap') return once('clap', 0.34);                                     // one clap on every beat
    if (m === 'wave') return once('wave', 0.56);
    if (m === 'jump') { if (bi % 2 === 0 || first) once('jump', 0.92, 2); return; }   // a hop every two beats
    if (m === 'turn') { if (first) once('turn_around', 1.5, 2); return; }
    if (m === 'stomp') { if (bi % 2 && !first) return; c.bunnyStick = { keys: DEMOS.stomp, t0: this.app.stage.time, loop: true, rate: 0.8 / (2 * per) }; return; }
    if (M.anim) return once(M.anim, 0.5);
    if (first) { if (M.pose) b.setPose(M.pose, Math.min(0.35, per * 0.6), 'outBack'); else c.bunnyShow(m, 'l' + this.li); }
  }
  beatPos(tm) {   // the song position counted in beats (3.5 = half-way between the 4th and 5th beat)
    const B = BEATS[this.song.id] || []; if (!B.length || tm < B[0]) return (tm - (B[0] || 0)) / 0.7;
    let k = this.bk || 0; if (B[k] > tm) k = 0; while (k + 1 < B.length && B[k + 1] <= tm) k++; this.bk = k;
    const per = (B[k + 1] || B[k] + 0.7) - B[k]; return k + (tm - B[k]) / per;
  }
  drawBunny(g) {
    const tm = this.time(), bp = this.beatPos(tm), key = (this.t0 == null && !this.ended) ? 'none' : (this.move() || 'none');
    if (key !== this.motionKey) { this.motionKey = key; this.motionStart = bp; }
    const M = MOTION[key] || MOTION.none, F = SHEETS[M.sheet]; if (!F) return;
    const rel = bp - this.motionStart, inB = M.inBeats || 1, intro = M.in || [];
    let f;
    if (intro.length && rel < inB) f = intro[Math.min(intro.length - 1, Math.floor(rel / inB * intro.length))];
    else { const ph = ((M.abs ? bp : rel - (intro.length ? inB : 0)) / M.beats) % 1, p = ph < 0 ? ph + 1 : ph; f = M.loop[Math.min(M.loop.length - 1, Math.floor(p * M.loop.length))]; }
    const im = F[f]; if (!im || !im.complete || !im.naturalWidth) return;
    const h = 640;
    // the child's own face in the onesie, once every move of the song has a costume version
    if (settings.faceCostume && this.costumeReady()) {
      const C = loadCostume(), cf = C.sheets[M.sheet][f];
      if (cf && cf.complete && cf.naturalWidth) { const w = h * cf.naturalWidth / cf.naturalHeight; drawCostume(g, cf, C.meta[M.sheet].face[f], 300 - w / 2, GROUND + 46 - h * FRAME_GROUND, w, h); return; }
    }
    const w = h * im.naturalWidth / im.naturalHeight;
    g.drawImage(im, 300 - w / 2, GROUND + 46 - h * FRAME_GROUND, w, h);
  }
  costumeReady() { if (this._cr == null) { loadCostume(); } return (this._cr = Object.values(MOTION).every(m => costumeHas(m.sheet))); }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.picking) return;
    // everyone walked away: the song stops where it is and picks up from the same place when they come back
    if (this.presence.update(dt)) { if (this.t0 != null) { this.paused = this.time(); A.stopClip(); this.t0 = null; this.resume = true; } return; }
    if (this.ended) return;
    if (this.t0 == null) {
      this.wait += dt;
      if (!A.hasClip(this.path)) A.preloadClip(this.path);   // the sound may have been locked when the song was picked
      if (A.hasClip(this.path) && !A.speaking()) { this.t0 = A.playClip(this.path, 1, 0.95, this.resume ? Math.max(0, this.paused - 1) : Math.max(0, this.song.lines[0][0] - 3)); this.resume = false; }
      return;
    }
    const s = this.song, tm = this.time();
    let i = this.li; while (i + 1 < s.lines.length && tm >= s.lines[i + 1][0]) i++;
    if (i !== this.li) this.startLine(i);
    this.beat(tm);
    const m = this.move(), l = this.line();
    if (m && tm <= l[1] + 1.2) for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (!this.done[k] && pl.lm) { const st = pl.chk.update(pl.lm, P.t, pl.events, pl.cls); if (st.done) { this.hit(k); record('songs', m, true); const M = MOVES[m]; if (tm < l[1] - 1.2) { this.done[k] = false; pl.chk.start({ id: M.check, reps: M.reps ? 2 : 0, holdMs: Math.min(M.holdMs || level().hold, 600) }, P.t); } } } }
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
    this.cast.draw(g, { bunnyX: 300, bunnyH: 520, bunnyDy: 40, area: [640, W - 70, 330], hideBunny: true });
    this.drawBunny(g);
    const l = this.line(), m = this.move(), tm = this.time();
    if (this.t0 == null && !this.ended) st.text(this.song.title[1], W / 2, 220, { size: 70, color: this.song.color, ar: true });
    if (l && !this.ended) {
      // the words of the song itself, big, lighting up word by word in time with the track (karaoke);
      // Bunny shows the move with her body, so no other word competes with the lyrics
      const words = l[2].split(' '), weight = words.map(w => w.length + 1), sum = weight.reduce((a, c) => a + c, 0);
      const span = Math.max(0.4, l[1] - l[0]), at = (tm - l[0]) / span; let acc = 0, lit = 0;
      weight.forEach((wt, k) => { if (at >= acc / sum) lit = k + 1; acc += wt; });
      let size = 62; const sp = () => words.map(w => st.measure(w, size, true) + size * 0.45);
      let sizes = sp(), total = sizes.reduce((a, c) => a + c, 0); if (total > W - 160) { size = Math.floor(size * (W - 160) / total); sizes = sp(); total = sizes.reduce((a, c) => a + c, 0); }
      st.panel(W / 2 - total / 2 - 34, 118, total + 68, size + 52, { r: 36 });
      let x = W / 2 + total / 2;   // Arabic reads right to left
      words.forEach((w, k) => { const wd = sizes[k]; st.text(w, x - wd / 2, 144 + size / 2, { size, color: k < lit ? this.song.color : COL.ink, stroke: false, ar: true }); x -= wd; });
      const nx = this.song.lines[this.li + 1];   // the next line, small, so the child can get ready
      if (nx && nx[0] - tm < 4) st.text(nx[2], W / 2, 214 + size, { size: 30, color: 'rgba(61,43,82,0.55)', stroke: false, ar: true, maxW: W - 200 });
      if (m) for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (a && this.done[k]) st.sprite('check', a.x, GROUND + 62, 44, { center: true }); }
    }
    // how far through the song
    const f = Math.min(1, tm / this.song.dur); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(W / 2 - 240, H - 58, 480, 12); g.fillStyle = this.song.color; g.fillRect(rtl() ? W / 2 + 240 - 480 * f : W / 2 - 240, H - 58, 480 * f, 12);
    const r = hud(app, { title: this.song.title[lang.lang === 'ar' ? 1 : 0], did: !!m, stars: true });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.ended) { const e = endScreen(app, this.cast); if (e === 'again') app.goto('songs', { song: this.si }); if (e === 'home') app.goto('songs'); }
  }
}
