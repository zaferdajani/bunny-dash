-- Shared stage for the movement modes (sing-along, dance, exercise, family): background, teacher + puppets,
-- star counters, the "step into the picture" hint and the players' body tracking.
local U = require("ui")
local I = require("i18n")
local Fig = require("figures")
local Players = require("players")
local Art = require("art")
local St = {}
local lg = love.graphics

function St.players(n)
  local aspect = (App.net.w and App.net.h and App.net.h > 0) and (App.net.w / App.net.h) or 16 / 9
  return Players.new({players = n, sensitivity = App.set.sens, aspect = aspect})
end

-- route network frames: returns per-player event lists for every frame (callback per frame)
function St.feed(players, frames, onFrame)
  for _, fr in ipairs(frames) do
    local evs = players:frame(fr)
    if onFrame then onFrame(fr, evs) end
  end
end

function St.background(theme)
  local W, H = lg.getDimensions()
  Art.background(theme or "meadow", W, H)
end

-- puppet for player i at a fixed spot (solo layouts). Falls back to an idle pose when not seen.
function St.puppet(players, i, kind, cx, cy, u, opt)
  local pl = players.p[i]
  local Rig = require("rig")
  local pose = pl.pose and pl.lm and pl.pose or nil
  if not pose then
    Fig.character(kind, "idle", cx, cy, u, {id = "p" .. i})
    return false
  end
  opt = opt or {}
  opt.sx = pose.sx; opt.id = "p" .. i
  opt.ox = math.max(-2.2, math.min(2.2, pose.ox * 1.2))         -- side steps, exaggerated a little to read on screen
  opt.oy = math.max(-1.2, math.min(0.6, pose.oy * 1.6))         -- small hops read as a real bounce
  Fig.character(kind, pose.pose, cx, cy, u, opt)
  return true
end

-- puppet at the player's REAL place in the picture (family modes: hands meet on screen when they meet for real)
function St.puppetInPlace(players, i, kind, rect, opt)
  local pl = players.p[i]
  if not (pl.pose and pl.lm) then return nil end
  local hx, hy = pl.pose.hip[1], pl.pose.hip[2]
  local cx = rect.x + (1 - hx) * rect.w                          -- mirror
  local cy = rect.y + hy * rect.h
  local u = pl.pose.torso * rect.h
  opt = opt or {}; opt.sx = pl.pose.sx; opt.id = "fam" .. i
  Fig.character(kind, pl.pose.pose, cx, cy, u, opt)
  return cx, cy, u
end

function St.stars(n, x, y, s, col)
  U.rrect(x, y, 150 * s, 60 * s, 30 * s, U.C.panel, true)
  U.star(x + 34 * s, y + 30 * s, 22 * s, col)
  U.text(tostring(n), x + 100 * s, y + 30 * s, 36 * s, U.C.ink)
end

function St.title(txt, s)
  local W = lg.getWidth()
  U.outlined(txt, W / 2, 48 * s, 52 * s, U.C.purple, U.C.white)
end

function St.hint(players, n, s)
  local W, H = lg.getDimensions()
  if App.net:secondsSinceFrame() > 1.5 then
    U.outlined(I.t("loading"), W / 2, H * 0.92, 30 * s, U.C.pink, U.C.white); return true
  end
  for i = 1, n do
    if not players:seen(i) then
      U.outlined(I.t(n == 2 and "bothIn" or "seeYou"), W / 2, H * 0.92, 34 * s, U.C.pink, U.C.white); return true
    end
  end
  return false
end

return St
