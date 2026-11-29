-- Scenery for the movement modes. Uses picture files from assets/art when they exist (open-licence packs,
-- see assets/art/CREDITS.md); otherwise draws a cartoon meadow so the game always works.
local A = {cache = {}}
local lg = love.graphics

function A.img(name)
  if A.cache[name] == nil then
    local path = "assets/art/" .. name .. ".png"
    A.cache[name] = love.filesystem.getInfo(path) and lg.newImage(path, {mipmaps = true}) or false
    if A.cache[name] then A.cache[name]:setFilter("linear", "linear"); pcall(function() A.cache[name]:setMipmapFilter("linear") end) end
  end
  return A.cache[name] or nil
end

-- draw an image centred at (x, y) scaled to height h (or width w)
function A.draw(name, x, y, h, opt)
  local im = A.img(name); if not im then return false end
  opt = opt or {}
  local s = h / im:getHeight()
  lg.setColor(1, 1, 1, opt.alpha or 1)
  lg.draw(im, x, y, opt.r or 0, s * (opt.flip and -1 or 1), s, im:getWidth() / 2, opt.bottom and im:getHeight() or im:getHeight() / 2)
  return true
end

local THEMES = {
  meadow = {strip = "scene/background_color_trees", sky1 = {0.47, 0.78, 1}, sky2 = {0.86, 0.94, 1}, hill1 = {0.55, 0.83, 0.42}, hill2 = {0.45, 0.76, 0.36}, ground = {0.58, 0.86, 0.43}},
  party  = {strip = "scene/background_color_mushrooms", stripTint = {0.85, 0.7, 1}, sky1 = {0.55, 0.36, 0.85}, sky2 = {1, 0.6, 0.78}, hill1 = {0.95, 0.5, 0.72}, hill2 = {0.75, 0.42, 0.9}, ground = {0.36, 0.26, 0.55}},
  sunset = {strip = "scene/background_color_hills", sky1 = {1, 0.6, 0.45}, sky2 = {1, 0.88, 0.6}, hill1 = {0.55, 0.8, 0.45}, hill2 = {0.4, 0.68, 0.38}, ground = {0.52, 0.8, 0.4}},
  night  = {strip = "scene/background_color_hills", stripTint = {0.35, 0.42, 0.65}, sky1 = {0.1, 0.12, 0.32}, sky2 = {0.35, 0.3, 0.6}, hill1 = {0.2, 0.32, 0.45}, hill2 = {0.16, 0.26, 0.38}, ground = {0.18, 0.3, 0.32}},
}

local meshCache = {}
local function gradient(W, H, c1, c2)
  local key = W .. "x" .. H .. table.concat(c1, ",") .. table.concat(c2, ",")
  if not meshCache[key] then
    meshCache[key] = lg.newMesh({{0, 0, 0, 0, c1[1], c1[2], c1[3]}, {W, 0, 0, 0, c1[1], c1[2], c1[3]},
      {W, H, 0, 0, c2[1], c2[2], c2[3]}, {0, H, 0, 0, c2[1], c2[2], c2[3]}}, "fan")
  end
  return meshCache[key]
end

-- the character pack's layered background (sky -> sun -> clouds -> far hills -> near hills -> grass),
-- scaled to cover the screen; tinted for the party / night / sunset themes
local TINT = {meadow = {1, 1, 1}, sunset = {1, 0.86, 0.78}, party = {0.85, 0.72, 1}, night = {0.42, 0.46, 0.72}}
local function layered(theme, W, H, t)
  local sky = A.img("bg/sky"); if not sky then return false end
  local s = math.max(W / sky:getWidth(), H / sky:getHeight())
  local ox, oy = (W - sky:getWidth() * s) / 2, (H - sky:getHeight() * s) / 2
  local tint = TINT[theme] or TINT.meadow
  local function layer(name, dx, col)
    local im = A.img("bg/" .. name); if not im then return end
    lg.setColor(col or tint)
    lg.draw(im, ox + (dx or 0), oy, 0, s, s)
    if dx and dx ~= 0 then lg.draw(im, ox + dx - im:getWidth() * s, oy, 0, s, s) end
  end
  layer("sky")
  if theme == "night" then
    for i = 1, 60 do local x, y = (i * 137.5) % W, (i * 71.3) % (H * 0.45); lg.setColor(1, 1, 0.85, 0.5 + 0.5 * math.sin(t * 2 + i)); lg.circle("fill", x, y, 1.5 + (i % 3)) end
    A.draw("scene/moon", W * 0.83, H * 0.17, H * 0.16)
  elseif theme == "party" then
    for i = 0, 7 do local a = t * 0.6 + i * math.pi / 4; lg.setColor(1, 1, 1, 0.1); lg.polygon("fill", W / 2, -20, W / 2 + math.cos(a) * W, H, W / 2 + math.cos(a + 0.12) * W, H) end
  else
    layer("sun", 0, {1, 1, 1})
  end
  layer("clouds", (t * 6 * s) % (sky:getWidth() * s), theme == "night" and {1, 1, 1, 0.25} or nil)
  layer("hills_far"); layer("hills_near"); layer("grass")
  return true
end

function A.background(theme, W, H)
  local T = THEMES[theme] or THEMES.meadow
  local t = love.timer.getTime()
  if layered(theme, W, H, t) then return end
  -- a full-screen picture background wins when present (assets/art/bg_<theme>.png)
  local bg = A.img("bg_" .. theme)
  if bg then
    local s = math.max(W / bg:getWidth(), H / bg:getHeight())
    lg.setColor(1, 1, 1); lg.draw(bg, W / 2, H / 2, 0, s, s, bg:getWidth() / 2, bg:getHeight() / 2)
    return
  end
  lg.setColor(1, 1, 1); lg.draw(gradient(W, H * 0.75, T.sky1, T.sky2))
  local strip = T.strip and A.img(T.strip)
  if strip then
    -- sky details first (sun / moon, drifting clouds), then the tiled picture landscape
    if theme == "night" then
      for i = 1, 60 do local x, y = (i * 137.5) % W, (i * 71.3) % (H * 0.45); lg.setColor(1, 1, 0.85, 0.5 + 0.5 * math.sin(t * 2 + i)); lg.circle("fill", x, y, 1.5 + (i % 3)) end
      A.draw("scene/moon", W * 0.83, H * 0.17, H * 0.16)
    elseif theme ~= "party" then
      A.draw("scene/sun", W * 0.86, H * 0.16, H * 0.2, {r = t * 0.05})
    else
      for i = 0, 7 do local a = t * 0.6 + i * math.pi / 4; lg.setColor(1, 1, 1, 0.08); lg.polygon("fill", W / 2, -20, W / 2 + math.cos(a) * W, H, W / 2 + math.cos(a + 0.12) * W, H) end
    end
    for i = 0, 5 do
      local cx = ((i * 300 + t * (8 + i * 3)) % (W + 400)) - 200
      A.draw("scene/cloud" .. ({1, 2, 3, 5, 6, 1})[i + 1], cx, H * (0.1 + (i % 3) * 0.08), H * 0.09, {alpha = theme == "night" and 0.25 or 0.95})
    end
    local sh = H * 0.62
    local sc = sh / strip:getHeight()
    local tw = strip:getWidth() * sc
    local c = T.stripTint or {1, 1, 1}
    lg.setColor(c)
    for x = 0, W, tw - 1 do lg.draw(strip, x, H - sh, 0, sc, sc) end
    return
  end
  if theme == "night" then
    for i = 1, 60 do local x, y = (i * 137.5) % W, (i * 71.3) % (H * 0.55); lg.setColor(1, 1, 0.85, 0.5 + 0.5 * math.sin(t * 2 + i)); lg.circle("fill", x, y, 1.5 + (i % 3)) end
    lg.setColor(1, 0.97, 0.8); lg.circle("fill", W * 0.82, H * 0.16, H * 0.07); lg.setColor(T.sky1); lg.circle("fill", W * 0.8 + H * 0.03, H * 0.14, H * 0.065)
  elseif theme == "party" then
    for i = 0, 7 do
      local a = t * 0.6 + i * math.pi / 4
      lg.setColor(1, 1, 1, 0.08); lg.polygon("fill", W / 2, -20, W / 2 + math.cos(a) * W, H, W / 2 + math.cos(a + 0.12) * W, H)
    end
    for i = 1, 24 do lg.setColor(({{1, .85, .3}, {.4, .9, 1}, {1, .5, .8}})[i % 3 + 1]); lg.circle("fill", (i * 97 + t * 30) % W, (i * 53) % (H * 0.5), 4) end
  else
    lg.setColor(1, 0.88, 0.35); lg.circle("fill", W * 0.86, H * 0.15, H * 0.075)
    lg.setColor(1, 0.92, 0.5, 0.35); lg.circle("fill", W * 0.86, H * 0.15, H * 0.11)
    for i = 0, 4 do
      local cx = ((i * 330 + t * (10 + i * 3)) % (W + 300)) - 150; local cy = H * (0.12 + (i % 3) * 0.08)
      lg.setColor(1, 1, 1, 0.95); lg.ellipse("fill", cx, cy, 60, 26); lg.ellipse("fill", cx + 45, cy + 6, 42, 20); lg.ellipse("fill", cx - 42, cy + 5, 38, 18); lg.ellipse("fill", cx + 10, cy - 16, 38, 24)
    end
  end
  lg.setColor(T.hill2); lg.ellipse("fill", W * 0.2, H * 0.72, W * 0.4, H * 0.2); lg.ellipse("fill", W * 0.85, H * 0.74, W * 0.35, H * 0.18)
  lg.setColor(T.hill1); lg.ellipse("fill", W * 0.55, H * 0.78, W * 0.45, H * 0.2)
  lg.setColor(T.ground); lg.rectangle("fill", 0, H * 0.78, W, H * 0.22)
  if theme ~= "party" and theme ~= "night" then
    for i = 0, 14 do
      local x, y = (i * 91) % W, H * (0.82 + (i % 4) * 0.04)
      lg.setColor(0.3, 0.65, 0.3); lg.rectangle("fill", x - 1.5, y, 3, 14)
      lg.setColor(({{1, .55, .72}, {1, .85, .3}, {.7, .55, 1}})[i % 3 + 1])
      for k = 0, 4 do local a = k * 1.256; lg.circle("fill", x + math.cos(a) * 6, y + math.sin(a) * 6, 4.5) end
      lg.setColor(1, 0.9, 0.4); lg.circle("fill", x, y, 3.5)
    end
  end
end

return A
