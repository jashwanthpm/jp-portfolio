// Guest photo finder.
// Guests: send the number code of their own face (made on their phone) and get back only the photos it matches. The code is never saved.
// Owner, and team members with Galleries access: prepare a gallery, switch the finder on or off, delete the face data.
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://jp.sakkhi.co.in";
const cors = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "content-type, x-gh-token, apikey, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, "0")).join("");

const good = new Map<string, number>();
async function allowed(token: string): Promise<"" | "edit" | "view"> {
  if (!token || token.length > 300) return "";
  const k = await hash(token);
  if (token.startsWith("jpt_")) {
    if (!/^jpt_[0-9a-f]{64}$/.test(token)) return "";
    const { data: s } = await db.from("team_sessions").select("expires_at,team_members(status,perms,must_change)").eq("token_hash", k).maybeSingle();
    const m = s?.team_members as unknown as { status: string; perms: string[]; must_change: boolean } | undefined;
    if (!s || !m || new Date(s.expires_at).getTime() <= Date.now() || m.status !== "active" || m.must_change) return "";
    return m.perms.includes("gallery") ? "edit" : m.perms.includes("gallery:view") ? "view" : "";
  }
  if ((good.get(k) || 0) > Date.now()) return "edit";
  const r = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-faces" } });
  if (!r.ok || !(await r.json()).permissions?.push) return "";
  if (good.size > 50) good.clear();
  good.set(k, Date.now() + 300000);
  return "edit";
}

class Bad extends Error {}
type Gal = { slug: string; cpin?: string; name: string; date?: string; cover?: string; photos: string[]; sets?: { id: string; name: string; photos: string[] }[]; download?: string; wmOn?: boolean; wmDl?: boolean; finder?: boolean; off?: boolean; names?: Record<string, string> };
type Site = { clients: Gal[]; cloud?: Gal[]; hi?: Record<string, string>; names?: Record<string, string>; dims?: Record<string, number[]>; videos?: Record<string, string>; focus?: Record<string, string>; phone?: string; cloudSettings?: { watermark?: unknown } };
let site: Site | null = null, siteAt = 0;
async function content(fresh = false): Promise<Site> {
  if (site && !fresh && Date.now() - siteAt < 60000) return site;
  const { data, error } = await db.from("jp_live").select("data").eq("id", "content").single();
  if (error) throw error;
  siteAt = Date.now();
  return site = data.data as Site;
}
const gallery = (c: Site, slug: string) => (c.clients || []).find((g) => g.slug === slug) || (c.cloud || []).find((g) => g.slug === slug);
const slugOf = (v: unknown) => { const s = String(v ?? ""); if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(s)) throw new Bad("That gallery could not be found."); return s; };
const code = (v: unknown) => {
  if (!Array.isArray(v) || v.length !== 128 || !v.every((x) => typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 1)) throw new Bad("The photo could not be read. Please try again.");
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  if (n < 0.9 || n > 1.1) throw new Bad("The photo could not be read. Please try again.");
  return "[" + v.map((x) => (x / n).toFixed(5)).join(",") + "]";
};
/* Photos that guests may see: in the live gallery today, not a video, not in a folder that was left out. */
function open(c: Site, g: Gal, skip: string[]) {
  const all = g.sets?.length ? g.sets.filter((s) => !skip.includes(s.id)).flatMap((s) => s.photos || []) : g.photos || [];
  const out = new Set(g.sets?.length ? g.sets.filter((s) => skip.includes(s.id)).flatMap((s) => s.photos || []) : []);
  return new Set(all.filter((p) => !out.has(p) && !c.videos?.[p] && !p.startsWith("https://files.sakkhi.co.in")));
}
async function all<T>(q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const L: T[] = [];
  for (let i = 0; i < 50000; i += 1000) { const { data, error } = await q(i, i + 999); if (error) throw error; L.push(...data!); if (data!.length < 1000) break; }
  return L;
}
const COLS = "slug,key,is_on,can_download,skip_folders,updated_at";
async function row(slug: string, make = false) {
  const { data, error } = await db.from("jp_face_sets").select(COLS).eq("slug", slug).maybeSingle();
  if (error) throw error;
  if (data || !make) return data;
  const key = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => "abcdefghjkmnpqrstuvwxyz23456789"[x % 31]).join("");
  const { error: e } = await db.from("jp_face_sets").upsert({ slug, key }, { onConflict: "slug", ignoreDuplicates: true });
  if (e) throw e;
  return row(slug);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const url = new URL(req.url);
    const guest = async (k: unknown) => {
      const key = String(k ?? "");
      if (!/^[a-z2-9]{12}$/.test(key)) return null;
      const { data, error } = await db.from("jp_face_sets").select(COLS).eq("key", key).eq("is_on", true).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const c = await content(), g = gallery(c, data.slug);
      return g && !g.off ? { s: data, c, g } : null;
    };
    const closed = () => J({ error: "This link is not open. Please ask the person who sent it.", closed: true }, 404);

    if (req.method === "GET" && url.searchParams.has("k")) {
      const x = await guest(url.searchParams.get("k"));
      if (!x) return closed();
      return J({ name: x.g.name, date: x.g.date || "", cover: x.g.cover || x.g.photos?.[0] || "", focus: x.c.focus?.[x.g.cover || ""] || "", download: x.s.can_download, phone: x.c.phone || "", wm: x.g.wmOn || x.g.wmDl ? x.c.cloudSettings?.watermark || null : null, wmOn: !!x.g.wmOn, wmDl: !!x.g.wmDl });
    }

    const b = req.method === "POST" ? await req.json() : {};
    if (req.method === "POST" && b.action === "find") {
      /* inside a client gallery: open when the live gallery has the finder switched on */
      const inside = async () => {
        const slug = slugOf(b.g);
        let c = await content(), g = gallery(c, slug);
        if (!g?.finder && Date.now() - siteAt > 5000) { c = await content(true); g = gallery(c, slug); }
        const s = g?.finder && !g.off ? await row(slug) : null;
        return s ? { s, c, g: g! } : null;
      };
      const x = b.g ? await inside() : await guest(b.k);
      if (!x) return closed();
      const v = code(b.v);
      /* one internet address may search 150 times in ten minutes, enough for a full wedding hall on the same Wi-Fi */
      const who = "face:" + (await hash((req.headers.get("x-forwarded-for") || "").split(",")[0].trim() + new Date().toISOString().slice(0, 10))).slice(0, 24);
      const { count } = await db.from("team_attempts").select("id", { count: "exact", head: true }).eq("key", who).gte("at", new Date(Date.now() - 600000).toISOString());
      if ((count || 0) >= 150) return J({ error: "Many people are searching right now. Please try again in a few minutes." }, 429);
      await Promise.all([db.from("team_attempts").insert({ key: who }), db.from("team_attempts").delete().like("key", "face:%").lt("at", new Date(Date.now() - 3600000).toISOString())]);
      const { data, error } = await db.rpc("jp_face_find", { p_slug: x.s.slug, p_v: v, p_min: 0.4 });
      if (error) throw error;
      const ok = open(x.c, x.g, x.s.skip_folders);
      /* the separate guest link never shows what the client has hidden from guests */
      if (!b.g && x.g.cpin) {
        const H = await all<{ file: string }>((a, z) => db.from("gallery_hidden").select("file").eq("id", x.g.cpin!).order("file").range(a, z));
        H.forEach((h) => ok.delete(h.file));
      }
      const std = !x.g.download || ["std", "off"].includes(x.g.download);
      const photos = (data as { photo: string; score: number }[]).filter((r) => ok.has(r.photo)).map((r) => ({
        p: r.photo, sure: r.score >= 0.5, ...(b.g ? {} : { size: x.c.dims?.[r.photo] || null }),
        ...(!b.g && x.s.can_download ? { o: std ? r.photo : x.c.hi?.[r.photo] || r.photo, n: String(x.g.names?.[r.photo] || x.c.names?.[r.photo] || "").split(/[\\/]/).pop() } : {}),
      }));
      return J({ photos });
    }

    const who = await allowed(req.headers.get("x-gh-token") || "");
    if (!who) return J({ error: "Not allowed" }, 403);
    if (req.method === "GET") {
      const slug = slugOf(url.searchParams.get("slug"));
      const day = new Date(Date.now() - 86400000).toISOString();
      if (who === "edit") { /* face data goes away with a deleted gallery */
        const { data: old } = await db.from("jp_face_sets").select("slug").lt("updated_at", day).limit(500);
        if (old?.length) {
          const c = await content(true), gone = c.clients?.length ? old.filter((o) => !gallery(c, o.slug)).map((o) => o.slug) : [];
          if (gone.length) await db.from("jp_face_sets").delete().in("slug", gone);
        }
      }
      const s = await row(slug);
      if (!s) return J({ on: false, download: true, skip: [], key: "", done: [], faces: 0 });
      const L = await all<{ photo: string; faces: number }>((a, z) => db.from("jp_face_photos").select("photo,faces").eq("slug", slug).order("photo").range(a, z));
      return J({ on: s.is_on, download: s.can_download, skip: s.skip_folders, key: s.key, done: L.map((r) => r.photo), faces: L.reduce((n, r) => n + r.faces, 0) });
    }
    if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
    if (who !== "edit") return J({ error: "You can view this, but not change it." }, 403);
    const slug = slugOf(b.slug), now = new Date().toISOString();

    if (b.action === "set") {
      await row(slug, true);
      const u: Record<string, unknown> = { updated_at: now };
      if (typeof b.on === "boolean") u.is_on = b.on;
      if (typeof b.download === "boolean") u.can_download = b.download;
      if (Array.isArray(b.skip)) u.skip_folders = b.skip.slice(0, 200).map((x: unknown) => String(x).slice(0, 60));
      const { data, error } = await db.from("jp_face_sets").update(u).eq("slug", slug).select(COLS).single();
      if (error) throw error;
      return J({ on: data.is_on, download: data.can_download, skip: data.skip_folders, key: data.key });
    }
    if (b.action === "add") {
      if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) throw new Bad("Nothing to save.");
      const items = new Map<string, string[]>();
      for (const i of b.items) {
        const p = String(i?.photo ?? "");
        if (!p || p.length > 500 || !Array.isArray(i.faces) || i.faces.length > 80) throw new Bad("Nothing to save.");
        items.set(p, i.faces.map(code));
      }
      await row(slug, true);
      const photos = [...items.keys()];
      const { error: e0 } = await db.from("jp_face_photos").delete().eq("slug", slug).in("photo", photos);
      if (e0) throw e0;
      const { error: e1 } = await db.from("jp_face_photos").insert(photos.map((photo) => ({ slug, photo, faces: items.get(photo)!.length })));
      if (e1) throw e1;
      const F = photos.flatMap((photo) => items.get(photo)!.map((v) => ({ slug, photo, v })));
      if (F.length) {
        const { error } = await db.from("jp_faces").insert(F);
        if (error) { await db.from("jp_face_photos").delete().eq("slug", slug).in("photo", photos); throw error; }
      }
      await db.from("jp_face_sets").update({ updated_at: now }).eq("slug", slug);
      return J({ ok: true });
    }
    if (b.action === "clear") {
      const { error } = await db.from("jp_face_sets").delete().eq("slug", slug);
      if (error) throw error;
      return J({ ok: true });
    }
    throw new Bad("Unknown action.");
  } catch (e) {
    if (e instanceof Bad) return J({ error: e.message }, 400);
    console.error(e);
    return J({ error: "Something went wrong. Please try again." }, 500);
  }
});
