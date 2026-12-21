// METALURGIA 1 — TORNILLO DE BANCO
//
// Una morsa de banco azul: base giratoria de fundición anclada con dos bulones, el cuerpo fijo con su
// mordaza y su yunque, la mordaza móvil que corre dentro del cuerpo, las dos placas de mordaza
// estriadas, el husillo roscado con su cabezal, la palanca en T con su pomo y la traba del giro.
// Lo nuevo: un mecanismo de tornillo. Al girar la palanca, el husillo enrosca en la tuerca del cuerpo
// y arrastra la mordaza móvil (avanza el paso de la rosca por vuelta).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente (la palanca) mira a +z.
//   base         disco r 2 y 0..0.45, orejas x ±3 y 0..0.5, plato giratorio y 0.45..0.9 (centro z = -1)
//   cuerpo       x ±1.3, y 0.9..3.7, z -2.6..0.6 · canal de la corredera x ±0.82, y 2.25..3.55
//                mordaza fija x ±2.3, y 3.7..5.9, cara de la placa en z = -1.38
//   móvil        cabeza x ±1.3, y 0.95..3.72, z 0.6..1.5 · mordaza y 3.72..5.9, placa hasta z = -0.38
//   husillo      eje y = 2.9, z -3.0..1.7, cabezal z 1.95..2.85 con la palanca en z = 2.4
// En reposo las mordazas quedan a 1.0 (el ancho de la barra que sujeta en el final); el mecanismo
// solo abre (hasta 1.1 más), así nada se mete en su zócalo.

import { roundRectPts, circlePts } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, metalPart, seatPart, seatSocket, box3, hingePose, swing, smooth, machineFinale, propMesh } from './metal.js';

const BT = UPRIGHT;
const BZ = -1.0; // centro de la base
const AX = 2.9; // altura del husillo
const BODY = { x: 1.3, y0: 0.9, y1: 3.7, z0: -2.6, z1: 0.6, ch: { x: 0.82, y0: 2.25, y1: 3.55 }, nut: -1.8 };
const JAW = { x: 2.3, top: 5.9, ledge: 4.9 };
const FIX = { z0: -2.6, zt: -2.1, face: -1.38 };
const MOV = { face: -0.38, zt: 0.34, z1: 1.5, y0: 0.95 };
const PLATE = { x: 2.2, s: 0.38 };
const SP = { r: 0.3, bore: 0.36, z0: -3.0, seat: 1.7, hub: [1.95, 2.85], hz: 2.4 };
const HAND = { r: 0.2, half: 2.0, ball: 0.38 };
const OPEN = 1.1, PITCH = 0.25;
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const BOLTS = [{ id: 'boltL', x: -2.55 }, { id: 'boltR', x: 2.55 }];
const rect = (x0, x1, y0, y1, r = 0.12) => roundRectPts(x1 - x0, y1 - y0, r, (x0 + x1) / 2, (y0 + y1) / 2);

// ----------------------------------------------------------------- base giratoria (raíz)
function base() {
  return metalRoot(BT, (b) => {
    b.lathe('y', [[0, 0], [1.95, 0], [2.05, 0.06], [2.05, 0.4], [1.97, 0.45], [0, 0.45]], METAL.iron, { center: [0, 0, BZ], seg: 56 });
    // orejas de anclaje con los agujeros de los bulones
    box3(b, [-3.0, 3.0], [0, 0.5], [BZ - 0.95, BZ + 0.95], METAL.iron, {
      r: 0.45, bevel: 0.06,
      sockets: BOLTS.map((o) => ({ id: o.id, face: '+y', at: [o.x, 0.5, BZ], pattern: 'hex', s: 0.35 })),
    });
    // plato giratorio
    b.slab('y', circlePts(1.85, 56, 0, -BZ), 0.45, 0.9, METAL.steelD, { bevel: 0.05, sockets: [{ id: 'body', at: [0, 0.9, BZ], ref: X, pattern: 'key2', s: 0.7 }] });
    // buje de la traba del giro, al frente
    box3(b, [-0.45, 0.45], [0.12, 0.86], [0.8, 1.3], METAL.iron, {
      r: 0.12, bevel: 0.04,
      sockets: [{ id: 'lock', face: '+z', at: [0, 0.49, 1.3], pattern: 'key3', s: 0.3, ref: UP }],
    });
  }, { name: 'Base giratoria', sym: 0 });
}

function bolt(o) {
  return metalPart(BT, [o.x, 0.5, BZ], UP, X, 'hex', 0.35, METAL.steel, (b) => {
    b.tube('y', 0.0, 0.46, 0.5, 0.55, METAL.steelD, { center: [o.x, 0, BZ], seg: 28, c: 0.015 });
    b.lathe('y', [[0, 0.54], [0.36, 0.54], [0.36, 0.78], [0.3, 0.84], [0, 0.84]], METAL.steel, { center: [o.x, 0, BZ], seg: 6 });
  }, { name: 'Bulón de anclaje', sym: 60 });
}

// ----------------------------------------------------------------- cuerpo fijo
function body() {
  const { ch } = BODY;
  return metalPart(BT, [0, BODY.y0, BZ], UP, X, 'key2', 0.7, METAL.blue, (b) => {
    // parte baja maciza; adelante, la placa que recibe a la mordaza móvil
    box3(b, [-BODY.x, BODY.x], [BODY.y0, 2.1], [BODY.z0, 0.1], METAL.blue, { r: 0.18, bevel: 0.06 });
    box3(b, [-BODY.x, BODY.x], [BODY.y0, 2.1], [0.08, BODY.z1], METAL.blue, {
      r: 0.18, bevel: 0.06,
      sockets: [{ id: 'jaw', face: '+z', at: [0, 1.5, BODY.z1], pattern: 'key3', s: 0.4, ref: UP }],
    });
    // canal de la corredera y la tuerca del husillo (atrás, con su anillo de bronce)
    b.ringPrism('z', rect(-BODY.x, BODY.x, 2.08, BODY.y1, 0.18), rect(-ch.x, ch.x, ch.y0, ch.y1, 0.08), BODY.nut, BODY.z1, METAL.blue);
    b.ringPrism('z', rect(-BODY.x, BODY.x, 2.08, BODY.y1, 0.18), circlePts(SP.bore, 32, 0, AX), BODY.z0, BODY.nut + 0.01, METAL.blue);
    b.tube('z', SP.bore, 0.56, BODY.z0 - 0.05, BODY.z0 + 0.01, METAL.brass, { center: [0, AX, 0], seg: 32 });
    // mordaza fija: espalda alta y escalón donde apoya la placa
    box3(b, [-JAW.x, JAW.x], [BODY.y1 - 0.02, JAW.top], [FIX.z0, FIX.zt], METAL.blue, { r: 0.2, bevel: 0.07 });
    box3(b, [-JAW.x, JAW.x], [BODY.y1 - 0.02, JAW.ledge], [FIX.zt - 0.02, FIX.face - 0.02], METAL.blue, {
      r: 0.12, bevel: 0.05,
      sockets: [{ id: 'plate', face: '+y', at: [0, JAW.ledge, (FIX.zt + FIX.face) / 2], pattern: 'key2', s: PLATE.s }],
    });
    // yunque detrás de la mordaza fija
    box3(b, [-1.15, 1.15], [4.45, 5.15], [-3.7, FIX.z0 + 0.02], METAL.steelD, { r: 0.12, bevel: 0.05 });
    b.prism('x', [[-(FIX.z0 + 0.02), BODY.y1 - 0.02], [-(FIX.z0 + 0.02), 4.47], [3.5, 4.47]], -0.7, 0.7, METAL.blueD, 0.04);
  }, { name: 'Cuerpo fijo', sym: 0 });
}

function plate(fixed) {
  const z0 = fixed ? FIX.zt + 0.02 : MOV.face, z1 = fixed ? FIX.face : MOV.zt - 0.02;
  const zc = fixed ? (FIX.zt + FIX.face) / 2 : (MOV.face - 0.02 + MOV.zt) / 2;
  const pattern = fixed ? 'key2' : 'key3';
  return metalPart(BT, [0, JAW.ledge, zc], UP, X, pattern, PLATE.s, METAL.chrome, (b) => {
    box3(b, [-PLATE.x, PLATE.x], [JAW.ledge + 0.02, JAW.top], [z0, z1], METAL.chrome, { r: 0.08, bevel: 0.04 });
    // estrías de agarre en la cara que muerde
    const zf = fixed ? FIX.face : MOV.face;
    for (let y = JAW.ledge + 0.17; y < JAW.top - 0.1; y += 0.16) {
      box3(b, [-PLATE.x + 0.06, PLATE.x - 0.06], [y - 0.025, y + 0.025], fixed ? [zf - 0.008, zf + 0.012] : [zf - 0.012, zf + 0.008], METAL.steelD, { r: 0.01, bevel: 0.004, axis: 'z' });
    }
  }, { name: fixed ? 'Placa de la mordaza fija' : 'Placa de la mordaza móvil', sym: 0 });
}

// ----------------------------------------------------------------- mordaza móvil
function movingJaw() {
  const { ch } = BODY;
  return metalPart(BT, [0, 1.5, BODY.z1], Z, UP, 'key3', 0.4, METAL.blue, (b) => {
    // cabeza (con el paso del husillo) y la corredera que entra en el canal del cuerpo
    b.ringPrism('z', rect(-BODY.x, BODY.x, MOV.y0, BODY.y1 + 0.02, 0.2), circlePts(SP.bore, 32, 0, AX), BODY.z1, MOV.z1, METAL.blue);
    b.ringPrism('z', rect(-ch.x + 0.02, ch.x - 0.02, ch.y0 + 0.02, ch.y1 - 0.02, 0.06), circlePts(SP.bore, 32, 0, AX), BODY.nut + 0.05, BODY.z1 + 0.02, METAL.blueD);
    // mordaza: espalda y escalón de la placa
    box3(b, [-JAW.x, JAW.x], [BODY.y1 + 0.02, JAW.top], [MOV.zt, MOV.z1], METAL.blue, { r: 0.2, bevel: 0.07 });
    box3(b, [-JAW.x, JAW.x], [BODY.y1 + 0.02, JAW.ledge], [MOV.face, MOV.zt + 0.01], METAL.blue, {
      r: 0.12, bevel: 0.05,
      sockets: [{ id: 'plate', face: '+y', at: [0, JAW.ledge, (MOV.face - 0.02 + MOV.zt) / 2], pattern: 'key3', s: PLATE.s }],
    });
    // buje del husillo en el frente: asiento redondo del collar
    b.tube('z', SP.bore, 0.82, MOV.z1 - 0.02, SP.seat, METAL.steelD, { center: [0, AX, 0], seg: 40 });
    seatSocket(b, 'spindle', [0, AX, SP.seat], Z, UP, 0.74);
  }, { name: 'Mordaza móvil', sym: 0 });
}

// ----------------------------------------------------------------- husillo, palanca y pomo
function spindle() {
  return seatPart(BT, [0, AX, SP.seat], Z, UP, 0.74, METAL.chrome, (b) => {
    // rosca: filetes a lo largo del eje (siempre dentro de los agujeros de 0.36)
    const prof = [[0, SP.z0], [0.26, SP.z0], [SP.r, SP.z0 + 0.05]];
    for (let z = SP.z0 + 0.1; z < SP.seat - 0.15; z += PITCH) prof.push([0.34, z + PITCH * 0.3], [SP.r, z + PITCH * 0.6]);
    prof.push([SP.r, SP.seat], [0, SP.seat]);
    b.lathe('z', prof, METAL.steel, { center: [0, AX, 0], seg: 28 });
    // collar (asienta en el buje de la mordaza) y cabezal con el agujero de la palanca
    b.lathe('z', [[0, SP.seat], [0.7, SP.seat], [0.74, SP.seat + 0.05], [0.74, SP.hub[0] - 0.05], [0.66, SP.hub[0]], [0, SP.hub[0]]], METAL.chrome, { center: [0, AX, 0], seg: 40 });
    b.ringPrism('x', roundRectPts(SP.hub[1] - SP.hub[0], 1.1, 0.3, -(SP.hub[0] + SP.hub[1]) / 2, AX), circlePts(HAND.r + 0.03, 24, -SP.hz, AX), -0.55, 0.55, METAL.chrome);
    seatSocket(b, 'handle', [-0.55, AX, SP.hz], [-1, 0, 0], UP, HAND.ball);
    b.lathe('z', [[0, SP.hub[1] - 0.01], [0.42, SP.hub[1] - 0.01], [0.36, SP.hub[1] + 0.12], [0.18, SP.hub[1] + 0.2], [0, SP.hub[1] + 0.22]], METAL.chrome, { center: [0, AX, 0], seg: 28 });
  }, { name: 'Husillo', sym: 0 });
}

const ballProf = (x0, sgn) => [[0, 0], [0.16, 0.02], [0.3, 0.12], [HAND.ball, 0.38], [0.3, 0.64], [0.16, 0.74], [0, 0.76]].map(([r, w]) => [r, x0 + sgn * w]).sort((p, q) => p[1] - q[1]);

function handle() {
  return seatPart(BT, [-0.55, AX, SP.hz], [-1, 0, 0], UP, HAND.ball, METAL.chrome, (b) => {
    b.lathe('x', [[0, -HAND.half], [HAND.r, -HAND.half], [HAND.r, HAND.half], [0, HAND.half]], METAL.chrome, { center: [0, AX, SP.hz], seg: 20 });
    b.lathe('x', ballProf(-HAND.half + 0.02, -1), METAL.steelD, { center: [0, AX, SP.hz], seg: 24 });
    seatSocket(b, 'knob', [HAND.half, AX, SP.hz], X, UP, HAND.ball);
  }, { name: 'Palanca', sym: 0 });
}

function knob() {
  return seatPart(BT, [HAND.half, AX, SP.hz], X, UP, HAND.ball, METAL.steelD, (b) => {
    b.lathe('x', ballProf(HAND.half, 1), METAL.steelD, { center: [0, AX, SP.hz], seg: 24 });
  }, { name: 'Pomo', sym: 0 });
}

// ----------------------------------------------------------------- traba del giro
function lockLever() {
  return metalPart(BT, [0, 0.49, 1.3], Z, UP, 'key3', 0.3, METAL.steel, (b) => {
    b.lathe('z', [[0, 1.3], [0.3, 1.3], [0.3, 1.42], [0.22, 1.5], [0, 1.52]], METAL.steel, { center: [0, 0.49, 0], seg: 6 });
    b.pipe([[0, 0.49, 1.45], [0.4, 0.46, 1.6], [0.95, 0.38, 1.68], [1.3, 0.34, 1.7]], 0.11, METAL.steel, { seg: 24, radial: 10 });
    b.lathe('x', [[0, 1.22], [0.14, 1.24], [0.22, 1.36], [0.22, 1.5], [0.14, 1.6], [0, 1.62]], METAL.red, { center: [0, 0.34, 1.7], seg: 18 });
  }, { name: 'Traba del giro', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: la palanca mueve la mordaza
function animate(L, deg) {
  const a = L.asm.A;
  if (!a) return;
  const open = OPEN * swing(deg);
  hingePose(a.parts.jaw, a.root, [0, 0, 0], Z, 0, open);
  // rosca derecha: abrir es girar a la izquierda (visto de frente); vuelta = PITCH de avance
  hingePose(a.parts.spindle, a.root, [0, AX, 0], Z, (open / PITCH) * 360, 0);
}

// ----------------------------------------------------------------- final: abre, entra la barra y la sujeta
const BAR = { x: 3.4, y0: BODY.y1 + 0.02, y1: 5.5, z0: FIX.face + 0.02, z1: MOV.face - 0.02, drop: 7 };
function act(L, tl, u) {
  const rec = L.asm.A;
  const phase = (a, b) => smooth((u - a) / (b - a));
  // 1) abre girando la palanca · 3) cierra hasta morder la barra (vuelve al reposo: 1.0 de luz)
  const crank = u < 2.6 ? 180 * phase(0.4, 1.7) : 180 + 180 * phase(2.6, 3.9);
  if (crank !== L.crank) {
    const turns = (OPEN * swing(crank)) / PITCH;
    if (Math.floor(turns * 2) !== Math.floor(((OPEN * swing(L.crank)) / PITCH) * 2)) L.game.audio.tick?.();
    L.crank = crank;
    L.def.animate(L, crank);
  }
  // 2) la barra baja entre las mordazas y apoya en el cuerpo
  let bar = L.props?.bar;
  if (!bar) {
    bar = L.prop('bar', propMesh((b) => {
      box3(b, [-BAR.x, BAR.x], [BAR.y0, BAR.y1], [BAR.z0, BAR.z1], METAL.steel, { r: 0.08, bevel: 0.05, axis: 'x' });
      for (const sx of [-1, 1]) box3(b, [sx * BAR.x - 0.35, sx * BAR.x + 0.35].map((v) => Math.max(-BAR.x - 0.01, Math.min(BAR.x + 0.01, v))), [BAR.y0 + 0.05, BAR.y1 - 0.05], [BAR.z0 - 0.01, BAR.z1 + 0.01], METAL.mark, { r: 0.06, bevel: 0.03, axis: 'x' });
    }));
    rec.root.add(bar);
  }
  const k = Math.min(1, Math.max(0, (u - 1.75) / 0.55));
  bar.visible = u > 1.75;
  const bounce = u > 2.3 ? 0.12 * Math.abs(Math.sin((u - 2.3) * 14)) * Math.exp(-(u - 2.3) * 9) : 0;
  bar.position.set(0, BAR.drop * (1 - k * k) + bounce, 0);
  if (u > 2.3 && !tl.barDown) { tl.barDown = true; L.game.audio.clack?.(0, 0.7, true); }
  if (u < 1) tl.barDown = tl.clamped = false;
  // 4) aprieta: golpe seco
  if (u > 3.9 && !tl.clamped) {
    tl.clamped = true;
    L.game.audio.seatThunk?.(1);
    L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.45);
  }
}

export const TORNILLO = {
  id: 'metal-tornillo',
  workshop: 'metal',
  order: 3,
  name: 'Tornillo de banco',
  subtitle: 'Una morsa azul: el husillo enrosca y arrastra la mordaza móvil.',
  doneTitle: '¡TORNILLO DE BANCO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Tornillo de banco', root: base, zoom: 1.5,
      steps: [
        ...BOLTS.map((o) => ({ id: o.id, name: 'Bulón de anclaje', make: () => bolt(o), host: { part: 'root', socket: o.id } })),
        { id: 'body', name: 'Cuerpo fijo', make: body, host: { part: 'root', socket: 'body' } },
        { id: 'plateF', name: 'Placa de la mordaza fija', make: () => plate(true), host: { part: 'body', socket: 'plate' } },
        { id: 'jaw', name: 'Mordaza móvil', make: movingJaw, host: { part: 'body', socket: 'jaw' } },
        { id: 'plateM', name: 'Placa de la mordaza móvil', make: () => plate(false), host: { part: 'jaw', socket: 'plate' } },
        { id: 'spindle', name: 'Husillo', make: spindle, host: { part: 'jaw', socket: 'spindle' } },
        { id: 'handle', name: 'Palanca', make: handle, host: { part: 'spindle', socket: 'handle' } },
        { id: 'knob', name: 'Pomo', make: knob, host: { part: 'handle', socket: 'knob' } },
        { id: 'lock', name: 'Traba del giro', make: lockLever, host: { part: 'root', socket: 'lock' } },
      ],
    },
  ],
  animate,
  crankRate: 60, // abre y cierra cada 6 s
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.4 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [0, 3, -0.5] },
  thumb: { yaw: 34, pitch: 18 },
};
export const TORNILLO_GEOM = { OPEN, PITCH, AX };
