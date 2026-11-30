local LrApplication = import "LrApplication"
local LrHttp = import "LrHttp"
local LrFunctionContext = import "LrFunctionContext"
-- Embedded JSON codec: self-contained to avoid Lightroom toolkit module lookup errors.
local Json = (function()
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
end)()
local LrPrefs = import "LrPrefs"
local LrTasks = import "LrTasks"
local LrStringUtils = import "LrStringUtils"
local LrProgressScope = import "LrProgressScope"

local API = "https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-culling-sync"
local M = {}

local function parseCode(code)
  local id, key = tostring(code or ""):match("^([^|]+)|(.+)$")
  if not id or not key then return nil, nil end
  return id, key
end

local function request(action, code, extra)
  local sessionId, syncKey = parseCode(code)
  if not sessionId then error("Connection code should look like session-id|sync-key.") end
  local body = { action = action, session_id = sessionId, sync_key = syncKey }
  for k, v in pairs(extra or {}) do body[k] = v end
  -- Every request caller is dispatched through
  -- LrFunctionContext.postAsyncTaskWithContext, and yielding SDK work is
  -- protected with LrTasks.pcall (never Lua's standard pcall).
  local response, headers = LrHttp.post(API, Json.encode(body), {
    { field = "Content-Type", value = "application/json" },
  }, "POST", 60)
  if not response then
    error("Network error: " .. tostring(headers and headers.error and headers.error.name or "no response"))
  end
  local status = headers and headers.status or 0
  local decoded = Json.decode(response)
  if status < 200 or status >= 300 then error(decoded.error or ("Sync API returned HTTP " .. tostring(status))) end
  return decoded
end

function M.test(code)
  local ok, result = LrTasks.pcall(function() return request("ping", code) end)
  if not ok then return false, tostring(result) end
  local catalog = LrApplication.activeCatalog()
  local path = catalog and catalog:getPath() or ""
  local localName = path:match("([^/]+)$") or ""
  local function norm(s) return tostring(s or ""):lower():gsub("[^a-z0-9]", "") end
  if result.catalog_name and norm(localName) ~= norm(result.catalog_name) then
    return false, "Open the matching Lightroom catalog: " .. tostring(result.catalog_name)
  end
  return true, result.name
end

local function ratingValue(v)
  if v == nil then return 0 end
  return math.max(0, math.min(5, tonumber(v) or 0))
end

local function rejectedValue(v)
  return tonumber(v) == -1
end

local function sameState(a, b)
  return a and b and ratingValue(a.rating) == ratingValue(b.rating) and (not not a.rejected) == (not not b.rejected)
end

local function applyStates(catalog, changes)
  if #changes == 0 then return end
  catalog:withWriteAccessDo("Apply Culling Master ratings", function()
    for _, change in ipairs(changes) do
      local rating = tonumber(change.rating) or 0
      if rating <= 0 then
        change.photo:setRawMetadata("rating", nil)
      else
        change.photo:setRawMetadata("rating", rating)
      end
      if change.rejected then
        change.photo:setRawMetadata("pickStatus", -1)
      else
        -- Clear only a reject flag created by this sync. Preserve Lightroom
        -- Pick flags (pickStatus = 1) and any other non-reject state.
        local pickStatus = change.photo:getRawMetadata("pickStatus")
        if tonumber(pickStatus) == -1 then
          change.photo:setRawMetadata("pickStatus", 0)
        end
      end
    end
  end)
end

local function requestPreview(photo)
  local finished, jpeg, err = false, nil, nil
  local requestObject = photo:requestJpegThumbnail(900, 900, function(data, errorMessage)
    if finished then return end
    jpeg, err, finished = data, errorMessage, true
  end)
  local elapsed = 0
  while not finished and elapsed < 120 do
    LrTasks.sleep(0.1)
    elapsed = elapsed + 0.1
  end
  requestObject = nil
  if not finished then return nil, "Preview request timed out." end
  if not jpeg then return nil, err or "Preview unavailable." end
  return LrStringUtils.encodeBase64(jpeg)
end

local function photoKey(photo, raw)
  local uuid = raw.uuid
  if uuid and tostring(uuid) ~= "" then return "u-" .. tostring(uuid):gsub("[^a-zA-Z0-9._-]", "") end
  return "l-" .. tostring(photo.localIdentifier)
end

local function catalogPhotos(catalog)
  local photos = catalog:getAllPhotos()
  -- fileName is formatted metadata, not a raw metadata key. Fetch raw
  -- path/UUID/rating values, then derive the basename from the real path.
  local raw = catalog:batchGetRawMetadata(photos, {
    "uuid", "path", "rating", "pickStatus", "lastEditTime", "fileSize", "width", "height",
  })
  local out = {}
  for order, photo in ipairs(photos) do
    local m = raw[photo] or {}
    local path = m.path
    local name = path and path:gsub("\\", "/"):match("([^/]+)$") or nil
    if path and name then
      out[#out + 1] = {
        photo = photo, key = photoKey(photo, m), name = name,
        path = path, rating = ratingValue(m.rating),
        rejected = rejectedValue(m.pickStatus), editTime = tonumber(m.lastEditTime) or 0,
        order = order, fileSize = tonumber(m.fileSize) or 0,
      }
    end
  end
  return out
end

function M.heartbeat()
  local prefs = LrPrefs.prefsForPlugin()
  if not prefs.connectionCode then return false, "Not connected." end
  local catalog = LrApplication.activeCatalog()
  if not catalog then return false, "No active Lightroom catalog." end
  local path = catalog:getPath()
  if prefs.catalogPath and prefs.catalogPath ~= path then
    return false, "Different Lightroom catalog is open."
  end
  local ok, result = LrTasks.pcall(function()
    return request("ping", prefs.connectionCode, {
      last_sync_at = prefs.lastSyncAt,
      last_sync_error = prefs.lastSyncError,
    })
  end)
  if not ok then return false, tostring(result) end
  local localName = path and path:match("([^/]+)$") or ""
  local function norm(s) return tostring(s or ""):lower():gsub("[^a-z0-9]", "") end
  if result.catalog_name and norm(localName) ~= norm(result.catalog_name) then
    return false, "Open the matching Lightroom catalog: " .. tostring(result.catalog_name)
  end
  prefs.lastHeartbeatAt = os.time()
  return true, result.name
end

function M.sync(showProgress)
  local prefs = LrPrefs.prefsForPlugin()
  if prefs.syncBusy then return "Sync is already running." end
  if not prefs.connectionCode then error("Connect Culling Master first.") end
  prefs.syncBusy = true
  local scope = nil
  local ok, result = LrTasks.pcall(function()
    local catalog = LrApplication.activeCatalog()
    if not catalog then error("No active Lightroom catalog.") end
    local remoteInfo = request("ping", prefs.connectionCode)
    local catalogPath = catalog:getPath()
    if prefs.catalogPath and prefs.catalogPath ~= catalogPath then
      error("This plug-in is connected to a different Lightroom catalog path. Reconnect from Plug-in Extras while the correct catalog is open.")
    end
    local catalogName = catalogPath and catalogPath:match("([^/]+)$") or ""
    local function norm(s) return tostring(s or ""):lower():gsub("[^a-z0-9]", "") end
    if remoteInfo.catalog_name and norm(catalogName) ~= norm(remoteInfo.catalog_name) then
      error("This sync session is for " .. tostring(remoteInfo.catalog_name) .. ". Open that catalog in Lightroom Classic, then sync again.")
    end

    local photos = catalogPhotos(catalog)
    local remoteResponse = request("pull", prefs.connectionCode)
    local remoteByKey = {}
    for _, item in ipairs(remoteResponse.items or {}) do
      if item.photo_key then remoteByKey[item.photo_key] = item end
    end
    prefs.syncState = prefs.syncState or {}
    local state = prefs.syncState
    local changes, pushes = {}, {}
    local previewFailures = 0
    scope = showProgress and LrProgressScope({ title = "JP Culling Sync" }) or nil
    if scope then scope:setCancelable(true) end

    for i, p in ipairs(photos) do
      if scope then
        scope:setPortionComplete(i, #photos)
        scope:setCaption("Checking " .. p.name .. " (" .. i .. " / " .. #photos .. ")")
        if scope:isCanceled() then break end
      end
      local remote = remoteByKey[p.key]
      local previous = state[p.key]
      local current = { rating = p.rating, rejected = p.rejected }
      local remoteState = remote and { rating = ratingValue(remote.rating), rejected = not not remote.rejected } or nil
      local applyRemote = false
      if remote and not previous then
        applyRemote = true
      elseif remote and previous and remote.updated_at and remote.updated_at > (previous.remoteUpdatedAt or "") and sameState(current, previous.catalogState) then
        applyRemote = true
      end
      if applyRemote and remoteState and not sameState(current, remoteState) then
        changes[#changes + 1] = { photo = p.photo, rating = remoteState.rating, rejected = remoteState.rejected }
        current = remoteState
        p.rating, p.rejected = current.rating, current.rejected
      end

      local localChanged = not previous or not sameState(current, previous.catalogState)
      local editChanged = not previous or p.editTime ~= (previous.editTime or 0)
      local metadataChanged = not previous or p.path ~= previous.path or p.name ~= previous.name or p.order ~= previous.order
      -- A photo row can exist even if its first preview upload failed. Retry
      -- whenever the server reports no stored preview, not just on edits.
      local needsPreview = not remote or editChanged or tonumber(remote.file_size or 0) <= 0
      local savedEditTime = p.editTime
      if not remote or localChanged or editChanged or metadataChanged then
        local item = {
          photo_key = p.key, file_name = p.name, source_path = p.path,
          local_identifier = tostring(p.photo.localIdentifier), rating = current.rating,
          rejected = current.rejected, sort_order = p.order, lightroom_edit_time = p.editTime,
        }
        if needsPreview then
          local b64, err = requestPreview(p.photo)
          if b64 then
            item.preview_b64 = b64
          else
            -- Do not abort the entire catalog scan because one offline or
            -- slow photo has no thumbnail yet. Save its metadata row and let
            -- the next sync retry it (remote.file_size remains zero).
            previewFailures = previewFailures + 1
            savedEditTime = previous and previous.editTime or 0
            item.lightroom_edit_time = savedEditTime
          end
        end
        pushes[#pushes + 1] = item
      end
      state[p.key] = {
        catalogState = { rating = current.rating, rejected = current.rejected },
        editTime = savedEditTime,
        path = p.path, name = p.name, order = p.order,
        remoteUpdatedAt = remote and remote.updated_at or "",
      }
    end

    applyStates(catalog, changes)
    local pushResults = {}
    -- Keep request bodies comfortably below edge-function payload limits.
    for start = 1, #pushes, 2 do
      local batch = {}
      for j = start, math.min(start + 1, #pushes) do batch[#batch + 1] = pushes[j] end
      local saved = request("push", prefs.connectionCode, { items = batch })
      for _, item in ipairs(saved.items or {}) do pushResults[item.photo_key] = item.updated_at end
    end
    for key, timestamp in pairs(pushResults) do
      if state[key] then state[key].remoteUpdatedAt = timestamp end
    end
    prefs.lastSyncAt = os.date("!%Y-%m-%dT%H:%M:%SZ")
    prefs.lastSyncError = nil
    return "Synced " .. tostring(#photos) .. " Lightroom photos. " .. tostring(#pushes) .. " updates sent; " .. tostring(#changes) .. " website ratings applied." .. (previewFailures > 0 and (" " .. tostring(previewFailures) .. " previews are pending and will retry.") or "")
  end)
  if scope then scope:done() end
  prefs.syncBusy = false
  if not ok then error(result) end
  return result
end

return M