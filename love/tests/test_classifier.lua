-- Synthetic test: a 105 cm child, torso 0.12 of the image, 30 fps.
package.path = "?.lua;" .. package.path
local C = require("classifier")
local function skel(cx, sh, hip, liftL, liftR)
  local torso = hip - sh
  local p = {}
  for i = 1, 33 do p[i] = {x = cx, y = 0.5, visibility = 1} end
  local function set(i, x, y) p[i + 1] = {x = x, y = y, visibility = 1} end
  local w = torso * 0.25
  set(0, cx, sh - torso * 0.5); for i = 1, 6 do set(i, cx, sh - torso * 0.55) end
  set(7, cx + 0.02, sh - torso * 0.5); set(8, cx - 0.02, sh - torso * 0.5)
  set(11, cx + w, sh); set(12, cx - w, sh); set(23, cx + w * 0.7, hip); set(24, cx - w * 0.7, hip)
  set(13, cx + w, sh + torso * 0.4); set(14, cx - w, sh + torso * 0.4); set(15, cx + w, sh + torso * 0.8); set(16, cx - w, sh + torso * 0.8)
  set(25, cx + w * 0.6, hip + torso * 0.55); set(26, cx - w * 0.6, hip + torso * 0.55)
  local g = hip + torso * 1.2
  set(27, cx + w * 0.6, g - liftL); set(28, cx - w * 0.6, g - liftR)
  set(29, cx + w * 0.6, g - liftL + 0.005); set(30, cx - w * 0.6, g - liftR + 0.005)
  set(31, cx + w * 0.7, g - liftL + 0.008); set(32, cx - w * 0.7, g - liftR + 0.008)
  return p
end
local function run(name, fn, frames)
  local c = C.new(); local t = 0
  for i = 1, 60 do c:addCalibFrame(skel(0.5, 0.35, 0.47, 0, 0), t); t = t + 33 end
  assert(c:calibrate(), "calibrate")
  local jumps, lanes, ducks = 0, {}, 0
  for i = 1, frames do
    for _, e in ipairs(c:update(fn(i), t)) do
      if e.type == "jump" then jumps = jumps + 1 elseif e.type == "lane" then lanes[#lanes + 1] = e.lane elseif e.type == "duck" and e.on then ducks = ducks + 1 end
    end
    t = t + 33
  end
  print(string.format("%-28s jumps=%d ducks=%d lanes=%s", name, jumps, ducks, table.concat(lanes, ",")))
  return jumps, ducks, lanes
end
-- bodyH ~ nose..feet = (0.35-0.06) .. 0.614 => ~0.33 image; a 3% hop = ~0.01 image units
local function hop(amp) return function(i)
  local ph = (i - 10) % 30; local lift = 0
  if i >= 10 and ph < 6 then lift = amp * math.sin(ph / 6 * math.pi) end
  return skel(0.5, 0.35 - lift, 0.47 - lift, lift, lift) end end
local j = run("stand still", function() return skel(0.5, 0.35, 0.47, 0, 0) end, 90); assert(j == 0)
j = run("3 small hops (~4% height)", hop(0.013), 90); assert(j == 3, "expected 3 hops")
j = run("march (one foot at a time)", function(i) local a = (i % 10 < 5) and 0.03 or 0; local b2 = (i % 10 >= 5) and 0.03 or 0; return skel(0.5, 0.35, 0.47, a, b2) end, 90); assert(j == 0, "march must not jump")
local _, d = run("squat", function(i) local dd = (i > 10 and i < 40) and 0.06 or 0; return skel(0.5, 0.35 + dd, 0.47 + dd * 0.4, 0, 0) end, 60); assert(d == 1)
local _, _, l = run("step to own left (img right)", function(i) return skel(i > 10 and 0.58 or 0.5, 0.35, 0.47, 0, 0) end, 40); assert(l[1] == -1)
print("ALL OK")
