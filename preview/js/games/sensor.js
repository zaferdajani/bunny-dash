// Phone as the scanner for a TV: this screen shows the camera with the body points, the link status, and a remote
// (the same buttons that are on the TV right now). Only point numbers and button presses are sent.
import { W, H, COL } from '../render/stage.js';
import { t } from '../core/i18n.js';
import { settings } from '../core/settings.js';
import { drawView } from './scan.js';

export class Sensor {
  constructor(app, o) {
    this.app = app; this.code = o.code; this.buttons = []; this.msg = t('loading'); this.t = 0; this.camOk = false;
    app.role = 'sensor';
    app.link.onState = s => { this.linkState = s; };
    app.link.join(this.code);
    app.startCamera().then(() => { this.camOk = true; this.msg = ''; }).catch(() => { this.msg = t('camFail'); });
  }
  message(m) { if (m.t === 'ui') { this.buttons = m.b; this.scene = m.scene; } if (m.t === 'cam' && this.app.tracker) this.app.tracker.openCamera(m.want).catch(() => {}); }
  update(dt) { this.t += dt; const P = this.app.players; if (this.app.lastFrame) { P.lastFrameAt = performance.now(); } }
  press(id) { this.app.link.send({ t: 'c', id }); }
  draw(g) {
    const app = this.app, st = app.stage, s = app.link.state;
    g.fillStyle = '#2a2145'; g.fillRect(0, 0, W, H);
    drawView(app, 20, 20, 760, 520, {});
    const ok = s === 'open';
    st.panel(20, 560, 760, 140, { fill: ok ? '#e9ffe9' : '#fff3d6' });
    st.text(ok ? `${t('tvOk')}  ·  ${this.code}` : s === 'notfound' ? `TV ${this.code}?` : t('tvWait'), 400, 600, { size: 34, stroke: false, color: ok ? COL.green : COL.orange });
    st.text(this.msg || `${app.tracker ? app.tracker.fps() : 0} fps · ${app.tracker ? app.tracker.model : ''} · ${app.tracker ? app.tracker.cam.how : ''}`, 400, 656, { size: 20, stroke: false, maxW: 720, ar: false });
    // the TV's buttons, as a remote
    const list = this.buttons.filter(b => !/^(ch\d|tvb|pr_|pc_)/.test(b[0])).slice(0, 27), cols = list.length > 16 ? 3 : list.length > 8 ? 2 : 1, bw = (450 - (cols - 1) * 10) / cols, bh = Math.min(74, (H - 120) / Math.ceil(Math.max(1, list.length) / cols) - 10);
    list.forEach(([id, label], i) => {
      const x = 810 + (i % cols) * (bw + 10), y = 20 + Math.floor(i / cols) * (bh + 10);
      const nice = { back: '⌂', gear: '⚙', did: '👍', scan: t('scanBtn'), skip: t('skip'), again: t('again'), home2: t('home') }[id] || label || (id.startsWith('g_') ? t(id) : id);
      if (st.button('r_' + id, nice, x, y, bw, bh, { color: id === 'did' ? COL.yellow : id.startsWith('g_') ? COL.pink : COL.blue, size: cols === 3 ? 17 : 22, r: 18, textColor: id === 'did' ? COL.ink : '#fff' })) this.press(id);
    });
    if (!ok && ['lost', 'notfound', 'error'].includes(s)) {
      if (st.button('s_retry', t('tryAgain'), 40, 476, 340, 60, { color: COL.green, size: 24 })) { app.link.close(); app.link.join(this.code); }
      if (st.button('s_newcode', t('newCode'), 420, 476, 340, 60, { color: COL.blue, size: 24 })) { app.link.close(); app.stopCamera(); app.role = 'solo'; app.goto('start', { step: 'code' }); }
    }
    if (st.button('s_quit', '✕', W - 90, H - 86, 70, 66, { color: COL.red, size: 34, hold: 0.8 })) { app.link.close(); app.stopCamera(); app.role = 'solo'; app.goto('start'); }
  }
}
