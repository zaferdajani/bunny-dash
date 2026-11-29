package.path = "core/?.lua;" .. package.path
local A = require("arabic")
local function hex(s) local t = {} for _, c in ipairs(A.decode(s)) do t[#t+1] = string.format("%04X", c) end return table.concat(t, " ") end
-- "الأرنب السريع": alef-lam ... must shape and reverse
local v = A.shape("الأرنب السريع")
print(hex(v))
-- visual order: last word first. "السريع" visual = ع(final) ي(medial) ر(final) س(initial) ل(final? no: lam medial-> joined) ا(isolated)
local cps = A.decode(v)
assert(cps[1] == 0xFECA, "final ain first")            -- ع final (after ي)
assert(cps[#cps] == 0xFE8D, "isolated alef last")        -- ا at the start of الأرنب (logical first) is visually last
-- lam-alef-hamza ligature in الأرنب: ل + أ -> FEF8 (final form, lam joins previous? previous is alef which does not join left -> isolated FEF7)
local found = false for _, c in ipairs(cps) do if c == 0xFEF7 then found = true end end
assert(found, "lam-alef ligature")
assert(A.shape("Bunny Dash") == "Bunny Dash")
-- digits stay LTR inside Arabic
local d = A.decode(A.shape("على بُعد ٢–٣ م 10"))
assert(d[1] == 0x31 and d[2] == 0x30, "number run kept LTR at visual start")
print("ARABIC OK")
local v2 = {}; for _, c in ipairs(A.decode(A.shape("بعد 2-3 م"))) do v2[#v2 + 1] = c < 128 and string.char(c) or "#" end
assert(table.concat(v2) == "# 2-3 ###", "digit range keeps its order: " .. table.concat(v2))
print("ARABIC DIGITS OK")
