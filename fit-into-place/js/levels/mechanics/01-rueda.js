// MECÁNICA 1 — RUEDA CON EJE
//
// Una base azul con dos soportes de rodamiento. En el soporte izquierdo: el rodamiento y el eje con su
// brida; sobre la brida, la llanta roja con su neumático; el perno pasante cierra la rueda y apoya en
// el rodamiento derecho. El soporte derecho (con su rodamiento y su sombrerete) se arma aparte y baja
// sobre la base. Cinemática: la rueda gira sobre sus rodamientos y acelera.
//
// Marco U (derecho): eje de giro X a la altura y = 2.6. Rueda centrada en x = 0.

import { MEC, elecRoot, part, box3, cyl, X, Y, Z, NX, deviceFinale, discSlab, tire, spokes, spin, I, toLocal } from './mkit.js';

const H = 2.75;
const C = [0, H, 0];

function base() {
  return elecRoot((b) => {
    box3(b, [-3.4, 3.4], [0, 0.5], [-1.4, 1.4], MEC.blue, {
      r: 0.2,
      sockets: [
        { id: 'supL', face: '+y', at: [-2.2, 0.5, 0], pattern: 'key2', s: 0.3 },
        { id: 'supR', face: '+y', at: [2.2, 0.5, 0], pattern: 'key2', s: 0.3 },
      ],
    });
    for (const x of [-3.25, 3.25]) for (const z of [-1.1, 1.1]) cyl(b, 'y', 0.14, 0.5, 0.6, MEC.steel, [x, 0, z], 6);
  }, { name: 'Base', sym: 0 });
}

// soporte de rodamiento (bloque con tapa redonda); sx = lado
// pernos del pie: en las franjas libres de la brida (afuera del bloque y adelante/atrás de él)
const FOOT = (sx) => [[sx * 2.93, -0.55], [sx * 2.93, 0.55], [sx * 2.5, 0.875], [sx * 1.75, 0.875]];
function pillow(b, sx, sockets, bolts = true) {
  const x0 = sx < 0 ? -2.75 : 1.65, x1 = sx < 0 ? -1.65 : 2.75;
  box3(b, [x0 - (sx < 0 ? 0.35 : 0.2), x1 + (sx < 0 ? 0.2 : 0.35)], [0.5, 0.95], [-1.0, 1.0], MEC.blueD, { r: 0.12, axis: 'y' });
  box3(b, [x0, x1], [0.93, H - 0.45], [-0.75, 0.75], MEC.blue, { r: 0.1, axis: 'x' });
  b.slab('x', [...Array(28)].map((_, i) => { const t = (i / 28) * Math.PI * 2; return [Math.cos(t) * 0.75, H + Math.sin(t) * 0.75]; }), x0, x1, MEC.blue, {
    bevel: 0.06,
    sockets: sockets.map((s) => ({ ref: Y, ...s })),
  });
  if (bolts) for (const [x, z] of FOOT(sx)) cyl(b, 'y', 0.1, 0.95, 1.06, MEC.steel, [x, 0, z], 6);
}
const supportL = part([-2.2, 0.5, 0], Y, 'key2', 0.3, MEC.blue, (b) => {
  pillow(b, -1, [{ id: 'bear', at: [-1.65, H, 0], face: 'top', pattern: 'tri', s: 0.25 }], false);
}, 'Soporte izquierdo');

const bearingL = part([-1.65, H, 0], X, 'tri', 0.25, MEC.steel, (b) => {
  discSlab(b, 'x', [0, H, 0], 0.62, -1.65, -1.19, MEC.steel, [{ id: 'axle', at: [-1.19, H, 0], pattern: 'quad', s: 0.22 }]);
  b.tube('x', 0.62, 0.7, -1.62, -1.22, MEC.steelD, { center: [0, H, 0], seg: 40 });
}, 'Rodamiento izquierdo', { sym: 120 });

const axle = part([-1.19, H, 0], X, 'quad', 0.22, MEC.steel, (b) => {
  cyl(b, 'x', 0.24, -1.19, -0.9, MEC.steel, [0, H, 0], 24);
  discSlab(b, 'x', [0, H, 0], 0.62, -0.9, -0.44, MEC.steelD, [{ id: 'rim', at: [-0.44, H, 0], pattern: 'quad', s: 0.25 }]);
}, 'Eje', { sym: 90 });

const rim = part([-0.44, H, 0], X, 'quad', 0.25, MEC.red, (b) => {
  discSlab(b, 'x', [0, H, 0], 0.6, -0.42, 0.42, MEC.redD, [{ id: 'bolt', at: [0.42, H, 0], pattern: 'hex', s: 0.2 }, { id: 'tire', at: [0.42, H + 0.0, 0], pattern: 'mono', s: 0.01 }].slice(0, 1));
  b.tube('x', 1.22, 1.48, -0.34, 0.34, MEC.red, { center: [0, H, 0], seg: 56 });
  for (const s of [-1, 1]) b.tube('x', 1.4, 1.5, s < 0 ? -0.4 : 0.3, s < 0 ? -0.3 : 0.4, MEC.redD, { center: [0, H, 0], seg: 56 });
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2 + 0.3;
    const pts = [];
    for (const [r, w] of [[0.5, 0.16], [1.25, 0.11]]) pts.push([Math.cos(t - w / r) * r, Math.sin(t - w / r) * r], [Math.cos(t + w / r) * r, Math.sin(t + w / r) * r]);
    const P = [pts[0], pts[2], pts[3], pts[1]].map(([u, v]) => [u, H + v]);
    b.prism('x', P, -0.12, 0.12, MEC.red, 0.04);
  }
  // pestaña para el neumático (por dentro de la llanta)
  box3(b, [0.42, 0.88], [H + 1.02, H + 1.26], [-0.12, 0.12], MEC.redD, { r: 0.03, sockets: [{ id: 'tire', face: '+x', at: [0.88, H + 1.14, 0], pattern: 'mono', s: 0.08 }] });
}, 'Llanta', { sym: 0 });

// válvula: sale del flanco del neumático (adelante, abajo) hacia +x, con su tapita
const VA = (-35 * Math.PI) / 180, VR = 1.68;
const VALVE = [0.92, H + Math.sin(VA) * VR, Math.cos(VA) * VR];
const tyre = part([0.88, H + 1.14, 0], X, 'mono', 0.08, MEC.rubber, (b) => {
  tire(b, 'x', [0, H, 0], 1.5, 2.15, 0.52, MEC.rubber, { seg: 48, lugs: 18 });
  cyl(b, 'x', 0.06, 0.4, 0.82, MEC.steel, [0, VALVE[1], VALVE[2]], 10);
  cyl(b, 'x', 0.085, 0.8, 0.92, MEC.steelD, [0, VALVE[1], VALVE[2]], 10);
  box3(b, [0.9, 1.0], [H + 1.02, H + 1.52], [-0.1, 0.1], MEC.rubber, { r: 0.03, axis: 'x' });
}, 'Neumático', { sym: 0 });

const bolt = part([0.42, H, 0], X, 'hex', 0.2, MEC.steel, (b) => {
  b.prism('x', [...Array(6)].map((_, i) => { const t = (i / 6) * Math.PI * 2; return [Math.cos(t) * 0.42, H + Math.sin(t) * 0.42]; }), 0.42, 0.66, MEC.steel, 0.04);
  cyl(b, 'x', 0.24, 0.66, 1.38, MEC.steel, [0, H, 0], 24);
}, 'Perno pasante', { sym: 60 });

// ----------------------------------------------------------------- subconjunto: soporte derecho
const supRRoot = () => elecRoot((b) => {
  pillow(b, 1, [{ id: 'bear', at: [1.65, H, 0], face: 'bottom', pattern: 'tri', s: 0.25 }]);
  box3(b, [1.85, 2.55], [H + 0.75, H + 1.21], [-0.35, 0.35], MEC.blueD, { r: 0.08, sockets: [{ id: 'cap', face: '+y', at: [2.2, H + 1.21, 0], pattern: 'duo', s: 0.18 }] });
}, { name: 'Soporte derecho', sym: 0 }, [{ id: 'mount', at: [2.2, 0.5, 0], n: [0, 1, 0], ref: X, pattern: 'key2', s: 0.3, color: MEC.blueD }]);
const bearingR = part([1.65, H, 0], NX, 'tri', 0.25, MEC.steel, (b) => {
  cyl(b, 'x', 0.62, 1.4, 1.65, MEC.steel, [0, H, 0], 32);
  b.tube('x', 0.62, 0.7, 1.43, 1.63, MEC.steelD, { center: [0, H, 0], seg: 40 });
}, 'Rodamiento derecho', { sym: 120 });
const greaser = part([2.2, H + 1.21, 0], Y, 'duo', 0.18, MEC.yellow, (b) => {
  cyl(b, 'y', 0.16, H + 1.21, H + 1.45, MEC.steel, [2.2, 0, 0], 12);
  b.lathe('y', [[0, H + 1.45], [0.2, H + 1.45], [0.14, H + 1.65], [0, H + 1.7]], MEC.yellow, { seg: 16, center: [2.2, 0, 0] });
}, 'Engrasador', { sym: 180 });
const SUPR = {
  id: 'S', name: 'Soporte derecho', root: supRRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [1, 0.4, 0.8] }, showDur: 1.6, zoom: 1.4,
  steps: [
    { id: 'bearR', name: 'Rodamiento derecho', make: bearingR, host: { part: 'root', socket: 'bear' } },
    { id: 'grease', name: 'Engrasador', make: greaser, host: { part: 'root', socket: 'cap' } },
  ],
};

// ----------------------------------------------------------------- cinemática: gira y acelera
const ROT = ['axle', 'rim', 'tyre', 'bolt'];
const finale = deviceFinale({
  demo: 6,
  look: [0, 2.6, 0],
  spin: 20,
  orbit: 8,
  show(L, tl, { u, done }) {
    if (done) { spin(L, 'A', ROT, C, X, 0); tl.ang = 0; return; }
    if (u < 0) return;
    // velocidad (grados por cuadro a 60 fps) que crece y se estabiliza
    const w = 2 + 26 * Math.min(1, (u / 4) ** 1.6);
    tl.ang = ((tl.ang || 0) + w) % 360;
    spin(L, 'A', ROT, C, X, -tl.ang);
    const a = L.game.audio;
    if (a?.ok && u - (tl.h || 0) > Math.max(0.06, 0.5 - u * 0.11)) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.05, 'bandpass', 900 + w * 30, 2, 0.05 * (a.volume ?? 1), 0.04); }
  },
});

export const RUEDA = {
  id: 'mec-rueda',
  workshop: 'mecanica',
  order: 1,
  name: 'Rueda con eje',
  subtitle: 'Soportes con rodamientos, eje con brida, llanta, neumático y perno pasante.',
  doneTitle: '¡RUEDA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Rueda con eje', root: base, zoom: 1.5,
      steps: [
        { id: 'supL', name: 'Soporte izquierdo', make: supportL, host: { part: 'root', socket: 'supL' } },
        { id: 'bearL', name: 'Rodamiento izquierdo', make: bearingL, host: { part: 'supL', socket: 'bear' } },
        { id: 'axle', name: 'Eje', make: axle, host: { part: 'bearL', socket: 'axle' } },
        { id: 'rim', name: 'Llanta', make: rim, host: { part: 'axle', socket: 'rim' } },
        { id: 'tyre', name: 'Neumático', make: tyre, host: { part: 'rim', socket: 'tire' } },
        { id: 'bolt', name: 'Perno pasante', make: bolt, host: { part: 'rim', socket: 'bolt' } },
        { id: 'supR', name: 'Soporte derecho', sub: SUPR, host: { part: 'root', socket: 'supR' } },
      ],
    },
  ],
  // la brida del soporte izquierdo se atornilla con Allen (en las franjas libres del pie)
  allenAt: { supL: toLocal([-2.2, 0.5, 0], Y).xy(FOOT(-1).map(([x, z]) => [x, 0.95, z, 0.1])) },
  toolOpts: {
    bolt: { wrench: { r: 0.42, h: 0.12 } }, // la llave en la cabeza hexagonal (no en la caña)
    supL: { allen: { len: 2.9 } }, // la manija de la L pasa por arriba del bloque
    axle: { oil: { at: toLocal([-1.19, H, 0], X).p3([-1.05, H + 0.24, 0]), up: toLocal([-1.19, H, 0], X).dir([0, 1, 0]) } },
    tyre: { pump: { at: toLocal([0.88, H + 1.14, 0], X).p3(VALVE), dir: toLocal([0.88, H + 1.14, 0], X).dir([1, 0, 0]), hub: toLocal([0.88, H + 1.14, 0], X).p3(C), axis: toLocal([0.88, H + 1.14, 0], X).dir([1, 0, 0]) } },
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0, 2.4, 0] },
  thumb: { yaw: 32, pitch: 12 },
};
void Z; void I;
