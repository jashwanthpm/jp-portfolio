// Payment plans and expenses for the Payments page.
// The owner (GitHub key that can push to the portfolio) and team members with Payments access may use it;
// members with view-only access can read, never change.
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

/* The GitHub check takes a moment, so a key that passed is trusted for five minutes. */
const good = new Map<string, number>();
async function allowed(token: string): Promise<"" | "edit" | "view"> {
  if (!token || token.length > 300) return "";
  const k = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (token.startsWith("jpt_")) {
    if (!/^jpt_[0-9a-f]{64}$/.test(token)) return "";
    const { data: s } = await db.from("team_sessions").select("expires_at,team_members(status,perms,must_change)").eq("token_hash", k).maybeSingle();
    const m = s?.team_members as unknown as { status: string; perms: string[]; must_change: boolean } | undefined;
    if (!s || !m || new Date(s.expires_at).getTime() <= Date.now() || m.status !== "active" || m.must_change) return "";
    return m.perms.includes("payments") ? "edit" : m.perms.includes("payments:view") ? "view" : "";
  }
  if ((good.get(k) || 0) > Date.now()) return "edit";
  const r = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-money" } });
  if (!r.ok || !(await r.json()).permissions?.push) return "";
  if (good.size > 50) good.clear();
  good.set(k, Date.now() + 300000);
  return "edit";
}

class Bad extends Error {}
const KINDS = ["team", "album", "travel", "gear", "software", "other"];
const text = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
const money = (v: unknown) => { const n = Math.round(Number(v) * 100) / 100; if (!(n > 0 && n < 1e9)) throw new Bad("Enter an amount."); return n; };
const day = (v: unknown) => { const s = String(v ?? ""); if (!/^20\d\d-\d\d-\d\d$/.test(s) || isNaN(Date.parse(s))) throw new Bad("Choose a date."); return s; };
const quoteId = (v: unknown) => { const s = String(v ?? "").trim(); if (!/^[\w-]{1,80}$/.test(s)) throw new Bad("That client could not be found."); return s; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  try {
    const who = await allowed(req.headers.get("x-gh-token") || "");
    if (!who) return J({ error: "Not allowed" }, 403);
    if (req.method === "GET") {
      const rows: unknown[] = [];
      for (let from = 0; from < 20000; from += 1000) {
        const { data, error } = await db.from("jp_expenses").select("id,spent_on,what,kind,amount,quote_id,client_name").order("spent_on", { ascending: false }).order("id").range(from, from + 999);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) break;
      }
      const { data: plans, error } = await db.from("jp_pay_plans").select("quote_id,stages").limit(1000);
      if (error) throw error;
      return J({ expenses: rows, plans: Object.fromEntries(plans.map((p) => [p.quote_id, p.stages])) });
    }
    if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
    if (who !== "edit") return J({ error: "You can view this, but not change it." }, 403);
    const b = await req.json();
    if (b.action === "plan") {
      const quote_id = quoteId(b.quote_id);
      if (!Array.isArray(b.stages) || !b.stages.length || b.stages.length > 12) throw new Bad("Add at least one payment.");
      const stages = b.stages.map((s: Record<string, unknown>) => ({ n: text(s.n, 60) || "Payment", a: money(s.a), d: s.d ? day(s.d) : "" }));
      const { error } = await db.from("jp_pay_plans").upsert({ quote_id, stages, updated_at: new Date().toISOString() });
      if (error) throw error;
      return J({ ok: true, stages });
    }
    if (b.action === "expense") {
      const row = { spent_on: day(b.spent_on), what: text(b.what, 120), kind: KINDS.includes(b.kind) ? b.kind : "other", amount: money(b.amount), quote_id: b.quote_id ? quoteId(b.quote_id) : null, client_name: b.quote_id ? text(b.client_name, 120) : "", updated_at: new Date().toISOString() };
      if (!row.what) throw new Bad("Write what it was for.");
      const q = b.id ? db.from("jp_expenses").update(row).eq("id", String(b.id)) : db.from("jp_expenses").insert(row);
      const { data, error } = await q.select("id,spent_on,what,kind,amount,quote_id,client_name").maybeSingle();
      if (error) throw error;
      if (!data) throw new Bad("That expense is no longer in the list.");
      return J({ expense: data });
    }
    if (b.action === "expense_delete") {
      const { error } = await db.from("jp_expenses").delete().eq("id", String(b.id || ""));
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
