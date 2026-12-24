import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-gh-token, apikey, authorization",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const J = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const okSlug = (s: unknown) => typeof s === "string" && /^[a-z0-9-]{1,80}$/.test(s);
const okEmail = (e: unknown) => typeof e === "string" && e.length < 255 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const okVisitor = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const txt = (s: unknown, n = 300) => (typeof s === "string" ? s.slice(0, n) : null);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = new URL(req.url);

  // Owner view: only someone whose GitHub token can push to the portfolio repo.
  if (req.method === "GET") {
    const t = req.headers.get("x-gh-token") || "";
    const g = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", {
      headers: { Authorization: "Bearer " + t, "User-Agent": "gallery-activity" },
    });
    const repo = g.ok ? await g.json() : null;
    if (!repo?.permissions?.push) return J({ error: "Not allowed" }, 403);

    // Recent activity across every gallery (notifications).
    if (url.searchParams.get("feed")) {
      const [e, d, f] = await Promise.all([
        db.from("gallery_emails").select("gallery_slug,email,visitor_id,visitor_name,phone,created_at").order("created_at", { ascending: false }).limit(60),
        db.from("gallery_events").select("gallery_slug,email,visitor_id,visitor_name,kind,file,n,created_at,resolution,set_name").order("created_at", { ascending: false }).limit(80),
        db.from("gallery_favorites").select("gallery_slug,email,visitor_id,list_name,file,created_at").order("created_at", { ascending: false }).limit(200),
      ]);
      return J({ emails: e.data || [], events: d.data || [], favorites: f.data || [] });
    }

    const slug = url.searchParams.get("slug");
    if (!okSlug(slug)) return J({ error: "Bad gallery" }, 400);
    const [e, d, f] = await Promise.all([
      db.from("gallery_emails").select("email,visitor_id,visitor_name,phone,created_at").eq("gallery_slug", slug).order("created_at", { ascending: false }).limit(2000),
      db.from("gallery_events").select("email,visitor_id,visitor_name,kind,file,n,created_at,resolution,set_name").eq("gallery_slug", slug).order("created_at", { ascending: false }).limit(5000),
      db.from("gallery_favorites").select("email,visitor_id,file,list_name,created_at").eq("gallery_slug", slug).order("created_at").limit(5000),
    ]);
    return J({ emails: e.data || [], events: d.data || [], favorites: f.data || [] });
  }

  // Visitor actions from a client gallery.
  if (req.method !== "POST") return J({ error: "Method not allowed" }, 405);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return J({ error: "Bad request" }, 400); }
  const slug = b.slug;
  if (b.action !== "getfavshare" && b.action !== "photo" && !okSlug(slug)) return J({ error: "Bad gallery" }, 400);
  const email = okEmail(b.email) ? (b.email as string).toLowerCase() : null;
  const visitorId = okVisitor(b.visitor_id) ? String(b.visitor_id).toLowerCase() : null;
  const visitorName = txt(b.visitor_name, 100);
  const phone = txt(b.phone, 30);
  const file = txt(b.file, 500);
  const list = txt(b.list, 80) || "My Favorites";

  switch (b.action) {
    case "photo": {
      const raw = typeof b.source === "string" ? b.source : "";
      let target: URL;
      try { target = new URL(raw); } catch { return J({ error: "Invalid photo URL" }, 400); }
      // Only Google's image host is needed here. Everything else already downloads directly.
      const allowed = (u: URL) => u.protocol === "https:" && u.hostname.endsWith(".googleusercontent.com");
      if (!allowed(target)) return J({ error: "This photo host is not allowed for secure download: " + target.hostname }, 400);
      // Only photos in a live favourites link, so this can't be used to pull other files through your allowance.
      const share = typeof b.token === "string" && /^[a-f0-9]{48}$/.test(b.token) ? b.token : "";
      if (!share) return J({ error: "Open the favourites link again to download." }, 403);
      const { data: list_ } = await db.from("gallery_favorite_shares").select("gallery_slug,list_name,visitor_id,email").eq("share_token", share).eq("revoked", false).maybeSingle();
      if (!list_) return J({ error: "This favorites link is unavailable." }, 404);
      let own = db.from("gallery_favorites").select("id").eq("gallery_slug", list_.gallery_slug).eq("list_name", list_.list_name).eq("file", raw);
      own = list_.visitor_id ? own.eq("visitor_id", list_.visitor_id) : own.eq("email", list_.email || "");
      const { data: hit } = await own.limit(1);
      if (!hit?.length) return J({ error: "That photo is not in this list." }, 403);
      let upstream: Response | null = null;
      for (let redirects = 0; redirects < 4; redirects++) {
        try { upstream = await fetch(target, { redirect: "manual" }); }
        catch (e) { return J({ error: "The photo host could not be reached: " + String(e).slice(0, 180) }, 502); }
        if ([301, 302, 303, 307, 308].includes(upstream.status)) {
          const location = upstream.headers.get("location");
          if (!location) return J({ error: "The photo host returned an invalid redirect." }, 502);
          target = new URL(location, target);
          if (!allowed(target)) return J({ error: "The photo host redirected to an unsupported address." }, 502);
          continue;
        }
        break;
      }
      if (!upstream || !upstream.ok) return J({ error: "The photo host returned HTTP " + (upstream?.status || 502) }, 502);
      const size = Number(upstream.headers.get("content-length") || 0);
      if (size > 50 * 1024 * 1024) return J({ error: "This photo is larger than the 50 MB download limit." }, 413);
      const MAX = 50 * 1024 * 1024;
      if (size > MAX) return J({ error: "This photo is larger than the 50 MB download limit." }, 413);
      if (!upstream.body) return J({ error: "The photo host returned an empty image." }, 502);
      // Stream the photo through instead of buffering the complete file in memory.
      let seen = 0;
      const limited = upstream.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, ctl) {
          seen += chunk.byteLength;
          if (seen > MAX) { ctl.error(new Error("Photo exceeds the 50 MB download limit.")); return; }
          ctl.enqueue(chunk);
        },
      }));
      const headers: Record<string, string> = {
        ...cors,
        "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "private, max-age=300",
        "Access-Control-Expose-Headers": "Content-Length, Content-Type",
      };
      if (size && !upstream.headers.get("content-encoding")) headers["Content-Length"] = String(size);
      return new Response(limited, { status: 200, headers });
    }
    case "email": {
      if (!visitorId) return J({ error: "Missing visitor id" }, 400);
      if (!email && !visitorName && !phone) return J({ ok: true });
      let existing = await db.from("gallery_emails").select("id").eq("gallery_slug", slug).eq("visitor_id", visitorId).limit(1);
      if (!existing.data?.length && email) {
        existing = await db.from("gallery_emails").select("id").eq("gallery_slug", slug).eq("email", email).limit(1);
      }
      const values = { gallery_slug: slug, gallery_name: txt(b.name, 200), email, visitor_id: visitorId, visitor_name: visitorName, phone, action: "gate" };
      if (existing.data?.length) await db.from("gallery_emails").update(values).eq("id", existing.data[0].id);
      else await db.from("gallery_emails").insert(values);
      return J({ ok: true });
    }
    case "download":
      await db.from("gallery_events").insert({ gallery_slug: slug, email, visitor_id: visitorId, visitor_name: visitorName, kind: "download", file, n: 1, resolution: txt(b.res, 20), set_name: txt(b.set, 100) });
      return J({ ok: true });
    case "zip":
      await db.from("gallery_events").insert({ gallery_slug: slug, email, visitor_id: visitorId, visitor_name: visitorName, kind: "zip", file, n: Math.min(Math.max(parseInt(String(b.n)) || 1, 1), 5000), resolution: txt(b.res, 20), set_name: txt(b.set, 100) });
      return J({ ok: true });
    case "fav": {
      if (!visitorId || !file) return J({ error: "Missing visitor or file" }, 400);
      if (email) {
        const { data: byEmail, error: lookupError } = await db.from("gallery_favorites").select("id").eq("gallery_slug", slug).eq("email", email).eq("list_name", list).eq("file", file).limit(1);
        if (lookupError) { console.error("favorite lookup failed", lookupError); return J({ error: "Could not verify this favorite. Please try again." }, 500); }
        if (byEmail?.length) {
          const { error } = await db.from("gallery_favorites").update({ visitor_id: visitorId, file_name: txt(b.name, 250) || file.split("/").pop() || "photo" }).eq("id", byEmail[0].id);
          if (error) { console.error("favorite identity update failed", error); return J({ error: "Could not save this favorite. Please try again." }, 500); }
          return J({ ok: true });
        }
      }
      const { error } = await db.from("gallery_favorites").upsert({ gallery_slug: slug, email, visitor_id: visitorId, file, file_name: txt(b.name, 250) || file.split("/").pop() || "photo", list_name: list }, { onConflict: "gallery_slug,visitor_id,list_name,file" });
      if (error) { console.error("favorite upsert failed", error); return J({ error: "Could not save this favorite. Please try again." }, 500); }
      return J({ ok: true });
    }
    case "unfav": {
      if (!visitorId || !file) return J({ error: "Missing visitor or file" }, 400);
      const { error: visitorError } = await db.from("gallery_favorites").delete().eq("gallery_slug", slug).eq("visitor_id", visitorId).eq("list_name", list).eq("file", file);
      if (visitorError) { console.error("favorite delete failed", visitorError); return J({ error: "Could not remove this favorite. Please try again." }, 500); }
      if (email) {
        const { error: emailError } = await db.from("gallery_favorites").delete().eq("gallery_slug", slug).eq("email", email).eq("list_name", list).eq("file", file);
        if (emailError) { console.error("favorite email delete failed", emailError); return J({ error: "Could not remove this favorite. Please try again." }, 500); }
      }
      return J({ ok: true });
    }
    case "rename":
      if (!visitorId) return J({ error: "Missing visitor" }, 400);
      await db.from("gallery_favorites").update({ list_name: list }).eq("gallery_slug", slug).eq("visitor_id", visitorId).eq("list_name", txt(b.old, 80) || "My Favorites");
      if (email) await db.from("gallery_favorites").update({ list_name: list }).eq("gallery_slug", slug).eq("email", email).eq("list_name", txt(b.old, 80) || "My Favorites");
      return J({ ok: true });
    case "dellist":
      if (!visitorId) return J({ error: "Missing visitor" }, 400);
      await db.from("gallery_favorites").delete().eq("gallery_slug", slug).eq("visitor_id", visitorId).eq("list_name", list);
      if (email) await db.from("gallery_favorites").delete().eq("gallery_slug", slug).eq("email", email).eq("list_name", list);
      return J({ ok: true });
    case "myfavs": {
      if (!visitorId && !email) return J({ items: [] });
      const rows: { file: string; list_name: string }[] = [];
      if (visitorId) {
        const { data } = await db.from("gallery_favorites").select("file,list_name").eq("gallery_slug", slug).eq("visitor_id", visitorId).order("created_at").limit(5000);
        rows.push(...(data || []));
      }
      if (email) {
        const { data } = await db.from("gallery_favorites").select("file,list_name").eq("gallery_slug", slug).eq("email", email).order("created_at").limit(5000);
        rows.push(...(data || []));
      }
      const unique = new Map(rows.map((r) => [r.list_name + "|" + r.file, { file: r.file, list: r.list_name }]));
      return J({ items: [...unique.values()] });
    }
    case "sharefav": {
      const ghToken = req.headers.get("x-gh-token") || "";
      if (!ghToken) return J({ error: "Owner authorization is required." }, 403);
      const gh = await fetch("https://api.github.com/repos/jashwanthpm/jp-portfolio", {
        headers: { Authorization: "Bearer " + ghToken, "User-Agent": "gallery-favorites-share" },
      });
      const repoInfo = gh.ok ? await gh.json() : null;
      if (!repoInfo?.permissions?.push) return J({ error: "Not allowed" }, 403);
      const listName = txt(b.list, 80) || "My Favorites";
      if (!visitorId && !email) return J({ error: "Missing client identity." }, 400);
      let query = db.from("gallery_favorites").select("file,created_at,file_name").eq("gallery_slug", slug).eq("list_name", listName);
      query = visitorId ? query.eq("visitor_id", visitorId) : query.eq("email", email);
      const { data: rows, error: rowsError } = await query.order("created_at", { ascending: true }).limit(5000);
      if (rowsError) { console.error("favorite share lookup failed", rowsError); return J({ error: "Could not load this favorite list." }, 500); }
      if (!rows?.length) return J({ error: "This favorite list is empty or no longer available." }, 404);
      const suppliedNames = b.names && typeof b.names === "object" ? b.names as Record<string, unknown> : {};
      const items = rows.map((r) => ({ file: r.file, name: txt(suppliedNames[r.file], 250) || txt(r.file_name, 250) || r.file.split("/").pop() || "photo", created_at: r.created_at }));
      const identity = visitorId ? db.from("gallery_favorite_shares").select("id,share_token").eq("gallery_slug", slug).eq("list_name", listName).eq("visitor_id", visitorId).eq("revoked", false).order("created_at", { ascending: false }).limit(1).maybeSingle() : db.from("gallery_favorite_shares").select("id,share_token").eq("gallery_slug", slug).eq("list_name", listName).eq("email", email).eq("revoked", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
      let { data: existing, error: identityError } = await identity;
      if (identityError) { console.error("favorite share identity lookup failed", identityError); return J({ error: "Could not update this favorites link." }, 500); }
      if (!existing && visitorId && email) {
        const fallback = await db.from("gallery_favorite_shares").select("id,share_token").eq("gallery_slug", slug).eq("list_name", listName).eq("email", email).eq("revoked", false).maybeSingle();
        existing = fallback.data;
      }
      const values = {
        gallery_slug: slug,
        gallery_name: txt(b.gallery_name, 200) || txt(b.name, 200) || slug,
        cover_url: txt(b.cover, 2000) || items[0]?.file || "",
        cover_position: txt(b.cover_position, 40) || "50% 35%",
        logo_url: txt(b.logo, 1000) || "",
        company_name: txt(b.company_name, 100) || "Off beat by JP",
        gallery_layout: b.gallery_layout && typeof b.gallery_layout === "object" ? b.gallery_layout : {},
        visitor_id: visitorId,
        list_name: listName,
        visitor_name: txt(b.visitor_name, 100) || "",
        email,
        items,
        revoked: false,
      };
      if (existing?.id) {
        const { error } = await db.from("gallery_favorite_shares").update(values).eq("id", existing.id);
        if (error) { console.error("favorite share update failed", error); return J({ error: "Could not update this favorites link." }, 500); }
        return J({ ok: true, token: existing.share_token, count: items.length, updated: true });
      }
      const bytes = new Uint8Array(24);
      crypto.getRandomValues(bytes);
      const shareToken = Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
      const { error: insertError } = await db.from("gallery_favorite_shares").insert({ ...values, share_token: shareToken });
      if (insertError) { console.error("favorite share create failed", insertError); return J({ error: "Could not create the share link." }, 500); }
      return J({ ok: true, token: shareToken, count: items.length, updated: false });
    }
    case "getfavshare": {
      const shareToken = typeof b.token === "string" && /^[a-f0-9]{48}$/.test(b.token) ? b.token : "";
      if (!shareToken) return J({ error: "This favorites link is invalid." }, 400);
      const { data, error } = await db.from("gallery_favorite_shares").select("id,gallery_slug,gallery_name,cover_url,cover_position,logo_url,company_name,gallery_layout,list_name,visitor_name,visitor_id,email,items,created_at").eq("share_token", shareToken).eq("revoked", false).maybeSingle();
      if (error) { console.error("favorite share read failed", error); return J({ error: "Could not open this favorite list." }, 500); }
      if (!data) return J({ error: "This favorites link is unavailable." }, 404);
      let query = db.from("gallery_favorites").select("file,created_at,file_name").eq("gallery_slug", data.gallery_slug).eq("list_name", data.list_name);
      query = data.visitor_id ? query.eq("visitor_id", data.visitor_id) : query.eq("email", data.email || "");
      const { data: liveRows, error: liveError } = await query.order("created_at", { ascending: true }).limit(5000);
      if (liveError) { console.error("favorite share refresh failed", liveError); return J({ error: "Could not refresh this favorite list." }, 500); }
      const savedNames = new Map((Array.isArray(data.items) ? data.items : []).filter((x) => x && typeof x.file === "string").map((x) => [x.file, typeof x.name === "string" ? x.name : ""]));
      const currentItems = (liveRows || []).map((r) => ({ file: r.file, name: txt(r.file_name, 250) || savedNames.get(r.file) || r.file.split("/").pop() || "photo", created_at: r.created_at }));
      return J({ ok: true, gallery: data.gallery_name, cover: data.cover_url || currentItems[0]?.file || "", coverPosition: data.cover_position || "50% 35%", logo: data.logo_url || "", companyName: data.company_name || "Off beat by JP", layout: data.gallery_layout || {}, list: data.list_name, selectedBy: data.visitor_name, items: currentItems, createdAt: data.created_at });
    }
    default:
      return J({ error: "Unknown action" }, 400);
  }
});

