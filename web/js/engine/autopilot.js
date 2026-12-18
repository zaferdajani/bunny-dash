// The autopilot drives the simulated players: each game says what player i should be doing right now
// (scene.want(i)), and the stick person does it after a human-like reaction time. Used by "watch a demo"
// and by the automated playthroughs. want(i) -> null | {key, move} | {key, loop} | {key, pose, ox, oy} | {key, reach:[x,y]}
const state = [];
export function autopilot(app, dt) {
  const s = app.scene, sim = app.sim; if (!s || !sim) return;
  for (let i = 0; i < sim.n; i++) {
    const st = state[i] || (state[i] = { key: null, at: 0, done: false });
    const w = s.want ? s.want(i) : null;
    const key = w ? (w.key ?? w.move ?? w.loop ?? 'x') : null;
    if (key !== st.key) { st.key = key; st.at = sim.t + (w && w.react != null ? w.react : 0.4 + i * 0.13 + (app.autoSkill != null && i > 0 ? (1 - app.autoSkill) * 1.2 : 0)); st.done = false; if (!w) { sim.stand(i); sim.reach(i, null); } }
    if (!w || sim.t < st.at) continue;
    if (w.reach !== undefined) sim.reach(i, w.reach);
    if (st.done && !(w.repeat && !sim.busy(i))) continue;
    if (w.move) sim.act(i, w.move, w.speed || 1);
    else if (w.loop) sim.loop(i, w.loop, w.speed || 1);
    else if (w.pose) sim.pose(i, w.pose, { ox: w.ox, oy: w.oy });
    st.done = true;
  }
  // the demo presses AGAIN / picks the next game by itself
  if (app.demoTour && s.ended && (s.endT = (s.endT || 0) + dt) > 3) app.goto(app.demoTour());
}
