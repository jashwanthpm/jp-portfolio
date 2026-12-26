// Returns the public profile picture of an Instagram page, for the site editor and Quotation Studio.
// Only the studio owner, or a team member with access to quotations, enquiries or the website, can ask.
// The picture is handed back to the page and saved with the quotation or the site, so nothing is stored here
// and it keeps working when Instagram's own link runs out.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { cleanHandle, findEmbedPicture, findPicture } from "./picture.ts";

const SITE = "https://jp.sakkhi.co.in";
const OWNER_LOGIN = "jashwanthpm";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const AGENT = { "User-Agent": "LinkPreview/1.0 (bot)" };
const MAX = 1048576;
const cors = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "content-type, apikey, x-studio-key", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function allowed(key: string) {
  if (!key || key.length > 300) return false;
  if (key.startsWith("jpt_")) {
    const r = await fetch(URL_ + "/functions/v1/team", { method: "POST", headers: { "Content-Type": "application/json", "x-team-token": key }, body: '{"action":"me"}' });
    const perms: string[] = r.ok ? (await r.json())?.me?.perms ?? [] : [];
    return ["quotes", "enquiries", "website"].some((p) => perms.includes(p));
  }
  const r = await fetch("https://api.github.com/user", { headers: { Authorization: "Bearer " + key, Accept: "application/vnd.github+json", "User-Agent": "jp-instagram-logo" } });
  return r.ok && (await r.json()).login === OWNER_LOGIN;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const origin = req.headers.get("origin");
  if (origin && origin !== SITE) return json({ error: "Origin not allowed." }, 403);
  try {
    if (!(await allowed(req.headers.get("x-studio-key") ?? ""))) return json({ error: "Please sign in to Studio Admin again." }, 401);
    const handle = cleanHandle((await req.json().catch(() => ({})))?.handle);
    if (!handle) return json({ error: "That is not an Instagram page." }, 400);
    let link: string | null = null;
    for (const [path, find] of [["embed/", findEmbedPicture], ["", findPicture]] as const) {
      try {
        const page = await fetch("https://www.instagram.com/" + handle + "/" + path, { headers: AGENT, signal: AbortSignal.timeout(10000) });
        const html = await page.text();
        link = page.ok ? find(html, handle) : null;
        console.log(path || "profile", link ? "picture found" : "no picture", page.status, html.length);
      } catch (e) { console.log(path || "profile", "no answer", (e as Error).message); }
      if (link) break;
    }
    if (!link) return json({ picture: null });
    const pic = await fetch(link, { headers: AGENT, signal: AbortSignal.timeout(10000), redirect: "error" });
    const type = (pic.headers.get("content-type") ?? "").split(";")[0];
    if (!pic.ok || !["image/jpeg", "image/png"].includes(type)) return json({ picture: null });
    const bytes = new Uint8Array(await pic.arrayBuffer());
    if (!bytes.length || bytes.length > MAX) return json({ picture: null });
    let s = "";
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return json({ picture: `data:${type};base64,${btoa(s)}` });
  } catch (e) {
    console.error("jp-instagram-logo", (e as Error).message);
    return json({ error: "Instagram did not answer. Please try again in a moment." }, 502);
  }
});
