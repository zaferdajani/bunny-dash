-- Cut-out character rig (character pack: Bunny, Bear, ME). Pure Lua: no love.* calls, so it is unit-tested.
-- Implements docs/character-pack/README.md §1 exactly: y DOWN, angles in degrees clockwise-positive and LOCAL to
-- the parent, own-scale not inherited but it moves the children, pose blending with the pack's easings.
-- Also converts between pack poses and the warm-up rig's body-unit joints (both directions), so:
--   * Bunny can show an authored pose and the game scores the child against exactly that pose;
--   * the child's live body points drive his character (body -> joint angles).
local json = require("json")
local C = {}

-- ---------- loading ----------
function C.load(text)
  local r = json.decode(text)
  r.byName, r.order = {}, {}
  for _, p in ipairs(r.parts) do r.byName[p.name] = p end
  local seen = {}
  local function visit(n)
    if seen[n] or n == "root" then return end
    local p = r.byName[n]; visit(p.parent); seen[n] = true; r.order[#r.order + 1] = n
  end
  for _, p in ipairs(r.parts) do visit(p.name) end
  return r
end

-- ---------- easing + blending ----------
local E = {
  linear = function(t) return t end,
  inOutSine = function(t) return 0.5 - 0.5 * math.cos(math.pi * t) end,
  outQuad = function(t) return 1 - (1 - t) ^ 2 end,
  inQuad = function(t) return t * t end,
  inOutCubic = function(t) return t < 0.5 and 4 * t ^ 3 or 1 - (-2 * t + 2) ^ 3 / 2 end,
  outBack = function(t) return 1 + 2.70158 * (t - 1) ^ 3 + 1.70158 * (t - 1) ^ 2 end,
}
function C.ease(name, t) t = math.max(0, math.min(1, t)); return (E[name] or E.linear)(t) end

local function lerp(a, b, t) return a + (b - a) * t end

-- blend two poses; e = eased progress. Art choices (variants, hide, draw order, offsets) switch at e = 0.5.
function C.blend(a, b, e)
  local o = {root = {}, angles = {}, scale = {}}
  for _, k in ipairs({"x", "y", "rot", "sx", "sy"}) do
    local d = (k == "sx" or k == "sy") and 1 or 0
    o.root[k] = lerp(a.root[k] or d, b.root[k] or d, e)
  end
  for k, v in pairs(a.angles) do o.angles[k] = lerp(v, b.angles[k] or v, e) end
  for k, v in pairs(b.angles) do if o.angles[k] == nil then o.angles[k] = v end end
  local function sc(p, k) return (p.scale and p.scale[k]) or {1, 1} end
  local keys = {}
  for k in pairs(a.scale or {}) do keys[k] = true end
  for k in pairs(b.scale or {}) do keys[k] = true end
  for k in pairs(keys) do local s1, s2 = sc(a, k), sc(b, k); o.scale[k] = {lerp(s1[1], s2[1], e), lerp(s1[2], s2[2], e)} end
  local src = (e < 0.5) and a or b
  -- copies, never shared: a pose edited later must not change the pose it was made from
  local function copyT(t) local c = {}; for k, v in pairs(t or {}) do c[k] = (type(v) == "table") and {v[1], v[2]} or v end; return c end
  o.variants, o.hide, o.drawOrder, o.offsets = copyT(src.variants), copyT(src.hide), src.drawOrder or "default", copyT(src.offsets)
  return o
end

function C.copy(p) return C.blend(p, p, 0) end

-- ---------- forward kinematics ----------
-- affine matrix {a, b, c, d, tx, ty}: x' = a x + c y + tx ; y' = b x + d y + ty
local function mul(m, n)
  return {m[1] * n[1] + m[3] * n[2], m[2] * n[1] + m[4] * n[2], m[1] * n[3] + m[3] * n[4], m[2] * n[3] + m[4] * n[4],
          m[1] * n[5] + m[3] * n[6] + m[5], m[2] * n[5] + m[4] * n[6] + m[6]}
end
local function T(x, y) return {1, 0, 0, 1, x, y} end
local function R(deg) local r = math.rad(deg); local c, s = math.cos(r), math.sin(r); return {c, s, -s, c, 0, 0} end
local function S(x, y) return {x, 0, 0, y, 0, 0} end
C.mul, C.T, C.R, C.S = mul, T, R, S

-- world matrices (rig units, origin at (x, y)); returns N (no own scale) and W (with own scale) per part
function C.fk(rig, pose, x, y, u)
  x, y, u = x or 0, y or 0, u or 1
  local root = mul(mul(T(x + pose.root.x * u, y + pose.root.y * u), R(pose.root.rot or 0)), S(pose.root.sx or 1, pose.root.sy or 1))
  local N, W, own = {root = root}, {}, {root = {1, 1}}
  for _, n in ipairs(rig.order) do
    local p = rig.byName[n]
    local off = (pose.offsets and pose.offsets[n]) or p.offset
    local ps = own[p.parent]
    N[n] = mul(mul(N[p.parent], T(off[1] * ps[1] * u, off[2] * ps[2] * u)), R(pose.angles[n] or 0))
    local s = (pose.scale and pose.scale[n]) or {1, 1}
    own[n] = s
    W[n] = mul(N[n], S(s[1], s[2]))
  end
  return N, W
end

local function pt(m, px, py) return {m[1] * px + m[3] * py + m[5], m[2] * px + m[4] * py + m[6]} end
C.pt = pt

-- ---------- pack pose <-> warm-up rig joints ----------
-- warm-up rig: body units (hip middle -> shoulder middle = 1), origin hip middle, y down, mirror x (11 = screen-left)
local MAP = {[11] = "upperArmL", [13] = "lowerArmL", [15] = "handL", [12] = "upperArmR", [14] = "lowerArmR", [16] = "handR",
             [23] = "upperLegL", [25] = "lowerLegL", [27] = "footL", [24] = "upperLegR", [26] = "lowerLegR", [28] = "footR"}
C.MAP = MAP

-- torso length in rig units (idle pose), used as the body unit
function C.bodyUnit(rig)
  if rig._bu then return rig._bu end
  local N = C.fk(rig, rig.poses.idle)
  local sh = {(N.upperArmL[5] + N.upperArmR[5]) / 2, (N.upperArmL[6] + N.upperArmR[6]) / 2}
  local hp = {(N.upperLegL[5] + N.upperLegR[5]) / 2, (N.upperLegL[6] + N.upperLegR[6]) / 2}
  rig._bu = math.sqrt((sh[1] - hp[1]) ^ 2 + (sh[2] - hp[2]) ^ 2)
  return rig._bu
end

-- joints of a pack pose in warm-up rig units ({[j] = {x, y}}), plus ox/oy = how far the hips moved from rest
function C.toJoints(rig, pose)
  local N = C.fk(rig, pose)
  local bu = C.bodyUnit(rig)
  local hx, hy = (N.upperLegL[5] + N.upperLegR[5]) / 2, (N.upperLegL[6] + N.upperLegR[6]) / 2
  local j = {}
  for k, part in pairs(MAP) do j[k] = {(N[part][5] - hx) / bu, (N[part][6] - hy) / bu} end
  local nose = pt(N.head, 0, -30)
  j[0] = {(nose[1] - hx) / bu, (nose[2] - hy) / bu}
  return j, (pose.root.x or 0) / bu, (pose.root.y or 0) / bu
end

local function ang(dx, dy) return math.deg(math.atan2(-dx, dy)) end            -- 0 = hanging straight down
local function wrap(a) while a > 180 do a = a - 360 end; while a < -180 do a = a + 360 end; return a end

-- live joints -> a pack pose (the child's body drives the character). base = the pose to take non-limb parts from.
function C.fromJoints(rig, j, base, opt)
  opt = opt or {}
  local p = C.copy(base or rig.poses.idle)
  local bu = C.bodyUnit(rig)
  local function mid(a, b) return {(j[a][1] + j[b][1]) / 2, (j[a][2] + j[b][2]) / 2} end
  local sh, hp = mid(11, 12), mid(23, 24)
  local torso = math.deg(math.atan2(sh[1] - hp[1], -(sh[2] - hp[2])))           -- 0 = upright
  torso = math.max(-35, math.min(35, torso))
  p.angles.torso = torso
  local function limb(a, b, c, up, low, parentWorld)
    local w1 = ang(j[b][1] - j[a][1], j[b][2] - j[a][2])
    local w2 = ang(j[c][1] - j[b][1], j[c][2] - j[b][2])
    p.angles[up] = wrap(w1 - parentWorld); p.angles[low] = wrap(w2 - w1)
    return w2
  end
  limb(11, 13, 15, "upperArmL", "lowerArmL", torso)
  limb(12, 14, 16, "upperArmR", "lowerArmR", torso)
  local wl = limb(23, 25, 27, "upperLegL", "lowerLegL", 0)
  local wr = limb(24, 26, 28, "upperLegR", "lowerLegR", 0)
  p.angles.footL, p.angles.footR = wrap(-wl), wrap(-wr)                         -- feet stay flat
  p.angles.handL, p.angles.handR = 0, 0
  -- head: follows the shoulder line a little
  p.angles.head = math.max(-15, math.min(15, math.deg(math.atan2(j[12][2] - j[11][2], j[12][1] - j[11][1])) * 0.6 - torso * 0.3))
  -- squat: the torso sinks when the shoulders come down toward the hips
  local h = math.sqrt((sh[1] - hp[1]) ^ 2 + (sh[2] - hp[2]) ^ 2)
  p.root.x, p.root.y = (opt.ox or 0) * bu, (opt.oy or 0) * bu + math.max(0, 1 - h) * 0.6 * bu
  p.root.sx = opt.back and -1 or 1
  -- art choices
  p.variants = {}
  local up = math.min(j[15][2], j[16][2]) < sh[2]
  if j[15][2] < sh[2] then p.variants.handL = "open" end
  if j[16][2] < sh[2] then p.variants.handR = "open" end
  p.drawOrder = up and "armsFront" or "default"
  -- reaching low (knees / toes): arms in front too, so the hands show
  if math.max(j[15][2], j[16][2]) > hp[2] + 0.2 and h < 0.85 then p.drawOrder = "armsFront" end
  p.hide = {}
  if opt.back then
    p.variants.head, p.variants.torso, p.variants.earL, p.variants.earR = "back", "back", "back", "back"
    p.hide = {"eyes", "mouth"}; p.drawOrder = "back"
  end
  p.variants.eyes = opt.eyes; p.variants.mouth = opt.mouth or "smile"
  return p
end

return C
