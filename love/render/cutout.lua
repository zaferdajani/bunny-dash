-- Draws the character pack (Bunny, Bear, ME) the way docs/character-pack/README.md describes:
-- tweened poses with the pack's easings, anticipation/squash from the authored animations, breathing while
-- holding, springy ears / tuft / tail, random blinks, and mouths that follow the voice (lip sync).
local Cut = require("cutrig")
local K = {rigs = {}}
K.__index = K
local lg = love.graphics

K.KINDS = {bunny = true, bear = true, me = true}
for _, k in ipairs(require("figures").CAST or {}) do K.KINDS[k] = true end

function K.rig(kind)
  if not K.rigs[kind] then
    local dir = "assets/characters/" .. kind
    local r = Cut.load(love.filesystem.read(dir .. "/rig.json"))
    r.img = {}
    local function img(info)
      if not r.img[info.png] then
        local im = lg.newImage(dir .. "/" .. info.png, {mipmaps = true})
        im:setFilter("linear", "linear"); pcall(function() im:setMipmapFilter("linear") end)
        r.img[info.png] = im
      end
    end
    for _, p in ipairs(r.parts) do if p.variants then for _, v in pairs(p.variants) do img(v) end else img(p) end end
    require("proportions").teach(r)          -- clear teaching poses: hands go where a real child's hands go
    K.rigs[kind] = r
  end
  return K.rigs[kind]
end

function K.new(kind)
  local r = K.rig(kind)
  local self = setmetatable({kind = kind, r = r, t = 0, springs = {}, blinkAt = 2 + love.math.random() * 2, blinkT = 0,
    mouth = nil, mouthLevel = 0}, K)
  self.pose = Cut.copy(r.poses.idle)
  self.from, self.to, self.tt, self.dur, self.ease = self.pose, self.pose, 1, 0, "linear"
  self.lastRootY, self.lastHeadRot = 0, 0
  return self
end

function K:poseByName(name) return self.r.poses[name] end

-- tween to a pose (table or name)
function K:setPose(p, dur, ease)
  if type(p) == "string" then p = self.r.poses[p] or self.r.poses.idle end
  self.anim = nil
  self.from, self.to, self.tt, self.dur, self.ease = self.pose, p, 0, dur or 0.4, ease or "outBack"
end

-- play an authored animation: {keys = {{pose, secs, ease}...}, loop, flip}. opts.travel adds root.x after take-off.
function K:play(name, opts)
  opts = opts or {}
  local a = self.r.animations[name]; if not a then return self:setPose(name) end
  self.anim = {a = a, k = 1, loop = opts.loop or a.loop, travel = opts.travel or 0, speed = opts.speed or 1, done = false}
  self:startKey()
end

function K:startKey()
  local A = self.anim
  local key = A.a.keys[A.k]
  local p = self.r.poses[key[1]] or self.r.poses.idle
  if A.travel ~= 0 and A.k > 2 then p = Cut.copy(p); p.root.x = (p.root.x or 0) + A.travel end
  self.from, self.to, self.tt, self.dur, self.ease = self.pose, p, 0, math.max(0.001, key[2] / A.speed), key[3]
end

function K:animDone() return self.anim == nil or self.anim.done end

-- the child's body drives this character directly (already smoothed)
function K:live(p) self.anim = nil; self.livePose = p end

function K:update(dt)
  self.t = self.t + dt
  if self.livePose then
    self.pose = self.livePose; self.livePose = nil
  else
    self.tt = math.min(1, self.tt + dt / math.max(0.001, self.dur))
    local e = Cut.ease(self.ease, self.tt)
    self.pose = Cut.blend(self.from, self.to, e)
    -- the turn: squeeze the whole body flat and open it again on every step (a cartoon "card flip")
    if self.anim and self.anim.a.flip and self.anim.k > 1 then self.pose.root.sx = self.pose.root.sx * math.max(0.06, math.abs(1 - 2 * e)) end
    if self.tt >= 1 then
      if self.anim and not self.anim.done then
        local A = self.anim
        if A.k < #A.a.keys then A.k = A.k + 1; self:startKey()
        elseif A.loop then A.k = 1; self.from = self.pose; self:startKey()
        else A.done = true end
      end
      -- holds are never frozen: a gentle breathing bob
      if not self.anim or self.anim.done then self.pose = Cut.copy(self.pose); self.pose.root.y = self.pose.root.y + 1.2 * math.sin(2 * math.pi * self.t / 1.1) end
    end
  end
  -- springs: ears flop outward when the body rises, the tuft follows the head
  local vy = (self.pose.root.y - self.lastRootY) / math.max(dt, 1e-3)
  local hr = (self.pose.root.rot or 0) + (self.pose.angles.head or 0)
  local vr = (hr - self.lastHeadRot) / math.max(dt, 1e-3)
  self.lastRootY, self.lastHeadRot = self.pose.root.y, hr
  local function clamp(v, a) return math.max(-a, math.min(a, v)) end
  local targets = {earL = clamp(0.07 * vy - 0.05 * vr, 28), earR = clamp(-0.07 * vy - 0.05 * vr, 28), tuft = clamp(-0.06 * vr + 0.03 * vy, 25), tail = clamp(0.04 * vy, 15)}
  local sdt = math.min(dt, 1 / 30)
  for part, target in pairs(targets) do
    local sp = self.springs[part] or {x = 0, v = 0}
    local k, d = (part == "tuft") and 120 or 170, (part == "tuft") and 8 or 11
    sp.v = sp.v + (k * (target - sp.x) - d * sp.v) * sdt; sp.x = sp.x + sp.v * sdt
    self.springs[part] = sp
  end
  -- blinks: 0.12 s every 2.2-4.0 s, sometimes twice
  self.blinkAt = self.blinkAt - dt
  if self.blinkAt <= 0 then self.blinkT = 0.12; self.blinkAt = 2.2 + love.math.random() * 1.8; if love.math.random() < 0.2 then self.blinkAt = 0.25 end end
  self.blinkT = math.max(0, self.blinkT - dt)
end

-- lip sync from a voice level (RMS 0..1): closed / smile / O / open, with a little hysteresis
function K:talk(level)
  self.mouthLevel = self.mouthLevel + (level - self.mouthLevel) * ((level > self.mouthLevel) and 0.5 or 0.15)
  local m = self.mouthLevel
  local want = (m < 0.02) and nil or (m < 0.06 and "smile" or (m < 0.12 and "O" or "open"))
  if want ~= self.mouth and math.abs(m - (self.lastM or 0)) > 0.008 then self.mouth = want; self.lastM = m end
end

-- draw with the hips at (x, y); u = screen pixels per rig unit. opts: eyes, mouth, glow, crown, alpha, flipX
function K:draw(x, y, u, opts)
  opts = opts or {}
  local r, pose = self.r, self.pose
  if opts.flipX then pose = Cut.copy(pose); pose.root.sx = -(pose.root.sx or 1) end
  -- spring offsets on ears / tuft / tail
  local ang = {}
  for k, v in pairs(pose.angles) do ang[k] = v end
  for part, sp in pairs(self.springs) do if r.byName[part] then ang[part] = (ang[part] or 0) + sp.x end end
  -- real-body corrections (arm length, joint limits, shoulder lift) on a copy, every frame
  local fixed = self.raw and {root = pose.root, angles = ang, scale = pose.scale, offsets = pose.offsets} or require("proportions").apply(r, {root = pose.root, angles = ang, scale = pose.scale, offsets = pose.offsets,
    variants = pose.variants, hide = pose.hide, drawOrder = pose.drawOrder})
  local view = {root = fixed.root, angles = fixed.angles, scale = fixed.scale, offsets = fixed.offsets}
  local N, W = Cut.fk(r, view, x, y, u)
  local variants = {}
  for k, v in pairs(pose.variants or {}) do variants[k] = v end
  if opts.eyes then variants.eyes = opts.eyes end
  if (variants.eyes == nil or variants.eyes == "open") and self.blinkT > 0 then variants.eyes = "blink" end
  if self.mouth then variants.mouth = self.mouth elseif opts.mouth then variants.mouth = opts.mouth end
  local hidden = {}
  for _, h in ipairs(pose.hide or {}) do hidden[h] = true end
  -- soft ground shadow + success glow
  local gy = y + (r.conventions.groundY or 63) * u
  lg.setColor(0, 0, 0, 0.13); lg.ellipse("fill", x + pose.root.x * u, gy, 60 * u, 9 * u)
  if opts.glow and opts.glow > 0 then lg.setColor(1, 0.97, 0.6, 0.16 * opts.glow); lg.circle("fill", x + pose.root.x * u, y - 70 * u, 125 * u) end
  local k = r.pngScale or 2
  local alpha = opts.alpha or 1
  lg.setColor(1, 1, 1, alpha)
  for _, n in ipairs(r.drawOrders[pose.drawOrder or "default"] or r.drawOrders.default) do
    local p = r.byName[n]
    if p and not hidden[n] then
      local info = p.variants and (p.variants[variants[n] or p.default] or p.variants[p.default]) or p
      local m = W[n]
      local t = love.math.newTransform()
      t:setMatrix(m[1], m[3], 0, m[5], m[2], m[4], 0, m[6], 0, 0, 1, 0, 0, 0, 0, 1)
      lg.push(); lg.applyTransform(t)
      lg.draw(r.img[info.png], 0, 0, 0, u / k, u / k, info.pivot[1], info.pivot[2])
      lg.pop()
    end
  end
  if opts.crown then
    local top = Cut.pt(N.head, 0, -150)
    local cx, cy, s = top[1], top[2], 46 * u
    lg.setColor(0.85, 0.55, 0.05); lg.setLineWidth(5 * u); lg.setLineJoin("bevel")
    local pts = {cx - s, cy + s * 0.5, cx + s, cy + s * 0.5, cx + s * 1.15, cy - s * 0.6, cx + s * 0.5, cy - s * 0.05, cx, cy - s * 0.85, cx - s * 0.5, cy - s * 0.05, cx - s * 1.15, cy - s * 0.6}
    lg.setColor(1, 0.82, 0.2); for _, tri in ipairs(love.math.triangulate(pts)) do lg.polygon("fill", tri) end
    lg.setColor(0.85, 0.55, 0.05); lg.polygon("line", pts)
    lg.setColor(1, 0.45, 0.6); lg.circle("fill", cx, cy + s * 0.12, s * 0.16)
  end
  return N
end

-- height of the drawn character in rig units (with ears), to fit it into a box
K.HEIGHT = 300

return K
