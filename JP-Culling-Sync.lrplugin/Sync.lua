local LrApplication = import "LrApplication"
local LrBinding = import "LrBinding"
local LrDialogs = import "LrDialogs"
local LrFunctionContext = import "LrFunctionContext"
local LrTasks = import "LrTasks"
local LrView = import "LrView"
local LrPrefs = import "LrPrefs"
local SyncEngine = require "SyncEngine"

local prefs = LrPrefs.prefsForPlugin()

local function connectDialog()
  local f = LrView.osFactory()
  local result = "cancel"
  local code, autoSync
  -- Keep the modal callback UI-only. Lightroom SDK network calls can yield,
  -- and must not be made from inside callWithContext's C/metamethod callback.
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
        title = "Keep Lightroom and the website syncing automatically (checks about every 5 seconds)",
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
      code = tostring(props.connectionCode or ""):gsub("%s+", "")
      autoSync = props.autoSync
    end
  end)

  if result ~= "ok" then return false end
  if not code or code == "" then
    LrDialogs.message("Could not connect", "Paste the connection code from Culling Master.", "critical")
    return false
  end

  -- This validation is deliberately outside the modal UI callback so the
  -- asynchronous HTTP wait can yield safely on Lightroom's task scheduler.
  local ok, message = SyncEngine.test(code)
  if not ok then
    LrDialogs.message("Could not connect", message or "Check the connection code.", "critical")
    return false
  end

  prefs.connectionCode = code
  local activeCatalog = LrApplication.activeCatalog()
  prefs.catalogPath = activeCatalog and activeCatalog:getPath() or nil
  prefs.autoSync = autoSync
  prefs.syncState = prefs.syncState or {}
  LrDialogs.message("Connected to " .. tostring(message or "catalog"), "Lightroom sync is ready.", "info")
  return true
end

local function runSync()
  local ok, message = LrTasks.pcall(function() return SyncEngine.sync(true) end)
  if ok then
    LrDialogs.message("JP Culling Sync", tostring(message or "Sync complete."), "info")
  else
    LrDialogs.message("JP Culling Sync", tostring(message), "critical")
  end
end

LrFunctionContext.postAsyncTaskWithContext("JP Culling Sync menu", function()
  if connectDialog() then runSync() end
end)
