// INGENIERÍA AVANZADA 4 — BRAZO ROBÓTICO INDUSTRIAL (seis ejes)
//
// Un robot industrial de seis ejes armado por etapas, de adentro hacia afuera:
//
//   1. BASE GIRATORIA (J1): plataforma con anclajes, columna fija, rodamiento principal, corona de
//      giro, motor, reductor y piñón dentro del pedestal; la torreta encima y la tapa de inspección.
//   2. HOMBRO (J2): columna lateral sobre la torreta, reductor de onda (rotor) con su rodamiento,
//      engranaje de entrada y el servomotor (subconjunto: motor, piñón, freno y encoder, conector),
//      su cubierta y el soporte de cables.
//   3. BRAZO SUPERIOR (subconjunto): núcleo de fundición, refuerzos, canal interno, cubierta, tapa
//      del cubo y el conducto exterior de cables.
//   4. CODO Y ANTEBRAZO (J3): rodamiento, reductor (rotor), engranaje, motor y encoder del codo,
//      cubierta; el antebrazo (subconjunto) con el soporte y el motor de J4 adentro, la cubierta,
//      el contrapeso, la tapa trasera y el conducto superior; reductor y rodamiento de J4.
//   5. MUÑECA (subconjunto, J4-J5-J6): horquilla, tapa del reductor J5, cuerpo de la muñeca (rotor J5),
//      tapa lateral con el motor J5 y la brida de herramienta (rotor J6).
//   6. PINZA (subconjunto) Y CABLEADO: cuerpo, piñón de apertura, dedos con cremallera, almohadillas,
//      actuador, válvula, conector y tapa; las tres mangueras flexibles (hombro, codo y muñeca).
//
// Cinemática real: cada eje es una pieza "rotor" y todo lo que va encima cuelga de ella (jerarquía de
// escena), así que una articulación mueve a todos sus descendientes. FK/IK propias en este archivo.
// Las mangueras son curvas de Bézier entre anclajes que viajan con cada eslabón (se recalculan en
// movimiento). Explorar: demostración automática (toma y deja un bloque entre dos mesas) y panel con
// los seis ejes y la pinza (def.controls).
//
// Marco de diseño (pose de armado = reposo): J1 vertical en el origen; hombro S = (0, 3.4) con eje Z;
// codo E = (0, 6.4); muñeca W = (3.85, 6.4); la herramienta mira a +x por (y 6.4, z 1.24).

import * as THREE from 'three';
import { hull } from '../parts.js';
import {
  MEC, elecRoot, part, box3, cyl, X, Y, Z, NX, NY, NZ, discSlab, gear, meshPhase, uv, poseParts, rotAbout, smooth, localBox, glowSprite, mat,
} from './mechanics/mkit.js';
import { floorProp } from './carpentry/wood.js';
import { outfit } from './carpentry/tools.js';
import './appliances/tools.js';
import './mechanics/tools.js';

// ----------------------------------------------------------------- medidas y paleta
const SY = 3.4, EY = 6.4, WX = 3.85, ZF = 1.24, TCPX = 6.4;
const LU = EY - SY, LF = WX, LT = TCPX - WX;
const S3 = [0, SY, 0], E3 = [0, EY, 0], W3 = [WX, EY, ZF];
const P1 = [0.884, 0.884]; // (x, z) del motor y piñón de la base
const M2C = [-0.8, SY]; // motor del hombro (x, y)
const M3C = [-0.75, EY]; // motor del codo (x, y)
const YEL = 0xffcc1a, YELD = 0xe5a50f, DG = 0x3a3f4b, DG2 = 0x2a2e37, BLK = 0x1b1d22, ST = 0xc9d1de, STD = 0x8c95a6, CU = 0xc8793a;
const BLUE = 0x4fc3ff;
const G = { ring: { R: 0.95, n: 38 }, pin1: { R: 0.3, n: 12 }, g2: { R: 0.55, n: 22 }, p2: { R: 0.25, n: 10 }, g3: { R: 0.5, n: 20 }, p3: { R: 0.25, n: 10 } };
const PH = {
  pin1: meshPhase(uv('y', [0, 0, 0]), G.ring.n, 0, uv('y', [P1[0], 0, P1[1]]), G.pin1.n),
  p2: meshPhase([0, SY], G.g2.n, 0, M2C, G.p2.n),
  p3: meshPhase([0, EY], G.g3.n, 0, M3C, G.p3.n),
};
const GRIP_BLOCK = 0.245; // apertura de cada dedo al sujetar el bloque de 0.55

// contorno convexo de círculos (u, v) y puntos sueltos
function hullOf(circles, pts = [], n = 28) {
  const all = [...pts];
  for (const [cx, cy, r] of circles) for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; all.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return hull(all);
}
const ring2 = (cu, cv, r, n = 40) => [...Array(n)].map((_, i) => { const t = (i / n) * Math.PI * 2; return [cu + Math.cos(t) * r, cv + Math.sin(t) * r]; });
const yzc = (y, z) => uv('x', [0, y, z]); // plano de un eje X
// anillo (rodamiento, junta) alrededor de un eje
function ringAround(b, axis, c, r0, r1, w0, w1, color, n = 40) {
  const [cu, cv] = uv(axis, c);
  b.ringPrism(axis, ring2(cu, cv, r1, n), ring2(cu, cv, r0, n), w0, w1, color, 0.02);
}
// rodamiento visible: pista exterior, interior y bolillas entre ambas
function bearingVis(b, axis, c, r0, r1, w0, w1) {
  const m = (r0 + r1) / 2, wb = (w1 - w0) * 0.36;
  ringAround(b, axis, c, r0, r0 + (r1 - r0) * 0.3, w0, w1, STD);
  ringAround(b, axis, c, r1 - (r1 - r0) * 0.3, r1, w0, w1, ST);
  const A = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const o = [0, 1, 2].filter((q) => q !== A);
  const nb = Math.max(10, Math.round(m * 26));
  for (let i = 0; i < nb; i++) {
    const t = (i / nb) * Math.PI * 2;
    const p = [...c]; p[o[0]] += Math.cos(t) * m; p[o[1]] += Math.sin(t) * m; p[A] = (w0 + w1) / 2;
    const bb = (r1 - r0) * 0.22;
    b.lathe('y', [[0, -bb], [bb * 0.8, -bb * 0.6], [bb, 0], [bb * 0.8, bb * 0.6], [0, bb]], 0xe9edf4, { seg: 8, center: p });
    void wb;
  }
}
// cabezas de tornillo (pocas, donde un tornillo de verdad se ve) sobre una cara
function bolts(b, axis, c, r, n, w, dir, color = STD, size = 0.07) {
  const A = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const o = [0, 1, 2].filter((q) => q !== A);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + Math.PI / n;
    const p = [...c]; p[o[0]] += Math.cos(t) * r; p[o[1]] += Math.sin(t) * r;
    const pr = [...Array(6)].map((_, k) => { const a = (k / 6) * Math.PI * 2; const q = [...p]; q[o[0]] += Math.cos(a) * size; q[o[1]] += Math.sin(a) * size; return uv(axis, q); });
    b.prism(axis, pr, dir > 0 ? w : w - 0.05, dir > 0 ? w + 0.05 : w, color, 0.015);
  }
}

// ----------------------------------------------------------------- cinemática directa e inversa
const R_ = (p, ax, d) => rotAbout(p, ax, d);
/** Matrices de cada eslabón (marco de diseño) para q = [j1..j6] en grados. */
function fk(q) {
  const M1 = R_([0, 0, 0], Y, q[0]);
  const M2 = M1.clone().multiply(R_(S3, Z, q[1]));
  const M3 = M2.clone().multiply(R_(E3, Z, q[2]));
  const M4 = M3.clone().multiply(R_([0, EY, ZF], X, q[3]));
  const M5 = M4.clone().multiply(R_(W3, Z, q[4]));
  const M6 = M5.clone().multiply(R_([0, EY, ZF], X, q[5]));
  return [new THREE.Matrix4(), M1, M2, M3, M4, M5, M6];
}
const D2R = Math.PI / 180;
/** Cinemática inversa con la herramienta apuntando hacia abajo: TCP = [x, y, z] (centro del agarre). */
function ik(p, j6 = 0) {
  const [x, y, z] = p;
  const r = Math.sqrt(Math.max(1e-6, x * x + z * z - ZF * ZF));
  const den = r * r + ZF * ZF;
  const c = (r * x + ZF * z) / den, s = (ZF * x - r * z) / den;
  const j1 = Math.atan2(s, c) / D2R;
  const wx = r, wy = y + LT;
  const dx = wx, dy = wy - SY;
  const d2 = dx * dx + dy * dy;
  const cq = Math.max(-1, Math.min(1, (d2 - LU * LU - LF * LF) / (2 * LU * LF)));
  const qd = -Math.acos(cq);
  const al = Math.atan2(dy, dx) - Math.atan2(LF * Math.sin(qd), LU + LF * Math.cos(qd));
  const j2 = al / D2R - 90;
  const j3 = qd / D2R + 90;
  const j5 = -90 - j2 - j3;
  return [j1, j2, j3, 0, j5, j6];
}
/** Punto del TCP y matriz de la herramienta. */
const TCP0 = new THREE.Vector3(TCPX, EY, ZF);

// ----------------------------------------------------------------- 1. BASE GIRATORIA
const PED = { r0: 1.72, r1: 1.9, y0: 0.5, y1: 1.94 };
const WIN = [25, 65]; // ventana de inspección (grados, ángulo del motor = 45)
const segAng = (a0, a1, r0, r1) => {
  const pts = [];
  const n = Math.max(2, Math.round((a1 - a0) / 5));
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; pts.push(uv('y', [Math.cos(a) * r1, 0, Math.sin(a) * r1])); }
  for (let i = n; i >= 0; i--) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; pts.push(uv('y', [Math.cos(a) * r0, 0, Math.sin(a) * r0])); }
  return pts;
};
function hazard(b, face, len, y0, y1, n) {
  // franjas amarillas y negras en una cara lateral de la plataforma (face: '+x' | '-x' | '+z' | '-z')
  const w = len / n;
  for (let i = 0; i < n; i++) {
    const a = -len / 2 + i * w;
    const quad = [[a, y0], [a + w, y0], [a + w + 0.18, y1], [a + 0.18, y1]];
    const color = i % 2 ? BLK : YEL;
    if (face[1] === 'x') {
      const x = face[0] === '+' ? 2.3 : -2.3;
      b.prism('x', quad.map(([t, yy]) => yzc(yy, face[0] === '+' ? -t : t)), face[0] === '+' ? x : x - 0.012, face[0] === '+' ? x + 0.012 : x, color, 0.0);
    } else {
      const zz = face[0] === '+' ? 2.3 : -2.3;
      b.prism('z', quad.map(([t, yy]) => [face[0] === '+' ? t : -t, yy]), face[0] === '+' ? zz : zz - 0.012, face[0] === '+' ? zz + 0.012 : zz, color, 0.0);
    }
  }
}
const ANCH = [[1.95, 1.95], [-1.95, 1.95], [1.95, -1.95], [-1.95, -1.95]];
function platform() {
  return elecRoot((b) => {
    box3(b, [-2.3, 2.3], [0, 0.5], [-2.3, 2.3], DG, {
      r: 0.22,
      sockets: [
        { id: 'motor', face: '+y', at: [P1[0], 0.5, P1[1]], pattern: 'tri', s: 0.16 },
        { id: 'cover', face: '+y', at: [1.81 * Math.cos(45 * D2R), 0.5, 1.81 * Math.sin(45 * D2R)], pattern: 'mono', s: 0.06 },
        { id: 'box', face: '+y', at: [-2.11, 0.5, 0], pattern: 'duo', s: 0.1 },
      ],
    });
    // placas de los anclajes: fijas a la plataforma (la llave gira solo la tuerca, no la placa cuadrada)
    ANCH.forEach(([x, z], i) => box3(b, [x - 0.24, x + 0.24], [0.5, 0.56], [z - 0.24, z + 0.24], STD, { r: 0.04, bevel: 0.02, sockets: [{ id: `an${i}`, face: '+y', at: [x, 0.56, z], pattern: 'mono', s: 0.1 }] }));
    for (const f of ['+x', '-x', '+z', '-z']) hazard(b, f, 3.8, 0.1, 0.4, 10);
    // pedestal: pared con la ventana de inspección hacia el motor
    for (let a = 0; a < 360; a += 15) {
      const a0 = a, a1 = a + 15;
      if (a1 > WIN[0] && a0 < WIN[1]) {
        if (a0 < WIN[0]) b.prism('y', segAng(a0, WIN[0], PED.r0, PED.r1), PED.y0, PED.y1, DG2, 0.03);
        if (a1 > WIN[1]) b.prism('y', segAng(WIN[1], a1, PED.r0, PED.r1), PED.y0, PED.y1, DG2, 0.03);
        continue;
      }
      b.prism('y', segAng(a0, a1, PED.r0, PED.r1), PED.y0, PED.y1, DG2, 0.03);
    }
    // aro superior del pedestal (fuera de la ventana) y banda amarilla
    b.prism('y', segAng(WIN[1] + 2, 360 + WIN[0] - 2, PED.r1 - 0.02, PED.r1 + 0.06), 1.62, 1.74, YEL, 0.02);
    // columna fija central (con el zócalo del rodamiento principal)
    discSlab(b, 'y', [0, 0, 0], 0.36, 0.5, 1.0, STD, [{ id: 'bear', at: [0, 1.0, 0], pattern: 'quad', s: 0.2 }]);
  }, { name: 'Plataforma inferior', sym: 0 });
}
const anchor = (i) => part([ANCH[i][0], 0.56, ANCH[i][1]], Y, 'mono', 0.1, ST, (b) => {
  const [x, z] = ANCH[i];
  b.prism('y', [...Array(6)].map((_, k) => { const a = (k / 6) * Math.PI * 2; return [x + Math.cos(a) * 0.14, -(z + Math.sin(a) * 0.14)]; }), 0.56, 0.68, ST, 0.02);
  cyl(b, 'y', 0.06, 0.68, 0.78, ST, [x, 0, z], 10);
}, 'Anclaje', { sym: 60 });
const bearing1 = part([0, 1.0, 0], Y, 'quad', 0.2, STD, (b) => {
  discSlab(b, 'y', [0, 0, 0], 0.62, 1.0, 1.46, STD, [{ id: 'ring', at: [0, 1.46, 0], pattern: 'key2', s: 0.26 }], { n: 40 });
  bearingVis(b, 'y', [0, 0, 0], 0.64, 0.86, 1.02, 1.42);
}, 'Rodamiento principal', { sym: 90 });
const ring1 = part([0, 1.46, 0], Y, 'key2', 0.26, STD, (b) => {
  gear(b, 'y', [0, 0, 0], G.ring.R, G.ring.n, 1.46, 1.92, ST, { phase: 0, sockets: [{ id: 'turret', at: [0, 1.92, 0], pattern: 'key2', s: 0.3 }] });
  ringAround(b, 'y', [0, 0, 0], 0.34, 0.5, 1.92, 1.93, STD);
}, 'Corona de giro', { sym: 0 });
const motor1 = part([P1[0], 0.5, P1[1]], Y, 'tri', 0.16, DG, (b) => {
  discSlab(b, 'y', [P1[0], 0, P1[1]], 0.3, 0.5, 0.98, DG, [{ id: 'red', at: [P1[0], 0.98, P1[1]], pattern: 'quad', s: 0.14 }]);
  for (let k = 0; k < 4; k++) b.tube('y', 0.3, 0.33, 0.58 + k * 0.09, 0.62 + k * 0.09, DG2, { center: [P1[0], 0, P1[1]], seg: 24 });
  box3(b, [P1[0] - 0.12, P1[0] + 0.12], [0.62, 0.86], [P1[1] - 0.44, P1[1] - 0.28], BLK, { r: 0.03, axis: 'y' });
}, 'Motor de la base', { sym: 120 });
const red1 = part([P1[0], 0.98, P1[1]], Y, 'quad', 0.14, ST, (b) => {
  discSlab(b, 'y', [P1[0], 0, P1[1]], 0.27, 0.98, 1.44, ST, [{ id: 'pin', at: [P1[0], 1.44, P1[1]], pattern: 'tri', s: 0.12 }]);
  b.tube('y', 0.27, 0.3, 1.18, 1.26, STD, { center: [P1[0], 0, P1[1]], seg: 24 });
}, 'Reductor de la base', { sym: 90 });
const pin1 = part([P1[0], 1.44, P1[1]], Y, 'tri', 0.12, ST, (b) => {
  gear(b, 'y', [P1[0], 0, P1[1]], G.pin1.R, G.pin1.n, 1.46, 1.92, ST, { phase: PH.pin1 });
}, 'Piñón de la base', { sym: 0 });
const TUR = { y0: 1.94, y1: 2.5, r: 1.55 };
const turret = part([0, 1.92, 0], Y, 'key2', 0.3, YEL, (b) => {
  discSlab(b, 'y', [0, 0, 0], TUR.r, TUR.y0, TUR.y1, YEL, [
    { id: 'col', at: [0, TUR.y1, -0.94], pattern: 'key2', s: 0.26 },
    { id: 'brk', at: [-1.1, TUR.y1, 0.6], pattern: 'duo', s: 0.1 },
    { id: 'beacon', at: [1.05, TUR.y1, -0.95], pattern: 'mono', s: 0.08 },
    { id: 'stop', at: [0.85, TUR.y1, 0.55], pattern: 'mono', s: 0.07 },
  ], { n: 56 });
  b.tube('y', TUR.r - 0.02, TUR.r + 0.05, 2.1, 2.2, DG2, { center: [0, 0, 0], seg: 56 });
  b.tube('y', TUR.r + 0.0, TUR.r + 0.03, 2.13, 2.17, BLUE, { center: [0, 0, 0], seg: 56 });
  bolts(b, 'y', [0, 0, 0], 1.32, 10, TUR.y1, 1);
}, 'Torreta', { sym: 0 });
const cover1 = part([1.81 * Math.cos(45 * D2R), 0.5, 1.81 * Math.sin(45 * D2R)], Y, 'mono', 0.06, YEL, (b) => {
  b.prism('y', segAng(WIN[0] + 0.5, WIN[1] - 0.5, PED.r0 + 0.01, PED.r1 + 0.02), 0.52, PED.y1, YEL, 0.03);
  b.prism('y', segAng(WIN[0] + 6, WIN[1] - 6, PED.r1 + 0.02, PED.r1 + 0.05), 0.9, 1.5, BLK, 0.01);
}, 'Tapa de inspección', { sym: 0 });
const jbox = part([-2.11, 0.5, 0], Y, 'duo', 0.1, DG2, (b) => {
  box3(b, [-2.28, -1.94], [0.5, 1.18], [-0.38, 0.38], DG2, { r: 0.05, sockets: [{ id: 'gland', face: '+y', at: [-2.11, 1.18, 0.18], pattern: 'mono', s: 0.06 }] });
  for (const z of [-0.18, 0.18]) cyl(b, 'x', 0.07, -2.38, -2.28, BLK, [0, 0.9, z], 10);
  b.box([-2.29, 0.72, 0], [0.01, 0.16, 0.5], YEL, 0.01);
}, 'Caja de conexiones', { sym: 180 });
const gland = part([-2.11, 1.18, 0.18], Y, 'mono', 0.06, BLK, (b) => {
  b.prism('y', [...Array(6)].map((_, k) => { const a = (k / 6) * Math.PI * 2; return [-2.11 + Math.cos(a) * 0.1, -(0.18 + Math.sin(a) * 0.1)]; }), 1.18, 1.26, STD, 0.01);
  cyl(b, 'y', 0.07, 1.26, 1.36, BLK, [-2.11, 0, 0.18], 12);
  b.pipe([[-2.11, 1.36, 0.18], [-2.11, 1.5, 0.18], [-2.3, 1.62, 0.18], [-2.55, 1.6, 0.18]], 0.05, BLK, { seg: 16, radial: 8 });
}, 'Prensacables', { sym: 0 });
const stopJ1 = part([0.85, TUR.y1, 0.55], Y, 'mono', 0.07, YEL, (b) => {
  box3(b, [0.71, 0.99], [TUR.y1, TUR.y1 + 0.22], [0.43, 0.67], BLK, { r: 0.04, axis: 'y' });
  for (let k = 0; k < 3; k++) b.prism('y', [[0.71 + k * 0.1, -0.43], [0.76 + k * 0.1, -0.43], [0.81 + k * 0.1, -0.67], [0.76 + k * 0.1, -0.67]], TUR.y1 + 0.22, TUR.y1 + 0.225, YEL, 0.0);
}, 'Tope mecánico J1', { sym: 0 });
const beacon = part([1.05, TUR.y1, -0.95], Y, 'mono', 0.08, DG2, (b) => {
  cyl(b, 'y', 0.09, TUR.y1, 2.75, STD, [1.05, 0, -0.95], 12);
  [[0x27c46e, 2.75], [0xffb020, 2.93], [0xff4646, 3.11]].forEach(([c, y]) => b.lathe('y', [[0, y], [0.13, y], [0.13, y + 0.17], [0, y + 0.17]], c, { seg: 18, center: [1.05, 0, -0.95] }));
  b.lathe('y', [[0, 3.28], [0.13, 3.28], [0.08, 3.36], [0, 3.37]], DG2, { seg: 18, center: [1.05, 0, -0.95] });
}, 'Baliza de estado', { sym: 0 });

// ----------------------------------------------------------------- 2. HOMBRO
const COL = { z0: -1.4, z1: -0.48 };
const colOutline = hullOf([[0, SY, 0.85], [M2C[0], SY, 0.52]], [[-1.35, 2.5], [0.85, 2.5], [0.85, 2.7], [-1.35, 2.7]]);
const column = part([0, TUR.y1, -0.94], Y, 'key2', 0.26, YEL, (b) => {
  b.slab('z', colOutline, COL.z0, COL.z1, YEL, {
    bevel: 0.08,
    sockets: [
      { id: 'red2', at: [0, SY, COL.z1], face: 'top', ref: X, pattern: 'quad', s: 0.25 },
      { id: 'bear2', at: [0, SY + 0.69, COL.z1], face: 'top', ref: X, pattern: 'mono', s: 0.06 },
      { id: 'gear2', at: [0, SY - 0.38, COL.z0], face: 'bottom', ref: X, pattern: 'mono', s: 0.08 },
      { id: 'mot2', at: [-1.15, SY - 0.3, COL.z0], face: 'bottom', ref: X, pattern: 'duo', s: 0.08 },
      { id: 'guard2', at: [0.62, 2.8, COL.z0], face: 'bottom', ref: X, pattern: 'mono', s: 0.06 },
    ],
  });
  // nervios de fundición y franja negra del tope
  b.prism('z', [[-0.3, 2.55], [0.3, 2.55], [0.3, 2.62], [-0.3, 2.62]], COL.z1, COL.z1 + 0.02, BLK, 0.0);
}, 'Columna del hombro');
const red2 = part([0, SY, COL.z1], Z, 'quad', 0.25, ST, (b) => {
  discSlab(b, 'z', S3, 0.55, COL.z1, -0.02, ST, [{ id: 'arm', at: [0, SY, -0.02], pattern: 'key2', s: 0.25 }], { n: 40 });
}, 'Reductor del hombro (J2)', { sym: 90 });
const bear2 = part([0, SY + 0.69, COL.z1], Z, 'mono', 0.06, ST, (b) => {
  bearingVis(b, 'z', S3, 0.58, 0.8, COL.z1 + 0.01, -0.3);
}, 'Rodamiento del hombro', { sym: 0 });
const gear2 = part([0, SY - 0.38, COL.z0], NZ, 'mono', 0.08, ST, (b) => {
  gear(b, 'z', S3, G.g2.R, G.g2.n, -1.6, -1.42, ST, { phase: 0 });
  ringAround(b, 'z', S3, 0.12, 0.3, -1.64, -1.6, STD);
}, 'Engranaje de entrada J2', { sym: 0 });
// subconjunto: servomotor del hombro
const M2Z = [-2.52, -1.62];
const motor2Root = () => elecRoot((b) => {
  discSlab(b, 'z', [M2C[0], M2C[1], 0], 0.34, M2Z[0], M2Z[1], DG, [
    { id: 'pin', at: [M2C[0], M2C[1], M2Z[1]], pattern: 'tri', s: 0.12 },
    { id: 'brake', at: [M2C[0], M2C[1], M2Z[0]], face: 'bottom', pattern: 'quad', s: 0.12 },
  ], { n: 32 });
  for (let k = 0; k < 6; k++) b.tube('z', 0.34, 0.37, -2.42 + k * 0.12, -2.37 + k * 0.12, DG2, { center: [M2C[0], M2C[1], 0], seg: 28 });
  b.ringPrism('z', [[-1.2, SY - 0.4], [-0.4, SY - 0.4], [-0.4, SY + 0.4], [-1.2, SY + 0.4]], ring2(M2C[0], M2C[1], 0.24, 24), -1.75, M2Z[1], DG2, 0.03);
  box3(b, [-1.22, -1.08], [SY - 0.37, SY - 0.23], [M2Z[1], -1.42], STD, { r: 0.02, axis: 'z' });
}, { name: 'Servomotor del hombro', sym: 0 }, [{ id: 'mount', at: [-1.15, SY - 0.3, COL.z0], n: [0, 0, -1], ref: X, pattern: 'duo', s: 0.08, color: DG2 }]);
const pin2 = part([M2C[0], M2C[1], M2Z[1]], Z, 'tri', 0.12, ST, (b) => {
  gear(b, 'z', [M2C[0], M2C[1], 0], G.p2.R, G.p2.n, -1.6, -1.42, ST, { phase: PH.p2 });
  cyl(b, 'z', 0.08, M2Z[1], -1.6, STD, [M2C[0], M2C[1], 0], 12);
}, 'Piñón del motor J2', { sym: 0 });
const brake2 = part([M2C[0], M2C[1], M2Z[0]], NZ, 'quad', 0.12, BLK, (b) => {
  discSlab(b, 'z', [M2C[0], M2C[1], 0], 0.3, -2.98, M2Z[0], BLK, [{ id: 'conn', at: [M2C[0], M2C[1], -2.98], face: 'bottom', pattern: 'mono', s: 0.08 }]);
  b.tube('z', 0.3, 0.32, -2.7, -2.64, YEL, { center: [M2C[0], M2C[1], 0], seg: 28 });
}, 'Freno y encoder', { sym: 90 });
const conn2 = part([M2C[0], M2C[1], -2.98], NZ, 'mono', 0.08, DG2, (b) => {
  cyl(b, 'z', 0.12, -3.16, -2.98, DG2, [M2C[0], M2C[1], 0], 14);
  cyl(b, 'z', 0.08, -3.24, -3.16, ST, [M2C[0], M2C[1], 0], 14);
}, 'Conector del motor', { sym: 0 });
const MOTOR2 = {
  id: 'S2', name: 'Servomotor del hombro', root: motor2Root, mount: { part: 'root', plug: 'mount' }, show: { dir: [-0.6, 0.4, -1] }, showDur: 1.8, zoom: 1.5,
  steps: [
    // el servomotor es chico y se mira de punta: la cámara más cerca
    { id: 'pin', name: 'Piñón del motor J2', make: pin2, host: { part: 'root', socket: 'pin' }, zoomMax: 0.13 },
    { id: 'brake', name: 'Freno y encoder', make: brake2, host: { part: 'root', socket: 'brake' }, zoomMax: 0.13 },
    { id: 'conn', name: 'Conector del motor', make: conn2, host: { part: 'brake', socket: 'conn' }, zoomMax: 0.13 },
  ],
};
const guard2 = part([0.62, 2.8, COL.z0], NZ, 'mono', 0.06, YEL, (b) => {
  const out = hullOf([[0, SY, 0.68], [M2C[0], SY, 0.5], [0.62, 2.8, 0.14]]);
  b.ringPrism('z', out, ring2(M2C[0], M2C[1], 0.38, 32), -1.86, -1.78, YEL, 0.02);
  box3(b, [0.55, 0.69], [2.73, 2.87], [-1.78, COL.z0], STD, { r: 0.02, axis: 'z' });
}, 'Cubierta de engranajes J2', { sym: 0 });
const bracket = part([-1.1, TUR.y1, 0.6], Y, 'duo', 0.1, DG2, (b) => {
  box3(b, [-1.2, -1.0], [TUR.y1, 2.62], [0.5, 0.7], DG2, { r: 0.03, axis: 'y' });
  box3(b, [-1.26, -0.94], [2.6, 3.06], [0.3, 0.76], DG2, { r: 0.05, sockets: [{ id: 'h1', face: '+z', at: [-1.1, 2.83, 0.76], pattern: 'mono', s: 0.07 }] });
}, 'Soporte de cables', { sym: 180 });

// ----------------------------------------------------------------- 3. BRAZO SUPERIOR (subconjunto)
const ARM = { z0: 0, z1: 0.46 };
const armOutline = hullOf([[0, SY, 0.78], [0, EY, 0.6], [M3C[0], EY, 0.5]]);
const xEdge = (y, s) => s * (0.78 + ((0.6 - 0.78) * (y - SY)) / (EY - SY));
const armRoot = () => elecRoot((b) => {
  b.slab('z', armOutline, ARM.z0, ARM.z1, YEL, {
    bevel: 0.06,
    sockets: [
      { id: 'cap', at: [0, SY, ARM.z1], face: 'top', ref: X, pattern: 'tri', s: 0.16 },
      { id: 'red3', at: [0, EY, ARM.z1], face: 'top', ref: X, pattern: 'quad', s: 0.22 },
      { id: 'bear3', at: [-0.59, EY, ARM.z1], face: 'top', ref: X, pattern: 'mono', s: 0.06 },
      { id: 'ribF', at: [xEdge(4.9, 1) - 0.12, 4.9, ARM.z1], face: 'top', ref: X, pattern: 'mono', s: 0.06 },
      { id: 'ribR', at: [xEdge(4.9, -1) + 0.12, 4.9, ARM.z1], face: 'top', ref: X, pattern: 'mono', s: 0.06 },
      { id: 'chan', at: [0, 4.9, ARM.z1], face: 'top', ref: X, pattern: 'duo', s: 0.08 },
      { id: 'cover', at: [0.3, 4.3, ARM.z1], face: 'top', ref: X, pattern: 'mono', s: 0.06 },
      { id: 'gear3', at: [0, EY - 0.36, ARM.z0], face: 'bottom', ref: X, pattern: 'mono', s: 0.08 },
      { id: 'mot3', at: [-1.05, EY - 0.28, ARM.z0], face: 'bottom', ref: X, pattern: 'duo', s: 0.08 },
      { id: 'guard3', at: [M3C[0], EY + 0.45, ARM.z0], face: 'bottom', ref: X, pattern: 'mono', s: 0.05 },
    ],
  });
  // pestaña del conducto exterior (cara trasera)
  box3(b, [-1.1, -0.64], [4.4, 4.7], [0.06, 0.4], DG2, { r: 0.04, sockets: [{ id: 'duct', face: '-x', at: [-1.1, 4.55, 0.23], pattern: 'mono', s: 0.07 }] });
  // nervio de fundición en la cara trasera (-z)
  b.prism('z', [[-0.18, SY + 0.7], [0.18, SY + 0.7], [0.12, EY - 0.6], [-0.12, EY - 0.6]], -0.05, ARM.z0, DG2, 0.02);
}, { name: 'Núcleo del brazo superior', sym: 0 }, [{ id: 'mount', at: [0, SY, -0.02], n: [0, 0, 1], ref: X, pattern: 'key2', s: 0.25, color: DG2 }]);
const RIBY = [SY + 0.62, EY - 0.75];
const rib = (s) => part([xEdge(4.9, s) - s * 0.12, 4.9, ARM.z1], Z, 'mono', 0.06, YEL, (b) => {
  const pts = [[xEdge(RIBY[0], s), RIBY[0]], [xEdge(RIBY[1], s), RIBY[1]], [xEdge(RIBY[1], s) - s * 0.24, RIBY[1]], [xEdge(RIBY[0], s) - s * 0.24, RIBY[0]]];
  b.prism('z', pts, ARM.z1, 0.74, YEL, 0.05);
}, s > 0 ? 'Refuerzo delantero' : 'Refuerzo trasero', { sym: 0 });
const chan = part([0, 4.9, ARM.z1], Z, 'duo', 0.08, BLK, (b) => {
  box3(b, [-0.18, 0.18], [RIBY[0] + 0.1, RIBY[1] - 0.1], [ARM.z1, 0.6], BLK, { r: 0.04, axis: 'z' });
  for (const x of [-0.08, 0.0, 0.08]) b.pipe([[x, RIBY[0] + 0.15, 0.62], [x, RIBY[1] - 0.15, 0.62]], 0.03, [0xff4646, 0x2f6fe0, 0x27c46e][Math.round(x / 0.08) + 1], { seg: 2, radial: 6 });
}, 'Canal interno de cables', { sym: 180 });
const armCover = part([0.3, 4.3, ARM.z1], Z, 'mono', 0.06, YEL, (b) => {
  box3(b, [0.24, 0.36], [4.24, 4.36], [ARM.z1, 0.66], YELD, { r: 0.02, axis: 'z' });
  const pts = [[xEdge(RIBY[0], -1) + 0.26, RIBY[0] + 0.04], [xEdge(RIBY[0], 1) - 0.26, RIBY[0] + 0.04], [xEdge(RIBY[1], 1) - 0.26, RIBY[1] - 0.04], [xEdge(RIBY[1], -1) + 0.26, RIBY[1] - 0.04]];
  b.prism('z', pts, 0.66, 0.74, YEL, 0.04);
  b.prism('z', [[-0.3, 4.5], [0.3, 4.5], [0.3, 5.25], [-0.3, 5.25]], 0.74, 0.75, BLK, 0.0);
  b.prism('z', [[-0.24, 4.6], [0.24, 4.6], [0.24, 4.7], [-0.24, 4.7]], 0.75, 0.755, YEL, 0.0);
}, 'Cubierta del brazo', { sym: 0 });
const hubCap = part([0, SY, ARM.z1], Z, 'tri', 0.16, YEL, (b) => {
  b.lathe('z', [[0, ARM.z1], [0.6, ARM.z1], [0.62, ARM.z1 + 0.06], [0.56, ARM.z1 + 0.2], [0.3, ARM.z1 + 0.26], [0, ARM.z1 + 0.27]], YEL, { seg: 40, center: S3 });
  b.tube('z', 0.4, 0.44, ARM.z1 + 0.22, ARM.z1 + 0.25, BLUE, { center: S3, seg: 40 });
}, 'Tapa del cubo del hombro', { sym: 0 });
const DUCT_X = -1.4, DUCT_Z = 0.23;
const armDuct = part([-1.1, 4.55, 0.23], NX, 'mono', 0.07, BLK, (b) => {
  box3(b, [-1.31, -1.12], [4.45, 4.65], [0.11, 0.35], DG2, { r: 0.03, axis: 'x' });
  b.pipe([[DUCT_X, 4.3, DUCT_Z], [DUCT_X, 5.6, DUCT_Z]], 0.1, BLK, { seg: 2, radial: 12 });
  for (let k = 0; k < 7; k++) b.tube('y', 0.1, 0.115, 4.36 + k * 0.17, 4.4 + k * 0.17, DG2, { center: [DUCT_X, 0, DUCT_Z], seg: 14 });
  box3(b, [DUCT_X - 0.17, DUCT_X + 0.17], [5.6, 6.06], [0.06, 0.4], DG2, { r: 0.05, sockets: [{ id: 'h2', face: '+y', at: [DUCT_X, 6.06, DUCT_Z], pattern: 'mono', s: 0.07 }] });
}, 'Conducto del brazo', { sym: 0 });
const ARM_SUB = {
  id: 'U', name: 'Brazo superior', root: armRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.6, 0.3, 1] }, showDur: 2.0, zoom: 1.5,
  steps: [
    { id: 'chan', name: 'Canal interno de cables', make: chan, host: { part: 'root', socket: 'chan' } },
    { id: 'ribF', name: 'Refuerzo delantero', make: rib(1), host: { part: 'root', socket: 'ribF' } },
    { id: 'ribR', name: 'Refuerzo trasero', make: rib(-1), host: { part: 'root', socket: 'ribR' } },
    { id: 'cover', name: 'Cubierta del brazo', make: armCover, host: { part: 'root', socket: 'cover' } },
    { id: 'cap', name: 'Tapa del cubo del hombro', make: hubCap, host: { part: 'root', socket: 'cap' } },
    { id: 'duct', name: 'Conducto del brazo', make: armDuct, host: { part: 'root', socket: 'duct' } },
  ],
};

// ----------------------------------------------------------------- 4. CODO Y ANTEBRAZO
const red3 = part([0, EY, ARM.z1], Z, 'quad', 0.22, ST, (b) => {
  discSlab(b, 'z', E3, 0.48, ARM.z1, 0.92, ST, [{ id: 'fore', at: [0, EY, 0.92], pattern: 'key2', s: 0.24 }], { n: 40 });
}, 'Reductor del codo (J3)', { sym: 90 });
const bear3 = part([-0.59, EY, ARM.z1], Z, 'mono', 0.06, ST, (b) => bearingVis(b, 'z', E3, 0.5, 0.68, ARM.z1 + 0.01, 0.62), 'Rodamiento del codo', { sym: 0 });
const gear3 = part([0, EY - 0.36, 0], NZ, 'mono', 0.08, ST, (b) => {
  gear(b, 'z', E3, G.g3.R, G.g3.n, -0.2, -0.02, ST, { phase: 0 });
  ringAround(b, 'z', E3, 0.1, 0.26, -0.24, -0.2, STD);
}, 'Engranaje del codo', { sym: 0 });
const M3Z = [-0.9, -0.22];
const motor3 = part([-1.05, EY - 0.28, 0], NZ, 'duo', 0.08, DG, (b) => {
  discSlab(b, 'z', [M3C[0], M3C[1], 0], 0.3, M3Z[0], M3Z[1], DG, [{ id: 'enc', at: [M3C[0], M3C[1], M3Z[0]], face: 'bottom', pattern: 'mono', s: 0.08 }], { n: 28 });
  for (let k = 0; k < 4; k++) b.tube('z', 0.3, 0.32, -0.84 + k * 0.13, -0.79 + k * 0.13, DG2, { center: [M3C[0], M3C[1], 0], seg: 24 });
  box3(b, [-1.11, -0.39], [EY - 0.36, EY + 0.36], [-0.34, M3Z[1]], DG2, { r: 0.07, axis: 'z' });
  box3(b, [-1.11, -0.99], [EY - 0.34, EY - 0.22], [M3Z[1], -0.02], STD, { r: 0.02, axis: 'z' });
  gear(b, 'z', [M3C[0], M3C[1], 0], G.p3.R, G.p3.n, -0.2, -0.02, ST, { phase: PH.p3 });
}, 'Motor del codo', { sym: 0 });
const enc3 = part([M3C[0], M3C[1], M3Z[0]], NZ, 'mono', 0.08, BLK, (b) => {
  cyl(b, 'z', 0.26, -1.12, M3Z[0], BLK, [M3C[0], M3C[1], 0], 24);
  b.tube('z', 0.26, 0.28, -1.0, -0.96, YEL, { center: [M3C[0], M3C[1], 0], seg: 24 });
}, 'Encoder del codo', { sym: 0 });
const guard3 = part([M3C[0], EY + 0.45, 0], NZ, 'mono', 0.05, YEL, (b) => {
  const out = hullOf([[0, EY, 0.62], [M3C[0], EY, 0.46], [M3C[0], EY + 0.45, 0.1]]);
  b.ringPrism('z', out, ring2(M3C[0], M3C[1], 0.35, 32), -0.48, -0.4, YEL, 0.02);
  box3(b, [M3C[0] - 0.06, M3C[0] + 0.06], [EY + 0.39, EY + 0.51], [-0.4, 0], STD, { r: 0.02, axis: 'z' });
}, 'Cubierta del codo', { sym: 0 });

// subconjunto: antebrazo
const FO = { z0: 0.94, z1: 1.54 };
const foreOutline = hullOf([[0, EY, 0.62], [-0.75, EY, 0.5]], [[0.4, EY - 0.6], [0.4, EY + 0.6]]);
const FB = { x0: 0.38, x1: 2.0 };
const foreRoot = () => elecRoot((b) => {
  b.slab('z', foreOutline, FO.z0, FO.z1, YEL, {
    bevel: 0.07,
    sockets: [
      { id: 'cw', at: [-0.75, EY, FO.z1], face: 'top', ref: X, pattern: 'mono', s: 0.1 },
      { id: 'rcap', at: [0, EY, FO.z1], face: 'top', ref: X, pattern: 'tri', s: 0.14 },
    ],
  });
  // cajón del antebrazo: piso, paredes laterales y pared delantera (abierto arriba)
  box3(b, [FB.x0, FB.x1], [EY - 0.6, EY - 0.48], [FO.z0, FO.z1], YEL, { r: 0.04, axis: 'z' });
  for (const [z0, z1] of [[FO.z0, FO.z0 + 0.1], [FO.z1 - 0.1, FO.z1]]) box3(b, [FB.x0, FB.x1], [EY - 0.6, EY + 0.6], [z0, z1], YEL, { r: 0.04, axis: 'z' });
  discSlab(b, 'x', [0, EY, ZF], 0.64, FB.x1, 2.46, YEL, [
    { id: 'red4', at: [2.46, EY, ZF], pattern: 'quad', s: 0.2 },
    { id: 'bear4', at: [2.46, EY + 0.535, ZF], pattern: 'mono', s: 0.05 },
  ], { n: 40 });
  // pestañas internas (soporte, motor y tapa) y pestaña del conducto superior
  for (const [id, x, z, pat, s] of [['sup', 1.6, ZF, 'mono', 0.07], ['mot4', 1.0, ZF, 'duo', 0.08], ['cov', 1.85, ZF - 0.14, 'mono', 0.05]]) {
    box3(b, [x - 0.12, x + 0.12], [EY - 0.48, EY - 0.02], [z - 0.12, z + 0.12], YELD, { r: 0.03, sockets: [{ id, face: '+y', at: [x, EY - 0.02, z], pattern: pat, s }] });
  }
  box3(b, [-0.3, 0.1], [EY + 0.3, EY + 0.76], [ZF - 0.15, ZF + 0.15], YELD, { r: 0.04, sockets: [{ id: 'duct', face: '+y', at: [-0.1, EY + 0.76, ZF], pattern: 'mono', s: 0.07 }] });
}, { name: 'Carcasa del antebrazo', sym: 0 }, [{ id: 'mount', at: [0, EY, 0.92], n: [0, 0, 1], ref: X, pattern: 'key2', s: 0.24, color: YELD }]);
const support4 = part([1.6, EY - 0.02, ZF], Y, 'mono', 0.07, DG2, (b) => {
  const out = [yzc(EY - 0.02, ZF - 0.2), yzc(EY - 0.02, ZF + 0.2), yzc(EY + 0.24, ZF + 0.2), yzc(EY + 0.24, ZF - 0.2)];
  const groove = [];
  for (let i = 0; i <= 10; i++) { const t = Math.PI + (i / 10) * Math.PI; groove.push(yzc(EY + 0.24 + Math.sin(t) * 0.1, ZF + Math.cos(t) * 0.1)); }
  b.prism('x', [out[0], out[1], out[2], yzc(EY + 0.24, ZF + 0.1), ...groove.reverse(), yzc(EY + 0.24, ZF - 0.1), out[3]].reverse(), 1.5, 1.7, DG2, 0.02);
}, 'Soporte interno del eje', { sym: 0 });
const motor4 = part([1.0, EY - 0.02, ZF], Y, 'duo', 0.08, DG, (b) => {
  box3(b, [0.82, 1.18], [EY + 0.0, EY + 0.06], [ZF - 0.17, ZF + 0.17], DG2, { r: 0.02, axis: 'y' });
  cyl(b, 'x', 0.18, 0.72, 1.32, DG, [0, EY + 0.26, ZF], 24);
  for (let k = 0; k < 4; k++) b.tube('x', 0.18, 0.195, 0.78 + k * 0.14, 0.83 + k * 0.14, DG2, { center: [0, EY + 0.26, ZF], seg: 20 });
  cyl(b, 'x', 0.08, 1.32, 1.98, ST, [0, EY + 0.24, ZF], 12);
  cyl(b, 'x', 0.15, 0.65, 0.72, BLK, [0, EY + 0.26, ZF], 18);
}, 'Motor J4 con eje', { sym: 180 });
const foreCover = part([1.85, EY - 0.02, ZF - 0.14], Y, 'mono', 0.05, YEL, (b) => {
  box3(b, [1.8, 1.9], [EY - 0.02, EY + 0.6], [ZF - 0.19, ZF - 0.09], YELD, { r: 0.02, axis: 'y' });
  box3(b, [FB.x0 + 0.02, FB.x1 - 0.02], [EY + 0.6, EY + 0.68], [FO.z0 + 0.02, FO.z1 - 0.02], YEL, { r: 0.05, axis: 'y' });
  b.prism('y', [[0.7, -(ZF - 0.22)], [1.6, -(ZF - 0.22)], [1.6, -(ZF + 0.22)], [0.7, -(ZF + 0.22)]], EY + 0.68, EY + 0.69, BLK, 0.0);
}, 'Cubierta del antebrazo', { sym: 0 });
const counterweight = part([-0.75, EY, FO.z1], Z, 'mono', 0.1, DG, (b) => {
  b.lathe('z', [[0, FO.z1], [0.3, FO.z1], [0.32, FO.z1 + 0.06], [0.28, FO.z1 + 0.22], [0, FO.z1 + 0.24]], DG, { seg: 36, center: [-0.75, EY, 0] });
}, 'Contrapeso', { sym: 0 });
const rearCap = part([0, EY, FO.z1], Z, 'tri', 0.14, YEL, (b) => {
  b.lathe('z', [[0, FO.z1], [0.41, FO.z1], [0.43, FO.z1 + 0.05], [0.34, FO.z1 + 0.18], [0, FO.z1 + 0.2]], YEL, { seg: 40, center: E3 });
  b.tube('z', 0.24, 0.28, FO.z1 + 0.15, FO.z1 + 0.18, BLUE, { center: E3, seg: 36 });
}, 'Tapa del codo', { sym: 0 });
const FD = { y: EY + 0.85, x0: -0.15, x1: 1.62 };
const foreDuct = part([-0.1, EY + 0.76, ZF], Y, 'mono', 0.07, BLK, (b) => {
  box3(b, [-0.2, 0.0], [EY + 0.76, FD.y], [ZF - 0.1, ZF + 0.1], DG2, { r: 0.03, axis: 'y' });
  b.pipe([[FD.x0, FD.y, ZF], [FD.x1, FD.y, ZF]], 0.1, BLK, { seg: 2, radial: 12 });
  for (let k = 0; k < 8; k++) b.tube('x', 0.1, 0.115, 0.0 + k * 0.2, 0.05 + k * 0.2, DG2, { center: [0, FD.y, ZF], seg: 14 });
  box3(b, [FD.x1, 2.08], [EY + 0.7, EY + 1.0], [ZF - 0.15, ZF + 0.15], DG2, { r: 0.05, sockets: [{ id: 'h3', face: '+x', at: [2.08, FD.y, ZF], pattern: 'mono', s: 0.07 }] });
}, 'Conducto del antebrazo', { sym: 0 });
const FORE_SUB = {
  id: 'F', name: 'Antebrazo', root: foreRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.5, 0.6, 1] }, showDur: 2.0, zoom: 1.5,
  steps: [
    { id: 'sup', name: 'Soporte interno del eje', make: support4, host: { part: 'root', socket: 'sup' } },
    { id: 'mot4', name: 'Motor J4 con eje', make: motor4, host: { part: 'root', socket: 'mot4' } },
    { id: 'cov', name: 'Cubierta del antebrazo', make: foreCover, host: { part: 'root', socket: 'cov' } },
    { id: 'cw', name: 'Contrapeso', make: counterweight, host: { part: 'root', socket: 'cw' } },
    { id: 'rcap', name: 'Tapa del codo', make: rearCap, host: { part: 'root', socket: 'rcap' } },
    { id: 'duct', name: 'Conducto del antebrazo', make: foreDuct, host: { part: 'root', socket: 'duct' } },
  ],
};
const red4 = part([2.46, EY, ZF], X, 'quad', 0.2, ST, (b) => {
  discSlab(b, 'x', [0, EY, ZF], 0.45, 2.46, 2.92, ST, [{ id: 'wrist', at: [2.92, EY, ZF], pattern: 'key2', s: 0.22 }], { n: 36 });
}, 'Reductor de muñeca (J4)', { sym: 90 });
const bear4 = part([2.46, EY + 0.535, ZF], X, 'mono', 0.05, ST, (b) => bearingVis(b, 'x', [0, EY, ZF], 0.47, 0.6, 2.47, 2.62), 'Rodamiento J4', { sym: 0 });

// ----------------------------------------------------------------- 5. MUÑECA (subconjunto)
const PRA = { z0: ZF - 0.78, z1: ZF - 0.32 }, PRB = { z0: ZF + 0.32, z1: ZF + 0.78 };
const prongOutline = hullOf([[WX, EY, 0.42]], [[3.38, EY - 0.42], [3.38, EY + 0.42]]);
const prongOutlineB = hullOf([[WX, EY, 0.42]], [[3.42, EY - 0.42], [3.42, EY + 0.42]]);
const wristRoot = () => elecRoot((b) => {
  box3(b, [2.94, 3.4], [EY - 0.45, EY + 0.45], [ZF - 0.8, ZF + 0.8], YEL, { r: 0.12, sockets: [{ id: 'pB', face: '+x', at: [3.4, EY, ZF + 0.55], pattern: 'duo', s: 0.08 }] });
  b.slab('z', prongOutline, PRA.z0, PRA.z1, YEL, {
    bevel: 0.06,
    sockets: [
      { id: 'body5', at: [WX, EY, PRA.z1], face: 'top', ref: X, pattern: 'quad', s: 0.18 },
      { id: 'cap5', at: [WX, EY + 0.22, PRA.z0], face: 'bottom', ref: X, pattern: 'mono', s: 0.05 },
    ],
  });
  b.tube('x', 0.42, 0.46, 3.1, 3.18, BLUE, { center: [0, EY, ZF], seg: 36 });
}, { name: 'Horquilla de muñeca', sym: 0 }, [{ id: 'mount', at: [2.92, EY, ZF], n: [1, 0, 0], ref: Y, pattern: 'key2', s: 0.22, color: YELD }]);
const cap5 = part([WX, EY + 0.22, PRA.z0], NZ, 'mono', 0.05, DG2, (b) => {
  b.lathe('z', [[0, PRA.z0], [0.36, PRA.z0], [0.36, PRA.z0 - 0.06], [0.24, PRA.z0 - 0.16], [0, PRA.z0 - 0.17]].map(([r, w]) => [r, w]).reverse().map(([r, w]) => [r, w]), DG2, { seg: 32, center: [WX, EY, 0] });
}, 'Tapa del reductor J5', { sym: 0 });
const B5 = { z0: ZF - 0.3, z1: ZF + 0.3 };
const body5 = part([WX, EY, PRA.z1], Z, 'quad', 0.18, YEL, (b) => {
  b.slab('z', hullOf([[WX, EY, 0.4]], [[3.94, EY - 0.36], [3.94, EY + 0.36]]), B5.z0, B5.z1, YEL, { bevel: 0.06 });
  box3(b, [3.94, 4.42], [EY - 0.36, EY + 0.36], [ZF - 0.28, ZF + 0.28], YEL, { r: 0.1, sockets: [{ id: 'fl6', face: '+x', at: [4.42, EY, ZF], pattern: 'quad', s: 0.16 }] });
  b.box([4.18, EY + 0.365, ZF], [0.36, 0.01, 0.3], BLUE, 0.003);
}, 'Cuerpo de muñeca (J5)', { sym: 0 });
const prongB = part([3.4, EY, ZF + 0.55], X, 'duo', 0.08, YEL, (b) => {
  b.slab('z', prongOutlineB, PRB.z0, PRB.z1, YEL, { bevel: 0.06, sockets: [{ id: 'mot5', at: [WX, EY, PRB.z1], face: 'top', ref: X, pattern: 'tri', s: 0.12 }] });
  box3(b, [3.4, 3.46], [EY - 0.12, EY + 0.12], [ZF + 0.43, ZF + 0.67], YELD, { r: 0.02, axis: 'x' });
}, 'Tapa lateral de muñeca', { sym: 0 });
const motor5 = part([WX, EY, PRB.z1], Z, 'tri', 0.12, DG, (b) => {
  cyl(b, 'z', 0.3, PRB.z1, PRB.z1 + 0.34, DG, [WX, EY, 0], 28);
  for (let k = 0; k < 3; k++) b.tube('z', 0.3, 0.32, PRB.z1 + 0.06 + k * 0.09, PRB.z1 + 0.1 + k * 0.09, DG2, { center: [WX, EY, 0], seg: 24 });
  cyl(b, 'z', 0.2, PRB.z1 + 0.34, PRB.z1 + 0.42, BLK, [WX, EY, 0], 20);
}, 'Motor J5', { sym: 0 });
const flange6 = part([4.42, EY, ZF], X, 'quad', 0.16, ST, (b) => {
  discSlab(b, 'x', [0, EY, ZF], 0.3, 4.42, 4.88, ST, [{ id: 'tool', at: [4.88, EY, ZF], pattern: 'key2', s: 0.18 }], { n: 32 });
}, 'Brida de herramienta (J6)', { sym: 90 });
const WRIST_SUB = {
  id: 'W', name: 'Muñeca', root: wristRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [1, 0.5, 0.8] }, showDur: 1.8, zoom: 1.4,
  steps: [
    { id: 'cap5', name: 'Tapa del reductor J5', make: cap5, host: { part: 'root', socket: 'cap5' } },
    { id: 'body5', name: 'Cuerpo de muñeca (J5)', make: body5, host: { part: 'root', socket: 'body5' } },
    { id: 'pB', name: 'Tapa lateral de muñeca', make: prongB, host: { part: 'root', socket: 'pB' } },
    { id: 'mot5', name: 'Motor J5', make: motor5, host: { part: 'pB', socket: 'mot5' } },
    { id: 'fl6', name: 'Brida de herramienta (J6)', make: flange6, host: { part: 'body5', socket: 'fl6' } },
  ],
};

// ----------------------------------------------------------------- 6. PINZA (subconjunto)
const GX = { b0: 4.9, b1: 5.42, mid: 5.16 }, GPIN = 0.15;
const RK = { y0: EY + 0.84, y1: EY + 0.94 };
const gripRoot = () => elecRoot((b) => {
  box3(b, [GX.b0, GX.b1], [EY - 0.36, EY + 0.36], [ZF - 0.55, ZF + 0.55], DG, {
    r: 0.1,
    sockets: [
      { id: 'fR', face: '+z', at: [GX.mid, EY, ZF + 0.55], pattern: 'duo', s: 0.12 },
      { id: 'fL', face: '-z', at: [GX.mid, EY, ZF - 0.55], pattern: 'duo', s: 0.12 },
    ],
  });
  box3(b, [GX.b0 + 0.02, GX.b1 - 0.02], [EY + 0.36, EY + 0.82], [ZF - 0.4, ZF + 0.4], DG, {
    r: 0.06,
    sockets: [
      { id: 'pin', face: '+y', at: [GX.mid, EY + 0.82, ZF], pattern: 'tri', s: 0.1 },
      { id: 'conn', face: '+y', at: [GX.mid, EY + 0.82, ZF + 0.4 - 0.08], pattern: 'mono', s: 0.05 },
      { id: 'cover', face: '+y', at: [GX.mid, EY + 0.82, ZF - 0.32], pattern: 'mono', s: 0.05 },
    ],
  });
  box3(b, [GX.b0 + 0.02, GX.b1 - 0.02], [EY - 0.82, EY - 0.36], [ZF - 0.4, ZF + 0.4], DG, {
    r: 0.06,
    sockets: [
      { id: 'act', face: '-y', at: [GX.mid, EY - 0.82, ZF], pattern: 'duo', s: 0.1 },
      { id: 'valve', face: '-y', at: [GX.mid + 0.14, EY - 0.82, ZF + 0.3], pattern: 'mono', s: 0.05 },
      { id: 'sens', face: '-y', at: [5.34, EY - 0.82, ZF - 0.3], pattern: 'mono', s: 0.04 },
    ],
  });
  b.prism('x', [yzc(EY - 0.3, ZF - 0.5), yzc(EY - 0.3, ZF + 0.5), yzc(EY + 0.3, ZF + 0.5), yzc(EY + 0.3, ZF - 0.5)], GX.b1, GX.b1 + 0.01, YEL, 0.0);
}, { name: 'Cuerpo de la pinza', sym: 0 }, [{ id: 'mount', at: [4.88, EY, ZF], n: [1, 0, 0], ref: Y, pattern: 'key2', s: 0.18, color: DG2 }]);
const gpin = part([GX.mid, EY + 0.82, ZF], Y, 'tri', 0.1, ST, (b) => {
  gear(b, 'y', [GX.mid, 0, ZF], GPIN, 10, RK.y0, RK.y1, ST, { phase: 0 });
  cyl(b, 'y', 0.05, EY + 0.82, RK.y0, STD, [GX.mid, 0, ZF], 10);
}, 'Piñón de apertura', { sym: 0 });
// dedo (s = +1 lado +z, -1 lado -z); en reposo los dedos están cerrados (cara interna a 0.06)
const JAW = { x0: 5.92, x1: 6.62 };
const finger = (s) => {
  const Z0 = (a, b2) => (s > 0 ? [ZF + a, ZF + b2] : [ZF - b2, ZF - a]);
  const rx = s > 0 ? GX.mid + 0.27 : GX.mid - 0.27;
  return part([GX.mid, EY, ZF + s * 0.55], s > 0 ? Z : NZ, 'duo', 0.12, ST, (b) => {
    box3(b, [4.95, 5.37], [EY - 0.3, EY + 0.3], Z0(0.57, 0.77), STD, { r: 0.05, axis: 'z' });
    box3(b, [5.37, JAW.x0 + 0.02], [EY - 0.2, EY + 0.2], Z0(0.57, 0.77), ST, { r: 0.04, axis: 'x' });
    box3(b, [JAW.x0, JAW.x1], [EY - 0.2, EY + 0.2], Z0(0.06, 0.77), ST, {
      r: 0.05, sockets: [{ id: 'pad', face: '+x', at: [JAW.x1, EY, ZF + s * 0.4], pattern: 'mono', s: 0.06 }],
    });
    // barra y cremallera hacia el piñón
    box3(b, [rx - 0.05, rx + 0.05], [EY + 0.3, RK.y1], Z0(0.6, 0.72), STD, { r: 0.02, axis: 'y' });
    const zA = s > 0 ? [ZF - 0.3, ZF + 0.72] : [ZF - 0.72, ZF + 0.3];
    box3(b, [rx - 0.05, rx + 0.05], [RK.y0, RK.y1], zA, STD, { r: 0.02, axis: 'z' });
    for (let k = 0; k < 9; k++) { const z = zA[0] + 0.06 + k * 0.11; box3(b, s > 0 ? [rx - 0.08, rx - 0.05] : [rx + 0.05, rx + 0.08], [RK.y0 + 0.02, RK.y1 - 0.02], [z, z + 0.05], ST, { r: 0.005, bevel: 0.004, axis: 'z' }); }
  }, s > 0 ? 'Dedo derecho' : 'Dedo izquierdo', { sym: 0 });
};
const pad = (s) => part([JAW.x1, EY, ZF + s * 0.4], X, 'mono', 0.06, BLK, (b) => {
  const zi = s > 0 ? [ZF + 0.025, ZF + 0.055] : [ZF - 0.055, ZF - 0.025];
  box3(b, [6.0, JAW.x1 + 0.04], [EY - 0.18, EY + 0.18], zi, BLK, { r: 0.01, bevel: 0.006, axis: 'z' });
  box3(b, [JAW.x1 + 0.01, JAW.x1 + 0.06], [EY - 0.18, EY + 0.18], s > 0 ? [ZF + 0.025, ZF + 0.5] : [ZF - 0.5, ZF - 0.025], BLK, { r: 0.02, axis: 'x' });
  for (let k = 0; k < 5; k++) b.box([6.06 + k * 0.12, EY, ZF + s * 0.025], [0.04, 0.32, 0.01], 0xff7a1a, 0.003);
}, s > 0 ? 'Almohadilla derecha' : 'Almohadilla izquierda', { sym: 0 });
const actuator = part([GX.mid, EY - 0.82, ZF], NY, 'duo', 0.1, ST, (b) => {
  box3(b, [GX.mid - 0.12, GX.mid + 0.12], [EY - 0.9, EY - 0.82], [ZF - 0.3, ZF + 0.1], STD, { r: 0.02, axis: 'y' });
  cyl(b, 'z', 0.13, ZF - 0.46, ZF + 0.2, ST, [GX.mid, EY - 1.03, 0], 18);
  cyl(b, 'z', 0.05, ZF + 0.2, ZF + 0.42, STD, [GX.mid, EY - 1.03, 0], 10);
  for (const z of [ZF - 0.46, ZF + 0.2]) cyl(b, 'z', 0.15, z - 0.02, z + 0.04, DG2, [GX.mid, EY - 1.03, 0], 18);
}, 'Actuador neumático', { sym: 180 });
const valve = part([GX.mid + 0.14, EY - 0.82, ZF + 0.3], NY, 'mono', 0.05, BLUE, (b) => {
  box3(b, [GX.mid + 0.02, GX.mid + 0.26], [EY - 1.0, EY - 0.82], [ZF + 0.22, ZF + 0.5], 0x2f6fe0, { r: 0.03, axis: 'y' });
  b.pipe([[GX.mid + 0.14, EY - 1.0, ZF + 0.36], [GX.mid + 0.14, EY - 1.1, ZF + 0.36], [GX.mid + 0.14, EY - 1.1, ZF + 0.29]], 0.025, BLK, { seg: 10, radial: 6 });
}, 'Válvula', { sym: 0 });
const gconn = part([GX.mid, EY + 0.82, ZF + 0.32], Y, 'mono', 0.05, DG2, (b) => {
  cyl(b, 'y', 0.06, EY + 0.82, EY + 0.85, DG2, [GX.mid, 0, ZF + 0.32], 12);
  discSlab(b, 'y', [GX.mid, 0, ZF + 0.32], 0.12, EY + 0.84, EY + 1.3, ST, [{ id: 'hose', at: [GX.mid, EY + 1.3, ZF + 0.32], pattern: 'mono', s: 0.07 }], { n: 20 });
}, 'Conector de la pinza', { sym: 0 });
const gcover = part([GX.mid, EY + 0.82, ZF - 0.32], Y, 'mono', 0.05, YEL, (b) => {
  box3(b, [GX.mid - 0.06, GX.mid + 0.06], [EY + 0.82, EY + 0.96], [ZF - 0.38, ZF - 0.26], YELD, { r: 0.02, axis: 'y' });
  b.ringPrism('y', [[GX.b0 - 0.02, -(ZF - 0.55)], [GX.b1 + 0.02, -(ZF - 0.55)], [GX.b1 + 0.02, -(ZF + 0.55)], [GX.b0 - 0.02, -(ZF + 0.55)]], ring2(GX.mid, -(ZF + 0.32), 0.16, 18), EY + 0.96, EY + 1.02, YEL, 0.02);
}, 'Tapa de la transmisión', { sym: 0 });
const sensor = part([5.34, EY - 0.82, ZF - 0.3], NY, 'mono', 0.04, DG2, (b) => {
  cyl(b, 'y', 0.05, EY - 1.04, EY - 0.82, DG2, [5.34, 0, ZF - 0.3], 10);
  cyl(b, 'y', 0.035, EY - 1.08, EY - 1.04, BLUE, [5.34, 0, ZF - 0.3], 10);
}, 'Sensor de presencia', { sym: 0 });
const GRIP_SUB = {
  id: 'Gp', name: 'Pinza', root: gripRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [1, 0.6, 0.7] }, showDur: 2.0, zoom: 1.3,
  steps: [
    { id: 'act', name: 'Actuador neumático', make: actuator, host: { part: 'root', socket: 'act' } },
    { id: 'valve', name: 'Válvula', make: valve, host: { part: 'root', socket: 'valve' } },
    { id: 'sens', name: 'Sensor de presencia', make: sensor, host: { part: 'root', socket: 'sens' } },
    { id: 'pin', name: 'Piñón de apertura', make: gpin, host: { part: 'root', socket: 'pin' } },
    { id: 'fR', name: 'Dedo derecho', make: finger(1), host: { part: 'root', socket: 'fR' } },
    { id: 'fL', name: 'Dedo izquierdo', make: finger(-1), host: { part: 'root', socket: 'fL' } },
    { id: 'conn', name: 'Conector de la pinza', make: gconn, host: { part: 'root', socket: 'conn' } },
    { id: 'cover', name: 'Tapa de la transmisión', make: gcover, host: { part: 'root', socket: 'cover' } },
    { id: 'padR', name: 'Almohadilla derecha', make: pad(1), host: { part: 'fR', socket: 'pad' } },
    { id: 'padL', name: 'Almohadilla izquierda', make: pad(-1), host: { part: 'fL', socket: 'pad' } },
  ],
};

// ----------------------------------------------------------------- mangueras flexibles
// Cada manguera: anclaje de salida (eslabón a) y de llegada (eslabón b), con su dirección. En reposo
// es la pieza que se encastra; en movimiento se recalcula la curva con los eslabones (Bézier).
const HOSES = [
  { id: 'h1', a: 1, p0: [-1.1, 2.83, 0.76], t0: [0, 0, 1], b: 2, p1: [DUCT_X, 4.27, DUCT_Z], t1: [0, 1, 0], k0: 0.5, k1: 0.6, plug: 0 },
  { id: 'h2', a: 2, p0: [DUCT_X, 6.06, DUCT_Z], t0: [0, 1, 0], b: 3, p1: [FD.x0 - 0.08, FD.y, ZF], t1: [1, 0, 0], k0: 0.95, k1: 0.95, plug: 0 },
  { id: 'h3', a: 3, p0: [2.11, FD.y, ZF], t0: [1, 0, 0], b: 6, p1: [GX.mid, EY + 1.42, ZF + 0.32], t1: [0, -1, 0], k0: 1.3, k1: 0.75, plug: 1 },
];
const V = (a) => new THREE.Vector3(...a);
function hoseCurve(h, Ms) {
  const A = Ms[h.a], B = Ms[h.b];
  const p0 = V(h.p0).applyMatrix4(A), p1 = V(h.p1).applyMatrix4(B);
  const t0 = V(h.t0).transformDirection(A), t1 = V(h.t1).transformDirection(B);
  const L0 = p0.distanceTo(p1);
  const k0 = Math.max(h.k0, L0 * 0.35), k1 = Math.max(h.k1, L0 * 0.35);
  return new THREE.CubicBezierCurve3(p0, p0.clone().addScaledVector(t0, k0), p1.clone().addScaledVector(t1, -k1), p1);
}
const REST = fk([0, 0, 0, 0, 0, 0]);
const hosePart = (h, name) => part(h.plug ? [h.p1[0], h.p1[1] - 0.12, h.p1[2]] : h.p0, h.plug ? [0, 1, 0] : h.t0, 'mono', 0.07, BLK, (b) => {
  const c = hoseCurve(h, REST);
  const pts = c.getPoints(30).map((p) => [p.x, p.y, p.z]);
  b.pipe(pts, 0.09, BLK, { seg: 60, radial: 10 });
}, name, { sym: 0 });

// ----------------------------------------------------------------- pose del robot
const JN = [
  { name: 'J1 · Base', min: -170, max: 170 },
  { name: 'J2 · Hombro', min: -95, max: 60 },
  { name: 'J3 · Codo', min: -110, max: 75 },
  { name: 'J4 · Rotación de muñeca', min: -180, max: 180 },
  { name: 'J5 · Inclinación de muñeca', min: -100, max: 100 },
  { name: 'J6 · Herramienta', min: -180, max: 180 },
];
const GMAX = 0.5;
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
/** Lleva el robot a la pose q (grados) con apertura g de cada dedo. Devuelve las matrices de eslabón. */
function applyPose(L, q, g) {
  const Ms = fk(q);
  const P = (asm, id, M) => poseParts(L, asm, [id], M);
  P('A', 'ring', Ms[1]);
  P('A', 'pin1', rotAbout([P1[0], 0, P1[1]], Y, (-q[0] * G.ring.n) / G.pin1.n));
  P('A', 'red2', Ms[2]);
  const K = 7; // relación visible del reductor
  P('A', 'gear2', Ms[1].clone().multiply(rotAbout(S3, Z, q[1] * K)));
  P('S2', 'pin', Ms[1].clone().multiply(rotAbout([M2C[0], M2C[1], 0], Z, (-q[1] * K * G.g2.n) / G.p2.n)));
  P('A', 'red3', Ms[3]);
  P('A', 'gear3', Ms[2].clone().multiply(rotAbout(E3, Z, q[2] * K)));
  P('A', 'red4', Ms[4]);
  P('W', 'body5', Ms[5]);
  P('W', 'fl6', Ms[6]);
  P('Gp', 'pin', Ms[6].clone().multiply(rotAbout([GX.mid, 0, ZF], Y, (-g / GPIN) / D2R)));
  P('Gp', 'fR', Ms[6].clone().multiply(T(0, 0, g)));
  P('Gp', 'fL', Ms[6].clone().multiply(T(0, 0, -g)));
  return Ms;
}
const ready = (L) => !!(L.asm?.Gp?.parts?.padL && L.asm?.A?.parts?.h3);

// ----------------------------------------------------------------- utilería: mesas, bloque, luces, mangueras
const TBL_A = { x: 3.2, z: 2.6, top: 1.5 }, TBL_B = { x: 2.7, z: -3.0, top: 1.5 };
const BLOCK = 0.55;
const blockAt = (t) => [t.x, t.top + BLOCK / 2, t.z];
function tableMesh(t, color) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.5), mat(DG));
  top.position.set(t.x, t.top - 0.06, t.z);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.05, 1.54), mat(color));
  edge.position.set(t.x, t.top - 0.15, t.z);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, t.top - 0.17, 12), mat(DG2));
  leg.position.set(t.x, (t.top - 0.17) / 2, t.z);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.08, 20), mat(DG2));
  foot.position.set(t.x, 0.04, t.z);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.005, 0.7), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0.35 }));
  mark.position.set(t.x, t.top + 0.003, t.z);
  g.add(top, edge, leg, foot, mark);
  return g;
}
function propsBuild(g) {
  g.add(tableMesh(TBL_A, YEL), tableMesh(TBL_B, 0x2f6fe0));
  const blk = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK), new THREE.MeshStandardMaterial({ color: 0xb8c2d2, roughness: 0.25, metalness: 0.85 }));
  blk.name = 'block';
  blk.matrixAutoUpdate = false;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BLOCK * 1.01, BLOCK * 1.01, BLOCK * 1.01)), new THREE.LineBasicMaterial({ color: 0x2b3240 }));
  blk.add(edges);
  g.add(blk);
  const scan = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1, 24, 1, true), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  scan.name = 'scan';
  scan.matrixAutoUpdate = false;
  g.add(scan);
  const hoses = new THREE.Group();
  hoses.name = 'hoses';
  const hm = new THREE.MeshStandardMaterial({ color: BLK, roughness: 0.75 });
  for (const h of HOSES) { const m = new THREE.Mesh(new THREE.BufferGeometry(), hm); m.name = h.id; m.frustumCulled = false; hoses.add(m); }
  g.add(hoses);
  const glows = new THREE.Group();
  glows.name = 'glows';
  for (const l of LEDS) glows.add(glowSprite(l.color, l.size));
  g.add(glows);
}
// luces: [eslabón, punto, color, tamaño]
const LEDS = [
  ...[...Array(8)].map((_, i) => { const a = (i / 8) * Math.PI * 2; return { link: 1, at: [Math.cos(a) * (TUR.r + 0.05), 2.15, Math.sin(a) * (TUR.r + 0.05)], color: BLUE, size: 0.32 }; }),
  { link: 2, at: [0, SY, ARM.z1 + 0.27], color: BLUE, size: 0.5 },
  { link: 3, at: [0, EY, FO.z1 + 0.2], color: BLUE, size: 0.45 },
  { link: 4, at: [3.14, EY + 0.45, ZF], color: BLUE, size: 0.3 },
  { link: 5, at: [4.43, EY + 0.33, ZF], color: BLUE, size: 0.28 },
  { link: 1, at: [1.05, 2.835, -0.95], color: 0x27c46e, size: 0.55, beacon: 0 },
  { link: 1, at: [1.05, 3.015, -0.95], color: 0xffb020, size: 0.55, beacon: 1 },
];
function stage(L) {
  let g = L.props?.robot;
  if (!g) { g = new THREE.Group(); propsBuild(g); g.matrixAutoUpdate = false; L.prop('robot', g); }
  const root = L.rec.root;
  root.updateWorldMatrix(true, false);
  g.matrix.copy(root.matrixWorld);
  g.matrixWorldNeedsUpdate = true;
  return g;
}
const byName = (g, n) => g.getObjectByName(n);
/** Dibuja mangueras y luces para las matrices Ms. hoses: true = curvas vivas (oculta las piezas). */
function drawExtras(L, g, Ms, { hoses = true, leds = 0, beacon = -1 } = {}) {
  const hg = byName(g, 'hoses');
  hg.visible = hoses;
  for (const h of HOSES) {
    const pm = L.asm.A.parts[h.id];
    if (pm) pm.visible = !hoses;
    if (!hoses) continue;
    const m = byName(hg, h.id);
    m.geometry.dispose();
    m.geometry = new THREE.TubeGeometry(hoseCurve(h, Ms), 40, 0.09, 10, false);
  }
  const gl = byName(g, 'glows');
  gl.visible = leds > 0 || beacon >= 0;
  LEDS.forEach((l, i) => {
    const sp = gl.children[i];
    const on = l.beacon != null ? (l.beacon === beacon ? 1 : 0) : leds;
    sp.visible = on > 0.01;
    sp.material.opacity = on;
    sp.position.copy(V(l.at).applyMatrix4(Ms[l.link]));
  });
}
function blockPose(g, M) { const b = byName(g, 'block'); b.matrix.copy(M); b.matrixWorldNeedsUpdate = true; }
const blockRest = (t, yaw = 0) => new THREE.Matrix4().makeTranslation(...blockAt(t)).multiply(new THREE.Matrix4().makeRotationY(yaw));
const toolTCP = (Ms) => TCP0.clone().applyMatrix4(Ms[6]);

// ----------------------------------------------------------------- guion de movimiento
const mj = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * u * (10 - 15 * u + 6 * u * u); };
const lerpQ = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const up = (p, d) => [p[0], p[1] + d, p[2]];
const Q0 = [0, 0, 0, 0, 0, 0];
/**
 * Segmentos de un ciclo de tomar y dejar: {t0, t1, kind: 'j'|'c', from, to, g0, g1, ev}. kind 'c' =
 * recta cartesiana del TCP (con IK en cada cuadro). ev: 'grab' | 'release' al final del tramo.
 */
function pickPlace(t0, qStart, gStart, A, B) {
  const pa = blockAt(A), pb = blockAt(B);
  const j6 = 0;
  const qAup = ik(up(pa, 1.25), j6), qBup = ik(up(pb, 1.35), j6);
  const segs = [];
  let t = t0;
  const add = (dur, s) => { segs.push({ t0: t, t1: t + dur, ...s }); t += dur; };
  add(1.9, { kind: 'j', from: qStart, to: qAup, g0: gStart, g1: GMAX, gStart: 0.55, label: 'Se aproxima al bloque' });
  add(1.0, { kind: 'c', from: up(pa, 1.25), to: pa, g0: GMAX, g1: GMAX });
  add(0.6, { kind: 'h', q: ik(pa, j6), g0: GMAX, g1: GRIP_BLOCK, ev: 'grab', label: 'Lo sujeta' });
  add(1.0, { kind: 'c', from: pa, to: up(pa, 1.4), g0: GRIP_BLOCK, g1: GRIP_BLOCK, label: 'Lo levanta' });
  add(2.4, { kind: 'j', from: ik(up(pa, 1.4), j6), to: qBup, g0: GRIP_BLOCK, g1: GRIP_BLOCK, label: 'Lo traslada' });
  add(1.0, { kind: 'c', from: up(pb, 1.35), to: pb, g0: GRIP_BLOCK, g1: GRIP_BLOCK, label: 'Lo deposita' });
  add(0.5, { kind: 'h', q: ik(pb, j6), g0: GRIP_BLOCK, g1: GMAX, ev: 'release', evAt: 0 });
  add(0.8, { kind: 'c', from: pb, to: up(pb, 1.0), g0: GMAX, g1: GMAX });
  return { segs, t, qEnd: ik(up(pb, 1.0), j6) };
}
function evalSegs(segs, t) {
  let s = segs[0];
  for (const x of segs) { if (t >= x.t0) s = x; }
  const u = mj((t - s.t0) / Math.max(1e-6, s.t1 - s.t0));
  const ug = s.gStart ? mj(((t - s.t0) / (s.t1 - s.t0) - s.gStart) / (1 - s.gStart)) : u;
  const g = s.g0 + (s.g1 - s.g0) * ug;
  let q;
  if (s.kind === 'j') q = lerpQ(s.from, s.to, u);
  else if (s.kind === 'c') q = ik(lerpQ(s.from, s.to, u), 0);
  else q = s.q;
  return { q, g, s, u };
}

// guion de la cinemática final (segundos desde el encendido)
const CAL = 2.2; // empieza la calibración
function finaleScript() {
  const segs = [];
  const add = (t0, t1, s) => segs.push({ t0, t1, ...s });
  add(0, CAL, { kind: 'h', q: Q0, g0: 0, g1: 0 });
  add(CAL, 6.0, { kind: 'cal', q: Q0, g0: 0, g1: 0, label: 'Calibración' });
  const K1 = [40, 0, 0, 0, 0, 0], K2 = [40, -25, -32, 0, 0, 0], K3 = [40, -25, -32, 70, -45, 90], K4 = [40, -25, -32, 0, 0, 0];
  add(6.0, 7.6, { kind: 'j', from: Q0, to: K1, g0: 0, g1: 0, label: 'Gira la base' });
  add(7.6, 9.4, { kind: 'j', from: K1, to: K2, g0: 0, g1: 0, label: 'Hombro y codo' });
  add(9.4, 10.8, { kind: 'j', from: K2, to: K3, g0: 0, g1: 0, label: 'Muñeca' });
  add(10.8, 11.8, { kind: 'j', from: K3, to: K4, g0: 0, g1: 0 });
  add(11.8, 12.4, { kind: 'h', q: K4, g0: 0, g1: GMAX, label: 'Pinza' });
  add(12.4, 13.0, { kind: 'h', q: K4, g0: GMAX, g1: 0 });
  add(13.0, 14.0, { kind: 'h', q: K4, g0: 0, g1: 0, scan: true, label: 'Detecta el bloque' });
  const pp = pickPlace(14.0, K4, 0, TBL_A, TBL_B);
  segs.push(...pp.segs);
  const t = pp.t;
  add(t, t + 2.3, { kind: 'j', from: pp.qEnd, to: Q0, g0: GMAX, g1: 0, label: 'Vuelve al reposo' });
  return { segs, end: t + 2.3 };
}
const SCRIPT = finaleScript();
/** Pose y estado del bloque en el instante td del guion. */
function scriptAt(td) {
  const { q, g, s, u } = evalSegs(SCRIPT.segs, Math.max(0, td));
  let qq = q;
  if (s.kind === 'cal') {
    // calibración: cada eje hace un pequeño vaivén, uno detrás de otro
    const k = (td - CAL) / (6.0 - CAL);
    const amp = [14, 10, 12, 40, 30, 70];
    qq = Q0.map((_, i) => { const a = (k * 6 - i * 0.85) / 1.5; return a > 0 && a < 1 ? amp[i] * Math.sin(a * Math.PI * 2) * Math.sin(a * Math.PI) : 0; });
  }
  return { q: qq, g, s, u };
}

// ----------------------------------------------------------------- cinemática final
const CEN = [1.4, 2.6, 0.0];
function finale(L, tl, dt) {
  const st = L.game.stage, rec = L.rec, t = tl.t;
  if (!tl.init) {
    tl.init = true;
    L.motor = 0; L.motorTarget = 0;
    tl.prop = floorProp(L, -CEN[1] - 0.004, 7.2);
    tl.block = null; tl.hold = null;
    tl.D = new THREE.Matrix4().makeRotationY(-30 * D2R).multiply(new THREE.Matrix4().makeTranslation(-CEN[0], -CEN[1], -CEN[2]));
  }
  // la máquina se acomoda en la vitrina
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  tl.D.decompose(p, q, s);
  const k = smooth((t - 0.4) / 1.2);
  L.work.position.lerpVectors(tl.start.p, p, k);
  L.work.quaternion.slerpQuaternions(tl.start.q, q, k);
  L.work.updateMatrixWorld(true);
  const fo = smooth((t - 1.0) / 0.8);
  tl.prop.visible = fo > 0.001;
  tl.prop.children[0].material.opacity = 0.92 * fo;
  tl.prop.children[1].material.opacity = fo;
  const T0 = 1.6;
  const td = t - T0;
  const g = stage(L);
  g.visible = td > -0.8;
  if (!ready(L)) return;
  const sc = scriptAt(td);
  const Ms = applyPose(L, sc.q, sc.g);
  // bloque: sobre la mesa A, en la pinza, o sobre la mesa B
  if (td < 14) { tl.hold = null; tl.block = blockRest(TBL_A); }
  if (sc.s.ev === 'grab' && sc.u >= 0.999 && !tl.hold) tl.hold = Ms[6].clone().invert().multiply(tl.block);
  if (sc.s.ev === 'release' && tl.hold) { tl.block = Ms[6].clone().multiply(tl.hold); tl.hold = null; }
  const bm = tl.hold ? Ms[6].clone().multiply(tl.hold) : tl.block;
  blockPose(g, bm);
  // luces: se encienden en el paso 3; la baliza pasa a verde al trabajar
  const leds = smooth((td - 0.8) / 1.0);
  drawExtras(L, g, Ms, { hoses: true, leds, beacon: td < 0.8 ? -1 : td < CAL ? 1 : td < SCRIPT.end ? 0 : 1 });
  // detección: haz azul desde la pinza al bloque
  const scan = byName(g, 'scan');
  const sk = sc.s.scan ? Math.sin(Math.min(1, (td - 13.0) / 1.0) * Math.PI) : 0;
  scan.visible = sk > 0.01;
  if (scan.visible) {
    const a = toolTCP(Ms), bpos = new THREE.Vector3().setFromMatrixPosition(bm);
    const dir = bpos.clone().sub(a);
    const len = dir.length();
    const M = new THREE.Matrix4().lookAt(a, bpos, new THREE.Vector3(0, 1, 0));
    const Rq = new THREE.Quaternion().setFromRotationMatrix(M).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    scan.matrix.compose(a.clone().addScaledVector(dir, 0.5), Rq, new THREE.Vector3(1, len, 1));
    scan.matrixWorldNeedsUpdate = true;
    scan.material.opacity = 0.22 * sk;
  }
  // sonido: zumbido de servos según la velocidad de las articulaciones
  const a = L.game.audio;
  const vel = tl.qPrev ? sc.q.reduce((m, v, i) => m + Math.abs(v - tl.qPrev[i]), 0) / Math.max(dt, 1e-3) : 0;
  tl.qPrev = sc.q;
  if (a?.ok && td > 0 && vel > 4 && t - (tl.h || 0) > 0.09) { tl.h = t; a._noise(a.ctx.currentTime + 0.005, 0.1, 'bandpass', 380 + Math.min(900, vel * 6), 3, Math.min(0.05, vel * 0.0006) * (a.volume ?? 1), 0.09); }
  if (sc.s.ev && sc.u > 0.99 && tl.evDone !== sc.s) { tl.evDone = sc.s; L.game.audio.seatThunk?.(0.35); }
  // cámara: abierta, se acerca a la mesa A al tomar y a la mesa B al dejar
  rec.root.updateWorldMatrix(true, false);
  const W = (pp) => V(pp).applyMatrix4(rec.root.matrixWorld);
  const focusA = W([TBL_A.x - 0.6, 2.4, TBL_A.z - 0.4]), focusB = W([TBL_B.x - 0.6, 2.4, TBL_B.z + 0.4]), wide = W([1.2, 3.2, -0.2]);
  let look = wide, dist = L._fitDist(7.4, 0.8), elev = 18, yaw = 18 + td * 3.2;
  const near = (c, t0, t1, d) => { const kk = smooth((td - t0) / 0.9) * (1 - smooth((td - t1) / 0.9)); look = look.clone().lerp(c, kk); dist += (d - dist) * kk; return kk; };
  if (td < 1.2) { const kk = smooth(td / 1.2); dist = L._fitDist(4.4, 0.8) + (dist - L._fitDist(4.4, 0.8)) * kk; look = W([3.2, 5.6, 1.0]).lerp(wide, kk); }
  near(focusA, 13.6, 18.6, L._fitDist(4.6, 0.8));
  near(focusB, 20.8, 23.6, L._fitDist(4.6, 0.8));
  if (td > SCRIPT.end - 1) elev += 6 * smooth((td - SCRIPT.end + 1) / 2);
  st.cine = { pos: L._orbit(yaw, elev, dist, look), look, rate: 1.3, fov: 36 };
  if (st.camMode !== 'cine') st.setCamMode('cine');
  if (td > SCRIPT.end + 1.6 && !tl.panel) { tl.panel = true; L.showResults(); }
  void dt;
}

// ----------------------------------------------------------------- Explorar: demostración y control
function robotState(L) {
  if (!L.robot) L.robot = { q: [...Q0], g: 0, tq: [...Q0], tg: 0, manual: false, t: 0, cyc: null, at: 'A', block: blockRest(TBL_A), hold: null, fall: null };
  return L.robot;
}
function demoStep(R, dt) {
  if (!R.cyc) {
    const from = R.at === 'A' ? TBL_A : TBL_B, to = R.at === 'A' ? TBL_B : TBL_A;
    const pp = pickPlace(0, R.q, R.g, from, to);
    R.cyc = { segs: [...pp.segs, { t0: pp.t, t1: pp.t + 1.6, kind: 'j', from: pp.qEnd, to: [R.at === 'A' ? -10 : 10, -10, -20, 0, -60, 0], g0: GMAX, g1: 0.1 }, { t0: pp.t + 1.6, t1: pp.t + 2.4, kind: 'h', q: [R.at === 'A' ? -10 : 10, -10, -20, 0, -60, 0], g0: 0.1, g1: 0.1 }], t: 0, to: R.at === 'A' ? 'B' : 'A' };
  }
  const c = R.cyc;
  c.t += dt;
  const end = c.segs[c.segs.length - 1].t1;
  const e = evalSegs(c.segs, Math.min(c.t, end));
  R.q = e.q; R.g = e.g; R.ev = e;
  if (c.t >= end) { R.at = c.to; R.cyc = null; }
}
function manualStep(R, dt) {
  const maxV = 70 * dt;
  R.q = R.q.map((v, i) => v + Math.max(-maxV, Math.min(maxV, (R.tq[i] - v) * Math.min(1, dt * 5))));
  R.g += Math.max(-0.6 * dt, Math.min(0.6 * dt, R.tg - R.g));
  R.ev = null;
}
function mechTick(L, dt, mu) {
  if (L.phase !== 'explore' || !ready(L)) return;
  const R = robotState(L);
  const g = stage(L);
  const apart = !!mu && (mu.kG > 0 || mu.kA > 0 || mu.kGT > 0 || mu.kAT > 0 || !!mu.steps || !!mu.iso);
  if (apart) {
    // desarmado: el robot vuelve a su pose de armado y las mangueras vuelven a ser piezas
    const Ms = applyPose(L, Q0, 0);
    g.visible = false;
    drawExtras(L, g, Ms, { hoses: false });
    R.q = [...Q0]; R.g = 0; R.cyc = null; R.hold = null; R.at = 'A'; R.block = blockRest(TBL_A); R.fall = null;
    return;
  }
  g.visible = true;
  if (R.manual) manualStep(R, dt); else if (dt > 0) demoStep(R, dt);
  const Ms = applyPose(L, R.q, R.g);
  // bloque: se toma al cerrar la pinza sobre él y se suelta al abrirla
  if (R.ev?.s?.ev === 'grab' && R.ev.u >= 0.999 && !R.hold) R.hold = Ms[6].clone().invert().multiply(R.block);
  if (R.ev?.s?.ev === 'release' && R.hold) { R.block = Ms[6].clone().multiply(R.hold); R.hold = null; }
  if (R.manual && R.hold && R.g > GRIP_BLOCK + 0.06) {
    R.block = Ms[6].clone().multiply(R.hold); R.hold = null;
    R.fall = { v: 0 };
  }
  if (R.fall) {
    const pos = new THREE.Vector3().setFromMatrixPosition(R.block);
    const onT = [TBL_A, TBL_B].find((t) => Math.abs(pos.x - t.x) < 0.75 && Math.abs(pos.z - t.z) < 0.75);
    const floor = (onT ? onT.top : 0) + BLOCK / 2;
    R.fall.v += 9.8 * dt;
    pos.y = Math.max(floor, pos.y - R.fall.v * dt);
    const yaw = new THREE.Euler().setFromRotationMatrix(R.block, 'YXZ').y;
    R.block = new THREE.Matrix4().makeRotationY(yaw).setPosition(pos);
    if (pos.y <= floor + 1e-4) R.fall = null;
  }
  blockPose(g, R.hold ? Ms[6].clone().multiply(R.hold) : R.block);
  drawExtras(L, g, Ms, { hoses: true, leds: 1, beacon: R.manual ? 1 : 0 });
  byName(g, 'scan').visible = false;
}
const controls = {
  title: 'Mover el robot',
  items: [...JN.map((j) => ({ label: j.name, min: j.min, max: j.max, unit: '°' })), { label: 'Pinza', min: 0, max: 100, unit: '%' }],
  get(L, i) { const R = robotState(L); return i < 6 ? R.q[i] : (R.g / GMAX) * 100; },
  set(L, i, v) {
    const R = robotState(L);
    if (!R.manual) { R.manual = true; R.tq = [...R.q]; R.tg = R.g; R.cyc = null; }
    if (i < 6) R.tq[i] = v; else R.tg = (v / 100) * GMAX;
  },
  actions: [
    { label: 'Demostración', on: (L) => !robotState(L).manual, fn: (L) => { const R = robotState(L); R.manual = false; R.cyc = null; } },
    { label: 'Reposo', fn: (L) => { const R = robotState(L); R.manual = true; R.tq = [...Q0]; R.tg = 0; R.cyc = null; } },
  ],
  hint: 'Cada eje tiene sus límites de giro. Abrí la pinza para soltar el bloque.',
};

// ----------------------------------------------------------------- definición del nivel
const S = (id, name, make, host, socket, asm) => ({ id, name, make, host: asm ? { asm, part: host, socket } : { part: host, socket } });
const COVERS = [
  { asm: 'A', part: 'turret' }, { asm: 'A', part: 'cover1' }, { asm: 'A', part: 'guard2' }, { asm: 'A', part: 'column' },
  { asm: 'U', part: 'cover' }, { asm: 'U', part: 'ribF' }, { asm: 'U', part: 'ribR' }, { asm: 'A', part: 'guard3' },
  { asm: 'F', part: 'cov' }, { asm: 'W', part: 'pB' }, { asm: 'Gp', part: 'cover' },
];
export const BRAZO = {
  id: 'robot-arm',
  workshop: 'avanzada',
  name: 'Brazo robótico industrial',
  subtitle: 'Seis ejes con motores, reductores y rodamientos reales; pinza de dos dedos y cableado flexible.',
  doneTitle: '¡BRAZO ROBÓTICO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Brazo robótico', root: platform, zoom: 1.7,
      steps: [
        // etapa 1 · base giratoria
        ...ANCH.map((_, i) => S(`an${i}`, 'Anclaje', anchor(i), 'root', `an${i}`)),
        S('bear1', 'Rodamiento principal', bearing1, 'root', 'bear'),
        S('motor1', 'Motor de la base', motor1, 'root', 'motor'),
        S('red1', 'Reductor de la base', red1, 'motor1', 'red'),
        S('pin1', 'Piñón de la base', pin1, 'red1', 'pin'),
        S('ring', 'Corona de giro (J1)', ring1, 'bear1', 'ring'),
        S('cover1', 'Tapa de inspección', cover1, 'root', 'cover'),
        S('jbox', 'Caja de conexiones', jbox, 'root', 'box'),
        S('gland', 'Prensacables', gland, 'jbox', 'gland'),
        S('turret', 'Torreta', turret, 'ring', 'turret'),
        S('beacon', 'Baliza de estado', beacon, 'turret', 'beacon'),
        S('stop', 'Tope mecánico J1', stopJ1, 'turret', 'stop'),
        // etapa 2 · hombro
        S('column', 'Columna del hombro', column, 'turret', 'col'),
        S('red2', 'Reductor del hombro (J2)', red2, 'column', 'red2'),
        S('bear2', 'Rodamiento del hombro', bear2, 'column', 'bear2'),
        S('gear2', 'Engranaje de entrada J2', gear2, 'column', 'gear2'),
        { id: 'mot2', name: 'Servomotor del hombro', sub: MOTOR2, host: { part: 'column', socket: 'mot2' } },
        S('guard2', 'Cubierta de engranajes J2', guard2, 'column', 'guard2'),
        S('brk', 'Soporte de cables', bracket, 'turret', 'brk'),
        // etapa 3 · brazo superior
        { id: 'arm', name: 'Brazo superior', sub: ARM_SUB, host: { part: 'red2', socket: 'arm' } },
        // etapa 4 · codo y antebrazo
        S('bear3', 'Rodamiento del codo', bear3, 'root', 'bear3', 'U'),
        S('red3', 'Reductor del codo (J3)', red3, 'root', 'red3', 'U'),
        S('gear3', 'Engranaje del codo', gear3, 'root', 'gear3', 'U'),
        S('mot3', 'Motor del codo', motor3, 'root', 'mot3', 'U'),
        S('enc3', 'Encoder del codo', enc3, 'mot3', 'enc'),
        S('guard3', 'Cubierta del codo', guard3, 'root', 'guard3', 'U'),
        { id: 'fore', name: 'Antebrazo', sub: FORE_SUB, host: { part: 'red3', socket: 'fore' } },
        S('bear4', 'Rodamiento J4', bear4, 'root', 'bear4', 'F'),
        S('red4', 'Reductor de muñeca (J4)', red4, 'root', 'red4', 'F'),
        // etapa 5 · muñeca
        { id: 'wrist', name: 'Muñeca', sub: WRIST_SUB, host: { part: 'red4', socket: 'wrist' } },
        // etapa 6 · pinza y cableado
        { id: 'grip', name: 'Pinza', sub: GRIP_SUB, host: { asm: 'W', part: 'fl6', socket: 'tool' } },
        S('h1', 'Manguera del hombro', hosePart(HOSES[0], 'Manguera del hombro'), 'brk', 'h1'),
        S('h2', 'Manguera del codo', hosePart(HOSES[1], 'Manguera del codo'), 'duct', 'h2', 'U'),
        S('h3', 'Manguera de la muñeca', hosePart(HOSES[2], 'Manguera de la muñeca'), 'conn', 'hose', 'Gp'),
      ],
    },
  ],
  xray: COVERS,
  xrayUntil: 0,
  finale,
  mechTick,
  controls,
  exploreMotor: 0,
  shots: { center: [1.2, 3.4, 0] },
  thumb: { yaw: 34, pitch: 14 },
  tour: [
    { asm: 'A', title: 'Base giratoria (J1)', sub: 'Corona, piñón, motor y reductor', from: [5.5, 3.5, 6], look: [0.4, 1.4, 0.4], xray: true, dur: 4 },
    { asm: 'A', title: 'Hombro (J2)', sub: 'Reductor de onda, engranajes y servomotor', from: [-4, 5, -6], look: [-0.4, 3.4, -1.2], dur: 4 },
    { asm: 'U', title: 'Brazo superior', sub: 'Núcleo, refuerzos y canal de cables', from: [4, 6, 6], look: [0, 4.9, 0.3], xray: true, dur: 4 },
    { asm: 'F', title: 'Codo y antebrazo (J3-J4)', sub: 'Motor J4 con su eje y su soporte', from: [3, 9, 6], look: [1.2, 6.5, 1.2], xray: true, dur: 4 },
    { asm: 'W', title: 'Muñeca y pinza (J5-J6)', sub: 'Horquilla, brida y cremallera de apertura', from: [8, 8, 5], look: [5, 6.4, 1.2], dur: 4 },
  ],
};
// herramientas del banco: cada paso con la que corresponde (los que calzan o se enchufan, sin herramienta)
// el brazo mide ~7 unidades (≈ 2 m): las herramientas, a su escala
BRAZO.toolScale = 0.42;
BRAZO.toolOpts = {
  an0: { wrench: { r: 0.14, h: 0.06 } }, an1: { wrench: { r: 0.14, h: 0.06 } }, an2: { wrench: { r: 0.14, h: 0.06 } }, an3: { wrench: { r: 0.14, h: 0.06 } },
  gland: { wrench: { r: 0.1, h: 0.04 } },
  turret: { allen: { follow: 0.3 } }, column: { allen: { follow: 0.3 } }, act: { allen: { follow: 0.6 } },
};
outfit(BRAZO, {
  an0: 'wrench', an1: 'wrench', an2: 'wrench', an3: 'wrench',
  bear1: 'mallet', motor1: 'allen', jbox: 'screws', gland: 'wrench',
  turret: 'allen', stop: 'allen',
  column: 'allen', bear2: 'mallet', brake: 'allen', guard2: 'screws', brk: 'allen',
  ribF: 'allen', ribR: 'allen', cover: 'screws', cap: 'mallet', duct: 'screws',
  bear3: 'mallet', mot3: 'allen', guard3: 'screws',
  sup: 'allen', mot4: 'screws', cov: 'screws', cw: 'allen', rcap: 'mallet',
  bear4: 'mallet',
  cap5: 'screws', body5: 'allen', pB: 'allen', mot5: 'allen', fl6: 'allen',
  act: 'allen', valve: 'screws', fR: 'oil', fL: 'oil',
}, { fallback: 'none', view: { fit: 2.6, axis: [0.25, 0.62, 0.74], axisSide: [0.25, 0.62, 0.74], axisTop: [0.15, 0.62, 0.77], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 90 } });

// para pruebas: cinemática inversa y directa
export const _robotMath = { fk, ik, TCP0, TBL_A, TBL_B, blockAt, LT, LU, LF, ZF, SCRIPT };
