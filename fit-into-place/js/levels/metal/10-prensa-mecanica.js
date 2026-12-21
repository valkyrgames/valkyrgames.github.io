// METALURGIA 10 — PRENSA MECÁNICA (de cremallera)
//
// Una prensa de banco: la placa de base amarilla es la base; encima el bastidor azul en C (pie,
// columna y cabezal con su canal y su alojamiento del piñón), sus cuatro bulones, el plato de
// trabajo, el pisón con la cremallera, el eje piñón, la palanca amarilla con su bocha y el tope del
// pisón.
// Lo nuevo: la transmisión. La palanca gira el eje piñón y el piñón baja el pisón por su cremallera.
//
// Marco U (de frente, B = U): el piso en y = 0; el pisón vertical en x = 0, z = 0; el frente a +z.
//   base     y 0..0.75 · pie del bastidor 0.75..1.25 · columna x -3.0..-2.0 · cabezal y 4.4..6.6
//   piñón    12 dientes, radio primitivo 0.45, eje a lo largo de z en (-0.9, 5.5)
//   pisón    x ±0.37 (cremallera en la cara de -x), abajo en y = 3.0 en reposo; baja hasta 1.1

import * as THREE from 'three';
import { roundRectPts, circlePts, frameMatrix } from '../../parts.js';
import { gearOutline } from '../../gear-geo.js';
import { gearSpec } from '../clock-gears.js';
import { METAL, UPRIGHT, metalRoot, metalPart, rimPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale, propMesh } from './metal.js';

const BT = UPRIGHT;
const BASE = { x0: -4.3, x1: 2.6, z: 1.5, y1: 0.75 };
const FOOT = { x0: -3.95, x1: 2.2, z: 1.35, y1: 1.25 };
const COL = { x0: -3.0, x1: -2.0, z: 0.6 };
const HEAD = { x0: -2.0, x1: 0.9, y0: 4.4, y1: 6.6, z: 0.9 };
const PIN = gearSpec(12, 0.075);
const PC = [-0.9, 5.5];
const RAM = { h: 0.37, y0: 3.0, y1: 7.8, rack: [4.6, 7.2], tip: -0.52 };
const CH = { x0: -0.55, x1: 0.39, z: 0.39 }; // canal del pisón (con lugar para la cremallera)
const POCKET = { x0: -1.6, y0: 4.85, y1: 6.15, z: 0.5 };
const JOUR = 0.53, HOLE = 0.56, JB = 0.33; // muñones del eje piñón y agujeros (el de atrás, chico: pasa junto a la cremallera)
const TRAVEL = 1.1;
const LEV = { z: [0.95, 1.25], len: 2.5, a0: 60 }; // palanca: ángulo en reposo (grados desde +x)
const BOLTS = [[-3.5, -0.9], [-3.5, 0.9], [1.7, -1.0], [1.7, 1.0]].map(([x, z], i) => ({ id: 'b' + i, x, z, pattern: 'hex' })); // bulones de cabeza hexagonal: 6 posiciones (los de la izquierda, afuera de la columna)
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const FY = frameMatrix([0, 0, 0], UP, X); // (u, v) = (x, -z)
const FZ = frameMatrix([0, 0, 0], Z, X); // (u, v) = (x, y)
const cl = (k) => Math.min(1, Math.max(0, k));
const sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };

// ----------------------------------------------------------------- base (raíz)
function base() {
  return metalRoot(BT, (b) => {
    box3(b, [BASE.x0, BASE.x1], [0, BASE.y1], [-BASE.z, BASE.z], METAL.yellow, {
      r: 0.25, bevel: 0.05,
      sockets: [
        { id: 'frame', face: '+y', at: [-0.5, BASE.y1, 0], pattern: 'key2', s: 1.0 },
        ...BOLTS.map((o) => ({ id: o.id, face: '+y', at: [o.x, BASE.y1, o.z], pattern: o.pattern, s: 0.3 })),
      ],
    });
  }, { name: 'Placa de base', sym: 0 });
}

// ----------------------------------------------------------------- bastidor en C
function frame() {
  return metalPart(BT, [-0.5, BASE.y1, 0], UP, X, 'key2', 1.0, METAL.blue, (b) => {
    const C = METAL.blue;
    // pie con los agujeros de los bulones
    b.holedPlateIn(roundRectPts(FOOT.x1 - FOOT.x0, 2 * FOOT.z, 0.25, (FOOT.x0 + FOOT.x1) / 2, 0), BOLTS.map((o) => circlePts(0.27, 20, o.x, -o.z)), BASE.y1 + 0.005, FOOT.y1, FY, C, 0.04);
    // columna
    box3(b, [COL.x0, COL.x1], [FOOT.y1 - 0.02, HEAD.y1], [-COL.z, COL.z], C, { r: 0.2, bevel: 0.06 });
    // cabezal: armado alrededor del canal del pisón y del alojamiento del piñón
    box3(b, [HEAD.x0 - 0.02, POCKET.x0], [HEAD.y0, HEAD.y1], [-HEAD.z, HEAD.z], C, { r: 0.1, bevel: 0.05 });
    box3(b, [CH.x1, HEAD.x1], [HEAD.y0, HEAD.y1], [-HEAD.z, HEAD.z], C, { r: 0.15, bevel: 0.05 });
    for (const s of [-1, 1]) {
      const z = s > 0 ? [POCKET.z, HEAD.z] : [-HEAD.z, -POCKET.z];
      b.holedPlateIn(roundRectPts(CH.x1 - POCKET.x0 + 0.02, HEAD.y1 - HEAD.y0, 0.05, (CH.x1 + POCKET.x0) / 2, (HEAD.y0 + HEAD.y1) / 2), [circlePts(s > 0 ? HOLE : JB + 0.03, 40, ...PC)], z[0], z[1], FZ, C, 0.03);
      // tiras entre el canal y las paredes
      box3(b, [-0.3, CH.x1], [HEAD.y0, HEAD.y1], s > 0 ? [CH.z, POCKET.z + 0.01] : [-POCKET.z - 0.01, -CH.z], C, { r: 0.02, bevel: 0.01 });
    }
    box3(b, [POCKET.x0, CH.x0], [POCKET.y1, HEAD.y1], [-POCKET.z - 0.01, POCKET.z + 0.01], C, { r: 0.05, bevel: 0.02 });
    box3(b, [POCKET.x0, CH.x0], [HEAD.y0, POCKET.y0], [-POCKET.z - 0.01, POCKET.z + 0.01], C, { r: 0.05, bevel: 0.02 });
    // cartela del cuello
    b.prism('z', [[COL.x1 - 0.05, HEAD.y0 + 0.05], [COL.x1 - 0.05, HEAD.y0 - 1.0], [COL.x1 + 1.0, HEAD.y0 + 0.05]], -0.6, 0.6, METAL.blueD, 0.04);
    b.virtualSocket('anvil', [0, FOOT.y1 + 0.2, 1.0], Z, UP, 'mono', roundRectPts(0.4, 2.0, 0.05));
    b.virtualSocket('ram', [0, HEAD.y1, 0], UP, X, 'mono', roundRectPts(2 * RAM.h, 2 * RAM.h, 0.05));
    seatSocket(b, 'shaft', [PC[0], PC[1], HEAD.z], Z, X, HOLE + 0.2);
  }, { name: 'Bastidor', sym: 0 });
}

function bolt(o) {
  return metalPart(BT, [o.x, BASE.y1, o.z], UP, X, o.pattern, 0.3, METAL.steel, (b) => {
    b.lathe('y', [[0, BASE.y1], [0.18, BASE.y1], [0.18, FOOT.y1 + 0.01], [0, FOOT.y1 + 0.01]], METAL.steel, { center: [o.x, 0, o.z], seg: 16 });
    b.lathe('y', [[0, FOOT.y1 + 0.01], [0.33, FOOT.y1 + 0.01], [0.33, FOOT.y1 + 0.15], [0.29, FOOT.y1 + 0.19], [0, FOOT.y1 + 0.19]], METAL.steel, { center: [o.x, 0, o.z], seg: 6 });
  }, { name: 'Bulón', sym: 60 });
}

const ANV = { y1: FOOT.y1 + 0.4, r: 1.0 };
function anvil() {
  return rimPart(BT, [0, FOOT.y1 + 0.2, 1.0], Z, UP, roundRectPts(0.4, 2.0, 0.05), METAL.steelD, (b) => {
    b.ringPrism('y', circlePts(ANV.r, 48), circlePts(0.3, 24), FOOT.y1 + 0.005, ANV.y1, METAL.steelD, 0.04);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; b.box([Math.cos(a) * 0.62, ANV.y1 + 0.005, -Math.sin(a) * 0.62], [0.42, 0.01, 0.1], METAL.iron, 0.004, [0, a, 0]); }
  }, { name: 'Plato de trabajo', sym: 0 });
}

// ----------------------------------------------------------------- pisón con cremallera
function ram() {
  return rimPart(BT, [0, HEAD.y1, 0], UP, X, roundRectPts(2 * RAM.h, 2 * RAM.h, 0.05), METAL.chrome, (b) => {
    box3(b, [-RAM.h, RAM.h], [RAM.y0, RAM.y1], [-RAM.h, RAM.h], METAL.chrome, { r: 0.05, bevel: 0.03 });
    // cremallera: dientes a la altura del piñón (paso = el del piñón)
    const p = (2 * Math.PI * PIN.pitchR) / PIN.teeth;
    for (let k = -4; k <= 7; k++) {
      const y = PC[1] + k * p;
      if (y < RAM.rack[0] || y > RAM.rack[1]) continue;
      const pts = [[-RAM.h + 0.01, y - 0.25 * p], [RAM.tip, y - 0.1 * p], [RAM.tip, y + 0.1 * p], [-RAM.h + 0.01, y + 0.25 * p]];
      b.prism('z', pts, -0.3, 0.3, METAL.steel, 0.01);
    }
    seatSocket(b, 'stop', [0, RAM.y1, 0], UP, X, 0.5);
  }, { name: 'Pisón con cremallera', sym: 0 });
}

function stop() {
  return seatPart(BT, [0, RAM.y1, 0], UP, X, 0.5, METAL.red, (b) => {
    b.lathe('y', [[0, RAM.y1 + 0.005], [0.5, RAM.y1 + 0.005], [0.5, RAM.y1 + 0.2], [0.44, RAM.y1 + 0.26], [0, RAM.y1 + 0.26]], METAL.red, { seg: 32 });
  }, { name: 'Tope del pisón', sym: 0 });
}

// ----------------------------------------------------------------- eje piñón, palanca y bocha
function shaft() {
  return seatPart(BT, [PC[0], PC[1], HEAD.z], Z, X, HOLE + 0.2, METAL.steel, (b) => {
    const a = Math.PI / 12; // hueco frente a la cremallera (en +x)
    const out = gearOutline(PIN.outline).map(([u, v]) => [PC[0] + u * Math.cos(a) - v * Math.sin(a), PC[1] + u * Math.sin(a) + v * Math.cos(a)]);
    b.prism('z', out, -0.36, 0.36, METAL.steel, 0.02);
    b.lathe('z', [[0, -HEAD.z - 0.12], [JB - 0.04, -HEAD.z - 0.12], [JB, -HEAD.z - 0.08], [JB, -0.355], [0, -0.355]], METAL.steel, { center: [PC[0], PC[1], 0], seg: 32 });
    b.lathe('z', [[0, 0.355], [JOUR, 0.355], [JOUR, HEAD.z + 0.005], [HOLE + 0.2, HEAD.z + 0.005], [HOLE + 0.2, HEAD.z + 0.05], [0.3, HEAD.z + 0.05], [0.3, LEV.z[1] + 0.1], [0, LEV.z[1] + 0.1]], METAL.steel, { center: [PC[0], PC[1], 0], seg: 32 });
    seatSocket(b, 'lever', [PC[0], PC[1], LEV.z[0]], Z, X, 0.45);
  }, { name: 'Eje piñón', sym: 0 });
}

const LA = (LEV.a0 * Math.PI) / 180;
const KN = [PC[0] + Math.cos(LA) * LEV.len, PC[1] + Math.sin(LA) * LEV.len];
function lever() {
  return seatPart(BT, [PC[0], PC[1], LEV.z[0]], Z, X, 0.45, METAL.yellow, (b) => {
    b.tube('z', 0.31, 0.45, LEV.z[0] + 0.005, LEV.z[1], METAL.yellow, { center: [PC[0], PC[1], 0], seg: 28, c: 0.03 });
    b.box([PC[0] + Math.cos(LA) * (0.35 + LEV.len) / 2, PC[1] + Math.sin(LA) * (0.35 + LEV.len) / 2, (LEV.z[0] + LEV.z[1]) / 2], [LEV.len - 0.35, 0.16, 0.16], METAL.yellow, 0.05, [0, 0, LA]);
    seatSocket(b, 'knob', [KN[0], KN[1], (LEV.z[0] + LEV.z[1]) / 2], [Math.cos(LA), Math.sin(LA), 0], Z, 0.25);
  }, { name: 'Palanca', sym: 0 });
}

function knob() {
  const P = [KN[0], KN[1], (LEV.z[0] + LEV.z[1]) / 2];
  return seatPart(BT, P, [Math.cos(LA), Math.sin(LA), 0], Z, 0.25, METAL.red, (b) => {
    const g = new THREE.SphereGeometry(0.3, 20, 14);
    g.translate(P[0] + Math.cos(LA) * 0.31, P[1] + Math.sin(LA) * 0.31, P[2]);
    b.add(g, METAL.red);
  }, { name: 'Bocha', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: el piñón baja el pisón
function pose(L, d) {
  const a = L.asm.A;
  if (!a) return;
  hingePose(a.parts.ram, a.root, [0, 0, 0], [0, -1, 0], 0, d);
  hingePose(a.parts.shaft, a.root, [PC[0], PC[1], 0], Z, -((d / PIN.pitchR) * 180) / Math.PI, 0);
}
function animate(L, deg) { pose(L, TRAVEL * swing(deg)); }

// final: un taco de acero con un buje de bronce apoyado arriba; el pisón lo encaja de un golpe
const WB = { h: 0.6, top: ANV.y1 + 0.7, hole: 0.3, bush: [0.17, 0.29], len: 0.6, out: 0.45 };
function act(L, tl, u) {
  const rec = L.asm.A;
  if (!L.props?.block) {
    const blk = L.prop('block', propMesh((b) => {
      const y0 = ANV.y1 + 0.005, y1 = WB.top;
      box3(b, [-0.65, 0.65], [y0, y1 - WB.len], [-0.65, 0.65], METAL.green, { r: 0.06, bevel: 0.03 });
      b.holedPlateIn(roundRectPts(1.3, 1.3, 0.06), [circlePts(WB.hole, 28)], y1 - WB.len - 0.01, y1, FY, METAL.green, 0.03);
    }));
    const bush = L.prop('bush', propMesh((b) => b.tube('y', WB.bush[0], WB.bush[1], WB.top - WB.len + 0.005, WB.top, METAL.brass, { seg: 28, c: 0.03 })));
    rec.root.add(blk); rec.root.add(bush);
  }
  const { block, bush } = L.props;
  const k = cl((u - 0.2) / 0.5);
  const drop = 4 * (1 - k * k);
  block.visible = bush.visible = u > 0.2;
  block.position.set(0, drop, 0);
  const DMAX = RAM.y0 - WB.top; // el pisón llega al ras del taco
  const d = DMAX * sm((u - 1.0) / 2.4);
  const s = d / TRAVEL;
  L.crank = (Math.acos(1 - 2 * s) * 180) / Math.PI;
  pose(L, d);
  const ramBottom = RAM.y0 - d;
  bush.position.set(0, drop + WB.out + Math.min(0, ramBottom - (WB.top + WB.out)), 0);
  if (u < 0.1) tl.down = tl.end = false;
  if (u > 0.7 && !tl.down) { tl.down = true; L.game.audio.clack?.(0, 0.7, true); }
  if (u > 3.4 && !tl.end) { tl.end = true; L.game.audio.seatThunk?.(1); L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.5); }
}

export const PRENSA_MECANICA = {
  id: 'metal-prensa-mecanica',
  workshop: 'metal',
  order: 6,
  name: 'Prensa mecánica',
  subtitle: 'La palanca gira el eje piñón y el piñón baja el pisón por su cremallera.',
  doneTitle: '¡PRENSA MECÁNICA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Prensa mecánica', root: base, zoom: 1.8,
      steps: [
        { id: 'frame', name: 'Bastidor', make: frame, host: { part: 'root', socket: 'frame' } },
        ...BOLTS.map((o) => ({ id: o.id, name: 'Bulón', make: () => bolt(o), host: { part: 'root', socket: o.id } })),
        { id: 'anvil', name: 'Plato de trabajo', make: anvil, host: { part: 'frame', socket: 'anvil' } },
        { id: 'ram', name: 'Pisón con cremallera', make: ram, host: { part: 'frame', socket: 'ram' } },
        { id: 'shaft', name: 'Eje piñón', make: shaft, host: { part: 'frame', socket: 'shaft' } },
        { id: 'lever', name: 'Palanca', make: lever, host: { part: 'shaft', socket: 'lever' } },
        { id: 'knob', name: 'Bocha', make: knob, host: { part: 'lever', socket: 'knob' } },
        { id: 'stop', name: 'Tope del pisón', make: stop, host: { part: 'ram', socket: 'stop' } },
      ],
    },
  ],
  animate,
  crankRate: 50,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 3.9 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 30 },
  shots: { center: [-0.6, 3.6, 0.3] },
  thumb: { yaw: 26, pitch: 12 },
};
