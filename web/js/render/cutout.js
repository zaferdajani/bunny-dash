// Draws the cut-out characters (Bunny, Bear, ME and the 19 cast characters) on a 2D canvas: tweened poses with the
// pack's easings, authored animations, breathing, springy ears / tail, blinks, and mouths that follow the voice.
import * as Cut from '../core/cutrig.js';

export const CAST = ['girl_pigtails', 'girl_puff', 'boy_fringe', 'boy_curly', 'teen_girl', 'teen_boy', 'mom_hijab', 'mom', 'dad',
  'kitten', 'puppy', 'panda', 'fox', 'elephant', 'lion', 'penguin', 'duckling', 'piglet', 'unicorn'];
export const KINDS = ['me', 'bear', 'bunny', ...CAST];
export const KIND_NAMES = { me: ['ME', 'أنا'], bear: ['Bear', 'دبدوب'], bunny: ['Bunny', 'أرنوب'], girl_pigtails: ['Lulu', 'لولو'], girl_puff: ['Maya', 'مايا'],
  boy_fringe: ['Sami', 'سامي'], boy_curly: ['Zain', 'زين'], teen_girl: ['Big sister', 'الأخت الكبيرة'], teen_boy: ['Big brother', 'الأخ الكبير'],
  mom_hijab: ['Mama', 'ماما'], mom: ['Mum', 'ماما'], dad: ['Baba', 'بابا'], kitten: ['Kitten', 'قطة'], puppy: ['Puppy', 'جرو'], panda: ['Panda', 'باندا'],
  fox: ['Fox', 'ثعلب'], elephant: ['Elephant', 'فيل'], lion: ['Lion', 'أسد'], penguin: ['Penguin', 'بطريق'], duckling: ['Duckling', 'بطة'], piglet: ['Piglet', 'خنّوص'], unicorn: ['Unicorn', 'يونيكورن'] };

const rigs = {};
const BASE = new URL('../../assets/characters/', import.meta.url).href;

function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('image ' + src)); im.src = src; });
}

// load a character (rig.json + its PNG parts); cached. Resolves to the rig.
export function loadRig(kind) {
  if (!rigs[kind]) {
    rigs[kind] = (async () => {
      const r = Cut.prepare(await (await fetch(BASE + kind + '/rig.json')).json());
      r.img = {};
      const jobs = [];
      const want = info => { if (!r.img[info.png]) { r.img[info.png] = null; jobs.push(loadImage(BASE + kind + '/' + info.png).then(im => { r.img[info.png] = im; })); } };
      for (const p of r.parts) { if (p.variants) Object.values(p.variants).forEach(want); else want(p); }
      await Promise.all(jobs);
      Cut.teach(r);
      r.ready = true;
      return r;
    })();
    rigs[kind].then(r => { rigs[kind].rig = r; });
  }
  return rigs[kind];
}
export const rigNow = kind => (rigs[kind] && rigs[kind].rig) || (loadRig(kind), null);

export class Character {
  constructor(kind) {
    this.kind = kind; this.t = 0; this.springs = {}; this.blinkAt = 2 + Math.random() * 2; this.blinkT = 0;
    this.mouth = null; this.mouthLevel = 0; this.lastRootY = 0; this.lastHeadRot = 0; this.anim = null; this.wanted = null;
  }
  get r() { return rigNow(this.kind); }
  _init() {
    if (this.pose || !this.r) return !!this.pose;
    this.pose = Cut.copy(this.r.poses.idle);
    this.from = this.pose; this.to = this.pose; this.tt = 1; this.dur = 0; this.easeN = 'linear';
    return true;
  }
  // tween to a pose (object or name)
  setPose(p, dur = 0.4, easeN = 'outBack') {
    if (!this._init()) return;
    if (typeof p === 'string') p = this.r.poses[p] || this.r.poses.idle;
    this.anim = null; this.from = this.pose; this.to = p; this.tt = 0; this.dur = dur; this.easeN = easeN;
  }
  // play an authored animation {keys:[[pose, secs, ease]...], loop, flip}; opts.travel adds root.x after take-off
  play(name, opts = {}) {
    if (!this._init()) return;
    const a = this.r.animations[name]; if (!a) return this.setPose(name);
    this.anim = { a, k: 0, loop: opts.loop ?? a.loop, travel: opts.travel || 0, speed: opts.speed || 1, done: false };
    this._startKey();
  }
  _startKey() {
    const A = this.anim, key = A.a.keys[A.k];
    let p = this.r.poses[key[0]] || this.r.poses.idle;
    if (A.travel && A.k > 2) { p = Cut.copy(p); p.root.x = (p.root.x || 0) + A.travel; }   // land + idle stay where the hop went
    this.from = this.pose; this.to = p; this.tt = 0; this.dur = Math.max(0.001, key[1] / A.speed); this.easeN = key[2];
  }
  animDone() { return !this.anim || this.anim.done; }
  // show a named pose / animation once (idempotent: call every frame with the same name)
  show(name, opts = {}) {
    const key = name + (opts.anim ? ':a' : '') + (opts.token || '');
    if (this.wanted === key) return;
    if (!this._init()) return;
    this.wanted = key;
    if (opts.anim) this.play(name, opts); else this.setPose(name, opts.dur, opts.ease);
  }
  // the player's body (or a stick pose) drives this character directly
  live(joints, opt = {}) {
    if (!this._init()) return;
    this.wanted = null; this.anim = null;
    // remember how far the standing foot is below the hips when this player stands tall (it shrinks when they squat)
    if (joints[27] && joints[28]) { const leg = Math.max(joints[27][1], joints[28][1]) - (joints[23][1] + joints[24][1]) / 2; this.legRef = Math.max((this.legRef || 0) * 0.9995, leg); }
    this.livePose = Cut.fromJoints(this.r, joints, this.r.poses.idle, Object.assign({ legRef: this.legRef }, opt));
  }
  update(dt) {
    if (!this._init()) return;
    this.t += dt;
    if (this.livePose) { this.pose = this.livePose; this.livePose = null; this.from = this.to = this.pose; this.tt = 1; }
    else {
      this.tt = Math.min(1, this.tt + dt / Math.max(0.001, this.dur));
      const e = Cut.ease(this.easeN, this.tt);
      this.pose = Cut.blend(this.from, this.to, e);
      // the turn: squeeze the whole body flat and open it again on every step (a cartoon "card flip")
      if (this.anim && this.anim.a.flip && this.anim.k > 0) this.pose.root.sx *= Math.max(0.06, Math.abs(1 - 2 * e));
      if (this.tt >= 1) {
        const A = this.anim;
        if (A && !A.done) {
          if (A.k < A.a.keys.length - 1) { A.k++; this._startKey(); }
          else if (A.loop) { A.k = 0; this.from = this.pose; this._startKey(); }
          else A.done = true;
        }
        if (!this.anim || this.anim.done) { this.pose = Cut.copy(this.pose); this.pose.root.y += 1.2 * Math.sin(2 * Math.PI * this.t / 1.1); }
      }
    }
    const vy = (this.pose.root.y - this.lastRootY) / Math.max(dt, 1e-3);
    const hr = (this.pose.root.rot || 0) + (this.pose.angles.head || 0);
    const vr = (hr - this.lastHeadRot) / Math.max(dt, 1e-3);
    this.lastRootY = this.pose.root.y; this.lastHeadRot = hr;
    const cl = (v, a) => Math.max(-a, Math.min(a, v));
    const targets = { earL: cl(0.07 * vy - 0.05 * vr, 28), earR: cl(-0.07 * vy - 0.05 * vr, 28), tuft: cl(-0.06 * vr + 0.03 * vy, 25), tail: cl(0.04 * vy, 15) };
    const sdt = Math.min(dt, 1 / 30);
    for (const part in targets) {
      const sp = this.springs[part] || (this.springs[part] = { x: 0, v: 0 });
      const k = part === 'tuft' ? 120 : 170, d = part === 'tuft' ? 8 : 11;
      sp.v += (k * (targets[part] - sp.x) - d * sp.v) * sdt; sp.x += sp.v * sdt;
    }
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) { this.blinkT = 0.12; this.blinkAt = 2.2 + Math.random() * 1.8; if (Math.random() < 0.2) this.blinkAt = 0.25; }
    this.blinkT = Math.max(0, this.blinkT - dt);
  }
  // lip sync from a voice level (0..1)
  talk(level) {
    this.mouthLevel += (level - this.mouthLevel) * (level > this.mouthLevel ? 0.5 : 0.15);
    const m = this.mouthLevel;
    const want = m < 0.02 ? null : (m < 0.06 ? 'smile' : (m < 0.12 ? 'O' : 'open'));
    if (want !== this.mouth && Math.abs(m - (this.lastM || 0)) > 0.008) { this.mouth = want; this.lastM = m; }
  }
  // draw with the FEET on the ground at (x, groundY); h = character height in pixels (≈ 300 rig units tall).
  // opts: eyes, mouth, glow, crown, alpha, flipX, shadow(false to hide)
  draw(g, x, groundY, h, opts = {}) {
    const r = this.r;
    if (!r || !this.pose) return null;
    const u = h / 300, y = groundY - (r.conventions.groundY || 63) * u;
    let pose = this.pose;
    if (opts.flipX) { pose = Cut.copy(pose); pose.root.sx = -(pose.root.sx ?? 1); }
    const angs = Object.assign({}, pose.angles);
    for (const part in this.springs) if (r.byName[part]) angs[part] = (angs[part] || 0) + this.springs[part].x;
    const fixed = Cut.applyProportions(r, { root: pose.root, angles: angs, scale: pose.scale, offsets: pose.offsets });
    const { N, W } = Cut.fk(r, fixed, x, y, u);
    const variants = Object.assign({}, pose.variants);
    if (opts.eyes) variants.eyes = opts.eyes;
    if ((variants.eyes == null || variants.eyes === 'open') && this.blinkT > 0) variants.eyes = 'blink';
    if (this.mouth) variants.mouth = this.mouth; else if (opts.mouth) variants.mouth = opts.mouth;
    const hidden = new Set(pose.hide || []);
    const alpha = opts.alpha ?? 1;
    g.save();
    if (opts.shadow !== false) {
      g.fillStyle = 'rgba(0,0,0,0.13)'; g.beginPath();
      g.ellipse(x + pose.root.x * u, groundY, 60 * u, 9 * u, 0, 0, Math.PI * 2); g.fill();
    }
    if (opts.glow > 0) {
      const gx = x + pose.root.x * u, gy = y - 70 * u, gr = 150 * u;
      const grad = g.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr);
      grad.addColorStop(0, `rgba(255,245,150,${0.55 * opts.glow})`); grad.addColorStop(1, 'rgba(255,245,150,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha *= alpha;
    const k = r.pngScale || 2;
    for (const n of Cut.drawList(r, fixed, pose.drawOrder)) {
      const p = r.byName[n];
      if (!p || hidden.has(n)) continue;
      const info = p.variants ? (p.variants[variants[n] || p.default] || p.variants[p.default]) : p;
      const im = r.img[info.png]; if (!im) continue;
      const m = W[n];
      g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.scale(u / k, u / k);
      g.drawImage(im, -info.pivot[0], -info.pivot[1]);
      g.restore();
    }
    g.restore();
    const top = Cut.pt(N.head, 0, -150);
    if (opts.crown) drawCrown(g, top[0], top[1], 46 * u);
    return { N, u, top, hip: [x + pose.root.x * u, y + pose.root.y * u], handL: Cut.pt(N.handL, 0, 14 * u), handR: Cut.pt(N.handR, 0, 14 * u) };
  }
}

export function drawCrown(g, cx, cy, s) {
  const pts = [[cx - s, cy + s * 0.5], [cx + s, cy + s * 0.5], [cx + s * 1.15, cy - s * 0.6], [cx + s * 0.5, cy - s * 0.05], [cx, cy - s * 0.85], [cx - s * 0.5, cy - s * 0.05], [cx - s * 1.15, cy - s * 0.6]];
  g.save(); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath();
  g.fillStyle = '#ffd133'; g.fill(); g.lineWidth = Math.max(2, s * 0.11); g.lineJoin = 'round'; g.strokeStyle = '#d98c0d'; g.stroke();
  g.fillStyle = '#ff73a0'; g.beginPath(); g.arc(cx, cy + s * 0.12, s * 0.16, 0, Math.PI * 2); g.fill(); g.restore();
}
