/* The 3D table: board, pieces, die, the LUDO letters, and a standing photo frame for each other player's live video. */
import * as T from '/assets/vendor/three/three.js';
import { TRACK, HOME_COLUMN, HOME, SEATS, square } from './rules.js';

const V = (x, y, z) => new T.Vector3(x, y, z), rad = d => d * Math.PI / 180;
export const COLOURS = { red: '#b81d2c', green: '#2f7a3d', yellow: '#eba416', blue: '#1b63a0' };
const IVORY = '#efe6d3', BRASS = '#c9a46a', TOP = .14, TABLE = -.95;
const YARD = [[-4.5, 4.5], [-4.5, -4.5], [4.5, -4.5], [4.5, 4.5]], TOWARD = [[0, 1], [-1, 0], [0, -1], [1, 0]];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function createTable(canvas, sound) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const phone = Math.min(screen.width, screen.height) < 600;
  gl.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.75 : 2));
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 1, 160);
  scene.background = new T.Color('#0d0c0b');
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; scene.environmentIntensity = .38; pm.dispose();

  /* light: one warm lamp over the table, a cool edge from behind */
  const lamp = new T.SpotLight('#ffe2b8', 2600, 90, rad(34), .75, 2);
  lamp.position.set(-11, 27, 9); lamp.target.position.set(0, 0, -1); lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(phone ? 1536 : 2048); lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .03; lamp.shadow.radius = 5; lamp.shadow.camera.near = 10; lamp.shadow.camera.far = 60;
  const edge = new T.DirectionalLight('#9fb8d6', .55); edge.position.set(10, 9, -16);
  scene.add(lamp, lamp.target, edge);

  /* materials */
  const enamel = c => new T.MeshPhysicalMaterial({ color: c, roughness: .28, clearcoat: 1, clearcoatRoughness: .12 });
  const paint = SEATS.map(s => enamel(COLOURS[s]));
  const matte = SEATS.map(s => new T.MeshBasicMaterial({ color: COLOURS[s] }));
  const brass = new T.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: .32, envMap: scene.environment, envMapIntensity: .72 });
  const ivory = new T.MeshStandardMaterial({ color: IVORY, roughness: .42 });
  const wood = new T.MeshPhysicalMaterial({ map: grain('#4a2817', '#2b150b'), roughness: .5, clearcoat: .5, clearcoatRoughness: .35 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  /* table top, fading into the dark */
  const top = grain('#2a1710', '#170c08'); top.repeat.set(5, 5);
  const table = new T.Mesh(new T.CircleGeometry(46, 64), new T.MeshStandardMaterial({ map: top, roughness: .55, alphaMap: fade(), transparent: true }));
  table.rotation.x = -Math.PI / 2; table.position.y = TABLE; table.receiveShadow = true; scene.add(table);

  /* ---------- board ---------- */
  const board = new T.Group(); scene.add(board);
  add(board, new T.RoundedBoxGeometry(17, .95, 17, 5, .3), wood, 0, -.475, 0);
  const rim = new T.Shape(); box(rim, 15.7, .28); const hole = new T.Path(); box(hole, 15.34, .16); rim.holes.push(hole);
  const rimG = new T.ExtrudeGeometry(rim, { depth: .05, bevelEnabled: false }); rimG.rotateX(-Math.PI / 2); add(board, rimG, brass, 0, 0, 0).castShadow = false;

  const cells = [...TRACK.map((c, i) => [c, [0, 13, 26, 39].indexOf(i)]), ...HOME_COLUMN.flatMap((l, s) => l.map(c => [c, s]))];
  const tiles = new T.InstancedMesh(new T.RoundedBoxGeometry(.93, .2, .93, 3, .06), new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: .6, clearcoatRoughness: .25 }), cells.length);
  const o = new T.Object3D(), tint = new T.Color();
  cells.forEach(([[c, r], s], i) => { o.position.set(c - 7, TOP - .1, r - 7); o.updateMatrix(); tiles.setMatrixAt(i, o.matrix); tiles.setColorAt(i, tint.set(s < 0 ? IVORY : COLOURS[SEATS[s]])); });
  tiles.castShadow = tiles.receiveShadow = true; board.add(tiles);

  const star = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? .13 : .31; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
  const starG = new T.ExtrudeGeometry(star, { depth: .03, bevelSize: .015, bevelThickness: .015, bevelSegments: 2 }); starG.rotateX(-Math.PI / 2);
  for (const i of [0, 8, 13, 21, 26, 34, 39, 47]) add(board, starG, brass, TRACK[i][0] - 7, TOP, TRACK[i][1] - 7);

  const ring = new T.TorusGeometry(.5, .05, 10, 40); ring.rotateX(Math.PI / 2);
  YARD.forEach(([x, z], s) => {
    add(board, new T.RoundedBoxGeometry(5.86, .24, 5.86, 4, .12), paint[s], x, .06, z);
    add(board, new T.RoundedBoxGeometry(4.1, .16, 4.1, 4, .08), ivory, x, .15, z);
    for (let i = 0; i < 4; i++) { const p = slot(s, i); add(board, ring, brass, p.x, .24, p.z).castShadow = false; }
  });
  TOWARD.forEach(([x, z], s) => {
    const t = new T.Shape(); t.moveTo(0, .05); t.lineTo(1.4, 1.42); t.lineTo(-1.4, 1.42); t.closePath();
    const g = new T.ExtrudeGeometry(t, { depth: .1, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }); g.rotateX(Math.PI / 2);
    const m = add(board, g, paint[s], 0, TOP - .03, 0); m.rotation.y = Math.atan2(x, z);
  });
  const medal = new T.Group(); board.add(medal);
  add(medal, new T.CylinderGeometry(.56, .6, .14, 48), brass, 0, TOP + .06, 0);
  const seal = new T.Mesh(new T.CircleGeometry(.47, 40), new T.MeshStandardMaterial({ map: label('JP', 128, 128, '#1b120b', BRASS, 78), roughness: .4, metalness: .5 })); seal.rotation.x = -Math.PI / 2; seal.position.y = TOP + .135; medal.add(seal);

  /* ---------- pieces ---------- */
  const prof = [[0, 0], [.4, 0], [.42, .05], [.4, .14], [.32, .2], [.27, .3], [.2, .55], [.155, .8], [.15, .9], [.25, .95], [.25, 1], [.15, 1.04], [.13, 1.06]].map(p => new T.Vector2(...p));
  const bodyG = new T.LatheGeometry(prof, 36), headG = new T.SphereGeometry(.27, 28, 20), collar = new T.TorusGeometry(.235, .035, 8, 32); collar.rotateX(Math.PI / 2);
  const footG = new T.TorusGeometry(.385, .03, 8, 36); footG.rotateX(Math.PI / 2);
  const men = SEATS.map((_, s) => [0, 1, 2, 3].map(i => {
    const g = new T.Group(); add(g, bodyG, paint[s]); add(g, headG, paint[s], 0, 1.24); add(g, collar, brass, 0, .975); add(g, footG, brass, 0, .1);
    g.userData = { s, i, p: -1 }; g.visible = false; board.add(g); return g;
  }));
  const halo = [0, 1, 2, 3].map(() => { const m = new T.Mesh(new T.RingGeometry(.44, .6, 40), new T.MeshBasicMaterial({ color: '#ff7a1a', transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; board.add(m); return m; });

  function slot(s, i) { return V(YARD[s][0] + (i % 2 ? .95 : -.95), .23, YARD[s][1] + (i > 1 ? .95 : -.95)); }
  function cell(s, p, i) {
    if (p < 0) return slot(s, i);
    if (p === HOME) { const [x, z] = TOWARD[s], k = (i - 1.5) * .52; return V(x * 1.02 + z * k, TOP, z * 1.02 + x * k); }
    const [c, r] = p > 50 ? HOME_COLUMN[s][p - 51] : TRACK[square(s, p)]; return V(c - 7, TOP, r - 7);
  }
  /* Pieces sharing a square stand side by side, a little smaller. */
  function settle(quick) {
    const by = {};
    men.flat().filter(m => m.visible).forEach(m => { const { s, i, p } = m.userData, k = p < 0 || p === HOME ? null : p > 50 ? `h${s}${p}` : square(s, p); if (k === null) place(m, cell(s, p, i), p === HOME ? .62 : 1); else (by[k] ||= []).push(m); });
    for (const l of Object.values(by)) l.forEach((m, n) => {
      const c = cell(m.userData.s, m.userData.p, 0), N = l.length; if (N === 1) return place(m, c, 1);
      const a = n / N * Math.PI * 2 + Math.PI / 4; place(m, c.add(V(Math.cos(a) * .24, 0, Math.sin(a) * .24)), N > 2 ? .6 : .72);
    });
    function place(m, to, k) { if (quick) { m.position.copy(to); m.scale.setScalar(k); return; } const f = m.position.clone(), a = m.scale.x; if (f.distanceTo(to) < .01 && Math.abs(a - k) < .01) return; tween(180, t => { m.position.lerpVectors(f, to, t); m.scale.setScalar(a + (k - a) * t); }); }
  }

  /* ---------- die and its tray ---------- */
  const tray = new T.Group(); scene.add(tray);
  const trayG = new T.LatheGeometry([[0, 0], [1.85, 0], [1.9, .3], [2, .36], [2.12, .3], [2.16, 0]].map(p => new T.Vector2(...p)), 64);
  add(tray, trayG, wood, 0, TABLE); const felt = add(tray, new T.CircleGeometry(1.86, 56), new T.MeshStandardMaterial({ color: '#5a1420', roughness: .95 }), 0, TABLE + .03); felt.rotation.x = -Math.PI / 2;
  const trim = new T.TorusGeometry(2, .035, 8, 80); trim.rotateX(Math.PI / 2); add(tray, trim, brass, 0, TABLE + .36);
  const die = new T.Group(); scene.add(die);
  add(die, new T.RoundedBoxGeometry(1.5, 1.5, 1.5, 6, .24), new T.MeshPhysicalMaterial({ color: '#f7f0e0', roughness: .25, clearcoat: 1, clearcoatRoughness: .1 }));
  const pipG = new T.CylinderGeometry(.13, .13, .02, 24), pipM = new T.MeshStandardMaterial({ color: '#1d1512', roughness: .35 }), pipR = new T.MeshStandardMaterial({ color: COLOURS.red, roughness: .35 }), bigPip = new T.CylinderGeometry(.21, .21, .02, 28);
  const UP = V(0, 1, 0), FACE = { 1: V(0, 1, 0), 6: V(0, -1, 0), 2: V(0, 0, 1), 5: V(0, 0, -1), 3: V(1, 0, 0), 4: V(-1, 0, 0) };
  const d = .36, SPOTS = { 1: [[0, 0]], 2: [[-d, -d], [d, d]], 3: [[-d, -d], [0, 0], [d, d]], 4: [[-d, -d], [d, d], [-d, d], [d, -d]], 5: [[-d, -d], [d, d], [-d, d], [d, -d], [0, 0]], 6: [[-d, -d], [-d, 0], [-d, d], [d, -d], [d, 0], [d, d]] };
  for (const n in FACE) { const q = new T.Quaternion().setFromUnitVectors(UP, FACE[n]); for (const [x, z] of SPOTS[n]) { const m = add(die, n === '1' ? bigPip : pipG, n === '1' ? pipR : pipM); m.position.set(x, .747, z).applyQuaternion(q); m.quaternion.copy(q); m.castShadow = false; } }
  const facing = (n, yaw = .35) => new T.Quaternion().setFromAxisAngle(UP, yaw).multiply(new T.Quaternion().setFromUnitVectors(FACE[n], UP));
  const rest = () => tray.position.clone().add(V(0, TABLE + .79, 0));
  die.quaternion.copy(facing(6));

  /* ---------- LUDO letters ---------- */
  const word = new T.Group(); scene.add(word);
  const font = new T.FontLoader().parse(await (await fetch('/assets/ludo/letters.json')).json());
  let x = 0; const letters = [...'LUDO'].map((ch, i) => {
    const g = new T.TextGeometry(ch, { font, size: 5.6, depth: 1.05, curveSegments: phone ? 10 : 16, bevelEnabled: true, bevelThickness: .13, bevelSize: .085, bevelSegments: 5 });
    g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x; g.translate(-b.min.x - w / 2, -b.min.y, -.52);
    const m = add(word, g, [paint[i], brass], x + w / 2, TOP, .4); x += w + .42; m.rotation.y = [.12, -.06, .05, -.14][i]; return m;
  });
  letters.forEach(m => m.position.x -= (x - .42) / 2);

  /* ---------- photo frames ---------- */
  const FW = 3.7, FH = 4.5, frames = new Map();
  function makeFrame() {
    const g = new T.Group(), sh = new T.Shape(); box(sh, FW + .62, .1, FH + .62); const h = new T.Path(); box(h, FW, .04, FH); sh.holes.push(h);
    const rimM = new T.MeshStandardMaterial({ color: '#9c7638', metalness: 1, roughness: .46, envMap: scene.environment, envMapIntensity: .72, emissive: '#ffb347', emissiveIntensity: 0 });
    const in_ = new T.Group(); in_.position.y = (FH + .62) / 2; g.add(in_);
    add(in_, new T.ExtrudeGeometry(sh, { depth: .22, bevelSize: .06, bevelThickness: .08, bevelSegments: 4 }), rimM);
    const li = new T.Shape(); box(li, FW + .02, .04, FH + .02); const lh = new T.Path(); box(lh, FW - .34, .04, FH - .34); li.holes.push(lh);
    const liner = add(in_, new T.ExtrudeGeometry(li, { depth: .16, bevelEnabled: false }), paint[0], 0, 0, .03);
    const pic = new T.Mesh(new T.PlaneGeometry(FW, FH), new T.MeshBasicMaterial({ toneMapped: false })); pic.position.z = .05; in_.add(pic);
    add(in_, new T.BoxGeometry(FW + .5, FH + .5, .1), wood, 0, 0, -.06);
    const plate = add(in_, new T.BoxGeometry(2.9, .74, .08), [brass, brass, brass, brass, brass, brass], 0, -(FH + .1) / 2, .35);
    g.rotation.order = 'YXZ'; scene.add(g);
    return { g, pic, liner, plate, rimM, tex: null, still: null, key: '', glow: 0 };
  }
  /* list: [{id, name, seat, video, cam, on}] for everybody but me */
  let mySeat = 0, others = [], shown = false;
  function setPeople(list, seat) {
    mySeat = seat; others = list;
    for (const [id, f] of frames) if (!list.some(p => p.id === id)) { scene.remove(f.g); f.tex?.dispose(); f.still?.dispose(); frames.delete(id); }
    for (const p of list) {
      let f = frames.get(p.id); if (!f) frames.set(p.id, f = makeFrame());
      f.p = p; f.liner.material = matte[p.seat];
      const key = p.name + p.seat; if (f.key !== key) { f.key = key; f.still?.dispose(); f.still = portrait(p.name, COLOURS[SEATS[p.seat]]); const pl = label(p.name, 512, 130, '#20150d', '#f0e2c2', 92); f.plate.material[4] = new T.MeshStandardMaterial({ map: pl, roughness: .5 }); }
      if (p.video && f.video !== p.video) { f.tex?.dispose(); f.video = p.video; f.tex = new T.VideoTexture(p.video); f.tex.colorSpace = T.SRGBColorSpace; }
    }
    board.rotation.y = seat * Math.PI / 2; medal.rotation.y = -board.rotation.y;
    layout();
  }

  /* ---------- camera ---------- */
  let view = 'hero', inset = { t: 0, r: 0, b: 0, l: 0 }, W = 1, H = 1, turn = -1;
  const eye = V(0, 20, 30), look = V(0, 0, 0), eyeTo = V(0, 0, 0), lookTo = V(0, 0, 0); let first = true;
  function layout() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const wide = (W - inset.l - inset.r) / (H - inset.t - inset.b) > 1.12;
    if (wide) tray.position.set(10.9, 0, others.length > 1 ? 3.3 : -.6); else tray.position.set(0, 0, 10.9);
    if (!rolling) die.position.copy(rest());
    /* Wide screens stand the frames beside the board, no taller than it, so the board can fill the height; tall ones line them up behind it. */
    const list = [...others].sort((a, b) => (a.seat - mySeat + 4) % 4 - (b.seat - mySeat + 4) % 4), n = list.length, FULL = 4.44;
    const spots = !n ? [] : wide ? { 1: [[-11.15, 1.2, .1, 1.1]], 2: [[-11, 1.1, .1, 1.04], [10.9, .5, -.1, .94]], 3: [[-10.6, 3.2, .1, .7], [-10.6, -2, .1, .7], [10.8, .4, -.1, .9]] }[n]
      : { 1: [[0, -10.2, 0, 1.5]], 2: [[-3.8, -10.2, .05, 1.45], [3.8, -10.2, -.05, 1.45]], 3: [[-5.5, -10.2, .06, 1.14], [0, -10.3, 0, 1.14], [5.5, -10.2, -.06, 1.14]] }[n];
    const lean = wide ? -.5 : -.62;
    list.forEach((p, i) => { const { g } = frames.get(p.id), [X, Z, yaw, k] = spots[i]; g.position.set(X, TABLE, Z); g.rotation.set(lean, yaw, 0); g.scale.setScalar(k); g.visible = shown; });
    const pts = []; let el;
    if (view === 'hero') { el = 24; const w = wide || inset.l > 40 ? 8.2 : 7.4; for (const X of [-w, w]) pts.push(V(X, 5.6, 0), V(X, 0, 7)); }
    else {
      el = !wide ? 62 : W / H < 1.7 ? 59 : 54; const w = wide ? 8.5 : 8.1; for (const X of [-w, w]) pts.push(V(X, 0, w), V(X, 0, -w)); if (wide) pts.push(V(11.6, 0, 8.5)); // the Roll button's corner
      const t = tray.position; pts.push(V(t.x + (wide ? 2.2 : 0), TABLE, t.z + (wide ? 0 : 1.9)));
      for (const [X, Z, , k] of spots) for (const q of [-1, 1]) pts.push(V(X + q * FULL * .54 * k, TABLE + 5.12 * k * Math.cos(lean), Z + 5.12 * k * Math.sin(lean)), V(X + q * FULL / 2 * k, TABLE, Z));
    }
    solve(pts, el);
    if (first) { first = false; eye.copy(eyeTo).add(V(0, 5, 5)); look.copy(lookTo); }
  }
  /* Step back until every point is inside the part of the screen the controls leave free, and centre them there. */
  function solve(pts, el) {
    const c = cam.clone(), dir = V(0, Math.sin(rad(el)), Math.cos(rad(el))), up = V(0, Math.cos(rad(el)), -Math.sin(rad(el))), tan = Math.tan(rad(cam.fov / 2)), p = V(0, 0, 0);
    const x0 = inset.l / W * 2 - 1, x1 = 1 - inset.r / W * 2, y0 = inset.b / H * 2 - 1, y1 = 1 - inset.t / H * 2; let dist = 40; const at = V(0, 0, 0);
    for (let i = 0; i < 40; i++) {
      c.position.copy(at).addScaledVector(dir, dist); c.lookAt(at); c.updateMatrixWorld();
      let a = 9, b = -9, e = 9, f = -9; for (const q of pts) { p.copy(q).project(c); a = Math.min(a, p.x); b = Math.max(b, p.x); e = Math.min(e, p.y); f = Math.max(f, p.y); }
      at.x += ((a + b) / 2 - (x0 + x1) / 2) * dist * tan * cam.aspect * .8; at.addScaledVector(up, ((e + f) / 2 - (y0 + y1) / 2) * dist * tan * .8);
      dist *= 1 + (Math.max((b - a) / (x1 - x0), (f - e) / (y1 - y0)) - 1) * .7;
    }
    eyeTo.copy(at).addScaledVector(dir, dist); lookTo.copy(at);
  }
  function setView(v, ins) {
    const was = view; view = v; if (ins) inset = ins; shown = v === 'board';
    if (was !== v) { const up = v === 'board'; letters.forEach((m, i) => { const y0 = m.position.y, y1 = up ? 26 : TOP; if (!up) m.visible = true; tween(900, t => { const k = up ? t * t : 1 - (1 - t) ** 3; m.position.y = y0 + (y1 - y0) * k; m.rotation.x = up ? -k * .7 : (1 - k) * -.7; if (t === 1 && up) m.visible = false; }, i * 90); }); }
    layout();
  }

  /* ---------- acting out what happened ---------- */
  const running = new Set();
  function tween(ms, f, delay = 0) { if (still) { ms = Math.min(ms, 120); delay = 0; } return new Promise(done => { if (document.hidden) { f(1); return done(); } running.add({ at: performance.now() + delay, ms, f, done }); }); }
  const flush = () => { for (const r of running) { running.delete(r); r.f(1); r.done(); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  let rolling = false;
  const relDir = s => { const [x, z] = TOWARD[(s - mySeat + 4) % 4]; return V(x, 0, z); };
  const act = {
    async roll(e) {
      rolling = true; clearCan(); const end = rest(), from = end.clone().add(relDir(e.seat).multiplyScalar(5.5)).add(V(1.4, 0, 0)), q = facing(e.die, .2 + Math.random() * .5), ax = V(.8, .25, -.55).normalize(), spin = new T.Quaternion(), marks = [.4, .68, .86]; let hit = 0;
      await tween(900, t => {
        const k = 1 - (1 - t) ** 2; die.position.lerpVectors(from, end, k);
        const [h, u] = t < .4 ? [5.5 * (1 - (t / .4) ** 2), 0] : t < .68 ? [1.5, (t - .4) / .28] : t < .86 ? [.5, (t - .68) / .18] : [0, 0];
        die.position.y = end.y + (t < .4 ? h : 4 * h * u * (1 - u)); die.quaternion.copy(q).premultiply(spin.setFromAxisAngle(ax, (1 - t) ** 1.6 * 19));
        if (hit < 3 && t >= marks[hit]) sound('die', 1 - hit++ * .3);
      });
      rolling = false; die.position.copy(end); await tween(e.die === 6 ? 380 : 200, () => {});
    },
    async move(e) {
      const m = men[e.seat][e.i]; m.userData.p = e.to;
      for (let p = e.from < 0 ? 0 : e.from + 1; p <= e.to; p++) await hop(m, cell(e.seat, p, e.i), e.from < 0 ? 420 : 165, e.from < 0 ? 2.4 : .75);
      settle();
    },
    async cut(e) { const m = men[e.seat][e.i]; sound('cut'); m.userData.p = -1; await hop(m, slot(e.seat, e.i), 760, 5, true); settle(); },
    async home(e) { sound('home'); burst(cell(e.seat, HOME, e.i).applyAxisAngle(UP, board.rotation.y), COLOURS[SEATS[e.seat]], 34); await tween(500, () => {}); },
    async left(e) { men[e.seat].forEach(m => m.visible = false); }, async start() { sound('start'); }, async three() { await tween(500, () => {}); }, async stuck() { await tween(350, () => {}); },
    async over() { sound('win'); petals(); }, async rank() {},
  };
  function hop(m, to, ms, h, spin) { const f = m.position.clone(), a = m.scale.x; return tween(ms, t => { const k = t * t * (3 - 2 * t); m.position.lerpVectors(f, to, k); m.position.y += 4 * h * t * (1 - t); m.scale.setScalar(a + (1 - a) * t); if (spin) m.rotation.set(t * 12.566, 0, t * 6.283); if (t === 1) { m.rotation.set(0, 0, 0); if (!spin) sound('tap'); } }); }
  function sync(g) { men.forEach((l, s) => l.forEach((m, i) => { m.visible = !g || (g.seats.includes(s) && !g.left.includes(s)); m.userData.p = g ? g.pieces[s]?.[i] ?? -1 : -1; m.rotation.set(0, 0, 0); })); settle(true); if (g?.die && !rolling) die.quaternion.copy(facing(g.die)); }

  /* marigold petals for the winner, sparks for a piece that gets home */
  const bits = [], bitG = new T.CircleGeometry(.16, 7); bitG.scale(1, 1.5, 1);
  const flock = new T.InstancedMesh(bitG, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 }), 260); flock.count = 0; flock.frustumCulled = false; flock.setColorAt(0, tint); scene.add(flock);
  const bit = (p, v, c, g, life, size) => { if (bits.length < 260) bits.push({ p, v, c: new T.Color(c), g, life, size, r: V(Math.random() * 6, Math.random() * 6, 0), w: 2 + Math.random() * 4 }); };
  function burst(at, c, n) { if (still) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 1.5 + Math.random() * 2.5; bit(at.clone().setY(1), V(Math.cos(a) * s, 4 + Math.random() * 4, Math.sin(a) * s), i % 3 ? c : '#f0cf8e', 11, 1.2, .55); } }
  function petals() { if (still) return; for (let i = 0; i < 220; i++) bit(V((Math.random() - .5) * 24, 13 + Math.random() * 22, (Math.random() - .6) * 22), V(0, -2.4 - Math.random() * 1.5, 0), ['#f29a1f', '#ffbf33', '#d9531e', '#b81d2c'][i % 4], 0, 14, 1.15); }
  function fly(dt, now) { for (let i = bits.length; i--;) { const b = bits[i]; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); if (!b.g) b.p.x += Math.sin(now * .0012 * b.w * .5 + i) * dt * 1.2; b.life -= dt; if (b.p.y < TABLE + .1 && b.g === 0) { b.p.y = TABLE + .1; b.v.y = 0; } if (b.life < 0) bits.splice(i, 1); }
    bits.forEach((b, i) => { const spin = b.v.y ? now * .001 * b.w : 0; o.position.copy(b.p); o.rotation.set(b.v.y ? b.r.x + spin : -1.5, b.v.y ? b.r.y + spin * .6 : 0, b.r.x); o.scale.setScalar(b.size * Math.min(1, b.life * 2)); o.updateMatrix(); flock.setMatrixAt(i, o.matrix); flock.setColorAt(i, b.c); }); flock.count = bits.length; flock.instanceMatrix.needsUpdate = true; flock.instanceColor.needsUpdate = true; }

  /* ---------- choosing ---------- */
  let can = [], ready = false; const handlers = {};
  function clearCan() { can.forEach(m => m.position.y = m.userData.y); can = []; halo.forEach(h => h.visible = false); }
  function setCan(seat, list) { clearCan(); can = list.map(i => { const m = men[seat][i]; m.userData.y = m.position.y; return m; }); }
  const onScreen = v => { v.project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  function hit(e) {
    const b = canvas.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top; let best = null, bd = 46;
    for (const m of can) { const [X, Y] = onScreen(m.localToWorld(V(0, .7, 0))), q = Math.hypot(X - px, Y - py); if (q < bd) { bd = q; best = m; } }
    if (best) return { piece: best.userData.i };
    if (ready) { const [X, Y] = onScreen(die.position.clone()); if (Math.hypot(X - px, Y - py) < 60) return { die: true }; }
    return null;
  }
  canvas.addEventListener('pointerup', e => { const h = hit(e); if (h?.die) handlers.die?.(); else if (h) handlers.piece?.(h.piece); });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') canvas.style.cursor = hit(e) ? 'pointer' : ''; });

  /* ---------- loop ---------- */
  let last = performance.now(), n = 0, paused = false;
  function frame(now) {
    requestAnimationFrame(frame); if (paused && !running.size) { last = now; return; }
    const moving = eye.distanceToSquared(eyeTo) > .0004 || running.size || bits.length || can.length || ready || view === 'hero';
    if (!moving && ++n % 2) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    for (const r of running) { const t = (now - r.at) / r.ms; if (t < 0) continue; r.f(Math.min(1, t)); if (t >= 1) { running.delete(r); r.done(); } }
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2); eye.lerp(eyeTo, k); look.lerp(lookTo, k);
    cam.position.copy(eye); if (view === 'hero' && !still) { cam.position.x += Math.sin(now * .00022) * 1.8; cam.position.y += Math.sin(now * .00017) * .6; } cam.lookAt(look);
    can.forEach((m, i) => { m.position.y = m.userData.y + (still ? 0 : Math.abs(Math.sin(now * .005 + i * .5)) * .3); const h = halo[i]; h.visible = true; h.position.set(m.position.x, m.userData.y + .03, m.position.z); h.scale.setScalar(m.scale.x * (1 + Math.sin(now * .006) * .08)); h.material.opacity = .85; });
    if (ready && !rolling) { const r = rest(); die.position.set(r.x, r.y + (still ? 0 : Math.abs(Math.sin(now * .0042)) * .34), r.z); }
    for (const f of frames.values()) {
      const want = f.p.seat === turn ? .55 : 0; f.glow += (want - f.glow) * .1; f.rimM.emissiveIntensity = f.glow;
      const v = f.video, on = f.p.cam && f.p.on && v && v.videoWidth > 0 && v.readyState > 1, map = on ? f.tex : f.still;
      if (f.pic.material.map !== map) { f.pic.material.map = map; f.pic.material.needsUpdate = true; }
      if (on) { const a = v.videoWidth / v.videoHeight, b = FW / FH; if (a > b) { f.tex.repeat.set(b / a, 1); f.tex.offset.set((1 - b / a) / 2, 0); } else { f.tex.repeat.set(1, a / b); f.tex.offset.set(0, (1 - a / b) / 2); } }
    }
    if (bits.length || flock.count) fly(dt, now);
    gl.render(scene, cam);
  }
  sync(null); new ResizeObserver(layout).observe(canvas); layout(); requestAnimationFrame(frame);

  return {
    setView, setPeople, sync, setCan, on: handlers,
    play: async e => { await act[e.t]?.(e); },
    setTurn: s => { turn = s; }, setReady: v => { ready = v; if (!v && !rolling) die.position.copy(rest()); },
    pause: v => { paused = v; }, flush,
    where: (s, i) => { const [x, y] = onScreen(men[s][i].localToWorld(V(0, .7, 0))); return { x, y }; },
  };
}

/* ---------- drawing helpers ---------- */
function box(p, w, r, h = w) { const x = w / 2, y = h / 2; p.moveTo(-x + r, -y); p.lineTo(x - r, -y); p.quadraticCurveTo(x, -y, x, -y + r); p.lineTo(x, y - r); p.quadraticCurveTo(x, y, x - r, y); p.lineTo(-x + r, y); p.quadraticCurveTo(-x, y, -x, y - r); p.lineTo(-x, -y + r); p.quadraticCurveTo(-x, -y, -x + r, -y); }
function sheet(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
function grain(a, b) {
  const t = sheet(512, 512, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { const y = R() * h, k = R(); x.strokeStyle = k > .5 ? b : '#7a4a2c'; x.globalAlpha = .05 + R() * .16; x.lineWidth = .5 + R() * 2.4; const n = 1 + (R() * 2 | 0), p = R() * 6.28, A = 2 + R() * 6; x.beginPath(); for (let q = 0; q <= w; q += 16) x.lineTo(q, y + Math.sin(q / w * 6.283 * n + p) * A); x.stroke(); } });
  t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
function fade() { const t = sheet(256, 256, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, w * .12, w / 2, w / 2, w * .5); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, w); }); t.colorSpace = ''; return t; }
function label(s, w, h, ink, bg, px) { return sheet(w, h, x => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; do x.font = `500 ${px}px 'Cormorant Garamond',serif`; while (x.measureText(s).width > w * .9 && (px -= 2) > 10); x.fillText(s, w / 2, h / 2 + px * .04); }); }
function portrait(name, c) { return sheet(370, 450, (x, w, h) => { const g = x.createRadialGradient(w * .4, h * .3, 20, w / 2, h / 2, h * .75); g.addColorStop(0, c); g.addColorStop(1, '#17100c'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#f5ecdb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = "400 200px 'Cormorant Garamond',serif"; x.fillText([...name][0].toUpperCase(), w / 2, h / 2); }); }
