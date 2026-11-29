-- Exercise rep counters (pure Lua). Each exercise is a two-state machine: a rep = reach "out", then back "home".
-- Measured in body units (torso S), x in square units (aspect), like the warm-up checks; × sensitivity.
local E = {}
E.__index = E

E.LIST = {
  {id = "jacks", en = "JUMPING JACKS", ar = "نط وافتح", say = "ex_jacks"},
  {id = "squats", en = "SQUATS", ar = "انزل واطلع", say = "ex_squats"},
  {id = "arms", en = "ARMS UP", ar = "إيدين لفوق", say = "ex_arms"},
  {id = "hops", en = "BUNNY HOPS", ar = "نطّات الأرنب", say = "ex_hops"},
  {id = "sides", en = "SIDE HOPS", ar = "نط يمين وشمال", say = "ex_sides"},
}

local K = {low = 1.25, normal = 1.0, high = 0.8}

function E.new(id, opts)
  opts = opts or {}
  return setmetatable({id = id, k = K[opts.sensitivity or "normal"] or 1, aspect = opts.aspect or 16 / 9,
    state = "home", count = 0, outSince = nil, lastLane = 0}, E)
end

local function vis(lm, i) local p = lm[i + 1]; return p and (p.visibility or 1) > 0.3 end

-- returns true when a rep was just completed. events = runner-classifier events this frame (for hops/squats/sides).
function E:update(lm, S, events)
  local done = false
  if self.id == "hops" then
    for _, e in ipairs(events or {}) do if e.type == "jump" then done = true end end
  elseif self.id == "squats" then
    for _, e in ipairs(events or {}) do if e.type == "duck" and e.on == false then done = true end end
  elseif self.id == "sides" then
    for _, e in ipairs(events or {}) do
      if e.type == "lane" and e.lane ~= 0 and e.lane ~= self.lastLane then done = true end
      if e.type == "lane" then self.lastLane = e.lane end
    end
  elseif lm and vis(lm, 11) and vis(lm, 12) and vis(lm, 15) and vis(lm, 16) then
    local k = self.k
    local shY = (lm[12].y + lm[13].y) / 2
    local nose = vis(lm, 0) and lm[1].y or (shY - 0.55 * S)
    local wl, wr = lm[16], lm[17]
    local up = wl.y < nose - 0.1 * S * k and wr.y < nose - 0.1 * S * k
    local down = wl.y > shY + 0.2 * S and wr.y > shY + 0.2 * S
    local out, home = up, down
    if self.id == "jacks" and vis(lm, 27) and vis(lm, 28) and vis(lm, 23) and vis(lm, 24) then
      local feet = math.abs(lm[28].x - lm[29].x) * self.aspect
      local hips = math.abs(lm[24].x - lm[25].x) * self.aspect
      out = up and feet > hips * 1.7 * k
      home = down and feet < hips * 1.5
    end
    if self.state == "home" and out then self.state = "out"
    elseif self.state == "out" and home then self.state = "home"; done = true end
  end
  if done then self.count = self.count + 1 end
  return done
end

return E
