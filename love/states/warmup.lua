-- Warm-up "Copy the Bunny" (§3.5, Appendix A/B). A script run as a coroutine; it dies with the state,
-- so no stale timers survive a state change. Never a fail: after 3 tries "Good try! Next one!".
local U = require("ui")
local I = require("i18n")
local Rig = require("rig")
local Fig = require("figures")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")
local Checker = require("warmup_checker")
local json = require("json")
local S = {}

local ATTEMPT = {6.5, 7.5, 7.5}
local YAY = {"yay1", "yay2", "yay3", "yay4", "yay5"}

local function music(path) local ok, src = pcall(love.audio.newSource, path, "stream"); return ok and src or nil end

function S:enter(opts)
  App.closeParent()
  self.camera = opts and opts.camera
  self.phase, self.t = "start", 0
  self.demo, self.demoT, self.demoSpeed = "idle", 0, 1
  self.step, self.stars, self.done = 0, 0, {}
  self.label, self.lyric, self.hint = nil, nil, nil
  self.progress, self.meMood, self.bunnyMood = 0, "happy", nil
  self.yayN, self.co = 0, nil
  self.march = self.march or music("assets/music/music-march.ogg")
  if self.march then self.march:setLooping(true) end
  self.clap = self.clap or love.audio.newSource("assets/music/clap.ogg", "static")
  self.songJson = self.songJson or json.decode(love.filesystem.read("assets/music/song.json"))
  self.checker = Checker.new({sensitivity = App.set.sens})
  Sfx.stopMusic()
  App.body:rebuild(true)
  self.calibrated = App.body.cls.base ~= nil
end

function S:leave()
  if self.march then self.march:stop() end
  if self.song then self.song:stop() end
  Voice.stop()
  self.co = nil
end

-- ---- script helpers (inside the coroutine) ----
local function wait(sec) local t = 0; while t < sec do t = t + coroutine.yield() end end
function S:say(key) self.sayingUntil = self.t + Voice.say("voice", key); App.sayText = key end
function S:waitSay() while self.t < (self.sayingUntil or 0) do coroutine.yield() end end
function S:visible() return App.body.feat ~= nil and App.net:secondsSinceFrame() < 0.6 end

function S:praise()
  self.label = nil                                   -- the word leaves when the move is done, never shown over the praise
  self.yayN = self.yayN % #YAY + 1
  Sfx.play("chime"); if App.set.sound then self.clap:stop(); self.clap:play() end
  local W = love.graphics.getWidth(); Fx.confetti(W)
  self.stars = self.stars + 1; self.starFly = 1
  self.demo, self.demoT = "clap", 0; self.meMood = "win"
  self:say(YAY[self.yayN]); self:waitSay(); wait(0.4)
  self.meMood = "happy"
end

function S:script()
  -- 1. Bunny's song (19.5 s): hops in, dances, jumps, left-right, clap; lyrics light up word by word
  self.phase = "song"
  if self.march then self.march:stop() end
  self.song = music("assets/music/song-" .. I.lang .. ".ogg")
  if self.song and App.set.sound then self.song:play() end
  self.songT = 0
  local plan = {{0, "enter"}, {5.4, "dance"}, {8.0, "jump"}, {10.7, "leftright"}, {13.4, "clap"}, {16.0, "dance"}}
  local dur = self.songJson.duration or 19.47
  while self.songT < dur do
    local cur = "enter"
    for _, p in ipairs(plan) do if self.songT >= p[1] then cur = p[2] end end
    if cur ~= self.demo then self.demo, self.demoT = cur, 0 end
    coroutine.yield()
  end
  if self.song then self.song:stop() end
  self.lyric = nil
  if self.march and App.set.music and App.set.sound then self.march:play() end
  -- 2. hello
  self.phase = "moves"
  self.demo, self.demoT = "hello", 0
  self:say("hello"); self:waitSay()
  -- 3. the routine
  for i, m in ipairs(Rig.ROUTINE) do
    self.step = i
    if self.camera then
      local lastSee = -1e9
      while not self:visible() and not self.skipWait do
        self.hint = "seeYou"
        if self.t - lastSee > 8 then lastSee = self.t; self:say("see") end
        coroutine.yield()
      end
      self.skipWait, self.hint = false, nil
    end
    if m.song then self.demo, self.demoT = "song", 0; self:say("song"); self:waitSay() end
    local demoName = m.song and "head" or m.id
    local ok = false
    for attempt = 1, 3 do
      -- the word and Bunny's demonstration of that same move start on the same frame
      self.demo, self.demoT, self.demoSpeed = demoName, 0, (attempt == 2) and 0.8 or 1
      self.label = m
      if attempt == 1 then self:say(m.say); self:waitSay(); if i <= 2 then self:say("like"); self:waitSay() end
      elseif attempt == 2 then self:say("again"); self:waitSay(); self:say(m.say)
      else self:say("together"); self:waitSay(); self:say(m.say) end
      if not self.camera then
        wait(Rig.demoLength(demoName) / self.demoSpeed + 0.5); ok = true; break
      end
      self.checker:start(m, App.body.t)
      self.checkStart, self.checkOn, self.progress = self.t, true, 0
      while self.t - self.checkStart < ATTEMPT[attempt] and not self.checkDone and not self.forceDone do coroutine.yield() end
      self.checkOn = false
      if self.checkDone or self.forceDone then ok = true; self.checkDone, self.forceDone = false, false; break end
      if attempt < 3 then Sfx.play("boop") end
    end
    self.demoSpeed = 1
    if ok then self:praise() else self.label = nil; self:say("try"); self:waitSay() end
    self.done[i] = true
  end
  -- 4. the end: dance, confetti, "You are ready! Let's play!"
  self.label = nil
  self.phase = "end"
  self.demo, self.demoT = "dance", 0
  Fx.confetti(love.graphics.getWidth()); Sfx.play("party")
  self:say("ready")
  while true do coroutine.yield() end
end

function S:onFrames(frames)
  for _, fr in ipairs(frames) do
    -- quietly calibrate the runner's classifier whenever the child stands still in the middle
    if not App.body.cls.base then
      local r = App.body:frame(fr, "calib")
      self.calibFrames = (r.seen and r.full and r.inBox) and (self.calibFrames or 0) + 1 or 0
      if self.calibFrames >= 45 and App.body.cls:calibrate() then self.calibrated = true end
      if self.checkOn then
        local st = self.checker:update(fr.lm, fr.ts, {}, App.body.cls)
        self.progress = st.progress; if st.done then self.checkDone = true end
      end
    else
      local evs = App.body:frame(fr, "live")
      if self.checkOn then
        local st = self.checker:update(fr.lm, fr.ts, evs, App.body.cls)
        self.progress = st.progress; if st.done then self.checkDone = true end
      end
    end
  end
end

function S:update(dt)
  self.t = self.t + dt
  if self.demo ~= self.lastDemo or self.demoT == 0 then self.demoStartToken = (self.demoStartToken or 0) + 1; self.lastDemo = self.demo end
  self.demoT = self.demoT + dt * (self.demoSpeed or 1)
  if self.songT then self.songT = self.song and self.song:isPlaying() and self.song:tell() or (self.songT + dt) end
  if self.starFly then self.starFly = self.starFly - dt * 1.5; if self.starFly <= 0 then self.starFly = nil end end
  -- music ducking: 0.10 while Bunny talks, 0.30 otherwise
  if self.march then self.march:setVolume((Voice.speaking() and 0.10 or 0.30) * (App.set.sound and 1 or 0)) end
  if self.phase == "song" and self.songJson then
    local lines = self.songJson.lines[I.lang] or self.songJson.lines.en
    self.lyric = nil
    for _, l in ipairs(lines) do if self.songT >= l.t - 0.3 and self.songT < l.t + l.d + 0.6 then self.lyric = {text = l.text, p = (self.songT - l.t) / l.d} end end
  end
  if self.co and coroutine.status(self.co) ~= "dead" then
    local ok, err = coroutine.resume(self.co, dt)
    if not ok then error(err) end
  end
end

-- karaoke: words light up in proportion to elapsed time in the line
local function karaoke(text, p, x, y, size)
  local words = {}
  for w in text:gmatch("%S+") do words[#words + 1] = w end
  local lit = math.floor(math.max(0, math.min(1, p)) * #words + 0.999)
  local f = U.font(size, I.rtl()); love.graphics.setFont(f)
  local parts, total = {}, 0
  for i, w in ipairs(words) do local sw = U.shape(w); parts[i] = sw; total = total + f:getWidth(sw) + f:getWidth(" ") end
  local xx = x - total / 2
  local order = {}
  for i = 1, #words do order[i] = I.rtl() and (#words - i + 1) or i end
  for _, i in ipairs(order) do
    local col = (i <= lit) and U.C.pink or {0.5, 0.45, 0.6}
    U.outlined(parts[i], xx, y, size, col, U.C.white, "left")
    xx = xx + f:getWidth(parts[i]) + f:getWidth(" ")
  end
end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  require("art").background("meadow", W, H)
  -- two soft stages: BUNNY (left) and ME (right), with name tags
  U.rrect(W * 0.03, H * 0.2, W * 0.44, H * 0.66, 40 * s, {0.86, 0.95, 1, 0.45})
  if self.camera then U.rrect(W * 0.53, H * 0.2, W * 0.44, H * 0.66, 40 * s, {1, 0.9, 0.95, 0.45}) end
  U.rrect(W * 0.25 - 80 * s, H * 0.86 - 4 * s, 160 * s, 48 * s, 24 * s, U.C.panel, true)
  U.text("BUNNY", W * 0.25, H * 0.86 + 20 * s, 30 * s, U.C.blue)
  if self.camera then
    U.rrect(W * 0.75 - 70 * s, H * 0.86 - 4 * s, 140 * s, 48 * s, 24 * s, U.C.panel, true)
    U.text(I.t("me"), W * 0.75, H * 0.86 + 20 * s, 30 * s, U.C.pink)
  end
  -- progress dots + stars
  local n = #Rig.ROUTINE
  for i = 1, n do
    love.graphics.setColor(self.done[i] and U.C.green or (i == self.step and U.C.orange or {1, 1, 1}))
    love.graphics.circle("fill", W / 2 + (i - (n + 1) / 2) * 34 * s, 30 * s, 11 * s)
  end
  U.star(W - 250 * s, 32 * s, 22 * s); U.text(tostring(self.stars), W - 210 * s, 32 * s, 32 * s, U.C.ink)
  -- BUNNY demo
  local u = H * 0.17
  -- Bunny: the character pack's authored animations (anticipation, squash, overshoot)
  local ANIM = {enter = "jump", hello = "wave", jump = "jump", left = "jump_left", right = "jump_right", head = "hands_on_head",
    up = "hands_up", down = "hands_down", turn = "turn_around", shoulders = "shoulders", knees = "knees", toes = "toes",
    song = "dance", clap = "clap", dance = "dance", leftright = "dance", idle = "idle_bounce"}
  local an = ANIM[self.demo] or "idle_bounce"
  local loopIt = (an == "dance" or an == "idle_bounce" or an == "wave" or an == "jump" or an == "jump_left" or an == "jump_right" or an == "clap" or an == "turn_around")
  local key = self.demo .. ":" .. tostring(self.demoStartToken)
  Fig.character("bunny", an, W * 0.25, H * 0.56, u, {id = "wu_teacher", anim = true, loop = loopIt, restart = self.lastAnimKey ~= key,
    speed = self.demoSpeed or 1, talk = Voice.level() * 3})
  self.lastAnimKey = key
  -- ME (live)
  if self.camera then
    local b = App.body.cls.base
    local aspect = (App.net.w and App.net.h and App.net.h > 0) and (App.net.w / App.net.h) or 16 / 9
    if App.body.lm and App.body.feat then
      local Pose = require("pose")
      local cur = Pose.fromLandmarks(App.body.lm, aspect, App.body.feat.torso, b and {b.cx, b.hip} or nil)
      if cur then
        self.mePose = Pose.smooth(self.mePose, cur, 0.55)
        local mp = self.mePose
        Fig.character(App.puppetKind(1), mp.pose, W * 0.75, H * 0.56, u, {id = "wu_me", sx = mp.sx,
          ox = math.max(-2, math.min(2, mp.ox * 1.2)), oy = math.max(-1, math.min(0.6, mp.oy * 1.6)),
          smile = self.meMood == "win" and "big" or nil})
      end
    end
    if self.checkOn or self.progress > 0 then
      love.graphics.setColor(1, 1, 1, 0.7); love.graphics.setLineWidth(14 * s); love.graphics.circle("line", W * 0.75 + 130 * s, H * 0.86 + 20 * s, 26 * s)
      love.graphics.setColor(U.C.green); love.graphics.arc("line", "open", W * 0.75 + 130 * s, H * 0.86 + 20 * s, 26 * s, -math.pi / 2, -math.pi / 2 + 2 * math.pi * self.progress)
    end
  end
  if self.starFly then U.star(W - 250 * s + (W * 0.5 - W + 250 * s) * self.starFly, 32 * s + (H * 0.4) * self.starFly, 40 * s) end
  -- big label for the current move
  if self.label then
    local txt = (I.lang == "ar") and self.label.ar or self.label.en
    U.outlined(txt, W / 2, H * 0.14, 64 * s, U.C.purple, U.C.white)
  end
  if self.lyric then karaoke(self.lyric.text, self.lyric.p, W / 2, H * 0.14, 44 * s) end
  if self.hint then U.outlined(I.t(self.hint), W / 2, H * 0.26, 40 * s, U.C.pink, U.C.white) end
  if self.phase == "start" then
    U.outlined(I.t("warm"), W / 2, H * 0.22, 80 * s, U.C.pink, U.C.white)
    U.button("start", I.t("start"), W / 2 - 180 * s, H * 0.4, 360 * s, 110 * s, U.C.green, 54 * s)
    U.button("menu", I.t("home"), W / 2 - 130 * s, H * 0.4 + 130 * s, 260 * s, 60 * s, U.C.blue, 26 * s)
  elseif self.phase == "end" then
    U.outlined(I.t("ready"), W / 2, H * 0.22, 64 * s, U.C.green, U.C.white)
    U.button("play", I.t("letsPlay"), W / 2 - 240 * s, H * 0.36, 480 * s, 120 * s, U.C.green, 56 * s)
    U.button("again", I.t("again"), W / 2 - 120 * s, H * 0.36 + 140 * s, 240 * s, 60 * s, U.C.pink, 28 * s)
  elseif self.phase == "moves" and self.camera then
    -- grown-up escape hatch: accept a move the camera missed
    U.button("did", I.t("didIt"), 20 * s, H - 90 * s, 220 * s, 64 * s, U.C.orange, 28 * s)
  end
end

function S:didIt() if self.checkOn then self.forceDone = true elseif self.hint then self.skipWait = true end end

function S:onButton(id)
  if id == "start" then self.co = coroutine.create(function() self:script() end)
  elseif id == "menu" then App.switch("menu")
  elseif id == "again" then App.switch("warmup", {camera = self.camera})
  elseif id == "play" then App.switch("menu", {go = true})
  elseif id == "did" then self:didIt() end
end
function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then App.switch("menu") return end
  if k == "h" then self:didIt() return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
