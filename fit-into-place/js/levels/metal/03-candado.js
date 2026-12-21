// METALURGIA 3 — CANDADO
//
// Un candado de bronce laminado: el cuerpo de abajo (con el cilindro de la llave al frente), tres
// chapas apiladas que guardan las patas del arco, cuatro remaches que atan las dos de arriba, el escudo cromado,
// el cilindro, el arco y la llave.
// Lo nuevo: la llave gira el cilindro, el arco salta (lo empuja su resorte, adentro) y gira sobre su
// pata larga; al cerrar, la pata corta vuelve a su agujero y traba con un clic.
//
// Marco U (se arma derecho, B = U): el piso en y = 0; el frente mira a +z.
//   cuerpo     x ±1.5, y 0..1.7, z ±0.7 · cilindro al frente en y = 0.85
//   chapas     1.7..2.2 · 2.2..2.7 · 2.7..3.2 (agujero de la pata larga en las tres, el de la corta en la de arriba)
//   arco       patas en x = -0.75 (larga, baja hasta 1.72) y x = +0.75 (corta, hasta 2.72); corona en y = 4.3
// En reposo el candado está cerrado: el arco solo sube y gira; la llave solo gira.

import * as THREE from 'three';
import { PartBuilder, drawInto, roundRectPts, circlePts, frameMatrix } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, metalPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale } from './metal.js';

const BT = UPRIGHT;
const W = 3.0, D = 1.4, RC = 0.12; // planta del cuerpo
const BODY = { y1: 1.7, z: 0.7 };
const LAY = [1.7, 2.2, 2.7, 3.2];
const XL = -0.75, XS = 0.75; // pata larga / pata corta
const SH = { r: 0.22, hole: 0.3, long0: 1.72, short0: 2.72, yC: 4.3, R: 0.75 };
const RIV = [[-1.22, -0.42], [1.22, -0.42], [-1.22, 0.42], [1.22, 0.42]].map(([x, z], i) => ({ id: 'r' + (i + 1), x, z }));
const RIV_R = 0.11, RIV_HOLE = 0.15;
const CY = 0.85; // eje del cilindro
const CYL = { r: 0.29, z0: 0.73, z1: 0.9 };
const LIFT = 0.7;
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const RECT = roundRectPts(W, D, RC);
const FY = frameMatrix([0, 0, 0], UP, X); // placa horizontal: (u, v) -> (x, -z), espesor en y
const BRASS_D = 0xcfa03c;

const cl = (k) => Math.min(1, Math.max(0, k));
const sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };

// ----------------------------------------------------------------- cuerpo (raíz) y chapas
function body() {
  return metalRoot(BT, (b) => {
    box3(b, [-W / 2, W / 2], [0, BODY.y1], [-BODY.z, BODY.z], METAL.brass, {
      r: RC, bevel: 0.06,
      sockets: [{ id: 'bezel', face: '+z', at: [0, CY, BODY.z], pattern: 'tri', s: 0.4 }],
    });
    b.virtualSocket('L1', [0, BODY.y1, 0], UP, X, 'mono', RECT);
  }, { name: 'Cuerpo', sym: 0 });
}

/** Chapa i (0..2): agujeros de los remaches, de la pata larga y (la de arriba) de la corta. */
function layer(i) {
  const y0 = LAY[i], y1 = LAY[i + 1];
  const holes = [...(i > 0 ? RIV.map((o) => circlePts(RIV_HOLE, 20, o.x, -o.z)) : []), circlePts(SH.hole, 32, XL, 0)];
  if (i === 2) holes.push(circlePts(SH.hole, 32, XS, 0));
  const b = new PartBuilder({ n: UP, ref: X, pattern: 'mono', s: 1, virtual: true, rimPts: RECT }).plugColorFor(METAL.brass);
  drawInto(b, new THREE.Matrix4().makeTranslation(0, -y0, 0).multiply(BT), (t) => {
    t.holedPlateIn(RECT, holes, y0, y1, FY, i === 1 ? BRASS_D : METAL.brass, 0.035);
    if (i < 2) t.virtualSocket('L' + (i + 2), [0, y1, 0], UP, X, 'mono', RECT);
    else {
      for (const o of RIV) seatSocket(t, o.id, [o.x, y1, o.z], UP, X, 0.2);
      seatSocket(t, 'shackle', [XL, y1, 0], UP, X, SH.hole);
    }
  });
  return b.build({ name: 'Chapa', sym: 0 });
}

function rivet(o) {
  return seatPart(BT, [o.x, LAY[3], o.z], UP, X, 0.2, METAL.steel, (b) => {
    b.lathe('y', [[0, LAY[1] + 0.12], [RIV_R, LAY[1] + 0.1], [RIV_R, LAY[3] + 0.01], [0.2, LAY[3] + 0.01], [0.17, LAY[3] + 0.08], [0.09, LAY[3] + 0.12], [0, LAY[3] + 0.13]], METAL.steel, { center: [o.x, 0, o.z], seg: 20 });
  }, { name: 'Remache', sym: 0 });
}

// ----------------------------------------------------------------- escudo, cilindro y llave
function bezel() {
  return metalPart(BT, [0, CY, BODY.z], Z, UP, 'tri', 0.4, METAL.chrome, (b) => {
    b.tube('z', CYL.r + 0.02, 0.55, BODY.z, 0.86, METAL.chrome, { center: [0, CY, 0], seg: 40, c: 0.04 });
    seatSocket(b, 'cyl', [0, CY, BODY.z], Z, UP, CYL.r);
  }, { name: 'Escudo', sym: 120 }); // redondo: cualquiera de las 3 posiciones del trébol
}

const KEYWAY = roundRectPts(0.09, 0.36, 0.04, 0, CY);
function cylinder() {
  return seatPart(BT, [0, CY, BODY.z], Z, UP, CYL.r, METAL.brass, (b) => {
    b.lathe('z', [[0, CYL.z0], [CYL.r, CYL.z0], [CYL.r, 0.75], [0, 0.75]], METAL.brass, { center: [0, CY, 0], seg: 32 });
    b.ringPrism('z', circlePts(CYL.r, 32, 0, CY), KEYWAY, 0.75, CYL.z1, METAL.brass, 0.025);
    seatSocket(b, 'key', [0, CY, CYL.z1], Z, UP, 0.25);
  }, { name: 'Cilindro', sym: 0 });
}

function key() {
  return seatPart(BT, [0, CY, CYL.z1], Z, UP, 0.25, METAL.red, (b) => {
    // paleta con sus dientes (prisma en x: u = -z, v = y)
    const blade = [[-0.77, CY - 0.15], [-1.3, CY - 0.15], [-1.3, CY + 0.15], [-1.17, CY + 0.15], [-1.12, CY + 0.08], [-1.05, CY + 0.13],
      [-0.98, CY + 0.05], [-0.91, CY + 0.12], [-0.85, CY + 0.07], [-0.77, CY + 0.03]];
    b.prism('x', blade, -0.035, 0.035, METAL.chrome, 0.01);
    b.box([0, CY, 1.32], [0.1, 0.42, 0.06], METAL.chrome, 0.02);
    // cabeza de goma roja con su agujero de llavero
    b.ringPrism('x', roundRectPts(0.8, 0.78, 0.32, -1.73, CY), circlePts(0.12, 20, -1.93, CY), -0.06, 0.06, METAL.red, 0.03);
  }, { name: 'Llave', sym: 0 });
}

// ----------------------------------------------------------------- arco
function shackle() {
  return seatPart(BT, [XL, LAY[3], 0], UP, X, SH.hole, METAL.chrome, (b) => {
    const leg = (x, y0) => b.lathe('y', [[0, y0], [SH.r - 0.05, y0], [SH.r, y0 + 0.05], [SH.r, SH.yC], [0, SH.yC]], METAL.chrome, { center: [x, 0, 0], seg: 24 });
    leg(XL, SH.long0);
    leg(XS, SH.short0);
    const g = new THREE.TorusGeometry(SH.R, SH.r, 16, 36, Math.PI);
    g.translate(0, SH.yC, 0);
    b.add(g, METAL.chrome);
  }, { name: 'Arco', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo
function pose(L, keyA, lift, sw) {
  const a = L.asm.A;
  if (!a) return;
  hingePose(a.parts.cyl, a.root, [0, CY, 0], Z, keyA, 0); // la llave va enchufada en el cilindro
  hingePose(a.parts.shackle, a.root, [XL, 0, 0], UP, -sw, lift);
}

function animate(L, deg) {
  const s = swing(deg);
  pose(L, 90 * sm(s / 0.3), LIFT * sm((s - 0.25) / 0.2), 180 * sm((s - 0.45) / 0.55));
}

// final: la llave abre, el arco salta y gira, vuelve, baja y traba con un clic; la llave vuelve
function act(L, tl, u) {
  const keyA = 90 * (sm((u - 0.4) / 0.6) - sm((u - 4.3) / 0.5));
  const lift = LIFT * (sm((u - 1.1) / 0.22) - sm((u - 3.75) / 0.18));
  const sw = 180 * (sm((u - 1.5) / 0.9) - sm((u - 2.75) / 0.9));
  pose(L, keyA, lift, sw);
  const once = (k, t, fn) => { if (u >= t && !tl[k]) { tl[k] = true; fn(); } };
  if (u < 0.3) tl.k1 = tl.pop = tl.lock = tl.k2 = false;
  once('k1', 0.95, () => L.game.audio.tick?.());
  once('pop', 1.15, () => L.game.audio.clack?.(0, 0.6, true));
  once('lock', 3.93, () => { L.game.audio.seatThunk?.(1); L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.45); });
  once('k2', 4.8, () => L.game.audio.tick?.());
}

export const CANDADO = {
  id: 'metal-candado',
  workshop: 'metal',
  order: 4,
  name: 'Candado',
  subtitle: 'La llave gira el cilindro, el arco salta y gira; al cerrar, traba con un clic.',
  doneTitle: '¡CANDADO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Candado', root: body, zoom: 1.5,
      steps: [
        { id: 'L1', name: 'Chapa', make: () => layer(0), host: { part: 'root', socket: 'L1' } },
        { id: 'L2', name: 'Chapa', make: () => layer(1), host: { part: 'L1', socket: 'L2' } },
        { id: 'L3', name: 'Chapa de arriba', make: () => layer(2), host: { part: 'L2', socket: 'L3' } },
        ...RIV.map((o) => ({ id: o.id, name: 'Remache', make: () => rivet(o), host: { part: 'L3', socket: o.id } })),
        { id: 'bezel', name: 'Escudo', make: bezel, host: { part: 'root', socket: 'bezel' } },
        { id: 'cyl', name: 'Cilindro', make: cylinder, host: { part: 'bezel', socket: 'cyl' } },
        { id: 'shackle', name: 'Arco', make: shackle, host: { part: 'L3', socket: 'shackle' } },
        { id: 'key', name: 'Llave', make: key, host: { part: 'cyl', socket: 'key' } },
      ],
    },
  ],
  animate,
  crankRate: 60,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 5.3 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [0, 2.5, 0.5] },
  thumb: { yaw: 30, pitch: 16 },
};
