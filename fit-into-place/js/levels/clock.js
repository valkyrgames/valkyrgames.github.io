// NIVEL 3 — RELOJ MECÁNICO DE PRECISIÓN
//
// Marco de la máquina terminada (M): X = derecha, Y = arriba, Z = hacia el frente. La platina
// trasera tiene su cara delantera en z = 0 (espesor hasta z = -0.6). Todo se dibuja en M y cada
// pieza se corre para que su enchufe quede en el origen (partAt): las posiciones finales salen de
// las mismas medidas que verifica tools/clock-mech-check.mjs (relaciones y distancias entre ejes)
// y tools/clock-check.mjs (piezas que no se atraviesan mientras todo gira).
//
// Tren: barrilete 48 → piñón central 8 · central 64 → piñón tercera 8 · tercera 60 → piñón
// escape 8 · rueda de escape 30 (Graham). Minutería: cañón 12 → minutos 36 · piñón 10 → horas 40.
// Planos (z): barrilete 0.45–1.4 · cruz de Malta 1.72–1.86 · puente del barrilete 1.95–2.25 ·
// trinquete 2.55–2.8 · manivela 2.98–3.68 · rueda central 3.8–4.05 · tercera 4.48–4.72 · puente
// del tren 4.85–5.15 · escape 5.2–5.4 · áncora 5.15–5.6 · puente del escape 5.75–6.05 · minutería
// 5.5–6.9 · esfera 7.0–7.4 · agujas 7.3–8.0 · cristal 8.04. Péndulo detrás, en z = -2.35.

import * as THREE from 'three';
import { PartBuilder, COL, circlePts, hull, partAt, virtualPartAt, frameMatrix } from '../parts.js';
import { gearOutline, transform } from '../gear-geo.js';
import { DIST, RATIO, PEND, clockState } from './clock-mech.js';
import { gearSpec } from './clock-gears.js';
import { outfit } from './carpentry/tools.js';
import './appliances/tools.js';
import './mechanics/tools.js';

const D2R = Math.PI / 180;
const Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];

// ----------------------------------------------------------------- medidas
const pol = (c, r, deg) => [c[0] + r * Math.cos(deg * D2R), c[1] + r * Math.sin(deg * D2R)];
const ang = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0]) / D2R;
const circ = (c, r, n = 40) => circlePts(r, n, c[0], c[1]);
const circlesHull = (list, n = 32) => hull(list.flatMap(([x, y, r]) => circlePts(r, n, x, y)));
const at = (c, z) => [c[0], c[1], z];

const C = [0, 6.2]; // eje central (minutos)
const B = pol(C, DIST.barrelCenter, 215); // barrilete
const T = pol(C, DIST.centerThird, 70); // tercera rueda
const E = [0, T[1] + Math.sqrt(DIST.thirdEscape ** 2 - T[0] ** 2)]; // rueda de escape (segundos)
const ESC_R = 1.5; // radio de la rueda de escape
const A = [0, E[1] + ESC_R * Math.SQRT2]; // eje del áncora (paletas a ±45° sobre el escape)
const W = [0, C[1] - DIST.cannonMinute]; // rueda de minutos
const P1 = [4.4, 5.2], P2 = [-3.6, 10.2], P3 = [-5.6, 6.6]; // pilares
const PE = [[-1.9, 15.2], [1.9, 15.2]]; // pilares del puente del escape
const FOOT1 = [3.2, C[1]], FOOT2 = pol(C, 3.2, 135); // patas de la esfera
const PZ = -2.35; // plano del péndulo
const S = [0, 16.4, PZ]; // punto de flexión de la lámina de suspensión
const GUIDE_Y = 12.5; // altura del perno de la horquilla
const FORK_K = (S[1] - GUIDE_Y) / (A[1] - GUIDE_Y); // el áncora gira K veces lo que el péndulo
const PLATE_TOP = 12; // centro del arco de la platina

// engranes (fase: el diente del que mueve apunta al otro eje y el movido ofrece un hueco)
const G = {
  bar: gearSpec(48, 0.12), cp: gearSpec(8, 0.12), cw: gearSpec(64, 0.12), tp: gearSpec(8, 0.12),
  tw: gearSpec(60, 0.12), ep: gearSpec(8, 0.12), can: gearSpec(12, 0.1), mw: gearSpec(36, 0.1),
  mp: gearSpec(10, 0.096), hw: gearSpec(40, 0.096),
};
const PH = {
  bar: ang(B, C), cp: ang(B, C) + G.cp.phaseFor(),
  cw: ang(C, T), tp: ang(C, T) + G.tp.phaseFor(),
  tw: ang(T, E), ep: ang(T, E) + G.ep.phaseFor(),
  can: ang(C, W), mw: ang(C, W) + G.mw.phaseFor(),
  mp: ang(W, C), hw: ang(W, C) + G.hw.phaseFor(),
};
const gearPts = (g, c, phase, seg = 10) => transform(gearOutline(g.outline, seg), phase, c[0], c[1]);

// rueda de escape Graham: 30 dientes, huecos frente a las paletas en los reposos (ver checkEscape)
const ESC_TEETH = 30, ESC_PHASE = 3;
const escapeOutline = () => transform(gearOutline({ teeth: ESC_TEETH, rootR: 1.3, tipR: ESC_R, tipHalf: 0.06, rootHalf: 0.3 }, 12), ESC_PHASE, E[0], E[1]);
const PALLET = { rIn: 1.56, rOut: 1.86, wIn: 0.05, wOut: 0.075 };
const palletPts = (deg) => {
  const r = (q) => [Math.cos(q * D2R), Math.sin(q * D2R)], d = r(deg), t = r(deg + 90);
  const p = (rr, w) => [E[0] + d[0] * rr + t[0] * w, E[1] + d[1] * rr + t[1] * w];
  return [p(PALLET.rIn, -PALLET.wIn), p(PALLET.rOut, -PALLET.wOut), p(PALLET.rOut, PALLET.wOut), p(PALLET.rIn, PALLET.wIn)];
};

// cruz de Malta (tope de cuerda): 5 ranuras, dedo en el eje del barrilete
const GEN = { n: 5, d: 1.2, slotHalf: 0.075, slotIn: 0.43, lockR: 0.8 };
GEN.a = GEN.d * Math.sin(Math.PI / GEN.n);
const GEN_U = 150; // dirección barrilete -> cruz (grados, en el tambor)
const Q = pol(B, GEN.d, GEN_U); // eje de la cruz
const FINGER_REST = 180; // ángulo del perno respecto de la línea de centros (trabado)
/** Ángulo de la cruz (°, marco de la línea de centros) para un ángulo total del perno α. */
function genevaGamma(alpha) {
  const n = Math.round(alpha / 360);
  const al = alpha - 360 * n;
  const half = 90 - 180 / GEN.n; // 54°: medio arco de enganche
  let beta;
  if (Math.abs(al) < half) beta = Math.atan2(GEN.a * Math.sin(al * D2R), GEN.d - GEN.a * Math.cos(al * D2R)) / D2R;
  else beta = (180 / GEN.n) * Math.sign(al);
  return 180 - 180 / GEN.n - (360 / GEN.n) * n - beta;
}
const GEN_REST = genevaGamma(FINGER_REST);

// trinquete y su gatillo (clic)
const RAT = { teeth: 20, r0: 1.0, h: 0.2, phase: 68, z0: 2.55, z1: 2.8 };
const ratchetR = (local) => {
  const p = 360 / RAT.teeth;
  const u = ((((local - RAT.phase) % p) + p) % p);
  return RAT.r0 + RAT.h * (1 - u / p);
};
const CLICK = { pivot: pol(B, 1.75, 110), tipDeg: 80, tipR: 0.05, clear: 0.05 };
CLICK.spring = pol(B, 2.15, 72);
/** radio de apoyo de la punta del gatillo con el trinquete girado `wind` grados */
function clickRadius(wind) {
  let r = 0;
  const span = (CLICK.tipR / 1.05) / D2R;
  for (let k = -3; k <= 3; k++) r = Math.max(r, ratchetR(CLICK.tipDeg + (k / 3) * span - wind));
  return r + CLICK.clear;
}
CLICK.r0 = clickRadius(0);
CLICK.tip = pol(B, CLICK.r0 + CLICK.tipR, CLICK.tipDeg); // centro de la punta redonda
CLICK.elbow = pol(B, 1.55, CLICK.tipDeg + 3);
/** giro del gatillo (°) para que la punta apoye en el radio R */
function clickAngle(R) {
  const w = [CLICK.pivot[0] - B[0], CLICK.pivot[1] - B[1]];
  const v = [CLICK.tip[0] - CLICK.pivot[0], CLICK.tip[1] - CLICK.pivot[1]];
  const lw = Math.hypot(...w), lv = Math.hypot(...v);
  // la punta toca el radio R por su borde interior: el centro de la punta queda en R + tipR
  const Rc = R + CLICK.tipR;
  const cb = Math.max(-1, Math.min(1, (Rc * Rc - lw * lw - lv * lv) / (2 * lw * lv)));
  let b0 = Math.atan2(v[1], v[0]) - Math.atan2(w[1], w[0]);
  b0 = Math.atan2(Math.sin(b0), Math.cos(b0));
  const b = Math.sign(b0) * Math.acos(cb);
  return (b - b0) / D2R;
}

// ----------------------------------------------------------------- ayudas de dibujo
const ring = (t, c, rIn, rOut, z0, z1, color, cc = 0.03) => t.tube('z', rIn, rOut, z0, z1, color, { c: cc, seg: 48, center: [c[0], c[1], 0] });
const rod = (t, c, r, z0, z1, color, seg = 24) => t.lathe('z', [[0, z0], [r, z0], [r, z1], [0, z1]], color, { seg, center: [c[0], c[1], 0] });
const disc = (t, c, r, z0, z1, color, ch = 0.03, seg = 40) => t.lathe('z', [[0, z0], [r - ch, z0], [r, z0 + ch], [r, z1 - ch], [r - ch, z1], [0, z1]], color, { seg, center: [c[0], c[1], 0] });
/** rayos de una rueda (rectángulos radiales) */
function spokes(t, c, n, r0, r1, w, z0, z1, color, a0 = 0) {
  for (let k = 0; k < n; k++) {
    const a = (a0 + (360 * k) / n) * D2R, d = [Math.cos(a), Math.sin(a)], q = [-d[1], d[0]];
    const p = (r, s) => [c[0] + d[0] * r + q[0] * s, c[1] + d[1] * r + q[1] * s];
    t.prism('z', [p(r0, -w), p(r1, -w), p(r1, w), p(r0, w)], z0, z1, color, 0.02);
  }
}
/** rueda dentada con llanta, rayos y cubo */
function wheel(t, g, c, phase, z0, z1, color, { rim = 0.32, n = 4, a0 = 45, hub = 0.5, spokeW = 0.13 } = {}) {
  const rIn = g.outline.rootR - rim;
  t.ringPrism('z', gearPts(g, c, phase), circ(c, rIn, 64), z0, z1, color, 0.02);
  spokes(t, c, n, hub - 0.05, rIn + 0.05, spokeW, z0 + 0.03, z1 - 0.03, color, a0);
  disc(t, c, hub, z0, z1, color, 0.02);
}
const pinion = (t, g, c, phase, z0, z1, color) => t.prism('z', gearPts(g, c, phase, 14), z0, z1, color, 0.02);
/** tornillo decorativo */

// ----------------------------------------------------------------- A · PLATINA
const NOTCH = { x: 0.7, y0: A[1] - 0.7, y1: A[1] + 0.7 };
const arcY = (x) => PLATE_TOP + Math.sqrt(36 - x * x);
function plateOutline() {
  const pts = [[-6, 0.9], [6, 0.9], [6, PLATE_TOP]];
  const a1 = Math.acos(NOTCH.x / 6) / D2R;
  for (let k = 0; k <= 16; k++) { const q = (k / 16) * a1 * D2R; pts.push([6 * Math.cos(q), PLATE_TOP + 6 * Math.sin(q)]); }
  pts.push([NOTCH.x, NOTCH.y0], [-NOTCH.x, NOTCH.y0]);
  for (let k = 0; k <= 16; k++) { const q = (180 - a1 + (k / 16) * a1) * D2R; pts.push([6 * Math.cos(q), PLATE_TOP + 6 * Math.sin(q)]); }
  return pts;
}

function plateRoot() {
  const b = new PartBuilder();
  b.slab('z', plateOutline(), -0.6, 0, COL.navy, {
    sockets: [
      { id: 'cojB', at: at(B, 0), ref: Y, pattern: 'mono', s: 0.45 },
      { id: 'cojC', at: at(C, 0), ref: Y, pattern: 'key2', s: 0.45 },
      { id: 'cojT', at: at(T, 0), ref: Y, pattern: 'key3', s: 0.45 },
      { id: 'pil1', at: at(P1, 0), ref: Y, pattern: 'hex', s: 0.35 },
      { id: 'pil2', at: at(P2, 0), ref: Y, pattern: 'quad', s: 0.35 },
      { id: 'pil3', at: at(P3, 0), ref: Y, pattern: 'tri', s: 0.35 },
      { id: 'postL', at: at(PE[0], 0), ref: Y, pattern: 'duo', s: 0.3 },
      { id: 'postR', at: at(PE[1], 0), ref: Y, pattern: 'hex', s: 0.3 },
      { id: 'esc', at: at(E, 0), ref: Y, pattern: 'duo', s: 0.3 },
      { id: 'case', at: [0, 1.375, 0], ref: Y, pattern: 'key2', s: 0.35 },
    ],
  });
  // el eje del áncora atraviesa la platina: bloque con agujero y, arriba, el asiento del gallo
  const y1 = NOTCH.y1;
  b.ringPrism('z', [[-NOTCH.x, NOTCH.y0], [NOTCH.x, NOTCH.y0], [NOTCH.x, y1], [-NOTCH.x, y1]], circ(A, 0.25, 24), -0.6, 0, COL.navy, 0.03);
  const top = [[-NOTCH.x, y1], [NOTCH.x, y1]];
  for (let k = 0; k <= 8; k++) { const x = NOTCH.x - (2 * NOTCH.x * k) / 8; top.push([x, arcY(x)]); }
  b.slab('z', top, -0.6, 0, COL.navy, { sockets: [{ id: 'gallo', at: [0, 17.4, -0.6], face: 'bottom', ref: Y, pattern: 'key3', s: 0.4 }] });
  // franjas de marca
  for (const sx of [-1, 1]) b.box([sx * 3.6, 1.35, 0.02], [2.4, 0.14, 0.05], COL.yellow, 0.02);
  b.virtualSocket('anchor', at(A, 0), Z, Y, 'mono', circlePts(0.32, 24));
  return b.build({ name: 'Platina', sym: 0 });
}

function cojinete(c, pattern, topPattern, topS, name) {
  return partAt(at(c, 0), Z, Y, pattern, 0.45, COL.coral, (t) => {
    t.lathe('z', [[0, 0], [0.72, 0], [0.72, 0.14], [0.62, 0.2], [0, 0.2]], COL.coral, { seg: 40, center: [c[0], c[1], 0] });
    t.boss('top', at(c, 0.38), Z, Y, topPattern, topS, COL.glow, { embed: 0.1, R: Math.max(0.36, topS + 0.02) });
  }, { name, sym: 0 });
}

function pillar(c, z1, pattern, top, name) {
  const zt = top ? z1 - 0.44 * top.s - 0.005 : z1;
  return partAt(at(c, 0), Z, Y, pattern, 0.35, COL.steel, (t) => {
    // pie hexagonal: se aprieta con la llave contra la platina
    t.prism('z', circlePts(0.46, 6, c[0], c[1]), 0, 0.16, COL.steel, 0.025);
    t.lathe('z', [[0, 0.1], [0.3, 0.1], [0.3, zt - 0.12], [0.36, zt - 0.06], [0.36, zt], [0, zt]], COL.steel, { seg: 28, center: [c[0], c[1], 0] });
    if (top) t.boss('top', at(c, z1), Z, Y, top.pattern, top.s, COL.steel, { embed: 0.05, R: 0.38 });
  }, { name, sym: 0 });
}

function escapePost(i) {
  const c = PE[i], z1 = 5.75;
  return partAt(at(c, 0), Z, Y, i ? 'hex' : 'duo', 0.3, COL.steel, (t) => {
    const zt = i ? z1 : z1 - 0.44 * 0.3 - 0.005;
    t.prism('z', circlePts(0.4, 6, c[0], c[1]), 0, 0.15, COL.steel, 0.025);
    t.lathe('z', [[0, 0.1], [0.25, 0.1], [0.25, zt], [0, zt]], COL.steel, { seg: 24, center: [c[0], c[1], 0] });
    if (!i) t.boss('top', at(c, z1), Z, Y, 'mono', 0.3, COL.steel, { embed: 0.05, R: 0.3 });
  }, { name: 'Pilar del escape', sym: 0 });
}

function galloPillar() {
  return partAt([0, 17.4, -0.6], NZ, Y, 'key3', 0.4, COL.steel, (t) => {
    t.slab('z', [[-0.55, 16.9], [0.55, 16.9], [0.55, 17.9], [-0.55, 17.9]], -2.1, -0.6, COL.steel, {
      sockets: [{ id: 'susp', at: [0, 17.4, -2.1], face: 'bottom', ref: Y, pattern: 'key2', s: 0.4 }],
    });
  }, { name: 'Pilar del gallo', sym: 0 });
}

// ----------------------------------------------------------------- B · BARRILETE Y CUERDA
const SPRING_DEG = 95, LID_DEG = 300;
function barrelRoot() {
  const b = new PartBuilder().plugColorFor(COL.orange);
  b.addPlug('mount', at(B, 0.38), Z, Y, 'key3', 0.4);
  const cz = [B[0], B[1], 0];
  // tambor: piso, pared y corona dentada (48 dientes)
  b.lathe('z', [[0, 0.38], [0.5, 0.38], [0.5, 0.45], [2.45, 0.45], [2.45, 0.6], [0, 0.6]], COL.orange, { seg: 64, center: cz });
  b.tube('z', 2.42, 2.74, 0.45, 1.25, COL.orange, { c: 0.03, seg: 72, center: cz });
  b.ringPrism('z', gearPts(G.bar, B, PH.bar), circ(B, 2.5, 72), 0.6, 1.22, COL.orange, 0.02);
  b.boss('eje', at(B, 0.74), Z, Y, 'tri', 0.3, COL.orange, { embed: 0.1, R: 0.3 });
  b.boss('spring', at(pol(B, 2.15, SPRING_DEG), 0.74), Z, Y, 'mono', 0.25, COL.orange, { embed: 0.1, R: 0.23 });
  b.boss('lid', at(pol(B, 2.5, LID_DEG), 1.36), Z, Y, 'key2', 0.25, COL.orange, { embed: 0.12, R: 0.22 });
  return b.build({ name: 'Tambor del barrilete', sym: 0 });
}

/** espiral de Arquímedes del resorte real, terminada en la lengüeta del enganche */
function springOutline() {
  const N = 4.2, r0 = 0.7, r1 = 1.78, w = 0.035, end = SPRING_DEG - 25;
  const start = end - 360 * N;
  const left = [], right = [];
  const steps = 360;
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps;
    const r = r0 + ((r1 - r0) * i) / steps;
    const ar = a * D2R, d = [Math.cos(ar), Math.sin(ar)];
    left.push([B[0] + d[0] * (r + w), B[1] + d[1] * (r + w)]);
    right.push([B[0] + d[0] * (r - w), B[1] + d[1] * (r - w)]);
  }
  // tramo recto hasta la lengüeta
  const tab = pol(B, 2.15, SPRING_DEG), last = pol(B, r1, end);
  const dx = tab[0] - last[0], dy = tab[1] - last[1], L = Math.hypot(dx, dy), n = [-dy / L, dx / L];
  left.push([tab[0] + n[0] * w, tab[1] + n[1] * w]);
  right.push([tab[0] - n[0] * w, tab[1] - n[1] * w]);
  return left.concat(right.reverse());
}

function mainspring() {
  const tab = pol(B, 2.15, SPRING_DEG);
  return partAt(at(tab, 0.74), Z, Y, 'mono', 0.25, COL.steel, (t) => {
    t.prism('z', springOutline(), 0.77, 1.18, COL.steel, 0.015);
    disc(t, tab, 0.2, 0.74, 1.18, COL.steel, 0.03, 20);
  }, { name: 'Resorte real', sym: 0 });
}

function barrelArbor() {
  return partAt(at(B, 0.74), Z, Y, 'tri', 0.3, COL.steel, (t) => {
    t.lathe('z', [[0, 0.74], [0.48, 0.74], [0.48, 1.2], [0.2, 1.22], [0.2, 1.42], [0, 1.42]], COL.steel, { seg: 32, center: at(B, 0) });
    t.box([pol(B, 0.5, 20)[0], pol(B, 0.5, 20)[1], 0.95], [0.18, 0.14, 0.4], COL.steel, 0.03, [0, 0, 20 * D2R]); // gancho
    t.boss('top', at(B, 1.55), Z, Y, 'key2', 0.3, COL.steel, { embed: 0.03, R: 0.3 });
  }, { name: 'Eje del barrilete', sym: 0 });
}

function barrelLid() {
  return partAt(at(pol(B, 2.5, LID_DEG), 1.36), Z, Y, 'key2', 0.25, COL.yellow, (t) => {
    t.holedPlateIn(circ(B, 2.72, 72), [circ(B, 0.36, 32), circ(pol(B, 2.5, LID_DEG), 0.24, 24)], 1.25, 1.4, new THREE.Matrix4(), COL.yellow);
    ring(t, B, 1.6, 1.75, 1.4, 1.43, COL.orange, 0.01);
    t.boss('cross', at(Q, 1.72), Z, Y, 'mono', 0.25, COL.yellow, { embed: 0.22, R: 0.24 });
  }, { name: 'Tapa del barrilete', sym: 0 });
}

const PIN = pol(B, GEN.a, GEN_U + FINGER_REST);
function stopFinger() {
  return partAt(at(B, 1.55), Z, Y, 'key2', 0.3, COL.steel, (t) => {
    disc(t, B, 0.3, 1.55, 1.66, COL.steel, 0.02, 28);
    const d = [PIN[0] - B[0], PIN[1] - B[1]], L = Math.hypot(...d), q = [-d[1] / L * 0.08, d[0] / L * 0.08];
    t.prism('z', [[B[0] + q[0], B[1] + q[1]], [PIN[0] + q[0], PIN[1] + q[1]], [PIN[0] - q[0], PIN[1] - q[1]], [B[0] - q[0], B[1] - q[1]]], 1.55, 1.65, COL.steel, 0.015);
    rod(t, PIN, 0.06, 1.55, 1.86, COL.coral, 16);
    rod(t, B, 0.16, 1.66, 1.93, COL.steel);
    rod(t, B, 0.2, 1.92, 2.39, COL.steel);
    t.boss('top', at(B, 2.55), Z, Y, 'mono', 0.35, COL.steel, { embed: 0.05, R: 0.35 });
  }, { name: 'Dedo de tope', sym: 0 });
}

/** contorno de la cruz de Malta, en M, girada a su pose de reposo */
function crossOutline() {
  const pts = [];
  const rot = GEN_U + GEN_REST; // marco de la línea de centros -> M
  const h = GEN.slotHalf;
  const dirOf = (deg) => [Math.cos(deg * D2R), Math.sin(deg * D2R)];
  // corte cóncavo de cada brazo (círculo de traba centrado a distancia d en la dirección del brazo)
  const lockC = (deg) => { const d = dirOf(deg); return [d[0] * GEN.d, d[1] * GEN.d]; };
  // cruce del lado de una ranura con el círculo de traba del brazo vecino
  const sideExit = (psi, side, armDeg) => {
    const d = dirOf(psi), q = [-d[1] * side * h, d[0] * side * h], c = lockC(armDeg);
    // |s d + q - c| = lockR  ->  s² + 2 s d·(q-c) + |q-c|² - R² = 0
    const w = [q[0] - c[0], q[1] - c[1]];
    const bq = d[0] * w[0] + d[1] * w[1], cq = w[0] * w[0] + w[1] * w[1] - GEN.lockR ** 2;
    const s = -bq - Math.sqrt(bq * bq - cq);
    return [d[0] * s + q[0], d[1] * s + q[1]];
  };
  for (let k = 0; k < GEN.n; k++) {
    const psi = 180 / GEN.n + (360 / GEN.n) * k; // ranura k (marco de la cruz en reposo = línea de centros)
    const armPrev = psi - 180 / GEN.n, armNext = psi + 180 / GEN.n;
    const d = dirOf(psi), q = [-d[1] * h, d[0] * h];
    const eIn = sideExit(psi, -1, armPrev), eOut = sideExit(psi, 1, armNext);
    pts.push(eIn);
    pts.push([d[0] * GEN.slotIn - q[0], d[1] * GEN.slotIn - q[1]]);
    for (let i = 1; i < 6; i++) { const a = (psi - 90 - (180 * i) / 6) * D2R; pts.push([d[0] * GEN.slotIn + Math.cos(a) * h, d[1] * GEN.slotIn + Math.sin(a) * h]); }
    pts.push([d[0] * GEN.slotIn + q[0], d[1] * GEN.slotIn + q[1]]);
    pts.push(eOut);
    // arco cóncavo hasta la ranura siguiente
    const nxt = sideExit(psi + 360 / GEN.n, -1, armNext);
    const c = lockC(armNext);
    let a1 = Math.atan2(eOut[1] - c[1], eOut[0] - c[0]), a2 = Math.atan2(nxt[1] - c[1], nxt[0] - c[0]);
    while (a2 > a1) a2 -= Math.PI * 2; // va por el lado que mira al centro de la cruz (horario)
    if (a1 - a2 > Math.PI) a2 += Math.PI * 2;
    for (let i = 1; i < 10; i++) { const a = a1 + ((a2 - a1) * i) / 10; pts.push([c[0] + Math.cos(a) * GEN.lockR, c[1] + Math.sin(a) * GEN.lockR]); }
  }
  return pts.map(([x, y]) => {
    const r = rot * D2R;
    return [Q[0] + x * Math.cos(r) - y * Math.sin(r), Q[1] + x * Math.sin(r) + y * Math.cos(r)];
  });
}

function genevaCross() {
  return partAt(at(Q, 1.72), Z, Y, 'mono', 0.25, COL.coral, (t) => {
    t.prism('z', crossOutline(), 1.72, 1.86, COL.coral, 0.02);
  }, { name: 'Cruz de Malta', sym: 0 });
}

function barrelBridge() {
  const outline = circlesHull([[...P3, 0.55], [...B, 0.75], [...CLICK.pivot, 0.42], [...CLICK.spring, 0.36]]);
  return partAt(at(P3, 1.95), Z, Y, 'key3', 0.35, COL.violet, (t) => {
    t.holedPlateIn(outline, [circ(B, 0.36, 32)], 1.95, 2.25, new THREE.Matrix4(), COL.violet);
    t.boss('click', at(CLICK.pivot, 2.55), Z, Y, 'mono', 0.25, COL.violet, { embed: 0.2, R: 0.24 });
    t.boss('spring', at(CLICK.spring, 2.55), Z, Y, 'key2', 0.25, COL.violet, { embed: 0.2, R: 0.24 });
  }, { name: 'Puente del barrilete', sym: 0 });
}

function ratchetOutline() {
  const pts = [];
  const n = RAT.teeth * 12;
  for (let i = 0; i < n; i++) {
    const a = (360 * i) / n;
    pts.push(pol(B, ratchetR(a), a));
    // flanco recto: un punto en la raíz justo después del salto
    const p = 360 / RAT.teeth;
    const u = ((((a - RAT.phase) % p) + p) % p);
    if (u > p - 360 / n - 1e-6) pts.push(pol(B, RAT.r0, a + (p - u) - 0.05), pol(B, RAT.r0 + RAT.h, a + (p - u) + 0.05));
  }
  return pts;
}

function ratchetWheel() {
  return partAt(at(B, RAT.z0), Z, Y, 'mono', 0.35, COL.yellow, (t) => {
    t.prism('z', ratchetOutline(), RAT.z0, RAT.z1, COL.yellow, 0.02);
    disc(t, B, 0.5, RAT.z1, RAT.z1 + 0.02, COL.orange, 0.008);
    t.boss('crank', at(B, 2.98), Z, Y, 'key3', 0.35, COL.yellow, { embed: 0.1, R: 0.38 });
  }, { name: 'Rueda de trinquete', sym: 0 });
}

function clickPawl() {
  // uña corta hacia el trinquete y brazo por fuera de las puntas de los dientes
  return partAt(at(CLICK.pivot, 2.55), Z, Y, 'mono', 0.25, COL.coral, (t) => {
    t.prism('z', circlesHull([[...CLICK.tip, CLICK.tipR], [...CLICK.elbow, 0.1]], 16), 2.56, 2.78, COL.coral, 0.02);
    t.prism('z', circlesHull([[...CLICK.elbow, 0.1], [...CLICK.pivot, 0.22]], 24), 2.56, 2.78, COL.coral, 0.02);
  }, { name: 'Trinquete', sym: 0 });
}

// el muelle apoya sobre el lomo del gatillo (lado opuesto al trinquete)
const CLICK_BACK = (() => {
  const m = [(CLICK.pivot[0] + CLICK.elbow[0]) / 2, (CLICK.pivot[1] + CLICK.elbow[1]) / 2];
  const d = [CLICK.elbow[0] - CLICK.pivot[0], CLICK.elbow[1] - CLICK.pivot[1]], L = Math.hypot(...d);
  let n = [-d[1] / L, d[0] / L];
  if ((m[0] - B[0]) * n[0] + (m[1] - B[1]) * n[1] < 0) n = [-n[0], -n[1]];
  const halfW = 0.16; // medio ancho del gatillo a mitad de camino (aprox.)
  return { m, n, contact: [m[0] + n[0] * halfW, m[1] + n[1] * halfW], gap: 0.06 };
})();
function clickSpring() {
  const k = CLICK_BACK, tip = [k.contact[0] + k.n[0] * (k.gap + 0.05), k.contact[1] + k.n[1] * (k.gap + 0.05)];
  return partAt(at(CLICK.spring, 2.55), Z, Y, 'key2', 0.25, COL.steel, (t) => {
    disc(t, CLICK.spring, 0.22, 2.56, 2.76, COL.steel, 0.02, 20);
    // lámina curva: del buje hasta la almohadilla
    const mid = [(CLICK.spring[0] + tip[0]) / 2 + k.n[0] * 0.25, (CLICK.spring[1] + tip[1]) / 2 + k.n[1] * 0.25];
    const path = [];
    for (let i = 0; i <= 12; i++) {
      const u = i / 12, a = (1 - u) * (1 - u), bb = 2 * u * (1 - u), c = u * u;
      path.push([a * CLICK.spring[0] + bb * mid[0] + c * tip[0], a * CLICK.spring[1] + bb * mid[1] + c * tip[1]]);
    }
    const w = 0.04, L = [], R = [];
    path.forEach((p, i) => {
      const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
      const d = [q[0] - o[0], q[1] - o[1]], l = Math.hypot(...d), n = [-d[1] / l, d[0] / l];
      L.push([p[0] + n[0] * w, p[1] + n[1] * w]); R.push([p[0] - n[0] * w, p[1] - n[1] * w]);
    });
    t.prism('z', L.concat(R.reverse()), 2.58, 2.74, COL.steel, 0.01);
    disc(t, tip, 0.05, 2.58, 2.74, COL.steel, 0.01, 12);
  }, { name: 'Muelle del trinquete', sym: 0 });
}
CLICK.springTip = [CLICK_BACK.contact[0] + CLICK_BACK.n[0] * CLICK_BACK.gap, CLICK_BACK.contact[1] + CLICK_BACK.n[1] * CLICK_BACK.gap];

const KNOB = pol(B, 1.45, 200);
function windingCrank() {
  return partAt(at(B, 2.98), Z, Y, 'key3', 0.35, COL.white, (t) => {
    t.prism('z', circlesHull([[...B, 0.44], [...KNOB, 0.26]]), 2.98, 3.18, COL.white, 0.04);
    t.lathe('z', [[0, 3.18], [0.2, 3.18], [0.22, 3.3], [0.22, 3.58], [0.16, 3.68], [0, 3.68]], COL.coral, { seg: 24, center: at(KNOB, 0) });
    disc(t, B, 0.3, 3.18, 3.26, COL.yellow, 0.02, 24);
  }, { name: 'Manivela de cuerda', sym: 0 });
}

// ----------------------------------------------------------------- C · TREN DE RUEDAS
function centerRoot() {
  const b = new PartBuilder().plugColorFor(COL.steel);
  b.addPlug('mount', at(C, 0.38), Z, Y, 'quad', 0.3);
  rod(b, C, 0.2, 0.38, 0.56, COL.steel);
  pinion(b, G.cp, C, PH.cp, 0.55, 1.3, COL.steel);
  rod(b, C, 0.2, 1.29, 3.64, COL.steel);
  b.boss('wheel', at(C, 3.8), Z, Y, 'quad', 0.35, COL.steel, { embed: 0.05, R: 0.35 });
  return b.build({ name: 'Piñón central', sym: 90 });
}

function centerWheel() {
  return partAt(at(C, 3.8), Z, Y, 'quad', 0.35, COL.yellow, (t) => {
    wheel(t, G.cw, C, PH.cw, 3.8, 4.05, COL.yellow, { rim: 0.32, n: 4, a0: 45, hub: 0.55 });
    t.boss('front', at(C, 4.22), Z, Y, 'quad', 0.3, COL.yellow, { embed: 0.06, R: 0.32 });
  }, { name: 'Rueda central', sym: 90 });
}

function centerFront() {
  return partAt(at(C, 4.22), Z, Y, 'quad', 0.3, COL.steel, (t) => {
    disc(t, C, 0.32, 4.22, 4.34, COL.steel, 0.02, 24);
    rod(t, C, 0.17, 4.33, 5.34, COL.steel);
    t.boss('cannon', at(C, 5.48), Z, Y, 'quad', 0.3, COL.steel, { embed: 0.03, R: 0.3 });
  }, { name: 'Eje de minutos', sym: 90 });
}

function thirdRoot() {
  const b = new PartBuilder().plugColorFor(COL.steel);
  b.addPlug('mount', at(T, 0.38), Z, Y, 'quad', 0.3);
  rod(b, T, 0.18, 0.38, 3.76, COL.steel);
  pinion(b, G.tp, T, PH.tp, 3.75, 4.15, COL.steel);
  rod(b, T, 0.18, 4.14, 4.33, COL.steel);
  b.boss('wheel', at(T, 4.48), Z, Y, 'quad', 0.3, COL.steel, { embed: 0.03, R: 0.3 });
  return b.build({ name: 'Piñón de la tercera', sym: 90 });
}

function thirdWheel() {
  return partAt(at(T, 4.48), Z, Y, 'quad', 0.3, COL.orange, (t) => {
    wheel(t, G.tw, T, PH.tw, 4.48, 4.72, COL.orange, { rim: 0.3, n: 4, a0: 0, hub: 0.45 });
    rod(t, T, 0.14, 4.7, 5.24, COL.steel, 16);
  }, { name: 'Rueda de la tercera', sym: 90 });
}

function trainBridge() {
  const outline = circlesHull([[...P1, 0.55], [...P2, 0.55], [...C, 0.6], [...T, 0.5], [...E, 0.85], [...W, 0.6], [...FOOT1, 0.5], [...FOOT2, 0.5]]);
  return partAt(at(P1, 4.85), Z, Y, 'key2', 0.35, COL.violet, (t) => {
    t.holedPlateIn(outline, [circ(C, 0.34, 32), circ(T, 0.2, 24), circ(E, 0.68, 40)], 4.85, 5.15, new THREE.Matrix4(), COL.violet);
    ring(t, C, 0.36, 0.55, 5.15, 5.2, COL.coral, 0.015);
    ring(t, T, 0.22, 0.4, 5.15, 5.19, COL.coral, 0.015);
    t.boss('minute', at(W, 5.4), Z, Y, 'key2', 0.3, COL.violet, { embed: 0.13, R: 0.32 });
    t.boss('dial', at(FOOT1, 5.4), Z, Y, 'key3', 0.35, COL.violet, { embed: 0.11, R: 0.36 });
    t.virtualSocket('hour', at(C, 6.6), Z, Y, 'mono', circlePts(0.42, 24));
  }, { name: 'Puente del tren', sym: 0 });
}

// ----------------------------------------------------------------- D · ESCAPE
function escapeRoot() {
  const b = new PartBuilder().plugColorFor(COL.steel);
  b.addPlug('mount', at(E, 0), Z, Y, 'duo', 0.3);
  rod(b, E, 0.18, 0, 4.44, COL.steel);
  pinion(b, G.ep, E, PH.ep, 4.43, 4.8, COL.steel);
  rod(b, E, 0.18, 4.79, 5.06, COL.steel);
  b.boss('wheel', at(E, 5.2), Z, Y, 'hex', 0.3, COL.steel, { embed: 0.03, R: 0.3 });
  return b.build({ name: 'Piñón de escape', sym: 180 });
}

function escapeWheel() {
  return partAt(at(E, 5.2), Z, Y, 'hex', 0.3, COL.teal, (t) => {
    t.ringPrism('z', escapeOutline(), circ(E, 1.08, 60), 5.2, 5.4, COL.teal, 0.02);
    spokes(t, E, 6, 0.28, 1.12, 0.07, 5.23, 5.37, COL.teal, 30);
    disc(t, E, 0.32, 5.2, 5.4, COL.teal, 0.02, 24);
    t.boss('arbor', at(E, 5.55), Z, Y, 'tri', 0.25, COL.teal, { embed: 0.04, R: 0.26 });
  }, { name: 'Rueda de escape', sym: 60 });
}

function secondsArbor() {
  return partAt(at(E, 5.55), Z, Y, 'tri', 0.25, COL.steel, (t) => {
    rod(t, E, 0.12, 5.55, 7.32, COL.steel, 16);
    t.boss('hand', at(E, 7.45), Z, Y, 'mono', 0.25, COL.steel, { embed: 0.03, R: 0.25 });
  }, { name: 'Eje de segundos', sym: 120 });
}

function anchorRoot() {
  const b = new PartBuilder().plugColorFor(COL.steel);
  b.virtualPlug('mount', at(A, 0), Z, Y, 'mono', circlePts(0.32, 24));
  rod(b, A, 0.15, -1.36, 5.0, COL.steel, 20);
  disc(b, A, 0.32, 0, 0.12, COL.steel, 0.02, 24);
  b.boss('rear', at(A, -1.5), NZ, Y, 'key2', 0.25, COL.steel, { embed: 0.03, R: 0.22 });
  b.boss('front', at(A, 5.15), Z, Y, 'mono', 0.3, COL.steel, { embed: 0.03, R: 0.3 });
  return b.build({ name: 'Eje del áncora', sym: 0 });
}

function anchorFork() {
  return partAt(at(A, 5.15), Z, Y, 'mono', 0.3, COL.navy, (t) => {
    disc(t, A, 0.36, 5.15, 5.6, COL.navy, 0.03, 28);
    for (const deg of [45, 135]) {
      const P = palletPts(deg);
      const outer = [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2];
      t.prism('z', circlesHull([[...A, 0.26], [...outer, 0.13]]), 5.45, 5.6, COL.navy, 0.02);
      t.prism('z', P, 5.15, 5.6, COL.coral, 0.015);
    }
    // cuerno decorativo hacia arriba
    t.prism('z', circlesHull([[...A, 0.2], [A[0], A[1] + 0.75, 0.08]]), 5.45, 5.6, COL.navy, 0.02);
    rod(t, A, 0.1, 5.58, 5.92, COL.steel, 16);
  }, { name: 'Áncora', sym: 0 });
}

function escapeBridge() {
  const outline = circlesHull([[...PE[0], 0.4], [...PE[1], 0.4], [...E, 0.45], [...A, 0.42]]);
  return partAt(at(PE[0], 5.75), Z, Y, 'mono', 0.3, COL.violet, (t) => {
    t.holedPlateIn(outline, [circ(E, 0.3, 28), circ(A, 0.15, 20)], 5.75, 6.05, new THREE.Matrix4(), COL.violet);
    ring(t, A, 0.17, 0.3, 6.05, 6.09, COL.coral, 0.012);
  }, { name: 'Puente del escape', sym: 0 });
}

// ----------------------------------------------------------------- E · PÉNDULO
// Cadena de arriba hacia abajo. Cada buje sobresale del cuerpo lo que mide su zócalo (0.44·s):
// así el hueco queda a la vista y la pieza siguiente apoya sin meterse en la anterior.
const pz = (y) => [0, y, PZ];
const vrod = (t, r, y0, y1, color, seg = 16) => t.lathe('y', [[0, y0], [r, y0], [r, y1], [0, y1]], color, { seg, center: [0, 0, PZ] });
const sd = (s) => 0.44 * s + 0.005; // lo que sobresale un buje
const PY = {};
PY.block = 16.9; // cara inferior del soporte
PY.spring = PY.block - sd(0.25); // enchufe de la lámina
PY.clampLo = PY.spring - 0.78; // cara inferior de la mordaza baja
PY.rod = PY.clampLo - sd(0.25);
PY.guide = GUIDE_Y + 0.25;
PY.guideLo = GUIDE_Y - 0.25 - sd(0.25);
PY.bob = 4.3;
PY.nut = 1.95;
PY.tip = 1.7 - sd(0.25);

function suspensionRoot() {
  const b = new PartBuilder().plugColorFor(COL.navy);
  b.addPlug('mount', [0, 17.4, -2.1], NZ, Y, 'key2', 0.4);
  b.prism('z', [[-0.6, PY.block], [0.6, PY.block], [0.6, 17.9], [-0.6, 17.9]], -2.6, -2.1, COL.navy, 0.05);
  b.box([0, 17.4, -2.62], [0.9, 0.12, 0.04], COL.yellow, 0.015);
  b.boss('spring', pz(PY.spring), NY, Z, 'mono', 0.25, COL.navy, { embed: 0.1, R: 0.24 });
  return b.build({ name: 'Soporte de suspensión', sym: 0 });
}

function suspensionSpring() {
  const y0 = PY.spring;
  return partAt(pz(y0), NY, Z, 'mono', 0.25, COL.steel, (t) => {
    t.box([0, y0 - 0.1, PZ], [0.5, 0.2, 0.24], COL.steel, 0.04);
    t.box([0, (y0 - 0.2 + PY.clampLo + 0.2) / 2, PZ], [0.34, y0 - PY.clampLo - 0.36, 0.05], COL.steel, 0.012);
    t.box([0, PY.clampLo + 0.1, PZ], [0.5, 0.2, 0.24], COL.steel, 0.04);
    t.boss('rod', pz(PY.rod), NY, Z, 'tri', 0.25, COL.steel, { embed: 0.05, R: 0.24 });
  }, { name: 'Lámina de suspensión', sym: 0 });
}

function pendulumRod() {
  return partAt(pz(PY.rod), NY, Z, 'tri', 0.25, COL.steel, (t) => {
    vrod(t, 0.08, PY.guide + sd(0.25), PY.rod, COL.steel);
    t.boss('guide', pz(PY.guide), NY, Z, 'mono', 0.25, COL.steel, { embed: 0.05, R: 0.24 });
  }, { name: 'Varilla del péndulo', sym: 120 });
}

function forkGuide() {
  return partAt(pz(PY.guide), NY, Z, 'mono', 0.25, COL.yellow, (t) => {
    t.box([0, GUIDE_Y, PZ], [0.44, 0.5, 0.3], COL.yellow, 0.05);
    t.lathe('z', [[0, PZ + 0.1], [0.06, PZ + 0.1], [0.06, -1.74], [0.04, -1.72], [0, -1.72]], COL.steel, { seg: 12, center: [0, GUIDE_Y, 0] });
    t.boss('rod', pz(PY.guideLo), NY, Z, 'duo', 0.25, COL.yellow, { embed: 0.05, R: 0.24 });
  }, { name: 'Guía de la horquilla', sym: 0 });
}

function lowerRod() {
  return partAt(pz(PY.guideLo), NY, Z, 'duo', 0.25, COL.steel, (t) => {
    vrod(t, 0.08, PY.bob + sd(0.3), PY.guideLo, COL.steel);
    t.boss('bob', pz(PY.bob), NY, Z, 'duo', 0.3, COL.steel, { embed: 0.05, R: 0.3 });
  }, { name: 'Varilla inferior', sym: 180 });
}

const BOB_Y = 3.3;
function bob() {
  return partAt(pz(PY.bob), NY, Z, 'duo', 0.3, COL.copper, (t) => {
    t.lathe('z', [[0, PZ - 0.3], [0.78, PZ - 0.3], [1.0, PZ - 0.16], [1.0, PZ + 0.16], [0.78, PZ + 0.3], [0, PZ + 0.3]], COL.copper, { seg: 48, center: [0, BOB_Y, 0] });
    ring(t, [0, BOB_Y], 0.5, 0.62, PZ + 0.3, PZ + 0.33, COL.yellow, 0.01);
    vrod(t, 0.2, 4.14, PY.bob, COL.copper, 20);
    vrod(t, 0.08, PY.nut + sd(0.25), 2.4, COL.steel);
    t.boss('nut', pz(PY.nut), NY, Z, 'hex', 0.25, COL.steel, { embed: 0.06, R: 0.24 });
  }, { name: 'Lenteja', sym: 180 });
}

function ratingNut() {
  return partAt(pz(PY.nut), NY, Z, 'hex', 0.25, COL.yellow, (t) => {
    const hex = circlePts(0.3, 6).map(([x, z]) => [x, -(PZ + z)]);
    t.prism('y', hex, 1.7, PY.nut, COL.yellow, 0.03);
    t.boss('tip', pz(PY.tip), NY, Z, 'hex', 0.25, COL.yellow, { embed: 0.04, R: 0.24 });
  }, { name: 'Tuerca de regulación', sym: 60 });
}

function pointer() {
  return partAt(pz(PY.tip), NY, Z, 'hex', 0.25, COL.coral, (t) => {
    t.lathe('y', [[0, 1.2], [0.1, 1.34], [0.2, PY.tip - 0.06], [0.2, PY.tip], [0, PY.tip]], COL.coral, { seg: 18, center: [0, 0, PZ] });
  }, { name: 'Punta indicadora', sym: 60 });
}

/** horquilla: en el eje del áncora, abraza el perno de la guía del péndulo */
function crutch() {
  return partAt(at(A, -1.5), NZ, Y, 'key2', 0.25, COL.steel, (t) => {
    t.prism('z', circlesHull([[...A, 0.3], [0, GUIDE_Y + 0.05, 0.2]]), -1.65, -1.5, COL.steel, 0.03);
    for (const sx of [-1, 1]) t.box([sx * 0.13, GUIDE_Y, -1.86], [0.07, 0.5, 0.44], COL.steel, 0.02);
  }, { name: 'Horquilla', sym: 0 });
}

// ----------------------------------------------------------------- F · MINUTERÍA
function cannonPinion() {
  return partAt(at(C, 5.48), Z, Y, 'quad', 0.3, COL.yellow, (t) => {
    pinion(t, G.can, C, PH.can, 5.48, 5.75, COL.yellow);
    t.lathe('z', [[0, 5.74], [0.25, 5.74], [0.25, 7.47], [0, 7.47]], COL.yellow, { seg: 24, center: at(C, 0) });
    t.boss('hand', at(C, 7.6), Z, Y, 'mono', 0.25, COL.yellow, { embed: 0.03, R: 0.25 });
  }, { name: 'Piñón de cañón', sym: 90 });
}

function minuteRoot() {
  const b = new PartBuilder().plugColorFor(COL.orange);
  b.addPlug('mount', at(W, 5.4), Z, Y, 'key2', 0.3);
  wheel(b, G.mw, W, PH.mw, 5.5, 5.75, COL.orange, { rim: 0.22, n: 3, a0: 90, hub: 0.36, spokeW: 0.1 });
  disc(b, W, 0.36, 5.4, 5.75, COL.orange, 0.02, 24);
  rod(b, W, 0.15, 5.74, 6.48, COL.steel, 16);
  b.boss('pinion', at(W, 6.6), Z, Y, 'duo', 0.25, COL.steel, { embed: 0.03, R: 0.26 });
  return b.build({ name: 'Rueda de minutos', sym: 0 });
}

function minutePinion() {
  return partAt(at(W, 6.6), Z, Y, 'duo', 0.25, COL.steel, (t) => {
    pinion(t, G.mp, W, PH.mp, 6.6, 6.9, COL.steel);
    rod(t, W, 0.12, 6.89, 6.96, COL.steel, 16);
    t.boss('knob', at(W, 7.08), Z, Y, 'duo', 0.25, COL.steel, { embed: 0.03, R: 0.25 });
  }, { name: 'Piñón de minutos', sym: 180 });
}

function setKnob() {
  return partAt(at(W, 7.08), Z, Y, 'duo', 0.25, COL.coral, (t) => {
    t.prism('z', transform(gearOutline({ teeth: 10, rootR: 0.29, tipR: 0.34, tipHalf: 0.18, rootHalf: 0.35 }, 8), 0, W[0], W[1]), 7.08, 7.22, COL.coral, 0.03); // apenas debajo del aro: sin caras al ras
  }, { name: 'Perilla de ajuste', sym: 36 });
}

function hourWheel() {
  return virtualPartAt(at(C, 6.6), Z, Y, circlePts(0.42, 24), COL.yellow, (t) => {
    t.ringPrism('z', gearPts(G.hw, C, PH.hw), circ(C, 0.3, 32), 6.6, 6.9, COL.yellow, 0.02);
    t.tube('z', 0.3, 0.4, 6.88, 7.29, COL.yellow, { c: 0.02, seg: 32, center: at(C, 0) });
    for (let k = 0; k < 4; k++) disc(t, pol(C, 1.15, 45 + 90 * k), 0.36, 6.9, 6.93, COL.orange, 0.01, 20);
    t.virtualSocket('hand', at(C, 7.3), Z, Y, 'mono', circlePts(0.45, 24));
  }, { name: 'Rueda de horas', sym: 0 });
}

// ----------------------------------------------------------------- G1 · ESFERA
const RING = { rIn: 2.8, rOut: 3.6, z0: 7.0, z1: 7.25 };
const IDX = [['XII', 90], ['III', 0], ['VI', -90], ['IX', 180]];
const BEZEL_DEG = -40;
const SUBDIAL_Y = 12.45;
function dialRoot() {
  const b = new PartBuilder().plugColorFor(COL.white);
  b.addPlug('mount', at(FOOT1, 5.4), Z, Y, 'key3', 0.35);
  const I = new THREE.Matrix4();
  const idxAt = IDX.map(([, a]) => circ(pol(C, 3.2, a), 0.3, 24));
  b.holedPlateIn(circ(C, RING.rOut, 96), [circ(C, RING.rIn, 96), ...idxAt], RING.z0, RING.z1, I, COL.white);
  for (const [f, z0] of [[FOOT1, 5.4], [FOOT2, 5.15]]) rod(b, f, 0.22, z0, RING.z0 + 0.02, COL.steel, 20);
  // brazo hacia la subesfera de segundos
  const sy0 = C[1] + RING.rOut - 0.1, sy1 = SUBDIAL_Y + 0.4;
  b.holedPlateIn([[-0.36, sy0], [0.36, sy0], [0.36, sy1], [-0.36, sy1]], [circ([0, SUBDIAL_Y], 0.3, 24)], RING.z0, RING.z1, I, COL.white);
  b.boss('sub', [0, SUBDIAL_Y, RING.z1], Z, Y, 'mono', 0.3, COL.white, { embed: 0.1, R: 0.3 });
  // oreja del bisel
  const ear = pol(C, 3.85, BEZEL_DEG);
  b.holedPlateIn(circlesHull([[...pol(C, 3.4, BEZEL_DEG), 0.42], [...ear, 0.4]]), [circ(ear, 0.3, 24)], RING.z0, RING.z1, I, COL.white);
  b.boss('bezel', at(ear, RING.z1), Z, Y, 'key2', 0.3, COL.white, { embed: 0.1, R: 0.3 });
  // marcas de las horas (las cuatro principales son piezas)
  for (let h = 0; h < 12; h++) {
    if (h % 3 === 0) continue;
    const a = 90 - h * 30, p = pol(C, 3.25, a);
    b.box([p[0], p[1], RING.z1 + 0.02], [0.42, 0.1, 0.06], COL.ink, 0.02, [0, 0, a * D2R]);
  }
  for (let m = 0; m < 60; m++) {
    if (m % 5 === 0) continue;
    const a = 90 - m * 6, p = pol(C, 3.48, a);
    b.box([p[0], p[1], RING.z1 + 0.015], [0.12, 0.04, 0.04], COL.navy, 0.01, [0, 0, a * D2R]);
  }
  for (const [k, a] of IDX) {
    const p = pol(C, 3.2, a), d = pol([0, 0], 1, a);
    b.boss(`i${k}`, at(p, RING.z1), Z, d, 'duo', 0.3, COL.white, { embed: 0.1, R: 0.3 });
  }
  return b.build({ name: 'Aro horario', sym: 0 });
}

function hourIndex(k, a) {
  const p = pol(C, 3.2, a), d = pol([0, 0], 1, a);
  return partAt(at(p, RING.z1), Z, d, 'duo', 0.3, COL.ink, (t) => {
    if (k === 'XII') for (const s of [-1, 1]) { const q = [p[0] + s * 0.14, p[1]]; t.box([q[0], q[1], RING.z1 + 0.07], [0.16, 0.72, 0.14], COL.ink, 0.04); }
    else t.box([p[0], p[1], RING.z1 + 0.07], [0.72, 0.24, 0.14], COL.ink, 0.04, [0, 0, a * D2R]);
  }, { name: `Índice ${k}`, sym: 180 });
}

function subdial() {
  return partAt([0, SUBDIAL_Y, RING.z1], Z, Y, 'mono', 0.3, COL.white, (t) => {
    t.ringPrism('z', circ(E, 1.2, 64), circ(E, 0.34, 32), RING.z1, RING.z1 + 0.13, COL.white, 0.03);
    t.box([0, (SUBDIAL_Y - 0.35 + E[1] - 1.0) / 2, RING.z1 + 0.065], [0.6, E[1] - 1.0 - SUBDIAL_Y + 0.35, 0.13], COL.white, 0.03);
    for (let k = 0; k < 12; k++) { const a = 90 - k * 30, p = pol(E, 0.98, a); t.box([p[0], p[1], RING.z1 + 0.15], [k % 3 ? 0.14 : 0.24, 0.05, 0.04], COL.ink, 0.01, [0, 0, a * D2R]); }
  }, { name: 'Subesfera de segundos', sym: 0 });
}

// ----------------------------------------------------------------- G2 · CAJA
const CASE = { x: 6.9, wall: 0.6, z0: -3.5, z1: 8.3, top: 12.1 };
CASE.zc = (CASE.z0 + CASE.z1) / 2;
const PLAQUE = [0, 0.9, 7.7];
function caseRoot() {
  const b = new PartBuilder().plugColorFor(COL.navy);
  b.addPlug('mount', [0, 1.375, 0], Z, Y, 'key2', 0.35);
  const xo = CASE.x + CASE.wall + 0.2;
  b.slab('y', [[-xo, 4.3], [xo, 4.3], [xo, -9.0], [-xo, -9.0]], 0, 0.9, COL.navy, {
    sockets: [
      { id: 'wallL', at: [-(CASE.x + CASE.wall / 2), 0.9, CASE.zc], ref: Z, pattern: 'key3', s: 0.3 },
      { id: 'wallR', at: [CASE.x + CASE.wall / 2, 0.9, CASE.zc], ref: Z, pattern: 'mono', s: 0.3 },
      { id: 'beat', at: [0, 0.9, PZ], ref: Z, pattern: 'mono', s: 0.3 },
      { id: 'door', at: [0, 0.9, -3.75], ref: Z, pattern: 'key2', s: 0.3 },
      { id: 'plaque', at: PLAQUE, ref: Z, pattern: 'mono', s: 0.15 },
    ],
  });
  b.box([0, -0.12, 2.35], [2 * xo + 0.3, 0.26, 13.6], COL.ink, 0.08);
  b.box([0, 0.45, 9.02], [2 * xo - 0.4, 0.14, 0.05], COL.glow, 0.02);
  // tope delantero: encastra en la platina
  b.box([0, (0.9 + 1.85) / 2, 0.225], [1.4, 0.95, 0.45], COL.navy, 0.06);
  return b.build({ name: 'Base de la caja', sym: 0 });
}

/** placa del fabricante: va remachada al frente de la base */
function makerPlate() {
  return partAt(PLAQUE, Y, Z, 'mono', 0.15, COL.white, (t) => {
    const [x, y, z] = PLAQUE;
    t.box([x, y + 0.03, z], [2.3, 0.06, 0.62], COL.white, 0.02);
    t.box([x, y + 0.066, z - 0.17], [1.5, 0.014, 0.1], COL.orange, 0.004);
    for (const [dz, w] of [[0.02, 1.2], [0.17, 0.8]]) t.box([x, y + 0.064, z + dz], [w, 0.01, 0.05], COL.ink, 0.003);
  }, { name: 'Placa del fabricante', sym: 0 });
}

function caseWall(side) {
  const x0 = side < 0 ? -(CASE.x + CASE.wall) : CASE.x, x1 = x0 + CASE.wall;
  const xc = (x0 + x1) / 2;
  return partAt([xc, 0.9, CASE.zc], Y, Z, side < 0 ? 'key3' : 'mono', 0.3, COL.blue, (t) => {
    t.slab('y', [[x0, -CASE.z0], [x1, -CASE.z0], [x1, -CASE.z1], [x0, -CASE.z1]], 0.9, CASE.top, COL.blue, {
      sockets: side < 0 ? [{ id: 'dome', at: [xc, CASE.top, CASE.zc], ref: Z, pattern: 'key3', s: 0.3 }] : [],
    });
    t.box([xc, 6.5, CASE.z1 + 0.02], [CASE.wall - 0.24, 10.6, 0.05], COL.sky, 0.02);
  }, { name: side < 0 ? 'Lateral izquierdo' : 'Lateral derecho', sym: 0 });
}

function caseDome() {
  const xc = -(CASE.x + CASE.wall / 2), R0 = CASE.x, R1 = CASE.x + CASE.wall;
  return partAt([xc, CASE.top, CASE.zc], Y, Z, 'key3', 0.3, COL.blue, (t) => {
    const pts = [];
    for (let k = 0; k <= 48; k++) pts.push(pol([0, CASE.top], R1, (180 * k) / 48));
    for (let k = 48; k >= 0; k--) pts.push(pol([0, CASE.top], R0, (180 * k) / 48));
    t.prism('z', pts, CASE.z0, CASE.z1, COL.blue, 0.06);
    const fr = [];
    for (let k = 0; k <= 48; k++) fr.push(pol([0, CASE.top], R1 - 0.12, (180 * k) / 48));
    for (let k = 48; k >= 0; k--) fr.push(pol([0, CASE.top], R0 + 0.12, (180 * k) / 48));
    t.prism('z', fr, CASE.z1 - 0.01, CASE.z1 + 0.04, COL.sky, 0.01);
    t.boss('handle', [0, CASE.top + R1 + sd(0.3), CASE.zc], Y, Z, 'duo', 0.3, COL.blue, { embed: 0.1, R: 0.32 });
  }, { name: 'Cúpula', sym: 0 });
}

function caseHandle() {
  const y0 = CASE.top + CASE.x + CASE.wall + sd(0.3), zc = CASE.zc;
  return partAt([0, y0, zc], Y, Z, 'duo', 0.3, COL.yellow, (t) => {
    t.lathe('y', [[0, y0], [0.42, y0], [0.42, y0 + 0.1], [0.3, y0 + 0.22], [0, y0 + 0.22]], COL.yellow, { seg: 24, center: [0, 0, zc] });
    t.lathe('y', [[0, y0 + 0.2], [0.14, y0 + 0.2], [0.14, y0 + 0.5], [0, y0 + 0.5]], COL.yellow, { seg: 16, center: [0, 0, zc] });
    t.pipe([[-1.4, y0 + 0.3, zc], [-1.4, y0 + 0.75, zc], [-0.8, y0 + 1.1, zc], [0, y0 + 1.18, zc], [0.8, y0 + 1.1, zc], [1.4, y0 + 0.75, zc], [1.4, y0 + 0.3, zc]], 0.12, COL.yellow, { seg: 40, radial: 10 });
    for (const sx of [-1.4, 1.4]) t.lathe('y', [[0, y0 + 0.12], [0.12, y0 + 0.16], [0.19, y0 + 0.28], [0.12, y0 + 0.4], [0, y0 + 0.42]], COL.yellow, { seg: 16, center: [sx, 0, zc] });
    t.pipe([[-1.4, y0 + 0.75, zc], [0, y0 + 0.5, zc], [1.4, y0 + 0.75, zc]], 0.07, COL.yellow, { seg: 20, radial: 8 });
  }, { name: 'Asa', sym: 180 });
}

function beatScale() {
  return partAt([0, 0.9, PZ], Y, Z, 'mono', 0.3, COL.white, (t) => {
    t.box([0, 0.97, PZ], [2.8, 0.14, 0.34], COL.white, 0.04);
    for (let k = -4; k <= 4; k++) t.box([k * 0.3, 1.06, PZ], [k ? 0.04 : 0.07, 0.04, 0.3], k ? COL.navy : COL.coral, 0.01);
  }, { name: 'Escala de batido', sym: 0 });
}

function caseDoor() {
  const z0 = -3.9, z1 = -3.6, R1 = CASE.x + CASE.wall, R0 = 5.9;
  const outer = [[-R1, 0.9], [R1, 0.9]], hole = [[-R0, 2.0], [R0, 2.0]];
  for (let k = 0; k <= 40; k++) outer.push(pol([0, CASE.top], R1, (180 * k) / 40));
  for (let k = 0; k <= 40; k++) hole.push(pol([0, CASE.top], R0, (180 * k) / 40));
  return partAt([0, 0.9, -3.75], Y, Z, 'key2', 0.3, COL.blue, (t) => {
    t.ringPrism('z', outer, hole, z0, z1, COL.blue, 0.04);
    t.prism('z', hole, -3.78, -3.72, 'glass', 0.005);
    t.box([0, 1.25, -3.75], [2 * CASE.x - 0.1, 0.7, 0.5], COL.blue, 0.06);
    t.lathe('z', [[0, z0 - 0.2], [0.12, z0 - 0.2], [0.16, z0 - 0.08], [0.1, z0], [0, z0]], COL.yellow, { seg: 16, center: [CASE.x - 0.5, 7.5, 0] });
  }, { name: 'Puerta trasera', sym: 0 });
}

function bezel() {
  const ear = pol(C, 3.85, BEZEL_DEG);
  return partAt(at(ear, RING.z1), Z, Y, 'key2', 0.3, COL.yellow, (t) => {
    t.tube('z', 3.55, 4.05, 7.75, 8.2, COL.yellow, { c: 0.05, seg: 72, center: at(C, 0) });
    t.prism('z', circ(C, 3.62, 72), 8.04, 8.1, 'glass', 0.005);
    t.box([ear[0], ear[1], (RING.z1 + 7.8) / 2], [0.42, 0.42, 7.8 - RING.z1], COL.yellow, 0.06);
    t.lathe('z', [[0, 7.9], [0.14, 7.9], [0.18, 8.0], [0.14, 8.08], [0, 8.08]], COL.coral, { seg: 16, center: at(pol(C, 4.15, BEZEL_DEG + 180), 0) });
  }, { name: 'Bisel con cristal', sym: 0 });
}

// ----------------------------------------------------------------- H · AGUJAS
function hourHand() {
  return virtualPartAt(at(C, 7.3), Z, Y, circlePts(0.45, 24), COL.ink, (t) => {
    t.ringPrism('z', circ(C, 0.45, 32), circ(C, 0.3, 32), 7.3, 7.42, COL.ink, 0.02);
    const c = C;
    t.prism('z', [[c[0] - 0.14, c[1] + 0.38], [c[0] - 0.22, c[1] + 1.25], [c[0], c[1] + 1.95], [c[0] + 0.22, c[1] + 1.25], [c[0] + 0.14, c[1] + 0.38]], 7.31, 7.41, COL.ink, 0.02);
  }, { name: 'Aguja de horas', sym: 0 });
}

function minuteHand() {
  return partAt(at(C, 7.6), Z, Y, 'mono', 0.25, COL.ink, (t) => {
    disc(t, C, 0.36, 7.6, 7.72, COL.ink, 0.02, 28);
    const c = C;
    t.prism('z', [[c[0] - 0.1, c[1] - 0.6], [c[0] - 0.14, c[1] + 0.3], [c[0] - 0.08, c[1] + 3.0], [c[0], c[1] + 3.32], [c[0] + 0.08, c[1] + 3.0], [c[0] + 0.14, c[1] + 0.3], [c[0] + 0.1, c[1] - 0.6]], 7.61, 7.7, COL.ink, 0.02);
    disc(t, [c[0], c[1] - 0.7], 0.18, 7.61, 7.7, COL.ink, 0.02, 20);
    t.boss('nut', at(C, 7.86), Z, Y, 'hex', 0.25, COL.ink, { embed: 0.03, R: 0.25 });
  }, { name: 'Aguja de minutos', sym: 0 });
}

function secondsHand() {
  return partAt(at(E, 7.45), Z, Y, 'mono', 0.25, COL.coral, (t) => {
    disc(t, E, 0.2, 7.45, 7.55, COL.coral, 0.015, 20);
    t.prism('z', [[E[0] - 0.035, E[1] - 0.36], [E[0] - 0.035, E[1] + 1.02], [E[0], E[1] + 1.07], [E[0] + 0.035, E[1] + 1.02], [E[0] + 0.035, E[1] - 0.36]], 7.46, 7.54, COL.coral, 0.01);
    disc(t, [E[0], E[1] - 0.38], 0.09, 7.46, 7.54, COL.coral, 0.01, 16);
  }, { name: 'Aguja de segundos', sym: 0 });
}

function handNut() {
  return partAt(at(C, 7.86), Z, Y, 'hex', 0.25, COL.yellow, (t) => {
    t.prism('z', circlePts(0.26, 6, C[0], C[1]), 7.86, 7.96, COL.yellow, 0.02);
    t.lathe('z', [[0, 7.95], [0.18, 7.95], [0.12, 8.0], [0, 8.02]], COL.yellow, { seg: 16, center: at(C, 0) });
  }, { name: 'Tuerca de las agujas', sym: 60 });
}

// ----------------------------------------------------------------- cinemática
const _q = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
const AXZ = new THREE.Vector3(0, 0, 1);

/** gira una pieza (o un conjunto envuelto) alrededor de su eje de enchufe (+Z local) */
function spinZ(o, deg) {
  if (!o) return;
  if (!o.userData.q0) o.userData.q0 = o.quaternion.clone();
  o.quaternion.copy(o.userData.q0).multiply(_q.setFromAxisAngle(AXZ, deg * D2R));
}
function wrapSpin(L, id, deg) {
  const r = L.asm[id];
  if (r && r.joined && r.wrapper) spinZ(r.wrapper, deg);
}
/**
 * Gira una pieza alrededor de un eje paralelo a Z (de M) que pasa por P. Su padre es una pieza
 * fija colgada de una raíz dibujada en M: el giro se lleva al marco del padre.
 */
const _m4 = new THREE.Matrix4();
function swingAbout(o, P, deg) {
  if (!o || !o.parent) return;
  if (!o.userData.m0) { o.updateMatrix(); o.userData.m0 = o.matrix.clone(); }
  const par = o.parent;
  par.updateMatrix();
  _m4.copy(par.matrix).invert();
  _m1.makeTranslation(P[0], P[1], P[2]).multiply(_m2.makeRotationZ(deg * D2R)).multiply(_m3.makeTranslation(-P[0], -P[1], -P[2]));
  _m4.multiply(_m1).multiply(par.matrix).multiply(o.userData.m0);
  _m4.decompose(o.position, o.quaternion, o.scale);
}
const clockOf = (L) => L.clk || (L.clk = { wind: 0, free: 0, setMin: 0 });
const ampOf = (L) => (L.ampOverride != null ? L.ampOverride : L.motor == null ? 1 : Math.min(1, Math.max(0, L.motor)));

/** el muelle del trinquete sigue el lomo del gatillo */
function springFollow(psi) {
  const k = CLICK_BACK, r = psi * D2R, c = Math.cos(r), s = Math.sin(r), P = CLICK.pivot;
  const x = k.contact[0] - P[0], y = k.contact[1] - P[1];
  const cp = [P[0] + x * c - y * s, P[1] + x * s + y * c], n = [k.n[0] * c - k.n[1] * s, k.n[0] * s + k.n[1] * c];
  const tgt = [cp[0] + n[0] * k.gap, cp[1] + n[1] * k.gap];
  return ang(CLICK.spring, tgt) - ang(CLICK.spring, CLICK.springTip);
}

/**
 * Todo sale de una variable de tiempo τ = crank / 360 (s) y de tres ajustes: cuerda (wind, giro
 * del eje del barrilete), tren libre (free, sin escape: solo en la demostración de la fase C) y
 * ajuste de agujas (setMin, el cañón patina sobre el eje central).
 */
function animate(L, deg) {
  const k = clockOf(L);
  const s = clockState(deg / 360, { amp: ampOf(L) });
  const f = k.free;
  const center = s.center + f;
  const third = s.third - RATIO.centerToThird * f;
  const escape = s.escape + RATIO.centerToEscape * f;
  const barrel = s.barrel - f / RATIO.barrelToCenter;
  const cannon = center + k.setMin;
  const minuteWheel = -cannon / RATIO.cannonToMinute;
  const hour = cannon / RATIO.minuteToHourHand;
  wrapSpin(L, 'B1', barrel);
  const b1 = L.asm.B1;
  if (b1) {
    spinZ(b1.parts.eje, k.wind - barrel);
    spinZ(b1.parts.cross, genevaGamma(FINGER_REST + k.wind - barrel) - GEN_REST);
  }
  wrapSpin(L, 'C1', center);
  wrapSpin(L, 'C2', third);
  wrapSpin(L, 'D1', escape);
  wrapSpin(L, 'D2', s.pend * FORK_K);
  wrapSpin(L, 'F1', minuteWheel);
  const a = L.asm.A && L.asm.A.parts;
  if (a) {
    spinZ(a.cannon, k.setMin);
    spinZ(a.hourW, hour);
    const psi = clickAngle(clickRadius(k.wind));
    spinZ(a.click, psi);
    spinZ(a.clickSpring, springFollow(psi));
  }
  const e = L.asm.E;
  if (e && e.parts.muelle) swingAbout(e.parts.rod, S, s.pend);
}

// ----------------------------------------------------------------- demostraciones
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
/** tiempo real desde que empezó la demostración (sigue corriendo mientras se espera el toque) */
const realT = (tl) => { if (tl._t0 == null) tl._t0 = now(); return now() - tl._t0; };

/** subconjunto en la mesa: gira alrededor de su eje (la raíz está dibujada en M) */
const spinDemo = (P, rate, rock = 0) => (L, t) => {
  const o = L.rec && L.rec.root;
  if (!o) return;
  if (t == null) { o.position.set(0, 0, 0); o.quaternion.identity(); return; }
  const a = rock ? rock * Math.sin(Math.PI * t) : rate * t;
  _m1.makeTranslation(P[0], P[1], 0).multiply(_m2.makeRotationZ(a * D2R)).multiply(_m3.makeTranslation(-P[0], -P[1], 0));
  _m1.decompose(o.position, o.quaternion, o.scale);
};
const subWind = (L, t) => { clockOf(L).wind = t == null ? 0 : t * 260; animate(L, L.crank); };
const windDemo = (L, t, tl) => { const k = clockOf(L); if (t == null) { k.wind = 0; return; } k.wind = realT(tl) * 220; animate(L, L.crank); };
const freeDemo = (L, t, tl) => { const k = clockOf(L); if (t == null) { k.free = 0; return; } k.free = -realT(tl) * 22; animate(L, L.crank); };
const motorDemo = (L, t) => { if (t == null) return; L.motorTarget = 1; L.motorRate = 1.4; };
const setDemo = (L, t, tl) => { const k = clockOf(L); if (t == null) { k.setMin = 0; return; } k.setMin = -realT(tl) * 150; animate(L, L.crank); };

// ----------------------------------------------------------------- cinemática final
const smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const SHOW_C = [0, 9.6, 2];
/** tomas (marco de la máquina): desde dónde, hacia dónde y con qué suavidad sigue la cámara */
const SHOTS = [
  { t: 0, from: [10, 14, 31], look: SHOW_C, rate: 1.6 },
  { t: 2.0, from: [-8.5, 9.5, 12.5], look: [B[0], B[1], 2.2], rate: 1.9, xray: true },
  { t: 4.9, from: [-15, 11, -15], look: [0, 9.5, -2.3], rate: 1.5, xray: true },
  { t: 7.9, from: [3.2, 17.6, 11.5], look: [0, 15.0, 5.4], rate: 1.7, xray: true },
  { t: 10.5, from: [7.5, 12, 15], look: [T[0], 10, 4.6], to: { from: [6, 5, 15], look: [0, 5.2, 6] }, rate: 1.4, xray: true },
  { t: 13.1, from: [0.4, 7.4, 19.5], look: [0, 7.4, 7.5], rate: 1.8, xray: false },
  { t: 15.8, orbit: true, rate: 1.0, xray: false },
];
const WIND_T = [2.5, 4.6], PUSH_T = 5.2, SET_T = [13.5, 15.5], RESULTS_T = 16.6;
const SET_TO = -(10 * 60 + 10) * 6; // 10:10

function finale(L, tl) {
  const st = L.game.stage, rec = L.rec, t = tl.t;
  const k = clockOf(L);
  if (!tl.init) {
    tl.init = true;
    k.wind = 0; k.free = 0; k.setMin = 0;
    L.crank = 0; L.motor = 0; L.motorTarget = 0;
    tl.D = L.displayMatrix(-12, 0, rec);
    tl.xr = false;
  }
  // la máquina queda parada derecha en la vitrina
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  tl.D.decompose(p, q, sc);
  const kk = smooth((t - 0.4) / 1.2);
  L.work.position.lerpVectors(tl.start.p, p, kk);
  L.work.quaternion.slerpQuaternions(tl.start.q, q, kk);
  // mecanismos
  if (t >= WIND_T[0]) k.wind = smooth((t - WIND_T[0]) / (WIND_T[1] - WIND_T[0])) * 1080;
  if (t >= PUSH_T) { L.motorTarget = 1; L.motorRate = 0.7; } else L.motorTarget = 0;
  if (t >= SET_T[0]) k.setMin = smooth((t - SET_T[0]) / (SET_T[1] - SET_T[0])) * SET_TO;
  if (t < PUSH_T) L.def.animate(L, L.crank);
  // tomas
  let i = 0;
  while (i + 1 < SHOTS.length && SHOTS[i + 1].t <= t) i++;
  const sh = SHOTS[i];
  if (tl.shot !== i) {
    tl.shot = i;
  }
  if (!!sh.xray !== tl.xr) { tl.xr = !!sh.xray; L.setXray(tl.xr); }
  let cam;
  if (sh.orbit) {
    rec.root.updateWorldMatrix(true, false);
    const c = new THREE.Vector3(...SHOW_C).applyMatrix4(rec.root.matrixWorld);
    const R = Math.max(6, L._dispR || 10);
    cam = { pos: L._orbit(18 + (t - sh.t) * 9, 14, L._fitDist(R, 0.7), c), look: c, rate: sh.rate };
  } else {
    let from = sh.from, look = sh.look;
    if (sh.to) {
      const u = smooth((t - sh.t) / ((SHOTS[i + 1]?.t ?? sh.t + 2) - sh.t));
      const mix = (a, b) => a.map((v, j) => v + (b[j] - v) * u);
      from = mix(sh.from, sh.to.from); look = mix(sh.look, sh.to.look);
    }
    const w = L._shotFrom(from, look, rec, 1);
    cam = { pos: w.from, look: w.look, rate: sh.rate };
  }
  st.cine = { ...cam, fov: 36 };
  if (st.camMode !== 'cine') st.setCamMode('cine');
  if (t > RESULTS_T && !tl.panel) { tl.panel = true; L.showResults(); }
}

// ----------------------------------------------------------------- definición del nivel
const SHOW = { dir: [0.45, 0.4, 1] };
const sub = (id, kind, name, root, steps, extra = {}) => ({ id, kind, name, root, mount: { part: 'root', plug: 'mount' }, show: SHOW, steps, ...extra });

export const CLOCK = {
  id: 'clock',
  number: 3,
  name: 'Reloj mecánico',
  subtitle: 'Armá un reloj de péndulo de precisión, rueda por rueda.',
  doneTitle: '¡RELOJ COMPLETADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Platina y pilares', root: plateRoot, zoom: 2.2, show: SHOW,
      steps: [
        { id: 'cojB', name: 'Cojinete del barrilete', make: () => cojinete(B, 'mono', 'key3', 0.4, 'Cojinete del barrilete'), host: { part: 'root', socket: 'cojB' } },
        { id: 'cojC', name: 'Cojinete central', make: () => cojinete(C, 'key2', 'quad', 0.3, 'Cojinete central'), host: { part: 'root', socket: 'cojC' } },
        { id: 'cojT', name: 'Cojinete de la tercera', make: () => cojinete(T, 'key3', 'quad', 0.3, 'Cojinete de la tercera'), host: { part: 'root', socket: 'cojT' } },
        { id: 'pil1', name: 'Pilar del tren', make: () => pillar(P1, 4.85, 'hex', { pattern: 'key2', s: 0.35 }, 'Pilar del tren'), host: { part: 'root', socket: 'pil1' } },
        { id: 'pil2', name: 'Pilar del tren', make: () => pillar(P2, 4.85, 'quad', null, 'Pilar del tren'), host: { part: 'root', socket: 'pil2' } },
        { id: 'pil3', name: 'Pilar del barrilete', make: () => pillar(P3, 1.95, 'tri', { pattern: 'key3', s: 0.35 }, 'Pilar del barrilete'), host: { part: 'root', socket: 'pil3' } },
        { id: 'postL', name: 'Pilar del escape', make: () => escapePost(0), host: { part: 'root', socket: 'postL' } },
        { id: 'postR', name: 'Pilar del escape', make: () => escapePost(1), host: { part: 'root', socket: 'postR' } },
        { id: 'gallo', name: 'Pilar del gallo', make: galloPillar, host: { part: 'root', socket: 'gallo' } },
      ],
    },
    {
      id: 'B', tag: 'B', name: 'Barrilete y cuerda', target: 'A', zoom: 1.6, demo: windDemo,
      steps: [
        {
          id: 'B1', host: { part: 'cojB', socket: 'top' },
          sub: sub('B1', 'barrel', 'Barrilete', barrelRoot, [
            { id: 'spring', name: 'Resorte real', make: mainspring, host: { part: 'root', socket: 'spring' } },
            { id: 'eje', name: 'Eje del barrilete', make: barrelArbor, host: { part: 'root', socket: 'eje' } },
            { id: 'lid', name: 'Tapa del barrilete', make: barrelLid, host: { part: 'root', socket: 'lid' } },
            { id: 'finger', name: 'Dedo de tope', make: stopFinger, host: { part: 'eje', socket: 'top' } },
            { id: 'cross', name: 'Cruz de Malta', make: genevaCross, host: { part: 'lid', socket: 'cross' } },
          ], { demo: subWind, showDur: 3.0 }),
        },
        { id: 'bridgeB', name: 'Puente del barrilete', make: barrelBridge, host: { part: 'pil3', socket: 'top' } },
        { id: 'ratchet', name: 'Rueda de trinquete', make: ratchetWheel, host: { asm: 'B1', part: 'finger', socket: 'top' } },
        { id: 'click', name: 'Trinquete', make: clickPawl, host: { part: 'bridgeB', socket: 'click' } },
        { id: 'clickSpring', name: 'Muelle del trinquete', make: clickSpring, host: { part: 'bridgeB', socket: 'spring' } },
        { id: 'crank', name: 'Manivela de cuerda', make: windingCrank, host: { part: 'ratchet', socket: 'crank' } },
      ],
    },
    {
      id: 'C', tag: 'C', name: 'Tren de ruedas', target: 'A', zoom: 1.8, demo: freeDemo,
      steps: [
        {
          id: 'C1', host: { part: 'cojC', socket: 'top' },
          sub: sub('C1', 'center', 'Móvil central', centerRoot, [
            { id: 'wheel', name: 'Rueda central', make: centerWheel, host: { part: 'root', socket: 'wheel' } },
            { id: 'front', name: 'Eje de minutos', make: centerFront, host: { part: 'wheel', socket: 'front' } },
          ], { demo: spinDemo(C, -70) }),
        },
        {
          id: 'C2', host: { part: 'cojT', socket: 'top' },
          sub: sub('C2', 'third', 'Móvil de la tercera', thirdRoot, [
            { id: 'wheel', name: 'Rueda de la tercera', make: thirdWheel, host: { part: 'root', socket: 'wheel' } },
          ], { demo: spinDemo(T, 90) }),
        },
        { id: 'bridgeT', name: 'Puente del tren', make: trainBridge, host: { part: 'pil1', socket: 'top' } },
      ],
    },
    {
      id: 'D', tag: 'D', name: 'Escape de áncora', target: 'A', zoom: 1.5, demo: motorDemo,
      steps: [
        {
          id: 'D1', host: { part: 'root', socket: 'esc' },
          sub: sub('D1', 'escape', 'Móvil de escape', escapeRoot, [
            { id: 'wheel', name: 'Rueda de escape', make: escapeWheel, host: { part: 'root', socket: 'wheel' } },
            { id: 'arbor', name: 'Eje de segundos', make: secondsArbor, host: { part: 'wheel', socket: 'arbor' } },
          ], { demo: spinDemo(E, -60) }),
        },
        {
          id: 'D2', host: { part: 'root', socket: 'anchor' },
          sub: sub('D2', 'anchor', 'Áncora', anchorRoot, [
            { id: 'fork', name: 'Áncora con paletas', make: anchorFork, host: { part: 'root', socket: 'front' } },
          ], { demo: spinDemo(A, 0, 6) }),
        },
        { id: 'bridgeE', name: 'Puente del escape', make: escapeBridge, host: { part: 'postL', socket: 'top' } },
      ],
    },
    {
      id: 'E', tag: 'E', name: 'Péndulo', root: suspensionRoot, mount: { part: 'root', plug: 'mount' }, zoom: 1.4, demo: motorDemo, show: { dir: [0.5, 0.2, -1] },
      steps: [
        { id: 'muelle', name: 'Lámina de suspensión', make: suspensionSpring, host: { part: 'root', socket: 'spring' } },
        { id: 'rod', name: 'Varilla del péndulo', make: pendulumRod, host: { part: 'muelle', socket: 'rod' } },
        { id: 'guide', name: 'Guía de la horquilla', make: forkGuide, host: { part: 'rod', socket: 'guide' } },
        { id: 'lower', name: 'Varilla inferior', make: lowerRod, host: { part: 'guide', socket: 'rod' } },
        { id: 'bob', name: 'Lenteja', make: bob, host: { part: 'lower', socket: 'bob' } },
        { id: 'nut', name: 'Tuerca de regulación', make: ratingNut, host: { part: 'bob', socket: 'nut' } },
        { id: 'tip', name: 'Punta indicadora', make: pointer, host: { part: 'nut', socket: 'tip' } },
      ],
    },
    {
      id: 'F', tag: 'F', name: 'Minutería', target: 'A', zoom: 1.4, demo: setDemo,
      steps: [
        { id: 'cannon', name: 'Piñón de cañón', make: cannonPinion, host: { asm: 'C1', part: 'front', socket: 'cannon' } },
        {
          id: 'F1', host: { part: 'bridgeT', socket: 'minute' },
          sub: sub('F1', 'minute', 'Rueda de minutos', minuteRoot, [
            { id: 'pinion', name: 'Piñón de minutos', make: minutePinion, host: { part: 'root', socket: 'pinion' } },
            { id: 'knob', name: 'Perilla de ajuste', make: setKnob, host: { part: 'pinion', socket: 'knob' } },
          ], { demo: spinDemo(W, 80) }),
        },
        { id: 'hourW', name: 'Rueda de horas', make: hourWheel, host: { part: 'bridgeT', socket: 'hour' } },
      ],
    },
    {
      id: 'G1', tag: 'G1', name: 'Esfera', root: dialRoot, mount: { part: 'root', plug: 'mount' }, zoom: 1.3, show: SHOW,
      steps: [
        ...IDX.map(([k, a]) => ({ id: `i${k}`, name: `Índice ${k}`, make: () => hourIndex(k, a), host: { part: 'root', socket: `i${k}` }, zoomMin: 1.35 })),
        { id: 'sub', name: 'Subesfera de segundos', make: subdial, host: { part: 'root', socket: 'sub' } },
      ],
    },
    {
      id: 'G2', tag: 'G2', name: 'Caja', root: caseRoot, mount: { part: 'root', plug: 'mount' }, zoom: 2.2, show: SHOW,
      steps: [
        { id: 'wallL', name: 'Lateral izquierdo', make: () => caseWall(-1), host: { part: 'root', socket: 'wallL' } },
        { id: 'wallR', name: 'Lateral derecho', make: () => caseWall(1), host: { part: 'root', socket: 'wallR' } },
        { id: 'dome', name: 'Cúpula', make: caseDome, host: { part: 'wallL', socket: 'dome' } },
        { id: 'handle', name: 'Asa', make: caseHandle, host: { part: 'dome', socket: 'handle' } },
        { id: 'beat', name: 'Escala de batido', make: beatScale, host: { part: 'root', socket: 'beat' } },
        { id: 'plaque', name: 'Placa del fabricante', make: makerPlate, host: { part: 'root', socket: 'plaque' }, zoomMin: 1.3 },
      ],
    },
    {
      id: 'H', tag: 'H', name: 'Montaje final', target: 'A', zoom: 2.0,
      steps: [
        { id: 'crutch', name: 'Horquilla', make: crutch, host: { asm: 'D2', part: 'root', socket: 'rear' } },
        { id: 'joinE', name: 'Péndulo', assembly: 'E', host: { part: 'gallo', socket: 'susp' } },
        { id: 'joinG1', name: 'Esfera', assembly: 'G1', host: { part: 'bridgeT', socket: 'dial' } },
        { id: 'hourHand', name: 'Aguja de horas', make: hourHand, host: { part: 'hourW', socket: 'hand' } },
        { id: 'minuteHand', name: 'Aguja de minutos', make: minuteHand, host: { part: 'cannon', socket: 'hand' } },
        { id: 'secondsHand', name: 'Aguja de segundos', make: secondsHand, host: { asm: 'D1', part: 'arbor', socket: 'hand' } },
        { id: 'handNut', name: 'Tuerca de las agujas', make: handNut, host: { part: 'minuteHand', socket: 'nut' } },
        { id: 'joinG2', name: 'Caja', assembly: 'G2', host: { part: 'root', socket: 'case' } },
        { id: 'door', name: 'Puerta trasera', make: caseDoor, host: { asm: 'G2', part: 'root', socket: 'door' } },
        { id: 'bezel', name: 'Bisel con cristal', make: bezel, host: { asm: 'G1', part: 'root', socket: 'bezel' } },
      ],
    },
  ],
  animate,
  crankRate: 360, // motor 1 = tiempo real (τ en segundos)
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 }, // museo: un tic-tac por batida del péndulo (1 s a ×1)
  xray: [
    ...['root', 'wallL', 'wallR', 'dome', 'handle'].map((part) => ({ asm: 'G2', part })),
    ...['root', 'iXII', 'iIII', 'iVI', 'iIX', 'sub'].map((part) => ({ asm: 'G1', part })),
    ...['door', 'bezel', 'bridgeT', 'bridgeB', 'bridgeE'].map((part) => ({ asm: 'A', part })),
  ],
  shots: { center: SHOW_C },
  stars: { three: 0.8, two: 0.55, maxMissThree: 3, maxMissTwo: 10 },
};

// ----------------------------------------------------------------- banco: herramientas y cámara
// Como en la turbina: el reloj queda en el banco y cada pieza llega con su herramienta. Lo que no
// figura (resortes, varillas, agujas) se calza a mano.
// Marco local de una pieza (su enchufe en P, eje +Z = n): los tornillos y remaches se dan en diseño.
const locAt = (P, n, ref) => {
  const Fi = frameMatrix(P, n, ref).invert();
  return (list) => list.map((p) => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(Fi); return p.length > 3 ? [v.x, v.y, p[3]] : [v.x, v.y]; });
};
const idxRivets = (k, a) => {
  const p = pol(C, 3.2, a), d = pol([0, 0], 1, a), z = RING.z1 + 0.14;
  const pts = k === 'XII' ? [[p[0] - 0.14, p[1] + 0.24, z], [p[0] + 0.14, p[1] - 0.24, z]] : [[p[0] + d[0] * 0.26, p[1] + d[1] * 0.26, z], [p[0] - d[0] * 0.26, p[1] - d[1] * 0.26, z]];
  return locAt(at(p, RING.z1), Z, d)(pts);
};
const BRIDGE_SCREWS = [['bridgeB', at(P3, 1.95), [P3, pol(B, 1.3, 160)], 2.25], ['bridgeT', at(P1, 4.85), [P1, P2], 5.15], ['bridgeE', at(PE[0], 5.75), PE, 6.05]];
CLOCK.screwAt = {
  ...Object.fromEntries(BRIDGE_SCREWS.map(([id, P, list, z]) => [id, locAt(P, Z, Y)(list.map((c) => [c[0], c[1], z, 0.15]))])),
  sub: locAt([0, SUBDIAL_Y, RING.z1], Z, Y)([[0, 12.28, RING.z1 + 0.13, 0.08], [0, 12.74, RING.z1 + 0.13, 0.08]]),
};
CLOCK.rivetAt = {
  ...Object.fromEntries(IDX.map(([k, a]) => [`i${k}`, idxRivets(k, a)])),
  beat: locAt([0, 0.9, PZ], Y, Z)([[-1.32, 1.04, PZ], [1.32, 1.04, PZ]]),
  plaque: locAt(PLAQUE, Y, Z)([[-0.92, 0.96, PLAQUE[2]], [0.92, 0.96, PLAQUE[2]]]),
};
CLOCK.rivetR = { ...Object.fromEntries(IDX.map(([k]) => [`i${k}`, 0.045])), beat: 0.05, plaque: 0.05 };
CLOCK.toolOpts = {
  ...Object.fromEntries(['cojB', 'cojC', 'cojT'].map((id) => [id, { mallet: { hammer: true, size: 0.55 } }])),
  ...Object.fromEntries(['pil1', 'pil2', 'pil3'].map((id) => [id, { wrench: { r: 0.46 } }])),
  postL: { wrench: { r: 0.4 } },
  postR: { wrench: { r: 0.4 } },
  nut: { wrench: { r: 0.3 } },
  handNut: { wrench: { r: 0.27 } },
  lid: { mallet: { hammer: true, size: 0.9 } },
  gallo: { mallet: { hammer: true, size: 0.6 } },
};
outfit(CLOCK, {
  cojB: 'mallet', cojC: 'mallet', cojT: 'mallet', pil1: 'wrench', pil2: 'wrench', pil3: 'wrench', postL: 'wrench', postR: 'wrench', gallo: 'mallet',
  eje: 'oil', lid: 'mallet', bridgeB: 'screws', click: 'oil',
  wheel: 'oil', bridgeT: 'screws', arbor: 'oil', fork: 'oil', bridgeE: 'screws',
  nut: 'wrench', tip: 'driver', pinion: 'oil', knob: 'driver',
  iXII: 'rivet', iIII: 'rivet', iVI: 'rivet', iIX: 'rivet', sub: 'screws',
  handle: 'driver', beat: 'rivet', plaque: 'rivet',
  crutch: 'oil', handNut: 'wrench', bezel: 'driver',
}, { fallback: 'none', view: { fit: 3.4, axis: [0.25, 0.62, 0.74], axisSide: [0.25, 0.62, 0.74], axisTop: [0.15, 0.62, 0.77], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 90 } });

// para las verificaciones por cálculo
export const CLOCK_GEOM = { B, C, T, E, A, W, S, Q, PZ, ESC_R, ESC_TEETH, ESC_PHASE, PALLET, FORK_K, GEN, PEND, palletPts, genevaGamma, clickRadius, clickAngle };
