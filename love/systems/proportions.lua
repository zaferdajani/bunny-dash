-- Real-body corrections for the cut-out characters (pure Lua).
--
-- 1. ARM LENGTH. The pack's chibi characters have a head about twice as tall as an arm is long, so even an arm
--    pointing straight up only reached the ears: "hands up" read as "hands on head", hands could not go above
--    the head and a high five could not be shown. Arms are lengthened (the art stretches along the limb only:
--    tubes with round ends stretch cleanly) so the hands reach where a real child's hands go.
-- 2. TOUCH POSES BY TARGET (inverse kinematics). "Hands on head", "shoulders", "knees", "toes" and the face are
--    defined by WHERE THE HANDS ARE, then the elbow and shoulder angles are solved, elbows bending outward like
--    a real elbow. So a hand can never look like it touches the wrong body part.
-- 3. JOINT LIMITS. Elbows and knees bend one way only, inside a real range.
-- 4. SHOULDERS RISE when an arm goes above shoulder height, as a real shoulder does.
local Cut = require("cutrig")
local P = {}
local function clamp(v, a, b) return math.max(a, math.min(b, v)) end

P.ARM = 1.7           -- arm length factor with the arm RAISED (hands clear the head with the arms straight up)
P.ARM_DOWN = 1.0      -- arm length factor with the arm HANGING: the arms as the artist drew them. The chibi legs are
                      -- short, so a 1.7 arm hanging down reached the shoes (seen in the high-five render)
-- the stretch follows how high the arm is: as drawn hanging (<= 40 deg), 1.7 from 120 deg up, smooth in between
function P.armFactor(upperArmAngle)
  local t = clamp((math.abs(upperArmAngle or 0) - 40) / 80, 0, 1)
  t = t * t * (3 - 2 * t)
  return P.ARM_DOWN + (P.ARM - P.ARM_DOWN) * t
end
P.LEG = 1.15          -- thigh + shin length factor
-- Seen from the front, a real elbow or knee can look bent either way (it depends how the limb is turned), so the
-- limit is on HOW FAR it folds: a real elbow folds to about 150 deg, a knee to about 150 deg. Which way an elbow
-- bends in the authored poses is fixed by the solver below (always outward).
P.LIMITS = {lowerArmL = {-162, 162}, lowerArmR = {-162, 162}, lowerLegL = {-150, 150}, lowerLegR = {-150, 150}}
P.SHOULDER_LIFT = 6   -- rig units the shoulder rises with an arm straight up

local function deg(dx, dy) return math.deg(math.atan2(-dx, dy)) end       -- pack convention: 0 = hanging down
local function wrap(a) while a > 180 do a = a - 360 end; while a < -180 do a = a + 360 end; return a end

-- scale, limits and shoulder lift; returns a NEW pose (the input is never changed)
function P.apply(rig, pose)
  local p = Cut.copy(pose)
  p.scale = p.scale or {}
  for _, side in ipairs({"L", "R"}) do
    local f = P.armFactor(pose.angles["upperArm" .. side])
    for _, part in ipairs({"upperArm" .. side, "lowerArm" .. side}) do
      local s = (pose.scale and pose.scale[part]) or {1, 1}; p.scale[part] = {s[1], s[2] * f}
    end
  end
  for _, part in ipairs({"upperLegL", "lowerLegL", "upperLegR", "lowerLegR"}) do
    local s = (pose.scale and pose.scale[part]) or {1, 1}; p.scale[part] = {s[1], s[2] * P.LEG}
  end
  for part, lim in pairs(P.LIMITS) do if p.angles[part] then p.angles[part] = clamp(p.angles[part], lim[1], lim[2]) end end
  for _, side in ipairs({"L", "R"}) do
    local part = "upperArm" .. side
    local lift = clamp((math.abs(p.angles[part] or 0) - 90) / 80, 0, 1) * P.SHOULDER_LIFT
    if lift > 0 and rig.byName[part] then
      local off = rig.byName[part].offset
      p.offsets[part] = {off[1] + (side == "L" and -1 or 1) * lift * 0.3, off[2] - lift}
    end
  end
  return p
end

local function rotOf(m) return math.deg(math.atan2(m[2], m[1])) end     -- world rotation of an fk matrix

-- place one hand at a target point (rig space, y down), elbow bending outward; changes pose in place
function P.reach(rig, pose, side, tx, ty)
  for _ = 1, 8 do                                    -- shoulder lift and arm stretch depend on the result: iterate
    local q = P.apply(rig, pose)
    local N = Cut.fk(rig, q)
    local up, low = "upperArm" .. side, "lowerArm" .. side
    local sx, sy = N[up][5], N[up][6]
    local f = P.armFactor(pose.angles[up])
    local L1 = math.abs(rig.byName[low].offset[2]) * f
    local L2 = math.abs(rig.byName["hand" .. side].offset[2]) * f
    local dx, dy = tx - sx, ty - sy
    local d = clamp(math.sqrt(dx * dx + dy * dy), math.abs(L1 - L2) + 0.5, L1 + L2 - 0.01)
    local phi = math.atan2(dy, dx)
    local a = math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1))
    local best
    for _, sgn in ipairs({1, -1}) do
      local ex, ey = sx + L1 * math.cos(phi + sgn * a), sy + L1 * math.sin(phi + sgn * a)
      local out = (side == "L") and -ex or ex                         -- elbow away from the body's midline
      if not best or out > best.out then best = {ex = ex, ey = ey, out = out} end
    end
    local hx, hy = sx + d * math.cos(phi), sy + d * math.sin(phi)
    local wUp = deg(best.ex - sx, best.ey - sy)
    local wLow = deg(hx - best.ex, hy - best.ey)
    local parent = rotOf(N.torso)
    pose.angles[up] = wrap(wUp - parent)
    pose.angles[low] = wrap(wLow - wUp)
  end
  return pose
end

-- the teaching poses, rebuilt by where the hands must be
P.TOUCH = {
  -- palms on the crown of the head (upright: a child does not crouch to touch their head)
  hands_on_head = function(N) return Cut.pt(N.head, -34, -78), Cut.pt(N.head, 34, -78) end,
  -- palm resting on top of the shoulder (a real elbow folds at most ~150 deg, so not on the joint itself)
  shoulders = function(N) return {N.upperArmL[5] - 4, N.upperArmL[6] - 16}, {N.upperArmR[5] + 4, N.upperArmR[6] - 16} end,
  knees = function(N) return {N.lowerLegL[5] - 4, N.lowerLegL[6] - 2}, {N.lowerLegR[5] + 4, N.lowerLegR[6] - 2} end,
  toes = function(N) return {N.footL[5] - 6, N.footL[6] + 6}, {N.footR[5] + 6, N.footR[6] + 6} end,
  face = function(N) return Cut.pt(N.head, -42, -38), Cut.pt(N.head, 42, -38) end,
}

function P.teach(rig)
  if rig._taught then return rig end
  local poses = rig.poses
  -- hands up: arms straight up, nearly vertical, open palms
  local hu = poses.hands_up
  hu.angles.upperArmL, hu.angles.lowerArmL, hu.angles.upperArmR, hu.angles.lowerArmR = 170, 4, -170, -4
  -- high five: ONE arm raised high, open palm facing forward, the other relaxed
  local hf = poses.high_five
  hf.angles.upperArmR, hf.angles.lowerArmR = -160, -10
  -- touch poses: solve the arms for each target
  for name, fn in pairs(P.TOUCH) do
    local p = poses[name] or Cut.copy(poses.idle)
    local N = Cut.fk(rig, P.apply(rig, p))
    local l, r = fn(N)
    -- reaching knees or toes: bend forward. Seen from the front the torso shortens and the shoulders and head come
    -- down toward the hips; bend only as far as needed for the hands to reach (like a child does).
    local reachMax = (math.abs(rig.byName.lowerArmL.offset[2]) + math.abs(rig.byName.handL.offset[2])) * P.ARM_DOWN - 6
    local function far()
      local q = P.apply(rig, p); local M = Cut.fk(rig, q); l, r = fn(M)
      return math.max(math.sqrt((l[1] - M.upperArmL[5]) ^ 2 + (l[2] - M.upperArmL[6]) ^ 2),
                      math.sqrt((r[1] - M.upperArmR[5]) ^ 2 + (r[2] - M.upperArmR[6]) ^ 2))
    end
    p.scale = p.scale or {}
    local sy = (p.scale.torso and p.scale.torso[2]) or 1
    local bends = (name == "knees" or name == "toes")   -- only reaching DOWN bends the body
    while bends and far() > reachMax and sy > 0.35 do
      sy = sy - 0.03
      local sx0 = (p.scale.torso and p.scale.torso[1]) or 1
      p.scale.torso = {sx0, sy}
      p.angles.head = 8                                 -- the head tips forward a little
    end
    P.reach(rig, p, "L", l[1], l[2]); P.reach(rig, p, "R", r[1], r[2])
    p.drawOrder = "armsFront"
    poses[name] = p
  end
  rig._taught = true
  return rig
end

return P
