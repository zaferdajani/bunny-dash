-- Live body -> character pose, and "how close is this pose to Bunny's?" (pure Lua, testable).
-- Character poses use the warm-up rig space: body units (torso = 1), origin hip middle, y DOWN,
-- x MIRROR space (the child's own left shoulder on screen-left), so a child copying Bunny like a mirror matches.
local Rig = require("rig")
local P = {}

local function vis(lm, i) local p = lm and lm[i + 1]; return p and (p.visibility or 1) or 0 end

-- landmarks (raw camera, 0..1) -> rig pose. aspect = camera w/h (x is converted to square units).
-- torso = the body ruler in image-y units (use a stable value, e.g. a recent high percentile).
-- base (optional): standing hip middle {x, y}; when given, ox/oy tell how far he moved (body units).
function P.fromLandmarks(lm, aspect, torso, base)
  if not lm or not lm[12] or not lm[24] then return nil end
  aspect = aspect or 16 / 9
  local hx = (lm[24].x + lm[25].x) / 2
  local hy = (lm[24].y + lm[25].y) / 2
  torso = torso or math.abs((lm[12].y + lm[13].y) / 2 - hy)
  if torso < 0.01 then return nil end
  local pose = {}
  for _, j in ipairs(Rig.J) do
    local p = lm[j + 1]
    pose[j] = {-(p.x - hx) * aspect / torso, (p.y - hy) / torso}
  end
  local r = {pose = pose, ox = 0, oy = 0, sx = 1, torso = torso, hip = {hx, hy}}
  if base then r.ox = -(hx - base[1]) * aspect / torso; r.oy = (hy - base[2]) / torso end
  -- facing away (turned around): shoulders swap sides in the picture -> show the character's back
  local w = lm[12].x - lm[13].x
  if w < 0 or vis(lm, 0) < 0.3 then r.sx = -1 end
  return r
end

-- segments that carry a pose: arms count double (most moves are arm moves for a small child)
P.SEGMENTS = {{11, 13, 2}, {13, 15, 2}, {12, 14, 2}, {14, 16, 2}, {23, 25, 1}, {25, 27, 1}, {24, 26, 1}, {26, 28, 1}}

local function angle(pose, a, b) return math.atan2(pose[b][2] - pose[a][2], pose[b][1] - pose[a][1]) end
local function adiff(x, y) local d = math.abs(x - y) % (2 * math.pi); return d > math.pi and 2 * math.pi - d or d end

-- 0..1: how well `live` copies `target`. Each limb segment scores 1 when parallel, 0 at 90° or more apart.
-- Segments are weighted by how much the TARGET changes them from standing (the part that makes the move),
-- so standing still never "copies" a dance move just because the legs match.
function P.similarity(live, target, ref)
  ref = ref or Rig.P.STAND
  local sum, w = 0, 0
  for _, s in ipairs(P.SEGMENTS) do
    local d = adiff(angle(live, s[1], s[2]), angle(target, s[1], s[2]))
    local change = math.min(1, adiff(angle(target, s[1], s[2]), angle(ref, s[1], s[2])) / (math.pi / 4))
    local wt = s[3] * (0.15 + change)
    sum = sum + math.max(0, 1 - d / (math.pi / 2)) * wt; w = w + wt
  end
  -- bending down (knees, toes) lowers the shoulders toward the hips: compare that height too
  local function shY(p) return (p[11][2] + p[12][2]) / 2 end
  local bend = math.min(1, math.abs(shY(target) - shY(ref)) / 0.4)
  local wt = 0.5 + 4 * bend
  sum = sum + math.max(0, 1 - math.abs(shY(live) - shY(target)) / 0.6) * wt; w = w + wt
  return sum / w
end

-- smooth a live pose a little (puppets should not shiver): exponential, per joint
function P.smooth(prev, cur, k)
  if not prev then return cur end
  local o = {pose = {}, ox = prev.ox + (cur.ox - prev.ox) * k, oy = prev.oy + (cur.oy - prev.oy) * k, sx = cur.sx, torso = cur.torso, hip = cur.hip}
  for _, j in ipairs(Rig.J) do
    local a, b = prev.pose[j], cur.pose[j]
    o.pose[j] = {a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k}
  end
  return o
end

-- a stable body ruler: 90th percentile of the shoulder-hip distance over the last 3 s
function P.ruler()
  local R = {hist = {}}
  function R:update(lm, t)
    local sy = (lm[12].y + lm[13].y) / 2; local hy = (lm[24].y + lm[25].y) / 2
    local sx = (lm[12].x + lm[13].x) / 2; local hx = (lm[24].x + lm[25].x) / 2
    local tor = math.sqrt((sx - hx) ^ 2 + (sy - hy) ^ 2)
    self.hist[#self.hist + 1] = {t = t, v = tor}
    while #self.hist > 0 and t - self.hist[1].t > 3000 do table.remove(self.hist, 1) end
    local s = {}; for i, e in ipairs(self.hist) do s[i] = e.v end; table.sort(s)
    self.value = math.max(0.02, s[math.floor(#s * 0.9) + 1] or tor)
    return self.value
  end
  return R
end

return P
