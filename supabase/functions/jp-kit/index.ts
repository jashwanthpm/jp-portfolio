// The private equipment page for JP Studio. Owner only: the caller's GitHub key must be able to push to the portfolio repository.
// Visitors never call this: they read with the jp_kit_view database function and the key in their link.
import { createClient } from "npm:@supabase/supabase-js@2";
import { clean, newKey } from "./clean.ts";

const cors = { "Access-Control-Allow-Origin": "https://jp.sakkhi.co.in", "Access-Control-Allow-Headers": "x-gh-token, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", Vary: "Origin" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const COLS = "key,shared,data,rev,updated_at";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET" && req.method !== "POST") return J({ error: "Method not allowed" }, 405);
  try {
    const token = req.headers.get("x-gh-token") || "";
    if (!token || token.length > 300 || token.startsWith("jpt_")) return J({ error: "Only the owner can open this." }, 403);
    const g = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-kit" } });
    if (!g.ok || !(await g.json()).permissions?.push) return J({ error: "Only the owner can open this." }, 403);

    let { data: cur, error } = await db.from("jp_kit").select(COLS).eq("id", "kit").maybeSingle();
    if (error) throw error;
    if (!cur) {
      const made = await db.from("jp_kit").insert({ id: "kit", key: newKey() }).select(COLS).single();
      if (made.error) throw made.error;
      cur = made.data;
    }
    if (req.method === "GET") return J(cur);

    const text = await req.text();
    if (text.length > 200_000) return J({ error: "This list is too large to save." }, 413);
    let b: Record<string, unknown>; try { b = JSON.parse(text) || {}; } catch { return J({ error: "Bad request" }, 400); }
    const set: Record<string, unknown> = {};
    if (b.data !== undefined) { try { set.data = clean(b.data); } catch (e) { return J({ error: (e as Error).message }, 400); } }
    if (typeof b.shared === "boolean") set.shared = b.shared;
    if (b.newLink === true) set.key = newKey();
    if (!Object.keys(set).length) return J({ error: "Nothing to save" }, 400);
    const { data: hit, error: e2 } = await db.from("jp_kit").update({ ...set, rev: cur!.rev + 1, updated_at: new Date().toISOString() }).eq("id", "kit").eq("rev", Number(b.rev)).select(COLS);
    if (e2) throw e2;
    if (!hit?.length) return J({ error: "This list was changed on another screen. Reload to get the newest one." }, 409);
    return J(hit[0]);
  } catch (e) { console.error(e); return J({ error: "It could not be saved. Please try again." }, 500); }
});
