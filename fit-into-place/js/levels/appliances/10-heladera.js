// ELECTRODOMÉSTICOS 10 — HELADERA
//
// Una heladera con freezer arriba. Sobre el zócalo: las patas, el compresor y su ventilador, la rejilla
// y la bisagra de abajo; la pared de atrás (con el condensador por fuera), los laterales, los cajones
// de verdura, el divisor del freezer con la luz y el termostato, los tres estantes, el estante del
// freezer, la cubetera, el ventilador del freezer y el techo con su rejilla y las otras dos bisagras.
// Las PUERTAS se arman aparte (subconjuntos) con sus estantes interiores, manijas, pantalla e imán.
// Mecanismos reales: las dos puertas giran sobre sus bisagras y los cajones salen (probados).
//
// Marco U (derecho): piso en y = 0, frente a +z. Gabinete x ±2.5, z -2.5..2.5, y 0.6..9.0.
//   heladera y 0.6..6.3 · divisor 6.3..6.8 · freezer 6.8..9.0 · techo 9.02..9.4 · puertas z 2.5..3.0

import * as THREE from 'three';
import { ELEC, elecRoot, part, cablePart, box3, cyl, disc, X, Y, Z, NY, NZ, deviceFinale, move, poseParts, rotAbout, screen } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const WHITE = 0xf2f5fb, CREAM = 0xe9f1ff, GREY = 0x8a93a6, DARK = 0x2b2f3d, STEEL = 0xcdd5ea, ICE = 0x9fd8ff, MINT = 0x7fe0c8;
const PIV = [2.25, 0, 2.5];
const SHELVES = [2.4, 3.6, 4.8];
const DRAWERS = [-1.0, 1.0];

function base() {
  return elecRoot((b) => {
    box3(b, [-2.5, 2.5], [0, 0.6], [-3.2, 2.0], GREY, {
      r: 0.1,
      sockets: [
        { id: 'footL', face: '-y', at: [-1.9, 0, 1.8], pattern: 'mono', s: 0.2 },
        { id: 'footR', face: '-y', at: [1.9, 0, 1.8], pattern: 'mono', s: 0.2 },
        { id: 'comp', face: '+y', at: [-1.0, 0.6, -2.85], pattern: 'tri', s: 0.2 },
        { id: 'cfan', face: '+y', at: [1.0, 0.6, -2.85], pattern: 'duo', s: 0.18 },
        { id: 'back', face: '+y', at: [0, 0.6, -2.25], pattern: 'key3', s: 0.22 },
        { id: 'sideL', face: '+y', at: [-2.26, 0.6, 0], pattern: 'mono', s: 0.18 },
        { id: 'sideR', face: '+y', at: [2.26, 0.6, 0], pattern: 'mono', s: 0.18 },
        { id: 'whL', face: '-y', at: [-1.9, 0, -2.9], pattern: 'mono', s: 0.16 },
        { id: 'whR', face: '-y', at: [1.9, 0, -2.9], pattern: 'mono', s: 0.16 },
      ],
    });
    b.boss('cord', [1.8, 0.3, -3.2], NZ, X, 'mono', 0.18, GREY, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás
    box3(b, [-2.5, 2.5], [0, 0.6], [2.02, 2.5], GREY, { r: 0.08, sockets: [
      { id: 'kick', face: '+z', at: [0, 0.3, 2.5], pattern: 'duo', s: 0.18 },
      { id: 'hB', face: '+z', at: [2.25, 0.3, 2.5], pattern: 'mono', s: 0.15 },
    ] });
  }, { name: 'Zócalo', sym: 0 });
}

const foot = (sx) => part([sx * 1.9, 0, 1.8], NY, 'mono', 0.2, DARK, (b) => {
  cyl(b, 'y', 0.25, -0.3, 0, DARK, [sx * 1.9, 0, 1.8], 18);
}, sx < 0 ? 'Pata izquierda' : 'Pata derecha', { sym: 0 });
// atrás no hay patas: dos rueditas (como las de verdad, para correrla) y la heladera queda pareja
const wheel = (sx) => part([sx * 1.9, 0, -2.9], NY, 'mono', 0.16, DARK, (b) => {
  const c = sx * 1.9;
  box3(b, [c - 0.13, c + 0.13], [-0.05, 0], [-3.02, -2.78], GREY, { r: 0.02, axis: 'y' });
  for (const s of [-1, 1]) box3(b, s < 0 ? [c - 0.13, c - 0.09] : [c + 0.09, c + 0.13], [-0.22, -0.04], [-2.98, -2.82], GREY, { r: 0.015, axis: 'x' });
  cyl(b, 'x', 0.13, c - 0.07, c + 0.07, DARK, [0, -0.17, -2.9], 18);
  cyl(b, 'x', 0.03, c - 0.13, c + 0.13, STEEL, [0, -0.17, -2.9], 8);
}, sx < 0 ? 'Ruedita izquierda' : 'Ruedita derecha', { sym: 0 });
const compressor = part([-1.0, 0.6, -2.85], Y, 'tri', 0.2, DARK, (b) => {
  box3(b, [-1.46, -0.54], [0.6, 0.68], [-3.14, -2.56], GREY, { r: 0.03, axis: 'y' }); // pie: dos tornillos al zócalo
  b.lathe('y', [[0, 0.68], [0.32, 0.68], [0.34, 1.0], [0.25, 1.35], [0, 1.4]], DARK, { seg: 28, center: [-1.0, 0, -2.85] });
  b.pipe([[-0.75, 1.15, -2.85], [-0.4, 1.3, -2.85], [-0.2, 1.8, -2.7]], 0.05, ELEC.copper, { seg: 20, radial: 8 });
}, 'Compresor', { sym: 120 });
const condFan = part([1.0, 0.6, -2.85], Y, 'duo', 0.18, GREY, (b) => {
  box3(b, [0.9, 1.1], [0.6, 1.0], [-2.95, -2.75], GREY, { r: 0.03, axis: 'y' });
  b.slab('z', disc(0.32, 1.0, 1.15, 24), -2.95, -2.85, STEEL, { bevel: 0.03 });
}, 'Ventilador del condensador', { sym: 180 });
const kick = part([0, 0.3, 2.5], Z, 'duo', 0.18, DARK, (b) => {
  box3(b, [-1.5, 1.5], [0.08, 0.52], [2.5, 2.6], DARK, { r: 0.04, axis: 'z' });
  for (let i = 0; i < 9; i++) box3(b, [-1.35 + i * 0.3, -1.25 + i * 0.3], [0.16, 0.44], [2.6, 2.64], 0x15182a, { r: 0.01, bevel: 0.005, axis: 'z' });
}, 'Rejilla del zócalo', { sym: 180 });
const hinge = (id, y, name) => part([2.25, y, 2.5], Z, 'mono', 0.15, STEEL, (b) => {
  box3(b, [2.07, 2.43], [y - 0.18, y + 0.18], [2.5, 2.92], STEEL, { r: 0.05, axis: 'z' });
  cyl(b, 'y', 0.06, y - 0.24, y + 0.24, STEEL, [2.25, 0, 2.78], 10);
}, name);

const back = part([0, 0.6, -2.25], Y, 'key3', 0.22, CREAM, (b) => {
  box3(b, [-1.98, 1.98], [0.62, 9.0], [-2.5, -2.0], CREAM, {
    r: 0.06,
    sockets: [
      { id: 'cond', face: '-z', at: [0, 5.6, -2.5], pattern: 'quad', s: 0.25 },
      ...DRAWERS.map((x, i) => ({ id: `dr${i}`, face: '+z', at: [x, 1.35, -2.0], pattern: 'duo', s: 0.2 })),
      ...SHELVES.map((y, i) => ({ id: `sh${i}`, face: '+z', at: [0, y, -2.0], pattern: 'duo', s: 0.12 })),
      { id: 'div', face: '+z', at: [0, 6.55, -2.0], pattern: 'key2', s: 0.2 },
      { id: 'fsh', face: '+z', at: [0, 7.9, -2.0], pattern: 'duo', s: 0.12 },
      { id: 'ice', face: '+z', at: [-0.8, 7.2, -2.0], pattern: 'mono', s: 0.15 },
      { id: 'ffan', face: '+z', at: [1.0, 8.5, -2.0], pattern: 'tri', s: 0.18 },
    ],
  });
  box3(b, [-1.98, 1.98], [8.96, 9.0], [-2.5, -2.0], CREAM, { r: 0.02, sockets: [{ id: 'roof', face: '+y', at: [0, 9.0, -2.25], pattern: 'duo', s: 0.2 }] });
}, 'Pared trasera');
const condenser = part([0, 5.6, -2.5], NZ, 'quad', 0.25, DARK, (b) => {
  const pts = [];
  for (let i = 0; i <= 9; i++) { const y = 2.8 + i * 0.5; pts.push([i % 2 ? 1.5 : -1.5, y, -2.75]); pts.push([i % 2 ? -1.5 : 1.5, y, -2.75]); }
  b.pipe(pts, 0.05, DARK, { seg: 200, radial: 6 });
  for (const x of [-1.0, 0, 1.0]) box3(b, [x - 0.05, x + 0.05], [2.7, 7.4], [-2.82, -2.68], DARK, { r: 0.02, bevel: 0.01, axis: 'y' });
  box3(b, [-0.2, 0.2], [5.4, 5.8], [-2.7, -2.5], DARK, { r: 0.03, axis: 'z' });
  // separadores contra la pared (donde va cada tornillo)
  for (const x of [-1.0, 1.0]) for (const y of [3.05, 7.05]) box3(b, [x - 0.06, x + 0.06], [y - 0.06, y + 0.06], [-2.7, -2.5], DARK, { r: 0.02, axis: 'z' });
}, 'Condensador');
const side = (sx) => part([sx * 2.26, 0.6, 0], Y, 'mono', 0.18, WHITE, (b) => {
  const sockets = sx < 0
    ? [{ id: 'dF', face: '+z', at: [-2.26, 3.5, 2.5], pattern: 'key2', s: 0.18 }, { id: 'dZ', face: '+z', at: [-2.26, 7.9, 2.5], pattern: 'key2', s: 0.18 }]
    : [{ id: 'hM', face: '+z', at: [2.25, 6.6, 2.5], pattern: 'mono', s: 0.15 }];
  box3(b, sx < 0 ? [-2.5, -2.02] : [2.02, 2.5], [0.62, 9.0], [-2.5, 2.5], WHITE, { r: 0.08, sockets });
}, sx < 0 ? 'Lateral izquierdo' : 'Lateral derecho');

const drawer = (i) => part([DRAWERS[i], 1.35, -2.0], Z, 'duo', 0.2, ICE, (b) => {
  const x = DRAWERS[i];
  box3(b, [x - 0.9, x + 0.9], [0.68, 2.05], [-1.98, 1.75], ICE, { r: 0.06, axis: 'z' });
  box3(b, [x - 0.5, x + 0.5], [1.65, 1.85], [1.75, 1.85], STEEL, { r: 0.04, bevel: 0.02, axis: 'z' });
}, 'Cajón de verduras', { sym: 180 });
const shelf = (i) => part([0, SHELVES[i], -2.0], Z, 'duo', 0.12, 'glass', (b) => {
  const y = SHELVES[i];
  box3(b, [-1.95, 1.95], [y - 0.06, y + 0.06], [-1.98, 1.85], 'glass', { r: 0.03, axis: 'y' });
  box3(b, [-1.96, 1.96], [y - 0.08, y + 0.08], [1.75, 1.9], STEEL, { r: 0.03, axis: 'x' }); // un pelo más ancho que el vidrio (al ras titilaba)
}, 'Estante', { sym: 180 });
const divider = part([0, 6.55, -2.0], Z, 'key2', 0.2, CREAM, (b) => {
  box3(b, [-1.98, 1.98], [6.3, 6.8], [-1.98, 2.0], CREAM, {
    r: 0.05,
    sockets: [
      { id: 'light', face: '-y', at: [-0.9, 6.3, 0.6], pattern: 'mono', s: 0.15 },
      { id: 'thermo', face: '-y', at: [1.2, 6.3, 1.2], pattern: 'duo', s: 0.15 },
    ],
  });
}, 'Divisor del freezer');
const lamp = part([-0.9, 6.3, 0.6], NY, 'mono', 0.15, 0xfff3c4, (b) => {
  // la tapa queda 0.01 por debajo del divisor (al ras titilaba contra su cara)
  b.lathe('y', [[0, 6.08], [0.35, 6.12], [0.4, 6.29], [0, 6.29]], 0xfff3c4, { seg: 24, center: [-0.9, 0, 0.6] });
}, 'Luz interior', { sym: 0 });
const thermo = part([1.2, 6.3, 1.2], NY, 'duo', 0.15, WHITE, (b) => {
  box3(b, [0.8, 1.6], [5.75, 6.3], [0.8, 1.6], WHITE, { r: 0.06, sockets: [{ id: 'knob', face: '+z', at: [1.2, 6.02, 1.6], pattern: 'hex', s: 0.12 }] });
}, 'Termostato', { sym: 180 });
const knob = part([1.2, 6.02, 1.6], Z, 'hex', 0.12, DARK, (b) => {
  b.lathe('z', [[0, 1.6], [0.2, 1.6], [0.2, 1.75], [0, 1.77]], DARK, { seg: 20, center: [1.2, 6.02, 0] });
  box3(b, [1.18, 1.22], [6.05, 6.18], [1.74, 1.79], WHITE, { r: 0.01, bevel: 0.005, axis: 'z' });
}, 'Perilla del termostato', { sym: 0 });
const fshelf = part([0, 7.9, -2.0], Z, 'duo', 0.12, STEEL, (b) => {
  box3(b, [-1.95, 1.95], [7.84, 7.96], [-1.98, 1.85], STEEL, { r: 0.03, axis: 'y' });
}, 'Estante del freezer', { sym: 180 });
const ice = part([-0.8, 7.2, -2.0], Z, 'mono', 0.15, ICE, (b) => {
  box3(b, [-1.6, 0], [6.95, 7.45], [-1.98, 0.2], ICE, { r: 0.06, axis: 'z' });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) box3(b, [-1.5 + i * 0.5, -1.15 + i * 0.5], [7.3, 7.47], [-1.8 + j * 0.5, -1.45 + j * 0.5], 0xe6f6ff, { r: 0.03, bevel: 0.01, axis: 'y' });
}, 'Cubetera');
const ffan = part([1.0, 8.5, -2.0], Z, 'tri', 0.18, GREY, (b) => {
  b.slab('z', disc(0.42, 1.0, 8.5, 28), -1.98, -1.75, GREY, { bevel: 0.03 });
  for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3; box3(b, [1.0 + Math.cos(t) * 0.15 - 0.03, 1.0 + Math.cos(t) * 0.15 + 0.03], [8.5 + Math.sin(t) * 0.15 - 0.03, 8.5 + Math.sin(t) * 0.15 + 0.03], [-1.75, -1.7], DARK, { r: 0.01, bevel: 0.005, axis: 'z' }); }
}, 'Ventilador del freezer', { sym: 120 });
const top = part([0, 9.0, -2.25], Y, 'duo', 0.2, WHITE, (b) => {
  box3(b, [-2.5, 2.5], [9.02, 9.5], [-2.5, 2.0], WHITE, {
    r: 0.1,
    sockets: [
      { id: 'vent', face: '+y', at: [0, 9.5, -1.0], pattern: 'duo', s: 0.18 },
    ],
  });
  box3(b, [-2.5, 2.5], [9.02, 9.5], [2.02, 2.5], WHITE, { r: 0.08, sockets: [{ id: 'hT', face: '+z', at: [2.25, 9.26, 2.5], pattern: 'mono', s: 0.15 }] });
}, 'Techo', { sym: 180 });
const vent = part([0, 9.5, -1.0], Y, 'duo', 0.18, GREY, (b) => {
  box3(b, [-1.4, 1.4], [9.5, 9.58], [-1.6, -0.4], GREY, { r: 0.05, axis: 'y' });
  for (let i = 0; i < 6; i++) box3(b, [-1.25, 1.25], [9.58, 9.62], [-1.5 + i * 0.2, -1.42 + i * 0.2], DARK, { r: 0.01, bevel: 0.005, axis: 'y' });
}, 'Rejilla del techo', { sym: 180 });

// ----------------------------------------------------------------- subconjuntos: las puertas
const doorRoot = (y0, y1, plugY, sockets, name) => () => elecRoot((b) => {
  box3(b, [-2.5, 2.0], [y0, y1], [2.52, 3.0], WHITE, { r: 0.12, sockets });
}, { name, sym: 0 }, [{ id: 'mount', at: [-2.26, plugY, 2.5], n: [0, 0, 1], ref: X, pattern: 'key2', s: 0.18, color: GREY }]);
// estantes de la puerta celestes y opacos (de vidrio, contra la puerta blanca, no se veían)
const bin = (y, name) => part([-0.3, y, 2.52], NZ, 'duo', 0.15, ICE, (b) => {
  box3(b, [-2.2, 1.6], [y - 0.35, y + 0.05], [2.1, 2.44], ICE, { r: 0.04, axis: 'z' });
  box3(b, [-2.2, 1.6], [y + 0.05, y + 0.3], [2.1, 2.16], ICE, { r: 0.02, bevel: 0.01, axis: 'z' });
}, name, { sym: 180 });
const handle = (y, h) => part([-2.0, y, 3.0], Z, 'duo', 0.15, STEEL, (b) => {
  box3(b, [-2.12, -1.88], [y - h, y + h], [3.15, 3.35], STEEL, { r: 0.08, axis: 'y' });
  for (const s of [-1, 1]) box3(b, [-2.08, -1.92], [y + s * (h - 0.15) - 0.1, y + s * (h - 0.15) + 0.1], [3.0, 3.17], STEEL, { r: 0.03, axis: 'z' });
}, 'Manija', { sym: 180 });
const FBINS = [2.0, 3.4, 4.8];
const FRIDGE = {
  id: 'F', name: 'Puerta de la heladera', zoom: 1.4, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.5, 0.3, -1] }, showDur: 2.0,
  root: doorRoot(0.65, 6.3, 3.5, [
    ...FBINS.map((y, i) => ({ id: `b${i}`, face: '-z', at: [-0.3, y, 2.52], pattern: 'duo', s: 0.15 })),
    { id: 'handle', face: '+z', at: [-2.0, 3.5, 3.0], pattern: 'duo', s: 0.15 },
    { id: 'magnet', face: '+z', at: [0.4, 4.6, 3.0], pattern: 'mono', s: 0.15 },
  ], 'Puerta de la heladera'),
  steps: [
    ...FBINS.map((y, i) => ({ id: `b${i}`, name: 'Estante de la puerta', make: bin(y, 'Estante de la puerta'), host: { part: 'root', socket: `b${i}` } })),
    { id: 'handle', name: 'Manija', make: handle(3.5, 1.2), host: { part: 'root', socket: 'handle' } },
    { id: 'magnet', name: 'Imán', make: part([0.4, 4.6, 3.0], Z, 'mono', 0.15, 0xff5a6e, (b) => {
      b.slab('z', [[0.0, 4.25], [0.8, 4.3], [0.85, 4.95], [0.05, 4.9]].map(([x, y]) => [x, y]), 3.0, 3.08, 0xff5a6e, { bevel: 0.02 });
    }, 'Imán', { sym: 0 }), host: { part: 'root', socket: 'magnet' } },
  ],
};
const FREEZER = {
  id: 'Z', name: 'Puerta del freezer', zoom: 1.4, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.5, 0.3, -1] }, showDur: 2.0,
  root: doorRoot(6.9, 8.95, 7.9, [
    { id: 'b0', face: '-z', at: [-0.3, 7.6, 2.52], pattern: 'duo', s: 0.15 },
    { id: 'handle', face: '+z', at: [-2.0, 7.6, 3.0], pattern: 'duo', s: 0.15 },
    { id: 'disp', face: '+z', at: [0.6, 8.2, 3.0], pattern: 'duo', s: 0.15 },
    { id: 'logo', face: '+z', at: [0.6, 7.4, 3.0], pattern: 'mono', s: 0.12 },
  ], 'Puerta del freezer'),
  steps: [
    { id: 'b0', name: 'Estante de la puerta', make: bin(7.6, 'Estante de la puerta'), host: { part: 'root', socket: 'b0' } },
    { id: 'zhandle', name: 'Manija', make: handle(7.6, 0.6), host: { part: 'root', socket: 'handle' } },
    { id: 'disp', name: 'Pantalla', make: part([0.6, 8.2, 3.0], Z, 'duo', 0.15, DARK, (b) => {
      box3(b, [0.0, 1.2], [7.98, 8.42], [3.0, 3.08], 0x15182a, { r: 0.05, axis: 'z' });
    }, 'Pantalla', { sym: 180 }), host: { part: 'root', socket: 'disp' } },
    { id: 'logo', name: 'Logo', make: part([0.6, 7.4, 3.0], Z, 'mono', 0.12, STEEL, (b) => {
      box3(b, [0.1, 1.1], [7.32, 7.48], [3.0, 3.06], STEEL, { r: 0.04, bevel: 0.02, axis: 'z' });
    }, 'Logo', { sym: 0 }), host: { part: 'root', socket: 'logo' } },
  ],
};

// ----------------------------------------------------------------- cable de alimentación (sale por atrás del zócalo)
const FLOOR = -0.3, CR = 0.06;
const cord = cablePart([1.8, 0.3, -3.2], NZ, 'mono', 0.18, DARK, [
  [1.8, 0.3, -3.42], [1.8, 0.1, -3.75], [1.9, FLOOR + CR, -4.2], [2.5, FLOOR + CR, -4.7], [3.6, FLOOR + CR, -4.85], [4.3, FLOOR + 0.15, -4.85],
], (b) => {
  b.lathe('z', [[0, -3.46], [0.1, -3.46], [0.15, -3.36], [0.2, -3.28], [0.2, -3.2], [0, -3.2]], DARK, { seg: 20, center: [1.8, 0.3, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: DARK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismos: puertas y cajones
const doors = (L, kf, kz) => {
  poseParts(L, 'F', ['root'], rotAbout(PIV, Y, 105 * kf));
  poseParts(L, 'Z', ['root'], rotAbout(PIV, Y, 105 * kz));
};
function animate(L, deg) {
  const k = swing(deg);
  doors(L, k, k);
  move(L, 'A', 'dr0', [0, 0, 0], Z, 0, 1.2 * k);
  move(L, 'A', 'dr1', [0, 0, 0], Z, 0, 1.2 * k);
}

// ----------------------------------------------------------------- cinemática: enciende y enfría
function coldProp(L) {
  let g = L.props?.cold;
  if (!g) {
    g = new THREE.Group();
    const light = new THREE.PointLight(0xdff2ff, 0, 9, 1.5);
    const mist = [];
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.userData.i = i; mist.push(m); }
    g.add(light, ...mist);
    g.matrixAutoUpdate = false;
    L.prop('cold', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 6.5,
  look: [0, 4.8, 1.0],
  spin: 3.5,
  orbit: 2.5,
  show(L, tl, { u, done }) {
    const g = coldProp(L);
    const [light, ...mist] = g.children;
    const disp = screen(L, 'hl-disp', { at: [0.6, 8.2, 3.09], w: 1.2, h: 0.44, res: 96 });
    if (done) { doors(L, 0, 0); light.intensity = 0; mist.forEach((m) => { m.material.opacity = 0; }); disp(() => {}, 0, 0); return; }
    // enciende → baja la temperatura → se abren las puertas: luz fría y vaho
    const temp = Math.max(4, Math.round(22 - Math.max(0, u - 0.4) * 9));
    disp((c, W, H) => {
      c.fillStyle = '#0b0f1a'; c.fillRect(0, 0, W, H);
      c.fillStyle = temp <= 4 ? '#7fe0c8' : '#7fd4ff'; c.font = `bold ${Math.round(H * 0.68)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(u < 0.3 ? '--' : `${temp}°C`, W / 2, H / 2 + 1);
    }, u, u >= 0 ? 1 : 0);
    const ko = Math.max(0, Math.min(1, (u - 2.6) / 1.4));
    const e = ko * ko * (3 - 2 * ko);
    doors(L, e, Math.max(0, Math.min(1, (u - 3.2) / 1.4)) ** 2);
    if (ko > 0 && !tl.op) { tl.op = true; L.game.audio.seatThunk?.(0.4); }
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.matrix.copy(root.matrixWorld);
    g.matrixWorldNeedsUpdate = true;
    light.position.set(-0.9, 5.6, 0.8);
    light.intensity = 3.5 * Math.min(1, ko * 3);
    mist.forEach((m) => {
      const i = m.userData.i;
      const t = ((u - 2.8) * 0.5 + i / 14) % 1;
      m.position.set(-1.8 + (i % 7) * 0.6, 7.0 - t * 4.5 - (i < 7 ? 0 : 3), 2.6 + t * 1.6);
      m.scale.setScalar(0.6 + t * 1.6);
      m.material.opacity = ko > 0 ? 0.35 * Math.sin(t * Math.PI) * Math.min(1, ko * 2) : 0;
    });
    const a = L.game.audio;
    if (a?.ok && u > 0.3 && u - (tl.h || 0) > 0.25) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.3, 'lowpass', 160, 0.8, 0.03 * (a.volume ?? 1), 0.28); }
  },
});

export const HELADERA = {
  id: 'apl-heladera',
  workshop: 'electrodomesticos',
  order: 10,
  name: 'Heladera',
  subtitle: 'Compresor, condensador y freezer; cajones corredizos y dos puertas armadas aparte que giran sobre sus bisagras.',
  doneTitle: '¡HELADERA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Heladera', root: base, zoom: 2.0,
      steps: [
        { id: 'footL', name: 'Pata izquierda', make: foot(-1), host: { part: 'root', socket: 'footL' } },
        { id: 'footR', name: 'Pata derecha', make: foot(1), host: { part: 'root', socket: 'footR' } },
        { id: 'whL', name: 'Ruedita izquierda', make: wheel(-1), host: { part: 'root', socket: 'whL' } },
        { id: 'whR', name: 'Ruedita derecha', make: wheel(1), host: { part: 'root', socket: 'whR' } },
        { id: 'comp', name: 'Compresor', make: compressor, host: { part: 'root', socket: 'comp' } },
        { id: 'cfan', name: 'Ventilador del condensador', make: condFan, host: { part: 'root', socket: 'cfan' } },
        { id: 'kick', name: 'Rejilla del zócalo', make: kick, host: { part: 'root', socket: 'kick' } },
        { id: 'hB', name: 'Bisagra inferior', make: hinge('hB', 0.3, 'Bisagra inferior'), host: { part: 'root', socket: 'hB' } },
        { id: 'back', name: 'Pared trasera', make: back, host: { part: 'root', socket: 'back' } },
        { id: 'cond', name: 'Condensador', make: condenser, host: { part: 'back', socket: 'cond' } },
        { id: 'ffan', name: 'Ventilador del freezer', make: ffan, host: { part: 'back', socket: 'ffan' } }, // antes que los estantes: si no, queda atrás de todo
        ...DRAWERS.map((_, i) => ({ id: `dr${i}`, name: 'Cajón de verduras', make: drawer(i), host: { part: 'back', socket: `dr${i}` } })),
        { id: 'div', name: 'Divisor del freezer', make: divider, host: { part: 'back', socket: 'div' } },
        { id: 'lamp', name: 'Luz interior', make: lamp, host: { part: 'div', socket: 'light' }, zoomMin: 0.5 },
        { id: 'thermo', name: 'Termostato', make: thermo, host: { part: 'div', socket: 'thermo' }, zoomMin: 0.5 },
        { id: 'knob', name: 'Perilla del termostato', make: knob, host: { part: 'thermo', socket: 'knob' } },
        ...SHELVES.map((_, i) => ({ id: `sh${i}`, name: 'Estante', make: shelf(i), host: { part: 'back', socket: `sh${i}` }, face: 0.9 })),
        { id: 'fsh', name: 'Estante del freezer', make: fshelf, host: { part: 'back', socket: 'fsh' } },
        { id: 'ice', name: 'Cubetera', make: ice, host: { part: 'back', socket: 'ice' } },
        { id: 'sideL', name: 'Lateral izquierdo', make: side(-1), host: { part: 'root', socket: 'sideL' }, upright: true, uprightYaw: 72, uprightTilt: 28 },
        { id: 'sideR', name: 'Lateral derecho', make: side(1), host: { part: 'root', socket: 'sideR' }, upright: true, uprightYaw: -72, uprightTilt: 28 },
        { id: 'hM', name: 'Bisagra del medio', make: hinge('hM', 6.6, 'Bisagra del medio'), host: { part: 'sideR', socket: 'hM' } },
        { id: 'roof', name: 'Techo', make: top, host: { part: 'back', socket: 'roof' } },
        { id: 'vent', name: 'Rejilla del techo', make: vent, host: { part: 'roof', socket: 'vent' } },
        { id: 'hT', name: 'Bisagra superior', make: hinge('hT', 9.26, 'Bisagra superior'), host: { part: 'roof', socket: 'hT' } },
        { id: 'fdoor', name: 'Puerta de la heladera', sub: FRIDGE, host: { part: 'sideL', socket: 'dF' }, uprightYaw: -78 },
        { id: 'zdoor', name: 'Puerta del freezer', sub: FREEZER, host: { part: 'sideL', socket: 'dZ' }, uprightYaw: -60 },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  // compresor: en su pie, adelante (atrás lo tapa el domo); rejilla: en las puntas; bisagras: dos en diagonal (al costado del perno);
  // condensador: en sus cuatro separadores; ventilador: en el disco; techo: atrás, sobre la pared;
  // manijas: en las puntas de la barra (sobre sus patas)
  screwAt: {
    comp: [[0.38, -0.2, 0.06], [-0.38, -0.2, 0.06]],
    kick: [[-1.43, 0, 0.05], [1.43, 0, 0.05]],
    hB: [[-0.12, 0.1, 0.045], [0.12, -0.1, 0.045]], hM: [[-0.12, 0.1, 0.045], [0.12, -0.1, 0.045]], hT: [[-0.12, 0.1, 0.045], [0.12, -0.1, 0.045]],
    cond: [[-1.0, -1.45, 0.045], [1.0, -1.45, 0.045], [1.0, 2.55, 0.045], [-1.0, 2.55, 0.045]],
    ffan: [[0.25, 0.25, 0.05], [-0.25, -0.25, 0.05]],
    roof: [[1.7, 0], [-1.7, 0]],
    handle: [[0, 1.05, 0.05], [0, -1.05, 0.05]], zhandle: [[0, 0.45, 0.05], [0, -0.45, 0.05]],
  },
  toolOpts: { cord: { cable: { yaw: [150, 215], el: 40 } } },
  xray: [{ asm: 'A', part: 'sideR' }, { asm: 'A', part: 'roof' }, { asm: 'F', part: 'root' }, { asm: 'Z', part: 'root' }],
  animate,
  crankRate: 70,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 4.8, 0.5] },
  thumb: { yaw: 28, pitch: 12 },
};
