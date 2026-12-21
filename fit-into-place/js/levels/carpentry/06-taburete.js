// CARPINTERÍA 6 — TABURETE GIRATORIO
//
// Metal y madera: una cruceta de acero con cuatro pies de madera, la columna, un rodamiento, la
// tuerca de bronce y el husillo roscado que lleva la placa giratoria, el asiento y el almohadón.
// Lo nuevo: el eje roscado. Al girar el asiento, sube o baja según el paso de la rosca.
//
// Marco U (se arma derecho): el piso en y = 0, el eje del taburete es el eje y.
//   cruceta    y 0.9..2.9 (bloques con zócalos en ±x y ±z, tapa redonda arriba)
//   pies       radiales hasta r = 6.1, con un taco plano en la punta donde va el regatón
//   columna    y 2.9..6.0 · rodamiento 6.0..6.56 · tuerca 6.56..7.16 · husillo 7.16..9.56
//   placa      9.56..10.06 · asiento 10.06..11.06 · almohadón 11.06..11.66
// Paso de la rosca: 0.35 por vuelta (dos vueltas = 0.7 de subida).

import * as THREE from 'three';
import { circlePts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, furnitureFinale, hingePose, swing } from './wood.js';

const BT = UPRIGHT;
const HUB = { h: 1.3, y0: 0.9, y1: 2.3, top: 2.9 };
const ARM = { x0: 1.3, x1: 6.1, pad: 5.0, yPad: 0.25, hz: 0.55, s: 0.6 };
const COL = { r: 0.65, y0: 2.9, y1: 6.0 };
const Y = { bear: 6.56, nut: 7.16, screw: 9.56, plate: 10.06, seat: 11.06, cush: 11.66 };
const PITCH = 0.35, TURNS = 2, LIFT = 0.5;
const RISE_Y0 = 7.16 - 0.3 - (LIFT + PITCH * TURNS) - 0.25; // punta de abajo de la rosca escondida
const UP = [0, 1, 0], DOWN = [0, -1, 0], X = [1, 0, 0];
const ROT = (deg) => new THREE.Matrix4().makeRotationY((deg * Math.PI) / 180);
const FEET = [
  { id: 'f1', deg: 0, pattern: 'key2', name: 'Pie' },
  { id: 'f2', deg: 90, pattern: 'mono', name: 'Pie' },
  { id: 'f3', deg: 180, pattern: 'key3', name: 'Pie' },
  { id: 'f4', deg: 270, pattern: 'key2', name: 'Pie' },
];
const at = (deg, p) => new THREE.Vector3(...p).applyMatrix4(ROT(deg)).toArray().map((v) => +v.toFixed(6));
const dir = (deg, d) => new THREE.Vector3(...d).transformDirection(ROT(deg)).toArray().map((v) => +v.toFixed(6));

// ----------------------------------------------------------------- cruceta (raíz)
function hub() {
  return woodRoot(BT, (b) => {
    const H = HUB.h, yc = (HUB.y0 + HUB.y1) / 2;
    const sk = (deg, f) => ({ id: f.id, face: '', at: at(deg, [H, yc, 0]), pattern: f.pattern, s: ARM.s });
    // bloques en cruz: x lleva los pies de 0° y 180°, z los de 90° y 270°
    box3(b, [-H, H], [HUB.y0, HUB.y1], [-1.0, 1.0], WOOD.steelD, {
      r: 0.2, bevel: 0.06,
      sockets: [{ ...sk(0, FEET[0]), face: '+x', ref: UP }, { ...sk(180, FEET[2]), face: '-x', ref: UP }],
    });
    box3(b, [-1.0, 1.0], [HUB.y0, HUB.y1], [-H, H], WOOD.steelD, {
      r: 0.2, bevel: 0.06,
      sockets: [{ ...sk(90, FEET[1]), face: '-z', ref: UP }, { ...sk(270, FEET[3]), face: '+z', ref: UP }],
    });
    // tapa redonda: recibe la columna
    b.slab('y', circlePts(1.05, 48), HUB.y1 - 0.02, HUB.top, WOOD.steel, { sockets: [{ id: 'col', at: [0, HUB.top, 0], ref: X, pattern: 'hex', s: 0.7 }] });
    b.lathe('y', [[0, HUB.y0 - 0.12], [1.15, HUB.y0 - 0.12], [1.2, HUB.y0 - 0.05], [1.2, HUB.y0 + 0.01], [0, HUB.y0 + 0.01]], WOOD.steel, { seg: 40 });
  }, { name: 'Cruceta', sym: 0 });
}

// ----------------------------------------------------------------- pies y regatones
function foot(f) {
  const yc = (HUB.y0 + HUB.y1) / 2;
  return woodPart(ROT(f.deg), [ARM.x0, yc, 0], X, UP, f.pattern, ARM.s, WOOD.oak, (b) => {
    // perfil (canónico z: u = x, v = y): baja desde la cruceta hasta el taco del pie
    const pts = [[ARM.x0, HUB.y0 + 0.05]];
    for (let i = 1; i <= 10; i++) { const u = i / 10; pts.push([ARM.x0 + (ARM.pad - ARM.x0) * u, HUB.y0 + 0.05 - (HUB.y0 + 0.05 - ARM.yPad - 0.25) * Math.sin((u * Math.PI) / 2)]); }
    pts.push([ARM.pad, ARM.yPad + 0.2], [ARM.x1 - 0.5, 0.95 + 0.0], [ARM.x0 + 1.2, HUB.y1 - 0.1], [ARM.x0, HUB.y1 - 0.05]);
    b.prism('z', pts, -ARM.hz, ARM.hz, WOOD.oak, 0.08);
    // taco plano de la punta (recibe el regatón)
    box3(b, [ARM.pad, ARM.x1], [ARM.yPad, 0.95], [-ARM.hz, ARM.hz], WOOD.oak, {
      r: 0.25, bevel: 0.07,
      sockets: [{ id: 'cap', face: '-y', at: [(ARM.pad + ARM.x1) / 2, ARM.yPad, 0], pattern: 'quad', s: 0.45 }],
    });
  }, { name: 'Pie', sym: 0 });
}

function cap(f) {
  const xc = (ARM.pad + ARM.x1) / 2;
  return woodPart(ROT(f.deg), [xc, ARM.yPad, 0], DOWN, X, 'quad', 0.45, WOOD.felt, (b) => {
    box3(b, [ARM.pad + 0.04, ARM.x1 - 0.04], [0, ARM.yPad], [-ARM.hz + 0.04, ARM.hz - 0.04], WOOD.felt, { r: 0.25, bevel: 0.05 });
  }, { name: 'Regatón', sym: 0 });
}

// ----------------------------------------------------------------- columna, rodamiento, tuerca
function column() {
  return woodPart(BT, [0, COL.y0, 0], UP, X, 'hex', 0.7, WOOD.steel, (b) => {
    b.lathe('y', [[0, COL.y0], [1.0, COL.y0], [1.0, COL.y0 + 0.12], [0.8, COL.y0 + 0.3], [COL.r, COL.y0 + 0.5], [COL.r, COL.y1 - 0.6], [0, COL.y1 - 0.6]], WOOD.steel, { seg: 40 });
    b.slab('y', circlePts(COL.r, 40), COL.y1 - 0.62, COL.y1, WOOD.steel, { sockets: [{ id: 'top', at: [0, COL.y1, 0], ref: X, pattern: 'tri', s: 0.5 }] });
    for (const y of [3.7, 5.1]) b.tube('y', COL.r - 0.05, COL.r + 0.05, y, y + 0.08, WOOD.steelD, { seg: 40 });
  }, { name: 'Columna', sym: 0 });
}

function bearing() {
  return woodPart(BT, [0, COL.y1, 0], UP, X, 'tri', 0.5, WOOD.steelD, (b) => {
    b.slab('y', circlePts(1.0, 48), COL.y1 + 0.02, Y.bear, WOOD.steelD, { sockets: [{ id: 'top', at: [0, Y.bear, 0], ref: X, pattern: 'duo', s: 0.55 }] });
    // pista de bolillas a la vista en la junta
    b.tube('y', 0.98, 1.08, COL.y1 + 0.1, COL.y1 + 0.25, WOOD.steel, { seg: 48 });
  }, { name: 'Rodamiento', sym: 30 });
}

function nut() {
  return woodPart(BT, [0, Y.bear, 0], UP, X, 'duo', 0.55, WOOD.brass, (b) => {
    const hex = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; hex.push([Math.cos(a) * 1.0, Math.sin(a) * 1.0]); }
    b.slab('y', hex, Y.bear, Y.nut, WOOD.brass, { bevel: 0.08, sockets: [{ id: 'screw', at: [0, Y.nut, 0], ref: X, pattern: 'quad', s: 0.55 }] });
  }, { name: 'Tuerca', sym: 60 });
}

// ----------------------------------------------------------------- husillo y lo que gira
function spindle() {
  return woodPart(BT, [0, Y.nut, 0], UP, X, 'quad', 0.55, WOOD.steel, (b) => {
    // rosca: dientes de sierra a lo largo del eje
    const prof = [[0, Y.nut], [0.5, Y.nut]];
    for (let y = Y.nut + 0.04; y < Y.screw - 0.7; y += PITCH / 2) prof.push([0.6, y + PITCH / 4], [0.5, y + PITCH / 2]);
    prof.push([0.52, Y.screw - 0.6], [0, Y.screw - 0.6]);
    b.lathe('y', prof, WOOD.steel, { seg: 36 });
    // la rosca sigue por debajo del enchufe, escondida dentro de la tuerca y el rodamiento: al subir
    // girando en la demostración el husillo sigue enroscado (no queda flotando sobre la tuerca)
    const low = [[0, RISE_Y0], [0.42, RISE_Y0]];
    for (let y = RISE_Y0 + 0.04; y < Y.nut - 0.32; y += PITCH / 2) low.push([0.47, y + PITCH / 4], [0.4, y + PITCH / 2]);
    low.push([0.4, Y.nut - 0.3], [0, Y.nut - 0.3]);
    b.lathe('y', low, WOOD.steel, { seg: 28 });
    b.slab('y', circlePts(0.62, 40), Y.screw - 0.62, Y.screw, WOOD.steelD, { sockets: [{ id: 'plate', at: [0, Y.screw, 0], ref: X, pattern: 'hex', s: 0.5 }] });
  }, { name: 'Husillo roscado', sym: 90 });
}

function plate() {
  return woodPart(BT, [0, Y.screw, 0], UP, X, 'hex', 0.5, WOOD.steelD, (b) => {
    b.slab('y', circlePts(2.2, 64), Y.screw, Y.plate, WOOD.steelD, { bevel: 0.05, sockets: [{ id: 'seat', at: [0, Y.plate, 0], ref: X, pattern: 'tri', s: 0.8 }] });
    b.tube('y', 2.15, 2.3, Y.screw + 0.1, Y.plate - 0.1, WOOD.steel, { seg: 64 });
  }, { name: 'Placa giratoria', sym: 90 });
}

function seat() {
  return woodPart(BT, [0, Y.plate, 0], UP, X, 'tri', 0.8, WOOD.pine, (b) => {
    b.slab('y', circlePts(3.4, 72), Y.plate, Y.seat, WOOD.pine, { bevel: 0.15, sockets: [{ id: 'cush', at: [0, Y.seat, 0], ref: X, pattern: 'quad', s: 0.9 }] });
    b.tube('y', 3.36, 3.5, Y.plate + 0.3, Y.plate + 0.55, WOOD.walnut, { seg: 72 });
  }, { name: 'Asiento', sym: 120 });
}

function cushion() {
  return woodPart(BT, [0, Y.seat, 0], UP, X, 'quad', 0.9, WOOD.fabric, (b) => {
    b.slab('y', circlePts(3.05, 64), Y.seat, Y.cush, WOOD.fabric, { bevel: 0.2, sockets: [{ id: 'btn', at: [0, Y.cush, 0], ref: X, pattern: 'hex', s: 0.42 }] });
    b.tube('y', 2.95, 3.1, Y.seat + 0.22, Y.seat + 0.34, WOOD.fabricL, { seg: 64 });
  }, { name: 'Almohadón', sym: 90 });
}

function button() {
  return woodPart(BT, [0, Y.cush, 0], UP, X, 'hex', 0.42, WOOD.cream, (b) => {
    b.lathe('y', [[0, Y.cush], [0.42, Y.cush], [0.45, Y.cush + 0.06], [0.36, Y.cush + 0.2], [0, Y.cush + 0.25]], WOOD.cream, { seg: 24 });
  }, { name: 'Botón', sym: 60 });
}

// ----------------------------------------------------------------- mecanismo: gira y sube por la rosca
function animate(L, deg) {
  const a = L.asm.A;
  if (!a || !a.parts.spindle) return;
  // primero sale del encastre de la tuerca (LIFT) y recién ahí gira y sube por la rosca
  const s = swing(deg), k = Math.min(1, s / 0.15), t = Math.max(0, (s - 0.15) / 0.85);
  const turn = 360 * TURNS * t;
  hingePose(a.parts.spindle, a.root, [0, 0, 0], [0, 1, 0], turn, LIFT * k * k * (3 - 2 * k) + (PITCH * turn) / 360);
}

const footStep = (f) => ({ id: f.id, name: 'Pie', make: () => foot(f), host: { part: 'root', socket: f.id } });
const capStep = (f, i) => ({ id: `cap${i + 1}`, name: 'Regatón', make: () => cap(f), host: { part: f.id, socket: 'cap' } });

export const TABURETE = {
  id: 'carp-taburete',
  workshop: 'carpinteria',
  order: 6,
  name: 'Taburete giratorio',
  subtitle: 'Metal y madera con un husillo roscado: gira y sube a la vez.',
  doneTitle: '¡TABURETE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Taburete giratorio', root: hub, zoom: 1.6,
      steps: [
        ...FEET.map(footStep),
        ...FEET.map(capStep),
        { id: 'column', name: 'Columna', make: column, host: { part: 'root', socket: 'col' } },
        { id: 'bearing', name: 'Rodamiento', make: bearing, host: { part: 'column', socket: 'top' } },
        { id: 'nut', name: 'Tuerca de bronce', make: nut, host: { part: 'bearing', socket: 'top' } },
        { id: 'spindle', name: 'Husillo roscado', make: spindle, host: { part: 'nut', socket: 'screw' } },
        { id: 'plate', name: 'Placa giratoria', make: plate, host: { part: 'spindle', socket: 'plate' } },
        { id: 'seat', name: 'Asiento', make: seat, host: { part: 'plate', socket: 'seat' } },
        { id: 'cushion', name: 'Almohadón', make: cushion, host: { part: 'seat', socket: 'cush' } },
        { id: 'button', name: 'Botón', make: button, host: { part: 'cushion', socket: 'btn' } },
      ],
    },
  ],
  animate,
  crankRate: 72, // sube y baja cada 5 s
  crankPeriod: 360,
  finale: furnitureFinale({ demo: 5.2 }),
  exploreMotor: 1,
  exploreSound: { kind: 'hum', pitch: 0.6 },
  shots: { center: [0, 5.5, 0] },
  thumb: { yaw: 30, pitch: 18 },
};
export const TABURETE_GEOM = { PITCH, TURNS };
