local LrApplication = import "LrApplication"
local LrBinding = import "LrBinding"
local LrDialogs = import "LrDialogs"
local LrFunctionContext = import "LrFunctionContext"
local LrTasks = import "LrTasks"
local LrView = import "LrView"
local LrPrefs = import "LrPrefs"
local SyncEngine = import "SyncEngine"

local prefs = LrPrefs.prefsForPlugin()

local function connectDialog()
  local f = LrView.osFactory()
  local result = "cancel"
  LrFunctionContext.callWithContext("JP Culling Sync connection", function(context)
    local props = LrBinding.makePropertyTable(context)
    props.connectionCode = prefs.connectionCode or ""
    props.autoSync = prefs.autoSync ~= false
    local contents = f:column {
      bind_to_object = props,
      spacing = f:control_spacing(),
      f:static_text {
        title = "Paste the Lightroom connection code copied from Culling Master.",
        width = 420,
      },
      f:edit_field {
        value = LrView.bind("connectionCode"),
        width_in_chars = 54,
        height_in_lines = 2,
      },
      f:checkbox {
        title = "Keep Lightroom and the website syncing automatically (about every 30 seconds)",
        value = LrView.bind("autoSync"),
      },
      f:static_text {
        title = "Only ratings and reject flags are written back. Original photos stay in your folders.",
        width = 420,
      },
    }
    result = LrDialogs.presentModalDialog {
      title = "JP Culling Sync",
      contents = contents,
      actionVerb = "Connect",
    }
    if result == "ok" then
      local code = tostring(props.connectionCode or ""):gsub("%s+", "")
      local ok, message = SyncEngine.test(code)
      if not ok then
        LrDialogs.message("Could not connect", message or "Check the connection code.", "critical")
        result = "cancel"
      else
        prefs.connectionCode = code
        local activeCatalog = LrApplication.activeCatalog()
        prefs.catalogPath = activeCatalog and activeCatalog:getPath() or nil
        prefs.autoSync = props.autoSync
        prefs.syncState = prefs.syncState or {}
        LrDialogs.message("Connected to " .. tostring(message or "catalog"), "Lightroom sync is ready.", "info")
      end
    end
  end)
  return result == "ok"
end

local function runSync()
  LrTasks.startAsyncTask(function()
    local ok, message = pcall(function() return SyncEngine.sync(true) end)
    if ok then
      LrDialogs.message("JP Culling Sync", tostring(message or "Sync complete."), "info")
    else
      LrDialogs.message("JP Culling Sync", tostring(message), "critical")
    end
  end)
end

if not prefs.connectionCode then
  if connectDialog() then runSync() end
else
  if connectDialog() then runSync() end
end