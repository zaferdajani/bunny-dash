// BUBBLE POP and WORD CATCH. Bubbles float within reach of each player's own character; the character's hands
// (driven by the player's real hands) pop them.
//  bubbles - free play for the youngest: reach, pop, sparkle. Cause and effect, reaching high / wide / low.
//  words   - read the word, find the picture, pop it. Built for early readers who decode before they understand:
//            1) picture + word together  2) the word alone  3) a "what" question answered by a picture, then
//            modelled back as a full sentence. A wrong bubble only wobbles; after a while the right one glows.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, pick, NOUNS, QUESTIONS, SAY, state as lang } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { armFactor } from '../core/cutrig.js';
import { Cast, hud, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import { shuffle } from './copy.js';
import * as A from '../core/audio.js';

const ARM = 27 + 24 + 12;                    // rig units: upper arm + forearm + to the middle of the hand
const BCOL = ['#ff9fc0', '#9fd0ff', '#a9ecb6', '#ffe08a', '#c9b3ff', '#ffc08a'];
const FILL = ['star', 'heart', 'star_face', 'heart_pink', 'balloon', 'apple', 'banana', 'strawberry'];

export class Bubbles {
  constructor(app, o) {
    this.app = app; this.words = o.id === 'words'; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.bub = [[], [], [], []]; this.pops = [0, 0, 0, 0]; this.pt = 0; this.phase = 'intro'; this.ended = false; this.round = -1; this.done = []; this.target = null;
    this.goal = this.words ? (settings.level === 'little' ? 6 : 9) : level().reps * 2; this.len = 75; this.spawnT = [0, 0.4, 0.8, 1.2];
    this.order = shuffle(NOUNS.map(n => n[0])); this.qs = shuffle(QUESTIONS);
    A.playMusic('family', 0.3); this.cast.bunnyShow('wave'); if (!o.quiet) A.say(this.words ? 'word_intro' : 'bub_intro');
  }
  playable = true;
  // where a bubble is on screen: along a ray from the character's shoulder, a little inside its full reach
  pos(i, b) {
    const a = this.cast.anchor[i]; if (!a || !a.N) return null;
    const sh = a.N[b.side < 0 ? 'upperArmL' : 'upperArmR'], th = b.ang * Math.PI / 180, L = ARM * armFactor(b.ang) * a.u * 1.08;   // just past the fingertips of a straight arm
    return [sh[4] + b.side * Math.sin(th) * L, sh[5] + Math.cos(th) * L];
  }
  radius(i) { const a = this.cast.anchor[i]; return a ? Math.max(34, a.h * 0.15) : 44; }
  spawn(i, o = {}) {
    // angles from hanging (0) up to overhead (180): mostly shoulder height and above, sometimes low for a bend
    const used = this.bub[i].map(b => b.side * b.ang);
    let side, ang, tries = 0;
    do { side = Math.random() < 0.5 ? -1 : 1; ang = Math.random() < 0.2 ? 35 + Math.random() * 25 : 78 + Math.random() * 90; tries++; } while (tries < 12 && used.some(u => Math.abs(u - side * ang) < 34));
    const b = Object.assign({ side, ang, t: 0, col: BCOL[Math.floor(Math.random() * BCOL.length)], fill: FILL[Math.floor(Math.random() * FILL.length)], wob: 0, seed: Math.random() * 6 }, o);
    this.bub[i].push(b); return b;
  }
  // ----- Word Catch rounds -----
  startRound() {
    const P = this.app.players; this.round++; this.pt = 0; this.phase = 'find'; this.done = [false, false, false, false]; this.hinted = false;
    const stage = this.round < 3 ? 0 : (this.round < 6 || settings.level === 'little') ? 1 : 2; this.stage = stage;
    let key, q = null;
    if (stage === 2) { q = this.qs[this.round % this.qs.length]; key = q.a[Math.floor(Math.random() * q.a.length)]; } else key = this.order[this.round % this.order.length];
    const noun = NOUNS.find(n => n[0] === key); this.target = { key, en: noun[1], ar: noun[2], q };
    const wrong = shuffle(NOUNS.filter(n => n[0] !== key && !(q && q.a.includes(n[0]))).map(n => n[0])).slice(0, 2);
    for (let i = 0; i < P.n; i++) { this.bub[i] = []; const opts = shuffle([key, ...wrong]), angs = shuffle([[-1, 100], [1, 100], [Math.random() < 0.5 ? -1 : 1, 152]]); opts.forEach((k, j) => this.bub[i].push({ side: angs[j][0], ang: angs[j][1], t: 0, col: '#ffffff', fill: k, wob: 0, seed: j * 2, noun: k })); }
    this.cast.bunnyShow('wave', 'r' + this.round);
    if (q) A.say(q.key); else A.sayQueue(['word_find', 'noun_' + key]);
  }
  want(i) {
    if (this.phase === 'play') { const b = this.bub[i].find(x => x.t > 0.5); return b ? { key: 'b' + b.seed, reach: this.reachPt(b), react: 0.25 + i * 0.1 } : { key: 'none', reach: null }; }
    if (this.phase === 'find' && !this.done[i]) { const b = this.bub[i].find(x => x.noun === this.target.key); return b ? { key: 'w' + this.round, reach: this.reachPt(b), react: 1.4 + i * 0.4 } : null; }
    return { key: 'rest' + this.round, reach: null };
  }
  reachPt(b) { const th = b.ang * Math.PI / 180; return [b.side * (0.42 + Math.sin(th) * 1.2), -1 + Math.cos(th) * 1.2]; }   // the same ray, in the player's own pose space
  hands(i) { const a = this.cast.anchor[i]; return a && a.N ? [a.handL, a.handR] : []; }
  // the one bubble a hand is really on: the nearest touched one, so a neighbour never gets in the way of the bubble you mean
  nearest(i, minT) { let best = null, bd = this.radius(i) + 26; for (const b of this.bub[i]) { const p = b.t > minT && this.pos(i, b); if (!p) continue; for (const h of this.hands(i)) { const d = Math.hypot(h[0] - p[0], h[1] - p[1]); if (d < bd) { bd = d; best = b; } } } return best ? [best] : []; }
  popped(i, b) { const p = this.pos(i, b), R = this.radius(i) + 26; if (!p) return false; for (const h of this.hands(i)) if (Math.hypot(h[0] - p[0], h[1] - p[1]) < R) return true; return false; }
  update(dt) {
    const app = this.app, P = app.players, st = app.stage; this.cast.update(dt);
    if (this.presence.update(dt)) return;
    this.pt += dt;
    for (let i = 0; i < P.n; i++) for (const b of this.bub[i]) { b.t += dt; b.wob = Math.max(0, b.wob - dt * 2); }
    if (this.phase === 'intro') { if (this.pt > 1.4 && !A.speaking() || this.pt > 6) { if (this.words) this.startRound(); else { this.phase = 'play'; this.pt = 0; } } return; }
    if (this.phase === 'play') {
      let all = true;
      for (let i = 0; i < P.n; i++) {
        if (!P.p[i].lm && app.inputKind() === 'camera') continue;
        this.spawnT[i] -= dt; if (this.bub[i].length < 3 && this.spawnT[i] <= 0 && this.pops[i] < this.goal) { this.spawn(i); this.spawnT[i] = 0.5; }
        for (const b of this.bub[i].slice()) if (b.t > 0.35 && this.popped(i, b)) {
          const p = this.pos(i, b); this.bub[i].splice(this.bub[i].indexOf(b), 1); this.pops[i]++; P.p[i].stars++; A.sfx('pop', 0.8); st.sparkle(p[0], p[1], 12, b.col); this.cast.mood[i] = 0.6;
          record('bubbles', b.ang > 140 ? 'reach_high' : b.ang < 70 ? 'reach_low' : 'reach_side', true);
          if (this.pops[i] % 5 === 0) { praise(app, this.cast, i, { stars: 0, quiet: true }); }
        }
        all = all && this.pops[i] >= this.goal;
      }
      if (all || this.pt > this.len) this.finish();
      return;
    }
    if (this.phase === 'find') {
      let all = true, any = false; const key = this.target.key;
      if (!this.hinted && this.pt > 9) { this.hinted = true; if (this.target.q) A.sayQueue(['word_find', 'noun_' + key]); }
      for (let i = 0; i < P.n; i++) {
        if (!this.done[i]) for (const b of this.nearest(i, 0.6)) {
          if (b.noun === key) { const p = this.pos(i, b); this.done[i] = true; this.bub[i] = this.bub[i].filter(x => x === b); b.won = true; A.sfx('pop'); st.sparkle(p[0], p[1], 16, '#fff6a8'); praise(app, this.cast, i, { voice: false }); record('words', this.stage === 2 ? 'wh_question' : this.stage === 1 ? 'word_to_picture' : 'picture_match', true); }
          else if (b.wob <= 0) { b.wob = 1; b.tried = true; A.sfx('boop', 0.4); }
          break;
        }
        if (P.seen(i) || P.n === 1) all = all && this.done[i]; any = any || this.done[i];
      }
      if ((all && any) || this.pt > 16) {
        for (let i = 0; i < P.n; i++) if (!this.done[i] && P.seen(i)) record('words', this.stage === 2 ? 'wh_question' : this.stage === 1 ? 'word_to_picture' : 'picture_match', false);
        this.phase = 'show'; this.pt = 0; this.cast.bunnyShow('clap');
        // model the answer back as a whole sentence, from the child's side
        const tg = this.target; if (tg.q) A.say(`a_${tg.q.key}_${key}`); else A.sayQueue(['word_yes', 'noun_' + key]);
      }
      return;
    }
    if (this.phase === 'show' && this.pt > 2.4 && (!A.speaking() || this.pt > 5)) { if (this.round + 1 >= this.goal) this.finish(); else this.startRound(); }
  }
  finish() { this.phase = 'end'; this.ended = true; this.bub = [[], [], [], []]; this.cast.bunnyShow('cheer'); A.sfx('party'); A.say('i_did'); this.app.stage.confetti(W / 2, 240, 70); }
  assist() { if (this.phase === 'find') { const P = this.app.players; for (let i = 0; i < P.n; i++) if (!this.done[i]) { this.done[i] = true; praise(this.app, this.cast, i, { voice: false }); } } }
  drawBubble(g, st, i, b) {
    const p = this.pos(i, b); if (!p) return; const R = this.radius(i) * Math.min(1, b.t * 3) * (b.won ? 1.25 : 1), x = p[0] + Math.sin(st.time * 1.7 + b.seed) * 5 + Math.sin(st.time * 30) * 7 * b.wob, y = p[1] + Math.cos(st.time * 1.3 + b.seed) * 5;
    const glow = this.words && this.hinted && b.noun === this.target.key && !b.won;
    if (glow || b.won) { const gr = g.createRadialGradient(x, y, R * 0.6, x, y, R * 1.7); gr.addColorStop(0, 'rgba(255,240,130,0.8)'); gr.addColorStop(1, 'rgba(255,240,130,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R * 1.7, 0, Math.PI * 2); g.fill(); }
    g.save(); g.globalAlpha = b.tried ? 0.55 : 1;
    g.fillStyle = this.words ? 'rgba(255,255,255,0.94)' : hexA(b.col, 0.55); g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
    g.lineWidth = Math.max(3, R * 0.09); g.strokeStyle = this.words ? PCOL[i] : b.col; g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(x - R * 0.35, y - R * 0.4, R * 0.22, R * 0.13, -0.6, 0, Math.PI * 2); g.fill();
    if (b.label != null) st.text(b.label, x, y + R * 0.06, { size: R * 1.25, color: COL.ink, stroke: false }); else st.sprite(b.fill, x, y, R * (this.words ? 1.25 : 0.95), { center: true });
    g.restore();
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, this.words ? 'meadow_day' : 'meadow_sunset');
    this.cast.draw(g, { teacher: this.words });
    for (let i = 0; i < P.n; i++) for (const b of this.bub[i]) this.drawBubble(g, st, i, b);
    if (this.words && this.target && (this.phase === 'find' || this.phase === 'show')) {
      const tg = this.target, ar = lang.lang === 'ar', word = ar ? tg.ar : tg.en, showPic = this.stage === 0 || this.phase === 'show';
      const line = tg.q ? pick(tg.q.q) : `${t('find')}:`;
      st.panel(W / 2 - 400, 128, 800, 132, { r: 36 });
      st.text(line, W / 2 + (showPic ? 50 : 0), 158, { size: 28, stroke: false, maxW: 640 });
      if (!tg.q || this.phase === 'show') st.text(word, W / 2 + (showPic ? 50 : 0), 214, { size: 68, color: COL.orange, stroke: false, maxW: 620 });
      else st.text('?', W / 2, 214, { size: 68, color: COL.purple, stroke: false });
      if (showPic) st.sprite(tg.key, W / 2 - 320, 194, 100, { center: true });
      for (let k = 0; k < this.goal; k++) { g.fillStyle = k < this.round ? COL.green : k === this.round ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (this.goal - 1) * 13 + k * 26, H - 50, 7, 0, Math.PI * 2); g.fill(); }
    }
    if (!this.words && this.phase === 'play') { for (let i = 0; i < P.n; i++) { const a = this.cast.anchor[i]; if (a) st.bar(a.x - 70, GROUND + 56, 140, 14, this.pops[i] / this.goal, PCOL[i]); } }
    const r = hud(app, { title: t(this.words ? 'g_words' : 'g_bubbles'), did: this.words && this.phase === 'find' });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, this.cast); if (e === 'again') app.goto(app.gameId); if (e === 'home') app.goto('hub'); }
  }
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
