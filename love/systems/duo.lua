-- Two-player helpers (pure Lua): who is who, high fives, jumping together, and the copy challenge score.
local F = {}

-- Split the people in one frame into players by where they stand: player 1 = screen-LEFT in the mirrored view
-- (= larger raw x). Keeps the assignment stable while they stay on their side.
function F.assign(people)
  local list = {}
  for _, lm in ipairs(people or {}) do
    if lm and lm[24] and lm[25] then list[#list + 1] = {lm = lm, x = (lm[24].x + lm[25].x) / 2} end
  end
  table.sort(list, function(a, b) return a.x > b.x end)
  return list[1] and list[1].lm or nil, list[2] and list[2].lm or nil
end

-- High five: a hand of one player touches a hand of the other (distance in body units, square units).
function F.handsTouch(a, b, aspect, S)
  aspect = aspect or 16 / 9
  local best = math.huge
  for _, i in ipairs({16, 20, 17, 21}) do       -- wrists 15/16 and index fingers 19/20 (1-based +1)
    for _, j in ipairs({16, 20, 17, 21}) do
      local p, q = a[i], b[j]
      if p and q and (p.visibility or 1) > 0.3 and (q.visibility or 1) > 0.3 then
        local d = math.sqrt(((p.x - q.x) * aspect) ^ 2 + (p.y - q.y) ^ 2)
        if d < best then best = d end
      end
    end
  end
  return best / S
end

function F.highFive()
  local H = {apart = true, count = 0}
  -- returns true on a new touch; hands must separate again (> 1.2 S) before the next one counts
  function H:update(d)
    if self.apart and d < 0.45 then self.apart = false; self.count = self.count + 1; return true end
    if d > 1.2 then self.apart = true end
    return false
  end
  return H
end

-- Jump together: both players' jumps within `win` ms
function F.together(win)
  local T = {win = win or 450, last = {-1e9, -1e9}, count = 0, usedT = -1e9}
  function T:jump(player, t)
    self.last[player] = t
    local other = self.last[3 - player]
    if math.abs(t - other) <= self.win and t - self.usedT > self.win then self.usedT = t; self.count = self.count + 1; return true end
    return false
  end
  return T
end

-- Copy challenge: each move both players are scored by their best similarity to Bunny's pose in the window.
-- Everyone who copies well gets a star; the closer one also gets the crown for that move. Never a loser screen.
function F.challenge(n)
  local C = {scores = {}, stars = {}, crowns = {}, n = n or 2}
  for i = 1, C.n do C.stars[i], C.crowns[i] = 0, 0 end
  function C:startMove() self.scores = {}; for i = 1, self.n do self.scores[i] = 0 end end
  function C:observe(player, sim) if sim > (self.scores[player] or 0) then self.scores[player] = sim end end
  -- returns the winner (or 0 for a tie) and who earned stars
  function C:endMove(good)
    good = good or 0.72
    local got, best, who, tie = {}, -1, 0, false
    for i = 1, self.n do
      local s = self.scores[i] or 0
      if s >= good then self.stars[i] = self.stars[i] + 1; got[i] = true end
      if s > best + 0.03 then best, who, tie = s, i, false elseif math.abs(s - best) <= 0.03 then tie = true end
    end
    if tie or best < good then who = 0 else self.crowns[who] = self.crowns[who] + 1 end
    return who, got
  end
  return C
end

return F
