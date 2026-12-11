-- Family games (2 players). Each person becomes a character standing where they really stand, so when two
-- real hands meet, the characters' hands meet on screen too.
--   HIGH FIVE: touch hands -> sparkles; JUMP TOGETHER: both jump at the same moment -> big star.
--   DANCE BATTLE / SING BATTLE / EXERCISE RACE open those modes for 2 players.
local U = require("ui")
local I = require("i18n")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local St = require("stage")
local Fam = require("duo")
local Fig = require("figures")
local Rig = require("rig")
local S = {}

S.GAME_TIME = 45

function S:enter(opts)
  App.closeParent()
  self.game = opts and opts.game or "pick"
  self.pl = St.players(2)
  self.t = 0
  self.hf, self.tog = Fam.highFive(), Fam.together(450)
  self.stars = 0
  self.flashT = 0

  Sfx.startMusic("family")
  if self.game == "highfive" then Voice.say("cue", "highfive") elseif self.game == "together" then Voice.say("cue", "together") end
end

function S:leave() Voice.stop(); Sfx.stopMusic() end

function S:stageRect()
  local W, H = love.graphics.getDimensions()
  -- the camera picture mapped onto the screen (16:9, letter-boxed), mirrored
  local a = self.pl.aspect
  local h = H * 0.9; local w = h * a
  if w > W then w = W; h = w / a end
  return {x = (W - w) / 2, y = (H - h) / 2 + H * 0.05, w = w, h = h}
end

function S:onFrames(frames)
  St.feed(self.pl, frames, function(fr, evs)
    if self.game == "pick" or self.done then return end
    local a, b = self.pl.p[1], self.pl.p[2]
    if self.game == "highfive" and a.lm and b.lm then
      local S_ = (self.pl:ruler(1) + self.pl:ruler(2)) / 2
      local d = Fam.handsTouch(a.lm, b.lm, self.pl.aspect, S_)
      if self.hf:update(d) then
        self.stars = self.stars + 1; self.flashT = 0.6
        Sfx.play("party"); Sfx.clap()
        local r = self:stageRect()
        local hand = a.lm[17]
        Fx.burst(r.x + (1 - hand.x) * r.w, r.y + hand.y * r.h, 30, nil, App.ui() * 1.5)
      end
    elseif self.game == "together" then
      for i = 1, 2 do
        for _, e in ipairs(evs[i] or {}) do
          if e.type == "jump" then
            Sfx.play("jump")
            if self.tog:jump(i, fr.ts) then
              self.stars = self.stars + 1; self.flashT = 0.8; Sfx.play("party"); Fx.confetti(love.graphics.getWidth())
            end
          end
        end
      end
    end
  end)
end

function S:update(dt)
  self.t = self.t + dt
  self.flashT = math.max(0, self.flashT - dt)
  if self.game ~= "pick" and not self.done and self.t > S.GAME_TIME then self.done = true; Voice.say("voice", "yay2"); Fx.confetti(love.graphics.getWidth()) end
end

local TILES = {
  {"highfive", "highfiveT", U.C.pink}, {"together", "togetherT", U.C.orange}, {"dance", "danceBattleT", U.C.purple},
  {"sing", "singBattleT", U.C.blue}, {"exercise", "exRaceT", U.C.green},
}

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  St.background("meadow")
  if self.game == "pick" then
    St.title(I.t("familyT"), s)
    local tw, th = 360 * s, 150 * s
    for k, t in ipairs(TILES) do
      local col, row = (k - 1) % 3, math.floor((k - 1) / 3)
      local x = W / 2 - 1.5 * tw - 20 * s + col * (tw + 20 * s)
      local y = 120 * s + row * (th + 24 * s)
      U.button(t[1], I.t(t[2]), x, y, tw, th, t[3], 34 * s)
    end
    U.button("home", I.t("home"), W / 2 - 130 * s, H - 100 * s, 260 * s, 64 * s, U.C.blue, 28 * s)
    -- the two characters waving
    Fig.character(App.puppetKind(1), "wave", W * 0.1, H * 0.62, H * 0.1, {id = "famL", anim = true, loop = true})
    Fig.character(App.puppetKind(2), "wave", W * 0.9, H * 0.62, H * 0.1, {id = "famR", anim = true, loop = true})
    return
  end
  local r = self:stageRect()
  for i = 1, 2 do St.puppetInPlace(self.pl, i, App.puppetKind(i), r, {smile = self.flashT > 0 and "big" or nil, glow = self.flashT}) end
  St.title(I.t(self.game == "highfive" and "highfiveT" or "togetherT"), s)
  if self.game == "highfive" and not self.done then
    -- Bunny shows the move: one hand raised high, palm open, toward the partner
    Fig.character("bunny", "high_five", W * 0.08, H * 0.5, H * 0.07, {id = "famDemo", anim = true, loop = true})
  end
  U.rrect(W / 2 - 110 * s, 90 * s, 220 * s, 70 * s, 35 * s, U.C.panel, true)
  U.star(W / 2 - 50 * s, 125 * s, 28 * s); U.text(tostring(self.stars), W / 2 + 30 * s, 125 * s, 44 * s, U.C.ink)
  if self.flashT > 0 then U.outlined(I.t(self.game == "highfive" and "highfiveYay" or "togetherYay"), W / 2, H * 0.32, 90 * s * (1 + self.flashT * 0.3), U.C.pink, U.C.white) end
  if self.done then
    U.button("again", I.t("again"), W / 2 - 250 * s, H * 0.42, 240 * s, 80 * s, U.C.pink, 36 * s)
    U.button("pick", I.t("moreGames"), W / 2 + 10 * s, H * 0.42, 240 * s, 80 * s, U.C.blue, 30 * s)
  else
    love.graphics.setColor(1, 1, 1, 0.8); love.graphics.rectangle("fill", W * 0.3, H - 24 * s, W * 0.4, 10 * s, 5 * s)
    love.graphics.setColor(U.C.green); love.graphics.rectangle("fill", W * 0.3, H - 24 * s, W * 0.4 * math.max(0, 1 - self.t / S.GAME_TIME), 10 * s, 5 * s)
  end
  St.hint(self.pl, 2, s)
end

function S:onButton(id)
  if id == "highfive" or id == "together" then App.switch("family", {game = id})
  elseif id == "dance" then App.switch("dance", {players = 2})
  elseif id == "sing" then App.switch("sing", {players = 2})
  elseif id == "exercise" then App.switch("exercise", {players = 2})
  elseif id == "again" then App.switch("family", {game = self.game})
  elseif id == "pick" then App.switch("family", {game = "pick"})
  elseif id == "home" then App.switch("menu") end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then if self.game == "pick" then App.switch("menu") else App.switch("family") end return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
