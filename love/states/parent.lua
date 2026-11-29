-- Grown-ups corner (§3.6): opened by holding the gear for 1 s (key P on a keyboard).
local U = require("ui")
local I = require("i18n")
local S = {}

local CYCLE = {speed = {"slow", "normal", "fast"}, sens = {"low", "normal", "high"}, lang = {"en", "ar"}}
local TOGGLES = {{"moves", {"mJump", "mDuck", "mSide"}}, {"helpers", {"assist", "voice", "music"}}, {"camera", {"pip", "skel", "flip"}}}

function S:enter() end
function S:update() end

function S:draw()
  local W, H = love.graphics.getDimensions(); local s = App.ui(); local t = I.t
  love.graphics.setColor(0, 0, 0, 0.55); love.graphics.rectangle("fill", 0, 0, W, H)
  local pw, ph = 1040 * s, 640 * s
  local px, py = (W - pw) / 2, (H - ph) / 2
  U.rrect(px, py, pw, ph, 28 * s, {1, 0.98, 0.95}, true)
  U.text(t("settings"), W / 2, py + 40 * s, 38 * s, U.C.ink)
  local rowY, lx, bx = py + 100 * s, px + 40 * s, px + 290 * s
  local function label(k, y) U.text(t(k), lx, y, 26 * s, U.C.ink, "left") end
  for _, key in ipairs({"speed", "sens"}) do
    label(key, rowY + 24 * s)
    for i, v in ipairs(CYCLE[key]) do
      U.button(key .. ":" .. v, t(v), bx + (i - 1) * 180 * s, rowY, 170 * s, 50 * s, App.set[key] == v and U.C.green or {0.75, 0.72, 0.8}, 24 * s)
    end
    rowY = rowY + 66 * s
  end
  for _, row in ipairs(TOGGLES) do
    label(row[1], rowY + 24 * s)
    for i, k in ipairs(row[2]) do
      local bxx = bx + (i - 1) * 230 * s
      U.button("tog:" .. k, t(k), bxx + 14 * s, rowY, 206 * s, 50 * s, App.set[k] and U.C.blue or {0.75, 0.72, 0.8}, 22 * s)
      if App.set[k] then U.tick(bxx + 36 * s, rowY + 25 * s, 20 * s) end
    end
    rowY = rowY + 66 * s
  end
  label("language", rowY + 24 * s)
  U.button("lang:en", "English", bx, rowY, 170 * s, 50 * s, App.set.lang == "en" and U.C.green or {0.75, 0.72, 0.8}, 24 * s)
  U.button("lang:ar", "العربية", bx + 180 * s, rowY, 170 * s, 50 * s, App.set.lang == "ar" and U.C.green or {0.75, 0.72, 0.8}, 24 * s)
  U.button("tog:sound", t("sound"), bx + 360 * s, rowY, 170 * s, 50 * s, App.set.sound and U.C.blue or {0.75, 0.72, 0.8}, 24 * s)
  if App.set.sound then U.tick(bx + 384 * s, rowY + 25 * s, 20 * s) end
  rowY = rowY + 80 * s
  local bw = 228 * s
  U.button("hops", t("hopBtn"), px + 40 * s, rowY, bw, 58 * s, U.C.orange, 24 * s)
  U.button("recal", t("recal"), px + 40 * s + (bw + 12 * s), rowY, bw, 58 * s, U.C.purple, 24 * s)
  U.button("home", t("home"), px + 40 * s + 2 * (bw + 12 * s), rowY, bw, 58 * s, U.C.pink, 24 * s)
  U.button("back", t("back"), px + 40 * s + 3 * (bw + 12 * s), rowY, bw, 58 * s, U.C.green, 24 * s)
  -- live stats + camera info for the grown-up
  local G, d = App.G, App.body.cls.debug
  local info = string.format("stars %d · clears %d · bumps %d · jump %d duck %d left %d right %d", G.stars, G.cleared, G.bumps, G.moves.jump, G.moves.duck, G.moves.left, G.moves.right)
  if d then info = info .. string.format("  ·  rise %.3f / needs %.3f · side %.2f", d.rise, d.thresh, d.dx) end
  U.text(info, W / 2, py + ph - 52 * s, 17 * s, U.C.ink)
  local lat = App.net:medianLatency()
  local cam = string.format("camera helper: %d fps · model %s %s · dots seen %d/33 · delay %s", App.body:fps(), App.net.model or "?",
    App.net.ms and string.format("%.0f ms", App.net.ms) or "", S.dots(), lat and string.format("%.0f ms", lat) or "?")
  U.text(cam, W / 2, py + ph - 26 * s, 17 * s, U.C.ink)
end

function S.dots()
  local lm, n = App.body.lm, 0
  if lm then for i = 1, 33 do if lm[i] and (lm[i].visibility or 0) > 0.3 then n = n + 1 end end end
  return n
end

function S:onButton(id)
  local k, v = id:match("^(%w+):(%w+)$")
  if k == "speed" or k == "sens" or k == "lang" then App.set[k] = v
  elseif k == "tog" then App.set[v] = not App.set[v]
  elseif id == "back" then App.closeParent()
  elseif id == "home" then App.closeParent(); App.switch("menu")
  elseif id == "recal" then App.closeParent(); App.switch("calib")
  elseif id == "hops" then App.closeParent(); App.switch("calib", {onlyHops = App.body.cls.base ~= nil}) end
  App.applySettings(); App.save()
end

function S:mousepressed(x, y) local id = U.hit(x, y); if id then self:onButton(id) end end
function S:keypressed(k)
  if k == "escape" or k == "p" then App.closeParent() return end
  local id = U.nav(k); if id then self:onButton(id) end
end

return S
