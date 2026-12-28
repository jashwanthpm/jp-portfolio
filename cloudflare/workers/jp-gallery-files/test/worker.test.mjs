import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { start, sha, G, SITE, HOST, TOKEN } from "./setup.mjs";
const photo = Buffer.from("pretend this is a photograph ".repeat(5000)), id = sha(photo).slice(0, 32), NAME = "JP & Co – ಮದುವೆ (1).JPG";
const good = "d".repeat(48);
const clients = [
  { slug: "open", r2: { id: G.open }, download: "orig" },
  { slug: "pin", r2: { id: G.pin }, download: "orig", pinSalt: "s1", pinHash: sha("s14321"), dlPinSalt: "s2", dlPinHash: sha("s29999") },
  { slug: "off", r2: { id: G.off }, download: "off" },
  { slug: "std", r2: { id: G.std }, download: "std" },
];
let mf;
const call = (path, o = {}) => mf.dispatchFetch(HOST + path, { redirect: "manual", ...o });
const put = (gid, kind, tail, body = photo, h = {}) => call(`/g/${gid}/${kind}/${tail}`, { method: "PUT", body, headers: { Authorization: "Bearer " + TOKEN.owner, "Content-Type": "image/jpeg", "Content-Length": String(body.length), "X-Content-SHA256": sha(body), ...h } });
const open = (gid, body = {}, cookie = "", h = {}) => call(`/g/${gid}/session`, { method: "POST", body: JSON.stringify(body), headers: { Origin: SITE, Cookie: cookie, ...h } });
const jar = (r) => (r.headers.get("set-cookie") || "").split(";")[0];
const orig = `originals/${id}/${encodeURIComponent(NAME)}`, prev = `previews/${id}.jpg`;
before(async () => {
  mf = await start(() => clients, (t) => t === good ? { items: [{ file: `${HOST}/g/${G.pin}/previews/${id}.jpg` }] } : null);
  for (const g of Object.values(G)) { assert.equal((await put(g, "originals", id + "/" + encodeURIComponent(NAME))).status, 201); assert.equal((await put(g, "previews", id + ".jpg")).status, 201); }
});
after(() => mf.dispose());

test("nothing is readable without a session", async () => {
  for (const p of [orig, prev]) assert.equal((await call(`/g/${G.open}/${p}`)).status, 401);
  assert.equal((await call(`/g/${G.open}/${prev}`, { headers: { Cookie: "jpg=abc.def" } })).status, 401);
});
test("an open gallery gives the exact original with its own file name", async () => {
  const s = await open(G.open); assert.deepEqual(await s.json(), { ok: true, download: true });
  assert.match(s.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
  const r = await call(`/g/${G.open}/${orig}`, { headers: { Cookie: jar(s) } });
  assert.equal(sha(Buffer.from(await r.arrayBuffer())), sha(photo));
  assert.ok(decodeURIComponent(r.headers.get("content-disposition").split("UTF-8''")[1]) === NAME);
  assert.match(r.headers.get("cache-control"), /^private/);
});
test("a session for one gallery does not open another", async () => {
  const c = jar(await open(G.open)); assert.equal((await call(`/g/${G.pin}/${prev}`, { headers: { Cookie: c } })).status, 401);
});
test("gallery PIN and download PIN are both enforced", async () => {
  assert.equal((await open(G.pin)).status, 401); assert.equal((await open(G.pin, { pin: "0000" })).status, 401);
  const v = jar(await open(G.pin, { pin: "4321" })), at = (p, c) => call(`/g/${G.pin}/${p}`, { headers: { Cookie: c } }).then((r) => r.status);
  assert.equal(await at(prev, v), 200); assert.equal(await at(orig, v), 401);
  const d = await open(G.pin, { downloadPin: "9999" }, v); assert.equal((await d.json()).download, true); assert.equal(await at(orig, jar(d)), 200);
  assert.equal((await (await open(G.pin, {}, jar(d))).json()).download, true, "reopening keeps access");
  assert.equal((await open(G.pin, { downloadPin: "9999" })).status, 401, "download PIN alone does not open the gallery");
});
test("downloads switched off blocks originals only", async () => {
  const c = jar(await open(G.off)), at = (p) => call(`/g/${G.off}/${p}`, { headers: { Cookie: c } }).then((r) => r.status);
  assert.equal(await at(prev), 200); assert.equal(await at(orig), 401);
});
test("standard-size galleries never give the original", async () => {
  const s = await open(G.std), c = jar(s); assert.equal((await s.json()).download, false);
  assert.equal((await call(`/g/${G.std}/${prev}`, { headers: { Cookie: c } })).status, 200); assert.equal((await call(`/g/${G.std}/${orig}`, { headers: { Cookie: c } })).status, 401);
});
test("PIN guessing is slowed down", async () => {
  let last; for (let i = 0; i < 14; i++) last = (await open(G.pin, { pin: "1" + i }, "", { "CF-Connecting-IP": "9.9.9.9" })).status; assert.equal(last, 429);
});
test("a favourites link opens only its own photos", async () => {
  const share = (t) => call(`/g/${G.pin}/share`, { method: "POST", body: JSON.stringify({ token: t }), headers: { Origin: SITE } });
  assert.equal((await share("e".repeat(48))).status, 404);
  const j = await (await share(good)).json(), q = `?e=${j.exp}&s=${j.sigs[id]}`;
  assert.equal((await call(`/g/${G.pin}/${prev}${q}`)).status, 200);
  assert.equal((await call(`/g/${G.pin}/${orig}${q}`)).status, 401);
  assert.equal((await call(`/g/${G.pin}/previews/${"f".repeat(32)}.jpg${q}`)).status, 401);
  assert.equal((await call(`/g/${G.open}/${prev}${q}`)).status, 401);
  assert.equal((await call(`/g/${G.pin}/${prev}?e=${j.exp + 1}&s=${j.sigs[id]}`)).status, 401);
});
test("only the owner or a gallery team member can upload", async () => {
  const b = Buffer.from("another photo"), p = sha(b).slice(0, 32) + "/a.jpg", as = (t) => put(G.open, "originals", p, b, { Authorization: "Bearer " + t }).then((r) => r.status);
  assert.equal(await as("nope"), 401); assert.equal(await as(TOKEN.other), 401); assert.equal(await as(TOKEN.quotes), 401); assert.equal(await as(TOKEN.team), 201);
});
test("uploads never replace a photo, and damaged ones are refused", async () => {
  const again = await (await put(G.open, "previews", id + ".jpg", Buffer.from("something else"))).json(); assert.equal(again.existed, true); assert.equal(again.size, photo.length);
  const b = Buffer.from("third photo"), pid = sha(b).slice(0, 32);
  assert.equal((await put(G.open, "previews", pid + ".jpg", b, { "X-Content-SHA256": sha("different") })).status, 422);
  assert.equal((await put(G.open, "originals", id + "/x.jpg", b)).status, 400);
  assert.equal((await put(G.open, "previews", pid + ".jpg", b, { "Content-Type": "text/html" })).status, 415);
  assert.equal((await put(G.open, "previews", pid + ".jpg", b, { "Content-Type": "image/svg+xml" })).status, 415);
});
test("odd paths, other sites and deletes are refused", async () => {
  for (const p of ["/", `/g/${G.open}/`, `/g/${G.open}/secrets/${id}.jpg`, `/g/${G.open}/originals/${id}/..%2F..%2Fx`, `/g/../x`]) assert.ok((await call(p)).status >= 400);
  assert.equal((await call(`/g/${G.open}/session`, { method: "POST", headers: { Origin: "https://evil.example" } })).status, 403);
  assert.equal((await call(`/g/${G.open}/session`, { method: "POST" })).status, 404);
  assert.equal((await call(`/g/${G.open}/${prev}`, { method: "DELETE", headers: { Authorization: "Bearer " + TOKEN.owner } })).status, 405);
  assert.equal((await call(`/g/${G.open}/inventory`)).status, 401);
  assert.equal((await open("9".repeat(24))).status, 404);
});
test("repeat views and part downloads work", async () => {
  const c = jar(await open(G.open)), r = await call(`/g/${G.open}/${prev}`, { headers: { Cookie: c } }); await r.arrayBuffer();
  assert.equal((await call(`/g/${G.open}/${prev}`, { headers: { Cookie: c, "If-None-Match": r.headers.get("etag") } })).status, 304);
  const p = await call(`/g/${G.open}/${prev}`, { headers: { Cookie: c, Range: "bytes=10-19" } });
  assert.equal(p.status, 206); assert.equal(p.headers.get("content-range"), `bytes 10-19/${photo.length}`); assert.equal(Buffer.from(await p.arrayBuffer()).toString(), photo.subarray(10, 20).toString());
  assert.equal((await call(`/g/${G.open}/${prev}`, { method: "HEAD", headers: { Cookie: c } })).headers.get("content-length"), String(photo.length));
});
test("the studio owner sees every gallery", async () => {
  const r = await call("/owner", { method: "POST", headers: { Origin: SITE, Authorization: "Bearer " + TOKEN.owner } });
  assert.equal((await call(`/g/${G.pin}/${orig}`, { headers: { Cookie: jar(r) } })).status, 200);
  assert.equal((await call("/owner", { method: "POST", headers: { Origin: SITE, Authorization: "Bearer " + TOKEN.other } })).status, 401);
});
test("a renamed photo still downloads", async () => {
  const c = jar(await open(G.open)); assert.equal((await call(`/g/${G.open}/originals/${id}/New%20name.jpg`, { headers: { Cookie: c } })).status, 200);
});

test("a PIN changed by instant publishing applies before GitHub catches up, and never falls back", async () => {
  const g = (pin) => ({ slug: "x", r2: { id: G.pin }, pinSalt: "s", pinHash: sha("s" + pin) });
  let l = { _rev: 5, clients: [g("2222")] };
  const m = await start(() => [g("1111")], () => null, undefined, () => l);
  const go = async (gid, pin) => (await m.dispatchFetch(`${HOST}/g/${gid}/session`, { method: "POST", body: JSON.stringify({ pin }), headers: { Origin: SITE } })).status;
  try {
    assert.equal(await go(G.pin, "1111"), 401); assert.equal(await go(G.pin, "2222"), 200);
    l = null; await new Promise((ok) => setTimeout(ok, 7000));
    assert.equal(await go(G.open, "x"), 404, "an unknown gallery forces a refresh while Supabase is down");
    assert.equal(await go(G.pin, "1111"), 401); assert.equal(await go(G.pin, "2222"), 200);
  } finally { await m.dispose(); }
});

test("a Drive photo in a favourites list passes through and is never saved", async () => {
  const D = "https://lh3.googleusercontent.com/d/", ok = "a".repeat(48);
  const m = await start(() => [], (t) => t === ok ? { items: ["ok=w2400", "away", "page"].map((x) => ({ file: D + x })).concat({ file: "https://evil.example/x" }) } : null);
  const go = (source, token = ok, h = { Origin: SITE }) => m.dispatchFetch(HOST + "/drive", { method: "POST", headers: h, body: JSON.stringify({ token, source }) });
  try {
    const r = await go(D + "ok=w2400"); assert.equal(r.status, 200); assert.equal(await r.text(), "drive photo"); assert.equal(r.headers.get("access-control-allow-origin"), SITE);
    assert.equal((await go(D + "other")).status, 403); assert.equal((await go("https://evil.example/x")).status, 400);
    assert.equal((await go(D + "ok=w2400", "b".repeat(48))).status, 404); assert.equal((await go(D + "ok=w2400", "x")).status, 400);
    assert.equal((await go(D + "away")).status, 502); assert.equal((await go(D + "page")).status, 502);
    assert.equal((await go(D + "ok=w2400", ok, {})).status, 404); assert.equal((await go(D + "ok=w2400", ok, { Origin: "https://evil.example" })).status, 403);
    assert.equal((await (await m.getR2Bucket("BUCKET")).list()).objects.length, 0);
  } finally { await m.dispose(); }
});

test("photos are deleted only after their gallery is gone from the published site", async () => {
  const c = (id) => ({ slug: id.slice(0, 3), r2: { id } });
  let l = { _rev: 5, clients: [c(G.open), c(G.pin)], hi: { ["x/" + G.open]: "y" } };
  const m = await start(() => [c(G.open), c(G.pin)], () => null, undefined, () => l);
  const auth = (t) => ({ Authorization: "Bearer " + t }), del = (gid, t = TOKEN.owner) => m.dispatchFetch(`${HOST}/g/${gid}`, { method: "DELETE", headers: { Origin: SITE, ...auth(t) } });
  const bucket = await m.getR2Bucket("BUCKET"), left = async () => (await bucket.list()).objects.map((o) => o.key.split("/")[1]);
  try {
    for (const g of [G.open, G.pin]) for (const k of ["originals/a/x.jpg", "previews/a.jpg", "thumbnails/a.jpg"]) await bucket.put(`galleries/${g}/${k}`, "p");
    assert.equal((await del(G.open)).status, 409, "still published"); assert.equal((await left()).length, 6);
    l = { ...l, _rev: 6, clients: [c(G.pin)], portfolio: [`${HOST}/g/${G.open}/previews/a.jpg`] };
    assert.equal((await del(G.open)).status, 409, "still used elsewhere on the site");
    const ok = { _rev: 7, clients: [c(G.pin)], hi: l.hi };
    l = null; assert.equal((await del(G.open)).status, 503, "cannot confirm, so keep"); assert.equal((await left()).length, 6);
    l = ok; assert.equal((await del(G.open, "nope")).status, 401); assert.equal((await del(G.open, TOKEN.quotes)).status, 401); assert.equal((await left()).length, 6);
    const r = await del(G.open); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, photos: 1, files: 3, more: false });
    assert.deepEqual([...new Set(await left())], [G.pin], "other galleries are untouched");
    assert.equal((await (await del(G.open)).json()).files, 0, "doing it twice is harmless");
  } finally { await m.dispose(); }
});

test("single photos are deleted only once they are off the published site", async () => {
  const [A, B, D2] = ["a", "b", "c"].map((x) => x.repeat(32)), src = (p) => `${HOST}/g/${G.open}/previews/${p}.jpg`;
  let l = { _rev: 5, clients: [{ slug: "x", r2: { id: G.open }, cover: src(B), sets: [{ photos: [src(A), src(D2)] }] }] };
  const m = await start(() => [], () => null, undefined, () => l), bucket = await m.getR2Bucket("BUCKET");
  const del = (ids, t = TOKEN.owner) => m.dispatchFetch(`${HOST}/g/${G.open}/photos`, { method: "DELETE", headers: { Origin: SITE, Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
  const left = async () => (await bucket.list()).objects.length;
  try {
    for (const g of [G.open, G.pin]) for (const p of [A, B, D2]) for (const k of [`originals/${p}/IMG 1.jpg`, `previews/${p}.jpg`, `thumbnails/${p}.jpg`]) await bucket.put(`galleries/${g}/${k}`, "p");
    assert.deepEqual((await (await del([A])).json()).kept, [A], "still published"); assert.equal(await left(), 18);
    l = { ...l, _rev: 6, clients: [{ ...l.clients[0], sets: [{ photos: [src(D2)] }] }], hi: { [src(A)]: "x" } };
    const now = l; l = null; assert.equal((await del([A])).status, 503); l = now;
    assert.equal((await del([A], "nope")).status, 401); assert.equal((await del([A], TOKEN.quotes)).status, 401);
    for (const bad of [[], ["../x"], [""], Array.from({ length: 41 }, (_, i) => String(i).padStart(32, "0")), "a"]) assert.equal((await del(bad)).status, 400);
    assert.equal(await left(), 18);
    assert.deepEqual(await (await del([A, B])).json(), { ok: true, deleted: [A], kept: [B] }, "the cover is kept");
    assert.equal(await left(), 15); assert.equal((await bucket.list({ prefix: `galleries/${G.pin}/` })).objects.length, 9, "other galleries are untouched");
    assert.equal((await del([A])).status, 200, "doing it twice is harmless");
  } finally { await m.dispose(); }
});
