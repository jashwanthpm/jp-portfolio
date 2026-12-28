/* JP's kit: every piece floats around the title. Drag to spin, tap a piece and it comes apart.
   The list itself is never in this file or on this site: it is read from Supabase with the key in the link. */
import * as T from '/assets/vendor/three/three.js';
import { build } from './models.js';

const $ = s => document.querySelector(s), el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, body = document.body;
const SB = 'https://kcihpkcpmklzytbsekhy.supabase.co/rest/v1/rpc/jp_kit_view', PUB = 'sb_publishable_nM8A5AzPXGZn_7phEIEy5Q_WommbEkU';

const tie = x => typeof x === 'string' ? x.replace(/(\d)\s?[–-](\d)/g, '$1\u2060–\u2060$2') : x; // focal ranges never break across two lines

async function read() {
  if (window.KIT_PREVIEW) return window.KIT_PREVIEW;
  const key = location.hash.slice(1); if (!/^[A-Za-z0-9]{22}$/.test(key)) return null;
  const c = new AbortController(), t = setTimeout(() => c.abort(), 15000);
  try { const r = await fetch(SB, { method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_key: key }), cache: 'no-store', signal: c.signal }); if (!r.ok) throw new Error('Status ' + r.status); return r.json() } finally { clearTimeout(t) }
}
function say(h, p, retry) { $('#msg h1').textContent = h; $('#msg p').textContent = p; $('#msg button').hidden = !retry; body.dataset.v = 'msg' }

async function start() {
  body.dataset.v = 'load'; let d;
  try { d = await read() } catch (e) { say('The page could not load', 'Check your internet connection, then try again.', true); return }
  if (!d || !Array.isArray(d.items)) { say('This page needs its full link', 'The link may be incomplete, or it may have been changed. Ask Jashwanth for the current one.'); return }
  if (!d.items.length) { say('Nothing here yet', 'The equipment list is still being filled in.'); return }
  document.title = "JP's kit | Jashwanth JP"; list(d);
  try { await Promise.race([Promise.all(['400 90px "Cormorant Garamond"', 'italic 400 90px "Cormorant Garamond"', '600 40px Inter'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]) } catch (e) {}
  try { world(d) } catch (e) { console.error(e); body.dataset.v = 'flat' }
}

/* everything on one page, for reading quickly and for browsers without 3D */
let openPiece = null;
function list(d) {
  const box = $('#list .in'), pieces = d.items.reduce((n, i) => n + (i.qty || 1), 0); box.textContent = '';
  const h = el('h2'), lines = String(d.title || 'The kit').split('\n'); lines.forEach((l, i) => h.append(i === lines.length - 1 ? el('em', '', l) : l + ' ')); h.id = 'lt';
  box.append(h, el('p', 'intro', d.intro || ''));
  const groups = new Map(); d.items.forEach((it, i) => { const g = it.group || 'More'; groups.has(g) || groups.set(g, []); groups.get(g).push([it, i]) });
  for (const [g, a] of groups) { const s = el('section'); s.append(el('h3', '', g)); const u = el('ul');
    for (const [it, i] of a) { const li = el('li'), b = el('button', 'nm', tie(it.name)); b.type = 'button'; if (it.qty > 1) b.append(el('i', '', ' × ' + it.qty)); b.onclick = () => openPiece && (toggle(false), openPiece(i)); li.append(b); if (it.tag) li.append(el('small', '', it.tag)); if (it.description) li.append(el('p', '', it.description)); if (it.specs?.length) li.append(el('p', 'sp', it.specs.join('  ·  '))); u.append(li) }
    s.append(u); box.append(s) }
  if (d.note) box.append(el('p', 'note', d.note)); box.append(el('p', 'fine', 'The floating pieces are illustrations, not exact copies of each model.'));
  $('#count').textContent = pieces + (pieces === 1 ? ' piece' : ' pieces');
}
function toggle(on) { body.classList.toggle('listed', on); $('#list').inert = !on; $('#lb').setAttribute('aria-expanded', on); $('#lb').textContent = on ? 'Back to floating' : 'See the list'; if (on) $('#list').scrollTop = 0 }
$('#lb').onclick = () => toggle(!body.classList.contains('listed')); $('#msg button').onclick = start;

function world(d) {
  const cv = $('#sky'), gl = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(devicePixelRatio, Math.min(screen.width, screen.height) < 600 ? 1.75 : 2)); gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, .1, 200), D = 11.5;
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new T.RoomEnvironment(), .03).texture; scene.environmentIntensity = .62; pm.dispose();
  scene.fog = { isFog: true, name: '', color: new T.Color('#0c0a08'), near: D + 1, far: D + 30 };
  const key = new T.DirectionalLight('#ffe0b0', 2.6), rim = new T.DirectionalLight('#ffb765', 4.2), cool = new T.DirectionalLight('#9db7e8', 1.7); key.position.set(-5, 8, 9); rim.position.set(7, 4, -9); cool.position.set(-9, -3, -5); scene.add(key, rim, cool);

  const items = d.items, N = items.length, layer = $('#names'), caps = $('#parts');
  const P = items.map((it, i) => {
    const k = build(it), tilt = new T.Group(); tilt.add(k.g); scene.add(tilt); tilt.traverse(o => { o.userData.i = i });
    const b = el('button', 'nm'); b.type = 'button'; b.append(el('b', '', tie(it.name) + (it.qty > 1 ? ' × ' + it.qty : ''))); if (it.tag) b.append(el('span', '', it.tag)); layer.append(b);
    b.onfocus = () => { if (sel < 0 && b.matches(':focus-visible')) aim = i }; b.onclick = () => open(i);
    const named = k.parts.filter(p => p.n), tags = named.map((p, j) => { const n = el('span', j % 2 ? 'dn' : 'up', p.n); caps.append(n); return { p, n, up: !(j % 2) } });
    return { it, k, tilt, b, tags, f: 0, x: 0, th: i / N * Math.PI * 2, ph: i * 2.399, q: new T.Quaternion(), w: [.13 + (i * 37 % 10) / 70, .17 + (i * 53 % 10) / 60], wide: 1.12 / k.whole };
  });

  /* gold dust */
  const dust = new T.BufferGeometry(), pos = []; for (let i = 0; i < 520; i++) pos.push((Math.random() - .5) * 60, (Math.random() - .5) * 34, 6 - Math.random() * 44); dust.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const motes = new T.Points(dust, new T.PointsMaterial({ color: '#d8ae6c', size: .05, transparent: true, opacity: .6, depthWrite: false })); scene.add(motes);

  /* the title hangs in the middle, so pieces pass in front of it and behind it */
  const title = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); scene.add(title);
  let ratio = 2;
  function letter(tall) {
    let ls = String(d.title || 'The kit').split('\n').map(s => s.trim()).filter(Boolean), last = ls.length - 1, rows = [];
    ls.forEach((l, i) => { if (!tall || l.length < 11) return rows.push([l, i === last]); let r = ''; l.split(' ').forEach(w => { if (r && (r + ' ' + w).length > 10) { rows.push([r, i === last]); r = w } else r = r ? r + ' ' + w : w }); rows.push([r, i === last]) });
    const c = document.createElement('canvas'), x = c.getContext('2d'), S = 260, font = g => (g ? 'italic ' : '') + '400 ' + S + 'px "Cormorant Garamond",Georgia,serif';
    c.width = Math.min(4096, Math.max(...rows.map(([t, g]) => { x.font = font(g); return x.measureText(t).width })) + 80); c.height = rows.length * S * .92 + 90;
    rows.forEach(([t, g], i) => { x.font = font(g); x.textAlign = 'center'; x.fillStyle = g ? '#d4a963' : '#f3ece0'; x.fillText(t, c.width / 2, S * .86 + i * S * .92, c.width) });
    const m = title.material; m.map?.dispose(); m.map = new T.CanvasTexture(c); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.needsUpdate = true; ratio = c.width / c.height;
  }

  let W = 0, H = 0, R = 6, rows = 2, gap = 1.6, tall = null, hw = 1, hh = 1, ht = 0;
  function size() {
    W = innerWidth; H = innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); hh = Math.tan(cam.fov / 2 * Math.PI / 180) * D; hw = hh * cam.aspect;
    const t = W / H < .8; if (t !== tall) { tall = t; letter(t) } P.forEach(p => { p.bw = 0; p.tags.forEach(g => { g.w = 0 }) });
    rows = tall ? (N > 14 ? 4 : 3) : (N > 20 ? 3 : 2); gap = tall ? hh * 1.36 / (rows - 1) : hh * (rows > 2 ? .56 : .92);
    R = Math.max(tall ? 2.7 : 5.8, N * (tall ? 2.1 + Math.min(1.1, N / 26) : 3.2 + Math.min(1.5, N / 20)) / rows / (Math.PI * 2) * (tall ? .95 : 1));
    /* long phones look through a narrower door, so the ring sits a little further back */
    cam.position.set(0, 0, D + (tall ? 1.5 : 0)); const dist = cam.position.z + R, w = Math.min(hw / D * dist * 2 * (tall ? .84 : .62), hh / D * dist * 2 * .62 * ratio);
    title.position.z = -R; title.scale.set(w, w / ratio, 1); ht = tall ? hh * .42 : 0;
  }
  addEventListener('resize', size); size();

  let a = 0, v = calm ? 0 : .12, sel = -1, s = 0, aim = -1, apart = true, yaw = 0, pit = 0, pop = 0, t = 0, born = 0, was = performance.now(), mx = 0, my = 0, last = null;
  const near = (from, to) => { const q = (to - from) % (Math.PI * 2); return q > Math.PI ? q - Math.PI * 2 : q < -Math.PI ? q + Math.PI * 2 : q };
  const info = $('#info');
  function fill(i) { const it = items[i]; $('#ig').textContent = it.group || ''; $('#in').textContent = tie(it.name); $('#iq').textContent = it.qty > 1 ? '× ' + it.qty : ''; $('#it').textContent = it.tag || ''; $('#ip').textContent = it.description || ''; const u = $('#is'); u.textContent = ''; (it.specs || []).forEach(x => u.append(el('li', '', x))); $('#ic').textContent = (i + 1) + ' of ' + N }
  function open(i, hist = true) { const first = sel < 0; sel = i; aim = i; yaw = pit = 0; apart = true; join(); fill(i); body.classList.add('focus'); info.inert = false; layer.inert = true; if (first) { last = document.activeElement; $('#in').focus({ preventScroll: true }) }
    if (P[i].k.fire && !calm) setTimeout(() => { if (sel === i) { pop = 1; $('#pop').animate([{ opacity: .5 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' }) } }, 520);
    if (hist && first && !window.KIT_PREVIEW) history.pushState({ kit: 1 }, '') }
  function shut(hist = true) { if (sel < 0) return; sel = -1; aim = -1; v = calm ? 0 : .12; body.classList.remove('focus'); info.inert = true; layer.inert = false; last?.focus?.({ preventScroll: true }); if (hist && history.state?.kit) history.back() }
  addEventListener('popstate', () => shut(false)); if (history.state?.kit) history.replaceState(null, '');
  function join() { $('#ia').textContent = apart ? 'Put it together' : 'Take it apart' }
  const step = n => open((sel + n + N) % N); openPiece = open;
  $('#ia').onclick = () => { apart = !apart; join() }; $('#ix').onclick = () => shut(); $('#pv').onclick = () => step(-1); $('#nx').onclick = () => step(1);
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (body.classList.contains('listed')) toggle(false); else shut() } if (body.classList.contains('listed')) return; const q = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (q) sel < 0 ? (aim = -1, v = -q * 1.1) : step(q) });

  let dn = null; const ray = new T.Raycaster(), pt = new T.Vector2();
  cv.addEventListener('pointerdown', e => { if (dn) return; dn = { id: e.pointerId, x: e.clientX, y: e.clientY, mv: 0, at: e.timeStamp }; cv.setPointerCapture(e.pointerId); cv.classList.add('grab'); aim = -1 });
  cv.addEventListener('pointermove', e => { mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; if (!dn || e.pointerId !== dn.id) return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y, dt = Math.max(8, e.timeStamp - dn.at); dn.x = e.clientX; dn.y = e.clientY; dn.at = e.timeStamp; dn.mv += Math.abs(dx) + Math.abs(dy);
    if (sel < 0) { const q = dx / W * (hw * 2) / R * 1.25; a += q; v = T.MathUtils.clamp(v * .5 + q / dt * 500, -5, 5) } else { yaw += dx * .009; pit = T.MathUtils.clamp(pit + dy * .007, -1.1, 1.1) } });
  const up = e => { if (!dn || e.pointerId !== dn.id) return; const tap = dn.mv < 9 && e.type === 'pointerup'; dn = null; cv.classList.remove('grab'); if (!tap) return;
    pt.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); ray.setFromCamera(pt, cam); const hit = ray.intersectObjects(P.map(p => p.tilt), true).find(h => h.object !== P[h.object.userData.i].k.halo);
    if (sel >= 0) { if (!hit) shut(); return }
    if (hit) return open(hit.object.userData.i);
    /* a finger is wider than a pointer: take the closest front piece */
    let best = -1, far = 70; P.forEach((p, i) => { if (p.sx == null || p.front < .3) return; const q = Math.hypot(p.sx - e.clientX, p.sy - e.clientY); if (q < far) { far = q; best = i } }); if (best >= 0) open(best) };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); if (sel < 0) { aim = -1; v = T.MathUtils.clamp(v - (e.deltaY + e.deltaX) * .0022, -4, 4) } }, { passive: false });

  const eul = new T.Euler(), qa = new T.Quaternion(), va = new T.Vector3(), ease = q => q * q * (3 - 2 * q), out = q => 1 - (1 - q) ** 4;
  function frame(dt) {
    t += dt; born = Math.min(1, born + dt / (calm ? .01 : 2.1)); const mix = r => calm ? 1 : 1 - Math.exp(-dt * r);
    if (aim >= 0) { const g = near(a, -P[aim].th); a += g * mix(4); v = 0 } else if (!dn) { a += v * dt; const rest = sel < 0 && !calm ? .12 * (v < 0 ? -1 : 1) : 0; v += (rest - v) * mix(1.1) }
    s += ((sel >= 0 ? 1 : 0) - s) * mix(4.5); pop *= Math.exp(-dt * 5);
    title.material.opacity = ease(T.MathUtils.clamp(born * 2 - .7, 0, 1)) * (1 - s);
    motes.rotation.y = a * .12 + t * .004; motes.position.y = Math.sin(t * .1) * .4;
    if (!calm) { cam.position.x += (mx * .35 - cam.position.x) * mix(2); cam.position.y += (-my * .25 - cam.position.y) * mix(2); cam.lookAt(0, 0, -R * .5) } cam.updateMatrixWorld();
    P.forEach((p, i) => {
      const on = i === sel; p.f += ((on ? 1 : 0) - p.f) * mix(on ? 4.2 : 5.5); if (p.f < .001) p.f = 0;
      const want = on && apart && p.f > .55 ? 1 : 0; p.x += (want - p.x) * mix(want ? 3 : 7); if (p.x < .002 && !want) p.x = 0; p.k.set(p.x); if (p.f > 0 || p.k.tick) p.k.tick?.(t + p.ph, p.x); p.k.fire?.(on ? pop : 0);
      const b = out(T.MathUtils.clamp(born * 1.7 - i / N * .7, 0, 1)), th = p.th + a, c = Math.cos(th), row = (i * (rows === 4 ? 3 : rows === 3 ? 2 : 1)) % rows - (rows - 1) / 2;
      const away = s * (1 - p.f), rr = R * b * (1 + away * .9), hx = Math.sin(th) * rr, hy = row * gap * b * (1 + away * 1.5) + (calm ? 0 : Math.sin(t * .7 + p.ph) * .16), hz = c * rr - R - away * 15;
      const room = tall ? Math.min(hw * .9, hh * .43) : Math.min(hw * .5, hh * .86), fs = Math.min(room / T.MathUtils.lerp(p.k.whole * 1.25, p.k.apart * .92, p.x), hh * (tall ? .3 : .62) / T.MathUtils.lerp(p.k.whole, p.k.high, p.x)), f = ease(Math.min(1, p.f * 1.02));
      const foc = tall ? 0 : -hw * .4; va.set(T.MathUtils.lerp(hx, foc, f), T.MathUtils.lerp(hy, ht, f), T.MathUtils.lerp(hz, 0, f)); p.tilt.position.copy(va); p.tilt.scale.setScalar(Math.max(.001, T.MathUtils.lerp(p.wide * (tall ? .92 : 1.12) * (N > 18 ? .84 : 1) * (.25 + b * .75) * (1 - away * .4), fs, f))); p.tilt.visible = !(away > .35 && c < .1);
      const live = calm ? .6 : t; eul.set(p.k.pose[0] + Math.sin(live * p.w[0] + p.ph) * .55, p.k.pose[1] + live * p.w[1] * (i % 2 ? 1 : -1) + p.ph + a * .6, p.k.pose[2] + Math.sin(live * p.w[1] + p.ph) * .4 + v * .08); p.tilt.quaternion.setFromEuler(eul);
      if (f > 0) { eul.set(p.k.pose[0] + pit, p.k.pose[1] + yaw + (calm ? 0 : Math.sin(t * .45) * .16), p.k.pose[2]); p.tilt.quaternion.slerp(qa.setFromEuler(eul), f) }
      if (p.k.halo) { p.k.halo.material.opacity = .5 * (1 - T.MathUtils.clamp((-hz) / (R * 2.4), 0, .8)) }
      va.copy(p.tilt.position).project(cam); p.sx = (va.x + 1) / 2 * W; p.sy = (1 - va.y) / 2 * H; p.front = c;
      const dst = cam.position.distanceTo(p.tilt.position), half = (p.bw ||= p.b.offsetWidth) && p.k.whole * p.tilt.scale.x / (hh / D * dst) * H / 2 * .8, o = (1 - s) * (Math.abs(va.x) < 1.02 ? 1 : 0) * T.MathUtils.smoothstep(c, .25, .72) * T.MathUtils.clamp(born * 3 - 2, 0, 1);
      p.b.style.opacity = o; p.b.style.visibility = o < .02 && document.activeElement !== p.b ? 'hidden' : ''; if (o >= .02 || document.activeElement === p.b) p.b.style.transform = `translate(${T.MathUtils.clamp(p.sx, p.bw / 2 + 4, W - p.bw / 2 - 4).toFixed(1)}px,${Math.min(p.sy + half, H - (tall ? 118 : 100)).toFixed(1)}px) translate(-50%,0)`;
      const so = T.MathUtils.clamp(p.x * 2.4 - 1.4, 0, 1); if (so > 0 || p.shown) { p.shown = so > 0; p.tilt.updateMatrixWorld(true); caption(p, so) }
    });
    gl.render(scene, cam);
  }
  /* part names: above and below in turn, and never on top of one another */
  function caption(p, o) {
    const lane = { up: [], dn: [] }, top = tall ? 76 : 84, bot = tall ? H * .56 : H - 70;
    const ts = p.tags.map(g => { g.p.m.getWorldPosition(va).project(cam); return { g, x: (va.x + 1) / 2 * W, y: (1 - va.y) / 2 * H } }).sort((m, n) => m.x - n.x);
    const mid = H / 2 - ht / hh * H / 2; ts.forEach(({ g, x, y }, j) => { const up = Math.abs(y - mid) > H * .09 ? y < mid : j % 2 === 0, l = lane[up ? 'up' : 'dn'], w = g.w || (g.w = g.n.offsetWidth), cx = T.MathUtils.clamp(x, w / 2 + 10, (tall ? W : W * .64) - w / 2 - 10); let row = 0; while (l.some(q => q.row === row && Math.abs(q.x - cx) < (q.w + w) / 2 + 12)) row++; l.push({ row, x: cx, w });
      const ly = up ? Math.max(top, H / 2 - ht / hh * H / 2 - (tall ? H * .2 : H * .33)) + row * 22 : Math.min(bot, H / 2 - ht / hh * H / 2 + (tall ? H * .2 : H * .33)) - row * 22, len = Math.max(0, up ? y - ly - 24 : ly - y - 6);
      g.n.className = up ? 'up' : 'dn'; g.n.style.opacity = o; g.n.style.setProperty('--l', len.toFixed(0) + 'px'); g.n.style.setProperty('--dx', (x - cx).toFixed(0) + 'px'); g.n.style.transform = `translate(${cx.toFixed(1)}px,${ly.toFixed(1)}px) translate(-50%,0)` });
  }
  let stop = false; window.__kit = { frame, open, shut, hold: () => { stop = true }, spin: q => { a = q; v = 0 }, P };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop = true; toggle(true); body.dataset.v = 'flat' });
  info.inert = true; body.dataset.v = 'sky';
  requestAnimationFrame(function loop(n) { if (stop) return; requestAnimationFrame(loop); const dt = Math.min(.05, (n - was) / 1000); was = n; if (!body.classList.contains('listed') && dt > 0) frame(dt) });
}
addEventListener('hashchange', () => location.reload());
start();
