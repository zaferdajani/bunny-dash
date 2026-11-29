-- "Head, Shoulders, Knees & Toes" sing-along. Bunny (teacher) leads; the child's character copies HIM.
-- Every word lights the body part; touching it in time earns a star. Three rounds, each one faster.
-- Two players: both characters, and the challenge shows who touched more parts in time (both always get stars).
local U = require("ui")
local I = require("i18n")
local Rig = require("rig")
local Fig = require("figures")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local St = require("stage")
local Checker = require("warmup_checker")
local Fam = require("duo")
local S = {}

S.ROUNDS = {90, 110, 132}                 -- beats per minute: slow, faster, fastest
-- melody, one note per word (MIDI); the traditional tune ("There Is a Tavern in the Town") when known
S.MELODY = require("hskt_tune")

function S:enter(opts)
  App.closeParent()
  self.n = (opts and opts.players) or 1
  self.pl = St.players(self.n)
  self.checker = Checker.new({sensitivity = App.set.sens})
  self.round, self.word, self.phase, self.t = 1, 0, "intro", 0
  self.stars = {0, 0}
  self.hit = {false, false}
  self.flash = {0, 0}
  self.challenge = Fam.challenge(2)
  self.teacher = {pose = Rig.P.STAND}
  self.introUntil = self.t + Voice.say("voice", "song") + 0.6
  Sfx.stopMusic()
end

function S:leave() Voice.stop() end

local function beatSec(self) return 60 / S.ROUNDS[self.round] end

function S:startWord(i)
  local w = Rig.HSKT[i]
  self.word, self.wordStart, self.wordDur = i, self.t, w[2] * beatSec(self)
  self.hit = {false, false}
  local part = Rig.PART[w[1]]
  self.part = part
  if part then
    self.target = Rig.PART_POSE[part]
    if part == "face" then Voice.say("cue", "w_" .. w[1]) else Voice.say("voice", w[1]) end
  end
  Sfx.bell(S.MELODY[i] or 72, 0.9)
  Sfx.drum(i % 2 == 1 and "kick" or "clap")
end

function S:onFrames(frames)
  St.feed(self.pl, frames, function(fr)
    if self.phase ~= "sing" or not self.part then return end
    for i = 1, self.n do
      local p = self.pl.p[i]
      if p.lm and not self.hit[i] and self.checker:test(self.part, p.lm, self.pl:ruler(i)) then
        self.hit[i] = true; self.flash[i] = 1
        self.stars[i] = self.stars[i] + 1
        Sfx.play("star")
      end
    end
  end)
end

function S:update(dt)
  self.t = self.t + dt
  for i = 1, 2 do self.flash[i] = math.max(0, self.flash[i] - dt * 2) end
  if self.phase == "intro" then
    if self.t >= self.introUntil then self.phase = "sing"; self:startWord(1) end
  elseif self.phase == "sing" then
    -- teacher eases into each word's pose
    local k = math.min(1, (self.t - self.wordStart) / math.max(0.12, self.wordDur * 0.35))
    if self.target then self.teacher.pose = Rig.mix(self.teacher.from or Rig.P.STAND, self.target, k) end
    if self.t - self.wordStart >= self.wordDur then
      self.teacher.from = self.teacher.pose
      if self.word < #Rig.HSKT then self:startWord(self.word + 1)
      else
        self.phase = "between"; self.until_ = self.t + 2.2
        Sfx.play("party"); Fx.confetti(love.graphics.getWidth())
        if self.round < #S.ROUNDS then Voice.say("cue", "faster") else Voice.say("voice", "yay1") end
      end
    end
  elseif self.phase == "between" then
    if self.t >= self.until_ then
      if self.round < #S.ROUNDS then self.round = self.round + 1; self.phase = "sing"; self:startWord(1)
      else self.phase = "end"; Voice.say("voice", "yay2")
        if self.n == 2 then self.winner = (self.stars[1] > self.stars[2] + 1) and 1 or ((self.stars[2] > self.stars[1] + 1) and 2 or 0) end
      end
    end
  end
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  St.background("sunset")
  local u = H * 0.15
  local word = Rig.HSKT[self.word] and Rig.HSKT[self.word][1]
  -- teacher in the middle (solo: left), characters on the side(s)
  local tx = (self.n == 2) and W * 0.5 or W * 0.3
  local PART_PACK = {head = "hands_on_head", shoulders = "shoulders", knees = "knees", toes = "toes"}
  local tp = (self.phase == "sing" and self.part and PART_PACK[self.part]) or (self.phase == "sing" and self.part == "face" and self.teacher.pose) or "idle"
  if self.phase == "between" or self.phase == "end" then tp = "cheer" end
  Fig.character("bunny", tp, tx, H * 0.58, u * (self.n == 2 and 0.8 or 1), {id = "teacher", dur = 0.22, ease = "outBack",
    smile = (self.phase ~= "sing") and "big" or nil, talk = Voice.level() * 3})
  local spots = (self.n == 2) and {W * 0.18, W * 0.82} or {W * 0.7}
  for i = 1, self.n do
    St.puppet(self.pl, i, App.puppetKind(i), spots[i], H * 0.58, u, {glow = self.flash[i], smile = self.hit[i] and "big" or nil,
      crown = self.phase == "end" and self.winner == i})
    St.stars(self.stars[i], spots[i] - 75 * s, H - 80 * s, s)
  end
  -- the word, big, with the target part glowing on Bunny
  if self.phase == "sing" and word then
    local txt = (App.set.lang == "ar") and (Rig.WORDS_AR[word] or word) or word:upper()
    U.outlined(txt, W / 2, H * 0.16, (word == "and") and 50 * s or 92 * s, word == "and" and U.C.ink or U.C.pink, U.C.white)
  elseif self.phase == "intro" then
    St.title(App.set.lang == "ar" and "راس، كتاف، ركب، وأصابع!" or "Head, Shoulders, Knees & Toes!", s)
  elseif self.phase == "between" then
    U.outlined(self.round < #S.ROUNDS and I.t("faster") or I.t("great"), W / 2, H * 0.2, 90 * s, U.C.orange, U.C.white)
  elseif self.phase == "end" then
    U.outlined(I.t("great"), W / 2, H * 0.16, 90 * s, U.C.green, U.C.white)
    U.button("again", I.t("again"), W / 2 - 250 * s, H * 0.3, 240 * s, 80 * s, U.C.pink, 36 * s)
    U.button("home", I.t("home"), W / 2 + 10 * s, H * 0.3, 240 * s, 80 * s, U.C.blue, 30 * s)
  end
  -- round dots (tempo)
  for r = 1, #S.ROUNDS do
    love.graphics.setColor(r < self.round and U.C.green or (r == self.round and U.C.orange or {1, 1, 1, 0.7}))
    love.graphics.circle("fill", 40 * s + (r - 1) * 34 * s, 40 * s, 11 * s)
  end
  St.hint(self.pl, self.n, s)
end

function S:onButton(id)
  if id == "again" then App.switch("sing", {players = self.n}) elseif id == "home" then App.switch("menu") end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
