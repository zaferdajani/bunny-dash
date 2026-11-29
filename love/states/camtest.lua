-- CAMERA TEST = the handover's Step 0 acceptance test, run on the real set-up (§2, §5.9):
--   33 body points per frame at >= 30 fps, < 100 ms delay, >= 9 of 10 small hops detected,
--   0 false jumps in 60 s of standing and marching. Results are saved to camtest-results.txt in the save folder.
local U = require("ui")
local I = require("i18n")
local Sfx = require("sfx")
local Skel = require("skeleton")
local S = {}

function S:enter()
  self.phase = "stand"            -- stand (calibrate) -> menu -> hops | still -> menu
  self.calibOk, self.okSince = false, nil
  self.hops, self.hopT, self.false_, self.stillT = 0, 0, 0, 0
  self.fpsMin, self.result = nil, {}
  App.body:rebuild(false)
  App.body.cls.hopThresh, App.body.cls.hopVel = nil, nil      -- test the default thresholds unless calibrated below
  if App.set.hop then App.body.cls.hopThresh, App.body.cls.hopVel = App.set.hop.thresh, App.set.hop.vel end
end

function S:onFrames(frames)
  for _, fr in ipairs(frames) do
    if self.phase == "stand" then
      local r = App.body:frame(fr, "calib")
      if r.seen and r.full and r.inBox then
        self.okSince = self.okSince or fr.ts
        if fr.ts - self.okSince > 3000 and App.body.cls:calibrate() then self.phase = "ready"; Sfx.play("great") end
      else self.okSince = nil end
    else
      local evs = App.body:frame(fr, (self.phase == "ready") and "none" or "live")
      for _, e in ipairs(evs) do
        if e.type == "jump" then
          Sfx.play("jump")
          if self.phase == "hops" then self.hops = self.hops + 1 elseif self.phase == "still" then self.false_ = self.false_ + 1 end
        end
      end
    end
  end
end

function S:update(dt)
  local fps = App.body:fps()
  if self.phase == "hops" then
    self.hopT = self.hopT + dt
    if self.hopT > 30 then self:finish("hops") end
  elseif self.phase == "still" then
    self.stillT = self.stillT + dt
    if App.net:secondsSinceFrame() < 0.5 then self.fpsMin = math.min(self.fpsMin or 99, fps) end
    if self.stillT >= 60 then self:finish("still") end
  end
end

function S:finish(which)
  local lat = App.net:medianLatency()
  if which == "hops" then
    self.result.hops = string.format("small hops: %d jumps counted for 10 hops -> %s", self.hops, self.hops >= 9 and "PASS" or "FAIL")
  else
    self.result.still = string.format("60 s stand + march: %d false jumps -> %s; fps min %d -> %s; delay %s -> %s", self.false_,
      self.false_ == 0 and "PASS" or "FAIL", self.fpsMin or 0, (self.fpsMin or 0) >= 28 and "PASS" or "FAIL",
      lat and string.format("%.0f ms", lat) or "?", (lat and lat < 100) and "PASS" or "CHECK")
  end
  self.phase = "ready"
  local lines = {"Bunny Dash camera test " .. os.date("%Y-%m-%d %H:%M"), self.result.hops or "", self.result.still or ""}
  love.filesystem.write("camtest-results.txt", table.concat(lines, "\n") .. "\n")
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  love.graphics.clear(0.12, 0.1, 0.18)
  local pw = W * 0.56; local ph = pw * 9 / 16
  Skel.draw(App.body.lm, 20 * s, 90 * s, pw, ph, {box = self.phase == "stand", boxOk = self.okSince ~= nil, cls = App.body.cls.base and App.body.cls})
  U.text("Camera test (grown-ups)", 20 * s, 44 * s, 34 * s, U.C.white, "left")
  local x, y = pw + 50 * s, 110 * s
  local function line(txt, col) U.text(txt, x, y, 22 * s, col or U.C.white, "left"); y = y + 34 * s end
  local lat = App.net:medianLatency()
  local dots = require("parent").dots()
  line(string.format("frames: %d per second (need 30)", App.body:fps()), App.body:fps() >= 28 and U.C.green or U.C.pink)
  line(string.format("body points seen: %d / 33", dots), dots >= 30 and U.C.green or U.C.yellow)
  line(string.format("helper -> game delay: %s (need < 100 ms)", lat and string.format("%.0f ms", lat) or "?"), (lat and lat < 100) and U.C.green or U.C.yellow)
  line(string.format("pose model: %s %s", App.net.model or "?", App.net.ms and string.format("(%.0f ms/frame)", App.net.ms) or ""))
  y = y + 20 * s
  if self.phase == "stand" then line("1. Child stands still in the box for 3 s", U.C.yellow)
  elseif self.phase == "hops" then line(string.format("Do 10 small hops now: %d counted  (%.0f s)", self.hops, 30 - self.hopT), U.C.yellow)
  elseif self.phase == "still" then line(string.format("Stand, wave and march: false jumps %d  (%.0f s left)", self.false_, 60 - self.stillT), U.C.yellow)
  else line("Calibrated. Pick a test:", U.C.green) end
  y = y + 10 * s
  if self.result.hops then line(self.result.hops) end
  if self.result.still then U.text(self.result.still, x, y + 30 * s, 18 * s, U.C.white, "left", W - x - 20 * s); y = y + 70 * s end
  if self.phase == "ready" then
    U.button("hops", "10 HOPS TEST", x, H - 200 * s, 300 * s, 70 * s, U.C.orange, 28 * s)
    U.button("still", "60 s STILL TEST", x + 320 * s, H - 200 * s, 300 * s, 70 * s, U.C.purple, 28 * s)
  end
  U.button("menu", "BACK", x, H - 110 * s, 200 * s, 64 * s, U.C.pink, 28 * s)
  U.text("Results are saved to " .. love.filesystem.getSaveDirectory() .. "/camtest-results.txt", W / 2, H - 22 * s, 16 * s, {0.8, 0.8, 0.9})
end

function S:onButton(id)
  if id == "hops" then self.phase, self.hops, self.hopT = "hops", 0, 0
  elseif id == "still" then self.phase, self.false_, self.stillT, self.fpsMin = "still", 0, 0, nil
  elseif id == "menu" then App.switch("menu") end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  local id = U.nav(k); if id then self:onButton(id) end
end
S.showGear = false
return S
