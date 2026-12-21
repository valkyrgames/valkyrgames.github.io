// CARPINTERÍA 10 — MECEDORA
//
// Cuatro conjuntos que se arman por separado: los dos laterales (cada uno sobre su patín curvo, con
// patas, travesaño del asiento, balaustres, apoyabrazos, pomo y tope trasero), el asiento (con sus
// faldones) y el respaldo (parantes, tres husillos y copete). En el ensamblaje final el asiento entra
// en el lateral izquierdo, un travesaño une los patines, entra el lateral derecho, el respaldo, el
// almohadón y el cojín de la cabeza (el copete lleva atrás un medallón de bronce).
// Lo nuevo: cuatro subconjuntos, y los patines curvos ruedan sin deslizar: al mecerse, la mecedora
// gira alrededor del centro del arco y avanza lo mismo que rueda (R·φ).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente mira a +z.
//   patines    arco de radio 14 (centro en y = 14), z -5.6..5.0, 1.2 de alto, x ±(2.8..3.8)
//   patas      x ±(2.8..3.8): delantera z 2.7..3.7, trasera z -3.9..-2.9, y 2.25..8
//   travesaño  y 4.4..5.4 (tapa con los balaustres hasta 5.9) · apoyabrazos y 8..8.5
//   asiento    x ±2.85, y 4.42..5.4, z -2.88..2.68 · respaldo y 5.4..12.75, z -2.35..-1.15

import * as THREE from 'three';
import { roundRectPts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, furnitureFinale } from './wood.js';

const BT = UPRIGHT;
const D2R = Math.PI / 180;
const RK = { R: 14, z0: -5.6, z1: 5.0, h: 1.2, xo: 3.8, xi: 2.8 };
const yB = (z) => RK.R - Math.sqrt(RK.R * RK.R - z * z); // cara de abajo del patín (el arco)
const LEG = { zF: 3.2, zB: -3.4, hw: 0.5, y0: 2.25, y1: 8.0 };
const PAD = { F: [2.6, 3.8], B: [-4.0, -2.8], S: [-5.5, -4.5], topS: 2.8 };
const RAIL = { y0: 4.4, y1: 5.4, cap: 5.9, xo: 3.75, xi: 2.85, cl: 1.1 };
const ARM = { y0: 8.0, y1: 8.5, xo: 3.9, xi: 2.7, z0: -3.95, z1: 4.3, knobZ: 3.85 };
const BAL = [1.2, -1.2];
const SEAT = { x: 2.85, y0: 4.42, y1: 5.4, zb: -2.4, zf: 2.2, z0: -2.88, z1: 2.68, ym: 4.91 };
const BK = { x: 2.5, y0: 5.4, y1: 6.2, z0: -2.35, z1: -1.15, zc: -1.75, px: 2.0, pw: 0.45, top: 11.5, cz0: -2.25, cz1: -1.25 };
const SPIN = [-0.95, 0, 0.95];
const STR = { z: -1.0, s: 0.4 };
const AMP = 9; // grados de balanceo
const UP = [0, 1, 0], DOWN = [0, -1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const yStr = yB(STR.z) + RK.h / 2;
// patrones de cada lateral
const SIDES = {
  A: { sx: -1, legF: 'key2', legB: 'key3', rail: 'mono', bal: 'quad', arm: 'key3', knob: 'hex', stop: 'mono', seat: 'key2', str: 'key3', name: 'izquierdo' },
  B: { sx: 1, legF: 'mono', legB: 'key2', rail: 'key3', bal: 'quad', arm: 'key2', knob: 'hex', stop: 'key3', mount: 'mono', name: 'derecho' },
};
const xs = (sx, a, b) => [Math.min(sx * a, sx * b), Math.max(sx * a, sx * b)]; // rango x de un lado
const xm = (sx) => sx * (RK.xo + RK.xi) / 2; // eje de las piezas del lateral

// ----------------------------------------------------------------- laterales: patín (raíz)
function rocker(P) {
  const { sx } = P;
  const [X0, X1] = xs(sx, RK.xi, RK.xo);
  const plugs = P.mount ? [{ id: 'mount', at: [sx * RK.xi, yStr, STR.z], n: [sx, 0, 0], ref: UP, pattern: P.mount, s: STR.s, color: WOOD.oakD }] : [];
  return woodRoot(BT, (b) => {
    // arco (canónico x: u = -z, v = y): abajo el arco, arriba el mismo arco 1.2 más alto
    const n = 28, bot = [], top = [];
    for (let i = 0; i <= n; i++) {
      const z = RK.z0 + ((RK.z1 - RK.z0) * i) / n;
      bot.push([-z, yB(z)]);
      top.push([-z, yB(z) + RK.h]);
    }
    const outline = [...bot, ...top.reverse()];
    b.slab('x', outline, X0, X1, WOOD.oakD, {
      bevel: 0.08,
      sockets: P.str ? [{ id: 'str', at: [sx * RK.xi, yStr, STR.z], face: sx < 0 ? 'top' : 'bottom', ref: UP, pattern: P.str, s: STR.s }] : [],
    });
    // tacos planos arriba del patín: patas y tope trasero
    const pad = (Zr, top, id, pattern) => {
      const lo = Math.min(yB(Zr[0]), yB(Zr[1])) + RK.h - 0.25;
      box3(b, [X0, X1], [lo, top], Zr, WOOD.oakD, { r: 0.12, bevel: 0.05, sockets: [{ id, face: '+y', at: [xm(sx), top, (Zr[0] + Zr[1]) / 2], pattern, s: id === 'stop' ? 0.38 : 0.45 }] });
    };
    pad(PAD.F, LEG.y0, 'legF', P.legF);
    pad(PAD.B, LEG.y0, 'legB', P.legB);
    pad(PAD.S, PAD.topS, 'stop', P.stop);
  }, { name: 'Patín', sym: 0 }, plugs);
}

function leg(P, front) {
  const { sx } = P;
  const zc = front ? LEG.zF : LEG.zB;
  const [X0, X1] = xs(sx, RK.xi, RK.xo);
  return woodPart(BT, [xm(sx), LEG.y0, zc], UP, X, front ? P.legF : P.legB, 0.45, WOOD.oak, (b) => {
    const top = front ? LEG.y1 : LEG.y1 - 0.02;
    box3(b, [X0, X1], [LEG.y0, top], [zc - LEG.hw, zc + LEG.hw], WOOD.oak, {
      r: 0.18, bevel: 0.06,
      sockets: front ? [{ id: 'arm', face: '+y', at: [xm(sx), LEG.y1, zc], pattern: P.arm, s: 0.45 }] : [],
    });
    // taco del travesaño del asiento (en la cara que mira a la otra pata)
    const Zr = front ? [zc - LEG.hw - RAIL.cl, zc - LEG.hw] : [zc + LEG.hw, zc + LEG.hw + RAIL.cl];
    const cx = xs(sx, RK.xi + 0.06, RK.xo);
    if (front) box3(b, cx, [RAIL.y0 - 0.6, RAIL.y0], Zr, WOOD.walnut, { r: 0.08, bevel: 0.04, sockets: [{ id: 'rail', face: '+y', at: [xm(sx), RAIL.y0, (Zr[0] + Zr[1]) / 2], pattern: P.rail, s: 0.4 }] });
    else box3(b, cx, [RAIL.y0 - 0.6, RAIL.y0 - 0.02], Zr, WOOD.walnut, { r: 0.08, bevel: 0.04 });
  }, { name: front ? 'Pata delantera' : 'Pata trasera', sym: 0 });
}

function seatRail(P) {
  const { sx } = P;
  const zc = LEG.zF - LEG.hw - RAIL.cl / 2;
  const [X0, X1] = xs(sx, RAIL.xi, RAIL.xo);
  const z0 = LEG.zB + LEG.hw + 0.02, z1 = LEG.zF - LEG.hw - 0.02;
  return woodPart(BT, [xm(sx), RAIL.y0, zc], UP, X, P.rail, 0.4, WOOD.oak, (b) => {
    box3(b, [X0, X1], [RAIL.y0, RAIL.y1], [z0, z1], WOOD.oak, {
      r: 0.1, bevel: 0.05,
      sockets: P.seat ? [{ id: 'seat', face: sx < 0 ? '+x' : '-x', at: [sx * RAIL.xi, SEAT.ym, 0], pattern: P.seat, s: 0.4, ref: UP }] : [],
    });
    box3(b, [X0, X1], [RAIL.y1 - 0.01, RAIL.cap], [z0, z1], WOOD.walnut, {
      r: 0.12, bevel: 0.05,
      sockets: BAL.map((z, i) => ({ id: `bal${i + 1}`, face: '+y', at: [xm(sx), RAIL.cap, z], pattern: P.bal, s: 0.38 })),
    });
  }, { name: 'Travesaño del asiento', sym: 0 });
}

function baluster(P, i) {
  const x = xm(P.sx), z = BAL[i], y0 = RAIL.cap, y1 = ARM.y0 - 0.02;
  return woodPart(BT, [x, y0, z], UP, X, P.bal, 0.38, WOOD.birch, (b) => {
    box3(b, [x - 0.38, x + 0.38], [y0, y0 + 0.4], [z - 0.38, z + 0.38], WOOD.birch, { r: 0.08, bevel: 0.03 });
    box3(b, [x - 0.38, x + 0.38], [y1 - 0.38, y1], [z - 0.38, z + 0.38], WOOD.birch, { r: 0.08, bevel: 0.03 });
    const m = (y0 + y1) / 2;
    b.lathe('y', [[0, y0 + 0.38], [0.26, y0 + 0.4], [0.32, y0 + 0.6], [0.2, m - 0.35], [0.3, m], [0.2, m + 0.35], [0.32, y1 - 0.6], [0.26, y1 - 0.4], [0, y1 - 0.38]], WOOD.birch, { center: [x, 0, z], seg: 20 });
  }, { name: 'Balaustre', sym: 90 });
}

function armrest(P) {
  const { sx } = P;
  const [X0, X1] = xs(sx, ARM.xi, ARM.xo);
  return woodPart(BT, [xm(sx), ARM.y0, LEG.zF], UP, X, P.arm, 0.45, WOOD.walnut, (b) => {
    box3(b, [X0, X1], [ARM.y0, ARM.y1], [ARM.z0, ARM.z1], WOOD.walnut, {
      r: 0.5, bevel: 0.12,
      sockets: [{ id: 'knob', face: '+y', at: [xm(sx), ARM.y1, ARM.knobZ], pattern: P.knob, s: 0.35 }],
    });
    grain(b, [X0, X1], [ARM.z0, ARM.z1], ARM.y1, sx < 0 ? 5 : 6, 3, WOOD.cherry, 'z', [[X0, X1, ARM.knobZ - 0.5, ARM.knobZ + 0.5]]);
  }, { name: 'Apoyabrazos', sym: 0 });
}

function knob(P) {
  const x = xm(P.sx), z = ARM.knobZ, y = ARM.y1;
  return woodPart(BT, [x, y, z], UP, X, P.knob, 0.35, WOOD.brass, (b) => {
    b.lathe('y', [[0, y], [0.36, y], [0.4, y + 0.08], [0.24, y + 0.22], [0.36, y + 0.4], [0.2, y + 0.55], [0, y + 0.58]], WOOD.cherry, { center: [x, 0, z], seg: 24 });
  }, { name: 'Pomo', sym: 60 });
}

function stop(P) {
  const x = xm(P.sx), z = (PAD.S[0] + PAD.S[1]) / 2, y = PAD.topS;
  return woodPart(BT, [x, y, z], UP, X, P.stop, 0.38, WOOD.walnut, (b) => {
    box3(b, [x - 0.42, x + 0.42], [y, y + 0.36], [z - 0.42, z + 0.42], WOOD.walnut, { r: 0.12, bevel: 0.04 });
    // goma del tope, atrás
    box3(b, [x - 0.32, x + 0.32], [y + 0.04, y + 0.32], [z - 0.52, z - 0.41], WOOD.felt, { r: 0.08, bevel: 0.02, axis: 'z' });
  }, { name: 'Tope trasero', sym: 0 });
}

const sideSteps = (P) => [
  { id: 'legF', name: 'Pata delantera', make: () => leg(P, true), host: { part: 'root', socket: 'legF' } },
  { id: 'legB', name: 'Pata trasera', make: () => leg(P, false), host: { part: 'root', socket: 'legB' } },
  { id: 'rail', name: 'Travesaño del asiento', make: () => seatRail(P), host: { part: 'legF', socket: 'rail' } },
  { id: 'bal1', name: 'Balaustre', make: () => baluster(P, 0), host: { part: 'rail', socket: 'bal1' } },
  { id: 'bal2', name: 'Balaustre', make: () => baluster(P, 1), host: { part: 'rail', socket: 'bal2' } },
  { id: 'arm', name: 'Apoyabrazos', make: () => armrest(P), host: { part: 'legF', socket: 'arm' } },
  { id: 'knob', name: 'Pomo', make: () => knob(P), host: { part: 'arm', socket: 'knob' } },
  { id: 'stop', name: 'Tope trasero', make: () => stop(P), host: { part: 'root', socket: 'stop' } },
];

// ----------------------------------------------------------------- C · asiento
function seat() {
  return woodRoot(BT, (b) => {
    box3(b, [-SEAT.x, SEAT.x - 0.02], [SEAT.y0, SEAT.y1], [SEAT.zb, SEAT.zf], WOOD.pine, {
      r: 0.1, bevel: 0.06,
      sockets: [
        { id: 'back', face: '+y', at: [0, SEAT.y1, BK.zc], pattern: 'hex', s: 0.7 },
        { id: 'cushion', face: '+y', at: [0, SEAT.y1, 0.6], pattern: 'duo', s: 0.8 },
      ],
    });
    box3(b, [-SEAT.x, SEAT.x - 0.02], [SEAT.y0, SEAT.y1], [SEAT.zf - 0.01, SEAT.z1], WOOD.oak, {
      r: 0.1, bevel: 0.05, sockets: [{ id: 'front', face: '+z', at: [0, SEAT.ym, SEAT.z1], pattern: 'key2', s: 0.4, ref: UP }],
    });
    box3(b, [-SEAT.x, SEAT.x - 0.02], [SEAT.y0, SEAT.y1], [SEAT.z0, SEAT.zb + 0.01], WOOD.oak, {
      r: 0.1, bevel: 0.05, sockets: [{ id: 'rear', face: '-z', at: [0, SEAT.ym, SEAT.z0], pattern: 'key3', s: 0.4, ref: UP }],
    });
  }, { name: 'Asiento', sym: 0 }, [{ id: 'mount', at: [-SEAT.x, SEAT.ym, 0], n: X, ref: UP, pattern: 'key2', s: 0.4, color: WOOD.pine }]);
}

function apron(front) {
  const z0 = front ? SEAT.z1 : SEAT.z0 - 0.32, z1 = front ? SEAT.z1 + 0.32 : SEAT.z0;
  const zs = front ? SEAT.z1 : SEAT.z0;
  return woodPart(BT, [0, SEAT.ym, zs], front ? Z : [0, 0, -1], UP, front ? 'key2' : 'key3', 0.4, WOOD.cherry, (b) => {
    // faldón con el borde de abajo festoneado (canónico z: u = x, v = y)
    const pts = [[-2.6, SEAT.y1], [2.6, SEAT.y1]];
    for (let i = 0; i <= 20; i++) { const u = 1 - i / 10; pts.push([u * 2.6, 4.0 + 0.3 * Math.abs(Math.sin(u * Math.PI * 1.5))]); }
    b.prism('z', pts, z0, z1, WOOD.cherry, 0.05);
  }, { name: front ? 'Faldón delantero' : 'Faldón trasero', sym: 0 });
}

// ----------------------------------------------------------------- D · respaldo
function backRail() {
  return woodRoot(BT, (b) => {
    box3(b, [-BK.x, BK.x], [BK.y0, BK.y1], [BK.z0, BK.z1], WOOD.walnut, {
      r: 0.15, bevel: 0.05,
      sockets: [
        { id: 'postL', face: '+y', at: [-BK.px, BK.y1, BK.zc], pattern: 'key2', s: 0.38 },
        { id: 'postR', face: '+y', at: [BK.px, BK.y1, BK.zc], pattern: 'key3', s: 0.38 },
        ...SPIN.map((x, i) => ({ id: `sp${i + 1}`, face: '+y', at: [x, BK.y1, BK.zc], pattern: 'quad', s: 0.36 })),
      ],
    });
  }, { name: 'Travesaño del respaldo', sym: 0 }, [{ at: [0, BK.y0, BK.zc], n: UP, pattern: 'hex', s: 0.7, color: WOOD.walnut }]);
}

function post(sx) {
  const x = sx * BK.px;
  return woodPart(BT, [x, BK.y1, BK.zc], UP, X, sx < 0 ? 'key2' : 'key3', 0.38, WOOD.oak, (b) => {
    box3(b, [x - BK.pw, x + BK.pw], [BK.y1, BK.top], [BK.zc - 0.4, BK.zc + 0.4], WOOD.oak, {
      r: 0.15, bevel: 0.05,
      sockets: sx < 0 ? [{ id: 'crest', face: '+y', at: [x, BK.top, BK.zc], pattern: 'mono', s: 0.38 }] : [],
    });
  }, { name: sx < 0 ? 'Parante izquierdo' : 'Parante derecho', sym: 0 });
}

function spindle(i) {
  const x = SPIN[i], z = BK.zc, y0 = BK.y1, y1 = BK.top - 0.02;
  return woodPart(BT, [x, y0, z], UP, X, 'quad', 0.36, WOOD.birch, (b) => {
    box3(b, [x - 0.36, x + 0.36], [y0, y0 + 0.4], [z - 0.36, z + 0.36], WOOD.birch, { r: 0.08, bevel: 0.03 });
    box3(b, [x - 0.36, x + 0.36], [y1 - 0.36, y1], [z - 0.36, z + 0.36], WOOD.birch, { r: 0.08, bevel: 0.03 });
    const m = (y0 + y1) / 2;
    b.lathe('y', [[0, y0 + 0.38], [0.24, y0 + 0.4], [0.3, y0 + 0.7], [0.18, m - 1.2], [0.28, m], [0.18, m + 1.2], [0.3, y1 - 0.7], [0.24, y1 - 0.38], [0, y1 - 0.36]], WOOD.birch, { center: [x, 0, z], seg: 20 });
  }, { name: 'Husillo del respaldo', sym: 90 });
}

function crest() {
  const x = -BK.px;
  return woodPart(BT, [x, BK.top, BK.zc], UP, X, 'mono', 0.38, WOOD.walnut, (b) => {
    // copete en arco (canónico z: u = x, v = y), con el zócalo del cojín en la cara de adelante
    const pts = [[-2.7, BK.top], [2.7, BK.top]];
    for (let i = 0; i <= 16; i++) { const u = 1 - (2 * i) / 16; pts.push([u * 2.7, BK.top + 0.9 + 0.35 * Math.cos((u * Math.PI) / 2)]); }
    b.slab('z', pts, BK.cz0, BK.cz1, WOOD.walnut, { bevel: 0.08, sockets: [
      { id: 'pillow', at: [0, BK.top + 0.55, BK.cz1], face: 'top', ref: UP, pattern: 'duo', s: 0.45 },
      { id: 'medal', at: [0, BK.top + 0.55, BK.cz0], face: 'bottom', ref: UP, pattern: 'key3', s: 0.4 },
    ] });
  }, { name: 'Copete', sym: 0 });
}

function medal() {
  const y = BK.top + 0.55, z = BK.cz0;
  return woodPart(BT, [0, y, z], [0, 0, -1], UP, 'key3', 0.4, WOOD.brass, (b) => {
    // medallón de bronce torneado en la cara de atrás del copete
    b.lathe('z', [[0, z - 0.2], [0.3, z - 0.18], [0.46, z - 0.1], [0.5, z - 0.02], [0.5, z], [0, z]], WOOD.brass, { center: [0, y, 0], seg: 32 });
  }, { name: 'Medallón', sym: 0 });
}

// ----------------------------------------------------------------- ensamblaje final
function stretcher() {
  const y = yStr, z = STR.z;
  return woodPart(BT, [-RK.xi, y, z], X, UP, 'key3', STR.s, WOOD.oakD, (b) => {
    for (const sx of [-1, 1]) {
      const [X0, X1] = xs(sx, RK.xi - 0.5, RK.xi);
      if (sx > 0) box3(b, [X0, X1], [y - 0.5, y + 0.5], [z - 0.5, z + 0.5], WOOD.oakD, { r: 0.12, bevel: 0.04, sockets: [{ id: 'right', face: '+x', at: [RK.xi, y, z], pattern: 'mono', s: STR.s, ref: UP }] });
      else box3(b, [X0, X1], [y - 0.5, y + 0.5], [z - 0.5, z + 0.5], WOOD.oakD, { r: 0.12, bevel: 0.04, axis: 'x' });
    }
    b.lathe('x', [[0, -RK.xi + 0.48], [0.3, -RK.xi + 0.48], [0.22, 0], [0.3, RK.xi - 0.48], [0, RK.xi - 0.48]], WOOD.oakD, { center: [0, y, z], seg: 20 });
  }, { name: 'Travesaño de los patines', sym: 0 });
}

function cushion() {
  const y = SEAT.y1;
  return woodPart(BT, [0, y, 0.6], UP, X, 'duo', 0.8, WOOD.fabric, (b) => {
    b.prism('y', roundRectPts(5.2, 3.7, 0.8, 0, -0.75), y, y + 0.6, WOOD.fabric, 0.24);
    for (const [x, z] of [[-1.3, 0], [1.3, 0], [-1.3, 1.6], [1.3, 1.6]]) b.lathe('y', [[0, y + 0.55], [0.16, y + 0.57], [0.11, y + 0.64], [0, y + 0.66]], WOOD.fabricL, { center: [x, 0, z], seg: 14 });
  }, { name: 'Almohadón', sym: 180 });
}

function pillow() {
  const y = BK.top + 0.55, z = BK.cz1;
  return woodPart(BT, [0, y, z], Z, UP, 'duo', 0.45, WOOD.cream, (b) => {
    b.prism('z', roundRectPts(3.6, 1.2, 0.5, 0, y), z, z + 0.5, WOOD.cream, 0.2);
  }, { name: 'Cojín de la cabeza', sym: 180 });
}

// ----------------------------------------------------------------- mecanismo: se mece rodando
const _m = [new THREE.Matrix4(), new THREE.Matrix4()];
function animate(L, deg) {
  const a = L.asm.A;
  if (!a || !a.parts.pillow) return; // se mece cuando está completa
  const phi = AMP * D2R * Math.sin(deg * D2R);
  // rueda sin deslizar: gira φ alrededor del centro del arco y el centro avanza R·φ
  const M = _m[0].makeTranslation(0, RK.R, RK.R * phi).multiply(_m[1].makeRotationX(phi)).multiply(new THREE.Matrix4().makeTranslation(0, -RK.R, 0));
  M.decompose(a.root.position, a.root.quaternion, a.root.scale);
}

const SHOW = { dir: [0.7, 0.5, 1] };
export const MECEDORA = {
  id: 'carp-mecedora',
  workshop: 'carpinteria',
  order: 10,
  name: 'Mecedora',
  subtitle: 'Cuatro conjuntos: dos laterales, el asiento y el respaldo. Se mece rodando sobre sus patines.',
  doneTitle: '¡MECEDORA TERMINADA!',
  assemblies: [
    // los laterales se arman mirándolos de costado (de frente al lateral, desde adentro: se ve el patín
    // entero y dónde va cada pieza), no de canto
    { id: 'A', tag: 'A', name: 'Lateral izquierdo', root: () => rocker(SIDES.A), zoom: 1.5, view: { front: [1, 0, 0] }, steps: sideSteps(SIDES.A) },
    { id: 'B', tag: 'B', name: 'Lateral derecho', root: () => rocker(SIDES.B), zoom: 1.5, view: { front: [-1, 0, 0] }, mount: { part: 'root', plug: 'mount' }, steps: sideSteps(SIDES.B) },
    {
      id: 'C', tag: 'C', name: 'Asiento', root: seat, zoom: 1.4, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'front', name: 'Faldón delantero', make: () => apron(true), host: { part: 'root', socket: 'front' } },
        { id: 'rear', name: 'Faldón trasero', make: () => apron(false), host: { part: 'root', socket: 'rear' } },
      ],
    },
    {
      id: 'D', tag: 'D', name: 'Respaldo', root: backRail, zoom: 1.4, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'postL', name: 'Parante izquierdo', make: () => post(-1), host: { part: 'root', socket: 'postL' } },
        { id: 'postR', name: 'Parante derecho', make: () => post(1), host: { part: 'root', socket: 'postR' } },
        ...SPIN.map((x, i) => ({ id: `sp${i + 1}`, name: 'Husillo', make: () => spindle(i), host: { part: 'root', socket: `sp${i + 1}` } })),
        { id: 'crest', name: 'Copete', make: crest, host: { part: 'postL', socket: 'crest' } },
        { id: 'medal', name: 'Medallón', make: medal, host: { part: 'crest', socket: 'medal' } },
      ],
    },
    {
      id: 'E', tag: 'E', name: 'Ensamblaje final', target: 'A', zoom: 1.8,
      steps: [
        { id: 'joinC', name: 'Asiento', assembly: 'C', host: { asm: 'A', part: 'rail', socket: 'seat' } },
        { id: 'stretcher', name: 'Travesaño de los patines', make: stretcher, host: { asm: 'A', part: 'root', socket: 'str' } },
        { id: 'joinB', name: 'Lateral derecho', assembly: 'B', host: { asm: 'A', part: 'stretcher', socket: 'right' } },
        { id: 'joinD', name: 'Respaldo', assembly: 'D', host: { asm: 'C', part: 'root', socket: 'back' } },
        { id: 'cushion', name: 'Almohadón', make: cushion, host: { asm: 'C', part: 'root', socket: 'cushion' } },
        { id: 'pillow', name: 'Cojín de la cabeza', make: pillow, host: { asm: 'D', part: 'crest', socket: 'pillow' } },
      ],
    },
  ],
  animate,
  crankRate: 90, // una ida y vuelta cada 4 s
  crankPeriod: 360,
  finale: furnitureFinale({ demo: 6 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 180 },
  shots: { center: [0, 5.5, 0] },
  thumb: { yaw: 36, pitch: 14 },
};
export const MECEDORA_GEOM = { RK, AMP, yB };
