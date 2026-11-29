local W = require("warmup_checker")
local function person(wristY)   -- standing child, torso 0.12, shoulders at y 0.35
  local p = {}; for i = 1, 33 do p[i] = {x = 0.5, y = 0.5, visibility = 0.95} end
  local function set(i, x, y) p[i + 1] = {x = x, y = y, visibility = 0.95} end
  set(0, 0.5, 0.29); set(7, 0.52, 0.29); set(8, 0.48, 0.29)
  set(11, 0.53, 0.35); set(12, 0.47, 0.35); set(23, 0.52, 0.47); set(24, 0.48, 0.47)
  set(25, 0.52, 0.55); set(26, 0.48, 0.55); set(27, 0.52, 0.63); set(28, 0.48, 0.63)
  set(15, 0.56, wristY); set(16, 0.44, wristY)
  return p
end
local c = W.new(); c:start({id = "up"}, 0)
local t, st = 0, nil
for i = 1, 10 do st = c:update(person(0.45), t); t = t + 33 end      -- hands down: nothing
assert(not st.done)
for i = 1, 20 do st = c:update(person(0.22), t); t = t + 33 end      -- hands up held ~0.66 s
assert(st.done, "hands up should be detected after 0.5 s hold")
c:start({id = "down"}, t); for i = 1, 20 do st = c:update(person(0.45), t); t = t + 33 end
assert(st.done)
print("WARMUP OK")
