// Client PIN for client galleries.
// The client opens the gallery with their own PIN and chooses which photos guests can see.
// Guests get the list of hidden photos so the gallery page can leave them out.
// The owner, and team members with Galleries access, set or remove the PIN.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://jp.sakkhi.co.in",
  "Access-Control-Allow-Headers": "content-type, x-gh-token, apikey, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin",
};
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, KEY, { auth: { persistSession: false } });
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const hash = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
/* slow on purpose, so a stolen table does not give the PINs away */
const pinHash = async (pin: string, salt: string) => {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256));
};
const same = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0); return d === 0; };
/* proof that the right PIN was typed. It stops working when the PIN is changed or removed. */
const tokenFor = async (id: string, pinhash: string) => {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("jp-client:" + id + ":" + pinhash)));
};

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
  const r = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-client" } });
  if (!r.ok || !(await r.json()).permissions?.push) return "";
  if (good.size > 50) good.clear();
  good.set(k, Date.now() + 300000);
  return "edit";
}

class Bad extends Error { constructor(m: string, public status = 400) { super(m); } }
const idOf = (v: unknown) => { const s = String(v ?? "").toLowerCase(); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)) throw new Bad("That gallery could not be found."); return s; };
const must = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };
async function hidden(id: string) {
  const L: string[] = [];
  for (let i = 0; i < 20000; i += 1000) {
    const d = must(await db.from("gallery_hidden").select("file").eq("id", id).order("file").range(i, i + 999)) || [];
    L.push(...d.map((x: { file: string }) => x.file));
    if (d.length < 1000) break;
  }
  return L;
}
const pinRow = async (id: string) => must(await db.from("gallery_client_pins").select("pin_salt,pin_hash").eq("id", id).maybeSingle()) as { pin_salt: string; pin_hash: string } | null;

/* wrong PINs: 8 in ten minutes from one place, 120 in ten minutes for one gallery */
const WINDOW = 600000;
async function tries(key: string) {
  const d = must(await db.from("gallery_pin_tries").select("n,since").eq("key", key).maybeSingle()) as { n: number; since: string } | null;
  return d && Date.now() - new Date(d.since).getTime() < WINDOW ? d : { n: 0, since: new Date().toISOString() };
}
async function wrong(keys: string[]) {
  for (const key of keys) { const t = await tries(key); await db.from("gallery_pin_tries").upsert({ key, n: t.n + 1, since: t.since }, { onConflict: "key" }); }
}

type Gal = { cpin?: string; cover?: string; photos?: string[]; sets?: { photos?: string[] }[] };
async function gallery(id: string): Promise<Gal | undefined> {
  const d = must(await db.from("jp_live").select("data").eq("id", "content").single()) as { data: { clients?: Gal[] } };
  return (d.data.clients || []).find((g) => g.cpin === id);
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const url = new URL(req.url);
    if (req.method === "GET") {
      if (!(await allowed(req.headers.get("x-gh-token") || ""))) return J({ error: "Not allowed" }, 403);
      const id = idOf(url.searchParams.get("id"));
      return J({ set: !!(await pinRow(id)), hidden: await hidden(id) });
    }
    if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
    let b: Record<string, unknown>;
    try { b = await req.json(); } catch { throw new Bad("Bad request"); }
    const id = idOf(b.id);

    if (b.action === "hidden") return J({ hidden: await hidden(id) });

    if (b.action === "open") {
      const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim();
      const mine = await hash(id + "|" + ip), all = "g:" + id;
      if ((await tries(mine)).n >= 8 || (await tries(all)).n >= 120) throw new Bad("Too many tries. Please wait ten minutes and try again.", 429);
      const pin = String(b.pin ?? "").trim(), row = await pinRow(id);
      if (!row || pin.length < 4 || pin.length > 10 || !same(await pinHash(pin, row.pin_salt), row.pin_hash)) {
        await wrong([mine, all]);
        return J({ error: "That PIN is not correct." }, 403);
      }
      await db.from("gallery_pin_tries").delete().eq("key", mine);
      return J({ token: await tokenFor(id, row.pin_hash), hidden: await hidden(id) });
    }

    if (b.action === "hide") {
      const row = await pinRow(id);
      if (!row || !same(String(b.token ?? ""), await tokenFor(id, row.pin_hash))) return J({ error: "Please enter your client PIN again.", again: true }, 403);
      const want = Array.isArray(b.files) ? [...new Set(b.files.filter((x): x is string => typeof x === "string" && x.length <= 500))].slice(0, 5000) : [];
      if (!want.length) throw new Bad("Choose a photo first.");
      if (b.on === false) {
        for (let i = 0; i < want.length; i += 40) must(await db.from("gallery_hidden").delete().eq("id", id).in("file", want.slice(i, i + 40)));
      } else {
        const g = await gallery(id);
        if (!g) throw new Bad("That gallery could not be found.");
        const have = new Set([...(g.photos || []), ...(g.sets || []).flatMap((s) => s.photos || [])]), cover = g.cover || (g.photos || [])[0];
        const rows = want.filter((f) => have.has(f) && f !== cover).map((file) => ({ id, file }));
        for (let i = 0; i < rows.length; i += 500) must(await db.from("gallery_hidden").upsert(rows.slice(i, i + 500), { onConflict: "id,file", ignoreDuplicates: true }));
      }
      return J({ hidden: await hidden(id) });
    }

    if (b.action === "setpin" || b.action === "clearpin") {
      if ((await allowed(req.headers.get("x-gh-token") || "")) !== "edit") return J({ error: "Not allowed" }, 403);
      if (b.action === "clearpin") { must(await db.from("gallery_client_pins").delete().eq("id", id)); return J({ ok: true }); }
      const pin = String(b.pin ?? "").trim();
      if (pin.length < 4 || pin.length > 10) throw new Bad("The PIN must be 4 to 10 characters.");
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
      must(await db.from("gallery_client_pins").upsert({ id, pin_salt: salt, pin_hash: await pinHash(pin, salt), updated_at: new Date().toISOString() }, { onConflict: "id" }));
      await db.from("gallery_pin_tries").delete().eq("key", "g:" + id);
      return J({ ok: true });
    }
    throw new Bad("Bad request");
  } catch (e) {
    if (e instanceof Bad) return J({ error: e.message }, e.status);
    console.error(e);
    return J({ error: "This did not work. Please try again." }, 500);
  }
}
Deno.serve(handle);
