# JP Culling Sync for Lightroom Classic

This plug-in connects the active Lightroom Classic catalog to the JP Culling Master website.

## What it does

- Reads the active catalog and the photo records it references.
- Requests preview JPEGs from Lightroom Classic itself and uploads only those previews to the private culling bucket.
- Sends existing star ratings and reject flags to the shared session.
- Checks cloud ratings about every 30 seconds and writes changes back to the active Lightroom catalog.
- Detects rating changes made inside Lightroom and sends them back to the website.
- Does not upload original RAW/JPEG files or move/rename your local photo folders.

## Install on macOS

1. Open the [plug-in packaging workflow](https://github.com/jashwanthpm/jp-portfolio/actions/workflows/culling-plugin-package.yml), select the latest successful run, and download the `JP-Culling-Sync.lrplugin` artifact. Extract the ZIP; it contains the `JP-Culling-Sync.lrplugin` folder.
2. In Lightroom Classic, open **File → Plug-in Manager → Add**.
3. Select the `JP-Culling-Sync.lrplugin` folder.
4. In Culling Master, upload your actual `.lrcat` file and copy the **Lightroom connection code** for that session.
5. In Lightroom Classic, choose **Library → Plug-in Extras → JP Culling Sync — Connect / Sync Now**.
6. Paste the connection code in the format `session-id|sync-key`, enable automatic sync, and connect.
7. Keep Lightroom Classic running with the matching catalog open while you cull remotely.

## Safety and behavior

- The plugin writes only the Lightroom rating and pick/reject metadata through Lightroom's SDK write-access gate.
- The uploaded `.lrcat` is a private catalog copy/record. The live sync uses the catalog currently open in Lightroom Classic; the catalog filename must match the uploaded catalog.
- A website rating is applied only when the local rating has not changed since the last sync. If both sides changed since the previous sync, the local Lightroom change wins for that sync.
- Keep Lightroom's regular catalog backups enabled. This is an early integration and should be tested on a copy of a catalog before using it on an important job.
- Culling website 0-star/unrated maps to Lightroom's unrated state; Lightroom's rating system does not preserve a separate “explicit 0-star” value.
