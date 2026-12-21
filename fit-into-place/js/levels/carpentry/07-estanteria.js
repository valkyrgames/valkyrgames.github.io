// CARPINTERÍA 7 — ESTANTERÍA
//
// Una estantería alta de tres estantes: zócalo con cuatro patas, dos laterales, el fondo, y tres
// módulos iguales (dos tacos de apoyo y un estante cada uno) que se arman de abajo hacia arriba,
// la tapa y la cornisa.
// Lo nuevo: la altura y las piezas repetidas en módulos. Cada estante entra desde arriba, así que
// sus tacos y el estante se ponen antes que los del módulo siguiente.
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente mira a +z.
//   patas      y 0..0.5 · zócalo y 0.5..1.6, x ±4.5, z ±1.8
//   laterales  x ±(3.4..4.5), y 1.6..12.3 (cara interior en x = ±3.4)
//   fondo      x ±3.38, z -1.8..-1.5 (con un listón al pie, z -1.8..-0.6)
//   módulos    tacos x ±(2.4..3.4) bajo cada estante; estantes y 4.0, 6.9, 9.8 (0.5 de espesor)
//   tapa       y 12.3..12.9 · cornisa 12.9..13.35

import { roundRectPts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, furnitureFinale } from './wood.js';

const BT = UPRIGHT;
const BASE = { x: 4.5, z: 1.8, y0: 0.5, y1: 1.6 };
const SIDE = { xi: 3.4, xo: 4.5, y1: 11.7, top: 12.3, z: 1.8, s: 0.5, sTop: 0.45 };
const BACK = { x: 3.38, z0: -1.8, z1: -1.5, zb: -0.6, yb: 2.2, y1: 12.28, s: 0.5 };
const BLK = { w: 1.0, h: 1.0, z: 0.6, s: 0.5 };
const SH = { t: 0.5, x: 3.38, z0: -1.48, z1: 1.75, s: 0.42 };
const LEVELS = [4.0, 6.9, 9.8]; // cara de abajo de cada estante (= tope de sus tacos)
const TOP = { x: 4.7, z0: -1.95, z1: 1.95, y1: 12.9, s: 0.45 };
const CR = { x: 4.95, z0: -2.1, z1: 2.15, y1: 13.35, s: 0.7 };
const FEET = [
  { id: 'ft1', x: -3.8, z: 1.0, pattern: 'quad' },
  { id: 'ft2', x: 3.8, z: 1.0, pattern: 'quad' },
  { id: 'ft3', x: 3.8, z: -1.0, pattern: 'quad' },
  { id: 'ft4', x: -3.8, z: -1.0, pattern: 'quad' },
];
const UP = [0, 1, 0], DOWN = [0, -1, 0], X = [1, 0, 0];
const sideX = (sx) => sx * (SIDE.xi + SIDE.xo) / 2;
const blkX = (sx) => sx * (SIDE.xi - BLK.w / 2);
// patrones de los tacos por módulo (izquierdo, derecho) y de cada estante
const MOD = [
  { L: 'key2', R: 'key3', shelf: 'mono' },
  { L: 'mono', R: 'key2', shelf: 'key3' },
  { L: 'key3', R: 'mono', shelf: 'key2' },
];

// ----------------------------------------------------------------- zócalo (raíz)
function base() {
  return woodRoot(BT, (b) => {
    box3(b, [-BASE.x, BASE.x], [BASE.y0, BASE.y1], [-BASE.z, BASE.z], WOOD.walnut, {
      r: 0.18, bevel: 0.07,
      sockets: [
        { id: 'sideL', face: '+y', at: [sideX(-1), BASE.y1, 0], pattern: 'key2', s: SIDE.s },
        { id: 'sideR', face: '+y', at: [sideX(1), BASE.y1, 0], pattern: 'key3', s: SIDE.s },
        { id: 'back', face: '+y', at: [0, BASE.y1, (BACK.z0 + BACK.zb) / 2], pattern: 'mono', s: BACK.s },
        ...FEET.map((f) => ({ id: f.id, face: '-y', at: [f.x, BASE.y0, f.z], pattern: f.pattern, s: 0.5 })),
      ],
    });
    // filete claro en el frente
    box3(b, [-BASE.x + 0.3, BASE.x - 0.3], [BASE.y0 + 0.42, BASE.y0 + 0.62], [BASE.z - 0.04, BASE.z + 0.03], WOOD.oakD, { r: 0.05, bevel: 0.02, axis: 'z' });
  }, { name: 'Zócalo', sym: 0 });
}

function foot(f) {
  return woodPart(BT, [f.x, BASE.y0, f.z], DOWN, X, f.pattern, 0.5, WOOD.felt, (b) => {
    b.lathe('y', [[0, 0], [0.42, 0], [0.46, 0.05], [0.55, BASE.y0 - 0.05], [0.6, BASE.y0], [0, BASE.y0]], WOOD.oakD, { center: [f.x, 0, f.z], seg: 28 });
    b.lathe('y', [[0, -0.001], [0.4, -0.001], [0.43, 0.06], [0, 0.06]], WOOD.felt, { center: [f.x, 0, f.z], seg: 28 });
  }, { name: 'Pata', sym: 90 });
}

// ----------------------------------------------------------------- laterales
function side(sx, pattern, name) {
  const xi = sx * SIDE.xi, xo = sx * SIDE.xo;
  const X0 = Math.min(xi, xo), X1 = Math.max(xi, xo);
  return woodPart(BT, [sideX(sx), BASE.y1, 0], UP, X, pattern, SIDE.s, WOOD.pine, (b) => {
    // tablero lateral: en su cara interior van los zócalos de los tacos de los tres módulos
    box3(b, [X0, X1], [BASE.y1, SIDE.y1], [-SIDE.z, SIDE.z], WOOD.pine, {
      r: 0.12, bevel: 0.07,
      sockets: LEVELS.map((y, i) => ({
        id: `blk${i + 1}`, face: sx < 0 ? '+x' : '-x', at: [xi, y - BLK.h / 2, 0], pattern: sx < 0 ? MOD[i].L : MOD[i].R, s: BLK.s, ref: UP,
      })),
    });
    // remate de arriba (el izquierdo recibe la tapa)
    if (sx < 0) {
      box3(b, [X0, X1], [SIDE.y1, SIDE.top], [-SIDE.z, SIDE.z], WOOD.pine, {
        r: 0.12, bevel: 0.07,
        sockets: [{ id: 'top', face: '+y', at: [sideX(sx), SIDE.top, 0], pattern: 'key3', s: SIDE.sTop }],
      });
    } else box3(b, [X0, X1], [SIDE.y1, SIDE.top], [-SIDE.z, SIDE.z], WOOD.pine, { r: 0.12, bevel: 0.07 });
    // canto delantero más claro
    box3(b, [X0 + 0.12, X1 - 0.12], [BASE.y1 + 0.15, SIDE.top - 0.15], [SIDE.z - 0.02, SIDE.z + 0.03], WOOD.birch, { r: 0.05, bevel: 0.02, axis: 'z' });
  }, { name, sym: 0 });
}

// ----------------------------------------------------------------- fondo
function back() {
  const zc = (BACK.z0 + BACK.zb) / 2;
  return woodPart(BT, [0, BASE.y1, zc], UP, X, 'mono', BACK.s, WOOD.oak, (b) => {
    // listón al pie (lleva el encastre) y el panel fino de tablas machihembradas
    box3(b, [-BACK.x, BACK.x], [BASE.y1, BACK.yb], [BACK.z0, BACK.zb], WOOD.oakD, { r: 0.1, bevel: 0.05 });
    box3(b, [-BACK.x, BACK.x], [BACK.yb - 0.02, BACK.y1], [BACK.z0, BACK.z1], WOOD.oak, { r: 0.05, bevel: 0.04 });
    for (let i = 1; i < 6; i++) {
      const x = -BACK.x + (2 * BACK.x * i) / 6;
      box3(b, [x - 0.025, x + 0.025], [BACK.yb + 0.05, BACK.y1 - 0.05], [BACK.z1 - 0.02, BACK.z1 + 0.004], WOOD.seam, { r: 0.01, bevel: 0.005, axis: 'z' });
    }
  }, { name: 'Fondo', sym: 0 });
}

// ----------------------------------------------------------------- módulos: tacos y estantes
function block(sx, i) {
  const y = LEVELS[i], xi = sx * SIDE.xi, xc = blkX(sx);
  const pattern = sx < 0 ? MOD[i].L : MOD[i].R;
  return woodPart(BT, [xi, y - BLK.h / 2, 0], [-sx, 0, 0], UP, pattern, BLK.s, WOOD.walnut, (b) => {
    const X0 = Math.min(xi, xi - sx * BLK.w), X1 = Math.max(xi, xi - sx * BLK.w);
    if (sx < 0) {
      // el taco izquierdo recibe el estante en su cara de arriba
      box3(b, [X0, X1], [y - BLK.h, y], [-BLK.z, BLK.z], WOOD.walnut, {
        r: 0.1, bevel: 0.05,
        sockets: [{ id: 'shelf', face: '+y', at: [xc, y, 0], pattern: MOD[i].shelf, s: SH.s }],
      });
    } else box3(b, [X0, X1], [y - BLK.h, y], [-BLK.z, BLK.z], WOOD.walnut, { r: 0.1, bevel: 0.05 });
  }, { name: 'Taco de apoyo', sym: 0 });
}

function shelf(i) {
  const y = LEVELS[i];
  return woodPart(BT, [blkX(-1), y, 0], UP, X, MOD[i].shelf, SH.s, WOOD.pine, (b) => {
    box3(b, [-SH.x, SH.x], [y + 0.01, y + SH.t], [SH.z0, SH.z1], WOOD.pine, { r: 0.08, bevel: 0.06 });
    grain(b, [-SH.x, SH.x], [SH.z0, SH.z1], y + SH.t, 11 + i, 7, WOOD.pineL, 'x');
    // canto delantero
    box3(b, [-SH.x + 0.05, SH.x - 0.05], [y + 0.06, y + SH.t - 0.06], [SH.z1 - 0.02, SH.z1 + 0.03], WOOD.birch, { r: 0.04, bevel: 0.02, axis: 'z' });
  }, { name: 'Estante', sym: 0 });
}

// ----------------------------------------------------------------- tapa y cornisa
function top() {
  return woodPart(BT, [sideX(-1), SIDE.top, 0], UP, X, 'key3', SIDE.sTop, WOOD.pine, (b) => {
    box3(b, [-TOP.x, TOP.x], [SIDE.top + 0.01, TOP.y1], [TOP.z0, TOP.z1], WOOD.pine, {
      r: 0.2, bevel: 0.07,
      sockets: [{ id: 'crown', face: '+y', at: [0, TOP.y1, 0], pattern: 'key2', s: CR.s }],
    });
  }, { name: 'Tapa', sym: 0 });
}

function crown() {
  return woodPart(BT, [0, TOP.y1, 0], UP, X, 'key2', CR.s, WOOD.walnut, (b) => {
    box3(b, [-CR.x, CR.x], [TOP.y1 + 0.01, CR.y1 - 0.12], [CR.z0, CR.z1], WOOD.walnut, { r: 0.22, bevel: 0.06 });
    box3(b, [-CR.x + 0.25, CR.x - 0.25], [CR.y1 - 0.13, CR.y1], [CR.z0 + 0.25, CR.z1 - 0.25], WOOD.cherry, { r: 0.18, bevel: 0.05 });
    grain(b, [-CR.x + 0.25, CR.x - 0.25], [CR.z0 + 0.25, CR.z1 - 0.25], CR.y1, 21, 6, WOOD.oak, 'x');
    // moldura del frente
    b.prism('x', roundRectPts(0.22, 0.22, 0.1, -(CR.z1 + 0.02), TOP.y1 + 0.18), -CR.x + 0.3, CR.x - 0.3, WOOD.oakD, 0.03);
  }, { name: 'Cornisa', sym: 0 });
}

const modSteps = (i) => [
  { id: `bL${i + 1}`, name: 'Taco de apoyo izquierdo', make: () => block(-1, i), host: { part: 'sideL', socket: `blk${i + 1}` } },
  { id: `bR${i + 1}`, name: 'Taco de apoyo derecho', make: () => block(1, i), host: { part: 'sideR', socket: `blk${i + 1}` } },
  { id: `sh${i + 1}`, name: `Estante ${['de abajo', 'del medio', 'de arriba'][i]}`, make: () => shelf(i), host: { part: `bL${i + 1}`, socket: 'shelf' } },
];

export const ESTANTERIA = {
  id: 'carp-estanteria',
  workshop: 'carpinteria',
  order: 7,
  name: 'Estantería',
  subtitle: 'Alta, con tres módulos iguales que se arman de abajo hacia arriba.',
  doneTitle: '¡ESTANTERÍA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Estantería', root: base, zoom: 1.4,
      steps: [
        ...FEET.map((f) => ({ id: f.id, name: 'Pata', make: () => foot(f), host: { part: 'root', socket: f.id } })),
        { id: 'sideL', name: 'Lateral izquierdo', make: () => side(-1, 'key2', 'Lateral izquierdo'), host: { part: 'root', socket: 'sideL' } },
        { id: 'sideR', name: 'Lateral derecho', make: () => side(1, 'key3', 'Lateral derecho'), host: { part: 'root', socket: 'sideR' } },
        { id: 'back', name: 'Fondo', make: back, host: { part: 'root', socket: 'back' } },
        ...modSteps(0),
        ...modSteps(1),
        ...modSteps(2),
        { id: 'top', name: 'Tapa', make: top, host: { part: 'sideL', socket: 'top' } },
        { id: 'crown', name: 'Cornisa', make: crown, host: { part: 'top', socket: 'crown' } },
      ],
    },
  ],
  finale: furnitureFinale(),
  exploreMotor: 0,
  shots: { center: [0, 6.5, 0] },
  thumb: { yaw: 28, pitch: 12 },
};
