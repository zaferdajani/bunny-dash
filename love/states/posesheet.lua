-- Developer tool: draw characters in the teaching poses, at the current and at corrected arm length,
-- and save a screenshot. love . --posesheet [--kind=bunny] [--out=name]
local Cutout = require("cutout")
local Cut = require("cutrig")
local U = require("ui")
local S = {showGear = false}

S.POSES = {"idle", "hands_up", "hands_on_head", "shoulders", "knees", "toes", "high_five", "wave_a", "cheer", "clap"}

S.orig = {}
function S:enter(opts)
  self.kind = (opts and opts.kind) or "bunny"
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

function S:draw()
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
