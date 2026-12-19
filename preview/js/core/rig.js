// Stick poses in "pose space": body units (standing torso = 1, hip middle -> shoulder middle), origin = hip middle,
// y DOWN, x in MIRROR space (landmark 11, the player's own left shoulder, is on screen-left, like a mirror).
// These human-proportioned poses are what players are SCORED against, and they build the synthetic test players.
// Ported from love/systems/rig.lua.
export const J = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const copy = p => { const o = {}; for (const j of J) o[j] = [p[j][0], p[j][1]]; return o; };
const withP = (base, t) => { const o = copy(base); for (const k in t) o[k] = [t[k][0], t[k][1]]; return o; };

const STAND = { 0: [0, -1.5], 11: [-.42, -1], 12: [.42, -1], 13: [-.52, -.5], 14: [.52, -.5], 15: [-.56, -.05], 16: [.56, -.05],
  23: [-.22, 0], 24: [.22, 0], 25: [-.24, .72], 26: [.24, .72], 27: [-.26, 1.42], 28: [.26, 1.42] };
const arms = (base, e1, w1, e2, w2) => withP(base, { 13: e1, 15: w1, 14: e2 || [-e1[0], e1[1]], 16: w2 || [-w1[0], w1[1]] });
const UP = arms(STAND, [-.62, -1.62], [-.72, -2.2]);
const HALFUP = arms(STAND, [-.78, -1.1], [-1.0, -1.45]);
const HEAD = arms(STAND, [-.86, -1.48], [-.27, -1.82]);
const SHOULD = arms(STAND, [-.68, -.5], [-.36, -.98]);
const CLAP_A = arms(STAND, [-.6, -.68], [-.07, -1.16]);
const CLAP_B = arms(STAND, [-.68, -.66], [-.34, -1.22]);
const WAVE_A = arms(STAND, [-.52, -.5], [-.56, -.05], [.74, -1.25], [.95, -1.85]);
const WAVE_B = arms(STAND, [-.52, -.5], [-.56, -.05], [.74, -1.25], [.55, -1.95]);
const bend = dy => withP(STAND, { 0: [0, -1.5 + dy], 11: [-.42, -1 + dy], 12: [.42, -1 + dy], 25: [-.27, .7], 26: [.27, .7] });
const KNEES = withP(bend(.45), { 13: [-.46, .1], 14: [.46, .1], 15: [-.3, .62], 16: [.3, .62] });
const TOES = withP(bend(.85), { 13: [-.42, .6], 14: [.42, .6], 15: [-.3, 1.32], 16: [.3, 1.32], 25: [-.3, .66], 26: [.3, .66] });
const CROUCH = (() => {
  const p = copy(STAND);
  for (const j of [0, 11, 12, 13, 14, 15, 16, 23, 24]) p[j][1] += .18;
  return withP(p, { 25: [-.36, .78], 26: [.36, .78], 13: [-.6, -.3], 14: [.6, -.3], 15: [-.75, .05], 16: [.75, .05] });
})();
// a real squat: hips and shoulders come down a lot, knees out
const SQUAT = (() => {
  const p = copy(STAND);
  for (const j of [0, 11, 12, 13, 14, 15, 16, 23, 24]) p[j][1] += .62;
  return withP(p, { 25: [-.55, .86], 26: [.55, .86], 13: [-.7, .1], 14: [.7, .1], 15: [-.5, .0], 16: [.5, .0] });
})();
const AIR = arms(STAND, [-.7, -1.2], [-.9, -1.6]);
const FACE = arms(STAND, [-.55, -1.25], [-.12, -1.42]);
const TPOSE = arms(STAND, [-.9, -1.0], [-1.4, -1.0]);
const HIFIVE_A = withP(STAND, { 14: [.72, -1.42], 16: [.86, -1.88] });
const HIFIVE_B = withP(STAND, { 13: [-.72, -1.42], 15: [-.86, -1.88] });
const DISCO = arms(STAND, [-.7, -1.45], [-1.0, -1.95], [.6, -.55], [.85, -.1]);
const DISCO2 = arms(STAND, [-.6, -.55], [-.85, -.1], [.7, -1.45], [1.0, -1.95]);
const JACK = withP(arms(STAND, [-.75, -1.6], [-.6, -2.2]), { 25: [-.4, .7], 26: [.4, .7], 27: [-.62, 1.38], 28: [.62, 1.38] });
const HIPS = arms(STAND, [-.8, -.55], [-.3, -.05]);
const SWAY_L = withP(UP, { 15: [-1.05, -1.95], 16: [.35, -2.2], 13: [-.78, -1.5], 14: [.45, -1.62] });
const SWAY_R = withP(UP, { 15: [-.35, -2.2], 16: [1.05, -1.95], 13: [-.45, -1.62], 14: [.78, -1.5] });
const HUG = withP(STAND, { 13: [-.55, -.55], 14: [.55, -.55], 15: [.3, -.85], 16: [-.3, -.85] });
const STOMP_L = withP(STAND, { 25: [-.3, .5], 27: [-.3, 1.05] });
const STOMP_R = withP(STAND, { 26: [.3, .5], 28: [.3, 1.05] });
// a high knee: the knee comes up nearly level with the hip
const HIGH_L = withP(STAND, { 25: [-.3, .14], 27: [-.3, .72], 13: [-.5, -.55], 15: [-.3, -.75] });
const HIGH_R = withP(STAND, { 26: [.3, .14], 28: [.3, .72], 14: [.5, -.55], 16: [.3, -.75] });
// yoga for small bodies: mountain (= UP), star (= JACK), tree (one foot on the other knee, hands together up)
const TREE = withP(arms(STAND, [-.45, -1.6], [-.06, -2.15]), { 26: [.62, .55], 28: [.24, .78] });
const WARRIOR = withP(TPOSE, { 25: [-.62, .62], 27: [-.72, 1.36], 26: [.5, .72], 28: [.82, 1.38], 23: [-.22, .12], 24: [.22, .12] });
const SIDE_L = withP(STAND, { 0: [-.42, -1.42], 11: [-.72, -.95], 12: [.1, -1.02], 13: [-.86, -.42], 15: [-.8, .05], 14: [-.1, -1.62], 16: [-.72, -2.0] });
const SIDE_R = withP(STAND, { 0: [.42, -1.42], 12: [.72, -.95], 11: [-.1, -1.02], 14: [.86, -.42], 16: [.8, .05], 13: [.1, -1.62], 15: [.72, -2.0] });

export const P = { STAND, UP, HALFUP, HEAD, SHOULD, KNEES, TOES, CROUCH, SQUAT, AIR, FACE, TPOSE, HIFIVE_A, HIFIVE_B, DISCO, DISCO2, JACK, HIPS,
  SWAY_L, SWAY_R, CLAP_A, CLAP_B, WAVE_A, WAVE_B, HUG, STOMP_L, STOMP_R, TREE, WARRIOR, SIDE_L, SIDE_R };

const ease = t => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
export function mix(a, b, t) {
  t = ease(t); const o = {};
  for (const j of J) o[j] = [a[j][0] + (b[j][0] - a[j][0]) * t, a[j][1] + (b[j][1] - a[j][1]) * t];
  return o;
}
// keyframes [time, pose, {ox, oy, sx}], looped over the last time (or clamped when loop = false)
export function track(keys, t, loop = true) {
  const T = keys[keys.length - 1][0];
  t = loop ? ((t % T) + T) % T : Math.max(0, Math.min(T, t));
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[i], k1 = keys[i + 1], m0 = k0[2] || {}, m1 = k1[2] || {};
  const u = (t - k0[0]) / Math.max(1e-6, k1[0] - k0[0]), e = ease(u);
  const g = (k, d) => { const a = m0[k] ?? d, b = m1[k] ?? d; return a + (b - a) * e; };
  return { pose: mix(k0[1], k1[1], u), ox: g('ox', 0), oy: g('oy', 0), sx: g('sx', 1) };
}
const hopKeys = (t0, dx0, dx1) => [[t0, STAND, { ox: dx0 }], [t0 + .25, CROUCH, { ox: dx0 }], [t0 + .45, AIR, { ox: (dx0 + dx1) / 2, oy: -.75 }],
  [t0 + .65, CROUCH, { ox: dx1 }], [t0 + .9, STAND, { ox: dx1 }]];

// What a (synthetic or imagined) player does for each move: used by the tests and the demo mode.
export const DEMOS = {
  idle: [[0, STAND], [1.2, STAND]],
  up: [[0, STAND], [.5, UP], [2.6, UP], [3.1, STAND], [3.4, STAND]],
  down: [[0, UP], [.4, UP], [1.0, STAND], [2.4, STAND], [3.0, STAND]],
  jump: [...hopKeys(0, 0, 0), ...hopKeys(.9, 0, 0).slice(1), [2.5, STAND]],
  left: [...hopKeys(0, 0, -1.7), [1.9, STAND, { ox: -1.7 }], [2.6, STAND, { ox: -1.7 }], [3.2, STAND, { ox: 0 }], [3.6, STAND, { ox: 0 }]],
  right: [...hopKeys(0, 0, 1.7), [1.9, STAND, { ox: 1.7 }], [2.6, STAND, { ox: 1.7 }], [3.2, STAND, { ox: 0 }], [3.6, STAND, { ox: 0 }]],
  duck: [[0, STAND], [.35, SQUAT, { oy: .62 }], [1.6, SQUAT, { oy: .62 }], [2.0, STAND], [2.6, STAND]],
  turn: [[0, STAND, { sx: 1 }], [.5, HALFUP, { sx: .2 }], [.9, HALFUP, { sx: -1 }], [1.3, HALFUP, { sx: -.2 }], [1.8, STAND, { sx: 1 }], [2.8, STAND, { sx: 1 }]],
  head: [[0, STAND], [.5, HEAD], [2.6, HEAD], [3.0, STAND], [3.2, STAND]],
  shoulders: [[0, STAND], [.5, SHOULD], [2.6, SHOULD], [3.0, STAND], [3.2, STAND]],
  knees: [[0, STAND], [.6, KNEES], [2.6, KNEES], [3.1, STAND], [3.3, STAND]],
  toes: [[0, STAND], [.7, TOES], [2.6, TOES], [3.2, STAND], [3.4, STAND]],
  face: [[0, STAND], [.5, FACE], [2.6, FACE], [3.0, STAND], [3.2, STAND]],
  clap: [[0, CLAP_B], [.18, CLAP_A], [.36, CLAP_B], [.54, CLAP_A], [.72, CLAP_B], [.9, CLAP_A], [1.08, CLAP_B], [1.26, CLAP_A], [1.44, CLAP_B]],
  stomp: [[0, STAND], [.2, STOMP_L], [.4, STAND], [.6, STOMP_R], [.8, STAND]],
  highknees: [[0, STAND], [.3, HIGH_L], [.6, STAND], [.9, HIGH_R], [1.2, STAND]],
  toetouch: [[0, STAND], [.7, TOES], [1.1, TOES], [1.8, STAND], [2.1, STAND]],
  wide: [[0, STAND], [.5, TPOSE], [2.6, TPOSE], [3.0, STAND], [3.2, STAND]],
  hug: [[0, STAND], [.6, HUG], [2.8, HUG], [3.2, STAND], [3.4, STAND]],
  wave: [[0, WAVE_A], [.35, WAVE_B], [.7, WAVE_A], [1.05, WAVE_B], [1.4, WAVE_A]],
  oneup: [[0, STAND], [.4, HIFIVE_A], [2.6, HIFIVE_A], [3.0, STAND]],
  // exercise loops
  jacks: [[0, STAND], [.45, JACK], [.9, STAND], [1.1, STAND]],
  arms: [[0, STAND], [.5, UP], [.9, UP], [1.4, STAND], [1.7, STAND]],
  squats: [[0, STAND], [.5, SQUAT, { oy: .62 }], [1.0, SQUAT, { oy: .62 }], [1.5, STAND], [2.0, STAND]],
  sides: [[0, STAND, { ox: 0 }], [.5, STAND, { ox: -1.7 }], [1.1, STAND, { ox: -1.7 }], [1.6, STAND, { ox: 0 }], [2.1, STAND, { ox: 1.7 }], [2.7, STAND, { ox: 1.7 }], [3.2, STAND, { ox: 0 }], [3.6, STAND, { ox: 0 }]],
  hops: [...hopKeys(0, 0, 0), [1.15, STAND]],
  wiggle: [[0, DISCO], [.4, DISCO2], [.8, DISCO], [1.2, JACK], [1.6, DISCO]],
};

// Dance Party choreography: [pose name, word EN, word AR]
export const DANCE = [
  ['UP', 'HANDS UP', 'إيدين لفوق'], ['TPOSE', 'BIG WINGS', 'جناحين'], ['DISCO', 'DISCO', 'ديسكو'], ['DISCO2', 'DISCO', 'ديسكو'],
  ['CLAP_A', 'CLAP', 'صفّق'], ['SWAY_L', 'SWAY', 'تمايل'], ['SWAY_R', 'SWAY', 'تمايل'], ['HEAD', 'HANDS ON HEAD', 'إيدين عالراس'],
  ['HIPS', 'HANDS ON HIPS', 'إيدين عالخصر'], ['JACK', 'STAR', 'نجمة'], ['WAVE_A', 'WAVE', 'لوّح'], ['UP', 'HANDS UP', 'إيدين لفوق'],
];
// Calm corner: slow stretches and three small-body yoga shapes
export const CALM = [
  ['UP', 'REACH UP HIGH', 'مدّ إيديك لفوق'], ['STAND', 'AND DOWN', 'ونزّل'], ['TPOSE', 'BIG WINGS', 'جناحين كبار'], ['STAND', 'AND REST', 'وارتاح'],
  ['SIDE_L', 'LEAN LIKE A TREE', 'ميل مثل الشجرة'], ['SIDE_R', 'THE OTHER WAY', 'الجهة الثانية'], ['JACK', 'BE A STAR', 'كن نجمة'],
  ['HUG', 'HUG YOURSELF', 'احضن حالك'], ['UP', 'REACH UP HIGH', 'مدّ إيديك لفوق'], ['STAND', 'ALL CALM', 'هدوء'],
];
// Head, Shoulders, Knees & Toes: [word, beats]; the tune is the traditional one
export const HSKT = [
  ['head', 1], ['shoulders', 1], ['knees', .5], ['and', .5], ['toes', 1], ['knees', .5], ['and', .5], ['toes', 2],
  ['head', 1], ['shoulders', 1], ['knees', .5], ['and', .5], ['toes', 1], ['knees', .5], ['and', .5], ['toes', 2],
  ['and', .5], ['eyes', 1], ['and', .5], ['ears', 1], ['and', .5], ['mouth', .5], ['and', .5], ['nose', 1.5],
  ['head', 1], ['shoulders', 1], ['knees', .5], ['and', .5], ['toes', 1], ['knees', .5], ['and', .5], ['toes', 2],
];
export const HSKT_TUNE = [67, 69, 66, 67, 64, 67, 67, 67, 67, 69, 66, 67, 62, 67, 67, 67, 60, 64, 67, 72, 74, 72, 71, 72, 69, 71, 67, 69, 71, 72, 72, 72];
export const PART = { head: 'head', shoulders: 'shoulders', knees: 'knees', toes: 'toes', eyes: 'face', ears: 'face', mouth: 'face', nose: 'face' };
export const PART_POSE = { head: HEAD, shoulders: SHOULD, knees: KNEES, toes: TOES, face: FACE };
export const WORDS_AR = { head: 'راس', shoulders: 'كتاف', knees: 'ركب', toes: 'أصابع', eyes: 'عيون', ears: 'دينين', mouth: 'تمّ', nose: 'منخار', and: 'و' };

// The moves the teaching games use: how Bunny SHOWS it (authored pack pose / animation), how a player is CHECKED,
// the stick pose it is scored against, the big word, and the voice line key.
export const MOVES = {
  jump: { anim: 'jump', loop: true, check: 'jump', en: 'JUMP', ar: 'انط', say: 'jump', icon: 'up' },
  left: { anim: 'jump_left', check: 'left', en: 'LEFT', ar: 'شمال', say: 'left' },
  right: { anim: 'jump_right', check: 'right', en: 'RIGHT', ar: 'يمين', say: 'right' },
  duck: { stick: 'SQUAT', oy: .62, check: 'duck', en: 'DOWN LOW', ar: 'انزل', say: 'm_duck' },
  head: { pose: 'hands_on_head', check: 'head', stick: 'HEAD', en: 'HANDS ON HEAD', ar: 'إيدين عالراس', say: 'onhead' },
  up: { pose: 'hands_up', check: 'up', stick: 'UP', en: 'HANDS UP', ar: 'إيدين لفوق', say: 'up' },
  down: { pose: 'hands_down', check: 'down', stick: 'STAND', en: 'HANDS DOWN', ar: 'إيدين لتحت', say: 'down' },
  turn: { anim: 'turn_around', check: 'turn', en: 'TURN AROUND', ar: 'لف', say: 'turn' },
  shoulders: { pose: 'shoulders', check: 'shoulders', stick: 'SHOULD', en: 'SHOULDERS', ar: 'كتاف', say: 'shoulders' },
  knees: { pose: 'knees', check: 'knees', stick: 'KNEES', en: 'KNEES', ar: 'ركب', say: 'knees' },
  toes: { pose: 'toes', check: 'toes', stick: 'TOES', en: 'TOES', ar: 'أصابع', say: 'toes' },
  headw: { pose: 'hands_on_head', check: 'head', stick: 'HEAD', en: 'HEAD', ar: 'راس', say: 'head' },
  face: { pose: 'face', check: 'face', stick: 'FACE', en: 'NOSE', ar: 'منخار', say: 'w_nose' },
  clap: { anim: 'clap', loop: true, check: 'clap', reps: 3, en: 'CLAP', ar: 'صفّق', say: 'm_clap' },
  stomp: { stickAnim: 'stomp', check: 'stomp', reps: 3, en: 'STOMP', ar: 'دبدب', say: 'm_stomp' },
  wide: { stick: 'TPOSE', check: 'wide', en: 'BIG WINGS', ar: 'جناحين', say: 'm_wide' },
  hug: { stick: 'HUG', check: 'hug', en: 'BIG HUG', ar: 'حضن كبير', say: 'm_hug', holdMs: 900 },
  wave: { anim: 'wave', loop: true, check: 'oneup', en: 'WAVE', ar: 'لوّح', say: 'm_wave' },
};
