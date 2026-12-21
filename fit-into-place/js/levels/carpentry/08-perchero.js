// CARPINTERÍA 8 — PERCHERO
//
// Un perchero de pared: tablero atornillado a la pared con seis placas de bronce a distancia exacta
// (cada 2.5) y sus seis percheros dobles; arriba, dos ménsulas con un estante y, colgado del
// estante, un barral para perchas (dos guías en los extremos y un colgante central).
// Lo nuevo: herrajes chicos repetidos a distancia exacta.
//
// Marco U (se arma derecho, B = U): la pared es el plano z = 0, el frente mira a +z, y arriba.
//   tablero    x ±7.2, y 0..3.6, z 0..0.8 (cara de adelante z = 0.8)
//   placas     x = -6.25 + 2.5·i, y 0.4..1.8, z 0.8..1.3 · percheros desde z = 1.3
//   ménsulas   x = ±5, tope a y = 3.6 · estante y 3.6..4.2, z 0.82..3.9
//   barral     y = 2.3, z = 3.0, colgado del estante (guías en x = ±6.2, colgante en x = 0)

import { roundRectPts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, screwFront, furnitureFinale } from './wood.js';
import { attachScrews, looseScrews } from './screws.js';

const BT = UPRIGHT;
const BD = { x: 7.2, h: 3.6, t: 0.8 };
const PL = { y0: 0.4, y1: 1.8, hw: 0.5, t: 0.5, s: 0.5, sHook: 0.4, gap: 2.5 };
const HY = 1.1; // altura de los percheros
const BR = { x: 5.0, hw: 0.56, y0: 1.5, y: 2.5, z1: 3.4, s: 0.5 };
const SH = { y0: 3.6, y1: 4.2, x: 7.2, z0: 0.82, z1: 3.9, s: 0.5 };
const ROD = { y: 2.3, z: 3.0, r: 0.22, x: 6.8 };
const CRD = { x: 6.2, hw: 0.4, hz: 0.4, y0: 2.0, s: 0.42 };
const HG = { hw: 0.55, y0: 2.75, s: 0.45 };
const Z = [0, 0, 1], X = [1, 0, 0], UP = [0, 1, 0], DOWN = [0, -1, 0];
const PLATE_P = ['key2', 'key3', 'mono', 'key2', 'key3', 'mono'];
const HOOK_P = ['mono', 'key2', 'key3', 'mono', 'key2', 'key3'];
const px = (i) => -6.25 + PL.gap * i;
const ORD = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta'];

// ----------------------------------------------------------------- tablero (raíz)
function board() {
  return woodRoot(BT, (b) => {
    box3(b, [-BD.x, BD.x], [0, BD.h], [0, BD.t], WOOD.pine, {
      r: 0.3, bevel: 0.08,
      sockets: [
        ...PLATE_P.map((p, i) => ({ id: `pl${i + 1}`, face: '+z', at: [px(i), HY, BD.t], pattern: p, s: PL.s, ref: UP })),
        { id: 'brL', face: '+z', at: [-BR.x, BR.y, BD.t], pattern: 'key3', s: BR.s, ref: UP },
        { id: 'brR', face: '+z', at: [BR.x, BR.y, BD.t], pattern: 'key2', s: BR.s, ref: UP },
      ],
    });
    for (const x of [-6.97, 6.97]) for (const y of [0.55, 3.05]) screwFront(b, x, y, BD.t, 1, 0.14);
    // marcas de la regla: una muesca fina cada 2.5 sobre el canto de abajo (la distancia exacta)
    for (let i = 0; i < 6; i++) box3(b, [px(i) - 0.03, px(i) + 0.03], [0.06, 0.26], [BD.t - 0.02, BD.t + 0.006], WOOD.seam, { r: 0.01, bevel: 0.005, axis: 'z' });
  }, { name: 'Tablero', sym: 0 });
}

// ----------------------------------------------------------------- placas y percheros
function plate(i) {
  const x = px(i);
  const m = woodPart(BT, [x, HY, BD.t], Z, UP, PLATE_P[i], PL.s, WOOD.brass, (b) => {
    box3(b, [x - PL.hw, x + PL.hw], [PL.y0, PL.y1], [BD.t, BD.t + PL.t], WOOD.brass, {
      r: 0.18, bevel: 0.05,
      sockets: [{ id: 'hook', face: '+z', at: [x, HY, BD.t + PL.t], pattern: HOOK_P[i], s: PL.sHook, ref: UP }],
    });
  }, { name: 'Placa', sym: 0 });
  // tornillitos arriba y abajo, afuera de la roseta del perchero (llegan flojos y se ajustan)
  return attachScrews(m, [x, HY, BD.t], Z, UP, [PL.y0 + 0.16, PL.y1 - 0.16].map((y) => ({ p: [x, y, BD.t + PL.t], d: [0, 0, 1], r: 0.1 })));
}

function hook(i) {
  const x = px(i), z = BD.t + PL.t, y = HY;
  return woodPart(BT, [x, y, z], Z, UP, HOOK_P[i], PL.sHook, WOOD.brass, (b) => {
    // roseta
    b.lathe('z', [[0, z], [0.36, z], [0.4, z + 0.06], [0.33, z + 0.18], [0.18, z + 0.24], [0, z + 0.25]], WOOD.brass, { center: [x, y, 0], seg: 28 });
    // brazo largo hacia arriba (sombreros) y corto abajo (abrigos)
    b.pipe([[x, y, z + 0.2], [x, y + 0.05, z + 0.6], [x, y + 0.3, z + 0.95], [x, y + 0.75, z + 1.05]], 0.11, WOOD.brass, { seg: 30, radial: 12 });
    b.pipe([[x, y, z + 0.2], [x, y - 0.1, z + 0.55], [x, y - 0.45, z + 0.62], [x, y - 0.55, z + 0.42]], 0.1, WOOD.brass, { seg: 30, radial: 12 });
    const ball = (yc, zc, r) => b.lathe('y', [[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]].map(([q, w]) => [q, w + yc]), WOOD.brass, { center: [x, 0, zc], seg: 16 });
    ball(y + 0.78, z + 1.05, 0.15);
    ball(y - 0.55, z + 0.4, 0.13);
  }, { name: 'Perchero', sym: 0 });
}

// ----------------------------------------------------------------- ménsulas y estante
function bracket(sx) {
  const x = sx * BR.x;
  const pattern = sx < 0 ? 'key3' : 'key2';
  return woodPart(BT, [x, BR.y, BD.t], Z, UP, pattern, BR.s, WOOD.oak, (b) => {
    const top = sx < 0 ? SH.y0 : SH.y0 - 0.02;
    // perfil (canónico x: u = -z, v = y): brazo de arriba y diagonal hasta la pared
    const pts = [[-BD.t, top - 0.6], [-BD.t, BR.y0], [-(BD.t + 0.7), BR.y0], [-(BR.z1 - 0.2), top - 0.6]];
    b.prism('x', pts, x - BR.hw, x + BR.hw, WOOD.oak, 0.06);
    // brazo de arriba (el izquierdo recibe el estante en su cara de arriba)
    const arm = [[x - BR.hw, x + BR.hw], [top - 0.6, top], [BD.t, BR.z1]];
    if (sx < 0) box3(b, ...arm, WOOD.oak, { r: 0.1, bevel: 0.05, sockets: [{ id: 'shelf', face: '+y', at: [x, top, 2.6], pattern: 'mono', s: SH.s }] });
    else box3(b, ...arm, WOOD.oak, { r: 0.1, bevel: 0.05 });
  }, { name: sx < 0 ? 'Ménsula izquierda' : 'Ménsula derecha', sym: 0 });
}

function shelf() {
  return woodPart(BT, [-BR.x, SH.y0, 2.6], UP, X, 'mono', SH.s, WOOD.pine, (b) => {
    box3(b, [-SH.x, SH.x], [SH.y0, SH.y1], [SH.z0, SH.z1], WOOD.pine, {
      r: 0.25, bevel: 0.08,
      sockets: [
        { id: 'crdL', face: '-y', at: [-CRD.x, SH.y0, ROD.z], pattern: 'key2', s: CRD.s },
        { id: 'crdR', face: '-y', at: [CRD.x, SH.y0, ROD.z], pattern: 'key3', s: CRD.s },
        { id: 'hang', face: '-y', at: [0, SH.y0, ROD.z], pattern: 'mono', s: HG.s },
      ],
    });
    grain(b, [-SH.x, SH.x], [SH.z0, SH.z1], SH.y1, 8, 10, WOOD.pineL, 'x');
    box3(b, [-SH.x + 0.2, SH.x - 0.2], [SH.y0 + 0.08, SH.y1 - 0.08], [SH.z1 - 0.02, SH.z1 + 0.03], WOOD.birch, { r: 0.05, bevel: 0.02, axis: 'z' });
  }, { name: 'Estante', sym: 0 });
}

// ----------------------------------------------------------------- barral
function cradle(sx) {
  const x = sx * CRD.x;
  const m = woodPart(BT, [x, SH.y0, ROD.z], DOWN, X, sx < 0 ? 'key2' : 'key3', CRD.s, WOOD.steel, (b) => {
    box3(b, [x - CRD.hw, x + CRD.hw], [3.0, SH.y0 - 0.01], [ROD.z - CRD.hz, ROD.z + CRD.hz], WOOD.steel, { r: 0.12, bevel: 0.04 });
    // guía en ∩ (canónico x: u = -z, v = y): el barral entra desde abajo
    const zi = ROD.r + 0.03, yi = ROD.y + ROD.r + 0.03;
    const pts = [[-(ROD.z + CRD.hz), CRD.y0], [-(ROD.z + zi), CRD.y0], [-(ROD.z + zi), yi - zi]];
    for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; pts.push([-(ROD.z + zi * Math.cos(a)), yi - zi + zi * Math.sin(a)]); }
    pts.push([-(ROD.z - zi), yi - zi], [-(ROD.z - zi), CRD.y0], [-(ROD.z - CRD.hz), CRD.y0], [-(ROD.z - CRD.hz), 3.02], [-(ROD.z + CRD.hz), 3.02]);
    b.prism('x', pts, x - 0.18, x + 0.18, WOOD.steel, 0.03);
  }, { name: 'Guía del barral', sym: 0 });
  // dos tornillos en el frente del taco (la cara que mira a la cámara), arriba de la guía
  return attachScrews(m, [x, SH.y0, ROD.z], DOWN, X, [-0.22, 0.22].map((dx) => ({ p: [x + dx, 3.3, ROD.z + CRD.hz], d: [0, 0, 1], r: 0.08 })));
}

function hanger() {
  const m = woodPart(BT, [0, SH.y0, ROD.z], DOWN, X, 'mono', HG.s, WOOD.steelD, (b) => {
    box3(b, [-HG.hw, HG.hw], [HG.y0, SH.y0 - 0.01], [ROD.z - HG.hw, ROD.z + HG.hw], WOOD.steelD, {
      r: 0.15, bevel: 0.04,
      sockets: [{ id: 'rod', face: '-y', at: [0, HG.y0, ROD.z], pattern: 'key3', s: HG.s }],
    });
  }, { name: 'Colgante central', sym: 0 });
  // dos tornillos en el frente, arriba del manguito del barral (que después tapa la cara de abajo)
  return attachScrews(m, [0, SH.y0, ROD.z], DOWN, X, [-0.3, 0.3].map((dx) => ({ p: [dx, 3.25, ROD.z + HG.hw], d: [0, 0, 1], r: 0.1 })));
}

function rod() {
  return woodPart(BT, [0, HG.y0, ROD.z], DOWN, X, 'key3', HG.s, WOOD.steel, (b) => {
    b.lathe('x', [[0, -ROD.x], [ROD.r, -ROD.x], [ROD.r, ROD.x], [0, ROD.x]], WOOD.steel, { center: [0, ROD.y, ROD.z], seg: 24 });
    for (const sx of [-1, 1]) {
      const x0 = sx * ROD.x;
      b.lathe('x', [[0, -0.05], [0.28, -0.02], [0.3, 0.1], [0.2, 0.22], [0, 0.25]].map(([q, w]) => [q, x0 + sx * w]).sort((p, q) => p[1] - q[1]), WOOD.brass, { center: [0, ROD.y, ROD.z], seg: 20 });
    }
    // manguito central (lleva el encastre)
    box3(b, [-0.5, 0.5], [ROD.y - 0.4, HG.y0], [ROD.z - 0.45, ROD.z + 0.45], WOOD.steelD, { r: 0.15, bevel: 0.04 });
  }, { name: 'Barral', sym: 0 });
}

export const PERCHERO = {
  id: 'carp-perchero',
  workshop: 'carpinteria',
  order: 8,
  name: 'Perchero',
  subtitle: 'Seis percheros a distancia exacta, un estante y un barral.',
  doneTitle: '¡PERCHERO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Perchero', root: board, zoom: 1.4,
      steps: [
        ...PLATE_P.map((p, i) => ({ id: `pl${i + 1}`, name: `Placa (${ORD[i]})`, make: () => plate(i), host: { part: 'root', socket: `pl${i + 1}` } })),
        ...PLATE_P.map((p, i) => ({ id: `hk${i + 1}`, name: 'Perchero doble', make: () => hook(i), host: { part: `pl${i + 1}`, socket: 'hook' } })),
        { id: 'brL', name: 'Ménsula izquierda', make: () => bracket(-1), host: { part: 'root', socket: 'brL' } },
        { id: 'brR', name: 'Ménsula derecha', make: () => bracket(1), host: { part: 'root', socket: 'brR' } },
        { id: 'shelf', name: 'Estante', make: shelf, host: { part: 'brL', socket: 'shelf' } },
        { id: 'crdL', name: 'Guía izquierda', make: () => cradle(-1), host: { part: 'shelf', socket: 'crdL' } },
        { id: 'crdR', name: 'Guía derecha', make: () => cradle(1), host: { part: 'shelf', socket: 'crdR' } },
        { id: 'hang', name: 'Colgante central', make: hanger, host: { part: 'shelf', socket: 'hang' } },
        { id: 'rod', name: 'Barral', make: rod, host: { part: 'hang', socket: 'rod' } },
      ],
    },
  ],
  // placas, guías y colgante: traen sus tornillos (en caras que miran a la cámara) y llegan flojos
  livePrep: Object.fromEntries(['pl1', 'pl2', 'pl3', 'pl4', 'pl5', 'pl6', 'crdL', 'crdR', 'hang'].map((id) => [id, looseScrews])),
  finale: furnitureFinale({ mount: 'wall' }),
  exploreMotor: 0,
  shots: { center: [0, 2.2, 1.8] },
  thumb: { yaw: 26, pitch: 14 },
};
