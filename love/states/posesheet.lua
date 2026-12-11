-- Developer tool: draw characters in the teaching poses, at the current and at corrected arm length,
-- and save a screenshot. love . --posesheet [--kind=bunny] [--out=name]
local Cutout = require("cutout")
local Cut = require("cutrig")
local U = require("ui")
local S = {showGear = false}

S.POSES = {"idle", "hands_up", "hands_on_head", "shoulders", "knees", "toes", "high_five", "wave_a", "cheer", "clap"}

S.orig = {}
-- --cast: big close-ups of several characters (comma-separated --kind) in five poses, for checking new art
S.CAST_POSES = {"idle", "hands_up", "turn_2_side", "turn_3_back", "cheer"}

function S:enter(opts)
  self.kind = (opts and opts.kind) or "bunny"
  if opts and opts.cast then
    self.cast = {}
    for k in self.kind:gmatch("[^,]+") do self.cast[#self.cast + 1] = k end
    self.kind = "cast-" .. (opts.out or "sheet")
    self.chars, self.t = {}, 0
    return
  end
  -- the pack's poses as delivered, read before the corrections are applied
  local json = require("json")
  S.orig[self.kind] = json.decode(love.filesystem.read("assets/characters/" .. self.kind .. "/rig.json")).poses
  self.chars = {}
  self.t = 0
end

function S:update(dt)
  self.t = self.t + dt
  if self.t > 0.6 and not self.shot then
    self.shot = true
    love.graphics.captureScreenshot("posesheet-" .. self.kind .. ".png")
  end
  if self.t > 1.2 then love.event.quit(0) end
end

function S:drawCast()
  local W, H = love.graphics.getDimensions()
  love.graphics.clear(0.93, 0.96, 1)
  local rows, cols = #self.cast, #S.CAST_POSES
  local cw, rh = W / cols, H / rows
  for r, kind in ipairs(self.cast) do
    for c, name in ipairs(S.CAST_POSES) do
      local key = kind .. name
      local ch = self.chars[key]
      if not ch then ch = Cutout.new(kind); self.chars[key] = ch end
      ch:live(Cut.copy(ch.r.poses[name] or ch.r.poses.idle)); ch:update(0)
      ch:draw((c - 0.5) * cw, (r - 1) * rh + rh * 0.72, rh / 330)
    end
    U.text(kind, 8, (r - 1) * rh + 8, 16, U.C.ink, "left")
  end
end

function S:draw()
  if self.cast then return self:drawCast() end
  local W, H = love.graphics.getDimensions()
  love.graphics.clear(0.93, 0.96, 1)
  local Prop = require("proportions")
  local n = #S.POSES
  for row = 0, 1 do
    local stretch = row == 1
    U.text(stretch and "AFTER: hands go where a real child's hands go" or "BEFORE: the pack's poses as delivered", 30, 30 + row * H / 2, 22, U.C.ink, "left")
    for i, name in ipairs(S.POSES) do
      local key = name .. row
      local ch = self.chars[key]
      if not ch then ch = Cutout.new(self.kind); self.chars[key] = ch end
      -- row 0: the pack's original pose (before), row 1: the corrected pose as the game now draws it
      local src = stretch and (ch.r.poses[name] or ch.r.poses.idle) or (S.orig[self.kind][name] or ch.r.poses.idle)
      ch:live(Cut.copy(src)); ch:update(0)
      ch.raw = not stretch
      local x = (i - 0.5) * W / n
      local y = H / 2 * row + H * 0.33
      ch:draw(x, y, 0.36)
      if row == 1 then U.text(name, x, H - 18, 14, U.C.ink) end
    end
  end
end

return S
