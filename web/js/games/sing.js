// Sing and move. Two songs:
//  hskt - "Head, Shoulders, Knees & Toes" to the traditional tune, three rounds, each a little faster.
//  feel - "My Feelings Song", an original action song written for this game: every line is said from the
//         child's side ("I feel happy!"), pairs a feeling word with one clear action, and waits for the action.
import { W, H, COL, PCOL } from '../render/stage.js';
import { HSKT, HSKT_TUNE, PART, PART_POSE, WORDS_AR, MOVES } from '../core/rig.js';
import { t, pick, rtl, SAY, state as lang } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, bigWord, praise, Presence, endScreen, backdrop, windowFor, GROUND } from './common.js';
import * as A from '../core/audio.js';

const VERSES = [
  { say: 'feel_happy', word: ['HAPPY', 'مبسوط'], move: 'clap', col: COL.pink, icon: 'star_face', notes: [72, 76, 79] },
  { say: 'feel_strong', word: ['STRONG', 'قوي'], move: 'stomp', col: COL.orange, icon: 'medal', notes: [67, 72, 76] },
  { say: 'feel_big', word: ['BIG', 'كبير'], move: 'up', col: COL.green, icon: 'tree', notes: [72, 79, 84] },
  { say: 'feel_bouncy', word: ['BOUNCY', 'نطّاط'], move: 'jump', col: COL.blue, icon: 'balloon', notes: [76, 79, 76] },
  { say: 'feel_dizzy', word: ['SILLY', 'مهضوم'], move: 'turn', col: COL.purple, icon: 'rainbow', notes: [79, 76, 72] },
  { say: 'feel_loved', word: ['LOVED', 'محبوب'], move: 'hug', col: '#ff5d8f', icon: 'heart', notes: [72, 77, 81] },
  { say: 'feel_calm', word: ['CALM', 'هادي'], move: 'down', col: COL.teal, icon: 'cloud', notes: [76, 72, 67] },
];
const BPM = [90, 110, 132];
// the sung English verse (an original recording of the traditional song, made for this game): when each of the 32 words
// is sung, in seconds from the start of the clip, found by listening to the recording. Faster rounds play it faster.
const SONG = { en: 'music/hskt_en.m4a' };
const SONG_T = [0.6, 1.98, 2.88, 3.18, 3.58, 4.18, 4.6, 5.02, 5.8, 8.04, 8.7, 8.88, 9.42, 10.1, 10.36, 10.8,
  11.32, 12.26, 12.9, 13.44, 14.26, 14.86, 15.54, 16.4, 18.24, 19.38, 20.22, 20.32, 20.84, 21.54, 21.74, 22.3];
const SONG_END = 23.2, RATE = [1, 1.12, 1.24];
const SAYKEY = { head: 'head', shoulders: 'shoulders', knees: 'knees', toes: 'toes', eyes: 'w_eyes', ears: 'w_ears', mouth: 'w_mouth', nose: 'w_nose' };
const WCOL = { head: COL.pink, shoulders: COL.blue, knees: COL.green, toes: COL.orange, eyes: COL.purple, ears: COL.teal, mouth: COL.pink, nose: COL.orange };

export class Sing {
  constructor(app, o) {
    this.app = app; this.feel = o.id === 'feel'; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.phase = 'intro'; this.pt = 0; this.round = 0; this.wi = -1; this.wt = 0; this.got = []; this.ended = false; this.vi = -1; this.done = []; this.hits = [];
    A.playMusic(this.feel ? 'family' : null, 0.14);
    this.cast.bunnyShow('wave'); A.say(this.feel ? 'feel_intro' : 'song');
    this.rounds = this.feel ? 1 : (settings.level === 'little' ? 2 : 3);
    this.songPath = !this.feel && SONG[lang.lang]; if (this.songPath) A.preloadClip(this.songPath);
  }
  exit() { A.stopClip(); }
  songTime() { return (A.now() - this.t0) * RATE[this.round]; }
  playable = true;
  // ---------- HSKT ----------
  beat() { return 60 / BPM[this.round]; }
  startWord(i) {
    this.wi = i; this.wt = 0; this.got = [false, false, false, false];
    const [w, beats] = HSKT[i]; this.wdur = beats * this.beat();
    if (this.sung) this.wdur = ((i + 1 < SONG_T.length ? SONG_T[i + 1] : SONG_END) - SONG_T[i]) / RATE[this.round];   // the singer sets the time
    else { A.bell(HSKT_TUNE[i], Math.min(0.7, this.wdur * 1.1), 0.2); A.drum(i % 2 ? 'clap' : 'kick', 0.22); }
    const part = PART[w];
    if (part) { this.cast.bunnyShow(part === 'head' ? 'headw' : part === 'face' ? 'face' : part, 'w' + this.round + '_' + i);
      if (part === 'face' && this.cast.bunny.r && this.cast.bunny.r.poses[w]) this.cast.bunny.show(w, { token: 'w' + this.round + '_' + i });   // eyes, ears, mouth and nose each have their own place
      if (!this.sung && (this.round === 0 || this.wdur > 0.5)) A.say(SAYKEY[w]); }
  }
  want(i) {
    if (this.feel) { if (this.phase !== 'act' || this.done[i]) return null; const v = VERSES[this.vi], m = MOVES[v.move]; return m.reps ? { key: 'v' + this.vi, loop: v.move } : { key: 'v' + this.vi, move: m.check === 'duck' ? 'duck' : m.check, react: 0.5 }; }
    if (this.phase !== 'sing' || this.wi < 0) return null; const part = PART[HSKT[this.wi][0]];
    // a real child anticipates the next word of a song they know: aim at the upcoming part
    let k = this.wi; if (!part) { k = Math.min(HSKT.length - 1, this.wi + 1); }
    const p2 = PART[HSKT[k][0]]; return p2 ? { key: 'p' + p2, pose: PART_POSE[p2], oy: p2 === 'toes' ? 0.0 : 0, react: i * 0.05 } : null;
  }
  assist() { const P = this.app.players; if (this.feel && this.phase === 'act') { for (let k = 0; k < P.n; k++) if (!this.done[k]) { this.done[k] = true; praise(this.app, this.cast, k, { voice: false }); } } }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.presence.update(dt)) { if (this.sung && this.phase === 'sing') { A.stopClip(); this.sung = false; this.phase = 'count'; this.pt = 0; this.ticks = 0; this.wi = -1; } return; }
    this.pt += dt;
    if (this.feel) return this.updateFeel(dt);
    if (this.phase === 'intro') { if (this.pt > 2.6) { this.phase = 'count'; this.pt = 0; this.ticks = 0; } return; }
    // with the sung recording: start the verse, then each word begins when the singer sings it
    if (this.phase === 'count' && this.songPath && A.hasClip(this.songPath) && !A.speaking()) {
      if (!this.sung) { this.t0 = A.playClip(this.songPath, RATE[this.round]); this.sung = this.t0 != null; }
      if (this.sung && this.songTime() >= SONG_T[0] - 0.12) { this.phase = 'sing'; this.startWord(0); }
      if (this.sung) return;
    }
    if (this.phase === 'count') { const b = this.beat(); if (this.pt >= this.ticks * b && this.ticks < 4) { A.drum('hat', 0.3); A.bell(72, 0.15, 0.12); this.ticks++; } if (this.pt >= 4 * b) { this.phase = 'sing'; this.startWord(0); } return; }
    if (this.phase === 'faster') { if (this.pt > 2.2) { this.phase = 'count'; this.pt = 0; this.ticks = 0; } return; }
    if (this.phase === 'sing') {
      this.wt += dt; const part = PART[HSKT[this.wi][0]];
      if (part) for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (!this.got[k] && pl.lm && pl.chk.test(part, pl.lm, pl.chk.size(pl.lm, P.t, pl.cls.base))) { this.got[k] = true; this.hits[k] = (this.hits[k] || 0) + 1; this.cast.cheer(k); A.sfx('star', 0.5); const a = this.cast.anchor[k]; if (a) app.stage.sparkle(a.top[0], a.top[1] + 40, 8); record('hskt', part, true); } }
      if (this.sung ? (this.wi + 1 < SONG_T.length ? this.songTime() >= SONG_T[this.wi + 1] - 0.12 : this.songTime() >= SONG_END) : this.wt >= this.wdur) {
        if (part) for (let k = 0; k < P.n; k++) if (!this.got[k] && P.seen(k)) record('hskt', part, false);
        if (this.wi % 8 === 7) { for (let k = 0; k < P.n; k++) if ((this.hits[k] || 0) >= 3) praise(app, this.cast, k, { quiet: true, voice: false }); this.hits = []; }
        if (this.wi + 1 < HSKT.length) this.startWord(this.wi + 1);
        else if (this.round + 1 < this.rounds) { this.sung = false; this.round++; this.phase = 'faster'; this.pt = 0; this.wi = -1; this.cast.bunnyCelebrate(); A.say('faster'); }
        else { this.phase = 'end'; this.ended = true; this.cast.bunnyShow('dance'); A.sfx('party'); A.say('i_did'); app.stage.confetti(W / 2, 240, 70); }
      }
    }
  }
  // ---------- My Feelings Song ----------
  updateFeel(dt) {
    const app = this.app, P = app.players;
    if (this.phase === 'intro') { if (this.pt > 1.5 && !A.speaking() || this.pt > 7) this.verse(0); return; }
    if (this.phase === 'line') { if (this.pt > 1.0 && !A.speaking() || this.pt > 6) { this.phase = 'act'; this.pt = 0; this.limit = windowFor(0) + 1; const m = MOVES[VERSES[this.vi].move]; for (let k = 0; k < P.n; k++) { this.done[k] = false; P.p[k].chk.start({ id: m.check, reps: m.reps ? 3 : 0, holdMs: m.holdMs || level().hold }, P.t); } } return; }
    if (this.phase === 'act') {
      const v = VERSES[this.vi]; let all = true, any = false;
      // a soft drum keeps the beat while everyone moves
      const b = Math.floor(this.pt / 0.5); if (b !== this.lastB && !A.speaking()) { this.lastB = b; A.drum(b % 2 ? 'clap' : 'kick', 0.16); A.bell(v.notes[b % 3], 0.3, 0.1); }
      for (let k = 0; k < P.n; k++) { const pl = P.p[k]; if (!this.done[k]) { const s = pl.chk.update(pl.lm, P.t, pl.events, pl.cls); if (s.done) { this.done[k] = true; praise(app, this.cast, k, { voice: false }); record('feel', v.move, true); } } if (P.seen(k) || P.n === 1) all = all && this.done[k]; any = any || this.done[k]; }
      if ((all && any && this.pt > 1.5) || this.pt > this.limit) { for (let k = 0; k < P.n; k++) if (!this.done[k] && P.seen(k)) record('feel', v.move, false); this.phase = 'gap'; this.pt = 0; this.cast.bunnyCelebrate(); }
      return;
    }
    if (this.phase === 'gap' && this.pt > 1.1) { if (this.vi + 1 < VERSES.length) this.verse(this.vi + 1); else { this.phase = 'end'; this.ended = true; this.cast.bunnyShow('cheer'); A.say('feel_end'); A.sfx('party'); app.stage.confetti(W / 2, 240, 60); } }
  }
  verse(i) { this.vi = i; this.phase = 'line'; this.pt = 0; const v = VERSES[i]; this.cast.bunnyShow(v.move, 'v' + i); A.say(v.say); v.notes.forEach((n, k) => A.bell(n, 0.5, 0.16, k * 0.16)); }

  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, this.feel ? 'meadow_sunset' : 'meadow_day');
    this.cast.draw(g, {});
    if (this.feel) {
      if (this.vi >= 0 && this.phase !== 'end') {
        const v = VERSES[this.vi], line = SAY[v.say][lang.lang === 'ar' ? 1 : 0];
        st.panel(W / 2 - 430, 138, 860, 150, { r: 36 });
        st.sprite(v.icon, W / 2 - 350, 213, 104, { center: true, rot: Math.sin(st.time * 3) * 0.08 });
        st.text(pick(v.word), W / 2 + 50, 190, { size: 76, color: v.col, stroke: false, maxW: 660 });
        st.text(line, W / 2 + 50, 252, { size: 28, stroke: false, maxW: 680 });
        if (this.phase === 'act') { for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k], s = P.p[k].chk.st; if (!a) continue; if (this.done[k]) st.sprite('check', a.x, GROUND + 62, 44, { center: true }); else if (s && s.progress > 0) st.ring(a.x, GROUND + 62, 20, s.progress, PCOL[k]); } st.bar(W / 2 - 220, H - 26, 440, 12, 1 - this.pt / this.limit, v.col); }
      }
      for (let k = 0; k < VERSES.length; k++) { g.fillStyle = k < this.vi ? COL.green : k === this.vi ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (VERSES.length - 1) * 15 + k * 30, H - 52, 8, 0, Math.PI * 2); g.fill(); }
    } else {
      // karaoke: the line being sung, the current word big and coloured
      if (this.phase === 'sing' && this.wi >= 0) {
        const lineI = Math.floor(this.wi / 8), words = HSKT.slice(lineI * 8, lineI * 8 + 8).map(w => w[0]);
        const label = w => (lang.lang === 'ar' ? WORDS_AR[w] : w.toUpperCase());
        const sizes = words.map(w => st.measure(label(w), 40) + 22), total = sizes.reduce((a, b) => a + b, 0);
        st.panel(W / 2 - total / 2 - 26, 128, total + 52, 70, { r: 30 });
        let x = rtl() ? W / 2 + total / 2 : W / 2 - total / 2;
        words.forEach((w, k) => { const idx = lineI * 8 + k, cur = idx === this.wi, wd = sizes[k]; const cx = rtl() ? x - wd / 2 : x + wd / 2; st.text(label(w), cx, 164, { size: 40, color: cur ? (WCOL[w] || COL.ink) : idx < this.wi ? '#b3a8c7' : COL.ink, stroke: false }); x += rtl() ? -wd : wd; });
        const w = HSKT[this.wi][0]; if (PART[w]) st.text(label(w), W / 2, 250, { size: 84, color: WCOL[w], sw: 18 });
      }
      if (this.phase === 'faster') st.text(t('faster'), W / 2, 220, { size: 110, color: COL.orange });
      if (this.phase === 'count') st.text(String(Math.max(1, 4 - (this.ticks || 0) + 1)).replace('5', '4'), W / 2, 250, { size: 140, color: COL.purple });
      for (let r = 0; r < this.rounds; r++) { g.fillStyle = r < this.round ? COL.green : r === this.round ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (this.rounds - 1) * 16 + r * 32, H - 52, 9, 0, Math.PI * 2); g.fill(); }
    }
    const r = hud(app, { title: t(this.feel ? 'g_feel' : 'g_hskt'), did: this.feel && this.phase === 'act', stars: true });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, this.cast); if (e === 'again') app.goto(app.gameId); if (e === 'home') app.goto('hub'); }
  }
}
