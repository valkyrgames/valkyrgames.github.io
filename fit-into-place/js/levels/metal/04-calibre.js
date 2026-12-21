// METALURGIA 4 — CALIBRE (pie de rey)
//
// Un calibre de acero cromado, de frente: la regla con su escala grabada y las dos mandíbulas fijas
// (la grande para medir por fuera, la chica para medir por dentro) es la base. Encima corre la
// corredera con sus mandíbulas móviles; sobre la corredera van el nonio atornillado, la ruedita del
// pulgar y el tornillo de fijación; al final, el tope de la punta de la regla para que la corredera
// no se escape.
// Lo difícil: la corredera entra deslizando por la punta de la regla (tiene que abrazarla).
// Lo nuevo: la ruedita del pulgar rueda y la corredera abre; en el final mide un rodamiento.
//
// Marco U (de frente, B = U): la cara grabada mira a +z; la regla a lo largo de x, las mandíbulas
// grandes hacia abajo (-y) y las chicas hacia arriba (+y).
//   regla      x 0..9.5, y ±0.6, z 0..0.25 · cara de medir de las mandíbulas fijas en x = 0.9
//   corredera  x CX..CX+2.7 abrazando la regla (z -0.1..0.42) · su cara de medir en x = CX
//   nonio      sobre la pestaña de abajo de la corredera (z 0.3..0.36), su borde lee la escala
// En reposo el calibre queda abierto GAP (16 mm: 1 unidad = 1 cm), justo el rodamiento del final.

import { roundRectPts, circlePts } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, rimPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale, squeezeAct, filletPts } from './metal.js';

const BT = UPRIGHT;
const J0 = 0.9; // cara de medir de las mandíbulas fijas
const GAP = 1.6; // apertura en reposo
const CX = J0 + GAP; // cara de medir de la corredera
const BEAM = { x1: 9.5, y: 0.6, z0: 0, z1: 0.25 };
const CUR = { x0: CX, x1: CX + 2.7, y0: -0.85, y1: 0.75, z0: -0.1, z1: 0.42 };
const PLATE = { x0: CX + 0.08, x1: CX + 2.3, y0: -0.84, y1: -0.42, z0: 0.3, z1: 0.36 };
const LOCK = { x: CX + 1.75, y: 0.4, r: 0.22, z1: 0.66 };
const WHEEL = { x: CX + 2.2, y: -1.2, r: 0.32, z0: 0.0, z1: 0.3 };
const CAP = { x0: BEAM.x1 - 0.02, x1: BEAM.x1 + 0.38, y: 0.72, z0: -0.06, z1: 0.32 };
const OPEN = 1.5;
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];

/** Contorno moleteado (estrella de n dientes) alrededor de (cx, cy). */
const knurl = (r, n, cx, cy, d = 0.035) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r - d : r;
  return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
});

// ----------------------------------------------------------------- regla con mandíbulas fijas (raíz)
function beam() {
  return metalRoot(BT, (b) => {
    const out = [
      [-0.55, BEAM.y], [0.35, BEAM.y], [0.5, 1.8], [J0, 1.8], [J0, BEAM.y], [BEAM.x1, BEAM.y],
      [BEAM.x1, -BEAM.y], [J0, -BEAM.y], [J0, -3.4], [0.62, -3.4], [-0.55, -1.25],
    ];
    b.prism('z', filletPts(out, 0.07), BEAM.z0, BEAM.z1, METAL.chrome, 0.04);
    // escala grabada: un trazo por milímetro, más largo cada 5 y cada 10; la marca del cero en naranja
    for (let i = 0; J0 + i * 0.1 < BEAM.x1 - 0.15; i++) {
      const x = J0 + i * 0.1, top = i % 10 === 0 ? -0.06 : i % 5 === 0 ? -0.2 : -0.3;
      box3(b, [x - 0.012, x + 0.012], [-0.57, top], [BEAM.z1 - 0.005, BEAM.z1 + 0.012], i ? METAL.iron : METAL.mark, { r: 0.004, bevel: 0.003, axis: 'z' });
    }
    // un punto arriba de cada centímetro (en vez de números)
    for (let c = 1; J0 + c < BEAM.x1 - 0.2; c++) b.lathe('z', [[0, BEAM.z1], [0.05, BEAM.z1], [0.045, BEAM.z1 + 0.012], [0, BEAM.z1 + 0.014]], c % 5 ? METAL.iron : METAL.mark, { center: [J0 + c, 0.12, 0], seg: 12 });
    // canaleta por donde corre la corredera (más oscura, arriba y abajo de la cara)
    box3(b, [J0 + 0.1, BEAM.x1 - 0.1], [BEAM.y - 0.08, BEAM.y - 0.03], [BEAM.z1 - 0.004, BEAM.z1 + 0.004], METAL.steel, { r: 0.01, bevel: 0.003, axis: 'z' });
    b.virtualSocket('cursor', [CUR.x1, (CUR.y0 + CUR.y1) / 2, (CUR.z0 + CUR.z1) / 2], X, UP, 'mono', roundRectPts(CUR.y1 - CUR.y0, CUR.z1 - CUR.z0, 0.08));
    b.virtualSocket('cap', [CAP.x1, 0, (CAP.z0 + CAP.z1) / 2], X, UP, 'mono', roundRectPts(CAP.y * 2, CAP.z1 - CAP.z0, 0.08));
  }, { name: 'Regla', sym: 0 });
}

// ----------------------------------------------------------------- corredera con mandíbulas móviles
function cursor() {
  const P = [CUR.x1, (CUR.y0 + CUR.y1) / 2, (CUR.z0 + CUR.z1) / 2];
  return rimPart(BT, P, X, UP, roundRectPts(CUR.y1 - CUR.y0, CUR.z1 - CUR.z0, 0.08), METAL.steel, (b) => {
    const C = METAL.steel; // un poco más oscura que la regla: se distingue la corredera
    // espalda (detrás de la regla), lomo de arriba y pestaña de abajo: abraza la regla
    box3(b, [CUR.x0, CUR.x1], [CUR.y0, CUR.y1], [CUR.z0, BEAM.z0 - 0.005], C, { r: 0.12, bevel: 0.03, axis: 'z' });
    box3(b, [CUR.x0, CUR.x1], [0.06, CUR.y1], [BEAM.z1 + 0.005, CUR.z1], C, { r: 0.12, bevel: 0.04, axis: 'z' });
    box3(b, [CUR.x0, CUR.x1], [BEAM.y + 0.005, CUR.y1], [BEAM.z0 - 0.01, BEAM.z1 + 0.01], C, { r: 0.05, bevel: 0.02, axis: 'z' });
    box3(b, [CUR.x0, CUR.x1], [CUR.y0, -BEAM.y - 0.005], [CUR.z0, PLATE.z0 - 0.002], C, { r: 0.08, bevel: 0.03, axis: 'z' });
    // mandíbulas móviles, en el mismo plano que las fijas
    b.prism('z', filletPts([[CX, -BEAM.y - 0.1], [CX, -3.4], [CX + 0.28, -3.4], [CX + 1.05, CUR.y0 + 0.02], [CX + 1.05, -BEAM.y - 0.1]], 0.06), BEAM.z0, BEAM.z1, C, 0.04);
    b.prism('z', filletPts([[CX, CUR.y1 - 0.02], [CX, 1.8], [CX + 0.4, 1.8], [CX + 0.6, CUR.y1 - 0.02]], 0.05), BEAM.z0, BEAM.z1, C, 0.03);
    // ménsula de la ruedita del pulgar
    box3(b, [WHEEL.x - 0.42, WHEEL.x + 0.42], [WHEEL.y - 0.42, CUR.y0 + 0.05], [CUR.z0, WHEEL.z0 - 0.005], C, { r: 0.18, bevel: 0.03, axis: 'z' });
    // estrías de agarre en el lomo
    for (let k = 0; k < 6; k++) { const x = CUR.x1 - 0.25 - k * 0.1; box3(b, [x - 0.025, x + 0.025], [0.15, 0.6], [CUR.z1 - 0.005, CUR.z1 + 0.015], METAL.steelD, { r: 0.01, bevel: 0.005, axis: 'z' }); }
    b.virtualSocket('plate', [(PLATE.x0 + PLATE.x1) / 2, (PLATE.y0 + PLATE.y1) / 2, PLATE.z1], Z, X, 'mono', roundRectPts(PLATE.x1 - PLATE.x0, PLATE.y1 - PLATE.y0, 0.05));
    seatSocket(b, 'wheel', [WHEEL.x, WHEEL.y, WHEEL.z1], Z, X, WHEEL.r);
    seatSocket(b, 'lock', [LOCK.x, LOCK.y, LOCK.z1], Z, X, LOCK.r);
  }, { name: 'Corredera', sym: 0 });
}

// ----------------------------------------------------------------- nonio: 10 trazos en 9 mm
function plate() {
  const P = [(PLATE.x0 + PLATE.x1) / 2, (PLATE.y0 + PLATE.y1) / 2, PLATE.z1];
  return rimPart(BT, P, Z, X, roundRectPts(PLATE.x1 - PLATE.x0, PLATE.y1 - PLATE.y0, 0.05), METAL.chrome, (b) => {
    // el borde de arriba biselado: los trazos del nonio llegan justo a la escala
    b.prism('z', filletPts([[PLATE.x0, PLATE.y0], [PLATE.x1, PLATE.y0], [PLATE.x1, PLATE.y1], [PLATE.x0, PLATE.y1]], 0.05), PLATE.z0, PLATE.z1, METAL.chrome, 0.02);
    for (let i = 0; i <= 10; i++) {
      const x = CX + i * 0.09, low = i % 5 === 0 ? PLATE.y1 - 0.24 : PLATE.y1 - 0.14;
      box3(b, [x - 0.011, x + 0.011], [low, PLATE.y1 - 0.01], [PLATE.z1 - 0.004, PLATE.z1 + 0.01], i % 5 ? METAL.iron : METAL.mark, { r: 0.004, bevel: 0.003, axis: 'z' });
    }
  }, { name: 'Nonio', sym: 0 });
}

// ----------------------------------------------------------------- ruedita del pulgar y tornillo de fijación
function wheel() {
  return seatPart(BT, [WHEEL.x, WHEEL.y, WHEEL.z1], Z, X, WHEEL.r, METAL.steelD, (b) => {
    b.prism('z', knurl(WHEEL.r, 22, WHEEL.x, WHEEL.y), WHEEL.z0, WHEEL.z1, METAL.steelD, 0.02);
    b.lathe('z', [[0, WHEEL.z1], [0.12, WHEEL.z1], [0.1, WHEEL.z1 + 0.04], [0, WHEEL.z1 + 0.045]], METAL.chrome, { center: [WHEEL.x, WHEEL.y, 0], seg: 16 });
  }, { name: 'Ruedita del pulgar', sym: 0 });
}

function lock() {
  return seatPart(BT, [LOCK.x, LOCK.y, LOCK.z1], Z, X, LOCK.r, METAL.brass, (b) => {
    b.prism('z', knurl(LOCK.r, 16, LOCK.x, LOCK.y, 0.025), CUR.z1, LOCK.z1 - 0.04, METAL.brass, 0.02);
    b.lathe('z', [[0, LOCK.z1 - 0.05], [LOCK.r - 0.03, LOCK.z1 - 0.05], [LOCK.r - 0.06, LOCK.z1], [0, LOCK.z1]], METAL.brass, { center: [LOCK.x, LOCK.y, 0], seg: 24 });
    // ranura del destornillador
    box3(b, [LOCK.x - 0.15, LOCK.x + 0.15], [LOCK.y - 0.025, LOCK.y + 0.025], [LOCK.z1 - 0.03, LOCK.z1 + 0.003], METAL.iron, { r: 0.01, bevel: 0.004, axis: 'z' });
  }, { name: 'Tornillo de fijación', sym: 0 });
}

// ----------------------------------------------------------------- tope de la punta
function cap() {
  return rimPart(BT, [CAP.x1, 0, (CAP.z0 + CAP.z1) / 2], X, UP, roundRectPts(CAP.y * 2, CAP.z1 - CAP.z0, 0.08), METAL.red, (b) => {
    box3(b, [CAP.x0, CAP.x1], [-CAP.y, CAP.y], [CAP.z0, CAP.z1], METAL.red, { r: 0.16, bevel: 0.05, axis: 'z' });
  }, { name: 'Tope', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: la corredera abre, la ruedita rueda
function animate(L, deg) {
  const a = L.asm.A;
  if (!a) return;
  const open = OPEN * swing(deg);
  hingePose(a.parts.cursor, a.root, [0, 0, 0], X, 0, open);
  hingePose(a.parts.wheel, a.root, [WHEEL.x, WHEEL.y, 0], Z, (-open / (2 * Math.PI * WHEEL.r)) * 360, 0);
}

// final: abre, cae un rodamiento entre las mandíbulas grandes y la corredera lo mide justo
const RING = { x: J0 + GAP / 2, y: -2.3, r: GAP / 2 };
const act = squeezeAct({
  turns: (c) => (OPEN * swing(c)) / 0.25,
  prop: (b) => {
    b.tube('z', RING.r * 0.62, RING.r, -0.05, 0.4, METAL.yellow, { center: [RING.x, RING.y, 0], seg: 48, c: 0.06 });
    b.tube('z', RING.r * 0.3, RING.r * 0.56, -0.02, 0.37, METAL.yellowD, { center: [RING.x, RING.y, 0], seg: 40, c: 0.03 });
  },
  dropDir: [0, 0.6, 5], // entra de frente, entre las mandíbulas abiertas
});

export const CALIBRE = {
  id: 'metal-calibre',
  workshop: 'metal',
  order: 1,
  name: 'Calibre',
  subtitle: 'La corredera abraza la regla, el nonio lee la escala y el calibre mide justo.',
  doneTitle: '¡CALIBRE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Calibre', root: beam, zoom: 1.25,
      steps: [
        { id: 'cursor', name: 'Corredera', make: cursor, host: { part: 'root', socket: 'cursor' } },
        { id: 'plate', name: 'Nonio', make: plate, host: { part: 'cursor', socket: 'plate' } },
        { id: 'wheel', name: 'Ruedita del pulgar', make: wheel, host: { part: 'cursor', socket: 'wheel' } },
        { id: 'lock', name: 'Tornillo de fijación', make: lock, host: { part: 'cursor', socket: 'lock' } },
        { id: 'cap', name: 'Tope', make: cap, host: { part: 'root', socket: 'cap' } },
      ],
    },
  ],
  animate,
  crankRate: 60,
  crankPeriod: 360,
  finale: machineFinale({ mount: 'wall', act, actDur: 4.4 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [4.5, -0.6, 0] },
  thumb: { yaw: 18, pitch: 22 },
};

/** Dónde caen las gotas de aceite al calzar la corredera: en la regla, justo delante (local de la pieza). */
export const CALIBRE_OIL = [0.55, 0.3 - (CUR.y0 + CUR.y1) / 2, BEAM.z1 - (CUR.z0 + CUR.z1) / 2];
