// Curva de dificultad. Módulo puro.
//
// Principio: cada variable tiene su propia "pista" de keyframes y las rampas
// están ESCALONADAS: mientras sube la velocidad, la tolerancia se mantiene, y
// viceversa. Los conectores nuevos aparecen en tramos donde nada más cambia.

import { PATTERNS, period } from './connectors.js';

// [piezasColocadas, valor] — interpolación lineal entre keyframes.
export const ENDLESS_CURVE = {
  approach: [ // segundos desde que aparece la pieza hasta el contacto
    // sube despacio y en escalones largos: siempre hay tiempo de reaccionar
    [0, 2.7], [3, 2.7], [10, 2.3], [26, 2.3], [32, 2.0], [50, 2.0],
    [56, 1.78], [78, 1.78], [86, 1.6], [112, 1.6], [125, 1.45], [160, 1.35], [240, 1.28],
  ],
  perfectTol: [ // grados de tolerancia a cada lado (la ranura se dibuja con esta holgura exacta)
    [0, 13], [14, 13], [20, 10.5], [38, 10.5], [44, 8.5], [62, 8.5], [70, 7], [94, 7], [106, 6],
  ],
  goodExtra: [ // grados extra en los que el chaflán todavía guía el diente (GOOD)
    [0, 7], [20, 6], [76, 5], [112, 4.5],
  ],
  offsetMin: [[0, 14], [3, 14], [8, 22], [30, 28], [60, 34]],
  offsetMax: [[0, 26], [3, 26], [8, 48], [24, 70], [48, 120], [70, 160]],
  // °/s de giro propio de la estructura (objetivo móvil). En el Infinito no gira nunca: con la
  // estructura girando sola se volvía demasiado difícil (la dificultad la llevan velocidad y tolerancia)
  structureSpin: [[0, 0]],
  // momento en que aparece cada conector (nunca dos en el mismo tramo)
  unlocks: { quad: 0, tri: 11, duo: 24, hex: 36, mono: 46, key2: 66, key3: 90 },
  // cuerpos de la familia: 3 al principio, el resto se suma de a uno
  bodies: { hub: 0, gear: 0, nut: 0, cross: 5, windowRing: 11, trefoil: 17, ribbed: 23, lugBlock: 30, spacer: 40 },
};

// Infinito: ninguna pieza vuela menos que esto, sumando impulso y racha. La curva sigue apretando de
// a poco (giro de la estructura, tolerancia, conectores nuevos) pero la velocidad tiene techo: nunca
// se vuelve imposible.
export const ENDLESS_MIN_APPROACH = 1.15;
// Impulso (perfectos seguidos) en el Infinito: como mucho +15 % de velocidad.
export const ENDLESS_MAX_MOMENTUM = 0.15;
// Cuando la máquina gira para ir a un zócalo de otro lado, la pieza siguiente tarda hasta esto más.
export const ENDLESS_TURN_EXTRA = 0.7;

export function unlockedBodies(n, curve = ENDLESS_CURVE) {
  return Object.entries(curve.bodies).filter(([, at]) => n >= at).map(([k]) => k);
}
export function introducedBody(n, curve = ENDLESS_CURVE) {
  for (const [k, at] of Object.entries(curve.bodies)) if (at > 0 && n === at) return k;
  return null;
}

export function sampleTrack(track, n) {
  if (n <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [x1, y1] = track[i];
    if (n <= x1) {
      const [x0, y0] = track[i - 1];
      return y0 + ((y1 - y0) * (n - x0)) / (x1 - x0);
    }
  }
  return track[track.length - 1][1];
}

/** Parámetros numéricos para la pieza número n (0 = primera pieza a encastrar). */
export function paramsAt(n, curve = ENDLESS_CURVE) {
  const perfectTol = sampleTrack(curve.perfectTol, n);
  return {
    approach: sampleTrack(curve.approach, n),
    perfectTol,
    goodTol: perfectTol + sampleTrack(curve.goodExtra, n),
    offsetMin: sampleTrack(curve.offsetMin, n),
    offsetMax: sampleTrack(curve.offsetMax, n),
    structureSpin: sampleTrack(curve.structureSpin, n),
  };
}

export function unlockedPatterns(n, curve = ENDLESS_CURVE) {
  return Object.entries(curve.unlocks)
    .filter(([, at]) => n >= at)
    .map(([name]) => name);
}

/** Patrón recién desbloqueado exactamente en n (o n-1, para que se repita y se aprenda). */
export function introducedPattern(n, curve = ENDLESS_CURVE) {
  for (const [name, at] of Object.entries(curve.unlocks)) {
    if (at > 0 && (n === at || n === at + 1)) return name;
  }
  return null;
}

/**
 * Elige el patrón del zócalo para la pieza n. Evita repetir tres veces seguidas
 * y pesa más los conectores nuevos durante un rato para que se aprendan.
 */
export function pickPattern(n, prevPatterns, rng, curve = ENDLESS_CURVE) {
  const intro = introducedPattern(n, curve);
  if (intro) return intro;
  const pool = unlockedPatterns(n, curve);
  const last2 = prevPatterns.slice(-2);
  const weights = pool.map((name) => {
    const age = n - curve.unlocks[name];
    let w = age < 12 ? 2.2 : 1;
    if (last2.length === 2 && last2[0] === name && last2[1] === name) w = 0;
    return w;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return pool[0];
  let r = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Desfase inicial (grados) entre la pieza entrante y la orientación correcta.
 * Se acota al medio período del patrón: más allá, la simetría acerca otra solución.
 * `breather` => pieza de respiro (tras un error o en hitos).
 */
export function pickOffset(n, pattern, rng, { breather = false, curve = ENDLESS_CURVE } = {}) {
  const p = paramsAt(n, curve);
  const half = period(pattern) / 2;
  let lo = p.offsetMin;
  let hi = p.offsetMax;
  if (breather) hi = Math.max(lo, hi * 0.45);
  hi = Math.min(hi, half - 4);
  // siempre tiene que haber que mover el dedo: nunca nace alineada
  lo = Math.min(Math.max(lo, p.perfectTol + 4), hi);
  const mag = lo + (hi - lo) * rng();
  return (rng() < 0.5 ? -1 : 1) * mag;
}

/** Comprueba que la exigencia sea humanamente posible (usado por los tests). */
export function requiredDegPerSec(n, curve = ENDLESS_CURVE, reactionSec = 0.35) {
  const p = paramsAt(n, curve);
  return (p.offsetMax + p.structureSpin * p.approach) / Math.max(0.2, p.approach - reactionSec);
}

export function patternsExist(curve = ENDLESS_CURVE) {
  return Object.keys(curve.unlocks).every((k) => k in PATTERNS);
}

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
