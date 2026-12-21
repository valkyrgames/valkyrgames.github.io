// MECÁNICA 3 — SISTEMA DE ENGRANAJES
//
// Tres soportes sobre la base azul; en cada uno, su eje y su engranaje (gris grande de 24 dientes,
// rojo de 14 y amarillo de 10), trabados con una tuerca. La manivela con su perilla mueve el grande.
// Cinemática: el grande gira y arrastra a los otros dos con relaciones 24:14:10 y sentidos alternados.
//
// Marco U (derecho): engranajes en el plano XY (eje Z), módulo 0.16.

import { MEC, elecRoot, part, box3, cyl, X, Y, Z, deviceFinale, discSlab, gear, meshPhase, spin, toLocal } from './mkit.js';

const G = [
  { c: [-1.4, 3.0, 0], n: 24, color: MEC.steelD, name: 'Engranaje grande' },
  { c: [1.64, 3.0, 0], n: 14, color: MEC.red, name: 'Engranaje mediano' },
  { c: [1.64 + 1.92 * Math.cos(0.96), 3.0 + 1.92 * Math.sin(0.96), 0], n: 10, color: MEC.yellow, name: 'Engranaje chico' },
];
for (const g of G) g.R = (0.16 * g.n) / 2;
G[0].ph = 0;
G[1].ph = meshPhase(G[0].c, G[0].n, G[0].ph, G[1].c, G[1].n);
G[2].ph = meshPhase(G[1].c, G[1].n, G[1].ph, G[2].c, G[2].n);
const ARM = [G[0].c[0] + 0.95, G[0].c[1]], KNOB = [G[0].c[0] + 1.55, G[0].c[1]];

function base() {
  return elecRoot((b) => {
    box3(b, [-4.0, 4.2], [0, 0.5], [-1.5, 1.3], MEC.blue, {
      r: 0.2,
      sockets: G.map((g, i) => ({ id: `p${i}`, face: '+y', at: [g.c[0], 0.5, -0.6], pattern: 'key2', s: 0.25 })),
    });
    for (const x of [-3.7, 3.9]) for (const z of [-1.2, 1.0]) cyl(b, 'y', 0.12, 0.5, 0.6, MEC.steel, [x, 0, z], 6);
  }, { name: 'Base', sym: 0 });
}

const pillar = (i) => part([G[i].c[0], 0.5, -0.6], Y, 'key2', 0.25, MEC.blue, (b) => {
  const [x, y] = G[i].c;
  box3(b, [x - 0.45, x + 0.45], [0.5, 0.85], [-1.32, -0.15], MEC.blueD, { r: 0.08, axis: 'y' }); // pie con brida atrás (sus dos tornillos)
  box3(b, [x - 0.38, x + 0.38], [0.83, y - 0.3], [-0.9, -0.3], MEC.blue, { r: 0.08, axis: 'z' });
  discSlab(b, 'z', [x, y, 0], 0.5, -0.9, -0.3, MEC.blue, [{ id: 'axle', at: [x, y, -0.3], pattern: 'tri', s: 0.22 }]);
}, `Soporte ${i + 1}`);
const axle = (i) => part([G[i].c[0], G[i].c[1], -0.3], Z, 'tri', 0.22, MEC.steel, (b) => {
  discSlab(b, 'z', G[i].c, 0.3, -0.3, 0.16, MEC.steel, [{ id: 'gear', at: [G[i].c[0], G[i].c[1], 0.16], pattern: 'quad', s: 0.18 }]);
}, `Eje ${i + 1}`, { sym: 120 });
const gearPart = (i) => part([G[i].c[0], G[i].c[1], 0.16], Z, 'quad', 0.18, G[i].color, (b) => {
  const g = G[i];
  const sockets = [{ id: 'nut', at: [g.c[0], g.c[1], 0.62], pattern: 'hex', s: 0.16 }];
  if (i === 0) sockets.push({ id: 'arm', at: [ARM[0], ARM[1], 0.62], pattern: 'mono', s: 0.15 });
  gear(b, 'z', g.c, g.R, g.n, 0.16, 0.62, g.color, { phase: g.ph, sockets });
  if (g.n > 12) for (let k = 0; k < 5; k++) { const t = (k / 5) * Math.PI * 2 + 0.6; cyl(b, 'z', g.R * 0.18, 0.6, 0.64, MEC.dark, [g.c[0] + Math.cos(t) * g.R * 0.62, g.c[1] + Math.sin(t) * g.R * 0.62, 0], 14); }
}, G[i].name, { sym: 0 });
const nut = (i) => part([G[i].c[0], G[i].c[1], 0.62], Z, 'hex', 0.16, MEC.steel, (b) => {
  const [x, y] = G[i].c;
  b.prism('z', [...Array(6)].map((_, k) => { const t = (k / 6) * Math.PI * 2; return [x + Math.cos(t) * 0.34, y + Math.sin(t) * 0.34]; }), 0.62, 0.86, MEC.steel, 0.04);
}, `Tuerca ${i + 1}`, { sym: 60 });
const arm = part([ARM[0], ARM[1], 0.62], Z, 'mono', 0.15, MEC.red, (b) => {
  const pts = [];
  const a0 = G[0].c[0] + 0.62;
  for (let k = 0; k <= 12; k++) { const t = Math.PI / 2 + (k / 12) * Math.PI; pts.push([a0 + Math.cos(t) * 0.2, ARM[1] + Math.sin(t) * 0.2]); }
  for (let k = 0; k <= 12; k++) { const t = -Math.PI / 2 + (k / 12) * Math.PI; pts.push([KNOB[0] + Math.cos(t) * 0.26, KNOB[1] + Math.sin(t) * 0.26]); }
  b.slab('z', pts, 0.64, 1.1, MEC.red, { bevel: 0.05, sockets: [{ id: 'knob', at: [KNOB[0], KNOB[1], 1.1], face: 'top', ref: X, pattern: 'mono', s: 0.12 }] });
}, 'Manivela', { sym: 0 });
const knob = part([KNOB[0], KNOB[1], 1.1], Z, 'mono', 0.12, MEC.dark, (b) => {
  b.lathe('z', [[0, 1.1], [0.16, 1.1], [0.2, 1.3], [0.22, 1.62], [0.16, 1.72], [0, 1.74]], MEC.dark, { seg: 18, center: [KNOB[0], KNOB[1], 0] });
}, 'Perilla', { sym: 0 });

// ----------------------------------------------------------------- cinemática: tren de engranajes
const GROUPS = [['a0', 'g0', 'n0', 'arm'], ['a1', 'g1', 'n1'], ['a2', 'g2', 'n2']];
function pose(L, a) {
  const angs = [a, (-a * G[0].n) / G[1].n, (a * G[0].n) / G[2].n];
  GROUPS.forEach((ids, i) => spin(L, 'A', ids, G[i].c, Z, angs[i]));
}
const finale = deviceFinale({
  demo: 6.5,
  look: [0.4, 2.8, 0.3],
  spin: 14,
  orbit: 6,
  show(L, tl, { u, done }) {
    if (done) { pose(L, 0); tl.ang = 0; return; }
    if (u < 0) return;
    const w = 0.6 + 2.6 * Math.min(1, u / 3);
    const prev = tl.ang || 0;
    tl.ang = prev + w;
    pose(L, tl.ang);
    const a = L.game.audio;
    const step = 360 / G[2].n;
    if (a?.ok && Math.floor((tl.ang * G[0].n) / G[2].n / step) !== Math.floor((prev * G[0].n) / G[2].n / step)) a._noise(a.ctx.currentTime + 0.005, 0.03, 'bandpass', 2400, 4, 0.05 * (a.volume ?? 1), 0.025);
  },
});

const steps = [];
G.forEach((g, i) => {
  steps.push(
    { id: `p${i}`, name: `Soporte ${i + 1}`, make: pillar(i), host: { part: 'root', socket: `p${i}` } },
    { id: `a${i}`, name: `Eje ${i + 1}`, make: axle(i), host: { part: `p${i}`, socket: 'axle' } },
    { id: `g${i}`, name: g.name, make: gearPart(i), host: { part: `a${i}`, socket: 'gear' } },
    { id: `n${i}`, name: `Tuerca ${i + 1}`, make: nut(i), host: { part: `g${i}`, socket: 'nut' }, toolZoom: 0.8 }, // la llave entra en cuadro desde el primer tirón
  );
});
steps.push(
  { id: 'arm', name: 'Manivela', make: arm, host: { part: 'g0', socket: 'arm' } },
  { id: 'knob', name: 'Perilla', make: knob, host: { part: 'arm', socket: 'knob' } },
);

export const ENGRANAJES = {
  id: 'mec-engranajes',
  workshop: 'mecanica',
  order: 3,
  name: 'Sistema de engranajes',
  subtitle: 'Tres ejes sobre sus soportes; engranajes de 24, 14 y 10 dientes que giran en sentidos alternados.',
  doneTitle: '¡ENGRANAJES TERMINADOS!',
  assemblies: [{ id: 'A', tag: 'A', name: 'Sistema de engranajes', root: base, zoom: 1.5, steps, view: { yawUp: 90 } }], // bocas de arriba: vistas desde atrás (los engranajes van adelante)
  // cada soporte se atornilla por la brida de atrás (se mira desde atrás: los engranajes no tapan); la manivela se traba en el engranaje grande con un prisionero Allen
  screwAt: Object.fromEntries(G.map((g, i) => [`p${i}`, toLocal([g.c[0], 0.5, -0.6], Y).xy([[g.c[0] - 0.24, 0.85, -1.16, 0.08], [g.c[0] + 0.24, 0.85, -1.16, 0.08]])])),
  allenAt: { arm: toLocal([ARM[0], ARM[1], 0.62], Z).xy([[G[0].c[0] + 0.62, ARM[1], 1.1, 0.1]]) },
  finale,
  exploreMotor: 0,
  shots: { center: [0.4, 2.8, 0] },
  thumb: { yaw: 22, pitch: 12 },
};
