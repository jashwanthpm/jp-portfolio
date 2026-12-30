// Team access for JP Studio.
// Members sign in with email + password. They never receive the owner's GitHub key:
// this function checks their permissions and makes the allowed request on their behalf.
import { createClient } from "npm:@supabase/supabase-js@2";
import { checkFile, checkDelete, cleanPath, Deny } from "./rules.ts";

const SITE = "https://jp.sakkhi.co.in";
const OWNER_LOGIN = "jashwanthpm";
const REPO = "jashwanthpm/jp-portfolio";
const BR = "main";
const PERMS = ["enquiries", "quotes", "packages", "payments", "gallery", "website", "culling"];
const SESSION_DAYS = 30;
const ITER = 600000;

const URL_ = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(URL_, SERVICE, { auth: { persistSession: false } });

const cors: Record<string, string> = {
  "Access-Control-Allow-Origin": SITE,
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-team-token",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Vary": "Origin",
};
const J = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const deny = (message: string, status = 403) => Object.assign(new Deny(message), { status });

const enc = new TextEncoder();
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, "0")).join("");
const unhex = (s: string) => new Uint8Array((s.match(/../g) || []).map((x) => parseInt(x, 16)));
const rand = (n: number) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hashPass(pass: string, salt: string, iter: number) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salt), iterations: iter }, k, 256));
}
function same(a: string, b: string) { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1)); return d === 0; }
/* keep: the studio admin may look this password up later. Only true when the person was told so on screen, or the admin typed it. */
async function newPassword(pass: unknown, keep: boolean) {
  const p = String(pass ?? "");
  if (p.length < 8 || p.length > 128) throw deny("Use a password with at least 8 characters.", 400);
  const salt = rand(16);
  return { pass_salt: salt, pass_iter: ITER, pass_hash: await hashPass(p, salt, ITER), pass_box: keep ? await seal(p, "jp-team-password") : null };
}
const cleanEmail = (v: unknown) => { const e = String(v ?? "").trim().toLowerCase(); if (e.length > 160 || !/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(e)) throw deny("Enter a valid email address.", 400); return e; };
const cleanName = (v: unknown) => { const n = String(v ?? "").replace(/[<>"]/g, "").trim().slice(0, 60); if (!n) throw deny("Enter your name.", 400); return n; };
/* what they do in the team: only a label, it gives no access */
const cleanRole = (v: unknown) => String(v ?? "").replace(/[<>"]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
/* Each section is off, view only ("gallery:view") or view and edit ("gallery"). Culling is only on or off. */
const cleanPerms = (v: unknown) => PERMS.flatMap((p) => !Array.isArray(v) ? [] : v.includes(p) ? [p] : p !== "culling" && v.includes(p + ":view") ? [p + ":view"] : []);

function device(req: Request) {
  const u = req.headers.get("user-agent") || "";
  const os = /Android/.test(u) ? "Android" : /iPhone|iPad/.test(u) ? "iPhone" : /Mac OS/.test(u) ? "Mac" : /Windows/.test(u) ? "Windows" : /Linux/.test(u) ? "Linux" : "Unknown device";
  const br = /Edg\//.test(u) ? "Edge" : /SamsungBrowser/.test(u) ? "Samsung Internet" : /Chrome\//.test(u) ? "Chrome" : /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "browser";
  return `${br} on ${os}`;
}
const ip = (req: Request) => (req.headers.get("x-forwarded-for") || "?").split(",")[0].trim();
async function limit(key: string, max: number, minutes: number) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const { count } = await db.from("team_attempts").select("id", { count: "exact", head: true }).eq("key", key).gte("at", since);
  if ((count || 0) >= max) throw deny("Too many tries. Wait a few minutes and try again.", 429);
  await db.from("team_attempts").insert({ key });
  await db.from("team_attempts").delete().lt("at", new Date(Date.now() - 86400000).toISOString());
}
const log = (req: Request, kind: string, m: { id?: string; email?: string }, ok = true) =>
  db.from("team_events").insert({ kind, member_id: m.id || null, email: m.email || null, device: device(req), ok });

/* ---------- owner ---------- */
async function githubLogin(token: string) {
  if (!token || token.startsWith("jpt_")) return "";
  const r = await fetch("https://api.github.com/user", { headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "User-Agent": "jp-team" } });
  return r.ok ? String((await r.json()).login || "") : "";
}
const bearer = (req: Request) => (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
async function requireOwner(req: Request) {
  if (await githubLogin(bearer(req)) !== OWNER_LOGIN) throw deny("Only the studio owner can do this.", 401);
}

/* The owner's GitHub key and the passwords the admin may look up, encrypted before they are stored. */
const boxKey = async (use: string) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(use + ":" + SERVICE)), "AES-GCM", false, ["encrypt", "decrypt"]);
async function seal(text: string, use = "jp-team-github") {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return hex(iv) + ":" + hex(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await boxKey(use), enc.encode(text)));
}
async function unseal(v: string, use = "jp-team-github") {
  try {
    const [iv, body] = v.split(":");
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unhex(iv) }, await boxKey(use), unhex(body)));
  } catch { return ""; }
}
async function ownerKey() {
  const { data } = await db.from("team_secrets").select("v").eq("k", "github").maybeSingle();
  return data ? await unseal(data.v) : "";
}

/* ---------- member sessions ---------- */
type Member = { id: string; name: string; email: string; status: string; perms: string[]; must_change: boolean; session: string };
async function member(req: Request): Promise<Member> {
  const t = req.headers.get("x-team-token") || "";
  if (!/^jpt_[0-9a-f]{64}$/.test(t)) throw deny("Please sign in.", 401);
  const { data: s } = await db.from("team_sessions").select("id,expires_at,last_seen,team_members(id,name,email,status,perms,must_change)").eq("token_hash", await sha(t)).maybeSingle();
  const m = s?.team_members as unknown as Member | undefined;
  if (!s || !m || new Date(s.expires_at).getTime() < Date.now() || m.status !== "active") throw deny("Your sign-in has ended. Please sign in again.", 401);
  if (Date.now() - new Date(s.last_seen).getTime() > 300000) await db.from("team_sessions").update({ last_seen: new Date().toISOString() }).eq("id", s.id);
  return { ...m, session: s.id };
}
const has = (m: Member, ...p: string[]) => p.some((x) => m.perms.includes(x)); // may change it
const sees = (m: Member, ...p: string[]) => p.some((x) => m.perms.includes(x) || m.perms.includes(x + ":view"));
const NO = "You don't have access to this. Ask Jashwanth to turn it on.";
function see(m: Member, ...p: string[]) { if (!sees(m, ...p)) throw deny(NO); }
function need(m: Member, ...p: string[]) { if (!has(m, ...p)) throw deny(sees(m, ...p) ? "You can view this, but not change it." : NO); }
async function startSession(req: Request, m: { id: string; email: string }) {
  const token = "jpt_" + rand(32);
  await db.from("team_sessions").delete().eq("member_id", m.id).lt("expires_at", new Date().toISOString());
  const { error } = await db.from("team_sessions").insert({ member_id: m.id, token_hash: await sha(token), device: device(req), expires_at: new Date(Date.now() + SESSION_DAYS * 86400000).toISOString() });
  if (error) throw error;
  await db.from("team_members").update({ last_login: new Date().toISOString() }).eq("id", m.id);
  return token;
}
const publicMe = (m: Member) => ({ name: m.name, email: m.email, perms: m.perms, must_change: m.must_change });

/* ---------- actions ---------- */
async function actions(req: Request, b: Record<string, unknown>) {
  const a = String(b.action || "");
  if (a === "signup") {
    await limit("signup:" + ip(req), 5, 60);
    const email = cleanEmail(b.email), name = cleanName(b.name), pass = await newPassword(b.password, b.shown === true);
    const { count } = await db.from("team_members").select("id", { count: "exact", head: true }).eq("status", "pending");
    if ((count || 0) >= 30) throw deny("Requests are closed for now. Please contact Jashwanth.", 429);
    const { data: old } = await db.from("team_members").select("id").eq("email", email).maybeSingle();
    if (!old) {
      const { data, error } = await db.from("team_members").insert({ email, name, ...pass }).select("id").single();
      if (error) throw error;
      await log(req, "request", { id: data.id, email });
    }
    return J({ ok: true }); // same answer either way, so nobody can test which emails exist
  }
  if (a === "login") {
    const email = cleanEmail(b.email);
    await limit("login-ip:" + ip(req), 30, 15);
    await limit("login:" + email, 8, 15);
    const { data: m } = await db.from("team_members").select("*").eq("email", email).maybeSingle();
    const got = await hashPass(String(b.password ?? "").slice(0, 128), m?.pass_salt || "00".repeat(16), m?.pass_iter || ITER);
    if (!m || !same(got, m.pass_hash)) { await log(req, "failed", { id: m?.id, email }, false); throw deny("That email and password don't match.", 401); }
    if (m.status === "pending") throw deny("Your request is waiting for approval.");
    if (m.status !== "active") throw deny("Your access has been turned off.");
    const token = await startSession(req, m);
    await db.from("team_attempts").delete().eq("key", "login:" + email);
    await log(req, "login", m);
    return J({ token, me: publicMe(m) });
  }
  if (a === "me") return J({ me: publicMe(await member(req)) });
  if (a === "logout") {
    try { const m = await member(req); await db.from("team_sessions").delete().eq("id", m.session); await log(req, "logout", m); } catch { /* already signed out */ }
    return J({ ok: true });
  }
  if (a === "change_password") {
    const m = await member(req);
    await limit("change:" + m.id, 8, 15);
    const { data: row } = await db.from("team_members").select("pass_hash,pass_salt,pass_iter").eq("id", m.id).single();
    if (!row || !same(await hashPass(String(b.current ?? "").slice(0, 128), row.pass_salt, row.pass_iter), row.pass_hash)) throw deny("Your current password is not right.", 400);
    await db.from("team_members").update({ ...(await newPassword(b.password, b.shown === true)), must_change: false }).eq("id", m.id);
    await db.from("team_sessions").delete().eq("member_id", m.id).neq("id", m.session);
    return J({ ok: true });
  }

  /* the numbers beside the studio menu: people asking for access, and new enquiries nobody has opened */
  if (a === "waiting") {
    const m = req.headers.get("x-team-token") ? await member(req) : null;
    if (!m) await requireOwner(req);
    const n = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { const { count, error } = await q; if (error) throw error; return count || 0; };
    const [team, enquiries] = await Promise.all([
      m ? 0 : n(db.from("team_members").select("id", { count: "exact", head: true }).eq("status", "pending")),
      m && !sees(m, "enquiries") ? 0 : n(db.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new").eq("notification_dismissed", false)),
    ]);
    return J({ team, enquiries });
  }

  await requireOwner(req);
  const id = String(b.id || "");
  if (a === "overview") {
    const [mm, ss, ev] = await Promise.all([
      db.from("team_members").select("id,name,email,role,status,perms,must_change,created_at,approved_at,last_login,pass_box").order("created_at", { ascending: false }),
      db.from("team_sessions").select("member_id,device,last_seen,expires_at").gt("expires_at", new Date().toISOString()).order("last_seen", { ascending: false }),
      db.from("team_events").select("at,email,kind,device,ok").order("at", { ascending: false }).limit(40),
    ]);
    if (mm.error) throw mm.error;
    const { data: s } = await db.from("team_secrets").select("updated_at").eq("k", "github").maybeSingle();
    const key = await ownerKey();
    const members = (mm.data || []).map(({ pass_box, ...m }) => ({ ...m, has_password: !!pass_box }));
    return J({ members, sessions: ss.data || [], events: ev.data || [], connected: !!key && await githubLogin(key) === OWNER_LOGIN, connected_at: s?.updated_at || null });
  }
  if (a === "connect") {
    const key = String(b.key || bearer(req)).trim();
    if (await githubLogin(key) !== OWNER_LOGIN) throw deny("That key does not belong to your GitHub account.", 400);
    const r = await fetch("https://api.github.com/repos/" + REPO, { headers: { Authorization: "Bearer " + key, "User-Agent": "jp-team" } });
    if (!r.ok || !(await r.json()).permissions?.push) throw deny("That key cannot write to your website repository.", 400);
    const { error } = await db.from("team_secrets").upsert({ k: "github", v: await seal(key), updated_at: new Date().toISOString() });
    if (error) throw error;
    return J({ ok: true });
  }
  if (a === "disconnect") { await db.from("team_secrets").delete().eq("k", "github"); return J({ ok: true }); }
  if (a === "add") {
    const email = cleanEmail(b.email), name = cleanName(b.name), pass = await newPassword(b.password, true);
    const { error } = await db.from("team_members").insert({ email, name, role: cleanRole(b.role), ...pass, status: "active", perms: cleanPerms(b.perms), must_change: false, approved_at: new Date().toISOString() });
    if (error) throw deny(error.code === "23505" ? "Someone with that email is already in your team list." : error.message, 400);
    return J({ ok: true });
  }
  if (a === "password") {
    const { data: p } = await db.from("team_members").select("pass_box").eq("id", id).maybeSingle();
    const password = p?.pass_box ? await unseal(p.pass_box, "jp-team-password") : "";
    if (!password) throw deny("This password can't be shown. Set a new one for them.", 404);
    return J({ password });
  }
  const { data: m } = await db.from("team_members").select("id,email,status").eq("id", id).maybeSingle();
  if (!m) throw deny("That person is no longer in the list.", 404);
  if (a === "approve" || a === "restore") {
    const patch: Record<string, unknown> = { status: "active", approved_at: new Date().toISOString() };
    if (b.perms !== undefined) patch.perms = cleanPerms(b.perms);
    if (b.role !== undefined) patch.role = cleanRole(b.role);
    await db.from("team_members").update(patch).eq("id", id);
    await log(req, "approved", m);
  } else if (a === "perms") {
    await db.from("team_members").update({ perms: cleanPerms(b.perms) }).eq("id", id);
  } else if (a === "role") {
    const { error } = await db.from("team_members").update({ role: cleanRole(b.role) }).eq("id", id);
    if (error) throw error;
  } else if (a === "revoke") {
    await db.from("team_members").update({ status: "revoked" }).eq("id", id);
    await db.from("team_sessions").delete().eq("member_id", id);
    await log(req, "revoked", m);
  } else if (a === "signout") {
    await db.from("team_sessions").delete().eq("member_id", id);
  } else if (a === "reset") {
    await db.from("team_members").update({ ...(await newPassword(b.password, true)), must_change: false }).eq("id", id);
    await db.from("team_sessions").delete().eq("member_id", id);
  } else if (a === "remove") {
    await db.from("team_members").delete().eq("id", id);
  } else throw deny("Unknown action.", 400);
  return J({ ok: true });
}

/* ---------- proxies ---------- */
const relay = async (r: Response) => new Response(r.status === 204 ? null : await r.arrayBuffer(), { status: r.status, headers: { ...cors, "Content-Type": r.headers.get("content-type") || "application/json", "Cache-Control": "no-store" } });

async function github(req: Request, m: Member, target: string, key: string) {
  (req.method === "GET" ? see : need)(m, "gallery", "website");
  const u = new URL("https://x" + target);
  const base = `/repos/${REPO}`;
  if (u.pathname !== base && !u.pathname.startsWith(base + "/")) throw deny("Not allowed.");
  const rest = u.pathname.slice(base.length);
  const gh = (path: string, init: RequestInit = {}, accept = "application/vnd.github+json") =>
    fetch("https://api.github.com" + base + path, { ...init, headers: { Authorization: "Bearer " + key, Accept: accept, "User-Agent": "jp-team", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" } });
  const method = req.method;
  if (method === "GET") {
    const ok = rest === "" || /^\/contents\//.test(rest) || /^\/git\/(trees|commits|ref|blobs)\//.test(rest) || rest === "/pages/builds/latest";
    if (!ok) throw deny("Not allowed.");
    return relay(await gh(rest + u.search));
  }
  const text = await req.text();
  const body = text ? JSON.parse(text) : {};
  const readMain = async (path: string, ref = BR) => {
    const r = await gh(`/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`, {}, "application/vnd.github.raw+json");
    if (r.status === 404) return null;
    if (!r.ok) throw deny("Could not check that file. Try again.", 502);
    return await r.text();
  };
  if (rest.startsWith("/contents/")) {
    const path = cleanPath(rest.slice("/contents/".length));
    if (body.branch !== BR) throw deny("Not allowed.");
    const safePath = "/contents/" + path.split("/").map(encodeURIComponent).join("/");
    if (method === "PUT") {
      await checkFile(path, async () => new TextDecoder().decode(Uint8Array.from(atob(String(body.content || "").replace(/\s/g, "")), (c) => c.charCodeAt(0))), readMain, !has(m, "gallery"));
      return relay(await gh(safePath, { method, body: JSON.stringify({ message: `${String(body.message || "Update").slice(0, 200)} (by ${m.name})`, content: body.content, sha: body.sha, branch: BR }) }));
    }
    if (method === "DELETE") {
      checkDelete(path);
      return relay(await gh(safePath, { method, body: JSON.stringify({ message: `${String(body.message || "Remove").slice(0, 200)} (by ${m.name})`, sha: body.sha, branch: BR }) }));
    }
  }
  if (method === "POST" && /^\/git\/(blobs|trees|commits)$/.test(rest)) {
    if (rest === "/git/commits") body.message = `${String(body.message || "Update").slice(0, 200)} (by ${m.name})`;
    return relay(await gh(rest, { method, body: JSON.stringify(body) }));
  }
  if (method === "PATCH" && rest === `/git/refs/heads/${BR}`) {
    // The only step that changes the live site: check every file that differs first.
    const sha_ = String(body.sha || "");
    if (!/^[0-9a-f]{40}$/.test(sha_)) throw deny("Not allowed.");
    const tree = async (commit: string) => {
      const c = await (await gh("/git/commits/" + commit)).json();
      const t = await (await gh(`/git/trees/${c.tree?.sha}?recursive=1`)).json();
      if (!Array.isArray(t.tree) || t.truncated) throw deny("Could not check this change.", 502);
      return new Map<string, string>(t.tree.filter((x: { type: string }) => x.type !== "tree").map((x: { path: string; sha: string; mode: string }) => [x.path, x.mode + " " + x.sha]));
    };
    const head = (await (await gh("/git/ref/heads/" + BR)).json()).object?.sha;
    const [before, after] = await Promise.all([tree(head), tree(sha_)]);
    for (const [path, v] of after) {
      if (before.get(path) === v) continue;
      if (!v.startsWith("100644 ")) throw deny("Not allowed: " + path);
      cleanPath(path, false);
      await checkFile(path, async () => (await readMain(path, sha_)) ?? "", readMain, !has(m, "gallery"));
    }
    for (const path of before.keys()) if (!after.has(path)) checkDelete(path);
    return relay(await gh(rest, { method, body: JSON.stringify({ sha: sha_, force: false }) }));
  }
  throw deny("Not allowed.");
}

const ENQ_QUOTE_FIELDS = ["quote_ref", "quote_amount", "name", "phone", "source", "occasion", "event_date", "venue", "status", "notes"];
async function enquiries(req: Request, m: Member, q: URLSearchParams, key: string) {
  const action = q.get("action") || "";
  const call = (params: URLSearchParams, method = req.method, body?: string) =>
    fetch(`${URL_}/functions/v1/jp-enquiries?${params}`, { method, headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body });
  let body = ["GET", "DELETE"].includes(req.method) ? undefined : await req.text();
  const quotes = async () => {
    const r = await call(new URLSearchParams({ action: "quote_list" }), "GET");
    if (!r.ok) throw deny("Could not load quotations.", 502);
    return await r.json() as { id: string; client_name: string; quote_no: string; status: string; payload: Record<string, unknown> }[];
  };
  if (action === "auth_check") return J({ ok: true });
  if (action === "version") { see(m, "enquiries", "quotes", "payments"); return relay(await call(new URLSearchParams({ action }), "GET")); }
  if (action === "quote_list") {
    see(m, "quotes", "payments");
    const rows = await quotes();
    if (!sees(m, "payments")) for (const r of rows) if (r.payload) { delete r.payload.pays; delete r.payload.payAt; }
    return J(rows);
  }
  if (action === "quote_save") {
    need(m, "quotes", "payments");
    const raw = JSON.parse(body || "{}");
    const old = (await quotes()).find((x) => String(x.id) === String(raw.id));
    if (!has(m, "quotes")) {
      // Payments only: everything except the payments stays exactly as it was.
      if (!old) throw deny("You don't have access to create quotations.");
      const payload = { ...old.payload, pays: raw.payload?.pays || [], payAt: raw.payload?.payAt };
      body = JSON.stringify({ id: old.id, client_name: old.client_name, quote_no: old.quote_no, status: old.status, payload });
    } else if (!has(m, "payments") && raw.payload) {
      // No payment access: keep whatever payments are already recorded.
      delete raw.payload.pays; delete raw.payload.payAt;
      if (old?.payload?.pays) { raw.payload.pays = old.payload.pays; raw.payload.payAt = old.payload.payAt; }
      body = JSON.stringify(raw);
    }
    return relay(await call(q, "POST", body));
  }
  if (action === "quote_delete") { need(m, "quotes"); return relay(await call(q)); }
  if (action) throw deny("Not allowed.");
  if (req.method === "GET") { see(m, "enquiries", "quotes", "payments"); return relay(await call(q)); }
  if (has(m, "enquiries")) return relay(await call(q, req.method, body));
  const raw = body ? JSON.parse(body) : {};
  if (req.method === "POST") { need(m, "quotes"); return relay(await call(q, "POST", body)); }
  if (req.method === "PATCH") {
    need(m, "quotes", "payments");
    const keys = Object.keys(raw);
    const fine = has(m, "quotes") ? keys.every((k) => ENQ_QUOTE_FIELDS.includes(k)) : keys.length === 1 && raw.status === "booked";
    if (!fine) throw deny("You don't have access to change that.");
    return relay(await call(q, "PATCH", body));
  }
  throw deny(sees(m, "enquiries") ? "You can view enquiries, but not change them." : "You don't have access to delete enquiries.");
}

async function proxy(req: Request, url: URL) {
  const m = await member(req);
  if (m.must_change) throw deny("Set your own password first.", 403);
  const key = await ownerKey();
  if (!key) throw deny("Team access is not switched on yet. Ask Jashwanth to open Team access.", 503);
  const gh = url.searchParams.get("gh");
  if (gh) return github(req, m, gh, key);
  const pkg = url.searchParams.get("pkg");
  if (pkg) {
    // The package list is also used inside quotations and by the website editor; shared links belong to Packages alone.
    const library = pkg === "/pkg/library";
    if (req.method === "GET") see(m, "packages", ...(library ? ["quotes", "website"] : []));
    else need(m, "packages", ...(library ? ["website"] : []));
    if (!/^\/pkg(\/library|\/links(\/[A-Za-z0-9]{6,12}(\/active)?)?)?$/.test(pkg)) throw deny("Not allowed.");
    return relay(await fetch("https://q.sakkhi.co.in" + pkg, { method: req.method, headers: { Origin: SITE, Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: ["GET", "DELETE"].includes(req.method) ? undefined : await req.text() }));
  }
  const fn = url.searchParams.get("fn");
  const q = new URLSearchParams(url.searchParams.get("q") || "");
  if (fn === "jp-enquiries") return enquiries(req, m, q, key);
  if (fn === "gallery") {
    (req.method === "GET" ? see : need)(m, "gallery");
    if (req.method === "GET") return relay(await fetch(`${URL_}/functions/v1/gallery?${q}`, { headers: { "x-gh-token": key } }));
    const body = await req.text();
    if (JSON.parse(body).action !== "sharefav") throw deny("Not allowed.");
    return relay(await fetch(`${URL_}/functions/v1/gallery`, { method: "POST", headers: { "x-gh-token": key, "Content-Type": "application/json" }, body }));
  }
  throw deny("Not allowed.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  const origin = req.headers.get("origin") || "";
  if (origin && origin !== SITE) return J({ error: "Origin not allowed" }, 403);
  const url = new URL(req.url);
  try {
    if (url.searchParams.has("gh") || url.searchParams.has("pkg") || url.searchParams.has("fn")) return await proxy(req, url);
    if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
    return await actions(req, await req.json());
  } catch (e) {
    if (e instanceof Deny) return J({ error: e.message, message: e.message }, e.status);
    console.error(e);
    return J({ error: "Something went wrong. Please try again." }, 500);
  }
});
