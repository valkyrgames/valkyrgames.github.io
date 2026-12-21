// METALURGIA 7 — POLEA DOBLE
//
// Un motón de dos roldanas lado a lado: la quijada de atrás (amarilla) es la base; dos separadores y el
// travesaño del gancho, las dos roldanas de acero con sus bujes de bronce, la quijada de adelante,
// los dos ejes (se enroscan en la quijada de atrás), las tuercas de los separadores y el gancho que se enrosca arriba.
// Lo nuevo: cada roldana gira libre sobre su eje. En el final el motón cuelga de una viga y, con una
// roldana móvil abajo, arma un aparejo de 3 ramales: tirando 3 de soga el cajón sube 1.
//
// Marco U (de frente, B = U): el piso en y = 0.05 (borde de las quijadas); ejes a lo largo de z.
//   quijadas   z -0.6..-0.4 (atrás) y 0.4..0.6 (adelante), x ±2.25, y 0.05..3.6
//   roldanas   centros (-1.1, 1.6) y (1.1, 1.6); soga en r = 0.81, garganta en r = 0.7, pestañas r = 0.97
//   separadores en (±1.75, 3.0) · travesaño y 2.95..3.25 (el gancho entra desde arriba)

import * as THREE from 'three';
import { roundRectPts, circlePts, frameMatrix } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, rimPart, seatPart, seatSocket, box3, hingePose, machineFinale, propMesh } from './metal.js';

const BT = UPRIGHT;
const CH = { x: 2.25, y0: 0.05, y1: 3.6, r: 0.6, t0: 0.4, t1: 0.6 };
const SV = [{ id: 'svU', c: [-1.1, 1.6] }, { id: 'svL', c: [1.1, 1.6] }]; // lado a lado: la de la izquierda y la de la derecha
const SP = [{ id: 'spA', c: [-1.75, 3.0] }, { id: 'spB', c: [1.75, 3.0] }];
const XH = { y0: 2.95, y1: 3.25, x: 0.45, z: 0.38, bore: 0.13 };
const HD = XH.y1 - 4.8; // el gancho se dibujó para el travesaño en y = 4.8
const AX = { r: 0.17, hole: 0.19 };
const SPR = { r: 0.17, stub: 0.09, hole: 0.11 };
const SHV = { bore: 0.26, rope: 0.81, ropeR: 0.1, flange: 0.97 };
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const FZ = frameMatrix([0, 0, 0], Z, X); // placa vertical: (u, v) = (x, y)
const OUT = roundRectPts(2 * CH.x, CH.y1 - CH.y0, CH.r, 0, (CH.y0 + CH.y1) / 2);
const XHC = [0, (XH.y0 + XH.y1) / 2];

function cheekHoles() {
  return [
    ...SV.map((s) => circlePts(AX.hole, 28, ...s.c)),
    ...SP.map((s) => circlePts(SPR.hole, 20, ...s.c)),
    circlePts(SPR.hole, 20, ...XHC),
  ];
}

// ----------------------------------------------------------------- quijada de atrás (raíz)
function backCheek() {
  return metalRoot(BT, (b) => {
    b.holedPlateIn(OUT, cheekHoles(), -CH.t1, -CH.t0, FZ, METAL.yellow, 0.04);
    for (const s of SP) seatSocket(b, s.id, [s.c[0], s.c[1], -CH.t0], Z, X, SPR.r + 0.08); // el aro, sobre la quijada (donde apoya el separador)
    seatSocket(b, 'xh', [XHC[0], XHC[1], -CH.t0], Z, X, 0.3);
    for (const s of SV) seatSocket(b, s.id, [s.c[0], s.c[1], -0.3], Z, X, SHV.flange);
    b.virtualSocket('front', [0, (CH.y0 + CH.y1) / 2, CH.t0], Z, X, 'mono', roundRectPts(2 * CH.x, CH.y1 - CH.y0, CH.r));
  }, { name: 'Quijada de atrás', sym: 0 });
}

// ----------------------------------------------------------------- separadores y travesaño
function spacer(s) {
  const [x, y] = s.c;
  return seatPart(BT, [x, y, -CH.t0], Z, X, SPR.r + 0.08, METAL.steel, (b) => {
    b.lathe('z', [[0, -CH.t1 - 0.02], [SPR.stub, -CH.t1 - 0.02], [SPR.stub, -CH.t0 + 0.01], [SPR.r, -CH.t0 + 0.01], [SPR.r, CH.t0 - 0.01], [SPR.stub, CH.t0 - 0.01], [SPR.stub, CH.t1 + 0.16], [0, CH.t1 + 0.16]], METAL.steel, { center: [x, y, 0], seg: 20 });
  }, { name: 'Separador', sym: 0 });
}

function crosshead() {
  return seatPart(BT, [XHC[0], XHC[1], -CH.t0], Z, X, 0.3, METAL.steelD, (b) => {
    b.ringPrism('y', roundRectPts(2 * XH.x, 2 * XH.z - 0.01, 0.08), circlePts(XH.bore, 24), XH.y0, XH.y1, METAL.steelD, 0.03);
    for (const s of [-1, 1]) {
      const z = s > 0 ? [XH.z - 0.01, CH.t1 + 0.005] : [-CH.t1 - 0.005, -XH.z + 0.01];
      b.lathe('z', [[0, z[0]], [SPR.stub, z[0]], [SPR.stub, z[1]], [0, z[1]]], METAL.steelD, { center: [XHC[0], XHC[1], 0], seg: 16 });
    }
    seatSocket(b, 'hook', [0, XH.y1, 0], UP, X, 0.3);
  }, { name: 'Travesaño', sym: 0 });
}

// ----------------------------------------------------------------- roldanas y bujes
function sheave(s) {
  const [x, y] = s.c;
  return seatPart(BT, [x, y, -0.3], Z, X, SHV.flange, METAL.steel, (b) => {
    const prof = [[SHV.bore, -0.28], [0.4, -0.28], [0.4, -0.13], [0.62, -0.13], [0.66, -0.25], [0.95, -0.25], [SHV.flange, -0.21], [SHV.flange, -0.17], [0.8, -0.13],
      [0.72, -0.07], [0.7, 0], [0.72, 0.07], [0.8, 0.13], [SHV.flange, 0.17], [SHV.flange, 0.21], [0.95, 0.25], [0.66, 0.25], [0.62, 0.13], [0.4, 0.13], [0.4, 0.28], [SHV.bore, 0.28], [SHV.bore, -0.28]];
    b.lathe('z', prof, METAL.steel, { center: [x, y, 0], seg: 48 });
    // agujeros de alivianar en el alma (marcan el giro)
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      b.lathe('z', [[0, -0.135], [0.09, -0.135], [0.09, 0.135], [0, 0.135]], METAL.steelD, { center: [x + Math.cos(a) * 0.51, y + Math.sin(a) * 0.51, 0], seg: 16 });
    }
    seatSocket(b, 'bush', [x, y, 0.28], Z, X, SHV.bore + 0.06);
  }, { name: 'Roldana', sym: 0 });
}

function bushing(s) {
  const [x, y] = s.c;
  return seatPart(BT, [x, y, 0.28], Z, X, SHV.bore + 0.06, METAL.brass, (b) => {
    b.tube('z', AX.hole, SHV.bore - 0.01, -0.275, 0.295, METAL.brass, { center: [x, y, 0], seg: 28, c: 0.015 });
    b.tube('z', AX.hole, SHV.bore + 0.06, 0.29, 0.33, METAL.brass, { center: [x, y, 0], seg: 28, c: 0.015 });
  }, { name: 'Buje de bronce', sym: 0 });
}

// ----------------------------------------------------------------- quijada de adelante, ejes y tuercas
function frontCheek() {
  return rimPart(BT, [0, (CH.y0 + CH.y1) / 2, CH.t0], Z, X, roundRectPts(2 * CH.x, CH.y1 - CH.y0, CH.r), METAL.yellow, (b) => {
    b.holedPlateIn(OUT, cheekHoles(), CH.t0, CH.t1, FZ, METAL.yellow, 0.04);
    for (const s of SV) seatSocket(b, 'ax' + s.id, [s.c[0], s.c[1], CH.t1], Z, X, 0.3);
    for (const s of SP) seatSocket(b, 'nut' + s.id, [s.c[0], s.c[1], CH.t1], Z, X, 0.2);
  }, { name: 'Quijada de adelante', sym: 0 });
}

const hex = (r, cx, cy) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

function axle(s) {
  const [x, y] = s.c;
  return seatPart(BT, [x, y, CH.t1], Z, X, 0.3, METAL.chrome, (b) => {
    b.ringPrism('z', hex(0.3, x, y), circlePts(0.05, 6, x, y), CH.t1 + 0.005, CH.t1 + 0.15, METAL.chrome, 0.03);
    b.lathe('z', [[0, -CH.t0 - 0.12], [AX.r - 0.03, -CH.t0 - 0.12], [AX.r, -CH.t0 - 0.09], [AX.r, CH.t1 + 0.01], [0, CH.t1 + 0.01]], METAL.chrome, { center: [x, y, 0], seg: 20 });
  }, { name: 'Eje', sym: 0 });
}

function nut(x, y, z, dir, r, hole) {
  return seatPart(BT, [x, y, z], [0, 0, dir], X, r, METAL.steelD, (b) => {
    const z0 = dir > 0 ? z + 0.005 : z - 0.14, z1 = dir > 0 ? z + 0.14 : z - 0.005;
    b.ringPrism('z', hex(r, x, y), circlePts(hole, 20, x, y), z0, z1, METAL.steelD, 0.025);
  }, { name: 'Tuerca', sym: 0 });
}

// ----------------------------------------------------------------- gancho
function hook() {
  return seatPart(BT, [0, XH.y1, 0], UP, X, 0.3, METAL.chrome, (b) => {
    b.lathe('y', [[0, XH.y0 + 0.03], [XH.bore - 0.015, XH.y0 + 0.03], [XH.bore - 0.015, XH.y1 + 0.01], [0.3, XH.y1 + 0.01], [0.3, XH.y1 + 0.12], [0.15, XH.y1 + 0.2], [0.13, 5.35 + HD], [0, 5.35 + HD]], METAL.chrome, { center: [0, 0, 0], seg: 24 });
    b.pipe([[0, 5.3, 0], [0, 5.65, 0], [0.12, 6.0, 0], [0.48, 6.2, 0], [0.86, 6.03, 0], [1.0, 5.67, 0], [0.92, 5.41, 0]].map(([x, y, z]) => [x, y + HD, z]), 0.13, METAL.chrome, { seg: 40, radial: 14 });
  }, { name: 'Gancho', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: las roldanas giran libres
// aparejo de 3 ramales: por cada vuelta de la roldana de la izquierda (la de tirar), la de la derecha da 1/3
function spin(L, a) {
  const A = L.asm.A;
  if (!A) return;
  hingePose(A.parts.svU, A.root, [SV[0].c[0], SV[0].c[1], 0], Z, a, 0);
  hingePose(A.parts.svL, A.root, [SV[1].c[0], SV[1].c[1], 0], Z, a / 3, 0);
}
function animate(L, deg) { spin(L, deg); }

// final: el motón cuelga de una viga. La soga baja de la punta de tirar (izquierda), pasa por arriba
// de la roldana izquierda, baja y da la vuelta por abajo de la roldana móvil, sube y pasa por arriba
// de la roldana derecha y baja atada al cajón. La roldana móvil cuelga del cajón: tirando 3, sube 1.
const HANG = 4.2; // del borde de abajo del motón al piso
const R = SHV.rope, RR = SHV.ropeR;
const XA = SV[0].c[0], XB = SV[1].c[0], YS = SV[0].c[1];
const MOV = { r: XB - R, flange: XB - R + 0.14, drop: 0.95 }; // roldana móvil: su soga en r = 0.29
const CRATE = { x0: -1.35, x1: 2.2, h: 0.9 };
const LIFT = 1.15;
function act(L, tl, u) {
  const rec = L.asm.A;
  if (!L.props?.hrope) {
    const col = METAL.wood;
    // tramos fijos de soga: arriba de las dos roldanas
    const top = L.prop('hrope', propMesh((b) => {
      for (const x of [XA, XB]) { const t = new THREE.TorusGeometry(R, RR, 10, 32, Math.PI); t.translate(x, YS, 0); b.add(t, col); }
    }));
    rec.root.add(top);
    // tramos verticales que se estiran: largo 1, de y = 0 a y = -1
    const vert = (key, x) => { const m = L.prop(key, propMesh((b) => b.lathe('y', [[0, -1], [RR, -1], [RR, 0], [0, 0]], col, { center: [x, 0, 0], seg: 12 }))); rec.root.add(m); return m; };
    vert('rPull', XA - R); vert('rA', XA + R); vert('rB', XB - R); vert('rEnd', XB + R);
    const knot = L.prop('knot', propMesh((b) => b.lathe('y', [[0, -0.34], [0.16, -0.27], [0.2, -0.12], [0.15, 0], [0, 0.02]], 0x9a4e2c, { center: [XA - R, 0, 0], seg: 16 })));
    rec.root.add(knot);
    // roldana móvil con su horquilla y gancho (de y = 0 hacia abajo, centro de la roldana en y = 0)
    const mov = L.prop('mov', new THREE.Group());
    const wheel = propMesh((b) => {
      b.lathe('z', [[0.06, -0.16], [MOV.flange, -0.16], [MOV.flange, -0.11], [MOV.r - 0.06, -0.06], [MOV.r - 0.08, 0], [MOV.r - 0.06, 0.06], [MOV.flange, 0.11], [MOV.flange, 0.16], [0.06, 0.16], [0.06, -0.16]], METAL.steel, { seg: 36 });
      b.lathe('z', [[0, -0.1], [0.05, -0.1], [0.05, 0.1], [0, 0.1]], METAL.steelD, { center: [MOV.r * 0.5, 0, 0], seg: 10 });
    });
    const yoke = propMesh((b) => {
      for (const z of [-0.24, 0.24]) b.prismIn(roundRectPts(0.62, 0.95, 0.28, 0, -0.18), z - 0.05, z + 0.05, frameMatrix([0, 0, 0], Z, X), METAL.yellow, 0.02);
      b.lathe('z', [[0, -0.3], [0.07, -0.3], [0.07, 0.3], [0, 0.3]], METAL.chrome, { seg: 14 });
      b.lathe('y', [[0, -MOV.drop], [0.09, -MOV.drop], [0.09, -0.62], [0, -0.62]], METAL.chrome, { seg: 14 });
      const bot = new THREE.TorusGeometry(MOV.r, RR, 10, 24, Math.PI); bot.rotateZ(Math.PI); b.add(bot, col);
    });
    mov.add(wheel, yoke);
    mov.userData.wheel = wheel;
    rec.root.add(mov);
    // el cajón (arriba, la argolla de la roldana móvil y el amarre de la punta de la soga)
    const crate = L.prop('crate', propMesh((b) => {
      box3(b, [CRATE.x0, CRATE.x1], [0.005, CRATE.h], [-0.7, 0.7], METAL.wood, { r: 0.06, bevel: 0.04 });
      for (const y of [0.25, 0.65]) box3(b, [CRATE.x0 - 0.02, CRATE.x1 + 0.02], [y - 0.07, y + 0.07], [-0.72, 0.72], 0x9a4e2c, { r: 0.02, bevel: 0.02, axis: 'x' });
      for (const x of [0, XB + R]) { const t = new THREE.TorusGeometry(0.13, 0.04, 8, 16); t.translate(x, CRATE.h + 0.1, 0); b.add(t, METAL.steelD); }
    }));
    rec.root.add(crate);
    // la viga del techo con la barra donde engancha el gancho
    const beam = L.prop('beam', propMesh((b) => {
      const yb = 5.86 + HD;
      box3(b, [-3.4, 3.4], [yb + 0.9, yb + 1.5], [-0.75, 0.75], METAL.wood, { r: 0.06, bevel: 0.04 });
      for (const z of [-1.0, 1.0]) box3(b, [0.36, 0.64], [yb - 0.16, yb + 0.95], [z - 0.07, z + 0.07], METAL.iron, { r: 0.02, bevel: 0.015 });
      b.lathe('z', [[0, -1.15], [0.16, -1.15], [0.16, 1.15], [0, 1.15]], METAL.steel, { center: [0.5, yb, 0], seg: 20 });
    }));
    rec.root.add(beam);
  }
  const P = L.props;
  for (const k of ['hrope', 'rPull', 'rA', 'rB', 'rEnd', 'knot', 'mov', 'crate', 'beam']) P[k].visible = true; // al repetir desde Explorar
  const floor = CH.y0 - HANG;
  const k = Math.min(1, Math.max(0, (u - 0.5) / 2.8));
  const h = LIFT * (k * k * (3 - 2 * k)); // cuánto subió el cajón
  const yc = floor + h; // piso del cajón
  const yM = yc + CRATE.h + 0.1 + MOV.drop; // centro de la roldana móvil
  P.crate.position.y = yc;
  P.mov.position.set(0, yM, 0);
  const seg = (m, y0, y1) => { m.position.y = y0; m.scale.set(1, Math.max(0.02, y0 - y1), 1); };
  seg(P.rA, YS, yM); seg(P.rB, YS, yM);
  seg(P.rEnd, YS, yc + CRATE.h + 0.1);
  const pull = 2.0 + 3 * h; // la punta de tirar baja tres veces lo que sube el cajón
  seg(P.rPull, YS, YS - pull);
  P.knot.position.y = YS - pull;
  const a = (((3 * h) / R) * 180) / Math.PI; // la roldana de tirar
  P.mov.userData.wheel.rotation.z = -((2 * h) / MOV.r); // la móvil gira al revés
  if (Math.floor(a / 90) !== Math.floor((L.crank || 0) / 90)) L.game.audio.tick?.();
  L.crank = a;
  spin(L, a);
  if (u < 0.1) tl.end = false;
  if (u > 3.35 && !tl.end) { tl.end = true; L.game.audio.clack?.(0, 0.6, true); }
}

export const POLEA = {
  id: 'metal-polea',
  workshop: 'metal',
  order: 7,
  name: 'Polea doble',
  subtitle: 'Un motón de dos roldanas: colgado del techo, con una roldana móvil levanta un cajón.',
  doneTitle: '¡POLEA DOBLE TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Polea doble', root: backCheek, zoom: 1.4,
      steps: [
        ...SP.map((s) => ({ id: s.id, name: 'Separador', make: () => spacer(s), host: { part: 'root', socket: s.id } })),
        { id: 'xh', name: 'Travesaño', make: crosshead, host: { part: 'root', socket: 'xh' } },
        ...SV.map((s) => ({ id: s.id, name: 'Roldana', make: () => sheave(s), host: { part: 'root', socket: s.id } })),
        ...SV.map((s) => ({ id: 'b' + s.id, name: 'Buje de bronce', make: () => bushing(s), host: { part: s.id, socket: 'bush' } })),
        { id: 'front', name: 'Quijada de adelante', make: frontCheek, host: { part: 'root', socket: 'front' } },
        ...SV.map((s) => ({ id: 'ax' + s.id, name: 'Eje', make: () => axle(s), host: { part: 'front', socket: 'ax' + s.id } })),
        ...SP.map((s) => ({ id: 'nut' + s.id, name: 'Tuerca', make: () => nut(s.c[0], s.c[1], CH.t1, 1, 0.2, SPR.stub + 0.01), host: { part: 'front', socket: 'nut' + s.id } })),
        { id: 'hook', name: 'Gancho', make: hook, host: { part: 'xh', socket: 'hook' } },
      ],
    },
  ],
  animate,
  crankRate: 120,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 3.8, hang: HANG, orbit: 0, early: true }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [0, 1.9, 0] },
  thumb: { yaw: 22, pitch: 10 },
};
