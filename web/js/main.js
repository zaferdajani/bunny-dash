// Bunny Dash: Move & Play. One page, three roles:
//   solo    - this device is the camera AND the game screen (mirror it to the TV, or let the native shell put it there)
//   screen  - the TV: game only; body points arrive from a phone       (index.html?tv=1  or  tv.html)
//   sensor  - the phone: camera + remote for a TV running "screen"     (chosen on the start page)
import { Stage, W, H, COL, preload } from './render/stage.js';
import { Players } from './engine/players.js';
import { Tracker, NativeTracker, packFrame, unpackFrame } from './engine/tracker.js';
import { Sim } from './engine/sim.js';
import { Link, newCode } from './engine/link.js';
import { settings, save, addTime, saveProgress, record } from './core/settings.js';
import { setLang, t } from './core/i18n.js';
import * as A from './core/audio.js';
import { loadRig } from './render/cutout.js';
import { Start } from './games/start.js';
import { Hub } from './games/hub.js';
import { Scan } from './games/scan.js';
import { Parent } from './games/parent.js';
import { Phone } from './games/phone.js';
import { Run } from './games/run.js';
import { Copy } from './games/copy.js';
import { Sing } from './games/sing.js';
import { Songs } from './games/songs.js';
import { Dance } from './games/dance.js';
import { Exercise } from './games/exercise.js';
import { Party } from './games/party.js';
import { Bubbles } from './games/bubbles.js';
import { Calm } from './games/calm.js';
import { Numbers } from './games/numbers.js';
import { Sensor } from './games/sensor.js';
import { autopilot } from './engine/autopilot.js';
import { HandCursor, TrackTest } from './engine/handcursor.js';

const SCENES = { phone: Phone, start: Start, hub: Hub, scan: Scan, parent: Parent, run: Run, copy: Copy, says: Copy, hskt: Sing, feel: Sing, songs: Songs, dance: Dance, freeze: Dance,
  exercise: Exercise, party: Party, bubbles: Bubbles, words: Bubbles, numbers: Numbers, calm: Calm, sensor: Sensor };
const q = new URLSearchParams(location.search);

class App {
  constructor() {
    this.q = q;
    this.stage = new Stage(document.getElementById('stage'));
    this.video = document.getElementById('cam');
    this.players = new Players({ players: settings.players, sensitivity: settings.sens, flip: settings.flip });
    // each player's learned hop size is remembered between sessions
    for (let i = 0; i < 4; i++) { const h = settings.hop && settings.hop['p' + i]; if (h && h.thresh) { this.players.p[i].cls.hopThresh = h.thresh; this.players.p[i].cls.hopVel = h.vel; } }
    this.showFps = /[?&]fps/.test(location.search);
    this.tracker = null; this.sim = null; this.link = new Link(); this.source = 'none';
    this.role = (q.has('tv') || (window.BDNative && window.BDNative.cast)) ? 'screen' : 'solo';   // cast.html runs on a Chromecast TV
    this.native = q.get('app') || (window.BDNative ? 'native' : null);
    this.onTV = false; this.scene = null; this.sceneName = ''; this.overlay = null; this.gameId = ''; this.sessionSec = 0; this.breakDue = false;
    this.demo = q.has('demo'); this.lastUi = '';
    setLang(q.get('lang') || settings.lang);
    this.stage.calm = settings.calmFx;
    this.stage.onKey = (k, e) => this.key(k, e);
    this.stage.onSwipe = d => this.scene && this.scene.swipe && this.scene.swipe(d);
    this.stage.onTap = p => this.scene && this.scene.tap && this.scene.tap(p);
    this.link.onMessage = m => this.message(m);
    this.cursor = new HandCursor(this); this.test = new TrackTest(this);
  }
  // 'camera' | 'link' | 'sim' | 'none'
  inputKind() { return (this.source === 'tracker' || this.source === 'link' || (this.source === 'sim' && this.simAsCamera)) ? 'camera' : this.source; }

  async startCamera() {
    if (this.tracker && this.tracker.on) return true;
    const nativeCam = (window.BDNative && window.BDNative.camera) || !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.BDCamera);
      this.tracker = this.tracker || (nativeCam ? new NativeTracker() : new Tracker(this.video));   // inside the app: the phone's own camera and tracking
    this.tracker.maxPeople = 4;
    if (!this.trackerHooked) { this.trackerHooked = true; this.tracker.onFrame(f => this.onFrame(f, 'tracker')); }
    // playing on this phone's own screen (not on a TV): the selfie camera, so the camera faces the child who is
    // looking at the screen. The TV setup keeps the wide back lens. A lens a grown-up picked always wins.
    // playing on this phone's own screen: always the selfie camera, or the child could never see the game.
    // The lens setting (wide back by default) is only for TV setups, where the phone faces the room.
    // The camera button on the scan screen can switch lens for this session only; that is never saved.
    const phoneScreen = !this.onTV && !this.mirrored && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
    this.phoneScreen = phoneScreen;
    this.camNow = phoneScreen ? (this.camThisTime || 'front') : settings.cam;
    await this.tracker.start(this.camNow);
    this.useSource('tracker');
    return true;
  }
  stopCamera() { if (this.tracker) this.tracker.stop(); if (this.source === 'tracker') this.source = 'none'; }
  // simulated players (no camera, demo mode, tests)
  useSim(n = this.players.n, auto = false) {
    if (this.tracker) this.tracker.stop();
    this.sim = new Sim(n); this.sim.onFrame(f => this.onFrame(f, 'sim')); this.simAcc = 0; this.auto = auto;
    this.players.setCount(n); this.useSource('sim');
  }
  useSource(s) { this.source = s; }
  onFrame(f, from) {
    if (from !== this.source) return;
    if (this.role === 'sensor') { this.link.send(packFrame(f)); this.lastFrame = f; return; }
    this.lastFrame = f; this.players.frame(f); this.test.frame(f);
  }
  setPlayers(n) { settings.players = n; save(); this.players.setCount(n); if (this.sim && this.source === 'sim') { this.sim.setCount(n); this.players.resetCalibration(); } if (this.cast) this.cast.sync(); }

  // ---- messages over the TV link ----
  message(m) {
    if (this.role === 'screen') {
      if (m.t === 'p') { if (this.source !== 'link') this.useSource('link'); this.onFrame(unpackFrame(m), 'link'); }
      else if (m.t === 'c') { A.unlock(); this.stage.remotePress.push(m.id); }
      else if (m.t === 'k') this.key(m.k);
    } else if (this.role === 'sensor' && this.scene && this.scene.message) this.scene.message(m);
  }
  sendUi() {   // the TV tells the phone which buttons exist right now, so the phone can press them
    if (this.role !== 'screen' || this.link.state !== 'open') return;
    const b = this.stage.buttons.filter(x => x.remote).map(x => [x.id, x.label || '']);
    const s = JSON.stringify([this.sceneName, b]);
    if (s !== this.lastUi) { this.lastUi = s; this.link.send({ t: 'ui', scene: this.sceneName, b }); }
  }

  goto(name, opts = {}) {
    if (this.scene && this.scene.exit) this.scene.exit();
    A.stopVoice(); A.stopSfx(); this.overlay = null; this.stage.setDesign(1280, 720);
    const C = SCENES[name]; this.sceneName = name;
    if (!['start', 'hub', 'scan', 'parent', 'sensor'].includes(name)) { this.gameId = name; record(name, '_play'); for (const p of this.players.p) p.stars = 0; }
    this.scene = new C(this, Object.assign({ id: name }, opts));
    this.stage.focus = null;
  }
  openParent() { if (!this.overlay) { this.overlay = new Parent(this, {}); A.pauseMusic(true); } }
  closeOverlay() { this.overlay = null; A.pauseMusic(false); if (this.scene && this.scene.resume) this.scene.resume(); }

  key(k, e) {
    A.unlock();
    if (k === 'p' || k === 'P') { this.overlay ? this.closeOverlay() : this.openParent(); return; }
    if (k === 'Escape' || k === 'Backspace' || k === 'GoBack') { if (this.overlay) this.closeOverlay(); else if (!['start', 'hub', 'sensor'].includes(this.sceneName)) this.goto('hub'); return; }
    if (k === 'm' || k === 'M') { settings.sound = settings.music = !settings.sound; save(); return; }
    if (this.overlay) return;
    // keyboard play when there is no camera: the simulated player does the move
    if (this.source === 'sim' && !this.auto && this.scene && !this.stage.useFocus) {
      const map = { ArrowUp: 'jump', ' ': 'jump', w: 'jump', ArrowDown: 'duck', s: 'duck', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
      if (map[k] && this.scene.playable) { this.sim.act(0, map[k], 1.6); return true; }
      if ((k === 'h' || k === 'H' || k === 'Enter') && this.scene.assist) { this.scene.assist(); return true; }
    }
    if (this.scene && this.scene.key) return this.scene.key(k, e);
  }

  frame(dt) {
    const st = this.stage;
    // simulated players tick at 30 fps
    if (this.source === 'sim' && this.sim) {
      if (this.auto && this.scene) autopilot(this, dt);
      this.simAcc += dt; let n = 0;
      while (this.simAcc >= 1 / 30 && n++ < 4) { this.simAcc -= 1 / 30; this.sim.step(1 / 30); }
    }
    A.updateAudio(dt);
    // ?fps in the address shows how the phone is coping: frames per second, tracking time per look, and the model in use
    if (this.showFps) { this.fpsAvg = (this.fpsAvg || 60) * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05; const tr = this.tracker;
      this.stage.text(`${Math.round(this.fpsAvg)} fps` + (tr && tr.ms && tr.ms.length ? `  track ${Math.round(tr.medianMs())} ms  ${tr.model || ''}${tr.dark ? '  dark' : ''}` : ''), 640, 708, { size: 16, color: '#fff', sw: 4, ar: false }); }
    st.begin(dt);
    if (this.scene) { if (!this.overlay) this.scene.update(dt); this.scene.draw(st.g, dt); }
    if (this.overlay) { this.overlay.update(dt); this.overlay.draw(st.g, dt); }
    if (this.role === 'screen' && this.sceneName !== 'start' && this.link.state !== 'open' && this.link.code) {
      const x = W - 262, y = H - 150;   // bottom-right corner: free on every screen
      st.panel(x, y, 250, 138, { r: 22, fill: 'rgba(255,246,216,0.96)', border: COL.orange });
      st.text(t('phoneOff2'), x + 125, y + 24, { size: 19, stroke: false, color: COL.ink, maxW: 230 });
      st.text(this.link.code, x + 125, y + 60, { size: 40, stroke: false, color: COL.orange, ar: false });
      if (st.button('tvcode', t('showCode'), x + 15, y + 86, 220, 44, { color: COL.orange, size: 20 })) this.goto('start');
    }
    this.cursor.update(dt); this.cursor.draw(st.g, st);
    this.test.update(dt); this.test.draw(st);
    this.sendUi();
    st.end();
    this.players.endFrame();
    // session clock (only while a game is on screen): a gentle break after settings.breakMin minutes
    if (this.gameId && this.sceneName === this.gameId && !this.overlay) {
      this.sessionSec += dt; this.tAcc = (this.tAcc || 0) + dt;
      if (this.tAcc > 10) { addTime(this.tAcc); this.tAcc = 0; saveProgress(); }
      if (settings.breakMin > 0 && this.sessionSec > settings.breakMin * 60) this.breakDue = true;
    }
  }
}

async function boot() {
  const app = new App(); window.app = app;
  await A.initAudio();
  try { await document.fonts.load('600 40px Fredoka'); await document.fonts.load('600 40px "Noto Naskh Arabic"'); } catch (e) { /* system fonts */ }
  preload(['bg/meadow_day.jpg', 'props/star.png', 'props/gear.png', 'props/home.png', 'props/play.png']);
  loadRig('bunny');
  // native shells and tests talk to the game through these
  window.__bdSetTV = on => { app.onTV = !!on; document.documentElement.classList.toggle('bd-tv', !!on); };
  if (document.documentElement.classList.contains('bd-tv')) app.onTV = true;
  window.__bdMirrored = on => { app.mirrored = !!on; return app.mirrored; };   // the app reports Screen Mirroring   // the app found the TV before the game finished loading
  if (window.BDNative) { try { A.unlock(); } catch (e) { /* first touch will do it */ } }   // in the app sound needs no first touch
  window.__bdSound = () => A.soundState();
  window.__bdAudioWake = () => { try { A.unlock(); } catch (e) { /* ignore */ } };
  window.__bdPress = id => { A.unlock(); app.stage.remotePress.push(id); return true; };
  // the big buttons of the native phone shell (ios/BunnyDash) map onto the game like this
  window.__bd2Action = a => {
    A.unlock(); const sc = app.scene, has = id => app.stage.buttons.some(b => b.id === id), press = id => { app.stage.remotePress.push(id); return id; };
    if (a === 'play') { for (const id of ['start', 'here', 'again', 'skip', 'brk_ok', 'g_run']) if (has(id)) return press(id); return 'nothing to press'; }
    if (a === 'touch') { if (app.sceneName === 'start' && sc.noCamera) { sc.noCamera(false); return 'touch'; } return 'nothing'; }
    if (a === 'did') return has('did') ? press('did') : 'nothing';
    if (a === 'sound') { settings.sound = settings.music = settings.voice = !settings.sound; save(); return 'sound'; }
    if (a === 'lang') { settings.lang = settings.lang === 'ar' ? 'en' : 'ar'; setLang(settings.lang); save(); return 'lang'; }
    if (a === 'warm') { app.goto('copy'); return 'warm'; }
    if (a === 'home') { app.goto(app.source === 'none' ? 'start' : 'hub'); return 'home'; }
    if (a === 'gear') { app.overlay ? app.closeOverlay() : app.openParent(); return 'gear'; }
    return 'unknown';
  };
  window.__bdState = () => ({ scene: app.sceneName, buttons: app.stage.buttons.map(b => b.id), source: app.source, players: app.players.n });
  app.goto('start');
  let last = performance.now();
  const tick = now => { const dt = Math.min(0.1, (now - last) / 1000); /* up to 100 ms: on a slow frame the game keeps real time, or sound and picture drift apart */ last = now; try { app.frame(dt); } catch (e) { console.error(e); app.lastError = String(e && e.stack || e); } if (!window.__bdManual) requestAnimationFrame(tick); };
  // tests step the game by hand: window.__bdStep(seconds)
  window.__bdStep = (sec, step = 1 / 60) => { let n = Math.round(sec / step); while (n-- > 0) app.frame(step); return app.lastError || null; };
  requestAnimationFrame(tick);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !q.has('nosw')) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
