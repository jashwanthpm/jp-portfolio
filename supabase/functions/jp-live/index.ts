// Instant publishing for the JP website.
// Only someone whose GitHub key can push to the portfolio repository may write here
// or a signed-in team member who may edit Galleries or the Website may write here. View-only members can read it.
// Visitors never call this: they read with the jp_live_head / jp_live_content functions.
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
const MAX = 6 * 1024 * 1024;

/* The GitHub check takes a moment, so a key that passed is trusted for five minutes. */
const good = new Map<string, number>();
type Who = "" | "owner" | "team" | "site" | "view"; // site: may edit the website but not the client galleries
async function allowed(token: string): Promise<Who> {
  if (!token || token.length > 300) return "";
  const k = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (token.startsWith("jpt_")) {
    if (!/^jpt_[0-9a-f]{64}$/.test(token)) return "";
    const { data: s } = await db.from("team_sessions").select("expires_at,team_members(status,perms,must_change)").eq("token_hash", k).maybeSingle();
    const m = s?.team_members as unknown as { status: string; perms: string[]; must_change: boolean } | undefined;
    if (!s || !m || new Date(s.expires_at).getTime() <= Date.now() || m.status !== "active" || m.must_change) return "";
    return m.perms.includes("gallery") ? "team" : m.perms.includes("website") ? "site" : m.perms.some((p) => p === "gallery:view" || p === "website:view") ? "view" : "";
  }
  if ((good.get(k) || 0) > Date.now()) return "owner";
  const r = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-live" } });
  if (!r.ok || !(await r.json()).permissions?.push) return "";
  if (good.size > 50) good.clear();
  good.set(k, Date.now() + 300000);
  return "owner";
}

/* Team members may change words and pictures, never add code (same rule as the "team" function). */
const RISKY = [/<\s*\/?\s*(script|iframe|object|embed|svg|math|base|form|meta|link|style)\b/i, /<[a-z][^>]*[\s/]on[a-z]+\s*=/i, /["'`]\s*\/?\s*on[a-z]+\s*=/i, /javascript\s*:/i, /data\s*:\s*text\/html/i];
function strings(v: unknown, out: string[] = []) {
  if (typeof v === "string") out.push(v);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); strings(x, out); }
  return out;
}
async function addsCode(d: unknown) {
  const bad = strings(d).filter((s) => RISKY.some((r) => r.test(s)));
  if (!bad.length) return "";
  const r = await fetch("https://raw.githubusercontent.com/jashwanthpm/jp-portfolio/main/content.json");
  const before = new Set(r.ok ? strings(await r.json()) : []);
  return bad.find((s) => !before.has(s)) || "";
}

async function readText(req: Request, gz: boolean) {
  if (Number(req.headers.get("content-length") || 0) > MAX) return null;
  const s = gz ? req.body!.pipeThrough(new DecompressionStream("gzip")) : req.body!;
  const parts: Uint8Array[] = []; let n = 0;
  for await (const c of s as unknown as AsyncIterable<Uint8Array>) { n += c.byteLength; if (n > MAX) return null; parts.push(c); }
  const all = new Uint8Array(n); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.byteLength; }
  return new TextDecoder().decode(all);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const who = await allowed(req.headers.get("x-gh-token") || "");
    if (!who) return J({ error: "Not allowed" }, 403);
    const url = new URL(req.url);

    if (req.method === "GET") {
      const cols = url.searchParams.get("full") ? "rev,synced,git_sha,updated_at,data" : "rev,synced,git_sha,updated_at";
      const { data, error } = await db.from("jp_live").select(cols).eq("id", "content").maybeSingle();
      if (error) throw error;
      return J(data || { rev: 0, synced: true, git_sha: null });
    }
    if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
    if (who === "view") return J({ error: "You can view this, but not change it." }, 403);

    // GitHub now holds this version as well.
    if (url.searchParams.get("synced")) {
      const b = await req.json(), rev = Number(b.rev), sha = String(b.sha || "");
      if (!Number.isSafeInteger(rev) || !/^[0-9a-f]{40}$/.test(sha)) return J({ error: "Bad request" }, 400);
      const { data, error } = await db.from("jp_live").update({ synced: true, git_sha: sha }).eq("id", "content").eq("rev", rev).select("rev");
      if (error) throw error;
      return J({ ok: true, current: !!data?.length });
    }

    const base = Number(url.searchParams.get("base") || 0);
    const text = await readText(req, url.searchParams.get("gz") === "1");
    if (text === null) return J({ error: "This is too large to publish." }, 413);
    let d: Record<string, unknown>;
    try { d = JSON.parse(text); } catch { return J({ error: "The website content could not be read." }, 400); }
    // Never let a broken or half-empty save replace the website.
    if (!d || typeof d !== "object" || Array.isArray(d) || !Array.isArray(d.clients) || typeof d.name !== "string" || !Array.isArray(d.heroPics)) return J({ error: "The website content looks incomplete, so it was not published." }, 400);

    if (who !== "owner") {
      const bad = await addsCode(d);
      if (bad) return J({ error: "Code is not allowed in website text: " + bad.slice(0, 60) }, 403);
    }

    const { data: cur, error: e1 } = await db.from("jp_live").select(who === "site" ? "rev,data" : "rev").eq("id", "content").maybeSingle() as { data: { rev: number; data?: Record<string, unknown> } | null; error: unknown };
    if (e1) throw e1;
    if (who === "site" && cur?.data) d.clients = cur.data.clients; // galleries stay exactly as they are
    if (cur && cur.rev !== base) return J({ error: "Someone published just now.", rev: cur.rev }, 409);
    const rev = Math.max(Date.now(), (cur?.rev || 0) + 1);
    d._rev = rev;
    const row = { rev, data: d, synced: false, updated_at: new Date().toISOString() };
    if (!cur) {
      const { error } = await db.from("jp_live").insert({ id: "content", ...row });
      if (error) return J({ error: "Someone published just now." }, 409);
    } else {
      const { data: hit, error } = await db.from("jp_live").update(row).eq("id", "content").eq("rev", base).select("rev");
      if (error) throw error;
      if (!hit?.length) return J({ error: "Someone published just now." }, 409);
    }
    return J({ ok: true, rev });
  } catch (e) {
    console.error(e);
    return J({ error: "Could not publish. Please try again." }, 500);
  }
});
