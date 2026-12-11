-- Setup screen (§3.4): the world keeps scrolling slowly with the bunny turned toward the viewer.
local U = require("ui")
local I = require("i18n")
local Game = require("game")
local Road = require("road")
local World = require("world")
local Sfx = require("sfx")
local S = {}

function S:enter(opts)
  self.go = opts and opts.go                       -- after the warm-up: one big LET'S PLAY button
  local G = App.G
  App.closeParent()
  Game.reset(G); G.mode = "setup"
  Sfx.startMusic("menu")
end

function S:update(dt) if self.go then Game.update(App.G, dt) end end

local TILES = {
  {"body", "run", {0.30, 0.77, 0.42}, "bunny", "jump", true},
  {"warm", "copy", {1, 0.44, 0.63}, "bunny", "wave", true},
  {"sing", "sing", {1, 0.6, 0.2}, "me", "hands_on_head"},
  {"dance", "dance", {0.55, 0.38, 0.95}, "bear", "disco", true},
  {"exercise", "exercise", {0.25, 0.62, 0.95}, "me", "cheer", true},
  {"family", "family", {0.95, 0.35, 0.45}, "family", "hands_up"},
  {"calm", "calm", {0.35, 0.4, 0.7}, "bunny", "dance_4"},
}

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui()
  local t = I.t
  if self.go then
    World.draw(Road.camera(W, H, 0, 0), App.G, U)
    U.outlined(t("title"), W / 2, 70 * s, 76 * s, U.C.pink, U.C.white)
    U.button("body", t("letsPlay"), W / 2 - 260 * s, H * 0.36, 520 * s, 130 * s, U.C.green, 60 * s)
    U.button("home", t("home"), W / 2 - 140 * s, H * 0.36 + 160 * s, 280 * s, 64 * s, U.C.blue, 28 * s)
    return
  end
  require("art").background("meadow", W, H)
  U.outlined(t("title"), W / 2, 56 * s, 70 * s, U.C.pink, U.C.white)
  local Fig, Rig = require("figures"), require("rig")
  local tw, th, gap = 290 * s, 222 * s, 18 * s
  local x0 = W / 2 - 2 * tw - 1.5 * gap
  local now = love.timer.getTime()
  for k, tl in ipairs(TILES) do
    local col, row = (k - 1) % 4, math.floor((k - 1) / 4)
    local x, y = x0 + col * (tw + gap), 110 * s + row * (th + gap)
    local hover = U.keyboardNav and U.focus == #U.buttons + 1
    U.button(tl[1], "", x, y, tw, th, tl[3], 10)
    love.graphics.setColor(1, 1, 1, 0.22); love.graphics.circle("fill", x + tw * 0.27, y + th * 0.52, th * 0.36)
    local bob = math.sin(now * 3 + k) * 0.04
    local u = th * 0.15
    if tl[4] == "family" then
      Fig.character(App.puppetKind(1), "hands_up", x + tw * 0.15, y + th * 0.42, u * 1.35, {id = "tileF1"})
      Fig.character(App.puppetKind(2), "hands_up", x + tw * 0.39, y + th * 0.42, u * 1.35, {id = "tileF2"})
    else
      Fig.character(tl[4], tl[5], x + tw * 0.27, y + th * 0.42, u * 1.6, {id = "tile" .. k, anim = tl[6], loop = true})
    end
    U.fit(t(tl[2]), x + tw * 0.72, y + th * 0.5, tw * 0.48, th * 0.8, 30 * s, U.C.white)
  end
  -- grown-up buttons in the free slot (row 2, column 4)
  local gx, gy = x0 + 3 * (tw + gap), 110 * s + th + gap
  local items = {{"touch", "touchPlay", U.C.blue}, {"watch", "watchOnly", U.C.purple}, {"char", "character", U.C.orange}, {"camtest", "camtestS", {0.45, 0.45, 0.55}}}
  local bh = (th - 3 * 8 * s) / 4
  for k, it in ipairs(items) do U.button(it[1], t(it[2]), gx, gy + (k - 1) * (bh + 8 * s), tw, bh, it[3], 22 * s) end
  -- the chosen character peeks out next to its button
  Fig.character(App.puppetKind(1), "wave_a", gx + tw - 30 * s, gy + 2 * (bh + 8 * s) + bh * 0.3, bh * 0.22, {id = "tileChar"})
  U.button("lang", I.lang == "en" and "ع" or "EN", 24 * s, 24 * s, 76 * s, 64 * s, U.C.orange, 32 * s)
  U.text(t("note"), W / 2, H - 22 * s, 16 * s, U.C.ink)
end

function S:onButton(id)
  if id == "body" then App.G.input = "body"; App.switch("calib")
  elseif id == "touch" then App.G.input = "touch"; App.switch("run", {input = "touch"})
  elseif id == "warm" then App.switch("warmup", {camera = true})
  elseif id == "watch" then App.switch("warmup", {camera = false})
  elseif id == "camtest" then App.switch("camtest")
  elseif id == "sing" then App.switch("sing", {players = 1})
  elseif id == "dance" then App.switch("dance", {players = 1})
  elseif id == "exercise" then App.switch("exercise", {players = 1})
  elseif id == "family" then App.switch("family")
  elseif id == "calm" then App.switch("dance", {players = 1, calm = true})
  elseif id == "char" then     -- cycle Minu's character through the whole cast (render/figures.lua F.ORDER)
    local Fig = require("figures"); local cur = App.puppetKind(1); local nx = Fig.ORDER[1]
    for k, v in ipairs(Fig.ORDER) do if v == cur then nx = Fig.ORDER[k % #Fig.ORDER + 1] end end
    App.set.puppet1 = nx; if App.set.puppet2 == nx then App.set.puppet2 = cur end; App.save()
  elseif id == "home" then self.go = false
  elseif id == "lang" then App.set.lang = (App.set.lang == "en") and "ar" or "en"; App.applySettings(); App.save() end
end

function S:mousepressed(x, y) local id = U.hit(x, y); if id then Sfx.play("tick"); self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" then love.event.quit() return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
