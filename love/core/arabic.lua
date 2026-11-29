-- Arabic shaping + right-to-left display order for LÖVE 11 (which draws code points one by one, left to right).
-- shape(s) turns logical-order text into a VISUAL-order UTF-8 string made of Arabic Presentation Forms-B,
-- so a font with those glyphs (Noto Naskh Arabic) draws joined letters, right to left.
-- Pure Lua 5.1 (LuaJIT): no love.* calls, so it runs in the unit tests too.
local A = {}

-- ---- UTF-8 helpers ----
function A.decode(s)
  local out, i, n = {}, 1, #s
  while i <= n do
    local c = s:byte(i)
    local cp, len
    if c < 0x80 then cp, len = c, 1
    elseif c < 0xE0 then cp, len = (c % 0x20) * 0x40 + (s:byte(i + 1) % 0x40), 2
    elseif c < 0xF0 then cp, len = (c % 0x10) * 0x1000 + (s:byte(i + 1) % 0x40) * 0x40 + (s:byte(i + 2) % 0x40), 3
    else cp, len = (c % 0x08) * 0x40000 + (s:byte(i + 1) % 0x40) * 0x1000 + (s:byte(i + 2) % 0x40) * 0x40 + (s:byte(i + 3) % 0x40), 4 end
    out[#out + 1] = cp; i = i + len
  end
  return out
end

function A.encode(cps)
  local b = {}
  for _, cp in ipairs(cps) do
    if cp < 0x80 then b[#b + 1] = string.char(cp)
    elseif cp < 0x800 then b[#b + 1] = string.char(0xC0 + math.floor(cp / 0x40), 0x80 + cp % 0x40)
    elseif cp < 0x10000 then b[#b + 1] = string.char(0xE0 + math.floor(cp / 0x1000), 0x80 + math.floor(cp / 0x40) % 0x40, 0x80 + cp % 0x40)
    else b[#b + 1] = string.char(0xF0 + math.floor(cp / 0x40000), 0x80 + math.floor(cp / 0x1000) % 0x40, 0x80 + math.floor(cp / 0x40) % 0x40, 0x80 + cp % 0x40) end
  end
  return table.concat(b)
end

-- ---- forms: {isolated, final, initial, medial}; letters with only 2 forms join to the RIGHT only ----
local F = {
  [0x0621] = {0xFE80},                            -- hamza (non-joining)
  [0x0622] = {0xFE81, 0xFE82}, [0x0623] = {0xFE83, 0xFE84}, [0x0624] = {0xFE85, 0xFE86},
  [0x0625] = {0xFE87, 0xFE88}, [0x0626] = {0xFE89, 0xFE8A, 0xFE8B, 0xFE8C}, [0x0627] = {0xFE8D, 0xFE8E},
  [0x0628] = {0xFE8F, 0xFE90, 0xFE91, 0xFE92}, [0x0629] = {0xFE93, 0xFE94}, [0x062A] = {0xFE95, 0xFE96, 0xFE97, 0xFE98},
  [0x062B] = {0xFE99, 0xFE9A, 0xFE9B, 0xFE9C}, [0x062C] = {0xFE9D, 0xFE9E, 0xFE9F, 0xFEA0},
  [0x062D] = {0xFEA1, 0xFEA2, 0xFEA3, 0xFEA4}, [0x062E] = {0xFEA5, 0xFEA6, 0xFEA7, 0xFEA8},
  [0x062F] = {0xFEA9, 0xFEAA}, [0x0630] = {0xFEAB, 0xFEAC}, [0x0631] = {0xFEAD, 0xFEAE}, [0x0632] = {0xFEAF, 0xFEB0},
  [0x0633] = {0xFEB1, 0xFEB2, 0xFEB3, 0xFEB4}, [0x0634] = {0xFEB5, 0xFEB6, 0xFEB7, 0xFEB8},
  [0x0635] = {0xFEB9, 0xFEBA, 0xFEBB, 0xFEBC}, [0x0636] = {0xFEBD, 0xFEBE, 0xFEBF, 0xFEC0},
  [0x0637] = {0xFEC1, 0xFEC2, 0xFEC3, 0xFEC4}, [0x0638] = {0xFEC5, 0xFEC6, 0xFEC7, 0xFEC8},
  [0x0639] = {0xFEC9, 0xFECA, 0xFECB, 0xFECC}, [0x063A] = {0xFECD, 0xFECE, 0xFECF, 0xFED0},
  [0x0641] = {0xFED1, 0xFED2, 0xFED3, 0xFED4}, [0x0642] = {0xFED5, 0xFED6, 0xFED7, 0xFED8},
  [0x0643] = {0xFED9, 0xFEDA, 0xFEDB, 0xFEDC}, [0x0644] = {0xFEDD, 0xFEDE, 0xFEDF, 0xFEE0},
  [0x0645] = {0xFEE1, 0xFEE2, 0xFEE3, 0xFEE4}, [0x0646] = {0xFEE5, 0xFEE6, 0xFEE7, 0xFEE8},
  [0x0647] = {0xFEE9, 0xFEEA, 0xFEEB, 0xFEEC}, [0x0648] = {0xFEED, 0xFEEE}, [0x0649] = {0xFEEF, 0xFEF0},
  [0x064A] = {0xFEF1, 0xFEF2, 0xFEF3, 0xFEF4},
}
-- lam + alef ligatures {isolated, final}
local LAMALEF = {[0x0622] = {0xFEF5, 0xFEF6}, [0x0623] = {0xFEF7, 0xFEF8}, [0x0625] = {0xFEF9, 0xFEFA}, [0x0627] = {0xFEFB, 0xFEFC}}

local function isMark(cp) return (cp >= 0x064B and cp <= 0x065F) or cp == 0x0670 end
local function isArabic(cp) return (cp >= 0x0600 and cp <= 0x06FF) or (cp >= 0xFE70 and cp <= 0xFEFF) end
local function joinsLeft(cp) local f = F[cp]; return f and #f == 4 end     -- can connect to the NEXT letter
local function joins(cp) local f = F[cp]; return f and #f >= 2 end         -- can connect to the PREVIOUS letter
local function isLatinOrDigit(cp)
  return (cp >= 0x30 and cp <= 0x39) or (cp >= 0x41 and cp <= 0x5A) or (cp >= 0x61 and cp <= 0x7A) or (cp >= 0x0660 and cp <= 0x0669)
end

-- logical code points -> shaped (still logical order). Harakat are dropped: LÖVE cannot position marks.
function A.shapeLogical(cps)
  local s = {}
  for _, cp in ipairs(cps) do if not isMark(cp) then s[#s + 1] = cp end end
  local out, i = {}, 1
  while i <= #s do
    local cp = s[i]
    local prev = s[i - 1]
    local prevJoins = prev ~= nil and joinsLeft(prev)
    if cp == 0x0644 and LAMALEF[s[i + 1]] then           -- lam-alef ligature
      out[#out + 1] = LAMALEF[s[i + 1]][prevJoins and 2 or 1]; i = i + 2
    elseif F[cp] then
      local f = F[cp]
      local nextJoins = s[i + 1] ~= nil and joins(s[i + 1]) and joinsLeft(cp)
      local form
      if prevJoins and nextJoins then form = f[4] or f[2] or f[1]
      elseif prevJoins then form = f[2] or f[1]
      elseif nextJoins then form = f[3] or f[1]
      else form = f[1] end
      out[#out + 1] = form; i = i + 1
    else out[#out + 1] = cp; i = i + 1 end
  end
  return out
end

local MIRROR = {[0x28] = 0x29, [0x29] = 0x28, [0x5B] = 0x5D, [0x5D] = 0x5B, [0x3C] = 0x3E, [0x3E] = 0x3C}

-- Visual order for a right-to-left line: reverse everything, but keep runs of Latin letters / digits
-- (with the dots, dashes and spaces inside them) left-to-right.
function A.visual(cps)
  local n = #cps
  local ltr = {}
  for k = 1, n do ltr[k] = isLatinOrDigit(cps[k]) end
  -- neutrals between two LTR characters belong to the LTR run ("2-3 m", "3.5")
  for k = 2, n - 1 do
    if not ltr[k] and not isArabic(cps[k]) then
      local a, b = k - 1, k + 1
      while b <= n and not ltr[b] and not isArabic(cps[b]) and cps[b] ~= 0x20 do b = b + 1 end
      if ltr[a] and b <= n and ltr[b] and cps[k] ~= 0x20 then ltr[k] = true end
    end
  end
  local runs, k = {}, 1
  while k <= n do
    local j = k
    while j + 1 <= n and ltr[j + 1] == ltr[k] do j = j + 1 end
    runs[#runs + 1] = {from = k, to = j, ltr = ltr[k]}
    k = j + 1
  end
  local out = {}
  for r = #runs, 1, -1 do
    local run = runs[r]
    if run.ltr then for q = run.from, run.to do out[#out + 1] = cps[q] end
    else for q = run.to, run.from, -1 do out[#out + 1] = MIRROR[cps[q]] or cps[q] end end
  end
  return out
end

function A.hasArabic(str)
  for _, cp in ipairs(A.decode(str)) do if isArabic(cp) then return true end end
  return false
end

-- shape + reorder one line. Multi-line strings are shaped line by line.
function A.shape(str)
  if not A.hasArabic(str) then return str end
  local lines = {}
  for line in (str .. "\n"):gmatch("(.-)\n") do lines[#lines + 1] = A.encode(A.visual(A.shapeLogical(A.decode(line)))) end
  return table.concat(lines, "\n")
end

return A
