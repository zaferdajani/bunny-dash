// NUMBER HOP: numbers you can see, hear, read and feel in your body. Rounds take turns between two kinds:
//  count - a numeral with that many carrots: jump (or lift your arms) that many times while Bunny counts out loud.
//          Each player has their own counter; extra jumps are simply not counted, so nobody can get it wrong.
//  find  - number bubbles around each player's own character, popped with the hands:
//          1) hear and see a numeral, find the same one   2) count the pictures, find how many (quantity -> numeral:
//          the step that matters for children who read numerals long before they mean anything)
//          3) what comes next   4) two groups together (oldest level only).
// A wrong bubble only wobbles, the right one glows after a while, and the answer is always said back at the end.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, state as lang } from '../core/i18n.js';
import { settings, record } from '../core/settings.js';
import { Cast, hud, praise, endScreen, backdrop, GROUND } from './common.js';
import { shuffle } from './copy.js';
import { Bubbles } from './bubbles.js';
import { RepCounter } from './exercise.js';
import * as A from '../core/audio.js';

const PICS = ['apple', 'star', 'balloon', 'strawberry', 'banana', 'heart'];
export const digits = n => lang.lang === 'ar' ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export class Numbers extends Bubbles {
  constructor(app) {
    super(app, { id: 'words', quiet: true });
    const lv = settings.level; this.max = lv === 'little' ? 5 : 10; this.goal = lv === 'little' ? 6 : 8;
    this.pool = shuffle(Array.from({ length: this.max }, (_, i) => i + 1)); this.finds = 0; this.counts = 0; this.cnt = []; this.fin = []; this.said = 0; this.kind = null;
    A.playMusic('exercise', 0.3); A.say('num_intro');
  }
  nextN(lo = 1, hi = this.max) { for (let k = 0; k < this.pool.length; k++) { const n = this.pool[k]; if (n >= lo && n <= hi) { this.pool.splice(k, 1); this.pool.push(n); return n; } } return lo; }
  startRound() {
    const P = this.app.players, lv = settings.level; this.round++; this.pt = 0; this.done = [false, false, false, false]; this.hinted = false; this.said = 0;
    for (let i = 0; i < 4; i++) this.bub[i] = [];
    if (this.round % 2 === 0) {                                             // ----- count with your body
      const move = settings.mJump && this.counts % 2 === 0 ? 'hops' : 'arms', n = this.nextN(1, lv === 'little' ? 5 : 8);
      this.kind = 'count'; this.phase = 'count'; this.counts++; this.target = { key: n, move };
      this.cnt = [0, 1, 2, 3].map(() => new RepCounter(move, settings.sens, P.aspect)); this.fin = [false, false, false, false];
      this.cast.bunnyShow('wave', 'n' + this.round); A.sayQueue([move === 'hops' ? 'num_jump' : 'num_arms', 'n' + n]);
      return;
    }
    const f = this.finds++; let kind = f === 0 ? 'numeral' : 'many', n, a = 0, b = 0;   // ----- find the number
    if (lv !== 'little' && f >= 2) kind = f % 2 === 0 ? 'next' : (lv === 'big' ? 'add' : 'many');
    if (kind === 'next') n = this.nextN(3, this.max);
    else if (kind === 'add') { n = this.nextN(3, this.max); a = rnd(1, n - 1); b = n - a; }
    else n = this.nextN();
    this.kind = kind; this.phase = 'find'; this.target = { key: n, a, b, pic: PICS[this.round % PICS.length] };
    const near = shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x >= 1 && x <= this.max)).slice(0, 2);
    for (let i = 0; i < P.n; i++) {
      const opts = shuffle([n, ...near]), angs = shuffle([[-1, 120], [1, 120], [Math.random() < 0.5 ? -1 : 1, 168]]);
      opts.forEach((k, j) => this.bub[i].push({ side: angs[j][0], ang: angs[j][1], t: 0, col: '#ffffff', label: digits(k), wob: 0, seed: j * 2, noun: k }));
    }
    this.cast.bunnyShow('wave', 'n' + this.round);
    if (kind === 'numeral') A.sayQueue(['num_find', 'n' + n]); else A.say('num_' + kind);
  }
  want(i) {
    if (this.phase === 'count' && !this.fin[i]) return { key: `c${this.round}_${this.cnt[i].count}`, move: this.target.move, react: 0.45 + i * 0.1 };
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
        if (!this.fin[k] && c.update(pl.lm, P.rulerOf(k), pl.events)) {
          this.cast.glow[k] = 0.8; A.sfx('tick', 0.5); record('numbers', 'count_moves', true);
          if (c.count >= n) { this.fin[k] = true; praise(app, this.cast, k, { voice: false }); }
        }
        top = Math.max(top, Math.min(n, c.count)); if (P.seen(k) || P.n === 1) all = all && this.fin[k];
      }
      if (top > this.said) { this.said = top; A.say('n' + top); }           // Bunny counts with the leader
      if ((all && this.pt > 1) || this.pt > 10 + n * 3) this.reveal();
      return;
    }
    if (this.phase === 'find') {
      let all = true, any = false;
      if (!this.hinted && this.pt > 9) { this.hinted = true; A.sayQueue(['num_find', 'n' + n]); }
      for (let i = 0; i < P.n; i++) {
        if (!this.done[i]) for (const b of this.bub[i]) if (b.t > 0.6 && this.popped(i, b)) {
          if (b.noun === n) { const p = this.pos(i, b); this.done[i] = true; this.bub[i] = [b]; b.won = true; A.sfx('pop'); st.sparkle(p[0], p[1], 16, '#fff6a8'); praise(app, this.cast, i, { voice: false }); record('numbers', this.skill(), true); }
          else if (b.wob <= 0) { b.wob = 1; b.tried = true; A.sfx('boop', 0.4); }
          break;
        }
        if (P.seen(i) || P.n === 1) all = all && this.done[i]; any = any || this.done[i];
      }
      if ((all && any) || this.pt > 16) { for (let i = 0; i < P.n; i++) if (!this.done[i] && P.seen(i)) record('numbers', this.skill(), false); this.reveal(); }
      return;
    }
    if (this.phase === 'show' && this.pt > 2.4 && (!A.speaking() || this.pt > 5)) { if (this.round + 1 >= this.goal) this.finish(); else this.startRound(); }
  }
  // say the answer back, with the numeral and the pictures side by side
  reveal() { this.phase = 'show'; this.pt = 0; this.cast.bunnyShow('clap'); A.sayQueue(['num_yes', 'n' + this.target.key]); }
  assist() {
    const P = this.app.players;
    if (this.phase === 'count') { for (let i = 0; i < P.n; i++) if (!this.fin[i]) { this.fin[i] = true; praise(this.app, this.cast, i, { voice: false }); } this.reveal(); }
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
        st.text(`${t(tg.move === 'hops' ? 'num_jump_w' : 'num_arms_w')}  ×  ${num}`, W / 2, 156, { size: 28, stroke: false, maxW: 720 });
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
      for (let k = 0; k < this.goal; k++) { g.fillStyle = k < this.round ? COL.green : k === this.round ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (this.goal - 1) * 13 + k * 26, H - 22, 7, 0, Math.PI * 2); g.fill(); }
    }
    const r = hud(app, { title: t('g_numbers'), did: this.phase === 'find' || this.phase === 'count' });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, this.cast); if (e === 'again') app.goto('numbers'); if (e === 'home') app.goto('hub'); }
  }
}
