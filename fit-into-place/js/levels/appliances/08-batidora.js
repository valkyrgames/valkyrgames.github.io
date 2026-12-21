// ELECTRODOMÉSTICOS 8 — BATIDORA PLANETARIA
//
// Una batidora de pie roja. En la base: la columna (con pasador de bisagra, tapa del pasador, traba
// e interruptor), la platina y el bol de acero con su asa. El CABEZAL se arma aparte (subconjunto):
// chasis, motor, transmisión, eje planetario, batidor, carcasa, tapa frontal con su perilla, palanca
// de velocidad, logo y rejilla trasera; después baja entero sobre la columna, con el batidor
// entrando derecho en el bol. Al final, las cuatro patas.
// Mecanismo real: el cabezal se inclina hacia atrás sobre la bisagra de la columna, alejándose de su
// zócalo; el batidor sale del bol sin tocarlo (probado en siete ángulos).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el bol hacia +z.
//   base y 0..0.5 · columna z -1.6..-0.6 hasta y 4.0 · bisagra en (y 4.0, z -1.6) · bol en z 1.0
//   cabezal: chasis y 4.0..4.5, carcasa hasta y 6.0 · batidor colgando hasta y 1.65

import * as THREE from 'three';
import { ELEC, elecRoot, part, cablePart, box3, cyl, disc, X, Y, Z, NX, NY, NZ, deviceFinale, lights, move, notes, poseParts, rotAbout } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const RED = 0xe8483c, REDD = 0xc23a30, CHROME = 0xe9eef8, STEEL = 0xcdd5ea, BLACK = 0x2b2f3d;
const BOWL = 1.1; // z del centro del bol
const PIVOT = [0, 4.0, -1.6];
const WH = [0.18, BOWL]; // eje del batidor (x, z): corrido del centro (movimiento planetario)
const FEET = [[-1.6, -1.9], [1.6, -1.9], [-1.6, 2.1], [1.6, 2.1]];

function base() {
  return elecRoot((b) => {
    box3(b, [-2.0, 2.0], [0, 0.5], [-2.4, 2.6], RED, {
      r: 0.45,
      sockets: [
        { id: 'col', face: '+y', at: [0, 0.5, -1.1], pattern: 'key2', s: 0.25 },
        { id: 'plat', face: '+y', at: [0, 0.5, BOWL], pattern: 'quad', s: 0.4 },
        ...FEET.map(([x, z], i) => ({ id: `f${i}`, face: '-y', at: [x, 0, z], pattern: 'quad', s: 0.2 })),
      ],
    });
    b.boss('cord', [1.2, 0.25, -2.4], NZ, X, 'mono', 0.18, BLACK, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás: un pasacable negro que sobresale (el borde redondeado de la base tapaba la boca)
  }, { name: 'Base', sym: 0 });
}

const column = part([0, 0.5, -1.1], Y, 'key2', 0.25, RED, (b) => {
  box3(b, [-1.1, 1.1], [0.5, 0.62], [-1.9, -0.3], RED, { r: 0.08, axis: 'y' }); // pie de la columna: dos tornillos a la base
  box3(b, [-0.3, 0.3], [0.5, 4.0], [-1.6, -0.6], RED, { r: 0.08, sockets: [{ id: 'head', face: '+y', at: [0, 4.0, -1.1], pattern: 'key3', s: 0.25 }] });
  box3(b, [0.3, 0.8], [0.5, 3.98], [-1.6, -0.6], RED, {
    r: 0.15,
    sockets: [
      { id: 'pin', face: '+x', at: [0.8, 3.55, -1.3], pattern: 'mono', s: 0.2 },
      { id: 'lock', face: '+x', at: [0.8, 2.4, -1.1], pattern: 'duo', s: 0.2 },
    ],
  });
  box3(b, [-0.8, -0.3], [0.5, 3.98], [-1.6, -0.6], RED, {
    r: 0.15,
    sockets: [
      { id: 'cap', face: '-x', at: [-0.8, 3.55, -1.3], pattern: 'mono', s: 0.2 },
      { id: 'sw', face: '-x', at: [-0.8, 2.4, -1.1], pattern: 'duo', s: 0.2 },
    ],
  });
}, 'Columna');

const pin = part([0.8, 3.55, -1.3], X, 'mono', 0.2, CHROME, (b) => {
  cyl(b, 'x', 0.2, 0.8, 1.02, CHROME, [0, 3.55, -1.3], 18);
}, 'Pasador de bisagra', { ref: Y });
const pinCap = part([-0.8, 3.55, -1.3], NX, 'mono', 0.2, CHROME, (b) => {
  cyl(b, 'x', 0.2, -1.02, -0.8, CHROME, [0, 3.55, -1.3], 18);
}, 'Tapa del pasador', { ref: Y });
const lock = part([0.8, 2.4, -1.1], X, 'duo', 0.2, CHROME, (b) => {
  box3(b, [0.8, 0.95], [2.15, 2.65], [-1.35, -0.85], CHROME, { r: 0.06, axis: 'x' });
  box3(b, [0.95, 1.1], [2.3, 2.5], [-0.95, -0.6], BLACK, { r: 0.05, axis: 'x' });
}, 'Traba del cabezal', { ref: Y });
const sw = part([-0.8, 2.4, -1.1], NX, 'duo', 0.2, BLACK, (b) => {
  box3(b, [-0.98, -0.8], [2.15, 2.65], [-1.32, -0.88], BLACK, { r: 0.08, axis: 'x' });
}, 'Interruptor', { ref: Y });

const platina = part([0, 0.5, BOWL], Y, 'quad', 0.4, CHROME, (b) => {
  b.slab('y', disc(1.0, 0, -BOWL, 40), 0.5, 1.0, CHROME, { bevel: 0.06, sockets: [{ id: 'bowl', at: [0, 1.0, BOWL], face: 'top', ref: X, pattern: 'tri', s: 0.35 }] });
}, 'Platina', { sym: 90 });

const bowl = part([0, 1.0, BOWL], Y, 'tri', 0.35, STEEL, (b) => {
  b.slab('y', disc(0.7, 0, -BOWL, 36), 1.0, 1.5, STEEL, { bevel: 0.05 });
  b.lathe('y', [[0.62, 1.48], [0.72, 1.48], [1.58, 3.2], [1.6, 3.3], [1.5, 3.3], [0.62, 1.58]], STEEL, { seg: 56, center: [0, 0, BOWL] });
  b.boss('handle', [-1.45, 2.6, BOWL], NX, Y, 'mono', 0.22, STEEL, { embed: 0.3 });
}, 'Bol', { sym: 0 });
const bowlHandle = part([-1.45, 2.6, BOWL], NX, 'mono', 0.22, STEEL, (b) => {
  // arco cerrado: arriba en su taco, abajo apoyado en la pared del bol (con su propio taco)
  b.pipe([[-1.52, 2.6, BOWL], [-1.9, 2.56, BOWL], [-2.06, 2.28, BOWL], [-1.88, 1.98, BOWL], [-1.3, 1.92, BOWL], [-0.98, 1.92, BOWL]], 0.08, STEEL, { seg: 40, radial: 8 });
  box3(b, [-1.6, -1.45], [2.45, 2.75], [BOWL - 0.15, BOWL + 0.15], STEEL, { r: 0.04, axis: 'x' });
  box3(b, [-1.06, -0.86], [1.8, 2.04], [BOWL - 0.13, BOWL + 0.13], STEEL, { r: 0.04, axis: 'x' });
}, 'Asa del bol', { ref: Y });

// ----------------------------------------------------------------- subconjunto: el cabezal
function headRoot() {
  return elecRoot((b) => {
    box3(b, [-0.75, 0.75], [4.0, 4.5], [-1.75, 1.7], REDD, {
      r: 0.1,
      sockets: [
        { id: 'motor', face: '+y', at: [0, 4.5, -0.75], pattern: 'quad', s: 0.3 },
        { id: 'gear', face: '+y', at: [0, 4.5, 0.45], pattern: 'duo', s: 0.3 },
        { id: 'hood', face: '+y', at: [0, 4.5, -1.5], pattern: 'mono', s: 0.2 },
        { id: 'hub', face: '-y', at: [0, 4.0, BOWL], pattern: 'tri', s: 0.3 },
      ],
    });
    box3(b, [-0.75, 0.75], [4.0, 4.5], [1.7, 2.2], REDD, { r: 0.1, sockets: [{ id: 'front', face: '+z', at: [0, 4.25, 2.2], pattern: 'key2', s: 0.22 }] });
  }, { name: 'Chasis del cabezal', sym: 0 }, [{ id: 'mount', at: [0, 4.0, -1.1], n: [0, 1, 0], ref: X, pattern: 'key3', s: 0.25, color: REDD }]);
}
const motor = part([0, 4.5, -0.75], Y, 'quad', 0.3, ELEC.copper, (b) => {
  box3(b, [-0.72, 0.72], [4.5, 4.62], [-1.22, -0.28], ELEC.steel, { r: 0.04, axis: 'y' }); // base del motor: dos tornillos al chasis
  cyl(b, 'z', 0.5, -1.28, -0.2, ELEC.copper, [0, 5.05, 0], 28);
}, 'Motor');
const gearbox = part([0, 4.5, 0.45], Y, 'duo', 0.3, ELEC.steel, (b) => {
  box3(b, [-0.5, 0.5], [4.5, 5.2], [-0.1, 1.0], ELEC.steel, { r: 0.1, axis: 'y' });
  for (const z of [0.15, 0.7]) cyl(b, 'x', 0.28, 0.5, 0.58, ELEC.brass, [0, 4.85, z], 16);
}, 'Transmisión');
const hub = part([0, 4.0, BOWL], NY, 'tri', 0.3, CHROME, (b) => {
  b.slab('y', disc(0.45, 0, -BOWL, 28), 3.5, 4.0, CHROME, { bevel: 0.05, sockets: [{ id: 'whisk', at: [WH[0], 3.5, WH[1]], face: 'bottom', ref: X, pattern: 'mono', s: 0.18 }] });
}, 'Eje planetario', { sym: 120 });
const whisk = part([WH[0], 3.5, WH[1]], NY, 'mono', 0.18, CHROME, (b) => {
  cyl(b, 'y', 0.1, 2.75, 3.47, CHROME, [WH[0], 0, WH[1]], 12);
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI;
    const pts = [];
    for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; const r = 0.52 * Math.sin(a / 2); pts.push([WH[0] + Math.cos(t) * r * (k < 8 ? 1 : -1) * 0 + Math.cos(t) * 0.52 * Math.sin(a), 2.8 - 1.1 * (1 - Math.cos(a)) / 2, WH[1] + Math.sin(t) * 0.52 * Math.sin(a)]); }
    b.pipe(pts, 0.03, CHROME, { seg: 48, radial: 6 });
  }
  cyl(b, 'y', 0.16, 2.7, 2.85, CHROME, [WH[0], 0, WH[1]], 14);
}, 'Batidor', { sym: 0 });
const hood = part([0, 4.5, -1.5], Y, 'mono', 0.2, RED, (b) => {
  box3(b, [-0.2, 0.2], [4.5, 5.62], [-1.72, -1.3], RED, { r: 0.05, axis: 'y' });
  box3(b, [0.77, 1.25], [4.0, 5.65], [-2.25, 2.4], RED, { r: 0.2, sockets: [{ id: 'lever', face: '+x', at: [1.25, 4.9, -0.6], pattern: 'mono', s: 0.2 }] });
  box3(b, [-1.25, -0.77], [4.0, 5.65], [-2.25, 2.4], RED, { r: 0.2, sockets: [{ id: 'logo', face: '-x', at: [-1.25, 4.9, 0.6], pattern: 'mono', s: 0.2 }] });
  box3(b, [-1.25, 1.25], [5.6, 6.05], [-2.25, 2.4], RED, { r: 0.4, axis: 'y' });
  box3(b, [-0.77, 0.77], [4.0, 5.62], [-2.25, -1.76], RED, { r: 0.06, sockets: [{ id: 'grille', face: '-z', at: [0, 5.0, -2.25], pattern: 'mono', s: 0.22 }] });
  box3(b, [-0.77, 0.77], [4.75, 5.62], [2.0, 2.4], RED, { r: 0.08, axis: 'z' });
  for (const sx of [-1, 1]) box3(b, sx < 0 ? [-1.27, -0.78] : [0.78, 1.27], [4.02, 4.14], [-2.27, 2.42], CHROME, { r: 0.04, bevel: 0.01, axis: 'y' });
}, 'Carcasa del cabezal');
const frontCover = part([0, 4.25, 2.2], Z, 'key2', 0.22, CHROME, (b) => {
  b.slab('z', disc(0.4, 0, 4.3, 28), 2.2, 2.7, CHROME, { bevel: 0.06, sockets: [{ id: 'knob', at: [0, 4.3, 2.7], face: 'top', ref: X, pattern: 'hex', s: 0.2 }] });
}, 'Tapa frontal', { sym: 0 });
const knob = part([0, 4.3, 2.7], Z, 'hex', 0.2, CHROME, (b) => {
  b.lathe('z', [[0, 2.7], [0.22, 2.7], [0.22, 2.84], [0.15, 2.9], [0, 2.9]], CHROME, { seg: 18, center: [0, 4.3, 0] });
}, 'Perilla de la tapa', { sym: 60 });
const lever = part([1.25, 4.9, -0.6], X, 'mono', 0.2, CHROME, (b) => {
  box3(b, [1.25, 1.33], [4.75, 5.05], [-1.2, 0.0], BLACK, { r: 0.04, axis: 'x' });
  box3(b, [1.25, 1.45], [4.8, 5.0], [-0.72, -0.5], CHROME, { r: 0.05, axis: 'x' });
  b.lathe('x', [[0, 1.45], [0.14, 1.45], [0.14, 1.6], [0, 1.65]], CHROME, { seg: 14, center: [0, 4.9, -0.61] });
}, 'Palanca de velocidad', { ref: Y });
const logo = part([-1.25, 4.9, 0.6], NX, 'mono', 0.2, CHROME, (b) => {
  box3(b, [-1.32, -1.25], [4.7, 5.1], [0.1, 1.1], CHROME, { r: 0.08, axis: 'x' });
}, 'Logo', { ref: Y });
const grille = part([0, 5.0, -2.25], NZ, 'mono', 0.22, BLACK, (b) => {
  box3(b, [-0.6, 0.6], [4.6, 5.4], [-2.33, -2.25], BLACK, { r: 0.08, axis: 'z' });
  for (let i = 0; i < 4; i++) box3(b, [-0.5, 0.5], [4.7 + i * 0.18, 4.78 + i * 0.18], [-2.36, -2.33], RED, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Rejilla trasera');

// ----------------------------------------------------------------- cable de alimentación (sale por atrás de la base)
const FLOOR = -0.12, CR = 0.06;
const cord = cablePart([1.2, 0.25, -2.4], NZ, 'mono', 0.18, BLACK, [
  [1.2, 0.25, -2.62], [1.2, 0.15, -2.95], [1.3, FLOOR + CR, -3.4], [1.9, FLOOR + CR, -3.9], [3.0, FLOOR + CR, -4.05], [3.7, FLOOR + 0.15, -4.05],
], (b) => {
  b.lathe('z', [[0, -2.66], [0.1, -2.66], [0.15, -2.56], [0.2, -2.48], [0.2, -2.4], [0, -2.4]], BLACK, { seg: 20, center: [1.2, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: BLACK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

const foot = (i) => part([FEET[i][0], 0, FEET[i][1]], NY, 'quad', 0.2, BLACK, (b) => {
  cyl(b, 'y', 0.3, -0.12, 0, BLACK, [FEET[i][0], 0, FEET[i][1]], 16);
}, 'Pata', { sym: 90 });

const HEAD = {
  id: 'H', name: 'Cabezal', root: headRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.7, 0.4, 1] }, showDur: 2.0, zoom: 1.5,
  steps: [
    { id: 'motor', name: 'Motor', make: motor, host: { part: 'root', socket: 'motor' } },
    { id: 'gear', name: 'Transmisión', make: gearbox, host: { part: 'root', socket: 'gear' } },
    { id: 'hub', name: 'Eje planetario', make: hub, host: { part: 'root', socket: 'hub' } },
    { id: 'whisk', name: 'Batidor', make: whisk, host: { part: 'hub', socket: 'whisk' } },
    { id: 'hood', name: 'Carcasa del cabezal', make: hood, host: { part: 'root', socket: 'hood' } },
    { id: 'front', name: 'Tapa frontal', make: frontCover, host: { part: 'root', socket: 'front' } },
    { id: 'knob', name: 'Perilla de la tapa', make: knob, host: { part: 'front', socket: 'knob' } },
    { id: 'lever', name: 'Palanca de velocidad', make: lever, host: { part: 'hood', socket: 'lever' } },
    { id: 'logo', name: 'Logo', make: logo, host: { part: 'hood', socket: 'logo' } },
    { id: 'grille', name: 'Rejilla trasera', make: grille, host: { part: 'hood', socket: 'grille' } },
  ],
};

// ----------------------------------------------------------------- mecanismo: el cabezal se inclina
const tilt = (L, k) => poseParts(L, 'H', ['root'], rotAbout(PIVOT, X, -55 * k));
function animate(L, deg) { tilt(L, swing(deg)); }

// ----------------------------------------------------------------- cinemática: baja y bate
function doughProp(L) {
  let g = L.props?.dough;
  if (!g) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffe2b8, roughness: 0.8 }));
    m.matrixAutoUpdate = false;
    g = L.prop('dough', m);
  }
  return g;
}
const finale = deviceFinale({
  demo: 7,
  look: [0, 3.0, 0.4],
  spin: 40,
  orbit: 3,
  show(L, tl, { u, done }) {
    const d = doughProp(L);
    const I = new THREE.Matrix4();
    if (done) { tilt(L, 0); poseParts(L, 'H', ['hub', 'whisk'], I); d.visible = false; return; }
    // arranca inclinado: baja, gira la palanca y bate con movimiento planetario
    tilt(L, u < 0.3 ? 1 : Math.max(0, 1 - (u - 0.3) / 0.9));
    if (u < 0) { tl.hb = 0; tl.wb = 0; tl.k = false; }
    if (u > 1.2 && !tl.k) { tl.k = true; L.game.audio.seatThunk?.(0.6); }
    const run = u > 1.6 ? Math.min(1, (u - 1.6) / 0.8) : 0;
    tl.hb = ((tl.hb || 0) + (run * 220) / 60) % 360; // el eje planetario da vueltas al bol
    tl.wb = ((tl.wb || 0) + (run * 760) / 60) % 360; // y el batidor gira sobre su propio eje (al revés)
    const Mh = rotAbout([0, 0, BOWL], Y, tl.hb);
    poseParts(L, 'H', ['hub'], Mh);
    poseParts(L, 'H', ['whisk'], Mh.clone().multiply(rotAbout([WH[0], 0, WH[1]], Y, -tl.wb)));
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    d.visible = true;
    const wob = 0.06 * run;
    d.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0.05 * Math.sin(u * 7) * run, 2.15, BOWL + 0.05 * Math.cos(u * 7) * run)).multiply(new THREE.Matrix4().makeScale(0.8 + wob * Math.sin(u * 9), 0.4 - wob * Math.sin(u * 9), 0.8 + wob * Math.cos(u * 9)));
    d.matrixWorldNeedsUpdate = true;
    const a = L.game.audio;
    if (run > 0.1 && a?.ok && u - (tl.h || 0) > 0.16) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.2, 'bandpass', 300 + 200 * run, 1.2, 0.05 * run * (a.volume ?? 1), 0.18); }
  },
});

export const BATIDORA = {
  id: 'apl-batidora',
  workshop: 'electrodomesticos',
  order: 8,
  name: 'Batidora planetaria',
  subtitle: 'El cabezal se arma aparte y baja sobre la columna con el batidor dentro del bol; se inclina sobre su bisagra.',
  doneTitle: '¡BATIDORA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Batidora planetaria', root: base, zoom: 1.6,
      steps: [
        { id: 'col', name: 'Columna', make: column, host: { part: 'root', socket: 'col' } },
        { id: 'pin', name: 'Pasador de bisagra', make: pin, host: { part: 'col', socket: 'pin' } },
        { id: 'cap', name: 'Tapa del pasador', make: pinCap, host: { part: 'col', socket: 'cap' } },
        { id: 'lock', name: 'Traba del cabezal', make: lock, host: { part: 'col', socket: 'lock' } },
        { id: 'sw', name: 'Interruptor', make: sw, host: { part: 'col', socket: 'sw' } },
        { id: 'plat', name: 'Platina', make: platina, host: { part: 'root', socket: 'plat' } },
        { id: 'bowl', name: 'Bol', make: bowl, host: { part: 'plat', socket: 'bowl' } },
        { id: 'bh', name: 'Asa del bol', make: bowlHandle, host: { part: 'bowl', socket: 'handle' } },
        { id: 'head', name: 'Cabezal', sub: HEAD, host: { part: 'col', socket: 'head' } },
        ...FEET.map((_, i) => ({ id: `f${i}`, name: 'Pata', make: foot(i), host: { part: 'root', socket: `f${i}` } })),
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  // la columna, en su pie (dos esquinas); la platina, en el aro que deja libre el bol; el motor, en
  // su base (afuera del bobinado); la carcasa, un tornillo arriba sobre su poste trasero
  screwAt: {
    col: [[0.97, -0.68], [-0.97, 0.68]],
    plat: [[0.86, 0], [-0.86, 0]],
    motor: [[-0.6, 0.35], [-0.6, -0.35]], // del lado que se ve (el bobinado tapa el otro)
    hood: [[0, 0]],
  },
  toolOpts: { pin: { mallet: { hammer: true, size: 0.6 } }, gear: { oil: { at: [0.52, 0.3, 0.63], up: [0, 0, 1] } }, cord: { cable: { yaw: [150, 215], el: 40 } } },
  animate,
  crankRate: 70,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 3, 0.3] },
  thumb: { yaw: 40, pitch: 12 },
};
