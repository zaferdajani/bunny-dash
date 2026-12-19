// Cut-out character rig maths (no drawing). Port of love/systems/cutrig.lua + proportions.lua.
// y DOWN, angles in degrees clockwise-positive and LOCAL to the parent, own-scale not inherited but it moves children.
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;

export function prepare(r) {
  r.byName = {}; r.order = [];
  for (const p of r.parts) r.byName[p.name] = p;
  const seen = {};
  const visit = n => { if (seen[n] || n === 'root') return; const p = r.byName[n]; visit(p.parent); seen[n] = true; r.order.push(n); };
  for (const p of r.parts) visit(p.name);
  return r;
}

const E = {
  linear: t => t, inOutSine: t => 0.5 - 0.5 * Math.cos(Math.PI * t), outQuad: t => 1 - (1 - t) ** 2, inQuad: t => t * t,
  inOutCubic: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: t => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
};
export const ease = (name, t) => (E[name] || E.linear)(clamp(t, 0, 1));

// Arm angles are kept in the range the joint really travels, so a blend between two poses swings the arm down and round
// the outside (the way a shoulder moves) and never the short way across the chest or through the head.
// Left upper arm: 0 hanging, +90 out to the side, +180 overhead. Right is the mirror (negative).
const ARMS = { upperArmL: 1, upperArmR: -1, lowerArmL: 0, lowerArmR: 0 };
const wrap = a => { while (a > 180) a -= 360; while (a <= -180) a += 360; return a; };
export function armAngle(part, a) { const sd = ARMS[part]; a = wrap(a || 0); if (sd && a * sd < -100) a += 360 * sd; return a; }

// blend two poses; e = eased progress. Art choices (variants, hide, draw order, offsets) switch at e = 0.5.
export function blend(a, b, e) {
  const o = { root: {}, angles: {}, scale: {} };
  for (const k of ['x', 'y', 'rot', 'sx', 'sy']) { const d = (k === 'sx' || k === 'sy') ? 1 : 0; o.root[k] = lerp(a.root[k] ?? d, b.root[k] ?? d, e); }
  for (const k in a.angles) o.angles[k] = k in ARMS ? lerp(armAngle(k, a.angles[k]), armAngle(k, b.angles[k] ?? a.angles[k]), e) : lerp(a.angles[k], b.angles[k] ?? a.angles[k], e);
  for (const k in b.angles) if (o.angles[k] === undefined) o.angles[k] = b.angles[k];
  const sc = (p, k) => (p.scale && p.scale[k]) || [1, 1];
  for (const k of new Set([...Object.keys(a.scale || {}), ...Object.keys(b.scale || {})])) { const s1 = sc(a, k), s2 = sc(b, k); o.scale[k] = [lerp(s1[0], s2[0], e), lerp(s1[1], s2[1], e)]; }
  const src = e < 0.5 ? a : b;
  // copies, never shared: a pose edited later must not change the pose it was made from
  const copyT = t => { const c = Array.isArray(t) ? [] : {}; for (const k in (t || {})) c[k] = Array.isArray(t[k]) ? [...t[k]] : t[k]; return c; };
  o.variants = copyT(src.variants); o.hide = [...(src.hide || [])]; o.drawOrder = src.drawOrder || 'default'; o.offsets = copyT(src.offsets);
  return o;
}
export const copy = p => blend(p, p, 0);

// affine matrix [a, b, c, d, tx, ty]: x' = a x + c y + tx ; y' = b x + d y + ty  (same layout as canvas transforms)
export const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
export const T = (x, y) => [1, 0, 0, 1, x, y];
export const R = d => { const r = rad(d), c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, 0, 0]; };
export const S = (x, y) => [x, 0, 0, y, 0, 0];
export const pt = (m, px, py) => [m[0] * px + m[2] * py + m[4], m[1] * px + m[3] * py + m[5]];

// world matrices (origin at (x, y), u = pixels per rig unit); returns N (no own scale) and W (with own scale) per part
export function fk(rig, pose, x = 0, y = 0, u = 1) {
  const root = mul(mul(T(x + pose.root.x * u, y + pose.root.y * u), R(pose.root.rot || 0)), S(pose.root.sx ?? 1, pose.root.sy ?? 1));
  const N = { root }, W = {}, own = { root: [1, 1] };
  for (const n of rig.order) {
    const p = rig.byName[n];
    const off = (pose.offsets && pose.offsets[n]) || p.offset;
    const ps = own[p.parent];
    N[n] = mul(mul(N[p.parent], T(off[0] * ps[0] * u, off[1] * ps[1] * u)), R(pose.angles[n] || 0));
    const s = (pose.scale && pose.scale[n]) || [1, 1];
    own[n] = s;
    W[n] = mul(N[n], S(s[0], s[1]));
  }
  return { N, W };
}

// ---------- pack pose <-> pose-space joints ----------
export const MAP = { 11: 'upperArmL', 13: 'lowerArmL', 15: 'handL', 12: 'upperArmR', 14: 'lowerArmR', 16: 'handR',
  23: 'upperLegL', 25: 'lowerLegL', 27: 'footL', 24: 'upperLegR', 26: 'lowerLegR', 28: 'footR' };

export function bodyUnit(rig) {
  if (rig._bu) return rig._bu;
  const { N } = fk(rig, rig.poses.idle);
  const sh = [(N.upperArmL[4] + N.upperArmR[4]) / 2, (N.upperArmL[5] + N.upperArmR[5]) / 2];
  const hp = [(N.upperLegL[4] + N.upperLegR[4]) / 2, (N.upperLegL[5] + N.upperLegR[5]) / 2];
  return (rig._bu = Math.hypot(sh[0] - hp[0], sh[1] - hp[1]));
}

export function toJoints(rig, pose) {
  const { N } = fk(rig, pose), bu = bodyUnit(rig);
  const hx = (N.upperLegL[4] + N.upperLegR[4]) / 2, hy = (N.upperLegL[5] + N.upperLegR[5]) / 2;
  const j = {};
  for (const k in MAP) j[k] = [(N[MAP[k]][4] - hx) / bu, (N[MAP[k]][5] - hy) / bu];
  const nose = pt(N.head, 0, -30);
  j[0] = [(nose[0] - hx) / bu, (nose[1] - hy) / bu];
  return { j, ox: (pose.root.x || 0) / bu, oy: (pose.root.y || 0) / bu };
}

const ang = (dx, dy) => deg(Math.atan2(-dx, dy));            // 0 = hanging straight down
// live joints -> a pack pose (the player's body drives the character)
export function fromJoints(rig, j, base, opt = {}) {
  const p = copy(base || rig.poses.idle), bu = bodyUnit(rig);
  const midp = (a, b) => [(j[a][0] + j[b][0]) / 2, (j[a][1] + j[b][1]) / 2];
  const sh = midp(11, 12), hp = midp(23, 24);
  const torso = clamp(deg(Math.atan2(sh[0] - hp[0], -(sh[1] - hp[1]))), -35, 35);   // 0 = upright
  p.angles.torso = torso;
  const limb = (a, b, c, up, low, parentWorld) => {
    const w1 = ang(j[b][0] - j[a][0], j[b][1] - j[a][1]), w2 = ang(j[c][0] - j[b][0], j[c][1] - j[b][1]);
    p.angles[up] = wrap(w1 - parentWorld); p.angles[low] = wrap(w2 - w1);
    return w2;
  };
  limb(11, 13, 15, 'upperArmL', 'lowerArmL', torso);
  limb(12, 14, 16, 'upperArmR', 'lowerArmR', torso);
  const wl = limb(23, 25, 27, 'upperLegL', 'lowerLegL', 0), wr = limb(24, 26, 28, 'upperLegR', 'lowerLegR', 0);
  p.angles.footL = wrap(-wl); p.angles.footR = wrap(-wr);                 // feet stay flat
  p.angles.handL = 0; p.angles.handR = 0;
  p.angles.head = clamp(deg(Math.atan2(j[12][1] - j[11][1], j[12][0] - j[11][0])) * 0.6 - torso * 0.3, -15, 15);
  const h = Math.hypot(sh[0] - hp[0], sh[1] - hp[1]);
  p.root.x = (opt.ox || 0) * bu; p.root.y = (opt.oy || 0) * bu;
  // bending forward: seen from the front the trunk gets shorter (it is not the whole body sinking)
  if (h < 0.97) { p.scale = p.scale || {}; p.scale.torso = [1, clamp(h, 0.62, 1)]; }
  // bending the knees: the hips come closer to the standing foot than when the player stands tall (opt.legRef)
  const legNow = Math.max(j[27][1], j[28][1]) - hp[1];
  if (opt.legRef && legNow > 0.2) {
    const drop = clamp(1 - legNow / opt.legRef, 0, 0.7) * (Math.abs(rig.byName.lowerLegL.offset[1]) + Math.abs(rig.byName.footL.offset[1])) * PROP.LEG;
    if (drop > 4) { const oy = p.root.y; squat(rig, p, drop); p.root.y += Math.min(0, oy); }   // the hips' own drop is already in the bend
  }
  // in the air: knees tuck up and toes point down (a child's legs hang nearly straight in a real hop; this is the cartoon's part)
  if ((opt.oy || 0) < -0.1 && !(p.scale && p.scale.upperLegL)) {
    const tk = smooth((-opt.oy - 0.1) / 0.45), oy = p.root.y; squat(rig, p, 12 * tk); p.root.y = oy;
    p.angles.footL = (p.angles.footL || 0) - 14 * tk; p.angles.footR = (p.angles.footR || 0) + 14 * tk;
  }
  p.root.sx = opt.back ? -1 : 1;
  p.variants = {};
  const up = Math.min(j[15][1], j[16][1]) < sh[1];
  if (j[15][1] < sh[1]) p.variants.handL = 'open';
  if (j[16][1] < sh[1]) p.variants.handR = 'open';
  p.drawOrder = up ? 'armsFront' : 'default';
  if (Math.max(j[15][1], j[16][1]) > hp[1] + 0.2 && h < 0.85) p.drawOrder = 'armsFront';
  // arms crossing the body (hug, clap) must show in front
  if (j[15][0] > -0.15 || j[16][0] < 0.15) p.drawOrder = 'armsFront';
  p.hide = [];
  if (opt.back) { Object.assign(p.variants, { head: 'back', torso: 'back', earL: 'back', earR: 'back' }); p.hide = ['eyes', 'mouth']; p.drawOrder = 'back'; }
  if (opt.eyes) p.variants.eyes = opt.eyes;
  p.variants.mouth = opt.mouth || 'smile';
  headHands(rig, p, j);
  return p;
}

// A child's hand on their own head, eyes, ears, mouth or nose must land on the SAME place of the character's head. Copying
// arm angles cannot do that (these heads are far bigger than a real one), so a hand near the face is placed by where
// it is relative to the nose, scaled up to the character's head, and the arm is solved to reach it.
const HEAD_NEAR = 0.95, HEAD_SURE = 0.55, HEAD_K = 118;          // torso lengths, and rig units per torso length of the face
function headHands(rig, p, j) {
  if (!j[0] || p.root.sx === -1) return;
  for (const [side, w] of [['L', 15], ['R', 16]]) {
    const vx = j[w][0] - j[0][0], vy = j[w][1] - j[0][1], d = Math.hypot(vx, vy);
    if (d >= HEAD_NEAR || j[w][1] > (j[11][1] + j[12][1]) / 2 + 0.15) continue;
    const k = 1 - smooth((d - HEAD_SURE) / (HEAD_NEAR - HEAD_SURE));
    for (const part of ['upperArm' + side, 'lowerArm' + side]) p.scale[part] = [1, 1 + 0.16 * k];
    const { N } = fk(rig, applyProportions(rig, p)), hand = N['hand' + side], head = pt(N.head, clamp(vx * HEAD_K, -54, 54), clamp(-40 + vy * HEAD_K, -68, 4));
    reach(rig, p, side, lerp(hand[4], head[0], k), lerp(hand[5], head[1], k));
    p.drawOrder = 'armsFront';
  }
}

// ---------- real-body corrections: how shoulders, elbows and wrists really move ----------
// Ranges are the usual clinical ones (degrees), read for a body seen from the front:
//  shoulder  lifts sideways 0-180 in a real body. These characters have a head far wider than their shoulders, so the
//            arm stops at 155 (a "V" beside the head) instead of passing through the skull; across the chest it stops at 45.
//  shoulder girdle  after the first 30 degrees the shoulder blade turns 1 degree for every 2 of the arm, which lifts the
//            shoulder point and brings it in towards the neck (SHOULDER_LIFT / SHOULDER_IN at full height).
//  elbow     a hinge: 0 (straight) to 150 folded, never backwards. From the front a low or level arm can show the forearm on
//            either side because the upper arm rolls (hands on hips, "scarecrow"); a raised arm folds towards the head only.
//  wrist     45 either way in this view.
// Bones keep their length. The one cartoon allowance is a mild lengthening (up to ARM) as the arm goes above the shoulder,
// because a real arm reaches well past the top of a real head and these heads are two and a half times too big.
export const PROP = { ARM: 1.38, ARM_DOWN: 1.0, LEG: 1.15, SHOULDER_LIFT: 10, SHOULDER_IN: 3.5, HEM_LIFT: 2.6, UP_MAX: 155, ACROSS_MAX: 45, ELBOW_MAX: 150, WRIST_MAX: 45,
  LIMITS: { lowerLegL: [-150, 150], lowerLegR: [-150, 150] } };
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// arm length follows how high the arm is: as drawn up to 75 degrees, ARM from 145 degrees up, smooth in between
export function armFactor(a) { return PROP.ARM_DOWN + (PROP.ARM - PROP.ARM_DOWN) * smooth((Math.min(Math.abs(a || 0), PROP.UP_MAX) - 75) / 70); }
// how far the forearm may show on the OUTER side of the upper arm, by how high the arm is lifted
const outerFold = el => el <= 45 ? 110 : el <= 90 ? lerp(110, 95, (el - 45) / 45) : el <= 130 ? lerp(95, 0, (el - 90) / 40) : 0;
// one arm's angles brought inside what the joints can do; returns [upper, lower] (same sign convention as the pose)
export function armLimits(side, upper, lower) {
  const sd = side === 'L' ? 1 : -1, up = clamp(armAngle('upperArm' + side, upper) * sd, -PROP.ACROSS_MAX, PROP.UP_MAX);   // + = lifted outwards
  // A fully folded arm reads as +179 or -179 depending on noise, and both are the same pose: take the allowed end that
  // is nearest going round the circle, so a hand on the shoulder never flips to a hand on the tummy.
  let fold = wrap(lower || 0) * sd * (up >= 0 ? 1 : -1); const out = outerFold(Math.abs(up));                                // + = folding in
  if (fold > PROP.ELBOW_MAX) fold = (fold - PROP.ELBOW_MAX) <= (360 - out - fold) ? PROP.ELBOW_MAX : -out;
  else if (fold < -out) fold = (-out - fold) <= (fold + 360 - PROP.ELBOW_MAX) ? -out : PROP.ELBOW_MAX;
  return [up * sd, fold * sd * (up >= 0 ? 1 : -1)];
}

// lengths, joint ranges and the shoulder girdle; returns a NEW pose (the input is never changed)
export function applyProportions(rig, pose) {
  const p = copy(pose);
  for (const part of ['upperLegL', 'lowerLegL', 'upperLegR', 'lowerLegR']) { const s = (pose.scale && pose.scale[part]) || [1, 1]; p.scale[part] = [s[0], s[1] * PROP.LEG]; }
  for (const part in PROP.LIMITS) if (p.angles[part] != null) p.angles[part] = clamp(p.angles[part], PROP.LIMITS[part][0], PROP.LIMITS[part][1]);
  let hem = 0;
  for (const side of ['L', 'R']) {
    const up = 'upperArm' + side, low = 'lowerArm' + side, hand = 'hand' + side;
    const [a, b] = armLimits(side, pose.angles[up], pose.angles[low]); p.angles[up] = a; p.angles[low] = b;
    if (p.angles[hand] != null) p.angles[hand] = clamp(wrap(p.angles[hand]), -PROP.WRIST_MAX, PROP.WRIST_MAX);
    // a longer arm is also a little thicker, so it keeps the build of an arm
    const f = armFactor(a), wide = 1 + (f - 1) * 0.5;
    for (const part of [up, low]) { const s = (pose.scale && pose.scale[part]) || [1, 1]; p.scale[part] = [s[0] * wide, s[1] * f]; }
    const girdle = clamp((Math.abs(a) - 30) / 150, 0, 1); hem = Math.max(hem, girdle);
    if (girdle > 0 && rig.byName[up]) { const off = (pose.offsets && pose.offsets[up]) || rig.byName[up].offset; p.offsets[up] = [off[0] + (side === 'L' ? 1 : -1) * girdle * PROP.SHOULDER_IN, off[1] - girdle * PROP.SHOULDER_LIFT]; }
  }
  // raised arms pull the shirt up: the whole top rides up a little over the hips and the chest lengthens slightly
  if (hem > 0 && rig.byName.torso) { const off = (pose.offsets && pose.offsets.torso) || rig.byName.torso.offset, s = p.scale.torso || [1, 1]; p.offsets.torso = [off[0], off[1] - hem * PROP.HEM_LIFT]; p.scale.torso = [s[0], s[1] * (1 + hem * 0.035)]; }
  return p;
}
// Which parts are drawn in which order. An arm hangs from the shoulder blade at the BACK of the body, so once the upper
// arm lifts away from the side its sleeve is drawn behind the torso and head: it comes out from behind the shoulder and
// never lies across the chest. A hanging arm, or one folded across the body (clap, hug), stays in front. Forearms and
// hands keep their place, so a hand can still rest on the head, face or tummy.
export const SLEEVE_BEHIND = 28;
export function drawList(rig, fixed, name) {
  const list = rig.drawOrders[name || 'default'] || rig.drawOrders.default;
  if (name === 'back' || name === 'side') return list;
  const behind = [['L', 1], ['R', -1]].filter(([s, sd]) => (fixed.angles['upperArm' + s] || 0) * sd > SLEEVE_BEHIND).map(([s]) => 'upperArm' + s);
  if (!behind.length) return list;
  const out = list.filter(n => !behind.includes(n)), at = out.indexOf('torso');
  if (at < 0) return list;
  out.splice(at, 0, ...behind); return out;
}

const rotOf = m => deg(Math.atan2(m[1], m[0]));

// place one hand at a target point (rig space), elbow bending outward; changes pose in place
export function reach(rig, pose, side, tx, ty) {
  for (let it = 0; it < 8; it++) {
    const q = applyProportions(rig, pose), { N } = fk(rig, q);
    const up = 'upperArm' + side, low = 'lowerArm' + side;
    const sx = N[up][4], sy = N[up][5];
    const L1 = Math.abs(rig.byName[low].offset[1]) * q.scale[up][1], L2 = Math.abs(rig.byName['hand' + side].offset[1]) * q.scale[low][1];
    const dx = tx - sx, dy = ty - sy;
    const d = clamp(Math.hypot(dx, dy), Math.sqrt(L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(rad(180 - PROP.ELBOW_MAX))), L1 + L2 - 0.01);
    const phi = Math.atan2(dy, dx);
    const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    let best = null;
    for (const sgn of [1, -1]) {
      const ex = sx + L1 * Math.cos(phi + sgn * a), ey = sy + L1 * Math.sin(phi + sgn * a);
      const out = side === 'L' ? -ex : ex;                               // elbow away from the body's midline
      if (!best || out > best.out) best = { ex, ey, out };
    }
    const hx = sx + d * Math.cos(phi), hy = sy + d * Math.sin(phi);
    const wUp = ang(best.ex - sx, best.ey - sy), wLow = ang(hx - best.ex, hy - best.ey);
    pose.angles[up] = armAngle(up, wUp - rotOf(N.torso));
    pose.angles[low] = wrap(wLow - wUp);
  }
  return pose;
}

// Where the hands go for each body part, checked against children's versions of "Head, Shoulders, Knees and Toes"
// (Super Simple Songs' follow-along and others): hands on TOP of the head with the elbows out; hands on the knees with
// the knees bent; hands on the feet in a deep bend; and a different place for eyes, ears, mouth and nose.
const TOUCH = {
  hands_on_head: N => [pt(N.head, -34, -66), pt(N.head, 34, -66)],
  shoulders: N => [[N.upperArmL[4] - 4, N.upperArmL[5] - 16], [N.upperArmR[4] + 4, N.upperArmR[5] - 16]],
  knees: N => [[N.lowerLegL[4] - 2, N.lowerLegL[5] - 15], [N.lowerLegR[4] + 2, N.lowerLegR[5] - 15]],       // wrists just above, so the hands cover the knees
  toes: N => [[N.footL[4] - 4, N.footL[5] - 11], [N.footR[4] + 4, N.footR[5] - 11]],
  face: N => [pt(N.head, -42, -38), pt(N.head, 42, -38)],
  eyes: N => [pt(N.head, -31, -42), pt(N.head, 31, -42)],
  ears: N => [pt(N.head, -52, -44), pt(N.head, 52, -44)],
  mouth: N => [pt(N.head, -22, -14), pt(N.head, 22, -14)],
  nose: N => [null, pt(N.head, 12, -26)],
};
// how far the body comes down (rig units) and how much the trunk folds forward (seen from the front it looks shorter)
const BEND = { knees: { drop: 10, fold: 0.92, max: 16 }, toes: { drop: 22, fold: 0.78, max: 30 } };
const ARM_EXTRA = { hands_on_head: 1.16 };          // the one reach these big heads need a little help with

// bend the knees: the hips come down by `drop` while the feet stay where they were. Knees bend mostly FORWARD, towards
// the camera, so from the front the thighs look shorter and the knees move out only a little (never a sideways split).
const KNEE_OUT = 30;
export function squat(rig, pose, drop) {
  const full1 = Math.abs(rig.byName.lowerLegL.offset[1]) * PROP.LEG, L2 = Math.abs(rig.byName.footL.offset[1]) * PROP.LEG, D = Math.max(L2 * 0.55, full1 + L2 - drop);
  let k = 1, A = 0, B = 0;
  for (; k >= 0.3; k -= 0.02) {
    const L1 = full1 * k; if (L1 + L2 <= D) continue;
    A = deg(Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1))); B = deg(Math.acos(clamp((L2 * L2 + D * D - L1 * L1) / (2 * L2 * D), -1, 1)));
    if (A <= KNEE_OUT) break;
  }
  pose.root.y = full1 + L2 - D; pose.scale = pose.scale || {};
  pose.scale.upperLegL = [1, k]; pose.scale.upperLegR = [1, k];
  Object.assign(pose.angles, { upperLegL: A, lowerLegL: -(A + B), footL: B, upperLegR: -A, lowerLegR: A + B, footR: -B });
  return pose;
}

// rebuild the teaching poses by where the hands must be (run once per rig)
export function teach(rig) {
  if (rig._taught) return rig;
  const poses = rig.poses;
  Object.assign(poses.hands_up.angles, { upperArmL: 155, lowerArmL: 12, upperArmR: -155, lowerArmR: -12 });
  Object.assign(poses.high_five.angles, { upperArmR: -150, lowerArmR: -14 });
  for (const n of ['jump', 'jump_left', 'jump_right']) if (poses[n]) { poses[n].angles.footL = (poses[n].angles.footL || 0) - 22; poses[n].angles.footR = (poses[n].angles.footR || 0) + 22; }   // toes point down at the top of a jump
  // the wave: arm up and out, forearm swinging between nearly straight and folded in towards the head
  if (poses.wave_a && poses.wave_b) { Object.assign(poses.wave_a.angles, { upperArmR: -128, lowerArmR: -52, handR: -8 }); Object.assign(poses.wave_b.angles, { upperArmR: -124, lowerArmR: -8, handR: 8 }); }
  for (const name in TOUCH) {
    const fn = TOUCH[name], bend = BEND[name];
    const p = copy((name in { eyes: 1, ears: 1, mouth: 1, nose: 1 } ? poses.face : poses[name]) || poses.idle);
    p.scale = p.scale || {}; delete p.scale.torso; p.root.y = 0; p.angles.head = 0;
    for (const k of ['upperLegL', 'lowerLegL', 'footL', 'upperLegR', 'lowerLegR', 'footR', 'upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR']) p.angles[k] = poses.idle.angles[k] || 0;
    if (ARM_EXTRA[name]) for (const k of ['upperArmL', 'lowerArmL', 'upperArmR', 'lowerArmR']) p.scale[k] = [1, ARM_EXTRA[name]];
    let l, r;
    const far = () => {
      const { N: M } = fk(rig, applyProportions(rig, p)); [l, r] = fn(M);
      return Math.max(...[[l, M.upperArmL], [r, M.upperArmR]].map(([h, m]) => h ? Math.hypot(h[0] - m[4], h[1] - m[5]) : 0));
    };
    if (bend) {                                                            // reaching DOWN: bend the knees, fold a little, never squash
      const armLen = (Math.abs(rig.byName.lowerArmL.offset[1]) + Math.abs(rig.byName.handL.offset[1])) * PROP.ARM_DOWN - 4;
      let drop = bend.drop, fold = bend.fold;
      for (;;) { squat(rig, p, drop); p.scale.torso = [1, fold]; p.angles.head = name === 'toes' ? 6 : 3; if (far() <= armLen || (drop >= bend.max && fold <= 0.6)) break; if (drop < bend.max) drop += 2; else fold -= 0.04; }
    } else far();
    if (l) reach(rig, p, 'L', l[0], l[1]); if (r) reach(rig, p, 'R', r[0], r[1]);
    p.drawOrder = 'armsFront';
    poses[name] = p;
  }
  rig._taught = true;
  return rig;
}
