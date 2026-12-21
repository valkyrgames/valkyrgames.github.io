// ELECTRODOMÉSTICOS 6 — ASPIRADORA
//
// Una aspiradora de arrastre amarilla. En el chasis: el motor, su filtro, el cartucho HEPA y el
// depósito transparente (entra de frente sobre el cartucho). La carcasa baja sobre el motor; atrás
// la rejilla de salida, arriba el encendido, el botón del cable, la perilla de potencia y la manija.
// Ruedas grandes a los costados y una rueda loca adelante. Después la manguera, el puño, el tubo y
// la boquilla con su cepillo y sus dos rueditas, todo encadenado por el eje de cada tramo.
// Lo nuevo: una cadena larga de piezas inclinadas (manguera → puño → tubo → boquilla).
//
// Marco U (se arma apoyada, B = U): el piso en y = 0, la boquilla hacia +z.
//   chasis y 0.4..0.9, z -2.4..1.8 · motor eje z centrado en y 1.95 · depósito hasta z 2.1
//   ruedas r 1.1 en z -1.6 · boquilla en el piso alrededor de z 10

import * as THREE from 'three';
import { frameMatrix } from '../../parts.js';
import { ELEC, elecRoot, part, cablePart, box3, cyl, disc, X, Y, Z, NX, NY, NZ, deviceFinale, lights, move, notes } from '../electronics/kit.js';

const YEL = 0xffc93a, YELD = 0xe7a80f, DARK = 0x3a3f4f, GREY = 0x8a93a6;
const MY = 1.95;
const v = (a) => new THREE.Vector3(...a);
const nz = (a) => v(a).normalize().toArray();
const add = (p, d, k = 1) => v(p).addScaledVector(v(d), k).toArray();
const latheAlong = (b, p, d, profile, color, seg = 28) => b.latheIn(profile, frameMatrix(p, d, Math.abs(d[0]) > 0.9 ? Y : X), color, seg);
const HOSE_END = [0, 4.4, 5.0], DH = nz([0, 0.25, 1]);
const B1 = add(HOSE_END, DH, 0.5), B2 = add(B1, DH, 1.2);
const DT = nz([0, -0.8, 0.6]);
const LT = (B2[1] - 1.0) / 0.8;
const P1 = add(B2, DT, LT);
const NOZ = { z0: P1[2] - 0.25, z1: P1[2] + 0.65, y0: 0.25, y1: 0.74 };

function chassis() {
  return elecRoot((b) => {
    box3(b, [-1.3, 1.3], [0.4, 0.9], [-2.4, 1.8], DARK, {
      r: 0.25,
      sockets: [
        { id: 'motor', face: '+y', at: [0, 0.9, -1.2], pattern: 'quad', s: 0.4 },
        { id: 'cover', face: '+y', at: [0, 0.9, -2.15], pattern: 'mono', s: 0.25 },
        { id: 'caster', face: '-y', at: [0, 0.4, 1.3], pattern: 'quad', s: 0.25 },
      ],
    });
    box3(b, [1.3, 1.8], [0.4, 1.35], [-2.2, -1.0], DARK, { r: 0.12, sockets: [{ id: 'wR', face: '+x', at: [1.8, 1.1, -1.6], pattern: 'mono', s: 0.2 }] });
    box3(b, [-1.8, -1.3], [0.4, 1.35], [-2.2, -1.0], DARK, { r: 0.12, sockets: [{ id: 'wL', face: '-x', at: [-1.8, 1.1, -1.6], pattern: 'mono', s: 0.2 }] });
    b.boss('cord', [0.75, 0.65, -2.4], NZ, X, 'mono', 0.18, DARK, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás
  }, { name: 'Chasis', sym: 0 });
}

const motor = part([0, 0.9, -1.2], Y, 'quad', 0.4, ELEC.steel, (b) => {
  box3(b, [-0.5, 0.5], [0.9, 1.15], [-1.6, -0.8], ELEC.steel, { r: 0.05, axis: 'y' });
  b.slab('z', disc(0.85, 0, MY, 36), -1.85, -0.6, ELEC.steel, { bevel: 0.08, sockets: [{ id: 'filter', at: [0, MY, -0.6], face: 'top', ref: X, pattern: 'key2', s: 0.4 }] });
  for (let i = 0; i < 4; i++) b.tube('z', 0.84, 0.9, -1.7 + i * 0.28, -1.6 + i * 0.28, ELEC.copper, { center: [0, MY, 0], seg: 36 });
}, 'Motor');

const filter = part([0, MY, -0.6], Z, 'key2', 0.4, ELEC.white, (b) => {
  b.slab('z', disc(1.0, 0, MY, 40), -0.6, -0.1, 0xeaf2ff, { bevel: 0.06, sockets: [{ id: 'cart', at: [0, MY, -0.1], face: 'top', ref: X, pattern: 'tri', s: 0.35 }] });
}, 'Filtro del motor', { sym: 0 });

const cartridge = part([0, MY, -0.1], Z, 'tri', 0.35, ELEC.white, (b) => {
  b.slab('z', disc(0.5, 0, MY, 28), -0.1, 1.2, ELEC.white, { bevel: 0.04, sockets: [{ id: 'bin', at: [0, MY, 1.2], face: 'top', ref: X, pattern: 'quad', s: 0.3 }] });
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; box3(b, [Math.cos(t) * 0.5 - 0.04, Math.cos(t) * 0.5 + 0.04], [MY + Math.sin(t) * 0.5 - 0.04, MY + Math.sin(t) * 0.5 + 0.04], [0.0, 1.1], 0xd8dee9, { r: 0.02, bevel: 0.01, axis: 'z' }); }
}, 'Filtro HEPA', { sym: 120 });

const bin = part([0, MY, 1.2], Z, 'quad', 0.3, 'glass', (b) => {
  cyl(b, 'z', 0.25, 1.2, 1.62, GREY, [0, MY, 0], 16);
  b.slab('z', disc(0.55, 0, MY, 28), 1.6, 2.1, GREY, { bevel: 0.05, sockets: [{ id: 'hose', at: [0, MY, 2.1], face: 'top', ref: X, pattern: 'key3', s: 0.4 }] });
  b.lathe('z', [[0.88, -0.06], [1.0, -0.06], [1.0, 1.4], [0.6, 1.9], [0.5, 1.9], [0.88, 1.36], [0.88, -0.06]], 'glass', { seg: 48, center: [0, MY, 0] });
  b.tube('z', 0.98, 1.05, -0.08, 0.12, YELD, { center: [0, MY, 0], seg: 48 });
}, 'Depósito');

const cover = part([0, 0.9, -2.15], Y, 'mono', 0.25, YEL, (b) => {
  box3(b, [-1.3, 1.3], [0.9, 2.9], [-2.4, -1.9], YEL, { r: 0.2, sockets: [{ id: 'grille', face: '-z', at: [0, MY, -2.4], pattern: 'mono', s: 0.3 }] });
  for (const sx of [-1, 1]) box3(b, sx < 0 ? [-1.3, -0.95] : [0.95, 1.3], [0.9, 3.07], [-1.92, -0.65], YEL, { r: 0.12, axis: 'x' });
  box3(b, [-1.3, 1.3], [3.05, 3.45], [-2.4, -0.4], YEL, {
    r: 0.3,
    sockets: [
      { id: 'pwr', face: '+y', at: [0.6, 3.45, -1.6], pattern: 'duo', s: 0.22 },
      { id: 'cable', face: '+y', at: [-0.6, 3.45, -1.6], pattern: 'duo', s: 0.22 },
      { id: 'knob', face: '+y', at: [0, 3.45, -2.05], pattern: 'hex', s: 0.25 },
      { id: 'handle', face: '+y', at: [0, 3.45, -0.8], pattern: 'mono', s: 0.25 },
    ],
  });
}, 'Carcasa');

const grille = part([0, MY, -2.4], NZ, 'mono', 0.3, DARK, (b) => {
  box3(b, [-0.95, 0.95], [1.15, 2.75], [-2.56, -2.4], DARK, { r: 0.12, axis: 'z' });
  for (let i = 0; i < 6; i++) box3(b, [-0.8, 0.8], [1.3 + i * 0.25, 1.38 + i * 0.25], [-2.6, -2.56], GREY, { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Rejilla de salida');

const btn = (x, id, c, name) => part([x, 3.45, -1.6], Y, 'duo', 0.22, c, (b) => {
  b.lathe('y', [[0, 3.45], [0.3, 3.45], [0.3, 3.60], [0.24, 3.66], [0, 3.67]], c, { seg: 24, center: [x, 0, -1.6] });
}, name, { sym: 180 });
const knob = part([0, 3.45, -2.05], Y, 'hex', 0.25, DARK, (b) => {
  b.lathe('y', [[0, 3.45], [0.32, 3.45], [0.34, 3.50], [0.32, 3.70], [0, 3.72]], DARK, { seg: 24, center: [0, 0, -2.05] });
  box3(b, [-0.04, 0.04], [3.70, 3.73], [-2.3, -2.1], YEL, { r: 0.01, bevel: 0.005, axis: 'y' });
}, 'Perilla de potencia', { sym: 0 });
const handle = part([0, 3.45, -0.8], Y, 'mono', 0.25, DARK, (b) => {
  cyl(b, 'y', 0.25, 3.45, 3.65, DARK, [0, 0, -0.8], 16);
  b.pipe([[0, 3.60, -0.8], [0, 4.05, -0.4], [0, 4.15, 0.6], [0, 3.70, 1.45]], 0.14, DARK, { seg: 40, radial: 10 });
}, 'Manija');

const wheel = (sx) => part([sx * 1.8, 1.1, -1.6], sx > 0 ? X : NX, 'mono', 0.2, DARK, (b) => {
  const xs = sx > 0 ? [1.82, 2.3] : [-2.3, -1.82];
  cyl(b, 'x', 1.1, xs[0], xs[1], DARK, [0, 1.1, -1.6], 36);
  cyl(b, 'x', 0.45, sx > 0 ? 2.3 : -2.36, sx > 0 ? 2.36 : -2.3, YEL, [0, 1.1, -1.6], 24);
  // tuerca del eje (la ajusta la llave)
  b.prism('x', Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [1.6 - Math.cos(a) * 0.2, 1.1 + Math.sin(a) * 0.2]; }), sx > 0 ? 2.35 : -2.5, sx > 0 ? 2.5 : -2.35, ELEC.steel, 0.02);
}, sx > 0 ? 'Rueda derecha' : 'Rueda izquierda', { ref: Y });
const caster = part([0, 0.4, 1.3], NY, 'quad', 0.25, DARK, (b) => {
  b.lathe('y', Array.from({ length: 9 }, (_, i) => { const t = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.cos(t) * 0.2, 0.2 + Math.sin(t) * 0.2]; }), DARK, { seg: 16, center: [0, 0, 1.3] });
}, 'Rueda delantera', { sym: 90 });

const hose = part([0, MY, 2.1], Z, 'key3', 0.4, DARK, (b) => {
  const pts = [[0, MY, 2.1], [0, MY, 2.8], [0, 2.6, 3.6], [0, 3.8, 4.4], HOSE_END];
  b.pipe(pts, 0.28, DARK, { seg: 60, radial: 14 });
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => v(p)));
  for (let i = 1; i < 10; i++) { const P = curve.getPointAt(i / 10), T = curve.getTangentAt(i / 10); b.latheIn([[0.27, -0.04], [0.33, -0.04], [0.33, 0.04], [0.27, 0.04]], frameMatrix(P, T, X), GREY, 20); }
  latheAlong(b, HOSE_END, DH, [[0, 0], [0.34, 0], [0.34, 0.2], [0, 0.2]], GREY, 20);
  b.boss('grip', B1, DH, X, 'duo', 0.3, GREY, { embed: 0.3 });
}, 'Manguera');

const grip = part(B1, DH, 'duo', 0.3, YEL, (b) => {
  latheAlong(b, B1, DH, [[0, 0], [0.3, 0], [0.32, 0.1], [0.32, 0.85], [0.28, 0.9], [0, 0.9]], YEL, 24);
  box3(b, [-0.1, 0.1], [B1[1] - 0.45, B1[1] - 0.25], [B1[2] + 0.25, B1[2] + 0.7], DARK, { r: 0.06, axis: 'x' });
  b.boss('tube', B2, DT, X, 'tri', 0.25, YELD, { embed: 0.35 });
}, 'Puño', { sym: 0 });

const tube = part(B2, DT, 'tri', 0.25, ELEC.steel, (b) => {
  latheAlong(b, B2, DT, [[0, 0], [0.18, 0], [0.18, LT - 0.12], [0, LT - 0.12]], ELEC.steel, 20);
  b.boss('noz', P1, DT, X, 'quad', 0.25, ELEC.steel, { embed: 0.25 });
}, 'Tubo');

const nozzle = part(P1, DT, 'quad', 0.25, DARK, (b) => {
  latheAlong(b, P1, DT, [[0, 0], [0.24, 0], [0.24, 0.5], [0, 0.5]], DARK, 20);
  box3(b, [-1.4, 1.4], [NOZ.y0, NOZ.y1], [NOZ.z0, NOZ.z1], DARK, {
    r: 0.18,
    sockets: [
      { id: 'brush', face: '-y', at: [0, NOZ.y0, P1[2] + 0.3], pattern: 'duo', s: 0.2 },
      { id: 'nwL', face: '-y', at: [-1.15, NOZ.y0, NOZ.z0 + 0.2], pattern: 'mono', s: 0.15 },
      { id: 'nwR', face: '-y', at: [1.15, NOZ.y0, NOZ.z0 + 0.2], pattern: 'mono', s: 0.15 },
    ],
  });
  box3(b, [-1.38, 1.38], [NOZ.y1 - 0.05, NOZ.y1 + 0.02], [NOZ.z1 - 0.12, NOZ.z1], YEL, { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Boquilla');

const brush = part([0, NOZ.y0, P1[2] + 0.3], NY, 'duo', 0.2, 0x6f7a90, (b) => {
  box3(b, [-1.3, 1.3], [0.02, NOZ.y0], [P1[2] + 0.12, P1[2] + 0.48], 0x6f7a90, { r: 0.04, bevel: 0.02, axis: 'y' });
  for (let i = 0; i < 12; i++) box3(b, [-1.25 + i * 0.22, -1.15 + i * 0.22], [0, 0.04], [P1[2] + 0.14, P1[2] + 0.46], DARK, { r: 0.01, bevel: 0.005, axis: 'y' });
}, 'Cepillo', { sym: 180 });
const nWheel = (sx) => part([sx * 1.15, NOZ.y0, NOZ.z0 + 0.2], NY, 'mono', 0.15, DARK, (b) => {
  box3(b, [sx * 1.15 - 0.1, sx * 1.15 + 0.1], [0.2, NOZ.y0], [NOZ.z0 + 0.08, NOZ.z0 + 0.32], GREY, { r: 0.03, bevel: 0.01, axis: 'y' });
  cyl(b, 'x', 0.11, sx * 1.15 - 0.08, sx * 1.15 + 0.08, DARK, [0, 0.11, NOZ.z0 + 0.2], 14);
}, sx > 0 ? 'Ruedita derecha' : 'Ruedita izquierda');

// ----------------------------------------------------------------- cable de alimentación (sale por atrás del chasis)
const CR = 0.06;
const cord = cablePart([0.75, 0.65, -2.4], NZ, 'mono', 0.18, DARK, [
  [0.75, 0.65, -2.62], [0.75, 0.5, -2.95], [0.85, CR, -3.4], [1.5, CR, -3.9], [2.6, CR, -4.05], [3.3, 0.15, -4.05],
], (b) => {
  b.lathe('z', [[0, -2.66], [0.1, -2.66], [0.15, -2.56], [0.2, -2.48], [0.2, -2.4], [0, -2.4]], DARK, { seg: 20, center: [0.75, 0.65, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: DARK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- cinemática: aspira el confeti
const CONF = [];
for (let i = 0; i < 16; i++) CONF.push({ x: ((i * 37) % 23) / 23 * 3.4 - 1.7, z: P1[2] + 1.2 + ((i * 53) % 29) / 29 * 2.4, c: [0xff4f6b, 0x2f9bff, 0x27c46e, 0xffc93a, 0x8b4dff][i % 5], d: 0.3 + (i % 7) * 0.22 });
function confetti(L) {
  let g = L.props?.conf;
  if (!g) {
    g = new THREE.Group();
    for (const c of CONF) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 0.16), new THREE.MeshStandardMaterial({ color: c.c, roughness: 0.6 })); m.matrixAutoUpdate = false; g.add(m); }
    L.prop('conf', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 6.8,
  look: [0, 1.4, 4.6],
  spin: 60,
  orbit: 2,
  camMargin: 0.72,
  camElev: 24,
  show(L, tl, { u, done }) {
    const g = confetti(L);
    const swirl = lights(L, 'as-bin', [0, 1, 2, 3, 4, 5].map((i) => ({ at: [0, MY, 0.4 + i * 0.22], color: CONF[i].c, size: 0.6, i })));
    if (done) { move(L, 'A', 'pwr', [0, 0, 0], Y, 0, 0); swirl(0); g.visible = false; return; }
    move(L, 'A', 'pwr', [0, 0, 0], Y, 0, u >= 0 && u < 0.25 ? -0.1 : 0);
    const on = u >= 0.2;
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.visible = true;
    const mouth = [0, 0.1, P1[2] + 0.3];
    let inBin = 0;
    g.children.forEach((m, i) => {
      const c = CONF[i];
      const t0 = 0.6 + c.d * 1.4 + (c.z - P1[2]) * 0.35;
      const k = on ? Math.max(0, Math.min(1, (u - t0) / 0.5)) : 0;
      if (k >= 1) inBin++;
      const x = c.x + (mouth[0] - c.x) * k * k, z = c.z + (mouth[2] - c.z) * k * k;
      const y = 0.02 + Math.sin(k * Math.PI) * 0.25;
      m.visible = k < 1;
      m.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(x, y, z)).multiply(new THREE.Matrix4().makeRotationY(i + k * 8).multiply(new THREE.Matrix4().makeRotationX(k * 3)));
      m.matrixWorldNeedsUpdate = true;
    });
    // el confeti aspirado gira dentro del depósito
    const sp = L.props['as-bin'].children;
    swirl((i) => (i < inBin ? 0.9 : 0));
    sp.forEach((s, i) => { const t = u * 6 + i; s.position.copy(v([Math.cos(t) * 0.7, MY + Math.sin(t) * 0.7, 0.3 + i * 0.18]).applyMatrix4(root.matrixWorld)); });
    const a = L.game.audio;
    if (u < 0) { tl.h = 0; tl.k = false; }
    if (u >= 0 && !tl.k) { tl.k = true; L.game.audio.detent?.(); }
    if (on && a?.ok && u - (tl.h || 0) > 0.14) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.18, 'bandpass', 1400, 0.6, 0.05 * (a.volume ?? 1), 0.16); }
  },
});

export const ASPIRADORA = {
  id: 'apl-aspiradora',
  workshop: 'electrodomesticos',
  order: 6,
  name: 'Aspiradora',
  subtitle: 'Motor, filtros y depósito en el chasis; manguera, puño, tubo y boquilla encadenados.',
  doneTitle: '¡ASPIRADORA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Aspiradora', root: chassis, zoom: 1.7,
      steps: [
        { id: 'motor', name: 'Motor', make: motor, host: { part: 'root', socket: 'motor' } },
        { id: 'filter', name: 'Filtro del motor', make: filter, host: { part: 'motor', socket: 'filter' } },
        { id: 'cart', name: 'Filtro HEPA', make: cartridge, host: { part: 'filter', socket: 'cart' } },
        { id: 'bin', name: 'Depósito', make: bin, host: { part: 'cart', socket: 'bin' } },
        { id: 'cover', name: 'Carcasa', make: cover, host: { part: 'root', socket: 'cover' } },
        { id: 'grille', name: 'Rejilla de salida', make: grille, host: { part: 'cover', socket: 'grille' } },
        { id: 'pwr', name: 'Botón de encendido', make: btn(0.6, 'pwr', 0xff4f6b, 'Botón de encendido'), host: { part: 'cover', socket: 'pwr' } },
        { id: 'cable', name: 'Botón del cable', make: btn(-0.6, 'cable', DARK, 'Botón del cable'), host: { part: 'cover', socket: 'cable' } },
        { id: 'knob', name: 'Perilla de potencia', make: knob, host: { part: 'cover', socket: 'knob' } },
        { id: 'handle', name: 'Manija', make: handle, host: { part: 'cover', socket: 'handle' } },
        { id: 'wL', name: 'Rueda izquierda', make: wheel(-1), host: { part: 'root', socket: 'wL' } },
        { id: 'wR', name: 'Rueda derecha', make: wheel(1), host: { part: 'root', socket: 'wR' } },
        { id: 'caster', name: 'Rueda delantera', make: caster, host: { part: 'root', socket: 'caster' } },
        { id: 'hose', name: 'Manguera', make: hose, host: { part: 'bin', socket: 'hose' } },
        { id: 'grip', name: 'Puño', make: grip, host: { part: 'hose', socket: 'grip' } },
        { id: 'tube', name: 'Tubo', make: tube, host: { part: 'grip', socket: 'tube' } },
        { id: 'nozzle', name: 'Boquilla', make: nozzle, host: { part: 'tube', socket: 'noz' } },
        { id: 'brush', name: 'Cepillo', make: brush, host: { part: 'nozzle', socket: 'brush' } },
        { id: 'nwL', name: 'Ruedita izquierda', make: nWheel(-1), host: { part: 'nozzle', socket: 'nwL' } },
        { id: 'nwR', name: 'Ruedita derecha', make: nWheel(1), host: { part: 'nozzle', socket: 'nwR' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'cover' }],
  // la carcasa, arriba en dos esquinas (sobre sus paredes); la rejilla, en dos esquinas fuera de las lamas
  screwAt: { cover: [[-1.0, 0, 0.1], [1.0, -1.5, 0.1]], grille: [[-0.87, 0.73, 0.06], [0.87, -0.73, 0.06]] },
  toolOpts: {
    wL: { wrench: { r: 0.2, h: 0.62 } }, wR: { wrench: { r: 0.2, h: 0.62 } },
    cord: { cable: { yaw: [150, 215], el: 40 } },
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0, 1.6, 3.5] },
  thumb: { yaw: 62, pitch: 18 },
};
