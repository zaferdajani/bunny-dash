-- Real-body corrections: idempotent (applying to a fresh copy every frame never drifts), joint limits hold,
-- and with the corrected arms a "hands up" pose puts the hands ABOVE the top of the head.
package.path = "systems/?.lua;lib/?.lua;" .. package.path
local C = require("cutrig")
local Prop = require("proportions")
local function read(p) local f = assert(io.open(p)); local s = f:read("*a"); f:close(); return s end
for _, who in ipairs({"bunny", "bear", "me", "girl_pigtails", "girl_puff", "boy_fringe", "boy_curly", "teen_girl", "teen_boy", "mom_hijab", "mom", "dad", "kitten", "puppy", "panda", "fox", "elephant", "lion", "penguin", "duckling", "piglet", "unicorn"}) do
  local rig = C.load(read("assets/characters/" .. who .. "/rig.json"))
  Prop.teach(rig)
  local orig = rig.byName.upperArmL.offset[2]
  local first
  for frame = 1, 50 do
    local p = Prop.apply(rig, rig.poses.hands_up)
    local N = C.fk(rig, p)
    if frame == 1 then first = N.handL[6] end
    assert(math.abs(N.handL[6] - first) < 1e-9, who .. ": drifts over frames")
  end
  assert((rig.poses.hands_up.offsets or {}).upperArmL == nil and rig.byName.upperArmL.offset[2] == orig, who .. ": the source pose was changed")
  -- hands above the head top (head pivot sits 54 above the hips' torso pivot; the head art is ~95 units tall)
  local p = Prop.apply(rig, rig.poses.hands_up)
  local N = C.fk(rig, p)
  local headTop = C.pt(N.head, 0, -95)[2]
  -- fingertips: the far end of the open-hand art from the wrist pivot
  local function tip(Nm, side)
    local part = rig.byName["hand" .. side]; local v = part.variants and part.variants.open or part
    local len = (v.size[2] - v.pivot[2]) / (rig.pngScale or 2)
    return C.pt(Nm["hand" .. side], 0, len)
  end
  local raw = C.fk(rig, rig.poses.idle)
  local tl, tr = tip(N, "L"), tip(N, "R")
  print(string.format("%-5s hands_up: fingertips y %.0f / %.0f, head top %.0f", who, tl[2], tr[2], headTop))
  assert(tl[2] < headTop - 8 and tr[2] < headTop - 8, who .. ": hands must clear the head")
  -- arms hanging straight down: no longer than the artist drew them (fingertips near the knee), never at the shoes
  local hang = C.copy(rig.poses.idle); hang.angles.upperArmL, hang.angles.lowerArmL, hang.angles.upperArmR, hang.angles.lowerArmR = 0, 0, 0, 0
  local Nh = C.fk(rig, Prop.apply(rig, hang))
  local ht, hip, knee = tip(Nh, "L")[2], Nh.upperLegL[6], Nh.lowerLegL[6]
  print(string.format("      arms hanging: fingertips y %.0f, hip %.0f, knee %.0f", ht, hip, knee))
  assert(ht > hip and ht < knee + 10, who .. ": a hanging hand must not reach down past the knee")
  -- every touch pose puts the hands within 6 units of their target (the IK really reaches)
  for name, fn in pairs(Prop.TOUCH) do
    local q = Prop.apply(rig, rig.poses[name]); local M = C.fk(rig, q); local l, r = fn(M)
    local dl = math.sqrt((M.handL[5] - l[1]) ^ 2 + (M.handL[6] - l[2]) ^ 2)
    local dr = math.sqrt((M.handR[5] - r[1]) ^ 2 + (M.handR[6] - r[2]) ^ 2)
    print(string.format("      %-14s hand to target: L %.1f  R %.1f units", name, dl, dr))
    assert(dl < 6 and dr < 6, who .. " " .. name .. ": hands do not reach the target")
    -- elbows bend outward (elbow farther from the midline than the shoulder-hand line)
    for _, sd in ipairs({"L", "R"}) do
      local sh, el, ha = M["upperArm" .. sd], M["lowerArm" .. sd], M["hand" .. sd]
      local cross = (ha[5] - sh[5]) * (el[6] - sh[6]) - (ha[6] - sh[6]) * (el[5] - sh[5])
      local mx = (sh[5] + ha[5]) / 2
      assert((sd == "L" and el[5] <= mx + 1) or (sd == "R" and el[5] >= mx - 1), who .. " " .. name .. " " .. sd .. ": elbow bends inward")
    end
  end
  -- joint limits: a backwards elbow is clamped
  local bad = C.copy(rig.poses.idle); bad.angles.lowerArmL = -175; bad.angles.lowerLegL = 170
  bad = Prop.apply(rig, bad)
  assert(math.abs(bad.angles.lowerArmL) <= 162 and math.abs(bad.angles.lowerLegL) <= 162, who .. ": joints fold at most 162 deg")
  assert(rig.poses.idle.angles.lowerArmL == -5, who .. ": the idle pose was changed")
end
print("PROPORTIONS OK")
