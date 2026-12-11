-- Bunny Dash (LÖVE 11.5 port). See README.md for how to run it with the camera helper.
love.filesystem.setRequirePath("?.lua;?/init.lua;lib/?.lua;core/?.lua;systems/?.lua;audio/?.lua;render/?.lua;states/?.lua")

local Settings = require("settings")
local I = require("i18n")
local U = require("ui")
local Game = require("game")
local NetPose = require("netpose")
local Body = require("body")
local Sfx = require("sfx")
local Voice = require("voice")
local Fx = require("fx")

App = {states = {}, timers = {}, gearHold = 0, args = {}}

-- ---------- timers (cancelled on every state change: the web bugs came from stale timers) ----------
function App.after(sec, fn) App.timers[#App.timers + 1] = {t = sec, fn = fn} end
local function runTimers(dt)
  local due = {}
  for i = #App.timers, 1, -1 do
    local tm = App.timers[i]; tm.t = tm.t - dt
    if tm.t <= 0 then table.remove(App.timers, i); due[#due + 1] = tm.fn end
  end
  for i = #due, 1, -1 do due[i]() end
end

function App.switch(name, ...)
  if App.state and App.state.leave then App.state:leave() end
  App.timers = {}
  App.stateName = name
  App.state = App.states[name]
  U.focus = 1
  if App.state.enter then App.state:enter(...) end
end

function App.save() Settings.save(App.set) end
function App.puppetKind(i) return App.set["puppet" .. i] or (i == 1 and "me" or "bear") end

function App.applySettings()
  I.lang = App.set.lang
  Sfx.enabled = App.set.sound; Sfx.musicOn = App.set.music
  Voice.enabled = App.set.sound; Voice.cues = App.set.voice
  if not App.set.music or not App.set.sound then Sfx.stopMusic() end
  App.body:setSensitivity(App.set.sens); App.body:setFlip(App.set.flip)
end

-- ---------- remote commands from the phone (§5.8): play / warm / did / home / sound / lang / flip / sens ----------
local function onCommand(m)
  local a = m.a
  if a == "play" then App.switch("calib")
  elseif a == "warm" then App.switch("warmup", {camera = true})
  elseif a == "home" then App.parentOpen = false; App.switch("menu")
  elseif a == "did" then if App.state.didIt then App.state:didIt() end
  elseif a == "sound" then App.set.sound = not App.set.sound; App.applySettings(); App.save()
  elseif a == "lang" then App.set.lang = (App.set.lang == "en") and "ar" or "en"; App.applySettings(); App.save()
  elseif a == "flip" then App.set.flip = not App.set.flip; App.applySettings(); App.save()
  elseif a == "sens" then
    local s = m.v or ({low = "normal", normal = "high", high = "low"})[App.set.sens] or "normal"
    if s == "mid" then s = "normal" end
    App.set.sens = s; App.applySettings(); App.save()
  elseif a == "touch" and m.x and m.y and App.state.mousepressed then
    local W, H = love.graphics.getDimensions(); App.state:mousepressed(m.x * W, m.y * H, 1)
  end
end

local function parseArgs(arg)
  local a = {}
  for i = 1, #(arg or {}) do
    local s = arg[i]
    local k, v = s:match("^%-%-([%w%-]+)=?(.*)$")
    if k then a[k] = (v ~= "" and v) or true end
  end
  return a
end

function love.load(arg)
  App.args = parseArgs(arg)
  love.graphics.setDefaultFilter("linear", "linear")
  App.set = Settings.load()
  if App.args.lang then App.set.lang = App.args.lang end
  I.lang = App.set.lang
  App.net = NetPose.new(tonumber(App.args.port) or 47800)
  App.body = Body.new(App.set)
  App.G = Game.new(App.set)
  Sfx.load()
  if love.filesystem.getInfo("assets/characters/bunny/rig.json") then
    local Cut = require("cutrig")
    local brig = Cut.load(love.filesystem.read("assets/characters/bunny/rig.json"))
    require("proportions").teach(brig)
    require("rig").usePack(Cut, brig)
  end
  App.applySettings()
  for _, n in ipairs({"menu", "calib", "run", "warmup", "camtest", "parent", "sing", "dance", "exercise", "family", "posesheet", "replay"}) do App.states[n] = require(n) end
  if App.args.test then
    App.test = require("autotest"); App.test.start(App.args)
  end
  local start = App.args.state or "menu"
  if App.args.posesheet then App.switch("posesheet", {kind = App.args.kind, cast = App.args.cast, out = App.args.out})
  elseif App.args.replay then App.switch("replay", {file = App.args.replay, out = App.args.out, kind = App.args.kind, move = App.args.move, anim = App.args.anim, label = App.args.label and App.args.label:gsub("_", " ")})
  else App.switch(start) end
  App.stateSendT = 0
end

function love.update(dt)
  dt = math.min(dt, 0.05)
  if App.test then App.test.update(dt) end
  local frames = App.net:poll(onCommand)
  if App.state.onFrames and #frames > 0 then App.state:onFrames(frames) end
  runTimers(dt)
  -- 1-second press-and-hold on the gear opens the grown-ups corner
  if App.gearDown then
    App.gearHold = App.gearHold + dt
    if App.gearHold >= 1 then App.gearDown = false; App.gearHold = 0; App.openParent() end
  else App.gearHold = math.max(0, App.gearHold - dt * 3) end
  if App.parentOpen then App.states.parent:update(dt) end
  App.state:update(dt)
  Fx.update(dt)
  Voice.update()
  Sfx.duck(Voice.speaking())
  App.stateSendT = App.stateSendT - dt
  if App.stateSendT <= 0 then
    App.stateSendT = 1
    App.net:sendState({page = App.stateName, say = App.sayText or "", flip = App.set.flip, sens = App.set.sens, stars = App.G.stars})
  end
end

function App.openParent() App.parentOpen = true; App.G.parentOpen = true; App.states.parent:enter() end
function App.closeParent() App.parentOpen = false; App.G.parentOpen = false end

function App.gearRect()
  local W = love.graphics.getWidth(); local s = App.ui()
  return W - 70 * s, 50 * s, 34 * s
end
function App.ui() local W, H = love.graphics.getDimensions(); return math.min(W / 1280, H / 720) end

function App.drawGear()
  local gx, gy, r = App.gearRect()
  U.gear(gx, gy, r, App.gearHold)
end

function love.draw()
  U.begin()
  App.state:draw()
  if App.state.showGear ~= false then App.drawGear() end
  if App.parentOpen then U.begin(); App.states.parent:draw() end
  Fx.draw(App.ui())
  if App.test and App.test.draw then App.test.draw() end
end

local function inGear(x, y) local gx, gy, r = App.gearRect(); return (x - gx) ^ 2 + (y - gy) ^ 2 < (r * 1.5) ^ 2 end

function love.mousepressed(x, y, b, istouch)
  if App.parentOpen then return App.states.parent:mousepressed(x, y) end
  if App.state.showGear ~= false and inGear(x, y) then App.gearDown = true; return end
  if App.state.mousepressed then App.state:mousepressed(x, y, b, istouch) end
end
function love.mousereleased(x, y, b)
  App.gearDown = false
  if not App.parentOpen and App.state.mousereleased then App.state:mousereleased(x, y, b) end
end

function love.keypressed(k)
  if k == "p" and not App.parentOpen then return App.openParent() end
  if App.parentOpen then return App.states.parent:keypressed(k) end
  if k == "f11" then love.window.setFullscreen(not love.window.getFullscreen()) return end
  if App.state.keypressed then App.state:keypressed(k) end
end

function love.gamepadpressed(_, btn)
  local map = {dpup = "up", dpdown = "down", dpleft = "left", dpright = "right", a = "return", b = "escape"}
  if map[btn] then love.keypressed(map[btn]) end
end

function love.resize() end

-- automated tests: print the error and quit instead of showing the error screen forever
local defaultHandler = love.errorhandler
function love.errorhandler(msg)
  if App.args and App.args.test then
    print("ERROR: " .. tostring(msg) .. "\n" .. debug.traceback("", 2))
    pcall(love.filesystem.write, "autotest-report.txt", "ERROR: " .. tostring(msg) .. "\n" .. debug.traceback("", 2))
    return nil
  end
  return defaultHandler(msg)
end
