// Shared pieces of every game: the cast on stage (Bunny the teacher + each player's own puppet), the HUD, praise,
// the "come back" pause, the end screen, and the helper that turns a move id into what Bunny shows.
import { W, H, COL, PCOL } from '../render/stage.js';
import { Character, loadRig } from '../render/cutout.js';
import { P as STICK, MOVES, DEMOS, track } from '../core/rig.js';
import { t, pick, rtl } from '../core/i18n.js';
import { settings, record, level, save } from '../core/settings.js';
import * as A from '../core/audio.js';

export const GROUND = 632;
const YAYS = ['yay1', 'i_did', 'yay3', 'yay4', 'yay5'];   // "I did it!", not "You did it!": an echoing child should hear the words that are right for THEM to say

export class Cast {
  constructor(app) {
    this.app = app; this.bunny = new Character('bunny'); this.chars = []; this.glow = [0, 0, 0, 0]; this.mood = [0, 0, 0, 0]; this.anchor = [];
    this.sync();
  }
  sync() {
    const n = this.app.players.n;
    for (let i = 0; i < 4; i++) { const kind = settings.chars[i] || 'me'; if (!this.chars[i] || this.chars[i].kind !== kind) this.chars[i] = new Character(kind); }
    loadRig('bunny'); for (let i = 0; i < n; i++) loadRig(this.chars[i].kind);
  }
  // where everyone stands. teacher = Bunny shown at the left.
  layout(teacher = true, area = null) {
    const n = this.app.players.n, slots = [];
    let hh = [390, 350, 290, 250][n - 1];
    let x0 = teacher ? (n <= 2 ? 500 : 360) : 120, x1 = W - 90;
    if (area) { x0 = area[0]; x1 = area[1]; hh = Math.min(hh, (x1 - x0) / n * 1.15, area[2] || hh); }
    for (let i = 0; i < n; i++) slots.push({ x: n === 1 ? (area ? (x0 + x1) / 2 : teacher ? 820 : W / 2) : x0 + (x1 - x0) * (i + 0.5) / n, h: hh });
    return { slots, bunny: { x: n <= 2 ? 240 : 170, h: n <= 2 ? 370 : 280 }, span: n === 1 ? 1 : Math.min(1, ((x1 - x0) / n) / (hh * 0.95)) };
  }
  // Bunny shows a move (MOVES id), a pack pose name, or a stick pose
  bunnyShow(what, token = '') {
    const b = this.bunny, m = typeof what === 'string' ? MOVES[what] : null;
    this.bunnyStick = null; this.celebrateT = 0;
    if (m) {
      if (m.anim) b.show(m.anim, { anim: true, loop: m.loop, token, travel: what === 'left' ? -60 : what === 'right' ? 60 : 0 });
      else if (m.pose) b.show(m.pose, { token });
      else if (m.stickAnim) this.bunnyStick = { keys: DEMOS[m.stickAnim], t0: this.app.stage.time, loop: true };
      else if (m.stick) this.bunnyStick = { pose: STICK[m.stick], oy: m.oy || 0 };
    } else if (typeof what === 'string') { if (STICK[what]) this.bunnyStick = { pose: STICK[what] }; else b.show(what, { token, anim: !!(b.r && b.r.animations[what]) }); }
    else if (what) this.bunnyStick = { pose: what };
  }
  bunnyCelebrate() { this.bunnyShow('clap'); this.celebrateT = 1.4; }
  bunnyIdle() { this.bunnyStick = null; this.bunny.show('idle_bounce', { anim: true, loop: true }); }
  update(dt) {
    if (this.celebrateT > 0 && (this.celebrateT -= dt) <= 0) this.bunnyIdle();
    const b = this.bunny, s = this.bunnyStick;
    if (s) {
      if (s.keys) { const k = track(s.keys, (this.app.stage.time - s.t0) * (s.rate || 1), s.loop); b.live(k.pose, { ox: k.ox, oy: k.oy, mouth: 'smile' }); }
      else {   // ease toward the stick pose so Bunny moves into it instead of snapping
        s.k = Math.min(1, (s.k || 0) + dt * 3.2); const e = s.k * s.k * (3 - 2 * s.k);
        const from = s.from || (s.from = STICK.STAND), o = {};
        for (const j in s.pose) o[j] = [from[j][0] + (s.pose[j][0] - from[j][0]) * e, from[j][1] + (s.pose[j][1] - from[j][1]) * e];
        b.live(o, { oy: (s.oy || 0) * e, mouth: 'smile' });
      }
    }
    b.talk(A.voiceLevel()); b.update(dt);
    const P = this.app.players;
    for (let i = 0; i < P.n; i++) {
      const pl = P.p[i], ch = this.chars[i];
      if (pl.pose && pl.lm) {
        const span = this.span || 1;
        ch.live(pl.pose.pose, { ox: Math.max(-2.2, Math.min(2.2, pl.pose.ox)) * span, oy: Math.max(-1.2, Math.min(0.9, pl.pose.oy)), back: pl.pose.sx < 0,
          eyes: this.mood[i] > 0 ? 'happy' : null, mouth: this.mood[i] > 0 ? 'open' : 'smile' });
      } else if (ch.wanted !== 'idle_bounce:a') ch.show('idle_bounce', { anim: true, loop: true });
      ch.update(dt);
      this.glow[i] = Math.max(0, this.glow[i] - dt * 0.9); this.mood[i] = Math.max(0, this.mood[i] - dt);
    }
  }
  // draw Bunny (if teacher) and every player's character; fills this.anchor[i] = {x, top, hip, handL, handR, u}
  draw(g, o = {}) {
    const L = this.layout(o.teacher !== false, o.area), P = this.app.players, st = this.app.stage;
    this.span = L.span;
    if (o.teacher !== false && !o.hideBunny) this.bunnyAt = this.bunny.draw(g, o.bunnyX || L.bunny.x, GROUND + (o.bunnyDy || 0), o.bunnyH || L.bunny.h, { glow: o.bunnyGlow || 0 });
    for (let i = 0; i < P.n; i++) {
      const s = L.slots[i], seen = P.seen(i);
      const a = this.chars[i].draw(g, s.x, GROUND + (P.n > 2 ? 6 : 10), s.h, { glow: this.glow[i], crown: o.crown === i, alpha: seen ? 1 : 0.45 });
      this.anchor[i] = a ? Object.assign(a, { x: s.x, h: s.h }) : { x: s.x, h: s.h, top: [s.x, GROUND - s.h], hip: [s.x, GROUND - s.h * 0.3], handL: [s.x - 40, GROUND - s.h * 0.4], handR: [s.x + 40, GROUND - s.h * 0.4], u: s.h / 300 };
      if (P.n > 1 && o.tags !== false) {   // a coloured dot under each player so everyone knows who is who
        g.fillStyle = PCOL[i]; g.beginPath(); g.ellipse(s.x, GROUND + 34, 46, 12, 0, 0, Math.PI * 2); g.fill();
        st.text(i + 1, s.x, GROUND + 35, { size: 22, color: '#fff', stroke: false });
      }
    }
    return L;
  }
  cheer(i) { this.glow[i] = 1; this.mood[i] = 1.4; }
}

// ---------- music on / off: one tap, on every main screen ----------
export function musicButton(app, x, y, w = 84, h = 76) {
  const st = app.stage, on = settings.music !== false;
  if (st.button('music', on ? '🎵' : '🔇', x, y, w, h, { color: on ? COL.teal : '#a7a3b8', size: 38, r: 22 })) {
    settings.music = !on; save();
  }
}

// ---------- HUD ----------
export function hud(app, o = {}) {
  const st = app.stage, P = app.players;
  const ended = app.scene && app.scene.ended;
  if (o.title && !ended) st.text(o.title, W / 2, 40, { size: 30, color: o.titleColor || COL.purple, stroke: o.titleColor === '#fff' ? 'rgba(40,30,80,0.75)' : COL.white, maxW: 620 });
  if (o.stars !== false && !ended) {
    if (P.n === 1) st.stars(P.p[0].stars, W / 2, o.title ? 92 : 52);
    else for (let i = 0; i < P.n; i++) st.stars(P.p[i].stars, W / 2 + (i - (P.n - 1) / 2) * 130, o.title ? 92 : 52, PCOL[i], 34);
  }
  if (st.button('back', '', 22, 18, 78, 70, { icon: 'home', color: COL.blue, noFocus: false })) app.goto('hub');
  if (st.button('gear', '', W - 100, 18, 78, 70, { icon: 'gear', color: '#9ad7ff', hold: 1 })) app.openParent();
  musicButton(app, W - 188, 18, 78, 70);
  if (o.did && st.button('did', '', W - 100, H - 96, 78, 74, { icon: 'thumb', color: COL.yellow })) return 'did';
  return null;
}
// the big written word for the current move: appears with the demonstration, in the move's colour
export function bigWord(app, word, o = {}) {
  if (!word || !settings.words) return;
  const st = app.stage, y = 178, size = Math.min(o.size || 88, 92);
  const pulse = 1 + 0.03 * Math.sin(st.time * 5);
  st.text(word, o.x ?? W / 2, y, { size: size * pulse, color: o.color || COL.pink, sw: size * 0.2, maxW: o.maxW || 900 });
}
export function banner(app, str, col = COL.green, y = 300) { app.stage.float(str, W / 2, y, col, 84); }

export function praise(app, cast, i, o = {}) {
  const st = app.stage, P = app.players, a = cast && cast.anchor[i];
  P.p[i].stars += o.stars ?? 1; record(app.gameId, '_star', true, o.stars ?? 1);
  if (cast) cast.cheer(i);
  const x = a ? a.top[0] : W / 2, y = a ? a.top[1] + 40 : 300;
  // celebration goes off beside and above the character, never across the face
  if (!o.quiet) { A.sfx('chime'); st.confetti(x - 115, y - 30, 13, -230); st.confetti(x + 115, y - 30, 13, 230); } else { A.sfx('star', 0.7); st.sparkle(x - 70, y - 70, 5); st.sparkle(x + 70, y - 70, 5); }
  st.flyStar(x, y - 60, W / 2 + (P.n === 1 ? 0 : (i - (P.n - 1) / 2) * 130) - 40, 60);
  if (o.voice !== false && !A.speaking()) { app.yay = ((app.yay || 0) + 1) % YAYS.length; A.say(YAYS[app.yay]); }
}

// "Come back so I can see you": true while the game should wait (camera on, nobody visible for 1.2 s)
export class Presence {
  constructor(app) { this.app = app; this.lost = 0; this.back = 0; this.paused = false; this.said = -1e9; }
  update(dt) {
    const P = this.app.players;
    if (this.app.inputKind() !== 'camera') { this.paused = false; return false; }
    if (P.anySeen()) { this.lost = 0; this.back += dt; if (this.paused && this.back > 0.5) this.paused = false; }
    else { this.back = 0; this.lost += dt; if (this.lost > 1.2) { if (!this.paused) this.said = -1e9; this.paused = true; } }
    if (this.paused && this.app.stage.time - this.said > 8) { this.said = this.app.stage.time; A.say('comeBack'); }
    return this.paused;
  }
  draw() {
    if (!this.paused) return;
    const st = this.app.stage, g = st.g;
    g.fillStyle = 'rgba(40,30,70,0.45)'; g.fillRect(0, 0, W, H);
    st.panel(W / 2 - 380, 250, 760, 190);
    st.sprite('camera', W / 2 - 290, 345, 110, { center: true });
    st.text(t('comeBack'), W / 2 + 60, 345, { size: 44, maxW: 540, stroke: false });
  }
}

// the end of a game: stars, two big buttons, never a "you lost"
export function endScreen(app, cast, o = {}) {
  const st = app.stage, P = app.players, g = st.g;
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(0, 0, W, H);
  st.text(o.title || t('allDone'), W / 2, 130, { size: 96, color: COL.green });
  const total = P.p.slice(0, P.n).reduce((s, p) => s + p.stars, 0);
  if (P.n === 1) { st.sprite('star_face', W / 2 - 70, 290, 120, { center: true, rot: Math.sin(st.time * 3) * 0.15 }); st.text(total, W / 2 + 60, 292, { size: 100, color: COL.orange }); }
  else for (let i = 0; i < P.n; i++) { const x = W / 2 + (i - (P.n - 1) / 2) * 200; st.panel(x - 85, 230, 170, 120, { border: PCOL[i] }); st.sprite('star', x - 36, 290, 64, { center: true }); st.text(P.p[i].stars, x + 34, 292, { size: 60, stroke: false }); if (o.crown === i) st.sprite('crown', x, 232, 60, { center: true }); }
  let r = null;
  if (st.button('again', t('again'), W / 2 - 330, 560, 300, 96, { color: COL.green, icon: 'play' })) r = 'again';
  if (st.button('home2', t('home'), W / 2 + 30, 560, 300, 96, { color: COL.blue, icon: 'home' })) r = 'home';
  if (st.useFocus && !st.focus) st.focus = 'again';
  return r;
}

// a painted backdrop with a soft floor band so the characters' feet always read
export function backdrop(app, name = 'meadow_day') { app.stage.cover('bg/' + name + '.jpg'); }

// seconds a player gets for a move at the current level and try
export const windowFor = attempt => level().window + (attempt > 0 ? 1 : 0);
export const moveWord = id => { const m = MOVES[id]; return m ? pick([m.en, m.ar]) : ''; };
export const moveColor = id => ({ jump: COL.orange, left: COL.pink, right: COL.blue, duck: COL.purple, up: COL.green, down: COL.teal, turn: COL.purple, clap: COL.pink, stomp: COL.orange, hug: COL.pink, wide: COL.blue }[id] || COL.pink);
