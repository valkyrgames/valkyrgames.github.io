// METALURGIA 8 — TALADRO MANUAL (de rueda)
//
// Un taladro de mano de rueda (el de batidor): el bastidor gris (dos largueros, los puentes, la nariz con su buje y
// los vástagos de los mangos) es la base; el piñón, el husillo, el mandril (cuerpo con sus tres
// mordazas y camisa), la mecha, la rueda roja dentada con su tornillo, la perilla de madera con el suyo y los
// dos mangos de madera con sus tuercas ciegas.
// Lo nuevo: la rueda tiene los dientes en la cara de abajo (corona) y mueve al piñón del husillo,
// que gira cuatro veces más rápido: el mandril y la mecha giran con él.
//
// Marco U (acostado, B = U): el husillo a lo largo de x en y = YS, z = 0; la mecha apunta a +x.
//   rueda      centro (0, YW, 0), radio 1.75, corona de 48 dientes en r 1.25..1.55 (cara de abajo)
//   piñón      12 dientes en x 1.25..1.55 · nariz x 2.0..2.6 · mandril 2.66..3.42 · mecha hasta x = 5

import * as THREE from 'three';
import { roundRectPts, circlePts, frameMatrix } from '../../parts.js';
import { gearOutline } from '../../gear-geo.js';
import { gearSpec } from '../clock-gears.js';
import { METAL, metalRoot, seatPart, seatSocket, box3, hingePose, machineFinale, propMesh } from './metal.js';

// Se dibuja en el marco U (acostado, la rueda mirando arriba) y se arma parado como un taladro de
// verdad: BT gira U 90° sobre x, así la rueda queda de frente (su eje hacia la cámara), el mango
// lateral apunta para arriba, el mango de palma a la izquierda y la mecha a la derecha.
const BT = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const toB = (p) => new THREE.Vector3(...p).applyMatrix4(BT).toArray();
const dirB = (d) => new THREE.Vector3(...d).transformDirection(BT).toArray();
const YW = 1.15, YS = YW - 0.54;
const RW = 1.75, RM = 1.4, NW = 48;
const PIN = gearSpec(12, (2 * 0.35) / 12);
const RATIO = RM / PIN.pitchR;
const PX = [1.25, 1.55];
const RAIL = { x0: -3.2, x1: 2.6, z0: 0.45, z1: 0.65, y0: YS - 0.2, y1: YS + 0.2 };
const NOSE = { x0: 2.0, x1: 2.6, bore: 0.14 };
const SP = { r: 0.12, x0: 1.1, col: [2.605, 2.66] };
const CHK = { hub: [2.665, 2.95], jaw: [2.97, 3.33], shell: [2.96, 3.42], r: 0.3 };
const BIT = { r: 0.09, x0: 3.0, x1: 5.0 };
const STUD = { r: 0.15, top: YW + 0.1 };
const KNOB = { x: 0, z: 1.3, h: 0.85, hole: 0.065 };
const TOPG = { x0: -4.45, x1: -3.22, stem: -4.5 };
const SIDE = { x: -2.0, z0: -0.67, z1: -1.95, stem: -2.0 };
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const cl = (k) => Math.min(1, Math.max(0, k));
const FY = frameMatrix([0, 0, 0], UP, X); // placa horizontal: (u, v) = (x, -z)

// ----------------------------------------------------------------- bastidor (raíz)
function frame() {
  return metalRoot(BT, (b) => {
    for (const s of [-1, 1]) box3(b, [RAIL.x0, RAIL.x1 - 0.3], [RAIL.y0, RAIL.y1], s > 0 ? [RAIL.z0, RAIL.z1] : [-RAIL.z1, -RAIL.z0], METAL.iron, { r: 0.08, bevel: 0.04 });
    box3(b, [RAIL.x0, RAIL.x0 + 0.6], [RAIL.y0, RAIL.y1], [-RAIL.z1, RAIL.z1], METAL.iron, { r: 0.12, bevel: 0.05 });
    box3(b, [-0.25, 0.25], [RAIL.y0, RAIL.y1], [-RAIL.z1, RAIL.z1], METAL.iron, { r: 0.1, bevel: 0.04 });
    // nariz con el buje del husillo
    b.ringPrism('x', roundRectPts(2 * RAIL.z1, RAIL.y1 - RAIL.y0 + 0.24, 0.2, 0, YS), circlePts(NOSE.bore, 24, 0, YS), NOSE.x0, NOSE.x1, METAL.iron, 0.05);
    // perno de la rueda (cubo fundido)
    b.lathe('y', [[0, RAIL.y1 - 0.02], [0.3, RAIL.y1 - 0.02], [0.3, RAIL.y1 + 0.06], [STUD.r, RAIL.y1 + 0.12], [STUD.r, STUD.top - 0.02], [STUD.r - 0.02, STUD.top], [0, STUD.top]], METAL.steelD, { center: [0, 0, 0], seg: 24 });
    // vástagos de los mangos
    b.lathe('x', [[0, TOPG.stem], [0.12, TOPG.stem], [0.12, RAIL.x0 + 0.01], [0, RAIL.x0 + 0.01]], METAL.steelD, { center: [0, YS, 0], seg: 18 });
    b.lathe('z', [[0, SIDE.stem], [0.12, SIDE.stem], [0.12, -RAIL.z1 + 0.01], [0, -RAIL.z1 + 0.01]], METAL.steelD, { center: [SIDE.x, YS, 0], seg: 18 });
    seatSocket(b, 'spindle', [NOSE.x1, YS, 0], X, UP, 0.32);
    seatSocket(b, 'wheel', [0, YW - 0.17, 0], UP, X, RW); // el aro, a la altura de la cara de abajo de la rueda
    seatSocket(b, 'topg', [TOPG.x1, YS, 0], [-1, 0, 0], UP, 0.4);
    seatSocket(b, 'sideg', [SIDE.x, YS, SIDE.z0], [0, 0, -1], UP, 0.36);
  }, { name: 'Bastidor', sym: 0 });
}

// ----------------------------------------------------------------- piñón, husillo y mandril
function pinion() {
  // entra por la punta de atrás del husillo (ya montado) y apoya contra su cara: no queda en el aire
  return seatPart(BT, [PX[0], YS, 0], [-1, 0, 0], UP, 0.42, METAL.steel, (b) => {
    const a = Math.PI / 12; // un hueco arriba (donde entra el diente de la corona)
    const out = gearOutline(PIN.outline).map(([u, v]) => [u * Math.cos(a) - v * Math.sin(a), YS + u * Math.sin(a) + v * Math.cos(a)]);
    b.ringPrism('x', out, circlePts(SP.r + 0.01, 20, 0, YS), PX[0], PX[1], METAL.steel, 0.02);
    b.tube('x', SP.r + 0.01, 0.2, PX[1] - 0.01, PX[1] + 0.2, METAL.steelD, { center: [0, YS, 0], seg: 20, c: 0.02 });
  }, { name: 'Piñón', sym: 0 });
}

function spindle() {
  return seatPart(BT, [NOSE.x1, YS, 0], X, UP, 0.32, METAL.steel, (b) => {
    b.lathe('x', [[0, SP.x0], [SP.r - 0.02, SP.x0], [SP.r, SP.x0 + 0.02], [SP.r, CHK.hub[1] - 0.02], [0, CHK.hub[1] - 0.02]], METAL.steel, { center: [0, YS, 0], seg: 18 });
    b.lathe('x', [[0, SP.col[0]], [0.32, SP.col[0]], [0.32, SP.col[1]], [0, SP.col[1]]], METAL.steel, { center: [0, YS, 0], seg: 24 });
    seatSocket(b, 'chuck', [SP.col[1], YS, 0], X, UP, CHK.r);
    seatSocket(b, 'pinion', [PX[0], YS, 0], [-1, 0, 0], UP, 0.42);
  }, { name: 'Husillo', sym: 0 });
}

function chuck() {
  return seatPart(BT, [SP.col[1], YS, 0], X, UP, CHK.r, METAL.chrome, (b) => {
    b.lathe('x', [[SP.r + 0.005, CHK.hub[0] + 0.005], [CHK.r, CHK.hub[0] + 0.005], [CHK.r, CHK.hub[1]], [SP.r + 0.005, CHK.hub[1]], [SP.r + 0.005, CHK.hub[0] + 0.005]], METAL.chrome, { center: [0, YS, 0], seg: 32 }); // redondo: no se ve girar al asentarse
    for (let k = 0; k < 3; k++) jawGeo(b, k); // las tres mordazas vienen montadas en el cuerpo
    seatSocket(b, 'shell', [CHK.shell[0], YS, 0], X, UP, 0.34); // el aro donde apoya la camisa (su cara de atrás)
  }, { name: 'Cuerpo del mandril', sym: 0 });
}

function jawGeo(b, k) {
  {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    // cuña: de r 0.1 a 0.22, ancho 0.1, a lo largo de x
    const ca = Math.cos(a), sa = Math.sin(a);
    const pts = [[0.105, -0.05], [0.22, -0.05], [0.22, 0.05], [0.105, 0.05]].map(([r, t]) => [-(ca * r - sa * t), YS + sa * r + ca * t]);
    b.prism('x', pts, CHK.jaw[0], CHK.jaw[1], METAL.steelD, 0.015);
  }
}

function shell() {
  return seatPart(BT, [CHK.shell[0], YS, 0], X, UP, 0.34, METAL.chrome, (b) => {
    const prof = [[0.26, CHK.shell[0]], [0.34, CHK.shell[0]], [0.34, 3.2], [0.3, 3.36], [0.2, CHK.shell[1]], [0.125, CHK.shell[1]], [0.125, 3.345], [0.26, 3.345], [0.26, CHK.shell[0]]];
    b.lathe('x', prof, METAL.chrome, { center: [0, YS, 0], seg: 32 });
    seatSocket(b, 'bit', [CHK.shell[1], YS, 0], X, UP, 0.2);
  }, { name: 'Camisa del mandril', sym: 0 });
}

function bit() {
  return seatPart(BT, [CHK.shell[1], YS, 0], X, UP, 0.2, METAL.steel, (b) => {
    const prof = [[0, BIT.x0], [BIT.r - 0.02, BIT.x0], [BIT.r, BIT.x0 + 0.02], [BIT.r, 3.6]];
    for (let x = 3.6; x < BIT.x1 - 0.3; x += 0.12) prof.push([BIT.r - 0.025, x + 0.05], [BIT.r, x + 0.1]);
    prof.push([BIT.r, BIT.x1 - 0.2], [0, BIT.x1]);
    b.lathe('x', prof, METAL.steel, { center: [0, YS, 0], seg: 16 });
  }, { name: 'Mecha', sym: 0 });
}

// ----------------------------------------------------------------- rueda y perilla
function wheel() {
  return seatPart(BT, [0, YW - 0.17, 0], UP, X, RW, METAL.red, (b) => {
    const holes = [circlePts(STUD.r + 0.02, 24, 0, 0), circlePts(KNOB.hole + 0.005, 16, KNOB.x, -KNOB.z)];
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; holes.push(circlePts(0.3, 20, Math.cos(a) * 0.78, Math.sin(a) * 0.78)); }
    b.holedPlateIn(circlePts(RW, 72), holes, YW - 0.1, YW + 0.1, FY, METAL.red, 0.04);
    b.tube('y', STUD.r + 0.01, 0.36, YW - 0.106, YW + 0.12, METAL.redD, { seg: 28, c: 0.02 });
    // corona: dientes en la cara de abajo
    const w = ((2 * Math.PI * RM) / NW) * 0.25;
    for (let k = 0; k < NW; k++) {
      const f = (k / NW) * Math.PI * 2;
      b.box([Math.cos(f) * RM, YW - 0.17, Math.sin(f) * RM], [0.3, 0.14, w], METAL.redD, 0.01, [0, -f, 0]);
    }
    seatSocket(b, 'screw', [0, YW + 0.12, 0], UP, X, 0.25);
    seatSocket(b, 'knob', [KNOB.x, YW + 0.1, KNOB.z], UP, X, 0.22);
  }, { name: 'Rueda dentada', sym: 0 });
}

function wheelScrew() {
  return seatPart(BT, [0, YW + 0.12, 0], UP, X, 0.25, METAL.chrome, (b) => {
    // cabeza de tornillo (cilíndrica, tapa plana) con ranura en cruz para el destornillador
    b.lathe('y', [[0, YW + 0.125], [0.25, YW + 0.125], [0.25, YW + 0.19], [0.22, YW + 0.22], [0, YW + 0.22]], METAL.chrome, { seg: 24 });
    for (const a of [0, Math.PI / 2]) b.box([0, YW + 0.205, 0], [0.36, 0.04, 0.06], METAL.iron, 0.005, [0, a, 0]);
  }, { name: 'Tornillo de la rueda', sym: 0 });
}

function knob() {
  return seatPart(BT, [KNOB.x, YW + 0.1, KNOB.z], UP, X, 0.22, METAL.wood, (b) => {
    const y0 = YW + 0.105;
    b.lathe('y', [[KNOB.hole + 0.01, y0], [0.17, y0], [0.22, y0 + 0.25], [0.2, y0 + 0.6], [0.14, y0 + KNOB.h], [KNOB.hole + 0.01, y0 + KNOB.h], [KNOB.hole + 0.01, y0]], METAL.wood, { center: [KNOB.x, 0, KNOB.z], seg: 20 });
    seatSocket(b, 'kscrew', [KNOB.x, y0 + KNOB.h, KNOB.z], UP, X, 0.16);
  }, { name: 'Perilla de madera', sym: 0 });
}

function knobScrew() {
  const y1 = YW + 0.105 + KNOB.h;
  return seatPart(BT, [KNOB.x, y1, KNOB.z], UP, X, 0.16, METAL.chrome, (b) => {
    b.lathe('y', [[0, YW - 0.09], [KNOB.hole - 0.01, YW - 0.09], [KNOB.hole - 0.01, y1 + 0.005], [0.16, y1 + 0.005], [0.16, y1 + 0.05], [0.14, y1 + 0.08], [0, y1 + 0.08]], METAL.chrome, { center: [KNOB.x, 0, KNOB.z], seg: 18 });
    b.box([KNOB.x, y1 + 0.07, KNOB.z], [0.24, 0.025, 0.045], METAL.iron, 0.004); // ranura del destornillador
  }, { name: 'Tornillo de la perilla', sym: 0 });
}

// ----------------------------------------------------------------- mangos
function topGrip() {
  return seatPart(BT, [TOPG.x1, YS, 0], [-1, 0, 0], UP, 0.4, METAL.wood, (b) => {
    const prof = [[0.13, TOPG.x0], [0.3, TOPG.x0], [0.4, TOPG.x0 + 0.25], [0.36, -3.9], [0.3, -3.5], [0.26, TOPG.x1 - 0.05], [0.2, TOPG.x1], [0.13, TOPG.x1], [0.13, TOPG.x0]];
    b.lathe('x', prof, METAL.wood, { center: [0, YS, 0], seg: 24 });
    seatSocket(b, 'nut', [TOPG.x0, YS, 0], [-1, 0, 0], UP, 0.2);
  }, { name: 'Mango de arriba', sym: 0 });
}

function sideGrip() {
  return seatPart(BT, [SIDE.x, YS, SIDE.z0], [0, 0, -1], UP, 0.36, METAL.wood, (b) => {
    b.lathe('z', [[0.13, SIDE.z1], [0.26, SIDE.z1], [0.32, SIDE.z1 + 0.2], [0.3, -1.3], [0.24, SIDE.z0 - 0.05], [0.18, SIDE.z0], [0.13, SIDE.z0], [0.13, SIDE.z1]], METAL.wood, { center: [SIDE.x, YS, 0], seg: 24 });
    seatSocket(b, 'nut', [SIDE.x, YS, SIDE.z1], [0, 0, -1], UP, 0.2);
  }, { name: 'Mango lateral', sym: 0 });
}

function acorn(P, n, axis, along) {
  // tuerca ciega sobre la punta del vástago; along: dirección hacia afuera (-1)
  return seatPart(BT, P, n, UP, 0.2, METAL.chrome, (b) => {
    const w0 = P[axis === 'x' ? 0 : 2];
    const prof = [[0, 0.17], [0.14, 0.15], [0.2, 0.09], [0.2, 0.005], [0.125, 0.005], [0.125, 0.11], [0, 0.11]].map(([r, d]) => [r, w0 + along * d]).sort((p, q) => p[1] - q[1]);
    b.lathe(axis, prof, METAL.chrome, { center: axis === 'x' ? [0, YS, 0] : [P[0], YS, 0], seg: 6 });
  }, { name: 'Tuerca ciega', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo
function animate(L, deg) {
  const a = L.asm.A;
  if (!a) return;
  hingePose(a.parts.wheel, a.root, toB([0, 0, 0]), dirB(UP), deg, 0);
  const s = -deg * RATIO;
  hingePose(a.parts.pinion, a.root, toB([0, YS, 0]), dirB(X), s, 0);
  hingePose(a.parts.spindle, a.root, toB([0, YS, 0]), dirB(X), s, 0);
}

// final: tres vueltas de manivela; la mecha entra en el taco de madera
const BLOCK = { x0: BIT.x1 + 0.05, len: 1.2, depth: 0.9, h: 0.6, z: 0.6, feed: 0.6 };
function act(L, tl, u) {
  const rec = L.asm.A;
  const k = cl((u - 0.5) / 3.2), e = k * k * (3 - 2 * k);
  const crank = 1080 * e;
  if (crank !== L.crank) {
    if (Math.floor(crank / 45) !== Math.floor(L.crank / 45)) L.game.audio.tick?.();
    L.crank = crank;
    animate(L, crank);
  }
  let m = L.props?.work;
  if (!m) {
    m = L.prop('work', propMesh((b) => {
      const y0 = YS - 0.4 + 0.005;
      b.ringPrism('x', roundRectPts(2 * BLOCK.z, YS + BLOCK.h - y0, 0.06, 0, (y0 + YS + BLOCK.h) / 2), circlePts(BIT.r + 0.03, 20, 0, YS), BLOCK.x0, BLOCK.x0 + BLOCK.depth, METAL.wood, 0.04);
      box3(b, [BLOCK.x0 + BLOCK.depth - 0.01, BLOCK.x0 + BLOCK.len], [y0, YS + BLOCK.h], [-BLOCK.z, BLOCK.z], METAL.wood, { r: 0.06, bevel: 0.04, axis: 'x' });
    }));
    const g = L.prop('workB', new THREE.Group()); // el taco, dibujado en U y llevado al marco del taladro
    g.matrixAutoUpdate = false; g.matrix.copy(BT); g.add(m);
    rec.root.add(g);
  }
  const d = cl((u - 0.15) / 0.4);
  m.visible = L.props.workB.visible = u > 0.15;
  m.position.set(-BLOCK.feed * e, 0, -3 * (1 - d * d)); // cae desde arriba (en U, arriba es -z)
  if (u < 0.1) tl.down = tl.end = false;
  if (u > 0.55 && !tl.down) { tl.down = true; L.game.audio.clack?.(0, 0.6, true); }
  if (u > 3.7 && !tl.end) { tl.end = true; L.game.audio.seatThunk?.(0.6); }
}

export const TALADRO = {
  id: 'metal-taladro',
  workshop: 'metal',
  order: 8,
  name: 'Taladro manual',
  subtitle: 'La rueda dentada mueve al piñón: el mandril y la mecha giran cuatro veces más rápido.',
  doneTitle: '¡TALADRO MANUAL TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Taladro manual', root: frame, zoom: 1.6,
      steps: [
        { id: 'spindle', name: 'Husillo', make: spindle, host: { part: 'root', socket: 'spindle' } },
        { id: 'pinion', name: 'Piñón', make: pinion, host: { part: 'spindle', socket: 'pinion' } },
        { id: 'chuck', name: 'Cuerpo del mandril', make: chuck, host: { part: 'spindle', socket: 'chuck' } },
        { id: 'shell', name: 'Camisa del mandril', make: shell, host: { part: 'chuck', socket: 'shell' } },
        { id: 'bit', name: 'Mecha', make: bit, host: { part: 'shell', socket: 'bit' } },
        { id: 'wheel', name: 'Rueda dentada', make: wheel, host: { part: 'root', socket: 'wheel' } },
        { id: 'screw', name: 'Tornillo de la rueda', make: wheelScrew, host: { part: 'wheel', socket: 'screw' } },
        { id: 'knob', name: 'Perilla de madera', make: knob, host: { part: 'wheel', socket: 'knob' } },
        { id: 'kscrew', name: 'Tornillo de la perilla', make: knobScrew, host: { part: 'knob', socket: 'kscrew' } },
        { id: 'topg', name: 'Mango de arriba', make: topGrip, host: { part: 'root', socket: 'topg' } },
        { id: 'topn', name: 'Tuerca ciega', make: () => acorn([TOPG.x0, YS, 0], [-1, 0, 0], 'x', -1), host: { part: 'topg', socket: 'nut' } },
        { id: 'sideg', name: 'Mango lateral', make: sideGrip, host: { part: 'root', socket: 'sideg' } },
        { id: 'siden', name: 'Tuerca ciega', make: () => acorn([SIDE.x, YS, SIDE.z1], [0, 0, -1], 'z', -1), host: { part: 'sideg', socket: 'nut' } },
      ],
    },
  ],
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.0 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 45 },
  shots: { center: [0.6, 0, 0.6] },
  thumb: { yaw: 18, pitch: 12 },
};
