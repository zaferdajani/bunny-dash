-- Pose frames + remote commands over UDP (§5.3 / §5.8). LuaSocket ships with LÖVE.
-- Only body-point numbers travel; no picture ever reaches the game.
local socket = require("socket")
local json = require("json")
local N = {}; N.__index = N

function N.new(port)
  local u = assert(socket.udp())
  local ok, err = u:setsockname("*", port or 47800)
  u:settimeout(0)                                    -- non-blocking: polled every frame
  return setmetatable({u = u, ok = ok ~= nil, err = err, seq = -1, lastRecv = -1e9, frames = 0,
                       peer = nil, lat = {}, w = 0, h = 0}, N)
end

local function now() return socket.gettime() end

-- Returns a list of NEW pose frames since the last poll (oldest first). Each frame:
-- {lm = lm[1..33] or nil (no body), ts = sender capture ms, seq, recv = seconds, latency = ms or nil}
function N:poll(onCommand)
  local out = {}
  for _ = 1, 64 do
    local data, ip, port = self.u:receivefrom()
    if not data then break end
    local ok, m = pcall(json.decode, data)
    if ok and type(m) == "table" then
      if m.t == "p" then
        local seq = tonumber(m.seq) or 0
        if seq < self.seq - 1000 then self.seq = -1 end          -- sender restarted
        if seq > self.seq then
          self.seq = seq
          local lm = nil
          local l = m.l
          if not m.none and type(l) == "table" and #l >= 132 then
            lm = {}
            for i = 0, 32 do lm[i + 1] = {x = l[i * 4 + 1], y = l[i * 4 + 2], z = l[i * 4 + 3], visibility = l[i * 4 + 4]} end
          end
          local lm2 = nil
          if type(m.l2) == "table" and #m.l2 >= 132 then
            lm2 = {}
            for i = 0, 32 do lm2[i + 1] = {x = m.l2[i * 4 + 1], y = m.l2[i * 4 + 2], z = m.l2[i * 4 + 3], visibility = m.l2[i * 4 + 4]} end
          end
          local r = now()
          local lat = nil
          if m.cap then lat = r * 1000 - m.cap; self.lat[#self.lat + 1] = lat; if #self.lat > 90 then table.remove(self.lat, 1) end end
          self.lastRecv, self.frames, self.w, self.h = r, self.frames + 1, m.w or 0, m.h or 0
          self.model, self.ms = m.model, m.ms
          out[#out + 1] = {lm = lm, lm2 = lm2, people = {lm, lm2}, ts = tonumber(m.ts) or r * 1000, seq = seq, recv = r, latency = lat}
          self.peerSensor = {ip, port}
        end
      elseif m.t == "c" then
        if onCommand then onCommand(m, ip, port) end
        self.peer = {ip, port}
        self.u:sendto(json.encode({t = "ack", a = m.a, id = m.id}), ip, port)
      elseif m.t == "hello" then
        self.peer = {ip, port}
        self.u:sendto(json.encode({t = "hello", ok = true}), ip, port)
      end
    end
  end
  return out
end

function N:secondsSinceFrame() return now() - self.lastRecv end

function N:medianLatency()
  if #self.lat == 0 then return nil end
  local s = {}; for i, v in ipairs(self.lat) do s[i] = v end; table.sort(s)
  return s[math.floor(#s / 2) + 1]
end

function N:sendState(s)                              -- {page, say, flip, sens, stars} -> the phone remote
  if self.peer then s.t = "s"; self.u:sendto(json.encode(s), self.peer[1], self.peer[2]) end
end

return N
