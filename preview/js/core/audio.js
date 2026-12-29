// Sound: music (with ducking while Bunny talks), sound effects, Bunny's voice (recorded clips first, the device's own
// offline voice as a fallback), and a tiny synth for the sing-along tunes. Everything plays from this device.
import { settings } from './settings.js';
import { SAY, state as lang } from './i18n.js';

const BASE = new URL('../../assets/audio/', import.meta.url).href;
let ctx = null, master, musicGain, voiceGain, sfxGain, analyser, levelBuf;
const buffers = {}, loading = {};
let manifest = { en: [], ar: [] };
let music = { key: null, src: null, vol: 0.35 };
let voice = { src: null, until: 0, queue: [], lastCue: -1e9, tts: false, ttsUntil: 0, gen: 0, timer: 0 };
const SFX = ['boop', 'bump', 'chime', 'dash', 'duck', 'fruit', 'great', 'jump', 'letter', 'party', 'pop', 'star', 'tick'], lastSfx = {};
export const audioState = { unlocked: false };

export async function initAudio() {
  try { manifest = await (await fetch(BASE + 'voice-manifest.json')).json(); } catch (e) { /* TTS only */ }
}
// must be called from a tap / key press (browsers only start sound after a gesture)
// iPhones mute web sound when the ring/silent switch is on, even inside the app, unless the page asks for the
// "playback" audio session (iOS 16.4+) or a media element is playing (older iOS). Both are done here.
let keepAlive = null;
function playbackSession() {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
  try {
    if (!keepAlive) {
      keepAlive = new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=');
      keepAlive.loop = true; keepAlive.setAttribute('playsinline', ''); keepAlive.volume = 0.01;
    }
    if (keepAlive.paused) { const p = keepAlive.play(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* ignore */ }
}
export function unlock() {
  playbackSession();
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.7; sfxGain.connect(master);
    voiceGain = ctx.createGain(); voiceGain.gain.value = 1.0;
    analyser = ctx.createAnalyser(); analyser.fftSize = 512; levelBuf = new Float32Array(analyser.fftSize);
    voiceGain.connect(analyser); analyser.connect(master);
  }
  if (ctx.state !== 'running') try { ctx.resume(); } catch (e) { /* tried again below */ }
  if (!audioState.unlocked) { preloadSfx(SFX); setTimeout(preloadAllVoice, 1200); }   // nothing should have to be fetched at the moment it is needed
  audioState.unlocked = true;
  if (window.speechSynthesis) try { speechSynthesis.getVoices(); } catch (e) { /* ignore */ }
}
export const soundState = () => (ctx ? ctx.state : 'none');
if (typeof window !== 'undefined') for (const ev of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(ev, () => { if (ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* ignore */ } } if (audioState.unlocked) playbackSession(); if (song && song.wantPlay && song.el.paused) { const p = song.el.play(); if (p && p.catch) p.catch(() => {}); } }, { passive: true, capture: true });
export const now = () => (ctx ? ctx.currentTime : performance.now() / 1000);

function load(path) {
  if (buffers[path] !== undefined) return Promise.resolve(buffers[path]);
  if (!loading[path]) loading[path] = fetch(BASE + path).then(r => { if (!r.ok) throw new Error(path); return r.arrayBuffer(); })
    .then(b => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).then(buf => (buffers[path] = buf))
    .catch(e => { console.warn('sound file failed', path, e); buffers[path] = null; setTimeout(() => { delete buffers[path]; delete loading[path]; }, 4000); return null; });   // try again in 4 s
  return loading[path];
}
function playBuf(buf, dest, { vol = 1, loop = false, rate = 1, when = 0, offset = 0 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = loop; src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol; src.connect(g); g.connect(dest); src.start(ctx.currentTime + when, offset);
  return src;
}

// ---------- sound effects ----------
// A sound effect belongs to its moment. If it is not ready within a quarter of a second it is skipped, never played late;
// and the same effect is not stacked on top of itself (four players popping at once make one pop, not a smear).
export function sfx(name, vol = 1) {
  if (!ctx || !settings.sound) return;
  const p = 'sfx/' + name + '.m4a', t = performance.now();
  if (t - (lastSfx[name] || 0) < 70) return; lastSfx[name] = t;
  const go = b => {   // an effect never runs past 2.5 s, and never carries over into the next screen
    const src = playBuf(b, sfxGain, { vol }); if (!src) return; live.add(src); src.onended = () => live.delete(src);
    if (b.duration > 2.5) { try { src.stop(ctx.currentTime + 2.5); } catch (e) { /* ignore */ } }
  };
  if (buffers[p]) go(buffers[p]); else load(p).then(b => { if (b && performance.now() - t < 250) go(b); });
}
const live = new Set();
export function stopSfx() { for (const s of live) { try { s.stop(); } catch (e) { /* already stopped */ } } live.clear(); }
export function preloadSfx(names) { if (ctx) names.forEach(n => load('sfx/' + n + '.m4a')); }

// ---------- music ----------
// fallback: a track to use when `key` is not in this build (e.g. the optional theme song)
export function playMusic(key, vol = 0.35, fallback = null) {
  if (!ctx) { music.key = key; music.vol = vol; music.fallback = fallback; return; }
  if (music.key === key && music.src) { music.vol = vol; return; }
  stopMusic(); music.key = key; music.vol = vol;
  if (!key) return;
  load('music/' + key + '.m4a').then(b => {
    if (!b && fallback && music.key === key) return playMusic(fallback, vol);
    if (b && music.key === key && !music.src) { music.src = playBuf(b, musicGain, { loop: true }); }
  });
}
// a whole song (the Arabic songs): streamed by a media element, never decoded into memory. The song's clock is the
// element's own playing position, so the lyrics and Bunny follow exactly what is heard.
let song = null;
export function prepareSong(path) {
  if (song && song.path === path) return song;
  stopSong();
  const el = new Audio(); el.preload = 'auto'; el.setAttribute('playsinline', ''); el.src = BASE + path;
  song = { path, el, ready: false, failed: false };
  const s = song;
  el.addEventListener('canplay', () => { s.ready = true; });
  el.addEventListener('error', () => { s.failed = true; console.warn('song failed', path); setTimeout(() => { if (song === s) { s.failed = false; el.load(); } }, 3000); });
  el.load();
  return song;
}
export const songReady = path => !!(song && song.path === path && song.ready);
export function playSong(path, vol = 0.95, offset = 0) {
  const s = prepareSong(path); playbackSession(); s.wantPlay = true;
  s.vol = vol;
  try { s.el.volume = settings.music === false ? 0 : vol; s.el.currentTime = offset; } catch (e) { /* not seekable yet */ }
  const p = s.el.play(); if (p && p.catch) p.catch(e => console.warn('song play', e));
  return s.el;
}
export const songTime = () => (song && song.el ? song.el.currentTime : 0);
export const songPlaying = () => !!(song && song.el && !song.el.paused && !song.el.ended);
export function stopSong() { if (song) { song.wantPlay = false; try { song.el.pause(); } catch (e) { /* ignore */ } } }
export function dropSong() { if (song) { try { song.el.pause(); song.el.removeAttribute('src'); song.el.load(); } catch (e) { /* ignore */ } song = null; } }

// a sung song clip (one verse), started at an exact time so the game can follow the singing; rate > 1 = faster
let clip = null;
export function preloadClip(path) { if (ctx) load(path); }
export function hasClip(path) { return !!buffers[path]; }
export function playClip(path, rate = 1, vol = 0.9, offset = 0) {
  const b = buffers[path]; if (!ctx || !b) return null;
  stopClip(); const t0 = ctx.currentTime + 0.06;
  clip = playBuf(b, master, { vol, rate, when: 0.06, offset });
  return t0 - offset / rate;   // song time = (now - t0) * rate, also when starting part-way
}
export function stopClip() { if (clip) { try { clip.stop(); } catch (e) { /* done */ } } clip = null; }
export function stopMusic() { if (music.src) { try { music.src.stop(); } catch (e) { /* already stopped */ } } music.src = null; music.key = null; }
export function pauseMusic(on) { music.paused = on; }
export const musicKey = () => music.key;

// ---------- voice ----------
// Is Bunny talking? The device voice sometimes never reports that it finished (iPhones do this), so it is also given a
// latest end time; without it the game would wait, and the music would stay turned down, for ever.
const ttsOn = () => { if (voice.tts && performance.now() > voice.ttsUntil) voice.tts = false; return voice.tts; };
export function speaking() { return (voice.src && now() < voice.until) || ttsOn() || voice.queue.length > 0; }
export function stopVoice() {
  voice.queue = []; voice.gen++; clearTimeout(voice.timer);              // gen: a clip still loading for an old line must not start later
  if (voice.src) { try { voice.src.onended = null; voice.src.stop(); } catch (e) { /* ignore */ } voice.src = null; }
  if (window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }   // always: the device keeps its own queue
  voice.tts = false; voice.until = 0;
}
function tts(text, l) {
  if (!window.speechSynthesis || !text) return 0;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = l === 'ar' ? 'ar-SA' : 'en-US'; u.rate = 0.92; u.pitch = 1.35; u.volume = 1;
    const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith(l));
    const nice = vs.find(v => /samantha|karen|moira|tessa|female|maged|laila|zira|aria|jenny/i.test(v.name)) || vs.find(v => v.localService) || vs[0];
    if (nice) u.voice = nice;
    const g = voice.gen; voice.tts = true; voice.ttsUntil = performance.now() + Math.max(1.6, text.length * 0.11) * 1000 + 600;
    u.onend = u.onerror = () => { if (voice.gen === g) voice.tts = false; };
    speechSynthesis.speak(u);
  } catch (e) { voice.tts = false; }
  return Math.max(1.2, text.length * 0.075);
}
// say one line now (interrupting). key = a SAY key, or {text:[en, ar]} for free text. Returns its length in seconds.
export function say(key, opts = {}) {
  if (!settings.voice) return 0;
  if (!opts.queue) stopVoice();
  const l = opts.lang || lang.lang;
  const item = typeof key === 'string' ? { key } : key;
  const text = item.text ? item.text[l === 'ar' ? 1 : 0] : (SAY[item.key] ? SAY[item.key][l === 'ar' ? 1 : 0] : '');
  const est = Math.max(0.8, (text || '').length * 0.07);
  const clipLang = item.key && (manifest[l] || []).includes(item.key) ? l : null;
  // waiting lines: at most three, and each remembers when it was asked for, so a line that became old is dropped
  if (opts.queue && (speaking())) { if (voice.queue.length < 3) voice.queue.push({ item, l, at: performance.now() }); return est; }
  if (ctx && clipLang) {
    const p = `voice/${clipLang}/${item.key}.m4a`;
    const g = voice.gen, asked = performance.now();
    const start = b => {
      if (voice.gen !== g) return;                                         // another line took over while this one was loading
      if (performance.now() - asked > 1200) { voice.until = 0; return next(); }   // too late to be about what is on screen now
      if (!b) { tts(text, l); return; }
      const src = playBuf(b, voiceGain); voice.src = src; voice.until = now() + b.duration;
      src.onended = () => { if (voice.src === src) { voice.src = null; next(); } };
    };
    if (buffers[p]) { start(buffers[p]); return buffers[p].duration; }
    voice.until = now() + est; load(p).then(start); return est;
  }
  const d = tts(text, l); clearTimeout(voice.timer); voice.timer = setTimeout(next, d * 1000 + 150); return d;
}
function next() {
  if (!voice.queue.length || (voice.src && now() < voice.until) || ttsOn()) return;
  let q = voice.queue.shift(); while (q && performance.now() - q.at > 5000) q = voice.queue.shift();   // skip lines that waited too long
  if (!q) return;
  const rest = voice.queue; say(q.item, { lang: q.l }); voice.queue = rest;   // say() clears the queue (it interrupts); put the rest back
}
export function sayQueue(keys) { keys.forEach((k, i) => say(k, { queue: i > 0 || speaking() })); }
// runner cue: at most one every 0.9 s
export function cue(key) { const t = performance.now(); if (t - voice.lastCue < 900) return; voice.lastCue = t; say(key); }
// fetch every recorded line of the current language in the background, a few at a time, so none is late when it is needed
function preloadAllVoice() {
  if (!ctx) return; const l = lang.lang, keys = [...(manifest[l] || [])]; let i = 0;
  const one = () => { if (i >= keys.length || lang.lang !== l) return; load(`voice/${l}/${keys[i++]}.m4a`).then(one); };
  for (let k = 0; k < 3; k++) one();
}
export function preloadVoice(keys) { if (!ctx) return; for (const k of keys) if ((manifest[lang.lang] || []).includes(k)) load(`voice/${lang.lang}/${k}.m4a`); }
// loudness of what is being said right now (0..1), for the characters' lip sync
export function voiceLevel() {
  if (ttsOn()) return 0.08 + 0.06 * Math.abs(Math.sin(performance.now() / 90));
  if (!analyser || !(voice.src && now() < voice.until)) return 0;
  analyser.getFloatTimeDomainData(levelBuf);
  let s = 0; for (let i = 0; i < levelBuf.length; i++) s += levelBuf[i] * levelBuf[i];
  return Math.sqrt(s / levelBuf.length);
}

// call every frame: music ducks while Bunny talks
let wakeT = 0;
export function updateAudio(dt) {
  if (!ctx) return;
  // the phone can switch sound off under us (the camera opening, a call, the TV link): wake it again, once a second
  if (ctx.state !== 'running' && (wakeT += dt) > 1) { wakeT = 0; try { ctx.resume(); } catch (e) { /* next second */ } }
  const want = (!settings.music || music.paused) ? 0 : music.vol * (speaking() ? 0.3 : 1);
  musicGain.gain.value += (want - musicGain.gain.value) * Math.min(1, dt * 6);
  if (music.key && !music.src) { const b = buffers['music/' + music.key + '.m4a']; if (b) music.src = playBuf(b, musicGain, { loop: true }); else if (b === undefined) { const k = music.key, f = music.fallback; music.key = null; playMusic(k, music.vol, f); } }
  if (song && song.el && song.vol != null) { const v = settings.music === false ? 0 : song.vol; if (Math.abs(song.el.volume - v) > 0.01) try { song.el.volume = v; } catch (e) { /* iOS ignores volume */ } song.el.muted = settings.music === false; }
  if (voice.src && now() > voice.until + 0.3) voice.src = null;        // a clip whose end was never reported
  if (!voice.src && !ttsOn() && voice.queue.length) next();
}

// ---------- tiny synth (sing-along tunes, ticks, soft chimes) ----------
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
export function bell(note, dur = 0.5, vol = 0.22, when = 0) {
  if (!ctx || !settings.music) return;
  const t = ctx.currentTime + when, g = ctx.createGain(); g.connect(master);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  for (const [mult, v, type] of [[1, 1, 'triangle'], [2, 0.35, 'sine'], [3.01, 0.12, 'sine']]) {
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = midi(note) * mult; og.gain.value = v; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
  }
}
export function drum(kind = 'kick', vol = 0.3, when = 0) {
  if (!ctx || !settings.music) return;
  const t = ctx.currentTime + when, g = ctx.createGain(); g.connect(master);
  if (kind === 'kick') {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g); o.start(t); o.stop(t + 0.22);
  } else {
    const len = Math.floor(ctx.sampleRate * 0.09), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = kind === 'clap' ? 1500 : 6000; f.Q.value = 0.8;
    g.gain.value = vol; s.connect(f); f.connect(g); s.start(t);
  }
}
export function chime(up = true, vol = 0.2) { const n = up ? [72, 76, 79] : [67, 64]; n.forEach((x, i) => bell(x, 0.45, vol, i * 0.09)); }
