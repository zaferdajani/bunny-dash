-- Pose mapping, pose matching, exercise counters and the two-player helpers.
require("tests.packpose")
package.path = "systems/?.lua;" .. package.path
local Rig = require("rig")
local Pose = require("pose")
local Ex = require("reps")
local Fam = require("duo")
local C = require("classifier")
local W = require("warmup_checker")
local function close(a, b, e) return math.abs(a - b) < (e or 1e-6) end

-- 1. landmarks -> rig pose is the inverse of rig -> landmarks (the puppet copies the child exactly)
for name, p in pairs(Rig.P) do
  local lm = Rig.toLandmarks({pose = p}, {cx = 0.5, cy = 0.55, scale = 0.2, ar = 16 / 9})
  local r = Pose.fromLandmarks(lm, 16 / 9, 0.2)
  for _, j in ipairs(Rig.J) do
    assert(close(r.pose[j][1], p[j][1] - (p[23][1] + p[24][1]) / 2, 1e-9) and close(r.pose[j][2], p[j][2] - (p[23][2] + p[24][2]) / 2, 1e-9), name .. " joint " .. j)
  end
end
-- side step and jump show up as ox / oy
local lm = Rig.toLandmarks({pose = Rig.P.STAND, ox = -1.5, oy = -0.2}, {scale = 0.2, ar = 16 / 9})
local r = Pose.fromLandmarks(lm, 16 / 9, 0.2, {0.5, 0.55})
assert(close(r.ox, -1.5, 1e-9) and close(r.oy, -0.2, 1e-9), "offsets")
-- turned around -> back view
lm = Rig.toLandmarks({pose = Rig.P.STAND, sx = -1}, {scale = 0.2}); assert(Pose.fromLandmarks(lm, 1, 0.2).sx == -1, "back view")

-- 2. similarity: same pose 1; every dance move is clearly different from standing still
assert(close(Pose.similarity(Rig.P.UP, Rig.P.UP), 1))
local worstSelf, bestOther = 1, 0
for _, m in ipairs(Rig.DANCE) do
  local s = Pose.similarity(Rig.P.STAND, Rig.P[m[1]])
  if s > bestOther then bestOther = s end
end
print(string.format("dance move vs standing still: best %.2f (must stay under the 0.72 'copied it' line)", bestOther))
assert(bestOther < 0.72, "standing still must not count as dancing")
for _, a in ipairs({"HEAD", "SHOULD", "KNEES", "TOES", "FACE"}) do
  for _, b in ipairs({"HEAD", "SHOULD", "KNEES", "TOES", "FACE"}) do
    if a ~= b then assert(Pose.similarity(Rig.P[a], Rig.P[b]) < 0.95, a .. " vs " .. b .. " too similar") end
  end
end
-- a sloppy copy (arms 25° off) still counts
local sloppy = {}; for j, v in pairs(Rig.P.UP) do sloppy[j] = {v[1], v[2]} end
sloppy[15] = {-1.0, -2.05}; sloppy[16] = {1.0, -2.05}
assert(Pose.similarity(sloppy, Rig.P.UP) > 0.8, "sloppy copy " .. Pose.similarity(sloppy, Rig.P.UP))

-- 3. sing-along parts: the "face" check fires on FACE only
for _, part in ipairs({"head", "shoulders", "knees", "toes", "face"}) do
  local w = W.new()
  for target, pose in pairs(Rig.PART_POSE) do
    local lm2 = Rig.toLandmarks({pose = pose}, {scale = 0.2, ar = 16 / 9})
    local hit = w:test(part, lm2, 0.2)
    if target == part then assert(hit, part .. " detected on its own pose") end
  end
end
local w = W.new(); assert(not w:test("face", Rig.toLandmarks({pose = Rig.P.STAND}, {scale = 0.2}), 0.2), "face not on standing")

-- 4. exercise counters: 10 jumping jacks -> 10; arms; squats/hops/sides via classifier events
local function reps(id, seq, n)
  local e = Ex.new(id); local cls = C.new(); local t = 0
  for _ = 1, 60 do cls:addCalibFrame(Rig.toLandmarks({pose = Rig.P.STAND}, {scale = 0.2, ar = 16 / 9}), t); t = t + 33 end
  assert(cls:calibrate())
  for rep = 1, n do
    for _, step in ipairs(seq) do
      for f = 1, step[2] do
        local lm2 = Rig.toLandmarks({pose = Rig.P[step[1]], ox = step.ox or 0, oy = (step.hop and f <= 6) and -0.12 * math.sin(f / 6 * math.pi) or (Rig.OY[step[1]] or 0)}, {scale = 0.2, ar = 16 / 9})
        e:update(lm2, 0.2, cls:update(lm2, t)); t = t + 33
      end
    end
  end
  return e.count
end
assert(reps("jacks", {{"JACK", 12}, {"STAND", 12}}, 10) == 10, "jacks")
assert(reps("arms", {{"UP", 12}, {"STAND", 12}}, 10) == 10, "arms")
assert(reps("hops", {{"STAND", 18, hop = true}}, 10) == 10, "hops")
assert(reps("squats", {{"TOES", 15}, {"STAND", 20}}, 5) == 5, "squats")
assert(reps("sides", {{"STAND", 15, ox = -1.6}, {"STAND", 15, ox = 1.6}}, 3) == 6, "sides")
-- arm waving and hands on head are not jumping jacks
assert(reps("jacks", {{"UP", 12}, {"STAND", 12}}, 5) == 0, "arms alone are not jacks")

-- 5. two players
local A = Rig.toLandmarks({pose = Rig.P.TPOSE}, {cx = 0.8, scale = 0.2, ar = 16 / 9})
local B = Rig.toLandmarks({pose = Rig.P.TPOSE}, {cx = 0.2, scale = 0.2, ar = 16 / 9})
local p1, p2 = Fam.assign({B, A}); assert(p1 == A and p2 == B, "player 1 = screen-left = larger raw x")
local far = Fam.handsTouch(A, B, 16 / 9, 0.2)
-- arms out at shoulder height (T-pose) touching is NOT a high five
local A2 = Rig.toLandmarks({pose = Rig.P.TPOSE}, {cx = 0.5 + 0.1575, scale = 0.2, ar = 16 / 9})
local B2 = Rig.toLandmarks({pose = Rig.P.TPOSE}, {cx = 0.5 - 0.1575, scale = 0.2, ar = 16 / 9})
assert(Fam.handsTouch(A2, B2, 16 / 9, 0.2) > 1.2, "hands held out at shoulder height are not a high five")
-- one hand raised each, walking together: the raised palms meet
local near, nearCx = math.huge, nil
for _, pa in ipairs({Rig.P.HIFIVE_A, Rig.P.HIFIVE_B}) do for _, pb in ipairs({Rig.P.HIFIVE_A, Rig.P.HIFIVE_B}) do
  for k = 0, 40 do
    local dx = 0.3 - k * 0.005                       -- bodies stay at least 0.2 of the frame apart
    local d = Fam.handsTouch(Rig.toLandmarks({pose = pa}, {cx = 0.5 + dx, scale = 0.2, ar = 16 / 9}),
                             Rig.toLandmarks({pose = pb}, {cx = 0.5 - dx, scale = 0.2, ar = 16 / 9}), 16 / 9, 0.2)
    if d < near then near, nearCx = d, dx end
  end
end end
assert(near < 0.45, "raised hands meeting must count")
print(string.format("high five: raised palms meet at %.2f S (players %.3f apart each side)", near, nearCx))
local hf = Fam.highFive(); assert(not hf:update(far)); assert(hf:update(near)); assert(not hf:update(near), "one touch counted once")
assert(not hf:update(0.8)); hf:update(far); assert(hf:update(near) and hf.count == 2)
local tg = Fam.together(450); assert(not tg:jump(1, 1000)); assert(tg:jump(2, 1300)); assert(not tg:jump(1, 1350), "same pair once"); assert(not tg:jump(2, 3000))
local ch = Fam.challenge(2); ch:startMove(); ch:observe(1, 0.9); ch:observe(2, 0.75)
local who, got = ch:endMove(); assert(who == 1 and got[1] and got[2], "both get a star, closer one the crown")
ch:startMove(); ch:observe(1, 0.85); ch:observe(2, 0.86); who = ch:endMove(); assert(who == 0, "a tie has no crown")
print("MODES OK")
