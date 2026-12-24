#!/usr/bin/env node
/* Copies one gallery at a time from Google Drive to Cloudflare. Node 20 or newer, no packages needed.
   It only reads from Google Drive and only adds to Cloudflare. It never deletes, and never publishes.

   node tools/r2/migrate.mjs inventory                  what is stored where
   node tools/r2/migrate.mjs copy   <slug>              copy; safe to stop and run again
   node tools/r2/migrate.mjs verify <slug>              compare counts, names and sizes
   node tools/r2/migrate.mjs switch <slug>              write the link map into your local content.json
   node tools/r2/migrate.mjs batch                      list what a full copy would do
   node tools/r2/migrate.mjs batch --yes                copy and verify every client gallery; stops at the first problem,
                                                        can be run again, and never switches a gallery
   node tools/r2/migrate.mjs rollback <slug>            take the map out again; Google Drive serves the gallery

   copy and verify need your Studio Admin GitHub token:  export JP_TOKEN=...   */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash, randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
const HOST = process.env.R2_HOST || "https://files.sakkhi.co.in", FILE = process.env.CONTENT || "content.json", STATE = process.env.STATE_DIR || ".r2-migration";
const LH = process.env.DRIVE_IMG || "https://lh3.googleusercontent.com/d/", DL = process.env.DRIVE_DL || "https://drive.google.com/uc?export=download&id=";
const [cmd, slug] = process.argv.slice(2);
const sha = (b) => createHash("sha256").update(b).digest("hex"), mb = (n) => (n / 1048576).toFixed(1) + " MB";
const die = (m) => { console.error(m); process.exit(1); };
const driveId = (u) => (String(u).match(/googleusercontent\.com\/d\/([\w-]+)/) || [])[1];
const clean = (n) => { const s = String(n || "photo.jpg").replace(/[/\\\x00-\x1f\x7f]/g, "_"); if (s.length <= 200) return s; const e = (s.match(/\.[^.]{1,10}$/) || [""])[0]; return s.slice(0, 200 - e.length) + e; };
const raw = await readFile(FILE, "utf8"), C = JSON.parse(raw);
const photosOf = (g) => [...new Set((g.sets?.length ? g.sets.flatMap((s) => s.photos || []) : g.photos || []))];
const nameOf = (p) => clean(String((C.names || {})[p] || driveId(p) + ".jpg").split(/[\\/]/).pop());
const origId = (p) => (String((C.hi || {})[p] || "").match(/[?&]id=([\w-]+)/) || [])[1] || driveId(p);
const pick = () => (C.clients || []).find((c) => c.slug === slug) || die("No gallery with the slug: " + slug);
const load = async (g) => JSON.parse(await readFile(`${STATE}/${g.slug}.json`, "utf8").catch(() => "null")) || { id: g.r2?.id || randomBytes(12).toString("hex"), photos: {} };
const keep = async (g, s) => { await mkdir(STATE, { recursive: true }); await writeFile(`${STATE}/${g.slug}.json`, JSON.stringify(s, null, 1)); };
const auth = () => ({ Authorization: "Bearer " + (process.env.JP_TOKEN || die("Set JP_TOKEN first.")) });
async function tries(fn, n = 4) { for (let i = 1; ; i++) try { return await fn(); } catch (e) { if (i >= n || e.stop) throw e; await new Promise((ok) => setTimeout(ok, 1000 * 2 ** i)); } }
const get = (u) => tries(async () => {
  const r = await fetch(u); if (!r.ok) throw Error("HTTP " + r.status);
  const type = (r.headers.get("content-type") || "").split(";")[0]; if (!type.startsWith("image/") && type !== "application/octet-stream") throw Error("Google sent a page instead of a photo");
  const b = Buffer.from(await r.arrayBuffer()), want = Number(r.headers.get("content-length") || 0);
  if (!b.length || (want && !r.headers.get("content-encoding") && want !== b.length)) throw Error("incomplete download");
  return { b, type };
});
const put = (path, b, type) => tries(async () => {
  const r = await fetch(HOST + path, { method: "PUT", headers: { ...auth(), "Content-Type": type, "X-Content-SHA256": sha(b) }, body: b }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(j.error || "HTTP " + r.status), { stop: [400, 401, 413, 415].includes(r.status) });
  return j;
});
const IMG = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic", avif: "image/avif", tif: "image/tiff", tiff: "image/tiff" };
async function files(id) { const o = new Map(); let c = ""; do { const r = await fetch(`${HOST}/g/${id}/inventory${c ? "?cursor=" + encodeURIComponent(c) : ""}`, { headers: auth() }); if (!r.ok) die("Cloudflare: HTTP " + r.status); const j = await r.json(); j.files.forEach((f) => o.set(f.key, f.size)); c = j.cursor; } while (c); return o; }

if (cmd === "inventory") {
  console.table((C.clients || []).map((g) => { const p = photosOf(g), d = p.filter(driveId), n = d.map(nameOf); return { slug: g.slug, type: g.type || "website", photos: p.length, drive: d.length, cloudflare: p.filter((x) => x.startsWith(HOST)).length, site: p.filter((x) => !/^https?:/.test(x)).length, noOriginalName: d.filter((x) => !(C.names || {})[x]).length, repeatedNames: n.length - new Set(n).size, migrated: g.r2?.map ? Object.keys(g.r2.map).length : 0 }; }));
} else if (cmd === "copy") {
  const g = pick(), s = await load(g), list = photosOf(g).filter(driveId), bad = []; let bytes = 0;
  if (g.type !== "client") die("Only client galleries can move. Website galleries are public and stay where they are.");
  await keep(g, s);
  for (const [i, p] of list.entries()) {
    const id = driveId(p), name = nameOf(p); if (s.photos[id]?.done) continue;
    try {
      const o = await get(DL + origId(p)), pid = sha(o.b).slice(0, 32), base = `/g/${s.id}/`;
      const type = o.type.startsWith("image/") ? o.type : IMG[name.split(".").pop().toLowerCase()] || "image/jpeg";
      await put(`${base}originals/${pid}/${encodeURIComponent(name)}`, o.b, type);
      for (const [kind, w] of [["previews", 2400], ["thumbnails", 1000]]) { const v = await get(LH + id + "=w" + w + "-rj"); await put(`${base}${kind}/${pid}.jpg`, v.b, "image/jpeg"); }
      s.photos[id] = { pid, name, size: o.b.length, done: true }; bytes += o.b.length; await keep(g, s);
      console.log(`${i + 1}/${list.length}  ${name}  ${mb(o.b.length)}`);
    } catch (e) { bad.push(name + ": " + e.message); console.error(`${i + 1}/${list.length}  ${name}  FAILED ${e.message}`); if (e.stop) break; }
  }
  console.log(`\nCopied ${mb(bytes)} this time. ${list.filter((p) => s.photos[driveId(p)]?.done).length} of ${list.length} photos are done.`); if (bad.length) process.exit(1);
} else if (cmd === "verify" || cmd === "switch") {
  const g = pick(), s = await load(g), list = photosOf(g).filter(driveId), have = await files(s.id), bad = [];
  for (const p of list) {
    const x = s.photos[driveId(p)], n = nameOf(p); if (!x?.done) { bad.push(n + ": not copied"); continue; }
    // Two galleries entries can be the same photo under two names; the original is found by its ID.
    const size = have.get(`originals/${x.pid}/${x.name}`);
    if (size === undefined) bad.push(n + ": original missing"); else if (size !== x.size) bad.push(`${n}: size ${size}, expected ${x.size}`);
    if (x.name !== n) bad.push(`${n}: saved as ${x.name}`);
    for (const k of ["previews", "thumbnails"]) if (!have.get(`${k}/${x.pid}.jpg`)) bad.push(`${n}: ${k} missing`);
  }
  console.log(`${list.length} photos in Google Drive, ${list.length - new Set(bad.map((b) => b.split(":")[0])).size} verified, ${have.size} files in Cloudflare.`);
  if (bad.length) { bad.forEach((b) => console.error("  " + b)); die("Not ready to switch."); }
  if (cmd === "switch") {
    g.r2 = { ...(g.r2 || {}), id: s.id, map: Object.fromEntries(list.map((p) => [driveId(p), s.photos[driveId(p)].pid])) };
    await writeFile(FILE, JSON.stringify(C, null, 2) + (raw.endsWith("\n") ? "\n" : "")); console.log(`content.json updated for ${slug}. Nothing is live until you publish it.`);
  }
} else if (cmd === "rollback") {
  const g = pick(); if (!g.r2?.map) die("This gallery has no Cloudflare map.");
  delete g.r2.map; if (!photosOf(g).some((p) => p.startsWith(HOST))) delete g.r2;
  await writeFile(FILE, JSON.stringify(C, null, 2) + (raw.endsWith("\n") ? "\n" : "")); console.log(`${slug} will load from Google Drive again once published.`);
} else if (cmd === "batch") {
  const todo = (C.clients || []).filter((g) => g.type === "client" && photosOf(g).some(driveId)), rows = [];
  for (const g of todo) { const s = await load(g), l = photosOf(g).filter(driveId), n = l.filter((p) => s.photos[driveId(p)]?.done).length; rows.push({ slug: g.slug, photos: l.length, copied: n, state: g.r2?.map ? "switched" : n === l.length ? "copied" : n ? "partly copied" : "not started" }); }
  console.table(rows);
  if (slug !== "--yes") console.log("Nothing was copied. Add --yes to start.");
  else for (const g of todo) for (const step of ["copy", "verify"]) { console.log(`\n${g.slug}: ${step}`); const r = spawnSync(process.execPath, [process.argv[1], step, g.slug], { stdio: "inherit" }); if (r.status) die(`Stopped at ${g.slug}. Fix that and run batch --yes again.`); }
} else die("Use: inventory | batch [--yes] | copy <slug> | verify <slug> | switch <slug> | rollback <slug>");
