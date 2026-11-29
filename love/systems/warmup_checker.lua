-- "Copy the Bunny" move checker, ported from src/warmup/2-moves.js (createWarmupChecker).
-- Hold moves must be held for 0.5 s (180 ms grace for one-frame dropouts).
-- jump / left / right come from the runner classifier's events; turn = facing away then back.
local W = {}
W.__index = W
local K = {low = 1.25, normal = 1.0, high = 0.75}

function W.new(opts)
  local o = {sensitivity = "normal", minVis = 0.2, holdMs = 500, graceMs = 180}
  for k, v in pairs(opts or {}) do o[k] = v end
  return setmetatable({o = o, move = nil, torsoHist = {}, shwHist = {}}, W)
end
function W:k() return K[self.o.sensitivity] or 1 end
local function P(lm, i) return lm[i + 1] end
local function vis(lm, i) local p = P(lm, i); return p and (p.visibility or 1) or 0 end
local function mid(a, b) return {x = (a.x + b.x) / 2, y = (a.y + b.y) / 2} end
local function d(a, b) return math.sqrt((a.x - b.x) ^ 2 + (a.y - b.y) ^ 2) end
local function pct(list, q) local s = {}; for i, e in ipairs(list) do s[i] = e.v end; table.sort(s); return s[math.floor(#s * q) + 1] end

-- body ruler: the standing torso (90th percentile over 3 s), so bending forward does not shrink it
function W:size(lm, t, base)
  local tor = d(mid(P(lm, 11), P(lm, 12)), mid(P(lm, 23), P(lm, 24)))
  self.torsoHist[#self.torsoHist + 1] = {t = t, v = tor}
  while #self.torsoHist > 0 and t - self.torsoHist[1].t > 3000 do table.remove(self.torsoHist, 1) end
  return math.max(0.02, pct(self.torsoHist, 0.9) or tor, (base and base.torso) and base.torso * 0.9 or 0)
end

function W:test(id, lm, S)
  local o, kk = self.o, self:k()
  local ok = function(i) return vis(lm, i) > o.minVis end
  local sh = mid(P(lm, 11), P(lm, 12))
  local wr = {}; for _, i in ipairs({15, 16}) do if ok(i) then wr[#wr + 1] = P(lm, i) end end
  local needHands = (o.sensitivity == "high") and 1 or 2
  local needTouch = (o.sensitivity == "low") and 2 or 1
  local function count(pred) local n = 0; for _, w in ipairs(wr) do if pred(w) then n = n + 1 end end; return n end
  local hc
  if ok(7) and ok(8) then hc = mid(P(lm, 7), P(lm, 8)) elseif ok(0) then hc = P(lm, 0) else hc = {x = sh.x, y = sh.y - 0.55 * S} end
  local head = {x = hc.x, y = hc.y - 0.08 * S}
  if id == "up" then return count(function(w) return w.y < sh.y - 0.7 * S * kk end) >= needHands
  elseif id == "down" then
    local n = 0; for _, i in ipairs({15, 16}) do if ok(i) and P(lm, i).y > sh.y + 0.55 * S * kk then n = n + 1 end end
    return n >= needHands
  elseif id == "head" then return count(function(w) return d(w, head) < 0.62 * S / kk and w.y < sh.y - 0.2 * S end) >= needTouch
  elseif id == "shoulders" then
    return count(function(w) return math.min(d(w, P(lm, 11)), d(w, P(lm, 12))) < 0.42 * S / kk
                                   and w.y > head.y + 0.3 * S and w.y < sh.y + 0.45 * S end) >= needTouch
  elseif id == "face" then   -- eyes, ears, mouth, nose: a hand at the face (added for the sing-along)
    local nz = ok(0) and P(lm, 0) or hc
    return count(function(w) return d(w, nz) < 0.45 * S / kk end) >= needTouch
  elseif id == "knees" or id == "toes" then
    local kn = {}; for _, i in ipairs({25, 26}) do if ok(i) then kn[#kn + 1] = P(lm, i) end end
    if #kn == 0 then return false end
    local kneeY = 0; for _, q in ipairs(kn) do kneeY = kneeY + q.y end; kneeY = kneeY / #kn
    local ids = (id == "knees") and {27, 28} or {27, 28, 29, 30, 31, 32}
    local an = {}; for _, i in ipairs(ids) do if ok(i) then an[#an + 1] = P(lm, i) end end
    local ankY = nil; if #an > 0 then ankY = 0; for _, q in ipairs(an) do ankY = ankY + q.y end; ankY = ankY / #an end
    if id == "knees" then
      local shin = ankY and math.max(0.25 * S, ankY - kneeY) or 0.7 * S
      return count(function(w)
        local dx = math.huge; for _, q in ipairs(kn) do dx = math.min(dx, math.abs(q.x - w.x)) end
        return w.y > kneeY - 0.45 * S / kk and w.y < kneeY + 0.4 * shin and dx < 0.6 * S / kk end) >= needTouch
    else
      ankY = ankY or kneeY + 0.7 * S
      return count(function(w) return w.y > kneeY + math.max(0.15 * S, 0.45 * (ankY - kneeY)) * kk end) >= needTouch
    end
  end
  return false
end

function W:start(move, t)
  self.move = move
  self.st = {t0 = t, holdStart = -1, lastTrue = -1e9, done = false, progress = 0, sawAway = 0, frontSince = -1, lostSince = -1, jumpHist = {}}
end

-- lm may be nil; events = runner classifier events this frame; cls = the runner classifier
function W:update(lm, t, events, cls)
  local m, st, o = self.move, self.st, self.o
  if not m or st.done then return st end
  local okBody = lm and vis(lm, 11) > o.minVis and vis(lm, 12) > o.minVis and vis(lm, 23) > o.minVis and vis(lm, 24) > o.minVis
  local function finish(why) st.done, st.progress, st.why = true, 1, why end
  if m.id == "jump" or m.id == "left" or m.id == "right" then
    for _, e in ipairs(events or {}) do
      if m.id == "jump" and e.type == "jump" then finish("jump") end
      if m.id == "left" and e.type == "lane" and e.lane == -1 then finish("lane -1") end
      if m.id == "right" and e.type == "lane" and e.lane == 1 then finish("lane +1") end
    end
    if not st.done and cls and cls.base and t - st.t0 > 900 and ((m.id == "left" and cls.zone == -1) or (m.id == "right" and cls.zone == 1)) then finish("already there") end
    if not st.done and m.id == "jump" and okBody and not (cls and cls.base) then   -- fallback before calibration
      local S = self:size(lm, t); local hy = (P(lm, 23).y + P(lm, 24).y) / 2
      st.jumpHist[#st.jumpHist + 1] = {t = t, y = hy}
      while #st.jumpHist > 0 and t - st.jumpHist[1].t > 400 do table.remove(st.jumpHist, 1) end
      local low = -math.huge; for _, q in ipairs(st.jumpHist) do low = math.max(low, q.y) end
      if #st.jumpHist > 3 and (low - hy) / S > 0.22 * self:k() then finish("fallback hop") end
    end
    st.progress = st.done and 1 or 0; return st
  end
  if m.id == "turn" then
    if not okBody then
      if st.lostSince < 0 then st.lostSince = t end
      if t - st.lostSince > 250 and t - st.lostSince < 4000 then st.sawAway = math.max(st.sawAway, 1) end
      return st
    end
    st.lostSince = -1
    local w = P(lm, 11).x - P(lm, 12).x                      -- + when facing the camera
    if w > 0 then
      self.shwHist[#self.shwHist + 1] = {t = t, v = w}
      while #self.shwHist > 0 and t - self.shwHist[1].t > 4000 do table.remove(self.shwHist, 1) end
    end
    local base = pct(self.shwHist, 0.8) or math.abs(w); if not base or base == 0 then base = 0.05 end
    local r = w / base
    if r < 0.3 / self:k() or vis(lm, 0) < 0.3 then st.sawAway = st.sawAway + 1; st.frontSince = -1
    elseif st.sawAway >= 2 and r > 0.6 then
      if st.frontSince < 0 then st.frontSince = t end
      if t - st.frontSince > 200 then finish("turned") end
    end
    st.progress = st.done and 1 or (st.sawAway >= 2 and 0.5 or 0); return st
  end
  -- hold moves
  if not okBody then
    if t - st.lastTrue > o.graceMs then st.holdStart, st.progress = -1, 0 end
    return st
  end
  local S = self:size(lm, t, cls and cls.base)
  if self:test(m.id, lm, S) then
    if st.holdStart < 0 then st.holdStart = t end; st.lastTrue = t
  elseif t - st.lastTrue > o.graceMs then st.holdStart = -1 end
  st.progress = (st.holdStart < 0) and 0 or math.min(1, (t - st.holdStart) / o.holdMs)
  if st.progress >= 1 then finish("held") end
  return st
end

return W
