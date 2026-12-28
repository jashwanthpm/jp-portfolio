/* JP gallery videos.
   GET /v/<driveId>.mp4      the video: the light copy, or straight from Google Drive until that copy is ready.
   GET /clip/<driveId>.mp4   a few silent seconds, for the moving tile in the gallery.
   GET /status/<driveId>     which of the two are ready.
   /up/<driveId>/<v|clip>    where the GitHub job "Videos" sends the copies it makes. Nobody else can.
   Copies are kept in Asia and at the Cloudflare location nearest to the viewer. Google Drive is never changed. */
const ID = /^[\w-]{20,80}$/, REPO = "jashwanthpm/jp-portfolio", ISS = "https://token.actions.githubusercontent.com";
const drive = (id) => `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
const head = (env, more = {}) => ({ "Access-Control-Allow-Origin": env.SITE, "Cross-Origin-Resource-Policy": "same-site", "X-Content-Type-Options": "nosniff", Vary: "Origin", ...more });
const json = (env, b, status = 200) => new Response(JSON.stringify(b), { status, headers: head(env, { "Content-Type": "application/json", "Cache-Control": "no-store" }) });

/* Drive is only streamed for videos in a published gallery */
let list = { at: 0, ids: null };
async function published(env, fresh) {
  if (!fresh && list.ids && Date.now() - list.at < 60e3) return list.ids;
  const r = await fetch(env.LIST_URL, { method: "POST", headers: { "Content-Type": "application/json", apikey: env.LIVE_KEY }, body: "{}", signal: AbortSignal.timeout(8000) });
  const j = r.ok ? await r.json() : null;
  if (!Array.isArray(j)) { if (list.ids) return list.ids; throw Error("video list " + r.status); }
  list = { at: Date.now(), ids: new Set(j) }; return list.ids;
}
const allowed = async (env, id) => (await published(env)).has(id) || (Date.now() - list.at > 4000 && (await published(env, true)).has(id));

/* the GitHub job proves who it is with a signed token from GitHub, so no password is stored anywhere */
const un = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function fromGitHub(req) {
  try {
    const [h, p, s] = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").split("."), td = new TextDecoder(), H = JSON.parse(td.decode(un(h))), c = JSON.parse(td.decode(un(p)));
    if (H.alg !== "RS256" || c.iss !== ISS || c.aud !== "jp-video" || c.repository !== REPO || c.ref !== "refs/heads/main" || !(c.exp > Date.now() / 1000)) return false;
    const jwk = (await (await fetch(ISS + "/.well-known/jwks", { cf: { cacheTtl: 3600 } })).json()).keys.find((k) => k.kid === H.kid); if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, un(s), new TextEncoder().encode(h + "." + p));
  } catch { return false; }
}
async function upload(req, env, url, key) {
  if (!(await fromGitHub(req))) return json(env, { error: "Not allowed." }, 401);
  const q = url.searchParams, u = q.get("upload");
  if (req.method === "POST" && !u) return json(env, { upload: (await env.BUCKET.createMultipartUpload(key, { httpMetadata: { contentType: "video/mp4" } })).uploadId });
  const m = env.BUCKET.resumeMultipartUpload(key, u);
  if (req.method === "PUT") return json(env, await m.uploadPart(Number(q.get("part")), req.body));
  const o = await m.complete(await req.json()); return json(env, { ok: true, size: o.size });
}

async function play(req, env, ctx, id, kind) {
  const range = req.headers.get("Range"), key = `${kind}/${id}.mp4`, at = `https://video.sakkhi.co.in/${key}`;
  const near = req.method === "GET" ? await caches.default.match(new Request(at, range ? { headers: { Range: range } } : {})) : null;
  if (near) { const r = new Response(near.body, near); r.headers.set("X-From", "near"); return r; }
  const o = req.method === "HEAD" ? await env.BUCKET.head(key) : await env.BUCKET.get(key, range ? { range: req.headers } : {});
  const h = new Headers(head(env, { "Accept-Ranges": "bytes", "Content-Type": "video/mp4", "Cache-Control": "public, max-age=86400" }));
  if (o) {
    h.set("ETag", o.httpEtag); h.set("X-From", "store");
    if (req.method === "GET" && o.size < 400e6) ctx.waitUntil(env.BUCKET.get(key).then((f) => { const k = new Headers(h); k.set("Content-Length", String(f.size)); return caches.default.put(new Request(at), new Response(f.body, { headers: k })); }).catch(() => {}));
    if (range && o.range && req.method === "GET") {
      const from = o.range.suffix !== undefined ? Math.max(0, o.size - o.range.suffix) : o.range.offset || 0, len = Math.min(o.range.suffix ?? o.range.length ?? o.size - from, o.size - from);
      h.set("Content-Range", `bytes ${from}-${from + len - 1}/${o.size}`); h.set("Content-Length", String(len));
      return new Response(o.body, { status: 206, headers: h });
    }
    h.set("Content-Length", String(o.size)); return new Response(o.body || null, { headers: h });
  }
  if (kind === "clip" || !(await allowed(env, id))) return json(env, { error: "This video is not ready." }, 404);
  const r = await fetch(drive(id), { headers: { Range: range || "bytes=0-" } });
  if (!r.ok || /text\/html/.test(r.headers.get("Content-Type") || "")) { await r.body?.cancel(); throw Error("Google Drive did not send the video (" + r.status + ")"); }
  h.set("Cache-Control", "no-store"); h.set("X-From", "drive");
  for (const k of ["Content-Length", "Content-Range"]) if (r.headers.get(k)) h.set(k, r.headers.get(k));
  return new Response(req.method === "HEAD" ? null : r.body, { status: range ? r.status : 200, headers: h });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), [, what, name = "", kind] = url.pathname.split("/"), id = name.replace(/\.mp4$/, ""), m = req.method;
    if (m === "OPTIONS") return new Response(null, { status: 204, headers: head(env, { "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Allow-Headers": "Range" }) });
    try {
      if (ID.test(id)) {
        if ((what === "v" || what === "clip") && (m === "GET" || m === "HEAD")) return await play(req, env, ctx, id, what);
        if (what === "status" && m === "GET") { const [v, c] = await Promise.all([env.BUCKET.head(`v/${id}.mp4`), env.BUCKET.head(`clip/${id}.mp4`)]); return json(env, { video: v ? v.size : 0, clip: c ? c.size : 0 }); }
        if (what === "up" && (kind === "v" || kind === "clip") && (m === "POST" || m === "PUT")) return await upload(req, env, url, `${kind}/${id}.mp4`);
      }
      return json(env, { error: "Not found." }, 404);
    } catch (e) { console.error(e.stack || e); return json(env, { error: "The video could not be loaded." }, 502); }
  },
  /* every night: remove copies of videos that no published gallery uses */
  async scheduled(_, env) {
    const keep = await published(env, true); if (Date.now() - list.at > 60e3) return;
    let cursor; do { const l = await env.BUCKET.list({ cursor, limit: 500 }); const gone = l.objects.map((o) => o.key).filter((k) => !keep.has(k.split("/").pop().replace(/\.mp4$/, ""))); if (gone.length) await env.BUCKET.delete(gone); cursor = l.truncated ? l.cursor : null; } while (cursor);
  },
};
