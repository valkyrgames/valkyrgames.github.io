// MECÁNICA 6 — BICICLETA
//
// Se arma sobre el cuadro azul (la raíz). Las ruedas suben a sus punteras desde abajo; la horquilla
// entra por el tubo de dirección. Transmisión: plato, cadena, piñón, bielas y pedales. Después el
// asiento, la potencia con el manubrio, los puños, las manetas, el timbre, el faro, los frenos, el
// portabotella y la pata. Cinemática: los pedales giran, la cadena corre y la bicicleta avanza.
//
// Marco U (derecho): la bici de perfil en el plano XY, ruedas girando alrededor de Z; lado de la
// transmisión a +z.

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, X, Y, Z, NX, NY, NZ, deviceFinale, discSlab, tire, spin, T, stageProp, mat, shiftWork, poseParts, toLocal } from './mkit.js';

const FR = MEC.blue, FRD = MEC.blueD;
const RA = [-3.2, 1.6], FA = [3.5, 1.6], BB = [-0.5, 1.45];
const WR = 1.6;
const ST = [-1.0, 4.12], HX = 2.7, HT = [3.7, 5.0];
const CZ = 0.72; // plano de la cadena
const RING = 0.7, COG = 0.4;
const PR = 0.9; // largo de las bielas
const pcos = (a) => Math.cos((a * Math.PI) / 180), psin = (a) => Math.sin((a * Math.PI) / 180);
const CRANK0 = -90;
const PED = [BB[0] + PR * pcos(CRANK0), BB[1] + PR * psin(CRANK0)];
const PEDL = [BB[0] - PR * pcos(CRANK0), BB[1] - PR * psin(CRANK0)];

// ----------------------------------------------------------------- recorrido de la cadena
function hull2(a, ra, b, rb, n = 64) {
  const pts = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push([a[0] + Math.cos(t) * ra, a[1] + Math.sin(t) * ra], [b[0] + Math.cos(t) * rb, b[1] + Math.sin(t) * rb]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const CHAIN = hull2(BB, RING + 0.1, RA, COG + 0.1);
const CHAIN_LEN = CHAIN.reduce((s, p, i) => s + Math.hypot(...[0, 1].map((k) => CHAIN[(i + 1) % CHAIN.length][k] - p[k])), 0);
function chainAt(d) {
  d = ((d % CHAIN_LEN) + CHAIN_LEN) % CHAIN_LEN;
  for (let i = 0; i < CHAIN.length; i++) {
    const p = CHAIN[i], q = CHAIN[(i + 1) % CHAIN.length];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d <= l) { const k = d / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, Math.atan2(q[1] - p[1], q[0] - p[0])]; }
    d -= l;
  }
  return [...CHAIN[0], 0];
}
// punto del tramo de arriba en x = -1.9 (para la pinza del cubrecadena)
const TOPY = (() => {
  let best = -1;
  CHAIN.forEach((p, i) => {
    const q = CHAIN[(i + 1) % CHAIN.length];
    if ((p[0] - -1.9) * (q[0] - -1.9) <= 0 && p[0] !== q[0]) { const y = p[1] + ((q[1] - p[1]) * (-1.9 - p[0])) / (q[0] - p[0]); if (y > best) best = y; }
  });
  return best;
})();

// ----------------------------------------------------------------- cuadro (raíz)
function frame() {
  return elecRoot((b) => {
    const R = 0.11;
    const P = (x, y, z = 0) => [x, y, z];
    b.pipe([P(BB[0], BB[1]), P(ST[0], ST[1] - 0.4)], R + 0.02, FR, { seg: 6, radial: 14 });
    b.pipe([P(ST[0], ST[1] - 0.2), P(HX, 4.4)], R, FR, { seg: 6, radial: 14 });
    b.pipe([P(BB[0], BB[1]), P(HX, 4.3)], R + 0.03, FR, { seg: 6, radial: 14 });
    for (const s of [-1, 1]) {
      b.pipe([P(BB[0] - 0.2, BB[1], s * 0.32), P(RA[0] + 0.25, RA[1] + 0.12, s * 0.5)], 0.08, FR, { seg: 6, radial: 10 });
      b.pipe([P(ST[0] + 0.05, 3.5, s * 0.16), P(-2.0, 2.95, s * 0.42), P(RA[0] + 0.15, RA[1] + 0.35, s * 0.5)], 0.075, FR, { seg: 10, radial: 10 });
      // punteras: la izquierda recibe la rueda desde abajo
      box3(b, [RA[0] - 0.2, RA[0] + 0.2], [1.7, 2.16], s < 0 ? [-0.62, -0.38] : [0.38, 0.62], FRD,
        s < 0 ? { r: 0.06, sockets: [{ id: 'wR', face: '-y', at: [RA[0], 1.7, -0.5], pattern: 'mono', s: 0.08 }] } : { r: 0.06, axis: 'y' });
    }
    // caja pedalera
    discSlab(b, 'z', [BB[0], BB[1], 0], 0.3, -0.46, 0.46, FRD, [
      { id: 'ring', at: [BB[0], BB[1], 0.46], pattern: 'quad', s: 0.18 },
      { id: 'crankL', at: [BB[0], BB[1], -0.46], face: 'bottom', pattern: 'quad', s: 0.18 },
    ]);
    // tubo del asiento y tubo de dirección
    discSlab(b, 'y', [ST[0], 0, 0], 0.17, ST[1] - 0.46, ST[1], FR, [{ id: 'post', at: [ST[0], ST[1], 0], pattern: 'mono', s: 0.1 }]);
    discSlab(b, 'y', [HX, 0, 0], 0.22, HT[0], HT[1], FR, [
      { id: 'stem', at: [HX, HT[1], 0], pattern: 'duo', s: 0.14 },
      { id: 'fork', at: [HX, HT[0], 0], face: 'bottom', pattern: 'duo', s: 0.14 },
    ]);
    // puente de los tirantes (freno trasero) y pinza del cubrecadena
    box3(b, [-2.0, -1.54], [2.75, 3.21], [-0.45, 0.45], FR, { r: 0.06, sockets: [{ id: 'brakeR', face: '+y', at: [-1.77, 3.21, 0], pattern: 'mono', s: 0.1 }] });
    box3(b, [-2.0, -1.8], [TOPY + 0.2, 2.95], [0.2, 0.66], FRD, { r: 0.04, sockets: [{ id: 'chain', face: '+z', at: [-1.9, TOPY + 0.35, 0.66], pattern: 'mono', s: 0.07 }] });
    // portabotella y pata
    box3(b, [0.9, 1.28], [3.0, 3.36], [0.0, 0.46], FRD, { r: 0.05, sockets: [{ id: 'cage', face: '+z', at: [1.09, 3.18, 0.46], pattern: 'mono', s: 0.1 }] });
    box3(b, [-1.4, -1.0], [1.2, 1.66], [-0.62, -0.3], FRD, { r: 0.05, sockets: [{ id: 'stand', face: '-y', at: [-1.2, 1.2, -0.46], pattern: 'mono', s: 0.1 }] });
  }, { name: 'Cuadro', sym: 0 });
}

// ----------------------------------------------------------------- ruedas (suben desde abajo)
const VA = (-60 * Math.PI) / 180; // ángulo de la válvula (entre dos rayos)
const valveAt = (c, r) => [c[0] + Math.cos(VA) * r, c[1] + Math.sin(VA) * r, 0];
function wheelBody(b, c, color, hubSockets = []) {
  discSlab(b, 'z', [c[0], c[1], 0], 0.26, -0.34, 0.36, MEC.steel, hubSockets);
  cyl(b, 'z', 0.09, -0.6, hubSockets.length ? -0.34 : 0.6, MEC.steelD, [c[0], c[1], 0], 12);
  b.tube('z', 1.32, 1.44, -0.1, 0.1, MEC.steel, { center: [c[0], c[1], 0], seg: 56 });
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2, s = i % 2 ? 1 : -1;
    b.pipe([[c[0] + Math.cos(t) * 0.24, c[1] + Math.sin(t) * 0.24, s * 0.3], [c[0] + Math.cos(t + 0.25) * 1.33, c[1] + Math.sin(t + 0.25) * 1.33, 0]], 0.022, MEC.steel, { seg: 2, radial: 5 });
  }
  tire(b, 'z', [c[0], c[1], 0], 1.42, WR, 0.15, MEC.rubber, { seg: 56 });
  // válvula: atraviesa la llanta y mira hacia el cubo (abajo, adelante)
  b.pipe([valveAt(c, 1.4), valveAt(c, 1.12)], 0.04, MEC.steel, { seg: 2, radial: 8 });
  b.pipe([valveAt(c, 1.16), valveAt(c, 1.08)], 0.055, MEC.dark, { seg: 2, radial: 8 });
  box3(b, [c[0] - 0.08, c[0] + 0.08], [c[1], c[1] + 0.09], [-0.58, -0.42], MEC.steelD, { r: 0.02, bevel: 0.01, axis: 'y' });
}
const rearWheel = part([RA[0], 1.7, -0.5], NY, 'mono', 0.08, MEC.rubber, (b) => {
  wheelBody(b, RA, MEC.steel, [{ id: 'cog', at: [RA[0], RA[1], 0.36], pattern: 'tri', s: 0.12 }]);
}, 'Rueda trasera', { sym: 0 });
const frontWheel = part([FA[0], 1.7, -0.5], NY, 'mono', 0.08, MEC.rubber, (b) => wheelBody(b, FA, MEC.steel), 'Rueda delantera', { sym: 0 });
const cog = part([RA[0], RA[1], 0.36], Z, 'tri', 0.12, MEC.steelD, (b) => {
  cyl(b, 'z', 0.1, 0.36, 0.64, MEC.steelD, [RA[0], RA[1], 0], 12);
  const pts = [];
  for (let i = 0; i < 18; i++) for (const [a, r] of [[-0.25, COG - 0.04], [-0.1, COG + 0.04], [0.1, COG + 0.04], [0.25, COG - 0.04]]) { const t = ((i + a) / 18) * Math.PI * 2; pts.push([RA[0] + Math.cos(t) * r, RA[1] + Math.sin(t) * r]); }
  b.prism('z', pts, 0.64, 0.8, MEC.steelD, 0.02);
}, 'Piñón', { sym: 0 });

const fork = part([HX, HT[0], 0], NY, 'duo', 0.14, FR, (b) => {
  cyl(b, 'y', 0.12, HT[0] - 0.3, HT[0], MEC.steelD, [HX, 0, 0], 12);
  box3(b, [2.46, 2.92], [3.24, 3.68], [-0.62, 0.62], FR, { r: 0.08, sockets: [{ id: 'brakeF', face: '+x', at: [2.92, 3.46, 0], pattern: 'mono', s: 0.1 }] });
  for (const s of [-1, 1]) {
    b.pipe([[2.75, 3.3, s * 0.5], [3.05, 2.6, s * 0.5], [FA[0] - 0.05, 2.05, s * 0.5]], 0.085, FR, { seg: 12, radial: 10 });
    box3(b, [FA[0] - 0.2, FA[0] + 0.2], [1.7, 2.16], s < 0 ? [-0.62, -0.38] : [0.38, 0.62], FRD,
      s < 0 ? { r: 0.06, sockets: [{ id: 'wF', face: '-y', at: [FA[0], 1.7, -0.5], pattern: 'mono', s: 0.08 }] } : { r: 0.06, axis: 'y' });
  }
}, 'Horquilla', { sym: 180 });
const caliper = (x0, x1, y0, nrm, sockAt, name) => part(sockAt, nrm, 'mono', 0.1, MEC.dark, (b) => {
  box3(b, [Math.min(x0, x1), Math.max(x0, x1)], [y0, y0 + 0.35], [-0.32, 0.32], MEC.dark, { r: 0.06, axis: 'z' });
  for (const s of [-1, 1]) box3(b, [Math.min(x0, x1) + 0.05, Math.max(x0, x1) - 0.05], [y0 - 0.25, y0 + 0.02], [s * 0.22 - 0.05, s * 0.22 + 0.05].sort((a, c) => a - c), MEC.steelD, { r: 0.02, axis: 'z' });
}, name, { sym: 0 });
const brakeF = caliper(2.92, 3.3, 3.28, X, [2.92, 3.46, 0], 'Freno delantero');
const brakeR = part([-1.77, 3.21, 0], Y, 'mono', 0.1, MEC.dark, (b) => {
  box3(b, [-2.36, -1.6], [3.23, 3.5], [-0.32, 0.32], MEC.dark, { r: 0.06, axis: 'y' });
  for (const s of [-1, 1]) box3(b, [-2.3, -2.06], [2.98, 3.25], [s * 0.22 - 0.05, s * 0.22 + 0.05].sort((a, c) => a - c), MEC.steelD, { r: 0.02, axis: 'z' });
}, 'Freno trasero', { sym: 0 });

// ----------------------------------------------------------------- transmisión
const ring = part([BB[0], BB[1], 0.46], Z, 'quad', 0.18, MEC.steel, (b) => {
  discSlab(b, 'z', [BB[0], BB[1], 0], 0.26, 0.46, 0.92, MEC.steelD, [{ id: 'crank', at: [BB[0], BB[1], 0.92], pattern: 'hex', s: 0.16 }]);
  const pts = [], hole = [];
  for (let i = 0; i < 32; i++) for (const [a, r] of [[-0.25, RING - 0.04], [-0.1, RING + 0.05], [0.1, RING + 0.05], [0.25, RING - 0.04]]) { const t = ((i + a) / 32) * Math.PI * 2; pts.push([BB[0] + Math.cos(t) * r, BB[1] + Math.sin(t) * r]); }
  for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; hole.push([BB[0] + Math.cos(t) * (RING - 0.16), BB[1] + Math.sin(t) * (RING - 0.16)]); }
  b.ringPrism('z', pts, hole, CZ - 0.07, CZ + 0.07, MEC.steel, 0.02);
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; b.pipe([[BB[0] + Math.cos(t) * 0.2, BB[1] + Math.sin(t) * 0.2, CZ], [BB[0] + Math.cos(t) * (RING - 0.14), BB[1] + Math.sin(t) * (RING - 0.14), CZ]], 0.05, MEC.steel, { seg: 2, radial: 6 }); }
}, 'Plato', { sym: 0 });
const chain = part([-1.9, TOPY + 0.35, 0.66], Z, 'mono', 0.07, MEC.dark, (b) => {
  const pts = CHAIN.map(([x, y]) => [x, y, CZ]);
  b.pipe([...pts, pts[0]], 0.045, MEC.dark, { seg: 200, radial: 6 });
  box3(b, [-1.98, -1.82], [TOPY + 0.03, TOPY + 0.47], [0.66, 0.78], MEC.dark, { r: 0.03, axis: 'z' });
}, 'Cadena', { sym: 0 });
const crankArm = (s) => {
  const E = s > 0 ? PED : PEDL;
  const z0 = s > 0 ? 0.94 : -1.4, z1 = s > 0 ? 1.4 : -0.94;
  return part([BB[0], BB[1], s > 0 ? 0.92 : -0.46], s > 0 ? Z : NZ, s > 0 ? 'hex' : 'quad', s > 0 ? 0.16 : 0.18, MEC.steel, (b) => {
    const pts = [];
    const a = Math.atan2(E[1] - BB[1], E[0] - BB[0]);
    for (let i = 0; i <= 12; i++) { const t = a + Math.PI / 2 + (i / 12) * Math.PI; pts.push([BB[0] + Math.cos(t) * 0.26, BB[1] + Math.sin(t) * 0.26]); }
    for (let i = 0; i <= 12; i++) { const t = a - Math.PI / 2 + (i / 12) * Math.PI; pts.push([E[0] + Math.cos(t) * 0.2, E[1] + Math.sin(t) * 0.2]); }
    b.slab('z', pts, z0, z1, MEC.steel, { bevel: 0.05, sockets: [{ id: 'pedal', at: [E[0], E[1], s > 0 ? z1 : z0], face: s > 0 ? 'top' : 'bottom', ref: X, pattern: 'mono', s: 0.12 }] });
    if (s < 0) cyl(b, 'z', 0.14, -0.94, -0.46, MEC.steelD, [BB[0], BB[1], 0], 14);
  }, s > 0 ? 'Biela derecha' : 'Biela izquierda', { sym: 0 });
};
const pedal = (s) => {
  const E = s > 0 ? PED : PEDL;
  const z0 = s > 0 ? 1.4 : -2.0, z1 = s > 0 ? 2.0 : -1.4;
  return part([E[0], E[1], s > 0 ? 1.4 : -1.4], s > 0 ? Z : NZ, 'mono', 0.12, MEC.dark, (b) => {
    box3(b, [E[0] - 0.32, E[0] + 0.32], [E[1] - 0.09, E[1] + 0.09], [z0 + 0.04, z1], MEC.dark, { r: 0.05, axis: 'y' });
    cyl(b, 'z', 0.07, z0, z0 + 0.06, MEC.steel, [E[0], E[1], 0], 8);
    for (const dx of [-0.33, 0.33]) box3(b, [E[0] + dx - 0.02, E[0] + dx + 0.02], [E[1] - 0.06, E[1] + 0.06], [(z0 + z1) / 2 - 0.15, (z0 + z1) / 2 + 0.15], 0xff8a1f, { r: 0.01, bevel: 0.005, axis: 'x' });
  }, s > 0 ? 'Pedal derecho' : 'Pedal izquierdo', { sym: 0 });
};

// ----------------------------------------------------------------- asiento, manubrio y accesorios
const post = part([ST[0], ST[1], 0], Y, 'mono', 0.1, MEC.steel, (b) => {
  cyl(b, 'y', 0.11, ST[1], 4.7, MEC.steel, [ST[0], 0, 0], 14);
  box3(b, [ST[0] - 0.2, ST[0] + 0.2], [4.64, 5.1], [-0.2, 0.2], MEC.steelD, { r: 0.05, sockets: [{ id: 'seat', face: '+y', at: [ST[0], 5.1, 0], pattern: 'duo', s: 0.12 }] });
}, 'Tija', { sym: 0 });
const saddle = part([ST[0], 5.1, 0], Y, 'duo', 0.12, MEC.woodD, (b) => {
  b.prism('y', [[ST[0] - 0.6, 0.38], [ST[0] + 0.2, 0.3], [ST[0] + 0.75, 0.1], [ST[0] + 0.75, -0.1], [ST[0] + 0.2, -0.3], [ST[0] - 0.6, -0.38]].map(([x, z]) => [x, -z]), 5.12, 5.36, 0x8a5428, 0.08);
  box3(b, [ST[0] - 0.68, ST[0] - 0.6], [5.1, 5.3], [-0.2, 0.2], MEC.red, { r: 0.03, axis: 'x' });
}, 'Asiento', { sym: 180 });

const stem = part([HX, HT[1], 0], Y, 'duo', 0.14, MEC.steel, (b) => {
  box3(b, [HX - 0.2, HX + 0.2], [HT[1], 5.5], [-0.18, 0.18], MEC.steel, { r: 0.06, sockets: [{ id: 'light', face: '+x', at: [HX + 0.2, 5.2, 0], pattern: 'mono', s: 0.08 }] });
  box3(b, [HX - 0.25, HX + 0.25], [5.48, 5.94], [-0.25, 0.25], MEC.steelD, { r: 0.06, sockets: [{ id: 'bar', face: '+y', at: [HX, 5.94, 0], pattern: 'duo', s: 0.14 }] });
}, 'Potencia', { sym: 0 });
const BARY = 6.15;
const bar = part([HX, 5.94, 0], Y, 'duo', 0.14, MEC.steel, (b) => {
  box3(b, [HX - 0.25, HX + 0.25], [5.94, 6.4], [-0.3, 0.3], MEC.steel, { r: 0.06, sockets: [{ id: 'bell', face: '+y', at: [HX, 6.4, 0], pattern: 'mono', s: 0.08 }] });
  for (const s of [-1, 1]) {
    b.pipe([[HX, BARY, s * 0.28], [HX - 0.15, BARY + 0.1, s * 0.7], [HX - 0.35, BARY + 0.15, s * 0.95]], 0.09, MEC.steel, { seg: 12, radial: 12 });
    discSlab(b, 'z', [HX - 0.35, BARY + 0.15, 0], 0.15, s < 0 ? -1.42 : 0.95, s < 0 ? -0.95 : 1.42, MEC.steel, [{ id: s < 0 ? 'gL' : 'gR', at: [HX - 0.35, BARY + 0.15, s * 1.42], face: s < 0 ? 'bottom' : 'top', pattern: 'mono', s: 0.07 }]);
    box3(b, [HX - 0.33, HX + 0.13], [BARY + 0.05, BARY + 0.25], s < 0 ? [-0.86, -0.7] : [0.7, 0.86], MEC.dark, { r: 0.03, sockets: [{ id: s < 0 ? 'lL' : 'lR', face: '+x', at: [HX + 0.13, BARY + 0.15, s * 0.78], pattern: 'mono', s: 0.06 }] });
  }
}, 'Manubrio', { sym: 0 });
const gripP = (s) => part([HX - 0.35, BARY + 0.15, s * 1.42], s > 0 ? Z : NZ, 'mono', 0.07, MEC.dark, (b) => {
  b.lathe('z', [[0, 0.02], [0.15, 0.02], [0.16, 0.08], [0.16, 0.42], [0.17, 0.5], [0, 0.52]].map(([r, w]) => [r, w]), MEC.dark, { seg: 16, center: [HX - 0.35, BARY + 0.15, s > 0 ? 1.42 : -1.94] });
}, s > 0 ? 'Puño derecho' : 'Puño izquierdo', { sym: 0 });
const lever = (s) => part([HX + 0.13, BARY + 0.15, s * 0.78], X, 'mono', 0.06, MEC.red, (b) => {
  b.pipe([[HX + 0.13, BARY + 0.15, s * 0.78], [HX + 0.4, BARY + 0.1, s * 0.95], [HX + 0.42, BARY - 0.05, s * 1.35]], 0.05, MEC.red, { seg: 12, radial: 8 });
}, s > 0 ? 'Maneta derecha' : 'Maneta izquierda', { sym: 0 });
const bell = part([HX, 6.4, 0], Y, 'mono', 0.08, MEC.yellow, (b) => {
  b.lathe('y', [[0, 6.4], [0.08, 6.4], [0.08, 6.46], [0.24, 6.5], [0.26, 6.62], [0.16, 6.7], [0, 6.72]], MEC.yellow, { seg: 20, center: [HX, 0, 0] });
}, 'Timbre', { sym: 0 });
const light = part([HX + 0.2, 5.2, 0], X, 'mono', 0.08, MEC.white, (b) => {
  b.lathe('x', [[0, HX + 0.2], [0.16, HX + 0.2], [0.22, HX + 0.5], [0.24, HX + 0.62], [0, HX + 0.64]], MEC.steel, { seg: 20, center: [0, 5.2, 0] });
  b.lathe('x', [[0, HX + 0.6], [0.2, HX + 0.62], [0, HX + 0.68]], 0xfff6c8, { seg: 20, center: [0, 5.2, 0] });
}, 'Faro', { sym: 0 });
const cage = part([1.09, 3.18, 0.46], Z, 'mono', 0.1, MEC.dark, (b) => {
  box3(b, [0.95, 1.23], [3.05, 3.66], [0.48, 0.54], MEC.dark, { r: 0.04, axis: 'z' });
  box3(b, [0.84, 1.34], [3.38, 3.66], [-0.25, 0.54], MEC.dark, { r: 0.06, axis: 'y' });
  b.lathe('y', [[0, 3.66], [0.22, 3.66], [0.24, 3.72], [0.24, 3.86], [0.16, 3.94], [0.1, 4.0], [0, 4.02]], MEC.red, { seg: 20, center: [1.09, 0, 0] });
}, 'Portabotella', { sym: 0 });
const stand = part([-1.2, 1.2, -0.46], NY, 'mono', 0.1, MEC.steelD, (b) => {
  b.pipe([[-1.2, 1.2, -0.46], [-1.5, 0.6, -0.7], [-1.75, 0.05, -0.85]], 0.06, MEC.steelD, { seg: 12, radial: 8 });
  b.lathe('y', [[0, 0], [0.12, 0], [0.1, 0.06], [0, 0.07]], MEC.dark, { seg: 10, center: [-1.75, 0, -0.85] });
}, 'Pata de apoyo', { sym: 0 });

// ----------------------------------------------------------------- cinemática: pedalea y avanza
const ROT_R = ['wR', 'cog'], ROT_F = ['wF'], CRANK = ['ring', 'crR', 'crL'];
function linksProp(g) {
  for (let i = 0; i < 44; i++) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.1), mat(MEC.dark)));
}
const finale = deviceFinale({
  demo: 7,
  look: [0, 2.6, 0],
  spin: 4,
  orbit: 4,
  show(L, tl, { u, done }) {
    const reset = () => {
      spin(L, 'A', ROT_R, [RA[0], RA[1], 0], Z, 0); spin(L, 'A', ROT_F, [FA[0], FA[1], 0], Z, 0); spin(L, 'A', CRANK, [BB[0], BB[1], 0], Z, 0);
      poseParts(L, 'A', ['pR', 'pL'], new THREE.Matrix4());
    };
    if (done) { L._shift = null; reset(); const g = stageProp(L, 'links', linksProp); g.visible = false; if (L.asm.A.parts.chain) L.asm.A.parts.chain.visible = true; return; }
    const k = u < 0 ? 0 : Math.min(1, u / 6.5);
    const e = k * k * (3 - 2 * k);
    const s = -3.4 + 6.8 * e;
    shiftWork(L, T(s, 0, 0));
    const g = stageProp(L, 'links', linksProp);
    const dist = s + 3.4;
    const wdeg = (-dist / WR) * (180 / Math.PI);
    const cdeg = (wdeg * COG) / RING;
    spin(L, 'A', ROT_R, [RA[0], RA[1], 0], Z, wdeg);
    spin(L, 'A', ROT_F, [FA[0], FA[1], 0], Z, wdeg);
    spin(L, 'A', CRANK, [BB[0], BB[1], 0], Z, cdeg);
    // los pedales quedan horizontales
    const Rc = new THREE.Matrix4().makeTranslation(BB[0], BB[1], 0).multiply(new THREE.Matrix4().makeRotationZ((cdeg * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(-BB[0], -BB[1], 0));
    for (const [id, E] of [['pR', PED], ['pL', PEDL]]) {
      const M = Rc.clone().multiply(new THREE.Matrix4().makeTranslation(E[0], E[1], 0).multiply(new THREE.Matrix4().makeRotationZ((-cdeg * Math.PI) / 180)).multiply(new THREE.Matrix4().makeTranslation(-E[0], -E[1], 0)));
      poseParts(L, 'A', [id], M);
    }
    // la cadena: eslabones que corren por su recorrido
    const ch = L.asm.A.parts.chain;
    if (ch) ch.visible = u < 0;
    g.visible = u >= 0;
    const off = (-cdeg * Math.PI / 180) * (RING + 0.1);
    g.children.forEach((m, i) => {
      const [x, y, a] = chainAt(off + (i / g.children.length) * CHAIN_LEN);
      m.position.set(x + s, y, CZ);
      m.rotation.set(0, 0, a);
    });
    const a = L.game.audio;
    if (a?.ok && u > 0 && u < 6.5 && u - (tl.h || 0) > 0.11) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.03, 'bandpass', 3000, 5, 0.03 * (a.volume ?? 1), 0.02); }
  },
});

export const BICICLETA = {
  id: 'mec-bicicleta',
  workshop: 'mecanica',
  order: 6,
  name: 'Bicicleta',
  subtitle: 'Cuadro, horquilla, ruedas, plato, cadena y piñón; bielas, pedales, frenos, asiento y manubrio.',
  doneTitle: '¡BICICLETA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Bicicleta', root: frame, zoom: 1.7,
      steps: [
        { id: 'wR', name: 'Rueda trasera', make: rearWheel, host: { part: 'root', socket: 'wR' } },
        { id: 'cog', name: 'Piñón', make: cog, host: { part: 'wR', socket: 'cog' } },
        { id: 'fork', name: 'Horquilla', make: fork, host: { part: 'root', socket: 'fork' } },
        { id: 'wF', name: 'Rueda delantera', make: frontWheel, host: { part: 'fork', socket: 'wF' } },
        { id: 'brF', name: 'Freno delantero', make: brakeF, host: { part: 'fork', socket: 'brakeF' } },
        { id: 'brR', name: 'Freno trasero', make: brakeR, host: { part: 'root', socket: 'brakeR' } },
        { id: 'ring', name: 'Plato', make: ring, host: { part: 'root', socket: 'ring' } },
        { id: 'chain', name: 'Cadena', make: chain, host: { part: 'root', socket: 'chain' } },
        { id: 'crR', name: 'Biela derecha', make: crankArm(1), host: { part: 'ring', socket: 'crank' } },
        { id: 'crL', name: 'Biela izquierda', make: crankArm(-1), host: { part: 'root', socket: 'crankL' } },
        { id: 'pR', name: 'Pedal derecho', make: pedal(1), host: { part: 'crR', socket: 'pedal' } },
        { id: 'pL', name: 'Pedal izquierdo', make: pedal(-1), host: { part: 'crL', socket: 'pedal' } },
        { id: 'post', name: 'Tija', make: post, host: { part: 'root', socket: 'post' } },
        { id: 'saddle', name: 'Asiento', make: saddle, host: { part: 'post', socket: 'seat' } },
        { id: 'stem', name: 'Potencia', make: stem, host: { part: 'root', socket: 'stem' } },
        { id: 'bar', name: 'Manubrio', make: bar, host: { part: 'stem', socket: 'bar' } },
        { id: 'gL', name: 'Puño izquierdo', make: gripP(-1), host: { part: 'bar', socket: 'gL' } },
        { id: 'gR', name: 'Puño derecho', make: gripP(1), host: { part: 'bar', socket: 'gR' } },
        { id: 'lL', name: 'Maneta izquierda', make: lever(-1), host: { part: 'bar', socket: 'lL' } },
        { id: 'lR', name: 'Maneta derecha', make: lever(1), host: { part: 'bar', socket: 'lR' } },
        { id: 'bell', name: 'Timbre', make: bell, host: { part: 'bar', socket: 'bell' } },
        { id: 'light', name: 'Faro', make: light, host: { part: 'stem', socket: 'light' } },
        { id: 'cage', name: 'Portabotella', make: cage, host: { part: 'root', socket: 'cage' } },
        { id: 'stand', name: 'Pata de apoyo', make: stand, host: { part: 'root', socket: 'stand' } },
      ],
    },
  ],
  // Allen: frenos, tornillos del plato, bielas y abrazadera del manubrio; el portabotella con destornillador
  allenAt: {
    brF: [[0, 0, 0.08]],
    brR: toLocal([-1.77, 3.21, 0], Y).xy([[-1.98, 3.5, 0, 0.08]]),
    ring: toLocal([BB[0], BB[1], 0.46], Z).xy([0, 72, 144, 216].map((a) => [BB[0] + pcos(a) * 0.6, BB[1] + psin(a) * 0.6, CZ + 0.07, 0.05])),
    crR: toLocal([BB[0], BB[1], 0.92], Z).xy([[BB[0], BB[1], 1.4, 0.12]]),
    crL: toLocal([BB[0], BB[1], -0.46], NZ).xy([[BB[0], BB[1], -1.4, 0.12]]),
    bar: toLocal([HX, 5.94, 0], Y).xy([[HX, 6.4, -0.21, 0.07], [HX, 6.4, 0.21, 0.07]]),
  },
  screwAt: { cage: toLocal([1.09, 3.18, 0.46], Z).xy([[1.09, 3.2, 0.54, 0.07]]) },
  toolOpts: {
    ...Object.fromEntries([['wR', RA], ['wF', FA]].map(([id, c]) => {
      const L = toLocal([c[0], 1.7, -0.5], NY);
      return [id, { pump: { at: L.p3(valveAt(c, 1.08)), dir: L.dir([-Math.cos(VA), -Math.sin(VA), 0]), hose: L.dir([0, 0, 1]), hub: L.p3([c[0], c[1], 0]), axis: L.dir([0, 0, 1]) } }];
    })),
    chain: { oil: { frame: true, at: toLocal([-1.9, TOPY + 0.35, 0.66], Z).p3([-0.9, 2.22, CZ]), up: toLocal([-1.9, TOPY + 0.35, 0.66], Z).dir([0, 1, 0]) } },
    pR: { wrench: { r: 0.08, h: 0.03 } },
    pL: { wrench: { r: 0.08, h: 0.03 } },
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0, 2.8, 0] },
  thumb: { yaw: 14, pitch: 8 },
};
void Y; void NY; void cyl;
