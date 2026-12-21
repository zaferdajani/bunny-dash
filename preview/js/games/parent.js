// Grown-ups corner (hold the gear for 1 second): settings, today's progress, session clock.
import { W, H, COL, PCOL } from '../render/stage.js';
import { t, setLang } from '../core/i18n.js';
import { settings, save, cycle, toggle, todayStats, resetProgress } from '../core/settings.js';
import { KINDS, KIND_NAMES, loadRig } from '../render/cutout.js';
import { MOVES } from '../core/rig.js';
import { pick } from '../core/i18n.js';
import * as A from '../core/audio.js';

export class Parent {
  constructor(app) { this.app = app; this.tab = 'set'; }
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
    if (st.button('p_tab1', t('settings'), 150, 112, 220, 50, { color: this.tab === 'set' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'set';
    if (st.button('p_tab2', t('progress'), 380, 112, 220, 50, { color: this.tab === 'prog' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'prog';
    if (st.button('p_tab3', t('chars'), 610, 112, 220, 50, { color: this.tab === 'chars' ? COL.purple : '#b9c6d8', size: 20, r: 14 })) this.tab = 'chars';
    if (this.tab === 'set') {
      const opt = (key, vals) => vals.map(v => [t(v.startsWith('lv_') ? v : v), settings[key] === v.replace('lv_', ''), () => { settings[key] = v.replace('lv_', ''); }]);
      this.row(t('level'), 176, opt('level', ['lv_little', 'lv_kid', 'lv_big']));
      this.row(t('speed'), 236, opt('speed', ['slow', 'normal', 'fast']));
      this.row(t('sens'), 296, [['low', 'low'], ['normal', 'normal'], ['high', 'high']].map(([k]) => [t(k), settings.sens === k, () => { settings.sens = k; P.setSensitivity(k); }]));
      this.row(t('moves'), 356, ['mJump', 'mDuck', 'mSide'].map(k => [t(k), settings[k], () => toggle(k)]));
      this.row(t('audio'), 416, [[t('voice'), settings.voice, () => toggle('voice')], [t('music'), settings.music, () => toggle('music')], [t('sound'), settings.sound, () => toggle('sound')],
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
  async cam(want) { settings.cam = want; const app = this.app; if (app.tracker && app.source === 'tracker') { try { await app.tracker.openCamera(want); } catch (e) { console.warn(e); } } if (app.role === 'screen') app.link.send({ t: 'cam', want }); }
}
