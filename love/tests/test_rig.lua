-- Every warm-up move completes when a synthetic child performs the Bunny's own demo (no fail path needed).
require("tests.packpose")
package.path = "systems/?.lua;" .. package.path
local R = require("rig")
local W = require("warmup_checker")
local C = require("classifier")
assert(#R.ROUTINE == 11)
for name, keys in pairs(R.DEMOS) do for i = 2, #keys do assert(keys[i][1] >= keys[i - 1][1], name .. " keys sorted") end end
-- the real camera picture is 16:9 landscape (the checks measure in picture units, like the web game)
local function person(r, o) o = o or {}; o.ar = o.ar or 16 / 9; return R.toLandmarks(r, o) end
local results = {}
for idx, m in ipairs(R.ROUTINE) do
  local cls = C.new(); local wc = W.new(); local t = 0
  for _ = 1, 60 do cls:addCalibFrame(person(R.P.STAND), t); t = t + 33 end
  assert(cls:calibrate(), "calibrate")
  wc:start(m, t)
  local st, demoName = nil, (m.song and "head") or m.id
  local t0 = t
  for f = 1, 300 do                      -- up to 10 s, 30 fps
    local tt = (t - t0) / 1000
    local lm
    if m.kind == "hold" then lm = person(R.HOLD[m.id])
    else lm = person(R.demo(demoName, tt)) end
    local ev = cls:update(lm, t)
    st = wc:update(lm, t, ev, cls)
    t = t + 33
    if st.done then break end
  end
  results[#results + 1] = string.format("%-14s %s (%s, %.1f s)", m.en, st.done and "done" or "NOT DONE", st.why or "-", (t - t0) / 1000)
  assert(st.done, m.en .. " should complete from the demo")
end
print(table.concat(results, "\n"))
print("RIG OK")
