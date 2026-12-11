-- "Copy the Bunny" rig, ported verbatim from src/warmup/2-moves.js (§3.5).
-- Rig space: body units (standing torso = 1, hip middle -> shoulder middle), origin = hip middle, y DOWN,
-- x is MIRROR space (landmark 11, the child's own left shoulder, is on screen-left, like a mirror).
-- Pure Lua (no love.*): also used by the tests to build synthetic people.
local R = {}
local J = {0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28}
R.J = J

local function copy(p) local o = {}; for _, j in ipairs(J) do o[j] = {p[j][1], p[j][2]} end; return o end
local function with(base, t) local o = copy(base); for k, v in pairs(t) do o[k] = {v[1], v[2]} end; return o end

local STAND = {[0] = {0, -1.5}, [11] = {-.42, -1}, [12] = {.42, -1}, [13] = {-.52, -.5}, [14] = {.52, -.5}, [15] = {-.56, -.05}, [16] = {.56, -.05},
  [23] = {-.22, 0}, [24] = {.22, 0}, [25] = {-.24, .72}, [26] = {.24, .72}, [27] = {-.26, 1.42}, [28] = {.26, 1.42}}
local function arms(base, e1, w1, e2, w2)
  return with(base, {[13] = e1, [15] = w1, [14] = e2 or {-e1[1], e1[2]}, [16] = w2 or {-w1[1], w1[2]}})
end
local UP = arms(STAND, {-.62, -1.62}, {-.72, -2.2})
local HALFUP = arms(STAND, {-.78, -1.1}, {-1.0, -1.45})
local HEAD = arms(STAND, {-.86, -1.48}, {-.27, -1.82})
local SHOULD = arms(STAND, {-.68, -.5}, {-.36, -.98})
local CLAP_A = arms(STAND, {-.6, -.68}, {-.07, -1.16})
local CLAP_B = arms(STAND, {-.68, -.66}, {-.34, -1.22})
local WAVE_A = arms(STAND, {-.52, -.5}, {-.56, -.05}, {.74, -1.25}, {.95, -1.85})
local WAVE_B = arms(STAND, {-.52, -.5}, {-.56, -.05}, {.74, -1.25}, {.55, -1.95})
local function bend(dy)
  return with(STAND, {[0] = {0, -1.5 + dy}, [11] = {-.42, -1 + dy}, [12] = {.42, -1 + dy}, [25] = {-.27, .7}, [26] = {.27, .7}})
end
local KNEES = with(bend(.45), {[13] = {-.46, .1}, [14] = {.46, .1}, [15] = {-.3, .62}, [16] = {.3, .62}})
local TOES = with(bend(.85), {[13] = {-.42, .6}, [14] = {.42, .6}, [15] = {-.3, 1.32}, [16] = {.3, 1.32}, [25] = {-.3, .66}, [26] = {.3, .66}})
local CROUCH = (function()
  local p = copy(STAND)
  for _, j in ipairs({0, 11, 12, 13, 14, 15, 16, 23, 24}) do p[j][2] = p[j][2] + .18 end
  return with(p, {[25] = {-.36, .78}, [26] = {.36, .78}, [13] = {-.6, -.3}, [14] = {.6, -.3}, [15] = {-.75, .05}, [16] = {.75, .05}})
end)()
local AIR = arms(STAND, {-.7, -1.2}, {-.9, -1.6})
local FACE = arms(STAND, {-.55, -1.25}, {-.12, -1.42})
local TPOSE = arms(STAND, {-.9, -1.0}, {-1.4, -1.0})
-- high five: ONE arm raised up and out toward the partner, palm forward; the other arm relaxed
local HIFIVE_A = with(STAND, {[14] = {.72, -1.42}, [16] = {.86, -1.88}})
local HIFIVE_B = with(STAND, {[13] = {-.72, -1.42}, [15] = {-.86, -1.88}})
local DISCO = arms(STAND, {-.7, -1.45}, {-1.0, -1.95}, {.6, -.55}, {.85, -.1})
local DISCO2 = arms(STAND, {-.6, -.55}, {-.85, -.1}, {.7, -1.45}, {1.0, -1.95})
local JACK = with(arms(STAND, {-.75, -1.6}, {-.6, -2.2}), {[25] = {-.4, .7}, [26] = {.4, .7}, [27] = {-.62, 1.38}, [28] = {.62, 1.38}})
local HIPS = arms(STAND, {-.8, -.55}, {-.3, -.05})
local SWAY_L = with(UP, {[15] = {-1.05, -1.95}, [16] = {.35, -2.2}, [13] = {-.78, -1.5}, [14] = {.45, -1.62}})
local SWAY_R = with(UP, {[15] = {-.35, -2.2}, [16] = {1.05, -1.95}, [13] = {-.45, -1.62}, [14] = {.78, -1.5}})
R.P = {FACE = FACE, TPOSE = TPOSE, HIFIVE_A = HIFIVE_A, HIFIVE_B = HIFIVE_B, DISCO = DISCO, DISCO2 = DISCO2, JACK = JACK, HIPS = HIPS, SWAY_L = SWAY_L, SWAY_R = SWAY_R, STAND = STAND, UP = UP, HALFUP = HALFUP, HEAD = HEAD, SHOULD = SHOULD, KNEES = KNEES, TOES = TOES, CROUCH = CROUCH, AIR = AIR,
  CLAP_A = CLAP_A, CLAP_B = CLAP_B, WAVE_A = WAVE_A, WAVE_B = WAVE_B}

local function ease(t) if t < 0 then return 0 elseif t > 1 then return 1 end; return t * t * (3 - 2 * t) end
function R.mix(a, b, t)
  t = ease(t); local o = {}
  for _, j in ipairs(J) do o[j] = {a[j][1] + (b[j][1] - a[j][1]) * t, a[j][2] + (b[j][2] - a[j][2]) * t} end
  return o
end

-- keyframes {time, pose, {ox, oy, sx}} looped over the last time
function R.track(keys, t)
  local T = keys[#keys][1]; t = ((t % T) + T) % T
  local i = 1; while i < #keys - 1 and t > keys[i + 1][1] do i = i + 1 end
  local k0, k1 = keys[i], keys[i + 1]
  local m0, m1 = k0[3] or {}, k1[3] or {}
  local u = (t - k0[1]) / math.max(1e-6, k1[1] - k0[1]); local e = ease(u)
  local function g(k, d) local a, b = m0[k] or d, m1[k] or d; return a + (b - a) * e end
  return {pose = R.mix(k0[2], k1[2], u), ox = g("ox", 0), oy = g("oy", 0), sx = g("sx", 1)}
end

local function hopKeys(t0, dx0, dx1)
  return {{t0, STAND, {ox = dx0}}, {t0 + .25, CROUCH, {ox = dx0}}, {t0 + .45, AIR, {ox = (dx0 + dx1) / 2, oy = -.75}}, {t0 + .65, CROUCH, {ox = dx1}}, {t0 + .9, STAND, {ox = dx1}}}
end
local function cat(...)
  local out = {}
  for i, l in ipairs({...}) do for k, v in ipairs(l) do if not (i > 1 and l.skipFirst and k == 1) then out[#out + 1] = v end end end
  return out
end
local function tail(l) local o = {}; for k = 2, #l do o[#o + 1] = l[k] end; return o end
local function enterKeys()
  local k, n, from, T = {}, 4, -7, .62; local step = -from / n
  for i = 0, n - 1 do
    local x0 = from + i * step; local x1 = x0 + step; local t = i * T
    if i == 0 then k[#k + 1] = {0, STAND, {ox = x0}} end
    k[#k + 1] = {t + .14, CROUCH, {ox = x0}}; k[#k + 1] = {t + .32, AIR, {ox = (x0 + x1) / 2, oy = -.8}}
    k[#k + 1] = {t + .5, CROUCH, {ox = x1}}; k[#k + 1] = {t + T, STAND, {ox = x1}}
  end
  local e = n * T
  for _, kk in ipairs({{e + .3, WAVE_A}, {e + .6, WAVE_B}, {e + .9, WAVE_A}, {e + 1.2, WAVE_B}, {e + 60, WAVE_B}}) do k[#k + 1] = kk end
  return k
end

R.DEMOS = {
  enter = enterKeys(),
  leftright = cat(hopKeys(0, 0, -1.7), tail(hopKeys(.9, -1.7, 1.7)), tail(hopKeys(1.8, 1.7, 0)), {{2.7, STAND}}),
  hello = {{0, WAVE_A}, {.35, WAVE_B}, {.7, WAVE_A}, {1.05, WAVE_B}, {1.4, WAVE_A}, {1.75, STAND}, {2.4, STAND}},
  up = {{0, STAND}, {.5, UP}, {1.0, UP}, {1.15, arms(UP, {-.6, -1.6}, {-.82, -2.15})}, {1.3, UP}, {1.45, arms(UP, {-.6, -1.6}, {-.82, -2.15})}, {1.6, UP}, {2.6, UP}, {3.1, STAND}, {3.4, STAND}},
  down = {{0, UP}, {.4, UP}, {1.0, STAND}, {1.15, arms(STAND, {-.5, -.5}, {-.5, -.02})}, {1.3, STAND}, {2.4, STAND}, {2.8, UP}, {3.0, UP}},
  jump = cat(hopKeys(0, 0, 0), tail(hopKeys(.9, 0, 0)), {{2.5, STAND}}),
  left = cat(hopKeys(0, 0, -1.7), {{1.9, STAND, {ox = -1.7}}, {2.3, STAND, {ox = -1.7}}, {2.9, STAND, {ox = 0}}, {3.2, STAND, {ox = 0}}}),
  right = cat(hopKeys(0, 0, 1.7), {{1.9, STAND, {ox = 1.7}}, {2.3, STAND, {ox = 1.7}}, {2.9, STAND, {ox = 0}}, {3.2, STAND, {ox = 0}}}),
  turn = {{0, STAND, {sx = 1}}, {.5, HALFUP, {sx = .2}}, {.9, HALFUP, {sx = -1}}, {1.3, HALFUP, {sx = -.2}}, {1.8, STAND, {sx = 1}}, {2.8, STAND, {sx = 1}}},
  head = {{0, STAND}, {.5, HEAD}, {1.6, HEAD}, {1.75, arms(HEAD, {-.86, -1.5}, {-.3, -1.86})}, {1.9, HEAD}, {2.6, HEAD}, {3.0, STAND}, {3.2, STAND}},
  shoulders = {{0, STAND}, {.5, SHOULD}, {2.6, SHOULD}, {3.0, STAND}, {3.2, STAND}},
  knees = {{0, STAND}, {.6, KNEES}, {2.6, KNEES}, {3.1, STAND}, {3.3, STAND}},
  toes = {{0, STAND}, {.7, TOES}, {2.6, TOES}, {3.2, STAND}, {3.4, STAND}},
  song = {{0, STAND}, {.35, HEAD}, {.7, HEAD}, {1.05, SHOULD}, {1.4, SHOULD}, {1.8, KNEES}, {2.2, KNEES}, {2.65, TOES}, {3.1, TOES}, {3.6, STAND}, {3.8, STAND}},
  clap = {{0, CLAP_B}, {.18, CLAP_A}, {.36, CLAP_B}, {.54, CLAP_A}, {.72, CLAP_B}, {.9, CLAP_A}, {1.08, CLAP_B}, {1.4, UP}, {1.9, UP}, {2.2, CLAP_B}},
  idle = {{0, STAND, {oy = 0}}, {.6, STAND, {oy = .03}}, {1.2, STAND, {oy = 0}}},
  dance = {{0, UP, {ox = -.3}}, {.4, HALFUP, {ox = .3}}, {.8, UP, {ox = -.3}}, {1.2, CLAP_A, {ox = 0, oy = -.3}}, {1.6, UP, {ox = -.3}}},
}
-- Dance Party choreography: {pose, beats}. One move per 2 beats at 120 bpm, each held then the next.
R.DANCE = {
  {"UP", "HANDS UP"}, {"TPOSE", "BIG WINGS"}, {"DISCO", "DISCO"}, {"DISCO2", "DISCO"}, {"CLAP_A", "CLAP"},
  {"SWAY_L", "SWAY"}, {"SWAY_R", "SWAY"}, {"HEAD", "HANDS ON HEAD"}, {"HIPS", "HAND ON HIP"}, {"JACK", "STAR"},
  {"WAVE_A", "WAVE"}, {"UP", "HANDS UP"},
}
-- Calm Down: slow stretches to a lullaby (a gentle way to end a play session)
R.CALM = {{"UP", "REACH UP HIGH"}, {"STAND", "AND DOWN"}, {"TPOSE", "BIG WINGS"}, {"STAND", "AND REST"},
  {"SWAY_L", "SWAY"}, {"SWAY_R", "SWAY"}, {"HEAD", "HUG YOUR HEAD"}, {"STAND", "BREATHE"}, {"UP", "REACH UP HIGH"}, {"STAND", "GOOD NIGHT"}}
-- Head, Shoulders, Knees & Toes: words in time with the tune; part = which body part is touched
R.HSKT = {
  {"head", 1}, {"shoulders", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 2},
  {"head", 1}, {"shoulders", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 2},
  {"and", 0.5}, {"eyes", 1}, {"and", 0.5}, {"ears", 1}, {"and", 0.5}, {"mouth", 0.5}, {"and", 0.5}, {"nose", 1.5},
  {"head", 1}, {"shoulders", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 1}, {"knees", 0.5}, {"and", 0.5}, {"toes", 2},
}
R.PART = {head = "head", shoulders = "shoulders", knees = "knees", toes = "toes", eyes = "face", ears = "face", mouth = "face", nose = "face"}
R.PART_POSE = {head = HEAD, shoulders = SHOULD, knees = KNEES, toes = TOES, face = FACE}
R.WORDS_AR = {head = "راس", shoulders = "كتاف", knees = "ركب", toes = "أصابع", eyes = "عيون", ears = "دينين", mouth = "تمّ", nose = "منخار", ["and"] = "و"}

R.HOLD = {up = UP, down = STAND, head = HEAD, shoulders = SHOULD, knees = KNEES, toes = TOES, stand = STAND, crouch = CROUCH, air = AIR}

-- The character pack's authored poses replace the hand-made ones (same skeleton maths, so a child copying
-- Bunny on screen is scored against exactly the pose Bunny shows). Missing ones keep the hand-made pose.
-- Touch poses (head, shoulders, knees, toes) are NOT taken from the pack: Bunny's head is twice a real child's, so
-- the arm angles that reach it are not the angles a real child uses. They stay on human-proportioned poses.
R.PACK = {STAND = "idle", UP = "hands_up",
  CLAP_A = "clap", CLAP_B = "clap_open", WAVE_A = "wave_a", WAVE_B = "wave_b", DISCO = "disco_a",
  DISCO2 = "disco_b", SWAY_L = "dance_1", SWAY_R = "dance_3", HIPS = "dance_2", AIR = "jump", CROUCH = "jump_crouch", CHEER = "cheer"}
R.OY = {}       -- how far each authored pose lowers (+) or raises (-) the hips, in body units
function R.usePack(Cut, rig)
  for name, packName in pairs(R.PACK) do
    local pose = rig.poses[packName]
    if pose then local j, ox, oy = Cut.toJoints(rig, pose); R.P[name] = j; R.OY[name] = oy end
  end
  R.P.CHEER = R.P.CHEER or R.P.UP
  -- hold poses of the warm-up and the sing-along follow along
  R.HOLD.up, R.HOLD.down = R.P.UP, R.P.STAND
  R.HOLD.stand, R.HOLD.crouch, R.HOLD.air = R.P.STAND, R.P.CROUCH, R.P.AIR
  R.packed = true
end

function R.demo(name, t) return R.track(R.DEMOS[name] or R.DEMOS.idle, t) end
function R.demoLength(name) local k = R.DEMOS[name] or R.DEMOS.idle; return k[#k][1] end

-- the routine (Appendix A.1); voice line keys from Appendix B
R.ROUTINE = {
  {id = "jump", kind = "event", en = "JUMP", ar = "انط", say = "jump"},
  {id = "left", kind = "event", en = "LEFT", ar = "شمال", say = "left"},
  {id = "right", kind = "event", en = "RIGHT", ar = "يمين", say = "right"},
  {id = "head", kind = "hold", en = "HANDS ON HEAD", ar = "إيدين عالراس", say = "onhead"},
  {id = "up", kind = "hold", en = "HANDS UP", ar = "إيدين لفوق", say = "up"},
  {id = "down", kind = "hold", en = "HANDS DOWN", ar = "إيدين لتحت", say = "down"},
  {id = "turn", kind = "event", en = "TURN AROUND", ar = "لف", say = "turn"},
  {id = "head", kind = "hold", en = "HEAD", ar = "راس", say = "head", song = true},
  {id = "shoulders", kind = "hold", en = "SHOULDERS", ar = "كتاف", say = "shoulders"},
  {id = "knees", kind = "hold", en = "KNEES", ar = "ركب", say = "knees"},
  {id = "toes", kind = "hold", en = "TOES", ar = "أصابع", say = "toes"},
}

-- a full 33-point MediaPipe-like person from a rig pose (raw, un-mirrored picture coordinates)
function R.toLandmarks(r, o)
  o = o or {}
  local cx, cy, scale, vis, ar = o.cx or .5, o.cy or .55, o.scale or .18, o.vis or .95, o.ar or 1
  local pose = r.pose or r
  local sx, ox, oy = r.sx or 1, r.ox or 0, r.oy or 0
  local function pt(x, y, v) return {x = cx - ((x * sx) + ox) * scale / ar, y = cy + (y + oy) * scale, z = 0, visibility = v or vis} end
  local lm = {}
  for _, j in ipairs(J) do lm[j + 1] = pt(pose[j][1], pose[j][2]) end
  local n, back = pose[0], sx < 0
  local fv = back and .15 or vis
  lm[1].visibility = fv
  local face = {[1] = {-.05, -.07}, [2] = {-.09, -.07}, [3] = {-.13, -.07}, [4] = {.05, -.07}, [5] = {.09, -.07}, [6] = {.13, -.07},
    [7] = {-.21, -.02}, [8] = {.21, -.02}, [9] = {-.06, .08}, [10] = {.06, .08}}
  for k, f in pairs(face) do lm[k + 1] = pt(n[1] + f[1], n[2] + f[2], (k == 7 or k == 8) and vis or fv) end
  local function hand(w, e, a, b, c)
    local dx, dy = pose[w][1] - pose[e][1], pose[w][2] - pose[e][2]; local L = math.sqrt(dx * dx + dy * dy); if L == 0 then L = 1 end
    lm[a + 1] = pt(pose[w][1] + dx / L * .1, pose[w][2] + dy / L * .1); lm[b + 1] = pt(pose[w][1] + dx / L * .14, pose[w][2] + dy / L * .14)
    lm[c + 1] = pt(pose[w][1] + dx / L * .07, pose[w][2] + dy / L * .07)
  end
  hand(15, 13, 17, 19, 21); hand(16, 14, 18, 20, 22)
  lm[30] = pt(pose[27][1], pose[27][2] + .07); lm[31] = pt(pose[28][1], pose[28][2] + .07)
  lm[32] = pt(pose[27][1] - .1, pose[27][2] + .12); lm[33] = pt(pose[28][1] + .1, pose[28][2] + .12)
  return lm
end

return R
