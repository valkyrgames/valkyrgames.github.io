// CARPINTERÍA 2 — REPISA DE PARED
//
// Una repisa colgada: tabla trasera atornillada a la pared, dos ménsulas iguales (espejadas) y un
// listón central que sostienen el estante, dos sujetalibros arriba y dos ganchos abajo.
// Lo nuevo: piezas simétricas y armar los soportes antes de apoyar el tablero.
//
// Marco U (se arma derecha, B = U): la pared es el plano z = 0, el frente mira a +z, y arriba.
//   tabla trasera  x ±6, y 0..3.6, z 0..0.9 (cara de adelante z = 0.9)
//   ménsulas       en x = ±4.2, de 1.0 de espesor, tope a y = 3.6 (donde apoya el estante)
//   listón         x ±1, y 2.6..3.6, z 0.9..2.7: el estante se encastra en su cara de arriba
//   estante        y 3.6..4.4, z 0.92..5.4 (apoya en las ménsulas y en el listón)
// Las piezas finas (ganchos, sujetalibros) llevan el conector en su parte gruesa (roseta, base).

import { roundRectPts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, screwFront, furnitureFinale } from './wood.js';

const BT = UPRIGHT;
const PL = { x: 6, h: 3.6, t: 0.9 };
const BR = { x: 4.2, hw: 0.56, y0: 0.35, z1: 4.9, s: 0.65, top: 3.58 };
const LI = { hw: 1.0, y0: 2.6, z1: 2.7, s: 0.85 };
const SH = { hw: 5.6, y0: 3.6, y1: 4.4, z0: 0.92, z1: 5.4 };
const ST = { x: 4.85, hw: 0.6, z0: 1.9, z1: 4.5, t: 0.35, h: 2.3, s: 0.5 };
const HK = { x: 1.9, y: 1.15, s: 0.5 };
const Z = [0, 0, 1], X = [1, 0, 0], UP = [0, 1, 0];

// ----------------------------------------------------------------- tabla trasera (raíz)
function backPlate() {
  return woodRoot(BT, (b) => {
    box3(b, [-PL.x, PL.x], [0, PL.h], [0, PL.t], WOOD.pine, {
      r: 0.25,
      bevel: 0.08,
      sockets: [
        { id: 'brL', face: '+z', at: [-BR.x, 2.0, PL.t], pattern: 'key2', s: BR.s, ref: [0, 1, 0] },
        { id: 'brR', face: '+z', at: [BR.x, 2.0, PL.t], pattern: 'key3', s: BR.s, ref: [0, 1, 0] },
        { id: 'cleat', face: '+z', at: [0, 3.1, PL.t], pattern: 'mono', s: 0.55, ref: [0, 1, 0] },
        { id: 'hkL', face: '+z', at: [-HK.x, HK.y, PL.t], pattern: 'key2', s: HK.s, ref: [0, 1, 0] },
        { id: 'hkR', face: '+z', at: [HK.x, HK.y, PL.t], pattern: 'mono', s: HK.s, ref: [0, 1, 0] },
      ],
    });
    // tornillos a la pared
    for (const x of [-5.4, 5.4]) for (const y of [0.55, 3.05]) screwFront(b, x, y, PL.t, 1);
    // canto biselado más oscuro, abajo
    box3(b, [-PL.x + 0.25, PL.x - 0.25], [-0.02, 0.1], [0.05, PL.t - 0.05], WOOD.oakD, { r: 0.04, bevel: 0.02 });
  }, { name: 'Tabla trasera', sym: 0 });
}

// ----------------------------------------------------------------- ménsulas (espejadas)
function bracket(sx, pattern, name) {
  const x = sx * BR.x;
  return woodPart(BT, [x, 2.0, PL.t], Z, [0, 1, 0], pattern, BR.s, WOOD.oak, (b) => {
    // perfil (canónico x: u = -z, v = y): brazo de arriba, brazo contra la pared y curva entre ambos
    const pts = [[-PL.t, BR.top], [-BR.z1, BR.top], [-BR.z1, SH.y0 - 0.55]];
    for (let i = 1; i < 16; i++) {
      const a = (i / 16) * (Math.PI / 2);
      const zc = BR.z1, yc = BR.y0; // centro de la curva (esquina de afuera)
      pts.push([-(zc - (zc - PL.t - 0.75) * Math.sin(a)), yc + (SH.y0 - 0.55 - yc) * Math.cos(a)]);
    }
    pts.push([-(PL.t + 0.75), BR.y0], [-PL.t, BR.y0]);
    b.prism('x', pts, x - BR.hw, x + BR.hw, WOOD.oak, 0.07);
    // canto de bronce decorativo en la punta
    box3(b, [x - BR.hw + 0.12, x + BR.hw - 0.12], [SH.y0 - 0.5, SH.y0 - 0.1], [BR.z1 - 0.02, BR.z1 + 0.05], WOOD.brass, { r: 0.05, bevel: 0.02, axis: 'z' });
  }, { name, sym: 0 });
}

// ----------------------------------------------------------------- listón central
function cleat() {
  return woodPart(BT, [0, 3.1, PL.t], Z, [0, 1, 0], 'mono', 0.55, WOOD.walnut, (b) => {
    box3(b, [-LI.hw, LI.hw], [LI.y0, SH.y0], [PL.t, LI.z1], WOOD.walnut, {
      r: 0.12,
      sockets: [{ id: 'shelf', face: '+y', at: [0, SH.y0, (PL.t + LI.z1) / 2], pattern: 'key2', s: LI.s }],
    });
  }, { name: 'Listón central', sym: 0 });
}

// ----------------------------------------------------------------- estante
function shelf() {
  return woodPart(BT, [0, SH.y0, (PL.t + LI.z1) / 2], UP, X, 'key2', LI.s, WOOD.pine, (b) => {
    box3(b, [-SH.hw, SH.hw], [SH.y0, SH.y1], [SH.z0, SH.z1], WOOD.pine, {
      r: 0.3,
      bevel: 0.09,
      sockets: [
        { id: 'stL', face: '+y', at: [-ST.x, SH.y1, (ST.z0 + ST.z1) / 2], pattern: 'key3', s: ST.s },
        { id: 'stR', face: '+y', at: [ST.x, SH.y1, (ST.z0 + ST.z1) / 2], pattern: 'key2', s: ST.s },
      ],
    });
    grain(b, [-SH.hw, SH.hw], [SH.z0, SH.z1], SH.y1, 3, 9, WOOD.pineL, 'x', [[-ST.x - ST.hw, -ST.x + ST.hw, ST.z0, ST.z1], [ST.x - ST.hw, ST.x + ST.hw, ST.z0, ST.z1]]);
    // canto delantero redondeado, apenas más claro
    b.lathe('x', [[0, -SH.hw + 0.1], [0.36, -SH.hw + 0.1], [0.4, -SH.hw + 0.2], [0.4, SH.hw - 0.2], [0.36, SH.hw - 0.1], [0, SH.hw - 0.1]], WOOD.birch, { center: [0, (SH.y0 + SH.y1) / 2, SH.z1 - 0.32], seg: 24 });
  }, { name: 'Estante', sym: 0 });
}

// ----------------------------------------------------------------- sujetalibros
function bookStop(sx, pattern) {
  const x = sx * ST.x, zc = (ST.z0 + ST.z1) / 2;
  return woodPart(BT, [x, SH.y1, zc], UP, X, pattern, ST.s, WOOD.cherry, (b) => {
    const xo = x + sx * ST.hw; // lado de afuera
    box3(b, [x - ST.hw, x + ST.hw], [SH.y1, SH.y1 + ST.t], [ST.z0, ST.z1], WOOD.cherry, { r: 0.12 });
    // respaldo con la punta redondeada
    const pts = roundRectPts(ST.z1 - ST.z0, ST.h, 0.45, -zc, SH.y1 + ST.h / 2);
    b.prism('x', pts, Math.min(xo, xo - sx * 0.42), Math.max(xo, xo - sx * 0.42), WOOD.cherry, 0.06);
  }, { name: 'Sujetalibros', sym: 0 });
}

// ----------------------------------------------------------------- ganchos
function hook(sx, pattern) {
  const x = sx * HK.x;
  return woodPart(BT, [x, HK.y, PL.t], Z, [0, 1, 0], pattern, HK.s, WOOD.brass, (b) => {
    // roseta
    b.lathe('z', [[0, PL.t], [0.5, PL.t], [0.55, PL.t + 0.08], [0.48, PL.t + 0.24], [0.26, PL.t + 0.32], [0, PL.t + 0.33]], WOOD.brass, { center: [x, HK.y, 0], seg: 32 });
    // gancho curvo con la punta en bolita
    const y = HK.y, z = PL.t;
    b.pipe([[x, y, z + 0.25], [x, y, z + 0.95], [x, y - 0.35, z + 1.4], [x, y - 0.85, z + 1.35], [x, y - 1.0, z + 1.0], [x, y - 0.8, z + 0.78]], 0.13, WOOD.brass, { seg: 40, radial: 12 });
    b.lathe('y', [[0, -0.18], [0.12, -0.15], [0.18, 0], [0.12, 0.15], [0, 0.18]].map(([r, w]) => [r, w + y - 0.78]), WOOD.brass, { center: [x, 0, z + 0.74], seg: 16 });
  }, { name: 'Gancho', sym: 0 });
}

export const REPISA = {
  id: 'carp-repisa',
  workshop: 'carpinteria',
  order: 2,
  name: 'Repisa de pared',
  subtitle: 'Una repisa colgada con ménsulas, sujetalibros y ganchos.',
  doneTitle: '¡REPISA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Repisa de pared', root: backPlate, zoom: 1.5,
      steps: [
        { id: 'brL', name: 'Ménsula izquierda', make: () => bracket(-1, 'key2', 'Ménsula izquierda'), host: { part: 'root', socket: 'brL' } },
        { id: 'brR', name: 'Ménsula derecha', make: () => bracket(1, 'key3', 'Ménsula derecha'), host: { part: 'root', socket: 'brR' } },
        { id: 'cleat', name: 'Listón central', make: cleat, host: { part: 'root', socket: 'cleat' } },
        { id: 'shelf', name: 'Estante', make: shelf, host: { part: 'cleat', socket: 'shelf' } },
        { id: 'stL', name: 'Sujetalibros izquierdo', make: () => bookStop(-1, 'key3'), host: { part: 'shelf', socket: 'stL' } },
        { id: 'stR', name: 'Sujetalibros derecho', make: () => bookStop(1, 'key2'), host: { part: 'shelf', socket: 'stR' } },
        { id: 'hkL', name: 'Gancho izquierdo', make: () => hook(-1, 'key2'), host: { part: 'root', socket: 'hkL' } },
        { id: 'hkR', name: 'Gancho derecho', make: () => hook(1, 'mono'), host: { part: 'root', socket: 'hkR' } },
      ],
    },
  ],
  finale: furnitureFinale({ mount: 'wall' }),
  exploreMotor: 0,
  shots: { center: [0, 2.4, 2.5] },
  thumb: { yaw: 28, pitch: 14 },
};
