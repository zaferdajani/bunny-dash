// Grown-ups corner (hold the gear for 1 second): settings, today's progress, session clock.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, setLang } from '../core/i18n.js';
import { settings, save, cycle, toggle, todayStats, resetProgress } from '../core/settings.js';
import { KINDS, KIND_NAMES, loadRig } from '../render/cutout.js';
import { MOVES } from '../core/rig.js';
import { pick } from '../core/i18n.js';
import * as A from '../core/audio.js';
import { pickPhoto, findFace, cutFace, saveFace, clearFace, hasFace, faceImage, drawCostume, loadCostume, costumeHas } from '../core/face.js';

export class Parent {
  constructor(app) { this.app = app; this.tab = 'play'; }
  update() {}
  row(label, y, items) {   // items: [text, active, fn]
    const st = this.app.stage; st.text(label, 150, y + 26, { size: 24, stroke: false, align: 'left', maxW: 230 });
    let x = 400; const w = Math.min(190, (W - 150 - x) / items.length - 10);
    items.forEach((it, i) => { if (st.button('pr_' + label + i, it[0], x + i * (w + 10), y, w, 52, { color: it[1] ? COL.green : '#b9c6d8', size: 22, r: 16 })) { it[2](); save(); A.sfx('tick'); } });
  }
  draw(g) {
    const app = this.app, st = app.stage, P = app.players;
    g.fillStyle = 'rgba(40,30,70,0.55)'; g.fillRect(0, 0, W, H);
    st.panel(110, 40, W - 220, H - 80);
    st.text(t('settings'), W / 2, 84, { size: 38, color: COL.purple, stroke: false });
    if (st.button('p_tab0', t('playSetup'), 150, 112, 172, 50, { color: this.tab === 'play' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'play';
    if (st.button('p_tab1', t('setTab'), 330, 112, 172, 50, { color: this.tab === 'set' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'set';
    if (st.button('p_tab2', t('progress'), 510, 112, 172, 50, { color: this.tab === 'prog' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'prog';
    if (st.button('p_tab3', t('chars'), 690, 112, 172, 50, { color: this.tab === 'chars' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'chars';
    if (st.button('p_tab4', t('myFace'), 870, 112, 172, 50, { color: this.tab === 'face' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) { this.tab = 'face'; loadCostume(); }
    if (this.tab === 'play') {
      this.row(t('players'), 186, [1, 2, 3, 4].map(k => [String(k), P.n === k, () => app.setPlayers(k)]));
      const go = (id, label, y, color, fn) => { if (st.button(id, label, 400, y, 520, 64, { color, size: 26 })) { A.sfx('tick'); this.app.overlay = null; fn(); } };
      st.text(t('howPlay'), 150, 290, { size: 24, stroke: false, align: 'left', maxW: 230 });
      go('ps_scan', t('rescan'), 266, COL.teal, () => app.startCamera().then(() => app.goto('scan', { next: 'hub' })).catch(() => {}));
      go('ps_tv', t('useTv'), 344, COL.blue, () => app.goto('start', { step: 'code' }));
      go('ps_nocam', t('noCam'), 422, '#8fa3bf', () => { app.useSim(1, false); app.goto('hub'); });
      go('ps_demo', t('demo'), 500, '#8fa3bf', () => { app.useSim(Math.max(2, P.n), true); app.goto('hub'); });
      st.text(t('useTvSub'), 660, 590, { size: 20, stroke: false, maxW: 700 });
    } else if (this.tab === 'set') {
      const opt = (key, vals) => vals.map(v => [t(v.startsWith('lv_') ? v : v), settings[key] === v.replace('lv_', ''), () => { settings[key] = v.replace('lv_', ''); }]);
      this.row(t('level'), 176, opt('level', ['lv_little', 'lv_kid', 'lv_big']));
      this.row(t('speed'), 236, opt('speed', ['slow', 'normal', 'fast']));
      this.row(t('sens'), 296, [['low', 'low'], ['normal', 'normal'], ['high', 'high']].map(([k]) => [t(k), settings.sens === k, () => { settings.sens = k; P.setSensitivity(k); }]));
      this.row(t('moves'), 356, ['mJump', 'mDuck', 'mSide'].map(k => [t(k), settings[k], () => toggle(k)]));
      this.row(t('audio'), 416, [[t('voice'), settings.voice, () => toggle('voice')], [t('music'), settings.music, () => toggle('music')], [t('sound'), settings.sound, () => toggle('sound')], [t('listen'), settings.listen !== false, () => { settings.listen = settings.listen === false; }],
        [t('songStyle_' + (settings.songStyle || 'music')), true, () => { const S = ['music', 'duf', 'voice']; settings.songStyle = S[(S.indexOf(settings.songStyle || 'music') + 1) % 3]; }]]);
      this.row(t('helpers'), 476, [[t('assist'), settings.assist, () => toggle('assist')], [t('calmFx'), settings.calmFx, () => { toggle('calmFx'); st.calm = settings.calmFx; }], [t('words'), settings.words, () => toggle('words')], [t('crowns'), settings.crowns, () => toggle('crowns')]]);
      this.row(t('cam'), 536, [[t('camWide'), settings.cam === 'wide', () => this.cam('wide')], [t('camBack'), settings.cam === 'back', () => this.cam('back')], [t('camFront'), settings.cam === 'front', () => this.cam('front')], [t('flip'), settings.flip, () => { toggle('flip'); P.setFlip(settings.flip); }], [t('skel'), settings.skel, () => toggle('skel')]]);
      this.row(t('lang'), 596, [['English', settings.lang === 'en', () => { settings.lang = 'en'; setLang('en'); }], ['عربي', settings.lang === 'ar', () => { settings.lang = 'ar'; setLang('ar'); }],
        [`${t('breakT')}: ${settings.breakMin || '∞'} ${t('min')}`, true, () => { settings.breakMin = [10, 15, 20, 0, 5][([10, 15, 20, 0, 5].indexOf(settings.breakMin) + 1) % 5]; }]]);
    } else if (this.tab === 'prog') {
      const d = todayStats();
      st.text(`${t('today')}: ${Math.round(d.sec / 60)} ${t('min')} · ${d.stars} ${t('stars')} · ${t('session')}: ${Math.round(app.sessionSec / 60)} ${t('min')}`, W / 2, 196, { size: 26, stroke: false });
      const skills = Object.entries(d.skills).sort((a, b) => b[1].tries - a[1].tries).slice(0, 14);
      skills.forEach(([k, v], i) => {
        const x = 170 + (i % 2) * 490, y = 236 + Math.floor(i / 2) * 50, m = MOVES[k];
        st.text(m ? pick([m.en, m.ar]) : k, x, y + 14, { size: 20, stroke: false, align: 'left', maxW: 200 });
        st.bar(x + 210, y + 4, 180, 20, v.tries ? v.ok / v.tries : 0, COL.green); st.text(`${v.ok}/${v.tries}`, x + 430, y + 14, { size: 18, stroke: false, ar: false });
      });
      if (!skills.length) st.text('—', W / 2, 330, { size: 40, stroke: false });
      if (st.button('p_reset', t('reset'), W / 2 - 150, 600, 300, 50, { color: '#b9c6d8', size: 20, hold: 1.2 })) resetProgress();
    } else if (this.tab === 'face') { this.drawFace(g);
    } else {
      for (let i = 0; i < 4; i++) {
        const y = 190 + i * 104; g.fillStyle = PCOL[i]; g.beginPath(); g.arc(180, y + 40, 26, 0, Math.PI * 2); g.fill(); st.text(i + 1, 180, y + 42, { size: 26, color: '#fff', stroke: false });
        const idx = KINDS.indexOf(settings.chars[i]);
        if (st.button('pc_l' + i, '‹', 230, y + 8, 64, 64, { color: COL.blue, size: 44 })) { settings.chars[i] = KINDS[(idx + KINDS.length - 1) % KINDS.length]; save(); loadRig(settings.chars[i]); if (app.cast) app.cast.sync(); }
        st.panel(310, y + 4, 360, 72, { r: 18, fill: '#f3ecff' }); st.text(pick(KIND_NAMES[settings.chars[i]]), 490, y + 42, { size: 30, stroke: false });
        if (st.button('pc_r' + i, '›', 686, y + 8, 64, 64, { color: COL.blue, size: 44 })) { settings.chars[i] = KINDS[(idx + 1) % KINDS.length]; save(); loadRig(settings.chars[i]); if (app.cast) app.cast.sync(); }
      }
      st.sprite('family', 960, 380, 220, { center: true });
    }
    if (st.button('p_back', t('back'), W - 310, 56, 170, 52, { color: COL.green, size: 24 })) app.closeOverlay();
    if (app.inputKind() === 'camera' && st.button('p_test', t('trackTest'), 350, 56, 230, 52, { color: COL.orange || '#ff9f1c', size: 20 })) app.test.start();
    if (app.inputKind() === 'camera' && st.button('p_scan', t('rescan'), 150, 56, 190, 52, { color: COL.teal, size: 20 })) { app.closeOverlay(); app.goto('scan', { next: 'hub' }); }
  }
  // "Wear my face": take a photo, line the face up, see it in the onesie, save it on this device only
  drawFace(g) {
    const st = this.app.stage, f = this.fs;
    st.text(t('faceHint'), W / 2, 196, { size: 22, stroke: false, maxW: W - 300 });
    if (st.button('pf_self', t('faceSelfie'), 150, 230, 230, 56, { color: COL.blue, size: 22 })) this.takeFace('user');
    if (st.button('pf_back', t('faceBack'), 150, 296, 230, 56, { color: COL.blue, size: 22 })) this.takeFace('environment');
    if (st.button('pf_lib', t('facePhotos'), 150, 362, 230, 56, { color: COL.blue, size: 22 })) this.takeFace(null);
    if (hasFace() && st.button('pf_del', t('faceRemove'), 150, 560, 230, 52, { color: '#b9c6d8', size: 20, hold: 1 })) { clearFace(); settings.faceCostume = false; save(); this.fs = null; }
    if (st.button('pf_use', `${t('faceUse')}: ${settings.faceCostume ? '✓' : '✗'}`, 150, 494, 230, 56, { color: settings.faceCostume ? COL.green : '#b9c6d8', size: 20 })) { settings.faceCostume = !settings.faceCostume; save(); }
    if (this.busy) st.text('…', 270, 450, { size: 40, stroke: false });
    // nudge buttons while a new photo is being lined up
    if (f && f.bmp) {
      const nb = (id, label, x, y, fn) => { if (st.button(id, label, x, y, 64, 56, { color: COL.teal, size: 28 })) { fn(); f.tile = cutFace(f.bmp, f.box, f.zoom, f.dx, f.dy); } };
      nb('pf_zi', '+', 420, 560, () => { f.zoom = Math.max(0.5, f.zoom - 0.08); });
      nb('pf_zo', '−', 494, 560, () => { f.zoom = Math.min(2.5, f.zoom + 0.08); });
      nb('pf_l', '←', 568, 560, () => { f.dx += 0.04 * f.zoom; });
      nb('pf_r', '→', 642, 560, () => { f.dx -= 0.04 * f.zoom; });
      nb('pf_u', '↑', 716, 560, () => { f.dy += 0.04 * f.zoom; });
      nb('pf_d', '↓', 790, 560, () => { f.dy -= 0.04 * f.zoom; });
      if (st.button('pf_save', t('faceSave'), 880, 560, 200, 56, { color: COL.green, size: 24 })) { if (saveFace(f.tile)) { settings.faceCostume = true; save(); A.sfx('star'); } this.fs = null; }
    }
    // preview: the onesie clapping with the face (the new photo while lining up, else the saved one)
    const C = loadCostume(), frames = C.sheets.clap, meta = C.meta.clap;
    const face = f && f.tile ? f.tile : faceImage();
    st.panel(420, 230, 660, 310, { r: 22, fill: '#f3ecff' });
    if (f && f.tile) g.drawImage(f.tile, 450, 262, 200, 250);
    if (frames && meta) {
      const i = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9][Math.floor(this.app.stage.time * 6) % 10], im = frames[i];
      if (im && im.complete && im.naturalWidth) { const h = 300, w = h * im.naturalWidth / im.naturalHeight; drawCostume(g, im, meta.face[i], 860 - w / 2, 234, w, h, face); }
    } else st.text(t('faceSoon'), 860, 385, { size: 20, stroke: false, maxW: 380 });
  }
  async takeFace(facing) {
    if (this.busy) return; this.busy = true;
    try {
      const bmp = await pickPhoto(facing); if (!bmp) return;
      const box = await findFace(bmp);
      this.fs = { bmp, box, zoom: box.auto ? 1 : 1.2, dx: 0, dy: 0 }; this.fs.tile = cutFace(bmp, box, this.fs.zoom, 0, 0);
    } finally { this.busy = false; }
  }
  async cam(want) { const app = this.app; settings.cam = want; app.camNow = want; if (app.phoneScreen) app.camThisTime = want; if (app.tracker && app.source === 'tracker') { try { await app.tracker.openCamera(want); } catch (e) { console.warn(e); } } if (app.role === 'screen') app.link.send({ t: 'cam', want }); }
}
