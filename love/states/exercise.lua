-- Exercise time: Bunny shows a move on a loop and counts the child's reps out loud to 10.
-- Jumping jacks, squats, arms up, bunny hops, side hops. With 2 players: a race to 10 (both finish, both
-- get stars; the first one also gets the crown).
local U = require("ui")
local I = require("i18n")
local Rig = require("rig")
local Fig = require("figures")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local St = require("stage")
local Ex = require("reps")
local S = {}

S.GOAL = 10
-- Bunny's demo loop per exercise
local P = Rig.P
S.DEMO = {
  jacks = {{0, P.STAND}, {0.4, P.JACK}, {0.8, P.STAND}},
  squats = {{0, P.STAND}, {0.6, P.KNEES}, {1.2, P.KNEES}, {1.8, P.STAND}},
  arms = {{0, P.STAND}, {0.5, P.UP}, {1.0, P.UP}, {1.5, P.STAND}},
  hops = Rig.DEMOS.jump,
  sides = Rig.DEMOS.leftright,
}

function S:enter(opts)
  App.closeParent()
  self.n = (opts and opts.players) or 1
  self.pl = St.players(self.n)
  self.idx = (opts and opts.only) or 1
  self.only = opts and opts.only
  self.stars = {0, 0}
  self.t = 0
  self:startExercise()
  Sfx.startMusic("exercise")

end

function S:leave() Voice.stop(); Sfx.stopMusic() end

function S:startExercise()
  local e = Ex.LIST[self.idx]
  self.ex = e
  self.counters = {}
  for i = 1, self.n do self.counters[i] = Ex.new(e.id, {sensitivity = App.set.sens, aspect = self.pl.aspect}) end
  self.phase, self.phaseT = "show", self.t + Voice.say("cue", e.say) + 0.6
  self.first, self.pop = nil, {0, 0}
  self.demoT = 0
end

function S:onFrames(frames)
  St.feed(self.pl, frames, function(fr, evs)
    if self.phase ~= "go" then return end
    for i = 1, self.n do
      local c, p = self.counters[i], self.pl.p[i]
      if c.count < S.GOAL and c:update(p.lm, self.pl:ruler(i), evs[i]) then
        self.pop[i] = 1
        if i == 1 or self.n == 1 then Voice.say("cue", "n" .. c.count) else Sfx.play("letter") end
        Sfx.play("star")
        if c.count >= S.GOAL then
          self.stars[i] = self.stars[i] + 1
          Fx.confetti(love.graphics.getWidth()); Sfx.play("party")
          if not self.first then self.first = i end
        end
      end
    end
  end)
end

function S:update(dt)
  self.t = self.t + dt
  self.demoT = self.demoT + dt
  for i = 1, 2 do self.pop[i] = math.max(0, (self.pop[i] or 0) - dt * 2.5) end
  if self.phase == "show" and self.t >= self.phaseT then self.phase = "go" end
  if self.phase == "go" then
    local all = true
    for i = 1, self.n do if self.counters[i].count < S.GOAL then all = false end end
    if all then self.phase, self.phaseT = "done", self.t + 2.5; Voice.say("voice", "yay1") end
  elseif self.phase == "done" and self.t >= self.phaseT then
    if not self.only and self.idx < #Ex.LIST then self.idx = self.idx + 1; self:startExercise()
    else self.phase = "end" end
  end
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  St.background("meadow")
  local u = H * 0.15
  local d = Rig.track(S.DEMO[self.ex.id], self.demoT)
  local tx = (self.n == 2) and W * 0.5 or W * 0.3
  local tu = u * (self.n == 2 and 0.8 or 1)
  if self.ex.id == "hops" then
    Fig.character("bunny", "jump", tx, H * 0.58, tu, {id = "teacher", anim = true, loop = true, smile = "big"})
  else
    Fig.character("bunny", d.pose, tx, H * 0.58, tu, {id = "teacher", ox = d.ox * 0.6, oy = d.oy, smile = "big", talk = Voice.level() * 3})
  end
  local spots = (self.n == 2) and {W * 0.18, W * 0.82} or {W * 0.7}
  for i = 1, self.n do
    local c = self.counters[i]
    St.puppet(self.pl, i, App.puppetKind(i), spots[i], H * 0.58, u, {glow = self.pop[i], smile = self.pop[i] > 0 and "big" or nil,
      crown = self.n == 2 and self.first == i})
    -- the big counter
    local k = 1 + (self.pop[i] or 0) * 0.4
    U.outlined(string.format("%d / %d", c.count, S.GOAL), spots[i], H * 0.15, 70 * s * k, c.count >= S.GOAL and U.C.green or U.C.orange, U.C.white)
    St.stars(self.stars[i], spots[i] - 75 * s, H - 80 * s, s)
  end
  local name = (App.set.lang == "ar") and self.ex.ar or self.ex.en
  U.outlined(name, tx, H * 0.08 + 20 * s, 50 * s, U.C.purple, U.C.white)
  -- exercise dots
  for e = 1, #Ex.LIST do
    love.graphics.setColor(e < self.idx and U.C.green or (e == self.idx and U.C.orange or {1, 1, 1, 0.8}))
    love.graphics.circle("fill", 40 * s + (e - 1) * 34 * s, 40 * s, 11 * s)
  end
  if self.phase == "end" then
    U.outlined(I.t("great"), W / 2, H * 0.3, 90 * s, U.C.green, U.C.white)
    U.button("again", I.t("again"), W / 2 - 250 * s, H * 0.42, 240 * s, 80 * s, U.C.pink, 36 * s)
    U.button("home", I.t("home"), W / 2 + 10 * s, H * 0.42, 240 * s, 80 * s, U.C.blue, 30 * s)
  end
  if self.phase == "go" then U.button("skip", "»", W - 170 * s, H - 90 * s, 70 * s, 64 * s, U.C.purple, 40 * s) end
  St.hint(self.pl, self.n, s)
end

function S:onButton(id)
  if id == "again" then App.switch("exercise", {players = self.n, only = self.only})
  elseif id == "home" then App.switch("menu")
  elseif id == "skip" then for i = 1, self.n do self.counters[i].count = S.GOAL end end   -- grown-up: next exercise
end
function S:didIt() self:onButton("skip") end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  if k == "h" then self:didIt() return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
