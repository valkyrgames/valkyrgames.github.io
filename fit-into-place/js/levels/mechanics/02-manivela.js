// MECÁNICA 2 — MANIVELA CON BIELA
//
// Sobre la base: el soporte con su buje, el eje, el volante rojo y la manivela con su muñón. Del otro
// lado, la guía con su tope y el deslizador amarillo. La biela une el muñón de la manivela con el
// deslizador y dos pasadores la traban. Cinemática: el volante gira y la biela convierte el giro en
// un vaivén recto del deslizador.
//
// Marco U (derecho): el volante gira en el plano XY alrededor de C = (-1.8, 2.6); el deslizador corre
// sobre la guía a lo largo de X a la misma altura. Biela de 3.2 entre centros.

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, X, Y, Z, deviceFinale, discSlab, poseParts, spin, T, toLocal } from './mkit.js';

const C = [-1.8, 2.6, 0];
const R = 1.0, LR = 3.2;
const P0 = [C[0] + R, C[1]], S0 = [P0[0] + LR, C[1]];

function base() {
  return elecRoot((b) => {
    box3(b, [-3.4, 3.9], [0, 0.4], [-1.4, 2.0], MEC.steelD, {
      r: 0.18,
      sockets: [
        { id: 'pillar', face: '+y', at: [C[0], 0.4, -0.6], pattern: 'key2', s: 0.28 },
        { id: 'rail', face: '+y', at: [1.5, 0.4, 1.23], pattern: 'key2', s: 0.25 },
      ],
    });
    for (const x of [-3.1, 3.6]) for (const z of [-1.1, 1.7]) cyl(b, 'y', 0.12, 0.4, 0.5, MEC.steel, [x, 0, z], 6);
  }, { name: 'Base', sym: 0 });
}

const pillar = part([C[0], 0.4, -0.6], Y, 'key2', 0.28, MEC.steelD, (b) => {
  box3(b, [C[0] - 0.75, C[0] + 0.75], [0.4, 0.8], [-1.0, 0.05], MEC.dark, { r: 0.08, axis: 'y' }); // pie con brida adelante (ahí van sus tornillos)
  box3(b, [C[0] - 0.5, C[0] + 0.5], [0.78, C[1] - 0.4], [-0.9, -0.3], MEC.steelD, { r: 0.08, axis: 'z' });
  discSlab(b, 'z', C, 0.6, -0.9, -0.3, MEC.steelD, [{ id: 'bush', at: [C[0], C[1], -0.3], pattern: 'tri', s: 0.25 }]);
}, 'Soporte');
const bush = part([C[0], C[1], -0.3], Z, 'tri', 0.25, MEC.yellow, (b) => {
  discSlab(b, 'z', C, 0.5, -0.3, 0.16, MEC.yellow, [{ id: 'axle', at: [C[0], C[1], 0.16], pattern: 'quad', s: 0.2 }]);
}, 'Buje', { sym: 120 });
const axle = part([C[0], C[1], 0.16], Z, 'quad', 0.2, MEC.steel, (b) => {
  discSlab(b, 'z', C, 0.3, 0.16, 0.62, MEC.steel, [{ id: 'wheel', at: [C[0], C[1], 0.62], pattern: 'quad', s: 0.2 }]);
}, 'Eje', { sym: 90 });
const flywheel = part([C[0], C[1], 0.62], Z, 'quad', 0.2, MEC.red, (b) => {
  discSlab(b, 'z', C, 0.45, 0.62, 1.1, MEC.redD, [{ id: 'crank', at: [C[0], C[1], 1.1], pattern: 'hex', s: 0.2 }]);
  b.tube('z', 1.12, 1.4, 0.66, 1.06, MEC.red, { center: C, seg: 56 });
  for (let i = 0; i < 5; i++) {
    const t = (i / 5) * Math.PI * 2 + 0.2;
    const pts = [[0.4, -0.12], [1.15, -0.09], [1.15, 0.09], [0.4, 0.12]].map(([r, w]) => [C[0] + Math.cos(t) * r - Math.sin(t) * w, C[1] + Math.sin(t) * r + Math.cos(t) * w]);
    b.prism('z', pts, 0.74, 0.98, MEC.red, 0.04);
  }
}, 'Volante', { sym: 0 });
const crank = part([C[0], C[1], 1.1], Z, 'hex', 0.2, MEC.steel, (b) => {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const t = Math.PI / 2 + (i / 16) * Math.PI; pts.push([C[0] + Math.cos(t) * 0.45, C[1] + Math.sin(t) * 0.45]); }
  for (let i = 0; i <= 16; i++) { const t = -Math.PI / 2 + (i / 16) * Math.PI; pts.push([P0[0] + Math.cos(t) * 0.32, P0[1] + Math.sin(t) * 0.32]); }
  b.slab('z', pts, 1.1, 1.56, MEC.steel, { bevel: 0.05, sockets: [{ id: 'rod', at: [P0[0], P0[1], 1.56], face: 'top', ref: X, pattern: 'mono', s: 0.18 }] });
}, 'Manivela', { sym: 0 });

const rail = part([1.5, 0.4, 1.23], Y, 'key2', 0.25, MEC.dark, (b) => {
  box3(b, [-0.3, 3.4], [0.4, 0.75], [0.7, 1.76], MEC.dark, { r: 0.08, axis: 'y' });
  box3(b, [-0.3, 3.4], [0.73, 2.2], [0.9, 1.56], MEC.steelD, {
    r: 0.06,
    sockets: [
      { id: 'slider', face: '+y', at: [S0[0], 2.2, 1.23], pattern: 'duo', s: 0.2 },
      { id: 'stop', face: '+y', at: [3.2, 2.2, 1.23], pattern: 'mono', s: 0.15 },
    ],
  });
  box3(b, [-0.3, 3.4], [2.0, 2.55], [0.7, 0.88], MEC.steelD, { r: 0.04, axis: 'x' });
}, 'Guía');
const stop = part([3.2, 2.2, 1.23], Y, 'mono', 0.15, MEC.red, (b) => {
  box3(b, [3.0, 3.4], [2.22, 2.85], [0.92, 1.54], MEC.red, { r: 0.08, axis: 'y' });
}, 'Tope', { sym: 0 });
const slider = part([S0[0], 2.2, 1.23], Y, 'duo', 0.2, MEC.yellow, (b) => {
  box3(b, [S0[0] - 0.45, S0[0] + 0.45], [2.22, 3.0], [0.92, 1.54], MEC.yellow, { r: 0.1, axis: 'z' });
  cyl(b, 'z', 0.14, 1.54, 1.57, MEC.steel, [S0[0], S0[1], 0], 16);
}, 'Deslizador', { sym: 180 });

const rod = part([P0[0], P0[1], 1.56], Z, 'mono', 0.18, MEC.steel, (b) => {
  const pts = [];
  for (let i = 0; i <= 16; i++) { const t = Math.PI / 2 + (i / 16) * Math.PI; pts.push([P0[0] + Math.cos(t) * 0.36, P0[1] + Math.sin(t) * 0.36]); }
  pts.push([P0[0] + 0.6, P0[1] - 0.18], [S0[0] - 0.6, S0[1] - 0.18]);
  for (let i = 0; i <= 16; i++) { const t = -Math.PI / 2 + (i / 16) * Math.PI; pts.push([S0[0] + Math.cos(t) * 0.36, S0[1] + Math.sin(t) * 0.36]); }
  pts.push([S0[0] - 0.6, S0[1] + 0.18], [P0[0] + 0.6, P0[1] + 0.18]);
  b.slab('z', pts, 1.58, 2.04, MEC.steelD, {
    bevel: 0.05,
    sockets: [
      { id: 'pinA', at: [P0[0], P0[1], 2.04], face: 'top', ref: X, pattern: 'duo', s: 0.15 },
      { id: 'pinB', at: [S0[0], S0[1], 2.04], face: 'top', ref: X, pattern: 'duo', s: 0.15 },
    ],
  });
}, 'Biela', { sym: 0 });
const pin = (P, name) => part([P[0], P[1], 2.04], Z, 'duo', 0.15, MEC.yellow, (b) => {
  b.lathe('z', [[0, 2.04], [0.26, 2.04], [0.26, 2.14], [0.18, 2.24], [0, 2.26]], MEC.yellow, { seg: 20, center: [P[0], P[1], 0] });
}, name, { sym: 180 });

// ----------------------------------------------------------------- cinemática: biela-manivela
function pose(L, deg) {
  const t = (deg * Math.PI) / 180;
  const P = [C[0] + Math.cos(t) * R, C[1] + Math.sin(t) * R];
  const xs = P[0] + Math.sqrt(LR * LR - (P[1] - C[1]) ** 2);
  const phi = Math.atan2(C[1] - P[1], xs - P[0]);
  spin(L, 'A', ['axle', 'fly', 'crank'], C, Z, deg);
  poseParts(L, 'A', ['rod'], T(P[0] - P0[0], P[1] - P0[1], 0).multiply(new THREE.Matrix4().makeTranslation(P0[0], P0[1], 0).multiply(new THREE.Matrix4().makeRotationZ(phi)).multiply(new THREE.Matrix4().makeTranslation(-P0[0], -P0[1], 0))));
  poseParts(L, 'A', ['slider'], T(xs - S0[0], 0, 0));
  return xs;
}
const finale = deviceFinale({
  demo: 6.5,
  look: [0, 2.4, 0.6],
  spin: 18,
  orbit: 7,
  show(L, tl, { u, done }) {
    if (done) { pose(L, 0); tl.ang = 0; return; }
    if (u < 0) return;
    const w = 1.5 + 7 * Math.min(1, u / 3);
    const prev = tl.ang || 0;
    tl.ang = prev + w;
    pose(L, tl.ang);
    const a = L.game.audio;
    if (a?.ok && Math.floor(tl.ang / 180) !== Math.floor(prev / 180)) a._noise(a.ctx.currentTime + 0.005, 0.06, 'bandpass', 1400, 3, 0.07 * (a.volume ?? 1), 0.05);
  },
});

export const MANIVELA = {
  id: 'mec-manivela',
  workshop: 'mecanica',
  order: 2,
  name: 'Manivela con biela',
  subtitle: 'Volante, eje y manivela; la biela une el muñón con el deslizador que corre por su guía.',
  doneTitle: '¡MECANISMO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Manivela con biela', root: base, zoom: 1.5,
      steps: [
        { id: 'pillar', name: 'Soporte', make: pillar, host: { part: 'root', socket: 'pillar' } },
        { id: 'bush', name: 'Buje', make: bush, host: { part: 'pillar', socket: 'bush' } },
        { id: 'axle', name: 'Eje', make: axle, host: { part: 'bush', socket: 'axle' } },
        { id: 'fly', name: 'Volante', make: flywheel, host: { part: 'axle', socket: 'wheel' } },
        { id: 'crank', name: 'Manivela', make: crank, host: { part: 'fly', socket: 'crank' } },
        { id: 'rail', name: 'Guía', make: rail, host: { part: 'root', socket: 'rail' } },
        { id: 'stop', name: 'Tope', make: stop, host: { part: 'rail', socket: 'stop' } },
        { id: 'slider', name: 'Deslizador', make: slider, host: { part: 'rail', socket: 'slider' } },
        { id: 'rod', name: 'Biela', make: rod, host: { part: 'crank', socket: 'rod' } },
        { id: 'pinA', name: 'Pasador de la manivela', make: pin(P0, 'Pasador de la manivela'), host: { part: 'rod', socket: 'pinA' } },
        { id: 'pinB', name: 'Pasador del deslizador', make: pin(S0, 'Pasador del deslizador'), host: { part: 'rod', socket: 'pinB' } },
      ],
    },
  ],
  // el soporte y la guía se atornillan con Allen en las franjas libres de su pie; la manivela se
  // traba en el eje con un prisionero en el centro
  allenAt: {
    pillar: toLocal([C[0], 0.4, -0.6], Y).xy([[C[0] - 0.45, 0.8, -0.12, 0.09], [C[0] + 0.45, 0.8, -0.12, 0.09]]),
    crank: [[0, 0, 0.16]],
    rail: toLocal([1.5, 0.4, 1.23], Y).xy([[0.05, 0.75, 1.66, 0.075], [1.55, 0.75, 1.66, 0.075], [3.05, 0.75, 1.66, 0.075]]),
  },
  toolOpts: {
    pillar: { allen: { len: 3.0 } }, // la manija pasa por arriba del soporte
    stop: { mallet: { hammer: true, size: 0.6 } },
    pinA: { mallet: { hammer: true, size: 0.5 } },
    pinB: { mallet: { hammer: true, size: 0.5 } },
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0, 2.2, 0.5] },
  thumb: { yaw: 28, pitch: 14 },
};
