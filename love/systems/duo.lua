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
-- A real high five: one hand RAISED (above its own shoulder), palms meeting. Arms held out at shoulder height and
-- hands bumping low do not count, so the game teaches the real thing.
-- 1-based MediaPipe indices: wrists 16/17, index fingers 20/21, shoulders 12/13 (left side 16,20 -> 12; right 17,21 -> 13)
F.RAISE = 0.2          -- the hand must be at least this many body-rulers above its own shoulder
local OWN_SHOULDER = {[16] = 12, [20] = 12, [17] = 13, [21] = 13}
local function raised(lm, i, S)
  local p, sh = lm[i], lm[OWN_SHOULDER[i]]
  return p and sh and (p.visibility or 1) > 0.3 and p.y < sh.y - F.RAISE * S
end
function F.handsTouch(a, b, aspect, S)
  aspect = aspect or 16 / 9
  local best = math.huge
  for _, i in ipairs({16, 20, 17, 21}) do
    for _, j in ipairs({16, 20, 17, 21}) do
      local p, q = a[i], b[j]
      if raised(a, i, S) and raised(b, j, S) and (q.visibility or 1) > 0.3 then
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
