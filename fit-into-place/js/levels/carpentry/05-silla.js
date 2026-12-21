// CARPINTERÍA 5 — SILLA
//
// Lo nuevo: DOS CONJUNTOS que se arman por separado y se unen. La base (asiento, patas y
// travesaños) se arma boca abajo; el respaldo (travesaño, parantes, lama y copete) se arma aparte.
// Al final el respaldo entra en el asiento, lo sujetan dos escuadras y se pone el almohadón.
//
// Marco U: el piso en y = 0, el asiento arriba a y = 5.6, el respaldo atrás (z < 0) hasta y = 12.6.
//   asiento     x ±3.6, y 4.8..5.6, z ±3.4
//   patas       1.2 × 1.2 en (±2.9, ±2.7), y 0..4.8
//   travesaños  laterales en y 1.4..2.1, con tacos en las patas de adelante (como el Banquito)
//   respaldo    travesaño inferior y 5.6..6.6, parantes y lama hasta 11.6, copete 11.6..12.6

import * as THREE from 'three';
import { roundRectPts } from '../../parts.js';
import { attachLocal, looseScrews, screwIn } from './screws.js';
import { WOOD, buildFrame, woodRoot, woodPart, box3, grain, screwFront, screwTop, furnitureFinale } from './wood.js';

const TOP = 5.6;
const BT = buildFrame(TOP);
const ST = { hx: 3.6, hz: 3.4, y0: 4.8 };
const LG = { x: 2.9, z: 2.7, hw: 0.6, s: 0.6 };
const SS = { y0: 1.4, y1: 2.1, hx: 0.5, s: 0.42, gap: 0.03 };
const CL = { y1: 2.6, len: 1.2, hx: 0.55, inset: 0.1 };
const BK = { z0: -3.3, z1: -2.1, hx: 2.7, y1: 6.6, post: 1.1, top: 11.6, cap: 12.6 };
const zB = (BK.z0 + BK.z1) / 2;
const X = [1, 0, 0], UP = [0, 1, 0], DOWN = [0, -1, 0];
const LEGS = [
  { id: 'leg1', sx: -1, sz: 1, pattern: 'key2', ref: X, name: 'Pata delantera izquierda' },
  { id: 'leg2', sx: 1, sz: 1, pattern: 'mono', ref: X, name: 'Pata delantera derecha' },
  { id: 'leg3', sx: 1, sz: -1, pattern: 'key3', ref: X, name: 'Pata trasera derecha' },
  { id: 'leg4', sx: -1, sz: -1, pattern: 'key2', ref: [-1, 0, 0], name: 'Pata trasera izquierda' },
];
const zIn = LG.z - LG.hw;
const cleatZ = zIn - CL.len / 2 + CL.inset;

// ----------------------------------------------------------------- A · asiento (raíz)
function seat() {
  return woodRoot(BT, (b) => {
    // un solo bloque con todos sus zócalos: abajo las patas, arriba el respaldo y el almohadón (antes
    // los de arriba iban en una tapa pegada al ras de la cara del asiento, que los tapaba)
    box3(b, [-ST.hx, ST.hx], [ST.y0, TOP], [-ST.hz, ST.hz], WOOD.pine, {
      r: 0.6, bevel: 0.12,
      sockets: [
        ...LEGS.map((l) => ({ id: l.id, face: '-y', at: [l.sx * LG.x, ST.y0, l.sz * LG.z], pattern: l.pattern, s: LG.s, ref: l.ref })),
        { id: 'back', face: '+y', at: [0, TOP, zB], pattern: 'hex', s: 0.8 },
        { id: 'cushion', face: '+y', at: [0, TOP, 0.65], pattern: 'quad', s: 0.8 },
      ],
    });
  }, { name: 'Asiento', sym: 0 });
}

function leg(l) {
  const cx = l.sx * LG.x, cz = l.sz * LG.z;
  const host = l.sz > 0 ? (l.sx < 0 ? 'left' : 'right') : null;
  return woodPart(BT, [cx, ST.y0, cz], DOWN, l.ref, l.pattern, LG.s, WOOD.oak, (b) => {
    box3(b, [cx - LG.hw, cx + LG.hw], [0.16, ST.y0], [cz - LG.hw, cz + LG.hw], WOOD.oak, { r: 0.16, bevel: 0.06 });
    box3(b, [cx - LG.hw + 0.06, cx + LG.hw - 0.06], [0, 0.18], [cz - LG.hw + 0.06, cz + LG.hw - 0.06], WOOD.felt, { r: 0.18, bevel: 0.04 });
    // las patas de atrás suben un poco con el respaldo: un remate redondeado arriba no, quedan al ras
    const zc = l.sz * cleatZ;
    const Zr = [zc - CL.len / 2, zc + CL.len / 2];
    if (host) {
      box3(b, [cx - CL.hx, cx + CL.hx], [SS.y1, CL.y1], Zr, WOOD.walnut, {
        r: 0.1, bevel: 0.04,
        sockets: [{ id: host, face: '-y', at: [cx, SS.y1, zc], pattern: 'key3', s: SS.s }],
      });
    } else box3(b, [cx - CL.hx, cx + CL.hx], [SS.y1 + 0.02, CL.y1], Zr, WOOD.walnut, { r: 0.1, bevel: 0.04 });
  }, { name: l.name, sym: 0 });
}

function sideStretcher(sx) {
  const x = sx * LG.x;
  return woodPart(BT, [x, SS.y1, cleatZ], DOWN, X, 'key3', SS.s, WOOD.oakD, (b) => {
    box3(b, [x - SS.hx, x + SS.hx], [SS.y0, SS.y1], [-zIn + SS.gap, zIn - SS.gap], WOOD.oakD, { r: 0.1 });
  }, { name: sx < 0 ? 'Travesaño izquierdo' : 'Travesaño derecho', sym: 0 });
}

// ----------------------------------------------------------------- B · respaldo
function backRail() {
  const m = woodRoot(BT, (b) => {
    box3(b, [-BK.hx, BK.hx], [TOP, BK.y1], [BK.z0, BK.z1], WOOD.walnut, {
      r: 0.15,
      sockets: [
        { id: 'postL', face: '+y', at: [-BK.hx + BK.post / 2, BK.y1, zB], pattern: 'tri', s: 0.5 },
        { id: 'postR', face: '+y', at: [BK.hx - BK.post / 2, BK.y1, zB], pattern: 'quad', s: 0.5 },
        { id: 'slat', face: '+y', at: [0, BK.y1, zB], pattern: 'key2', s: 0.5 },
      ],
    });
  }, { name: 'Travesaño del respaldo', sym: 0 }, [{ at: [0, TOP, zB], n: UP, pattern: 'hex', s: 0.8, color: WOOD.walnut }]);
  // dos tornillos grandes en la cara de arriba del travesaño (entre la lama y los parantes): al unir
  // el respaldo, el destornillador lo atornilla al asiento, bien a la vista
  const L = (p) => new THREE.Vector3(...p).applyMatrix4(BT).toArray();
  const D = new THREE.Vector3(...UP).transformDirection(BT).toArray();
  return attachLocal(m, [-1.22, 1.22].map((x) => ({ p: L([x, BK.y1, zB]), d: D, r: 0.2 })));
}

function post(sx) {
  const x = sx * (BK.hx - BK.post / 2);
  return woodPart(BT, [x, BK.y1, zB], UP, X, sx < 0 ? 'tri' : 'quad', 0.5, WOOD.oak, (b) => {
    box3(b, [x - BK.post / 2, x + BK.post / 2], [BK.y1, BK.top], [BK.z0 + 0.03, BK.z1 - 0.03], WOOD.oak, {
      r: 0.15,
      sockets: sx < 0 ? [{ id: 'cap', face: '+y', at: [x, BK.top, zB], pattern: 'key3', s: 0.5 }] : [],
    });
  }, { name: sx < 0 ? 'Parante izquierdo' : 'Parante derecho', sym: sx < 0 ? 120 : 90 });
}

function slat() {
  return woodPart(BT, [0, BK.y1, zB], UP, X, 'key2', 0.5, WOOD.birch, (b) => {
    // lama con cintura (más angosta al medio)
    const pts = [];
    const H = BK.top - 0.02 - BK.y1, w0 = 0.85, w1 = 0.6;
    for (let i = 0; i <= 12; i++) { const v = i / 12; pts.push([w0 - (w0 - w1) * Math.sin(v * Math.PI), BK.y1 + v * H]); }
    const outline = [...pts.map(([w, y]) => [w, y]), ...pts.reverse().map(([w, y]) => [-w, y])];
    b.prism('z', outline, BK.z0 + 0.2, BK.z1 - 0.2, WOOD.birch, 0.06);
  }, { name: 'Lama', sym: 0 });
}

function crest() {
  const x = -(BK.hx - BK.post / 2);
  return woodPart(BT, [x, BK.top, zB], UP, X, 'key3', 0.5, WOOD.walnut, (b) => {
    const pts = [[-BK.hx - 0.3, BK.top], [BK.hx + 0.3, BK.top]];
    for (let i = 0; i <= 16; i++) { const u = 1 - (2 * i) / 16; pts.push([u * (BK.hx + 0.3), BK.cap - 0.35 + 0.35 * Math.cos(u * Math.PI / 2)]); }
    b.prism('z', pts, BK.z0 - 0.05, BK.z1 + 0.05, WOOD.walnut, 0.08);
    for (const sx of [-1, 1]) screwFront(b, sx * (BK.hx - BK.post / 2), BK.top + 0.45, BK.z1 + 0.05, 1, 0.12);
  }, { name: 'Copete', sym: 0 });
}

// ----------------------------------------------------------------- C · unión final
function cushion() {
  return woodPart(BT, [0, TOP, 0.65], UP, X, 'quad', 0.8, WOOD.fabric, (b) => {
    const pts = roundRectPts(6.4, 5.1, 1.0, 0, -0.65);
    b.prism('y', pts, TOP, TOP + 0.55, WOOD.fabric, 0.22);
    // botones del capitoné
    for (const [x, z] of [[-1.6, -0.6], [1.6, -0.6], [0, 0.65], [-1.6, 1.9], [1.6, 1.9]]) b.lathe('y', [[0, TOP + 0.5], [0.17, TOP + 0.52], [0.12, TOP + 0.6], [0, TOP + 0.62]], WOOD.fabricL, { center: [x, 0, z], seg: 14 });
  }, { name: 'Almohadón', sym: 90 });
}

const legStep = (l) => ({ id: l.id, name: l.name, make: () => leg(l), host: { part: 'root', socket: l.id } });

export const SILLA = {
  id: 'carp-silla',
  workshop: 'carpinteria',
  order: 5,
  name: 'Silla',
  subtitle: 'Base y respaldo se arman por separado y se unen al final.',
  doneTitle: '¡SILLA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Base', root: seat, zoom: 1.5, showFlip: 180,
      steps: [
        ...LEGS.map(legStep),
        { id: 'ssL', name: 'Travesaño izquierdo', make: () => sideStretcher(-1), host: { part: 'leg1', socket: 'left' } },
        { id: 'ssR', name: 'Travesaño derecho', make: () => sideStretcher(1), host: { part: 'leg2', socket: 'right' } },
      ],
    },
    {
      id: 'B', tag: 'B', name: 'Respaldo', root: backRail, zoom: 1.4, showFlip: 180, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'postL', name: 'Parante izquierdo', make: () => post(-1), host: { part: 'root', socket: 'postL' } },
        { id: 'postR', name: 'Parante derecho', make: () => post(1), host: { part: 'root', socket: 'postR' } },
        { id: 'slat', name: 'Lama', make: slat, host: { part: 'root', socket: 'slat' } },
        { id: 'crest', name: 'Copete', make: crest, host: { part: 'postL', socket: 'cap' } },
      ],
    },
    {
      id: 'C', tag: 'C', name: 'Ensamblaje final', target: 'A', zoom: 1.8,
      steps: [
        { id: 'joinB', name: 'Respaldo', assembly: 'B', host: { asm: 'A', part: 'root', socket: 'back' } },
        // el almohadón baja translúcido: tapa todo el asiento y no dejaría ver la boca
        { id: 'cushion', name: 'Almohadón', make: cushion, host: { asm: 'A', part: 'root', socket: 'cushion' }, ghost: true },
      ],
    },
  ],
  restFlip: 180,
  // unir el respaldo: el destornillador ajusta sus dos tornillos contra el asiento
  live: {
    joinB: (k) => {
      const r = k.L.asm.B && k.L.asm.B.root;
      if (!r || !r.userData.screws) return null;
      looseScrews(r);
      return screwIn({ ...k, mesh: r });
    },
  },
  // el ensamblaje final ya queda derecho (el respaldo va arriba): la cinemática no la da vuelta
  finale: furnitureFinale({ flip: false, pre: 180 }),
  exploreMotor: 0,
  shots: { center: [0, 4, 0] },
  thumb: { yaw: 34, pitch: 16 },
};
