-- Procedural sound effects and the runner music loop, rendered once into SoundData (§3.7, §5.4).
-- Each effect mirrors the web game's oscillator recipe (frequency, slide, waveform, length, volume).
local A = {}
local SR = 44100
local rnd = love and love.math and love.math.random or math.random

local function wave(kind, ph)
  if kind == "sine" then return math.sin(ph)
  elseif kind == "triangle" then return (2 / math.pi) * math.asin(math.sin(ph))
  elseif kind == "square" then return (math.sin(ph) >= 0) and 0.6 or -0.6 end
  return math.sin(ph)
end

-- add one note to buf (a Lua array of floats) at time t; exp attack 15 ms, exp decay to dur, optional slide
function A.note(buf, len, freq, t, dur, kind, vol, slideTo)
  local i0, n = math.floor(t * SR), math.floor(dur * SR)
  local ph = 0
  for i = 0, n - 1 do
    local u = i / SR
    local f = slideTo and freq * (slideTo / freq) ^ (u / dur) or freq
    ph = ph + 2 * math.pi * f / SR
    local env
    if u < 0.015 then env = 0.0001 * (vol / 0.0001) ^ (u / 0.015)
    else env = vol * (0.0001 / vol) ^ ((u - 0.015) / math.max(1e-3, dur - 0.015)) end
    local k = (i0 + i) % len + 1                           -- wraps: loop tails never click
    buf[k] = buf[k] + wave(kind, ph) * env
  end
end

function A.noise(buf, len, t, dur, vol, hp)
  local i0, n = math.floor(t * SR), math.floor(dur * SR)
  local prev, prevOut = 0, 0
  local a = hp and (1 / (1 + 2 * math.pi * hp / SR)) or nil
  for i = 0, n - 1 do
    local x = (rnd() * 2 - 1) * (1 - i / n)
    local y = x
    if a then y = a * (prevOut + x - prev); prev, prevOut = x, y end
    local k = (i0 + i) % len + 1
    buf[k] = buf[k] + y * vol
  end
end

local function toSource(buf, gain, looping)
  local sd = love.sound.newSoundData(#buf, SR, 16, 1)
  for i = 1, #buf do local v = buf[i] * gain; if v > 1 then v = 1 elseif v < -1 then v = -1 end; sd:setSample(i - 1, v) end
  local s = love.audio.newSource(sd, "static")
  if looping then s:setLooping(true) end
  return s
end

local function render(sec, fn)
  local len = math.floor(sec * SR); local buf = {}
  for i = 1, len do buf[i] = 0 end
  fn(buf, len)
  return buf
end

A.VOL = {jump = 0.5, dash = 0.35, duck = 0.5, star = 0.45, fruit = 0.6, letter = 0.5, great = 0.55, bump = 0.6, party = 0.45, tick = 0.6, boop = 0.5, chime = 0.5}
local RECIPES = {
  jump = {0.45, function(b, n) A.note(b, n, 380, 0, .25, "sine", .7, 900); A.note(b, n, 760, .05, .18, "triangle", .25, 1500) end},
  dash = {0.3, function(b, n) A.noise(b, n, 0, .22, .5, 600); A.note(b, n, 500, 0, .12, "triangle", .2, 800) end},
  duck = {0.3, function(b, n) A.note(b, n, 700, 0, .2, "sine", .5, 300) end},
  star = {0.35, function(b, n) A.note(b, n, 1046, 0, .12, "triangle", .45); A.note(b, n, 1568, .07, .2, "triangle", .4) end},
  fruit = {0.3, function(b, n) A.note(b, n, 660, 0, .1, "square", .15); A.note(b, n, 990, .08, .16, "triangle", .4) end},
  letter = {0.4, function(b, n) for i, f in ipairs({784, 988, 1175}) do A.note(b, n, f, (i - 1) * .07, .2, "triangle", .4) end end},
  great = {0.4, function(b, n) A.note(b, n, 880, 0, .12, "triangle", .3); A.note(b, n, 1320, .1, .2, "triangle", .3) end},
  bump = {0.5, function(b, n) A.note(b, n, 300, 0, .35, "sine", .7, 120); A.note(b, n, 150, .05, .3, "triangle", .3, 90) end},
  party = {0.8, function(b, n) for i, f in ipairs({523, 659, 784, 1046, 1318}) do A.note(b, n, f, (i - 1) * .1, .3, "triangle", .45) end end},
  tick = {0.15, function(b, n) A.note(b, n, 660, 0, .1, "sine", .4) end},
  boop = {0.5, function(b, n) A.note(b, n, 520, 0, .18, "sine", .45); A.note(b, n, 392, .2, .25, "sine", .45) end},   -- soft two-note "try again"
  chime = {0.6, function(b, n) for i, f in ipairs({1046, 1318, 1568}) do A.note(b, n, f, (i - 1) * .08, .3, "triangle", .4) end end},
}

-- runner music: 8 bars of 8th notes at 120 bpm (0.25 s), triangle melody + sine octave, sine bass, hi-passed shaker
A.MEL = {{72,0,76,79, 76,0,72,74},{76,0,79,81, 79,76,74,0},{72,0,76,79, 84,0,81,79},{77,76,74,72, 74,0,72,0},
  {72,74,76,0, 79,0,76,0},{81,79,76,79, 81,0,84,0},{79,0,76,74, 72,0,74,76},{74,72,71,74, 72,0,0,0}}
A.BASS = {48, 53, 55, 48, 45, 53, 55, 48}
local function mf(m) return 440 * 2 ^ ((m - 69) / 12) end

function A.renderMusic(buf, len)
  for step = 0, 63 do
    local bar, i, t = math.floor(step / 8) + 1, step % 8, step * 0.25
    local m = A.MEL[bar][i + 1]
    if m ~= 0 then A.note(buf, len, mf(m), t, .22, "triangle", .35); A.note(buf, len, mf(m + 12), t, .12, "sine", .08) end
    if i % 4 == 0 then A.note(buf, len, mf(A.BASS[bar]), t, .45, "sine", .55) end
    if i % 4 == 2 then A.note(buf, len, mf(A.BASS[bar] + 7), t, .3, "sine", .3) end
    if i % 2 == 1 then A.noise(buf, len, t, .04, .12, 6000) end
  end
end

function A.load()
  A.src = {}
  for k, r in pairs(RECIPES) do
    -- a recorded open-licence sound (assets/sfx/<name>.ogg) wins over the synthesised one
    local path = "assets/sfx/" .. k .. ".ogg"
    if love.filesystem.getInfo(path) then A.src[k] = love.audio.newSource(path, "static"); A.src[k]:setVolume(A.VOL[k] or 0.6)
    else A.src[k] = toSource(render(r[1], r[2]), 0.55 * 0.5, false) end
  end
  A.music = toSource(render(16, A.renderMusic), 0.22 * 0.5 * 1.6, true)    -- music bus 0.22, master 0.5
end

-- a sweet music-box note (triangle + soft octave), cached per pitch, for the sing-along melody
A.bells = {}
function A.bell(midi, vol)
  if not A.enabled then return end
  if not A.bells[midi] then
    local f = 440 * 2 ^ ((midi - 69) / 12)
    A.bells[midi] = toSource(render(0.7, function(b, n) A.note(b, n, f, 0, .6, "triangle", .5); A.note(b, n, f * 2, 0, .3, "sine", .15) end), 0.4, false)
  end
  local s = A.bells[midi]:clone(); s:setVolume(vol or 1); s:play()
end
-- soft drum kit: kick, clap, shaker
A.drums = {}
function A.drum(kind)
  if not A.enabled then return end
  if not A.drums[kind] then
    local fn
    if kind == "kick" then fn = function(b, n) A.note(b, n, 120, 0, .18, "sine", .9, 45) end
    elseif kind == "clap" then fn = function(b, n) A.noise(b, n, 0, .12, .5, 1200) end
    else fn = function(b, n) A.noise(b, n, 0, .05, .25, 6000) end end
    A.drums[kind] = toSource(render(0.25, fn), 0.4, false)
  end
  A.drums[kind]:clone():play()
end

-- real applause (CC0 "Well Done" by qubodup)
function A.clap()
  if not A.enabled then return end
  A.clapSrc = A.clapSrc or love.audio.newSource("assets/music/clap.ogg", "static")
  A.clapSrc:clone():play()
end

A.enabled, A.musicOn = true, true
function A.play(k)
  if not A.enabled or not A.src or not A.src[k] then return end
  local s = A.src[k]:clone(); s:play()
end
-- background music: one track per mode (assets/music/<name>.ogg, looping); "synth" = the web game's loop
A.tracks = {}
function A.track(name)
  if name == "synth" then return A.music end
  if A.tracks[name] == nil then
    local path = "assets/music/" .. name .. ".ogg"
    A.tracks[name] = love.filesystem.getInfo(path) and love.audio.newSource(path, "stream") or false
    if A.tracks[name] then A.tracks[name]:setLooping(true) end
  end
  return A.tracks[name] or A.music
end
A.VOLUME = {menu = 0.35, run = 0.35, dance = 0.45, exercise = 0.4, family = 0.4, lullaby = 0.45, synth = 1}
function A.startMusic(name)
  name = name or A.current or "run"
  if A.current ~= name then A.stopMusic() end
  A.current = name
  local s = A.track(name)
  if s and A.enabled and A.musicOn and not s:isPlaying() then s:setVolume(A.VOLUME[name] or 0.4); s:play() end
end
function A.duck(on)                       -- quieter while a voice is speaking
  local s = A.current and A.track(A.current)
  if s then s:setVolume((A.VOLUME[A.current] or 0.4) * (on and 0.35 or 1)) end
end
function A.stopMusic()
  if A.music then A.music:stop() end
  for _, s in pairs(A.tracks) do if s then s:stop() end end
end

return A
