// Usage & limits for JP Studio. Owner only: the caller's GitHub key must be able to push to the portfolio repository.
// The read-only keys live here as secrets and are never sent to the browser.
import { createClient } from "npm:@supabase/supabase-js@2";
import { cloudflare, cycle, github, type Item, keyProblem, manualEgress, type Reading, REPO, supabase, supabaseLocal } from "./core.ts";

const cors = { "Access-Control-Allow-Origin": "https://jp.sakkhi.co.in", "Access-Control-Allow-Headers": "x-gh-token, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", Vary: "Origin" };
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "GET" && req.method !== "POST") return J({ error: "Method not allowed" }, 405);
  try {
    const token = req.headers.get("x-gh-token") || "";
    if (!token || token.length > 300 || token.startsWith("jpt_")) return J({ error: "Only the owner can see this." }, 403);
    const g = await fetch("https://api.github.com/repos/" + REPO, { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-usage" } }), repo = g.ok ? await g.json() : null;
    if (!repo?.permissions?.push) return J({ error: "Only the owner can see this." }, 403);

    // The owner types this month's egress from Supabase's own page.
    const now = new Date(), post = req.method === "POST";
    if (post) {
      const gb = (await req.json().catch(() => ({})))?.egress;
      if (typeof gb !== "number" || !Number.isFinite(gb) || gb < 0 || gb > 1000) return J({ error: "Type the number in GB, for example 1.25." }, 400);
      const { error } = await db.from("jp_usage").upsert({ id: "egress", data: { gb, at: now.toISOString() }, at: now.toISOString() });
      if (error) throw error;
    }

    // Numbers are kept for 30 minutes, so opening the studio often costs almost nothing. "Check now" waits one minute.
    const fresh = new URL(req.url).searchParams.has("fresh");
    const { data: saved } = await db.from("jp_usage").select("data,at").eq("id", "latest").maybeSingle();
    if (!post && saved && +now - +new Date(saved.at) < (fresh ? 60e3 : 30 * 60e3)) return J(saved.data);

    const sb = (Deno.env.get("USAGE_SB_KEY") || "").trim(), cf = (Deno.env.get("USAGE_CF_KEY") || "").trim(), c = cycle(now);
    const local = async () => {
      const [l, r] = await Promise.all([db.rpc("jp_usage_local"), db.from("jp_usage").select("data").eq("id", "egress").maybeSingle()]);
      return [manualEgress((r.data?.data as Reading) || null, now), ...supabaseLocal(l.data, now)];
    };
    const part = async (on: boolean, run: () => Promise<Item[]>, off: () => Promise<Item[]>) => {
      if (!on) return { state: "off", items: await off().catch(() => []) };
      try { const items = await run(); const bad = items.every((i) => i.error); return { state: bad ? "error" : "on", error: bad ? items[0]?.error : undefined, items: bad ? await off().catch(() => []) : items }; }
      catch (e) { return { state: "error", error: (e as Error).message, items: await off().catch(() => []) }; }
    };
    // "manual": the automatic monthly numbers are not available, so the page asks for the one that matters.
    const auto = async () => {
      const own = { state: "manual", items: await local().catch(() => []) as Item[] };
      if (!sb) return own;
      const items = await supabase(fetch, sb, now).catch(() => [] as Item[]);
      if (items.some((i) => i.used !== null)) return { state: "on", items };
      const problem = await keyProblem(fetch, sb);
      return problem ? { ...own, error: problem } : own;
    };
    const [s, k, h] = await Promise.all([auto(), part(!!cf, () => cloudflare(fetch, cf, now), async () => []), part(true, () => github(fetch, token, repo, now), async () => [])]);
    const data = { at: now.toISOString(), cycle: { start: c.start, end: c.end }, services: { supabase: s, cloudflare: k, github: h } };
    await db.from("jp_usage").upsert({ id: "latest", data, at: data.at });
    return J(data);
  } catch (e) { console.error(e); return J({ error: "Usage could not be checked. Please try again." }, 500); }
});
