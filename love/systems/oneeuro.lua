-- One Euro filter (Casiez et al. 2012), exactly as tuned in Bunny Dash.
-- Times are in milliseconds (like the web code); values are image-normalised y.
local OneEuro = {}
OneEuro.__index = OneEuro

local function alpha(dt, cutoff)
  local tau = 1 / (2 * math.pi * cutoff)
  return 1 / (1 + tau / math.max(dt, 1e-3))
end

-- Bunny Dash uses OneEuro.new(1.5, 0.45, 1.0) for hip, shoulder, nose, ankle and centre-of-mass y.
function OneEuro.new(minCutoff, beta, dCutoff)
  return setmetatable({minCutoff = minCutoff or 1.4, beta = beta or 0.4, dCutoff = dCutoff or 1.0,
                       x = nil, dx = 0, t0 = nil, primed = false}, OneEuro)
end

function OneEuro:reset(x, t) self.x, self.dx, self.t0, self.primed = x, 0, t, x ~= nil end

function OneEuro:filter(x, t)
  if x == nil or x ~= x then return self.x end                 -- nil or NaN: keep last value
  if not self.primed or self.t0 == nil then
    self.x, self.dx, self.t0, self.primed = x, 0, t, true; return x
  end
  local gap = (t - self.t0) / 1000
  if gap > 0.15 then self.x, self.dx, self.t0 = x, 0, t; return x end   -- long gap: snap, don't spike
  local dt = math.max(1 / 120, math.min(0.12, gap))
  self.t0 = t
  local rawDx = (x - self.x) / dt
  self.dx = self.dx + alpha(dt, self.dCutoff) * (rawDx - self.dx)
  local cutoff = self.minCutoff + self.beta * math.abs(self.dx)
  self.x = self.x + alpha(dt, cutoff) * (x - self.x)
  return self.x
end

function OneEuro:value() return self.x end
function OneEuro:vel() return self.dx end        -- units per second (image y grows DOWN, so + = moving down)

return OneEuro
