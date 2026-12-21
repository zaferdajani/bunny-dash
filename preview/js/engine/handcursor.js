// Hand cursor: with the phone standing in front of the TV, a grown-up (or child) raises a hand and moves it; a cursor
// follows on the screen. Holding it over a button for a moment presses that button (a ring fills while you hold).
// Only body points are used. During a game it works only on the end-of-game buttons and menus, so moving your arms in
// a game never presses "back" by accident. Grown-up hold buttons (the gear, reset) still need a real touch.
const MENU = new Set(['start', 'hub', 'parent', 'scan', 'sensor']);
const PICKERS = new Set(['songs']);   // scenes with a picker screen of their own (scene.picking)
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
    this.ownerX = null; this.claimX = null; this.claimT = 0; this.lost = 0; this.down = 0; this.count = 0; this.others = false; this.cand = -1; this.candT = 0; this.stable = 0;
  }
  allowed(b) {
    if (!b || b.hold || NEVER.test(b.id)) return false;
    if (MENU.has(this.app.sceneName) || this.app.overlay) return true;
    if (PICKERS.has(this.app.sceneName) && this.app.scene && this.app.scene.picking) return true;
    return GAME_OK.test(b.id);
  }
  // one person owns the pointer. The first to raise a hand and keep it up for half a second takes it; it stays with
  // that person (followed by where they stand) until they lower their hand for 2.5 s or leave. Others are ignored.
  people() {
    const f = this.app.lastFrame, out = [];
    if (!f || !f.people) return out;
    for (const lm of f.people) {
      if (!(v(lm, 11) > 0.4 && v(lm, 12) > 0.4 && v(lm, 23) > 0.3)) continue;
      const sy = (lm[11].y + lm[12].y) / 2, hy = (lm[23].y + lm[24].y) / 2, torso = Math.max(0.03, hy - sy);
      const up = [15, 16].map(i => (v(lm, i) > 0.4 && lm[i].y < hy - torso * 0.35) ? lm[i].y : 9);
      out.push({ lm, x: (lm[23].x + lm[24].x) / 2, sy, hy, torso, up, raised: up[0] < 9 || up[1] < 9 });
    }
    return out;
  }
  update(dt) {
    const a = this.app, src = a.source;
    this.cool = Math.max(0, this.cool - dt);
    const aspect = (a.lastFrame && a.lastFrame.aspect) || 16 / 9;
    const list = (src === 'tracker' || src === 'link') ? this.people() : [];
    this.count = list.length;
    // how many players are really there: people much smaller than the nearest (far behind, on a poster) do not count;
    // a new number has to hold for two seconds before the menu reacts to it
    const big = list.reduce((m, p) => Math.max(m, p.torso), 0), n = list.filter(p => p.torso >= big * 0.45).length;
    if (n !== this.cand) { this.cand = n; this.candT = 0; } else this.candT += dt;
    if (this.candT > 2 && n > 0) this.stable = Math.min(4, n);
    // keep following the owner by where they stand
    let me = null;
    if (this.ownerX != null) {
      let best = 0.15; for (const p of list) { const d = Math.abs(p.x - this.ownerX); if (d < best) { best = d; me = p; } }
      if (me) { this.ownerX = me.x; this.lost = 0; this.down = me.raised ? 0 : this.down + dt; }
      else this.lost += dt;
      if (this.lost > 1.5 || this.down > 2.5) { this.ownerX = null; me = null; this.hand = -1; }
    }
    if (this.ownerX == null) {   // nobody has it: the first raised hand held for half a second takes it
      const r = list.filter(p => p.raised);
      if (r.length) {
        let c = r[0]; if (this.claimX != null) { const k = r.find(p => Math.abs(p.x - this.claimX) < 0.15); if (k) c = k; }
        if (this.claimX == null || Math.abs(c.x - this.claimX) > 0.15) { this.claimX = c.x; this.claimT = 0; }
        this.claimX = c.x; this.claimT += dt;
        if (this.claimT > 0.5) { this.ownerX = c.x; me = c; this.lost = 0; this.down = 0; this.claimX = null; }
      } else { this.claimX = null; this.claimT = 0; }
    }
    // somebody else is waving while the pointer is taken: tell them how it passes
    this.others = !!me && list.some(p => p !== me && p.raised);

    let raw = null;
    if (me && me.raised) {
      const lm = me.lm, up = me.up, torso = me.torso, sx = (lm[11].x + lm[12].x) / 2, sy = me.sy;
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
    }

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
  // a line of help at the bottom, only on menus and only when more than one person is in view
  hint() {
    const menu = MENU.has(this.app.sceneName) || this.app.overlay;
    if (!menu || (this.count || 0) < 2) return null;
    const ar = settings.lang === 'ar';
    if (this.others) return ar ? 'المؤشر مع لاعب واحد. لما ينزّل إيده، بتقدر تاخده.' : 'One player has the pointer. When they put their hand down, you can take it.';
    if (this.ownerX == null) return ar ? 'شخص واحد يرفع إيده ليحرّك المؤشر.' : 'One person: raise your hand to move the pointer.';
    return null;
  }
  draw(g, st) {
    const h = this.hint();
    if (h && st) { st.panel(240, 652, 800, 52, { fill: 'rgba(255,255,255,0.93)', border: '#5b3fd6' }); st.text(h, 640, 679, { size: 22, color: '#5b3fd6', stroke: false, maxW: 760 }); }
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
