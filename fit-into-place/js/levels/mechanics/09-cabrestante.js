// MECÁNICA 9 — CABRESTANTE MANUAL
//
// Base con la placa izquierda soldada. Adentro: el eje del tambor, el tambor con el cable enrollado y
// los tres tirantes; la placa derecha baja con su ranura sobre el eje y se traba con tuercas. Afuera, a
// la derecha: la rueda de trinquete con su uña y su resorte, el engranaje grande con su tuerca, el eje
// de la manivela con el piñón, la arandela, la manivela y su empuñadura, y la tapa del engranaje.
// Adelante: la guía con su polea, el cable y el gancho con su seguro. Cinemática: la manivela gira, el
// piñón mueve el engranaje, el tambor enrolla el cable y levanta una carga mientras el trinquete traba.
//
// Marco U (derecho): ejes a lo largo de X. Tambor centrado en (y 2.2, z 0); piñón en (y 3.33, z -1.13).

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, X, Y, Z, NY, deviceFinale, discSlab, gear, meshPhase, uv, spin, poseParts, stageProp, mat, T, rotAbout, NX, toLocal } from './mkit.js';

const YL = MEC.yellow, YD = MEC.yellowD;
const C = [2.2, 0]; // (y, z) del tambor
const PN = [3.33, 1.13];
const RODS = [[3.6, -1.2], [0.8, -1.2], [0.8, 1.2]];
const GN = 22, PNN = 10, MOD = 0.1;
const GR = (GN * MOD) / 2, PR = (PNN * MOD) / 2;
const GPH = 0;
const PPH = meshPhase(uv('x', [0, C[0], C[1]]), GN, GPH, uv('x', [0, PN[0], PN[1]]), PNN);
const DRUM_R = 0.8;
const CABLE_Z = 2.49;
const yz = (y, z) => uv('x', [0, y, z]);

function root() {
  return elecRoot((b) => {
    box3(b, [-3.0, 3.0], [0, 0.5], [-1.6, 1.6], MEC.dark, {
      r: 0.16,
      sockets: [
        { id: 'plateR', face: '+y', at: [1.83, 0.5, 0.8], pattern: 'key2', s: 0.2 },
        { id: 'lead', face: '+y', at: [0, 0.5, 1.42], pattern: 'duo', s: 0.12 },
        ...[[-2.75, -1.45], [-2.75, 1.45], [2.75, -1.45], [2.75, 1.45]].map(([x, z], i) => ({ id: `bolt${i}`, face: '+y', at: [x, 0.5, z], pattern: 'mono', s: 0.08 })),
        { id: 'gL', face: '+y', at: [-2.72, 0.5, 0], pattern: 'mono', s: 0.08 },
        { id: 'gR', face: '+y', at: [2.29, 0.5, 0], pattern: 'mono', s: 0.08 },
      ],
    });
    // placa izquierda (gruesa: zócalos por las dos caras)
    box3(b, [-2.5, -1.6], [0.5, 3.8], [-1.4, 1.4], YL, {
      r: 0.12,
      sockets: [
        { id: 'shaft', face: '+x', at: [-1.6, C[0], C[1]], pattern: 'quad', s: 0.1 },
        { id: 'drum', face: '+x', at: [-1.6, C[0] + 0.45, C[1]], pattern: 'mono', s: 0.12 },
        ...RODS.map(([y, z], i) => ({ id: `rod${i}`, face: '+x', at: [-1.6, y, z], pattern: 'mono', s: 0.08 })),
        ...RODS.map(([y, z], i) => ({ id: `nutL${i}`, face: '-x', at: [-2.5, y, z], pattern: 'hex', s: 0.08 })),
        { id: 'label', face: '-x', at: [-2.5, 1.5, 0.55], pattern: 'mono', s: 0.08 },
      ],
    });
  }, { name: 'Base y placa izquierda', sym: 0 });
}

// ----------------------------------------------------------------- tambor, eje y tirantes
const shaft = part([-1.6, C[0], C[1]], X, 'quad', 0.1, MEC.steel, (b) => {
  discSlab(b, 'x', [0, C[0], C[1]], 0.15, -1.6, 2.96, MEC.steel, [{ id: 'nut', at: [2.96, C[0], C[1]], pattern: 'hex', s: 0.1 }]);
}, 'Eje del tambor', { sym: 90 });
const ringYZ = (b, r0, r1, x0, x1, color, n = 40) => {
  const out = [], hole = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; out.push(yz(C[0] + Math.sin(t) * r1, C[1] + Math.cos(t) * r1)); hole.push(yz(C[0] + Math.sin(t) * r0, C[1] + Math.cos(t) * r0)); }
  b.ringPrism('x', out, hole, x0, x1, color, 0.03);
};
const drum = part([-1.6, C[0] + 0.45, C[1]], X, 'mono', 0.12, MEC.red, (b) => {
  ringYZ(b, 0.2, 1.2, -1.58, -1.44, MEC.red);
  ringYZ(b, 0.2, 0.62, -1.44, 1.16, MEC.redD);
  ringYZ(b, 0.2, 1.2, 1.16, 1.3, MEC.red);
  ringYZ(b, 0.6, DRUM_R, -1.42, 1.14, MEC.steelD, 48);
  for (let k = 0; k < 13; k++) b.tube('x', DRUM_R - 0.02, DRUM_R + 0.01, -1.38 + k * 0.195, -1.3 + k * 0.195, MEC.steel, { center: [0, C[0], C[1]], seg: 40 });
}, 'Tambor con cable', { sym: 0 });
const rod = (i) => part([-1.6, RODS[i][0], RODS[i][1]], X, 'mono', 0.08, MEC.steel, (b) => {
  cyl(b, 'x', 0.1, -1.6, 1.58, MEC.steel, [0, RODS[i][0], RODS[i][1]], 12);
}, 'Tirante', { sym: 0 });
const nut = (x0, x1, y, z, name) => part([x0, y, z], x1 > x0 ? X : [-1, 0, 0], 'hex', 0.08, MEC.steelD, (b) => {
  b.prism('x', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return yz(y + Math.sin(t) * 0.18, z + Math.cos(t) * 0.18); }), Math.min(x0, x1), Math.max(x0, x1), MEC.steelD, 0.03);
}, name, { sym: 60 });

// ----------------------------------------------------------------- placa derecha (ranura abierta abajo)
const plateR = part([1.83, 0.5, 0.8], Y, 'key2', 0.2, YL, (b) => {
  for (const s of [-1, 1]) box3(b, [1.6, 2.06], [0.5, 2.42], s < 0 ? [-1.4, -0.2] : [0.2, 1.4], YL, {
    r: 0.1,
    sockets: [{ id: s < 0 ? 'nut1' : 'nut2', face: '+x', at: [2.06, RODS[s < 0 ? 1 : 2][0], RODS[s < 0 ? 1 : 2][1]], pattern: 'hex', s: 0.08 }],
  });
  box3(b, [1.6, 2.06], [2.42, 3.8], [-1.4, 1.4], YL, {
    r: 0.12,
    sockets: [
      { id: 'nut0', face: '+x', at: [2.06, RODS[0][0], RODS[0][1]], pattern: 'hex', s: 0.08 },
      { id: 'ratchet', face: '+x', at: [2.06, C[0] + 0.52, C[1]], pattern: 'mono', s: 0.08 },
      { id: 'gear', face: '+x', at: [2.06, C[0] + 0.36, C[1]], pattern: 'mono', s: 0.08 },
      { id: 'crank', face: '+x', at: [2.06, PN[0], PN[1]], pattern: 'quad', s: 0.1 },
      { id: 'pinion', face: '+x', at: [2.06, PN[0] + 0.235, PN[1]], pattern: 'mono', s: 0.06 },
      { id: 'pawl', face: '+x', at: [2.06, 3.05, -0.75], pattern: 'mono', s: 0.07 },
      { id: 'spring', face: '+x', at: [2.06, 3.5, -0.3], pattern: 'mono', s: 0.06 },
      { id: 'guard', face: '+x', at: [2.06, 3.69, -0.5], pattern: 'mono', s: 0.06 },
    ],
  });
}, 'Placa derecha');

// ----------------------------------------------------------------- transmisión y trinquete
const RT = 12;
const ratchet = part([2.06, C[0] + 0.52, C[1]], X, 'mono', 0.08, MEC.steelD, (b) => {
  const out = [], hole = [];
  for (let i = 0; i < RT; i++) {
    const t0 = (i / RT) * Math.PI * 2, t1 = ((i + 1) / RT) * Math.PI * 2;
    out.push(yz(C[0] + Math.sin(t0) * 0.55, C[1] + Math.cos(t0) * 0.55), yz(C[0] + Math.sin(t1 - 0.02) * 0.68, C[1] + Math.cos(t1 - 0.02) * 0.68));
  }
  for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; hole.push(yz(C[0] + Math.sin(t) * 0.45, C[1] + Math.cos(t) * 0.45)); }
  b.ringPrism('x', out, hole, 2.08, 2.2, MEC.steelD, 0.02);
}, 'Rueda de trinquete', { sym: 0 });
const PAWL = [3.05, -0.75];
const pawl = part([2.06, PAWL[0], PAWL[1]], X, 'mono', 0.07, MEC.red, (b) => {
  cyl(b, 'x', 0.12, 2.06, 2.2, MEC.steel, [0, PAWL[0], PAWL[1]], 12);
  b.prism('x', [yz(PAWL[0] + 0.1, PAWL[1]), yz(2.9, -0.22), yz(2.8, -0.38), yz(PAWL[0] - 0.1, PAWL[1])], 2.08, 2.2, MEC.red, 0.02);
}, 'Uña del trinquete', { sym: 0 });
const spring = part([2.06, 3.5, -0.3], X, 'mono', 0.06, MEC.steel, (b) => {
  const pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 5 * Math.PI * 2; pts.push([2.14 + Math.sin(a) * 0.05, 3.5 - t * 0.35 + Math.cos(a) * 0.05, -0.3 - t * 0.32]); }
  b.pipe(pts, 0.02, MEC.steel, { seg: 80, radial: 5 });
}, 'Resorte del trinquete', { sym: 0 });
const bigGear = part([2.06, C[0] + 0.36, C[1]], X, 'mono', 0.08, MEC.yellowD, (b) => {
  const out = [], hole = [];
  for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; out.push(yz(C[0] + Math.sin(t) * 0.38, C[1] + Math.cos(t) * 0.38)); hole.push(yz(C[0] + Math.sin(t) * 0.18, C[1] + Math.cos(t) * 0.18)); }
  b.ringPrism('x', out, hole, 2.08, 2.4, MEC.steelD, 0.03);
  const [cu, cv] = yz(C[0], C[1]);
  const pts = (() => { const p = []; const m = MOD, pp = (Math.PI * 2) / GN; for (let k = 0; k < GN; k++) { const f = GPH + k * pp; for (const [a, r] of [[-0.3, GR - m * 1.15], [-0.13, GR + m * 0.95], [0.13, GR + m * 0.95], [0.3, GR - m * 1.15]]) p.push([cu + Math.cos(f + a * pp) * r, cv + Math.sin(f + a * pp) * r]); } return p; })();
  const hole2 = []; for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2; hole2.push([cu + Math.cos(t) * 0.37, cv + Math.sin(t) * 0.37]); }
  b.ringPrism('x', pts, hole2, 2.22, 2.4, MEC.yellowD, 0.02);
  for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI * 2; cyl(b, 'x', 0.13, 2.38, 2.41, MEC.dark, [0, C[0] + Math.sin(t) * 0.75, C[1] + Math.cos(t) * 0.75], 12); }
}, 'Engranaje grande', { sym: 0 });
const shaftNut = part([2.96, C[0], C[1]], X, 'hex', 0.1, MEC.steelD, (b) => {
  b.prism('x', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return yz(C[0] + Math.sin(t) * 0.25, C[1] + Math.cos(t) * 0.25); }), 2.96, 3.12, MEC.steelD, 0.03);
}, 'Tuerca del eje', { sym: 60 });
const crankShaft = part([2.06, PN[0], PN[1]], X, 'quad', 0.1, MEC.steel, (b) => {
  discSlab(b, 'x', [0, PN[0], PN[1]], 0.15, 2.06, 2.96, MEC.steel, [{ id: 'arm', at: [2.96, PN[0], PN[1]], pattern: 'quad', s: 0.08 }]);
}, 'Eje de la manivela', { sym: 90 });
const pinion = part([2.06, PN[0] + 0.235, PN[1]], X, 'mono', 0.06, MEC.steelD, (b) => {
  const hole = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; hole.push(yz(PN[0] + Math.sin(t) * 0.17, PN[1] + Math.cos(t) * 0.17)); }
  const hub = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; hub.push(yz(PN[0] + Math.sin(t) * 0.3, PN[1] + Math.cos(t) * 0.3)); }
  b.ringPrism('x', hub, hole, 2.08, 2.22, MEC.steelD, 0.02);
  const [cu, cv] = yz(PN[0], PN[1]);
  const p = []; const pp = (Math.PI * 2) / PNN;
  for (let k = 0; k < PNN; k++) { const f = PPH + k * pp; for (const [a, r] of [[-0.3, PR - MOD * 1.15], [-0.13, PR + MOD * 0.95], [0.13, PR + MOD * 0.95], [0.3, PR - MOD * 1.15]]) p.push([cu + Math.cos(f + a * pp) * r, cv + Math.sin(f + a * pp) * r]); }
  b.ringPrism('x', p, hole, 2.22, 2.4, MEC.steelD, 0.02);
}, 'Piñón', { sym: 0 });
const ARM_END = [PN[0] + 1.0, PN[1]];
const arm = part([2.96, PN[0], PN[1]], X, 'quad', 0.08, MEC.red, (b) => {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const t = Math.PI + (i / 12) * Math.PI; pts.push(yz(PN[0] + Math.sin(t) * 0.22, PN[1] + Math.cos(t) * 0.22)); }
  for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI; pts.push(yz(ARM_END[0] + Math.sin(t) * 0.18, ARM_END[1] + Math.cos(t) * 0.18)); }
  b.slab('x', pts, 2.96, 3.42, MEC.red, { bevel: 0.05, sockets: [{ id: 'grip', at: [3.42, ARM_END[0], ARM_END[1]], face: 'top', ref: Y, pattern: 'mono', s: 0.08 }, { id: 'nut', at: [3.42, PN[0], PN[1]], face: 'top', ref: Y, pattern: 'hex', s: 0.08 }] });
}, 'Manivela', { sym: 0 });
const grip = part([3.42, ARM_END[0], ARM_END[1]], X, 'mono', 0.08, MEC.red, (b) => {
  b.lathe('x', [[0, 3.42], [0.1, 3.42], [0.14, 3.5], [0.15, 3.9], [0.12, 4.0], [0, 4.02]], MEC.redD, { seg: 16, center: [0, ARM_END[0], ARM_END[1]] });
}, 'Empuñadura', { sym: 0 });
const armNut = part([3.42, PN[0], PN[1]], X, 'hex', 0.08, MEC.steelD, (b) => {
  b.prism('x', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return yz(PN[0] + Math.sin(t) * 0.17, PN[1] + Math.cos(t) * 0.17); }), 3.42, 3.56, MEC.steelD, 0.03);
}, 'Tuerca de la manivela', { sym: 60 });
const guard = part([2.06, 3.69, -0.5], X, 'mono', 0.06, YL, (b) => {
  box3(b, [2.06, 2.5], [3.59, 3.79], [-0.6, -0.4], YD, { r: 0.03, axis: 'x' });
  const out = [], inn = [];
  for (let i = 0; i <= 16; i++) { const t = -1.4 + (i / 16) * 1.7; out.push(yz(C[0] + Math.cos(t) * 1.4, C[1] + Math.sin(t) * 1.4)); inn.push(yz(C[0] + Math.cos(t) * 1.28, C[1] + Math.sin(t) * 1.28)); }
  b.prism('x', [...out, ...inn.reverse()], 2.44, 2.52, YL, 0.02);
}, 'Tapa del engranaje', { sym: 0 });

// ----------------------------------------------------------------- guía, cable y gancho
const lead = part([0, 0.5, 1.42], Y, 'duo', 0.12, MEC.dark, (b) => {
  box3(b, [-0.3, 0.3], [0.5, 2.9], [1.3, 1.55], MEC.dark, { r: 0.06, sockets: [{ id: 'cable', face: '+y', at: [0, 2.9, 1.42], pattern: 'mono', s: 0.06 }] });
  for (const s of [-1, 1]) box3(b, s < 0 ? [-0.3, -0.22] : [0.22, 0.3], [2.55, 2.9], [1.3, 2.35], MEC.dark, { r: 0.03, axis: 'x' });
  cyl(b, 'x', 0.18, -0.22, 0.22, MEC.steel, [0, 2.78, 2.2], 18);
}, 'Guía del cable', { sym: 180 });
const HOOK0 = 1.3;
const cable = part([0, 2.9, 1.42], Y, 'mono', 0.06, MEC.steelD, (b) => {
  const pts = [[0, 3.07, 0.02], [0, 3.07, 2.2]];
  for (let i = 1; i <= 6; i++) { const t = (i / 6) * (Math.PI / 2); pts.push([0, 2.78 + Math.cos(t) * 0.29, 2.2 + Math.sin(t) * 0.29]); }
  pts.push([0, HOOK0 + 0.46, CABLE_Z]);
  b.pipe(pts, 0.045, MEC.steelD, { seg: 60, radial: 8 });
  box3(b, [-0.06, 0.06], [2.92, 3.07], [1.36, 1.48], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'y' });
  box3(b, [-0.12, 0.12], [HOOK0, HOOK0 + 0.46], [CABLE_Z - 0.08, CABLE_Z + 0.08], MEC.steel, { r: 0.04, sockets: [{ id: 'hook', face: '-y', at: [0, HOOK0, CABLE_Z], pattern: 'mono', s: 0.06 }] });
}, 'Cable', { sym: 0 });
const hook = part([0, HOOK0, CABLE_Z], NY, 'mono', 0.06, MEC.red, (b) => {
  box3(b, [-0.1, 0.1], [0.9, HOOK0 - 0.02], [CABLE_Z - 0.23, CABLE_Z + 0.23], MEC.red, { r: 0.05, sockets: [{ id: 'latch', face: '+z', at: [0, 1.05, CABLE_Z + 0.23], pattern: 'mono', s: 0.04 }] });
  b.pipe([[0, 0.92, CABLE_Z], [0, 0.6, CABLE_Z - 0.05], [0, 0.42, CABLE_Z + 0.08], [0, 0.45, CABLE_Z + 0.32], [0, 0.65, CABLE_Z + 0.36]], 0.07, MEC.red, { seg: 24, radial: 10 });
}, 'Gancho', { sym: 0 });
const latch = part([0, 1.05, CABLE_Z + 0.23], Z, 'mono', 0.04, MEC.steel, (b) => {
  b.pipe([[0, 1.05, CABLE_Z + 0.25], [0, 0.85, CABLE_Z + 0.35], [0, 0.7, CABLE_Z + 0.37]], 0.025, MEC.steel, { seg: 8, radial: 6 });
}, 'Seguro del gancho', { sym: 0 });

const bolt = (x, z) => part([x, 0.5, z], Y, 'mono', 0.08, MEC.steel, (b) => {
  b.prism('y', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return [x + Math.cos(t) * 0.15, -(z + Math.sin(t) * 0.15)]; }), 0.5, 0.62, MEC.steel, 0.02);
}, 'Perno de anclaje', { sym: 60 });
const gusset = (x0, x1, name, sock) => part([sock, 0.5, 0], Y, 'mono', 0.08, YD, (b) => {
  const tall = x0 < 0 ? x1 : x0;
  b.prism('z', x0 < 0 ? [[x0, 0.5], [x1, 0.5], [x1, 1.5]] : [[x0, 0.5], [x1, 0.5], [x0, 0.98]], -0.12, 0.12, YD, 0.03);
  void tall;
}, name, { sym: 0 });
const label = part([-2.5, 1.5, 0.55], [-1, 0, 0], 'mono', 0.08, MEC.white, (b) => {
  b.prism('x', [yz(1.25, 0.15), yz(1.25, 0.95), yz(1.75, 0.95), yz(1.75, 0.15)], -2.56, -2.51, MEC.white, 0.01);
  b.prism('x', [yz(1.42, 0.25), yz(1.42, 0.85), yz(1.5, 0.85), yz(1.5, 0.25)], -2.58, -2.56, MEC.red, 0.0);
}, 'Placa de identificación', { sym: 0 });

// ----------------------------------------------------------------- cinemática: levanta la carga
const DRUM_IDS = ['shaft', 'drum', 'ratchet', 'gear', 'snut'];
const CRANK_IDS = ['cshaft', 'pinion', 'arm', 'grip', 'anut'];
function loadProp(g) {
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.0), mat(MEC.wood));
  crate.position.set(0, 0.35, CABLE_Z);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 1.02), mat(MEC.woodD));
  band.position.set(0, 0.5, CABLE_Z);
  g.add(crate, band);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), mat(MEC.cream));
    r.position.set(s * 0.25, 0.85, CABLE_Z);
    r.rotation.z = s * 0.5;
    g.add(r);
  }
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8), mat(MEC.steelD));
  g.add(line);
}
const finale = deviceFinale({
  demo: 7,
  look: [0.4, 2.0, 0.8],
  spin: 30,
  orbit: 5,
  show(L, tl, { u, done }) {
    const g = stageProp(L, 'load', loadProp);
    const reset = () => { spin(L, 'A', DRUM_IDS, [0, C[0], C[1]], X, 0); spin(L, 'A', CRANK_IDS, [0, PN[0], PN[1]], X, 0); poseParts(L, 'A', ['hook', 'pawl'], new THREE.Matrix4()); };
    if (done) { g.visible = false; reset(); const c = L.asm.A.parts.cable; if (c) c.visible = true; return; }
    g.visible = u > -0.6;
    // la manivela gira (más rápido de a poco); el tambor gira 10/22 de eso
    const k = Math.max(0, Math.min(1, u / 6.2));
    const crankDeg = 360 * 2.6 * k * k * (3 - 2 * k) * 1.0;
    const drumDeg = (crankDeg * PNN) / GN;
    spin(L, 'A', CRANK_IDS, [0, PN[0], PN[1]], X, crankDeg);
    spin(L, 'A', DRUM_IDS, [0, C[0], C[1]], X, -drumDeg);
    const lift = Math.min(1.05, ((drumDeg * Math.PI) / 180) * DRUM_R);
    poseParts(L, 'A', ['hook'], T(0, lift, 0));
    // trinquete: la uña salta en cada diente
    const tooth = ((drumDeg / (360 / RT)) % 1);
    poseParts(L, 'A', ['pawl'], rotAbout([0, PAWL[0], PAWL[1]], X, -8 * Math.sin(tooth * Math.PI)));
    // cable colgante (utilería) y carga
    const cab = L.asm.A.parts.cable;
    if (cab) cab.visible = u < 0;
    const [crate, band, r1, r2, line] = g.children;
    const y0 = 0;
    for (const m of [crate, band, r1, r2]) { m.position.y = m.userData.y0 ?? (m.userData.y0 = m.position.y); m.position.y = m.userData.y0 + Math.max(0, lift - 0.12) + y0; }
    line.visible = u >= 0;
    const top = 2.78, bot = HOOK0 + 0.46 + lift;
    line.scale.y = top - bot;
    line.position.set(0, (top + bot) / 2, CABLE_Z);
    const a = L.game.audio;
    if (a?.ok && u > 0 && Math.floor(drumDeg / (360 / RT)) !== (tl.tk ?? 0)) { tl.tk = Math.floor(drumDeg / (360 / RT)); a._noise(a.ctx.currentTime + 0.005, 0.03, 'bandpass', 2600, 6, 0.08 * (a.volume ?? 1), 0.025); }
  },
});

const S = (id, name, make, host, socket) => ({ id, name, make, host: { part: host, socket } });
export const CABRESTANTE = {
  id: 'mec-cabrestante',
  workshop: 'mecanica',
  order: 9,
  name: 'Cabrestante manual',
  subtitle: 'Tambor con cable entre placas; piñón y engranaje, manivela, trinquete con uña, cable, guía y gancho.',
  doneTitle: '¡CABRESTANTE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Cabrestante manual', root, zoom: 1.6,
      steps: [
        S('gR', 'Escuadra derecha', gusset(2.08, 2.5, 'Escuadra derecha', 2.29), 'root', 'gR'),
        S('gL', 'Escuadra izquierda', gusset(-2.92, -2.52, 'Escuadra izquierda', -2.72), 'root', 'gL'),
        S('shaft', 'Eje del tambor', shaft, 'root', 'shaft'),
        S('drum', 'Tambor con cable', drum, 'root', 'drum'),
        ...RODS.map((_, i) => S(`rod${i}`, 'Tirante', rod(i), 'root', `rod${i}`)),
        S('plateR', 'Placa derecha', plateR, 'root', 'plateR'),
        ...RODS.map(([y, z], i) => ({ ...S(`nutR${i}`, 'Tuerca', nut(2.06, 2.22, y, z, 'Tuerca'), 'plateR', `nut${i}`), toolZoom: 0.8 })),
        ...RODS.map(([y, z], i) => S(`nutL${i}`, 'Tuerca', nut(-2.5, -2.66, y, z, 'Tuerca'), 'root', `nutL${i}`)),
        S('ratchet', 'Rueda de trinquete', ratchet, 'plateR', 'ratchet'),
        S('pawl', 'Uña del trinquete', pawl, 'plateR', 'pawl'),
        S('spring', 'Resorte del trinquete', spring, 'plateR', 'spring'),
        S('gear', 'Engranaje grande', bigGear, 'plateR', 'gear'),
        { ...S('snut', 'Tuerca del eje', shaftNut, 'shaft', 'nut'), toolZoom: 0.8 }, // el mango de la llave entra en cuadro
        S('cshaft', 'Eje de la manivela', crankShaft, 'plateR', 'crank'),
        S('pinion', 'Piñón', pinion, 'plateR', 'pinion'),
        S('arm', 'Manivela', arm, 'cshaft', 'arm'),
        S('grip', 'Empuñadura', grip, 'arm', 'grip'),
        S('anut', 'Tuerca de la manivela', armNut, 'arm', 'nut'),
        S('guard', 'Tapa del engranaje', guard, 'plateR', 'guard'),
        S('lead', 'Guía del cable', lead, 'root', 'lead'),
        S('cable', 'Cable', cable, 'lead', 'cable'),
        S('hook', 'Gancho', hook, 'cable', 'hook'),
        S('latch', 'Seguro del gancho', latch, 'hook', 'latch'),
        ...[[-2.75, -1.45], [-2.75, 1.45], [2.75, -1.45], [2.75, 1.45]].map(([x, z], i) => ({ ...S(`bolt${i}`, 'Perno de anclaje', bolt(x, z), 'root', `bolt${i}`), toolZoom: 0.55 })), // que se vea la esquina de la base con la llave
        { ...S('label', 'Placa de identificación', label, 'root', 'label'), toolZoom: 1.0 }, // la remachadora entra en cuadro
      ],
    },
  ],
  allenAt: { guard: toLocal([2.06, 3.69, -0.5], X).xy([[2.5, 3.69, -0.5, 0.06]]) }, // la tapa se atornilla por la pestaña
  rivetAt: { label: toLocal([-2.5, 1.5, 0.55], NX).xy([[-2.56, 1.33, 0.55], [-2.56, 1.67, 0.55]]) },
  rivetR: { label: 0.045 },
  toolOpts: {
    ...Object.fromEntries(RODS.flatMap((_, i) => [[`nutR${i}`, { wrench: { r: 0.18 } }], [`nutL${i}`, { wrench: { r: 0.18 } }]])),
    shaft: { oil: { frame: true } },
    snut: { wrench: { r: 0.25 } },
    anut: { wrench: { r: 0.17 } },
    ...Object.fromEntries([[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([sx, sz], i) => [`bolt${i}`, { wrench: { r: 0.15, dir: [sx, 0, sz * 0.6] } }])), // el mango hacia afuera de la base (no por debajo de las placas)
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0.5, 2.0, 0.4] },
  thumb: { yaw: 36, pitch: 14 },
};
void Z;
