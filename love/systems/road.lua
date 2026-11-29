-- Pseudo-3D projection that matches the web game's three.js camera exactly (§3.3):
-- perspective, vertical FOV 55° (62° when aspect < 1.5), camera at (camX, 4.9, 7.6) looking at (lookX, 0.6, -10).
-- World: x across (lanes at -2.2, 0, 2.2), y up, z toward the camera.
local R = {}
local CAM_Y, CAM_Z, LOOK_Y, LOOK_Z = 4.9, 7.6, 0.6, -10

local function norm(x, y, z) local l = math.sqrt(x * x + y * y + z * z); return x / l, y / l, z / l end
local function cross(ax, ay, az, bx, by, bz) return ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx end

function R.camera(W, H, camX, lookX)
  local c = {W = W, H = H, px = camX or 0, py = CAM_Y, pz = CAM_Z}
  local fov = math.rad((W / H < 1.5) and 62 or 55)
  c.F = (H / 2) / math.tan(fov / 2)
  c.fx, c.fy, c.fz = norm((lookX or 0) - c.px, LOOK_Y - CAM_Y, LOOK_Z - CAM_Z)
  c.rx, c.ry, c.rz = norm(cross(c.fx, c.fy, c.fz, 0, 1, 0))
  c.ux, c.uy, c.uz = cross(c.rx, c.ry, c.rz, c.fx, c.fy, c.fz)
  return c
end

-- world -> screen x, y, pixels per world unit at that depth, depth. nil when behind the near plane.
function R.project(c, x, y, z)
  local dx, dy, dz = x - c.px, y - c.py, z - c.pz
  local d = dx * c.fx + dy * c.fy + dz * c.fz
  if d < 0.1 then return nil end
  local xc = dx * c.rx + dy * c.ry + dz * c.rz
  local yc = dx * c.ux + dy * c.uy + dz * c.uz
  local s = c.F / d
  return c.W / 2 + xc * s, c.H / 2 - yc * s, s, d
end

-- screen y of the horizon (direction of a point infinitely far down -z)
function R.horizon(c)
  local yc = -c.uz; local d = -c.fz
  return c.H / 2 - (yc / d) * c.F
end

-- fog like three.js: linear from 45 to 80 units of depth, toward the horizon colour
function R.fog(d) if d <= 45 then return 0 end; if d >= 80 then return 1 end; return (d - 45) / 35 end

return R
