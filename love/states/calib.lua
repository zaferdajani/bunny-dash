-- Camera start -> stand-still calibration -> "3 little jumps" -> the run (§3.2, §4.4, §4.5).
-- phases: wait (no frames from the camera helper yet) | stand | cantsee | hops
local U = require("ui")
local I = require("i18n")
local Voice = require("voice")
local Sfx = require("sfx")
local Skel = require("skeleton")
local S = {showGear = true}

function S:enter(opts)
  App.closeParent()
  self.phase, self.t = "wait", 0
  self.onlyHops = opts and opts.onlyHops
  self.msg, self.count, self.okSince, self.badSince = "loading", nil, nil, nil
  self.peaks, self.hopMsg = 0, nil
  App.body:rebuild(self.onlyHops)
  Sfx.stopMusic()
  if self.onlyHops and App.body.cls.base then self:startHops() end
end

function S:startHops()
  self.phase, self.t = "hops", 0
  self.peaks, self.hopMsg = 0, nil
  App.body.cls:startHopCalib(App.body.t)
  Voice.say("cue", "hops")
end

function S:finishToRun()
  App.switch("run", {input = "body"})
end

function S:onFrames(frames)
  for _, fr in ipairs(frames) do
    if self.phase == "wait" then self.phase, self.t = "stand", 0; Voice.say("cue", "ready") end
    if self.phase == "stand" then
      local r = App.body:frame(fr, "calib")
      local ok = r.seen and r.inBox and r.full
      if not r.seen then self.msg = "box" elseif not r.full then self.msg = "feet" elseif not r.inBox then self.msg = "center" else self.msg = "still" end
      if ok then
        self.badSince = nil
        self.okSince = self.okSince or fr.ts
        local held = (fr.ts - self.okSince) / 1000
        local c = 3 - math.floor(held)
        if c ~= self.count and c >= 1 then self.count = c; Sfx.play("tick") end
        if held >= 3 then
          if App.body.cls:calibrate() then
            Sfx.play("great")
            self:startHops()
          else
            self.okSince, self.count = nil, nil; Voice.say("cue", "still")
          end
        end
      else
        self.badSince = self.badSince or fr.ts
        if fr.ts - self.badSince > 400 then self.okSince, self.count = nil, nil end
      end
    elseif self.phase == "hops" then
      local evs = App.body:frame(fr, "live")
      for _, e in ipairs(evs) do
        if e.type == "hopcal" and e.event == "peak" then self.peaks = e.n; Sfx.play("star")
        elseif e.type == "hopcal" and e.event == "done" then
          if e.ok then
            App.set.hop = {thresh = e.thresh, vel = e.vel}; App.save()
            self.hopMsg = "hopGo"; Voice.say("cue", "hopGo"); Sfx.play("party")
          end
          self.phase = "hopdone"
          App.after(1.6, function() self:finishToRun() end)
        end
      end
    elseif self.phase == "cantsee" then
      App.body:frame(fr, "none")
    end
  end
end

function S:update(dt)
  self.t = self.t + dt
  if self.phase == "wait" and self.t > 6 then
    App.sayText = I.t("camFail")
    self.phase = "nocam"
    App.after(3, function() App.switch("run", {input = "touch"}) end)
  elseif self.phase == "stand" and self.t > 20 then
    self.phase = "cantsee"; Voice.say("cue", "cant")
  elseif self.phase == "hops" and App.net:secondsSinceFrame() > 14 then
    self:finishToRun()
  end
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  love.graphics.clear(0.55, 0.8, 1)
  local ph = H * 0.78; local pw = ph * 16 / 9
  if pw > W * 0.7 then pw = W * 0.7; ph = pw * 9 / 16 end
  local px, py = (W - pw) / 2, H * 0.1
  local boxOk = self.msg == "still"
  Skel.draw(App.body.lm, px, py, pw, ph, {box = self.phase == "stand" or self.phase == "wait", boxOk = boxOk, cls = (self.phase ~= "stand") and App.body.cls or nil})
  local t = I.t
  if self.phase == "wait" then U.outlined(t("loading"), W / 2, py + ph / 2, 40 * s, U.C.ink)
  elseif self.phase == "nocam" then U.outlined(t("camFail"), W / 2, py + ph / 2, 40 * s, U.C.pink)
  elseif self.phase == "stand" then
    U.outlined(t(self.msg), W / 2, py + 44 * s, 52 * s, boxOk and U.C.green or U.C.pink)
    if self.count then U.outlined(tostring(self.count), W / 2, py + ph / 2, 180 * s, U.C.orange) end
  elseif self.phase == "cantsee" then
    U.outlined(t("cant"), W / 2, py + ph * 0.35, 48 * s, U.C.pink)
    U.button("retry", t("retry"), W / 2 - 330 * s, py + ph * 0.55, 310 * s, 90 * s, U.C.green, 40 * s)
    U.button("touch", t("touch"), W / 2 + 20 * s, py + ph * 0.55, 310 * s, 90 * s, U.C.blue, 40 * s)
  elseif self.phase == "hops" or self.phase == "hopdone" then
    U.outlined(t(self.hopMsg or "hops"), W / 2, py + 50 * s, 56 * s, self.hopMsg and U.C.green or U.C.orange)
    for i = 1, 3 do U.star(W / 2 + (i - 2) * 110 * s, py + 140 * s, 44 * s, i <= self.peaks and U.C.yellow or {1, 1, 1, 0.35}) end
    if self.phase == "hops" then U.button("skip", t("hopSkip"), W / 2 - 110 * s, math.min(H - 80 * s, py + ph + 14 * s), 220 * s, 64 * s, U.C.purple, 30 * s) end
    local d = App.body.cls.debug
    if d then U.text(string.format("rise %.3f / %.3f", d.rise, d.thresh), px + 16 * s, py + ph - 24 * s, 18 * s, U.C.white, "left") end
  end
end

function S:onButton(id)
  if id == "retry" then App.switch("calib")
  elseif id == "touch" then App.switch("run", {input = "touch"})
  elseif id == "skip" then
    local e = App.body.cls:finishHopCalib()
    if e.ok then App.set.hop = {thresh = e.thresh, vel = e.vel}; App.save() end
    self:finishToRun()
  end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  if k == "s" and self.phase == "hops" then self:onButton("skip") return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
