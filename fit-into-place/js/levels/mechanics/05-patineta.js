// MECÁNICA 5 — PATINETA
//
// Se arma sobre la tabla (la raíz, dada vuelta hacia arriba): la lija y el logo; en cada punta, el
// taco elevador, la base del truck, el buje de goma y el eje (hanger) con sus dos ruedas y sus
// rodamientos. Cinemática: la patineta rueda, sube una pequeña rampa y baja.
//
// Marco U (derecho): la tabla a lo largo de X, ruedas girando alrededor de Z (centro en y = 0.6).

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, X, Y, Z, NY, NZ, deviceFinale, discSlab, tire, spin, T, stageProp, mat, shiftWork, uv, toLocal } from './mkit.js';

const TX = [-2.6, 2.6];
const WY = 0.6, WR = 0.58;
const DECK = [2.26, 2.72];
const DK = 0x1c1d24, EDGE = 0xd99a4a;

function deckPts(inset = 0) {
  const pts = [];
  const L = 4.0 - inset, W = 1.15 - inset;
  for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + (i / 14) * Math.PI; pts.push([L - W + Math.cos(t) * W, Math.sin(t) * W]); }
  for (let i = 0; i <= 14; i++) { const t = Math.PI / 2 + (i / 14) * Math.PI; pts.push([-L + W + Math.cos(t) * W, Math.sin(t) * W]); }
  return pts.map(([x, z]) => uv('y', [x, 0, z]));
}
function root() {
  return elecRoot((b) => {
    b.slab('y', deckPts(), DECK[0], DECK[1], EDGE, {
      bevel: 0.08,
      sockets: [
        ...TX.map((x, i) => ({ id: `r${i}`, at: [x, DECK[0], 0], face: 'bottom', ref: X, pattern: 'key2', s: 0.22 })),
        { id: 'grip', at: [-0.9, DECK[1], 0], face: 'top', ref: X, pattern: 'duo', s: 0.2 },
        { id: 'logo', at: [0.9, DECK[0], 0], face: 'bottom', ref: X, pattern: 'duo', s: 0.18 },
      ],
    });
  }, { name: 'Tabla', sym: 0 });
}
const grip = part([-0.9, DECK[1], 0], Y, 'duo', 0.2, DK, (b) => {
  b.prism('y', deckPts(0.06), DECK[1], DECK[1] + 0.05, DK, 0.02);
}, 'Lija', { sym: 180 });
const logo = part([0.9, DECK[0], 0], NY, 'duo', 0.18, MEC.red, (b) => {
  b.prism('y', [[-1.0, 0.55], [1.0, 0.55], [1.0, -0.55], [-1.0, -0.55]].map(([x, z]) => [x + 0.9, z]), DECK[0] - 0.05, DECK[0] - 0.01, MEC.red, 0.02);
  b.prism('y', [[-0.6, 0], [0, 0.45], [0.6, 0], [0, -0.45]].map(([x, z]) => [x + 0.9, z]), DECK[0] - 0.07, DECK[0] - 0.05, MEC.yellow, 0.01);
}, 'Logo', { sym: 180 });

const riser = (x) => part([x, DECK[0], 0], NY, 'key2', 0.22, MEC.dark, (b) => {
  box3(b, [x - 0.55, x + 0.55], [DECK[0] - 0.46, DECK[0]], [-0.65, 0.65], MEC.dark, { r: 0.1, sockets: [{ id: 'base', face: '-y', at: [x, DECK[0] - 0.46, 0], pattern: 'quad', s: 0.2 }] });
}, 'Taco elevador');
const plate = (x) => part([x, 1.8, 0], NY, 'quad', 0.2, MEC.steel, (b) => {
  box3(b, [x - 0.6, x + 0.6], [1.34, 1.78], [-0.7, 0.7], MEC.steel, { r: 0.12, sockets: [{ id: 'bush', face: '-y', at: [x, 1.34, 0], pattern: 'tri', s: 0.18 }] });
}, 'Base del truck', { sym: 180 });
const bushing = (x) => part([x, 1.34, 0], NY, 'tri', 0.18, MEC.yellow, (b) => {
  discSlab(b, 'y', [x, 0, 0], 0.34, 0.88, 1.32, MEC.yellow, [{ id: 'hanger', at: [x, 0.88, 0], face: 'bottom', pattern: 'duo', s: 0.18 }]);
}, 'Buje de goma', { sym: 120 });
const hanger = (x) => part([x, 0.88, 0], NY, 'duo', 0.18, MEC.steel, (b) => {
  b.prism('z', [[x - 0.5, WY - 0.24], [x + 0.5, WY - 0.24], [x + 0.32, 0.86], [x - 0.32, 0.86]], -0.55, 0.55, MEC.steel, 0.08);
  box3(b, [x - 0.26, x + 0.26], [WY - 0.26, WY + 0.26], [-1.0, 1.0], MEC.steelD, {
    r: 0.1,
    sockets: [
      { id: 'wR', face: '+z', at: [x, WY, 1.0], pattern: 'tri', s: 0.15 },
      { id: 'wL', face: '-z', at: [x, WY, -1.0], pattern: 'tri', s: 0.15 },
    ],
  });
}, 'Eje (hanger)', { sym: 180 });
const wheel = (x, s) => part([x, WY, s], s > 0 ? Z : NZ, 'tri', 0.15, MEC.red, (b) => {
  const z0 = s > 0 ? 1.0 : -1.5, z1 = s > 0 ? 1.5 : -1.0;
  const sock = [{ id: 'bear', at: [x, WY, s > 0 ? 1.5 : -1.5], face: s > 0 ? 'top' : 'bottom', pattern: 'hex', s: 0.12 }];
  discSlab(b, 'z', [x, WY, 0], 0.3, z0, z1, MEC.white, sock);
  tire(b, 'z', [x, WY, (z0 + z1) / 2], 0.28, WR, 0.25, MEC.red, { seg: 32 });
}, 'Rueda', { sym: 0 });
const bearing = (x, s) => part([x, WY, s * 1.5], s > 0 ? Z : NZ, 'hex', 0.12, MEC.steel, (b) => {
  // arandela del rodamiento y, encima, la tuerca del eje (hexagonal, con el alto para que la llave la abrace)
  const z = (d) => s * (1.5 + d);
  b.lathe('z', [[0, Math.min(z(0), z(0.06))], [0.24, Math.min(z(0), z(0.06))], [0.24, Math.max(z(0), z(0.06))], [0, Math.max(z(0), z(0.06))]], MEC.steel, { seg: 20, center: [x, WY, 0] });
  cyl(b, 'z', 0.16, Math.min(z(0.05), z(0.19)), Math.max(z(0.05), z(0.19)), MEC.steelD, [x, WY, 0], 6, 0.02);
}, 'Rodamiento', { sym: 60 });

// ----------------------------------------------------------------- cinemática: sube y baja la rampa
const RAMP = { x0: -1.6, x1: 1.6, h: 0.75 };
const ground = (x) => {
  if (x < RAMP.x0 - 1.6 || x > RAMP.x1 + 1.6) return 0;
  if (x < RAMP.x0) { const k = (x - (RAMP.x0 - 1.6)) / 1.6; return RAMP.h * k * k * (3 - 2 * k); }
  if (x <= RAMP.x1) return RAMP.h;
  const k = (x - RAMP.x1) / 1.6; return RAMP.h * (1 - k * k * (3 - 2 * k));
};
const WHEELS = [];
TX.forEach((x, i) => WHEELS.push([`w${i}R`, x], [`w${i}L`, x]));
function rampMesh() {
  const shape = new THREE.Shape();
  const xs = [];
  for (let x = RAMP.x0 - 1.6; x <= RAMP.x1 + 1.6 + 1e-6; x += 0.2) xs.push(x);
  shape.moveTo(xs[0], 0);
  for (const x of xs) shape.lineTo(x, ground(x) - 0.02);
  shape.lineTo(xs[xs.length - 1], 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 3.6, bevelEnabled: false });
  geo.translate(0, 0, -1.8);
  return new THREE.Mesh(geo, mat(0xc9a06a));
}
const finale = deviceFinale({
  demo: 6.5,
  look: [0, 1.4, 0],
  spin: 6,
  orbit: 4,
  show(L, tl, { u, done }) {
    if (done) { L._shift = null; WHEELS.forEach(([id, x]) => spin(L, 'A', [id], [x, WY, 0], Z, 0)); const g = stageProp(L, 'ramp', (gg) => gg.add(rampMesh())); g.visible = false; return; }
    // recorrido: de x = -6 a x = 6 (centro de la tabla), pasando por la rampa
    const k = u < 0 ? 0 : Math.min(1, u / 6.0);
    const s = -6.5 + 13 * k;
    const yb = ground(s + TX[0]), yf = ground(s + TX[1]);
    const ang = Math.atan2(yf - yb, TX[1] - TX[0]);
    const M = T(s, (yb + yf) / 2, 0).multiply(new THREE.Matrix4().makeRotationZ(ang));
    shiftWork(L, M);
    const g = stageProp(L, 'ramp', (gg) => gg.add(rampMesh()));
    g.visible = u > -0.4;
    const deg = (-(s + 6.5) / WR) * (180 / Math.PI);
    WHEELS.forEach(([id, x]) => spin(L, 'A', [id], [x, WY, 0], Z, deg));
    const a = L.game.audio;
    if (a?.ok && u > 0 && u < 6 && u - (tl.h || 0) > 0.12) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.14, 'lowpass', 320, 0.8, 0.05 * (a.volume ?? 1), 0.12); }
  },
});

const steps = [
  { id: 'grip', name: 'Lija', make: grip, host: { part: 'root', socket: 'grip' } },
  { id: 'logo', name: 'Logo', make: logo, host: { part: 'root', socket: 'logo' } },
];
TX.forEach((x, i) => {
  steps.push(
    { id: `r${i}`, name: 'Taco elevador', make: riser(x), host: { part: 'root', socket: `r${i}` } },
    { id: `b${i}`, name: 'Base del truck', make: plate(x), host: { part: `r${i}`, socket: 'base' } },
    { id: `u${i}`, name: 'Buje de goma', make: bushing(x), host: { part: `b${i}`, socket: 'bush' } },
    { id: `h${i}`, name: 'Eje (hanger)', make: hanger(x), host: { part: `u${i}`, socket: 'hanger' } },
    { id: `w${i}R`, name: 'Rueda', make: wheel(x, 1), host: { part: `h${i}`, socket: 'wR' } },
    { id: `w${i}L`, name: 'Rueda', make: wheel(x, -1), host: { part: `h${i}`, socket: 'wL' } },
    { id: `k${i}R`, name: 'Rodamiento', make: bearing(x, 1), host: { part: `w${i}R`, socket: 'bear' } },
    { id: `k${i}L`, name: 'Rodamiento', make: bearing(x, -1), host: { part: `w${i}L`, socket: 'bear' } },
  );
});

export const PATINETA = {
  id: 'mec-patineta',
  workshop: 'mecanica',
  order: 5,
  name: 'Patineta',
  subtitle: 'Tabla con lija, tacos, trucks con buje de goma, ejes, ruedas y rodamientos.',
  doneTitle: '¡PATINETA TERMINADA!',
  assemblies: [{ id: 'A', tag: 'A', name: 'Patineta', root, zoom: 1.5, steps }],
  // cada base de truck va con cuatro tornillos Allen a la tabla (por las esquinas, lejos del buje)
  allenAt: Object.fromEntries(TX.map((x, i) => [`b${i}`, toLocal([x, 1.8, 0], NY).xy([[x - 0.38, 1.34, -0.45, 0.08], [x + 0.38, 1.34, -0.45, 0.08], [x - 0.38, 1.34, 0.45, 0.08], [x + 0.38, 1.34, 0.45, 0.08]])])),
  // la tuerca del eje aprieta cada rodamiento
  toolOpts: Object.fromEntries(TX.flatMap((x, i) => ['R', 'L'].map((sd) => [`k${i}${sd}`, { wrench: { r: 0.16, h: 0.12 } }]))),
  finale,
  exploreMotor: 0,
  shots: { center: [0, 1.3, 0] },
  thumb: { yaw: 30, pitch: 18 },
};
void Y;
