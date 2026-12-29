// The hub: thirteen games as big picture tiles, who is playing (1-4, each with their own character), scan, grown-ups.
import { W, H, COL, PCOL, prop } from '../render/stage.js';
import { Character, KINDS, KIND_NAMES, loadRig } from '../render/cutout.js';
import { t, pick } from '../core/i18n.js';
import { settings, save } from '../core/settings.js';
import * as A from '../core/audio.js';
import { musicButton } from './common.js';

// The first page shows six favourites as big pictures; a round arrow turns to the rest. Fewer choices for little ones.
export const FAVS = ['run', 'copy', 'songs', 'hskt', 'numbers', 'dance'];
export const GAMES = [
  { id: 'run', color: '#4dc46b', icon: 'log', cat: ['move'], min: 1 },
  { id: 'copy', color: '#ff70a1', icon: 'thumb', cat: ['little', 'learn'], min: 1 },
  { id: 'says', color: '#7a5cff', icon: 'bubble_speech', cat: ['learn'], min: 1 },
  { id: 'bubbles', color: '#59a8f0', icon: 'balloon', cat: ['little', 'move'], min: 1 },
  { id: 'words', color: '#ff8a00', icon: 'apple', cat: ['learn'], min: 1 },
  { id: 'numbers', color: '#2fb5a0', icon: 'carrot_gold', cat: ['learn', 'move'], min: 1 },
  { id: 'songs', color: '#e0559a', icon: 'note_blue', cat: ['little', 'music'], min: 1 },
  { id: 'hskt', color: '#38c7c0', icon: 'note_double', cat: ['little', 'music'], min: 1 },
  { id: 'feel', color: '#ff5d8f', icon: 'heart', cat: ['music', 'learn'], min: 1 },
  { id: 'dance', color: '#a35cff', icon: 'note_blue', cat: ['music', 'move'], min: 1 },
  { id: 'freeze', color: '#3f8ae0', icon: 'pause', cat: ['music', 'learn'], min: 1 },
  { id: 'exercise', color: '#f0a020', icon: 'medal', cat: ['move'], min: 1 },
  { id: 'party', color: '#e0559a', icon: 'family', cat: ['together'], min: 2 },
  { id: 'calm', color: '#5c7ad6', icon: 'cloud', cat: ['little'], min: 1 },
];

export class Hub {
  constructor(app) {
    this.app = app; this.t = 0; this.heads = []; this.msg = ''; this.msgT = 0;
    A.playMusic('menu', 0.3); app.cast = null;
    for (let i = 0; i < 4; i++) loadRig(settings.chars[i]);
    this.chars = [0, 1, 2, 3].map(i => new Character(settings.chars[i]));
    this.bunny = new Character('bunny');
    for (const gm of GAMES) prop(gm.icon);   // both pages' pictures load now, so no tile is ever blank
    if (app.breakDue) { app.breakDue = false; app.sessionSec = 0; this.breakMsg = true; A.say('break'); }
  }
  playable = false;
  update(dt) {
    this.t += dt; this.msgT -= dt;
    this.bunny.show('idle_bounce', { anim: true, loop: true }); this.bunny.talk(A.voiceLevel()); this.bunny.update(dt);
    for (let i = 0; i < this.app.players.n; i++) { const c = this.chars[i]; if (c.kind !== settings.chars[i]) this.chars[i] = new Character(settings.chars[i]); this.chars[i].show(i % 2 ? 'wave' : 'idle_bounce', { anim: true, loop: true }); this.chars[i].update(dt); }
  }
  open(gm) {
    const app = this.app;
    if (app.players.n < gm.min) { this.msg = t('need2'); this.msgT = 3; A.sfx('boop'); return; }
    A.sfx('pop'); app.goto(gm.id);
  }
  draw(g) {
    const app = this.app, st = app.stage, n = app.players.n;
    st.cover('bg/meadow_day.jpg');
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, W, H);
    // the camera sees a different number of people than are playing: offer to match it
    const seen = app.inputKind() === 'camera' && app.cursor ? app.cursor.stable : 0;
    if (seen && seen !== n && this.asked !== seen + ':' + n && !this.breakMsg) {
      const ar = settings.lang === 'ar', more = seen > n;
            st.panel(W / 2 - 420, 190, 840, 330);
      st.text(more ? (ar ? `شايف ${seen} أشخاص! بدكم تلعبوا مع بعض؟` : `I can see ${seen} people! Play together?`)
                   : (ar ? `شايف ${seen === 1 ? 'لاعب واحد' : seen + ' لاعبين'}.` : `I can see ${seen === 1 ? 'one player' : seen + ' players'}.`), W / 2, 250, { size: 40, color: COL.purple, stroke: false, maxW: 780 });
      st.text(more ? (ar ? 'كل واحد بياخذ شخصية، والألعاب اللي فيها 2-4 للعب سوا.' : 'Everyone gets their own character. Games marked 2-4 are made for playing together.')
                   : (ar ? 'نغيّر عدد اللاعبين ليطابق؟' : 'Change the number of players to match?'), W / 2, 306, { size: 24, stroke: false, maxW: 760 });
      const yes = more ? (ar ? `نلعب ${seen}` : `Play with ${seen}`) : (ar ? (seen === 1 ? 'لاعب واحد' : `${seen} لاعبين`) : (seen === 1 ? 'Just me' : `${seen} players`));
      if (st.button('pc_yes', yes, W / 2 - 380, 380, 380, 96, { color: COL.green, size: 34 })) { app.setPlayers(seen); this.asked = seen + ':' + seen; A.sfx('pop'); }
      if (st.button('pc_no', ar ? `خليه ${n}` : `Keep ${n}`, W / 2 + 20, 380, 360, 96, { color: '#b9c6d8', size: 30 })) { this.asked = seen + ':' + n; A.sfx('tick'); }
      return;
    }
    // top: home, the players' faces (tap a face to pick another character), and the grown-ups gear (hold)
    if (st.button('home', '', 18, 18, 84, 76, { icon: 'home', color: COL.pink })) app.goto('start');
    for (let i = 0; i < n; i++) {
      const x = W / 2 - n * 48 + i * 96;
      if (st.button('ch' + i, '', x, 14, 86, 86, { color: PCOL[i], r: 43, remote: true })) { settings.chars[i] = KINDS[(KINDS.indexOf(settings.chars[i]) + 1) % KINDS.length]; save(); loadRig(settings.chars[i]); A.sfx('pop'); }
      g.save(); g.beginPath(); g.arc(x + 43, 57, 37, 0, Math.PI * 2); g.clip(); g.fillStyle = '#fff'; g.fillRect(x, 14, 90, 90);
      this.chars[i].draw(g, x + 43, 14 + 172, 190, { shadow: false }); g.restore();
    }
    if (st.button('gear', '', W - 102, 18, 84, 76, { icon: 'gear', color: '#9ad7ff', hold: 1 })) app.openParent();
    musicButton(app, W - 196, 18);
    // the games: big pictures with a short name, two pages (favourites first), round arrows to turn the page
    const favs = GAMES.filter(gm => FAVS.includes(gm.id)).sort((a, b) => FAVS.indexOf(a.id) - FAVS.indexOf(b.id));
    const page = this.page || 0, LIST = page ? GAMES.filter(gm => !FAVS.includes(gm.id)) : favs;
    const cols = page ? 4 : 3, tw = page ? 240 : 318, th = page ? 236 : 250, gx = 26, gy = 26, rows = Math.ceil(LIST.length / cols), y0 = 128;
    const big = page ? 1.15 : 1.35;
    LIST.forEach((gm, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? LIST.length - cols * (rows - 1) : cols, x0 = (W - (tw * inRow + gx * (inRow - 1))) / 2;
      const x = x0 + (i % cols) * (tw + gx), y = y0 + row * (th + gy), locked = n < gm.min;
      if (st.button('g_' + gm.id, '', x, y, tw, th, { color: gm.color, r: 34, alpha: locked ? 0.55 : 1 })) this.open(gm);
      const bob = Math.sin(this.t * 2 + i) * 4;
      g.save(); g.globalAlpha = locked ? 0.55 : 1;
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(x + tw / 2, y + th * 0.42, 62 * big, 0, Math.PI * 2); g.fill();
      st.spriteFit(gm.icon, x + tw / 2, y + th * 0.42 + bob, 104 * big, 100 * big);
      st.text(t('h_' + gm.id) === 'h_' + gm.id ? t('g_' + gm.id) : t('h_' + gm.id), x + tw / 2, y + th - 34, { size: 26 * big, color: '#fff', stroke: 'rgba(0,0,0,0.28)', sw: 6, maxW: tw - 24 });
      if (gm.min > 1) st.text('👥', x + tw - 34, y + 34, { size: 30, stroke: false });
      g.restore();
    });
    const ar = W / 2 - 41;
    if (page === 0 && st.button('pg_next', '', W - 112, H / 2 + 20, 92, 92, { icon: 'right', color: COL.purple, r: 46 })) { this.page = 1; A.sfx('tick'); }
    if (page === 1 && st.button('pg_back', '‹', 20, H / 2 + 20, 92, 92, { color: COL.purple, r: 46, size: 64 })) { this.page = 0; A.sfx('tick'); }
    for (let k = 0; k < 2; k++) { g.fillStyle = k === page ? COL.purple : 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(ar + 30 + k * 22, H - 24, 7, 0, Math.PI * 2); g.fill(); }
    if (st.useFocus && !st.focus) st.focus = 'g_run';
    if (this.msgT > 0) { st.panel(W / 2 - 330, 320, 660, 90); st.text(this.msg, W / 2, 366, { size: 32, stroke: false, maxW: 620 }); }
    if (this.breakMsg) {
      g.fillStyle = 'rgba(40,30,70,0.5)'; g.fillRect(0, 0, W, H); st.panel(W / 2 - 400, 170, 800, 400);
      this.bunny.draw(g, W / 2 - 260, 540, 290);
      st.text(t('breakT'), W / 2 + 110, 250, { size: 50, color: COL.purple, stroke: false, maxW: 500 });
      st.text(t('breakS'), W / 2 + 110, 320, { size: 26, stroke: false, maxW: 480 });
      if (st.button('brk_ok', t('finish'), W / 2 - 70, 400, 380, 80, { color: COL.green, size: 34 })) { this.breakMsg = false; A.say('bye'); }
      if (st.button('brk_more', t('keepPlay'), W / 2 - 70, 492, 380, 56, { color: '#b9c6d8', size: 22 })) this.breakMsg = false;
    }
  }
}
