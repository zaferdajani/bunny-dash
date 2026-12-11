-- Character pack rig: forward kinematics, pose <-> body-joint round trip, blending.
package.path = "systems/?.lua;lib/?.lua;" .. package.path
local C = require("cutrig")
local function read(p) local f = assert(io.open(p)); local s = f:read("*a"); f:close(); return s end
local LIMBS = {"upperArmL", "lowerArmL", "upperArmR", "lowerArmR", "upperLegL", "lowerLegL", "upperLegR", "lowerLegR"}
for _, who in ipairs({"bunny", "bear", "me", "girl_pigtails", "girl_puff", "boy_fringe", "boy_curly", "teen_girl", "teen_boy", "mom_hijab", "mom", "dad", "kitten", "puppy", "panda", "fox", "elephant", "lion", "penguin", "duckling", "piglet", "unicorn"}) do
  local rig = C.load(read("assets/characters/" .. who .. "/rig.json"))
  local bu = C.bodyUnit(rig)
  assert(bu > 30 and bu < 80, "torso length " .. bu)
  local n, worst, worstName = 0, 0, ""
  for name, pose in pairs(rig.poses) do
    if not name:match("turn") then
      local j, ox, oy = C.toJoints(rig, pose)
      local back = C.fromJoints(rig, j, rig.poses.idle, {ox = ox, oy = oy})
      -- the drawn result must match: every limb segment points the same way
      local j2 = C.toJoints(rig, back)
      for _, seg in ipairs({{11, 13}, {13, 15}, {12, 14}, {14, 16}, {23, 25}, {25, 27}, {24, 26}, {26, 28}}) do
        local a1 = math.deg(math.atan2(j[seg[2]][2] - j[seg[1]][2], j[seg[2]][1] - j[seg[1]][1]))
        local a2 = math.deg(math.atan2(j2[seg[2]][2] - j2[seg[1]][2], j2[seg[2]][1] - j2[seg[1]][1]))
        local d = math.abs((a1 - a2 + 180) % 360 - 180)
        if d > worst then worst, worstName = d, name .. "." .. seg[1] .. "-" .. seg[2] end
      end
      n = n + 1
    end
  end
  print(string.format("%-5s %d poses round-trip: worst limb error %.2f deg (%s)", who, n, worst, worstName))
  assert(worst < 1.0, who .. " round trip")
  -- blending: halfway between idle and hands_up is halfway in every angle; art switches at 0.5
  local b = C.blend(rig.poses.idle, rig.poses.hands_up, 0.25)
  assert(math.abs(b.angles.upperArmL - (rig.poses.idle.angles.upperArmL * 0.75 + rig.poses.hands_up.angles.upperArmL * 0.25)) < 1e-9)
  assert(b.drawOrder == rig.poses.idle.drawOrder and C.blend(rig.poses.idle, rig.poses.hands_up, 0.6).drawOrder == rig.poses.hands_up.drawOrder)
  -- standing feet on the ground: the ankles of idle sit at conventions.ankleY
  local N = C.fk(rig, rig.poses.idle)
  assert(math.abs(N.footL[6] - rig.conventions.ankleY) < 1.5, "ankle y " .. N.footL[6])
end
-- the easing curves
assert(C.ease("outBack", 1) == 1 and math.abs(C.ease("inOutSine", 0.5) - 0.5) < 1e-12 and C.ease("outBack", 0.8) > 1, "outBack overshoots")
print("CUTRIG OK")
