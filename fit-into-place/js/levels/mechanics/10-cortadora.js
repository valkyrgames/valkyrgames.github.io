// MECÁNICA 10 — CORTADORA DE CÉSPED (manual, de cilindro)
//
// Se arma sobre el travesaño del chasis. Placa lateral izquierda; entre las placas: el cilindro de
// cuchillas (armado aparte: eje con brida, estrellas y cinco cuchillas helicoidales), la
// contracuchilla, el protector del cilindro, el protector trasero, el rodillo y el soporte del
// recolector; después la placa derecha. Afuera: el piñón en la punta del eje del cilindro, que engrana
// con la corona interna de la rueda izquierda; las dos ruedas con sus tapacubos, pernos, rodamientos y
// perillas de altura. Arriba: soportes, manillar y puños; adelante, el recolector.
// Cinemática: avanza por el césped, las ruedas mueven el cilindro (x3.4) y corta una franja de pasto.
//
// Marco U (derecho): ancho a lo largo de X, avanza hacia +z. Ruedas en (y 1.1, z 0), cilindro en
// (y 0.75, z 0.487), rodillo en (y 0.35, z -1.3). Ejes a lo largo de X: plano (u, v) = (-z, y).

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, plateX, X, Y, Z, NX, NZ, deviceFinale, discSlab, tire, uv, spin, stageProp, mat, T, shiftWork, poseParts, toLocal } from './mkit.js';

const GRN = MEC.green, GRD = MEC.greenD;
const W = [1.1, 0], RC = [0.75, 0.487], RL = [0.35, -1.3];
const WR = 1.1, ROLL_R = 0.3, REEL_R = 0.62;
const MODG = 0.05, NP = 10, NR = 34;
const RP = (NP * MODG) / 2, RR = (NR * MODG) / 2;
const yz = (y, z) => uv('x', [0, y, z]);
const C3 = (p) => [0, p[0], p[1]];
// fase de la corona interna para engranar con el piñón (fase 0)
const RING_PH = (() => {
  const [pu, pv] = yz(...RC), [ru, rv] = yz(...W);
  const al = Math.atan2(pv - rv, pu - ru);
  const pp = (Math.PI * 2) / NP, pr = (Math.PI * 2) / NR;
  const mod = (x, q) => ((x % q) + q) % q;
  const dp = mod(al - 0, pp);
  const dr = pr * (dp / pp + 0.5);
  return al - dr;
})();

// ----------------------------------------------------------------- chasis (raíz)
function root() {
  return elecRoot((b) => {
    box3(b, [-1.4, 1.4], [0.95, 1.45], [-0.85, -0.35], GRD, {
      r: 0.1,
      sockets: [
        { id: 'plateL', face: '-x', at: [-1.4, 1.2, -0.6], pattern: 'key2', s: 0.15 },
        { id: 'plateR', face: '+x', at: [1.4, 1.2, -0.6], pattern: 'key2', s: 0.15 },
      ],
    });
    box3(b, [-1.2, 1.2], [1.45, 1.91], [-0.85, -0.35], GRD, {
      r: 0.08,
      sockets: [
        { id: 'brL', face: '+y', at: [-0.9, 1.91, -0.6], pattern: 'mono', s: 0.1 },
        { id: 'brR', face: '+y', at: [0.9, 1.91, -0.6], pattern: 'mono', s: 0.1 },
      ],
    });
    box3(b, [-1.0, 1.0], [0.95, 1.45], [-1.31, -0.85], GRD, { r: 0.06, sockets: [{ id: 'rear', face: '-z', at: [0, 1.2, -1.31], pattern: 'duo', s: 0.12 }] });
  }, { name: 'Chasis', sym: 0 });
}

// ----------------------------------------------------------------- placas laterales
const OUT = [[-1.75, 0.05], [-1.75, 1.3], [-0.9, 1.95], [0.7, 1.95], [1.25, 1.45], [1.25, 0.0], [-0.9, 0.0]];
function sidePlate(b, s, tabs) {
  const x0 = s < 0 ? -1.86 : 1.4, x1 = s < 0 ? -1.4 : 1.86;
  const holes = tabs.map((t) => { const pts = []; const [y0, y1, z0, z1] = t.box; pts.push([z0 + 0.02, y0 + 0.02], [z1 - 0.02, y0 + 0.02], [z1 - 0.02, y1 - 0.02], [z0 + 0.02, y1 - 0.02]); return pts; });
  if (s < 0) { const h = []; for (let i = 0; i < 20; i++) { const t = (i / 20) * Math.PI * 2; h.push([RC[1] + Math.cos(t) * 0.19, RC[0] + Math.sin(t) * 0.19]); } holes.push(h); }
  plateX(b, OUT, holes, x0, x1, GRN, 0.05);
  for (const t of tabs) {
    const [y0, y1, z0, z1] = t.box;
    box3(b, [x0, x1], [y0, y1], [z0, z1], GRD, { r: 0.04, sockets: t.sockets });
  }
}
const T_ = (y0, y1, z0, z1, sockets) => ({ box: [y0, y1, z0, z1], sockets });
const plateL = part([-1.4, 1.2, -0.6], NX, 'key2', 0.15, GRN, (b) => {
  sidePlate(b, -1, [
    T_(0.86, 1.34, -0.24, 0.24, [{ id: 'wheel', face: '-x', at: [-1.86, W[0], W[1]], pattern: 'tri', s: 0.12 }]),
    T_(0.22, 0.52, 0.33, 0.64, [{ id: 'reel', face: '+x', at: [-1.4, 0.4, RC[1]], pattern: 'mono', s: 0.08 }]),
    T_(0.0, 0.2, 0.72, 1.0, [{ id: 'knife', face: '+x', at: [-1.4, 0.09, 0.86], pattern: 'mono', s: 0.06 }]),
    T_(0.46, 0.76, -1.46, -1.14, [{ id: 'roller', face: '+x', at: [-1.4, 0.6, RL[1]], pattern: 'mono', s: 0.08 }]),
    T_(1.42, 1.72, 0.56, 0.86, [{ id: 'shield', face: '+x', at: [-1.4, 1.56, 0.7], pattern: 'mono', s: 0.08 }]),
    T_(1.46, 1.76, 0.88, 1.18, [{ id: 'bar', face: '+x', at: [-1.4, 1.6, 1.03], pattern: 'mono', s: 0.07 }]),
    T_(1.06, 1.34, -1.6, -1.3, [{ id: 'b0', face: '-x', at: [-1.86, 1.2, -1.45], pattern: 'hex', s: 0.07 }]),
    T_(0.21, 0.49, -1.74, -1.5, [{ id: 'b1', face: '-x', at: [-1.86, 0.35, -1.62], pattern: 'hex', s: 0.07 }]),
    T_(0.2, 0.44, -1.45, -1.15, [{ id: 'cap', face: '-x', at: [-1.86, RL[0], RL[1]], pattern: 'mono', s: 0.07 }]),
    T_(0.72, 0.98, -1.7, -1.42, [{ id: 'knob', face: '-x', at: [-1.86, 0.85, -1.56], pattern: 'hex', s: 0.08 }]),
    T_(0.08, 0.36, 1.0, 1.24, [{ id: 'kb', face: '-x', at: [-1.86, 0.22, 1.12], pattern: 'hex', s: 0.06 }]),
  ]);
}, 'Placa lateral izquierda');
const plateR = part([1.4, 1.2, -0.6], X, 'key2', 0.15, GRN, (b) => {
  sidePlate(b, 1, [
    T_(0.86, 1.34, -0.24, 0.24, [{ id: 'wheel', face: '+x', at: [1.86, W[0], W[1]], pattern: 'tri', s: 0.12 }]),
    T_(0.6, 0.9, 0.34, 0.64, [{ id: 'axcap', face: '+x', at: [1.86, RC[0], RC[1]], pattern: 'mono', s: 0.07 }]),
    T_(1.06, 1.34, -1.6, -1.3, [{ id: 'b0', face: '+x', at: [1.86, 1.2, -1.45], pattern: 'hex', s: 0.07 }]),
    T_(0.21, 0.49, -1.74, -1.5, [{ id: 'b1', face: '+x', at: [1.86, 0.35, -1.62], pattern: 'hex', s: 0.07 }]),
    T_(0.2, 0.44, -1.45, -1.15, [{ id: 'cap', face: '+x', at: [1.86, RL[0], RL[1]], pattern: 'mono', s: 0.07 }]),
    T_(0.72, 0.98, -1.7, -1.42, [{ id: 'knob', face: '+x', at: [1.86, 0.85, -1.56], pattern: 'hex', s: 0.08 }]),
    T_(0.08, 0.36, 1.0, 1.24, [{ id: 'kb', face: '+x', at: [1.86, 0.22, 1.12], pattern: 'hex', s: 0.06 }]),
    T_(0.02, 0.18, -1.12, -0.88, [{ id: 'label', face: '+x', at: [1.86, 0.1, -1.0], pattern: 'mono', s: 0.05 }]),
  ]);
}, 'Placa lateral derecha');

// ----------------------------------------------------------------- cilindro de cuchillas (subconjunto)
const BLADES = 5, TWIST = 0.5;
const reelRoot = () => elecRoot((b) => {
  discSlab(b, 'x', C3(RC), 0.15, -1.96, -1.5, MEC.steel, [{ id: 'pinion', at: [-1.96, RC[0], RC[1]], face: 'bottom', pattern: 'quad', s: 0.1 }]);
  discSlab(b, 'x', C3(RC), 0.14, -1.5, -0.25, MEC.steel, [{ id: 'spC', at: [-0.25, RC[0], RC[1]], pattern: 'tri', s: 0.08 }]);
  cyl(b, 'x', 0.44, -1.38, -0.92, MEC.redD, C3(RC), 28);
}, { name: 'Eje del cilindro', sym: 0 }, [{ id: 'mount', at: [-1.4, 0.4, RC[1]], n: [1, 0, 0], ref: Y, pattern: 'mono', s: 0.08, color: MEC.red }]);
const ring = (r0, r1, x0, x1, color, c = RC) => (b) => {
  const out = [], hole = [];
  for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; out.push(yz(c[0] + Math.sin(t) * r1, c[1] + Math.cos(t) * r1)); hole.push(yz(c[0] + Math.sin(t) * r0, c[1] + Math.cos(t) * r0)); }
  b.ringPrism('x', out, hole, x0, x1, color, 0.02);
};
const spiderC = part([-0.25, RC[0], RC[1]], X, 'tri', 0.08, MEC.red, (b) => {
  discSlab(b, 'x', C3(RC), 0.48, -0.23, 0.23, MEC.red, [{ id: 'spR', at: [0.23, RC[0], RC[1]], pattern: 'tri', s: 0.08 }], { n: 40 });
}, 'Estrella central', { sym: 0 });
const BA = (i) => (i / BLADES) * Math.PI * 2;
const spiderR = part([0.23, RC[0], RC[1]], X, 'tri', 0.08, MEC.red, (b) => {
  cyl(b, 'x', 0.14, 0.25, 0.92, MEC.steel, C3(RC), 16);
  discSlab(b, 'x', C3(RC), 0.5, 0.92, 1.38, MEC.red, [...Array(BLADES)].map((_, i) => {
    const t = BA(i) + TWIST;
    return { id: `bl${i}`, at: [1.38, RC[0] + Math.sin(t) * 0.38, RC[1] + Math.cos(t) * 0.38], pattern: 'mono', s: 0.05 };
  }), { n: 40 });
}, 'Estrella derecha', { sym: 0 });
const blade = (i) => {
  const tEnd = BA(i) + TWIST;
  return part([1.38, RC[0] + Math.sin(tEnd) * 0.38, RC[1] + Math.cos(tEnd) * 0.38], X, 'mono', 0.05, MEC.red, (b) => {
    const N = 18;
    for (let k = 0; k < N; k++) {
      const xa = -1.36 + (2.72 * k) / N, xb = -1.36 + (2.72 * (k + 1)) / N;
      const ta = BA(i) + (TWIST * k) / N, tb = BA(i) + (TWIST * (k + 1)) / N;
      const tm = (ta + tb) / 2;
      const pts = [[0.52, -0.07], [REEL_R, -0.035], [REEL_R, 0.035], [0.52, 0.07]].map(([r, a]) => yz(RC[0] + Math.sin(tm + a) * r, RC[1] + Math.cos(tm + a) * r));
      b.prism('x', pts, xa, k === N - 1 ? 1.41 : xb + 0.01, MEC.red, 0.01);
    }
    const pts = [[0.32, -0.08], [0.56, -0.07], [0.56, 0.07], [0.32, 0.08]].map(([r, a]) => yz(RC[0] + Math.sin(tEnd + a) * r, RC[1] + Math.cos(tEnd + a) * r));
    b.prism('x', pts, 1.39, 1.46, MEC.redD, 0.01);
  }, 'Cuchilla', { sym: 0 });
};
const REEL = {
  id: 'R', name: 'Cilindro de cuchillas', root: reelRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [1, 0.5, 0.8] }, showDur: 1.8, zoom: 1.4,
  steps: [
    { id: 'spC', name: 'Estrella central', make: spiderC, host: { part: 'root', socket: 'spC' } },
    { id: 'spR', name: 'Estrella derecha', make: spiderR, host: { part: 'spC', socket: 'spR' } },
    ...[...Array(BLADES)].map((_, i) => ({ id: `bl${i}`, name: 'Cuchilla', make: blade(i), host: { part: 'spR', socket: `bl${i}` } })),
  ],
};
const pinion = part([-1.96, RC[0], RC[1]], NX, 'quad', 0.1, MEC.steelD, (b) => {
  const [cu, cv] = yz(...RC);
  const p = []; const pp = (Math.PI * 2) / NP;
  for (let k = 0; k < NP; k++) { const f = k * pp; for (const [a, r] of [[-0.3, RP - MODG * 1.15], [-0.13, RP + MODG * 0.95], [0.13, RP + MODG * 0.95], [0.3, RP - MODG * 1.15]]) p.push([cu + Math.cos(f + a * pp) * r, cv + Math.sin(f + a * pp) * r]); }
  b.prism('x', p, -2.16, -1.98, MEC.steelD, 0.01);
}, 'Piñón', { sym: 0 });

// ----------------------------------------------------------------- piezas entre placas
const knife = part([-1.4, 0.09, 0.86], X, 'mono', 0.06, MEC.steel, (b) => {
  b.prism('x', [yz(0.03, 0.3), yz(0.03, 1.02), yz(0.12, 1.02), yz(0.12, 0.42)], -1.38, 1.38, MEC.steel, 0.01);
}, 'Contracuchilla', { sym: 0 });
const shield = part([-1.4, 1.56, 0.7], X, 'mono', 0.08, GRN, (b) => {
  const out = [], inn = [];
  for (let i = 0; i <= 16; i++) { const t = 0.15 + (i / 16) * 1.35; out.push(yz(RC[0] + Math.sin(t) * 0.82, RC[1] + Math.cos(t) * 0.82)); inn.push(yz(RC[0] + Math.sin(t) * 0.74, RC[1] + Math.cos(t) * 0.74)); }
  b.prism('x', [...out, ...inn.reverse()], -1.36, 1.36, GRN, 0.02);
  box3(b, [-1.38, -1.3], [1.45, 1.66], [0.6, 0.8], GRD, { r: 0.02, axis: 'x' });
}, 'Protector del cilindro', { sym: 0 });
const rearShield = part([0, 1.2, -1.31], NZ, 'duo', 0.12, GRN, (b) => {
  box3(b, [-0.3, 0.3], [1.05, 1.35], [-1.5, -1.33], GRD, { r: 0.03, axis: 'z' });
  const out = [], inn = [];
  for (let i = 0; i <= 14; i++) { const t = 0.35 + (i / 14) * 2.3; out.push(yz(RL[0] + Math.sin(t) * 0.5, RL[1] + Math.cos(t) * 0.5)); inn.push(yz(RL[0] + Math.sin(t) * 0.44, RL[1] + Math.cos(t) * 0.44)); }
  b.prism('x', [...out, ...inn.reverse()], -1.3, 1.3, GRN, 0.02);
  box3(b, [-0.3, 0.3], [0.8, 1.06], [-1.5, -1.36], GRD, { r: 0.03, axis: 'z' });
}, 'Protector trasero', { sym: 0 });
const roller = part([-1.4, 0.6, RL[1]], X, 'mono', 0.08, GRN, (b) => {
  cyl(b, 'x', ROLL_R, -1.36, 1.36, GRN, C3(RL), 28);
  ring(0.0, 0.3, -1.38, -1.3, GRD, RL)(b);
  for (let k = 0; k < 6; k++) b.tube('x', ROLL_R, ROLL_R + 0.02, -1.1 + k * 0.44, -1.0 + k * 0.44, GRD, { center: C3(RL), seg: 28 });
}, 'Rodillo trasero', { sym: 0 });
const bar = part([-1.4, 1.6, 1.03], X, 'mono', 0.07, MEC.steelD, (b) => {
  box3(b, [-1.38, 1.38], [1.55, 1.85], [0.8, 1.26], MEC.steelD, { r: 0.06, sockets: [{ id: 'bag', face: '+z', at: [0, 1.7, 1.26], pattern: 'duo', s: 0.1 }] });
}, 'Soporte del recolector', { sym: 0 });
const bag = part([0, 1.7, 1.26], Z, 'duo', 0.1, MEC.yellow, (b) => {
  box3(b, [-0.3, 0.3], [1.55, 1.85], [1.26, 1.4], MEC.dark, { r: 0.03, axis: 'z' });
  box3(b, [-1.25, 1.25], [0.12, 0.2], [1.42, 2.6], MEC.yellow, { r: 0.04, axis: 'y' });
  for (const s of [-1, 1]) box3(b, s < 0 ? [-1.25, -1.17] : [1.17, 1.25], [0.12, 1.3], [1.42, 2.6], MEC.yellow, { r: 0.03, axis: 'x' });
  box3(b, [-1.25, 1.25], [0.12, 1.3], [2.52, 2.6], MEC.yellow, { r: 0.03, axis: 'z' });
  box3(b, [-1.25, 1.25], [1.22, 1.3], [1.42, 1.9], MEC.yellow, { r: 0.03, axis: 'y' });
  for (let k = 0; k < 5; k++) box3(b, [-1.2 + k * 0.5, -1.15 + k * 0.5], [0.2, 1.22], [2.6, 2.63], MEC.yellowD, { r: 0.01, bevel: 0.005, axis: 'z' });
}, 'Recolector', { sym: 180 });

// ----------------------------------------------------------------- ruedas y herrajes
const ringGear = (b, x0, x1) => {
  const [cu, cv] = yz(...W);
  const out = [], hole = [];
  for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; out.push([cu + Math.cos(t) * 0.98, cv + Math.sin(t) * 0.98]); }
  const pr = (Math.PI * 2) / NR;
  for (let k = 0; k < NR; k++) { const f = RING_PH + k * pr; for (const [a, r] of [[-0.3, RR + MODG * 1.15], [-0.13, RR - MODG * 0.95], [0.13, RR - MODG * 0.95], [0.3, RR + MODG * 1.15]]) hole.push([cu + Math.cos(f + a * pr) * r, cv + Math.sin(f + a * pr) * r]); }
  b.ringPrism('x', out, hole, x0, x1, MEC.steelD, 0.01);
};
const wheel = (s) => part([s * 1.86, W[0], W[1]], s < 0 ? NX : X, 'tri', 0.12, MEC.rubber, (b) => {
  discSlab(b, 'x', C3(W), 0.22, s < 0 ? -2.36 : 1.88, s < 0 ? -1.88 : 2.36, MEC.yellow, [{ id: 'cap', at: [s * 2.36, W[0], W[1]], face: s < 0 ? 'bottom' : 'top', pattern: 'mono', s: 0.07 }]);
  ringGear(b, s < 0 ? -2.18 : 1.92, s < 0 ? -1.92 : 2.18);
  ring(0.24, 0.98, s < 0 ? -2.34 : 2.18, s < 0 ? -2.18 : 2.34, MEC.yellow, W)(b);
  tire(b, 'x', [s * 2.14, W[0], W[1]], 0.98, WR, 0.24, MEC.rubber, { seg: 48, lugs: 22 });
}, s < 0 ? 'Rueda izquierda' : 'Rueda derecha', { sym: 0 });
const hubcap = (s) => part([s * 2.36, W[0], W[1]], s < 0 ? NX : X, 'mono', 0.07, MEC.red, (b) => {
  b.lathe('x', s < 0 ? [[0, -2.58], [0.12, -2.55], [0.2, -2.44], [0.2, -2.38], [0, -2.38]] : [[0, 2.38], [0.2, 2.38], [0.2, 2.44], [0.12, 2.55], [0, 2.58]], MEC.red, { seg: 20, center: C3(W) });
}, 'Tapacubo', { sym: 0 });
const hexAt = (s, y, z, r, len, color, name, pattern = 'hex', ps = 0.07) => part([s * 1.86, y, z], s < 0 ? NX : X, pattern, ps, color, (b) => {
  const x0 = s < 0 ? -1.86 - len : 1.86, x1 = s < 0 ? -1.86 : 1.86 + len;
  b.prism('x', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return yz(y + Math.sin(t) * r, z + Math.cos(t) * r); }), x0, x1, color, 0.02);
}, name, { sym: 60 });
const knob = (s) => part([s * 1.86, 0.85, -1.56], s < 0 ? NX : X, 'hex', 0.08, MEC.red, (b) => {
  b.lathe('x', s < 0 ? [[0, -2.2], [0.16, -2.18], [0.2, -2.0], [0.1, -1.86], [0, -1.86]] : [[0, 1.86], [0.1, 1.86], [0.2, 2.0], [0.16, 2.18], [0, 2.2]], MEC.red, { seg: 16, center: [0, 0.85, -1.56] });
}, 'Perilla de altura', { sym: 0 });
const cap = (s, y, z, name) => part([s * 1.86, y, z], s < 0 ? NX : X, 'mono', 0.07, MEC.steel, (b) => {
  b.lathe('x', s < 0 ? [[0, -1.98], [0.1, -1.96], [0.12, -1.86], [0, -1.86]] : [[0, 1.86], [0.12, 1.86], [0.1, 1.96], [0, 1.98]], MEC.steel, { seg: 16, center: [0, y, z] });
}, name, { sym: 0 });
const label = part([1.86, 0.1, -1.0], X, 'mono', 0.05, MEC.white, (b) => {
  b.prism('x', [yz(0.03, -1.12), yz(0.03, -0.88), yz(0.19, -0.88), yz(0.19, -1.12)], 1.86, 1.9, MEC.white, 0.01);
  b.prism('x', [yz(0.08, -1.08), yz(0.08, -0.92), yz(0.14, -0.92), yz(0.14, -1.08)], 1.9, 1.91, MEC.red, 0.0);
}, 'Etiqueta', { sym: 0 });

// ----------------------------------------------------------------- manillar
const HT = [4.3, -3.1];
const bracket = (s) => part([s * 0.9, 1.91, -0.6], Y, 'mono', 0.1, MEC.steelD, (b) => {
  box3(b, [s * 0.9 - 0.15, s * 0.9 + 0.15], [1.91, 2.37], [-0.75, -0.45], MEC.steelD, s < 0 ? { r: 0.05, sockets: [{ id: 'hand', face: '+y', at: [-0.9, 2.37, -0.6], pattern: 'duo', s: 0.08 }] } : { r: 0.05, axis: 'y' });
}, s < 0 ? 'Soporte izquierdo del manillar' : 'Soporte derecho del manillar', { sym: 0 });
const handle = part([-0.9, 2.37, -0.6], Y, 'duo', 0.08, MEC.steel, (b) => {
  for (const s of [-1, 1]) b.pipe([[s * 0.9, 2.44, -0.62], [s * 0.95, 3.2, -1.7], [s * 1.1, HT[0], HT[1]]], 0.07, MEC.steel, { seg: 16, radial: 10 });
  b.pipe([[-0.95, 3.2, -1.7], [0.95, 3.2, -1.7]], 0.05, MEC.steel, { seg: 2, radial: 8 });
  b.pipe([[-1.1, HT[0], HT[1]], [1.1, HT[0], HT[1]]], 0.08, MEC.steel, { seg: 2, radial: 10 });
  for (const s of [-1, 1]) discSlab(b, 'x', [0, HT[0], HT[1]], 0.15, s < 0 ? -1.56 : 1.1, s < 0 ? -1.1 : 1.56, MEC.steel, [{ id: s < 0 ? 'gL' : 'gR', at: [s * 1.56, HT[0], HT[1]], face: s < 0 ? 'bottom' : 'top', pattern: 'mono', s: 0.06 }]);
}, 'Manillar', { sym: 0 });
const grip = (s) => part([s * 1.56, HT[0], HT[1]], s < 0 ? NX : X, 'mono', 0.06, GRN, (b) => {
  b.lathe('x', s < 0 ? [[0, -2.1], [0.13, -2.08], [0.15, -1.98], [0.15, -1.66], [0.13, -1.58], [0, -1.58]] : [[0, 1.58], [0.13, 1.58], [0.15, 1.66], [0.15, 1.98], [0.13, 2.08], [0, 2.1]], GRN, { seg: 16, center: [0, HT[0], HT[1]] });
}, s < 0 ? 'Puño izquierdo' : 'Puño derecho', { sym: 0 });

// ----------------------------------------------------------------- cinemática: corta el césped
function lawn(g) {
  const gm = mat(0x4caf50), gl = mat(0x7bd36a);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.04, 10.0), mat(0x6b8f3a));
  soil.position.set(0, -0.02, 2.2);
  g.add(soil);
  const geo = new THREE.ConeGeometry(0.05, 0.42, 4);
  for (let i = 0; i < 380; i++) {
    const x = -2.8 + ((i * 37) % 56) * 0.1 + ((i * 13) % 7) * 0.012;
    const z = -2.6 + Math.floor(i / 9.5) * 0.25 + ((i * 7) % 5) * 0.03;
    const m = new THREE.Mesh(geo, i % 3 ? gm : gl);
    m.position.set(x, 0.2, z);
    m.userData = { x, z };
    g.add(m);
  }
  for (let i = 0; i < 24; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.12), gl); c.userData.clip = i; g.add(c); }
}
const finale = deviceFinale({
  demo: 7,
  look: [0, 1.4, 1.2],
  spin: 40,
  orbit: 4,
  camMargin: 0.9,
  show(L, tl, { u, done }) {
    if (done) {
      L._shift = null;
      const g = stageProp(L, 'lawn', lawn); g.visible = false;
      spin(L, 'A', ['wL', 'wR', 'capL', 'capR'], C3(W), X, 0);
      poseParts(L, 'R', ['root'], new THREE.Matrix4());
      spin(L, 'A', ['roller'], C3(RL), X, 0);
      return;
    }
    const k = u < 0 ? 0 : Math.min(1, u / 6.4);
    const e = k * k * (3 - 2 * k);
    const dz = -1.6 + 4.6 * e;
    shiftWork(L, T(0, 0, dz));
    const g = stageProp(L, 'lawn', lawn);
    g.visible = true;
    const dist = dz + 1.6;
    const wdeg = (dist / WR) * (180 / Math.PI);
    spin(L, 'A', ['wL', 'wR', 'capL', 'capR'], C3(W), X, wdeg);
    spin(L, 'R', ['root'], C3(RC), X, (wdeg * NR) / NP);
    spin(L, 'A', ['roller'], C3(RL), X, (dist / ROLL_R) * (180 / Math.PI));
    // corte: el pasto por donde pasó el cilindro queda corto
    const cutZ = dz + RC[1];
    const blades = g.children.filter((m) => m.userData.x !== undefined);
    for (const m of blades) {
      const under = Math.abs(m.userData.x) < 1.32 && m.userData.z < cutZ && m.userData.z > -1.8 + 0.0 && u >= 0 && m.userData.z > -1.6 + RC[1] - 0.1;
      const s = under ? 0.3 : 1;
      m.scale.y = s;
      m.position.y = 0.21 * s;
    }
    const clips = g.children.filter((m) => m.userData.clip !== undefined);
    clips.forEach((m) => {
      const t = ((u * 1.7 + m.userData.clip / clips.length) % 1);
      m.visible = u > 0.2 && u < 6.3;
      const a = m.userData.clip * 2.4;
      m.position.set(Math.sin(a) * 1.1, 0.3 + t * 0.9 - t * t * 0.4, dz + RC[1] + 0.3 + t * 1.6);
      m.rotation.set(t * 8, a, t * 5);
    });
    const au = L.game.audio;
    if (au?.ok && u > 0.2 && u < 6.3 && u - (tl.h || 0) > 0.05) { tl.h = u; au._noise(au.ctx.currentTime + 0.005, 0.05, 'highpass', 2400, 1, 0.035 * (au.volume ?? 1), 0.04); }
  },
});

const S = (id, name, make, host, socket, extra = {}) => ({ id, name, make, host: { part: host, socket }, ...extra });
export const CORTADORA = {
  id: 'mec-cortadora',
  workshop: 'mecanica',
  order: 10,
  name: 'Cortadora de césped',
  subtitle: 'Cilindro de cuchillas movido por las ruedas (piñón y corona interna), contracuchilla, rodillo y manillar.',
  doneTitle: '¡CORTADORA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Cortadora de césped', root, zoom: 1.6,
      steps: [
        S('plateL', 'Placa lateral izquierda', plateL, 'root', 'plateL'),
        { id: 'reel', name: 'Cilindro de cuchillas', sub: REEL, host: { part: 'plateL', socket: 'reel' } },
        S('knife', 'Contracuchilla', knife, 'plateL', 'knife'),
        S('shield', 'Protector del cilindro', shield, 'plateL', 'shield'),
        S('bar', 'Soporte del recolector', bar, 'plateL', 'bar'),
        S('rear', 'Protector trasero', rearShield, 'root', 'rear'),
        S('roller', 'Rodillo trasero', roller, 'plateL', 'roller'),
        S('plateR', 'Placa lateral derecha', plateR, 'root', 'plateR'),
        { id: 'pin', name: 'Piñón', make: pinion, host: { asm: 'R', part: 'root', socket: 'pinion' } },
        { ...S('axcap', 'Tapa del eje', cap(1, RC[0], RC[1], 'Tapa del eje'), 'plateR', 'axcap'), toolZoom: 0.8 },
        S('wL', 'Rueda izquierda', wheel(-1), 'plateL', 'wheel'),
        S('wR', 'Rueda derecha', wheel(1), 'plateR', 'wheel'),
        S('capL', 'Tapacubo', hubcap(-1), 'wL', 'cap'),
        S('capR', 'Tapacubo', hubcap(1), 'wR', 'cap'),
        S('bL0', 'Perno', hexAt(-1, 1.2, -1.45, 0.13, 0.12, MEC.steelD, 'Perno'), 'plateL', 'b0'),
        S('bL1', 'Perno', hexAt(-1, 0.35, -1.62, 0.13, 0.12, MEC.steelD, 'Perno'), 'plateL', 'b1'),
        S('bR0', 'Perno', hexAt(1, 1.2, -1.45, 0.13, 0.12, MEC.steelD, 'Perno'), 'plateR', 'b0'),
        S('bR1', 'Perno', hexAt(1, 0.35, -1.62, 0.13, 0.12, MEC.steelD, 'Perno'), 'plateR', 'b1'),
        S('kbL', 'Tornillo de la contracuchilla', hexAt(-1, 0.22, 1.12, 0.1, 0.1, MEC.steel, 'Tornillo de la contracuchilla', 'hex', 0.06), 'plateL', 'kb'),
        S('kbR', 'Tornillo de la contracuchilla', hexAt(1, 0.22, 1.12, 0.1, 0.1, MEC.steel, 'Tornillo de la contracuchilla', 'hex', 0.06), 'plateR', 'kb'),
        { ...S('cL', 'Rodamiento del rodillo', cap(-1, RL[0], RL[1], 'Rodamiento del rodillo'), 'plateL', 'cap'), toolZoom: 0.8 },
        { ...S('cR', 'Rodamiento del rodillo', cap(1, RL[0], RL[1], 'Rodamiento del rodillo'), 'plateR', 'cap'), toolZoom: 0.8 },
        S('kL', 'Perilla de altura', knob(-1), 'plateL', 'knob'),
        S('kR', 'Perilla de altura', knob(1), 'plateR', 'knob'),
        S('label', 'Etiqueta', label, 'plateR', 'label'),
        S('brL', 'Soporte izquierdo del manillar', bracket(-1), 'root', 'brL'),
        S('brR', 'Soporte derecho del manillar', bracket(1), 'root', 'brR'),
        S('hand', 'Manillar', handle, 'brL', 'hand'),
        S('gL', 'Puño izquierdo', grip(-1), 'hand', 'gL'),
        S('gR', 'Puño derecho', grip(1), 'hand', 'gR'),
        S('bag', 'Recolector', bag, 'bar', 'bag'),
      ],
    },
  ],
  screwAt: { rear: toLocal([0, 1.2, -1.31], NZ).xy([[-0.18, 1.2, -1.5, 0.05], [0.18, 1.2, -1.5, 0.05]]) }, // el protector trasero se atornilla al chasis por su pestaña
  toolOpts: {
    ...Object.fromEntries(['bL0', 'bL1', 'bR0', 'bR1'].map((id) => [id, { wrench: { r: 0.13 } }])),
    ...Object.fromEntries(['kbL', 'kbR'].map((id) => [id, { wrench: { r: 0.1 } }])),
    ...Object.fromEntries(['axcap', 'cL', 'cR'].map((id) => [id, { mallet: { hammer: true, size: 0.5 } }])),
    roller: { oil: { frame: true } },
    ...Object.fromEntries(['capL', 'capR'].map((id) => [id, { mallet: { size: 0.7 } }])),
  },
  xray: [{ asm: 'A', part: 'plateR' }, { asm: 'A', part: 'wR' }, { asm: 'A', part: 'shield' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 1.4, 0] },
  thumb: { yaw: 40, pitch: 16 },
};
void Z;
