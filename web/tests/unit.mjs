// Unit tests for the pure logic (no browser): node tests/unit.mjs
// Synthetic people are built from stick poses and pushed through the same path as the real camera.
import assert from 'node:assert/strict';
import { Sim } from '../js/engine/sim.js';
import { Players } from '../js/engine/players.js';
import { Checker } from '../js/core/checker.js';
import { P as STICK, DANCE, CALM, DEMOS, MOVES, track } from '../js/core/rig.js';
import { similarity, toLandmarks, fromLandmarks } from '../js/core/pose.js';
import { RepCounter } from '../js/games/exercise.js';
import { FormCounter, RepMeter, angle } from '../js/core/form.js';
import { handsTouch } from '../js/games/party.js';
import * as Cut from '../js/core/cutrig.js';
import fs from 'node:fs';

let n = 0; const ok = (name, fn) => { fn(); n++; console.log('  ok  ' + name); };
function world(people = 1) {
  const sim = new Sim(people), P = new Players({ players: people }), ev = [];
  sim.onFrame(f => { P.frame(f); for (let i = 0; i < people; i++) for (const e of P.p[i].events) ev.push({ i, t: sim.t, ...e }); });
  const run = (sec, each) => { for (let k = 0; k < Math.round(sec * 30); k++) { sim.step(1 / 30); each && each(); P.endFrame(); } };
  run(3); assert(P.calibrated(0), 'player 1 calibrated after 3 s standing'); ev.length = 0;
  return { sim, P, ev, run };
}
const count = (ev, type, f = () => true) => ev.filter(e => e.type === type && f(e)).length;

console.log('classifier');
ok('standing still for 60 s: no events', () => { const w = world(); w.run(60); assert.equal(w.ev.length, 0); });
ok('3 hops -> 3 jumps', () => { const w = world(); w.sim.act(0, 'jump'); w.run(2.6); w.sim.act(0, 'hops'); w.run(2); assert.equal(count(w.ev, 'jump'), 3); });
ok('marching, waving, clapping, hands up: no jumps, no ducks', () => { const w = world(); for (const m of ['stomp', 'wave', 'clap']) { w.sim.loop(0, m); w.run(6); } w.sim.act(0, 'up'); w.run(4); w.sim.act(0, 'head'); w.run(4); assert.equal(count(w.ev, 'jump'), 0); assert.equal(count(w.ev, 'duck'), 0); });
ok('squat -> duck on, then off', () => { const w = world(); w.sim.act(0, 'duck'); w.run(3.5); assert.equal(count(w.ev, 'duck', e => e.on), 1); assert.equal(count(w.ev, 'duck', e => !e.on), 1); });
ok('a step to the player\'s own LEFT is lane -1, RIGHT is lane +1 (mirror direction)', () => {
  const w = world(); w.sim.pose(0, 'STAND', { ox: -1.7 }); w.run(2); assert.deepEqual(w.ev.filter(e => e.type === 'lane').map(e => e.lane), [-1]);
  // -1.7 in mirror space = screen-left = the raw camera x got LARGER
  assert(w.P.p[0].x > 0.5, 'raw x increases when stepping to own left');
  w.ev.length = 0; w.sim.pose(0, 'STAND', { ox: 1.7 }); w.run(2); assert.equal(w.ev.filter(e => e.type === 'lane').pop().lane, 1);
});
ok('bending to touch toes does not lose the player', () => { const w = world(); w.sim.act(0, 'toes'); let lost = 0; w.run(3, () => { if (!w.P.seen(0)) lost++; }); assert.equal(lost, 0); });

console.log('four players');
ok('four people are four players, left to right in the mirror view, and stay themselves', () => {
  const w = world(4); for (let i = 0; i < 4; i++) assert(w.P.seen(i), 'player ' + (i + 1));
  const xs = w.P.p.map(p => p.x); for (let i = 0; i < 3; i++) assert(xs[i] > xs[i + 1], 'slot ' + i + ' is screen-left of slot ' + (i + 1));
  w.sim.act(2, 'jump'); w.run(2.6); const who = new Set(w.ev.filter(e => e.type === 'jump').map(e => e.i)); assert.deepEqual([...who], [2]);
  w.sim.hide(1, true); w.run(2); assert(!w.P.seen(1) && w.P.seen(0) && w.P.seen(2) && w.P.seen(3), 'only player 2 left'); w.sim.hide(1, false); w.run(1); assert(w.P.seen(1), 'player 2 came back to their own slot');
});
ok('one-player mode: a grown-up walking in does not take over', () => {
  const sim = new Sim(2), P = new Players({ players: 1 }); sim.onFrame(f => P.frame(f)); sim.hide(1, true);
  for (let k = 0; k < 90; k++) { sim.step(1 / 30); P.endFrame(); } const x0 = P.p[0].x;
  sim.hide(1, false); sim.who[1].torso = 0.2;      // a bigger person appears beside the child
  for (let k = 0; k < 90; k++) { sim.step(1 / 30); P.endFrame(); } assert(Math.abs(P.p[0].x - x0) < 0.05);
});

console.log('move checker');
ok('every teaching move is detected from its own demonstration, and never while just standing', () => {
  for (const id of Object.keys(MOVES)) {
    const m = MOVES[id], demo = { oneup: 'oneup', stomp: 'stomp', clap: 'clap', duck: 'duck' }[m.check] || m.check;
    for (const doIt of [true, false]) {
      const w = world(); const chk = w.P.p[0].chk; chk.start({ id: m.check, reps: m.reps || 0, holdMs: 500 }, w.P.t);
      if (doIt) { if (m.reps) w.sim.loop(0, demo); else if (m.check === 'down') w.sim.stand(0); else w.sim.act(0, demo); }
      else if (m.check === 'down') w.sim.pose(0, 'UP');
      let done = false; w.run(4.5, () => { const pl = w.P.p[0]; if (chk.update(pl.lm, w.P.t, pl.events, pl.cls).done) done = true; });
      assert.equal(done, doIt, `${id} ${doIt ? 'done' : 'must not count when not done'}`);
    }
  }
});

console.log('pose matching');
ok('standing still stays under the 0.72 line for every dance and calm shape; the shape itself scores high', () => {
  for (const [name] of [...DANCE, ...CALM]) { if (name === 'STAND') continue; const s = similarity(STICK.STAND, STICK[name]); assert(s < 0.72, name + ' standing ' + s.toFixed(2)); assert(similarity(STICK[name], STICK[name]) > 0.99); }
});
ok('landmarks -> pose -> landmarks round trip', () => { const lm = toLandmarks(STICK.DISCO, { cx: 0.4, torso: 0.13 }); const p = fromLandmarks(lm, 16 / 9, 0.13); for (const j of [13, 15, 14, 16, 25, 27]) { assert(Math.abs(p.pose[j][0] - STICK.DISCO[j][0]) < 1e-6 && Math.abs(p.pose[j][1] - STICK.DISCO[j][1]) < 1e-6); } });

console.log('exercise + together');
ok('rep counters: 5 jumping jacks = 5, arm waves do not count as jacks', () => {
  const w = world(); const c = new RepCounter('jacks'); w.sim.loop(0, 'jacks'); w.run(5.6, () => c.update(w.P.p[0].lm, w.P.rulerOf(0), w.P.p[0].events)); assert(c.count >= 4 && c.count <= 6, 'jacks ' + c.count);
  const w2 = world(); const c2 = new RepCounter('jacks'); w2.sim.loop(0, 'arms'); w2.run(6, () => c2.update(w2.P.p[0].lm, w2.P.rulerOf(0), w2.P.p[0].events)); assert.equal(c2.count, 0);
});
ok('high five: raised hands meeting count; a T-pose touch at shoulder height does not', () => {
  const a = t => toLandmarks(t.p, { cx: t.cx, torso: 0.14 });
  const up = handsTouch(a({ p: STICK.HIFIVE_A, cx: 0.62 }), a({ p: STICK.HIFIVE_B, cx: 0.62 - 1.72 * 0.14 / (16 / 9) }), 16 / 9, 0.14);
  assert(up < 0.45, 'raised hands touching ' + up);
  const tp = handsTouch(a({ p: STICK.TPOSE, cx: 0.7 }), a({ p: STICK.TPOSE, cx: 0.7 - 2.8 * 0.14 / (16 / 9) }), 16 / 9, 0.14);
  assert(tp > 0.45, 'T-pose hands must not count');
});

console.log('form meter');
const formRun = (id, demo, sec, sens) => { const w = world(), c = new FormCounter(id, sens), lv = []; if (demo) w.sim.loop(0, demo); w.run(sec, () => { c.update(w.P.p[0].lm, w.P.rulerOf(0), w.P.aspect, w.P.t); lv.push(c.level); }); return { c, top: Math.max(...lv) }; };
ok('measured moves: each full demo rep is counted once and rated full', () => {
  for (const [id, demo, sec, want] of [['arms', 'arms', 6.9, 4], ['squats', 'squats', 8, null], ['knees', 'highknees', 6.1, 10], ['toes', 'toetouch', 8.5, 4]]) {
    const { c, top } = formRun(id, demo, sec), per = DEMOS[demo][DEMOS[demo].length - 1][0], exp = want ?? Math.floor(sec / per);
    assert(Math.abs(c.count - exp) <= 1, `${id}: counted ${c.count}, expected about ${exp}`);
    assert(c.big >= c.count - 1 && c.count > 0, `${id}: ${c.big} of ${c.count} rated full`);
    assert(top > 0.85, `${id}: the live bar reached ${top.toFixed(2)}`);
  }
});
ok('measured moves: standing still, waving and clapping count nothing; a small move counts but is not rated full', () => {
  for (const id of ['arms', 'squats', 'knees', 'toes']) { assert.equal(formRun(id, null, 20).c.count, 0, id + ' while standing'); assert.equal(formRun(id, 'clap', 8).c.count, 0, id + ' while clapping'); }
  for (const id of ['squats', 'knees', 'toes']) assert.equal(formRun(id, 'wave', 8).c.count, 0, id + ' while waving');
  const march = formRun('knees', 'stomp', 6).c; assert(march.count >= 5 && march.big === 0, `low marching steps: ${march.count} counted, ${march.big} full`);
  assert.equal(formRun('arms', 'jacks', 6).c.count > 3, true, 'jumping-jack arms are arm raises too');
});
ok('rep meter: hysteresis, glitches, range and evenness', () => {
  const run = (f, sec = 10, o = {}) => { const m = new RepMeter({ target: 100, ...o }), reps = []; for (let i = 0; i < sec * 30; i++) { const r = m.push(f(i / 30, i), i * 1000 / 30); if (r) reps.push(r); } return reps; };
  const wave = (amp, per = 2) => t => amp * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / per));
  let r = run(wave(100)); assert.equal(r.length, 5); assert(r.every(x => x.big && x.q > 0.9 && x.even > 0.9));
  r = run(wave(60)); assert.equal(r.length, 5); assert(r.every(x => !x.big && Math.abs(x.q - 0.6) < 0.08), 'a 60% move counts and is rated 60%');
  assert.equal(run(wave(25)).length, 0, 'a tiny wobble is not a rep');
  assert.equal(run((t, i) => (i % 40 === 7 ? 140 : 0) + 3 * Math.sin(i)).length, 0, 'one-frame spikes and jitter are not reps');
  r = run((t) => wave(t < 6 ? 100 : 50)(t), 12); assert(r.length === 6 && r[5].even < 0.7 && r[1].even > 0.9, 'a shorter rep than your others shows in evenness');
  assert.equal(run((t, i) => i % 9 < 2 ? 100 : 0).length, 0, 'a 60 ms flash is too fast to be a person');
});
ok('form: joints out of the picture or hidden are reported, never guessed', () => {
  const w = world(), c = new FormCounter('squats'); w.sim.loop(0, 'squats');
  w.run(6, () => { const lm = w.P.p[0].lm.map((p, i) => i >= 25 ? { ...p, v: 0.1 } : p); c.update(lm, w.P.rulerOf(0), w.P.aspect, w.P.t); });
  assert.equal(c.count, 0); assert.equal(c.problem, 'hidden');
  const c2 = new FormCounter('toes'); w.run(3, () => { const lm = w.P.p[0].lm.map((p, i) => i >= 27 ? { ...p, y: 1.2 } : p); c2.update(lm, w.P.rulerOf(0), w.P.aspect, w.P.t); });
  assert.equal(c2.problem, 'out');
  const lm = { 0: { x: 0.5, y: 0.2 }, 1: { x: 0.5, y: 0.5 }, 2: { x: 0.5 + 0.3 / (16 / 9), y: 0.5 } }; assert(Math.abs(angle(lm, 0, 1, 2) - 90) < 0.01, 'angles use true picture proportions');
});

console.log('characters');
ok('shoulders and elbows stay inside what real joints can do', () => {
  for (let up = -180; up <= 180; up += 7) for (let low = -180; low <= 180; low += 9) for (const side of ['L', 'R']) {
    const sd = side === 'L' ? 1 : -1, [a, b] = Cut.armLimits(side, up * sd, low * sd), lift = a * sd, fold = b * sd * (lift >= 0 ? 1 : -1);
    assert(lift <= 155 && lift >= -45, `shoulder ${up} -> ${lift}`);
    assert(fold <= 150, `elbow folds too far: ${fold}`);
    if (lift > 130) assert(fold >= 0, `raised arm bent backwards: lift ${lift} fold ${fold}`);
    assert(fold >= -110, `forearm too far out: ${fold}`);
  }
  // inside the range nothing is changed: T-pose, goalpost, hands on hips
  for (const [u, l] of [[90, 0], [90, 90], [38, -100], [0, 0], [150, 20]]) { const [a, b] = Cut.armLimits('L', u, l); assert.equal(a, u); assert.equal(b, l); }
  // a blend from "arm up" to "arm across the chest" goes down the outside, never through the head
  const A = { root: {}, angles: { upperArmL: 170 }, scale: {} }, B = { root: {}, angles: { upperArmL: -30 }, scale: {} };
  for (let e = 0; e <= 1; e += 0.1) { const v = Cut.blend(A, B, e).angles.upperArmL; assert(v <= 170.01 && v >= -30.01, 'blend left the range: ' + v); }
  assert.equal(Cut.armAngle('upperArmL', -242), 118); assert.equal(Cut.armAngle('upperArmR', 242), -118);
  // arms keep their drawn length up to shoulder height and never grow by more than PROP.ARM
  assert.equal(Cut.armFactor(0), 1); assert.equal(Cut.armFactor(60), 1); assert(Cut.armFactor(90) < 1.06); assert(Cut.armFactor(180) <= Cut.PROP.ARM);
});
ok('a lifted sleeve is drawn behind the body, a hanging or folded-in arm in front', () => {
  const r = Cut.prepare(JSON.parse(fs.readFileSync(new URL('../assets/characters/me/rig.json', import.meta.url)))); Cut.teach(r);
  const order = (name, part) => { const f = Cut.applyProportions(r, r.poses[name]), l = Cut.drawList(r, f, r.poses[name].drawOrder); return l.indexOf(part) - l.indexOf('torso'); };
  assert(order('hands_up', 'upperArmL') < 0 && order('hands_up', 'upperArmR') < 0, 'raised sleeves must be behind the torso');
  assert(order('hands_up', 'handL') > 0 && order('hands_on_head', 'handL') > 0, 'hands stay in front');
  assert(order('idle', 'upperArmL') > 0, 'hanging arm stays in front');
  assert(order('wave_a', 'upperArmR') < 0 && order('wave_a', 'upperArmL') > 0, 'only the lifted arm moves behind');
});
ok('a live player touching a body part: the character touches the same part (checked against the song\'s real actions)', () => {
  const r = Cut.prepare(JSON.parse(fs.readFileSync(new URL('../assets/characters/me/rig.json', import.meta.url)))); Cut.teach(r);
  const show = (stick, opt) => { const p = Cut.fromJoints(r, STICK[stick], r.poses.idle, Object.assign({ legRef: Math.max(STICK.STAND[27][1], STICK.STAND[28][1]) - (STICK.STAND[23][1] + STICK.STAND[24][1]) / 2 }, opt)), { N } = Cut.fk(r, Cut.applyProportions(r, p)); return { p, N, hand: Cut.pt(N.handL, 0, 10), handR: Cut.pt(N.handR, 0, 10) }; };
  let v = show('HEAD'); assert(v.hand[1] < v.N.head[5] - 55 && Math.abs(v.hand[0]) < 50, 'hands on TOP of the head, not over the face: ' + v.hand.map(Math.round));
  v = show('SHOULD'); assert(Math.hypot(v.hand[0] - v.N.upperArmL[4], v.hand[1] - v.N.upperArmL[5]) < 24, 'hand on its own shoulder, not on the tummy: ' + v.hand.map(Math.round));
  v = show('FACE'); assert(v.hand[1] < v.N.head[5] - 8 && v.hand[1] > v.N.head[5] - 70, 'hands on the face');
  v = show('SQUAT'); assert(v.p.root.y > 8 && v.p.angles.upperLegL > 5, 'the character bends its knees when the player squats');
  v = show('STAND'); assert(Math.abs(v.p.root.y) < 0.5 && Math.abs(v.p.angles.upperLegL) < 12, 'standing stays standing: ' + v.p.root.y + ' ' + v.p.angles.upperLegL);
  // a fully folded elbow must not flip sides whichever way the noise reads it
  const a = Cut.armLimits('L', 35, 178)[1], b = Cut.armLimits('L', 35, -178)[1]; assert.equal(a, 150); assert.equal(b, 150);
  // the taught poses follow the song: knees = bent legs and lower body; toes = lower still; four different face places
  const P = r.poses; assert(P.knees.root.y > 6 && P.toes.root.y > P.knees.root.y + 6, 'knees then toes go down'); assert(P.knees.angles.upperLegL <= 31, 'knees bend forward, not into a split');
  const at = n => { const { N } = Cut.fk(r, Cut.applyProportions(r, P[n])); return Cut.pt(N.handR, 0, 10); };
  const pts = ['eyes', 'ears', 'mouth', 'nose'].map(at); for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) assert(Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]) > 9, 'eyes, ears, mouth and nose are different places');
});
ok('every character loads, shares one skeleton, and its teaching poses reach their targets', () => {
  const dir = new URL('../assets/characters/', import.meta.url); const kinds = fs.readdirSync(dir).filter(k => fs.existsSync(new URL(k + '/rig.json', dir)));
  assert(kinds.length >= 22, 'characters: ' + kinds.length);
  for (const k of kinds) {
    const r = Cut.prepare(JSON.parse(fs.readFileSync(new URL(k + '/rig.json', dir)))); Cut.teach(r);
    for (const p of r.parts) for (const info of (p.variants ? Object.values(p.variants) : [p])) assert(fs.existsSync(new URL(k + '/' + info.png, dir)), k + ' ' + info.png);
    // hands up: a V beside the head, fingertips in its top third and outside it (bones stay close to their real length,
    // so these big-headed characters no longer grow arms long enough to clear the head)
    const fixed = Cut.applyProportions(r, r.poses.hands_up), { N } = Cut.fk(r, fixed); const hand = Cut.pt(N.handL, 0, 20), head = Cut.pt(N.head, 0, -62);
    assert(hand[1] < head[1] && Math.abs(hand[0]) > 40, k + ': hands up must reach the top third of the head, beside it: ' + hand.map(Math.round));
    assert(Math.hypot(N.lowerArmL[4] - N.upperArmL[4], N.lowerArmL[5] - N.upperArmL[5]) <= r.byName.lowerArmL.offset[1] * Cut.PROP.ARM + 0.01, k + ': arm bones stay within the allowed length');
    // hands on head: both palms rest on the head itself (inside its width, above the chin), elbows pointing out
    { const { N: M } = Cut.fk(r, Cut.applyProportions(r, r.poses.hands_on_head)), h = Cut.pt(M.handL, 0, 10), inf = r.byName.head.variants ? r.byName.head.variants.front : r.byName.head;
      assert(Math.abs(h[0]) < inf.size[0] / (2 * (r.pngScale || 2)) && h[1] < M.head[5] - 30, k + ': hand on head ' + h.map(Math.round));
      assert(M.lowerArmL[4] < M.upperArmL[4] - 10, k + ': elbow should point out'); }
    // round trip: authored pose -> joints -> pose keeps the arm angles
    const j = Cut.toJoints(r, r.poses.disco_a).j, back = Cut.fromJoints(r, j, r.poses.idle);
    assert(Math.abs(back.angles.upperArmL - r.poses.disco_a.angles.upperArmL) < 0.5, k + ' round trip');
  }
});
console.log(`\n${n} unit tests passed`);
