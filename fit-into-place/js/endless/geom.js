// Geometría discreta de La Máquina Imposible (Infinito nuevo). Sin three.js: se prueba en node.
//
// Cada módulo vive en un marco local: su base (por donde se engancha) en el origen y su eje de
// armado en +Y local (las piezas del módulo llegan desde +Y). En el mundo, un módulo se orienta
// con una de las 24 rotaciones de ejes (R: matriz 3×3 de enteros, fila por fila), así que todas
// las cajas siguen siendo alineadas a los ejes y los choques se prueban con cajas exactas.

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  eq: (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
};

/** R · v (R fila por fila). */
export const rot = (R, v) => [
  R[0] * v[0] + R[1] * v[1] + R[2] * v[2],
  R[3] * v[0] + R[4] * v[1] + R[5] * v[2],
  R[6] * v[0] + R[7] * v[1] + R[8] * v[2],
];
/** Punto local -> mundo para un marco { R, p }. */
export const toWorld = (F, v) => V.add(rot(F.R, v), F.p);

/** Matriz cuyas columnas son x, y, z (local -> mundo). */
export const fromCols = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];

export const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
/** Las 4 direcciones perpendiculares a un eje (para el giro del módulo sobre su puerto). */
export const perps = (d) => AXES.filter((a) => V.dot(a, d) === 0);

/**
 * Marco de un módulo que se engancha en un puerto: su +Y local apunta a dir (hacia afuera del
 * puerto) y su +Z local a `roll` (perpendicular a dir).
 */
export function frameAt(p, dir, roll) {
  const y = dir, z = roll, x = V.cross(y, z);
  return { R: fromCols(x, y, z), p: [...p] };
}

/** Caja alineada { min, max } transformada al mundo (exacta para rotaciones de ejes). */
export function boxToWorld(F, b) {
  const a = toWorld(F, b.min), c = toWorld(F, b.max);
  return { min: [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2])], max: [Math.max(a[0], c[0]), Math.max(a[1], c[1]), Math.max(a[2], c[2])] };
}
export const boxHit = (a, b, eps = 1e-6) =>
  a.min[0] < b.max[0] - eps && a.max[0] > b.min[0] + eps &&
  a.min[1] < b.max[1] - eps && a.max[1] > b.min[1] + eps &&
  a.min[2] < b.max[2] - eps && a.max[2] > b.min[2] + eps;
export const boxUnion = (list) => ({
  min: [0, 1, 2].map((k) => Math.min(...list.map((b) => b.min[k]))),
  max: [0, 1, 2].map((k) => Math.max(...list.map((b) => b.max[k]))),
});
export const box = (x0, x1, y0, y1, z0, z1) => ({ min: [x0, y0, z0], max: [x1, y1, z1] });

/** Generador pseudoaleatorio determinista (mismo que difficulty.js). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
