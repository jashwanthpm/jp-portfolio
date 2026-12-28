import { createClient } from "npm:@supabase/supabase-js@2";

// The studio's client address book. Owner only: the caller's GitHub token must be able to push to the portfolio repo.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-gh-token, apikey, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const J = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const txt = (s: unknown, n: number) => (typeof s === "string" && s.trim() ? s.trim().slice(0, n) : null);
const okId = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const t = req.headers.get("x-gh-token") || "";
  if (!t) return J({ error: "Not allowed" }, 403);
  const g = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", {
    headers: { Authorization: "Bearer " + t, "User-Agent": "client-contacts" },
  });
  const repo = g.ok ? await g.json() : null;
  if (!repo?.permissions?.push) return J({ error: "Not allowed" }, 403);

  if (req.method === "GET") {
    const [c, e] = await Promise.all([
      db.from("client_contacts").select("id,name,phone,email,note,galleries,source,first_seen,last_seen").order("last_seen", { ascending: false }).limit(5000),
      db.from("gallery_emails").select("id,gallery_slug,gallery_name,email,visitor_name,phone,created_at").not("email", "is", null).order("created_at", { ascending: false }).limit(5000),
    ]);
    if (c.error || e.error) { console.error(c.error || e.error); return J({ error: "Could not read the list" }, 500); }
    return J({ contacts: c.data, emails: e.data });
  }
  if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return J({ error: "Bad request" }, 400); }

  if (b.action === "save") {
    const v = { name: txt(b.name, 100), phone: txt(b.phone, 30), email: txt(b.email, 254)?.toLowerCase() ?? null, note: txt(b.note, 1000), updated_at: new Date().toISOString() };
    if (!v.name && !v.phone && !v.email) return J({ error: "Add a name, phone or email" }, 400);
    if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return J({ error: "That email does not look right" }, 400);
    const q = okId(b.id)
      ? db.from("client_contacts").update(v).eq("id", b.id as string)
      : db.from("client_contacts").insert({ ...v, source: "manual" });
    const { data, error } = await q.select("id,name,phone,email,note,galleries,source,first_seen,last_seen").single();
    if (error) { console.error(error); return J({ error: "Could not save the contact" }, 500); }
    return J({ contact: data });
  }
  if (b.action === "delete") {
    if (!okId(b.id)) return J({ error: "Bad contact" }, 400);
    const { error } = await db.from("client_contacts").delete().eq("id", b.id as string);
    if (error) { console.error(error); return J({ error: "Could not delete the contact" }, 500); }
    return J({ ok: true });
  }
  return J({ error: "Unknown action" }, 400);
});
