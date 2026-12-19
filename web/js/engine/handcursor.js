// Hand cursor: with the phone standing in front of the TV, a grown-up (or child) raises a hand and moves it; a cursor
// follows on the screen. Holding it over a button for a moment presses that button (a ring fills while you hold).
// Only body points are used. During a game it works only on the end-of-game buttons and menus, so moving your arms in
// a game never presses "back" by accident. Grown-up hold buttons (the gear, reset) still need a real touch.
const MENU = new Set(['start', 'hub', 'parent', 'scan', 'sensor']);
const GAME_OK = /^(again|home2|pm_)/;
const NEVER = /^(gear|p_reset)$/;
const DWELL = 1.1;          // seconds over a button to press it
const PAD = 18;             // the hit area grows a little, so small buttons are easy

import { settings } from '../core/settings.js';
const v = (lm, i) => (lm && lm[i] ? (lm[i].v ?? 1) : 0);

export class HandCursor {
  constructor(app) {
    this.app = app; this.on = false; this.x = 640; this.y = 360; this.hand = -1; this.target = null; this.prog = 0;
    this.cool = 0; this.seen = 0; this.fade = 0; this.last = null;
  }
  allowed(b) {
    if (!b || b.hold || NEVER.test(b.id)) return false;
    if (MENU.has(this.app.sceneName) || this.app.overlay) return true;
    return GAME_OK.test(b.id);
  }
  // pick the person: the tracked player 1 if there is one, else the biggest person seen
  person() {
    const a = this.app, f = a.lastFrame;
    if (!f || !f.people || !f.people.length) return null;
    const pl = a.players && a.players.p[0];
    if (pl && pl.lm && a.players.t - pl.seenAt < 400) return pl.lm;
    let best = null, bs = 0;
    for (const lm of f.people) { if (!lm[11] || !lm[23]) continue; const s = Math.abs((lm[23].y + lm[24].y) - (lm[11].y + lm[12].y)); if (s > bs) { bs = s; best = lm; } }
    return best;
  }
  update(dt) {
    const a = this.app, src = a.source;
    this.cool = Math.max(0, this.cool - dt);
    const lm = (src === 'tracker' || src === 'link') ? this.person() : null;
    const aspect = (a.lastFrame && a.lastFrame.aspect) || 16 / 9;
    let raw = null;
    if (lm && v(lm, 11) > 0.4 && v(lm, 12) > 0.4 && v(lm, 23) > 0.3) {
      const sx = (lm[11].x + lm[12].x) / 2, sy = (lm[11].y + lm[12].y) / 2, hy = (lm[23].y + lm[24].y) / 2;
      const torso = Math.max(0.03, hy - sy);
      // a hand counts when it is raised above the belly; the higher hand wins, and keeps the cursor until the other is clearly higher
      const up = [15, 16].map(i => (v(lm, i) > 0.4 && lm[i].y < hy - torso * 0.35) ? lm[i].y : 9);
      let h = this.hand;
      if (h < 0 || up[h] === 9 || up[1 - h] < up[h] - torso * 0.5) h = up[0] < up[1] ? 0 : (up[1] < 9 ? 1 : -1);
      if (h >= 0 && up[h] === 9) h = -1;
      this.hand = h;
      if (h >= 0) {
        const w = lm[15 + h], tip = v(lm, 19 + h) > 0.3 ? lm[19 + h] : w;     // the index knuckle if seen, else the wrist
        const px = (w.x * 0.4 + tip.x * 0.6), py = (w.y * 0.4 + tip.y * 0.6);
        // a box around the shoulders that an arm reaches easily maps onto the whole screen (mirror view: your right = screen right)
        const nx = 0.5 - (px - sx) * aspect / (torso * 2.4);
        const ny = 0.5 + (py - (sy - torso * 0.45)) / (torso * 1.6);
        raw = [Math.max(0, Math.min(1, nx)) * 1280, Math.max(0, Math.min(1, ny)) * 720];
      }
    } else this.hand = -1;

    if (raw) {
      this.seen = Math.min(1, this.seen + dt * 4);
      if (!this.on) { this.x = raw[0]; this.y = raw[1]; this.on = true; }
      // steady when the hand is still, quick when it moves
      const d = Math.hypot(raw[0] - this.x, raw[1] - this.y), k = 1 - Math.exp(-dt * (4 + Math.min(26, d / 8)));
      this.x += (raw[0] - this.x) * k; this.y += (raw[1] - this.y) * k;
    } else { this.seen = Math.max(0, this.seen - dt * 2); if (this.seen === 0) { this.on = false; this.prog = 0; this.target = null; } }

    // which button is under the cursor (buttons of the frame just drawn)
    let hit = null;
    if (this.on && this.seen > 0.5) for (const b of a.stage.prevButtons || []) {
      if (this.allowed(b) && this.x > b.x - PAD && this.x < b.x + b.w + PAD && this.y > b.y - PAD && this.y < b.y + b.h + PAD) { hit = b; break; }
    }
    if (!hit || (this.target && hit.id !== this.target)) this.prog = 0;
    this.target = hit ? hit.id : null;
    if (hit && this.cool === 0) {
      this.prog += dt / DWELL;
      if (this.prog >= 1) { a.stage.remotePress.push(hit.id); this.prog = 0; this.cool = 1.2; this.pressed = { x: this.x, y: this.y, t: 0 }; }
    }
    if (this.pressed) { this.pressed.t += dt; if (this.pressed.t > 0.5) this.pressed = null; }
  }
  draw(g) {
    if (!this.on || this.seen < 0.2) return;
    const x = this.x, y = this.y;
    g.save(); g.globalAlpha = this.seen;
    if (this.pressed) { const t = this.pressed.t / 0.5; g.strokeStyle = `rgba(255,255,255,${1 - t})`; g.lineWidth = 6; g.beginPath(); g.arc(this.pressed.x, this.pressed.y, 30 + t * 50, 0, 7); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.arc(x + 3, y + 5, 26, 0, 7); g.fill();
    g.fillStyle = this.target ? '#ffd23f' : '#ffffff'; g.strokeStyle = '#5b3fd6'; g.lineWidth = 5;
    g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#5b3fd6'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    if (this.prog > 0) { g.strokeStyle = '#2fbf71'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, 36, -Math.PI / 2, -Math.PI / 2 + this.prog * Math.PI * 2); g.stroke(); }
    g.restore();
  }
}

// A 25-second tracking test: the app keeps only body-point numbers (no picture) and what the game understood
// (jump, duck…), then offers them as a file the grown-up can send to whoever tunes the game.
const STEPS = [[0, 'Stand still', 'قف بلا حركة'], [4, 'Jump 3 times', 'اقفز ٣ مرات'], [10, 'Squat down 3 times', 'انزل واطلع ٣ مرات'],
  [16, 'Both arms up, then down', 'ارفع ايديك وانزلهم'], [21, 'Step left, then right', 'خطوة يسار ثم يمين'], [25, null, null]];
export class TrackTest {
  constructor(app) { this.app = app; this.on = false; }
  start() { this.on = true; this.t = 0; this.frames = []; if (this.app.overlay) this.app.closeOverlay(); }
  frame(f) {
    if (!this.on) return;
    const pl = this.app.players.p;
    this.frames.push({ t: Math.round(f.ts), a: +(f.aspect || 0).toFixed(3), ms: f.ms, m: f.model,
      P: f.people.map(lm => lm.map(p => [+p.x.toFixed(4), +p.y.toFixed(4), +(p.v ?? 1).toFixed(2)])),
      ev: pl.map(p => (p.events || []).map(e => e.type + (e.on != null ? ':' + e.on : '') + (e.lane != null ? ':' + e.lane : ''))) });
  }
  update(dt) {
    if (!this.on) return;
    this.t += dt;
    if (this.t >= 25) {
      this.on = false;
      const tr = this.app.tracker || {};
      const out = JSON.stringify({ kind: 'bunny-dash tracking test', when: new Date().toISOString(), model: tr.model, cam: tr.cam,
        scene: this.app.sceneName, players: this.app.players.n, steps: STEPS, frames: this.frames });
      const name = 'bunny-tracking-test.json';
      try { window.webkit.messageHandlers.bd.postMessage({ t: 'share', name, text: out }); }
      catch (e) { const u = URL.createObjectURL(new Blob([out], { type: 'application/json' })); const l = document.createElement('a'); l.href = u; l.download = name; l.click(); }
      this.frames = [];
    }
  }
  draw(st) {
    if (!this.on) return;
    let s = STEPS[0]; for (const x of STEPS) if (this.t >= x[0] && x[1]) s = x;
    const ar = settings.lang === 'ar';
    st.panel(340, 20, 600, 96, { fill: 'rgba(255,255,255,0.95)', border: '#5b3fd6' });
    st.text((ar ? s[2] : s[1]), 640, 62, { size: 38, color: '#5b3fd6' });
    st.text(`${Math.ceil(25 - this.t)} s · ${this.frames.length} looks`, 640, 100, { size: 18, color: '#555' });
  }
}
