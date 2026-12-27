import { DurableObject } from 'cloudflare:workers';
import { newGame, roll, move, leave } from '../../../../assets/ludo/rules.js';

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', DAY = 864e5, AWAY = 20e3;
const pick = n => { const a = new Uint32Array(1), top = 2 ** 32 - 2 ** 32 % n; do crypto.getRandomValues(a); while (a[0] >= top); return a[0] % n; };
const code = n => Array.from({ length: n }, () => LETTERS[pick(LETTERS.length)]).join('');
const clean = s => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18);
const allowed = (origin, env) => origin === env.SITE || (env.DEV === '1' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || ''));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin');
    const cors = { 'Access-Control-Allow-Origin': allowed(origin, env) ? origin : env.SITE, 'Vary': 'Origin' };
    if (!origin && url.pathname === '/') return Response.redirect(env.SITE + '/ludo', 302); // someone typed this address in
    if (!allowed(origin, env)) return new Response('Not allowed', { status: 403, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'Access-Control-Allow-Methods': 'POST' } });
    if (url.pathname === '/rooms' && req.method === 'POST') {
      if (env.NEW_ROOM && !(await env.NEW_ROOM.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' })).success)
        return Response.json({ error: 'busy' }, { status: 429, headers: cors });
      const id = code(10);
      await env.ROOMS.get(env.ROOMS.idFromName(id)).open();
      return Response.json({ room: id }, { headers: cors });
    }
    const m = url.pathname.match(/^\/rooms\/([a-z0-9]{10})$/);
    if (m && req.headers.get('Upgrade') === 'websocket') return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
    return new Response('Not found', { status: 404, headers: cors });
  },
};

/* One room: up to four people, one game at a time. Everything is stored, so a dropped connection or a reload loses nothing. */
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.r = await ctx.storage.get('r'); });
  }
  async open() { this.r = { people: [], game: null, seq: 0 }; await this.save(); await this.ctx.storage.setAlarm(Date.now() + DAY); }
  save() { return this.ctx.storage.put('r', this.r); }

  async fetch() {
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (!this.r) { server.send('{"t":"no","why":"gone"}'); server.close(4004, 'gone'); }
    return new Response(null, { status: 101, webSocket: client });
  }

  socks() { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && w.deserializeAttachment()?.id); }
  sockOf(id) { return this.socks().find(w => w.deserializeAttachment().id === id); }
  live(id) {
    const w = this.sockOf(id); if (!w) return false;
    const seen = Math.max(+(this.ctx.getWebSocketAutoResponseTimestamp(w) || 0), w.deserializeAttachment().at);
    return Date.now() - seen < 45e3;
  }
  view(ev) {
    const on = new Map(this.socks().map(w => { const a = w.deserializeAttachment(); return [a.id, a]; }));
    const people = this.r.people.map(p => ({ id: p.id, name: p.name, seat: p.seat, on: on.has(p.id), sid: on.get(p.id)?.sid || null, mic: p.mic, cam: p.cam }));
    return JSON.stringify({ t: 'state', seq: this.r.seq, people, host: people.find(p => p.on)?.id || null, game: this.r.game, ev });
  }
  async tell(ev = []) {
    this.r.seq++; await this.save();
    const s = this.view(ev); for (const w of this.socks()) try { w.send(s); } catch {}
    await this.watch();
  }
  /* While a game is on, check whether the player whose turn it is has dropped out of the call. */
  async watch() {
    const g = this.r.game, busy = g && !g.over && this.socks().length;
    await this.ctx.storage.setAlarm(Date.now() + (busy ? AWAY : DAY));
  }
  async alarm() {
    if (!this.r) return;
    const g = this.r.game;
    if (!this.socks().length) { this.r = undefined; await this.ctx.storage.deleteAll(); return; }
    if (!g || g.over) return this.watch();
    const p = this.r.people.find(p => p.seat === g.turn);
    if (p && this.live(p.id)) return this.watch();
    const ev = g.stage === 'roll' ? roll(g, pick(6) + 1) : [];
    if (g.stage === 'move' && g.turn === p?.seat) ev.push(...move(g, g.can[pick(g.can.length)]));
    await this.tell(ev);
  }

  async ice() {
    const stun = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
    if (!this.env.TURN_KEY_ID || !this.env.TURN_KEY_API_TOKEN) return stun;
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${this.env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${this.env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' }, body: '{"ttl":86400}' });
      if (!r.ok) throw new Error('TURN ' + r.status);
      return (await r.json()).iceServers;
    } catch (e) { console.error(e.message); return stun; }
  }

  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 65536 || !this.r) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const a = ws.deserializeAttachment(), r = this.r, g = r.game;
    if (m.t === 'join') return a ? undefined : this.join(ws, m);
    const me = a && r.people.find(p => p.id === a.id);
    if (!me) return;
    const host = r.people.find(p => this.sockOf(p.id))?.id === me.id;
    switch (m.t) {
      case 'signal': {
        const to = this.sockOf(m.to);
        if (to && to !== ws) to.send(JSON.stringify({ t: 'signal', from: me.id, sid: a.sid, data: m.data }));
        return;
      }
      case 'media': me.mic = !!m.mic; me.cam = !!m.cam; return this.tell();
      case 'seat':
        if ((g && !g.over) || ![0, 1, 2, 3].includes(m.seat) || r.people.some(p => p.seat === m.seat)) return;
        me.seat = m.seat; return this.tell();
      case 'start': {
        const here = r.people.filter(p => this.sockOf(p.id));
        if (!host || (g && !g.over) || here.length < 2) return;
        r.people = here; // anyone who has gone gives up their place
        const seats = here.map(p => p.seat);
        r.game = newGame(seats, seats[pick(seats.length)]);
        return this.tell([{ t: 'start' }]);
      }
      case 'roll':
        if (!g || g.over || g.turn !== me.seat || g.stage !== 'roll') return;
        return this.tell(roll(g, pick(6) + 1));
      case 'move':
        if (!g || g.over || g.turn !== me.seat || g.stage !== 'move' || !g.can.includes(m.i)) return;
        return this.tell(move(g, m.i));
      case 'leave': {
        r.people = r.people.filter(p => p !== me);
        ws.serializeAttachment(null); try { ws.close(1000, 'left'); } catch {}
        return this.tell(g ? leave(g, me.seat) : []);
      }
    }
  }

  async join(ws, m) {
    const r = this.r, key = String(m.key || ''), sid = String(m.sid || '').slice(0, 24), name = clean(m.name);
    if (key.length < 16 || key.length > 64 || !sid || !name) return ws.close(4000, 'bad');
    const no = why => { ws.send(JSON.stringify({ t: 'no', why })); ws.close(4003, why); };
    const ice = await this.ice(); // before touching the room, so two people joining at once can't take one seat
    let p = r.people.find(p => p.key === key);
    if (p) {
      for (const w of this.socks()) { const b = w.deserializeAttachment(); if (b.id === p.id && w !== ws) {
        w.serializeAttachment(null); if (b.sid !== sid) w.send('{"t":"no","why":"elsewhere"}'); w.close(4001, 'replaced'); } }
      p.name = name;
    } else {
      const playing = r.game && !r.game.over;
      if (r.people.length >= 4 && !playing) r.people = r.people.filter(q => this.sockOf(q.id));
      if (r.people.length >= 4) return no('full');
      const taken = [...r.people.map(q => q.seat), ...(playing ? r.game.seats : [])];
      const seat = [0, 2, 1, 3].find(s => !taken.includes(s));
      if (seat === undefined) return no('full');
      p = { id: code(6), key, name, seat }; r.people.push(p);
    }
    p.mic = !!m.mic; p.cam = !!m.cam;
    ws.serializeAttachment({ id: p.id, sid, at: Date.now() });
    ws.send(JSON.stringify({ t: 'hello', you: p.id, ice }));
    return this.tell();
  }

  async webSocketClose(ws) { const a = ws.deserializeAttachment(); ws.serializeAttachment(null); try { ws.close(); } catch {} if (a?.id && this.r) await this.tell(); }
  async webSocketError(ws) { return this.webSocketClose(ws); }
}
