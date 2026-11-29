-- The run (§3.3, §3.4): body or touch/keyboard input, HUD, cues, banners, PiP skeleton, pause when lost.
local U = require("ui")
local I = require("i18n")
local Game = require("game")
local Road = require("road")
local World = require("world")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local Skel = require("skeleton")
local S = {}

local CUE_LOOK = {JUMP = {"up", U.C.orange}, DUCK = {"down", U.C.purple}, LEFT = {"left", U.C.pink}, RIGHT = {"right", U.C.blue}}

function S:enter(opts)
  App.closeParent()
  local G = App.G
  self.input = (opts and opts.input) or G.input or "touch"
  G.input = self.input
  Game.reset(G); G.mode = "play"; G.events = {}
  self.banner, self.bannerT, self.bigWord, self.bigT, self.cueKey, self.cueT = I.t("GO"), 1.2, nil, 0, nil, 0
  self.paused, self.lostSince, self.backSince = false, nil, nil
  self.camX, self.lookX = 0, 0
  Voice.cue("GO", true)
  Sfx.startMusic("run")
  if self.input == "body" then App.body:rebuild(true) end
end

function S:leave() Sfx.stopMusic() end

function S:onFrames(frames)
  if self.input ~= "body" then return end
  local G = App.G
  for _, fr in ipairs(frames) do
    local evs = App.body:frame(fr, "live")
    local seen = App.body.feat ~= nil
    if seen then
      self.lostSince = nil
      if self.paused then
        self.backSince = self.backSince or fr.ts
        if fr.ts - self.backSince >= 500 then self.paused = false; G.mode = "play"; self.backSince = nil end
      end
    else
      self.backSince = nil
      self.lostSince = self.lostSince or fr.ts
      if not self.paused and fr.ts - self.lostSince >= 1200 then self:pause() end
    end
    if not self.paused then
      for _, e in ipairs(evs) do
        if e.type == "jump" then Game.doJump(G)
        elseif e.type == "duck" then Game.doDuck(G, e.on)
        elseif e.type == "lane" then Game.setLane(G, e.lane) end
      end
    end
  end
end

function S:pause() self.paused = true; App.G.mode = "paused"; Voice.say("cue", "comeBack") end

function S:handleEvents()
  local G = App.G
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  local cam = Road.camera(W, H, self.camX, self.lookX)
  for _, e in ipairs(G.events) do
    local k, a, b = e[1], e[2], e[3]
    if k == "sfx" then Sfx.play(a)
    elseif k == "say" then Voice.cue(a, a == "great")
    elseif k == "banner" then self.banner, self.bannerT, self.bannerCol = I.t(a), (a == "oops") and 0.9 or 1.1, (a == "oops") and U.C.pink or U.C.orange
    elseif k == "burst" then
      local x, y = Road.project(cam, b and b.lane and b.lane * Game.LANE or G.x, 1.5, 0)
      if x then
        local cols = ({clear = {{1, 0.82, 0.25}, {1, 1, 1}, {1, 0.44, 0.63}}, star = {{1, 0.82, 0.25}, {1, 0.96, 0.66}},
          fruit = {{1, 0.3, 0.3}, {1, 0.62, 0.11}, {0.36, 0.77, 0.35}}, letter = {{1, 0.44, 0.63}, {1, 1, 1}, {0.73, 0.55, 1}}})[a]
        Fx.burst(x, y, a == "letter" and 18 or 12, cols, s)
      end
    elseif k == "word" then self.bigWord, self.bigT = a, 2.4; Fx.confetti(W); Voice.spell(a)
    elseif k == "collect" then self.starPulse = 0.16 end
  end
  G.events = {}
end

function S:update(dt)
  local G = App.G
  if self.input == "body" and not self.paused and App.net:secondsSinceFrame() > 1.2 then self:pause() end
  if self.paused and self.input == "body" and App.net:secondsSinceFrame() > 1.2 then self.backSince = nil end
  Game.update(G, dt)
  self:handleEvents()
  self.camX = self.camX + (G.x * 0.35 - self.camX) * math.min(1, dt * 3)
  self.lookX = G.x * 0.25
  if self.bannerT > 0 then self.bannerT = self.bannerT - dt end
  if self.bigT > 0 then self.bigT = self.bigT - dt end
  if self.starPulse then self.starPulse = self.starPulse - dt; if self.starPulse <= 0 then self.starPulse = nil end end
  if G.cue ~= self.cueKey then self.cueKey, self.cueT = G.cue, 0 else self.cueT = self.cueT + dt end
  if App.set.music and App.set.sound and not App.parentOpen then Sfx.startMusic("run") end
end

function S:draw()
  local G = App.G
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  World.draw(Road.camera(W, H, self.camX, self.lookX), G, U)
  -- HUD: stars (top-left), word (top centre), mute (top-right next to the gear)
  local sp = self.starPulse and 1.2 or 1
  U.rrect(20 * s, 20 * s, 170 * s, 64 * s, 32 * s, U.C.panel, true)
  U.star(56 * s, 52 * s, 24 * s * sp)
  U.text(tostring(G.stars), 120 * s, 52 * s, 40 * s * sp, U.C.ink)
  local w = Game.word(G)
  local cw = 62 * s
  local x0 = W / 2 - #w * cw / 2
  U.rrect(x0 - 16 * s, 18 * s, #w * cw + 32 * s, 70 * s, 22 * s, U.C.panel, true)
  for i = 1, #w do
    local col = (i <= G.letter) and U.C.green or ((i == G.letter + 1) and U.C.pink or {0.75, 0.72, 0.8})
    if i == G.letter + 1 then love.graphics.setColor(1, 0.9, 0.95); love.graphics.rectangle("fill", x0 + (i - 1) * cw + 4 * s, 24 * s, cw - 8 * s, 58 * s, 12 * s, 12 * s) end
    U.text(w:sub(i, i), x0 + (i - 0.5) * cw, 54 * s, 50 * s, col)
  end
  U.button("mute", "", W - 160 * s, 22 * s, 60 * s, 56 * s, U.C.blue, 34 * s)
  U.speaker(W - 134 * s, 50 * s, 30 * s, App.set.sound)
  -- cue arrow + word (centre; 33 % / 67 % for left / right)
  if G.cue then
    local look = CUE_LOOK[G.cue]
    local cx = (G.cue == "LEFT") and W * 0.33 or ((G.cue == "RIGHT") and W * 0.67 or W * 0.5)
    local pop = math.min(1, 0.6 + self.cueT * 4)
    -- like the web game: a big arrow tile beside a huge outlined word, the arrow on the side it points to
    local size = 120 * s * pop
    local word = I.t(G.cue)
    local f = U.font(size, I.rtl()); local ww = f:getWidth(U.shape(word))
    local tile = size * 1.05
    local total = tile + 24 * s + ww
    local left = cx - total / 2
    local arrowX = (G.cue == "RIGHT") and (left + ww + 24 * s + tile / 2) or (left + tile / 2)
    local wordX = (G.cue == "RIGHT") and (left + ww / 2) or (left + tile + 24 * s + ww / 2)
    local cy = H * 0.3
    U.rrect(arrowX - tile / 2, cy - tile / 2, tile, tile, tile * 0.2, {0.45, 0.6, 0.85}, true)
    U.arrow(arrowX, cy, tile * 0.36, look[1], {1, 1, 1})
    U.outlined(word, wordX, cy, size, look[2], U.C.white)
  end
  if self.bannerT > 0 then U.outlined(self.banner, W / 2, H * 0.24, 90 * s, self.bannerCol or U.C.orange, U.C.white) end
  if self.bigT > 0 and self.bigWord then
    love.graphics.setColor(1, 1, 1, 0.6); love.graphics.rectangle("fill", 0, H * 0.3, W, H * 0.3)
    U.outlined(self.bigWord, W / 2, H * 0.45, 180 * s, U.C.purple, U.C.white)
  end
  -- picture-in-picture skeleton (30 % width), lane zones and hip baseline
  if self.input == "body" and App.set.pip then
    local pw = W * 0.24; local ph = pw * 9 / 16
    Skel.draw(App.set.skel and App.body.lm or nil, W - pw - 16 * s, H - ph - 16 * s, pw, ph, {cls = App.body.cls})
  end
  if self.input == "touch" then U.text(I.t("touchHint"), W / 2, H - 28 * s, 24 * s, U.C.ink) end
  if self.paused then
    love.graphics.setColor(0, 0, 0, 0.45); love.graphics.rectangle("fill", 0, 0, W, H)
    U.outlined(I.t("comeBack"), W / 2, H / 2, 80 * s, U.C.pink, U.C.white)
  end
end

-- ---- touch / keyboard ----
function S:mousepressed(x, y)
  local id = U.hit(x, y)
  if id == "mute" then App.set.sound = not App.set.sound; App.applySettings(); App.save(); return end
  self.down = {x = x, y = y, t = love.timer.getTime()}
end
function S:mousereleased(x, y)
  if not self.down then return end
  local dx, dy = x - self.down.x, y - self.down.y
  local G = App.G
  local th = 40 * App.ui()
  if math.abs(dx) < th and math.abs(dy) < th then Game.doJump(G)
  elseif math.abs(dx) > math.abs(dy) then Game.setLane(G, G.lane + (dx > 0 and 1 or -1))
  elseif dy < 0 then Game.doJump(G) else Game.doDuck(G, true) end
  self.down = nil
end
function S:keypressed(k)
  local G = App.G
  if k == "escape" then App.switch("menu") return end
  if k == "up" or k == "w" or k == "space" then Game.doJump(G)
  elseif k == "down" or k == "s" then
    local prev = G.input; G.input = "touch"; Game.doDuck(G, true); G.input = prev
  elseif k == "left" or k == "a" then Game.setLane(G, G.lane - 1)
  elseif k == "right" or k == "d" then Game.setLane(G, G.lane + 1)
  elseif k == "m" then App.set.sound = not App.set.sound; App.applySettings(); App.save() end
end

return S
