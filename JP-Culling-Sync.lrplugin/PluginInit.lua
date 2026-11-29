local LrTasks = import "LrTasks"
local LrPrefs = import "LrPrefs"
local SyncEngine = require "SyncEngine"

function LrInitPlugin()
  LrTasks.startAsyncTask(function()
    while true do
      LrTasks.sleep(30)
      local prefs = LrPrefs.prefsForPlugin()
      if prefs.autoSync and prefs.connectionCode and not prefs.syncBusy then
        local ok, err = pcall(function() SyncEngine.sync(false) end)
        if not ok then
          local LrLogger = import "LrLogger"
          local log = LrLogger("JPCullingSync")
          log:enable("logfile")
          log:error("Auto sync failed: " .. tostring(err))
        end
      end
    end
  end)
end