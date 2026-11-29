# JP Culling Sync — Lightroom Classic companion

This plug-in keeps ratings and reject flags in the active Lightroom Classic catalog synchronized with a JP Culling Master share session.

## Install
1. Download the latest ZIP from [Culling Master](https://jp.sakkhi.co.in/admin/culling-master.html).
2. Extract it. Keep the `JP-Culling-Sync.lrplugin` folder intact.
3. In Lightroom Classic, open **File → Plug-in Manager → Add** and select that folder.
4. Make sure the plug-in is enabled.

## Connect
1. Upload the matching `.lrcat` file in Culling Master and create the share session.
2. In the session list, click **Copy Lightroom code**.
3. In Lightroom Classic, choose **Library → Plug-in Extras → JP Culling Sync — Connect / Sync Now**.
4. Paste the code and leave automatic sync enabled.
5. Keep Lightroom Classic open with that catalog active while culling on another device.

The plug-in sends generated previews to the cloud; original photos stay in their existing folders. Ratings and reject flags sync both ways. Culling Master shows **Lightroom connected** while the plug-in heartbeat is active and **offline** after Lightroom closes or disconnects. Ratings remain saved in the cloud when offline.

## Troubleshooting
- If the catalog name/path does not match, open the same catalog that was used to create the session and reconnect.
- If the website reports a sync issue, open **File → Plug-in Manager** and verify the plug-in is enabled; then use **Connect / Sync Now** to see the detailed Lightroom error.
- Keep Lightroom Classic and the Mac online for sync. The website cannot directly access local photo folders without the Lightroom companion running.
