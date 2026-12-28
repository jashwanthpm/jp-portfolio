import { createTable } from './scene.js?v=2';
import { Call } from './call.js?v=1';
import { SEATS } from './rules.js';

const $ = id => document.getElementById(id), body = document.body;
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), API = local ? 'http://localhost:8787' : 'https://ludo.sakkhi.co.in';
const store = { get: k => { try { return localStorage.getItem('ludo-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ludo-' + k, v); } catch {} } };
const rand = () => crypto.randomUUID().replaceAll('-', '');
const key = store.get('key') || (store.set('key', rand()), store.get('key')) || rand(), sid = rand().slice(0, 16);
let room = (location.hash.match(/^#([a-z0-9]{10})$/) || [])[1] || '', me = '', S = null, ws = null, joined = false, gone = false, soundOn = store.get('sound') !== 'off';
let view = 'hero', shown = null, waiting = false, hideToast;

/* ---------- small helpers ---------- */
const toast = (s, ms = 5200) => { if (!s) return; $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(hideToast); hideToast = setTimeout(() => $('toast').classList.remove('on'), ms); };
const say = s => { $('live').textContent = s; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mine = () => S?.people.find(p => p.id === me), at = seat => S?.people.find(p => p.seat === seat);
const nameAt = (seat, g) => seat === mine()?.seat ? 'You' : at(seat)?.name || names[seat] || 'They';
const names = {}; // who sat where, kept for someone who has left

/* ---------- sound: made here, no files ---------- */
let ac; const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} };
function sound(k, v = 1) {
  if (!soundOn || !ac || ac.state !== 'running' || document.hidden) return; const t = ac.currentTime;
  const tone = (f, d, len, g, type = 'sine', to = f) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + d); o.frequency.exponentialRampToValueAtTime(to, t + d + len); a.gain.setValueAtTime(0, t + d); a.gain.linearRampToValueAtTime(g, t + d + .005); a.gain.exponentialRampToValueAtTime(.0001, t + d + len); o.connect(a).connect(ac.destination); o.start(t + d); o.stop(t + d + len + .02); };
  const knock = (f, len, g) => { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), D = b.getChannelData(0); for (let i = 0; i < D.length; i++) D[i] = (Math.random() * 2 - 1) * (1 - i / D.length) ** 4; n.buffer = b; const q = ac.createBiquadFilter(), a = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.4; a.gain.value = g; n.connect(q).connect(a).connect(ac.destination); n.start(t); };
  if (k === 'die') { knock(1700, .07, .5 * v); tone(240, 0, .07, .09 * v, 'triangle', 120); }
  else if (k === 'tap') { knock(1100, .04, .22); tone(520, 0, .06, .05, 'triangle', 380); }
  else if (k === 'cut') tone(620, 0, .5, .09, 'triangle', 110);
  else if (k === 'home') [660, 880, 1320].forEach((f, i) => tone(f, i * .09, .5, .06));
  else if (k === 'start') [392, 523, 659].forEach((f, i) => tone(f, i * .1, .45, .05));
  else if (k === 'win') [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * .13, .9, .06));
}

const table = await createTable($('table'), sound).catch(e => { console.error(e); toast('This browser can’t draw the 3D board. Update it, or open the link in Chrome or Safari.', 1e6); return null; });

/* ---------- people ---------- */
const call = new Call({ send: m => post(m), onchange: () => { paintFaces(); media(); } });
const faces = new Map();
function face(p) {
  let f = faces.get(p.id); if (f) return f;
  const el = document.createElement('div'), v = document.createElement('video'), i = document.createElement('span'), n = document.createElement('p'), s = document.createElement('p');
  v.autoplay = v.playsInline = true; v.muted = p.id === me; i.className = 'ini'; s.className = 'st'; el.append(i, v, n, s); f = { el, v, i, n, s }; faces.set(p.id, f); return f;
}
const play = v => v.srcObject && v.paused && v.play().catch(() => {});
addEventListener('pointerdown', () => { audio(); for (const f of faces.values()) play(f.v); });
let myStream = null;
function paintFaces() {
  if (!S || !me) return;
  for (const [id, f] of faces) if (!S.people.some(p => p.id === id)) { f.v.srcObject = null; f.el.remove(); faces.delete(id); }
  for (const p of S.people) {
    const f = face(p), own = p.id === me, peer = call.peers.get(p.id); let live;
    if (own) { const t = call.local.video; if (f.track !== t) { f.track = t; myStream = t ? new MediaStream([t]) : null; f.v.srcObject = myStream; } live = !!t; }
    else { if (peer && f.v.srcObject !== peer.stream) f.v.srcObject = peer.stream; live = p.cam && p.on && !!peer && ['connected', 'disconnected'].includes(peer.state); }
    f.el.className = `face ${SEATS[p.seat]}${live ? ' on' : ''}${own ? ' me' : ''}${call.side === 'user' ? ' front' : ''}`;
    f.i.textContent = [...p.name][0].toUpperCase(); f.n.textContent = own ? 'You' : p.name;
    f.s.textContent = own ? '' : !p.on ? 'Away' : peer?.state === 'failed' ? 'Trying to reconnect' : peer?.state !== 'connected' ? 'Connecting' : !p.mic ? 'Muted' : '';
    play(f.v);
  }
  $('ctl').querySelector('[data-do=audio]').setAttribute('aria-pressed', !!call.local.audio); $('ctl').querySelector('[data-do=video]').setAttribute('aria-pressed', !!call.local.video);
}
/* Each face is one element that moves to wherever it is being shown. */
const put = (el, to) => { if (el.parentNode !== to) { to.append(el); play(el.querySelector('video')); } };
function arrange() {
  if (!S || !me) return; const P = S.people;
  if (view === 'hero') $('seats').replaceChildren(...[0, 1, 3, 2].map(s => {
    const p = P.find(p => p.seat === s), c = document.createElement(p ? 'div' : 'button'); c.className = 'seat ' + SEATS[s];
    if (p) c.append(faces.get(p.id).el); else { c.type = 'button'; c.textContent = `Sit at ${SEATS[s]}`; c.onclick = () => post({ t: 'seat', seat: s }); } return c;
  }));
  if (view === 'hero') for (const f of faces.values()) play(f.v);
  if (view === 'call') { const l = [...P.filter(p => p.id !== me), mine()]; $('grid').dataset.n = l.length; l.forEach(p => { const el = faces.get(p.id).el; put(el, $('grid')); $('grid').append(el); play(faces.get(p.id).v); }); }
  if (view === 'board') for (const p of P) put(faces.get(p.id).el, p.id === me ? $('pip') : $('stash'));
  table?.setPeople(P.filter(p => p.id !== me).map(p => ({ ...p, video: faces.get(p.id).v })), mine().seat);
}
let sentMedia = '';
function media() { const m = { mic: !!call.local.audio, cam: !!call.local.video }, k = JSON.stringify(m); if (joined && k !== sentMedia && ws?.readyState === 1) { sentMedia = k; post({ t: 'media', ...m }); } }

/* ---------- which screen ---------- */
function show(v) {
  const was = view; view = v; body.dataset.view = v;
  $('viewb').hidden = v === 'hero' || !shown; $('viewb').querySelector('use').setAttribute('href', v === 'call' ? '#i-board' : '#i-faces'); $('viewb').querySelector('span').textContent = v === 'call' ? 'Board' : 'Faces'; $('viewb').setAttribute('aria-label', v === 'call' ? 'Show the board' : 'Show everyone’s faces');
  if (was !== v || v === 'hero') insets(); arrange(); table?.pause(v === 'call');
}
function insets() {
  if (!table) return; const w = innerWidth, h = innerHeight; let i;
  if (view === 'hero') { const b = $('panel').getBoundingClientRect(), side = b.right < w * .7; i = side ? { l: b.right + 24, r: 24, t: 56, b: 24 } : { l: 14, r: 14, t: 60, b: Math.min(h * .7, h - b.top - 10) }; }
  else i = w < 700 && h > w ? { l: 4, r: 4, t: 66, b: 112 } : h > w ? { l: 14, r: 14, t: 64, b: 30 } : { l: 14, r: 14, t: h < 520 ? 34 : 24, b: h < 520 ? 10 : 20 };
  table.setView(view === 'hero' ? 'hero' : 'board', i);
}
addEventListener('resize', insets);
if ('ResizeObserver' in window) new ResizeObserver(() => view === 'hero' && insets()).observe($('panel'));

/* ---------- the room ---------- */
const post = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
let tries = 0, beat, heard = 0;
function connect() {
  clearInterval(beat); const w = ws = new WebSocket(`${API.replace('http', 'ws')}/rooms/${room}`);
  w.onopen = () => { heard = Date.now(); sentMedia = JSON.stringify({ mic: !!call.local.audio, cam: !!call.local.video }); w.send(JSON.stringify({ t: 'join', key, sid, name: $('name').value.trim(), ...JSON.parse(sentMedia) })); beat = setInterval(() => { if (Date.now() - heard > 26e3) { w.onclose?.(); w.onclose = null; w.close(); } else if (w.readyState === 1) w.send('ping'); }, 10e3); };
  w.onmessage = e => { heard = Date.now(); if (e.data === 'pong') return; const m = JSON.parse(e.data);
    if (m.t === 'hello') { me = m.you; call.ice = m.ice; tries = 0; if (joined) { call.recheck(); if (hadDrop) toast('You’re back.', 2000); } hadDrop = false; }
    else if (m.t === 'state') state(m); else if (m.t === 'signal') call.signal(m); else if (m.t === 'no') refuse(m.why); };
  w.onclose = () => { if (ws !== w || gone) return; clearInterval(beat); if (joined && !hadDrop) { hadDrop = true; toast('Connection lost. Getting you back in.', 60e3); } if (++tries > 3 && !joined) return refuse('down'); setTimeout(connect, Math.min(8000, 500 * 2 ** tries)); };
}
let hadDrop = false;
addEventListener('online', () => { if (joined && ws?.readyState > 1) connect(); });
function refuse(why) {
  gone = true; call.close(); joined = false; clearInterval(beat);
  const s = { gone: ['This table has <em>closed</em>', 'Tables close after a day with nobody at them. Start a new one and send the new link.'], full: ['This table is <em>full</em>', 'Four people is the most a table can take. Start another one, or ask someone to give up their place.'], elsewhere: ['You’re at the table <em>in another tab</em>', 'This table moved to the tab you opened last. Come back here to move it again.'], down: ['Can’t reach <em>the table</em>', 'Check your internet connection, then try again.'] }[why] || ['Can’t join', 'Try again.'];
  $('hi').innerHTML = s[0]; $('sub').textContent = s[1]; $('enter').hidden = false; $('lobby').hidden = true; $('ctl').hidden = true; $('bar').hidden = true;
  if (why === 'gone' || why === 'full') { room = ''; history.replaceState(null, '', location.pathname); $('go').textContent = 'Start a new table'; } else $('go').textContent = 'Try again';
  $('go').disabled = false; shown = null; S = null; queue.length = 0; table?.sync(null); table?.setPeople([], 0); show('hero');
}

const queue = []; let busy = false;
function state(m) {
  const first = !S; S = m; if (!mine()) return;
  m.people.forEach(p => { names[p.seat] = p.name; }); call.sync(me, m.people);
  if (first && !joined) { joined = true; $('enter').hidden = true; $('ctl').hidden = false; $('lobby').hidden = false; $('lt').focus(); media(); lockScreen(); }
  paintFaces(); lobby();
  const jump = first || document.hidden || queue.length > 3 || (shown && m.game && !m.ev.length && busy === false && JSON.stringify(shown) !== JSON.stringify(m.game));
  if (jump) { queue.length = 0; table?.flush(); }
  queue.push(jump ? { ...m, ev: m.ev.filter(e => e.t === 'over' || e.t === 'start') } : m);
  arrange(); run();
}
async function run() {
  if (busy) return; busy = true;
  while (queue.length) {
    const { ev, game } = queue.shift(); if (!game) continue;
    waiting = false; const start = ev.some(e => e.t === 'start');
    if (!shown || start) { shown = game; table?.sync(game); $('res').hidden = true; if (!game.over || start) { show('board'); if (start) await sleep(700); } else { results(game); show('call'); } }
    table?.setReady(false); table?.setCan(0, []); $('roll').disabled = true;
    for (const e of ev) { tell(e, game); await table?.play(e); if (e.t === 'over') await finale(game); }
    if (!queue.length) { shown = game; table?.sync(game); }
    turn();
  }
  busy = false; turn();
}
/* Whose turn it is and what they can do now. */
function turn() {
  const g = shown; if (!g || !S || !mine()) return; $('bar').hidden = false; const my = mine().seat, on = g.turn === my && !g.over && g.seats.includes(my), who = at(g.turn);
  const idle = !busy && !waiting; table?.setTurn(g.over ? -1 : g.turn);
  $('roll').hidden = !on || g.stage !== 'roll'; $('roll').disabled = !idle; table?.setReady(on && idle && g.stage === 'roll'); table?.setCan(my, on && idle && g.stage === 'move' ? g.can : []);
  if (busy) return;
  $('who').textContent = g.over ? 'Game over' : on ? 'Your turn' : `${who?.name || 'Someone'}’s turn`;
  $('what').textContent = g.over ? '' : on ? g.stage === 'move' ? `You rolled ${g.die}. Tap a piece to move.` : g.sixes ? 'Six! Roll again.' : 'Tap the die or press Roll.' : who && !who.on ? 'They dropped off. We’ll play this turn for them.' : g.seats.includes(my) ? '' : 'You’re in the next game.';
  if (on && idle) say($('who').textContent + '. ' + $('what').textContent);
}
function tell(e) {
  const n = nameAt(e.seat), you = n === 'You', w = $('who'), t = $('what'); if (!['roll', 'three', 'stuck', 'cut', 'home', 'rank', 'left'].includes(e.t)) return;
  $('bar').hidden = false; if (e.t === 'roll') { lastDie = e.die; table?.setTurn(e.seat); }
  const by = e.t === 'cut' && nameAt(e.by), line = { roll: [you ? 'Your roll' : `${n}’s roll`, ''], three: ['Three sixes', `${you ? 'You lose' : n + ' loses'} the turn.`], stuck: [`${n} rolled ${lastDie}`, 'No piece can move.'],
    cut: [`${by} sent ${you ? 'you' : n} back`, `${by} ${by === 'You' ? 'get' : 'gets'} another roll.`], home: [`${n} got a piece home`, ''], rank: [`${n} finished ${['', 'first', 'second', 'third'][e.place]}`, ''], left: [`${n} left the game`, ''] }[e.t];
  w.textContent = line[0]; t.textContent = line[1]; if (e.t !== 'roll') say(line.join('. '));
}
let lastDie = 0;
async function finale(g) {
  const w = g.ranks[0], you = w === mine()?.seat; $('banner').textContent = you ? 'You win' : `${nameAt(w)} wins`; $('banner').classList.add('on'); say($('banner').textContent); $('bar').hidden = true;
  if (view === 'call') show('board');
  await sleep(document.hidden ? 0 : 5200); $('banner').classList.remove('on'); shown = g; results(g); show('call');
}
function results(g) {
  const r = $('res'), h = document.createElement('div'), t = document.createElement('h2'), p = document.createElement('p'), w = nameAt(g.ranks[0]);
  t.textContent = w === 'You' ? 'You won' : `${w} won`; p.textContent = g.ranks.length > 2 ? g.ranks.slice(1).map((s, i) => `${['Second', 'Third', 'Fourth'][i]}: ${nameAt(s)}`).join('. ') : 'The call stays on. Talk as long as you like.'; h.append(t, p); r.replaceChildren(h);
  r.hidden = false; again();
}
function again() {
  const r = $('res'); if (r.hidden || !S) return; r.querySelector('.btn')?.remove(); r.querySelector('.wait')?.remove(); const n = S.people.filter(p => p.on).length, host = S.people.find(p => p.id === S.host);
  if (S.host === me) { const b = document.createElement('button'); b.className = 'btn f'; b.dataset.do = 'start'; b.textContent = 'Play again'; b.disabled = n < 2; r.append(b); } else { const s = document.createElement('p'); s.className = 'wait'; s.textContent = `${host?.name || 'The host'} can start another game.`; r.append(s); }
}
function lobby() {
  const n = S.people.filter(p => p.on).length, host = S.people.find(p => p.id === S.host), h = S.host === me; $('url').value = location.href;
  $('lt').textContent = n < 2 ? 'Your table is ready' : n < 4 ? `${n} at the table` : 'The table is full'; $('start').disabled = !h || n < 2; $('start').textContent = h ? n < 2 ? 'Waiting for someone to join' : 'Start game' : `Waiting for ${host?.name || 'the host'} to start`; again();
}

/* ---------- what people press ---------- */
const roll = () => { const g = shown; if (!g || busy || waiting || g.over || g.stage !== 'roll' || g.turn !== mine()?.seat || ws?.readyState !== 1) return; waiting = true; turn(); post({ t: 'roll' }); setTimeout(() => { if (waiting && !busy) { waiting = false; turn(); } }, 4000); };
const choose = i => { const g = shown; if (!g || busy || waiting || g.stage !== 'move' || g.turn !== mine()?.seat || !g.can.includes(i) || ws?.readyState !== 1) return; waiting = true; turn(); post({ t: 'move', i }); setTimeout(() => { if (waiting && !busy) { waiting = false; turn(); } }, 4000); };
if (table) { table.on.die = roll; table.on.piece = choose; }
async function share() {
  const url = location.href; if (navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title: 'Ludo', text: 'Come play ludo with me', url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied.', 2200); } catch { $('url').select(); toast('Press and hold the link to copy it.'); }
}
const actions = {
  roll, share, start: () => post({ t: 'start' }), menu: () => $('menu').showModal(), view: () => show(view === 'call' ? 'board' : 'call'),
  audio: async () => toast(await call.toggle('audio')), video: async () => toast(await call.toggle('video')), flip: async () => toast(await call.flip()),
  sound: () => { soundOn = !soundOn; store.set('sound', soundOn ? 'on' : 'off'); $('snd').textContent = `Sound is ${soundOn ? 'on' : 'off'}`; },
  leave: () => { gone = true; post({ t: 'leave' }); call.close(); setTimeout(() => { location.href = location.pathname; }, 150); },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b) actions[b.dataset.do]?.(); });
addEventListener('keydown', e => { if ($('menu').open || view !== 'board' || /INPUT|BUTTON|A/.test(e.target.tagName) && e.code === 'Space') return; if (e.code === 'Space') { e.preventDefault(); roll(); } else if (/^[1-4]$/.test(e.key)) choose(+e.key - 1); });
addEventListener('hashchange', () => { const r = (location.hash.match(/^#([a-z0-9]{10})$/) || [])[1]; if (r && r !== room) location.reload(); });
let lock; async function lockScreen() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && joined) { lockScreen(); for (const f of faces.values()) play(f.v); if (ws?.readyState > 1) connect(); else post({ t: 'media', mic: !!call.local.audio, cam: !!call.local.video }); } });

$('snd').textContent = `Sound is ${soundOn ? 'on' : 'off'}`; if (navigator.share && matchMedia('(pointer:coarse)').matches) document.querySelector('[data-do=share]').textContent = 'Share';
$('flip').hidden = !matchMedia('(pointer:coarse)').matches; $('name').value = store.get('name') || '';
if (room) { $('hi').innerHTML = 'You’re invited <em>to play ludo</em>'; $('sub').textContent = 'Type your name and take a seat. Everyone at the table is on a video call.'; $('go').textContent = 'Join the table'; } else $('go').textContent = 'Start a table';
$('go').disabled = false;
$('enter').addEventListener('submit', async e => {
  e.preventDefault(); const n = $('name').value.trim(); if (!n) return $('name').focus(); store.set('name', n); audio(); $('go').disabled = true; const was = $('go').textContent; $('go').textContent = 'Opening your camera';
  const note = await call.open(); $('go').textContent = 'Taking a seat';
  try { if (!room) { const r = await fetch(API + '/rooms', { method: 'POST' }); if (!r.ok) throw r; room = (await r.json()).room; history.replaceState(null, '', '#' + room); } } catch { call.close(); $('go').disabled = false; $('go').textContent = was; return toast('Can’t reach the table. Check your internet connection, then try again.'); }
  gone = false; tries = 0; connect(); toast(note, 9000);
});
insets();
