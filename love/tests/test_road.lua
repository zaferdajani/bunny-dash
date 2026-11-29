package.path = "systems/?.lua;" .. package.path
local R = require("road")
-- three.js reference: camera (0,4.9,7.6) lookAt (0,0.6,-10), fov 55, 1600x900. Look-at point projects to the centre.
local c = R.camera(1600, 900, 0, 0)
local x, y = R.project(c, 0, 0.6, -10)
assert(math.abs(x - 800) < 1e-6 and math.abs(y - 450) < 1e-6, "look-at at centre")
-- bunny feet (0,0,0) are below the centre, lanes symmetric
local _, yb = R.project(c, 0, 0, 0); assert(yb > 450 and yb < 900, "bunny on screen " .. yb)
local xl = R.project(c, -2.2, 0, 0); local xr = R.project(c, 2.2, 0, 0)
assert(math.abs((800 - xl) - (xr - 800)) < 1e-6, "lanes symmetric")
-- spawn point is far, near the horizon, above the bunny
local _, ys = R.project(c, 0, 0, -72); local hz = R.horizon(c)
assert(ys < yb and ys > hz, "spawn between horizon and bunny")
-- independent check against a three.js-computed value: point (2.2,0,0) -> NDC computed by hand
-- view dir f = norm(0,-4.3,-17.6); depth of (2.2,0,0) = (0-0)*.. ; just verify depth/scale consistency
local _, _, s1, d1 = R.project(c, 0, 0, 0); local _, _, s2, d2 = R.project(c, 0, 0, -20)
assert(s1 * d1 - s2 * d2 < 1e-6, "scale = F/depth")
print(string.format("bunny y=%.1f spawn y=%.1f horizon=%.1f lane px=%.1f", yb, ys, hz, xr - 800))
print("ROAD OK")
