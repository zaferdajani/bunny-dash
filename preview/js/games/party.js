// PLAY TOGETHER (2-4 players): games that only work when you do them WITH someone.
//  high five     - one raised hand of each neighbour must really meet (a T-pose touch does not count)
//  jump together - everyone jumps within half a second of each other
//  mirror me     - one player is the leader; the others copy the leader's body. The leader changes every round.
//                  (Imitating a real person, not just a cartoon, is the skill this one is for.)
//  + the dance battle and the exercise race
import { W, H, COL, PCOL } from '../render/stage.js';
import { P as STICK } from '../core/rig.js';
import { similarity } from '../core/pose.js';
import { t } from '../core/i18n.js';
import { settings, record } from '../core/settings.js';
import { Cast, hud, bigWord, praise, Presence, endScreen, backdrop, GROUND } from './common.js';
import * as A from '../core/audio.js';

const RAISE = 0.2, HANDS = [15, 19, 16, 20], OWN = { 15: 11, 19: 11, 16: 12, 20: 12 };
const raised = (lm, i, S) => lm[i] && (lm[i].v ?? 1) > 0.3 && lm[i].y < lm[OWN[i]].y - RAISE * S;
// distance between the nearest pair of RAISED hands of two people, in body rulers
export function handsTouch(a, b, aspect, S) {
  let best = Infinity;
  for (const i of HANDS) for (const j of HANDS) if (raised(a, i, S) && raised(b, j, S)) { const d = Math.hypot((a[i].x - b[j].x) * aspect, a[i].y - b[j].y); if (d < best) best = d; }
  return best / S;
}
const MODES = [['highfive', COL.pink, 'thumb'], ['together', COL.orange, 'up'], ['mirror', COL.purple, 'family'], ['battle', '#a35cff', 'note_blue'], ['race', '#f0a020', 'medal']];

export class Party {
  constructor(app, o) {
    this.app = app; this.cast = new Cast(app); app.cast = this.cast; this.presence = new Presence(app);
    this.mode = null; this.pt = 0; this.len = 45; this.ended = false; this.pairs = []; this.last = []; this.usedT = -1e9; this.leader = 0; this.round = 0; this.hold = []; this.lastPose = null; this.flash = 0;
    A.playMusic('family', 0.36); this.cast.bunnyShow('wave'); A.say('party_intro');
    if (app.auto) this.start(o.mode || 'highfive');
  }
  playable = true;
  start(mode) {
    const P = this.app.players;
    if (mode === 'battle') return this.app.goto('dance'); if (mode === 'race') return this.app.goto('exercise');
    this.mode = mode; this.pt = 0; this.ended = false; this.pairs = []; for (let i = 0; i + 1 < P.n; i++) this.pairs.push({ apart: true }); this.last = [-1e9, -1e9, -1e9, -1e9]; this.hold = [0, 0, 0, 0]; this.leader = 0; this.round = 0; this.lastPose = null;
    for (const p of P.p) p.stars = 0;
    A.say({ highfive: 'highfive', together: 'c_together', mirror: 'mirror_intro' }[mode]);
    this.cast.bunnyShow(mode === 'highfive' ? 'high_five' : mode === 'together' ? 'jump' : 'idle_bounce');
  }
  want(i) {
    if (!this.mode || this.ended) return null; const P = this.app.players, ph = Math.floor(this.pt / 1.6);
    if (this.mode === 'highfive') { const left = i % 2 === 0; return ph % 2 === 0 ? { key: 'hf' + ph, pose: left ? 'HIFIVE_A' : 'HIFIVE_B', ox: (left ? 1 : -1) * this.reachOx(), react: 0.1 } : { key: 'hs' + ph, pose: 'STAND', react: 0.1 }; }
    if (this.mode === 'together') return ph % 2 === 0 ? { key: 'j' + ph, move: 'jump', react: 0.3 + (ph % 6 === 4 && i === 1 ? 5 : 0), speed: 1.3 } : null;
    if (i === this.leader) return { key: 'lead' + Math.floor(this.pt / 3.2), pose: ['UP', 'TPOSE', 'DISCO', 'HEAD', 'JACK', 'HIPS', 'DISCO2'][Math.floor(this.pt / 3.2) % 7], react: 0.1 };
    return { key: 'fol' + Math.floor((this.pt - 0.8) / 3.2), pose: ['UP', 'TPOSE', 'DISCO', 'HEAD', 'JACK', 'HIPS', 'DISCO2'][Math.max(0, Math.floor((this.pt - 0.8) / 3.2)) % 7], react: 0.2 };
  }
  reachOx() { const P = this.app.players, a = P.p[0], b = P.p[1]; if (!a.lm || !b.lm) return 0.8; const gap = Math.abs(a.x - b.x) * P.aspect / P.rulerOf(0); return Math.max(0, (gap - 1.72) / 2 + 0.05); }
  update(dt) {
    const app = this.app, P = app.players, st = app.stage; this.cast.update(dt); this.flash = Math.max(0, this.flash - dt);
    if (!this.mode || this.ended) return;
    if (this.presence.update(dt)) return;
    this.pt += dt;
    if (this.mode === 'highfive') {
      for (let i = 0; i + 1 < P.n; i++) {
        const a = P.p[i], b = P.p[i + 1], pr = this.pairs[i]; if (!a.lm || !b.lm) continue;
        const d = handsTouch(a.lm, b.lm, P.aspect, (P.rulerOf(i) + P.rulerOf(i + 1)) / 2);
        if (pr.apart && d < 0.45) { pr.apart = false; praise(app, this.cast, i, { voice: false }); praise(app, this.cast, i + 1, { quiet: true, voice: false }); this.flash = 1; this.flashStr = t('highfive'); record('party', 'highfive', true); const A1 = this.cast.anchor[i], A2 = this.cast.anchor[i + 1]; if (A1 && A2) st.sparkle((A1.x + A2.x) / 2, Math.min(A1.top[1], A2.top[1]) + 30, 24); if (!A.speaking()) A.say('yay5'); }
        if (d > 1.2) pr.apart = true;
      }
    } else if (this.mode === 'together') {
      const act = []; for (let i = 0; i < P.n; i++) { if (P.seen(i)) act.push(i); for (const e of P.p[i].events) if (e.type === 'jump') this.last[i] = P.t; }
      if (act.length >= 2 && P.t - this.usedT > 700) { const ts = act.map(i => this.last[i]); if (Math.max(...ts) - Math.min(...ts) <= 450 && P.t - Math.max(...ts) < 200) { this.usedT = P.t; for (const i of act) praise(app, this.cast, i, { quiet: i > 0, voice: false }); this.flash = 1; this.flashStr = t('jumpTog'); record('party', 'together', true); if (!A.speaking()) A.say('we_did'); } }
    } else if (this.mode === 'mirror') {
      const L = P.p[this.leader];
      if (L.pose && L.lm) {
        const target = L.pose.pose, shape = similarity(STICK.STAND, target);        // how far the leader is from just standing
        const fresh = !this.lastPose || similarity(target, this.lastPose) < 0.8;
        let all = true, any = false;
        for (let i = 0; i < P.n; i++) { if (i === this.leader || !P.seen(i)) continue; any = true; const s = P.p[i].pose ? similarity(P.p[i].pose.pose, target) : 0; this.hold[i] = (shape < 0.62 && fresh && s >= 0.72) ? this.hold[i] + dt : 0; if (s >= 0.72 && shape < 0.62) this.cast.glow[i] = Math.max(this.cast.glow[i], 0.6); all = all && this.hold[i] > 0.7; }
        if (any && all) { for (let i = 0; i < P.n; i++) if (P.seen(i)) praise(app, this.cast, i, { quiet: i !== this.leader, voice: false }); this.lastPose = JSON.parse(JSON.stringify(target)); this.hold = [0, 0, 0, 0]; record('party', 'mirror', true); this.flash = 0.8; this.flashStr = t('great'); }
      }
      if (this.pt > (this.round + 1) * (this.len / Math.max(2, P.n))) { this.round++; if (this.pt < this.len) { do { this.leader = (this.leader + 1) % P.n; } while (!P.seen(this.leader) && P.anySeen() && this.leader !== 0); this.lastPose = null; A.say('mirror_swap'); A.sfx('pop'); } }
    }
    if (this.pt > this.len) { this.ended = true; this.cast.bunnyShow('cheer'); A.sfx('party'); A.say('we_did'); st.confetti(W / 2, 240, 70); }
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    backdrop(app, 'meadow_day');
    if (!this.mode) {
      this.cast.draw(g, {});
      st.text(t('g_party'), W / 2, 150, { size: 64, color: COL.pink });
      MODES.forEach(([id, col, icon], i) => { const w = 330, x = W / 2 - 520 + (i % 3) * 350 + (i > 2 ? 175 : 0), y = 220 + Math.floor(i / 3) * 130; if (st.button('pm_' + id, t({ highfive: 'highfive', together: 'jumpTog', mirror: 'mirror', battle: 'battle', race: 'race' }[id]), x, y, w, 104, { color: col, icon, size: 26 })) this.start(id); });
      hud(app, { stars: false });
      if (st.useFocus && !st.focus) st.focus = 'pm_highfive';
      return;
    }
    this.cast.draw(g, { crown: this.mode === 'mirror' ? this.leader : -1 });
    if (this.mode === 'mirror') { const a = this.cast.anchor[this.leader]; if (a) st.text(t('leader'), a.x, a.top[1] - 44, { size: 30, color: PCOL[this.leader] }); for (let i = 0; i < P.n; i++) { const b = this.cast.anchor[i]; if (b && i !== this.leader) st.ring(b.x, GROUND + 62, 20, this.hold[i] / 0.7, PCOL[i]); } }
    bigWord(app, t({ highfive: 'highfive', together: 'jumpTog', mirror: 'mirror' }[this.mode]), { color: { highfive: COL.pink, together: COL.orange, mirror: COL.purple }[this.mode], y: 196, size: 72, alpha: 1 });
    if (this.flash > 0) st.text(this.flashStr, W / 2, 300, { size: 110, color: COL.green, alpha: Math.min(1, this.flash * 2) });
    st.bar(W / 2 - 220, H - 26, 440, 12, 1 - this.pt / this.len, COL.green);
    hud(app, { title: t('g_party') });
    this.presence.draw();
    if (this.ended) { const e = endScreen(app, this.cast, { title: t('youDidIt') }); if (e === 'again') { this.mode = null; this.ended = false; } if (e === 'home') app.goto('hub'); }
  }
}
