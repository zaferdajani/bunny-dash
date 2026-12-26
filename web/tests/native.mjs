// The app path, without a phone: the packed game (ios/webroot) is served as it is inside the app, and a stand-in for
// the phone's own camera hands over body points the way the app does (window.__bdPose). Checks that nothing is missing
// from the packed game and that the scan and a game run on those points.
//   node tests/serve.mjs 8124 ../ios/webroot &   then   node tests/native.mjs
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const URL0 = process.env.BD_URL || 'http://localhost:8124/index.html?app=ios';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--mute-audio', '--window-size=1280,720'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
const errors = [], missing = [], posts = [];
page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', r => { if (r.status() >= 400) missing.push(r.url()); });
await page.exposeFunction('__post', m => { posts.push(m.t); });
await page.evaluateOnNewDocument(() => {
  window.__bdManual = true; window.BDNative = { camera: true, platform: 'ios' };
  window.webkit = { messageHandlers: { bd: { postMessage: m => { window.__post(m);
    if (m.t === 'camStart') setTimeout(() => window.__bdCamReady(true, { w: 1280, h: 720, how: 'app camera: test', model: 'apple-vision' }), 50); } } } };
});
await page.goto(URL0, { waitUntil: 'networkidle0' });
await page.waitForFunction('window.app && window.__bdStep');
const step = s => page.evaluate(x => window.__bdStep(x, 1 / 30), s);
await step(0.3);
await page.evaluate(() => window.__bdPress('start')); await step(0.3);
await page.evaluate(() => window.__bdPress('start')); await step(0.2);
await new Promise(r => setTimeout(r, 300)); await step(0.2);
let st = await page.evaluate(() => ({ scene: app.sceneName, source: app.source, native: !!(app.tracker && app.tracker.native), on: app.tracker && app.tracker.on }));
assert.deepEqual(st, { scene: 'scan', source: 'tracker', native: true, on: true }, 'camera start goes through the app: ' + JSON.stringify(st));
// a simulated child, sent the way the app sends it
await page.evaluate(async () => {
  const { Sim } = await import('./js/engine/sim.js'); const { packFrame } = await import('./js/engine/tracker.js');
  const sim = new Sim(1); window.__sim = sim; sim.onFrame(f => { const m = packFrame(f); window.__bdPose({ a: m.a, ms: 9, P: m.P }); });
  window.__go = sec => { let n = Math.round(sec * 30); while (n-- > 0) { sim.step(1 / 30); window.__bdStep(1 / 30, 1 / 30); } return app.lastError || null; };
});
let err = await page.evaluate(() => window.__go(1.5));
st = await page.evaluate(() => ({ people: app.lastFrame ? app.lastFrame.people.length : 0, fps: app.tracker.fps() > 0, model: app.tracker.model, live: app.players.live() }));
assert(!err, err); assert.equal(st.people, 1); assert.equal(st.model, 'apple-vision'); assert(st.live, 'players see the body');
// the aiming picture is asked for while the scan screen shows it
assert(posts.includes('camBox'), 'scan tells the app where its live camera box is'); assert(posts.includes('autoZoom'), 'scan turns on auto framing');
await page.evaluate(() => { app.goto('hub'); }); err = await page.evaluate(() => window.__go(1)); assert(!err, err);
st = await page.evaluate(() => ({ scene: app.sceneName, players: app.players.n }));
await page.evaluate(() => app.stopCamera());
assert(posts.includes('camStop'), 'stopping tells the app to close the camera');
const real = errors.filter(e => !/favicon|peerjs|ERR_/.test(e));
assert.equal(real.filter(e => !/404/.test(e)).length, 0, 'console errors: ' + real.join(' | '));
assert.equal(missing.filter(u => !/favicon|sw\.js|music\/theme/.test(u)).length, 0, 'missing files in the packed game: ' + missing.join(' '));
console.log('ok  native path: scan + game on app body points; packed game complete', JSON.stringify(st));
await browser.close();
