// NUMBER HOP: numbers you can see, hear, read and feel in your body. Two kinds of round:
//  count - a numeral with that many carrots and a move: JUMP, CLAP, STOMP, TURN AROUND or HANDS UP. Bunny shows the move,
//          then counts out loud with the player, one number for every jump / clap / stomp / turn the camera sees.
//          Each player has their own counter; extra moves are simply not counted, so nobody can get it wrong.
//          At the end the number is said back with a cheer ("Yes! That is four. Excellent!").
//  find  - every third round: number bubbles around each player's own character, popped with the hands:
//          hear and see a numeral and find it; count the pictures and find how many (quantity -> numeral: the step that
//          matters for children who read numerals long before they mean anything); what comes next; two groups together.
// A wrong bubble only wobbles, the right one glows after a while, and the answer is always said back at the end.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, state as lang } from '../core/i18n.js';
import { settings, record } from '../core/settings.js';
import { Cast, hud, praise, endScreen, backdrop, GROUND } from './common.js';
import { MOVES } from '../core/rig.js';
import { shuffle } from './copy.js';
import { Bubbles } from './bubbles.js';
import { RepCounter } from './exercise.js';
import * as A from '../core/audio.js';

const PICS = ['apple', 'star', 'balloon', 'strawberry', 'banana', 'heart'];
export const digits = n => lang.lang === 'ar' ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
// the moves that can be counted: [id, the MOVES entry Bunny shows, most repeats, spoken prompt]
const GEST = { hops: ['jump', 8, 'num_jump'], clap: ['clap', 8, 'num_clap'], stomp: ['stomp', 8, 'num_stomp'], turn: ['turn', 3, 'num_turn'], arms: ['up', 8, 'num_arms'] };
const BRAVO = ['bravo1', 'bravo2', 'bravo3', 'bravo4', 'bravo5'];
// counts one player's repeats of one move, from the body points alone
export class GestureCounter {
  constructor(id, sens, aspect) { this.id = id; this.count = 0; this.on = false; this.lastAt = -1e9; this.turning = false; this.rep = id === 'hops' || id === 'arms' ? new RepCounter(id, sens, aspect) : null; }
  update(pl, P, k) {
    let done = false; const lm = pl.lm, t = P.t;
    if (this.rep) done = this.rep.update(lm, P.rulerOf(k), pl.events);
    else if (this.id === 'turn') {                                         // away from the camera and back = one turn
      if (!this.turning) { pl.chk.start({ id: 'turn' }, t); this.turning = true; }
      if (pl.chk.update(lm, t, pl.events, pl.cls).done) { done = true; this.turning = false; }
    } else if (lm && lm[11] && lm[12] && lm[23] && lm[24]) {              // clap: hands meet then part; stomp: a foot lifts then lands
      const S = pl.chk.size(lm, t, pl.cls && pl.cls.base), now = pl.chk.test(this.id === 'stomp' ? 'footup' : 'clap', lm, S);
      if (now && !this.on) this.on = true;
      else if (!now && this.on) { this.on = false; if (t - this.lastAt > 220) { done = true; this.lastAt = t; } }
    }
    if (done) this.count++;
    return done;
  }
}
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export class Numbers extends Bubbles {
  constructor(app) {
    super(app, { id: 'words', quiet: true });
    const lv = settings.level; this.max = lv === 'little' ? 5 : 10; this.goal = lv === 'little' ? 6 : 9;
    this.pool = shuffle(Array.from({ length: this.max }, (_, i) => i + 1)); this.finds = 0; this.counts = 0; this.bravo = Math.floor(Math.random() * BRAVO.length);
    this.moves = shuffle(Object.keys(GEST).filter(g => g !== 'hops' || settings.mJump)); if (settings.mJump) this.moves = ['hops', ...this.moves.filter(g => g !== 'hops')];   // the game is called Number Hop: jumping comes first
    this.cnt = []; this.fin = []; this.said = 0; this.kind = null;
    A.playMusic('exercise', 0.3); A.say('num_intro');
  }
  nextN(lo = 1, hi = this.max) { for (let k = 0; k < this.pool.length; k++) { const n = this.pool[k]; if (n >= lo && n <= hi) { this.pool.splice(k, 1); this.pool.push(n); return n; } } return lo; }
  startRound() {
    const P = this.app.players, lv = settings.level; this.round++; this.pt = 0; this.done = [false, false, false, false]; this.hinted = false; this.said = 0;
    for (let i = 0; i < 4; i++) this.bub[i] = [];
    if (this.round % 3 !== 2) {                                             // ----- count with your body
      const move = this.moves[this.counts % this.moves.length], G = GEST[move], n = this.nextN(1, Math.min(G[1], lv === 'little' ? 5 : 8));
      this.kind = 'count'; this.phase = 'count'; this.counts++; this.target = { key: n, move };
      this.cnt = [0, 1, 2, 3].map(() => new GestureCounter(move, settings.sens, P.aspect)); this.fin = [false, false, false, false];
      this.cast.bunnyShow(G[0], 'n' + this.round); A.sayQueue([G[2], 'n' + n]);   // Bunny shows the move while the prompt is spoken
      return;
    }
    const f = this.finds++; let kind = f === 0 ? 'numeral' : 'many', n, a = 0, b = 0;   // ----- find the number
    if (lv !== 'little') kind = ['many', 'next', lv === 'big' ? 'add' : 'many'][f % 3];
    if (kind === 'next') n = this.nextN(3, this.max);
    else if (kind === 'add') { n = this.nextN(3, this.max); a = rnd(1, n - 1); b = n - a; }
    else n = this.nextN();
    this.kind = kind; this.phase = 'find'; this.target = { key: n, a, b, pic: PICS[this.round % PICS.length] };
    const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x >= 1 && x <= this.max)).slice(0, 2);
    for (let i = 0; i < P.n; i++) {
      const opts = shuffle([n, ...near]), angs = shuffle([[-1, 100], [1, 100], [Math.random() < 0.5 ? -1 : 1, 152]]);
      opts.forEach((k, j) => this.bub[i].push({ side: angs[j][0], ang: angs[j][1], t: 0, col: '#ffffff', label: digits(k), wob: 0, seed: j * 2, noun: k }));
    }
    this.cast.bunnyShow('wave', 'n' + this.round);
    if (kind === 'numeral') A.sayQueue(['num_find', 'n' + n]); else A.say('num_' + kind);
  }
  want(i) {
    if (this.phase === 'count' && !this.fin[i]) { const m = this.target.move; return m === 'clap' || m === 'stomp' ? { key: 'c' + this.round, loop: m, react: 0.6 + i * 0.1 } : { key: `c${this.round}_${this.cnt[i].count}`, move: m, react: 0.45 + i * 0.1 }; }
    if (this.phase === 'find' && !this.done[i]) { const b = this.bub[i].find(x => x.noun === this.target.key); return b ? { key: 'f' + this.round, reach: this.reachPt(b), react: 1.6 + i * 0.4 } : null; }
    return { key: 'rest' + this.round, reach: null };
  }
  skill() { return { count: 'count_moves', numeral: 'numeral_match', many: 'quantity_to_numeral', next: 'number_order', add: 'adding' }[this.kind]; }
  update(dt) {
    const app = this.app, P = app.players, st = app.stage; this.cast.update(dt);
    if (this.presence.update(dt)) return;
    this.pt += dt;
    for (let i = 0; i < P.n; i++) for (const b of this.bub[i]) { b.t += dt; b.wob = Math.max(0, b.wob - dt * 2); }
    if (this.phase === 'intro') { if (this.pt > 1.4 && !A.speaking() || this.pt > 6) this.startRound(); return; }
    const n = this.target ? this.target.key : 0;
    if (this.phase === 'count') {
      let all = true, top = 0;
      for (let k = 0; k < P.n; k++) {
        const pl = P.p[k], c = this.cnt[k];
        if (!this.fin[k] && c.update(pl, P, k)) {
          this.cast.glow[k] = 0.8; A.sfx('tick', 0.5); record('numbers', 'count_moves', true);
          if (c.count >= n) { this.fin[k] = true; praise(app, this.cast, k, { voice: false }); }
        }
        top = Math.max(top, Math.min(n, c.count)); if (P.seen(k) || P.n === 1) all = all && this.fin[k];
      }
      if (top > this.said) { this.said = top; A.say('n' + top); }           // Bunny counts with the leader
      if ((all && this.pt > 1) || this.pt > 12 + n * 3.5) this.reveal(all);
      return;
    }
    if (this.phase === 'find') {
      let all = true, any = false;
      if (!this.hinted && this.pt > 9) { this.hinted = true; A.sayQueue(['num_find', 'n' + n]); }
      for (let i = 0; i < P.n; i++) {
        if (!this.done[i]) for (const b of this.nearest(i, 0.6)) {
          if (b.noun === n) { const p = this.pos(i, b); this.done[i] = true; this.bub[i] = [b]; b.won = true; A.sfx('pop'); st.sparkle(p[0], p[1], 16, '#fff6a8'); praise(app, this.cast, i, { voice: false }); record('numbers', this.skill(), true); }
          else if (b.wob <= 0) { b.wob = 1; b.tried = true; A.sfx('boop', 0.4); }
          break;
        }
        if (P.seen(i) || P.n === 1) all = all && this.done[i]; any = any || this.done[i];
      }
      if ((all && any) || this.pt > 16) { for (let i = 0; i < P.n; i++) if (!this.done[i] && P.seen(i)) record('numbers', this.skill(), false); this.reveal(any); }
      return;
    }
    if (this.phase === 'show' && this.pt > 2.4 && (!A.speaking() || this.pt > 5)) { if (this.round + 1 >= this.goal) this.finish(); else this.startRound(); }
  }
  // say the answer back, with the numeral and the pictures side by side, then a cheer when somebody did it
  reveal(won = true) {
    this.phase = 'show'; this.pt = 0; this.cast.bunnyShow('clap', 'r' + this.round);
    this.cheerWord = null;
    if (!won) return A.sayQueue(['num_yes', 'n' + this.target.key]);
    const b = BRAVO[this.bravo++ % BRAVO.length]; A.sayQueue(['num_yes', 'n' + this.target.key, b]); this.cheerWord = t(b + '_w'); A.sfx('chime', 0.6);
  }
  assist() {
    const P = this.app.players;
    if (this.phase === 'count') { for (let i = 0; i < P.n; i++) if (!this.fin[i]) { this.fin[i] = true; praise(this.app, this.cast, i, { voice: false }); } this.reveal(true); }
    else if (this.phase === 'find') for (let i = 0; i < P.n; i++) if (!this.done[i]) { this.done[i] = true; praise(this.app, this.cast, i, { voice: false }); }
  }
  // n pictures in a row, in groups of five (a "five frame"), the first `lit` at full colour
  row(pic, n, cx, cy, size, lit = n, start = 0) {
    const st = this.app.stage, g = st.g, step = size * 1.08, gap = size * 0.45, w = n * step + (n > 5 ? gap : 0); let x = cx - w / 2 + step / 2;
    for (let k = 0; k < n; k++) { if (k === 5) x += gap; g.save(); g.globalAlpha *= k < lit ? 1 : 0.28; st.sprite(pic, x, cy + (k < lit && k >= start ? Math.sin(st.time * 5 + k) * 2 : 0), size, { center: true }); g.restore(); x += step; }
    return w;
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players, tg = this.target, show = this.phase === 'show';
    backdrop(app, 'meadow_day');
    this.cast.draw(g, { teacher: true });
    for (let i = 0; i < P.n; i++) for (const b of this.bub[i]) this.drawBubble(g, st, i, b);
    if (tg && (this.phase === 'count' || this.phase === 'find' || show)) {
      const n = tg.key, num = digits(n), X = W / 2 - 400, big = (s, x, col = COL.orange) => st.text(s, x, 212, { size: 76, color: col, stroke: false });
      st.panel(X, 128, 800, 136, { r: 36 });
      if (this.kind === 'count') {
        const top = Math.max(0, ...this.cnt.slice(0, P.n).map(c => Math.min(n, c.count)));
        const mv = MOVES[GEST[tg.move][0]]; st.text(`${lang.lang === 'ar' ? mv.ar : mv.en}  ×  ${num}`, W / 2, 156, { size: 30, color: COL.purple, stroke: false, maxW: 720 });
        big(num, X + 78); this.row('carrot', n, W / 2 + 60, 214, n > 6 ? 50 : 58, show ? n : top);
      } else {
        st.text(t('num_' + this.kind + '_w'), W / 2, 156, { size: 28, stroke: false, maxW: 720 });
        if (this.kind === 'numeral') { big(num, X + 78); this.row(tg.pic, n, W / 2 + 60, 214, n > 6 ? 50 : 58); }
        else if (this.kind === 'many') { big(show ? num : '?', X + 78, show ? COL.orange : COL.purple); this.row(tg.pic, n, W / 2 + 60, 214, n > 6 ? 50 : 58); }
        else if (this.kind === 'next') { const s = [n - 2, n - 1].map(digits); st.text(`${s[0]}   ${s[1]}   ${show ? num : '?'}`, W / 2, 212, { size: 76, color: COL.orange, stroke: false, ar: false }); }
        else { const s = 46, wa = tg.a * s * 1.08, wb = tg.b * s * 1.08 + (tg.b > 5 ? s * 0.45 : 0), tot = wa + wb + 150, x0 = W / 2 - tot / 2;
          this.row(tg.pic, tg.a, x0 + wa / 2, 214, s); st.text('+', x0 + wa + 26, 212, { size: 54, color: COL.purple, stroke: false, ar: false }); this.row(tg.pic, tg.b, x0 + wa + 52 + wb / 2, 214, s);
          st.text('=', x0 + wa + 52 + wb + 24, 212, { size: 54, color: COL.purple, stroke: false, ar: false }); st.text(show ? num : '?', x0 + wa + 52 + wb + 84, 212, { size: 70, color: show ? COL.orange : COL.purple, stroke: false }); }
      }
      if (this.kind === 'count') for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (!a) continue; const c = Math.min(n, this.cnt[k].count);
        st.panel(a.x - 62, GROUND + 22, 124, 60, { r: 24, border: PCOL[k] }); st.text(digits(c), a.x - 14, GROUND + 54, { size: 44, color: this.fin[k] ? COL.green : COL.ink, stroke: false }); st.text('/' + num, a.x + 34, GROUND + 58, { size: 22, stroke: false, alpha: 0.6 }); }
      for (let k = 0; k < this.goal; k++) { g.fillStyle = k < this.round ? COL.green : k === this.round ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(34 + k * 24, H - 20, 7, 0, Math.PI * 2); g.fill(); }
    }
    if (show && this.cheerWord) { const k = Math.min(1, this.pt / 0.25); st.text(this.cheerWord, W / 2, 322, { size: 84 * (0.6 + 0.4 * k) * (1 + 0.03 * Math.sin(st.time * 6)), color: COL.pink, sw: 16, maxW: 900 }); }   // the cheer stays up while it is spoken
    const r = hud(app, { title: t('g_numbers'), did: this.phase === 'find' || this.phase === 'count' });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, this.cast); if (e === 'again') app.goto('numbers'); if (e === 'home') app.goto('hub'); }
  }
}
