-- Small pure-Lua JSON codec for Lightroom Classic SDK versions without LrJson.
-- Supports objects, arrays, strings, numbers, booleans and null.
local M = {}
M.null = {}

local function escapeString(s)
  return '"' .. tostring(s):gsub('[%z\1-\31\\"]', function(c)
    local map = { ['"'] = '\\"', ['\\'] = '\\\\', ['\b'] = '\\b',
      ['\f'] = '\\f', ['\n'] = '\\n', ['\r'] = '\\r', ['\t'] = '\\t' }
    return map[c] or string.format('\\u%04x', string.byte(c))
  end) .. '"'
end

local function isArray(t)
  local count, max = 0, 0
  for k in pairs(t) do
    if type(k) ~= "number" or k < 1 or k % 1 ~= 0 then return false end
    count = count + 1
    if k > max then max = k end
  end
  return count == max
end

local function encode(v, seen)
  local typ = type(v)
  if v == M.null then return "null" end
  if typ == "nil" then return "null" end
  if typ == "boolean" then return v and "true" or "false" end
  if typ == "number" then
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    return tostring(v)
  end
  if typ == "string" then return escapeString(v) end
  if typ ~= "table" then error("Unsupported JSON value: " .. typ) end
  if seen[v] then error("JSON cannot encode a cyclic table") end
  seen[v] = true
  local parts = {}
  if isArray(v) then
    for i = 1, #v do parts[#parts + 1] = encode(v[i], seen) end
    seen[v] = nil
    return "[" .. table.concat(parts, ",") .. "]"
  end
  for k, value in pairs(v) do
    if type(k) ~= "string" then error("JSON object keys must be strings") end
    parts[#parts + 1] = escapeString(k) .. ":" .. encode(value, seen)
  end
  seen[v] = nil
  return "{" .. table.concat(parts, ",") .. "}"
end

function M.encode(v)
  return encode(v, {})
end

function M.decode(source)
  if type(source) ~= "string" then error("JSON input must be a string") end
  local i, n = 1, #source
  local function skip()
    while i <= n and source:sub(i,i):match("%s") do i = i + 1 end
  end
  local parse
  local function parseString()
    i = i + 1
    local out, start = {}, i
    while i <= n do
      local c = source:sub(i,i)
      if c == '"' then
        out[#out + 1] = source:sub(start, i - 1)
        i = i + 1
        return table.concat(out)
      elseif c == "\\" then
        out[#out + 1] = source:sub(start, i - 1)
        i = i + 1
        local e = source:sub(i,i)
        local map = { ['"']='"', ['\\']='\\', ['/']='/', b='\b', f='\f', n='\n', r='\r', t='\t' }
        if map[e] then out[#out + 1] = map[e]; i = i + 1
        elseif e == "u" then
          local hex = source:sub(i + 1, i + 4)
          if not hex:match("^%x%x%x%x$") then error("Invalid JSON unicode escape") end
          local code = tonumber(hex, 16)
          i = i + 5
          if code < 128 then out[#out + 1] = string.char(code)
          elseif code < 2048 then out[#out + 1] = string.char(192 + math.floor(code/64), 128 + code%64)
          else out[#out + 1] = string.char(224 + math.floor(code/4096), 128 + math.floor(code/64)%64, 128 + code%64) end
        else error("Invalid JSON escape at " .. i) end
        start = i
      elseif c:byte() < 32 then error("Control character in JSON string")
      else i = i + 1 end
    end
    error("Unterminated JSON string")
  end
  local function parseArray()
    i = i + 1
    skip()
    local a = {}
    if source:sub(i,i) == "]" then i = i + 1; return a end
    while true do
      a[#a + 1] = parse()
      skip()
      local c = source:sub(i,i)
      if c == "]" then i = i + 1; return a end
      if c ~= "," then error("Expected comma in JSON array at " .. i) end
      i = i + 1; skip()
    end
  end
  local function parseObject()
    i = i + 1
    skip()
    local o = {}
    if source:sub(i,i) == "}" then i = i + 1; return o end
    while true do
      if source:sub(i,i) ~= '"' then error("Expected JSON object key at " .. i) end
      local key = parseString()
      skip()
      if source:sub(i,i) ~= ":" then error("Expected colon at " .. i) end
      i = i + 1; skip()
      o[key] = parse()
      skip()
      local c = source:sub(i,i)
      if c == "}" then i = i + 1; return o end
      if c ~= "," then error("Expected comma in JSON object at " .. i) end
      i = i + 1; skip()
    end
  end
  parse = function()
    skip()
    local c = source:sub(i,i)
    if c == '"' then return parseString() end
    if c == "{" then return parseObject() end
    if c == "[" then return parseArray() end
    if source:sub(i,i+3) == "true" then i=i+4; return true end
    if source:sub(i,i+4) == "false" then i=i+5; return false end
    if source:sub(i,i+3) == "null" then i=i+4; return M.null end
    local num = source:sub(i):match("^-?%d+%.?%d*[eE]?[+-]?%d*")
    if num and num ~= "" then i=i+#num; return tonumber(num) end
    error("Invalid JSON value at " .. i)
  end
  local value = parse()
  skip()
  if i <= n then error("Unexpected trailing JSON at " .. i) end
  return value
end

return M
