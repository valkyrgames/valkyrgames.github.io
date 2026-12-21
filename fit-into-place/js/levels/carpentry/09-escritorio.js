// CARPINTERÍA 9 — ESCRITORIO
//
// Un escritorio con cajonera a la derecha: el mueble de la cajonera (con sus regatones y cuatro
// correderas), un apoyapiés, dos cajones que se arman aparte (bandeja, organizador, frente, tirador
// y portaetiqueta) y entran deslizando sobre las correderas; después el tablero, el panel trasero,
// el lateral izquierdo con sus regatones, un pasacables y un lapicero.
// Lo nuevo: cajones como subconjuntos, correderas y tiradores. Los cajones abren y cierran.
//
// Marco U (se arma derecho, B = U): el piso en y = 0, el frente mira a +z.
//   cajonera   x 2.6..7.0, y 0.4..7.0, z ±2.6 (laterales de 0.55; hueco x 3.15..6.45)
//              hueco de abajo y 0.9..3.7, travesaño 3.7..4.1, hueco de arriba 4.1..6.5
//   cajones    bandeja x 3.42..6.18, z -2.1..2.05 · frente x 3.17..6.43, z 2.05..2.55
//   tablero    x ±7.2, y 7.0..7.5, z ±2.7 · lateral izquierdo x -7..-6, y 0.4..7.0

import { roundRectPts } from '../../parts.js';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, furnitureFinale, hingePose, swing } from './wood.js';

const BT = UPRIGHT;
const CB = { x0: 2.6, x1: 7.0, xi0: 3.15, xi1: 6.45, y0: 0.4, yb: 0.9, yt: 6.5, y1: 7.0, z: 2.6, zb: -2.1 };
const XC = (CB.xi0 + CB.xi1) / 2; // 4.8: eje de los cajones
const BAYS = [
  { id: 'D1', y0: 0.9, y1: 3.7, wall: 3.2, run: [1.7, 2.6], runL: 'key2', runR: 'key3', mount: 'key3', front: 'key2', handle: 'mono', label: 'key3', org: 'key2', ord: 'de abajo' },
  { id: 'D2', y0: 4.1, y1: 6.5, wall: 6.0, run: [4.9, 5.8], runL: 'mono', runR: 'key2', mount: 'mono', front: 'key3', handle: 'key2', label: 'mono', org: 'key3', ord: 'de arriba' },
];
const TR = { x0: 3.42, x1: 6.18, t: 0.5, z0: -2.1, z1: 2.05, zf: 1.55, bt: 0.5 };
const FR = { x0: 3.17, x1: 6.43, z0: 2.05, z1: 2.55 };
const RUN = { x0: 3.17, z0: -2.05, z1: 1.95, s: 0.4 };
const TOP = { x: 7.2, y0: 7.0, y1: 7.5, z: 2.7, s: 0.6 };
const LP = { x0: -7.0, x1: -6.0, z: 2.4, s: 0.45 };
const FT = { y0: 1.2, y1: 2.0, hz: 0.4, s: 0.4 };
const MD = { z0: -2.4, z1: -2.1, zc: -1.4, y0: 3.0, yc: 6.4, s: 0.45 };
const GROM = [-4.0, -1.8], PEN = [5.6, -1.6];
const OUT = 2.2; // cuánto salen los cajones
const UP = [0, 1, 0], DOWN = [0, -1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const bayY = (B) => (B.y0 + B.wall) / 2 + 0.3; // altura del encastre trasero y del frente

// ----------------------------------------------------------------- cajonera (raíz)
const LEV_C = [[3.1, 2.1], [6.5, 2.1], [6.5, -2.1], [3.1, -2.1]];
function carcass() {
  return woodRoot(BT, (b) => {
    // piso con los regatones abajo
    box3(b, [CB.x0, CB.x1], [CB.y0, CB.yb], [-CB.z, CB.z], WOOD.oak, {
      r: 0.12, bevel: 0.05,
      sockets: LEV_C.map(([x, z], i) => ({ id: `lc${i + 1}`, face: '-y', at: [x, CB.y0, z], pattern: 'quad', s: 0.4 })),
    });
    // laterales: correderas adentro; el izquierdo lleva el apoyapiés afuera
    box3(b, [CB.x0, CB.xi0], [CB.yb, CB.yt], [-CB.z, CB.z], WOOD.oak, {
      r: 0.1, bevel: 0.05,
      sockets: [{ id: 'foot', face: '-x', at: [CB.x0, (FT.y0 + FT.y1) / 2, 0], pattern: 'key3', s: FT.s, ref: UP }],
    });
    box3(b, [CB.xi1, CB.x1], [CB.yb, CB.yt], [-CB.z, CB.z], WOOD.oak, { r: 0.1, bevel: 0.05, axis: 'x' });
    // fondo: recibe el encastre trasero de cada cajón
    box3(b, [CB.xi0, CB.xi1], [CB.yb, CB.yt], [-CB.z, CB.zb], WOOD.oakD, {
      r: 0.05, bevel: 0.04,
      sockets: BAYS.map((B) => ({ id: B.id, face: '+z', at: [XC, bayY(B), CB.zb], pattern: B.mount, s: 0.45, ref: UP })),
    });
    // techo: recibe el tablero
    box3(b, [CB.x0, CB.x1], [CB.yt, CB.y1], [-CB.z, CB.z], WOOD.oak, {
      r: 0.12, bevel: 0.05,
      sockets: [{ id: 'top', face: '+y', at: [XC, CB.y1, 0], pattern: 'key2', s: TOP.s }],
    });
    // travesaño entre los cajones
    box3(b, [CB.xi0, CB.xi1], [3.7, 4.1], [2.0, CB.z], WOOD.oakD, { r: 0.05, bevel: 0.03 });
  }, { name: 'Cajonera', sym: 0 });
}

function leveler(x, z, y0, id) {
  return woodPart(BT, [x, y0, z], DOWN, X, 'quad', 0.4, WOOD.felt, (b) => {
    b.lathe('y', [[0, 0], [0.42, 0], [0.45, 0.06], [0.36, 0.14], [0.36, y0], [0, y0]], WOOD.steelD, { center: [x, 0, z], seg: 24 });
    b.lathe('y', [[0, -0.001], [0.4, -0.001], [0.42, 0.05], [0, 0.05]], WOOD.felt, { center: [x, 0, z], seg: 24 });
  }, { name: 'Regatón', sym: 90 });
}

function runner(B, sx) {
  // corredera: va atornillada al costado de la bandeja y corre sobre la guía fija del mueble
  const xs = sx < 0 ? TR.x0 : TR.x1, xo = sx < 0 ? RUN.x0 : CB.xi0 + CB.xi1 - RUN.x0, yc = (B.run[0] + B.run[1]) / 2;
  const X0 = Math.min(xs, xo), X1 = Math.max(xs, xo);
  return woodPart(BT, [xs, yc, 0], [sx, 0, 0], UP, sx < 0 ? B.runL : B.runR, RUN.s, WOOD.steel, (b) => {
    box3(b, [X0, X1], B.run, [RUN.z0, RUN.z1], WOOD.steel, { r: 0.06, bevel: 0.03, axis: 'z' });
    // canal de la corredera
    const xc = (X0 + X1) / 2;
    box3(b, [xc - 0.05, xc + 0.05], [yc - 0.1, yc + 0.1], [RUN.z0 - 0.01, RUN.z1 + 0.01], WOOD.steelD, { r: 0.03, bevel: 0.01, axis: 'z' });
  }, { name: 'Corredera', sym: 0 });
}

function footrest() {
  return woodPart(BT, [CB.x0, (FT.y0 + FT.y1) / 2, 0], [-1, 0, 0], UP, 'key3', FT.s, WOOD.walnut, (b) => {
    box3(b, [LP.x1 + 0.02, CB.x0], [FT.y0, FT.y1], [-FT.hz, FT.hz], WOOD.walnut, { r: 0.2, bevel: 0.06, axis: 'x' });
    // goma antideslizante arriba
    box3(b, [LP.x1 + 0.6, CB.x0 - 0.6], [FT.y1 - 0.01, FT.y1 + 0.04], [-FT.hz + 0.12, FT.hz - 0.12], WOOD.felt, { r: 0.08, bevel: 0.015 });
  }, { name: 'Apoyapiés', sym: 0 });
}

// ----------------------------------------------------------------- cajones (subconjuntos)
function tray(B) {
  const yb = B.y0 + 0.02, yw = yb + TR.bt;
  return woodRoot(BT, (b) => {
    // piso de la bandeja: recibe el organizador
    box3(b, [TR.x0, TR.x1], [yb, yw], [TR.z0, TR.z1], WOOD.birch, {
      r: 0.06, bevel: 0.04,
      sockets: [{ id: 'org', face: '+y', at: [XC, yw, -0.5], pattern: B.org, s: 0.45 }],
    });
    // costados y contrafrente
    const yr = (B.run[0] + B.run[1]) / 2;
    box3(b, [TR.x0, TR.x0 + TR.t], [yw - 0.01, B.wall], [TR.z0, TR.zf], WOOD.birch, { r: 0.05, bevel: 0.03, sockets: [{ id: 'runL', face: '-x', at: [TR.x0, yr, 0], pattern: B.runL, s: RUN.s, ref: UP }] });
    box3(b, [TR.x1 - TR.t, TR.x1], [yw - 0.01, B.wall], [TR.z0, TR.zf], WOOD.birch, { r: 0.05, bevel: 0.03, sockets: [{ id: 'runR', face: '+x', at: [TR.x1, yr, 0], pattern: B.runR, s: RUN.s, ref: UP }] });
    box3(b, [TR.x0 + TR.t - 0.01, TR.x1 - TR.t + 0.01], [yw - 0.01, B.wall], [TR.z0, TR.z0 + TR.t + 0.2], WOOD.birch, { r: 0.05, bevel: 0.03 });
    // frente interior: recibe el frente del cajón
    box3(b, [TR.x0, TR.x1], [yw - 0.01, B.wall], [TR.zf, TR.z1], WOOD.birch, {
      r: 0.05, bevel: 0.03,
      sockets: [{ id: 'front', face: '+z', at: [XC, bayY(B), TR.z1], pattern: B.front, s: 0.45, ref: UP }],
    });
  }, { name: 'Bandeja del cajón', sym: 0 }, [{ id: 'mount', at: [XC, bayY(B), TR.z0], n: Z, ref: UP, pattern: B.mount, s: 0.45, color: WOOD.birch }]);
}

function organizer(B) {
  const y0 = B.y0 + 0.02 + TR.bt, h = Math.min(0.85, B.wall - y0 - 0.15);
  const X0 = XC - 0.8, X1 = XC + 0.8, Z0 = -1.4, Z1 = 0.4;
  return woodPart(BT, [XC, y0, -0.5], UP, X, B.org, 0.45, WOOD.cherry, (b) => {
    box3(b, [X0, X1], [y0, y0 + 0.16], [Z0, Z1], WOOD.cherry, { r: 0.12, bevel: 0.03 });
    const w = 0.1;
    box3(b, [X0, X0 + w], [y0 + 0.15, y0 + h], [Z0, Z1], WOOD.cherry, { r: 0.04, bevel: 0.02 });
    box3(b, [X1 - w, X1], [y0 + 0.15, y0 + h], [Z0, Z1], WOOD.cherry, { r: 0.04, bevel: 0.02 });
    box3(b, [X0 + w - 0.01, X1 - w + 0.01], [y0 + 0.15, y0 + h], [Z0, Z0 + w], WOOD.cherry, { r: 0.03, bevel: 0.02 });
    box3(b, [X0 + w - 0.01, X1 - w + 0.01], [y0 + 0.15, y0 + h], [Z1 - w, Z1], WOOD.cherry, { r: 0.03, bevel: 0.02 });
    // divisores
    box3(b, [XC - 0.04, XC + 0.04], [y0 + 0.15, y0 + h - 0.08], [Z0 + w - 0.01, Z1 - w + 0.01], WOOD.oakD, { r: 0.02, bevel: 0.01 });
    box3(b, [X0 + w - 0.01, XC - 0.03], [y0 + 0.15, y0 + h - 0.08], [-0.54, -0.46], WOOD.oakD, { r: 0.02, bevel: 0.01 });
  }, { name: 'Organizador', sym: 0 });
}

function front(B) {
  const yc = bayY(B), y0 = B.y0 + 0.02, y1 = B.y1 - 0.02;
  const hy = B.id === 'D1' ? 2.1 : 5.1, ly = B.id === 'D1' ? 3.1 : 6.0;
  return woodPart(BT, [XC, yc, TR.z1], Z, UP, B.front, 0.45, WOOD.walnut, (b) => {
    box3(b, [FR.x0, FR.x1], [y0, y1], [FR.z0, FR.z1], WOOD.walnut, {
      r: 0.12, bevel: 0.06,
      sockets: [
        { id: 'handle', face: '+z', at: [XC, hy, FR.z1], pattern: B.handle, s: 0.45, ref: UP },
        { id: 'label', face: '+z', at: [XC, ly, FR.z1], pattern: B.label, s: 0.32, ref: UP },
      ],
    });
  }, { name: 'Frente del cajón', sym: 0 });
}

function handle(B) {
  const y = B.id === 'D1' ? 2.1 : 5.1, z = FR.z1;
  return woodPart(BT, [XC, y, z], Z, UP, B.handle, 0.45, WOOD.brass, (b) => {
    b.prism('z', roundRectPts(1.9, 0.78, 0.3, XC, y), z, z + 0.1, WOOD.brass, 0.03);
    b.pipe([[XC - 0.7, y, z + 0.08], [XC - 0.7, y, z + 0.38], [XC - 0.5, y, z + 0.5], [XC + 0.5, y, z + 0.5], [XC + 0.7, y, z + 0.38], [XC + 0.7, y, z + 0.08]], 0.09, WOOD.brass, { seg: 36, radial: 12 });
  }, { name: 'Tirador', sym: 0 });
}

function label(B) {
  const y = B.id === 'D1' ? 3.1 : 6.0, z = FR.z1;
  return woodPart(BT, [XC, y, z], Z, UP, B.label, 0.32, WOOD.brass, (b) => {
    b.prism('z', roundRectPts(1.3, 0.62, 0.1, XC, y), z, z + 0.08, WOOD.brass, 0.02);
    b.prism('z', roundRectPts(1.0, 0.4, 0.05, XC, y), z + 0.07, z + 0.1, WOOD.cream, 0.01);
  }, { name: 'Portaetiqueta', sym: 0 });
}

const drawerStep = (B) => ({
  id: B.id.toLowerCase(), name: `Cajón ${B.ord}`, host: { part: 'root', socket: B.id },
  sub: {
    id: B.id, kind: 'cajon', name: 'Cajón', root: () => tray(B), mount: { part: 'root', plug: 'mount' }, show: { dir: [0.6, 0.5, 1] }, showDur: 2.0,
    steps: [
      { id: 'runL', name: 'Corredera izquierda', make: () => runner(B, -1), host: { part: 'root', socket: 'runL' } },
      { id: 'runR', name: 'Corredera derecha', make: () => runner(B, 1), host: { part: 'root', socket: 'runR' } },
      { id: 'org', name: 'Organizador', make: () => organizer(B), host: { part: 'root', socket: 'org' } },
      { id: 'front', name: 'Frente del cajón', make: () => front(B), host: { part: 'root', socket: 'front' } },
      { id: 'handle', name: 'Tirador', make: () => handle(B), host: { part: 'front', socket: 'handle' } },
      { id: 'label', name: 'Portaetiqueta', make: () => label(B), host: { part: 'front', socket: 'label' } },
    ],
  },
});

// ----------------------------------------------------------------- tablero y lo que cuelga de él
function top() {
  return woodPart(BT, [XC, CB.y1, 0], UP, X, 'key2', TOP.s, WOOD.pine, (b) => {
    box3(b, [-TOP.x, TOP.x], [TOP.y0, TOP.y1], [-TOP.z, TOP.z], WOOD.pine, {
      r: 0.3, bevel: 0.09,
      sockets: [
        { id: 'side', face: '-y', at: [(LP.x0 + LP.x1) / 2, TOP.y0, 0], pattern: 'mono', s: LP.s },
        { id: 'modesty', face: '-y', at: [-1.7, TOP.y0, (MD.z0 + MD.zc) / 2], pattern: 'key3', s: MD.s },
        { id: 'grom', face: '+y', at: [GROM[0], TOP.y1, GROM[1]], pattern: 'hex', s: 0.4 },
        { id: 'pen', face: '+y', at: [PEN[0], TOP.y1, PEN[1]], pattern: 'mono', s: 0.45 },
      ],
    });
    grain(b, [-TOP.x, TOP.x], [-TOP.z, TOP.z], TOP.y1, 17, 14, WOOD.pineL, 'x', [[GROM[0] - 0.6, GROM[0] + 0.6, GROM[1] - 0.6, GROM[1] + 0.6], [PEN[0] - 0.7, PEN[0] + 0.7, PEN[1] - 0.7, PEN[1] + 0.7]]);
    // canto delantero
    box3(b, [-TOP.x + 0.3, TOP.x - 0.3], [TOP.y0 + 0.08, TOP.y1 - 0.08], [TOP.z - 0.02, TOP.z + 0.03], WOOD.birch, { r: 0.05, bevel: 0.02, axis: 'z' });
  }, { name: 'Tablero', sym: 0 });
}

function modesty() {
  const zc = (MD.z0 + MD.zc) / 2;
  return woodPart(BT, [-1.7, TOP.y0, zc], DOWN, X, 'key3', MD.s, WOOD.oak, (b) => {
    box3(b, [LP.x1 + 0.02, CB.x0 - 0.02], [MD.y0, MD.yc + 0.01], [MD.z0, MD.z1], WOOD.oak, { r: 0.1, bevel: 0.05 });
    box3(b, [LP.x1 + 0.02, CB.x0 - 0.02], [MD.yc, TOP.y0], [MD.z0, MD.zc], WOOD.oakD, { r: 0.1, bevel: 0.05 });
  }, { name: 'Panel trasero', sym: 0 });
}

const LEV_L = [[-6.5, 2.0], [-6.5, -2.0]];
function leftSide() {
  const xc = (LP.x0 + LP.x1) / 2;
  return woodPart(BT, [xc, TOP.y0, 0], DOWN, X, 'mono', LP.s, WOOD.oak, (b) => {
    box3(b, [LP.x0, LP.x1], [CB.y0, TOP.y0], [-LP.z, LP.z], WOOD.oak, {
      r: 0.15, bevel: 0.06,
      sockets: LEV_L.map(([x, z], i) => ({ id: `ll${i + 1}`, face: '-y', at: [x, CB.y0, z], pattern: 'quad', s: 0.4 })),
    });
    // calado ovalado (manija para mover el escritorio)
    box3(b, [LP.x0 - 0.02, LP.x0 + 0.02], [5.4, 5.9], [-1.0, 1.0], WOOD.oakD, { r: 0.24, bevel: 0.01, axis: 'x' });
  }, { name: 'Lateral izquierdo', sym: 0 });
}

function grommet() {
  const [x, z] = GROM;
  return woodPart(BT, [x, TOP.y1, z], UP, X, 'hex', 0.4, WOOD.steelD, (b) => {
    b.lathe('y', [[0, TOP.y1], [0.62, TOP.y1], [0.64, TOP.y1 + 0.05], [0.55, TOP.y1 + 0.1], [0, TOP.y1 + 0.1]], WOOD.steelD, { center: [x, 0, z], seg: 32 });
    b.lathe('y', [[0, TOP.y1 + 0.09], [0.38, TOP.y1 + 0.09], [0.38, TOP.y1 + 0.12], [0, TOP.y1 + 0.12]], 0x2b2f3a, { center: [x, 0, z], seg: 32 });
  }, { name: 'Pasacables', sym: 60 });
}

function penCup() {
  const [x, z] = PEN, y = TOP.y1;
  return woodPart(BT, [x, y, z], UP, X, 'mono', 0.45, WOOD.cherry, (b) => {
    b.lathe('y', [[0, y], [0.6, y], [0.62, y + 0.05], [0.6, y + 1.3], [0.52, y + 1.32], [0.52, y + 0.15], [0, y + 0.15]], WOOD.cherry, { center: [x, 0, z], seg: 32 });
    const pens = [[-0.2, 0.1, 0x3d6fd1, 2.0], [0.18, -0.15, 0xd14a3d, 1.8], [0.05, 0.25, 0x3dae63, 1.9]];
    for (const [dx, dz, c, h] of pens) {
      b.lathe('y', [[0, y + 0.15], [0.09, y + 0.15], [0.09, y + h - 0.2], [0, y + h]], c, { center: [x + dx, 0, z + dz], seg: 8 });
    }
  }, { name: 'Lapicero', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: los cajones abren
function animate(L, deg) {
  const k = swing(deg);
  const root = L.asm.A && L.asm.A.root;
  if (!root) return;
  const outs = [OUT * k, OUT * k * k];
  BAYS.forEach((B, i) => {
    const a = L.asm[B.id];
    if (a && a.joined && a.wrapper) hingePose(a.wrapper, root, [0, 0, 0], [0, 0, 1], 0, outs[i]);
  });
}

export const ESCRITORIO = {
  id: 'carp-escritorio',
  workshop: 'carpinteria',
  order: 9,
  name: 'Escritorio',
  subtitle: 'Con cajonera: dos cajones que se arman aparte y corren sobre correderas.',
  doneTitle: '¡ESCRITORIO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Escritorio', root: carcass, zoom: 1.5,
      steps: [
        ...LEV_C.map(([x, z], i) => ({ id: `lc${i + 1}`, name: 'Regatón', make: () => leveler(x, z, CB.y0), host: { part: 'root', socket: `lc${i + 1}` } })),
        { id: 'foot', name: 'Apoyapiés', make: footrest, host: { part: 'root', socket: 'foot' } },
        drawerStep(BAYS[0]),
        drawerStep(BAYS[1]),
        { id: 'top', name: 'Tablero', make: top, host: { part: 'root', socket: 'top' } },
        { id: 'modesty', name: 'Panel trasero', make: modesty, host: { part: 'top', socket: 'modesty' } },
        { id: 'side', name: 'Lateral izquierdo', make: leftSide, host: { part: 'top', socket: 'side' } },
        ...LEV_L.map(([x, z], i) => ({ id: `ll${i + 1}`, name: 'Regatón', make: () => leveler(x, z, CB.y0), host: { part: 'side', socket: `ll${i + 1}` } })),
        { id: 'grom', name: 'Pasacables', make: grommet, host: { part: 'top', socket: 'grom' } },
        { id: 'pen', name: 'Lapicero', make: penCup, host: { part: 'top', socket: 'pen' } },
      ],
    },
  ],
  animate,
  crankRate: 72,
  crankPeriod: 360,
  finale: furnitureFinale({ demo: 5 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 3.8, 0.5] },
  thumb: { yaw: -28, pitch: 16 },
};
