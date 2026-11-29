-- Pre-rendered voice clips (warm-up lines + runner cues) and background-music ducking.
-- Clips: assets/voice/{en,ar}/<key>.ogg (Bunny's 24 warm-up lines), assets/cues/{en,ar}/<key>.ogg (runner cues).
local I = require("i18n")
local V = {cache = {}, enabled = true, cues = true, queue = {}, current = nil, lastSay = -1e9}

local sd = {}
local function soundData(path)
  if sd[path] == nil then sd[path] = love.filesystem.getInfo(path) and love.sound.newSoundData(path) or false end
  return sd[path] or nil
end
local srcPath = setmetatable({}, {__mode = "k"})

local function load(path)
  if V.cache[path] == nil then
    V.cache[path] = love.filesystem.getInfo(path) and love.audio.newSource(path, "static") or false
    if V.cache[path] then srcPath[V.cache[path]] = path end
  end
  return V.cache[path] or nil
end

function V.clip(kind, key, lang)
  lang = lang or I.lang
  local dir = (kind == "cue") and "assets/cues/" or "assets/voice/"
  return load(dir .. lang .. "/" .. key .. ".ogg") or load(dir .. "en/" .. key .. ".ogg")
end

function V.stop()
  if V.current then V.current:stop() end
  V.current, V.queue = nil, {}
end

-- play now (interrupting); returns the clip length in seconds (0 when silent)
function V.say(kind, key, lang)
  if not V.enabled then return 0 end
  local s = V.clip(kind, key, lang); if not s then return 0 end
  V.stop()
  V.current = s; s:seek(0); s:play()
  return s:getDuration()
end

-- runner cue: at most one every 0.9 s (like the web), unless forced
function V.cue(key, force)
  if not V.cues then return end
  local now = love.timer.getTime()
  if not force and now - V.lastSay < 0.9 then return end
  V.lastSay = now
  V.say("cue", key)
end

-- spell a finished word: "M. I. N. U. minu!" (English voice in both languages, as in the web game)
function V.spell(word)
  if not V.enabled or not V.cues then return end
  V.stop()
  for i = 1, #word do V.queue[#V.queue + 1] = V.clip("cue", "letter_" .. word:sub(i, i), "en") end
  V.queue[#V.queue + 1] = V.clip("cue", "word_" .. word, "en")
end

-- loudness of what is being said right now (0..1), for the characters' lip sync
function V.level()
  local s = V.current
  if not s or not s:isPlaying() then return 0 end
  local d = soundData(srcPath[s] or ""); if not d then return 0.1 end
  local rate, ch = d:getSampleRate(), d:getChannelCount()
  local i0 = math.floor(s:tell() * rate)
  local n, sum = 0, 0
  for i = i0, math.min(d:getSampleCount() - 1, i0 + math.floor(rate / 30)) do
    local v = d:getSample(i * ch); sum = sum + v * v; n = n + 1
  end
  return n > 0 and math.sqrt(sum / n) or 0
end

function V.speaking() return V.current ~= nil and V.current:isPlaying() end

function V.update()
  if (not V.current or not V.current:isPlaying()) and #V.queue > 0 then
    local s = table.remove(V.queue, 1)
    if s then V.current = s; s:seek(0); s:play() end
  end
end

return V
