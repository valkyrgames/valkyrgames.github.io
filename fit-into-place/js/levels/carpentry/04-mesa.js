// CARPINTERÍA 4 — MESA PEQUEÑA
//
// Una mesa de cuatro patas torneadas en cuadro. Lo nuevo: el primer SUBCONJUNTO. La estructura
// inferior (marco, patas y travesaños) se arma aparte, en su propia mesa, y entra entera debajo
// del tablero con un solo encastre. Después se ponen los regatones.
//
// Marco U (todo se arma boca abajo, como el Banquito): el piso en y = 0, el tablero arriba.
//   tablero     x ±5.5, y 6.2..7.0, z ±3.6
//   marco       faldones y 5.0..6.2 (anillo de 0.7) + barra central (recibe el tablero) + tacos en
//               las esquinas, donde entran las patas
//   patas       centro (±4.1, ±2.2), cuadradas de 1.4 arriba, se afinan a 1.0 abajo
//   travesaños  laterales (a lo largo de z) en y 1.2..1.9 con tacos como el Banquito; el central
//               (a lo largo de x) cuelga debajo de los laterales, a media madera.

import * as THREE from 'three';
import { roundRectPts } from '../../parts.js';
import { WOOD, buildFrame, woodRoot, woodPart, box3, grain, screwTop, furnitureFinale } from './wood.js';

const TOP = 7.0;
const BT = buildFrame(TOP);
const TB = { hx: 5.5, hz: 3.6, y0: 6.2 };
const MK = { hx: 4.8, hz: 2.9, t: 0.7, y0: 5.0, bar: 0.8 };
const LG = { x: 4.1, z: 2.2, hw: 0.7, hwB: 0.5, s: 0.65, y3: 3.6, foot: 0.8, pad: 0.2 };
const SS = { y0: 1.2, y1: 1.9, hx: 0.5, s: 0.42, gap: 0.03 };
const CL = { y1: 2.4, len: 1.2, hx: 0.55, inset: 0.1 };
const CS = { y0: 0.7, hz: 0.45 };
const X = [1, 0, 0], UP = [0, 1, 0], DOWN = [0, -1, 0];
const LEGS = [
  { id: 'leg1', sx: -1, sz: 1, pattern: 'key2', ref: X, name: 'Pata delantera izquierda' },
  { id: 'leg2', sx: 1, sz: 1, pattern: 'mono', ref: X, name: 'Pata delantera derecha' },
  { id: 'leg3', sx: 1, sz: -1, pattern: 'key3', ref: X, name: 'Pata trasera derecha' },
  { id: 'leg4', sx: -1, sz: -1, pattern: 'key2', ref: [-1, 0, 0], name: 'Pata trasera izquierda' },
];
// media anchura de la pata a una altura y (cuadrada de 1.4 arriba, se afina hasta 1.0 en el pie)
const hwAt = (y) => (y >= LG.y3 ? LG.hw : y <= LG.foot ? LG.hwB : LG.hwB + ((LG.hw - LG.hwB) * (y - LG.foot)) / (LG.y3 - LG.foot));
const zIn = (y) => LG.z - hwAt(y); // cara interior (hacia z = 0) de las patas
const cleatZ = zIn(SS.y1) - CL.len / 2 + CL.inset; // centro del taco (y del zócalo)

// ----------------------------------------------------------------- tablero (raíz)
function tabletop() {
  return woodRoot(BT, (b) => {
    box3(b, [-TB.hx, TB.hx], [TB.y0, TOP], [-TB.hz, TB.hz], WOOD.pine, {
      r: 0.5, bevel: 0.12,
      sockets: [{ id: 'frame', face: '-y', at: [0, TB.y0, 0], pattern: 'key3', s: 0.9 }],
    });
    grain(b, [-TB.hx + 0.4, TB.hx - 0.4], [-TB.hz + 0.4, TB.hz - 0.4], TOP, 21, 10);
    for (const z of [-1.2, 1.2]) box3(b, [-TB.hx + 0.35, TB.hx - 0.35], [TOP - 0.006, TOP + 0.008], [z - 0.025, z + 0.025], WOOD.seam, { r: 0.006, bevel: 0.003 });
  }, { name: 'Tablero', sym: 0 });
}

// ----------------------------------------------------------------- marco (raíz del subconjunto)
function frame() {
  return woodRoot(BT, (b) => {
    const y = [MK.y0, TB.y0];
    // faldones entre los tacos de las esquinas (los tacos llevan los zócalos de las patas)
    const xi = LG.x - LG.hw - 0.01, zi = LG.z - LG.hw - 0.01;
    box3(b, [-xi, xi], y, [MK.hz - MK.t, MK.hz], WOOD.oakD, { r: 0.1 });
    box3(b, [-xi, xi], y, [-MK.hz, -MK.hz + MK.t], WOOD.oakD, { r: 0.1 });
    box3(b, [-MK.hx, -MK.hx + MK.t], y, [-zi, zi], WOOD.oakD, { r: 0.1 });
    box3(b, [MK.hx - MK.t, MK.hx], y, [-zi, zi], WOOD.oakD, { r: 0.1 });
    // barra central: recibe el tablero
    box3(b, [-MK.bar, MK.bar], [MK.y0 + 0.4, TB.y0], [-MK.hz + MK.t, MK.hz - MK.t], WOOD.walnut, { r: 0.1 });
    // tacos de las esquinas (las patas entran por abajo)
    for (const l of LEGS) {
      const cx = l.sx * LG.x, cz = l.sz * LG.z;
      box3(b, [cx - LG.hw, cx + LG.hw], [MK.y0 - 0.01, TB.y0], [cz - LG.hw, cz + LG.hw], WOOD.walnut, {
        r: 0.12,
        sockets: [{ id: l.id, face: '-y', at: [cx, MK.y0 - 0.01, cz], pattern: l.pattern, s: LG.s, ref: l.ref }],
      });
    }
    // tornillos de ensamble en la barra
    for (const z of [-1.4, 1.4]) screwTop(b, 0, TB.y0, z, 1, 0.16);
  }, { name: 'Marco', sym: 0 }, [{ at: [0, TB.y0, 0], n: DOWN, pattern: 'key3', s: 0.9, color: WOOD.walnut }]);
}

// ----------------------------------------------------------------- patas
function frustum(cx, cz, y0, y1, h0, h1, color) {
  const g = new THREE.CylinderGeometry(h1 * Math.SQRT2, h0 * Math.SQRT2, y1 - y0, 4, 1).toNonIndexed();
  g.rotateY(Math.PI / 4);
  g.translate(cx, (y0 + y1) / 2, cz);
  g.computeVertexNormals();
  return g;
}

function leg(l) {
  const cx = l.sx * LG.x, cz = l.sz * LG.z;
  const host = l.sz > 0 ? (l.sx < 0 ? 'left' : 'right') : null; // patas de adelante: taco con zócalo
  const y0 = MK.y0 - 0.01;
  return woodPart(BT, [cx, y0, cz], DOWN, l.ref, l.pattern, LG.s, WOOD.oak, (b) => {
    box3(b, [cx - LG.hw, cx + LG.hw], [LG.y3, y0], [cz - LG.hw, cz + LG.hw], WOOD.oak, { r: 0.15 });
    b.add(frustum(cx, cz, LG.foot, LG.y3, LG.hwB, LG.hw), WOOD.oak);
    // anillo tallado donde empieza a afinarse
    box3(b, [cx - LG.hw - 0.04, cx + LG.hw + 0.04], [LG.y3 - 0.05, LG.y3 + 0.18], [cz - LG.hw - 0.04, cz + LG.hw + 0.04], WOOD.walnut, { r: 0.18, bevel: 0.04 });
    // pie: recibe el regatón
    box3(b, [cx - LG.hwB, cx + LG.hwB], [LG.pad, LG.foot], [cz - LG.hwB, cz + LG.hwB], WOOD.oak, {
      r: 0.12,
      sockets: [{ id: 'foot', face: '-y', at: [cx, LG.pad, cz], pattern: 'quad', s: 0.42 }],
    });
    // taco del travesaño lateral, en la cara interior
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

// ----------------------------------------------------------------- travesaños
function sideStretcher(sx) {
  const x = sx * LG.x;
  return woodPart(BT, [x, SS.y1, cleatZ], DOWN, X, 'key3', SS.s, WOOD.oakD, (b) => {
    const e0 = zIn(SS.y0) - SS.gap, e1 = zIn(SS.y1) - SS.gap;
    // canónico x: u = -z, v = y
    const pts = [[-e0, SS.y0], [e0, SS.y0], [e1, SS.y1], [-e1, SS.y1]];
    b.slab('x', pts, x - SS.hx, x + SS.hx, WOOD.oakD, {
      sockets: [], bevel: 0.05,
    });
    // zócalo de abajo, al medio (recibe el travesaño central): un taco bajo el travesaño
    box3(b, [x - SS.hx, x + SS.hx], [SS.y0 - 0.5, SS.y0 + 0.02], [-0.65, 0.65], WOOD.walnut, {
      r: 0.1, bevel: 0.04,
      sockets: sx < 0 ? [{ id: 'mid', face: '-y', at: [x, SS.y0 - 0.5, 0], pattern: 'tri', s: 0.42 }] : [],
    });
  }, { name: sx < 0 ? 'Travesaño izquierdo' : 'Travesaño derecho', sym: 0 });
}

function centerStretcher() {
  const y1 = SS.y0 - 0.5;
  const xr = LG.x + SS.hx;
  return woodPart(BT, [-LG.x, y1, 0], DOWN, X, 'tri', 0.42, WOOD.oak, (b) => {
    // canónico z: u = x, v = y; arco suave abajo
    const pts = [[-xr, y1], [-xr, y1 - 0.55]];
    for (let i = 1; i < 14; i++) { const u = -1 + (2 * i) / 14; pts.push([u * (xr - 0.6), y1 - 0.55 + 0.18 * (1 - u * u)]); }
    pts.push([xr, y1 - 0.55], [xr, y1]);
    b.prism('z', pts, -CS.hz, CS.hz, WOOD.oak, 0.05);
  }, { name: 'Travesaño central', sym: 0 });
}

// ----------------------------------------------------------------- regatones
function footCap(l) {
  const cx = l.sx * LG.x, cz = l.sz * LG.z;
  return woodPart(BT, [cx, LG.pad, cz], DOWN, X, 'quad', 0.42, WOOD.felt, (b) => {
    box3(b, [cx - LG.hwB - 0.04, cx + LG.hwB + 0.04], [0, LG.pad], [cz - LG.hwB - 0.04, cz + LG.hwB + 0.04], WOOD.felt, { r: 0.18, bevel: 0.05 });
  }, { name: 'Regatón', sym: 90 });
}

const SHOW = { dir: [0.5, -0.6, 1] };
const legStep = (l) => ({ id: l.id, name: l.name, make: () => leg(l), host: { part: 'root', socket: l.id } });
const capStep = (l) => ({ id: `cap${l.id.slice(3)}`, name: 'Regatón', make: () => footCap(l), host: { asm: 'S', part: l.id, socket: 'foot' } });

export const MESA = {
  id: 'carp-mesa',
  workshop: 'carpinteria',
  order: 4,
  name: 'Mesa pequeña',
  subtitle: 'Una mesa con su estructura inferior armada aparte.',
  doneTitle: '¡MESA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Mesa pequeña', root: tabletop, zoom: 1.6, showFlip: 180,
      steps: [
        {
          id: 'frame', name: 'Estructura inferior', host: { part: 'root', socket: 'frame' },
          sub: {
            id: 'S', kind: 'estructura', name: 'Estructura inferior', root: frame, mount: { part: 'root', plug: 'mount' }, show: SHOW, showDur: 2.4, showFlip: 180, // armada boca abajo: al terminarla se da vuelta
            steps: [
              ...LEGS.map(legStep),
              { id: 'ssL', name: 'Travesaño izquierdo', make: () => sideStretcher(-1), host: { part: 'leg1', socket: 'left' } },
              { id: 'ssR', name: 'Travesaño derecho', make: () => sideStretcher(1), host: { part: 'leg2', socket: 'right' } },
              { id: 'cs', name: 'Travesaño central', make: centerStretcher, host: { part: 'ssL', socket: 'mid' } },
            ],
          },
        },
        ...LEGS.map(capStep),
      ],
    },
  ],
  restFlip: 180,
  finale: furnitureFinale({ flip: true }),
  exploreMotor: 0,
  shots: { center: [0, 3.5, 0] },
  thumb: { yaw: 32, pitch: 20 },
};
