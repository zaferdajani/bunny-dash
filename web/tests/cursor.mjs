// Hand cursor and native frame timing, without a browser.
import assert from 'node:assert/strict';
globalThis.performance = globalThis.performance || { now: () => Date.now() };
const { HandCursor } = await import('../js/engine/handcursor.js');
// a standing person facing the camera: shoulders at y .35, hips .6; image x .5 is the middle
function person(hand) {   // hand: [x,y] in image units for the person's right wrist (index 16), or null
  const lm = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
  const set = (i, x, y) => { lm[i] = { x, y, v: 0.95 }; };
  set(0, .5, .22); set(11, .56, .35); set(12, .44, .35); set(23, .54, .6); set(24, .46, .6);
  set(15, .58, .62); set(16, .42, .62); set(19, .58, .64); set(20, .42, .64);
  if (hand) { set(16, hand[0], hand[1]); set(20, hand[0] - 0.005, hand[1] - 0.02); }
  return lm;
}
const presses = [];
const app = { source: 'tracker', sceneName: 'hub', overlay: null, players: { p: [{ lm: null, seenAt: -1e9 }], t: 0 },
  stage: { prevButtons: [], remotePress: presses }, lastFrame: null };
const cur = new HandCursor(app);
const run = (sec, hand, buttons) => { app.stage.prevButtons = buttons; for (let i = 0; i < sec * 60; i++) { app.lastFrame = { aspect: 16 / 9, people: [person(hand)] }; cur.update(1 / 60); } };
// hands down: no cursor
run(1, null, []); assert.equal(cur.on, false, 'no cursor with hands down');
// right hand raised to the person's right (image left, x .38) at shoulder height: cursor goes to the screen's right half
run(0.6, [.38, .33], []);
assert(cur.on && cur.x > 700, 'mirror view: your right hand moves the cursor to screen right, x=' + Math.round(cur.x));
const bx = cur.x - 60, by = cur.y - 40;
// hold over a button: pressed after about a second, once
run(1.4, [.38, .33], [{ id: 'g_run', x: bx, y: by, w: 120, h: 80 }]);
assert.deepEqual(presses, ['g_run'], 'dwell presses the button once: ' + presses);
// the gear and in-game "back" are never pressed by the cursor
presses.length = 0;
run(2, [.38, .33], [{ id: 'gear', x: bx, y: by, w: 120, h: 80, hold: 1 }]); assert.equal(presses.length, 0, 'gear ignored');
app.sceneName = 'run'; run(2, [.38, .33], [{ id: 'back', x: bx, y: by, w: 120, h: 80 }]); assert.equal(presses.length, 0, 'in-game back ignored');
run(2, [.38, .33], [{ id: 'again', x: bx, y: by, w: 120, h: 80 }]); assert.deepEqual(presses, ['again'], 'end-of-game button works');
console.log('ok  hand cursor: follows the raised hand (mirror view), presses after a hold, skips gear and in-game back');

// native timing: frames arrive late and bunched, but carry the camera time -> even spacing
const { NativeTracker } = await import('../js/engine/tracker.js');
let clock = 1000; globalThis.performance.now = () => clock;
globalThis.window = globalThis.window || {}; const tr = new NativeTracker(); tr.on = true; tr.openCamera().catch(() => {}); const ts = []; tr.onFrame(f => ts.push(f.ts));
const P = [Array(99).fill(5000)];
for (let k = 0; k < 30; k++) {           // camera shoots every 33.3 ms; the page gets them in bunches of 3 every 100 ms, 40-70 ms late
  if (k % 3 === 2) { clock = 5000 + k * 33.3 + 40 + (k % 2) * 30; window.__bdPose([k - 2, k - 1, k].map(j => ({ a: 1.7778, ms: 9, t: 90000 + j * 33.3, P }))); }
}
const gaps = ts.slice(1).map((x, i) => x - ts[i]);
assert(gaps.every(g => Math.abs(g - 33.3) < 3), 'even spacing kept: ' + gaps.map(g => g.toFixed(1)).join(' '));
console.log('ok  native timing: bunched, late frames keep the camera\'s even 33 ms spacing');

// two people: the pointer stays with the first who raised a hand; the second only gets a hint
{
  const { HandCursor } = await import('../js/engine/handcursor.js');
  const mk = (dx, hand) => { const lm = person(hand); for (const p of lm) p.x += dx; return lm; };
  const app2 = { source: 'tracker', sceneName: 'hub', overlay: null, players: { p: [{ lm: null, seenAt: -1e9 }], t: 0 }, stage: { prevButtons: [], remotePress: [] }, lastFrame: null };
  const c = new HandCursor(app2);
  const go = (sec, a, b) => { for (let i = 0; i < sec * 60; i++) { app2.lastFrame = { aspect: 16 / 9, people: [mk(-0.25, a), mk(0.25, b)] }; c.update(1 / 60); } };
  go(2.5, null, null); assert.equal(c.stable, 2, 'two people counted'); assert(c.hint() && /raise/i.test(c.hint()), 'hint: raise a hand');
  go(1, [.38, .33], null); const owner = c.ownerX; assert(owner != null && owner < 0.4, 'left person takes the pointer');
  const x1 = c.x;
  go(1, [.38, .30], [.38, .30]);   // the other person waves too
  assert(Math.abs(c.ownerX - owner) < 0.05, 'pointer stays with the first person'); assert(c.others && /hand down/i.test(c.hint()), 'second person is told how it passes');
  go(3.5, null, [.38, .30]);       // owner lowers the hand: after 2.5 s the second person can take it
  assert(c.ownerX != null && c.ownerX > 0.6, 'pointer passes to the second person');
  console.log('ok  two people: one owns the pointer, the other gets a hint, it passes when the first lowers the hand');
}
