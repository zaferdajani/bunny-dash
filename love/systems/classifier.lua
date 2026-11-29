-- Bunny Dash move classifier, ported 1:1 from src/2-classifier.js.
-- Input: 33 MediaPipe pose landmarks {x=,y=,visibility=} (1-based Lua index = MediaPipe index + 1),
--        raw (NOT mirrored) camera image coordinates 0..1, y down. t in milliseconds.
-- Output events: {type="jump"} | {type="duck", on=bool} | {type="lane", lane=-1|0|1}
--                | {type="hopcal", event="peak"|"done", ...}
local OneEuro = require("oneeuro")
local C = {}
C.__index = C

local SENS = {low = 1.35, normal = 1.0, high = 0.72}
local function lm_(lm, i) return lm[i + 1] end          -- MediaPipe index -> Lua table slot
local function median3(arr, x)
  arr[#arr + 1] = x; if #arr > 3 then table.remove(arr, 1) end
  local s = {}; for i = 1, #arr do s[i] = arr[i] end; table.sort(s)
  return s[math.floor(#s / 2) + 1]
end

function C.new(opts)
  local o = {sensitivity = "normal", flip = false, minVis = 0.35, footVis = 0.3}
  for k, v in pairs(opts or {}) do o[k] = v end
  return setmetatable({o = o, base = nil, calib = {}, state = "idle", zone = 0, cand = 0, candN = 0,
    duckN = 0, upN = 0, lastJump = -1e9, airEnd = -1e9, hist = {}, lastSeen = -1e9, pend = 0,
    hopThresh = nil, hopVel = nil, hopPeaks = {}, hopOn = false, hop = nil, filt = nil,
    rawCom = {}, rawHip = {}, rawSh = {}, debug = nil}, C)
end

function C:k() return SENS[self.o.sensitivity] or 1 end

local function vis(lm, i) local p = lm_(lm, i); if not p then return 0 end; return p.visibility or 1 end

-- Body features from one frame. Returns nil if shoulders/hips are not trustworthy.
function C:feat(lm)
  if not lm or #lm < 29 then return nil end
  local o = self.o
  local function v(i) return vis(lm, i) > o.minVis end
  local function fv(i) return vis(lm, i) > o.footVis end
  if not (v(11) and v(12) and v(23) and v(24)) then return nil end
  local L = function(i) return lm_(lm, i) end
  local sh  = (L(11).y + L(12).y) / 2
  local hip = (L(23).y + L(24).y) / 2
  local cx  = (L(11).x + L(12).x + L(23).x + L(24).x) / 4
  local torso = math.abs(hip - sh)
  if torso < 0.02 then return nil end                      -- a far child on the ultra-wide lens can be ~0.05 tall
  local footY = {}
  for _, i in ipairs({27, 28, 29, 30, 31, 32}) do if fv(i) then footY[#footY + 1] = L(i).y end end
  local maxFoot = -1; for _, y in ipairs(footY) do if y > maxFoot then maxFoot = y end end
  local feet = (fv(27) or fv(28)) and #footY >= 2 and maxFoot < 0.99
  local head = false
  for _, i in ipairs({0, 1, 4, 7, 8}) do if fv(i) and L(i).y > 0.01 then head = true end end
  local nose = v(0) and L(0).y or (fv(1) and L(1).y or (sh - torso * 0.5))
  local ankL = fv(27) and L(27).y or (fv(29) and L(29).y or (fv(31) and L(31).y or nil))
  local ankR = fv(28) and L(28).y or (fv(30) and L(30).y or (fv(32) and L(32).y or nil))
  local ank = (ankL and ankR) and (ankL + ankR) / 2 or (ankL or ankR)
  local headY = nose
  for _, i in ipairs({0, 1, 2, 4, 5}) do if vis(lm, i) > o.footVis and L(i).y < headY then headY = L(i).y end end
  local footLo = (#footY > 0) and maxFoot or ank
  local bodyH = (head and feet and footLo) and math.max(0.05, footLo - headY) or math.max(0.05, torso * 2.8)
  -- centre-of-mass proxy: hips carry most weight, ankles help confirm a hop
  local s, w = 0, 0
  local function add(y, wt) if y then s = s + y * wt; w = w + wt end end
  add(hip, 0.5); add(sh, 0.25); add(nose, 0.15); add(ank, feet and 0.1 or 0)
  local com = (w > 0) and s / w or hip
  return {sh = sh, hip = hip, cx = cx, torso = torso, full = feet and head, nose = nose,
          ank = ank, ankL = ankL, ankR = ankR, bodyH = bodyH, com = com, feetVis = (feet and ank ~= nil) or false}
end

function C:thresh()
  local s = self:k()
  local disp = (self.hopThresh or 0.030) * s
  local vel  = (self.hopVel or 0.17) * s
  return {disp = math.max(0.016, disp),                    -- fraction of standing body height (~3 cm on a 105 cm child)
          vel  = math.max(0.10, vel),                      -- body heights per second
          ank  = math.max(0.016, (self.hopThresh or 0.030) * 0.80 * s)}
end

function C:resetFilt(b, t)
  local f = function() return OneEuro.new(1.5, 0.45, 1.0) end
  self.filt = {hip = f(), sh = f(), nose = f(), ank = f(), com = f()}
  if not b then return end
  t = t or 0
  self.filt.hip:reset(b.hip, t); self.filt.sh:reset(b.sh, t)
  self.filt.nose:reset(b.nose or b.sh, t)
  self.filt.ank:reset(b.ank or (b.hip + b.torso), t)
  self.filt.com:reset(b.com or b.hip, t)
end

-- ---- stand-still calibration: call every frame for ~3 s while the child stands in the box ----
function C:addCalibFrame(lm, t)
  local f = self:feat(lm)
  if not f then return {seen = false, full = false, inBox = false} end
  f.t = t; self.calib[#self.calib + 1] = f
  while #self.calib > 0 and t - self.calib[1].t > 1500 do table.remove(self.calib, 1) end
  return {seen = true, full = f.full, inBox = f.cx > 0.28 and f.cx < 0.72}
end

function C:calibrate()
  local s = self.calib
  if #s < 8 then return false end
  local function avg(key)
    local sum, n = 0, 0
    for _, b in ipairs(s) do if b[key] ~= nil then sum = sum + b[key]; n = n + 1 end end
    return n > 0 and sum / n or nil
  end
  local torso = math.max(avg("torso"), 0.025)
  local lo, hi = math.huge, -math.huge
  for _, b in ipairs(s) do lo = math.min(lo, b.hip); hi = math.max(hi, b.hip) end
  if hi - lo > 0.3 * torso then return false end           -- was moving: try again
  local bodyH = math.max(avg("bodyH") or torso * 2.8, 0.05)
  self.base = {sh = avg("sh"), hip = avg("hip"), cx = avg("cx"), torso = torso, bodyH = bodyH, nose = avg("nose"),
               ank = avg("ank"), ankL = avg("ankL"), ankR = avg("ankR"), com = avg("com") or avg("hip")}
  self.state, self.zone, self.cand, self.candN = "idle", 0, 0, 0
  self.hist, self.calib, self.pend, self.duckN, self.upN = {}, {}, 0, 0, 0
  self.rawCom, self.rawHip, self.rawSh = {}, {}, {}
  self:resetFilt(self.base, s[#s].t)
  return true
end

-- ---- small-hop calibration ("now do 3 little jumps") ----
function C:startHopCalib(t)
  if not self.base then return false end
  self.hopOn = true
  self.hop = {peaks = {}, t0 = t or 0, lastPeak = -1e9, up = false, peak = 0, peakVel = 0}
  self.state, self.pend = "idle", 0
  return true
end

function C:applyHopPeaks(peaks)
  if not peaks or #peaks < 2 then return false end
  local d, v = {}, {}
  for i, p in ipairs(peaks) do d[i] = p.disp; v[i] = p.vel end
  table.sort(d); table.sort(v)
  -- a little under the smallest hop, so the next one still counts, but above jitter
  self.hopThresh = math.max(0.018, math.min(0.07, d[1] * 0.55))
  self.hopVel    = math.max(0.10,  math.min(0.5,  v[1] * 0.45))
  self.hopPeaks = peaks
  return true
end

function C:finishHopCalib()
  local hops = self.hop and self.hop.peaks or {}
  self.hopOn = false
  local ok = self:applyHopPeaks(hops)
  self.hop = nil
  return {type = "hopcal", event = "done", ok = ok, n = #hops, thresh = self.hopThresh, vel = self.hopVel}
end

-- ---- live update: call once per pose frame (~30 fps) ----
function C:update(lm, t)
  local ev = {}
  if not self.base then return ev end
  local f = self:feat(lm)
  if not f then
    if t - self.lastSeen > 1000 then                        -- lost the child: release held moves
      if self.state == "duck" then ev[#ev + 1] = {type = "duck", on = false} end
      self.state, self.hist, self.duckN, self.upN, self.pend = "idle", {}, 0, 0, 0
    end
    return ev
  end
  self.lastSeen = t
  local b, s, th = self.base, self:k(), self:thresh()
  if not self.filt then self:resetFilt(b, t) end
  local F = self.filt
  local hip  = F.hip:filter(f.hip, t)
  local sh   = F.sh:filter(f.sh, t)
  F.nose:filter(f.nose, t)
  if f.ank then F.ank:filter(f.ank, t) end
  local com  = F.com:filter(f.com, t)
  local bodyH = math.max(b.bodyH or 0, f.bodyH, b.torso * 2.5, 0.05)
  -- low-lag 3-point median of the raw points (One Euro is a little late on a 150 ms hop)
  local comMed, hipMed, shMed = median3(self.rawCom, f.com), median3(self.rawHip, f.hip), median3(self.rawSh, f.sh)
  local riseCom  = math.max((b.com - com) / bodyH, (b.com - comMed) / bodyH)   -- + = up, in body heights
  local riseHipH = math.max((b.hip - hip) / bodyH, (b.hip - hipMed) / bodyH)
  local riseShH  = math.max((b.sh - sh) / bodyH, (b.sh - shMed) / bodyH)
  local riseL = (f.ankL and b.ankL) and (b.ankL - f.ankL) / bodyH or nil
  local riseR = (f.ankR and b.ankR) and (b.ankR - f.ankR) / bodyH or nil
  local velCom = -F.com:vel() / bodyH                       -- + = up, body heights per second
  -- short raw window (low lag) in case the filter is a frame behind a tiny hop
  self.hist[#self.hist + 1] = {t = t, com = com}
  while #self.hist > 0 and t - self.hist[1].t > 280 do table.remove(self.hist, 1) end
  local older = self.hist[1]                               -- oldest sample in the 280 ms window
  local rawVel = velCom
  if older and (t - older.t) > 40 then rawVel = (older.com - com) / bodyH / ((t - older.t) / 1000) end
  local vel = math.max(velCom, rawVel * 0.85)
  -- BOTH feet must be off the floor (a march lifts only one)
  local flight = f.feetVis and riseL ~= nil and riseR ~= nil and riseL > th.ank and riseR > th.ank
                 and riseCom > th.disp * 0.80 or false
  local riseHipT, riseShT = (b.hip - hip) / b.torso, (b.sh - sh) / b.torso   -- torso units (duck / lane)
  local dropSh, dropHip = -riseShT, -riseHipT
  local dx = (f.cx - b.cx) / b.torso; if self.o.flip then dx = -dx end
  self.debug = {rise = riseCom, vel = vel, dx = dx, flight = flight, thresh = th.disp, state = self.state}

  -- hop calibration: record peaks, do not fire game jumps
  if self.hopOn and self.hop then
    local h = self.hop
    if (t - h.t0 > 12000 and #h.peaks >= 2) or t - h.t0 > 14000 then ev[#ev + 1] = self:finishHopCalib(); return ev end
    if riseCom > math.min(0.016, th.disp * 0.7) and vel > 0.05 then
      if not h.up then h.up, h.peak, h.peakVel = true, riseCom, vel
      else h.peak = math.max(h.peak, riseCom); h.peakVel = math.max(h.peakVel, vel) end
    elseif h.up and riseCom < h.peak * 0.5 and t - h.lastPeak >= 350 then
      h.peaks[#h.peaks + 1] = {disp = h.peak, vel = h.peakVel, t = t}
      h.lastPeak, h.up, h.peak, h.peakVel = t, false, 0, 0
      ev[#ev + 1] = {type = "hopcal", event = "peak", n = #h.peaks}
      if #h.peaks >= 3 then ev[#ev + 1] = self:finishHopCalib() end
    end
    return ev
  end

  -- jumps: a rise above the STANDING baseline plus upward velocity, or both feet clearly off the ground
  local bothRise = riseHipH > th.disp * 0.45 and riseShH > th.disp * 0.35
  local strong = riseCom > th.disp and vel > th.vel and bothRise and ((not f.feetVis) or flight)
  local hopped = flight and riseCom > th.disp * 0.9 and vel > th.vel * 0.7 and bothRise
  if self.state ~= "duck" then
    if (strong or hopped) and t - self.lastJump > 500 then
      -- one extra confirming frame unless the feet are clearly off the ground
      self.pend = self.pend + 1
      if hopped or self.pend >= 2 or riseCom > th.disp * 1.25 then
        self.state, self.lastJump, self.pend = "air", t, 0
        ev[#ev + 1] = {type = "jump"}
      end
    elseif self.state == "idle" then self.pend = 0 end
    if self.state == "air" and t - self.lastJump > 200 and (riseCom < th.disp * 0.45 or t - self.lastJump > 1200) then
      self.state, self.airEnd, self.pend = "idle", t, 0
    end
  end

  -- duck: a real squat (shoulders drop a lot), 2 frames to enter and 2 to leave
  if self.state == "idle" then
    if dropSh > 0.38 * s and (dropHip > 0.12 * s or dropSh > 0.65 * s) and t - self.airEnd > 400 and t - self.lastJump > 400 then
      self.duckN = self.duckN + 1
      if self.duckN >= 2 then self.state, self.duckN, self.upN = "duck", 0, 0; ev[#ev + 1] = {type = "duck", on = true} end
    else self.duckN = 0 end
  elseif self.state == "duck" then
    if dropSh < 0.2 * s then
      self.upN = self.upN + 1
      if self.upN >= 2 then self.state, self.upN = "idle", 0; ev[#ev + 1] = {type = "duck", on = false} end
    else self.upN = 0 end
  end

  -- sideways: zones with hysteresis + 2-frame debounce. Child's own left appears on the RIGHT of the raw image.
  local enter, exit = 0.6 * s, 0.35 * s
  local want = self.zone
  if self.zone == 0 then
    if dx > enter then want = -1 elseif dx < -enter then want = 1 end
  else
    local away = (self.zone == -1) and dx or -dx
    if away < -enter then want = -self.zone elseif away < exit then want = 0 end
  end
  if want ~= self.zone then
    if self.cand == want then self.candN = self.candN + 1 else self.cand, self.candN = want, 1 end
    if self.candN >= 2 then self.zone, self.candN = want, 0; ev[#ev + 1] = {type = "lane", lane = want} end
  else self.cand, self.candN = self.zone, 0 end

  -- slowly follow the child if they drift (only when standing still in the middle)
  if self.state == "idle" and self.zone == 0 and math.abs(riseCom) < th.disp * 0.5
     and math.abs(vel) < th.vel * 0.5 and math.abs(dx) < 0.25 then
    local a = 0.02
    b.hip = b.hip + (f.hip - b.hip) * a; b.sh = b.sh + (f.sh - b.sh) * a; b.torso = b.torso + (f.torso - b.torso) * a
    b.cx = b.cx + (f.cx - b.cx) * 0.01
    b.com = b.com + (f.com - b.com) * a
    if b.nose then b.nose = b.nose + (f.nose - b.nose) * a end
    if f.ank and b.ank then b.ank = b.ank + (f.ank - b.ank) * a end
    if f.ankL and b.ankL then b.ankL = b.ankL + (f.ankL - b.ankL) * a end
    if f.ankR and b.ankR then b.ankR = b.ankR + (f.ankR - b.ankR) * a end
    b.bodyH = b.bodyH + (f.bodyH - b.bodyH) * a
  end
  return ev
end

return C
