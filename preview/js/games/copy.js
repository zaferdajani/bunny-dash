// COPY THE BUNNY and BUNNY SAYS: the core teaching loop.
//  copy: Bunny shows a move, says it, and the word appears. The player copies. Three kind tries, never a fail.
//  says: the same moves, but the picture prompt is faded: first only the spoken + written instruction; Bunny shows
//        the move only if help is needed. (Following a spoken/written direction without a model is the next skill.)
import { W, H, COL, PCOL } from '../render/stage.js';
import { MOVES } from '../core/rig.js';
import { t, pick } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, bigWord, praise, Presence, endScreen, backdrop, windowFor, moveWord, moveColor, GROUND } from './common.js';
import * as A from '../core/audio.js';

const ROUTINE = ['jump', 'left', 'right', 'head', 'up', 'down', 'turn', 'clap', 'headw', 'shoulders', 'knees', 'toes'];
const POOL = ['up', 'down', 'head', 'shoulders', 'knees', 'toes', 'clap', 'stomp', 'jump', 'turn', 'hug', 'wide', 'face', 'wave', 'duck'];
const DEMO_OF = { jump: 'jump', left: 'left', right: 'right', duck: 'duck', turn: 'turn', head: 'head', up: 'up', down: 'down', shoulders: 'shoulders', knees: 'knees', toes: 'toes', face: 'face', wide: 'wide', hug: 'hug', oneup: 'oneup' };

export class Copy {
  constructor(app, o) {
    this.app = app; this.says = o.id === 'says'; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    let list = this.says ? shuffle(POOL).slice(0, level().reps >= 10 ? 10 : 7) : ROUTINE.slice();
    list = list.filter(m => (settings.mJump || m !== 'jump') && (settings.mSide || (m !== 'left' && m !== 'right')) && (settings.mDuck || m !== 'duck'));
    if (!this.says && settings.level === 'little') list = list.filter(m => !['left', 'right', 'turn', 'shoulders'].includes(m));   // 8 moves for the youngest
    this.list = list; this.miss = 0; this.i = -1; this.phase = 'intro'; this.pt = 0; this.attempt = 0; this.done = []; this.word = ''; this.shown = false; this.ended = false;
    A.playMusic('music-march', 0.16);
    this.cast.bunnyShow('wave'); A.say(this.says ? 'says_intro' : 'hello');
  }
  playable = true;
  get move() { return MOVES[this.list[this.i]]; }
  startMove(attempt) {
    const app = this.app, P = app.players, id = this.list[this.i], m = MOVES[id];
    this.attempt = attempt; this.phase = 'do'; this.pt = 0; this.word = moveWord(id); this.limit = windowFor(attempt) + (m.reps ? 2 : 0);
    this.shown = !this.says || attempt > 0;
    if (this.shown) this.cast.bunnyShow(id, 't' + this.i + '_' + attempt); else this.cast.bunnyIdle();
    if (attempt === 0) { if (id === 'headw') A.sayQueue(['song', 'head']); else A.say(m.say); }
    else A.sayQueue([this.says && attempt === 1 ? 'says_show' : attempt === 1 ? 'again' : 'together', m.say]);
    for (let k = 0; k < P.n; k++) { if (attempt === 0) this.done[k] = false; if (!this.done[k]) P.p[k].chk.start({ id: m.check, reps: m.reps ? Math.min(m.reps, 3) : 0, holdMs: m.holdMs || level().hold }, P.t); }
  }
  next() {
    this.i++;
    if (this.i >= this.list.length) { this.phase = 'end'; this.ended = true; this.word = ''; this.cast.bunnyShow('dance'); A.say('ready'); A.sfx('party'); this.app.stage.confetti(W / 2, 240, 70); return; }
    this.startMove(0);
  }
  finishMove(ok) {
    this.phase = 'praise'; this.pt = 0; this.word = '';
    if (ok) { this.miss = 0; this.cast.bunnyShow('clap'); } else { this.cast.bunnyIdle(); A.say('try'); }
  }
  assist() { if (this.phase !== 'do') return; const P = this.app.players; for (let k = 0; k < P.n; k++) if (!this.done[k]) { this.done[k] = true; praise(this.app, this.cast, k); record(this.app.gameId, this.list[this.i], true); } this.finishMove(true); }
  want(i) {
    if (this.phase !== 'do' || this.done[i]) return null;
    const m = this.move, id = this.list[this.i];
    if (m.reps) return { key: id + this.attempt, loop: m.check === 'stomp' ? 'stomp' : 'clap' };
    if (m.check === 'oneup') return { key: id + this.attempt, pose: 'HIFIVE_A' };
    return { key: id + this.attempt, move: DEMO_OF[m.check], react: this.says ? 1.0 : 1.4 };
  }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.presence.update(dt)) return;
    this.pt += dt;
    if (this.phase === 'intro') { if (this.pt > 1.2 && !A.speaking() || this.pt > 6) this.next(); return; }
    if (this.phase === 'do') {
      const id = this.list[this.i];
      if (this.says && !this.shown && this.pt > 4) { this.shown = true; this.cast.bunnyShow(id, 'h' + this.i); A.say('says_show'); }
      let all = true, any = false;
      for (let k = 0; k < P.n; k++) {
        const pl = P.p[k];
        if (!this.done[k]) { const s = pl.chk.update(pl.lm, P.t, pl.events, pl.cls); if (s.done) { this.done[k] = true; praise(app, this.cast, k); record(app.gameId, id, true); } }
        if (P.seen(k) || P.n === 1) all = all && this.done[k]; any = any || this.done[k];
      }
      if (all && any) { this.finishMove(true); return; }
      if (this.pt > this.limit) {
        if (any && P.n > 1) { this.finishMove(true); return; }
        if (this.attempt < (this.miss >= 2 ? 1 : level().tries) - 1) this.startMove(this.attempt + 1);
        else { this.miss++; for (let k = 0; k < P.n; k++) if (!this.done[k] && P.seen(k)) record(app.gameId, id, false); this.finishMove(false); }
      }
    } else if (this.phase === 'praise' && this.pt > 1.7 && (!A.speaking() || this.pt > 3.5)) this.next();
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, 'meadow_day');
    this.cast.draw(g, { bunnyGlow: this.phase === 'praise' ? 0.6 : 0 });
    // progress dots: one per move
    const n = this.list.length;
    for (let k = 0; k < n; k++) { g.fillStyle = k < this.i ? COL.green : k === this.i ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (n - 1) * 15 + k * 30, H - 50, k === this.i ? 11 : 8, 0, Math.PI * 2); g.fill(); }
    if (this.phase === 'do') {
      bigWord(app, this.word, { color: moveColor(this.list[this.i]), y: 232 });
      // in "says", the instruction is in a speech bubble by Bunny until Bunny shows it
      if (this.says && !this.shown && this.cast.bunnyAt) { st.sprite('bubble_speech', this.cast.bunnyAt.top[0] + 150, this.cast.bunnyAt.top[1] - 10, 120, { center: true }); st.sprite('sound_on', this.cast.bunnyAt.top[0] + 150, this.cast.bunnyAt.top[1] - 16, 60, { center: true }); }
      for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (!a) continue; const s = P.p[k].chk.st;
        if (this.done[k]) st.sprite('check', a.x, GROUND + 62, 44, { center: true }); else if (s && s.progress > 0) st.ring(a.x, GROUND + 62, 20, s.progress, PCOL[k]); }
      st.bar(W / 2 - 220, H - 26, 440, 12, 1 - this.pt / this.limit, COL.blue);
    }
    const r = hud(app, { title: t(this.says ? 'g_says' : 'g_copy'), did: this.phase === 'do' });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, this.cast); if (e === 'again') app.goto(app.gameId); if (e === 'home') app.goto('hub'); }
  }
}
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
