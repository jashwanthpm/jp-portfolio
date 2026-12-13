const SITE_ORIGIN = "https://jp.sakkhi.co.in";
const PAGE_PATH = "/admin/conversation";
const API_PREFIX = "/api/conversation";
const SESSION_COOKIE = "jp_conversation_session";
const SESSION_SECONDS = 12 * 60 * 60;
const encoder = new TextEncoder();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers
    }
  });
}

function pageHeaders() {
  return {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex, nofollow",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin"
  };
}

function loginPage(message = "") {
  const safe = String(message).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0c0b0a"><title>Private access — Conversation Studio</title><style>
  :root{color-scheme:dark;--bg:#0c0b0a;--p:#141210;--l:#2a2521;--fg:#f0eae0;--m:#9a8f82;--a:#c9a46a}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:22px;background:var(--bg);color:var(--fg);font:14px/1.5 Inter,-apple-system,system-ui,sans-serif}.card{width:min(420px,100%);padding:30px;background:var(--p);border:1px solid var(--l);border-radius:18px}.ey{color:var(--a);font-size:10px;letter-spacing:.2em;text-transform:uppercase}h1{font:500 36px/1.05 Georgia,serif;margin:10px 0}p{color:var(--m);font-size:13px;margin:0 0 22px}label{display:block;font-size:12px;margin-bottom:7px}input{width:100%;padding:13px;background:#100e0d;border:1px solid var(--l);border-radius:9px;color:var(--fg);font:inherit;outline:none}input:focus{border-color:var(--a)}button{width:100%;margin-top:12px;padding:12px;background:var(--a);border:1px solid var(--a);border-radius:9px;color:#17120b;font:600 13px inherit;cursor:pointer}button:disabled{opacity:.5;cursor:wait}#err{min-height:20px;margin:12px 0 0;color:#ff9d8e;font-size:12px}a{display:block;margin-top:18px;text-align:center;color:var(--m);font-size:12px;text-decoration:none}</style></head><body><main class="card"><div class="ey">Jashwanth JP · Private</div><h1>Conversation Studio</h1><p>Enter your private access password to continue.</p><form id="f"><label for="pw">Access password</label><input id="pw" type="password" autocomplete="current-password" required autofocus><button id="go" type="submit">Continue</button><div id="err" role="alert">${safe}</div></form><a href="/">← Back to portfolio</a></main><script>
  const f=document.getElementById("f"),p=document.getElementById("pw"),b=document.getElementById("go"),e=document.getElementById("err");
  f.addEventListener("submit",async ev=>{ev.preventDefault();if(!p.value)return;b.disabled=true;b.textContent="Checking…";e.textContent="";
   try{const r=await fetch("/api/conversation/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:p.value})});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||"Could not sign in.");location.replace("/admin/conversation.html")}
   catch(x){e.textContent=x.message||"Could not sign in.";b.disabled=false;b.textContent="Continue";p.focus()}
  });
  </script></body></html>`;
}

function getCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}

function base64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function validSession(request, env) {
  if (!env.STUDIO_PASSWORD || env.STUDIO_PASSWORD.length < 16) return false;
  const token = getCookie(request, SESSION_COOKIE);
  const dot = token.indexOf(".");
  if (dot < 1) return false;
  const exp = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!/^\d{10,}$/.test(exp) || Number(exp) <= Math.floor(Date.now() / 1000)) return false;
  if (Number(exp) > Math.floor(Date.now() / 1000) + SESSION_SECONDS + 60) return false;
  const expected = await hmac("jp-conversation-session|" + exp, env.STUDIO_PASSWORD);
  return safeEqual(signature, expected);
}

function cookieHeader(value, maxAge) {
  return SESSION_COOKIE + "=" + value + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Strict";
}

function originAllowed(request) {
  return request.headers.get("Origin") === SITE_ORIGIN;
}

async function readJson(request, limit = 9000) {
  const raw = await request.text();
  if (raw.length > limit) throw new Error("The message is too long.");
  try { return JSON.parse(raw); } catch { throw new Error("Please check the message and try again."); }
}

function promptFor({ mode, tone, message, context }) {
  const tones = {
    simple: "Use simple, natural, everyday wording. Keep it concise and clear.",
    friendly: "Use a warm, friendly and considerate tone without sounding overly familiar.",
    professional: "Use a polished, respectful and professional tone without sounding stiff."
  };
  const task = mode === "reply"
    ? "Write a reply that Jashwanth can send directly to the client in response to the client's message."
    : "Improve the user's draft message while preserving its exact meaning, facts, names, amounts, dates and commitments.";
  const extra = mode === "reply" && context ? "\nWhat Jashwanth wants to communicate: " + context : "";
  return [
    task,
    tones[tone] || tones.simple,
    "Write like a real person, not an AI. Prefer concise Indian English where natural. Do not add greetings, sign-offs, emojis, explanations or quotation marks unless they genuinely fit. Never invent prices, dates, delivery promises, policies or facts. Return only the final message, ready to copy.",
    "Message:\n" + message + extra
  ].join("\n\n");
}

async function callGemini(apiKey, model, prompt) {
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: "You are a careful writing assistant for a wedding and event photographer. Follow the requested tone and never invent details." }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.65, maxOutputTokens: 650 }
    })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) return { ok: false, status: response.status, payload };
  const text = (payload.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
  if (!text) return { ok: false, status: 502, payload: { error: { message: "The model returned an empty response." } } };
  return { ok: true, text };
}

async function handleApi(request, env, path) {
  if (request.method === "OPTIONS") {
    if (!originAllowed(request)) return new Response(null, { status: 403 });
    return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": SITE_ORIGIN, "Vary": "Origin" } });
  }

  if (path === API_PREFIX + "/login" && request.method === "POST") {
    if (!originAllowed(request)) return json({ error: "This request is not allowed." }, 403);
    if (!env.STUDIO_PASSWORD || env.STUDIO_PASSWORD.length < 16) {
      return json({ error: "Private access is not configured yet. Add the STUDIO_PASSWORD secret in Cloudflare first." }, 503);
    }
    let body;
    try { body = await readJson(request, 2000); } catch (e) { return json({ error: e.message }, 400); }
    const supplied = typeof body.password === "string" ? body.password : "";
    const [expectedHash, suppliedHash] = await Promise.all([
      crypto.subtle.digest("SHA-256", encoder.encode(env.STUDIO_PASSWORD)),
      crypto.subtle.digest("SHA-256", encoder.encode(supplied))
    ]);
    const expected = base64url(new Uint8Array(expectedHash));
    const actual = base64url(new Uint8Array(suppliedHash));
    if (!safeEqual(expected, actual)) return json({ error: "That password wasn't correct. Please try again." }, 401);
    const exp = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
    const token = exp + "." + await hmac("jp-conversation-session|" + exp, env.STUDIO_PASSWORD);
    return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(token, SESSION_SECONDS) });
  }

  if (path === API_PREFIX + "/logout" && request.method === "POST") {
    if (!originAllowed(request)) return json({ error: "This request is not allowed." }, 403);
    return json({ ok: true }, 200, { "Set-Cookie": cookieHeader("", 0) });
  }

  if (path === API_PREFIX + "/session" && request.method === "GET") {
    return json({ authenticated: await validSession(request, env) });
  }

  if (path === API_PREFIX + "/generate" && request.method === "POST") {
    if (!originAllowed(request)) return json({ error: "This request is not allowed." }, 403);
    if (!(await validSession(request, env))) return json({ error: "Your session has expired. Refresh and sign in again." }, 401);
    if (!env.GEMINI_API_KEY) return json({ error: "Gemini is not connected yet. Add the GEMINI_API_KEY secret in Cloudflare." }, 503);
    let body;
    try { body = await readJson(request, 9000); } catch (e) { return json({ error: e.message }, 400); }
    const mode = body.mode === "improve" ? "improve" : body.mode === "reply" ? "reply" : "";
    const tone = ["simple", "friendly", "professional"].includes(body.tone) ? body.tone : "simple";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const context = typeof body.context === "string" ? body.context.trim().slice(0, 1200) : "";
    if (!mode || !message) return json({ error: "Choose a mode and add a message first." }, 400);
    if (message.length > 5000) return json({ error: "Please keep the message under 5,000 characters." }, 400);
    let result = await callGemini(env.GEMINI_API_KEY, "gemini-3.8-flash", promptFor({ mode, tone, message, context }));
    if (!result.ok && [429, 503, 504].includes(result.status)) {
      result = await callGemini(env.GEMINI_API_KEY, "gemini-3.5-flash-lite", promptFor({ mode, tone, message, context }));
    }
    if (!result.ok) {
      const status = result.status;
      if (status === 400) return json({ error: "Gemini couldn't process that message. Try shortening it and generating again." }, 400);
      if (status === 401 || status === 403) return json({ error: "Gemini rejected the API key. Check that the key is valid and enabled for the Gemini API." }, 502);
      if (status === 429) return json({ error: "The free Gemini usage limit has been reached. Please wait and try again later." }, 429);
      if (status === 503 || status === 504) return json({ error: "Gemini is temporarily busy. Please try again in a moment." }, 503);
      return json({ error: "Gemini couldn't generate a message just now. Please try again." }, 502);
    }
    return json({ text: result.text });
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin !== SITE_ORIGIN) return new Response("Not found.", { status: 404 });

    if (url.pathname === PAGE_PATH || url.pathname === PAGE_PATH + ".html") {
      if (request.method !== "GET") return new Response("Method not allowed.", { status: 405 });
      if (!(await validSession(request, env))) {
        const message = env.STUDIO_PASSWORD ? "" : "Setup needed: add the STUDIO_PASSWORD secret in Cloudflare before signing in.";
        return new Response(loginPage(message), { status: env.STUDIO_PASSWORD ? 200 : 503, headers: pageHeaders() });
      }
      const target = new URL(request.url);
      target.pathname = PAGE_PATH + ".html";
      const upstream = await fetch(new Request(target.toString(), { method: "GET", headers: request.headers, redirect: "manual" }));
      const headers = new Headers(upstream.headers);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Robots-Tag", "noindex, nofollow");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "same-origin");
      return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers });
    }

    if (url.pathname.startsWith(API_PREFIX)) {
      return handleApi(request, env, url.pathname);
    }
    return new Response("Not found.", { status: 404 });
  }
};
