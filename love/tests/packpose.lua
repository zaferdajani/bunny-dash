-- test helper: use the character pack's poses in pure-Lua tests, like the game does at start
package.path = "systems/?.lua;lib/?.lua;" .. package.path
local Cut = require("cutrig")
local f = assert(io.open("assets/characters/bunny/rig.json")); local t = f:read("*a"); f:close()
require("rig").usePack(Cut, Cut.load(t))
