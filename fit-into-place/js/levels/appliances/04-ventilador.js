// ELECTRODOMÉSTICOS 4 — VENTILADOR
//
// Un ventilador de mesa retro: base turquesa con tres teclas de velocidad, columna, el mecanismo de
// oscilación (la horquilla), el motor, el eje, la rejilla trasera, la hélice amarilla con su tapa,
// la rejilla delantera (que se traba arriba en la trasera), el emblema, dos clips laterales y la
// perilla de oscilación arriba del motor.
// Lo nuevo: una jaula de dos rejillas alrededor de la hélice; la hélice entra cuando la trasera ya
// está y la delantera cierra todo.
//
// Marco U (se arma derecho, B = U): el piso en y = 0, la hélice mira a +z.
//   base y 0..0.5 (r 2.2) · columna en z -1.15 hasta y 4.5 · horquilla y 4.5..6.3, z -1.4..-0.9
//   motor: eje z de -0.9 a 0.6, centro y 5.6 · hélice z 1.5..1.9 · rejillas z 0.6..2.1 (r 2.45)

import * as THREE from 'three';
import { frameMatrix } from '../../parts.js';
import { ELEC, elecRoot, part, cablePart, box3, cyl, disc, plateZ, X, Y, Z, NX, NZ, deviceFinale, lights, move, notes, smooth, poseParts, rotAbout } from '../electronics/kit.js';

const TEAL = 0x5fd3c4, TEALD = 0x3fb3a5, YEL = 0xffd23a, CHROME = 0xe9eef8, WIRE = 0xcfd6e4;
const CY = 5.6, COLZ = -1.15;
const KEYS = [-0.7, 0, 0.7];

function base() {
  return elecRoot((b) => {
    b.slab('y', disc(2.2, 0, 0, 56), 0, 0.5, TEAL, {
      bevel: 0.14,
      sockets: [
        { id: 'col', at: [0, 0.5, COLZ], face: 'top', ref: X, pattern: 'key2', s: 0.4 },
        ...KEYS.map((x, i) => ({ id: `k${i}`, at: [x, 0.5, 1.25], face: 'top', ref: X, pattern: 'mono', s: 0.2 })),
      ],
    });
    b.boss('cord', [0, 0.25, -2.2], NZ, X, 'mono', 0.18, TEALD, { embed: 0.3, lift: 0.12 }); // (ref X: la misma que el cable)
  }, { name: 'Base', sym: 0 });
}

const column = part([0, 0.5, COLZ], Y, 'key2', 0.4, TEALD, (b) => {
  cyl(b, 'y', 0.3, 0.5, 4.02, CHROME, [0, 0, COLZ], 20);
  b.slab('y', disc(0.92, 0, -COLZ, 36), 0.5, 0.62, TEALD, { bevel: 0.03 }); // brida: se atornilla a la base
  b.lathe('y', [[0, 0.6], [0.6, 0.6], [0.5, 0.78], [0.32, 0.92], [0, 0.92]], TEALD, { seg: 28, center: [0, 0, COLZ] });
  b.slab('y', disc(0.45, 0, -COLZ, 28), 4.0, 4.5, TEALD, { bevel: 0.05, sockets: [{ id: 'yoke', at: [0, 4.5, COLZ], face: 'top', ref: X, pattern: 'tri', s: 0.35 }] });
}, 'Columna');

const yoke = part([0, 4.5, COLZ], Y, 'tri', 0.35, TEALD, (b) => {
  box3(b, [-0.55, 0.55], [4.5, 4.95], [-1.45, -0.92], TEALD, { r: 0.12, axis: 'y' });
  box3(b, [-0.5, 0.5], [4.9, 6.3], [-1.4, -0.9], TEALD, { r: 0.12, sockets: [{ id: 'motor', face: '+z', at: [0, CY, -0.9], pattern: 'key3', s: 0.4 }] });
}, 'Mecanismo de oscilación');

const motor = part([0, CY, -0.9], Z, 'key3', 0.4, CHROME, (b) => {
  b.slab('z', disc(0.9, 0, CY, 40), -0.9, 0.6, CHROME, {
    bevel: 0.12,
    sockets: [
      { id: 'shaft', at: [0, CY, 0.6], face: 'top', ref: X, pattern: 'quad', s: 0.3 },
      { id: 'grille', at: [0.6, CY, 0.6], face: 'top', ref: X, pattern: 'mono', s: 0.2 },
    ],
  });
  b.boss('knob', [0, CY + 1.03, -0.15], Y, X, 'hex', 0.22, CHROME, { embed: 0.3 });
  for (let i = 0; i < 5; i++) b.tube('z', 0.88, 0.94, -0.75 + i * 0.25, -0.65 + i * 0.25, TEALD, { center: [0, CY, 0], seg: 40 });
}, 'Motor');

const shaft = part([0, CY, 0.6], Z, 'quad', 0.3, ELEC.steel, (b) => {
  cyl(b, 'z', 0.12, 0.6, 1.02, ELEC.steel, [0, CY, 0], 12);
  b.slab('z', disc(0.28, 0, CY, 20), 1.0, 1.5, ELEC.steel, { bevel: 0.03, sockets: [{ id: 'fan', at: [0, CY, 1.5], face: 'top', ref: X, pattern: 'tri', s: 0.25 }] });
}, 'Eje', { sym: 90 });

// rejilla: aros + rayos en el plano z = z0
function grilleWires(b, z0, z1, rim) {
  for (const r of [0.85, 1.45, 2.3]) b.tube('z', r, r + 0.08, z0, z1, WIRE, { center: [0, CY, 0], seg: 56 });
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    const p = (r) => [Math.cos(t) * r, CY + Math.sin(t) * r];
    const [ax, ay] = p(0.88), [bx, by] = p(2.32);
    b.pipe([[ax, ay, (z0 + z1) / 2], [bx, by, (z0 + z1) / 2]], 0.04, WIRE, { seg: 2, radial: 6 });
  }
  if (rim) b.tube('z', 2.3, 2.45, rim[0], rim[1], WIRE, { center: [0, CY, 0], seg: 64 });
}
const rearGrille = part([0.6, CY, 0.6], Z, 'mono', 0.2, WIRE, (b) => {
  b.tube('z', 0.36, 0.86, 0.6, 0.82, WIRE, { center: [0, CY, 0], seg: 40 });
  grilleWires(b, 0.7, 0.8, [0.7, 1.95]);
  // tacos: arriba (rejilla delantera) y a los costados (clips)
  box3(b, [-0.3, 0.3], [CY + 2.42, CY + 2.95], [1.45, 1.95], WIRE, { r: 0.06, sockets: [{ id: 'front', face: '+z', at: [0, CY + 2.68, 1.95], pattern: 'mono', s: 0.22 }] });
  box3(b, [2.42, 2.95], [CY - 0.25, CY + 0.25], [1.3, 1.8], WIRE, { r: 0.06, sockets: [{ id: 'clipR', face: '+x', at: [2.95, CY, 1.55], pattern: 'mono', s: 0.18 }] });
  box3(b, [-2.95, -2.42], [CY - 0.25, CY + 0.25], [1.3, 1.8], WIRE, { r: 0.06, sockets: [{ id: 'clipL', face: '-x', at: [-2.95, CY, 1.55], pattern: 'mono', s: 0.18 }] });
}, 'Rejilla trasera', { sym: 0 });

const fan = part([0, CY, 1.5], Z, 'tri', 0.25, YEL, (b) => {
  b.slab('z', disc(0.42, 0, CY, 28), 1.52, 2.02, YEL, { bevel: 0.05, sockets: [{ id: 'cap', at: [0, CY, 2.02], face: 'top', ref: X, pattern: 'duo', s: 0.22 }] });
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const F = frameMatrix([0, CY, 1.66], Z, [Math.cos(t), Math.sin(t), 0]);
    const pts = [];
    for (let k = 0; k <= 10; k++) { const a = (k / 10) * Math.PI; pts.push([0.4 + 0.82 * (1 - Math.cos(a)), 0.55 * Math.sin(a)]); }
    b.prismIn(pts, -0.05, 0.05, F.multiply(new THREE.Matrix4().makeRotationX(0.35)), YEL, 0.02);
  }
}, 'Hélice', { sym: 90 });

const cap = part([0, CY, 2.02], Z, 'duo', 0.22, CHROME, (b) => {
  b.lathe('z', [[0, 2.02], [0.34, 2.02], [0.3, 2.12], [0.16, 2.18], [0, 2.19]], CHROME, { seg: 24, center: [0, CY, 0] });
}, 'Tapa de la hélice', { sym: 180 });

const frontGrille = part([0, CY + 2.68, 1.95], Z, 'mono', 0.22, WIRE, (b) => {
  grilleWires(b, 1.98, 2.08, [1.95, 2.12]);
  plateZ(b, disc(0.72, 0, CY, 40), [disc(0.45, 0, CY, 32), disc(0.13, 0, CY + 0.58, 12)], 1.98, 2.46, WIRE, 0.02);
  b.slab('z', [[-0.2, 0.46], [0.2, 0.46], [0.2, 0.7], [-0.2, 0.7]].map(([x, y]) => [x, CY + y]), 1.98, 2.46, WIRE, { bevel: 0.02, sockets: [{ id: 'badge', at: [0, CY + 0.58, 2.46], face: 'top', ref: X, pattern: 'mono', s: 0.12 }] });
  box3(b, [-0.3, 0.3], [CY + 2.42, CY + 2.95], [1.95, 2.12], WIRE, { r: 0.05, axis: 'z' });
}, 'Rejilla delantera', { sym: 0 });

const badge = part([0, CY + 0.58, 2.46], Z, 'mono', 0.12, TEAL, (b) => {
  b.lathe('z', [[0, 2.48], [0.62, 2.48], [0.6, 2.56], [0, 2.58]], TEAL, { seg: 40, center: [0, CY, 0] });
  cyl(b, 'z', 0.3, 2.56, 2.6, YEL, [0, CY, 0], 24);
}, 'Emblema', { sym: 0 });

const clip = (sx) => part([sx * 2.95, CY, 1.55], sx > 0 ? X : NX, 'mono', 0.18, CHROME, (b) => {
  box3(b, sx > 0 ? [2.95, 3.15] : [-3.15, -2.95], [CY - 0.3, CY + 0.3], [1.25, 2.2], CHROME, { r: 0.06, axis: 'x' });
}, sx > 0 ? 'Clip derecho' : 'Clip izquierdo', { ref: Y });

const key = (i) => part([KEYS[i], 0.5, 1.25], Y, 'mono', 0.2, [ELEC.white, YEL, 0xff7a6b][i], (b) => {
  box3(b, [KEYS[i] - 0.28, KEYS[i] + 0.28], [0.5, 0.78], [1.0, 1.6], [ELEC.white, YEL, 0xff7a6b][i], { r: 0.1, axis: 'y' });
}, `Tecla ${i + 1}`);

const knob = part([0, CY + 1.03, -0.15], Y, 'hex', 0.22, TEALD, (b) => {
  b.lathe('y', [[0, CY + 1.03], [0.3, CY + 1.03], [0.3, CY + 1.23], [0.22, CY + 1.38], [0, CY + 1.4]], TEALD, { seg: 24, center: [0, 0, -0.15] });
}, 'Perilla de oscilación', { sym: 60 });

// ----------------------------------------------------------------- cinemática: acelera y oscila
// ----------------------------------------------------------------- cable de alimentación (sale por atrás de la base)
const CR = 0.06;
const cord = cablePart([0, 0.25, -2.2], NZ, 'mono', 0.18, ELEC.black, [
  [0, 0.25, -2.42], [0, 0.18, -2.75], [0.15, CR, -3.2], [0.9, CR, -3.7], [2.0, CR, -3.85], [2.8, 0.15, -3.85],
], (b) => {
  b.lathe('z', [[0, -2.46], [0.1, -2.46], [0.15, -2.36], [0.2, -2.28], [0.2, -2.2], [0, -2.2]], ELEC.black, { seg: 20, center: [0, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: ELEC.black, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

const HEAD = ['yoke'];
const finale = deviceFinale({
  demo: 7,
  look: [0, 3.6, 0],
  spin: 14,
  orbit: 3,
  camMargin: 0.85,
  show(L, tl, { u, done }) {
    const I = new THREE.Matrix4();
    if (done) { poseParts(L, 'A', HEAD, I); poseParts(L, 'A', ['fan'], I); move(L, 'A', 'k1', [0, 0, 0], Y, 0, 0); tl.fa = 0; return; }
    // tecla 2 → la hélice acelera de a poco; el cabezal oscila (gira la horquilla sobre la columna)
    const pk = u >= 0 && u < 0.3 ? 1 : u >= 0.3 ? 1 : 0;
    move(L, 'A', 'k1', [0, 0, 0], Y, 0, -0.12 * pk);
    const sp = u < 0.2 ? 0 : Math.min(1, ((u - 0.2) / 2.6) ** 1.4);
    tl.fa = ((tl.fa || 0) + sp * 1500 / 60) % 360;
    const osc = u > 2.4 ? 32 * Math.sin((u - 2.4) * 1.1) * Math.min(1, (u - 2.4) / 1) : 0;
    poseParts(L, 'A', HEAD, rotAbout([0, 0, COLZ], Y, osc));
    // la hélice gira dentro de la jaula (en el marco del cabezal ya girado)
    poseParts(L, 'A', ['fan'], rotAbout([0, 0, COLZ], Y, osc).multiply(rotAbout([0, CY, 0], Z, -tl.fa)));
    poseParts(L, 'A', ['cap'], rotAbout([0, 0, COLZ], Y, osc).multiply(rotAbout([0, CY, 0], Z, -tl.fa)));
    const a = L.game.audio;
    if (u < 0) { tl.fa = 0; tl.w = 0; tl.k = false; }
    if (u >= 0 && !tl.k) { tl.k = true; L.game.audio.detent?.(); }
    if (sp > 0.1 && a?.ok && u - (tl.w || 0) > 0.15) { tl.w = u; a._noise(a.ctx.currentTime + 0.005, 0.2, 'lowpass', 300 + 900 * sp, 0.7, 0.05 * sp * (a.volume ?? 1), 0.18); }
  },
});

export const VENTILADOR = {
  id: 'apl-ventilador',
  workshop: 'electrodomesticos',
  order: 4,
  name: 'Ventilador',
  subtitle: 'Motor, eje y hélice dentro de una jaula de dos rejillas; el cabezal oscila sobre la columna.',
  doneTitle: '¡VENTILADOR TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Ventilador', root: base, zoom: 1.7,
      steps: [
        ...KEYS.map((_, i) => ({ id: `k${i}`, name: `Tecla ${i + 1}`, make: key(i), host: { part: 'root', socket: `k${i}` } })),
        { id: 'col', name: 'Columna', make: column, host: { part: 'root', socket: 'col' } },
        { id: 'yoke', name: 'Mecanismo de oscilación', make: yoke, host: { part: 'col', socket: 'yoke' } },
        { id: 'motor', name: 'Motor', make: motor, host: { part: 'yoke', socket: 'motor' } },
        { id: 'knob', name: 'Perilla de oscilación', make: knob, host: { part: 'motor', socket: 'knob' } },
        { id: 'shaft', name: 'Eje', make: shaft, host: { part: 'motor', socket: 'shaft' } },
        { id: 'rear', name: 'Rejilla trasera', make: rearGrille, host: { part: 'motor', socket: 'grille' } },
        { id: 'fan', name: 'Hélice', make: fan, host: { part: 'shaft', socket: 'fan' } },
        { id: 'cap', name: 'Tapa de la hélice', make: cap, host: { part: 'fan', socket: 'cap' } },
        { id: 'front', name: 'Rejilla delantera', make: frontGrille, host: { part: 'rear', socket: 'front' } },
        { id: 'badge', name: 'Emblema', make: badge, host: { part: 'front', socket: 'badge' } },
        { id: 'clipL', name: 'Clip izquierdo', make: clip(-1), host: { part: 'rear', socket: 'clipL' } },
        { id: 'clipR', name: 'Clip derecho', make: clip(1), host: { part: 'rear', socket: 'clipR' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  // la brida de la columna, en diagonal; las dos rejillas se unen arriba con un tornillo que pasa por las dos lengüetas
  screwAt: { col: [[0.53, 0.53, 0.09], [-0.53, -0.53, 0.09]], front: [[0, 0, 0.1]] },
  toolOpts: {
    yoke: { oil: { at: [0, -0.33, 0.0], up: [0, 0, 1] } }, // el pivote: donde el cabezal gira sobre la columna
    shaft: { oil: { at: [0, 0.12, 0.2], up: [0, 1, 0] } }, // el buje del motor, donde entra el eje
    cord: { cable: { yaw: [150, 215], el: 40 } },
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0, 3.6, 0] },
  thumb: { yaw: 30, pitch: 10 },
};
