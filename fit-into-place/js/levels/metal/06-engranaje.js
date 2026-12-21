// METALURGIA 6 — ENGRANAJE CON MANIVELA
//
// Un tren de dos ruedas sobre un bastidor verde (base y montante fundidos juntos): las dos escuadras (adelante, en las puntas)
// atornilladas, dos bujes de bronce, dos ejes, la rueda grande gris (24 dientes), el piñón amarillo
// (12), sus collares, el brazo de la manivela y el mango de madera.
// Lo nuevo: la manivela gira la rueda grande y esta mueve al piñón al doble de vueltas, al revés.
//
// Marco U (de frente, B = U): el piso en y = 0; los ejes a lo largo de z; el frente mira a +z.
//   base       y 0..0.6 · montante x ±3, y 0.6..5, z -0.5..0 (cara de adelante en z = 0)
//   ruedas     centros en (-0.9, 2.9) y (1.62, 2.9), módulo 0.14 (distancia entre centros 2.52)
//   ejes       bujes z 0..0.45 · hombro 0.46..0.56 · rueda 0.6..0.85 · collar 0.87..1.0 · brazo 1.03..1.2

import * as THREE from 'three';
import { roundRectPts, circlePts, frameMatrix } from '../../parts.js';
import { gearOutline } from '../../gear-geo.js';
import { gearSpec } from '../clock-gears.js';
import { METAL, UPRIGHT, metalRoot, metalPart, seatPart, seatSocket, box3, hingePose, machineFinale, filletPts } from './metal.js';

const BT = UPRIGHT;
const M = 0.14;
const G1 = gearSpec(24, M), G2 = gearSpec(12, M);
const C1 = [-0.9, 2.9], C2 = [-0.9 + G1.pitchR + G2.pitchR, 2.9];
const RATIO = G1.teeth / G2.teeth;
const BASE = { x: 3.2, z0: -1.4, z1: 1.4, y1: 0.6 };
const UPR = { x: 3.0, y1: 5.0, z0: -0.5, z1: 0 };
const BUSH = { flange: 0.5, r: 0.32, bore: 0.17, z1: 0.45 };
const SH = { r: 0.15, sh0: 0.46, sh1: 0.56, shR: 0.3 };
const GZ = [0.6, 0.85], COL = [0.87, 1.0], ARM = [1.03, 1.2];
const CRANK = 1.3; // radio de la manivela
const GUS = { x: 2.75, t: 0.125, z0: 0.02, z1: 1.2, fy: 0.1, top: 1.75 }; // escuadras adelante, en las puntas: a la vista
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const FY = frameMatrix([0, 0, 0], UP, X); // placa horizontal: (u, v) = (x, -z)
const FZ = frameMatrix([0, 0, 0], Z, X); // placa vertical: (u, v) = (x, y)
const GP = { z: 0.55, bx: 0.6, bz: 0.75 }; // enchufe de la escuadra y bulón (corrido hacia adentro)

// ----------------------------------------------------------------- base y montante
function base() {
  return metalRoot(BT, (b) => {
    box3(b, [-BASE.x, BASE.x], [0, BASE.y1], [BASE.z0, BASE.z1], METAL.green, {
      r: 0.3, bevel: 0.06,
      sockets: [
        ...[-1, 1].flatMap((s) => [
          { id: 'gus' + (s > 0 ? 'R' : 'L'), face: '+y', at: [s * GUS.x, BASE.y1, GP.z], pattern: 'key3', s: 0.3 },
          { id: 'bolt' + (s > 0 ? 'R' : 'L'), face: '+y', at: [s * (GUS.x - GP.bx), BASE.y1, GP.bz], pattern: 'hex', s: 0.3 }, // bulón de cabeza hexagonal
        ]),
      ],
    });
    // montante (fundido con la base)
    const out = filletPts([[-UPR.x, BASE.y1 - 0.05], [UPR.x, BASE.y1 - 0.05], [UPR.x, UPR.y1 - 0.9], [UPR.x - 0.9, UPR.y1], [-UPR.x + 0.9, UPR.y1], [-UPR.x, UPR.y1 - 0.9]], 0.25);
    b.slab('z', out, UPR.z0, UPR.z1, METAL.green, {
      bevel: 0.06,
      sockets: [
        { id: 'bush1', at: [C1[0], C1[1], 0], face: 'top', ref: [1, 0, 0], pattern: 'tri', s: 0.4 },
        { id: 'bush2', at: [C2[0], C2[1], 0], face: 'top', ref: [1, 0, 0], pattern: 'tri', s: 0.4 },
      ],
    });
  }, { name: 'Bastidor', sym: 0 });
}

function gusset(s) {
  const id = s > 0 ? 'R' : 'L';
  const x = s * GUS.x;
  return metalPart(BT, [x, BASE.y1, GP.z], UP, X, 'key3', 0.3, METAL.greenD, (b) => {
    // ala de abajo, con el agujero del bulón
    b.holedPlateIn(roundRectPts(1.3, GUS.z1 - GUS.z0, 0.12, x - s * 0.33, -(GUS.z0 + GUS.z1) / 2), [circlePts(0.27, 24, x - s * GP.bx, -GP.bz)], BASE.y1, BASE.y1 + GUS.fy, FY, METAL.greenD, 0.025);
    // alma triangular contra el montante
    b.prism('x', filletPts([[-GUS.z0, BASE.y1 + GUS.fy - 0.01], [-GUS.z0, GUS.top], [-GUS.z1 + 0.05, BASE.y1 + GUS.fy - 0.01]], 0.08), x - GUS.t, x + GUS.t, METAL.greenD, 0.03);
  }, { name: 'Escuadra', sym: 0 });
}

function gusBolt(s) {
  const x = s * (GUS.x - GP.bx);
  return metalPart(BT, [x, BASE.y1, GP.bz], UP, X, 'hex', 0.3, METAL.steel, (b) => {
    b.lathe('y', [[0, BASE.y1], [0.18, BASE.y1], [0.18, BASE.y1 + GUS.fy + 0.01], [0, BASE.y1 + GUS.fy + 0.01]], METAL.steel, { center: [x, 0, GP.bz], seg: 20 });
    b.lathe('y', [[0, BASE.y1 + GUS.fy + 0.01], [0.32, BASE.y1 + GUS.fy + 0.01], [0.32, BASE.y1 + GUS.fy + 0.13], [0.28, BASE.y1 + GUS.fy + 0.16], [0, BASE.y1 + GUS.fy + 0.16]], METAL.steel, { center: [x, 0, GP.bz], seg: 6 });
  }, { name: 'Bulón', sym: 60 });
}

// ----------------------------------------------------------------- bujes y ejes
function bushing(C, i) {
  return metalPart(BT, [C[0], C[1], 0], Z, X, 'tri', 0.4, METAL.brass, (b) => {
    b.lathe('z', [[BUSH.bore, 0.005], [BUSH.flange, 0.005], [BUSH.flange, 0.1], [BUSH.r, 0.12], [BUSH.r, BUSH.z1 - 0.03], [BUSH.r - 0.03, BUSH.z1], [BUSH.bore, BUSH.z1], [BUSH.bore, 0.005]], METAL.brass, { center: [C[0], C[1], 0], seg: 36 });
    seatSocket(b, 'shaft' + i, [C[0], C[1], BUSH.z1], Z, X, SH.shR);
  }, { name: 'Buje de bronce', sym: 120 }); // redondo: entra en cualquiera de las 3 posiciones del trébol
}

function shaft(C, i, len) {
  return seatPart(BT, [C[0], C[1], BUSH.z1], Z, X, SH.shR, METAL.steel, (b) => {
    b.lathe('z', [[0, 0.07], [SH.r - 0.03, 0.07], [SH.r, 0.1], [SH.r, SH.sh0], [SH.shR, SH.sh0], [SH.shR, SH.sh1], [SH.r, SH.sh1], [SH.r, len - 0.03], [SH.r - 0.03, len], [0, len]], METAL.steel, { center: [C[0], C[1], 0], seg: 24 });
    seatSocket(b, 'gear' + i, [C[0], C[1], GZ[0]], Z, X, i === 1 ? G1.pitchR : G2.pitchR);
    seatSocket(b, 'col' + i, [C[0], C[1], COL[0]], Z, X, 0.3);
    if (i === 1) seatSocket(b, 'arm', [C[0], C[1], ARM[0]], Z, X, 0.34);
  }, { name: 'Eje', sym: 0 });
}

// ----------------------------------------------------------------- ruedas
function gear(C, spec, i, phase, color, holes) {
  return seatPart(BT, [C[0], C[1], GZ[0]], Z, X, spec.pitchR, color, (b) => {
    const a = (phase * Math.PI) / 180;
    const out = gearOutline(spec.outline).map(([x, y]) => [C[0] + x * Math.cos(a) - y * Math.sin(a), C[1] + x * Math.sin(a) + y * Math.cos(a)]);
    const hs = [circlePts(SH.r + 0.025, 24, C[0], C[1])]; // un poco más que el cubo: si no, las paredes coinciden y titilan
    for (let k = 0; k < holes; k++) { const t = a + (k / holes) * Math.PI * 2 + Math.PI / holes; hs.push(circlePts(spec.pitchR * 0.26, 24, C[0] + Math.cos(t) * spec.pitchR * 0.55, C[1] + Math.sin(t) * spec.pitchR * 0.55)); }
    b.holedPlateIn(out, hs, GZ[0] + 0.005, GZ[1], FZ, color, 0.03);
    // cubo
    b.tube('z', SH.r + 0.015, 0.36, GZ[0] - 0.001, GZ[1] + 0.01, i === 1 ? METAL.steelD : METAL.yellowD, { center: [C[0], C[1], 0], seg: 28, c: 0.02 });
  }, { name: i === 1 ? 'Rueda grande' : 'Piñón', sym: 0 });
}

function collar(C, i) {
  return seatPart(BT, [C[0], C[1], COL[0]], Z, X, 0.3, METAL.chrome, (b) => {
    b.tube('z', SH.r + 0.015, 0.3, COL[0] + 0.005, COL[1], METAL.chrome, { center: [C[0], C[1], 0], seg: 28, c: 0.03 });
    // prisionero
    // prisionero: se aprieta de costado contra el eje (por eso el destornillador va ahí y no al frente)
    b.lathe('y', [[0, C[1] + 0.28], [0.06, C[1] + 0.28], [0.06, C[1] + 0.35], [0, C[1] + 0.35]], METAL.iron, { center: [C[0], 0, (COL[0] + COL[1]) / 2], seg: 16 });
    b.box([C[0], C[1] + 0.345, (COL[0] + COL[1]) / 2], [0.13, 0.02, 0.025], METAL.rubber, 0.003);
  }, { name: 'Collar', sym: 0 });
}

// ----------------------------------------------------------------- manivela
function crankArm() {
  const [cx, cy] = C1;
  return seatPart(BT, [cx, cy, ARM[0]], Z, X, 0.34, METAL.red, (b) => {
    const st = [];
    for (let k = 0; k <= 14; k++) { const t = Math.PI + (Math.PI * k) / 14; st.push([cx + Math.cos(t) * 0.34, cy + Math.sin(t) * 0.34]); }
    for (let k = 0; k <= 14; k++) { const t = (Math.PI * k) / 14; st.push([cx + Math.cos(t) * 0.24, cy + CRANK + Math.sin(t) * 0.24]); }
    b.holedPlateIn(st, [circlePts(SH.r + 0.015, 24, cx, cy)], ARM[0] + 0.005, ARM[1], FZ, METAL.red, 0.03);
    seatSocket(b, 'handle', [cx, cy + CRANK, ARM[1]], Z, X, 0.3);
  }, { name: 'Brazo de la manivela', sym: 0 });
}

function handle() {
  const [cx, cy] = [C1[0], C1[1] + CRANK];
  return seatPart(BT, [cx, cy, ARM[1]], Z, X, 0.3, METAL.wood, (b) => {
    b.lathe('z', [[0, ARM[1] + 0.005], [0.3, ARM[1] + 0.005], [0.3, ARM[1] + 0.07], [0.09, ARM[1] + 0.08], [0.09, ARM[1] + 0.16], [0, ARM[1] + 0.16]], METAL.steel, { center: [cx, cy, 0], seg: 20 });
    b.lathe('z', [[0, ARM[1] + 0.16], [0.16, ARM[1] + 0.17], [0.2, ARM[1] + 0.45], [0.18, ARM[1] + 0.8], [0.12, ARM[1] + 0.9], [0, ARM[1] + 0.92]], METAL.wood, { center: [cx, cy, 0], seg: 20 });
  }, { name: 'Mango de madera', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo
function animate(L, deg) {
  const a = L.asm.A;
  if (!a) return;
  hingePose(a.parts.shaft1, a.root, [C1[0], C1[1], 0], Z, -deg, 0);
  hingePose(a.parts.shaft2, a.root, [C2[0], C2[1], 0], Z, deg * RATIO, 0);
}

// final: dos vueltas de manivela, el piñón da cuatro; un clic por diente del piñón que pasa
function act(L, tl, u) {
  const k = Math.min(1, Math.max(0, (u - 0.3) / 3.4));
  const e = k * k * (3 - 2 * k);
  const crank = 720 * e;
  if (crank !== L.crank) {
    const tooth = (c) => Math.floor((c * RATIO) / (360 / G2.teeth) / 2);
    if (tooth(crank) !== tooth(L.crank)) L.game.audio.tick?.();
    L.crank = crank;
    animate(L, crank);
  }
  if (u < 0.2) tl.end = false;
  if (u > 3.7 && !tl.end) { tl.end = true; L.game.audio.seatThunk?.(0.6); }
}

export const ENGRANAJE = {
  id: 'metal-engranaje',
  workshop: 'metal',
  order: 9,
  name: 'Engranaje con manivela',
  subtitle: 'La manivela gira la rueda grande; el piñón da el doble de vueltas, al revés.',
  doneTitle: '¡ENGRANAJE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Engranaje con manivela', root: base, zoom: 1.5,
      steps: [
        { id: 'gusL', name: 'Escuadra', make: () => gusset(-1), host: { part: 'root', socket: 'gusL' } },
        { id: 'boltL', name: 'Bulón', make: () => gusBolt(-1), host: { part: 'root', socket: 'boltL' } },
        { id: 'gusR', name: 'Escuadra', make: () => gusset(1), host: { part: 'root', socket: 'gusR' } },
        { id: 'boltR', name: 'Bulón', make: () => gusBolt(1), host: { part: 'root', socket: 'boltR' } },
        { id: 'bush1', name: 'Buje de bronce', make: () => bushing(C1, 1), host: { part: 'root', socket: 'bush1' } },
        { id: 'bush2', name: 'Buje de bronce', make: () => bushing(C2, 2), host: { part: 'root', socket: 'bush2' } },
        { id: 'shaft1', name: 'Eje', make: () => shaft(C1, 1, ARM[1] + 0.06), host: { part: 'bush1', socket: 'shaft1' } },
        { id: 'shaft2', name: 'Eje', make: () => shaft(C2, 2, COL[1] + 0.06), host: { part: 'bush2', socket: 'shaft2' } },
        { id: 'gear1', name: 'Rueda grande', make: () => gear(C1, G1, 1, 0, METAL.steel, 6), host: { part: 'shaft1', socket: 'gear1' } },
        { id: 'gear2', name: 'Piñón', make: () => gear(C2, G2, 2, G2.phaseFor(), METAL.yellow, 0), host: { part: 'shaft2', socket: 'gear2' } },
        { id: 'col1', name: 'Collar', make: () => collar(C1, 1), host: { part: 'shaft1', socket: 'col1' } },
        { id: 'col2', name: 'Collar', make: () => collar(C2, 2), host: { part: 'shaft2', socket: 'col2' } },
        { id: 'arm', name: 'Brazo de la manivela', make: crankArm, host: { part: 'shaft1', socket: 'arm' } },
        { id: 'handle', name: 'Mango de madera', make: handle, host: { part: 'arm', socket: 'handle' } },
      ],
    },
  ],
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.0 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 15 },
  shots: { center: [0, 2.7, 0.3] },
  thumb: { yaw: 18, pitch: 10 },
};
