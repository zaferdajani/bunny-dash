-- Drawing the warm-up figures: BUNNY (rig pose in body units) and ME (the child's live landmarks).
local F = {}
local lg = love.graphics

local function limb(a, b, w, col) lg.setColor(col); lg.setLineWidth(w); lg.line(a[1], a[2], b[1], b[2]); lg.circle("fill", b[1], b[2], w / 2) end

-- Character palettes. ears: "long" (bunny), "round" (bear, panda), "pointy" (cat)
F.KINDS = {
  bunny = {body = {1, 1, 1}, shade = {0.86, 0.84, 0.9}, belly = {1, 0.9, 0.94}, inner = {1, 0.64, 0.77}, ears = "long", nose = {1, 0.55, 0.7}},
  bear  = {body = {0.72, 0.5, 0.33}, shade = {0.6, 0.4, 0.26}, belly = {0.93, 0.8, 0.62}, inner = {0.93, 0.8, 0.62}, ears = "round", nose = {0.3, 0.2, 0.18}, muzzle = {0.93, 0.8, 0.62}},
  cat   = {body = {1, 0.68, 0.32}, shade = {0.9, 0.55, 0.22}, belly = {1, 0.93, 0.82}, inner = {1, 0.75, 0.8}, ears = "pointy", nose = {1, 0.5, 0.6}, whiskers = true, stripes = {0.92, 0.5, 0.18}},
  panda = {body = {1, 1, 1}, shade = {0.85, 0.85, 0.88}, belly = {1, 1, 1}, inner = {0.15, 0.15, 0.18}, ears = "round", earColor = {0.15, 0.15, 0.18}, limbs = {0.2, 0.2, 0.24}, nose = {0.15, 0.15, 0.18}, patches = true},
}
-- Picture heads (Kenney Animal Pack, CC0). The body colours are read from each head picture.
F.HEADS = {bunny = "rabbit", rabbit = "rabbit", bear = "bear", panda = "panda", monkey = "monkey", dog = "dog",
  pig = "pig", frog = "frog", penguin = "penguin", elephant = "elephant", chick = "chick"}
-- The generated cast (art/characters/*): cut-out rigs on ME's skeleton, built by tools/cut_characters.py
F.CAST = {"girl_pigtails", "girl_puff", "boy_fringe", "boy_curly", "teen_girl", "teen_boy", "mom_hijab", "mom", "dad", "kitten", "puppy", "panda", "fox", "elephant", "lion", "penguin", "duckling", "piglet", "unicorn"}
F.ORDER = {"me", "bear", "bunny"}
for _, k in ipairs(F.CAST) do F.ORDER[#F.ORDER + 1] = k end
F.ORDER[#F.ORDER + 1] = "monkey"; F.ORDER[#F.ORDER + 1] = "frog"
local headCache = {}
local function head(kind)
  local name = F.HEADS[kind]
  if not name or not love.filesystem.getInfo("assets/art/heads/" .. name .. ".png") then return nil end
  if not headCache[name] then
    local data = love.image.newImageData("assets/art/heads/" .. name .. ".png")
    local img = love.graphics.newImage(data, {mipmaps = true}); img:setFilter("linear", "linear"); pcall(function() img:setMipmapFilter("linear") end)
    -- body colour: the most common opaque colour of the head; belly: a lighter mix
    local counts, best, bestN = {}, {1, 1, 1}, 0
    local w, h = data:getDimensions()
    for y = math.floor(h * 0.15), math.floor(h * 0.95), 3 do
      for x = math.floor(w * 0.1), math.floor(w * 0.9), 3 do
        local r, g, b, a = data:getPixel(x, y)
        if a > 0.9 and (r + g + b) > 0.45 then
          local key = math.floor(r * 8) .. math.floor(g * 8) .. math.floor(b * 8)
          local c = counts[key] or {n = 0, r = 0, g = 0, b = 0}
          c.n, c.r, c.g, c.b = c.n + 1, c.r + r, c.g + g, c.b + b; counts[key] = c
          if c.n > bestN then bestN, best = c.n, c end
        end
      end
    end
    local body = {best.r / best.n, best.g / best.n, best.b / best.n}
    headCache[name] = {img = img, body = body, shade = {body[1] * 0.82, body[2] * 0.82, body[3] * 0.82},
      belly = {body[1] * 0.45 + 0.55, body[2] * 0.45 + 0.55, body[3] * 0.45 + 0.55}}
  end
  return headCache[name]
end
F.head = head

-- pose: {[j] = {x, y}} body units, y down; drawn at (cx, cy) = hip middle, u = pixels per body unit
-- opt: sx (-1 = seen from behind / turning), blink, smile ("big"), glow (0..1 success halo), crown
-- Character-pack characters (bunny, bear, me): one live cut-out character per id, driven by the pose.
-- pose = warm-up rig joints (puppets, tweened teacher poses) or the NAME of an authored pack pose / animation.
local Cut, Cutout = require("cutrig"), nil
F.live = {}
local lastFrame = {}
function F.cutout(kind, pose, cx, cy, u, opt)
  Cutout = Cutout or require("cutout")
  local id = opt.id or kind
  local ch = F.live[id]
  if not ch or ch.kind ~= kind then ch = Cutout.new(kind); F.live[id] = ch end
  local now = love.timer.getTime()
  local dt = math.min(0.1, now - (lastFrame[id] or now)); lastFrame[id] = now
  if type(pose) == "string" then
    if ch.wanted ~= pose or opt.restart then
      ch.wanted = pose
      if opt.anim then ch:play(pose, {loop = opt.loop, travel = opt.travel, speed = opt.speed}) else ch:setPose(pose, opt.dur, opt.ease) end
    end
  else
    ch.wanted = nil
    local bu = Cut.bodyUnit(ch.r)
    local p = Cut.fromJoints(ch.r, pose, ch.r.poses.idle, {ox = opt.ox, oy = opt.oy, back = (opt.sx or 1) < 0,
      eyes = (opt.smile == "big") and "happy" or nil, mouth = (opt.smile == "big") and "open" or "smile"})
    ch:live(p)
  end
  ch:update(dt)
  if opt.talk then ch:talk(opt.talk) end
  -- same on-screen size as the old figures (about 3.6 body units tall), feet on the same ground line
  local ru = u * 3.6 / 300
  local ground = cy + 1.5 * u
  ch:draw(cx, ground - (ch.r.conventions.groundY or 63) * ru, ru, {glow = opt.glow, crown = opt.crown, eyes = opt.eyes})
  return ch
end
F.CUTOUT = {bunny = true, bear = true, me = true}
for _, k in ipairs(F.CAST) do F.CUTOUT[k] = true end

function F.character(kind, pose, cx, cy, u, opt)
  opt = opt or {}
  if F.CUTOUT[kind] and love.filesystem.getInfo("assets/characters/" .. kind .. "/rig.json") then return F.cutout(kind, pose, cx, cy, u, opt) end
  if type(pose) == "string" then pose = require("rig").P.STAND end
  local K = F.KINDS[kind] or F.KINDS.bunny
  local H = head(kind)
  if H then K = {body = H.body, shade = H.shade, belly = H.belly, inner = H.belly, ears = "none", nose = {0, 0, 0}, picture = H} end
  local sx = opt.sx or 1
  local function P(j) local p = pose[j]; return {cx + p[1] * sx * u, cy + p[2] * u} end
  local body, shade, limbC = K.body, K.shade, K.limbs or K.body
  if opt.glow and opt.glow > 0 then
    lg.setColor(1, 0.95, 0.5, 0.22 * opt.glow); local h0 = P(0); lg.circle("fill", (h0[1] + cx) / 2, (h0[2] + cy) / 2, 1.6 * u)
  end
  -- shadow on the floor
  local fy = math.max(P(27)[2], P(28)[2]) + 0.12 * u
  lg.setColor(0, 0, 0, 0.12); lg.ellipse("fill", cx, math.max(fy, cy + 1.5 * u), 0.8 * u, 0.15 * u)
  -- legs + feet
  for _, l in ipairs({{23, 25, 27}, {24, 26, 28}}) do limb(P(l[1]), P(l[2]), 0.42 * u, K.limbs or shade); limb(P(l[2]), P(l[3]), 0.38 * u, limbC) end
  for _, j in ipairs({27, 28}) do local p = P(j); lg.setColor(limbC); lg.ellipse("fill", p[1], p[2] + 0.08 * u, 0.27 * u, 0.17 * u); lg.setColor(K.inner); lg.ellipse("fill", p[1], p[2] + 0.1 * u, 0.13 * u, 0.07 * u) end
  -- body
  local s1, s2, h1, h2 = P(11), P(12), P(23), P(24)
  local bx, by = (s1[1] + s2[1] + h1[1] + h2[1]) / 4, (s1[2] + s2[2] + h1[2] + h2[2]) / 4
  local bh = math.max(0.45, math.sqrt(((s1[1] + s2[1]) / 2 - (h1[1] + h2[1]) / 2) ^ 2 + ((s1[2] + s2[2]) / 2 - (h1[2] + h2[2]) / 2) ^ 2) / u) * u * 0.62
  local bw = math.max(math.abs(s1[1] - s2[1]), 0.45 * u) * 0.95
  lg.setColor(shade); lg.ellipse("fill", bx, by + 0.03 * u, bw + 0.04 * u, bh + 0.04 * u)
  lg.setColor(body); lg.ellipse("fill", bx, by, bw, bh)
  if K.stripes then lg.setColor(K.stripes); for i = -1, 1 do lg.rectangle("fill", bx - bw * 0.55, by + i * bh * 0.45 - 0.03 * u, bw * 0.25, 0.07 * u, 0.03 * u) end end
  if sx > 0 then lg.setColor(K.belly); lg.ellipse("fill", bx, by + 0.1 * u, bw * 0.55, bh * 0.6) end
  -- arms
  for _, a in ipairs({{11, 13, 15}, {12, 14, 16}}) do
    limb(P(a[1]), P(a[2]), 0.32 * u, K.limbs or body); limb(P(a[2]), P(a[3]), 0.3 * u, K.limbs or body)
    local w = P(a[3]); lg.setColor(K.limbs or body); lg.circle("fill", w[1], w[2], 0.19 * u)
  end
  -- picture head (tilts with the shoulders, bounces with the neck)
  if K.picture then
    local h = P(0)
    local im = K.picture.img
    local sc = (1.6 * u) / im:getWidth()
    local tilt = math.atan2(P(11)[2] - P(12)[2], (P(12)[1] - P(11)[1]) * sx) * 0.5
    if opt.crown then
      lg.setColor(1, 0.8, 0.15)
      lg.polygon("fill", h[1] - 0.32 * u, h[2] - 0.5 * u, h[1] + 0.32 * u, h[2] - 0.5 * u, h[1] + 0.4 * u, h[2] - 0.95 * u, h[1] + 0.16 * u, h[2] - 0.7 * u,
        h[1], h[2] - 1.02 * u, h[1] - 0.16 * u, h[2] - 0.7 * u, h[1] - 0.4 * u, h[2] - 0.95 * u)
    end
    lg.setColor(sx < 0 and {0.85, 0.85, 0.9} or {1, 1, 1})
    lg.draw(im, h[1], h[2] - 0.05 * u, -tilt, sc * (sx < 0 and -1 or 1), sc, im:getWidth() / 2, im:getHeight() * 0.62)
    -- arms on top of the head, so hands on the head / knees / toes are always visible
    for _, a in ipairs({{11, 13, 15}, {12, 14, 16}}) do
      limb(P(a[1]), P(a[2]), 0.32 * u, body); limb(P(a[2]), P(a[3]), 0.3 * u, body)
      local w = P(a[3]); lg.setColor(K.shade); lg.circle("fill", w[1], w[2], 0.21 * u); lg.setColor(body); lg.circle("fill", w[1], w[2], 0.18 * u)
    end
    if opt.smile == "big" and sx > 0 then
      lg.setColor(1, 0.9, 0.3, 0.9); for k = 0, 2 do local a = -2.4 + k * 0.7; lg.circle("fill", h[1] + math.cos(a) * 0.85 * u, h[2] - 0.2 * u + math.sin(a) * 0.85 * u, 0.06 * u) end
    end
    return
  end
  -- head + ears
  local h = P(0); local hr = 0.44 * u
  local back = sx < 0
  local earC = K.earColor or body
  for _, side in ipairs({-1, 1}) do
    local ex = h[1] + side * 0.24 * u * math.max(0.3, math.abs(sx))
    if K.ears == "long" then
      lg.push(); lg.translate(ex, h[2] - 0.3 * u); lg.rotate(side * 0.15 + (opt.earWiggle or 0) * side)
      lg.setColor(earC); lg.ellipse("fill", 0, -0.42 * u, 0.15 * u, 0.48 * u)
      if not back then lg.setColor(K.inner); lg.ellipse("fill", 0, -0.42 * u, 0.07 * u, 0.36 * u) end
      lg.pop()
    elseif K.ears == "round" then
      lg.setColor(earC); lg.circle("fill", ex + side * 0.08 * u, h[2] - 0.34 * u, 0.17 * u)
      if not back and not K.earColor then lg.setColor(K.inner); lg.circle("fill", ex + side * 0.08 * u, h[2] - 0.34 * u, 0.09 * u) end
    else
      lg.setColor(earC); lg.polygon("fill", ex - 0.16 * u, h[2] - 0.22 * u, ex + 0.16 * u, h[2] - 0.22 * u, ex + side * 0.12 * u, h[2] - 0.62 * u)
      if not back then lg.setColor(K.inner); lg.polygon("fill", ex - 0.08 * u, h[2] - 0.27 * u, ex + 0.08 * u, h[2] - 0.27 * u, ex + side * 0.09 * u, h[2] - 0.5 * u) end
    end
  end
  lg.setColor(shade); lg.circle("fill", h[1], h[2] + 0.03 * u, hr)
  lg.setColor(body); lg.circle("fill", h[1], h[2], hr)
  if opt.crown then
    lg.setColor(1, 0.8, 0.15)
    lg.polygon("fill", h[1] - 0.3 * u, h[2] - 0.38 * u, h[1] + 0.3 * u, h[2] - 0.38 * u, h[1] + 0.36 * u, h[2] - 0.78 * u, h[1] + 0.15 * u, h[2] - 0.55 * u,
      h[1], h[2] - 0.85 * u, h[1] - 0.15 * u, h[2] - 0.55 * u, h[1] - 0.36 * u, h[2] - 0.78 * u)
  end
  if not back and math.abs(sx) > 0.3 then
    local e = sx * 0.17 * u
    if K.patches then lg.setColor(0.15, 0.15, 0.18); lg.ellipse("fill", h[1] - e, h[2] - 0.03 * u, 0.13 * u, 0.15 * u); lg.ellipse("fill", h[1] + e, h[2] - 0.03 * u, 0.13 * u, 0.15 * u) end
    if K.muzzle then lg.setColor(K.muzzle); lg.ellipse("fill", h[1], h[2] + 0.14 * u, 0.2 * u, 0.15 * u) end
    local eyeC = K.patches and {1, 1, 1} or {0.23, 0.18, 0.27}
    lg.setColor(eyeC)
    if opt.blink then lg.setLineWidth(0.04 * u); lg.line(h[1] - e - 0.06 * u, h[2] - 0.04 * u, h[1] - e + 0.06 * u, h[2] - 0.04 * u); lg.line(h[1] + e - 0.06 * u, h[2] - 0.04 * u, h[1] + e + 0.06 * u, h[2] - 0.04 * u)
    else
      lg.ellipse("fill", h[1] - e, h[2] - 0.04 * u, 0.075 * u, 0.095 * u); lg.ellipse("fill", h[1] + e, h[2] - 0.04 * u, 0.075 * u, 0.095 * u)
      lg.setColor(K.patches and {0.15, 0.15, 0.18} or {1, 1, 1})
      lg.circle("fill", h[1] - e + 0.025 * u, h[2] - 0.075 * u, 0.028 * u); lg.circle("fill", h[1] + e + 0.025 * u, h[2] - 0.075 * u, 0.028 * u)
    end
    lg.setColor(K.nose); lg.ellipse("fill", h[1], h[2] + 0.08 * u, 0.065 * u, 0.048 * u)
    lg.setColor(1, 0.6, 0.7, 0.75); lg.ellipse("fill", h[1] - 0.28 * u, h[2] + 0.11 * u, 0.08 * u, 0.05 * u); lg.ellipse("fill", h[1] + 0.28 * u, h[2] + 0.11 * u, 0.08 * u, 0.05 * u)
    lg.setColor(0.23, 0.18, 0.27); lg.setLineWidth(0.03 * u)
    if opt.smile == "big" then lg.setColor(0.75, 0.25, 0.35); lg.arc("fill", h[1], h[2] + 0.17 * u, 0.13 * u, 0, math.pi)
    else lg.arc("line", "open", h[1], h[2] + 0.12 * u, 0.11 * u, math.pi * 0.2, math.pi * 0.8) end
    if K.whiskers then lg.setColor(0.4, 0.3, 0.3); lg.setLineWidth(0.02 * u)
      for _, sd in ipairs({-1, 1}) do for k = -1, 1 do lg.line(h[1] + sd * 0.15 * u, h[2] + 0.1 * u, h[1] + sd * 0.42 * u, h[2] + (0.06 + k * 0.06) * u) end end end
  end
end

function F.bunny(pose, cx, cy, u, opt) return F.character("bunny", pose, cx, cy, u, opt) end

-- ME: the child's own landmarks, mirrored, normalised to the standing torso, drawn as a cartoon kid.
-- base = {cx, cy (hip middle, raw), torso}; aspect = camera w/h (points converted to square units)
function F.me(lm, cx, cy, u, base, aspect, flip, mood)
  if not lm then return end
  aspect = aspect or (16 / 9)
  local function vis(i) return lm[i + 1] and (lm[i + 1].visibility or 1) > 0.2 end
  local mx = (lm[24].x + lm[25].x) / 2
  local my = (lm[24].y + lm[25].y) / 2
  local torso = base and base.torso or math.abs((lm[12].y + lm[13].y) / 2 - my)
  if torso < 0.02 then return end
  local ox = base and (mx - base.cx) or 0                    -- side steps, exaggerated a little so they read on screen
  local oy = base and (my - base.hip) or 0
  local function P(i)
    local p = lm[i + 1]
    local x = (p.x - mx) * aspect / torso
    if not flip then x = -x end                              -- mirror like a mirror
    return {cx + (x + (flip and 1 or -1) * ox * aspect / torso * 1.3) * u, cy + ((p.y - my) / torso + oy / torso) * u}
  end
  local skin, shirt, pants, hair = {1, 0.84, 0.7}, {0.35, 0.66, 0.94}, {0.3, 0.3, 0.55}, {0.35, 0.22, 0.15}
  for _, l in ipairs({{23, 25, 27}, {24, 26, 28}}) do
    if vis(l[1]) and vis(l[2]) then limb(P(l[1]), P(l[2]), 0.3 * u, pants) end
    if vis(l[2]) and vis(l[3]) then limb(P(l[2]), P(l[3]), 0.26 * u, pants); local f = P(l[3]); lg.setColor(1, 0.44, 0.63); lg.ellipse("fill", f[1], f[2] + 0.06 * u, 0.17 * u, 0.1 * u) end
  end
  local s1, s2, h1, h2 = P(11), P(12), P(23), P(24)
  lg.setColor(shirt); lg.polygon("fill", s1[1], s1[2], s2[1], s2[2], h2[1], h2[2], h1[1], h1[2])
  lg.setLineWidth(0.25 * u); lg.setLineJoin("bevel"); lg.polygon("line", s1[1], s1[2], s2[1], s2[2], h2[1], h2[2], h1[1], h1[2])
  for _, a in ipairs({{11, 13, 15}, {12, 14, 16}}) do
    if vis(a[2]) then limb(P(a[1]), P(a[2]), 0.2 * u, shirt) end
    if vis(a[2]) and vis(a[3]) then limb(P(a[2]), P(a[3]), 0.17 * u, skin); local w = P(a[3]); lg.setColor(skin); lg.circle("fill", w[1], w[2], 0.11 * u) end
  end
  -- head: ear middle (or nose), big round, hair cap with a tuft, sparkly eyes, rosy cheeks, smile
  local h
  if vis(7) and vis(8) then local a, b = P(7), P(8); h = {(a[1] + b[1]) / 2, (a[2] + b[2]) / 2} elseif vis(0) then h = P(0) else h = {(s1[1] + s2[1]) / 2, (s1[2] + s2[2]) / 2 - 0.55 * u} end
  local hr = 0.42 * u
  lg.setColor(skin); lg.circle("fill", h[1], h[2], hr)
  lg.setColor(hair); lg.arc("fill", h[1], h[2] - 0.02 * u, hr * 1.02, math.pi, 2 * math.pi); lg.ellipse("fill", h[1] + 0.08 * u, h[2] - hr * 0.98, 0.09 * u, 0.12 * u)
  local facing = vis(0)
  if facing then
    lg.setColor(0.2, 0.15, 0.25)
    if mood == "blink" then lg.setLineWidth(0.04 * u); lg.line(h[1] - 0.2 * u, h[2] + 0.04 * u, h[1] - 0.08 * u, h[2] + 0.04 * u); lg.line(h[1] + 0.08 * u, h[2] + 0.04 * u, h[1] + 0.2 * u, h[2] + 0.04 * u)
    else lg.circle("fill", h[1] - 0.14 * u, h[2] + 0.04 * u, 0.065 * u); lg.circle("fill", h[1] + 0.14 * u, h[2] + 0.04 * u, 0.065 * u)
      lg.setColor(1, 1, 1); lg.circle("fill", h[1] - 0.12 * u, h[2] + 0.015 * u, 0.025 * u); lg.circle("fill", h[1] + 0.16 * u, h[2] + 0.015 * u, 0.025 * u) end
    lg.setColor(1, 0.6, 0.65, 0.7); lg.circle("fill", h[1] - 0.26 * u, h[2] + 0.16 * u, 0.07 * u); lg.circle("fill", h[1] + 0.26 * u, h[2] + 0.16 * u, 0.07 * u)
    lg.setColor(0.85, 0.55, 0.45); lg.circle("fill", h[1], h[2] + 0.12 * u, 0.035 * u)
    lg.setColor(0.6, 0.2, 0.3); lg.setLineWidth(0.035 * u)
    if mood == "win" then lg.arc("fill", h[1], h[2] + 0.2 * u, 0.13 * u, 0, math.pi) else lg.arc("line", "open", h[1], h[2] + 0.18 * u, 0.1 * u, math.pi * 0.15, math.pi * 0.85) end
  end
end

return F
