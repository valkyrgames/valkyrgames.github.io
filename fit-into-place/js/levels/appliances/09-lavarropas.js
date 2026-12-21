// ELECTRODOMÉSTICOS 9 — LAVARROPAS
//
// Un lavarropas de carga frontal. Sobre la base: los amortiguadores, el motor y su polea, la bomba y
// su manguera; después la cuba (apoyada en los amortiguadores), la polea del tambor y la correa, que
// entran por atrás antes de que esté el bastidor. El bastidor trae la pared de atrás y las vigas de
// arriba: de ahí cuelgan los dos resortes. Adentro de la cuba: el tambor y sus tres paletas. Después
// la electroválvula, el fuelle, los laterales, el frente con la boca del ojo de buey, dos bisagras,
// la puerta y su manija, la tapa del filtro, el panel de control con pantalla, perilla e inicio, el
// cajón de detergente y la tapa superior.
// Mecanismos reales: la puerta gira sobre sus bisagras y el cajón sale como corredera (probados).
//
// Marco U (se arma derecho, B = U): el piso en y = 0, el frente mira a +z.
//   base y 0..0.5 · cuba eje z centrada en y 3.2 (r 2.0, z -2.2..1.9) · tambor r 1.55 · frente z 2.5..3.0
//   puerta z 3.0..3.5 (bisagra a la izquierda en x -2.35) · panel y 5.0..6.5 · tapa y 6.5..6.8

import * as THREE from 'three';
import { frameMatrix } from '../../parts.js';
import { ELEC, elecRoot, part, cablePart, box3, cyl, plateZ, rect, disc, X, Y, Z, NY, NZ, deviceFinale, lights, move, notes, poseParts, rotAbout, screen } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const WHITE = 0xf4f6fb, GREYL = 0xd8dee9, GREY = 0x8a93a6, DARK = 0x2b2f3d, STEEL = 0xcdd5ea;
const TY = 3.2;
const MP = [1.4, 1.05];
const PIVOT = [-2.25, 0, 3.15]; // eje de las bisagras (el perno de la puerta gira adentro de sus dos cañones)
const DOORS = [1.9 * Math.cos(-35 * Math.PI / 180), TY + 1.9 * Math.sin(-35 * Math.PI / 180)];
const HING = [[-2.35, 2.4], [-2.35, 4.0]];
const PADDLES = [90, 210, 330].map((d) => d * Math.PI / 180);

function base() {
  return elecRoot((b) => {
    box3(b, [-3, 3], [0, 0.5], [-3, 3], GREY, {
      r: 0.2,
      sockets: [
        { id: 'shL', face: '+y', at: [-1.85, 0.5, 0.2], pattern: 'key2', s: 0.25 },
        { id: 'shR', face: '+y', at: [1.85, 0.5, 0.2], pattern: 'key2', s: 0.25 },
        { id: 'motor', face: '+y', at: [MP[0], 0.5, -1.5], pattern: 'quad', s: 0.3 },
        { id: 'pump', face: '+y', at: [2.0, 0.5, 2.0], pattern: 'duo', s: 0.25 },
        { id: 'frame', face: '+y', at: [0, 0.5, -2.75], pattern: 'key3', s: 0.3 },
        { id: 'sideL', face: '+y', at: [-2.75, 0.5, 0], pattern: 'mono', s: 0.2 },
        { id: 'sideR', face: '+y', at: [2.75, 0.5, 0], pattern: 'mono', s: 0.2 },
        { id: 'front', face: '+y', at: [-1.5, 0.5, 2.75], pattern: 'mono', s: 0.2 },
      ],
    });
  }, { name: 'Base', sym: 0 });
}

const shock = (sx) => part([sx * 1.85, 0.5, 0.2], Y, 'key2', 0.25, DARK, (b) => {
  const c = [sx * 1.85, 0, 0.2];
  cyl(b, 'y', 0.22, 0.5, 1.4, DARK, c, 18);
  cyl(b, 'y', 0.1, 1.38, 1.6, STEEL, c, 12);
  b.slab('y', disc(0.3, sx * 1.85, -0.2, 18), 1.38, 1.88, DARK, { bevel: 0.04, sockets: sx < 0 ? [{ id: 'tub', at: [-1.85, 1.88, 0.2], face: 'top', ref: X, pattern: 'mono', s: 0.2 }] : [] });
}, sx < 0 ? 'Amortiguador izquierdo' : 'Amortiguador derecho', { sym: 90 });

const motor = part([MP[0], 0.5, -1.5], Y, 'quad', 0.3, ELEC.steel, (b) => {
  // cuna: un poco más corta que el cuerpo (si las caras coinciden, titilan) y con lugar para la pinza de la correa
  box3(b, [0.78, 2.05], [0.5, 0.9], [-2.14, -1.0], ELEC.steel, { r: 0.06, sockets: [{ id: 'belt', face: '-z', at: [1.85, 0.68, -2.14], pattern: 'mono', s: 0.15 }] });
  b.slab('z', disc(0.4, MP[0], MP[1], 28), -2.2, -0.9, ELEC.copper, { bevel: 0.05, sockets: [{ id: 'pul', at: [MP[0], MP[1], -2.2], face: 'bottom', ref: X, pattern: 'tri', s: 0.2 }] });
}, 'Motor');
const motorPulley = part([MP[0], MP[1], -2.2], NZ, 'tri', 0.2, STEEL, (b) => {
  b.lathe('z', [[0, -2.45], [0.32, -2.45], [0.28, -2.33], [0.32, -2.2], [0, -2.2]], STEEL, { seg: 24, center: [MP[0], MP[1], 0] });
}, 'Polea del motor', { sym: 120 });

const pump = part([2.0, 0.5, 2.0], Y, 'duo', 0.25, DARK, (b) => {
  box3(b, [1.6, 2.4], [0.5, 1.2], [1.6, 2.4], DARK, { r: 0.12, sockets: [{ id: 'hose', face: '+y', at: [2.0, 1.2, 2.0], pattern: 'mono', s: 0.2 }] });
}, 'Bomba de agua');
const hose = part([2.0, 1.2, 2.0], Y, 'mono', 0.2, GREY, (b) => {
  cyl(b, 'y', 0.18, 1.2, 1.35, GREY, [2.0, 0, 2.0], 14);
  b.pipe([[2.0, 1.3, 2.0], [1.95, 1.65, 1.7], [1.75, 1.5, 1.35], [1.6, 1.4, 1.2]], 0.12, GREY, { seg: 30, radial: 10 });
}, 'Manguera');

const tub = part([-1.85, 1.88, 0.2], Y, 'mono', 0.2, GREYL, (b) => {
  b.tube('z', 1.88, 2.0, -2.2, 1.42, GREYL, { center: [0, TY, 0], seg: 64 });
  b.slab('z', disc(1.95, 0, TY, 56), -2.2, -1.2, GREYL, {
    bevel: 0.05,
    sockets: [
      { id: 'drum', at: [0, TY, -1.2], face: 'top', ref: X, pattern: 'quad', s: 0.35 },
      { id: 'pul', at: [0, TY, -2.2], face: 'bottom', ref: X, pattern: 'tri', s: 0.3 },
    ],
  });
  plateZ(b, disc(2.15, 0, TY, 64), [disc(1.62, 0, TY, 56)], 1.4, 1.9, GREYL, 0.04, [{ id: 'fuelle', at: [1.88, TY, 1.9], pattern: 'mono', s: 0.15 }]);
  for (const sx of [-1, 1]) box3(b, [sx * 1.85 - 0.25, sx * 1.85 + 0.25], [1.9, 2.6], [0.0, 0.4], GREYL, { r: 0.05, axis: 'y' });
  for (const sx of [-1, 1]) box3(b, [sx * 1.4 - 0.2, sx * 1.4 + 0.2], [4.5, 5.0], [-0.2, 0.2], GREYL, { r: 0.04, sockets: [{ id: sx < 0 ? 'spL' : 'spR', face: '+y', at: [sx * 1.4, 5.0, 0], pattern: 'mono', s: 0.2 }] });
}, 'Cuba');
const drumPulley = part([0, TY, -2.2], NZ, 'tri', 0.3, STEEL, (b) => {
  b.tube('z', 1.3, 1.45, -2.45, -2.25, STEEL, { center: [0, TY, 0], seg: 64 });
  cyl(b, 'z', 0.38, -2.45, -2.2, STEEL, [0, TY, 0], 24);
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2 + 0.4; b.pipe([[Math.cos(t) * 0.36, TY + Math.sin(t) * 0.36, -2.35], [Math.cos(t) * 1.32, TY + Math.sin(t) * 1.32, -2.35]], 0.07, STEEL, { seg: 2, radial: 8 }); }
}, 'Polea del tambor', { sym: 90 });

// correa: el contorno convexo de las dos poleas (un poco más grande), en z -2.33
function beltPts() {
  const pts = [];
  for (let i = 0; i < 72; i++) { const t = (i / 72) * Math.PI * 2; pts.push([Math.cos(t) * 1.52, TY + Math.sin(t) * 1.52], [MP[0] + Math.cos(t) * 0.39, MP[1] + Math.sin(t) * 0.39]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const belt = part([1.85, 0.68, -2.14], NZ, 'mono', 0.15, DARK, (b) => {
  const hull = beltPts();
  const pts = hull.map(([x, y]) => [x, y, -2.33]);
  b.pipe([...pts, pts[0]], 0.045, DARK, { seg: 220, radial: 6 });
  // pinza que lo sostiene contra la cuna del motor
  let near = hull[0];
  for (const p of hull) if (Math.hypot(p[0] - 1.85, p[1] - 0.68) < Math.hypot(near[0] - 1.85, near[1] - 0.68)) near = p;
  box3(b, [1.75, 1.95], [0.58, 0.78], [-2.36, -2.14], DARK, { r: 0.03, bevel: 0.01, axis: 'z' });
  b.pipe([[1.85, 0.68, -2.3], [near[0], near[1], -2.33]], 0.03, DARK, { seg: 2, radial: 6 });
}, 'Correa');

const frame = part([0, 0.5, -2.75], Y, 'key3', 0.3, GREY, (b) => {
  box3(b, [-2.48, 2.48], [0.5, 6.0], [-3, -2.5], GREY, { r: 0.1, sockets: [{ id: 'valve', face: '-z', at: [1.6, 5.0, -3.0], pattern: 'mono', s: 0.25 }] }); // la electroválvula, atrás arriba (como en los de verdad: ahí se enchufa la manguera de entrada)
  b.boss('cord', [1.6, 1.2, -3.0], NZ, X, 'mono', 0.18, GREY, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás
  box3(b, [-2.48, 2.48], [5.5, 6.0], [-2.52, 0.6], GREY, {
    r: 0.08,
    sockets: [
            { id: 'lid', face: '+y', at: [0, 6.0, -1.5], pattern: 'duo', s: 0.22 },
    ],
  });
  for (const sx of [-1, 1]) box3(b, [sx * 2.28 - 0.2, sx * 2.28 + 0.2], [5.45, 6.0], [0.58, 1.52], GREY, { r: 0.05, axis: 'y' });
  box3(b, [-2.48, 2.48], [5.42, 6.0], [1.5, 2.0], GREY, {
    r: 0.08,
    sockets: [
      { id: 'drawer', face: '+z', at: [-1.9, 5.7, 2.0], pattern: 'duo', s: 0.22 },
      { id: 'panel', face: '+z', at: [1.0, 5.7, 2.0], pattern: 'key2', s: 0.22 },
    ],
  });
}, 'Bastidor');

const spring = (sx) => part([sx * 1.4, 5.0, 0], Y, 'mono', 0.2, STEEL, (b) => {
  cyl(b, 'y', 0.12, 5.0, 5.1, STEEL, [sx * 1.4, 0, 0], 10);
  const pts = [];
  for (let i = 0; i <= 80; i++) { const t = (i / 80) * 7 * Math.PI * 2; pts.push([sx * 1.4 + Math.cos(t) * 0.18, 5.1 + (0.36 * i) / 80, Math.sin(t) * 0.18]); }
  b.pipe(pts, 0.035, STEEL, { seg: 160, radial: 6 });
}, sx < 0 ? 'Resorte izquierdo' : 'Resorte derecho');

const drum = part([0, TY, -1.2], Z, 'quad', 0.35, STEEL, (b) => {
  b.slab('z', disc(1.55, 0, TY, 48), -1.2, -0.7, STEEL, { bevel: 0.05, sockets: PADDLES.map((t, i) => ({ id: `p${i}`, at: [Math.cos(t) * 1.15, TY + Math.sin(t) * 1.15, -0.7], face: 'top', ref: X, pattern: 'mono', s: 0.15 })) });
  b.tube('z', 1.45, 1.55, -0.72, 1.3, STEEL, { center: [0, TY, 0], seg: 56 });
}, 'Tambor', { sym: 0 });
const paddle = (i) => part([Math.cos(PADDLES[i]) * 1.15, TY + Math.sin(PADDLES[i]) * 1.15, -0.7], Z, 'mono', 0.15, GREYL, (b) => {
  const t = PADDLES[i];
  const F = frameMatrix([0, TY, 0], Z, [Math.cos(t), Math.sin(t), 0]);
  b.prismIn([[0.95, -0.14], [1.4, -0.2], [1.4, 0.2], [0.95, 0.14]], -0.68, 1.15, F, GREYL, 0.04);
}, 'Paleta');

const valve = part([1.6, 5.0, -3.0], NZ, 'mono', 0.25, DARK, (b) => {
  box3(b, [1.2, 2.0], [4.82, 5.18], [-3.48, -3.0], DARK, { r: 0.08, axis: 'z' });
  for (const x of [1.4, 1.8]) cyl(b, 'z', 0.12, -3.68, -3.48, ELEC.copper, [x, 5.0, 0], 12);
}, 'Electroválvula', { ref: X });
const fuelle = part([1.88, TY, 1.9], Z, 'mono', 0.15, DARK, (b) => {
  b.tube('z', 1.62, 1.95, 1.92, 2.46, DARK, { center: [0, TY, 0], seg: 64 });
  b.tube('z', 1.7, 1.78, 2.1, 2.2, GREY, { center: [0, TY, 0], seg: 64 });
}, 'Fuelle', { sym: 0 });
const side = (sx) => part([sx * 2.75, 0.5, 0], Y, 'mono', 0.2, WHITE, (b) => {
  box3(b, sx < 0 ? [-3, -2.52] : [2.52, 3], [0.5, 6.5], [-3, 2.5], WHITE, { r: 0.12, axis: 'x' });
}, sx < 0 ? 'Lateral izquierdo' : 'Lateral derecho');

const tabs = [[DOORS[0], DOORS[1], 'door', 'key2', 0.15], [HING[0][0], HING[0][1], 'hB', 'mono', 0.15], [HING[1][0], HING[1][1], 'hT', 'mono', 0.15], [2.3, 1.0, 'filter', 'duo', 0.18]];
const front = part([-1.5, 0.5, 2.75], Y, 'mono', 0.2, WHITE, (b) => {
  // los zócalos van en la misma placa (antes eran tacos metidos en agujeros, con caras encimadas que titilaban)
  plateZ(b, rect(-3, 3, 0.5, 5.0), [disc(1.75, 0, TY, 56)], 2.5, 3.0, WHITE, 0.05, tabs.map(([x, y, id, pattern, s]) => ({ id, at: [x, y, 3.0], pattern, s })));
}, 'Frente');
const hinge = (i) => part([HING[i][0], HING[i][1], 3.0], Z, 'mono', 0.15, STEEL, (b) => {
  // hoja atornillada al frente + cañón sobre el eje de la puerta (el perno de la puerta entra entre los dos)
  const [x, y] = HING[i];
  box3(b, [x - 0.2, x + 0.2], [y - 0.2, y + 0.2], [3.0, 3.07], STEEL, { r: 0.04, bevel: 0.015, axis: 'z' });
  const [y0, y1] = i ? [3.8, 4.18] : [2.22, 2.6];
  cyl(b, 'y', 0.11, y0, y1, STEEL, [PIVOT[0], 0, PIVOT[2]], 16, 0.02);
}, i ? 'Bisagra superior' : 'Bisagra inferior');
const door = part([DOORS[0], DOORS[1], 3.0], Z, 'key2', 0.15, STEEL, (b) => {
  plateZ(b, disc(1.98, 0, TY, 64), [disc(1.3, 0, TY, 56)], 3.0, 3.5, STEEL, 0.06, [{ id: 'handle', at: [1.7, TY, 3.5], pattern: 'mono', s: 0.12 }]);
  b.lathe('z', [[0, 2.85], [1.32, 2.95], [1.32, 3.2], [0.8, 3.4], [0, 3.45]], 'glass', { seg: 48, center: [0, TY, 0] });
  box3(b, [-2.2, -1.8], [2.7, 3.7], [3.06, 3.26], STEEL, { r: 0.06, axis: 'z' }); // brazo de la bisagra
  cyl(b, 'y', 0.1, 2.63, 3.77, STEEL, [PIVOT[0], 0, PIVOT[2]], 16, 0.02); // perno: entre los cañones de las bisagras
}, 'Puerta', { sym: 0 });
const handle = part([1.7, TY, 3.5], Z, 'mono', 0.12, DARK, (b) => {
  box3(b, [1.61, 1.79], [TY - 0.45, TY + 0.45], [3.52, 3.72], DARK, { r: 0.07, axis: 'z' });
}, 'Manija');
const filter = part([2.3, 1.0, 3.0], Z, 'duo', 0.18, GREYL, (b) => {
  box3(b, [1.95, 2.65], [0.65, 1.35], [3.0, 3.1], GREYL, { r: 0.12, axis: 'z' });
}, 'Tapa del filtro', { sym: 180 });

const ctrl = part([1.0, 5.7, 2.0], Z, 'key2', 0.22, WHITE, (b) => {
  box3(b, [-0.9, 2.45], [5.25, 6.48], [2.0, 3.0], WHITE, {
    r: 0.12,
    sockets: [
      { id: 'disp', face: '+z', at: [0.35, 5.95, 3.0], pattern: 'duo', s: 0.2 },
      { id: 'knob', face: '+z', at: [1.55, 5.75, 3.0], pattern: 'hex', s: 0.25 },
      { id: 'start', face: '+z', at: [2.15, 5.4, 3.0], pattern: 'duo', s: 0.15 },
    ],
  });
}, 'Panel de control');
const display = part([0.35, 5.95, 3.0], Z, 'duo', 0.2, DARK, (b) => {
  box3(b, [-0.3, 1.0], [5.7, 6.2], [3.0, 3.08], 0x15182a, { r: 0.06, axis: 'z' });
}, 'Pantalla', { sym: 180 });
const knob = part([1.55, 5.75, 3.0], Z, 'hex', 0.25, STEEL, (b) => {
  b.lathe('z', [[0, 3.0], [0.4, 3.0], [0.42, 3.08], [0.38, 3.3], [0, 3.32]], STEEL, { seg: 30, center: [1.55, 5.75, 0] });
  box3(b, [1.51, 1.59], [5.82, 6.08], [3.26, 3.34], DARK, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Perilla de programas', { sym: 0 });
const start = part([2.15, 5.4, 3.0], Z, 'duo', 0.15, 0x27c46e, (b) => {
  b.lathe('z', [[0, 3.0], [0.2, 3.0], [0.2, 3.12], [0, 3.15]], 0x27c46e, { seg: 18, center: [2.15, 5.4, 0] });
}, 'Botón de inicio', { sym: 180 });
const drawer = part([-1.9, 5.7, 2.0], Z, 'duo', 0.22, WHITE, (b) => {
  box3(b, [-2.42, -1.0], [5.15, 6.2], [2.0, 3.0], GREYL, { r: 0.06, axis: 'z' });
  box3(b, [-2.45, -0.95], [5.1, 6.25], [3.0, 3.06], WHITE, { r: 0.08, axis: 'z' });
  box3(b, [-2.1, -1.4], [5.55, 5.7], [3.06, 3.14], GREY, { r: 0.05, bevel: 0.02, axis: 'z' });
}, 'Cajón de detergente', { sym: 180 });
const lid = part([0, 6.0, -1.5], Y, 'duo', 0.22, WHITE, (b) => {
  box3(b, [-0.25, 0.25], [6.0, 6.52], [-1.75, -1.25], GREY, { r: 0.04, axis: 'y' });
  box3(b, [-3, 3], [6.5, 6.8], [-3, 3.06], WHITE, { r: 0.12, axis: 'y' });
}, 'Tapa superior', { sym: 180 });

// ----------------------------------------------------------------- cable de alimentación (sale por atrás del bastidor)
const CR = 0.06;
const cord = cablePart([1.6, 1.2, -3.0], NZ, 'mono', 0.18, DARK, [
  [1.6, 1.2, -3.22], [1.6, 0.95, -3.55], [1.7, CR, -4.0], [2.3, CR, -4.5], [3.4, CR, -4.65], [4.1, 0.15, -4.65],
], (b) => {
  b.lathe('z', [[0, -3.26], [0.1, -3.26], [0.15, -3.16], [0.2, -3.08], [0.2, -3.0], [0, -3.0]], DARK, { seg: 20, center: [1.6, 1.2, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: DARK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismos: puerta y cajón
const openDoor = (L, k) => poseParts(L, 'A', ['door'], rotAbout(PIVOT, Y, -100 * k));
function animate(L, deg) {
  const k = swing(deg);
  openDoor(L, k);
  move(L, 'A', 'drawer', [0, 0, 0], Z, 0, 0.8 * k);
}

// ----------------------------------------------------------------- cinemática: lava y centrifuga
function waterProp(L) {
  let g = L.props?.water;
  if (!g) {
    g = new THREE.Group();
    const w = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 1, 40, 1, false, 0, Math.PI * 2), new THREE.MeshStandardMaterial({ color: 0x5fb8ff, roughness: 0.2, transparent: true, opacity: 0.75 }));
    w.rotation.x = Math.PI / 2;
    const clothes = [];
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: [0xff5a6e, 0xffd23a, 0x8b4dff, 0x27c46e, 0x2f9bff][i], roughness: 0.8, flatShading: true })); m.userData.i = i; clothes.push(m); }
    g.add(w, ...clothes);
    g.matrixAutoUpdate = false;
    L.prop('water', g);
  }
  return g;
}
const SPIN = ['drum', 'p0', 'p1', 'p2'];
const finale = deviceFinale({
  demo: 7.5,
  look: [0, 3.2, 0.6],
  spin: 4,
  orbit: 2.5,
  show(L, tl, { u, done }) {
    const g = waterProp(L);
    const [water, ...clothes] = g.children;
    const disp = screen(L, 'lv-disp', { at: [0.35, 5.95, 3.09], w: 1.2, h: 0.42, res: 96 });
    const I = new THREE.Matrix4();
    if (done) { openDoor(L, 0); poseParts(L, 'A', SPIN, I); poseParts(L, 'A', ['dpul', 'mpul'], I); disp(() => {}, 0, 0); g.visible = false; L.work.position.y = L.work.position.y; return; }
    // puerta abierta → se cierra · inicio · se llena · lava (vaivén) · centrifuga (acelera)
    openDoor(L, u < 0.2 ? 1 : Math.max(0, 1 - (u - 0.2) / 0.6));
    if (u < 0) { tl.ang = 0; tl.cl = false; tl.h = 0; }
    if (u > 0.8 && !tl.cl) { tl.cl = true; L.game.audio.seatThunk?.(0.6); move(L, 'A', 'start', [0, 0, 0], Z, 0, -0.05); }
    const fill = Math.max(0, Math.min(1, (u - 1.0) / 1.4));
    let w;
    if (u < 2.4) w = 0;
    else if (u < 4.4) w = 160 * Math.sin((u - 2.4) * 3.0); // lavado: va y viene
    else w = Math.min(1500, (u - 4.4) ** 2 * 520);
    tl.ang = ((tl.ang || 0) + (u < 4.4 ? 0 : w / 60)) % 360;
    const ang = u < 4.4 ? (u >= 2.4 ? 60 * Math.sin((u - 2.4) * 3.0) : 0) : tl.ang;
    const R = rotAbout([0, TY, 0], Z, ang);
    poseParts(L, 'A', SPIN, R);
    poseParts(L, 'A', ['dpul'], rotAbout([0, TY, 0], Z, ang));
    poseParts(L, 'A', ['mpul'], rotAbout([MP[0], MP[1], 0], Z, ang * 3.8));
    const drain = u > 4.4 ? Math.min(1, (u - 4.4) / 0.8) : 0;
    const lvl = fill * (1 - drain);
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.visible = true;
    const h = Math.max(0.01, lvl * 1.5);
    water.visible = lvl > 0.01;
    water.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, TY - 1.45 + h / 2, 0.3)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)).multiply(new THREE.Matrix4().makeScale(1, 1.4, h / 1.42 > 1 ? 1 : 1));
    water.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, TY - 1.42 + h / 2, 0.25)).multiply(new THREE.Matrix4().makeScale(2.7, h, 2.9)).multiply(new THREE.Matrix4().makeRotationX(0));
    water.geometry === water.geometry;
    clothes.forEach((m) => {
      const i = m.userData.i;
      const a = (ang + i * 72) * Math.PI / 180;
      const rr = u > 4.4 ? 1.05 : 0.65 + 0.15 * Math.sin(u * 2 + i);
      const y = TY + Math.sin(a) * rr * (u > 4.4 ? 1 : 0.6) - (u > 4.4 ? 0 : 0.55);
      m.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * rr, y, -0.1 + (i % 3) * 0.5)).multiply(new THREE.Matrix4().makeRotationY(a));
      m.matrixAutoUpdate = false;
      m.matrixWorldNeedsUpdate = true;
    });
    g.matrixWorldNeedsUpdate = true;
    // vibración del centrifugado
    const vib = u > 5.2 ? 0.03 * Math.min(1, (u - 5.2)) : 0;
    L.work.position.x += vib * Math.sin(u * 60) - (tl.vx || 0); tl.vx = vib * Math.sin(u * 60);
    const left = Math.max(0, Math.ceil(45 * (1 - u / 7.2)));
    disp((c, W, H) => {
      c.fillStyle = '#0b0f1a'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#7fd4ff'; c.font = `bold ${Math.round(H * 0.68)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(u < 0.8 ? '--:--' : `0:${String(left).padStart(2, '0')}`, W / 2, H / 2 + 1);
    }, u, u >= 0 ? 1 : 0);
    const a = L.game.audio;
    if (a?.ok && u > 1 && u - (tl.h || 0) > 0.15) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.2, u > 4.4 ? 'bandpass' : 'lowpass', u > 4.4 ? 200 + Math.min(1200, w) : 700, 0.8, 0.045 * (a.volume ?? 1), 0.18); }
  },
});

export const LAVARROPAS = {
  id: 'apl-lavarropas',
  workshop: 'electrodomesticos',
  order: 9,
  name: 'Lavarropas',
  subtitle: 'Cuba sobre amortiguadores, tambor con paletas, poleas y correa; puerta con bisagras y cajón corredizo.',
  doneTitle: '¡LAVARROPAS TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Lavarropas', root: base, zoom: 1.8,
      steps: [
        { id: 'shL', name: 'Amortiguador izquierdo', make: shock(-1), host: { part: 'root', socket: 'shL' } },
        { id: 'shR', name: 'Amortiguador derecho', make: shock(1), host: { part: 'root', socket: 'shR' } },
        { id: 'motor', name: 'Motor', make: motor, host: { part: 'root', socket: 'motor' } },
        { id: 'mpul', name: 'Polea del motor', make: motorPulley, host: { part: 'motor', socket: 'pul' }, face: 0.9 },
        { id: 'pump', name: 'Bomba de agua', make: pump, host: { part: 'root', socket: 'pump' } },
        { id: 'hose', name: 'Manguera', make: hose, host: { part: 'pump', socket: 'hose' } },
        { id: 'tub', name: 'Cuba', make: tub, host: { part: 'shL', socket: 'tub' } },
        { id: 'spL', name: 'Resorte izquierdo', make: spring(-1), host: { part: 'tub', socket: 'spL' } },
        { id: 'spR', name: 'Resorte derecho', make: spring(1), host: { part: 'tub', socket: 'spR' } },
        { id: 'dpul', name: 'Polea del tambor', make: drumPulley, host: { part: 'tub', socket: 'pul' } },
        { id: 'belt', name: 'Correa', make: belt, host: { part: 'motor', socket: 'belt' } },
        { id: 'frame', name: 'Bastidor', make: frame, host: { part: 'root', socket: 'frame' } },
        { id: 'drum', name: 'Tambor', make: drum, host: { part: 'tub', socket: 'drum' }, uprightYaw: 0, uprightTilt: 0 }, // por la boca de la cuba, de frente
        ...PADDLES.map((_, i) => ({ id: `p${i}`, name: 'Paleta', make: paddle(i), host: { part: 'drum', socket: `p${i}` }, uprightYaw: 0, uprightTilt: i === 0 ? -14 : 0 })), // la de arriba, un poco desde abajo (si no, el borde de la cuba la tapa)
        { id: 'valve', name: 'Electroválvula', make: valve, host: { part: 'frame', socket: 'valve' } },
        { id: 'fuelle', name: 'Fuelle', make: fuelle, host: { part: 'tub', socket: 'fuelle' } },
        { id: 'sideL', name: 'Lateral izquierdo', make: side(-1), host: { part: 'root', socket: 'sideL' }, upright: true, uprightYaw: 72, uprightTilt: 28 },
        { id: 'sideR', name: 'Lateral derecho', make: side(1), host: { part: 'root', socket: 'sideR' }, upright: true, uprightYaw: -72, uprightTilt: 28 },
        { id: 'front', name: 'Frente', make: front, host: { part: 'root', socket: 'front' } },
        { id: 'hB', name: 'Bisagra inferior', make: hinge(0), host: { part: 'front', socket: 'hB' } },
        { id: 'hT', name: 'Bisagra superior', make: hinge(1), host: { part: 'front', socket: 'hT' } },
        { id: 'door', name: 'Puerta', make: door, host: { part: 'front', socket: 'door' } },
        { id: 'handle', name: 'Manija', make: handle, host: { part: 'door', socket: 'handle' } },
        { id: 'filter', name: 'Tapa del filtro', make: filter, host: { part: 'front', socket: 'filter' } },
        { id: 'ctrl', name: 'Panel de control', make: ctrl, host: { part: 'frame', socket: 'panel' } },
        { id: 'disp', name: 'Pantalla', make: display, host: { part: 'ctrl', socket: 'disp' } },
        { id: 'knob', name: 'Perilla de programas', make: knob, host: { part: 'ctrl', socket: 'knob' } },
        { id: 'start', name: 'Botón de inicio', make: start, host: { part: 'ctrl', socket: 'start' } },
        { id: 'drawer', name: 'Cajón de detergente', make: drawer, host: { part: 'frame', socket: 'drawer' } },
        { id: 'lid', name: 'Tapa superior', make: lid, host: { part: 'frame', socket: 'lid' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'frame', socket: 'cord' } },
      ],
    },
  ],
  // motor: en el borde de su cuna que da a la cámara (afuera del bobinado); bomba: dos esquinas (lejos de la manguera);
  // electroválvula: entre sus dos bocas; bisagras y manija: dos cada una; tapa: atrás, sobre los laterales
  screwAt: {
    motor: [[-0.52, 0.5, 0.07], [-0.52, -0.5, 0.07]],
    pump: [[0.22, 0.22, 0.07], [-0.22, -0.22, 0.07]],
    valve: [[0, 0.1, 0.05], [0, -0.1, 0.05]],
    hB: [[0, 0.12, 0.06], [0, -0.12, 0.06]], hT: [[0, 0.12, 0.06], [0, -0.12, 0.06]],
    handle: [[0, 0.32, 0.06], [0, -0.32, 0.06]],
    lid: [[2.72, 1.22], [-2.72, 1.22]],
  },
  toolOpts: { cord: { cable: { yaw: [150, 215], el: 40 } } },
  xray: [{ asm: 'A', part: 'sideL' }, { asm: 'A', part: 'front' }, { asm: 'A', part: 'lid' }],
  animate,
  crankRate: 70,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 3.3, 0.5] },
  thumb: { yaw: 24, pitch: 14 },
};
