// Reads how much of each free limit is used. Only reads: nothing here can change Supabase, Cloudflare or GitHub.
export const ORG = "icfnlaunhmjjazhpzbrb", REPO = "jashwanthpm/jp-portfolio", CF_ACCOUNT = "b8adbdb74db4cd8dd7e346bf27288b33";
export const PROJECTS = [{ ref: "kcihpkcpmklzytbsekhy", name: "JP Portfolio" }, { ref: "smyupcjfusgduaoxqfvu", name: "Sakkhi app" }];
const CYCLE_DAY = 27; // Supabase starts a new month of usage on this day
const GB = 1e9, MB = 1e6, DAY = 864e5;

export type Item = { id: string; svc: string; name: string; help: string; used: number | null; limit: number; unit: "bytes" | "count"; resets: string | null; soft?: boolean; error?: string; pct?: number; forecast?: number; level?: string };
type Get = typeof fetch;

export function cycle(now: Date) {
  const at = (m: number) => { const last = new Date(Date.UTC(now.getUTCFullYear(), m + 1, 0)).getUTCDate(); return new Date(Date.UTC(now.getUTCFullYear(), m, Math.min(CYCLE_DAY, last))); };
  const m = now.getUTCMonth(), here = at(m);
  return here <= now ? { start: here, end: at(m + 1) } : { start: at(m - 1), end: here };
}

/* 70% is a heads-up, 90% is urgent. Usage that adds up over the month also warns when today's pace would pass the limit. */
export function grade(i: Item, now: Date, start?: Date): Item {
  if (i.used === null) return { ...i, level: "unknown" };
  const pct = i.limit ? (i.used / i.limit) * 100 : 0, out: Item = { ...i, pct: Math.round(pct * 10) / 10 };
  if (start && i.resets) {
    const gone = +now - +start, all = +new Date(i.resets) - +start;
    if (gone >= 3 * DAY) out.forecast = Math.round((i.used * all) / gone);
  }
  out.level = pct >= 100 ? "over" : pct >= 90 ? "high" : pct >= 70 || (out.forecast ?? 0) > i.limit && pct >= 10 ? "watch" : "ok";
  return out;
}

async function json(get: Get, url: string, init: RequestInit) {
  const r = await get(url, { ...init, signal: AbortSignal.timeout(15000) }), b = await r.json().catch(() => null);
  const said = String(b?.message || b?.error?.message || b?.errors?.[0]?.message || "").replace(/[^\w\s.,:;'()_-]/g, " ").replace(/\b\w{25,}\b/g, "…").slice(0, 160);
  if (!r.ok) throw Object.assign(new Error(r.status === 401 ? "The key was not accepted. It may have expired." : r.status === 403 ? "The key is missing a permission." + (said ? " It said: " + said : "") : r.status === 429 ? "Asked too often. Try again in a minute." : "It answered with error " + r.status + "."), { status: r.status });
  return b;
}

/* ---------- Supabase ---------- */
type Meter = { quantity: number; variants?: { variant: string; quantity: number }[] };
export async function supabase(get: Get, key: string, now: Date) {
  const c = cycle(now), end = c.end.toISOString(), h = { headers: { Authorization: "Bearer " + key } };
  const scale: Record<string, number> = {};
  try { for (const m of (await json(get, "https://api.supabase.com/v2/public/usage-meter-catalog", h)).data) scale[m.id] = m.attributes?.unit === "gigabyte" ? GB : 1; } catch { /* base units are bytes and counts */ }
  const meter = async (id: string, from: Date, ref?: string): Promise<Meter> => {
    const q = new URLSearchParams({ start_at: from.toISOString(), end_at: now.toISOString() }); if (ref) q.set("project_refs", ref);
    const s = (await json(get, `https://api.supabase.com/v2/organizations/${ORG}/usage/meters/${id}?${q}`, h)).data.attributes.summary, k = scale[id] || 1;
    return { quantity: Number(s.quantity) * k, variants: (s.variants || []).map((v: { variant: string; quantity: number }) => ({ variant: v.variant, quantity: Number(v.quantity) * k })) };
  };
  const recent = new Date(Math.max(+c.start, +now - 6 * 36e5));
  const I = (id: string, name: string, limit: number, unit: Item["unit"], resets: string | null, help: string): Item => ({ id: "sb_" + id, svc: "supabase", name, help, used: null, limit, unit, resets });
  const jobs: [Item[], () => Promise<number[]>, boolean][] = [
    [[I("egress", "Data sent out (egress)", 5 * GB, "bytes", end, "Everything your website and apps load from Supabase."), I("cached_egress", "Cached data sent out", 5 * GB, "bytes", end, "Files served from Supabase's cache.")],
      async () => { const m = await meter("egress", c.start), v = m.variants || [], cached = v.filter((x) => x.variant === "cached").reduce((n, x) => n + x.quantity, 0); return [m.quantity - cached, cached]; }, true],
    [[I("storage", "File storage", GB, "bytes", null, "Files saved inside Supabase.")], async () => [(await meter("storage_size", recent)).quantity], false],
    ...PROJECTS.map((p): [Item[], () => Promise<number[]>, boolean] => [[I("db_" + p.ref.slice(0, 4), "Database: " + p.name, 500 * MB, "bytes", null, "Enquiries, quotations, favourites and settings.")], async () => [(await meter("database_size", recent, p.ref)).quantity], false]),
    [[I("functions", "Function calls", 500000, "count", end, "Each time the site asks Supabase to do something, such as saving a favourite.")], async () => [(await meter("function_invocations", c.start)).quantity], true],
    [[I("messages", "Live messages", 2e6, "count", end, "Used by Culling Master between laptop and phone.")], async () => [(await meter("realtime_messages", c.start)).quantity], true],
    [[I("users", "People signing in", 50000, "count", end, "Different people who signed in this month.")], async () => [(await meter("monthly_active_users", c.start)).quantity], true],
    [[I("logs", "Logs saved", GB, "bytes", end, "Records Supabase keeps of every request.")], async () => [(await meter("logs_ingested", c.start)).quantity], true],
    [[I("logq", "Logs searched", 100 * GB, "bytes", end, "Data read when someone looks through the logs.")], async () => [(await meter("logs_queried", c.start)).quantity], true],
  ];
  const out = await Promise.all(jobs.map(async ([items, run, adds]) => {
    try { const v = await run(); return items.map((i, n) => grade({ ...i, used: Number.isFinite(v[n]) ? Math.max(0, v[n]) : null }, now, adds ? c.start : undefined)); }
    catch (e) { return items.map((i) => ({ ...grade(i, now), error: (e as Error).message, status: (e as { status?: number }).status })); }
  }));
  return out.flat();
}
/* Supabase's usage meters are still in early testing and are refused (403) for many accounts, whatever the key allows.
   The older endpoints tell the two cases apart: null means the key is fine and Supabase has simply not opened the meters yet. */
export async function keyProblem(get: Get, key: string): Promise<string | null> {
  const ask = async (path: string) => { try { const r = await get("https://api.supabase.com" + path, { headers: { Authorization: "Bearer " + key }, signal: AbortSignal.timeout(10000) }); await r.body?.cancel(); return r.status; } catch { return 0; } };
  const [org, use] = await Promise.all([ask(`/v1/organizations/${ORG}`), ask(`/v1/projects/${PROJECTS[0].ref}/analytics/endpoints/usage.api-requests-count`)]);
  if (org === 401 && use === 401) return "Supabase does not recognise the saved key. It may have been deleted.";
  return null;
}
/* The monthly data figure, typed in from Supabase's own Usage page. Its pace is worked out from the day it was typed. */
export type Reading = { gb: number; at: string } | null;
export function manualEgress(r: Reading, now: Date): Item & { manual: true; asOf: string | null; remind: boolean } {
  const c = cycle(now), at = r ? new Date(r.at) : null, mine = !!at && at >= c.start && at <= now;
  const base: Item = { id: "sb_egress", svc: "supabase", name: "Data sent out (egress)", help: "Everything your website and apps load from Supabase. JP Portfolio and the Sakkhi app together.", used: mine ? r!.gb * GB : null, limit: 5 * GB, unit: "bytes", resets: c.end.toISOString() };
  const g = grade(base, mine ? at! : now, c.start), age = +now - +(mine ? at! : c.start);
  return { ...g, manual: true, asOf: mine ? r!.at : null, remind: age >= 7 * DAY };
}
/* Without a key, only this project's own sizes can be measured. */
export function supabaseLocal(l: { db: number; files: number } | null, now: Date): Item[] {
  if (!l) return [];
  return [grade({ id: "sb_storage", svc: "supabase", name: "File storage: JP Portfolio", help: "Files saved inside Supabase.", used: l.files, limit: GB, unit: "bytes", resets: null }, now), grade({ id: "sb_db_kcih", svc: "supabase", name: "Database: JP Portfolio", help: "Enquiries, quotations, favourites and settings.", used: l.db, limit: 500 * MB, unit: "bytes", resets: null }, now)];
}

/* ---------- Cloudflare ---------- */
const FREE_OPS = /^(Delete|Abort)/, READS = /^(Head|Get|UsageSummary)/;
export async function cloudflare(get: Get, key: string, now: Date) {
  const d = now.toISOString().slice(0, 10), month = d.slice(0, 8) + "01", tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString(), next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
  const query = "query($a:String!,$d:Date!,$m:Date!,$y:Date!){viewer{accounts(filter:{accountTag:$a}){day:workersInvocationsAdaptive(limit:1000,filter:{date_geq:$d}){sum{requests}} ops:r2OperationsAdaptiveGroups(limit:1000,filter:{date_geq:$m}){sum{requests}dimensions{actionType}} store:r2StorageAdaptiveGroups(limit:1000,filter:{date_geq:$y},orderBy:[datetime_DESC]){max{payloadSize metadataSize}dimensions{bucketName datetime}}}}}";
  const b = await json(get, "https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ query, variables: { a: CF_ACCOUNT, d, m: month, y: new Date(+now - DAY).toISOString().slice(0, 10) } }) });
  const a = b?.data?.viewer?.accounts?.[0];
  if (!a) throw new Error(b?.errors?.length ? "The key is missing the Account Analytics permission." : "It sent no numbers for this account.");
  const seen = new Set<string>(); let size = 0;
  for (const s of a.store) if (!seen.has(s.dimensions.bucketName)) { seen.add(s.dimensions.bucketName); size += s.max.payloadSize + s.max.metadataSize; }
  const ops = (f: (t: string) => boolean) => a.ops.filter((o: { dimensions: { actionType: string } }) => f(o.dimensions.actionType)).reduce((n: number, o: { sum: { requests: number } }) => n + o.sum.requests, 0);
  const start = new Date(month + "T00:00:00Z"), I = (id: string, name: string, used: number, limit: number, unit: Item["unit"], resets: string | null, help: string, from?: Date) => grade({ id: "cf_" + id, svc: "cloudflare", name, help, used, limit, unit, resets }, now, from);
  return [
    I("requests", "Requests today", a.day.reduce((n: number, x: { sum: { requests: number } }) => n + x.sum.requests, 0), 100000, "count", tomorrow, "Every visit to your Cloudflare links today: gallery videos, favourites downloads, quotation links, Ludo and Sakkhi. Automatic internet bots are counted here too. It is not photo uploads. Starts again every day at 5:30 am."),
    I("storage", "Video copies stored", size, 10 * GB, "bytes", null, "Small copies of your gallery videos, made automatically so they play fast. Your photos and original videos stay only in Google Drive."),
    I("writes", "Video copies saved and checked", ops((t) => !FREE_OPS.test(t) && !READS.test(t)), 1e6, "count", next, "Times the website saved a video copy or checked the list of copies this month.", start),
    I("reads", "Video plays and checks", ops((t) => READS.test(t)), 1e7, "count", next, "Times a video copy was played or looked up this month. One play can count a few times.", start),
  ];
}

/* ---------- GitHub ---------- */
export async function github(get: Get, token: string, repo: { size: number }, now: Date) {
  const h = { headers: { Authorization: "Bearer " + token, "User-Agent": "jp-usage", Accept: "application/vnd.github+json" } }, api = "https://api.github.com/repos/" + REPO;
  const I = (id: string, name: string, used: number | null, limit: number, unit: Item["unit"], help: string, resets: string | null = null) => grade({ id: "gh_" + id, svc: "github", name, help, used, limit, unit, resets, soft: true }, now);
  const [tree, builds] = await Promise.all([
    json(get, api + "/git/trees/main?recursive=1", h).then((t) => t.truncated ? null : t.tree.reduce((n: number, x: { size?: number }) => n + (x.size || 0), 0)).catch(() => null),
    json(get, api + "/pages/builds?per_page=30", h).then((l) => l.filter((x: { created_at: string }) => +now - +new Date(x.created_at) < 36e5).length).catch(() => null),
  ]);
  const out = [I("repo", "Repository size", repo.size * 1024, GB, "bytes", "All website files plus their history. History keeps old pictures even after you replace them."), I("site", "Website size", tree, GB, "bytes", "The files that make up your live website today.")];
  if (builds !== null) out.push(I("builds", "Website updates this hour", builds, 10, "count", "GitHub slows down updates after about 10 in one hour. Your changes still go live through Supabase."));
  return out;
}
