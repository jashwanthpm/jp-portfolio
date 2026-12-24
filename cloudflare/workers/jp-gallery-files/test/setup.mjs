import { Miniflare, Response } from "miniflare";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
export const SITE = "https://jp.sakkhi.co.in", HOST = "https://files.sakkhi.co.in";
export const sha = (b) => createHash("sha256").update(b).digest("hex");
export const G = { open: "aaaaaaaaaaaaaaaaaaaaaaaa", pin: "bbbbbbbbbbbbbbbbbbbbbbbb", off: "cccccccccccccccccccccccc", std: "dddddddddddddddddddddddd" };
export const TOKEN = { owner: "github_pat_owner", other: "github_pat_other", team: "jpt_gallery", quotes: "jpt_quotes" };
export async function start(clients, favourites = () => null, port) {
  return new Miniflare({
    modules: [{ type: "ESModule", path: "index.js", contents: await readFile(new URL("../src/index.js", import.meta.url), "utf8") }],
    compatibilityDate: "2026-05-01", port, r2Buckets: ["BUCKET"], ratelimits: { PIN_LIMIT: { simple: { limit: 10, period: 60 } } },
    bindings: { SESSION_SECRET: "test-secret-test-secret-test-secret-00", SITE, REPO: "o/r", CONTENT_URL: SITE + "/content.json", TEAM_FN: "https://sb.test/team", FAVOURITES_FN: "https://sb.test/gallery" },
    async outboundService(req) {
      const u = new URL(req.url), a = req.headers.get("Authorization") || "";
      if (u.host === "api.github.com") return Response.json({ permissions: { push: a.endsWith(TOKEN.owner) } }, { status: a.includes("github_pat") ? 200 : 401 });
      if (u.pathname === "/content.json") return Response.json({ clients: clients() });
      if (u.pathname === "/team") { const t = req.headers.get("x-team-token"); return Response.json({ me: { perms: t === TOKEN.team ? ["gallery"] : ["quotes"], must_change: false } }); }
      if (u.pathname === "/gallery") { const r = favourites(JSON.parse(await req.text()).token); return r ? Response.json(r) : Response.json({ error: "x" }, { status: 404 }); }
      return new Response("no", { status: 500 });
    },
  });
}
