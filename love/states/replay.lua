-- Dev tool: replay a recorded MediaPipe dump (companion/pose_server.py --video clip.mp4 --dump clip.jsonl) through
-- the game's own live path and save one PNG per camera frame, for side-by-side checks against the real video.
--   love . --replay=clip.jsonl --out=prefix [--kind=me] [--move=hands_up]
-- Left half: the player's character driven by the real person's body points (exactly what the game shows).
-- Right half: Bunny's teaching pose for that move. Measures, per frame, the real person's arm angles against the
-- drawn character's, and at the end prints how far the character ever was from the real arms, and how the real
-- person's peak arm angles compare with Bunny's teaching pose.
local Cut = require("cutrig")
local Pose = require("pose")
local Fig = require("figures")
local Prop = require("proportions")
local U = require("ui")
local json = require("json")
local S = {showGear = false}

local function deg(dx, dy) return math.deg(math.atan2(-dx, dy)) end        -- 0 = hanging down, + = clockwise
local function wrap(a) while a > 180 do a = a - 360 end; while a < -180 do a = a + 360 end; return a end

-- real person's arm angles, in the character's own convention (mirror space, 0 = hanging, + toward its left side)
local function realArms(j)
  local o = {}
  for _, s in ipairs({{"L", 11, 13, 15}, {"R", 12, 14, 16}}) do
    local a, b, c = j[s[2]], j[s[3]], j[s[4]]
    local up = deg(b[1] - a[1], b[2] - a[2]); local low = deg(c[1] - b[1], c[2] - b[2])
    o["up" .. s[1]], o["elbow" .. s[1]] = up, wrap(low - up)
  end
  return o
end
-- the drawn character's arm angles (after the real-body corrections), world space
local function drawnArms(r, p)
  local q = Prop.apply(r, p)
  local o = {}
  for _, s in ipairs({"L", "R"}) do
    local up = wrap((q.angles.torso or 0) + q.angles["upperArm" .. s])
    o["up" .. s], o["elbow" .. s] = up, wrap(q.angles["lowerArm" .. s])
  end
  return o
end

function S:enter(opts)
  self.frames = {}
  for line in io.lines(opts.file) do
    local m = json.decode(line)
    if m.t == "p" then self.frames[#self.frames + 1] = m end
  end
  self.i, self.kind, self.move, self.out = 0, opts.kind or "me", opts.move, opts.out or "replay"
  self.anim, self.label = opts.anim, opts.label
  self.err, self.n, self.peak = {up = 0, elbow = 0, upMax = 0, elbowMax = 0}, 0, nil
  print(string.format("replay: %d frames", #self.frames))
end

function S:update(dt)
  if self.pending then self.pending = false; return end
  self.i = self.i + 1
  if self.i > #self.frames then
    local e = self.err
    print(string.format("RESULT character vs real arms over %d frames: shoulder angle mean %.1f max %.1f deg | elbow mean %.1f max %.1f deg",
      self.n, e.up / math.max(1, self.n), e.upMax, e.elbow / math.max(1, self.n), e.elbowMax))
    if self.peak then
      print(string.format("RESULT real peak arm raise: left %.0f deg, right %.0f deg (180 = straight up), elbows at that moment %.0f / %.0f",
        self.peak.upL, self.peak.upR, self.peak.elbowL, self.peak.elbowR))
    end
    love.event.quit(0); return
  end
  local m = self.frames[self.i]
  self.cur, self.lm = nil, nil
  if m.l and #m.l >= 132 then
    local lm = {}
    for k = 0, 32 do lm[k + 1] = {x = m.l[k * 4 + 1], y = m.l[k * 4 + 2], z = m.l[k * 4 + 3], visibility = m.l[k * 4 + 4]} end
    self.lm = lm
    self.cur = Pose.fromLandmarks(lm, m.w / m.h)
  end
end

function S:draw()
  local W, H = love.graphics.getDimensions()
  love.graphics.clear(0.93, 0.96, 1)
  love.graphics.setColor(0.8, 0.85, 0.95); love.graphics.rectangle("fill", W / 2 - 1, 0, 2, H)
  U.text("Game character, driven by the real person", W * 0.25, 28, 22, U.C.ink)
  U.text("Bunny teaches: " .. ((self.label or self.move or self.anim or ""):gsub("_", " ")), W * 0.75, 28, 22, U.C.ink)
  local u = H * 0.16
  if self.cur then
    local ch = Fig.character(self.kind, self.cur.pose, W * 0.25, H * 0.52, u, {id = "replayMe", sx = self.cur.sx})
    if ch and self.cur.sx > 0 then
      local real, drawn = realArms(self.cur.pose), drawnArms(ch.r, ch.pose)
      if drawn.upL then
        local du = (math.abs(wrap(real.upL - drawn.upL)) + math.abs(wrap(real.upR - drawn.upR))) / 2
        local de = (math.abs(wrap(real.elbowL - drawn.elbowL)) + math.abs(wrap(real.elbowR - drawn.elbowR))) / 2
        local e = self.err
        e.up, e.elbow, e.upMax, e.elbowMax = e.up + du, e.elbow + de, math.max(e.upMax, du), math.max(e.elbowMax, de)
        self.n = self.n + 1
      end
      local raise = math.min(math.abs(real.upL), math.abs(real.upR))
      if not self.peak or raise > math.min(math.abs(self.peak.upL), math.abs(self.peak.upR)) then
        self.peak = {upL = math.abs(real.upL), upR = math.abs(real.upR), elbowL = math.abs(real.elbowL), elbowR = math.abs(real.elbowR)}
      end
    end
  else
    U.text("no body found in this frame", W * 0.25, H * 0.5, 22, U.C.ink)
  end
  if self.anim then Fig.character("bunny", self.anim, W * 0.75, H * 0.52, u, {id = "replayBunny", anim = true, loop = true})
  elseif self.move then Fig.character("bunny", self.move, W * 0.75, H * 0.52, u, {id = "replayBunny", anim = false}) end
  love.graphics.captureScreenshot(string.format("%s_%04d.png", self.out, self.i))
  self.pending = false
end

return S
