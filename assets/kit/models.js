/* The pieces of the kit, modelled from simple shapes so the page downloads no 3D files.
   Every part knows where it sits (home) and which way it travels when the piece is taken apart (e).
   Parts with a name (n) get a caption while the piece is apart. Illustrations, not exact copies. */
import * as T from '/assets/vendor/three/three.js';

const PI = Math.PI, GOLD = '#d8ae6c';
const std = (color, roughness = .5, metalness = .1, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
const M = {
  body: std('#24211f', .52, .35), soft: std('#1a1817', .9, 0), dark: std('#121110', .4, .5), metal: std('#c9c6c1', .28, 1), steel: std('#6d6964', .35, 1),
  gold: std(GOLD, .26, 1), red: std('#a3231c', .4, .2), board: std('#1d4a38', .5, .3), pale: std('#d9d3c8', .55, .05), leather: std('#1b1918', .95, 0, { bumpScale: 1.4 }),
  cloth: std('#2b2723', .96, 0), tan: std('#8a5a2f', .75, 0), black: new T.MeshBasicMaterial({ color: '#050404' }),
  glass: new T.MeshPhysicalMaterial({ color: '#b9a2e8', roughness: .03, metalness: .1, transparent: true, opacity: .34, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 2.4, side: T.DoubleSide, depthWrite: false }),
  amber: new T.MeshPhysicalMaterial({ color: '#f0b45c', roughness: .03, metalness: .1, transparent: true, opacity: .3, clearcoat: 1, envMapIntensity: 2.4, side: T.DoubleSide, depthWrite: false })
};
{ const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1500; i++) { x.fillStyle = Math.random() > .5 ? '#aaa' : '#444'; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); M.leather.bumpMap = t; M.cloth.bumpMap = t; }

const paint = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t };
const screen = (a, b, c) => new T.MeshBasicMaterial({ toneMapped: false, map: paint(256, 170, (x, w, h) => { const g = x.createLinearGradient(0, 0, w * .3, h); g.addColorStop(0, a); g.addColorStop(.6, b); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffffff55'; x.lineWidth = 1; for (const k of [1, 2]) { x.beginPath(); x.moveTo(w * k / 3, 0); x.lineTo(w * k / 3, h); x.moveTo(0, h * k / 3); x.lineTo(w, h * k / 3); x.stroke() } x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(w * .42, h * .3, 44, 44) }) });

/* shapes; round ones point along z, towards the viewer */
const box = (w, h, d, r = .06) => new T.RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r, h, r2 = r, open = false) => new T.CylinderGeometry(r2, r, h, 56, 1, open).rotateX(PI / 2);
const turn = pts => { const o = [], e = .012; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; for (const k of [e, e * 2, l - e * 2, l - e]) o.push(new T.Vector2(a[0] + ux * k, a[1] + uy * k)) } o.push(o[0].clone()); return new T.LatheGeometry(o, 64).rotateX(PI / 2) };
const tube = (ro, ri, h) => turn([[ri, -h / 2], [ro, -h / 2], [ro, h / 2], [ri, h / 2], [ri, -h / 2]]);
const grip = (r, h, teeth = 72) => { const s = new T.Shape(); for (let i = 0; i <= teeth * 4; i++) { const a = i / (teeth * 4) * PI * 2, q = i % 4 < 2 ? r : r * .955; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } const p = new T.Path(); p.absarc(0, 0, r * .86, 0, PI * 2, true); s.holes.push(p); return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -h / 2) };
const element = (r, bulge, back = bulge * .4) => { const p = []; for (let i = 0; i <= 14; i++) p.push(new T.Vector2(r * i / 14, -back * (1 - (i / 14) ** 2))); for (let i = 14; i >= 0; i--) p.push(new T.Vector2(r * i / 14, .02 + bulge * (1 - (i / 14) ** 2))); return new T.LatheGeometry(p, 56).rotateX(PI / 2) };
const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, PI / 2, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s };

function kit(pose) {
  const g = new T.Group(), parts = [];
  const add = (geo, mat, at = [0, 0, 0], e = [0, 0, 0], n, rot) => { const m = geo.isObject3D ? geo : new T.Mesh(geo, mat); m.position.set(...at); if (rot) m.rotation.set(...rot); g.add(m); parts.push({ m, home: m.position.clone(), e: new T.Vector3(...e), n }); return m };
  return { g, parts, add, pose, tick: null };
}
const bunch = (...ms) => { const g = new T.Group(); for (const [geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of ms) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m) } return g };

/* nine blades that open and close */
function iris(r) {
  const g = new T.Group(), blades = [], s = new T.Shape(), N = 9;
  s.moveTo(0, .05 * r); s.quadraticCurveTo(-.75 * r, .1 * r, -1.02 * r, -.72 * r); s.lineTo(-.7 * r, -.86 * r); s.quadraticCurveTo(-.42 * r, -.3 * r, 0, -.14 * r);
  const geo = new T.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false });
  for (let i = 0; i < N; i++) { const h = new T.Group(), b = new T.Mesh(geo, i % 2 ? M.steel : M.dark); h.rotation.z = i / N * PI * 2; b.position.set(r * .86, 0, i * .004); h.add(b); g.add(h); blades.push(b) }
  g.add(new T.Mesh(tube(r, r * .84, .09), M.gold));
  return { g, set: k => blades.forEach(b => { b.rotation.z = -.62 + k * .62 }) };
}

const B = {
  lens(it) {
    const txt = it.name + ' ' + (it.specs || []).join(' '), f = txt.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*mm/i) || [0, 50], ap = +(txt.match(/f\s*\/?\s*(\d+(?:\.\d+)?)/i) || [0, 2.8])[1], zoom = !!f[2], far = +(f[2] || f[1]);
    const r = Math.min(1.02, .5 + Math.sqrt(far / Math.max(1, ap)) * .078), L = zoom ? 1.35 + Math.min(1.5, far / 110) : .62 + Math.min(1.7, far / 95);
    const k = kit([.32, -1.02, .06]), z = q => -L / 2 + L * q, label = (zoom ? f[1] + '–' + f[2] : f[1]) + ' mm';
    const ring = paint(2048, 128, (x, w, h) => { x.fillStyle = '#24211f'; x.fillRect(0, 0, w, h); x.font = '600 62px Inter,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 4; i++) { x.fillStyle = '#efe7d8'; x.fillText(label, w * (i + .5) / 4, h * .54); x.fillStyle = GOLD; x.fillText('F' + ap, w * (i + .5) / 4 + 260, h * .54) } });
    k.add(tube(r * .7, r * .52, .12), M.metal, [0, 0, z(0)], [0, 0, -2.3], 'Mount');
    k.add(tube(r * .82, r * .6, L * .2), M.body, [0, 0, z(.13)], [0, 0, -1.72]);
    k.add(element(r * .52, .12, .12), M.amber, [0, 0, z(.1)], [0, 0, -1.25], 'Rear element');
    const ir = iris(r * .74); k.add(ir.g, null, [0, 0, z(.3)], [0, 0, -.72], 'Aperture');
    k.add(grip(r * .93, L * .22), M.soft, [0, 0, z(.34)], [0, 0, -.1], zoom ? 'Zoom ring' : 'Focus ring');
    k.add(element(r * .66, .05, .2), M.glass, [0, 0, z(.5)], [0, 0, .28]);
    const lab = new T.Mesh(cyl(r * .9, L * .16, r * .9, true), std('#fff', .5, .2, { map: ring })); lab.rotation.z = PI / 4;
    const bar = new T.Group(); bar.add(lab, new T.Mesh(tube(r * .895, r * .74, L * .165), M.body)); k.add(bar, null, [0, 0, z(.53)], [0, 0, .62]);
    if (zoom) k.add(grip(r * .96, L * .16, 96), M.soft, [0, 0, z(.7)], [0, 0, 1.02], 'Focus ring');
    k.add(tube(r * .985, r * .8, .05), M.gold, [0, 0, z(.8)], [0, 0, 1.3]);
    k.add(element(r * .8, .2, .04), M.glass, [0, 0, z(.86)], [0, 0, 1.72], 'Front element');
    k.add(tube(r, r * .83, L * .19), M.body, [0, 0, z(.92)], [0, 0, 2.25], 'Filter thread');
    k.tick = (t, a) => ir.set(.5 + Math.sin(t * 1.3) * .5 * Math.max(.25, a));
    return k;
  },
  camera() {
    const k = kit([.2, -.62, 0]), s = rr(2.5, 1.55, .16), h = new T.Path(); h.absarc(.12, -.06, .56, 0, PI * 2, true); s.holes.push(h);
    k.add(new T.ExtrudeGeometry(s, { depth: .3, bevelSize: .04, bevelThickness: .04, bevelSegments: 3, curveSegments: 32 }), M.leather, [0, 0, .1], [0, 0, .75]);
    k.add(box(.52, 1.5, .62, .2), M.leather, [-1.04, -.02, .34], [-.75, 0, .75], 'Grip');
    k.add(tube(.62, .5, .12), M.metal, [.12, -.06, .47], [0, 0, 1.6], 'Lens mount');
    k.add(bunch([box(1.0, .72, .06, .02), M.gold], [new T.PlaneGeometry(.84, .56), new T.MeshPhysicalMaterial({ color: '#3f7f74', roughness: .06, metalness: .85, clearcoat: 1, envMapIntensity: 2.6, emissive: '#1c1240', emissiveIntensity: .6 }), 0, 0, .035]), null, [.12, -.06, .12], [0, 0, .1], 'Sensor');
    k.add(bunch([box(2.1, 1.25, .05, .02), M.board], [box(.5, .4, .06), M.dark, -.5, .2, -.05], [box(.3, .3, .06), M.steel, .4, -.2, -.05], [box(.5, .12, .06), M.gold, .5, .35, -.05]), null, [0, 0, -.02], [0, 0, -.65], 'Processor');
    k.add(box(2.56, 1.6, .22, .1), M.body, [0, 0, -.18], [0, 0, -1.35]);
    k.add(bunch([box(1.4, .98, .06, .03), M.dark], [new T.PlaneGeometry(1.28, .86), screen('#26405f', '#c98545', '#3a1c10'), 0, 0, -.034, 0, PI]), null, [.18, -.12, -.32], [0, 0, -2.0], 'Screen');
    k.add(bunch([box(.78, .4, .66, .1), M.body], [box(.4, .06, .4, .01), M.steel, 0, .21, 0], [box(.52, .24, .1, .05), M.soft, 0, 0, -.36]), null, [.12, .9, .02], [0, .62, 0], 'Viewfinder');
    k.add(cyl(.17, .16).rotateX(PI / 2), M.steel, [-.62, .87, .1], [-.1, .75, 0]);
    k.add(cyl(.2, .14).rotateX(PI / 2), M.body, [.95, .86, -.02], [.2, .7, 0]);
    k.add(bunch([cyl(.15, .1).rotateX(PI / 2), M.body], [cyl(.1, .1).rotateX(PI / 2), M.gold, 0, .05, 0]), null, [-1.05, .8, .4], [-.7, .85, .75], 'Shutter');
    k.add(box(.36, .7, .3, .04), M.pale, [-1.0, -.1, .2], [-.5, -1.35, 0], 'Battery');
    return k;
  },
  light() {
    const k = kit([.35, -.3, .62]), glow = new T.MeshBasicMaterial({ color: '#ffc27a', toneMapped: false }), leds = new T.Group(), led = new T.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false });
    for (let i = 0; i < 22; i++) { const m = new T.Mesh(box(.07, .05, .03, .01), i % 2 ? led : glow); m.position.set(-1.42 + i * .135, 0, .05); leds.add(m) } leds.add(new T.Mesh(box(3.05, .16, .06, .02), M.pale));
    const skin = new T.MeshBasicMaterial({ color: '#ffc27a', transparent: true, opacity: .93, toneMapped: false }), dif = k.add(new T.CylinderGeometry(.2, .2, 3.1, 40, 1, true, 0, PI * 2).rotateZ(PI / 2), skin, [0, 0, 0], [0, .72, 0], 'Diffuser');
    k.add(leds, null, [0, 0, 0], [0, 0, 0], 'LEDs');
    k.add(box(3.1, .1, .3, .04), M.dark, [0, -.1, -.05], [0, -.62, 0], 'Heat sink');
    k.add(bunch([cyl(.23, .42).rotateY(PI / 2), M.body], [cyl(.235, .05).rotateY(PI / 2), M.gold, .16, 0, 0]), null, [-1.75, 0, 0], [-.45, 0, 0], 'Mount');
    k.add(bunch([cyl(.23, .6).rotateY(PI / 2), M.body], [new T.PlaneGeometry(.24, .12), new T.MeshBasicMaterial({ color: GOLD }), 0, 0, .236]), null, [1.84, 0, 0], [.45, 0, 0], 'Controls');
    const halo = new T.Mesh(new T.PlaneGeometry(6.4, 3), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .55, map: paint(256, 128, (x, w, h) => { x.scale(w / 256, h / 128); const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, '#fff8'); g.addColorStop(.5, '#fff2'); g.addColorStop(1, '#fff0'); x.scale(1, .5); x.fillStyle = g; x.fillRect(0, 0, 256, 256) }) }));
    k.g.add(halo); k.halo = halo;
    const a = new T.Color('#ffb765'), b = new T.Color('#ff6d4a'), c = new T.Color('#9d7bff');
    k.tick = t => { const q = (Math.sin(t * .35) + 1) * 1; skin.color.copy(a).lerp(q < 1 ? b : c, q < 1 ? q : 1); if (q >= 1) skin.color.copy(b).lerp(c, q - 1); glow.color.copy(skin.color); halo.material.color.copy(skin.color); halo.position.y = dif.position.y * .5 };
    return k;
  },
  flash() {
    const k = kit([.12, -.62, .04]), win = new T.MeshStandardMaterial({ color: '#fff6e2', roughness: .25, emissive: '#ffe2ae', emissiveIntensity: .25, transparent: true, opacity: .82 });
    k.add(box(1.25, .74, .1, .05), win, [0, .72, .55], [0, .55, 1.15], 'Fresnel lens');
    k.add(cyl(.07, .95).rotateY(PI / 2), new T.MeshBasicMaterial({ color: '#fff4d8', toneMapped: false }), [0, .72, .25], [0, .55, .55], 'Flash tube');
    const head = rr(1.36, .86, .1); head.holes.push(new T.Path(rr(1.16, .66, .06).getPoints(8)));
    k.add(bunch([new T.ExtrudeGeometry(head, { depth: .85, bevelSize: .02, bevelThickness: .02 }), M.body, 0, 0, -.35], [box(1.3, .8, .1), M.body, 0, 0, -.38]), null, [0, .72, 0], [0, .55, -.45]);
    k.add(cyl(.3, .22).rotateX(PI / 2), M.gold, [0, .2, 0], [0, .18, 0], 'Swivel');
    k.add(box(1.02, 1.2, .56, .1), M.body, [0, -.5, 0], [0, -.25, 0]);
    k.add(bunch([box(.7, .5, .04, .02), M.dark], [new T.PlaneGeometry(.6, .4), screen('#2c2618', '#7d5f2d', '#181208'), 0, 0, -.024, 0, PI]), null, [0, -.32, -.29], [0, -.25, -.8], 'Display');
    k.add(cyl(.17, .34).rotateX(PI / 2), M.gold, [-.22, -.55, .05], [-.95, -.2, .35], 'Capacitor');
    k.add(bunch([box(.6, .12, .5, .03), M.steel], [box(.44, .06, .42, .01), M.metal, 0, -.1, 0]), null, [0, -1.18, 0], [0, -.75, 0], 'Hot shoe foot');
    k.fire = q => { win.emissiveIntensity = .25 + q * 9 };
    return k;
  },
  cards() {
    const k = kit([.1, .42, 0]), s = new T.Shape(); s.moveTo(-.5, -.66); s.lineTo(.5, -.66); s.lineTo(.5, .42); s.lineTo(.27, .66); s.lineTo(-.5, .66);
    const geo = new T.ExtrudeGeometry(s, { depth: .08, bevelSize: .02, bevelThickness: .02 });
    ['#a3231c', GOLD, '#d9d3c8', '#3a4a5c'].forEach((c, i) => { const pins = []; for (let j = 0; j < 7; j++) pins.push([box(.08, .22, .02, .005), M.gold, -.38 + j * .12, .46, -.03]);
      k.add(bunch([geo, M.dark], [box(.84, .78, .02, .02), std(c, .45, .25), 0, -.16, .105], [box(.5, .06, .02, .01), M.dark, -.1, .02, .115], [box(.3, .06, .02, .01), M.dark, -.2, -.12, .115], ...pins), null, [-.36 + i * .24, -.05 + i * .06, i * .2 - .3], [-1.5 + i, (i % 2 ? .34 : -.34), i * .2 - .3], ['', 'Label', '', 'Contacts'][i], [0, 0, .24 - i * .16]) });
    return k;
  },
  strobe() {
    const k = kit([.12, -.75, 0]), face = std('#fff4de', .6, 0, { emissive: '#ffd9a0', emissiveIntensity: .8 });
    k.add(box(2.1, 2.1, .05, .02), face, [0, 0, 1.2], [0, 0, 1.2], 'Diffuser');
    k.add(new T.CylinderGeometry(1.5, .45, 1.2, 4, 1, true).rotateY(PI / 4).rotateX(PI / 2), std('#1a1817', .85, 0, { side: T.DoubleSide }), [0, 0, .58], [0, 0, .45], 'Softbox');
    k.add(cyl(.12, .3), new T.MeshBasicMaterial({ color: '#fff1d0' }), [0, 0, .1], [0, 0, .1], 'Flash tube');
    k.add(tube(.46, .3, .12), M.gold, [0, 0, 0], [0, 0, -.35], 'Mount');
    k.add(cyl(.42, 1.1), M.body, [0, 0, -.62], [0, 0, -.8]);
    k.add(cyl(.4, .06), M.steel, [0, 0, -1.2], [0, 0, -1.4], 'Controls');
    k.fire = q => { face.emissiveIntensity = .8 + q * 7 };
    return k;
  },
  drone() {
    const k = kit([.5, .55, 0]), rot = [];
    k.add(box(.72, .3, 1.35, .14), M.body, [0, 0, 0], [0, 0, 0]);
    k.add(box(.62, .16, .8, .08), M.pale, [0, .18, -.15], [0, .8, 0], 'Battery');
    k.add(bunch([box(.34, .3, .26, .08), M.dark], [tube(.11, .08, .06), M.gold, 0, 0, .14], [element(.08, .03), M.glass, 0, 0, .14]), null, [0, -.12, .74], [0, -.25, .75], 'Camera');
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { k.add(box(1.0, .1, .16, .04), M.body, [x * .72, .02, z * .55], [x * .35, 0, z * .2], '', [0, -x * z * .5, 0]);
      const r = bunch([box(1.15, .02, .1, .01), M.dark], [cyl(.07, .08).rotateX(PI / 2), M.gold]); rot.push(r); k.add(bunch([cyl(.12, .26).rotateX(PI / 2), M.steel]), null, [x * 1.12, .06, z * .8], [x * .6, 0, z * .35], x > 0 && z > 0 ? 'Motor' : ''); k.add(r, null, [x * 1.12, .25, z * .8], [x * .6, .5, z * .35], x < 0 && z > 0 ? 'Propeller' : '') }
    k.tick = (t, a) => rot.forEach((r, i) => { r.rotation.y = (i % 2 ? 1 : -1) * t * (9 - a * 7.5) + i });
    return k;
  },
  gimbal() {
    const k = kit([.05, .5, 0]);
    k.add(cyl(.17, 1.25).rotateX(PI / 2), M.soft, [0, -.95, 0], [0, -.55, 0], 'Grip');
    k.add(bunch([box(.4, .5, .36, .08), M.body], [new T.PlaneGeometry(.22, .22), screen('#26405f', '#c98545', '#3a1c10'), 0, .05, .185]), null, [0, -.12, 0], [0, -.2, 0], 'Controls');
    k.add(cyl(.22, .26).rotateX(PI / 2), M.gold, [0, .28, 0], [0, .05, 0], 'Pan motor');
    k.add(bunch([box(1.0, .13, .16, .04), M.body, .4, 0, 0], [box(.13, .9, .16, .04), M.body, .86, .42, 0]), null, [0, .45, 0], [.4, .2, 0]);
    k.add(cyl(.2, .26), M.gold, [.86, 1.25, 0], [.75, .45, 0], 'Roll motor');
    k.add(bunch([box(.95, .1, .5, .03), M.steel], [box(.8, .06, .4, .02), M.dark, 0, .08, 0]), null, [.22, .92, .1], [-.25, .75, .3], 'Plate');
    k.add(cyl(.2, .22).rotateY(PI / 2), M.gold, [-.32, 1.02, .1], [-.75, .6, .3], 'Tilt motor');
    return k;
  },
  tripod() {
    const k = kit([.12, .3, 0]);
    k.add(bunch([box(.62, .1, .5, .03), M.steel], [cyl(.05, .12).rotateX(PI / 2), M.gold, 0, .09, 0]), null, [0, 1.5, 0], [0, .75, 0], 'Quick release');
    k.add(new T.SphereGeometry(.2, 32, 24), M.metal, [0, 1.3, 0], [0, .5, 0], 'Ball head');
    k.add(cyl(.23, .28).rotateX(PI / 2), M.body, [0, 1.1, 0], [0, .25, 0]);
    k.add(cyl(.07, 1.1).rotateX(PI / 2), M.steel, [0, .5, 0], [0, 0, 0], 'Centre column');
    k.add(cyl(.27, .16).rotateX(PI / 2), M.gold, [0, .85, 0], [0, .08, 0]);
    for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .4, x = Math.sin(a), z = Math.cos(a), leg = new T.Group(), inn = bunch([cyl(.09, 1.15).rotateX(PI / 2), M.body, 0, -.55, 0], [cyl(.105, .12).rotateX(PI / 2), M.gold, 0, -1.12, 0], [cyl(.06, 1).rotateX(PI / 2), M.steel, 0, -1.6, 0], [new T.SphereGeometry(.08, 16, 12), M.soft, 0, -2.1, 0]); inn.rotation.x = -.42; leg.add(inn); leg.rotation.y = a; k.add(leg, null, [x * .2, .85, z * .2], [x * .75, -.3, z * .75], i ? '' : 'Legs', [0, a, 0]) }
    return k;
  },
  mic() {
    const k = kit([.15, -.5, .05]);
    k.add(new T.SphereGeometry(.42, 32, 24), M.cloth, [-.42, .85, 0], [0, .7, 0], 'Wind shield');
    k.add(cyl(.12, .14).rotateX(PI / 2), M.gold, [-.42, .5, 0], [0, .4, 0], 'Capsule');
    for (const x of [-.42, .52]) { k.add(box(.74, .74, .3, .14), M.body, [x, 0, 0], [x * .7, 0, .1]); k.add(bunch([box(.2, .56, .06, .03), M.steel]), null, [x, 0, -.2], [x * .7, 0, -.8], x < 0 ? 'Clip' : ''); k.add(cyl(.09, .04), new T.MeshBasicMaterial({ color: x < 0 ? '#ff5b3d' : '#7fe0a0' }), [x, .15, .15], [x * .7, 0, .5]) }
    k.add(bunch([box(1.75, .4, .62, .16), M.dark], [box(1.4, .02, .4, .01), M.gold, 0, .2, 0]), null, [.05, -.6, 0], [0, -.55, 0], 'Charging case');
    return k;
  },
  battery() {
    const k = kit([.2, -.6, 0]);
    [-.5, .5].forEach((x, i) => { k.add(box(.82, 1.35, .5, .08), M.body, [x, 0, 0], [x * 1.1, 0, 0]); k.add(box(.7, .9, .02, .01), i ? M.gold : M.pale, [x, -.1, .255], [x * 1.1, 0, .85], i ? 'Label' : ''); k.add(bunch(...[-.22, -.08, .08, .22].map(q => [box(.08, .04, .24, .01), M.gold, q, 0, 0])), null, [x, .68, 0], [x * 1.1, .55, 0], i ? '' : 'Contacts') });
    return k;
  },
  bag() {
    const k = kit([.1, -.55, 0]);
    k.add(box(1.7, 2.25, .7, .3), M.cloth, [0, 0, 0], [0, 0, 0], 'Main bay');
    k.add(box(1.4, 1.1, .32, .14), M.cloth, [0, -.45, .46], [0, 0, 1.0], 'Front pocket');
    k.add(box(1.5, .7, .84, .2), M.tan, [0, .86, .04], [0, .8, .2], 'Flap');
    for (const x of [-.45, .45]) { k.add(box(.14, .7, .05, .02), M.tan, [x, .1, .66], [0, .15, 1.6]); k.add(box(.2, .16, .08, .02), M.gold, [x, -.1, .68], [0, .1, 1.9], x > 0 ? 'Buckles' : ''); k.add(new T.TorusGeometry(.68, .08, 12, 40, PI).rotateZ(-PI / 2).rotateY(PI / 2), M.cloth, [x, .05, -.35], [0, 0, -.95], x < 0 ? 'Straps' : '') }
    k.add(new T.TorusGeometry(.26, .05, 12, 32, PI), M.tan, [0, 1.17, -.05], [0, 1.1, 0]);
    return k;
  },
  laptop() {
    const k = kit([.28, -.5, 0]), keys = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) keys.push([box(.15, .03, .13, .01), M.dark, -.96 + c * .175, 0, -.28 + r * .17]);
    k.add(box(2.4, .1, 1.6, .05), M.steel, [0, -.6, 0], [0, -.45, 0]);
    k.add(bunch(...keys), null, [0, -.54, -.12], [0, .15, .1], 'Keyboard');
    k.add(box(2.1, .06, .7, .02), M.gold, [0, -.6, .3], [0, -.85, .1], 'Battery');
    k.add(bunch([box(2.4, 1.55, .06, .04), M.steel], [new T.PlaneGeometry(2.26, 1.42), screen('#1d2c48', '#d18a4c', '#381b12'), 0, 0, .034]), null, [0, .16, -.95], [0, .35, -.45], 'Display', [-.22, 0, 0]);
    return k;
  },
  drive() {
    const k = kit([.4, -.6, .1]);
    k.add(box(1.15, 1.8, .14, .1), M.body, [0, 0, .15], [0, 0, 1.0], 'Shell');
    k.add(bunch([box(.8, 1.4, .06, .02), M.board], [box(.5, .36, .06, .02), M.dark, 0, .35, .05], [box(.5, .36, .06, .02), M.dark, 0, -.2, .05], [box(.4, .05, .07, .01), M.gold, 0, -.66, 0]), null, [0, 0, 0], [0, 0, 0], 'Memory');
    k.add(box(1.15, 1.8, .14, .1), M.body, [0, 0, -.15], [0, 0, -1.0]);
    const s = rr(1.32, 1.98, .2); s.holes.push(new T.Path(rr(1.12, 1.78, .12).getPoints(8))); k.add(new T.ExtrudeGeometry(s, { depth: .22, bevelSize: .03, bevelThickness: .03 }), M.gold, [0, 0, -.11], [0, 0, -.45], 'Bumper');
    return k;
  },
  monitor() {
    const k = kit([.1, -.5, 0]);
    k.add(new T.PlaneGeometry(2.1, 1.3), screen('#26405f', '#d18a4c', '#381b12'), [0, .1, .16], [0, 0, 1.2], 'Panel');
    const s = rr(2.4, 1.6, .1); s.holes.push(new T.Path(rr(2.1, 1.3, .02).getPoints(4))); k.add(new T.ExtrudeGeometry(s, { depth: .1, bevelSize: .03, bevelThickness: .03 }), M.dark, [0, .1, .06], [0, 0, .55], 'Bezel');
    k.add(box(2.44, 1.64, .22, .1), M.body, [0, .1, -.06], [0, 0, -.35]);
    k.add(box(.9, .9, .3, .06), M.pale, [0, .1, -.3], [0, 0, -1.25], 'Battery');
    k.add(bunch([new T.SphereGeometry(.14, 24, 16), M.metal], [cyl(.1, .4).rotateX(PI / 2), M.gold, 0, -.25, 0]), null, [0, -.86, 0], [0, -.5, 0], 'Arm');
    return k;
  },
  filter() {
    const k = kit([.2, -.9, 0]), nd = M.glass.clone(); nd.color.set('#3b3430'); nd.opacity = .72;
    k.add(grip(1.1, .16, 110), M.dark, [0, 0, .12], [0, 0, 1.1], 'Outer ring'); k.add(cyl(.94, .03), nd, [0, 0, .06], [0, 0, .5], 'Glass'); k.add(tube(1.02, .93, .1), M.gold, [0, 0, -.02], [0, 0, -.2]); k.add(cyl(.92, .03), M.amber, [0, 0, -.08], [0, 0, -.7], 'Second glass'); k.add(tube(1.0, .92, .12), M.body, [0, 0, -.14], [0, 0, -1.2], 'Thread');
    return k;
  },
  other() {
    const k = kit([.42, -.55, 0]);
    k.add(box(2.4, .62, 1.6, .14), M.body, [0, .32, 0], [0, .95, 0], 'Lid'); k.add(box(2.4, .7, 1.6, .14), M.body, [0, -.35, 0], [0, -.45, 0]); k.add(box(2.42, .05, 1.62, .02), M.gold, [0, 0, 0], [0, .05, 0], 'Seal'); k.add(box(2.1, .3, 1.3, .06), M.cloth, [0, -.1, 0], [0, .42, 0], 'Foam');
    for (const x of [-.7, .7]) k.add(box(.3, .42, .1, .03), M.steel, [x, 0, .84], [0, 0, .7], x > 0 ? 'Latches' : ''); k.add(new T.TorusGeometry(.3, .06, 12, 32, PI).rotateZ(PI), M.soft, [0, -.2, .84], [0, -.3, .7]);
    return k;
  }
};
export function build(item) {
  const k = (B[item.kind] || B.other)(item);
  /* how far the piece reaches, together and apart */
  const v = new T.Vector3(), s = new T.Vector3(), reach = q => { let r = 0; for (const p of k.parts) p.m.position.copy(p.home).addScaledVector(p.e, q); k.g.updateMatrixWorld(true); for (const p of k.parts) p.m.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere; v.copy(b.center).applyMatrix4(o.matrixWorld); r = Math.max(r, v.length() + b.radius * .86) }); return r };
  k.apart = reach(1); k.whole = reach(0); k.k = 0;
  { let h = .5; const q = new T.Euler(...k.pose), b = new T.Vector3(); for (const p of k.parts) { p.m.traverse(o => { if (o.isMesh) { b.copy(p.home).add(p.e).applyEuler(q); h = Math.max(h, Math.abs(b.y) + Math.min(.75, o.geometry.boundingSphere.radius * .6)) } }) } k.high = h }
  k.set = q => { if (q === k.k) return; k.k = q; for (const p of k.parts) p.m.position.copy(p.home).addScaledVector(p.e, q) };
  return k;
}
