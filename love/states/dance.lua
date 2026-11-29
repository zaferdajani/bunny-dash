-- Dance Party: Bunny dances to the beat, the child's character copies the child.
-- Copying a move earns a star (and the character glows while it matches). With 2 players it is a dance
-- battle: both get stars for every move they copy, the closer copy wins the crown for that move.
local U = require("ui")
local I = require("i18n")
local Rig = require("rig")
local Fig = require("figures")
local Pose = require("pose")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local St = require("stage")
local Fam = require("duo")
local S = {}

S.BEAT = 0.5          -- 120 bpm (the dance music)
S.MOVE_BEATS = 4      -- one move every 2 s: easy for a 4-year-old
S.GOOD = 0.72         -- similarity that counts as "copied it"

function S:enter(opts)
  App.closeParent()
  self.n = (opts and opts.players) or 1
  self.calm = opts and opts.calm
  self.list = self.calm and Rig.CALM or Rig.DANCE
  self.beatsPerMove = self.calm and 8 or S.MOVE_BEATS
  self.pl = St.players(self.n)
  self.t, self.move, self.phase = 0, 0, "intro"
  self.stars, self.sim, self.glow, self.crowns = {0, 0}, {0, 0}, {0, 0}, {0, 0}
  self.ch = Fam.challenge(2)
  self.teacher = Rig.P.STAND
  self.introUntil = Voice.say("cue", self.calm and "calm" or (self.n == 2 and "danceBattle" or "dance")) + 0.5
  Sfx.startMusic(self.calm and "lullaby" or "dance")
  self.lastBeat = -1
end

function S:leave() Sfx.stopMusic(); Voice.stop() end

function S:nextMove()
  self.move = self.move + 1
  if self.move > #self.list * (self.calm and 1 or 2) then self.phase = "end"; Voice.say("voice", "yay4"); Fx.confetti(love.graphics.getWidth()); Sfx.play("party")
    self.winner = (self.n == 2) and ((self.crowns[1] > self.crowns[2]) and 1 or ((self.crowns[2] > self.crowns[1]) and 2 or 0)) or nil
    return end
  self.moveStart = self.t
  self.ch:startMove()
  local m = self.list[(self.move - 1) % #self.list + 1]
  self.from, self.target, self.label, self.moveName = self.teacher, Rig.P[m[1]], m[2], m[1]
end

function S:endMove()
  local who, got = self.ch:endMove(S.GOOD)
  for i = 1, self.n do if got[i] then self.stars[i] = self.stars[i] + 1; Fx.burst(self.spots[i], love.graphics.getHeight() * 0.35, 14, nil, App.ui()) end end
  if self.n == 2 and who > 0 then self.crowns[who] = self.crowns[who] + 1; self.lastWin, self.lastWinT = who, 1 end
  if got[1] or got[2] then Sfx.play("chime") end
end

function S:onFrames(frames)
  St.feed(self.pl, frames, function()
    if self.phase ~= "dance" or not self.target then return end
    -- score only after Bunny has reached the pose (the child needs a moment to see it)
    local into = self.t - self.moveStart
    for i = 1, self.n do
      local p = self.pl.p[i]
      if p.lm and p.pose then
        local sim = Pose.similarity(p.pose.pose, self.target)
        self.sim[i] = sim
        if into > S.BEAT then self.ch:observe(i, sim) end
      else self.sim[i] = 0 end
    end
  end)
end

function S:update(dt)
  self.t = self.t + dt
  local W = love.graphics.getWidth()
  self.spots = (self.n == 2) and {W * 0.18, W * 0.82} or {W * 0.7}
  for i = 1, 2 do self.glow[i] = self.glow[i] + (((self.sim[i] or 0) >= S.GOOD and 1 or 0) - self.glow[i]) * math.min(1, dt * 8) end
  if self.lastWinT then self.lastWinT = self.lastWinT - dt; if self.lastWinT <= 0 then self.lastWinT = nil end end
  if self.phase == "intro" then
    if self.t >= self.introUntil then self.phase = "dance"; self:nextMove() end
    return
  end
  if self.phase ~= "dance" then return end
  -- the beat: Bunny bounces, a soft clap on 2 and 4
  local beat = math.floor((self.t - self.introUntil) / S.BEAT)
  if beat ~= self.lastBeat then self.lastBeat = beat; if beat % 2 == 1 and not self.calm then Sfx.drum("clap") end end
  local into = self.t - self.moveStart
  local k = math.min(1, into / (S.BEAT * (self.calm and 3 or 0.8)))
  self.teacher = Rig.mix(self.from, self.target, k)
  if into >= self.beatsPerMove * S.BEAT then self:endMove(); self:nextMove() end
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  St.background(self.calm and "night" or "party")
  local u = H * 0.15
  local bounce = self.calm and 0 or math.abs(math.sin((self.t) * math.pi / S.BEAT)) * 0.06
  local tx = (self.n == 2) and W * 0.5 or W * 0.3
  local packName = self.moveName and Rig.PACK[self.moveName]
  local tp = (self.phase == "dance" and packName) or (self.phase == "dance" and self.teacher) or (self.phase == "end" and "cheer") or "idle"
  Fig.character("bunny", tp, tx, H * (0.6 - bounce), u * (self.n == 2 and 0.8 or 1), {id = "teacher", dur = self.calm and 1.4 or 0.35,
    ease = self.calm and "inOutSine" or "outBack", smile = "big", talk = Voice.level() * 3})
  for i = 1, self.n do
    local spot = self.spots and self.spots[i] or W * 0.7
    St.puppet(self.pl, i, App.puppetKind(i), spot, H * 0.6, u, {glow = self.glow[i], smile = self.glow[i] > 0.5 and "big" or nil,
      crown = (self.lastWinT and self.lastWin == i) or (self.phase == "end" and self.winner == i)})
    St.stars(self.stars[i], spot - 75 * s, H - 80 * s, s)
    if self.n == 2 then U.text(tostring(self.crowns[i]), spot + 110 * s, H - 50 * s, 30 * s, U.C.yellow) end
    -- the "how close" meter
    if self.phase == "dance" then
      local mw = 180 * s
      U.rrect(spot - mw / 2, H * 0.14, mw, 20 * s, 10 * s, {1, 1, 1, 0.5})
      U.rrect(spot - mw / 2, H * 0.14, mw * math.min(1, (self.sim[i] or 0) / S.GOOD), 20 * s, 10 * s, (self.sim[i] or 0) >= S.GOOD and U.C.green or U.C.yellow)
    end
  end
  if self.phase == "dance" and self.label then U.outlined(self.label, W / 2, H * 0.08 + 30 * s, 60 * s, U.C.yellow, U.C.purple) end
  if self.phase == "intro" then St.title(I.t(self.calm and "calmT" or (self.n == 2 and "danceBattleT" or "danceT")), s) end
  if self.phase == "end" then
    U.outlined(I.t("great"), W / 2, H * 0.16, 90 * s, U.C.yellow, U.C.purple)
    U.button("again", I.t("again"), W / 2 - 250 * s, H * 0.3, 240 * s, 80 * s, U.C.pink, 36 * s)
    U.button("home", I.t("home"), W / 2 + 10 * s, H * 0.3, 240 * s, 80 * s, U.C.blue, 30 * s)
  end
  St.hint(self.pl, self.n, s)
end

function S:onButton(id)
  if id == "again" then App.switch("dance", {players = self.n, calm = self.calm}) elseif id == "home" then App.switch("menu") end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
