local LrTasks = import "LrTasks"
local LrPrefs = import "LrPrefs"
local SyncEngine = require "SyncEngine"

function LrInitPlugin()
  -- A lightweight heartbeat drives the website's Connected / Offline indicator.
  LrTasks.startAsyncTask(function()
    while true do
      LrTasks.sleep(15000)
      local prefs = LrPrefs.prefsForPlugin()
      if prefs.connectionCode then
        pcall(function() SyncEngine.heartbeat() end)
      end
    end
  end)

  -- Sync ratings in the background. Keep the interval modest and do not overlap sync jobs.
  LrTasks.startAsyncTask(function()
    while true do
      LrTasks.sleep(30000)
      local prefs = LrPrefs.prefsForPlugin()
      if prefs.autoSync and prefs.connectionCode and not prefs.syncBusy then
        pcall(function() SyncEngine.sync(false) end)
      end
    end
  end)
end
