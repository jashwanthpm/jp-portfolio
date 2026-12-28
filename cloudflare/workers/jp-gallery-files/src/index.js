/* JP Gallery files: private delivery of client photographs from R2.
   - The bucket is never public. Every read needs a signed cookie or a signed link.
   - Uploads need the studio owner, or a team member who has gallery access.
   - Nothing here overwrites a file. A photo or a whole gallery is deleted only once no
     published page uses it any more. Google Drive is never touched. */
const GID = /^[a-z0-9]{12,40}$/, PID = /^[a-f0-9]{32}$/, HEX64 = /^[a-f0-9]{64}$/;
const VIEW_HOURS = 6, OWNER_HOURS = 12, LINK_HOURS = 24, MAX_UPLOAD = 95 * 1024 * 1024;
const KINDS = ["originals", "previews", "thumbnails"];
const te = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);

/* ---------- replies ---------- */
function cors(env) {
  return {
    "Access-Control-Allow-Origin": env.SITE, "Access-Control-Allow-Credentials": "true", Vary: "Origin",
    "Access-Control-Expose-Headers": "Content-Length, Content-Disposition, ETag", "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "same-site",
  };
}
const json = (env, body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(env), "Content-Type": "application/json", "Cache-Control": "no-store", ...extra } });
class Stop extends Error { constructor(status, message, more) { super(message); this.status = status; this.more = more; } }

/* ---------- signing ---------- */
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let keyCache = null;
async function key(env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new Stop(503, "SESSION_SECRET is not configured.");
  if (keyCache?.s !== env.SESSION_SECRET) keyCache = { s: env.SESSION_SECRET, k: await crypto.subtle.importKey("raw", te.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]) };
  return keyCache.k;
}
const sign = async (env, text) => b64(new Uint8Array(await crypto.subtle.sign("HMAC", await key(env), te.encode(text))));
async function verify(env, text, sig) {
  try { return await crypto.subtle.verify("HMAC", await key(env), unb64(sig), te.encode(text)); } catch (e) { if (e instanceof Stop) throw e; return false; }
}
async function seal(env, claims) { const p = b64(te.encode(JSON.stringify(claims))); return p + "." + (await sign(env, "cookie:" + p)); }
async function unseal(env, token) {
  const [p, s] = String(token || "").split(".");
  if (!p || !s || !(await verify(env, "cookie:" + p, s))) return null;
  try { const c = JSON.parse(new TextDecoder().decode(unb64(p))); return c.e > now() ? c : null; } catch { return null; }
}
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");
function same(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0); return d === 0; }
function cookies(req) { const o = {}; for (const c of (req.headers.get("Cookie") || "").split(";")) { const i = c.indexOf("="); if (i > 0) o[c.slice(0, i).trim()] = c.slice(i + 1).trim(); } return o; }
const cookie = (name, value, path, hours) => `${name}=${value}; Path=${path}; Max-Age=${hours * 3600}; HttpOnly; Secure; SameSite=Lax`;

/* ---------- who is asking ---------- */
const staff = new Map();
async function isStaff(req, env) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!t || t.length > 300) return false;
  const id = await sha(t);
  if ((staff.get(id) || 0) > now()) return true;
  let ok = false;
  if (t.startsWith("jpt_")) {
    const r = await fetch(env.TEAM_FN, { method: "POST", headers: { "Content-Type": "application/json", "x-team-token": t }, body: '{"action":"me"}' });
    const me = r.ok ? (await r.json()).me : null;
    ok = !!me && !me.must_change && (me.perms || []).includes("gallery");
  } else {
    const r = await fetch("https://api.github.com/repos/" + env.REPO, { headers: { Authorization: "Bearer " + t, "User-Agent": "jp-gallery-files", Accept: "application/vnd.github+json" } });
    ok = r.ok && !!(await r.json()).permissions?.push;
  }
  if (ok) { if (staff.size > 50) staff.clear(); staff.set(id, now() + 300); }
  return ok;
}
async function needStaff(req, env) { if (!(await isStaff(req, env))) throw new Stop(401, "Sign in to Studio Admin first."); }

/* Gallery settings come from the newest published content: Supabase right after a publish, content.json otherwise.
   An older version never replaces a newer one, so a changed PIN cannot fall back to the old one. */
let content = { at: 0, rev: 0, list: [] };
async function live(env, fn) {
  const r = await fetch(`${env.LIVE_URL}/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: env.LIVE_KEY }, body: "{}", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw Error("live " + r.status);
  return r.json();
}
async function settings(env) {
  const page = fetch(env.CONTENT_URL + "?v=" + now(), { cf: { cacheTtl: 0 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const head = live(env, "jp_live_head").then(Number).catch(() => 0);
  let [d, rev] = await Promise.all([page, head]);
  if (rev > Math.max(d?._rev || 0, content.rev)) {
    const n = await live(env, "jp_live_content").catch(() => null);
    if (Array.isArray(n?.clients)) d = n;
  }
  if (!Array.isArray(d?.clients) || (d._rev || 0) < content.rev) {
    if (!content.at) throw new Stop(503, "Gallery settings could not be loaded.");
    content.at = now(); return;
  }
  const list = d.clients.filter((c) => c.r2?.id).map((c) => ({ id: c.r2.id, pinHash: c.pinHash || "", pinSalt: c.pinSalt || "", dlHash: c.dlPinHash || "", dlSalt: c.dlPinSalt || "", dl: !!c.download && c.download !== "off" && c.download !== "std" }));
  content = { at: now(), rev: d._rev || 0, list };
}
async function gallery(env, gid) {
  const find = () => content.list.find((x) => x.id === gid);
  // Refresh every minute, and sooner for a gallery that has only just been published.
  if (now() - content.at > 60 || (!find() && now() - content.at > 5)) await settings(env);
  const g = find();
  if (!g) throw new Stop(404, "This gallery is not available.");
  return g;
}

/* ---------- open a gallery ---------- */
async function session(req, env, gid) {
  const g = await gallery(env, gid), b = await req.json().catch(() => ({}));
  const policy = (await sha([g.pinHash, g.dlHash, g.dl].join("|"))).slice(0, 12);
  const old = await unseal(env, cookies(req).jpg), held = old && old.g === gid && old.p === policy ? old.s : "";
  const guess = b.pin !== undefined || b.downloadPin !== undefined;
  if (guess && env.PIN_LIMIT) {
    const { success } = await env.PIN_LIMIT.limit({ key: gid + ":" + (req.headers.get("CF-Connecting-IP") || "") });
    if (!success) throw new Stop(429, "Too many tries. Please wait a minute.");
  }
  const match = async (pin, salt, hash) => typeof pin === "string" && pin.length <= 40 && same(await sha(salt + pin.trim()), hash);
  const view = !g.pinHash || held.includes("v") || (await match(b.pin, g.pinSalt, g.pinHash));
  if (!view) return json(env, { error: "PIN needed", pin: true }, 401);
  const down = g.dl && (!g.dlHash || held.includes("d") || (await match(b.downloadPin, g.dlSalt, g.dlHash)));
  const token = await seal(env, { g: gid, s: "v" + (down ? "d" : ""), p: policy, e: now() + VIEW_HOURS * 3600 });
  return json(env, { ok: true, download: down }, 200, { "Set-Cookie": cookie("jpg", token, `/g/${gid}/`, VIEW_HOURS) });
}

/* A shared favourites link opens only the photos in that list. */
async function share(req, env, gid) {
  const b = await req.json().catch(() => ({}));
  if (!/^[a-f0-9]{48}$/.test(b.token || "")) throw new Stop(400, "This favourites link is invalid.");
  const r = await fetch(env.FAVOURITES_FN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "getfavshare", token: b.token }) });
  if (!r.ok) throw new Stop(404, "This favourites link is unavailable.");
  await gallery(env, gid);
  const start = `${new URL(req.url).origin}/g/${gid}/previews/`, exp = now() + LINK_HOURS * 3600, sigs = {};
  for (const it of (await r.json()).items || []) {
    const f = String(it.file || ""); if (!f.startsWith(start)) continue;
    const pid = f.slice(start.length).replace(/\.jpg$/, "");
    if (PID.test(pid)) sigs[pid] = await sign(env, `link:${gid}:${pid}:${exp}`);
  }
  return json(env, { exp, sigs });
}

/* ---------- pass a Google Drive photo through, for a shared favourites link ----------
   Nothing is saved here. It only opens photos that are in that favourites list. */
const lists = new Map();
async function favourites(env, token) {
  const had = lists.get(token); if (had && had.e > now()) return had.files;
  const r = await fetch(env.FAVOURITES_FN, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "getfavshare", token }) });
  if (!r.ok) throw new Stop(404, "This favourites link is unavailable.");
  const files = new Set(((await r.json()).items || []).map((x) => String(x.file || "")));
  if (lists.size > 50) lists.clear(); lists.set(token, { e: now() + 120, files });
  return files;
}
const google = (u) => u.protocol === "https:" && u.hostname.endsWith(".googleusercontent.com");
async function pass(req, env) {
  const b = await req.json().catch(() => ({})), source = String(b?.source || "");
  if (!/^[a-f0-9]{48}$/.test(b?.token || "")) throw new Stop(400, "This favourites link is invalid.");
  let u; try { u = new URL(source); } catch { throw new Stop(400, "That photo address is not valid."); }
  if (!google(u)) throw new Stop(400, "That photo is not in Google Drive.");
  if (!(await favourites(env, b.token)).has(source)) throw new Stop(403, "That photo is not in this list.");
  let r;
  for (let i = 0; i < 4; i++) {
    r = await fetch(u, { redirect: "manual" });
    const to = r.status >= 300 && r.status < 400 && r.headers.get("Location"); if (!to) break;
    u = new URL(to, u); if (!google(u)) throw new Stop(502, "Google Drive sent an unexpected address.");
  }
  const type = r.headers.get("Content-Type") || "";
  if (!r.ok || !type.startsWith("image/") || /svg/i.test(type)) throw new Stop(502, "Google Drive did not send this photo. Please try again.");
  const h = new Headers(cors(env)); h.set("Content-Type", type); h.set("Cache-Control", "private, no-store");
  if (r.headers.get("Content-Length") && !r.headers.get("Content-Encoding")) h.set("Content-Length", r.headers.get("Content-Length"));
  return new Response(r.body, { headers: h });
}

/* ---------- read a photo ---------- */
async function allowed(req, env, url, gid, kind, pid) {
  const c = cookies(req), own = await unseal(env, c.jpo);
  if (own?.o) return true;
  const mine = await unseal(env, c.jpg);
  if (mine?.g === gid && mine.s.includes(kind === "originals" ? "d" : "v")) return true;
  const e = Number(url.searchParams.get("e")), s = url.searchParams.get("s");
  return kind !== "originals" && !!s && e > now() && e < now() + LINK_HOURS * 3600 + 60 && verify(env, `link:${gid}:${pid}:${e}`, s);
}
async function read(req, env, url, gid, kind, pid, file) {
  if (!(await allowed(req, env, url, gid, kind, pid))) throw new Stop(401, "Open the gallery link to see this photo.");
  let k = kind === "originals" ? `galleries/${gid}/originals/${pid}/${file}` : `galleries/${gid}/${kind}/${pid}.jpg`;
  const opt = { onlyIf: req.headers, range: req.headers }, load = (x) => (req.method === "HEAD" ? env.BUCKET.head(x) : env.BUCKET.get(x, opt));
  let o = await load(k);
  if (!o && kind === "originals") { // the display name was edited after upload
    const l = await env.BUCKET.list({ prefix: `galleries/${gid}/originals/${pid}/`, limit: 1 });
    if (l.objects[0]) { k = l.objects[0].key; o = await load(k); }
  }
  if (!o) throw new Stop(404, "Photo not found.");
  const h = new Headers(cors(env)); o.writeHttpMetadata(h);
  h.set("ETag", o.httpEtag); h.set("Accept-Ranges", "bytes");
  h.set("Cache-Control", kind === "originals" ? "private, max-age=3600" : "private, max-age=86400");
  if (kind === "originals") {
    const n = k.split("/").pop();
    h.set("Content-Disposition", `attachment; filename="${n.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(n).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`);
  }
  if (req.method === "HEAD") { h.set("Content-Length", String(o.size)); return new Response(null, { headers: h }); }
  if (!("body" in o) || !o.body) return new Response(null, { status: req.headers.has("If-None-Match") || req.headers.has("If-Modified-Since") ? 304 : 412, headers: h });
  if (req.headers.has("Range") && o.range) {
    const from = o.range.suffix !== undefined ? o.size - o.range.suffix : o.range.offset || 0, len = o.range.suffix ?? o.range.length ?? o.size - from;
    h.set("Content-Range", `bytes ${from}-${from + len - 1}/${o.size}`); h.set("Content-Length", String(len));
    return new Response(o.body, { status: 206, headers: h });
  }
  h.set("Content-Length", String(o.size));
  return new Response(o.body, { headers: h });
}

/* ---------- save a photo (never replaces one that exists) ---------- */
async function save(req, env, gid, kind, pid, file) {
  await needStaff(req, env);
  const type = req.headers.get("Content-Type") || "", size = Number(req.headers.get("Content-Length") || 0), sum = req.headers.get("X-Content-SHA256") || "";
  if (!/^image\/[a-z0-9.+-]+$/i.test(type) || /svg/i.test(type)) throw new Stop(415, "Only photos can be uploaded.");
  if (!size || size > MAX_UPLOAD) throw new Stop(413, "Photos can be up to 95 MB.");
  if (!HEX64.test(sum)) throw new Stop(400, "The photo checksum is missing.");
  if (kind === "originals" && sum.slice(0, 32) !== pid) throw new Stop(400, "The photo does not match its ID.");
  const k = kind === "originals" ? `galleries/${gid}/originals/${pid}/${file}` : `galleries/${gid}/${kind}/${pid}.jpg`;
  const was = await env.BUCKET.head(k);
  if (was) { await req.body?.cancel(); return json(env, { ok: true, existed: true, size: was.size, key: k }); }
  let o;
  try { o = await env.BUCKET.put(k, req.body, { onlyIf: { etagDoesNotMatch: "*" }, httpMetadata: { contentType: type }, sha256: sum, customMetadata: { uploaded: new Date().toISOString() } }); }
  catch (e) { if (/checksum|sha-?256|digest/i.test(String(e.message))) throw new Stop(422, "The photo was damaged in transit. Please retry."); throw e; }
  return json(env, { ok: true, existed: !o, size: o ? o.size : size, key: k }, o ? 201 : 200);
}

/* ---------- delete the stored photos of a gallery that has been deleted ---------- */
async function newest(env) {
  // Strict on purpose: if the newest published version cannot be confirmed, nothing is deleted.
  const page = await fetch(env.CONTENT_URL + "?v=" + Date.now(), { cf: { cacheTtl: 0 } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  let d = page;
  try { const rev = Number(await live(env, "jp_live_head")) || 0; if (rev > (page?._rev || 0)) d = await live(env, "jp_live_content"); } catch { d = null; }
  if (!Array.isArray(d?.clients)) throw new Stop(503, "The published galleries could not be checked, so no photos were deleted.");
  return d;
}
async function inUse(env) { const { hi, names, dims, focus, ...used } = await newest(env); return JSON.stringify(used); } // these four only describe photos, they do not show them
/* Single photos. One that is still shown anywhere is kept and reported back. */
async function purgePhotos(req, env, gid) {
  await needStaff(req, env);
  const b = await req.json().catch(() => ({})), ids = Array.isArray(b?.ids) ? [...new Set(b.ids)] : [];
  if (!ids.length || ids.length > 40 || !ids.every((x) => typeof x === "string" && PID.test(x))) throw new Stop(400, "Those photos could not be read.");
  const used = await inUse(env), go = ids.filter((x) => !used.includes(x)), keys = [];
  for (const id of go) {
    const l = await env.BUCKET.list({ prefix: `galleries/${gid}/originals/${id}/`, limit: 100 });
    keys.push(...l.objects.map((o) => o.key), `galleries/${gid}/previews/${id}.jpg`, `galleries/${gid}/thumbnails/${id}.jpg`);
  }
  for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000));
  return json(env, { ok: true, deleted: go, kept: ids.filter((x) => used.includes(x)) });
}
async function purge(req, env, gid) {
  await needStaff(req, env);
  if ((await inUse(env)).includes(gid)) throw new Stop(409, "This gallery is still published, so its photos were kept.");
  let photos = 0, files = 0, more = true;
  for (let i = 0; i < 20 && more; i++) {
    const l = await env.BUCKET.list({ prefix: `galleries/${gid}/`, limit: 1000 }), keys = l.objects.map((o) => o.key);
    if (keys.length) await env.BUCKET.delete(keys);
    files += keys.length; photos += keys.filter((k) => k.includes("/originals/")).length; more = l.truncated;
  }
  return json(env, { ok: true, photos, files, more });
}

async function inventory(req, env, url, gid) {
  await needStaff(req, env);
  const l = await env.BUCKET.list({ prefix: `galleries/${gid}/`, cursor: url.searchParams.get("cursor") || undefined, limit: 1000 });
  return json(env, { files: l.objects.map((o) => ({ key: o.key.slice(`galleries/${gid}/`.length), size: o.size })), cursor: l.truncated ? l.cursor : null });
}

async function route(req, env) {
  const url = new URL(req.url), origin = req.headers.get("Origin"), m = req.method;
  if (origin && origin !== env.SITE) throw new Stop(403, "Origin not allowed.");
  if (m === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors(env), "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Content-SHA256", "Access-Control-Max-Age": "86400" } });
  if (url.pathname === "/health") return json(env, { ok: true, storage: !!env.BUCKET, signing: (env.SESSION_SECRET || "").length >= 32 });
  if (url.pathname === "/owner" && m === "POST") {
    await needStaff(req, env);
    return json(env, { ok: true }, 200, { "Set-Cookie": cookie("jpo", await seal(env, { o: 1, e: now() + OWNER_HOURS * 3600 }), "/", OWNER_HOURS) });
  }
  if (url.pathname === "/drive" && m === "POST" && origin === env.SITE) return pass(req, env);
  const p = url.pathname.split("/").slice(1), gid = p[1];
  if (p[0] !== "g" || !GID.test(gid || "")) throw new Stop(404, "Not found.");
  if (m === "DELETE" && p.length === 2) return purge(req, env, gid);
  if (m === "DELETE" && p.length === 3 && p[2] === "photos") return purgePhotos(req, env, gid);
  // Browsers always send Origin on POST, so a missing one means another site or a script.
  if (p.length === 3 && m === "POST" && origin === env.SITE) { if (p[2] === "session") return session(req, env, gid); if (p[2] === "share") return share(req, env, gid); }
  if (p.length === 3 && m === "GET" && p[2] === "inventory") return inventory(req, env, url, gid);
  const kind = p[2]; if (!KINDS.includes(kind)) throw new Stop(404, "Not found.");
  let pid, file = "";
  if (kind === "originals") {
    pid = p[3]; try { file = decodeURIComponent(p[4] || ""); } catch { file = ""; }
    if (p.length !== 5 || !file || file.length > 200 || file === "." || file === ".." || /[\/\\\x00-\x1f\x7f]/.test(file)) throw new Stop(400, "That file name cannot be used.");
  } else { if (p.length !== 4 || !/\.jpg$/.test(p[3])) throw new Stop(404, "Not found."); pid = p[3].slice(0, -4); }
  if (!PID.test(pid || "")) throw new Stop(404, "Not found.");
  if (m === "GET" || m === "HEAD") return read(req, env, url, gid, kind, pid, file);
  if (m === "PUT") return save(req, env, gid, kind, pid, file);
  throw new Stop(405, "Method not allowed.");
}

export default {
  async fetch(req, env) {
    try { return await route(req, env); }
    catch (e) {
      if (e instanceof Stop) return json(env, { error: e.message }, e.status);
      console.error(e.stack || e); return json(env, { error: "Something went wrong. Please try again." }, 500);
    }
  },
};
