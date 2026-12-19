// BUNNY RUN: the three-lane runner. Jump the logs, duck the rainbows, step left and right around the mushrooms,
// collect stars, fruit and the letters of a word. 1-4 players run side by side, each controlled by their own body.
// Rules and numbers are the tuned ones from the first game (love/systems/game.lua): no lives, no game over,
// "easy timing" floats a jumper over the log, a bump only wobbles and slows.
import { W, H, COL, PCOL, prop } from '../render/stage.js';
import { Character, loadRig } from '../render/cutout.js';
import * as Cut from '../core/cutrig.js';
import { t, pick, state as lang, SAY } from '../core/i18n.js';
import { settings, record, level } from '../core/settings.js';
import { hud, Presence, endScreen, praise } from './common.js';
import * as A from '../core/audio.js';

const LANE = 2.2, SPAWN_Z = -72;
const SPEEDS = { slow: 6.5, normal: 9, fast: 12 }, GAP = { slow: 4.6, normal: 3.5, fast: 2.7 }, CUE_T = { slow: 3.2, normal: 2.6, fast: 2.1 };
const WORDS_EN = ['CAT', 'SUN', 'JUMP', 'STAR', 'BUNNY', 'DOG', 'RUN', 'HOP', 'MOON', 'TREE', 'FROG'];
const WORDS_AR = ['أرنب', 'شمس', 'نجمة', 'قمر', 'بيت', 'قطة', 'باب', 'ورد'];
const FRUIT = ['apple', 'orange', 'banana', 'strawberry', 'carrot'];
const CUE_COL = { JUMP: COL.orange, DUCK: COL.purple, LEFT: COL.pink, RIGHT: COL.blue };
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- pseudo-3D camera (matches the first game's three.js camera) ----
function camera(camX, lookX) {
  const c = { px: camX, py: 4.9, pz: 7.6 }, fov = 55 * Math.PI / 180;
  c.F = (H / 2) / Math.tan(fov / 2);
  const n = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  const f = n(lookX - c.px, 0.6 - 4.9, -10 - 7.6), r = n(f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  c.f = f; c.r = r; c.u = u; c.horizon = H / 2 - ((-u[2]) / (-f[2])) * c.F;
  return c;
}
function project(c, x, y, z) {
  const dx = x - c.px, dy = y - c.py, dz = z - c.pz, d = dx * c.f[0] + dy * c.f[1] + dz * c.f[2];
  if (d < 0.1) return null;
  const xc = dx * c.r[0] + dy * c.r[1] + dz * c.r[2], yc = dx * c.u[0] + dy * c.u[1] + dz * c.u[2], s = c.F / d;
  return { x: W / 2 + xc * s, y: H / 2 - yc * s, s, d };
}
const fog = d => (d <= 45 ? 0 : d >= 80 ? 1 : (d - 45) / 35);

export class Run {
  constructor(app) {
    this.app = app; const P = app.players; this.presence = new Presence(app);
    this.t = 0; this.dist = 0; this.speed = 0; this.boost = 1; this.slowUntil = 0; this.objs = []; this.spawnT = 2.6; this.itemT = 1.2; this.bag = [];
    this.cleared = 0; this.spawned = 0; this.goal = { little: 12, kid: 20, big: 30 }[settings.level] || 12; this.finishZ = null; this.ended = false; this.endT = 0;
    this.words = lang.lang === 'ar' ? WORDS_AR.slice() : [(settings.name || '').toUpperCase().replace(/[^A-Z]/g, '')].filter(w => w.length >= 2 && w.length <= 7).concat(WORDS_EN);
    this.wordI = 0; this.letter = 0; this.nextWordAt = null; this.bigWord = null; this.banner = null; this.cueSaid = null; this.lastCueAt = 0; this.variant = 0;
    this.R = []; this.ch = [];
    for (let i = 0; i < 4; i++) {
      this.R.push({ lane: 0, x: 0, y: 0, vy: 0, air: false, float: null, duckBody: false, duckUntil: 0, duckHold: null, wobble: 0, tilt: 0, run: Math.random() * 6, cue: null, off: P.n === 1 ? 0 : (i - (P.n - 1) / 2) * (P.n === 2 ? 0.9 : 0.68) });
      this.ch.push(new Character(settings.chars[i] || 'me')); if (i < P.n) loadRig(this.ch[i].kind);
    }
    this.phase = 'ready'; this.pt = 0;
    A.playMusic('run', 0.32); A.say('run_intro');
  }
  playable = true;
  debug() { return { log: this.bumpLog, cleared: this.cleared, bumps: this.bumps || 0, spawned: this.spawned, word: this.wordI }; }
  word() { return this.words[this.wordI % this.words.length]; }
  letters() { return [...this.word()]; }
  speedNow() { return SPEEDS[settings.speed] * level().pace * this.boost * (this.t < this.slowUntil ? 0.55 : 1); }
  types() { const a = []; if (settings.mJump) a.push('jump'); if (settings.mDuck) a.push('duck'); if (settings.mSide) a.push('block'); return a.length ? a : ['jump']; }
  nextType() {
    if (!this.bag.length) { for (const v of this.types()) this.bag.push(v, v); for (let i = this.bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } }
    return this.bag.pop();
  }
  active() { const P = this.app.players, out = []; for (let i = 0; i < P.n; i++) if (P.seen(i) || this.app.inputKind() !== 'camera') out.push(i); return out.length ? out : [0]; }
  spawnObstacle(type) {
    this.variant++; let lanes = [-1, 0, 1];
    if (type === 'block') {
      const act = this.active(), who = act[Math.floor(Math.random() * act.length)];
      lanes = [this.R[who].lane];
      if (settings.speed !== 'slow' && Math.random() < 0.35) lanes.push(lanes[0] === 0 ? (Math.random() < 0.5 ? -1 : 1) : 0);
    }
    this.objs.push({ kind: 'obs', type, lanes, z: SPAWN_Z, done: false, cleared: [false, false, false, false], variant: this.variant, id: this.variant });
    this.spawned++;
  }
  spawnItems() {
    const r = Math.random(), lane = settings.mSide ? [-1, 0, 1][Math.floor(Math.random() * 3)] : 0;
    const pending = this.objs.some(o => o.kind === 'item' && o.item === 'letter' && !o.done);
    if (r < 0.45 && !pending && this.letter < this.letters().length) this.objs.push({ kind: 'item', item: 'letter', letter: this.letters()[this.letter], lane, z: SPAWN_Z, y: 1.3 });
    else if (r < 0.7) this.objs.push({ kind: 'item', item: 'fruit', sprite: FRUIT[Math.floor(Math.random() * FRUIT.length)], lane, z: SPAWN_Z, y: 1.0 });
    else for (let k = 0; k < 4; k++) this.objs.push({ kind: 'item', item: 'star', lane, z: SPAWN_Z - k * 2.2, y: 1.0 });
  }
  pending(type) {
    const sp = this.speedNow(), win = CUE_T[settings.speed] + 0.4;
    return this.objs.find(o => o.kind === 'obs' && !o.done && o.type === type && -o.z / sp < win && o.z < 0.5);
  }
  doJump(i) {
    const r = this.R[i]; if (this.phase !== 'play' || r.air) return;
    r.air = true; r.vy = 9.2; A.sfx('jump', 0.7); record('run', 'jump', true);
    const o = this.pending('jump'); if (o && settings.assist) { o.cleared[i] = true; r.float = o; }
    r.duckHold = null; r.duckUntil = 0;
  }
  doDuck(i, on) {
    const r = this.R[i]; if (this.phase !== 'play') return;
    if (on) { r.duckBody = true; A.sfx('duck', 0.7); record('run', 'duck', true); const o = this.pending('duck'); if (o && settings.assist) { o.cleared[i] = true; r.duckHold = o; } }
    else r.duckBody = false;
  }
  setLane(i, l) { const r = this.R[i]; if (this.phase !== 'play') return; if (!settings.mSide) l = 0; l = clamp(l, -1, 1); if (l === r.lane) return; record('run', l < r.lane ? 'left' : 'right', true); r.lane = l; A.sfx('dash', 0.6); }
  ducking(i) { const r = this.R[i]; return r.duckBody || this.t < r.duckUntil || r.duckHold != null; }

  resolve(o) {
    o.done = true; let anyOk = false, anyBad = false;
    for (const i of this.active()) {
      const r = this.R[i], cur = Math.round(r.x / LANE);
      const ok = o.type === 'jump' ? (o.cleared[i] || r.y > 0.55) : o.type === 'duck' ? (o.cleared[i] || this.ducking(i)) : !o.lanes.includes(cur);
      if (ok) { anyOk = true; this.burst(i, '#fff6a8'); }
      else { anyBad = true; r.wobble = 1; this.bumps = (this.bumps || 0) + 1; (this.bumpLog = this.bumpLog || []).push(`${o.type}:p${i}:lane${cur}:blocked${o.lanes}:y${r.y.toFixed(2)}:duck${this.ducking(i)}`); record('run', o.type === 'block' ? 'side' : o.type, false); }
    }
    if (anyOk) { this.cleared++; this.boost = Math.min(1.25, this.boost + 0.015); A.sfx('great', 0.6); if (this.cleared % 3 === 0) { this.banner = { str: t('great'), col: COL.green, t: 1.3 }; if (!A.speaking()) A.say('great'); } }
    if (anyBad) { A.sfx('bump', 0.6); o.squish = 1; if (!anyOk) { this.slowUntil = this.t + 1.4; this.banner = { str: t('oops'), col: COL.pink, t: 1.1 }; } }
  }
  burst(i, col) { const p = this.screenOf(i); if (p) this.app.stage.sparkle(p.x, p.y - 60, 8, col); }
  screenOf(i) { const r = this.R[i]; return this.cam ? project(this.cam, r.x + r.off, r.y, 0) : null; }
  collect(o, i) {
    o.done = true; const P = this.app.players, st = this.app.stage, p = this.screenOf(i) || { x: W / 2, y: 400 };
    if (o.item === 'star') { P.p[i].stars += 1; A.sfx('star', 0.6); st.sparkle(p.x, p.y - 80, 6); }
    else if (o.item === 'fruit') { P.p[i].stars += 2; A.sfx('fruit', 0.7); st.sparkle(p.x, p.y - 80, 8, '#ffd0e0'); }
    else {
      P.p[i].stars += 3; A.sfx('letter', 0.8); st.sparkle(p.x, p.y - 90, 12, '#d0e8ff');
      if (o.letter === this.letters()[this.letter]) {
        this.letter++;
        if (this.letter >= this.letters().length) {
          const w = this.word(); this.bigWord = { str: w, t: 2.6 }; A.sfx('party'); st.confetti(W / 2, 260, 50); this.nextWordAt = this.t + 2.2; record('run', 'word', true);
          if (lang.lang === 'en' && SAY['word_' + w] === undefined) { const keys = [...w].map(c => 'letter_' + c); A.sayQueue(keys.map(k => ({ key: k, text: [k.slice(-1) + '.', k.slice(-1)] })).concat([{ key: 'word_' + w, text: [w.toLowerCase() + '!', w] }])); }
          else A.say({ text: [w, w] });
        }
      }
    }
  }

  want(i) {
    if (this.phase !== 'play') return null;
    const r = this.R[i], c = r.cue;
    if (c === 'JUMP') return { key: 'J' + this.cueId, move: 'jump', react: 0.5, speed: 1.3 };
    if (c === 'DUCK') return { key: 'D' + this.cueId, pose: 'SQUAT', oy: 0.62, react: 0.4 };
    const target = c === 'LEFT' ? r.lane - 1 : c === 'RIGHT' ? r.lane + 1 : r.lane;
    return { key: 'L' + target, pose: 'STAND', ox: target * 1.7, react: c ? 0.45 : 0.9 };
  }
  swipe(d) { const s = this.app.sim; if (this.app.source === 'sim' && !this.app.auto && s) s.act(0, { up: 'jump', down: 'duck', left: 'left', right: 'right' }[d], 1.6); }
  tap() { this.swipe('up'); }

  update(dt) {
    const app = this.app, P = app.players; this.pt += dt;
    if (this.presence.update(dt)) return;
    if (this.phase === 'ready') { if (this.pt > 2.4) { this.phase = 'play'; this.banner = { str: t('GO'), col: COL.green, t: 1 }; A.say('GO'); } }
    const playing = this.phase === 'play';
    const sp = playing ? this.speedNow() : this.phase === 'end' ? 0 : 3;
    this.speed = lerp(this.speed, sp, Math.min(1, dt * 3));
    const dz = this.speed * dt; this.t += dt; this.dist += dz;
    if (this.nextWordAt && this.t >= this.nextWordAt) { this.wordI++; this.letter = 0; this.nextWordAt = null; }
    // body moves
    for (let i = 0; i < P.n; i++) for (const e of P.p[i].events) {
      if (e.type === 'jump') this.doJump(i); else if (e.type === 'duck') this.doDuck(i, e.on); else if (e.type === 'lane') this.setLane(i, e.lane);
    }
    if (playing) {
      this.spawnT -= dt; this.itemT -= dt;
      if (this.spawnT <= 0 && this.spawned < this.goal) { this.spawnObstacle(this.nextType()); this.spawnT = GAP[settings.speed] / level().pace / this.boost; this.itemT = this.spawnT / 2; }
      else if (this.spawnT <= 0 && this.finishZ == null) { this.finishZ = SPAWN_Z; }
      if (this.itemT <= 0) { this.spawnItems(); this.itemT = 99; }
    }
    if (this.finishZ != null) { this.finishZ += dz; if (this.finishZ >= 0 && this.phase === 'play') { this.phase = 'end'; this.ended = true; A.sfx('party'); A.say('i_did'); app.stage.confetti(W / 2, 240, 80); for (let i = 0; i < P.n; i++) P.p[i].stars += 5; } }
    for (const o of this.objs) {
      o.z += dz;
      if (o.kind === 'obs') { if (!o.done && o.z >= -0.2) this.resolve(o); if (o.squish) o.squish = Math.max(0, o.squish - dt * 3); }
      else if (!o.done && Math.abs(o.z) < 0.8) {
        const bob = Math.sin(this.t * 3 + o.z) * 0.12;
        for (const i of this.active()) { const r = this.R[i]; if (Math.abs(r.x - o.lane * LANE) < 1.1 && Math.abs((r.y + 0.9) - (o.y + bob)) < 1.4) this.collect(o, i); }   // everyone in that lane shares it
      }
    }
    this.objs = this.objs.filter(o => o.z <= 10 && !(o.kind === 'item' && o.done));
    // cues: the nearest unresolved obstacle inside the warning window
    let near = null; for (const o of this.objs) if (o.kind === 'obs' && !o.done && (!near || o.z > near.z)) near = o;
    let said = null; const inWin = playing && near && -near.z / Math.max(sp, 0.1) < CUE_T[settings.speed];
    for (let i = 0; i < 4; i++) {
      const r = this.R[i]; let cue = null;
      if (inWin && i < P.n) {
        if (near.type === 'jump') cue = near.cleared[i] ? null : 'JUMP'; else if (near.type === 'duck') cue = near.cleared[i] ? null : 'DUCK';
        else if (near.lanes.includes(r.lane)) { let best = null; for (const l of [-1, 0, 1]) if (!near.lanes.includes(l) && (best == null || Math.abs(l - r.lane) < Math.abs(best - r.lane))) best = l; if (best != null) cue = best < r.lane ? 'LEFT' : 'RIGHT'; }
      }
      r.cue = cue; if (cue && !said) said = cue;
    }
    if (inWin) this.cueId = near.id;
    if (said && near.cuedAs !== said) { near.cuedAs = said; if (performance.now() - this.lastCueAt > 900) { this.lastCueAt = performance.now(); A.say(said); } }
    // physics
    for (let i = 0; i < P.n; i++) {
      const r = this.R[i];
      if (r.air) {
        r.vy -= 24 * dt; r.y += r.vy * dt;
        if (r.float && r.vy <= 0) { r.vy = 0; r.y = lerp(r.y, 1.75 + Math.sin(this.t * 8) * 0.08, Math.min(1, dt * 6)); if (r.float.z > 1.2 || r.float.squish) r.float = null; }
        if (r.y <= 0) { r.y = 0; r.vy = 0; r.air = false; r.float = null; }
      }
      if (r.duckHold && r.duckHold.z > 1.2) r.duckHold = null;
      const prev = r.x; r.x = lerp(r.x, r.lane * LANE, Math.min(1, dt * 9));
      r.tilt = lerp(r.tilt, clamp((r.x - prev) / Math.max(dt, 0.001) * -0.06, -0.4, 0.4), Math.min(1, dt * 10));
      r.wobble = Math.max(0, r.wobble - dt * 1.2); r.run += dt * (2 + this.speed * 1.1);
    }
    if (this.banner && (this.banner.t -= dt) <= 0) this.banner = null;
    if (this.bigWord && (this.bigWord.t -= dt) <= 0) this.bigWord = null;
  }

  // the runner seen from behind: a pose built every frame (run cycle, jump tuck, duck, lane lean, wobble)
  runnerPose(i) {
    const ch = this.ch[i], r = this.R[i], rig = ch.r; if (!rig) return;
    const p = Cut.copy(rig.poses.idle), s = Math.sin(r.run * 2.2), c = Math.cos(r.run * 2.2), duck = this.ducking(i), moving = this.speed > 0.5 ? 1 : 0.15;
    Object.assign(p.variants, { head: 'back', torso: 'back', earL: 'back', earR: 'back' }); p.hide = ['eyes', 'mouth']; p.drawOrder = 'back';
    const a = p.angles;
    if (r.air) { a.upperLegL = 38; a.lowerLegL = -70; a.upperLegR = -38; a.lowerLegR = 70; a.upperArmL = 150; a.upperArmR = -150; a.lowerArmL = 10; a.lowerArmR = -10; }
    else {
      a.upperLegL = s * 26 * moving; a.lowerLegL = Math.max(0, -c) * -46 * moving; a.upperLegR = -s * 26 * moving; a.lowerLegR = Math.max(0, c) * 46 * moving;
      a.upperArmL = 20 - s * 34 * moving; a.upperArmR = -20 - s * 34 * moving; a.lowerArmL = -40; a.lowerArmR = 40;
    }
    p.root.rot = r.tilt * 26 + Math.sin(this.t * 22) * 9 * r.wobble; p.root.y = Math.abs(s) * -5 * moving;
    if (duck) { p.scale.torso = [1.05, 0.62]; p.root.y += 26; a.upperLegL = 60; a.lowerLegL = -110; a.upperLegR = -60; a.lowerLegR = 110; a.head = 0; a.upperArmL = 70; a.upperArmR = -70; }
    ch.livePose = p; ch.wanted = null; ch.anim = null;
  }

  draw(g, dt) {
    const app = this.app, st = app.stage, P = app.players;
    const lead = this.R[0], camX = P.n === 1 ? lead.x * 0.35 : 0, cam = camera(camX, P.n === 1 ? lead.x * 0.25 : 0); this.cam = cam;
    // sky and far hills from the painted meadow, then our own ground and road in perspective
    const sky = g.createLinearGradient(0, 0, 0, cam.horizon); sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(1, '#e8f8ff'); g.fillStyle = sky; g.fillRect(0, 0, W, cam.horizon + 2);
    st.sprite('sun', 1080, 96, 140, { center: true, rot: Math.sin(this.t * 0.5) * 0.08 });
    for (let k = 0; k < 5; k++) { const x = ((k * 330 - this.t * (6 + k * 2)) % (W + 300) + W + 300) % (W + 300) - 150; st.sprite('cloud', x, 70 + (k * 53) % 110, 70 + (k % 3) * 22, { center: true, alpha: 0.95 }); }
    // rolling hills on the horizon
    for (const [amp, col, off, yy] of [[30, '#bfe9b0', 0, 8], [22, '#a5dd97', 2.1, 22]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, cam.horizon + 40); for (let x = 0; x <= W; x += 40) g.lineTo(x, cam.horizon - yy - amp * (0.5 + 0.5 * Math.sin(x * 0.006 + off + camX * 0.05))); g.lineTo(W, cam.horizon + 40); g.fill(); }
    const grass = g.createLinearGradient(0, cam.horizon, 0, H); grass.addColorStop(0, '#b9e8a4'); grass.addColorStop(1, '#7fd16c'); g.fillStyle = grass; g.fillRect(0, cam.horizon, W, H - cam.horizon);
    const zFar = -78, zNear = 6.5, quad = (x0, x1, col) => { const a = project(cam, x0, 0, zFar), b = project(cam, x1, 0, zFar), c = project(cam, x1, 0, zNear), d = project(cam, x0, 0, zNear); if (!a || !c) return; g.fillStyle = col; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.fill(); };
    quad(-3.75, 3.75, '#ffffff'); quad(-3.3, -1.1, '#ffc2d6'); quad(-1.1, 1.1, '#ffe89a'); quad(1.1, 3.3, '#b5dcff');
    // dashes scrolling toward the player
    g.fillStyle = 'rgba(255,255,255,0.95)';
    for (const lx of [-1.1, 1.1]) for (let k = 0; k < 20; k++) { const z = zNear - ((k * 4 - (this.dist % 4)) + 4); if (z < zFar) continue; const a = project(cam, lx - 0.07, 0, z - 1.6), b = project(cam, lx + 0.07, 0, z - 1.6), c = project(cam, lx + 0.07, 0, z), d = project(cam, lx - 0.07, 0, z); if (!a || !c) continue; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.fill(); }
    // everything that stands on the ground, far to near
    const list = [];
    const SCN = ['tree', 'bush_flowers', 'tree_pink', 'tulips', 'pine', 'bush', 'daisies', 'fence', 'tree', 'mushroom', 'house_red', 'bush', 'tree_pink', 'daisies', 'house_blue', 'mushrooms_brown'];
    const SH = { tree: 4.2, tree_pink: 4.0, pine: 4.6, bush: 1.5, bush_flowers: 1.5, tulips: 1.0, daisies: 1.0, fence: 1.2, mushroom: 0.9, mushrooms_brown: 0.9, house_red: 4.4, house_blue: 4.4 };
    const base = Math.floor(this.dist / 6);
    for (let k = -1; k < 15; k++) { const idx = base + k, z = zNear - (k * 6 - (this.dist % 6)) - 6; for (const side of [-1, 1]) { const h = hash(idx * 2 + (side > 0 ? 1 : 0)); const name = SCN[Math.floor(h * SCN.length)]; list.push({ z, kind: 'scn', name, x: side * (5.2 + hash(idx * 7 + side) * 4.5), h: SH[name] }); } }
    for (const o of this.objs) list.push(o);
    if (this.finishZ != null) list.push({ kind: 'finish', z: this.finishZ });
    for (let i = 0; i < P.n; i++) list.push({ kind: 'pl', z: 0.01 + i * 0.001, i });
    list.sort((a, b) => a.z - b.z);
    for (const o of list) {
      if (o.kind === 'scn') { if (o.z > 4.5) continue; const p = project(cam, o.x, 0, o.z); if (!p) continue; g.globalAlpha = (1 - fog(p.d)) * clamp((4.5 - o.z) / 1.5, 0, 1); st.sprite(o.name, p.x, p.y, o.h * p.s); g.globalAlpha = 1; }
      else if (o.kind === 'finish') { if (o.z > 3) continue; const a = project(cam, -3.6, 0, o.z), b = project(cam, 3.6, 0, o.z); if (!a) continue; g.globalAlpha = 1 - fog(a.d); const hh = 3.4 * a.s; g.fillStyle = '#fff'; g.fillRect(a.x - 6, a.y - hh, 12 * a.s / 40 + 6, hh); g.fillRect(b.x - 6, b.y - hh, 12 * a.s / 40 + 6, hh); const bw = b.x - a.x; for (let k = 0; k < 12; k++) { g.fillStyle = k % 2 ? COL.pink : '#fff'; g.fillRect(a.x + bw * k / 12, a.y - hh, bw / 12 + 1, hh * 0.2); } g.globalAlpha = 1; }
      else if (o.kind === 'obs') this.drawObs(g, cam, o);
      else if (o.kind === 'item') this.drawItem(g, cam, o);
      else this.drawRunner(g, cam, o.i, dt);
    }
    // ---- HUD ----
    const lt = this.letters(), rtlW = lang.lang === 'ar';
    const bw = 58, x0 = W / 2 - (lt.length * bw) / 2;
    st.panel(x0 - 18, 104, lt.length * bw + 36, 72, { r: 24 });
    lt.forEach((ch, k) => { const idx = rtlW ? lt.length - 1 - k : k, got = k < this.letter, nxt = k === this.letter; st.text(ch, x0 + idx * bw + bw / 2, 142, { size: nxt ? 50 : 44, color: got ? COL.green : nxt ? COL.orange : '#c9c2d6', stroke: false, ar: rtlW }); });
    // the cue: one big arrow + word (the same for everyone on JUMP / DUCK; per player for sides)
    const cues = this.R.slice(0, P.n).map(r => r.cue), common = cues.find(c => c === 'JUMP' || c === 'DUCK') || (P.n === 1 ? cues[0] : null);
    if (common) { const cx = common === 'LEFT' ? W * 0.33 : common === 'RIGHT' ? W * 0.67 : W / 2; this.drawCue(st, common, cx, 290, 1); }
    else for (let i = 0; i < P.n; i++) if (cues[i]) { const p = this.screenOf(i); if (p) this.drawCue(st, cues[i], p.x, p.y - 330, 0.55); }
    if (this.banner) st.text(this.banner.str, W / 2, 420, { size: 110, color: this.banner.col, alpha: Math.min(1, this.banner.t * 3) });
    if (this.bigWord) { st.text(this.bigWord.str, W / 2, 330, { size: 170 + 10 * Math.sin(this.t * 8), color: COL.pink, sw: 30, ar: rtlW }); }
    if (this.phase === 'ready') st.text(t('g_run'), W / 2, 330, { size: 100, color: COL.green });
    st.bar(W / 2 - 200, H - 26, 400, 12, Math.min(1, this.spawned / this.goal + (this.finishZ != null ? 0.05 : 0)), COL.green);
    hud(app, {});
    this.presence.draw();
    if (this.phase === 'end') { const e = endScreen(app, null); if (e === 'again') app.goto('run'); if (e === 'home') app.goto('hub'); }
  }
  drawCue(st, cue, x, y, k) {
    const arrow = { JUMP: 'up', DUCK: 'down', LEFT: 'right', RIGHT: 'right' }[cue], pulse = 1 + 0.06 * Math.sin(this.t * 9);
    st.sprite(arrow, x, y - 70 * k, 120 * k * pulse, { center: true, sx: cue === 'LEFT' ? -1 : 1 });
    st.text(t(cue), x, y + 40 * k, { size: 96 * k, color: CUE_COL[cue], sw: 20 * k });
  }
  drawObs(g, cam, o) {
    const st = this.app.stage, sq = o.squish != null ? 0.35 + 0.65 * (1 - Math.min(1, (1 - o.squish) * 1.5)) : 1;
    if (o.z > 3.2) return; const p = project(cam, 0, 0, o.z); if (!p) return; g.globalAlpha = (1 - fog(p.d)) * (o.squish != null ? Math.max(0, o.squish) : 1) * clamp((3.2 - o.z) / 1.6, 0, 1);
    if (o.type === 'jump') { const name = o.variant % 2 ? 'log' : 'hedge'; for (const l of [-1, 0, 1]) { const q = project(cam, l * LANE, 0, o.z); st.sprite(name, q.x, q.y + 4, 1.0 * q.s * sq, {}); } }
    else if (o.type === 'duck') {
      if (o.variant % 2) { const q = project(cam, 0, 0, o.z); const im = prop('rainbow_arch'); if (im) { const w = 7.6 * q.s, h = w * im.height / im.width * 0.72; g.drawImage(im, q.x - w / 2, q.y - h, w, h); } }
      else for (const l of [-1.1, 1.1]) { const q = project(cam, l * LANE * 0.9, 2.6, o.z); st.sprite('branch', q.x, q.y + 1.3 * q.s, 1.9 * q.s, { sx: l < 0 ? 1 : -1 }); }
    } else { const names = ['mushroom_big', 'gift_big', 'rocks', 'hay']; for (const l of o.lanes) { const q = project(cam, l * LANE, 0, o.z); st.sprite(names[o.variant % names.length], q.x, q.y + 4, 1.9 * q.s * sq, {}); } }
    g.globalAlpha = 1;
  }
  drawItem(g, cam, o) {
    if (o.done || o.z > 3) return; const st = this.app.stage, bob = Math.sin(this.t * 3 + o.z) * 0.12, p = project(cam, o.lane * LANE, o.y + bob, o.z); if (!p) return;
    g.globalAlpha = 1 - fog(p.d);
    if (o.item === 'star') st.sprite('star', p.x, p.y, 0.8 * p.s, { center: true, rot: Math.sin(this.t * 2 + o.z) * 0.2 });
    else if (o.item === 'fruit') st.sprite(o.sprite, p.x, p.y, 0.9 * p.s, { center: true });
    else { const r = 0.62 * p.s; g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill(); g.lineWidth = Math.max(2, r * 0.16); g.strokeStyle = COL.orange; g.stroke(); st.text(o.letter, p.x, p.y + r * 0.06, { size: r * 1.25, color: COL.purple, stroke: false, ar: lang.lang === 'ar' }); }
    g.globalAlpha = 1;
  }
  drawRunner(g, cam, i, dt) {
    const P = this.app.players, r = this.R[i], ch = this.ch[i], st = this.app.stage;
    const p = project(cam, r.x + r.off, 0, 0), py = project(cam, r.x + r.off, r.y, 0); if (!p) return;
    this.runnerPose(i); ch.update(dt || 0.016);
    const h = (P.n > 2 ? 2.25 : P.n === 2 ? 2.5 : 2.7) * p.s;
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.beginPath(); g.ellipse(p.x, p.y, 0.6 * p.s * (1 - Math.min(0.5, r.y * 0.2)), 0.14 * p.s, 0, 0, Math.PI * 2); g.fill();
    const seen = P.seen(i) || this.app.inputKind() !== 'camera';
    ch.draw(g, p.x, py.y, h, { shadow: false, alpha: seen ? 1 : 0.45 });
    if (P.n > 1) { g.fillStyle = PCOL[i]; g.beginPath(); g.arc(p.x, p.y + 20, 15, 0, Math.PI * 2); g.fill(); st.text(i + 1, p.x, p.y + 21, { size: 18, color: '#fff', stroke: false }); }
  }
}
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
