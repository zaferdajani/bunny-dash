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

// ---------- one smooth limb from separate pieces ----------
// Every arm and leg piece is a closed shape with its own dark outline, so where two pieces meet the outlines cross the
// limb like a paper puppet's joints. For each limb piece we keep a second picture with the outline rim taken off (the
// "inside"). At every elbow, wrist, knee and ankle the insides of both pieces are painted over the joint, which covers the
// crossing lines; the true outer edge of the whole limb is never inside either piece, so its outline stays.
const LIMB = /^(upperArm|lowerArm|hand|upperLeg|lowerLeg|foot)[LR]$/;
const JOINT = { lowerArmL: 'upperArmL', handL: 'lowerArmL', lowerLegL: 'upperLegL', footL: 'lowerLegL', lowerArmR: 'upperArmR', handR: 'lowerArmR', lowerLegR: 'upperLegR', footR: 'lowerLegR' };
function pixels(im) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return { c, g, d: g.getImageData(0, 0, c.width, c.height) }; }
// how many pixels thick the outline is: walk in from the edge until the colour changes
function rimOf(d) {
  const { width: w, height: h, data: a } = d, at = (x, y) => (y * w + x) * 4, runs = [];
  const walk = (x, y, dx, dy) => { while (x >= 0 && y >= 0 && x < w && y < h && a[at(x, y) + 3] < 200) { x += dx; y += dy; } if (x < 0 || y < 0 || x >= w || y >= h) return; const o = at(x, y); let n = 0;
    while (x >= 0 && y >= 0 && x < w && y < h) { const i = at(x, y); if (Math.abs(a[i] - a[o]) + Math.abs(a[i + 1] - a[o + 1]) + Math.abs(a[i + 2] - a[o + 2]) > 70) break; n++; x += dx; y += dy; } if (n < Math.max(w, h) / 3) runs.push(n); };
  walk(0, h >> 1, 1, 0); walk(w - 1, h >> 1, -1, 0); walk(w >> 1, 0, 0, 1); walk(w >> 1, h - 1, 0, -1);
  runs.sort((x, y) => x - y); return Math.max(3, Math.min(16, (runs[runs.length >> 1] || 6) + 1));
}
// the picture without its outer rim
function innerOf(im) {
  const { c, g, d } = pixels(im), { width: w, height: h, data: a } = d, rim = rimOf(d), dist = new Uint16Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; dist[i] = a[i * 4 + 3] < 128 ? 0 : Math.min(x === 0 ? 1 : dist[i - 1] + 1, y === 0 ? 1 : dist[i - w] + 1); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!dist[i]) continue; dist[i] = Math.min(dist[i], x === w - 1 ? 1 : dist[i + 1] + 1, y === h - 1 ? 1 : dist[i + w] + 1); }
  for (let i = 0; i < w * h; i++) if (dist[i] <= rim * 1.25) a[i * 4 + 3] = 0;        // city-block distance: a little more than the rim
  g.putImageData(d, 0, 0); return c;
}
// is the open hand drawn with its FINGERS at the end that is pinned to the wrist? (then it must be turned round)
function fingersAtPivot(im, pivot) {
  const { d } = pixels(im), { width: w, height: h, data: a } = d;
  const runs = y => { let n = 0, on = false; for (let x = 0; x < w; x++) { const o = a[(y * w + x) * 4 + 3] > 200; if (o && !on) n++; on = o; } return n; };
  const wide = y => { let a0 = -1, a1 = -1; for (let x = 0; x < w; x++) if (a[(y * w + x) * 4 + 3] > 128) { if (a0 < 0) a0 = x; a1 = x; } return a0 < 0 ? 0 : a1 - a0 + 1; };
  const most = (f0, f1) => { let m = 0; for (let y = Math.round(h * f0); y <= Math.round(h * f1); y++) m = Math.max(m, runs(y)); return m; };
  const top = most(0.03, 0.32), bot = most(0.68, 0.97);
  if (top !== bot) return (top > bot) === (pivot[1] < h / 2);             // separate fingers show as several runs on a row
  const wt = wide(Math.round(h * 0.2)), wb = wide(Math.round(h * 0.8));    // closed fingers: the finger end is the wide end, the wrist the narrow one
  return Math.max(wt, wb) > 1.25 * Math.min(wt, wb) && (wt > wb) === (pivot[1] < h / 2);
}
function prepArt(r) {
  if (typeof document === 'undefined') return;
  r.inner = {}; r.jointR = {};
  try {
    for (const p of r.parts) if (LIMB.test(p.name)) for (const info of (p.variants ? Object.values(p.variants) : [p])) if (r.img[info.png] && !r.inner[info.png]) r.inner[info.png] = innerOf(r.img[info.png]);
    const k = r.pngScale || 2, wid = n => { const p = r.byName[n], info = p.variants ? p.variants[p.default] : p; return r.img[info.png] ? r.img[info.png].width / k : 20; };
    for (const n in JOINT) if (r.byName[n] && r.byName[JOINT[n]]) r.jointR[n] = Math.min(wid(n), wid(JOINT[n])) / 2 * 1.12;
    for (const side of ['L', 'R']) { const p = r.byName['hand' + side], info = p && p.variants && p.variants.open; if (info && r.img[info.png] && fingersAtPivot(r.img[info.png], info.pivot)) info.turn = true; }
  } catch (e) { console.warn('limb preparation failed', e); r.inner = null; }
}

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
      prepArt(r);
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
    this._life(Math.max(dt, 1e-3));
    this.blinkAt -= dt;
    if (this.blinkAt <= 0) { this.blinkT = 0.12; this.blinkAt = 2.2 + Math.random() * 1.8; if (Math.random() < 0.2) this.blinkAt = 0.25; }
    this.blinkT = Math.max(0, this.blinkT - dt);
  }
  // What makes a drawing feel alive rather than moved: squash and stretch, one arm a beat behind the other, a head that
  // tilts and settles, weight that shifts. All of it is small, springy (ease in, ease out, a tiny overshoot) and added on
  // top of the pose, so the pose itself (what the child is doing) stays true.
  _life(dt) {
    dt = Math.min(dt, 1 / 20);
    const p = this.pose, y = p.root.y || 0, x = p.root.x || 0, air = y < -2.5, cl = (v, a, b) => Math.max(a, Math.min(b, v));
    if (this.ph == null) { this.ph = Math.random() * 6.28; this.side = Math.random() < 0.5 ? -1 : 1; this.fx = { s: 0, head: 0, lean: 0, dx: 0, up: 0 }; this.sp = { s: { x: 0, v: 0 }, head: { x: 0, v: 0 } }; this.ly = y; this.lx = x; }
    const vy = (y - this.ly) / dt, vx = (x - this.lx) / dt; this.ly = y; this.lx = x;
    // small fixed steps, so a slow phone (long frames) can never make a spring overshoot wildly
    const steps = Math.max(1, Math.ceil(dt * 240)), h = dt / steps;
    const spring = (o, target, k, d) => { for (let i = 0; i < steps; i++) { o.v += (k * (target - o.x) - d * o.v) * h; o.x += o.v * h; } return o.x; };
    // squash and stretch: long while moving fast through the air, squashed going into a crouch and on landing, then a bounce back
    let want = air ? cl(Math.abs(vy) * 0.0005, 0, 0.09) : (vy > 20 ? -cl(vy * 0.0011, 0, 0.07) : 0);
    if (!air && this.wasAir) this.sp.s.v -= cl((this.fall || 0) * 0.011, 0.7, 2.2);
    this.fall = air ? Math.max(0, vy) : 0; this.wasAir = air;
    this.fx.s = cl(spring(this.sp.s, want, 170, 13), -0.15, 0.11);
    // head: a slow tilt that never sits dead centre, a lean into the jump, and a lag behind sideways movement
    const sway = Math.sin(this.t * 0.9 + this.ph);
    this.fx.head = spring(this.sp.head, this.side * 4 + 3 * sway + (air ? this.side * 4 : 0) + cl(-vx * 0.035, -7, 7), 70, 11);
    this.fx.lean = 0.9 * sway + cl(vx * 0.012, -3, 3); this.fx.dx = 1.5 * Math.sin(this.t * 0.9 + this.ph + 0.6);
    this.fx.up = Math.max(0, -y);
    // arms: each follows its target through its own spring; the left one is softer, so it arrives a few frames after the right
    const A = this.arms || (this.arms = {});
    for (const [part, k, d] of [['upperArmR', 2600, 72], ['lowerArmR', 2600, 72], ['upperArmL', 800, 38], ['lowerArmL', 800, 38]]) {
      const target = Cut.armAngle(part, p.angles[part] || 0), o = A[part] || (A[part] = { x: target, v: 0 });
      if (Math.abs(target - o.x) > 150) { o.x = target; o.v = 0; }         // a cut, not a move
      spring(o, target, k, d);
    }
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
    const fx = this.fx || { s: 0, head: 0, lean: 0, dx: 0, up: 0 }, gy = r.conventions.groundY || 63, back = (pose.root.sx ?? 1) < 0;
    if (this.arms && !opts.still) for (const part in this.arms) angs[part] = this.arms[part].x;
    angs.head = (angs.head || 0) + (opts.still ? 0 : fx.head);
    // squash and stretch about the feet, a little lean and weight shift
    const sq = opts.still ? 0 : fx.s, root = Object.assign({}, pose.root, { sy: (pose.root.sy ?? 1) * (1 + sq), sx: (pose.root.sx ?? 1) * (1 - sq * 0.55),
      y: (pose.root.y || 0) + gy * -sq * (fx.up > 2.5 ? 0.4 : 1), rot: (pose.root.rot || 0) + (opts.still || back ? 0 : fx.lean), x: (pose.root.x || 0) + (opts.still ? 0 : fx.dx) });
    const fixed = Cut.applyProportions(r, { root, angles: angs, scale: pose.scale, offsets: pose.offsets });
    const { N, W } = Cut.fk(r, fixed, x, y, u);
    const variants = Object.assign({}, pose.variants);
    if (opts.eyes) variants.eyes = opts.eyes;
    if ((variants.eyes == null || variants.eyes === 'open') && this.blinkT > 0) variants.eyes = 'blink';
    if (this.mouth) variants.mouth = this.mouth; else if (opts.mouth) variants.mouth = opts.mouth;
    const hidden = new Set(pose.hide || []);
    const alpha = opts.alpha ?? 1;
    g.save();
    if (opts.shadow !== false) {
      // the shadow shrinks and fades as the character leaves the ground, and spreads when it lands and squashes
      const sk = Math.max(0.42, 1 - fx.up / 90) * (1 + Math.max(0, -sq) * 1.6);
      g.fillStyle = `rgba(0,0,0,${(0.05 + 0.09 * Math.min(1, sk)).toFixed(3)})`; g.beginPath();
      g.ellipse(x + pose.root.x * u, groundY, 60 * u * sk, 9 * u * sk, 0, 0, Math.PI * 2); g.fill();
    }
    if (opts.glow > 0) {
      const gx = x + pose.root.x * u, gy = y - 70 * u, gr = 150 * u;
      const grad = g.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr);
      grad.addColorStop(0, `rgba(255,245,150,${0.55 * opts.glow})`); grad.addColorStop(1, 'rgba(255,245,150,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(gx, gy, gr, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha *= alpha;
    const k = r.pngScale || 2;
    const info = n => { const p = r.byName[n]; return p.variants ? (p.variants[variants[n] || p.default] || p.variants[p.default]) : p; };
    const put = (n, inner) => {
      const f = info(n), im = inner ? r.inner[f.png] : r.img[f.png]; if (!im) return;
      const m = W[n]; g.save(); g.transform(m[0], m[1], m[2], m[3], m[4], m[5]); g.scale(u / k, u / k);
      if (f.turn) { g.rotate(Math.PI); g.drawImage(im, -im.width / 2, -(im.height - f.pivot[1])); }        // open hand drawn fingers-up: turn it to follow the forearm
      else g.drawImage(im, -f.pivot[0], -f.pivot[1]);
      g.restore();
    };
    const shown = new Set();
    for (const n of Cut.drawList(r, fixed, pose.drawOrder)) {
      if (!r.byName[n] || hidden.has(n)) continue;
      put(n); shown.add(n);
      // an elbow, wrist, knee or ankle: paint the insides of both pieces over the joint so no outline crosses the limb
      const par = JOINT[n];
      if (par && r.inner && shown.has(par) && !opts.seams) {
        g.save(); g.beginPath(); g.arc(N[n][4], N[n][5], (r.jointR[n] || 12) * u * ((fixed.scale[n] && fixed.scale[n][0]) || 1), 0, Math.PI * 2); g.clip();
        put(par, true); put(n, true); g.restore();
      }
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
