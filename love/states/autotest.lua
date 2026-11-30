-- Automated end-to-end driver (developer use): `love . --test=body` or `--test=shots`.
-- It plays the child: synthetic 33-point skeletons (built from the warm-up rig) are sent over REAL UDP to the
-- game's own port, so netpose -> classifier -> game is exercised exactly like the camera helper would.
-- Writes autotest-report.txt and screenshots into the LÖVE save folder, then quits.
local socket = require("socket")
local json = require("json")
local Rig = require("rig")
local Game = require("game")
local T = {}

local function lmToList(lm)
  local l = {}
  for i = 1, 33 do local p = lm[i]; l[#l + 1] = p.x; l[#l + 1] = p.y; l[#l + 1] = 0; l[#l + 1] = p.visibility end
  return l
end

function T.start(args)
  T.mode = args.test; T.only = args.only
  T.u = socket.udp(); T.u:setsockname("0.0.0.0", 0)   -- LuaSocket 3.0-rc1: an unbound UDP socket cannot sendto
  T.port = tonumber(args.port) or 47800
  T.t, T.ms, T.seq, T.sendAcc = 0, 1000, 0, 0
  T.log, T.shots, T.queue = {}, 0, {}
  T.child = {ox = 0, oy = 0, pose = Rig.P.STAND, visible = true}
  T.co = coroutine.create(function() T.script() end)
end

local function say(...) local s = string.format(...); T.log[#T.log + 1] = string.format("[%6.1f s] %s", T.t, s); print(s) end
local function wait(sec) local t = 0; while t < sec do t = t + coroutine.yield() end end
local function waitFor(fn, timeout) local t = 0; while not fn() do t = t + coroutine.yield(); if t > (timeout or 30) then return false end end; return true end
local function shot(name) T.queue[#T.queue + 1] = name end
local function press(id)
  for _, b in ipairs(require("ui").buttons) do
    if b.id == id then love.mousepressed(b.x + b.w / 2, b.y + b.h / 2, 1); love.mousereleased(b.x + b.w / 2, b.y + b.h / 2, 1); return true end
  end
  say("button %s not found", id); return false
end

-- one small hop: ~4 % of body height, ~200 ms in the air, both feet off the floor
local function hop(amp, kids)
  amp = amp or 0.12
  kids = kids or {T.child}
  local t = 0
  while t < 0.2 do t = t + coroutine.yield(); for _, k in ipairs(kids) do k.oy = -amp * math.sin(math.min(1, t / 0.2) * math.pi) end end
  for _, k in ipairs(kids) do k.oy = 0 end
end
local SQUAT = (function()
  local p = {}
  for _, j in ipairs(Rig.J) do p[j] = {Rig.P.STAND[j][1], Rig.P.STAND[j][2]} end
  for _, j in ipairs({0, 11, 12, 13, 14, 15, 16}) do p[j][2] = p[j][2] + 0.55 end
  for _, j in ipairs({23, 24}) do p[j][2] = p[j][2] + 0.3 end
  p[25] = {-.4, .75}; p[26] = {.4, .75}
  return p
end)()

-- the synthetic child reacts to the on-screen cue like a (slightly slow) 4-year-old
local function playLikeAChild(sec, react)
  local t = 0
  local lastCue = nil
  while t < sec do
    local G = App.G
    if G.cue ~= lastCue then
      lastCue = G.cue
      if G.cue == "JUMP" then wait(react or 0.5); hop()
      elseif G.cue == "DUCK" then wait(react or 0.5); T.child.pose = SQUAT; wait(1.6); T.child.pose = Rig.P.STAND
      elseif G.cue == "LEFT" or G.cue == "RIGHT" then
        wait(react or 0.5)
        local before = G.lane
        local want = G.lane + ((G.cue == "LEFT") and -1 or 1)
        T.laneChecks = T.laneChecks or {}
        T.laneChecks[#T.laneChecks + 1] = {cue = G.cue, from = before}
        T.child.ox = want * 1.6                           -- rig x is mirror space: +ox = the child's own RIGHT (lane +1)
      end
    end
    t = t + coroutine.yield()
  end
end


-- ---------- the movement modes ----------
local function settle(sec) T.child.pose = Rig.P.STAND; wait(sec or 2.0) end

function T.modes()
  local m = T.mode
  if m == "sing" or m == "sing2" then
    local two = m == "sing2"
    if two then T.child.cx = 0.72; T.child2 = {cx = 0.28, pose = Rig.P.STAND, ox = 0, oy = 0, visible = true} end
    App.switch("sing", {players = two and 2 or 1}); settle(1)
    local S = App.states.sing
    local shotDone = false
    -- child 1 copies every part 0.25 s after Bunny starts it; child 2 (if any) only does every other word
    local lastWord = 0
    while S.phase ~= "end" do
      if S.phase == "sing" and S.word ~= lastWord then
        lastWord = S.word
        local part = S.part
        wait(0.2)
        if part then T.child.pose = Rig.PART_POSE[part]; if two then T.child2.pose = (S.word % 2 == 0) and Rig.PART_POSE[part] or Rig.P.STAND end end
        if not shotDone and S.word == 5 then shot("30-sing" .. (two and "2" or "")); shotDone = true end
      end
      coroutine.yield()
    end
    local words = 0; for _, w in ipairs(Rig.HSKT) do if w[1] ~= "and" then words = words + 1 end end
    say("%s: child 1 stars %d of %d parts (3 rounds), child 2 stars %d, winner %s", m, S.stars[1], words * 3, S.stars[2], tostring(S.winner))
    wait(0.5); shot("31-sing-end" .. (two and "2" or ""))
    return S.stars[1] >= words * 3 * 0.85 and (not two or (S.stars[2] < S.stars[1] and S.winner == 1))
  elseif m == "dance" or m == "dance2" then
    local two = m == "dance2"
    if two then T.child.cx = 0.72; T.child2 = {cx = 0.28, pose = Rig.P.STAND, ox = 0, oy = 0, visible = true} end
    App.switch("dance", {players = two and 2 or 1}); settle(1)
    local D = App.states.dance
    local lastMove, n = 0, 0
    while D.phase ~= "end" do
      if D.phase == "dance" and D.move ~= lastMove then
        lastMove = D.move; n = n + 1
        local target = D.target
        wait(0.5); T.child.pose = target                -- child 1 copies each move half a second late
        if two and n % 3 == 0 then T.child2.pose = target elseif two then T.child2.pose = Rig.P.STAND end
        if n == 3 then wait(0.6); shot("32-dance" .. (two and "2" or "")) end
      end
      coroutine.yield()
    end
    say("%s: moves %d, child 1 stars %d crowns %d, child 2 stars %d crowns %d", m, D.move - 1, D.stars[1], D.crowns[1], D.stars[2], D.crowns[2])
    shot("33-dance-end" .. (two and "2" or ""))
    return D.stars[1] >= (D.move - 1) * 0.85 and (not two or (D.crowns[1] > D.crowns[2] and D.stars[2] >= 1 and D.stars[2] < D.stars[1]))
  elseif m == "exercise" then
    App.switch("exercise", {players = 1}); settle(2.5)
    local E = App.states.exercise
    local log = {}
    local SQ = {}
    for _, j in ipairs(Rig.J) do SQ[j] = {Rig.P.STAND[j][1], Rig.P.STAND[j][2]} end
    for _, j in ipairs({0, 11, 12, 13, 14, 15, 16}) do SQ[j][2] = SQ[j][2] + 0.55 end
    for _, j in ipairs({23, 24}) do SQ[j][2] = SQ[j][2] + 0.3 end
    local guard = 0
    local t0 = T.t
    while E.phase ~= "end" and T.t - t0 < 240 do

      if E.phase == "go" then
        local id = E.ex.id
        if id == "jacks" then T.child.pose = Rig.P.JACK; wait(0.45); T.child.pose = Rig.P.STAND; wait(0.45)
        elseif id == "arms" then T.child.pose = Rig.P.UP; wait(0.45); T.child.pose = Rig.P.STAND; wait(0.45)
        elseif id == "squats" then T.child.pose = SQ; wait(0.7); T.child.pose = Rig.P.STAND; wait(0.7)
        elseif id == "hops" then hop(0.12); wait(0.6)
        else T.child.ox = (T.child.ox <= 0) and 1.6 or -1.6; wait(0.6) end
        if E.counters[1].count == 4 and not log[id] then shot("34-ex-" .. id) end
        if E.counters[1].count >= 10 and not log[id] then log[id] = true; say("exercise %s: 10 reps counted", id); T.child.ox = 0; T.child.pose = Rig.P.STAND end
      else coroutine.yield() end
    end
    local n = 0; for _ in pairs(log) do n = n + 1 end
    return n == 5 and E.phase == "end"
  elseif m == "family" then
    T.child.cx = 0.75; T.child2 = {cx = 0.25, pose = Rig.P.STAND, ox = 0, oy = 0, visible = true}
    App.switch("family"); wait(0.4); shot("35-family-pick")
    App.switch("family", {game = "highfive"}); settle(2)
    -- walk towards each other with arms out, touch, step back: 4 times
    for i = 1, 4 do
      T.child.pose, T.child2.pose = Rig.P.TPOSE, Rig.P.TPOSE
      for k = 0, 10 do T.child.cx, T.child2.cx = 0.75 - k * 0.0093, 0.25 + k * 0.0093; wait(0.06) end
      if i == 2 then shot("36-highfive") end
      wait(0.3)
      for k = 10, 0, -1 do T.child.cx, T.child2.cx = 0.75 - k * 0.0093, 0.25 + k * 0.0093; wait(0.04) end
      T.child.pose, T.child2.pose = Rig.P.STAND, Rig.P.STAND; wait(0.6)
    end
    local hf = App.states.family.stars
    say("high fives counted: %d of 4", hf)
    App.switch("family", {game = "together"}); settle(2.5)
    for i = 1, 4 do hop(0.12, {T.child, T.child2}); wait(1.0) end
    for i = 1, 2 do hop(0.12, {T.child}); wait(1.0) end      -- one alone: no star
    shot("37-together")
    local tg = App.states.family.stars
    say("jump-together stars: %d of 4 (plus 2 single jumps that must not count)", tg)
    return hf == 4 and tg == 4
  end
end

-- ---------- showreel: a recorded tour of the game, a simulated child playing every mode ----------
function T.caption(txt) T.cap, T.capT = txt, 3.5 end
function T.showreel()
  local function follow(sec, S, getPart)        -- child copies what Bunny shows, a quarter second late
    local t, last = 0, nil
    while t < sec do
      local p = getPart()
      if p ~= last then last = p; local d = 0; while d < 0.25 do d = d + coroutine.yield(); t = t + d end; if p then T.child.pose = p end end
      t = t + coroutine.yield()
    end
  end
  if T.only == "me" then
    App.switch("warmup", {camera = true}); wait(2.5); T.child.pose = Rig.P.UP; wait(2)
    local W = App.states.warmup; local mp = W.mePose
    say("child UP wrist15 %.2f,%.2f | ME pose wrist15 %s | lm %s feat %s", Rig.P.UP[15][1], Rig.P.UP[15][2],
      mp and string.format("%.2f,%.2f", mp.pose[15][1], mp.pose[15][2]) or "nil", tostring(App.body.lm ~= nil), tostring(App.body.feat ~= nil))
    shot("60-me-up"); wait(0.5); T.finish(true); return end
  if T.only == "warmup" then App.switch("warmup", {camera = true}); wait(0.5); press("start"); wait(1); App.states.warmup.songT = 19.0; if App.states.warmup.song then App.states.warmup.song:stop() end; wait(3)
    local W = App.states.warmup; local tW = 0
    while tW < 60 do local step = Rig.ROUTINE[W.step or 1]
      if W.checkOn and step and step.id == "jump" then hop(0.12); wait(0.5) end
      if W.checkOn and step and step.id == "left" then T.child.ox = 1.6 elseif W.checkOn and step and step.id == "right" then T.child.ox = -1.6 else T.child.ox = 0 end
      local dt = coroutine.yield(); tW = tW + dt; T.dbgT = (T.dbgT or 0) + dt
      if T.dbgT > 1.5 then T.dbgT = 0; local mp = W.mePose
        say("step %s %s checkOn %s base %s feat %s meOx %s childOx %s", tostring(W.step), step and step.id or "-", tostring(W.checkOn), tostring(App.body.cls.base ~= nil), tostring(App.body.feat ~= nil), mp and string.format("%.2f", mp.ox) or "nil", tostring(T.child.ox)) end
    end
    T.finish(true); return end
  App.switch("menu"); T.caption("Start screen"); wait(4)
  -- warm-up: Bunny's song, then the first moves with ME copying
  App.switch("warmup", {camera = true}); wait(0.5); press("start"); T.caption("Copy the Bunny: Bunny's song"); wait(9)
  if App.states.warmup.song then App.states.warmup.song:stop() end; App.states.warmup.songT = 19.0; wait(4)
  T.caption("Copy the Bunny: ME copies the child")
  local W = App.states.warmup
  local tW = 0
  while tW < 45 do
    local step = Rig.ROUTINE[W.step or 1]
    if step and step.kind == "hold" and W.label then
      -- copy along while Bunny demonstrates, a moment behind
      T.child.pose = Rig.HOLD[step.id] or Rig.P.STAND
    end
    if W.checkOn and step then
      if step.kind == "hold" then T.child.pose = Rig.HOLD[step.id] or Rig.P.STAND
      elseif step.id == "turn" then wait(0.6); T.child.sx = -1; wait(1.3); T.child.sx = 1; wait(1.0)
      elseif step.id == "jump" then hop(0.12); wait(0.6)
      elseif step.id == "left" then T.child.ox = -1.6; wait(1.6); T.child.ox = 0
      elseif step.id == "right" then T.child.ox = 1.6; wait(1.6); T.child.ox = 0 end
    elseif not (step and step.kind == "hold" and W.label) then T.child.pose = Rig.P.STAND end
    tW = tW + coroutine.yield()
  end
  T.child.pose, T.child.ox = Rig.P.STAND, 0
  -- head, shoulders, knees and toes
  App.switch("sing", {players = 1}); T.caption("Head, Shoulders, Knees & Toes: hands travel head -> shoulders -> knees -> toes")
  local S = App.states.sing
  follow(26, S, function() return S.phase == "sing" and S.part and Rig.PART_POSE[S.part] or Rig.P.STAND end)
  -- dance battle, two players
  T.child.cx = 0.72; T.child2 = {cx = 0.28, pose = Rig.P.STAND, ox = 0, oy = 0, visible = true}
  App.switch("dance", {players = 2}); T.caption("Dance battle: two players, the closer copy wins the crown")
  local D = App.states.dance
  local t, last = 0, -1
  while t < 22 do
    if D.phase == "dance" and D.move ~= last then
      last = D.move; local tg = D.target
      wait(0.4); T.child.pose = tg; T.child2.pose = (D.move % 2 == 0) and tg or Rig.P.STAND
    end
    t = t + coroutine.yield()
  end
  -- family high five
  T.child.cx, T.child2.cx = 0.75, 0.25; T.child.pose, T.child2.pose = Rig.P.STAND, Rig.P.STAND
  App.switch("family", {game = "highfive"}); T.caption("Family: High five!"); wait(2)
  for i = 1, 3 do
    T.child.pose, T.child2.pose = Rig.P.TPOSE, Rig.P.TPOSE
    for k = 0, 10 do T.child.cx, T.child2.cx = 0.75 - k * 0.0093, 0.25 + k * 0.0093; wait(0.06) end
    wait(0.6)
    for k = 10, 0, -1 do T.child.cx, T.child2.cx = 0.75 - k * 0.0093, 0.25 + k * 0.0093; wait(0.05) end
    T.child.pose, T.child2.pose = Rig.P.STAND, Rig.P.STAND; wait(0.5)
  end
  T.child2 = nil; T.child.cx = 0.5
  -- the running game with body control
  App.switch("calib"); T.caption("Running game: stand still, then 3 little jumps")
  waitFor(function() return App.states.calib.phase == "hops" end, 12)
  for i = 1, 3 do wait(0.7); hop(0.12) end
  waitFor(function() return App.stateName == "run" end, 8)
  T.caption("Running game: the child jumps, ducks and steps; the bunny does the same")
  local t2, lastCue = 0, nil
  while t2 < 30 do
    local G = App.G
    if G.cue ~= lastCue then
      lastCue = G.cue
      if G.cue == "JUMP" then wait(0.4); hop(0.12)
      elseif G.cue == "DUCK" then wait(0.4); T.child.pose = Rig.P.KNEES; T.child.oy = 0.5; wait(1.5); T.child.pose = Rig.P.STAND; T.child.oy = 0
      elseif G.cue == "LEFT" or G.cue == "RIGHT" then wait(0.4); local want = G.lane + ((G.cue == "LEFT") and -1 or 1); T.child.ox = want * 1.6 end
    end
    t2 = t2 + coroutine.yield()
  end
  T.finish(true)
end

function T.script()
  wait(0.5)
  if T.mode == "showreel" then T.showreel(); return end
  if T.mode ~= "shots" and T.mode ~= "body" and T.mode ~= "live" then T.finish(T.modes() and true or false); return end
  if T.mode == "shots" and T.only == "warmup" then
    App.switch("warmup", {camera = true}); wait(0.3); press("start"); wait(6); shot("50-warmup-song"); wait(15)
    while App.states.warmup.step < 4 do coroutine.yield() end
    wait(1.5); shot("51-warmup-move")
    T.finish(true); return
  end
  if T.mode == "shots" and T.only == "menu" then shot("40-menu"); wait(0.5); App.set.lang = "ar"; App.applySettings(); wait(0.3); shot("41-menu-ar"); App.set.lang = "en"; App.applySettings(); T.finish(true); return end
  if T.mode == "shots" and T.only == "camtest" then App.switch("camtest"); wait(2); say("camtest: frames %d fps %d", App.net.frames, App.body:fps()); T.finish(true); return end
  if T.mode == "shots" and T.only == "cue" then
    press("touch")
    for _, want in ipairs({"JUMP", "DUCK", "LEFT", "RIGHT"}) do
      if waitFor(function() return App.G.cue == want end, 40) then wait(0.4); shot("cue-" .. want); wait(0.2)
        if want == "JUMP" then require("game").doJump(App.G) elseif want == "DUCK" then App.G.duckUntil = App.G.t + 3
        else require("game").setLane(App.G, App.G.lane + (want == "LEFT" and -1 or 1)) end end
    end
    T.finish(true); return
  end
  if T.mode == "shots" then
    shot("01-menu-en"); wait(0.3)
    App.set.lang = "ar"; App.applySettings(); wait(0.3); shot("02-menu-ar"); wait(0.3)
    App.set.lang = "en"; App.applySettings()
    press("touch"); wait(14); shot("03-run-touch"); wait(0.2)
    for _ = 1, 6 do local G = App.G
      if G.cue then shot("04-run-cue"); break end; wait(1) end
    App.openParent(); wait(0.3); shot("05-parent"); wait(0.2); App.closeParent()
    App.switch("warmup", {camera = false}); wait(0.3); shot("06-warmup-start")
    press("start"); wait(9.5); shot("07-warmup-song"); wait(12); wait(4); shot("08-warmup-move")
    App.switch("camtest"); wait(1.5); shot("09-camtest"); say("camtest: frames received %d, fps %d, phase %s", App.net.frames, App.body:fps(), App.states.camtest.phase)
    T.finish(true)
    return
  end
  if T.mode == "live" then       -- frames come from the real camera helper (pose_server.py); just play and report
    press("body")
    local ok = waitFor(function() return App.states.calib.phase == "hops" end, 40)
    say("live: stand-still calibration done: %s", tostring(ok)); shot("20-live-hops")
    ok = waitFor(function() return App.stateName == "run" end, 25)
    say("live: hop calibration -> run: %s (thresh %.4f vel %.3f, saved %s)", tostring(ok), App.body.cls.hopThresh or -1, App.body.cls.hopVel or -1, tostring(App.set.hop ~= nil))
    local j0 = App.G.moves.jump
    wait(17); shot("21-live-run")
    local hops = App.G.moves.jump - j0
    say("live: jumps during the 10-hop section: %d; frames/s %d; delay %.1f ms", hops, App.body:fps(), App.net:medianLatency() or -1)
    j0 = App.G.moves.jump; wait(18)
    say("live: false jumps while standing: %d", App.G.moves.jump - j0)
    T.finish(hops >= 9 and App.G.moves.jump - j0 == 0)
    return
  end
  -- body: the full PLAY WITH MY BODY path through UDP
  T.child.visible = false
  press("body"); wait(1.0)
  say("phase after 1 s with no frames: %s", App.states.calib.phase)
  T.child.visible = true
  T.child.ox = 3.0; wait(1.5); shot("10-calib-center"); say("off-centre message: %s", App.states.calib.msg)
  T.child.ox = 0
  local ok = waitFor(function() return App.states.calib.phase == "hops" end, 10)
  say("stand-still calibration -> hops: %s", tostring(ok)); shot("11-hops")
  for i = 1, 3 do wait(0.8); hop(0.12) end
  ok = waitFor(function() return App.stateName == "run" end, 8)
  say("hop calibration done, run started: %s (thresh %.3f vel %.3f)", tostring(ok), App.body.cls.hopThresh or -1, App.body.cls.hopVel or -1)
  wait(2)
  -- 60 s of standing / marching / arm waving must give zero jumps (cue-free part: watch the jump counter)
  local j0 = App.G.moves.jump
  local t = 0
  App.G.freeze = false
  -- 20 s of play, responding to cues
  playLikeAChild(25, 0.4)
  shot("12-run-body")
  say("after 25 s: cleared %d bumps %d jumps %d ducks %d left %d right %d stars %d", App.G.cleared, App.G.bumps, App.G.moves.jump, App.G.moves.duck, App.G.moves.left, App.G.moves.right, App.G.stars)
  -- lost body -> paused after 1.2 s, back after 0.5 s
  T.child.visible = false; wait(1.6)
  say("child left the picture -> paused: %s", tostring(App.states.run.paused)); shot("13-paused")
  T.child.visible = true; wait(1.0)
  say("child back -> playing: %s", tostring(not App.states.run.paused))
  playLikeAChild(40, 0.4)
  local G = App.G
  say("after 65 s total: cleared %d bumps %d jumps %d ducks %d left %d right %d", G.cleared, G.bumps, G.moves.jump, G.moves.duck, G.moves.left, G.moves.right)
  say("bumps by type: jump %d duck %d block %d", G.bumpTypes.jump or 0, G.bumpTypes.duck or 0, G.bumpTypes.block or 0)
  -- every LEFT cue must have produced a left move and every RIGHT cue a right move
  local okDir = (G.moves.left > 0 or G.moves.right > 0)
  local nL, nR = 0, 0
  for _, c in ipairs(T.laneChecks or {}) do if c.cue == "LEFT" then nL = nL + 1 else nR = nR + 1 end end
  say("lane cues: %d LEFT, %d RIGHT; moves: %d left, %d right", nL, nR, G.moves.left, G.moves.right)
  okDir = okDir and G.moves.left >= nL and G.moves.right >= nR
  T.finish(G.cleared >= 8 and G.bumps <= 1 and okDir)
end

function T.finish(pass)
  say("RESULT: %s", pass and "PASS" or "FAIL")
  T.done = pass
  T.quitAt = T.t + 0.6
end

function T.update(dt)
  T.t = T.t + dt
  if T.quitAt and T.t >= T.quitAt then
    love.filesystem.write("autotest-report.txt", table.concat(T.log, "\n") .. "\n")
    love.event.quit(T.done and 0 or 1)
    return
  end
  if T.co and coroutine.status(T.co) ~= "dead" then
    local ok, err = coroutine.resume(T.co, dt); if not ok then say("ERROR %s", tostring(err)); T.finish(false) end
  end
  -- send a pose datagram at 30 fps with a capture timestamp
  T.sendAcc = T.sendAcc + dt
  while T.sendAcc >= 1 / 30 do
    T.sendAcc = T.sendAcc - 1 / 30
    T.ms = T.ms + 33.3; T.seq = T.seq + 1
    local msg
    if T.child.visible then
      local lm = Rig.toLandmarks({pose = T.child.pose, ox = T.child.ox, oy = T.child.oy, sx = T.child.sx}, {cx = T.child.cx or 0.5, cy = 0.55, scale = T.child.scale or 0.2, ar = 16 / 9})
      msg = {t = "p", seq = T.seq, ts = math.floor(T.ms), cap = socket.gettime() * 1000, w = 1280, h = 720, l = lmToList(lm), model = "synthetic"}
      local c2 = T.child2
      if c2 and c2.visible then
        msg.l2 = lmToList(Rig.toLandmarks({pose = c2.pose, ox = c2.ox, oy = c2.oy}, {cx = c2.cx, cy = 0.55, scale = c2.scale or 0.2, ar = 16 / 9}))
      end
    else
      msg = {t = "p", seq = T.seq, ts = math.floor(T.ms), cap = socket.gettime() * 1000, w = 1280, h = 720, l = {}, none = true}
    end
    if T.mode ~= "live" and (T.mode ~= "shots" or App.stateName == "camtest" or T.only == "warmup") then T.u:sendto(json.encode(msg), "127.0.0.1", T.port) end
  end
end

function T.draw()
  if T.cap and T.capT and T.capT > 0 then
    local U = require("ui"); local W, H = love.graphics.getDimensions()
    T.capT = T.capT - love.timer.getDelta()
    love.graphics.setColor(0, 0, 0, 0.55); love.graphics.rectangle("fill", 0, H - 64, W, 64)
    U.text(T.cap, W / 2, H - 32, 28, {1, 1, 1})
  end
  if #T.queue > 0 then
    local name = table.remove(T.queue, 1)
    love.graphics.captureScreenshot("shot-" .. name .. ".png")
    T.shots = T.shots + 1
  end
end

return T
