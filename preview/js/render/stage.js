// The stage: a 1280x720 design space on a canvas that fills the screen, pictures, text with outlines, big friendly
// buttons (touch, mouse, TV-remote arrows, and buttons pressed from the phone), and particles.
import { rtl } from '../core/i18n.js';

export const W = 1280, H = 720;
export const COL = { ink: '#3d2b52', green: '#4dc46b', pink: '#ff70a1', yellow: '#ffd140', blue: '#59a8f0', purple: '#7a5cff', orange: '#ff8a00',
  white: '#ffffff', red: '#ff5d5d', teal: '#38c7c0', cream: '#fff3d6' };
export const PCOL = ['#ff70a1', '#59a8f0', '#4dc46b', '#ff8a00'];        // player colours 1-4
export const PNAME = [['PINK', 'زهري'], ['BLUE', 'أزرق'], ['GREEN', 'أخضر'], ['ORANGE', 'برتقالي']];

const ASSET = new URL('../../assets/', import.meta.url).href;
const images = {};
export function img(path) {
  let e = images[path];
  if (!e) { e = images[path] = { im: new Image(), ok: false }; e.im.onload = () => { e.ok = true; }; e.im.src = ASSET + path; }
  return e.ok ? e.im : null;
}
export const prop = name => img('props/' + name + '.png');
export function preload(paths) {
  return Promise.all(paths.map(p => new Promise(res => { let e = images[p]; if (e && e.ok) return res(); img(p); e = images[p]; e.im.addEventListener('load', res); e.im.addEventListener('error', res); })));
}

export class Stage {
  constructor(canvas) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.buttons = []; this.prevButtons = []; this.focus = null; this.pressed = null; this.pointer = { x: 0, y: 0, down: false, t0: 0, id: null };
    this.remotePress = []; this.parts = []; this.time = 0; this.dt = 0; this.calm = false; this.useFocus = false;
    this.onSwipe = null; this.onKey = null; this.onTap = null;
    this.dw = W; this.dh = H;   // design size: 1280x720 for the TV games, 720x1280 for Phone mode
    const fit = () => this.resize();
    addEventListener('resize', fit); addEventListener('orientationchange', fit); this.resize();
    const pos = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left - this.offX) / this.scale, y: (e.clientY - r.top - this.offY) / this.scale }; };
    canvas.addEventListener('pointerdown', e => { const p = pos(e); Object.assign(this.pointer, p, { down: true, t0: performance.now(), x0: p.x, y0: p.y, id: this.hit(p.x, p.y) }); this.useFocus = false; e.preventDefault(); });
    canvas.addEventListener('pointermove', e => { Object.assign(this.pointer, pos(e)); });
    const up = e => {
      const P = this.pointer; if (!P.down) return; P.down = false;
      const p = pos(e), dx = p.x - P.x0, dy = p.y - P.y0, id = this.hit(p.x, p.y);
      if (P.id && id === P.id) { const b = this.prevButtons.find(q => q.id === id); if (!b || !b.hold) this.pressed = id; }
      else if (!P.id && this.onSwipe && Math.hypot(dx, dy) > 60) this.onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      else if (!P.id && this.onTap) this.onTap(p);
      P.id = null;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { this.pointer.down = false; this.pointer.id = null; });
    addEventListener('keydown', e => {
      const k = e.key;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(k) && !(this.onKey && this.onKey(k, e) === true)) { this.moveFocus(k); e.preventDefault(); }
      else if (k === 'Enter' || k === 'OK') { if (this.focus && this.useFocus) this.pressed = this.focus; else this.onKey && this.onKey(k, e); }
      else if (this.onKey) this.onKey(k, e);
    });
  }
  setDesign(w, h) { if (w !== this.dw || h !== this.dh) { this.dw = w; this.dh = h; this.resize(); } }
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), cw = innerWidth, ch = innerHeight;
    this.cv.width = Math.round(cw * dpr); this.cv.height = Math.round(ch * dpr);
    this.cv.style.width = cw + 'px'; this.cv.style.height = ch + 'px';
    this.scale = Math.min(cw / this.dw, ch / this.dh); this.offX = (cw - this.dw * this.scale) / 2; this.offY = (ch - this.dh * this.scale) / 2; this.dpr = dpr;
  }
  begin(dt) {
    this.dt = dt; this.time += dt;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#1d1630'; g.fillRect(0, 0, this.cv.width, this.cv.height);
    const s = this.scale * this.dpr; g.setTransform(s, 0, 0, s, this.offX * this.dpr, this.offY * this.dpr);
    g.save(); g.beginPath(); g.rect(0, 0, this.dw, this.dh); g.clip();
    this.prevButtons = this.buttons; this.buttons = [];
    for (const id of this.remotePress.splice(0)) this.pressed = id;
  }
  end() { this.drawParts(); this.g.restore(); this.pressed = null; if (this.focus && !this.buttons.find(b => b.id === this.focus)) this.focus = null; }
  hit(x, y) { for (let i = this.prevButtons.length - 1; i >= 0; i--) { const b = this.prevButtons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id; } return null; }
  moveFocus(key) {
    const list = this.prevButtons.filter(b => !b.noFocus); if (!list.length) return;
    this.useFocus = true;
    const cur = list.find(b => b.id === this.focus);
    if (!cur) { this.focus = list[0].id; return; }
    const cx = cur.x + cur.w / 2, cy = cur.y + cur.h / 2, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    let best = null, bs = 1e9;
    for (const b of list) {
      if (b === cur) continue;
      const dx = b.x + b.w / 2 - cx, dy = b.y + b.h / 2 - cy, along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
      if (along <= 4) continue;
      const sc = along + across * 2.5; if (sc < bs) { bs = sc; best = b; }
    }
    if (best) this.focus = best.id;
  }

  // ---------- drawing helpers ----------
  cover(path, alpha = 1) {       // a full-stage background picture
    const im = img(path), g = this.g; const DW = this.dw, DH = this.dh; if (!im) { g.fillStyle = '#bfe6ff'; g.fillRect(0, 0, DW, DH); return; }
    const s = Math.max(DW / im.width, DH / im.height), w = im.width * s, h = im.height * s;
    g.globalAlpha = alpha; g.drawImage(im, (DW - w) / 2, (DH - h) / 2, w, h); g.globalAlpha = 1;
  }
  sprite(name, x, y, h, o = {}) { // a prop centred at x; y = its bottom (or centre with o.center)
    const im = prop(name), g = this.g; if (!im) return 0;
    const s = h / im.height, w = im.width * s;
    g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.sx || o.sy) g.scale(o.sx || 1, o.sy || 1);
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    g.drawImage(im, -w / 2, o.center ? -h / 2 : -h, w, h); g.restore();
    return w;
  }
  // a prop fitted inside a box, centred
  spriteFit(name, cx, cy, maxW, maxH, o = {}) { const im = prop(name); if (!im) return; const h = Math.min(maxH, maxW * im.height / im.width); this.sprite(name, cx, cy, h, Object.assign({ center: true }, o)); }
  font(size, ar) { return `600 ${size}px ${ar ?? rtl() ? '"Noto Naskh Arabic", "Fredoka", sans-serif' : '"Fredoka", "Baloo 2", sans-serif'}`; }
  // text with a thick friendly outline. o: size, color, stroke, sw, align, maxW, alpha, ar (force arabic font)
  text(str, x, y, o = {}) {
    const g = this.g, size = o.size || 40; str = String(str);
    g.save(); g.font = this.font(size, o.ar); g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'middle'; g.lineJoin = 'round';
    g.direction = (o.ar ?? rtl()) ? 'rtl' : 'ltr';
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    let sc = 1; if (o.maxW) { const w = g.measureText(str).width; if (w > o.maxW) sc = o.maxW / w; }
    if (sc !== 1) { g.translate(x, y); g.scale(sc, sc); x = 0; y = 0; }
    if (o.stroke !== false) { g.strokeStyle = o.stroke || COL.white; g.lineWidth = o.sw || Math.max(6, size * 0.22); g.strokeText(str, x, y); }
    g.fillStyle = o.color || COL.ink; g.fillText(str, x, y);
    const w = g.measureText(str).width * sc; g.restore(); return w;
  }
  measure(str, size, ar) { const g = this.g; g.save(); g.font = this.font(size, ar); const w = g.measureText(String(str)).width; g.restore(); return w; }
  rrect(x, y, w, h, r) { const g = this.g; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); }
  panel(x, y, w, h, o = {}) {
    const g = this.g; g.save();
    g.fillStyle = 'rgba(0,0,0,0.16)'; this.rrect(x + 2, y + 7, w, h, o.r ?? 28); g.fill();
    g.fillStyle = o.fill || 'rgba(255,255,255,0.93)'; this.rrect(x, y, w, h, o.r ?? 28); g.fill();
    if (o.border) { g.strokeStyle = o.border; g.lineWidth = o.bw || 5; g.stroke(); }
    g.restore();
  }
  // a button. Returns true on the frame it is pressed. o: color, size, icon (prop name), hold (seconds), sub, textColor, noFocus
  button(id, label, x, y, w, h, o = {}) {
    const g = this.g, b = { id, x, y, w, h, hold: o.hold, label, noFocus: o.noFocus, remote: o.remote !== false };
    this.buttons.push(b);
    const P = this.pointer, down = P.down && P.id === id, foc = this.useFocus && this.focus === id;
    let fired = this.pressed === id;
    let prog = 0;
    if (o.hold) { if (down) { prog = Math.min(1, (performance.now() - P.t0) / (o.hold * 1000)); if (prog >= 1) { fired = true; P.down = false; P.id = null; } } }
    const dy = down ? 4 : 0, col = o.color || COL.green, r = o.r ?? Math.min(34, h / 2);
    g.save();
    if (o.alpha != null) g.globalAlpha *= o.alpha;
    g.fillStyle = 'rgba(0,0,0,0.2)'; this.rrect(x, y + 8, w, h, r); g.fill();
    g.fillStyle = shade(col, -0.22); this.rrect(x, y + 6, w, h, r); g.fill();
    g.fillStyle = col; this.rrect(x, y + dy, w, h, r); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)'; this.rrect(x + 8, y + dy + 6, w - 16, h * 0.36, r * 0.7); g.fill();
    if (foc) { g.strokeStyle = COL.ink; g.lineWidth = 7; this.rrect(x - 5, y + dy - 5, w + 10, h + 10, r + 5); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
    if (prog > 0) { g.fillStyle = 'rgba(255,255,255,0.5)'; this.rrect(x, y + dy, w * prog, h, r); g.fill(); }
    g.restore();
    const ih = o.icon ? Math.min(h * 0.62, w * 0.5) : 0;
    let tx = x + w / 2;
    if (o.icon && label) { this.sprite(o.icon, x + h * 0.5 + 6, y + dy + h / 2, ih, { center: true }); tx = x + (w + h * 0.7) / 2; }
    else if (o.icon) this.sprite(o.icon, x + w / 2, y + dy + h / 2, o.iconH || h * 0.86, { center: true });
    if (label) this.text(label, tx, y + dy + h / 2 + (o.sub ? -10 : 2), { size: o.size || Math.min(40, h * 0.46), color: o.textColor || '#fff', stroke: shade(col, -0.35), sw: 6, maxW: w - (o.icon ? h * 0.8 : 24) - 12 });
    if (o.sub) this.text(o.sub, tx, y + dy + h / 2 + 20, { size: 20, color: '#fff', stroke: shade(col, -0.35), sw: 4, maxW: w - 24 });
    return fired;
  }
  // star counter chip
  stars(n, x, y, col = COL.yellow, size = 40) {
    const w = size * 2.6;
    this.panel(x - w / 2, y - size * 0.6, w, size * 1.2, { r: size });
    this.sprite('star', x - w * 0.24, y, size * 0.9, { center: true });
    this.text(n, x + w * 0.14, y + 2, { size: size * 0.8, color: COL.ink, stroke: false });
    if (col !== COL.yellow) { const g = this.g; g.strokeStyle = col; g.lineWidth = 5; this.rrect(x - w / 2, y - size * 0.6, w, size * 1.2, size); g.stroke(); }
  }
  // progress ring
  ring(x, y, r, p, col = COL.green, bg = 'rgba(255,255,255,0.8)') {
    const g = this.g; g.save(); g.lineCap = 'round'; g.lineWidth = r * 0.28;
    g.strokeStyle = bg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
    if (p > 0) { g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p)); g.stroke(); }
    g.restore();
  }
  bar(x, y, w, h, p, col = COL.green) {
    const g = this.g; g.fillStyle = 'rgba(255,255,255,0.85)'; this.rrect(x, y, w, h, h / 2); g.fill();
    if (p > 0) { g.fillStyle = col; this.rrect(x, y, Math.max(h, w * Math.min(1, p)), h, h / 2); g.fill(); }
  }

  // ---------- particles (kept gentle; "calm visuals" turns them down) ----------
  confetti(x, y, n = 40, push = 0) {   // push: sideways drift in px/s (used to throw confetti away from a face)
    if (this.calm) n = Math.round(n / 5);
    const cols = [COL.pink, COL.yellow, COL.blue, COL.green, COL.purple, COL.orange];
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 180 + Math.random() * 420; this.parts.push({ k: 'c', x, y, vx: Math.cos(a) * sp * (push ? 0.55 : 1) + push, vy: Math.sin(a) * sp - 260, r: Math.random() * 6, vr: (Math.random() - .5) * 12, s: 7 + Math.random() * 8, col: cols[i % cols.length], life: 1.6 + Math.random() * 0.8, t: 0 }); }
  }
  sparkle(x, y, n = 10, col = '#fff6a8') {
    if (this.calm) n = Math.round(n / 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 220; this.parts.push({ k: 's', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 8 + Math.random() * 14, col, life: 0.6 + Math.random() * 0.5, t: 0 }); }
  }
  flyStar(x, y, tx, ty) { this.parts.push({ k: 'f', x, y, x0: x, y0: y, tx, ty, life: 0.7, t: 0 }); }
  float(textStr, x, y, col = COL.pink, size = 46) { this.parts.push({ k: 't', x, y, vy: -70, str: textStr, col, size, life: 1.1, t: 0 }); }
  drawParts() {
    const g = this.g, dt = this.dt;
    this.parts = this.parts.filter(p => (p.t += dt) < p.life);
    for (const p of this.parts) {
      const u = p.t / p.life;
      if (p.k === 'c') { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.99; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = 1 - u * u; g.fillStyle = p.col; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
      else if (p.k === 's') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; g.save(); g.globalAlpha = 1 - u; star4(g, p.x, p.y, p.s * (1 - u * 0.5), p.col); g.restore(); }
      else if (p.k === 'f') { const e = u * u * (3 - 2 * u); const x = p.x0 + (p.tx - p.x0) * e, y = p.y0 + (p.ty - p.y0) * e - Math.sin(u * Math.PI) * 90; this.sprite('star', x, y, 54 - 18 * u, { center: true, rot: u * 6 }); }
      else if (p.k === 't') { p.y += p.vy * dt; this.text(p.str, p.x, p.y, { size: p.size, color: p.col, alpha: 1 - u * u }); }
    }
  }
}

export function star4(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * 0.32 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  g.closePath(); g.fill();
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
  const f = c => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return '#' + [f(r), f(gg), f(b)].map(c => c.toString(16).padStart(2, '0')).join('');
}
