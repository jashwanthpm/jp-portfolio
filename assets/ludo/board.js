/* The flat board: one drawing, 15 squares by 15, always turned so your own yard is bottom left. */
import { TRACK, HOME_COLUMN, HOME, SEATS, isSafe } from './rules.js';

const YARD = [[0, 9], [0, 0], [9, 0], [9, 9]]; // clockwise from the bottom left
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, keys = matchMedia('(hover:hover)').matches;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), NS = 'http://www.w3.org/2000/svg';
const make = (tag, at = {}, html = '') => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); e.innerHTML = html; return e; };
const star = (x, y, r) => `<path class="star" d="M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; return `${(x + Math.cos(a) * q).toFixed(3)} ${(y + Math.sin(a) * q).toFixed(3)}`; }).join('L')}Z"/>`;
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
/* The start screen shows a game in progress. */
const DEMO = { 0: [-1, 4, 22, -1], 1: [10, -1, 33, -1], 2: [5, 53, -1, -1], 3: [-1, 2, -1, 54] };

export function createBoard(svg, dieEl, sound) {
  const base = make('g'), marks = make('g'), top = make('g'); svg.setAttribute('viewBox', '0 0 15 15'); svg.append(base, marks, top);
  let my = 0, view = 'hero', game = null, names = {}, turn = -1;
  const rel = s => (s - my + 4) % 4;

  /* ---------- where things go ---------- */
  function place(s, p, i) {
    const r = rel(s);
    if (p < 0) { const [x, y] = YARD[r]; return [x + 3 + (i % 2 ? 1.06 : -1.06), y + (y ? 2.7 : 3.3) + (i > 1 ? 1.06 : -1.06), 1.72]; }
    if (p === HOME) { const k = (i - 1.5) * .56, d = 1.14; return [...[[7.5 + k, 7.5 + d], [7.5 - d, 7.5 + k], [7.5 + k, 7.5 - d], [7.5 + d, 7.5 + k]][r], .6]; }
    const [c, q] = p > 50 ? HOME_COLUMN[r][p - 51] : TRACK[(p + r * 13) % 52]; return [c + .5, q + .5, 1];
  }

  /* ---------- the board itself ---------- */
  function draw() {
    const playing = s => view === 'hero' || (game && view !== 'lobby' ? game.seats.includes(s) && !game.left.includes(s) : !!names[s]); let h = '<rect class="paper" width="15" height="15" rx=".5"/>';
    TRACK.forEach(([c, r], i) => { const s = (Math.floor(i / 13) + my) % 4, start = i % 13 === 0; h += `<rect class="sq${start ? ' own ' + SEATS[s] : ''}" x="${c + .03}" y="${r + .03}" width=".94" height=".94" rx=".12"/>`; if (isSafe(i)) h += `<g class="${start ? 'own ' + SEATS[s] : ''}">${star(c + .5, r + .5, .3)}</g>`; });
    for (let r = 0; r < 4; r++) {
      const s = (r + my) % 4, [x, y] = YARD[r], c = SEATS[s], name = names[s] || '', on = playing(s), ny = y ? 14.36 : .7, size = Math.min(.74, 9.6 / Math.max(1, name.length)), [ax, ay] = TRACK[(50 + r * 13) % 52];
      h += HOME_COLUMN[r].map(([a, b]) => `<rect class="sq own ${c}" x="${a + .03}" y="${b + .03}" width=".94" height=".94" rx=".12"/>`).join('');
      h += `<path class="way ${c}" transform="translate(${ax + .5} ${ay + .5}) rotate(${r * 90})" d="M-.2 .1L0 -.14L.2 .1"/>`;
      h += `<g class="yard ${c}${on ? '' : ' off'}" data-s="${s}"><rect class="lawn" x="${x + .05}" y="${y + .05}" width="5.9" height="5.9" rx=".5"/><rect class="bed" x="${x + .65}" y="${y + (y ? .6 : 1.2)}" width="4.7" height="4.2" rx=".42"/>`;
      if (view !== 'lobby') for (let i = 0; i < 4; i++) { const [a, b] = place(s, -1, i); h += `<circle class="slot" cx="${a}" cy="${b}" r=".82"/>`; }
      h += `<text class="name" x="${x + 3}" y="${ny}" font-size="${size.toFixed(2)}">${esc(name)}</text></g>`;
      h += `<path class="end ${c}" d="M7.5 7.5L${['6 9L9 9', '6 6L6 9', '9 6L6 6', '9 9L9 6'][r]}Z"/>`;
    }
    base.innerHTML = h; paintTurn();
  }
  const paintTurn = () => base.querySelectorAll('.yard').forEach(y => y.classList.toggle('turn', +y.dataset.s === turn));

  /* ---------- pieces ---------- */
  const men = SEATS.map((c, s) => [0, 1, 2, 3].map(i => {
    const el = make('g', { class: 'pc ' + c }, '<circle class="halo" r=".62"/><circle class="rim" r=".45"/><circle class="disc" r=".385"/><text font-size=".5"></text>');
    const m = { el, s, i, p: -1, x: 0, y: 0, k: 1 }; top.append(el);
    el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && can.includes(m)) { e.preventDefault(); e.stopPropagation(); on.piece?.(i); } });
    for (const [a, b] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) el.addEventListener(a, () => m.goal?.classList.toggle('hot', !!b));
    return m;
  }));
  const all = men.flat(), put = m => m.el.setAttribute('transform', `translate(${m.x.toFixed(3)} ${m.y.toFixed(3)}) scale(${m.k.toFixed(3)})`);
  const letter = (m, t) => { m.el.lastChild.textContent = t; }, initial = s => names[s] ? [...names[s]][0].toUpperCase() : '';
  /* Pieces that share a square get smaller and sit side by side, so every one stays visible. */
  function spots() {
    const on = {}, out = new Map(); for (const m of all) if (m.el.style.display !== 'none') { const [x, y, k] = place(m.s, m.p, m.i); out.set(m, [x, y, k]); if (m.p >= 0 && m.p < HOME) (on[x + ',' + y] ||= []).push(m); }
    for (const l of Object.values(on)) if (l.length > 1) l.forEach((m, i) => { const n = l.length, [x, y] = out.get(m); if (n === 2) return out.set(m, [x + (i ? .19 : -.19), y + (i ? .17 : -.17), .78]); const w = n > 4 ? 3 : 2, d = n > 4 ? .3 : .23, rows = Math.ceil(n / w); out.set(m, [x + (i % w - (w - 1) / 2) * d * 2, y + (Math.floor(i / w) - (rows - 1) / 2) * d * 2, n > 4 ? .56 : .64]); });
    return out;
  }
  function settle(now) {
    for (const [m, [x, y, k]] of spots()) { const a = m.x, b = m.y, c = m.k; if (now) { m.x = x; m.y = y; m.k = k; put(m); } else if (Math.abs(a - x) + Math.abs(b - y) + Math.abs(c - k) > .01) tween(160, t => { m.x = a + (x - a) * t; m.y = b + (y - b) * t; m.k = c + (k - c) * t; put(m); }); }
  }
  function sync(g) {
    game = g; const src = g ? g.pieces : view === 'hero' ? DEMO : {};
    for (const m of all) { const show = !!src[m.s] && !(g && g.left.includes(m.s)); m.el.style.display = show ? '' : 'none'; m.p = src[m.s]?.[m.i] ?? -1; letter(m, g ? initial(m.s) : ''); }
    draw(); settle(true); if (g?.die) face(g.die);
  }

  /* ---------- movement ---------- */
  const running = new Set(); let loop = 0;
  function step(now) { for (const r of running) { const t = (now - r.at) / r.ms; if (t < 0) continue; r.f(Math.min(1, t)); if (t >= 1) { running.delete(r); r.done(); } } loop = running.size ? requestAnimationFrame(step) : 0; }
  function tween(ms, f) { if (still) ms = Math.min(ms, 120); return new Promise(done => { if (document.hidden) { f(1); return done(); } running.add({ at: performance.now(), ms, f, done }); loop ||= requestAnimationFrame(step); }); }
  const wait = ms => tween(ms, () => {});
  const flush = () => { for (const r of [...running]) { running.delete(r); r.f(1); r.done(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  function go(m, [x, y, k], ms, lift) { const a = m.x, b = m.y, c = m.k; top.append(m.el); return tween(ms, t => { const e = t * t * (3 - 2 * t); m.x = a + (x - a) * e; m.y = b + (y - b) * e; m.k = (c + (k - c) * e) * (1 + lift * 4 * t * (1 - t)); put(m); }); }

  /* ---------- the die ---------- */
  const face = n => { dieEl.dataset.n = n; dieEl.innerHTML = `<svg viewBox="0 0 30 30" aria-hidden="true">${PIPS[n].map(i => `<circle cx="${7 + i % 3 * 8}" cy="${7 + Math.floor(i / 3) * 8}" r="2.9"/>`).join('')}</svg>`; };
  face(6);

  const act = {
    async roll(e) {
      clearCan(); marks.querySelector('.from')?.remove(); let last = -1; const turnTo = 360 + Math.random() * 180;
      await tween(720, t => { const i = Math.floor(t * 8); if (i !== last && t < .86) { last = i; let n; do n = 1 + Math.floor(Math.random() * 6); while (n === +dieEl.dataset.n); face(n); if (i % 3 === 0) sound('die', 1 - t); } if (t >= .86 && last !== 99) { last = 99; face(e.die); sound('die', .8); } const u = 1 - (1 - t) ** 2; dieEl.style.transform = t === 1 ? '' : `translateY(${(-26 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t)).toFixed(1)}%) rotate(${(turnTo * (u - 1)).toFixed(1)}deg)`; });
      face(e.die);
    },
    async move(e) {
      clearCan(); const m = men[e.seat][e.i], f = place(e.seat, e.from, e.i);
      marks.append(make('circle', { class: 'from ' + SEATS[e.seat], cx: f[0], cy: f[1], r: e.from < 0 ? .6 : .34 })); m.p = e.to;
      for (let p = e.from < 0 ? 0 : e.from + 1; p <= e.to; p++) { await go(m, place(e.seat, p, e.i), e.from < 0 ? 380 : 175, .22); sound('tap'); }
      settle(); await wait(170);
    },
    async cut(e) { const m = men[e.seat][e.i]; sound('cut'); m.p = -1; await go(m, place(e.seat, -1, e.i), 620, .3); settle(); await wait(250); },
    async home() { sound('home'); await wait(600); }, async left(e) { men[e.seat].forEach(m => { m.el.style.display = 'none'; }); },
    async start() { sound('start'); }, async three() { await wait(900); }, async stuck() { await wait(900); }, async over() { sound('win'); petals(); }, async rank() { await wait(500); },
  };
  /* Marigold petals for the winner. */
  function petals() {
    if (still || document.hidden) return; const b = document.createElement('div'); b.className = 'petals'; b.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 60; i++) { const p = document.createElement('i'), s = 9 + Math.random() * 11; p.style.cssText = `left:${Math.random() * 100}%;width:${s}px;height:${s * 1.4}px;background:${['#d9a24a', '#e3bf7c', '#c4764f', '#b9685c'][i % 4]};animation-duration:${3.4 + Math.random() * 3}s;animation-delay:${Math.random() * 1.8}s;--x:${(Math.random() * 160 - 80).toFixed()}px`; b.append(p); }
    document.body.append(b); setTimeout(() => b.remove(), 8500);
  }

  /* ---------- choosing a piece ---------- */
  let can = []; const on = {};
  function clearCan() { for (const m of can) { m.el.classList.remove('can'); if (m.el === document.activeElement) m.el.blur(); for (const a of ['tabindex', 'role', 'aria-label']) m.el.removeAttribute(a); letter(m, initial(m.s)); m.goal = null; } can = []; marks.querySelectorAll('.goal').forEach(e => e.remove()); }
  function setCan(seat, list, die) {
    clearCan(); can = list.map(i => men[seat][i]);
    for (const m of can) {
      const to = m.p < 0 ? 0 : m.p + die, [x, y] = place(seat, to, m.i); m.goal = make('circle', { class: 'goal ' + SEATS[seat], cx: x, cy: y, r: .4 }); marks.append(m.goal); m.to = [x, y];
      m.el.classList.add('can'); top.append(m.el); m.el.setAttribute('tabindex', '0'); m.el.setAttribute('role', 'button'); m.el.setAttribute('aria-label', `Move piece ${m.i + 1}${m.p < 0 ? ' out of the yard' : to === HOME ? ' home' : ` ${die} squares`}`); if (keys && can.length > 1) letter(m, m.i + 1);
    }
  }
  /* A tap counts for the nearest piece that can move, or for the ring where it would land. */
  svg.addEventListener('click', e => {
    const b = svg.getBoundingClientRect(), u = 15 / b.width, x = (e.clientX - b.left) * u, y = (e.clientY - b.top) * u, reach = Math.max(.8, 30 * u); let best = null, d = reach;
    for (const m of can) { const q = Math.min(Math.hypot(m.x - x, m.y - y), Math.hypot(m.to[0] - x, m.to[1] - y) + .15); if (q < d) { d = q; best = m; } }
    if (best) on.piece?.(best.i); else if (can.length && men[can[0].s].some(m => Math.hypot(m.x - x, m.y - y) < .8)) on.blocked?.();
  });

  sync(null);
  return {
    on, sync, setCan, flush, play: async e => { await act[e.t]?.(e); },
    setPeople(n, seat) { const same = seat === my && JSON.stringify(n) === JSON.stringify(names); if (same) return; names = { ...n }; my = seat; draw(); settle(true); for (const m of all) if (game && !can.includes(m)) letter(m, initial(m.s)); },
    setView(v) { if (v === view) return; const w = view; view = v; if (!game) sync(null); else if (w === 'lobby' || v === 'lobby') draw(); },
    setTurn(s) { if (s !== turn) { turn = s; paintTurn(); } },
    where: (s, i) => { const b = svg.getBoundingClientRect(), m = men[s][i]; return { x: b.left + m.x * b.width / 15, y: b.top + m.y * b.height / 15 }; },
  };
}
