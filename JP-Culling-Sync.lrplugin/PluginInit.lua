local LrTasks = import "LrTasks"
local LrFunctionContext = import "LrFunctionContext"
local LrPrefs = import "LrPrefs"
local SyncEngine = require "SyncEngine"

local function logSyncError(err)
  local prefs = LrPrefs.prefsForPlugin()
  prefs.lastSyncError = tostring(err)
  local LrLogger = import "LrLogger"
  local log = LrLogger("JPCullingSync")
  log:enable("logfile")
  log:error("Auto sync failed: " .. tostring(err))
end

function LrInitPlugin()
  -- A lightweight heartbeat drives the website's Connected / Offline indicator.
  LrTasks.startAsyncTask(function()
    while true do
      LrTasks.sleep(15)
      local prefs = LrPrefs.prefsForPlugin()
      if prefs.connectionCode then
        LrFunctionContext.postAsyncTaskWithContext("JP Culling heartbeat", function()
          local ok, err = LrTasks.pcall(function() SyncEngine.heartbeat() end)
          if not ok then logSyncError(err) end
        end)
      end
    end
  end)

  -- Keep the automatic sync worker alive and check frequently. Do not overlap sync jobs.
  LrTasks.startAsyncTask(function()
    while true do
      LrTasks.sleep(5)
      local prefs = LrPrefs.prefsForPlugin()
      if prefs.autoSync and prefs.connectionCode and not prefs.syncBusy then
        LrFunctionContext.postAsyncTaskWithContext("JP Culling auto sync", function()
          local ok, err = LrTasks.pcall(function() SyncEngine.sync(false) end)
          if not ok then logSyncError(err) end
        end)
      end
    end
  end)
end
