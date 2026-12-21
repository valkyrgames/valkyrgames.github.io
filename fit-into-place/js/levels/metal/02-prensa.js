// METALURGIA 2 — PRENSA EN C
//
// Una prensa de fundición roja, parada sobre su brazo de abajo: el yunque de acero encastrado en el
// brazo de abajo, el buje roscado de bronce metido en el brazo de arriba, el husillo que se enrosca en
// el buje, la palanca en T con sus dos topes y la zapata que se engancha de costado en la bocha.
// Lo nuevo: el tornillo avanza hacia la superficie de presión, y la zapata no gira con él (la bocha
// gira adentro de la copa: así no raya la pieza).
//
// Marco U (se arma derecha, B = U): el piso en y = 0; la boca de la C mira a +x.
//   marco      lomo x -3.2..-1.9, brazos y 0..1.3 y 5.9..7.1, espesor z ±0.55; buje en x = 0.7
//   yunque     y 1.3..1.85 · buje de bronce adentro del brazo (5.8..7.2) con su pestaña 7.2..7.42
//   husillo    eje x = 0.7, bocha en y 3.32, cabeza y 8.6..9.5 con la palanca en y = 9.05 (a lo largo de z)
// En reposo la zapata queda a 0.9 del yunque (el bloque que aprieta en el final); el husillo solo sube.

import { roundRectPts, circlePts } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, metalPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale, squeezeAct } from './metal.js';

const BT = UPRIGHT;
const XS = 0.7; // eje del husillo
const FR = { x0: -3.2, xs: -1.9, x1: 1.9, t: 0.55, bot: 1.3, top0: 5.9, top1: 7.1 };
const BOSS = { r: 0.8, bore: 0.52, y0: 5.8, y1: 7.2 };
// buje roscado de bronce: el tubo entra en el brazo y la pestaña queda apoyada arriba
const BUSH = { r: 0.5, bore: 0.36, fr: 0.72, y0: 5.85, y1: 7.42 };
const ANV = { x0: -0.5, x1: 1.9, z: 0.75, y1: 1.85 };
const SCR = { r: 0.3, ball: 3.32, head: [8.6, 9.5], hy: 9.05 };
const PAD = { y0: 2.75, y1: 3.3, r: 0.7 };
const HAND = { r: 0.2, half: 2.0, cap: 0.3 };
const OPEN = 1.6, PITCH = 0.3;
const UP = [0, 1, 0], DOWN = [0, -1, 0], X = [1, 0, 0], Z = [0, 0, 1];

// ----------------------------------------------------------------- marco en C (raíz)
function frame() {
  return metalRoot(BT, (b) => {
    const t = FR.t;
    box3(b, [FR.x0, FR.xs], [0, FR.top1], [-t, t], METAL.red, { r: 0.55, bevel: 0.08 });
    box3(b, [FR.xs - 0.3, 0.05], [FR.top0, FR.top1], [-t, t], METAL.red, { r: 0.4, bevel: 0.08 });
    box3(b, [FR.xs - 0.3, FR.x1], [0, FR.bot], [-t, t], METAL.red, {
      r: 0.4, bevel: 0.08,
      sockets: [{ id: 'anvil', face: '+y', at: [XS, FR.bot, 0], pattern: 'key2', s: 0.45 }],
    });
    // cartelas en las esquinas de adentro
    b.prism('z', [[FR.xs - 0.05, FR.bot - 0.05], [FR.xs + 0.75, FR.bot - 0.05], [FR.xs - 0.05, FR.bot + 0.75]], -t + 0.08, t - 0.08, METAL.redD, 0.04);
    b.prism('z', [[FR.xs - 0.05, FR.top0 + 0.05], [FR.xs - 0.05, FR.top0 - 0.75], [FR.xs + 0.75, FR.top0 + 0.05]], -t + 0.08, t - 0.08, METAL.redD, 0.04);
    // nervio a lo largo de la C (fundición), apenas más oscuro, de los dos lados
    for (const s of [-1, 1]) {
      const z0 = s * t, z1 = s * (t + 0.08);
      box3(b, [FR.x0 + 0.35, FR.xs - 0.35], [0.5, FR.top1 - 0.5], [Math.min(z0, z1), Math.max(z0, z1)], METAL.redD, { r: 0.18, bevel: 0.03, axis: 'z' });
    }
    // buje roscado del brazo de arriba
    b.tube('y', BOSS.bore, BOSS.r, BOSS.y0, BOSS.y1, METAL.red, { center: [XS, 0, 0], seg: 40 });
    seatSocket(b, 'bush', [XS, BOSS.y1, 0], UP, X, BUSH.fr);
  }, { name: 'Marco en C', sym: 0 });
}

function anvil() {
  return metalPart(BT, [XS, FR.bot, 0], UP, X, 'key2', 0.45, METAL.steelD, (b) => {
    box3(b, [ANV.x0, ANV.x1], [FR.bot, ANV.y1], [-ANV.z, ANV.z], METAL.steelD, {
      r: 0.15, bevel: 0.05,
    });
    // estrías de agarre en la cara de presión
    for (let x = ANV.x0 + 0.35; x < ANV.x1 - 0.2; x += 0.3) box3(b, [x, x + 0.08], [ANV.y1 - 0.01, ANV.y1 + 0.03], [-ANV.z + 0.15, ANV.z - 0.15], METAL.iron, { r: 0.02, bevel: 0.01 });
  }, { name: 'Yunque', sym: 0 });
}

function bush() {
  return seatPart(BT, [XS, BOSS.y1, 0], UP, X, BUSH.fr, METAL.brass, (b) => {
    b.tube('y', BUSH.bore, BUSH.r, BUSH.y0, BOSS.y1, METAL.brass, { center: [XS, 0, 0], seg: 40 });
    b.tube('y', BUSH.bore, BUSH.fr, BOSS.y1, BUSH.y1, METAL.brass, { center: [XS, 0, 0], seg: 40, c: 0.04 });
    seatSocket(b, 'screw', [XS, BUSH.y1, 0], UP, X, 0.5);
  }, { name: 'Buje roscado', sym: 0 });
}

// ----------------------------------------------------------------- husillo, palanca y zapata
function screw() {
  return seatPart(BT, [XS, BUSH.y1, 0], UP, X, 0.5, METAL.chrome, (b) => {
    const prof = [[0, SCR.ball + 0.2], [0.22, SCR.ball + 0.3], [0.22, SCR.ball + 0.5], [SCR.r, SCR.ball + 0.6]];
    for (let y = SCR.ball + 0.7; y < SCR.head[0] - 0.2; y += PITCH) prof.push([0.34, y + PITCH * 0.3], [SCR.r, y + PITCH * 0.6]);
    prof.push([SCR.r, SCR.head[0] + 0.05], [0, SCR.head[0] + 0.05]);
    b.lathe('y', prof, METAL.steel, { center: [XS, 0, 0], seg: 28 });
    // bocha de abajo (gira adentro de la copa de la zapata)
    b.lathe('y', [[0, SCR.ball - 0.36], [0.2, SCR.ball - 0.31], [0.33, SCR.ball - 0.15], [0.36, SCR.ball], [0.31, SCR.ball + 0.18], [0.22, SCR.ball + 0.3], [0, SCR.ball + 0.32]], METAL.chrome, { center: [XS, 0, 0], seg: 24 });
    // cabeza con el agujero de la palanca
    b.ringPrism('z', roundRectPts(1.1, SCR.head[1] - SCR.head[0], 0.3, XS, (SCR.head[0] + SCR.head[1]) / 2), circlePts(HAND.r + 0.03, 24, XS, SCR.hy), -0.5, 0.5, METAL.chrome);
    seatSocket(b, 'handle', [XS, SCR.hy, -0.5], [0, 0, -1], UP, HAND.cap);
    seatSocket(b, 'pad', [XS, SCR.ball, 0], X, UP, PAD.r);
  }, { name: 'Husillo', sym: 0 });
}

function handle() {
  return seatPart(BT, [XS, SCR.hy, -0.5], [0, 0, -1], UP, HAND.cap, METAL.chrome, (b) => {
    b.lathe('z', [[0, -HAND.half], [HAND.r, -HAND.half], [HAND.r, HAND.half], [0, HAND.half]], METAL.chrome, { center: [XS, SCR.hy, 0], seg: 20 });
    seatSocket(b, 'capA', [XS, SCR.hy, -HAND.half], [0, 0, -1], UP, HAND.cap);
    seatSocket(b, 'capB', [XS, SCR.hy, HAND.half], Z, UP, HAND.cap);
  }, { name: 'Palanca', sym: 0 });
}

function cap(sz) {
  const z0 = sz * HAND.half;
  return seatPart(BT, [XS, SCR.hy, z0], [0, 0, sz], UP, HAND.cap, METAL.red, (b) => {
    const prof = [[0, 0.015], [0.26, 0.025], [HAND.cap, 0.13], [HAND.cap, 0.39], [0.22, 0.49], [0, 0.51]].map(([r, w]) => [r, z0 + sz * w]).sort((p, q) => p[1] - q[1]);
    b.lathe('z', prof, METAL.red, { center: [XS, SCR.hy, 0], seg: 24 });
  }, { name: 'Tope de la palanca', sym: 0 });
}

function pad() {
  // la copa tiene una ranura hacia +x: entra de costado y abraza la bocha del husillo
  return seatPart(BT, [XS, SCR.ball, 0], X, UP, PAD.r, METAL.steelD, (b) => {
    b.lathe('y', [[0, PAD.y0], [PAD.r - 0.05, PAD.y0], [PAD.r, PAD.y0 + 0.05], [PAD.r, PAD.y0 + 0.18], [0, PAD.y0 + 0.18]], METAL.steelD, { center: [XS, 0, 0], seg: 36 });
    const ring = [];
    const gap = 1.1; // medio ángulo de la ranura (rad): la ranura mira a -x, que es por donde entra la bocha
    for (let i = 0; i <= 24; i++) { const a = gap + ((Math.PI * 2 - 2 * gap) * i) / 24; ring.push([XS - Math.cos(a) * PAD.r, Math.sin(a) * PAD.r]); }
    for (let i = 24; i >= 0; i--) { const a = gap + ((Math.PI * 2 - 2 * gap) * i) / 24; ring.push([XS - Math.cos(a) * 0.43, Math.sin(a) * 0.43]); }
    b.prism('y', ring, PAD.y0 + 0.18, PAD.y1, METAL.steelD, 0.03);
  }, { name: 'Zapata', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: el husillo sube girando
function animate(L, deg) {
  const a = L.asm.A;
  if (!a) return;
  const open = OPEN * swing(deg);
  const turn = (open / PITCH) * 360;
  hingePose(a.parts.screw, a.root, [XS, 0, 0], UP, turn, open);
  // la zapata no gira con el husillo
  hingePose(a.parts.pad, a.root, [XS, 0, 0], UP, -turn, 0);
}

const BLOCK = { x0: 0.25, x1: 1.15, z: 0.45 };
const act = squeezeAct({
  turns: (c) => (OPEN * swing(c)) / PITCH,
  prop: (b) => {
    box3(b, [BLOCK.x0, BLOCK.x1], [ANV.y1 + 0.005, PAD.y0 - 0.005], [-BLOCK.z, BLOCK.z], METAL.yellow, { r: 0.08, bevel: 0.04 });
  },
  dropDir: [4.5, 4, 0],
});

export const PRENSA = {
  id: 'metal-prensa-c',
  workshop: 'metal',
  order: 2,
  name: 'Prensa en C',
  subtitle: 'El husillo avanza hasta la superficie de presión; la zapata no gira.',
  doneTitle: '¡PRENSA EN C TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Prensa en C', root: frame, zoom: 1.5,
      steps: [
        { id: 'anvil', name: 'Yunque', make: anvil, host: { part: 'root', socket: 'anvil' } },
        { id: 'bush', name: 'Buje roscado', make: bush, host: { part: 'root', socket: 'bush' } },
        { id: 'screw', name: 'Husillo', make: screw, host: { part: 'bush', socket: 'screw' } },
        { id: 'handle', name: 'Palanca', make: handle, host: { part: 'screw', socket: 'handle' } },
        { id: 'capA', name: 'Tope de la palanca', make: () => cap(-1), host: { part: 'handle', socket: 'capA' } },
        { id: 'capB', name: 'Tope de la palanca', make: () => cap(1), host: { part: 'handle', socket: 'capB' } },
        { id: 'pad', name: 'Zapata', make: pad, host: { part: 'screw', socket: 'pad' } },
      ],
    },
  ],
  animate,
  crankRate: 60,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.4 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [-0.5, 4.5, 0] },
  thumb: { yaw: 28, pitch: 14 },
};
