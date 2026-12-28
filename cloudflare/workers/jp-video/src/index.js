/* JP gallery videos.
   GET  /v/<driveId>.mp4        plays a video. Quick copy first, then the full copy, then straight from Google Drive.
   PUT  /quick/<driveId>        a lighter copy, made by the studio admin.
   POST /prepare/<driveId>      makes the copies. Called after Publish, and by the first visitor if that was missed.
   Only videos used in a published gallery are served. Every night, copies of videos no longer used are removed.
   Google Drive is never changed. */
const ID = /^[\w-]{20,80}$/, MAX_COPY = 1024 ** 3, MAX_QUICK = 100e6, QUICK_SECONDS = 60, HEAVY = 5e6;
const full = (id) => `full/${id}.mp4`, quick = (id) => `quick/${id}.mp4`, tried = (id) => `tried/${id}.mp4`;
const drive = (id) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
const head = (env, more = {}) => ({ "Access-Control-Allow-Origin": env.SITE, "Cross-Origin-Resource-Policy": "same-site", "X-Content-Type-Options": "nosniff", Vary: "Origin", ...more });
const json = (env, b, status = 200) => new Response(JSON.stringify(b), { status, headers: head(env, { "Content-Type": "application/json", "Cache-Control": "no-store" }) });

let list = { at: 0, ids: null };
async function published(env, fresh) {
  if (!fresh && list.ids && Date.now() - list.at < 60e3) return list.ids;
  const r = await fetch(env.LIST_URL, { method: "POST", headers: { "Content-Type": "application/json", apikey: env.LIVE_KEY }, body: "{}", signal: AbortSignal.timeout(8000) });
  const j = r.ok ? await r.json() : null;
  if (!Array.isArray(j)) { if (list.ids) return list.ids; throw Error("video list " + r.status); }
  list = { at: Date.now(), ids: new Set(j) }; return list.ids;
}
const allowed = async (env, id) => (await published(env)).has(id) || (Date.now() - list.at > 4000 && (await published(env, true)).has(id));

async function fromDrive(id, range) {
  const r = await fetch(drive(id), { headers: range ? { Range: range } : {} });
  if (!r.ok || /text\/html/.test(r.headers.get("Content-Type") || "")) { await r.body?.cancel(); throw Error("Google Drive did not send the video (" + r.status + ")"); }
  return r;
}

/* length in seconds, read from the file's own index */
async function seconds(env, key, size) {
  for (let at = 0, n = 0; at + 16 <= size && n < 40; n++) {
    const b = new DataView(await (await env.BUCKET.get(key, { range: { offset: at, length: 16 } })).arrayBuffer());
    let len = b.getUint32(0); const type = String.fromCharCode(b.getUint8(4), b.getUint8(5), b.getUint8(6), b.getUint8(7));
    if (len === 1) len = Number(b.getBigUint64(8)); if (len === 0) len = size - at; if (len < 8) return 0;
    if (type === "moov") {
      const u = new Uint8Array(await (await env.BUCKET.get(key, { range: { offset: at, length: Math.min(len, 4096) } })).arrayBuffer()), v = new DataView(u.buffer);
      for (let i = 0; i < u.length - 40; i++) if (u[i] === 109 && u[i + 1] === 118 && u[i + 2] === 104 && u[i + 3] === 100) {
        const one = u[i + 4] === 1, scale = v.getUint32(i + (one ? 24 : 16)), d = one ? Number(v.getBigUint64(i + 28)) : v.getUint32(i + 20);
        return scale ? d / scale : 0;
      }
      return 0;
    }
    at += len;
  }
  return 0;
}

const busy = new Map();
function prepare(env, id) { if (!busy.has(id)) busy.set(id, copy(env, id).finally(() => busy.delete(id))); return busy.get(id); }
async function copy(env, id) {
  if (await env.BUCKET.head(quick(id))) return { ready: "quick" };
  let o = await env.BUCKET.head(full(id));
  if (!o) {
    const r = await fromDrive(id), size = Number(r.headers.get("Content-Length") || 0);
    if (!size || size > MAX_COPY) { await r.body.cancel(); return { ready: "drive", size }; }
    const type = r.headers.get("Content-Type") || "", pipe = new FixedLengthStream(size), done = r.body.pipeTo(pipe.writable);
    o = await env.BUCKET.put(full(id), pipe.readable, { httpMetadata: { contentType: /^video\//.test(type) && !/quicktime/.test(type) ? type : "video/mp4" } }); await done;
  }
  const out = { ready: "full", size: o.size, seconds: await seconds(env, full(id), o.size).catch(() => 0) };
  if (!env.MEDIA || o.size > MAX_QUICK || (await env.BUCKET.head(tried(id)))) return out;
  /* a lighter copy for phones, only when the video is short enough and heavy enough to need it. Tried once. */
  try {
    const s = out.seconds;
    if (s > 0 && s <= QUICK_SECONDS - 0.5 && (o.size * 8) / s > HEAVY) {
      const src = await env.BUCKET.get(full(id));
      const res = await env.MEDIA.input(src.body).transform({ width: 1920, height: 1920, fit: "scale-down" }).output({ mode: "video", time: "0s", duration: Math.ceil(s) + "s" }).response();
      const buf = res.ok ? await res.arrayBuffer() : null; out.quick = buf ? buf.byteLength : "status " + res.status;
      if (buf && buf.byteLength > 1e4 && buf.byteLength < o.size * 0.8) { await env.BUCKET.put(quick(id), buf, { httpMetadata: { contentType: "video/mp4" } }); out.ready = "quick"; }
    }
  } catch (e) { out.note = String(e.message || e); console.warn("quick copy", id, out.note); }
  await env.BUCKET.put(tried(id), JSON.stringify(out));
  return out;
}

/* a lighter copy made by the studio admin. Only the owner, or a team member with gallery access, can send one. */
async function isStaff(req) {
  const t = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim(); if (!t || t.length > 300) return false;
  if (t.startsWith("jpt_")) {
    const r = await fetch("https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/team", { method: "POST", headers: { "Content-Type": "application/json", "x-team-token": t }, body: '{"action":"me"}' }), me = r.ok ? (await r.json()).me : null;
    return !!me && !me.must_change && (me.perms || []).includes("gallery");
  }
  const r = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + t, "User-Agent": "jp-video", Accept: "application/vnd.github+json" } });
  return r.ok && !!(await r.json()).permissions?.push;
}
async function saveQuick(req, env, id) {
  if (!(await isStaff(req))) return json(env, { error: "Sign in to Studio Admin first." }, 401);
  const size = Number(req.headers.get("Content-Length") || 0), o = await env.BUCKET.head(full(id));
  if (req.headers.get("Content-Type") !== "video/mp4" || size < 1e4 || size > 100e6 || !o || size >= o.size) return json(env, { error: "That copy cannot be used." }, 400);
  await env.BUCKET.put(quick(id), req.body, { httpMetadata: { contentType: "video/mp4" } });
  return json(env, { ok: true, size });
}

async function play(req, env, ctx, id) {
  const range = req.headers.get("Range"), opt = range ? { range: req.headers } : {};
  const get = (k) => (req.method === "HEAD" ? env.BUCKET.head(k) : env.BUCKET.get(k, opt).catch(() => null));
  const small = await get(quick(id)), o = small || (await get(full(id)));
  const h = new Headers(head(env, { "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=3600" }));
  if (o) {
    h.set("Content-Type", o.httpMetadata?.contentType || "video/mp4"); h.set("ETag", o.httpEtag); h.set("X-Copy", small ? "quick" : "full");
    if (range && o.range && req.method !== "HEAD") {
      const from = o.range.suffix !== undefined ? Math.max(0, o.size - o.range.suffix) : o.range.offset || 0, len = Math.min(o.range.suffix ?? o.range.length ?? o.size - from, o.size - from);
      h.set("Content-Range", `bytes ${from}-${from + len - 1}/${o.size}`); h.set("Content-Length", String(len));
      return new Response(o.body, { status: 206, headers: h });
    }
    h.set("Content-Length", String(o.size)); return new Response(o.body || null, { headers: h });
  }
  ctx.waitUntil(prepare(env, id).catch((e) => console.warn("copy", id, e.message)));
  const r = await fromDrive(id, range || "bytes=0-");
  h.set("Content-Type", "video/mp4"); h.set("Cache-Control", "no-store"); h.set("X-Copy", "drive");
  for (const k of ["Content-Length", "Content-Range"]) if (r.headers.get(k)) h.set(k, r.headers.get(k));
  return new Response(req.method === "HEAD" ? null : r.body, { status: range ? r.status : 200, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), [, what, name = ""] = url.pathname.split("/"), id = name.replace(/\.mp4$/, "");
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: head(env, { "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT", "Access-Control-Allow-Headers": "Range, Content-Type, Authorization" }) });
    try {
      if (!ID.test(id) || !["v", "prepare", "quick"].includes(what)) return json(env, { error: "Not found." }, 404);
      if (!(await allowed(env, id))) return json(env, { error: "This video is not in a published gallery." }, 404);
      if (what === "quick") return req.method === "PUT" ? await saveQuick(req, env, id) : json(env, { error: "Not found." }, 404);
      if (what === "prepare") return req.method === "POST" ? json(env, await prepare(env, id)) : json(env, { error: "Not found." }, 404);
      if (req.method !== "GET" && req.method !== "HEAD") return json(env, { error: "Method not allowed." }, 405);
      return await play(req, env, ctx, id);
    } catch (e) { console.error(e.stack || e); return json(env, { error: "The video could not be loaded." }, 502); }
  },
  async scheduled(_, env) {
    const keep = await published(env, true); if (Date.now() - list.at > 60e3) return;
    let cursor; do { const l = await env.BUCKET.list({ cursor, limit: 500 }); const gone = l.objects.map((o) => o.key).filter((k) => !keep.has(k.split("/").pop().replace(/\.mp4$/, ""))); if (gone.length) await env.BUCKET.delete(gone); cursor = l.truncated ? l.cursor : null; } while (cursor);
  },
};
