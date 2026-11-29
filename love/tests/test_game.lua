-- Runner rules checked against the §3.3 numbers, with plain LuaJIT (no LÖVE).
package.path = "systems/?.lua;" .. package.path
local Game = require("game")
local seed = 1
local function rng() seed = (seed * 16807) % 2147483647; return seed / 2147483647 end
local function settings(o)
  local s = {speed = "slow", mJump = true, mDuck = true, mSide = true, assist = true}
  for k, v in pairs(o or {}) do s[k] = v end
  return s
end
local function step(G, secs, onFrame) local dt = 1 / 60; for _ = 1, math.floor(secs * 60) do if onFrame then onFrame(G) end; Game.update(G, dt) end end

-- 1. speed ramps to 6.5 u/s on slow, first obstacle after 2.2 s, then every 4.6 s / boost
local G = Game.new(settings(), rng); G.mode = "play"
step(G, 2.25)
local obs = 0; for _, o in ipairs(G.objs) do if o.kind == "obs" then obs = obs + 1 end end
assert(obs == 1, "first obstacle at 2.2 s")
assert(math.abs(G.spawnT - 4.6) < 0.1, "gap 4.6 s on slow")
step(G, 3); assert(math.abs(G.speed - 6.5) < 0.05, "slow speed 6.5, got " .. G.speed)

-- 2. no game over: an idle bunny bumps, slows to 55 % for 1.4 s, nothing else
G = Game.new(settings({mJump = true, mDuck = false, mSide = false}), rng); G.mode = "play"
step(G, 30)
assert(G.bumps >= 3 and G.mode == "play", "bumps but keeps playing")

-- 3. assist: jumping inside the cue window clears the log and floats
G = Game.new(settings({mDuck = false, mSide = false}), rng); G.mode = "play"
local jumped = 0
step(G, 40, function(g) if g.cue == "JUMP" and not g.air then Game.doJump(g); jumped = jumped + 1 end end)
assert(G.bumps == 0 and G.cleared >= 7, "assisted jumps clear every log (cleared " .. G.cleared .. ", bumps " .. G.bumps .. ")")

-- 4. without assist, a jump timed at arrival still clears (bunny y > 0.55)
G = Game.new(settings({mDuck = false, mSide = false, assist = false}), rng); G.mode = "play"
step(G, 40, function(g)
  for _, o in ipairs(g.objs) do if o.kind == "obs" and not o.done and o.z > -3.0 then Game.doJump(g) end end end)
assert(G.bumps == 0 and G.cleared >= 7, "timed jumps clear")

-- 5. block: cue points to the nearest free lane; following it clears
G = Game.new(settings({mJump = false, mDuck = false, speed = "normal"}), rng); G.mode = "play"
step(G, 40, function(g) if g.cue == "LEFT" then Game.setLane(g, g.lane - 1) elseif g.cue == "RIGHT" then Game.setLane(g, g.lane + 1) end end)
assert(G.bumps == 0 and G.cleared >= 8, "following lane cues clears blocks (" .. G.cleared .. "/" .. G.bumps .. ")")

-- 6. duck (touch lasts 0.9 s) with assist hold
G = Game.new(settings({mJump = false, mSide = false}), rng); G.mode = "play"
step(G, 40, function(g) if g.cue == "DUCK" then Game.doDuck(g, true) end end)
assert(G.bumps == 0 and G.cleared >= 7, "ducks clear")

-- 7. letters spell the word; completion advances to the next word after 1.8 s
G = Game.new(settings(), rng); G.mode = "play"
local got = 0
for i = 1, 4 do
  local o = Game.spawnItem(G, "letter", 0, -0.3); Game.update(G, 1 / 60)
  if o.done then got = got + 1 end
end
assert(got == 4 and G.letter == 4, "collected M I N U (got " .. got .. ")")
local sawWord = false; for _, e in ipairs(G.events) do if e[1] == "word" and e[2] == "MINU" then sawWord = true end end
assert(sawWord, "word event")
step(G, 2); assert(Game.word(G) == "CAT" and G.letter == 0, "next word")
assert(G.stars == 12, "letter = +3 stars")

-- 8. shuffle bag balance: each type exactly twice per 6
G = Game.new(settings(), rng)
local c = {jump = 0, duck = 0, block = 0}
for _ = 1, 60 do local t = Game.nextType(G); c[t] = c[t] + 1 end
assert(c.jump == 20 and c.duck == 20 and c.block == 20, "balanced bag")

-- 9. sides off: centre lane locked
G = Game.new(settings({mSide = false}), rng); G.mode = "play"; Game.setLane(G, 1); assert(G.lane == 0)

-- 10. boost capped at 1.25
G = Game.new(settings({mDuck = false, mSide = false}), rng); G.mode = "play"
step(G, 200, function(g) if g.cue == "JUMP" and not g.air then Game.doJump(g) end end)
assert(G.boost <= 1.25 + 1e-9 and G.boost > 1.2, "boost cap " .. G.boost)
print("GAME OK")
