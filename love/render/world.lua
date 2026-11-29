-- Pseudo-3D runner scene (§5.5): sky, hills, a three-lane pastel road projected with the web camera,
-- scenery, obstacles, items and the bunny, all drawn as vector shapes scaled by depth (no image assets).
local Road = require("road")
local Game = require("game")
local W = {}
local lg = love.graphics
local HORIZON = {1, 0.953, 0.839}
local LANE = Game.LANE

local function fogc(c, d)
  local f = Road.fog(d)
  return {c[1] + (HORIZON[1] - c[1]) * f, c[2] + (HORIZON[2] - c[2]) * f, c[3] + (HORIZON[3] - c[3]) * f, c[4] or 1}
end

-- scenery recycled down the road (trees, flowers, mushrooms, fences)
local decor = {}
function W.init()
  decor = {}
  local r = love.math.newRandomGenerator(7)
  for i = 0, 40 do
    local side = (i % 2 == 0) and -1 or 1
    decor[#decor + 1] = {x = side * (5.2 + r:random() * 9), z = -73 + i * 2.05, kind = r:random(1, 4), s = 0.8 + r:random() * 0.6}
  end
end
W.init()

-- draw something in world units at (x, y, z): y up, 1 unit = s pixels
local function at(cam, x, y, z, fn, ...)
  local sx, sy, s, d = Road.project(cam, x, y, z)
  if not sx or d > 95 then return end
  lg.push(); lg.translate(sx, sy); lg.scale(s, -s)
  fn(d, ...)
  lg.pop()
end

local function ell(c, d, x, y, rx, ry) lg.setColor(fogc(c, d)); lg.ellipse("fill", x, y, rx, ry, 24) end
local function rect(c, d, x, y, w, h, r) lg.setColor(fogc(c, d)); lg.rectangle("fill", x, y, w, h, r or 0, r or 0) end

local function tree(d, s)
  rect({0.55, 0.36, 0.22}, d, -0.18 * s, 0, 0.36 * s, 1.4 * s)
  ell({0.30, 0.70, 0.36}, d, 0, 2.0 * s, 1.1 * s, 1.0 * s); ell({0.38, 0.78, 0.40}, d, -0.4 * s, 2.5 * s, 0.7 * s, 0.6 * s)
end
local function flower(d, s)
  rect({0.3, 0.7, 0.3}, d, -0.04, 0, 0.08, 0.6 * s)
  for i = 0, 4 do local a = i * 1.256; ell({1, 0.55, 0.72}, d, math.cos(a) * 0.18, 0.62 * s + math.sin(a) * 0.18, 0.13, 0.13) end
  ell({1, 0.84, 0.3}, d, 0, 0.62 * s, 0.1, 0.1)
end
local function mushroom(d, s, big)
  local k = big or 1
  rect({1, 0.96, 0.88}, d, -0.2 * k, 0, 0.4 * k, 0.6 * k, 0.1 * k)
  lg.setColor(fogc({0.93, 0.27, 0.32}, d)); lg.arc("fill", 0, 0.55 * k, 0.65 * k, 0, math.pi)
  for _, p in ipairs({{-0.3, 0.75}, {0.15, 0.95}, {0.35, 0.7}}) do ell({1, 1, 1}, d, p[1] * k, p[2] * k, 0.09 * k, 0.09 * k) end
end
local function fence(d)
  rect({0.95, 0.85, 0.7}, d, -0.9, 0.45, 1.8, 0.14); rect({0.95, 0.85, 0.7}, d, -0.9, 0.2, 1.8, 0.14)
  for _, x in ipairs({-0.8, 0, 0.8}) do rect({0.98, 0.9, 0.76}, d, x - 0.07, 0, 0.14, 0.75) end
end

-- picture sprites (Kenney, CC0) drawn in world units inside at(): h = height in world units, standing on y = 0
local Art = require("art")
local function sprite(d, name, h, opt)
  local im = Art.img(name); if not im then return false end
  local k = h / im:getHeight()
  lg.setColor(fogc((opt and opt.tint) or {1, 1, 1}, d))
  lg.draw(im, 0, (opt and opt.cy) and h / 2 or h, (opt and opt.r) or 0, k, -k, im:getWidth() / 2, (opt and opt.cy) and im:getHeight() / 2 or 0)
  return true
end

-- ---- obstacles (§3.3): log / hedge (jump), rainbow / branch (duck), mushroom / gift / rock (block) ----
local function logObs(d)
  rect({0.6, 0.38, 0.22}, d, -3.5, 0, 7, 0.62, 0.25); ell({0.75, 0.52, 0.32}, d, -3.5, 0.31, 0.2, 0.31); ell({0.75, 0.52, 0.32}, d, 3.5, 0.31, 0.2, 0.31)
  for _, x in ipairs({-2.4, 0.3, 2.6}) do lg.push(); lg.translate(x, 0.6); mushroom(d, 1, 0.45); lg.pop() end
end
local function hedgeObs(d)
  rect({0.28, 0.66, 0.34}, d, -3.5, 0, 7, 0.7, 0.3)
  for i = 0, 9 do ell({0.36, 0.74, 0.4}, d, -3.2 + i * 0.72, 0.68, 0.42, 0.3) end
  for i = 0, 6 do ell(({{1, 0.5, 0.7}, {1, 0.9, 0.3}, {1, 1, 1}})[i % 3 + 1], d, -3 + i, 0.8, 0.12, 0.12) end
end
local RAINBOW = {{1, 0.36, 0.42}, {1, 0.6, 0.2}, {1, 0.86, 0.25}, {0.36, 0.78, 0.4}, {0.35, 0.66, 0.94}, {0.6, 0.45, 0.95}}
local function rainbowObs(d)
  for i, c in ipairs(RAINBOW) do rect(c, d, -3.6, 2.2 - i * 0.11, 7.2, 0.115) end
  rect({1, 1, 1}, d, -3.75, 0, 0.3, 2.3, 0.1); rect({1, 1, 1}, d, 3.45, 0, 0.3, 2.3, 0.1)
  ell({1, 1, 1}, d, -3.6, 2.3, 0.6, 0.35); ell({1, 1, 1}, d, 3.6, 2.3, 0.6, 0.35)
end
local function branchObs(d)
  rect({0.55, 0.36, 0.2}, d, -3.8, 1.62, 7.6, 0.26, 0.12)
  for i = 0, 8 do ell({0.34, 0.72, 0.36}, d, -3.4 + i * 0.85, 1.75 + ((i % 2 == 0) and 0.18 or -0.15), 0.34, 0.2) end
  rect({0.55, 0.36, 0.2}, d, -3.9, 0, 0.3, 1.9); rect({0.55, 0.36, 0.2}, d, 3.6, 0, 0.3, 1.9)
end
local function blockObs(d, v)
  if v == 0 then mushroom(d, 1, 1.9)
  elseif v == 1 then
    rect({0.45, 0.66, 0.98}, d, -0.85, 0, 1.7, 1.5, 0.08); rect({1, 0.84, 0.3}, d, -0.15, 0, 0.3, 1.5); rect({1, 0.84, 0.3}, d, -0.85, 0.65, 1.7, 0.25)
    ell({1, 0.84, 0.3}, d, -0.3, 1.65, 0.32, 0.18); ell({1, 0.84, 0.3}, d, 0.3, 1.65, 0.32, 0.18)
  else
    ell({0.62, 0.62, 0.68}, d, -0.45, 0.45, 0.6, 0.48); ell({0.7, 0.7, 0.76}, d, 0.45, 0.42, 0.55, 0.44); ell({0.66, 0.66, 0.72}, d, 0, 1.05, 0.55, 0.45)
    ell({0.2, 0.2, 0.25}, d, -0.15, 1.12, 0.06, 0.08); ell({0.2, 0.2, 0.25}, d, 0.15, 1.12, 0.06, 0.08)   -- friendly face
    lg.setColor(fogc({0.2, 0.2, 0.25}, d)); lg.setLineWidth(0.04); lg.arc("line", "open", 0, 1.0, 0.14, math.pi * 1.15, math.pi * 1.85)
  end
end

-- ---- items ----
local function starShape(d, r)
  local pts = {}
  for i = 0, 9 do local a = math.pi / 2 + i * math.pi / 5; local rr = (i % 2 == 0) and r or r * 0.45; pts[#pts + 1] = math.cos(a) * rr; pts[#pts + 1] = math.sin(a) * rr end
  lg.setColor(fogc({1, 0.82, 0.25}, d))
  for _, t in ipairs(love.math.triangulate(pts)) do lg.polygon("fill", t) end
end
local function fruit(d, v)
  if v == 0 then ell({0.95, 0.25, 0.28}, d, 0, 0, 0.38, 0.36); rect({0.45, 0.3, 0.15}, d, -0.03, 0.3, 0.06, 0.18); ell({0.35, 0.75, 0.35}, d, 0.13, 0.4, 0.13, 0.06)
  elseif v == 1 then ell({1, 0.6, 0.12}, d, 0, 0, 0.37, 0.37); ell({0.35, 0.75, 0.35}, d, 0.05, 0.36, 0.12, 0.06)
  else ell({1, 0.88, 0.25}, d, -0.15, 0, 0.18, 0.4); ell({1, 0.88, 0.25}, d, 0.15, 0.02, 0.18, 0.38) end
end
local function letterCard(d, ch, U)
  rect({1, 1, 1}, d, -0.55, -0.55, 1.1, 1.1, 0.2)
  lg.setColor(fogc({1, 0.44, 0.63}, d)); lg.setLineWidth(0.08); lg.rectangle("line", -0.55, -0.55, 1.1, 1.1, 0.2, 0.2)
  lg.push(); lg.scale(1 / 100, -1 / 100)
  lg.setColor(fogc({0.48, 0.36, 1}, d)); local f = U.font(90); lg.setFont(f); lg.print(ch, -f:getWidth(ch) / 2, -f:getHeight() / 2 + 6)
  lg.pop()
end

-- ---- the bunny (seen from behind while running; turned toward the viewer on the start screen) ----
function W.bunny(d, G, facing)
  local duck = Game.isDucking(G)
  local sy, sx = duck and 0.55 or 1, duck and 1.18 or 1
  local bob = G.air and 0 or math.abs(math.sin(G.run)) * 0.12 * ((G.speed > 0.5) and 1 or 0)
  lg.scale(0.85, 0.85)
  lg.rotate(-(G.tilt + math.sin(G.t * 22) * 0.35 * G.wobble))
  -- feet
  local f1 = G.air and 0.1 or math.max(0, math.sin(G.run)) * 0.12
  local f2 = G.air and 0.1 or math.max(0, -math.sin(G.run)) * 0.12
  ell({1, 1, 1}, d, -0.28, 0.12 + f1, 0.22, 0.14); ell({1, 1, 1}, d, 0.28, 0.12 + f2, 0.22, 0.14)
  ell({1, 0.64, 0.77}, d, -0.28, 0.1 + f1, 0.1, 0.06); ell({1, 0.64, 0.77}, d, 0.28, 0.1 + f2, 0.1, 0.06)
  lg.push(); lg.translate(0, bob); lg.scale(sx, sy)
  ell({0.84, 0.82, 0.86}, d, 0, 0.78, 0.62, 0.66)                   -- body outline shade
  ell({1, 1, 1}, d, 0, 0.8, 0.58, 0.62)                             -- body
  ell({1, 1, 1}, d, -0.55, 0.9 + math.sin(G.run) * 0.06, 0.16, 0.26); ell({1, 1, 1}, d, 0.55, 0.9 - math.sin(G.run) * 0.06, 0.16, 0.26)   -- arms
  local hy = 1.62
  -- ears
  local earA = G.air and -0.25 or (0.12 + math.sin(G.run * 2) * 0.06)
  if G.float then earA = earA + math.sin(G.t * 16) * 0.2 end
  for i, side in ipairs({-1, 1}) do
    lg.push(); lg.translate(side * 0.22, hy + 0.35); lg.rotate(side * (0.12 + earA * 0.5))
    ell({1, 1, 1}, d, 0, 0.42, 0.14, 0.46); ell({1, 0.64, 0.77}, d, 0, 0.42, 0.07, 0.34)
    lg.pop()
  end
  ell({1, 1, 1}, d, 0, hy, 0.44, 0.42)                              -- head
  if facing then
    ell({0.23, 0.18, 0.27}, d, -0.16, hy + 0.05, 0.07, 0.09); ell({0.23, 0.18, 0.27}, d, 0.16, hy + 0.05, 0.07, 0.09)
    ell({1, 1, 1}, d, -0.14, hy + 0.08, 0.025, 0.03); ell({1, 1, 1}, d, 0.18, hy + 0.08, 0.025, 0.03)
    ell({1, 0.55, 0.7}, d, 0, hy - 0.07, 0.06, 0.045)
    ell({1, 0.72, 0.8, 0.8}, d, -0.28, hy - 0.08, 0.08, 0.05); ell({1, 0.72, 0.8, 0.8}, d, 0.28, hy - 0.08, 0.08, 0.05)
    lg.setColor(fogc({0.23, 0.18, 0.27}, d)); lg.setLineWidth(0.03); lg.arc("line", "open", 0, hy - 0.08, 0.1, math.pi * 1.2, math.pi * 1.8)
  else
    -- red backpack with a star, and the fluffy tail
    rect({0.9, 0.24, 0.3}, d, -0.36, 0.55, 0.72, 0.62, 0.14)
    rect({0.8, 0.18, 0.24}, d, -0.36, 1.05, 0.72, 0.12, 0.06)
    lg.push(); lg.translate(0, 0.85); starShape(d, 0.17); lg.pop()
    ell({1, 1, 1}, d, 0, 0.34, 0.2 * (1 + math.sin(G.run * 2) * 0.1), 0.18)
  end
  lg.pop()
end

-- the character pack's Bunny, seen from BEHIND while running (back art), front on the start screen.
-- A run cycle is layered on the authored poses: legs and arms swing with G.run, jump/duck use the authored
-- jump / crouch shapes, a bump wobbles the whole body.
local Cutout, Cut = nil, require("cutrig")
local bunnyCh
function W.cutBunny(cam, G)
  if not love.filesystem.getInfo("assets/characters/bunny/rig.json") then return false end
  Cutout = Cutout or require("cutout")
  bunnyCh = bunnyCh or Cutout.new("bunny")
  local r = bunnyCh.r
  local sx, sy, s = Road.project(cam, G.x, G.y, 0)
  if not sx then return true end
  local ru = s * 3.3 / 300                      -- about 3.3 world units tall, big enough to read on a TV
  local facing = G.mode == "setup"
  local p
  if facing then
    p = Cut.blend(r.poses.wave_a, r.poses.wave_b, 0.5 + 0.5 * math.sin(G.t * 5))
  else
    local base = r.poses.turn_3_back
    if G.air then p = Cut.copy(r.poses.jump); p.root.y = 0
    elseif Game.isDucking(G) then p = Cut.copy(r.poses.jump_crouch); p.root.y = 0; p.root.sy = 0.7; p.root.sx = 1.15
    else
      p = Cut.copy(base)
      local a = math.sin(G.run)
      local sp = (G.speed > 0.5) and 1 or 0
      p.angles.upperLegL, p.angles.lowerLegL = 28 * a * sp, math.max(0, -40 * a) * sp
      p.angles.upperLegR, p.angles.lowerLegR = -28 * a * sp, math.max(0, 40 * a) * sp
      p.angles.footL, p.angles.footR = -p.angles.upperLegL - p.angles.lowerLegL, -p.angles.upperLegR - p.angles.lowerLegR
      p.angles.upperArmL, p.angles.upperArmR = 9 - 25 * a * sp, -9 - 25 * a * sp
      p.root.y = -math.abs(a) * 5 * sp
    end
    -- seen from behind: back art, no face
    p.variants = {head = "back", torso = "back", earL = "back", earR = "back", handL = p.variants and p.variants.handL, handR = p.variants and p.variants.handR}
    p.hide = {"eyes", "mouth"}; p.drawOrder = "back"
    p.root.rot = math.deg(G.tilt + math.sin(G.t * 22) * 0.35 * G.wobble)
  end
  bunnyCh:live(p)
  bunnyCh:update(love.timer.getDelta())
  bunnyCh:draw(sx, sy - (r.conventions.groundY or 63) * ru, ru)
  return true
end

function W.draw(cam, G, U)
  local Wd, Hd = cam.W, cam.H
  local hz = Road.horizon(cam)
  -- sky
  local sky = love.graphics.newMesh({{0, 0, 0, 0, 0.55, 0.8, 1}, {Wd, 0, 0, 0, 0.55, 0.8, 1}, {Wd, hz, 0, 0, HORIZON[1], HORIZON[2], HORIZON[3]}, {0, hz, 0, 0, HORIZON[1], HORIZON[2], HORIZON[3]}}, "fan")
  lg.setColor(1, 1, 1); lg.draw(sky)
  -- sun + clouds + hills (fixed, unfogged)
  Art.draw("scene/sun", Wd * 0.84, hz * 0.45, hz * 0.55, {r = G.t * 0.05})
  for i = 0, 6 do
    local cx = ((i * 290 + G.t * (12 + i * 2)) % (Wd + 400)) - 200
    local cy = hz * (0.25 + (i % 3) * 0.15)
    if not Art.draw("scene/cloud" .. ({1, 2, 3, 5, 6, 1, 2})[i + 1], cx, cy, hz * 0.28) then
      lg.setColor(1, 1, 1, 0.95)
      lg.ellipse("fill", cx, cy, 70, 30); lg.ellipse("fill", cx + 55, cy + 8, 50, 24); lg.ellipse("fill", cx - 50, cy + 6, 45, 22); lg.ellipse("fill", cx + 15, cy - 20, 45, 28)
    end
  end
  for _, h in ipairs({{0.22, 0.48, 0.81, 0.42}, {0.55, 0.62, 0.56, 0.85}, {0.85, 0.52, 0.45, 0.80}, {0.02, 0.5, 0.53, 0.83}}) do
    lg.setColor(h[3], h[4], 0.4 + h[3] * 0.1); lg.ellipse("fill", Wd * h[1], hz + 2, Wd * 0.22, Hd * 0.09 * h[2] * 1.5)
  end
  -- ground
  lg.setColor(fogc({0.58, 0.85, 0.42}, 60)); lg.rectangle("fill", 0, hz, Wd, Hd - hz)
  -- road strips, far to near, with lane colours and dashed lines that scroll with the distance run
  local half = LANE * 1.5 + 0.2
  local seg = 2.0
  local off = G.dist % (seg * 2)
  local laneCols = {{1, 0.62, 0.77}, {1, 0.84, 0.37}, {0.49, 0.77, 1}}
  for k = 60, -6, -1 do
    local z0, z1 = -k * seg + off - seg, -k * seg + off
    if z1 < 7 then
      local d0 = select(4, Road.project(cam, 0, 0, z0)) or 100
      for li = 0, 2 do
        local xa, xb = -half + li * (2 * half / 3), -half + (li + 1) * (2 * half / 3)
        local p1x, p1y = Road.project(cam, xa, 0, z0); local p2x, p2y = Road.project(cam, xb, 0, z0)
        local p3x, p3y = Road.project(cam, xb, 0, z1); local p4x, p4y = Road.project(cam, xa, 0, z1)
        if p1x and p3x then
          local c = laneCols[li + 1]
          local shade = (math.floor((z0 - G.dist) / seg) % 2 == 0) and 1 or 0.96
          lg.setColor(fogc({c[1] * shade, c[2] * shade, c[3] * shade}, d0)); lg.polygon("fill", p1x, p1y, p2x, p2y, p3x, p3y, p4x, p4y)
        end
      end
      -- dashed lane lines (white) on alternate segments, solid edges
      for _, x in ipairs({-half + 2 * half / 3, -half + 4 * half / 3}) do
        if math.floor((z0 - G.dist) / seg) % 2 == 0 then
          local a1, b1 = Road.project(cam, x - 0.06, 0.01, z0); local a2, b2 = Road.project(cam, x + 0.06, 0.01, z0)
          local a3, b3 = Road.project(cam, x + 0.06, 0.01, z1); local a4, b4 = Road.project(cam, x - 0.06, 0.01, z1)
          if a1 and a3 then lg.setColor(fogc({1, 1, 1}, d0)); lg.polygon("fill", a1, b1, a2, b2, a3, b3, a4, b4) end
        end
      end
      for _, x in ipairs({-half, half}) do
        local a1, b1 = Road.project(cam, x - 0.08, 0.01, z0); local a2, b2 = Road.project(cam, x + 0.08, 0.01, z0)
        local a3, b3 = Road.project(cam, x + 0.08, 0.01, z1); local a4, b4 = Road.project(cam, x - 0.08, 0.01, z1)
        if a1 and a3 then lg.setColor(fogc({1, 1, 1}, d0)); lg.polygon("fill", a1, b1, a2, b2, a3, b3, a4, b4) end
      end
    end
  end

  -- collect everything with a depth, draw far to near
  local list = {}
  local dz = G.speed and (G.lastDz or 0) or 0
  for _, dc in ipairs(decor) do
    local z = ((dc.z + G.dist + 73) % 82) - 73
    list[#list + 1] = {z = z, fn = function() at(cam, dc.x, 0, z, function(d)
      if dc.kind == 1 then if not sprite(d, "scene/tree", 3.4 * dc.s) then tree(d, dc.s * 1.4) end
      elseif dc.kind == 2 then if not sprite(d, "scene/bush" .. (math.floor(dc.s * 10) % 3 + 1), 1.0 * dc.s) then flower(d, dc.s) end
      elseif dc.kind == 3 then if not sprite(d, "items/mushroom_red", 1.1 * dc.s) then mushroom(d, dc.s, dc.s) end
      else if not sprite(d, "scene/treeSmall_green" .. (math.floor(dc.s * 10) % 2 + 1), 2.4 * dc.s) then fence(d) end end end) end}
  end
  for _, o in ipairs(G.objs) do
    list[#list + 1] = {z = o.z, fn = function()
      if o.kind == "obs" then
        local sq = o.squish and math.max(0.01, o.squish) or 1
        if o.squish and o.squish <= 0.01 then return end
        if o.type == "block" then
          for i, l in ipairs(o.lanes) do at(cam, l * LANE, 0, o.z, function(d) lg.scale(sq, sq); blockObs(d, (o.variant + i - 1) % 3) end) end
        else
          at(cam, 0, 0, o.z, function(d) lg.scale(1, sq)
            if o.type == "jump" then if o.variant % 2 == 1 then logObs(d) else hedgeObs(d) end
            else if o.variant % 2 == 1 then rainbowObs(d) else branchObs(d) end end end)
        end
      else
        if o.done and (o.pop or 0) <= 0.01 then return end
        local k = o.pop and (o.pop * 1.6 + 0.01) or 1
        local y = o.y + (o.bob or 0) + (o.pop and (1 - o.pop) * 1.2 or 0)
        at(cam, o.lane * LANE, y, o.z, function(d)
          lg.scale(k, k)
          if o.item == "star" then
            if not sprite(d, "items/star", 0.95, {cy = true, r = math.sin(G.t * 3) * 0.3}) then lg.rotate(G.t * 2.5); starShape(d, 0.45) end
          elseif o.item == "fruit" then
            if not sprite(d, o.variant == 0 and "items/carrot_gold" or "items/carrot", 1.0, {cy = true, r = 0.5}) then fruit(d, o.variant) end
          else letterCard(d, o.letter or "?", U) end
        end)
      end
    end}
  end
  -- bunny + its shadow
  list[#list + 1] = {z = 0.001, fn = function()
    at(cam, G.x, 0.03, 0, function(d) local k = math.max(0.4, math.min(1, 1 - G.y * 0.25)); lg.setColor(0, 0, 0, 0.18); lg.ellipse("fill", 0, 0, 0.6 * k, 0.22 * k) end)
    if not W.cutBunny(cam, G) then at(cam, G.x, G.y, 0, W.bunny, G, G.mode == "setup") end
  end}
  table.sort(list, function(a, b) return a.z < b.z end)
  for _, e in ipairs(list) do if e.z < 9 then e.fn() end end
end

return W
