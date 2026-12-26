// Whole-game playthroughs in a real (headless) browser with simulated players standing in front of an imaginary
// camera. They go through the same input path as real people: 33 body points per person, 30 times a second.
//   node tests/serve.mjs &   then   node tests/play.mjs [--shots dir]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open } from './shot.mjs';
const URL0 = process.env.BD_URL || 'http://localhost:8123/index.html?nosw&nocam';
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shots) fs.mkdirSync(shots, { recursive: true });
let passed = 0; const fails = [];
async function game(name, { id = name, players = 1, auto = true, max = 200, lang = 'en', check, each, prep, shotAt }) {
  if (process.env.ONLY && !name.startsWith(process.env.ONLY)) return;   // ONLY=numbers node tests/play.mjs
  const B = await open(URL0 + '&lang=' + lang);
  try {
    await B.step(0.3); await B.press('start'); await B.step(0.3);
    await B.page.evaluate((n, a) => { app.useSim(n, a); app.goto('hub'); }, players, auto); await B.step(2.5);
    if (prep) await B.page.evaluate(prep);
    await B.page.evaluate(g => app.goto(g), id);
    let t = 0, ended = false, log = [];
    while (t < max && !ended) {
      const err = await B.step(1); t += 1; assert(!err, 'runtime error: ' + err);
      if (each) log.push(await B.page.evaluate(each));
      if (shots && shotAt === t) { await B.settle(); await B.step(0.05); await B.page.screenshot({ path: `${shots}/${name}.png` }); }
      ended = await B.page.evaluate(() => !!app.scene.ended);
    }
    const r = await B.page.evaluate(() => ({ ended: !!app.scene.ended, stars: app.players.p.slice(0, app.players.n).map(p => p.stars), dbg: app.scene.debug ? app.scene.debug() : null, scene: app.sceneName }));
    r.t = t; r.log = log; const real = B.errors.filter(e => !/favicon|404|peerjs|ERR_/.test(e)); assert.equal(real.length, 0, 'console errors: ' + real.join(' | '));
    check(r); passed++; console.log(`  ok  ${name} (${players}p, ${t}s) stars ${r.stars.join('/')}`);
  } catch (e) { fails.push(name); console.log(`  FAIL ${name}: ${e.message}`); }
  await B.browser.close();
}
const all = (r, min) => { assert(r.ended, 'game must reach its end screen'); for (const s of r.stars) assert(s >= min, `every player earns at least ${min} stars, got ${r.stars}`); };

console.log('playthroughs: players who do the moves');
await game('run-1', { id: 'run', max: 150, shotAt: 30, check: r => { assert(r.ended); assert(r.dbg.cleared >= 10, 'cleared ' + r.dbg.cleared); assert(r.dbg.bumps <= 1, 'bumps ' + r.dbg.bumps); assert(r.stars[0] >= 8); } });
await game('run-4', { id: 'run', players: 4, max: 150, shotAt: 40, check: r => { assert(r.ended); assert(r.dbg.cleared >= 10); assert(r.dbg.bumps <= 3, 'bumps ' + r.dbg.bumps); } });
await game('copy-1', { id: 'copy', max: 200, shotAt: 12, each: () => ({ phase: app.scene.phase, word: app.scene.word, show: app.scene.cast.bunny.wanted }),
  check: r => { all(r, 8); for (const f of r.log) if (f.word) assert.equal(f.phase, 'do', 'the move word is on screen only while that move is being shown'); } });
await game('copy-3', { id: 'copy', players: 3, max: 220, shotAt: 30, check: r => all(r, 7) });
await game('says-2', { id: 'says', players: 2, max: 200, shotAt: 8, check: r => all(r, 5) });
await game('hskt-2', { id: 'hskt', players: 2, max: 140, shotAt: 16, check: r => all(r, 7) });
await game('feel-1', { id: 'feel', max: 120, shotAt: 12, check: r => all(r, 6) });
await game('feel-ar', { id: 'feel', lang: 'ar', players: 2, max: 120, shotAt: 12, check: r => all(r, 6) });
await game('dance-1', { id: 'dance', max: 90, shotAt: 10, check: r => all(r, 10) });
await game('dance-4', { id: 'dance', players: 4, max: 90, shotAt: 10, check: r => all(r, 9) });
await game('freeze-2', { id: 'freeze', players: 2, max: 140, shotAt: 9, check: r => all(r, 4) });
await game('exercise-2', { id: 'exercise', players: 2, max: 240, shotAt: 30, check: r => all(r, 8) });
await game('party-highfive', { id: 'party', players: 2, max: 70, shotAt: 8, check: r => all(r, 6) });
await game('party-together', { id: 'party', players: 3, max: 70, shotAt: 10, prep: () => { const g = app.goto.bind(app); app.goto = (n, o = {}) => g(n, n === 'party' ? { mode: 'together' } : o); }, check: r => all(r, 4) });
await game('party-mirror', { id: 'party', players: 3, max: 70, shotAt: 12, prep: () => { const g = app.goto.bind(app); app.goto = (n, o = {}) => g(n, n === 'party' ? { mode: 'mirror' } : o); }, check: r => all(r, 3) });
await game('bubbles-2', { id: 'bubbles', players: 2, max: 100, shotAt: 6, check: r => all(r, 10) });
await game('words-2', { id: 'words', players: 2, max: 200, shotAt: 8, check: r => all(r, 5) });
await game('words-ar', { id: 'words', lang: 'ar', max: 200, shotAt: 8, check: r => all(r, 5) });
await game('numbers-1', { id: 'numbers', max: 320, shotAt: 9, check: r => all(r, 6) });
await game('numbers-3', { id: 'numbers', players: 3, max: 320, shotAt: 30, check: r => all(r, 6) });
await game('numbers-ar', { id: 'numbers', lang: 'ar', players: 2, max: 320, shotAt: 22, check: r => all(r, 6) });
await game('calm-1', { id: 'calm', max: 120, shotAt: 30, check: r => { assert(r.ended); assert(r.stars[0] >= 4); } });

console.log('controls: a player who only stands there (tests must be able to fail)');
await game('copy-standing', { id: 'copy', auto: false, max: 400, check: r => { assert(r.ended, 'never stuck: after kind tries the game moves on'); assert(r.stars[0] <= 1, 'standing earns nothing except "hands down": ' + r.stars); } });
await game('dance-standing', { id: 'dance', auto: false, max: 90, check: r => { assert(r.ended); assert.equal(r.stars[0], 0); } });
await game('hskt-standing', { id: 'hskt', auto: false, max: 140, check: r => { assert(r.ended); assert.equal(r.stars[0], 0); } });
await game('numbers-standing', { id: 'numbers', auto: false, max: 400, check: r => { assert(r.ended, 'never stuck'); assert.equal(r.stars[0], 0); } });
await game('run-standing', { id: 'run', auto: false, max: 200, check: r => { assert(r.ended, 'the run always reaches the finish line: no game over'); assert(r.dbg.bumps >= 5, 'a standing runner bumps: ' + r.dbg.bumps); } });

console.log('leaving and coming back');
await game('pause-when-nobody-is-there', { id: 'copy', max: 30, prep: () => { app.simAsCamera = true; }, each: () => { const s = app.scene; if (app.sim.t > 8 && app.sim.t < 13) app.sim.hide(0, true); else app.sim.hide(0, false); return { t: app.sim.t, paused: s.presence.paused }; },
  check: r => { assert(r.log.some(f => f.paused), 'pauses when the player leaves'); assert(!r.log[r.log.length - 1].paused, 'resumes when the player is back'); } });

console.log(`\n${passed} playthroughs passed` + (fails.length ? `, ${fails.length} FAILED: ${fails.join(', ')}` : ''));
process.exit(fails.length ? 1 : 0);
