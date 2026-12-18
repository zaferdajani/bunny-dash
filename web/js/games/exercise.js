// EXERCISE: a short workout, counted out loud. Arms, squats, high knees and toe touches are MEASURED (core/form.js):
// a bar beside each player fills as the move gets bigger, a full move earns a gold sparkle, a small one still counts,
// and after two small ones Bunny gives one friendly tip. Hops, jacks and side hops are counted from the move events.
// For those a rep is "out, then back home" (see RepCounter). With 2-4 players
// it is a friendly race: everyone who finishes gets the stars, the first one also gets the crown.
import { W, H, COL, PCOL } from '../render/stage.js';
import { DEMOS } from '../core/rig.js';
import { t } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { Cast, hud, bigWord, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import { FormCounter, MOVES as FORM } from '../core/form.js';
import * as A from '../core/audio.js';

const K = { low: 1.25, normal: 1.0, high: 0.8 };
const vis = (lm, i) => lm[i] && (lm[i].v ?? 1) > 0.3;
// a rep = reach "out", then back "home". hops / squats / sides use the move classifier's events.
export class RepCounter {
  constructor(id, sens = 'normal', aspect = 16 / 9) { this.id = id; this.k = K[sens] || 1; this.aspect = aspect; this.state = 'home'; this.count = 0; this.lastLane = 0; }
  update(lm, S, events = []) {
    let done = false;
    if (this.id === 'hops') { for (const e of events) if (e.type === 'jump') done = true; }
    else if (this.id === 'squats') { for (const e of events) if (e.type === 'duck' && e.on === false) done = true; }
    else if (this.id === 'sides') { for (const e of events) { if (e.type === 'lane' && e.lane !== 0 && e.lane !== this.lastLane) done = true; if (e.type === 'lane') this.lastLane = e.lane; } }
    else if (lm && vis(lm, 11) && vis(lm, 12) && vis(lm, 15) && vis(lm, 16)) {
      const k = this.k, shY = (lm[11].y + lm[12].y) / 2, nose = vis(lm, 0) ? lm[0].y : shY - 0.55 * S;
      const up = lm[15].y < nose - 0.1 * S * k && lm[16].y < nose - 0.1 * S * k, down = lm[15].y > shY + 0.2 * S && lm[16].y > shY + 0.2 * S;
      let out = up, home = down;
      if (this.id === 'jacks' && vis(lm, 27) && vis(lm, 28) && vis(lm, 23) && vis(lm, 24)) {
        const feet = Math.abs(lm[27].x - lm[28].x) * this.aspect, hips = Math.abs(lm[23].x - lm[24].x) * this.aspect;
        out = up && feet > hips * 1.7 * k; home = down && feet < hips * 1.5;
      }
      if (this.state === 'home' && out) this.state = 'out'; else if (this.state === 'out' && home) { this.state = 'home'; done = true; }
    }
    if (done) this.count++;
    return done;
  }
}

const LIST = ['arms', 'knees', 'squats', 'hops', 'toes', 'jacks', 'sides'];
const SHOW = { arms: 'arms', hops: 'hops', squats: 'squats', jacks: 'jacks', sides: 'sides', knees: 'highknees', toes: 'toetouch' };
const PER_GAME = 5;
export class Exercise {
  constructor(app) {
    this.app = app; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    const ok = LIST.filter(e => (settings.mJump || (e !== 'hops' && e !== 'jacks')) && (settings.mDuck || (e !== 'squats' && e !== 'toes')) && (settings.mSide || e !== 'sides'));
    // five a game: arms always opens, the rest take turns from one game to the next
    const turn = Exercise.turn = (Exercise.turn || 0) + 1, rest = ok.filter(e => e !== 'arms'), from = ((turn - 1) * (PER_GAME - 1)) % Math.max(1, rest.length);
    this.list = ['arms', ...[...rest.slice(from), ...rest.slice(0, from)].slice(0, PER_GAME - 1)].filter(e => ok.includes(e));
    this.bigs = [0, 0, 0, 0]; this.measured = [0, 0, 0, 0]; this.tipped = false; this.hint = null;
    this.reps = level().reps; this.ei = -1; this.phase = 'intro'; this.pt = 0; this.cnt = []; this.fin = []; this.crown = -1; this.crowns = [0, 0, 0, 0]; this.ended = false; this.said = 0;
    A.playMusic('exercise', 0.34); this.cast.bunnyShow('wave'); A.say('ex_intro');
  }
  playable = true;
  start(i) {
    const P = this.app.players; this.ei = i; this.phase = 'go'; this.pt = 0; this.crown = -1; this.said = 0; const id = this.list[i];
    this.cnt = []; this.fin = [false, false, false, false];
    for (let k = 0; k < 4; k++) this.cnt.push(FORM[id] ? new FormCounter(id, settings.sens) : new RepCounter(id, settings.sens, P.aspect));
    this.tipped = false; this.hint = null;
    this.cast.bunnyStick = { keys: DEMOS[SHOW[id]], t0: this.app.stage.time, loop: true }; A.say('ex_' + id);
  }
  want(i) { if (this.phase !== 'go' || this.fin[i]) return null; return { key: 'e' + this.ei, loop: SHOW[this.list[this.ei]], speed: 1 - i * 0.08, react: 1.2 }; }
  assist() { if (this.phase === 'go') this.finish(); }
  finish() { this.phase = 'gap'; this.pt = 0; this.cast.bunnyShow('clap'); }
  update(dt) {
    const app = this.app, P = app.players; this.cast.update(dt);
    if (this.presence.update(dt)) return;
    this.pt += dt;
    if (this.phase === 'intro') { if (this.pt > 1.5 && !A.speaking() || this.pt > 6) this.start(0); return; }
    if (this.phase === 'go') {
      let all = true, top = 0; const id = this.list[this.ei];
      for (let k = 0; k < P.n; k++) {
        const pl = P.p[k], c = this.cnt[k];
        const got = this.fin[k] ? null : (c.m ? c.update(pl.lm, P.rulerOf(k), P.aspect, P.t) : c.update(pl.lm, P.rulerOf(k), pl.events));
        if (c.m && !this.fin[k] && c.problem && P.seen(k)) this.hint = c.problem;
        if (got) {
          this.cast.glow[k] = 0.8; A.sfx('tick', 0.5); record('exercise', 'ex_' + id, true);
          if (c.m) {                                                        // a measured move: full ones earn gold, small ones a tip
            this.measured[k]++; record('exercise', 'full_' + id, got.big);
            const a = this.cast.anchor[k];
            if (got.big) { this.bigs[k]++; A.sfx('star', 0.5); if (a) app.stage.sparkle(a.top[0], a.top[1] - 34, 12, '#ffd133'); }
            else if (c.small >= 2 && !this.tipped && !A.speaking()) { this.tipped = true; A.say(c.m.tip); }
          }
          if (c.count >= this.reps) { this.fin[k] = true; praise(app, this.cast, k, { stars: 2, voice: false }); if (this.crown < 0 && P.n > 1 && settings.crowns) { this.crown = k; this.crowns[k]++; } }
        }
        top = Math.max(top, c.count); if (P.seen(k) || P.n === 1) all = all && this.fin[k];
      }
      // count out loud with the leader
      if (top > this.said && top <= 10) { this.said = top; A.say('n' + top); } else if (top > this.said) this.said = top;
      if (this.hint && !this.hintSaid && this.pt > 4 && !A.speaking()) { this.hintSaid = true; A.say('step_back'); }
      if ((all && this.pt > 1) || this.pt > 14 + this.reps * 4) this.finish();
      return;
    }
    if (this.phase === 'gap' && this.pt > 2) { if (this.ei + 1 < this.list.length) this.start(this.ei + 1); else { this.phase = 'end'; this.ended = true; this.cast.bunnyShow('cheer'); A.sfx('party'); A.say('i_did'); app.stage.confetti(W / 2, 240, 70); } }
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, 'meadow_sunset');
    this.cast.draw(g, { crown: this.crown, tags: false });
    if (this.ei >= 0 && this.phase !== 'end') {
      bigWord(app, t('ex_' + this.list[this.ei]), { color: COL.orange, y: 206, size: 80 });
      for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k]; if (!a) continue; const c = this.cnt[k].count;
        st.panel(a.x - 62, GROUND + 22, 124, 60, { r: 24, border: PCOL[k] }); st.text(Math.min(c, this.reps), a.x - 14, GROUND + 47, { size: 38, color: this.fin[k] ? COL.green : COL.ink, stroke: false, ar: false }); st.text('/' + this.reps, a.x + 34, GROUND + 51, { size: 20, stroke: false, alpha: 0.6, ar: false }); }
      if (this.phase === 'go') for (let k = 0; k < P.n; k++) { const a = this.cast.anchor[k], c = this.cnt[k]; if (!a || !c.m || this.fin[k]) continue;
        // the form bar: fills as the move gets bigger; the star at its end is a full move. It lies under the counter,
        // below the feet, where no raised hand can ever cross it.
        const bw = 104, bx = a.x - bw / 2, by = GROUND + 69, lv = c.level, full = lv >= 0.85;
        g.fillStyle = 'rgba(0,0,0,0.10)'; st.rrect(bx, by, bw, 8, 4); g.fill();
        g.fillStyle = full ? '#ffd133' : PCOL[k]; st.rrect(bx, by, Math.max(8, bw * lv), 8, 4); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(bx + bw * 0.85, by - 2); g.lineTo(bx + bw * 0.85, by + 10); g.stroke();
        st.sprite('star', a.x + 84, GROUND + 52, full ? 40 : 28, { center: true, alpha: full ? 1 : 0.5 });
        if (c.big) st.text('★' + c.big, a.x - 90, GROUND + 54, { size: 20, color: '#d98c0d', stroke: false, ar: false }); }
      if (this.phase === 'go' && this.hint) st.text(t('step_back_w'), W / 2, 286, { size: 30, color: COL.purple, sw: 8, maxW: 900 });
      const n = this.list.length; for (let k = 0; k < n; k++) { g.fillStyle = k < this.ei ? COL.green : k === this.ei ? COL.yellow : 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(W / 2 - (n - 1) * 16 + k * 32, 132, 0, 0, Math.PI * 2); g.fill(); }
    }
    const r = hud(app, { title: t(P.n > 1 ? 'race' : 'g_exercise'), did: this.phase === 'go' });
    if (r === 'did') this.assist();
    this.presence.draw();
    if (this.phase === 'end') { let c = -1; const mx = Math.max(...this.crowns); if (P.n > 1 && mx > 0 && this.crowns.filter(x => x === mx).length === 1) c = this.crowns.indexOf(mx); const e = endScreen(app, this.cast, { crown: c }); if (e === 'again') app.goto('exercise'); if (e === 'home') app.goto('hub'); }
  }
}
