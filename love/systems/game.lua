-- Bunny Dash runner rules, engine-neutral (§3.3 of the handover; ported from the web game's update()).
-- Pure Lua: no love.* calls. The renderer reads G; sound/voice/fx are reported through G.events
-- (a list the caller drains every frame) so this module stays testable with plain LuaJIT.
local M = {}

M.LANE, M.SPAWN_Z = 2.2, -72
M.SPEEDS = {slow = 6.5, normal = 9, fast = 12}
M.GAP    = {slow = 4.6, normal = 3.5, fast = 2.7}
M.CUE_T  = {slow = 3.2, normal = 2.6, fast = 2.1}
M.WORDS  = {"MINU", "CAT", "SUN", "JUMP", "STAR", "BUNNY", "DOG", "RUN", "HOP", "MOON", "TREE", "FROG"}

local function lerp(a, b, t) return a + (b - a) * t end
local function clamp(v, a, b) return math.max(a, math.min(b, v)) end

function M.new(settings, rng)
  local G = {set = settings, rng = rng or math.random, mode = "setup", input = "touch", events = {}, word = 0}
  M.reset(G)
  return G
end

function M.reset(G)
  G.t, G.dist, G.speed, G.boost, G.slowUntil = 0, 0, 0, 1, 0
  G.lane, G.x, G.y, G.vy, G.air, G.float = 0, 0, 0, 0, false, nil
  G.duckBody, G.duckUntil, G.duckHold, G.wobble, G.tilt, G.run = false, 0, nil, 0, 0, 0
  G.stars, G.cleared, G.bumps, G.bumpTypes = 0, 0, 0, {}
  G.moves = {jump = 0, duck = 0, left = 0, right = 0}
  G.letter, G.objs, G.spawnT, G.itemT, G.bag, G.cue = 0, {}, 2.2, 1.0, {}, nil
  G.variant, G.nextWordAt = 0, nil
end

local function emit(G, kind, a, b) G.events[#G.events + 1] = {kind, a, b} end
function M.word(G) return M.WORDS[(G.word % #M.WORDS) + 1] end

function M.speedNow(G)
  return M.SPEEDS[G.set.speed] * G.boost * (G.t < G.slowUntil and 0.55 or 1)
end

local function enabledTypes(G)
  local t = {}
  if G.set.mJump then t[#t + 1] = "jump" end
  if G.set.mDuck then t[#t + 1] = "duck" end
  if G.set.mSide then t[#t + 1] = "block" end
  if #t == 0 then t = {"jump"} end
  return t
end

-- shuffle bag: every enabled type twice, so types stay balanced (no long streaks)
function M.nextType(G)
  if #G.bag == 0 then
    local e = enabledTypes(G)
    for _, v in ipairs(e) do G.bag[#G.bag + 1] = v; G.bag[#G.bag + 1] = v end
    for i = #G.bag, 2, -1 do local j = math.floor(G.rng() * i) + 1; G.bag[i], G.bag[j] = G.bag[j], G.bag[i] end
  end
  return table.remove(G.bag)
end

function M.spawnObstacle(G, typ, z)
  G.variant = G.variant + 1
  local lanes = {-1, 0, 1}
  if typ == "block" then
    lanes = {G.lane}
    if G.set.speed ~= "slow" and G.rng() < 0.35 then
      lanes[2] = (G.lane == 0) and ((G.rng() < 0.5) and -1 or 1) or 0
    end
  end
  local o = {kind = "obs", type = typ, lanes = lanes, z = z or M.SPAWN_Z, done = false, cleared = false, variant = G.variant}
  G.objs[#G.objs + 1] = o
  return o
end

function M.spawnItem(G, item, lane, z, y)
  local o = {kind = "item", item = item, lane = lane, z = z or M.SPAWN_Z, y = y or 1.0, done = false, variant = math.floor(G.rng() * 3)}
  if item == "letter" then o.letter = M.word(G):sub(G.letter + 1, G.letter + 1); o.y = 1.3 end
  G.objs[#G.objs + 1] = o
  return o
end

function M.spawnItemsBetween(G)
  local r = G.rng()
  local lane = G.set.mSide and ({-1, 0, 1})[math.floor(G.rng() * 3) + 1] or 0
  local pending = false
  for _, o in ipairs(G.objs) do if o.kind == "item" and o.item == "letter" and not o.done then pending = true end end
  if r < 0.45 and not pending then M.spawnItem(G, "letter", lane)
  elseif r < 0.7 then M.spawnItem(G, "fruit", lane)
  else for i = 0, 3 do M.spawnItem(G, "star", lane, M.SPAWN_Z - i * 2.2) end end
end

local function hasLane(lanes, l) for _, v in ipairs(lanes) do if v == l then return true end end return false end

local function pendingObs(G, typ)
  local sp, win = M.speedNow(G), M.CUE_T[G.set.speed] + 0.4
  for _, o in ipairs(G.objs) do
    if o.kind == "obs" and not o.done and o.type == typ and -o.z / sp < win and o.z < 0.5 then return o end
  end
end

function M.playing(G) return G.mode == "play" and not G.parentOpen end

-- ---- moves (from touch, keyboard or the body classifier) ----
function M.doJump(G)
  if not M.playing(G) or G.air then return false end
  G.air, G.vy = true, 9.2; G.moves.jump = G.moves.jump + 1; emit(G, "sfx", "jump")
  local o = pendingObs(G, "jump"); if o and G.set.assist then o.cleared = true; G.float = o end
  G.duckHold, G.duckUntil = nil, 0
  return true
end

function M.doDuck(G, on)
  if not M.playing(G) then return end
  if on then
    if G.input == "touch" then G.duckUntil = G.t + 0.9 end
    if G.input == "body" then G.duckBody = true end
    G.moves.duck = G.moves.duck + 1; emit(G, "sfx", "duck")
    local o = pendingObs(G, "duck"); if o and G.set.assist then o.cleared = true; G.duckHold = o end
  else G.duckBody = false end
end

function M.setLane(G, l)
  if not M.playing(G) then return end
  if not G.set.mSide then l = 0 end
  l = clamp(l, -1, 1); if l == G.lane then return end
  local k = (l < G.lane) and "left" or "right"
  G.moves[k] = G.moves[k] + 1; G.lane = l; emit(G, "sfx", "dash")
end

function M.isDucking(G) return G.duckBody or G.t < G.duckUntil or G.duckHold ~= nil end

-- ---- resolution ----
local function resolveObstacle(G, o)
  o.done = true
  local cur = math.floor(G.x / M.LANE + 0.5)
  local ok
  if o.type == "jump" then ok = o.cleared or G.y > 0.55
  elseif o.type == "duck" then ok = o.cleared or M.isDucking(G)
  else ok = not hasLane(o.lanes, cur) end
  if ok then
    G.cleared = G.cleared + 1; G.boost = math.min(1.25, G.boost + 0.015); emit(G, "sfx", "great")
    if G.cleared % 3 == 0 then emit(G, "banner", "great"); emit(G, "say", "great") end
    emit(G, "burst", "clear")
  else
    G.bumps = G.bumps + 1; G.bumpTypes = G.bumpTypes or {}; G.bumpTypes[o.type] = (G.bumpTypes[o.type] or 0) + 1; G.wobble = 1; G.slowUntil = G.t + 1.4
    emit(G, "sfx", "bump"); emit(G, "banner", "oops")
    o.squish = 1
  end
  return ok
end

local function collect(G, o)
  o.done, o.pop = true, 1
  if o.item == "star" then G.stars = G.stars + 1; emit(G, "sfx", "star"); emit(G, "burst", "star", o)
  elseif o.item == "fruit" then G.stars = G.stars + 2; emit(G, "sfx", "fruit"); emit(G, "burst", "fruit", o)
  else
    G.stars = G.stars + 3; emit(G, "sfx", "letter"); emit(G, "burst", "letter", o)
    local w = M.word(G)
    if o.letter == w:sub(G.letter + 1, G.letter + 1) then
      G.letter = G.letter + 1
      if G.letter >= #w then                               -- word complete!
        emit(G, "word", w); emit(G, "sfx", "party")
        G.nextWordAt = G.t + 1.8
      end
    end
  end
  emit(G, "collect")
end

function M.update(G, dt)
  if G.freeze then return end
  local playing = M.playing(G)
  local sp = playing and M.speedNow(G) or ((G.mode == "setup") and 3 or 0)
  G.speed = lerp(G.speed, sp, math.min(1, dt * 3))
  local dz = G.speed * dt
  G.t, G.dist = G.t + dt, G.dist + dz
  if G.nextWordAt and G.t >= G.nextWordAt then G.word, G.letter, G.nextWordAt = G.word + 1, 0, nil end

  if playing then
    G.spawnT, G.itemT = G.spawnT - dt, G.itemT - dt
    if G.spawnT <= 0 then
      M.spawnObstacle(G, M.nextType(G))
      G.spawnT = M.GAP[G.set.speed] / G.boost; G.itemT = G.spawnT / 2
    end
    if G.itemT <= 0 then M.spawnItemsBetween(G); G.itemT = 99 end
  end

  for _, o in ipairs(G.objs) do
    o.z = o.z + dz
    if o.kind == "obs" then
      if not o.done and o.z >= -0.2 then resolveObstacle(G, o) end
      if o.squish then o.squish = math.max(0, o.squish - dt * 3) end
    else
      o.bob = math.sin(G.t * 3 + o.z) * 0.12
      if not o.done and math.abs(o.z) < 0.8 and math.abs(G.x - o.lane * M.LANE) < 1.1 and math.abs((G.y + 0.9) - (o.y + o.bob)) < 1.4 then collect(G, o) end
      if o.pop then o.pop = math.max(0, o.pop - dt * 4) end
    end
  end
  local keep = {}
  for _, o in ipairs(G.objs) do if o.z <= 10 then keep[#keep + 1] = o end end
  G.objs = keep

  -- cue: nearest pending obstacle inside the warning window
  local cue = nil
  if playing then
    local near = nil
    for _, o in ipairs(G.objs) do if o.kind == "obs" and not o.done and (not near or o.z > near.z) then near = o end end
    if near and -near.z / math.max(sp, 0.1) < M.CUE_T[G.set.speed] then
      if near.type == "jump" then cue = (not near.cleared) and "JUMP" or nil
      elseif near.type == "duck" then cue = (not near.cleared) and "DUCK" or nil
      elseif hasLane(near.lanes, G.lane) then
        local best = nil
        for _, l in ipairs({-1, 0, 1}) do
          if not hasLane(near.lanes, l) and (not best or math.abs(l - G.lane) < math.abs(best - G.lane)) then best = l end
        end
        if best then cue = (best < G.lane) and "LEFT" or "RIGHT" end
      end
      if cue and near.cuedAs ~= cue then near.cuedAs = cue; emit(G, "say", cue) end
    end
  end
  G.cue = cue

  -- bunny physics
  if G.air then
    G.vy = G.vy - 24 * dt; G.y = G.y + G.vy * dt
    if G.float and G.vy <= 0 then                         -- magic float: hover until the log has passed
      G.vy = 0; G.y = lerp(G.y, 1.75 + math.sin(G.t * 8) * 0.08, math.min(1, dt * 6))
      if G.float.z > 1.2 or G.float.squish then G.float = nil end
    end
    if G.y <= 0 then G.y, G.vy, G.air, G.float = 0, 0, false, nil end
  end
  if G.duckHold and G.duckHold.z > 1.2 then G.duckHold = nil end
  local tx, prevX = G.lane * M.LANE, G.x
  G.x = lerp(G.x, tx, math.min(1, dt * 9))
  G.tilt = lerp(G.tilt, clamp((G.x - prevX) / math.max(dt, 0.001) * -0.06, -0.4, 0.4), math.min(1, dt * 10))
  G.wobble = math.max(0, G.wobble - dt * 1.2)
  G.run = G.run + dt * (2 + G.speed * 1.1)
end

return M
