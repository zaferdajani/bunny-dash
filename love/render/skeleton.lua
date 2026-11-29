-- The grown-up's view of the body points: 33 dots + bones in a panel, drawn MIRRORED like a mirror
-- (the child sees himself), with the calibration box, lane-zone guide and the yellow hip baseline.
-- The game never receives the camera picture, only these numbers.
local S = {}
local lg = love.graphics
local BONES = {{11, 12}, {11, 13}, {13, 15}, {12, 14}, {14, 16}, {11, 23}, {12, 24}, {23, 24}, {23, 25}, {25, 27}, {24, 26}, {26, 28},
  {27, 29}, {29, 31}, {28, 30}, {30, 32}, {27, 31}, {28, 32}, {0, 7}, {0, 8}}

-- opts: mirror (default true), box (bool), boxOk, cls (classifier for zones/baseline), aspect (w/h of the camera)
function S.draw(lm, x, y, w, h, opts)
  opts = opts or {}
  local mirror = opts.mirror ~= false
  lg.setColor(0.13, 0.11, 0.2, 0.82); lg.rectangle("fill", x, y, w, h, 14, 14)
  local function P(nx, ny) return x + (mirror and (1 - nx) or nx) * w, y + ny * h end
  if opts.box then
    local bx0, bx1 = P(0.28, 0), P(0.72, 0)
    local l, r = math.min(bx0, bx1), math.max(bx0, bx1)
    lg.setColor(opts.boxOk and {0.3, 0.9, 0.45} or {1, 0.44, 0.63}); lg.setLineWidth(4)
    local dash = 16
    for yy = y + 0.04 * h, y + 0.96 * h - dash, dash * 2 do lg.line(l, yy, l, yy + dash); lg.line(r, yy, r, yy + dash) end
    for xx = l, r - dash, dash * 2 do lg.line(xx, y + 0.04 * h, xx + dash, y + 0.04 * h); lg.line(xx, y + 0.96 * h, xx + dash, y + 0.96 * h) end
  end
  local cls = opts.cls
  if cls and cls.base then
    local b = cls.base
    -- lane zone edges (enter at ±0.6 torso × sensitivity) and the hip baseline
    local k = cls:k()
    lg.setLineWidth(2); lg.setColor(1, 1, 1, 0.5)
    for _, e in ipairs({-0.6 * k, 0.6 * k}) do
      local zx = P(b.cx + e * b.torso, 0); for yy = y, y + h - 10, 20 do lg.line(zx, yy, zx, yy + 10) end
    end
    lg.setColor(1, 0.84, 0.25, 0.9); lg.setLineWidth(3)
    local _, hy = P(0, b.hip); lg.line(x + 6, hy, x + w - 6, hy)
  end
  if not lm then return end
  local function vis(i) local p = lm[i + 1]; return p and (p.visibility or 1) > 0.3 end
  lg.setLineWidth(math.max(2, w / 140))
  for _, bn in ipairs(BONES) do
    if vis(bn[1]) and vis(bn[2]) then
      local ax, ay = P(lm[bn[1] + 1].x, lm[bn[1] + 1].y); local bx, by = P(lm[bn[2] + 1].x, lm[bn[2] + 1].y)
      lg.setColor(1, 1, 1, 0.8); lg.line(ax, ay, bx, by)
    end
  end
  for i = 0, 32 do
    local p = lm[i + 1]
    if p and p.x then
      local px, py = P(p.x, p.y)
      local v = p.visibility or 1
      if v > 0.3 then lg.setColor(0.35, 0.95, 1) else lg.setColor(1, 0.4, 0.5, 0.6) end
      lg.circle("fill", px, py, math.max(2.5, w / 110))
    end
  end
end

return S
