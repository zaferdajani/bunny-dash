-- Body input: pose frames -> classifier -> move events, plus the "can I see him" bookkeeping.
-- Times passed to the classifier are the SENDER's capture times (ms), so Wi-Fi jitter cannot distort velocities.
local Classifier = require("classifier")
local B = {}; B.__index = B

function B.new(settings)
  local b = setmetatable({set = settings, lm = nil, t = 0, seenAt = -1e9, lostAt = -1e9, frames = {}, fpsN = 0}, B)
  b:rebuild()
  return b
end

function B:rebuild(keepCalib)
  local old = self.cls
  self.cls = Classifier.new({sensitivity = self.set.sens, flip = self.set.flip})
  if keepCalib and old then
    self.cls.base, self.cls.hopThresh, self.cls.hopVel = old.base, old.hopThresh, old.hopVel
  elseif self.set.hop and self.set.hop.thresh then       -- PORT: hop thresholds persist per child
    self.cls.hopThresh, self.cls.hopVel = self.set.hop.thresh, self.set.hop.vel
  end
end

function B:setSensitivity(s) self.set.sens = s; self.cls.o.sensitivity = s end
function B:setFlip(f) self.set.flip = f; self.cls.o.flip = f end

-- feed one frame; returns classifier events (live mode) or the calibration report (calib mode)
function B:frame(fr, mode)
  self.t = fr.ts
  self.lm = fr.lm
  local f = fr.lm and self.cls:feat(fr.lm)
  if f then self.seenAt = fr.ts; self.feat = f else self.feat = nil end
  self.frames[#self.frames + 1] = fr.recv
  while #self.frames > 0 and fr.recv - self.frames[1] > 1 do table.remove(self.frames, 1) end
  if mode == "calib" then return self.cls:addCalibFrame(fr.lm, fr.ts) end
  if mode == "live" then return self.cls:update(fr.lm, fr.ts) end
  return {}
end

function B:fps() return #self.frames end
function B:seenFor(ms) return self.feat ~= nil end
function B:msSinceSeen() return self.t - self.seenAt end

return B
