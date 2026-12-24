import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const ALLOWED_ORIGIN = "https://jp.sakkhi.co.in";
const NOTIFY_TO = "jashwanthjp18@gmail.com";
const NOTIFY_FROM = "JP Portfolio <enquiries@notify.sakkhi.co.in>";
const TABLE = "enquiries";
const ALLOWED_STATUS = new Set(["new","contacted","quoted","follow_up","booked","lost","blocked"]);
const PUBLIC_FIELDS = ["name","phone","email","instagram","occasion","looking_for","event_date","days","venue","brand","budget","found_via","message","source","client_ref"];
const ADMIN_FIELDS = [...PUBLIC_FIELDS,"status","notes","follow_up_on","quote_ref","quote_amount","notification_dismissed"];

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Vary": "Origin"
    }
  });
}
function pick(input: Record<string, unknown>, fields: string[]) {
  const out: Record<string, unknown> = {};
  for (const key of fields) if (input[key] !== undefined) out[key] = input[key];
  return out;
}
function esc(v: unknown) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
}
async function sendEnquiryEmail(row: Record<string, unknown>, id: string | null) {
  if (!RESEND_API_KEY) return { sent: false, reason: "RESEND_API_KEY is not configured" };
  const fields: [string,string][] = [
    ["Name", String(row.name || "")],
    ["Phone", String(row.phone || "")],
    ["Email", String(row.email || "")],
    ["Occasion", String(row.occasion || "")],
    ["Looking for", String(row.looking_for || "")],
    ["Event date", String(row.event_date || "Not fixed yet")],
    ["Days", String(row.days || "")],
    ["Venue", String(row.venue || "")],
    ["Brand", String(row.brand || "")],
    ["Budget", String(row.budget || "")],
    ["Instagram", String(row.instagram || "")],
    ["Found via", String(row.found_via || "")],
    ["Message", String(row.message || "")],
    ["Source", String(row.source || "jp-portfolio")],
    ["Enquiry ID", id || "Unavailable"]
  ].filter(([,v]) => v.trim() !== "");
  const html = `<div style="font-family:Arial,sans-serif;color:#222;max-width:640px;margin:auto"><h2 style="margin-bottom:6px">New website enquiry</h2><p style="color:#666;margin-top:0">A new enquiry was submitted through JP Portfolio.</p><table style="border-collapse:collapse;width:100%">${fields.map(([k,v]) => `<tr><td style="padding:10px;border-bottom:1px solid #eee;color:#666;width:150px;vertical-align:top">${esc(k)}</td><td style="padding:10px;border-bottom:1px solid #eee;white-space:pre-wrap">${esc(v)}</td></tr>`).join("")}</table><p style="margin-top:22px"><a href="https://jp.sakkhi.co.in/admin/enquiries.html" style="color:#8a6b3d">Open Enquiries dashboard</a></p></div>`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: NOTIFY_FROM,
      to: [NOTIFY_TO],
      subject: `New enquiry: ${String(row.name || "Website visitor")} — ${String(row.occasion || "JP Portfolio")}`,
      html
    })
  });
  const body = await r.text();
  if (!r.ok) {
    console.error("Resend send failed:", r.status, body.slice(0,500));
    return { sent: false, reason: `Resend returned ${r.status}` };
  }
  return { sent: true };
}
async function db(path: string, method = "GET", body?: unknown, prefer = "return=representation") {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}${path}`, {
    method,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Database request failed (${r.status}): ${txt.slice(0,300)}`);
  return txt ? JSON.parse(txt) : null;
}
async function quoteDb(path: string, method = "GET", body?: unknown, prefer = "return=representation") {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/jp_quote_library${path}`, { method, headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, "Content-Type": "application/json", Prefer: prefer }, body: body === undefined ? undefined : JSON.stringify(body) });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Quotation database request failed (${r.status}): ${txt.slice(0,300)}`);
  return txt ? JSON.parse(txt) : null;
}
async function isOwner(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  try {
    const r = await fetch("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
    });
    if (!r.ok) return false;
    const user = await r.json();
    return user.login === "jashwanthpm";
  } catch { return false; }
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  if (req.method === "OPTIONS") return response({ ok: true });
  if (origin && origin !== ALLOWED_ORIGIN) return response({ error: "Origin not allowed" }, 403);

  const url = new URL(req.url);
  try {
    if (req.method === "POST" && url.searchParams.get("action") === "public_insert") {
      if (origin !== ALLOWED_ORIGIN) return response({ error: "Origin not allowed" }, 403);
      const raw = await req.json();
      const row = pick(raw, PUBLIC_FIELDS);
      row.name = String(row.name || "").trim().slice(0,160);
      row.phone = String(row.phone || "").trim().slice(0,40);
      if (row.name.length < 1 || row.phone.length < 5) return response({ error: "Name and a valid phone number are required." }, 400);
      if (row.source === undefined || row.source === "") row.source = "jp-portfolio";
      row.status = "new";
      const phone = encodeURIComponent(`eq.${row.phone}`);
      const blocked = await db(`?select=id&phone=${phone}&status=eq.blocked&limit=1`);
      if (blocked.length) row.status = "blocked";
      const inserted = await db("", "POST", row);
      const id = inserted?.[0]?.id || null;
      const email = await sendEnquiryEmail(row, id);
      return response({ ok: true, id, notification: email }, 201);
    }

    if (!(await isOwner(req))) return response({ error: "Open Studio Admin and use your existing GitHub access first." }, 401);
    const action = url.searchParams.get("action") || "";
    if (action === "auth_check" && req.method === "GET") return response({ ok: true });
    // A few bytes that change whenever an enquiry is added, edited or removed.
    if (action === "version" && req.method === "GET") {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${TABLE}?select=updated_at&order=updated_at.desc&limit=1`, { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, Prefer: "count=exact" } });
      if (!r.ok) throw new Error(`Database request failed (${r.status})`);
      const rows = await r.json();
      return response({ v: `${(r.headers.get("content-range") || "").split("/")[1] || 0}:${rows[0]?.updated_at || ""}` });
    }
    if (action === "quote_list" && req.method === "GET") return response(await quoteDb("?select=id,client_name,quote_no,status,payload,created_at,updated_at&order=updated_at.desc&limit=200") || []);
    if (action === "quote_save" && req.method === "POST") {
      const raw = await req.json(), id = String(raw.id || "").trim().slice(0,100), payload = raw.payload && typeof raw.payload === "object" ? raw.payload : null;
      if (!id || !payload || JSON.stringify(payload).length > 180000) return response({ error: "Invalid quotation draft." }, 400);
      const row = { id, client_name: String(raw.client_name || "").trim().slice(0,160), quote_no: String(raw.quote_no || "").trim().slice(0,80), status: raw.status === "sent" ? "sent" : "draft", payload, updated_at: new Date().toISOString() };
      const saved = await quoteDb("?on_conflict=id", "POST", row, "resolution=merge-duplicates,return=representation");
      return response(saved?.[0] || saved || { ok: true });
    }
    if (action === "quote_delete" && req.method === "DELETE") {
      const id = String(url.searchParams.get("id") || "").trim().slice(0,100);
      if (!id) return response({ error: "Missing quotation ID." }, 400);
      await quoteDb(`?id=eq.${encodeURIComponent(id)}`, "DELETE", undefined, "return=minimal");
      return response({ ok: true });
    }

    if (req.method === "GET") {
      const rows = await db("?select=*&order=created_at.desc&limit=1000");
      return response(rows);
    }
    if (req.method === "POST") {
      const raw = await req.json();
      const row = pick(raw, ADMIN_FIELDS);
      if (!String(row.name || "").trim() || !String(row.phone || "").trim()) return response({ error: "Name and phone are required." }, 400);
      if (row.status && !ALLOWED_STATUS.has(String(row.status))) return response({ error: "Invalid status." }, 400);
      const inserted = await db("", "POST", row);
      return response(inserted, 201);
    }
    if (req.method === "PATCH") {
      const id = url.searchParams.get("id");
      if (!id) return response({ error: "Missing enquiry ID." }, 400);
      const raw = await req.json();
      const body = pick(raw, ADMIN_FIELDS);
      if (body.status && !ALLOWED_STATUS.has(String(body.status))) return response({ error: "Invalid status." }, 400);
      body.updated_at = new Date().toISOString();
      let filter = `?id=eq.${encodeURIComponent(id)}`;
      const statusFilter = url.searchParams.get("status");
      if (statusFilter?.startsWith("in.(")) {
        const allowed = statusFilter.slice(4, -1).split(",");
        filter += `&status=in.(${allowed.map(encodeURIComponent).join(",")})`;
      }
      const result = await db(filter, "PATCH", body);
      return response(result);
    }
    if (req.method === "DELETE") {
      const id = url.searchParams.get("id");
      if (!id) return response({ error: "Missing enquiry ID." }, 400);
      await db(`?id=eq.${encodeURIComponent(id)}`, "DELETE", undefined, "return=minimal");
      return response({ ok: true });
    }
    return response({ error: "Method not allowed." }, 405);
  } catch (e) {
    return response({ error: e instanceof Error ? e.message : "Unexpected error." }, 500);
  }
});
