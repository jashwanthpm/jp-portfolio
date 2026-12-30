// What a team member may change on the live site. Anything that could run code on the
// site (scripts, admin pages, edited HTML) is refused, because it could reach the owner's sign-in.
export class Deny extends Error { status = 403; }

const PAGES = ["index.html", "portfolio.html", "clients.html", "about.html", "contact.html", "gallery.html"];
const PROTECTED = /^(admin|assets|cloudflare|supabase)\//i;
const IMAGE = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;
const STUB = /^g\/[^/]+\/index\.html$/;

export function cleanPath(raw: string, encoded = true) {
  let p: string;
  try { p = encoded ? raw.split("/").map((s) => decodeURIComponent(s)).join("/") : raw; } catch { throw new Deny("Not allowed."); }
  if (!p || p.split("/").some((s) => !s || s === "." || s === ".." || s.startsWith(".")) || /[\\\0?#]/.test(p)) throw new Deny("Not allowed: " + p);
  return p;
}
const isImage = (p: string) => IMAGE.test(p) && !PROTECTED.test(p);

export function checkDelete(path: string) {
  if (!isImage(path) && !STUB.test(path)) throw new Deny("Only the owner can delete " + path);
}

const OG = /<!--og-->[\s\S]*?<!--\/og-->/;
function ogIsSafe(block: string) {
  return block.replace(/^<!--og-->|<!--\/og-->$/g, "")
    .replace(/<title>[^<]*<\/title>/gi, "")
    .replace(/<meta(\s+(name|property|content)="[^"<>]*")+\s*\/?>/gi, "")
    .trim() === "";
}
// Everything outside the share-preview block must stay as it was.
function frame(html: string) {
  const og = html.match(OG)?.[0];
  if (og && !ogIsSafe(og)) throw new Deny("That share preview has content that is not allowed.");
  const out = og ? html.replace(OG, "\u0000") : html.replace(/<title>[^<]*<\/title>/, "\u0000");
  return out.replace(/\r/g, "").trim();
}

const RISKY = [/<\s*\/?\s*(script|iframe|object|embed|svg|math|base|form|meta|link|style)\b/i, /<[a-z][^>]*[\s/]on[a-z]+\s*=/i, /["'`]\s*\/?\s*on[a-z]+\s*=/i, /javascript\s*:/i, /data\s*:\s*text\/html/i];
function strings(v: unknown, out: string[] = []) {
  if (typeof v === "string") out.push(v);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); strings(x, out); }
  return out;
}

// Empty values and share-preview marks are ignored: the editors fill those in by themselves.
function tidy(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(tidy);
  if (!v || typeof v !== "object") return v;
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)]).filter(([k, x]) => !(["ogImg", "ogv", "ogs", "stubSig"].includes(k as string) || x === null || x === undefined || x === "" || x === false || (typeof x === "object" && !Object.keys(x as object).length))).sort(([a], [b]) => (a as string) < (b as string) ? -1 : 1));
}

// keepGalleries: this person may change the website, but not the client galleries.
export async function checkFile(path: string, next: () => Promise<string>, readMain: (p: string) => Promise<string | null>, keepGalleries = false) {
  if (isImage(path)) return;
  if (path === "content.json") {
    let data: unknown;
    try { data = JSON.parse(await next()); } catch { throw new Deny("The website content could not be read, so it was not saved."); }
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Deny("Not allowed.");
    const now = JSON.parse((await readMain(path)) || "{}");
    if (keepGalleries && JSON.stringify(tidy(now.clients || [])) !== JSON.stringify(tidy((data as Record<string, unknown>).clients || []))) throw new Deny("You can view galleries, but not change them.");
    const before = new Set(strings(now));
    const bad = strings(data).find((s) => !before.has(s) && RISKY.some((r) => r.test(s)));
    if (bad) throw new Deny("Code is not allowed in website text: " + bad.slice(0, 60));
    return;
  }
  if (PAGES.includes(path)) {
    const old = await readMain(path);
    if (old === null || frame(old) !== frame(await next())) throw new Deny("Only the share preview of " + path + " can be changed.");
    return;
  }
  if (STUB.test(path)) {
    const tpl = await readMain("gallery.html");
    if (tpl === null) throw new Deny("Gallery template is missing.");
    const want = frame(tpl.replace(/(href|src)="assets\//g, '$1="/assets/'));
    const got = frame((await next()).replace(/<script>window\.GSLUG="[^"\\<>]*"<\/script>/, ""));
    if (want !== got) throw new Deny("That gallery page does not match your gallery template.");
    return;
  }
  throw new Deny("Only the owner can change " + path);
}
