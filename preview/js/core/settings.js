// Settings and progress, kept on this device only (localStorage). Nothing is uploaded.
const KEY = 'bd2_settings', PKEY = 'bd2_progress';
export const DEFAULTS = { songStyle: 'music', faceCostume: false, listen: true, lang: 'en', speed: 'slow', sens: 'normal', level: 'little', assist: true, voice: true, music: true, sound: true, calmFx: false, words: true, crowns: true,
  skel: true, flip: false, cam: 'wide', mJump: true, mDuck: true, mSide: true, players: 1, chars: ['me', 'girl_pigtails', 'bear', 'lion'], name: '', breakMin: 10, hop: {} };
function read(k, d) { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return Object.assign({}, d); } }
export const settings = read(KEY, DEFAULTS);
export function save() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* private mode: keep in memory */ } }
export const cycle = (key, list) => { settings[key] = list[(list.indexOf(settings[key]) + 1) % list.length]; save(); return settings[key]; };
export const toggle = key => { settings[key] = !settings[key]; save(); return settings[key]; };

// level bands: how long holds last, how many reps, how fast things go
export const LEVELS = { little: { reps: 5, hold: 450, pace: 0.8, tries: 3, window: 8 }, kid: { reps: 10, hold: 500, pace: 1.0, tries: 3, window: 6.5 }, big: { reps: 15, hold: 600, pace: 1.2, tries: 2, window: 5 } };
export const level = () => LEVELS[settings.level] || LEVELS.little;

// progress: per day, per game, per skill -> tries and successes (so a parent or therapist can see what is improving)
export const progress = read(PKEY, { days: {} });
const today = () => new Date().toISOString().slice(0, 10);
export function record(game, skill, ok, n = 1) {
  const d = progress.days[today()] || (progress.days[today()] = { games: {}, skills: {}, sec: 0, stars: 0 });
  const g = d.games[game] || (d.games[game] = { plays: 0, stars: 0 });
  if (skill === '_play') g.plays += 1;
  else if (skill === '_star') { g.stars += n; d.stars += n; }
  else { const s = d.skills[skill] || (d.skills[skill] = { tries: 0, ok: 0 }); s.tries += n; if (ok) s.ok += n; }
  saveProgress();
}
export function addTime(sec) { const d = progress.days[today()] || (progress.days[today()] = { games: {}, skills: {}, sec: 0, stars: 0 }); d.sec += sec; }
let dirty = 0;
export function saveProgress(force) { if (!force && performance.now() - dirty < 4000) return; dirty = performance.now(); try { const keys = Object.keys(progress.days).sort(); while (keys.length > 60) delete progress.days[keys.shift()]; localStorage.setItem(PKEY, JSON.stringify(progress)); } catch (e) { /* ignore */ } }
export function resetProgress() { progress.days = {}; saveProgress(true); }
export const todayStats = () => progress.days[today()] || { games: {}, skills: {}, sec: 0, stars: 0 };
