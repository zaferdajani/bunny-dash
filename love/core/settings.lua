-- Grown-ups corner settings (§3.6), persisted in the LÖVE save folder (never uploaded).
local json = require("json")
local S = {}
local FILE = "settings.json"

S.DEFAULTS = {speed = "slow", sens = "normal", mJump = true, mDuck = true, mSide = true,
  assist = true, voice = true, music = true, sound = true, pip = true, skel = true, flip = false,
  cam = "wide", lang = "en", hop = nil, puppet1 = "me", puppet2 = "bear"}

function S.load()
  local s = {}
  for k, v in pairs(S.DEFAULTS) do s[k] = v end
  if love.filesystem.getInfo(FILE) then
    local ok, t = pcall(json.decode, love.filesystem.read(FILE))
    if ok and type(t) == "table" then for k, v in pairs(t) do if S.DEFAULTS[k] ~= nil or k == "hop" then s[k] = v end end end
  end
  if s.sens == "mid" then s.sens = "normal" end            -- the web remote's bug: only low/normal/high exist
  return s
end

function S.save(s)
  local t = {}
  for k in pairs(S.DEFAULTS) do t[k] = s[k] end
  t.hop = s.hop
  love.filesystem.write(FILE, json.encode(t))
end

return S
