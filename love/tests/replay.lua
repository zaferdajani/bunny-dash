-- Replay recorded camera-helper output (JSON lines) through the game's classifier, exactly like the run state.
-- usage: luajit tests/replay.lua <dump.jsonl> <calib_s> <hops_from_s> <hops_to_s> <still_to_s> [expected_hops]
package.path = "systems/?.lua;lib/?.lua;" .. package.path
local json = require("json")
local C = require("classifier")
local f, calibS, h0, h1, s1, want, hopcalTo = arg[1], tonumber(arg[2]), tonumber(arg[3]), tonumber(arg[4]), tonumber(arg[5]), tonumber(arg[6] or 10), tonumber(arg[7])
local frames = {}
for line in io.lines(f) do
  local m = json.decode(line)
  local lm = nil
  if not m.none and #m.l >= 132 then lm = {}; for i = 0, 32 do lm[i + 1] = {x = m.l[i*4+1], y = m.l[i*4+2], visibility = m.l[i*4+4]} end end
  frames[#frames + 1] = {lm = lm, ts = m.ts}
end
local c = C.new()
local hopJumps, stillJumps, lanes, ducks = 0, 0, 0, 0
local calibrated = false
for _, fr in ipairs(frames) do
  local s = fr.ts / 1000
  if s < calibS then c:addCalibFrame(fr.lm, fr.ts)
  else
    if not calibrated then
      calibrated = assert(c:calibrate(), "calibration failed on real landmarks")
      if hopcalTo then c:startHopCalib(fr.ts) end
    end
    if hopcalTo and c.hopOn and s >= hopcalTo then local e = c:finishHopCalib(); print(string.format("hop calibration: %d peaks, thresh %.4f vel %.3f", e.n, e.thresh or -1, e.vel or -1)) end
    for _, e in ipairs(c:update(fr.lm, fr.ts)) do
      if e.type == "jump" then if s >= h0 and s < h1 then hopJumps = hopJumps + 1 else stillJumps = stillJumps + 1 end
      elseif e.type == "hopcal" and e.event == "done" then print(string.format("hop calibration: %d peaks, thresh %.4f vel %.3f", e.n, e.thresh or -1, e.vel or -1))
      elseif e.type == "lane" then lanes = lanes + 1 elseif e.type == "duck" and e.on then ducks = ducks + 1 end
    end
  end
end
print(string.format("frames %d | hops detected %d / %d | false jumps %d | lane changes %d | ducks %d", #frames, hopJumps, want, stillJumps, lanes, ducks))
local pass = hopJumps >= math.ceil(want * 0.9) and stillJumps == 0 and lanes == 0 and ducks == 0
print(pass and "REPLAY PASS" or "REPLAY FAIL")
os.exit(pass and 0 or 1)
