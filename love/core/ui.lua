-- Tiny immediate-mode UI: fonts, shaped text, rounded buttons (big touch targets), hold-to-open gear.
local Arabic = require("arabic")
local I = require("i18n")
local U = {buttons = {}, fonts = {}, focus = 1}

U.C = {ink = {0.24, 0.17, 0.32}, white = {1, 1, 1}, green = {0.30, 0.77, 0.42}, pink = {1, 0.44, 0.63},
  yellow = {1, 0.82, 0.25}, blue = {0.35, 0.66, 0.94}, purple = {0.48, 0.36, 1}, orange = {1, 0.54, 0},
  shadow = {0, 0, 0, 0.18}, cream = {1, 0.95, 0.84}, panel = {1, 1, 1, 0.92}}

local latinPath, arabicPath = (love.filesystem.getInfo("assets/fonts/Fredoka-SemiBold.ttf") and "assets/fonts/Fredoka-SemiBold.ttf" or "assets/fonts/Baloo2.ttf"), "assets/fonts/NotoNaskhArabic.ttf"
function U.font(size, ar)
  size = math.max(8, math.floor(size + 0.5))
  local key = (ar and "a" or "l") .. size
  if not U.fonts[key] then
    if ar then
      local f = love.graphics.newFont(arabicPath, size)
      f:setFallbacks(love.graphics.newFont(latinPath, size))
      U.fonts[key] = f
    else
      local f = love.graphics.newFont(latinPath, size)
      f:setFallbacks(love.graphics.newFont(arabicPath, size))
      U.fonts[key] = f
    end
  end
  return U.fonts[key]
end

local shaped = setmetatable({}, {__mode = "k"})
local shapeCache = {}
function U.shape(s)
  s = tostring(s)
  local v = shapeCache[s]; if v then return v end
  v = Arabic.shape(s); shapeCache[s] = v; return v
end

-- draw text centred on (x, y); returns width. size in px.
function U.text(s, x, y, size, color, align, wrap)
  s = U.shape(s)
  local ar = Arabic.hasArabic(s)
  local f = U.font(size, ar)
  love.graphics.setFont(f)
  if wrap then
    local _, lines = f:getWrap(s, wrap)
    local h = #lines * f:getHeight()
    local yy = y - h / 2
    for _, ln in ipairs(lines) do
      local w = f:getWidth(ln)
      local xx = (align == "left") and x or (align == "right" and x - w or x - w / 2)
      if color then love.graphics.setColor(color) end
      love.graphics.print(ln, math.floor(xx), math.floor(yy))
      yy = yy + f:getHeight()
    end
    return wrap
  end
  local w, h = f:getWidth(s), f:getHeight()
  local xx = (align == "left") and x or (align == "right" and x - w or x - w / 2)
  if color then love.graphics.setColor(color) end
  love.graphics.print(s, math.floor(xx), math.floor(y - h / 2))
  return w
end

-- wrapped text that shrinks until every word fits on its line and the block fits the box
function U.fit(str, x, y, maxW, maxH, size, color)
  local sh = U.shape(str); local ar = require("arabic").hasArabic(sh)
  local sz = size
  while sz > 10 do
    local f = U.font(sz, ar)
    local ok = true
    for w in sh:gmatch("%S+") do if f:getWidth(w) > maxW then ok = false break end end
    if ok then local _, lines = f:getWrap(sh, maxW); if #lines * f:getHeight() <= maxH then break end end
    sz = sz - 2
  end
  return U.text(str, x, y, sz, color, nil, maxW)
end

function U.outlined(s, x, y, size, color, outline, align)
  outline = outline or {1, 1, 1}
  local o = math.max(2, size / 14)
  for _, d in ipairs({{-o, 0}, {o, 0}, {0, -o}, {0, o}, {-o, -o}, {o, o}, {-o, o}, {o, -o}}) do
    U.text(s, x + d[1], y + d[2], size, outline, align)
  end
  return U.text(s, x, y, size, color, align)
end

function U.rrect(x, y, w, h, r, color, shadow)
  if shadow then love.graphics.setColor(U.C.shadow); love.graphics.rectangle("fill", x, y + 6, w, h, r, r) end
  love.graphics.setColor(color)
  love.graphics.rectangle("fill", x, y, w, h, r, r)
end

-- buttons registered each frame; hit-tested on press. id is returned to the state's onButton.
function U.begin() U.buttons = {} end
function U.button(id, label, x, y, w, h, color, size, textColor)
  local b = {id = id, x = x, y = y, w = w, h = h}
  U.buttons[#U.buttons + 1] = b
  local focused = U.keyboardNav and U.buttons[U.focus] == b
  U.rrect(x, y, w, h, math.min(h / 2, 28), color, true)
  if focused then love.graphics.setColor(1, 1, 1); love.graphics.setLineWidth(5); love.graphics.rectangle("line", x - 4, y - 4, w + 8, h + 8, 30, 30) end
  U.text(label, x + w / 2, y + h / 2, size or h * 0.42, textColor or U.C.white)
  return b
end
function U.hit(px, py)
  for i = #U.buttons, 1, -1 do
    local b = U.buttons[i]
    if px >= b.x and px <= b.x + b.w and py >= b.y and py <= b.y + b.h then return b.id end
  end
end
-- D-pad / arrow-key navigation for TVs
function U.nav(key)
  if #U.buttons == 0 then return nil end
  U.keyboardNav = true
  if key == "down" or key == "right" or key == "tab" then U.focus = U.focus % #U.buttons + 1
  elseif key == "up" or key == "left" then U.focus = (U.focus - 2) % #U.buttons + 1
  elseif key == "return" or key == "kpenter" or key == "select" then local b = U.buttons[U.focus]; return b and b.id end
end

-- gear drawn procedurally (no colour emoji in LÖVE fonts)
function U.gear(cx, cy, r, fill)
  love.graphics.setColor(1, 1, 1, 0.9); love.graphics.circle("fill", cx, cy, r * 1.25)
  love.graphics.setColor(U.C.ink)
  for i = 0, 7 do
    local a = i * math.pi / 4
    love.graphics.push(); love.graphics.translate(cx, cy); love.graphics.rotate(a)
    love.graphics.rectangle("fill", -r * 0.18, -r * 0.95, r * 0.36, r * 0.4); love.graphics.pop()
  end
  love.graphics.circle("fill", cx, cy, r * 0.68)
  love.graphics.setColor(1, 1, 1); love.graphics.circle("fill", cx, cy, r * 0.28)
  if fill and fill > 0 then
    love.graphics.setColor(U.C.pink); love.graphics.setLineWidth(r * 0.2)
    love.graphics.arc("line", "open", cx, cy, r * 1.15, -math.pi / 2, -math.pi / 2 + fill * 2 * math.pi)
  end
end

function U.star(cx, cy, r, color, rot)
  local pts = {}
  for i = 0, 9 do
    local a = (rot or 0) - math.pi / 2 + i * math.pi / 5
    local rr = (i % 2 == 0) and r or r * 0.45
    pts[#pts + 1] = cx + math.cos(a) * rr; pts[#pts + 1] = cy + math.sin(a) * rr
  end
  love.graphics.setColor(color or U.C.yellow)
  local ok, tris = pcall(love.math.triangulate, pts)
  if ok then for _, t in ipairs(tris) do love.graphics.polygon("fill", t) end end
end

-- tick mark (fonts have no check-mark glyph)
function U.tick(x, y, s, color)
  love.graphics.setColor(color or U.C.white); love.graphics.setLineWidth(s * 0.22); love.graphics.setLineJoin("bevel")
  love.graphics.line(x - s * 0.45, y, x - s * 0.1, y + s * 0.35, x + s * 0.5, y - s * 0.4)
end

-- loudspeaker icon (sound on / off)
function U.speaker(cx, cy, s, on)
  love.graphics.setColor(U.C.white)
  love.graphics.polygon("fill", cx - s * 0.5, cy - s * 0.2, cx - s * 0.2, cy - s * 0.2, cx + s * 0.15, cy - s * 0.5, cx + s * 0.15, cy + s * 0.5, cx - s * 0.2, cy + s * 0.2, cx - s * 0.5, cy + s * 0.2)
  love.graphics.setLineWidth(s * 0.12)
  if on then
    love.graphics.arc("line", "open", cx + s * 0.15, cy, s * 0.3, -0.8, 0.8)
    love.graphics.arc("line", "open", cx + s * 0.15, cy, s * 0.55, -0.8, 0.8)
  else
    love.graphics.line(cx + s * 0.3, cy - s * 0.25, cx + s * 0.75, cy + s * 0.25); love.graphics.line(cx + s * 0.3, cy + s * 0.25, cx + s * 0.75, cy - s * 0.25)
  end
end

-- big arrow for cues (dir: "up", "down", "left", "right")
function U.arrow(cx, cy, s, dir, color)
  local rot = ({up = 0, right = math.pi / 2, down = math.pi, left = -math.pi / 2})[dir] or 0
  love.graphics.push(); love.graphics.translate(cx, cy); love.graphics.rotate(rot)
  love.graphics.setColor(1, 1, 1); love.graphics.polygon("fill", 0, -s * 1.12, s * 0.92, s * 0.02, -s * 0.92, s * 0.02)
  love.graphics.rectangle("fill", -s * 0.42, -s * 0.1, s * 0.84, s * 1.12)
  love.graphics.setColor(color)
  love.graphics.polygon("fill", 0, -s, s * 0.8, 0, -s * 0.8, 0)
  love.graphics.rectangle("fill", -s * 0.32, -s * 0.05, s * 0.64, s * 1.0)
  love.graphics.pop()
end

return U
