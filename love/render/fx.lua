-- Sparkle bursts and confetti (screen space), like the web fx canvas.
local F = {parts = {}}
local lg = love.graphics
local COLS = {{1, 0.44, 0.63}, {1, 0.82, 0.25}, {0.35, 0.66, 0.94}, {0.3, 0.77, 0.42}, {0.73, 0.55, 1}}

function F.burst(x, y, n, cols, spread)
  cols = cols or COLS
  for i = 1, n do
    local a, s = love.math.random() * math.pi * 2, (2 + love.math.random() * 6) * (spread or 1)
    F.parts[#F.parts + 1] = {x = x, y = y, vx = math.cos(a) * s, vy = math.sin(a) * s - 3, life = 1, c = cols[(i - 1) % #cols + 1], r = 4 + love.math.random() * 6, rot = 0}
  end
end

function F.confetti(w)
  for i = 1, 120 do
    F.parts[#F.parts + 1] = {x = love.math.random() * w, y = -20 - love.math.random() * 200, vx = (love.math.random() - 0.5) * 3, vy = 2 + love.math.random() * 4,
      life = 2.2, c = COLS[(i - 1) % 5 + 1], r = 6 + love.math.random() * 6, rot = love.math.random() * 6, conf = true}
  end
end

function F.update(dt)
  local keep = {}
  for _, p in ipairs(F.parts) do
    p.life = p.life - dt
    if p.life > 0 then
      p.x, p.y = p.x + p.vx * 60 * dt, p.y + p.vy * 60 * dt
      p.vy = p.vy + (p.conf and 0.02 or 0.25) * 60 * dt; p.rot = p.rot + dt * 5
      keep[#keep + 1] = p
    end
  end
  F.parts = keep
end

function F.draw(scale)
  scale = scale or 1
  for _, p in ipairs(F.parts) do
    lg.setColor(p.c[1], p.c[2], p.c[3], math.min(1, p.life))
    lg.push(); lg.translate(p.x, p.y); lg.rotate(p.rot)
    if p.conf then lg.rectangle("fill", -p.r / 2 * scale, -p.r / 4 * scale, p.r * scale, p.r / 2 * scale)
    else lg.circle("fill", 0, 0, p.r * scale * math.min(1, p.life * 1.5)) end
    lg.pop()
  end
end

return F
