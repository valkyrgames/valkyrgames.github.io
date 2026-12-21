// NIVEL 1 — TURBINA DE AIRE
//
// Datos del nivel: piezas (con sus zócalos), subensamblajes, orden de construcción, uniones,
// mecanismos que giran y la cinemática final. El juego (level.js) no sabe nada de turbinas:
// todo lo específico vive acá.
//
// Marco de la máquina terminada (M): X = adelante (hacia donde sopla la hélice), Y = arriba,
// Z = costado (lado de la ventana). La base apoya en y = 0. El eje de la turbina está a y = 6.6.
// Cada conjunto se diseña en su propio marco alineado con M:
//   A (base)        origen = centro de la cara superior de la base (= M)
//   B (motor)       origen = centro de la cara delantera del mamparo, sobre el eje (M + (-2, 6.6, 0))
//   C (carcasa)     origen = enchufe de montaje, sobre el eje (M + (-0.5, 6.6, 0))
//   D (rotor)       origen = cara trasera del núcleo (M + (4.45, 6.6, 0))
//
// Cada pieza se modela con su enchufe en el origen; su posición final sale del zócalo donde entra.

import * as THREE from 'three';
import { PartBuilder, COL, circlePts, roundRectPts, sectorPts, hull, frameMatrix } from '../parts.js';
import { gearOutline, transform } from '../gear-geo.js';
import { outfit } from './carpentry/tools.js';
import './appliances/tools.js';
import './mechanics/tools.js';

const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
const rot2 = (pts, deg) => transform(pts, deg);

// ----------------------------------------------------------------- A · BASE Y ESTRUCTURA
function baseRoot() {
  const b = new PartBuilder();
  b.slab('y', roundRectPts(11.2, 8.8, 1.0), -0.9, 0, COL.blue, {
    sockets: [
      { id: 'plat', at: [0.3, 0, 0], ref: X, pattern: 'mono', s: 1 },
      { id: 'bolt1', at: [4.45, 0, 2.9], ref: X, pattern: 'tri', s: 0.6 },
      { id: 'bolt2', at: [4.45, 0, -2.9], ref: X, pattern: 'duo', s: 0.6 },
      { id: 'bolt3', at: [-4.45, 0, 2.9], ref: X, pattern: 'quad', s: 0.6 },
      { id: 'bolt4', at: [-4.45, 0, -2.9], ref: X, pattern: 'hex', s: 0.6 },
    ],
  });
  b.prism('y', roundRectPts(11.5, 9.1, 1.15), -0.78, -0.42, COL.white, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([sx * 5.3, -0.4, sz * 4.1], [1.1, 1.0, 1.1], COL.orange, 0.2);
  b.box([0.3, -0.6, 4.56], [5.6, 0.16, 0.1], COL.glow, 0.05);
  b.box([0.3, -0.6, -4.56], [5.6, 0.16, 0.1], COL.glow, 0.05);
  b.box([5.76, -0.6, 0], [0.1, 0.16, 4.6], COL.glow, 0.05);
  return b.build({ name: 'Base principal', sym: 360 });
}

function platform() {
  const b = new PartBuilder({ n: Y, ref: X, pattern: 'mono', s: 1 }).plugColorFor(COL.white);
  b.slab('y', roundRectPts(7.4, 4.2, 0.7), 0, 0.6, COL.white, {
    sockets: [
      { id: 'stand', at: [-2.55, 0.6, 0], ref: X, pattern: 'mono', s: 1 },
      { id: 'saddle', at: [2.7, 0.6, 0], ref: X, pattern: 'duo', s: 1 },
      { id: 'pilL', at: [-0.9, 0.6, -1.5], ref: X, pattern: 'duo', s: 0.6 }, // lejos del pie del soporte (las pestañas se pisaban)
      { id: 'pilR', at: [-0.9, 0.6, 1.5], ref: X, pattern: 'hex', s: 0.6 },
    ],
  });
  b.prism('y', roundRectPts(7.6, 4.4, 0.8), 0.08, 0.26, COL.orange, 0.05);
  // franja del frente donde va la placa de identificación
  b.slab('x', roundRectPts(1.7, 0.3, 0.06).map(([u, v]) => [u, v + 0.43]), 3.66, 3.72, COL.navy, { bevel: 0.015, sockets: [{ id: 'label', at: [3.72, 0.43, 0], ref: Z, pattern: 'mono', s: 0.15 }] });
  return b.build({ name: 'Plataforma superior', sym: 360 });
}

function motorStand() {
  const b = new PartBuilder({ n: Y, ref: X, pattern: 'mono', s: 1 }).plugColorFor(COL.blue);
  b.lathe('y', [[0, 0], [1.3, 0], [1.38, 0.06], [1.38, 0.2], [1.25, 0.28], [1.0, 0.32], [1.0, 1.0], [0, 1.0]], COL.orange);
  b.slab('y', circlePts(1.06, 56), 0.95, 1.65, COL.blue, { sockets: [{ id: 'top', at: [0, 1.65, 0], ref: X, pattern: 'key2', s: 1 }] });
  b.tube('y', 0.9, 1.12, 0.55, 0.7, COL.white);
  return b.build({ name: 'Soporte del motor', sym: 360 });
}

function sidePillar(pattern, topPattern) {
  const b = new PartBuilder({ n: Y, ref: X, pattern, s: 0.6 }).plugColorFor(COL.navy);
  b.lathe('y', [[0, 0], [0.74, 0], [0.8, 0.05], [0.8, 0.16], [0.62, 0.24], [0.55, 0.3], [0.55, 1.36], [0, 1.36]], COL.navy);
  b.slab('y', circlePts(0.62, 48), 1.3, 1.78, COL.blue, { sockets: [{ id: 'top', at: [0, 1.78, 0], ref: X, pattern: topPattern, s: 0.6 }] });
  b.tube('y', 0.5, 0.6, 0.7, 0.82, COL.white);
  return b.build({ name: 'Soporte lateral', sym: 0 });
}

function bushing(pattern) {
  const b = new PartBuilder({ n: Y, ref: X, pattern, s: 0.6 }).plugColorFor(COL.orange);
  b.lathe('y', [[0, 0], [0.62, 0], [0.62, 0.24], [0.56, 0.33], [0.45, 0.35], [0, 0.35]], COL.orange);
  b.lathe('y', [[0.2, 0.349], [0.36, 0.349], [0.36, 0.352], [0.2, 0.352]], COL.ink);
  return b.build({ name: 'Buje', sym: 0 });
}

function saddle() {
  const b = new PartBuilder({ n: Y, ref: X, pattern: 'duo', s: 1 }).plugColorFor(COL.orange);
  // apoyo cóncavo: copia el aro delantero de la carcasa (r 4.1 con centro a 6.0 sobre el enchufe)
  const pts = [];
  pts.push([1.6, 0], [-1.6, 0]); // canónico x: u = -z, v = y
  const arc = [];
  for (let i = 0; i <= 24; i++) {
    const z = -1.6 + (3.2 * i) / 24;
    arc.push([-z, 6.0 - Math.sqrt(4.1 * 4.1 - z * z) - 0.03]);
  }
  const outline = [[1.6, 0], [1.6, arc[0][1]], ...arc.slice(1, -1), [-1.6, arc[24][1]], [-1.6, 0]];
  b.prism('x', outline, -0.4, 0.4, COL.orange, 0.06);
  b.box([0, 0.5, 0], [0.86, 0.3, 3.0], COL.navy, 0.08);
  b.box([0, 0.09, 0], [1.7, 0.18, 3.5], COL.navy, 0.05); // pie: se atornilla a la plataforma (tapa entera la boca)
  return b.build({ name: 'Soporte delantero', sym: 180 });
}

function bolt(pattern) {
  const b = new PartBuilder({ n: Y, ref: X, pattern, s: 0.6 }).plugColorFor(COL.steel);
  const hex = []; for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; hex.push([Math.cos(t) * 0.78, Math.sin(t) * 0.78]); }
  b.prism('y', hex, 0, 0.36, COL.steel, 0.07);
  b.lathe('y', [[0, 0.3], [0.42, 0.3], [0.38, 0.46], [0.22, 0.54], [0, 0.56]], COL.steel);
  return b.build({ name: 'Perno de anclaje', sym: 60 });
}

function plate() {
  // placa de identificación (remachada): blanca, con la franja naranja de la marca
  const b = new PartBuilder({ n: X, ref: Z, pattern: 'mono', s: 0.15 }).plugColorFor(COL.white); // la muesca de la boca va de costado (hacia arriba asomaba sobre la franja)
  b.box([0.026, 0, 0], [0.04, 0.27, 1.5], COL.white, 0.01); // apenas separada de la franja: sin caras pegadas
  b.box([0.051, 0, -0.1], [0.012, 0.08, 0.8], COL.orange, 0.004);
  return b.build({ name: 'Placa de identificación', sym: 360 });
}

// ----------------------------------------------------------------- B · MOTOR Y TRANSMISIÓN
// Ejes sobre el mamparo (y, z):  O (salida, eje de la turbina) = (0, 0)
//   S (secundario) = (-2.3, 0)   ·   M (motor) = (-1.1, 2.08)   ·  |M - S| = 2.40 = paso de 2 ruedas
const PM = [-1.1, 2.08], PS = [-2.3, 0];
const PULLEY_S = { groove: 0.88, flange: 0.98 }, PULLEY_B = { groove: 1.0, flange: 1.1 };
const BELT_T = 0.12, BELT_X = [-0.33, -0.04];

function bulkheadRoot() {
  const b = new PartBuilder();
  b.slab('x', circlePts(4.0, 96), -0.5, 0, COL.blue, {
    sockets: [
      { id: 'm', at: [0, PM[0], PM[1]], ref: Y, pattern: 'tri', s: 0.6 },
      { id: 's', at: [0, PS[0], PS[1]], ref: Y, pattern: 'quad', s: 0.6 },
      { id: 'o', at: [0, 0, 0], ref: Y, pattern: 'key3', s: 0.6 },
      { id: 'jbox', at: [-0.5, 1.4, -2.2], face: 'bottom', ref: Y, pattern: 'duo', s: 0.5 },
    ],
  });
  b.boss('motor', [-0.94, PM[0], PM[1]], NX, Y, 'key2', 1, COL.navy, { R: 1.12, embed: 0.4 });
  b.tube('x', 3.92, 4.08, -0.46, -0.04, COL.orange);
  // pie de montaje (va sobre el soporte del motor de la base)
  b.box([-0.52, -4.02, 0], [0.96, 0.76, 1.7], COL.navy, 0.14); // no asoma delante del mamparo: ahí pasa el aro de la carcasa
  b.plugColorFor(COL.navy).addPlug('mount', [-0.25, -4.4, 0], Y, X, 'key2', 1);
  // correa: zócalo virtual (se alinea su forma). Plano de las caras delanteras de las poleas.
  b.virtualSocket('belt', [1.5, -1.15, 0], X, Y, 'mono', beltOutline(0.0));
  // asiento de la carcasa: delante de la polea grande, fijo al mamparo (no a la polea, que gira y entra
  // en cualquiera de sus cuatro posiciones: la carcasa quedaría dada vuelta, con la ventana abajo)
  b.sockets.casing = { matrix: frameMatrix([1.5, 0, 0], X, Y), pattern: 'mono', s: 0.6 };
  return b.build({ name: 'Mamparo de transmisión', sym: 360 });
}

function junctionBox() {
  // caja de bornes del motor, en la cara trasera del mamparo: cuerpo, tapa atornillada y prensacable
  const b = new PartBuilder({ n: NX, ref: Y, pattern: 'duo', s: 0.5 }).plugColorFor(COL.navy);
  b.box([-0.27, 0, 0], [0.5, 1.0, 1.3], COL.navy, 0.08);
  b.box([-0.57, 0, 0], [0.1, 0.9, 1.2], COL.white, 0.04);
  b.lathe('y', [[0, -0.78], [0.12, -0.78], [0.12, -0.66], [0.16, -0.62], [0.16, -0.5], [0, -0.5]], COL.orange, { seg: 18, center: [-0.27, 0, 0.3] });
  b.lathe('y', [[0, -1.1], [0.07, -1.1], [0.07, -0.78], [0, -0.78]], COL.ink, { seg: 10, center: [-0.27, 0, 0.3] });
  return b.build({ name: 'Caja de bornes', sym: 360 });
}

function motorSeg(name, pattern, sockPattern, len, r, color, deco, sym = 0, ps = 1, ss = 1) {
  const b = new PartBuilder({ n: NX, ref: Y, pattern, s: ps }).plugColorFor(color);
  const sockets = sockPattern ? [{ id: 'rear', at: [-len, 0, 0], face: 'bottom', ref: Y, pattern: sockPattern, s: ss }] : [];
  b.slab('x', circlePts(r, 64), -len, 0, color, { sockets });
  if (deco) deco(b);
  return b.build({ name, sym });
}
const motorHousing = () => motorSeg('Carcasa del motor', 'key2', 'duo', 1.1, 1.3, COL.blue, (b) => {
  b.tube('x', 1.2, 1.46, -0.14, -0.004, COL.navy);
  for (const x of [-0.35, -0.6, -0.85]) b.tube('x', 1.2, 1.4, x - 0.08, x + 0.04, COL.white);
});
const stator = () => motorSeg('Estator', 'duo', 'quad', 0.7, 1.24, COL.white, (b) => {
  for (let i = 0; i < 12; i++) {
    const t = ((i + 0.5) / 12) * Math.PI * 2;
    b.box([-0.35, Math.cos(t) * 1.27, Math.sin(t) * 1.27], [0.5, 0.2, 0.3], COL.copper, 0.06, [t, 0, 0]);
  }
}, 30);
const motorRotor = () => motorSeg('Rotor del motor', 'quad', 'quad', 0.5, 1.08, COL.copper, (b) => {
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2;
    b.box([-0.25, Math.cos(t) * 1.08, Math.sin(t) * 1.08], [0.4, 0.06, 0.16], COL.ink, 0.02, [t, 0, 0]);
  }
  b.tube('x', 0.98, 1.12, -0.06, 0, COL.yellow);
}, 90);
const rearBearing = () => motorSeg('Cojinete trasero', 'quad', 'quad', 0.35, 1.16, COL.white, (b) => {
  b.tube('x', 1.06, 1.2, -0.28, -0.18, COL.navy);
}, 0, 1, 0.7); // boca de atrás más chica: con s 1 era más honda que el cojinete y el enchufe de la tapa lo atravesaba

function shaftStub(name, pattern, top) {
  const b = new PartBuilder({ n: X, ref: Y, pattern, s: 0.6 }).plugColorFor(COL.steel);
  b.slab('x', circlePts(0.62, 48), 0, 0.45, COL.steel, { sockets: [{ id: 'front', at: [0.45, 0, 0], ref: Y, pattern: top, s: 0.6 }] });
  b.tube('x', 0.5, 0.78, 0, 0.1, COL.navy);
  return b.build({ name, sym: 0 });
}

/** Rueda dentada de 12 dientes (paso 1.2). phase = giro del perfil en el plano canónico. */
function gearWheel(name, pattern, phaseDeg, color, frontSocket, dots, inset = 0) {
  const b = new PartBuilder({ n: X, ref: Y, pattern, s: 0.6 }).plugColorFor(color);
  const prof = rot2(gearOutline(), phaseDeg);
  b.ringPrism('x', prof, circlePts(0.6, 40), 0.04 + inset, 0.4 - inset, color, 0.035); // inset: la rueda que engrana queda apenas más fina (las puntas de los dientes no comparten cara)
  // buje (con o sin zócalo delantero)
  if (frontSocket) b.slab('x', circlePts(0.62, 48), 0, 0.6, COL.white, { sockets: [{ id: 'front', at: [0.6, 0, 0], ref: Y, pattern: frontSocket, s: 0.6 }] });
  else b.lathe('x', [[0, 0], [0.62, 0], [0.62, 0.52], [0.55, 0.6], [0.25, 0.64], [0, 0.64]], COL.white);
  // alma con agujeros (tinta) para que se lea el giro
  for (let i = 0; i < dots; i++) {
    const t = (i / dots) * Math.PI * 2;
    b.lathe('x', [[0, 0.405 - inset], [0.13, 0.405 - inset], [0.13, 0.41 - inset], [0, 0.41 - inset]], COL.ink, { seg: 18, center: [0, Math.cos(t) * 0.82, Math.sin(t) * 0.82] });
  }
  // simetría visual: dientes (30°) + agujeros + zócalo delantero
  return b.build({ name, sym: dots === 6 ? 60 : 90 });
}

function pulley(name, pattern, dims, color, frontSocket) {
  const b = new PartBuilder({ n: X, ref: Y, pattern, s: 0.6 }).plugColorFor(color);
  // pestaña solo atrás: la correa entra deslizando desde adelante
  b.lathe('x', [[0.55, 0], [dims.flange - 0.03, 0], [dims.flange, 0.03], [dims.flange, 0.07], [dims.groove + 0.02, 0.1], [0.55, 0.1]], COL.navy);
  if (frontSocket) b.slab('x', circlePts(dims.groove, 64), 0, 0.45, color, { sockets: [{ id: 'front', at: [0.45, 0, 0], ref: Y, pattern: frontSocket, s: 0.6 }] });
  else b.slab('x', circlePts(dims.groove, 64), 0, 0.45, color, {});
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + 0.4;
    b.lathe('x', [[0, 0.449], [0.11, 0.449], [0.11, 0.452], [0, 0.452]], COL.ink, { seg: 16, center: [0, Math.cos(t) * dims.groove * 0.62, Math.sin(t) * dims.groove * 0.62] });
  }
  return b.build({ name, sym: 90 });
}

/** Contorno de la correa en el plano de su marco (x = sobre la línea S-O, y = costado). */
function beltOutline(extra) {
  const pts = [];
  for (const [cx, r] of [[1.15, PULLEY_B.groove + BELT_T + extra], [-1.15, PULLEY_S.groove + BELT_T + extra]]) {
    for (let i = 0; i < 48; i++) { const t = (i / 48) * Math.PI * 2; pts.push([cx + Math.cos(t) * r, Math.sin(t) * r]); }
  }
  return hull(pts);
}
function beltPath(rOff) {
  const pts = [];
  for (const [cx, r] of [[1.15, PULLEY_B.groove + rOff], [-1.15, PULLEY_S.groove + rOff]]) {
    for (let i = 0; i < 64; i++) { const t = (i / 64) * Math.PI * 2; pts.push([cx + Math.cos(t) * r, Math.sin(t) * r]); }
  }
  return hull(pts);
}

function belt() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'mono', s: 1, virtual: true, rimPts: beltOutline(0) });
  // en diseño: marco con X_local = +Y y Y_local = +Z  ->  canónico 'x' (u = -z, v = y)
  const toCanon = (p) => [-p[1], p[0]];
  const outer = beltOutline(0).map(toCanon);
  const inner = beltPath(0).map(toCanon);
  b.ringPrism('x', outer, inner, BELT_X[0], BELT_X[1], COL.violet, 0.03);
  const m = b.build({ name: 'Correa', sym: 360 });
  m.userData.part.beltPath = beltPath(BELT_T + 0.01); // para los tacos que corren (marco local: x, y)
  m.userData.part.beltZ = (BELT_X[0] + BELT_X[1]) / 2;
  return m;
}

// ----------------------------------------------------------------- C · CARCASA
function casingRoot() {
  const b = new PartBuilder();
  // los rayos van delante de la correa y de las poleas (antes las atravesaban): buje más largo
  b.slab('x', circlePts(0.75, 48), 0, 0.7, COL.white, { sockets: [{ id: 'hub', at: [0.7, 0, 0], ref: Y, pattern: 'key3', s: 0.6 }] });
  b.plugColorFor(COL.white).addPlug('mount', [0, 0, 0], X, Y, 'mono', 0.6);
  for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    b.box([0.59, dy * 2.3, dz * 2.3], [0.2, dy ? 3.1 : 0.3, dz ? 3.1 : 0.3], COL.white, 0.08);
  }
  b.tube('x', 3.8, 3.95, -1.49, 0.69, 'glass', { seg: 72 }); // los extremos del vidrio quedan adentro de los aros (sin caras pegadas que titilen)
  b.tube('x', 3.78, 4.06, -1.5, -1.28, COL.orange, { seg: 72 });
  b.tube('x', 3.78, 4.06, 0.48, 0.7, COL.white, { seg: 72 });
  return b.build({ name: 'Aro trasero', sym: 360 });
}

function mainShaft() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'key3', s: 0.6 }).plugColorFor(COL.steel);
  b.slab('x', circlePts(0.6, 48), 0, 2.2, COL.steel, { sockets: [{ id: 'front', at: [2.2, 0, 0], ref: Y, pattern: 'key2', s: 0.6 }] });
  for (const x of [0.5, 1.1, 1.7]) b.tube('x', 0.55, 0.7, x - 0.06, x + 0.06, COL.navy);
  return b.build({ name: 'Eje principal', sym: 0 });
}

function windowCasing() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'key2', s: 0.6 }).plugColorFor(COL.white);
  b.slab('x', circlePts(0.75, 48), 0, 0.5, COL.white, { sockets: [{ id: 'front', at: [0.5, 0, 0], ref: Y, pattern: 'mono', s: 0.6 }] });
  // araña de 3 rayos
  for (let i = 0; i < 3; i++) {
    const t = (i / 3) * Math.PI * 2 + Math.PI / 2;
    b.box([0.15, Math.cos(t) * 2.3, Math.sin(t) * 2.3], [0.24, 3.1, 0.28], COL.blue, 0.08, [t, 0, 0]);
  }
  b.tube('x', 3.8, 3.95, -2.19, 0.29, 'glass', { seg: 72 });
  // casco opaco: abajo y del lado de atrás. Ventana: arriba y del lado de la cámara (+Z)
  b.prism('x', sectorPts(3.785, 3.985, 205, 425, 60), -2.2, 0.3, COL.white, 0.04);
  b.tube('x', 3.78, 4.04, -2.2, -2.0, COL.blue, { seg: 72 });
  b.tube('x', 3.78, 4.04, 0.1, 0.3, COL.blue, { seg: 72 });
  return b.build({ name: 'Carcasa con ventana', sym: 360 });
}

function frontBearing() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'mono', s: 0.6 }).plugColorFor(COL.navy);
  b.slab('x', circlePts(0.8, 48), 0, 0.35, COL.navy, { sockets: [{ id: 'front', at: [0.35, 0, 0], ref: Y, pattern: 'key3', s: 0.6 }] });
  b.tube('x', 0.72, 0.86, 0.1, 0.22, COL.yellow);
  return b.build({ name: 'Cojinete delantero', sym: 0 });
}

function frontRing() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'key3', s: 0.6 }).plugColorFor(COL.white);
  b.slab('x', circlePts(0.75, 48), 0, 0.45, COL.white, { sockets: [{ id: 'front', at: [0.45, 0, 0], ref: Y, pattern: 'quad', s: 0.6 }] });
  for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.box([0.2, dy * 2.3, dz * 2.3], [0.26, dy ? 3.1 : 0.3, dz ? 3.1 : 0.3], COL.orange, 0.1);
  b.tube('x', 3.78, 4.1, -0.55, 0.45, COL.orange, { seg: 80 });
  b.tube('x', 4.05, 4.14, -0.2, 0.1, COL.white, { seg: 80 });
  // bocas chicas: con s 0.6 el resalte asomaba sobre el aro de la carcasa y el anillo frontal
  b.boss('top', [-0.05, 4.32, 0], Y, X, 'duo', 0.45, COL.orange, { embed: 0.42 });
  b.boss('ventL', [-0.05, 0, -4.32], NZ, X, 'duo', 0.45, COL.orange, { embed: 0.42 });
  b.boss('ventR', [-0.05, 0, 4.32], Z, X, 'mono', 0.45, COL.orange, { embed: 0.42 });
  return b.build({ name: 'Aro de soporte', sym: 360 });
}

function vent(pattern, side) {
  const n = side > 0 ? Z : NZ;
  const b = new PartBuilder({ n, ref: X, pattern, s: 0.45 }).plugColorFor(COL.white);
  const s = side;
  b.box([0, 0, s * 0.11], [0.9, 1.6, 0.22], COL.white, 0.08); // no llega al anillo frontal (caras pegadas)
  for (let i = 0; i < 4; i++) b.box([0, -0.48 + i * 0.32, s * 0.225], [0.72, 0.1, 0.02], COL.ink, 0.01);
  return b.build({ name: 'Rejilla de ventilación', sym: 180 });
}

function intakeRing() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'quad', s: 0.6 }).plugColorFor(COL.white);
  b.slab('x', circlePts(0.75, 48), 0, 0.35, COL.white, { sockets: [{ id: 'front', at: [0.35, 0, 0], ref: Y, pattern: 'quad', s: 0.6 }] });
  for (const [dy, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.box([0.14, dy * 2.38, dz * 2.38], [0.2, dy ? 3.3 : 0.22, dz ? 3.3 : 0.22], COL.navy, 0.07);
  b.lathe('x', [[4.02, 0], [4.42, 0], [4.56, 0.12], [4.62, 0.4], [4.62, 1.5], [4.5, 1.86], [4.28, 2.0], [4.1, 1.95], [4.0, 1.75], [4.0, 0.05], [4.02, 0]], COL.orange, { seg: 96 });
  b.tube('x', 4.58, 4.66, 0.7, 0.95, COL.white, { seg: 96 });
  return b.build({ name: 'Anillo frontal', sym: 90 });
}

// ----------------------------------------------------------------- D · ROTOR Y HÉLICE
const BLADE_PATTERNS = ['mono', 'key2', 'mono', 'key3', 'mono', 'key2', 'mono', 'key3'];
const BLADE_ANG = (k) => ((22.5 + 45 * k) * Math.PI) / 180;

function rotorRoot() {
  const b = new PartBuilder();
  b.slab('x', circlePts(1.45, 72), 0, 1.0, COL.blue, {
    sockets: [
      { id: 'cone', at: [1, 0, 0], ref: Y, pattern: 'tri', s: 0.6 },
      { id: 'hub', at: [0, 0, 0], face: 'bottom', ref: Y, pattern: 'duo', s: 0.6 },
    ],
  });
  for (let k = 0; k < 8; k++) {
    const t = BLADE_ANG(k);
    const d = [0, Math.cos(t), Math.sin(t)];
    b.boss(`b${k}`, [0.5, d[1] * 1.6, d[2] * 1.6], d, X, BLADE_PATTERNS[k], 0.5, COL.white, { embed: 0.3 });
  }
  b.tube('x', 1.3, 1.5, 0.06, 0.2, COL.orange);
  b.tube('x', 1.3, 1.5, 0.8, 0.94, COL.orange);
  return b.build({ name: 'Núcleo del rotor', sym: 360 });
}

function rotorHub() {
  const b = new PartBuilder({ n: NX, ref: Y, pattern: 'duo', s: 0.6 }).plugColorFor(COL.navy);
  b.lathe('x', [[0, -0.6], [0.78, -0.6], [0.9, -0.5], [0.9, -0.05], [0.85, 0], [0, 0]], COL.navy);
  b.tube('x', 0.86, 0.95, -0.42, -0.24, COL.orange);
  b.plugColorFor(COL.white).addPlug('mount', [-0.6, 0, 0], X, Y, 'quad', 0.6);
  return b.build({ name: 'Buje central', sym: 90 });
}

function blade(pattern) {
  // marco canónico de la pieza: Z = radial, X = axial (adelante), Y = tangencial
  const b = new PartBuilder({ n: Z, ref: X, pattern, s: 0.5 }).plugColorFor(COL.white);
  b.lathe('z', [[0, 0], [0.48, 0], [0.5, 0.03], [0.5, 0.1], [0.4, 0.16], [0, 0.17]], COL.white);
  const shape = new THREE.Shape([[-0.24, 0.08], [0.24, 0.08], [0.5, 0.8], [0.52, 1.6], [0.36, 2.12], [0.12, 2.22], [-0.18, 2.18], [-0.4, 1.86], [-0.46, 1.0], [-0.36, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -0.03);
  g.rotateX(Math.PI / 2); // (x, y, z) -> (x, -z, y): radial a +Z, espesor a Y
  g.rotateZ((34 * Math.PI) / 180); // paso de la pala
  g.computeVertexNormals();
  b.add(g, COL.white);
  // puntera de color
  const tip = new THREE.Shape([[-0.12, 2.0], [0.4, 2.06], [0.34, 2.14], [0.12, 2.22], [-0.16, 2.18]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tg = new THREE.ExtrudeGeometry(tip, { depth: 0.1, bevelEnabled: false });
  tg.translate(0, 0, -0.05); tg.rotateX(Math.PI / 2); tg.rotateZ((34 * Math.PI) / 180);
  b.add(tg, COL.orange);
  return b.build({ name: 'Aspa', sym: 360 });
}

function cone() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'tri', s: 0.6 }).plugColorFor(COL.orange);
  b.lathe('x', [[0, 0], [1.2, 0], [1.24, 0.05], [1.18, 0.3], [0.95, 0.75], [0.62, 1.18], [0.3, 1.5], [0.08, 1.66], [0, 1.68]], COL.orange, { seg: 48 });
  b.tube('x', 1.1, 1.26, 0.04, 0.16, COL.white);
  return b.build({ name: 'Cono central', sym: 0 });
}

// ----------------------------------------------------------------- E · CIERRE
function rearCap() {
  const b = new PartBuilder({ n: NX, ref: Y, pattern: 'quad', s: 0.7 }).plugColorFor(COL.blue);
  const prof = [[0, 0], [1.18, 0]];
  for (let i = 0; i < 5; i++) { const x = -0.08 - i * 0.16; prof.push([1.22, x], [1.1, x - 0.08]); }
  prof.push([1.02, -0.92], [0.6, -0.98], [0, -0.98]);
  b.lathe('x', prof.reverse(), COL.blue, { seg: 56 }); // el perfil va hacia -x: al revés quedaba dado vuelta (se veía por dentro, como de vidrio)
  b.tube('x', 0.42, 0.7, -1.02, -0.96, COL.orange);
  b.lathe('x', [[0, -0.99], [0.4, -0.99], [0.4, -0.985], [0, -0.985]], COL.ink);
  return b.build({ name: 'Tapa trasera', sym: 0 });
}

function handle() {
  const b = new PartBuilder({ n: Y, ref: X, pattern: 'duo', s: 0.45 }).plugColorFor(COL.orange);
  // base chica: entra entera en el aro (antes se metía en el anillo frontal)
  b.lathe('y', [[0, 0], [0.46, 0], [0.46, 0.12], [0.35, 0.12], [0.3, 0.2], [0.27, 0.25], [0.27, 0.86], [0, 0.86]], COL.orange);
  b.lathe('x', [[0, -1.75], [0.18, -1.74], [0.3, -1.62], [0.32, -1.45], [0.32, 1.45], [0.3, 1.62], [0.18, 1.74], [0, 1.75]], COL.orange, { center: [0, 1.05, 0] });
  b.tube('x', 0.3, 0.36, -1.2, -0.95, COL.navy, { center: [0, 1.05, 0] });
  b.tube('x', 0.3, 0.36, 0.95, 1.2, COL.navy, { center: [0, 1.05, 0] });
  return b.build({ name: 'Asa superior', sym: 180 });
}

// ----------------------------------------------------------------- definición del nivel
const BL = (k) => ({ id: `blade${k}`, name: 'Aspa', make: () => blade(BLADE_PATTERNS[k]), host: { part: 'root', socket: `b${k}` } });

export const TURBINE = {
  id: 'turbine',
  number: 1,
  name: 'Turbina de Aire',
  subtitle: 'Construí una turbina funcional de alta potencia.',
  assemblies: [
    {
      id: 'A', name: 'Base y estructura', root: baseRoot, zoom: 1.95,
      steps: [
        { id: 'plat', name: 'Plataforma superior', make: platform, host: { part: 'root', socket: 'plat' } },
        { id: 'stand', name: 'Soporte del motor', make: motorStand, host: { part: 'plat', socket: 'stand' } },
        { id: 'pilL', name: 'Soporte lateral', make: () => sidePillar('duo', 'quad'), host: { part: 'plat', socket: 'pilL' } },
        { id: 'pilR', name: 'Soporte lateral', make: () => sidePillar('hex', 'hex'), host: { part: 'plat', socket: 'pilR' } },
        { id: 'bujL', name: 'Buje', make: () => bushing('quad'), host: { part: 'pilL', socket: 'top' } },
        { id: 'bujR', name: 'Buje', make: () => bushing('hex'), host: { part: 'pilR', socket: 'top' } },
        { id: 'saddle', name: 'Soporte delantero', make: saddle, host: { part: 'plat', socket: 'saddle' } },
        { id: 'label', name: 'Placa de identificación', make: plate, host: { part: 'plat', socket: 'label' }, zoomMin: 1.2 },
        { id: 'bolt1', name: 'Perno de anclaje', make: () => bolt('tri'), host: { part: 'root', socket: 'bolt1' } },
        { id: 'bolt2', name: 'Perno de anclaje', make: () => bolt('duo'), host: { part: 'root', socket: 'bolt2' } },
        { id: 'bolt3', name: 'Perno de anclaje', make: () => bolt('quad'), host: { part: 'root', socket: 'bolt3' } },
        { id: 'bolt4', name: 'Perno de anclaje', make: () => bolt('hex'), host: { part: 'root', socket: 'bolt4' } },
      ],
    },
    {
      id: 'B', name: 'Motor y transmisión', root: bulkheadRoot, zoom: 1.25, demoMotor: 0.42,
      mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'housing', name: 'Carcasa del motor', make: motorHousing, host: { part: 'root', socket: 'motor' } },
        { id: 'stator', name: 'Estator', make: stator, host: { part: 'housing', socket: 'rear' } },
        { id: 'mrotor', name: 'Rotor del motor', make: motorRotor, host: { part: 'stator', socket: 'rear' } },
        { id: 'rbear', name: 'Cojinete trasero', make: rearBearing, host: { part: 'mrotor', socket: 'rear' }, attachTo: 'stator' },
        { id: 'jbox', name: 'Caja de bornes', make: junctionBox, host: { part: 'root', socket: 'jbox' } },
        { id: 'mshaft', name: 'Eje del motor', make: () => shaftStub('Eje del motor', 'tri', 'hex'), host: { part: 'root', socket: 'm' } },
        { id: 'gear1', name: 'Engranaje primario', make: () => gearWheel('Engranaje primario', 'hex', -30, COL.yellow, null, 6), host: { part: 'mshaft', socket: 'front' } },
        { id: 'sshaft', name: 'Rodamiento', make: () => shaftStub('Rodamiento', 'quad', 'quad'), host: { part: 'root', socket: 's' } },
        { id: 'gear2', name: 'Engranaje secundario', make: () => gearWheel('Engranaje secundario', 'quad', 165, COL.violet, 'quad', 4, 0.012), host: { part: 'sshaft', socket: 'front' } },
        { id: 'pulS', name: 'Polea pequeña', make: () => pulley('Polea pequeña', 'quad', PULLEY_S, COL.yellow, null), host: { part: 'gear2', socket: 'front' } },
        { id: 'oshaft', name: 'Rodamiento principal', make: () => { const m = shaftStubLong(); return m; }, host: { part: 'root', socket: 'o' } },
        { id: 'pulB', name: 'Polea grande', make: () => pulley('Polea grande', 'key2', PULLEY_B, COL.orange, 'mono'), host: { part: 'oshaft', socket: 'front' } },
        { id: 'belt', name: 'Correa', make: belt, host: { part: 'root', socket: 'belt' } },
      ],
    },
    {
      id: 'C', name: 'Carcasa y protección', root: casingRoot, zoom: 1.7,
      mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'shaft', name: 'Eje principal', make: mainShaft, host: { part: 'root', socket: 'hub' } },
        { id: 'window', name: 'Carcasa con ventana', make: windowCasing, host: { part: 'shaft', socket: 'front' }, attachTo: 'root' },
        { id: 'fbear', name: 'Cojinete delantero', make: frontBearing, host: { part: 'window', socket: 'front' } },
        { id: 'fring', name: 'Aro de soporte', make: frontRing, host: { part: 'fbear', socket: 'front' } },
        { id: 'ventL', name: 'Rejilla de ventilación', make: () => vent('duo', -1), host: { part: 'fring', socket: 'ventL' } },
        { id: 'ventR', name: 'Rejilla de ventilación', make: () => vent('mono', 1), host: { part: 'fring', socket: 'ventR' } },
        { id: 'intake', name: 'Anillo frontal', make: intakeRing, host: { part: 'fring', socket: 'front' } },
      ],
    },
    {
      id: 'D', name: 'Rotor y hélice', root: rotorRoot, zoom: 1.3,
      mount: { part: 'hub', plug: 'mount' },
      showcaseSpin: 260,
      steps: [
        { id: 'hub', name: 'Buje central', make: rotorHub, host: { part: 'root', socket: 'hub' } },
        BL(0), BL(4), BL(2), BL(6), BL(1), BL(5), BL(3), BL(7),
        { id: 'cone', name: 'Cono central', make: cone, host: { part: 'root', socket: 'cone' } },
      ],
    },
    {
      id: 'E', name: 'Ensamblaje final', target: 'A', zoom: 2.15,
      steps: [
        { id: 'joinB', name: 'Motor y transmisión', assembly: 'B', host: { asm: 'A', part: 'stand', socket: 'top' } },
        { id: 'joinC', name: 'Carcasa', assembly: 'C', host: { asm: 'B', part: 'root', socket: 'casing' } },
        { id: 'joinD', name: 'Rotor', assembly: 'D', host: { asm: 'C', part: 'intake', socket: 'front' }, attachTo: { asm: 'C', part: 'shaft' } },
        { id: 'rcap', name: 'Tapa trasera', make: rearCap, host: { asm: 'B', part: 'rbear', socket: 'rear' } },
        { id: 'handle', name: 'Asa superior', make: handle, host: { asm: 'C', part: 'fring', socket: 'top' } },
      ],
    },
  ],
  // Mecanismos: giro alrededor del eje de cada pieza, en °/s con el motor a pleno.
  // El signo es respecto del eje X de la máquina (regla de la mano derecha).
  spinners: [
    { asm: 'B', part: 'mrotor', rate: 720 },
    { asm: 'B', part: 'mshaft', rate: 720 }, // lleva al engranaje primario
    { asm: 'B', part: 'gear2', rate: -720 }, // engrana (mismos dientes): mismo giro, sentido contrario
    { asm: 'B', part: 'pulB', rate: -720 * (PULLEY_S.groove / PULLEY_B.groove), drives: 'belt' },
    { asm: 'C', part: 'shaft', rate: -720 * (PULLEY_S.groove / PULLEY_B.groove) }, // lleva al rotor
  ],
  belt: { asm: 'B', part: 'belt', pulley: { asm: 'B', part: 'pulB' }, radius: PULLEY_B.groove },
  // puntos de la cinemática final (marco M)
  shots: {
    center: [0.6, 4.2, 0],
    window: { look: [-1.2, 6.0, 0.4], from: [0.4, 7.6, 9.2], k: 2.3 },
    front: { look: [4.0, 6.0, 0], from: [14.5, 8.6, 9.5], k: 2.1 },
    rotorAxis: { origin: [7.2, 6.6, 0], dir: [1, 0, 0], radius: 3.6 },
  },
  exploreSound: { kind: 'hum', whine: true }, // museo: zumbido de motor y silbido de la hélice
  stars: { three: 0.8, two: 0.55, maxMissThree: 2, maxMissTwo: 6 },
};

function shaftStubLong() {
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'key3', s: 0.6 }).plugColorFor(COL.steel);
  b.slab('x', circlePts(0.62, 48), 0, 1.05, COL.steel, { sockets: [{ id: 'front', at: [1.05, 0, 0], ref: Y, pattern: 'key2', s: 0.6 }] });
  b.tube('x', 0.5, 0.78, 0, 0.1, COL.navy);
  b.tube('x', 0.55, 0.72, 0.5, 0.62, COL.navy);
  return b.build({ name: 'Rodamiento principal', sym: 0 });
}

// ----------------------------------------------------------------- banco: herramientas y cámara
// Como en los talleres: la máquina queda parada en el banco (su arriba, arriba en pantalla) y cada
// pieza llega con su herramienta. Lo que no figura calza a mano.
// Marco local de una pieza (su enchufe en el origen, eje +Z = n): los tornillos se dan en diseño.
const loc = (n, ref) => {
  const Fi = frameMatrix([0, 0, 0], n, ref).invert();
  return (list) => list.map((p) => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(Fi); return p.length > 3 ? [v.x, v.y, p[3]] : [v.x, v.y]; });
};
const ring = (r, y, n, a0, rr) => [...Array(n)].map((_, i) => { const t = ((a0 + (360 * i) / n) * Math.PI) / 180; return [Math.cos(t) * r, y, Math.sin(t) * r, rr]; });
TURBINE.screwAt = {
  plat: loc(Y, X)([[-3.3, 0.6, 1.7, 0.1], [-3.3, 0.6, -1.7, 0.1], [1.5, 0.6, 1.75, 0.1], [1.5, 0.6, -1.75, 0.1]]),
  jbox: loc(NX, Y)([[-0.62, 0.32, 0.47, 0.06], [-0.62, -0.32, -0.47, 0.06]]),
  intake: loc(X, Y)([[0.24, 3.3, 0, 0.07], [0.24, -3.3, 0, 0.07], [0.24, 0, 3.3, 0.07], [0.24, 0, -3.3, 0.07]]),
};
TURBINE.allenAt = {
  stand: loc(Y, X)(ring(1.25, 0.28, 2, 0, 0.08)), // a los costados: los de atrás quedan tapados por la columna
  pilL: loc(Y, X)(ring(0.69, 0.2, 2, 0, 0.06)),
  pilR: loc(Y, X)(ring(0.69, 0.2, 2, 0, 0.06)),
  saddle: loc(Y, X)([[0.64, 0.18, 1.5, 0.07], [-0.64, 0.18, 1.5, 0.07], [0.64, 0.18, -1.5, 0.07], [-0.64, 0.18, -1.5, 0.07]]),
  handle: loc(Y, X)([[0.2, 0.12, -0.35, 0.04], [-0.2, 0.12, -0.35, 0.04]]), // en la pestaña, del lado que mira a la cámara (el otro lo tapa el mango)
  pulB: loc(X, Y)([[0.45, 0.86, 0, 0.06], [0.45, -0.86, 0, 0.06]]), // por fuera del buje de la carcasa, que apoya en el centro
};
TURBINE.rivetAt = {
  label: loc(X, Z)([[0.046, 0, 0.62], [0.046, 0, -0.62]]),
  ventL: loc(NZ, X)([[0.36, 0.68, -0.22], [-0.36, 0.68, -0.22], [0.36, -0.68, -0.22], [-0.36, -0.68, -0.22]]),
  ventR: loc(Z, X)([[0.36, 0.68, 0.22], [-0.36, 0.68, 0.22], [0.36, -0.68, 0.22], [-0.36, -0.68, 0.22]]),
};
TURBINE.rivetR = { label: 0.05, ventL: 0.05, ventR: 0.05 };
TURBINE.toolOpts = {
  ...Object.fromEntries(['bolt1', 'bolt2', 'bolt3', 'bolt4'].map((id) => [id, { wrench: { r: 0.78 } }])),
  saddle: { allen: { len: 2.9 } },
  handle: { allen: { len: 2.9 } },
  bujL: { mallet: { hammer: true, size: 0.8 } },
  bujR: { mallet: { hammer: true, size: 0.8 } },
};
outfit(TURBINE, {
  plat: 'screws', stand: 'allen', pilL: 'allen', pilR: 'allen', bujL: 'mallet', bujR: 'mallet', saddle: 'allen', label: 'rivet',
  bolt1: 'wrench', bolt2: 'wrench', bolt3: 'wrench', bolt4: 'wrench',
  rbear: 'oil', jbox: 'screws', sshaft: 'oil', pulS: 'allen', pulB: 'allen',
  shaft: 'oil', fbear: 'mallet', ventL: 'rivet', ventR: 'rivet', intake: 'screws', cone: 'mallet',
  rcap: 'mallet', handle: 'allen',
}, { fallback: 'none', view: { fit: 2.6, axis: [0.08, -0.08, 0.99], axisSide: [0.08, -0.08, 0.99], axisTop: [0.08, 0.62, 0.78], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 90 } });
