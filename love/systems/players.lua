-- Up to two tracked people for the movement modes. Each player owns a runner classifier (jumps, ducks, side
-- steps), a body ruler, a quietly-learned standing baseline and a smoothed character pose.
--  * solo modes: player 1 = the person nearest where the child has been standing (a grown-up walking past or
--    standing beside him does not take over); before he is known, the most central person.
--  * family modes: player 1 = screen-left in the mirror view, player 2 = screen-right.
local Classifier = require("classifier")
local Pose = require("pose")
local Fam = require("duo")
local P = {}
P.__index = P

local function newPlayer(sens)
  return {cls = Classifier.new({sensitivity = sens}), ruler = Pose.ruler(), calibN = 0, pose = nil, lm = nil,
          seenAt = -1e9, events = {}, jumpAt = -1e9}
end

function P.new(opts)
  opts = opts or {}
  local self = setmetatable({n = opts.players or 1, sens = opts.sensitivity or "normal", aspect = opts.aspect or 16 / 9, t = 0}, P)
  self.p = {newPlayer(self.sens), newPlayer(self.sens)}
  return self
end

local function hipX(lm) return (lm[24].x + lm[25].x) / 2 end

function P:pick(people)
  local list = {}
  for _, lm in ipairs(people) do if lm and lm[24] and lm[25] then list[#list + 1] = lm end end
  if self.n == 2 then return Fam.assign(list) end
  if #list <= 1 then return list[1] end
  local ref = self.p[1].lm and hipX(self.p[1].lm) or (self.p[1].cls.base and self.p[1].cls.base.cx) or 0.5
  table.sort(list, function(a, b) return math.abs(hipX(a) - ref) < math.abs(hipX(b) - ref) end)
  return list[1]
end

-- feed one network frame; returns {events1, events2}
function P:frame(fr)
  self.t = fr.ts
  local a, b = self:pick({fr.lm, fr.lm2})
  local out = {}
  for i, lm in ipairs({a, b}) do
    if i > self.n then break end
    local pl = self.p[i]
    local evs = {}
    local f = lm and pl.cls:feat(lm)
    if f then
      pl.seenAt = fr.ts; pl.lm = lm
      local S = pl.ruler:update(lm, fr.ts)
      if not pl.cls.base then
        -- learn the standing baseline quietly: ~1.5 s standing still, whole body in view
        local r = pl.cls:addCalibFrame(lm, fr.ts)
        pl.calibN = (r.full) and pl.calibN + 1 or 0
        if pl.calibN >= 45 then pl.cls:calibrate() end
      else
        evs = pl.cls:update(lm, fr.ts)
      end
      local base = pl.cls.base and {pl.cls.base.cx, pl.cls.base.hip} or nil
      local cur = Pose.fromLandmarks(lm, self.aspect, S, base)
      if cur then pl.pose = Pose.smooth(pl.pose, cur, 0.55) end
      for _, e in ipairs(evs) do if e.type == "jump" then pl.jumpAt = fr.ts end end
    else
      if pl.cls.base then evs = pl.cls:update(lm, fr.ts) end    -- lets the classifier release held moves
      if fr.ts - pl.seenAt > 600 then pl.lm = nil end
    end
    out[i] = evs
  end
  return out
end

function P:seen(i) return self.p[i].lm ~= nil end
function P:ruler(i) return self.p[i].ruler.value or 0.12 end

return P
