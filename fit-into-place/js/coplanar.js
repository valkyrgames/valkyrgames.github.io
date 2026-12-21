// Separación de caras coplanares (anti z-fighting) dentro de una pieza.
//
// Una pieza se arma con muchos sólidos (prismas, tornos, calcos, franjas) que después se funden en
// una sola malla con color por vértice. Cuando dos sólidos (de distinto color, o del mismo pero con
// normales distintas, que hacen titilar el brillo) tienen caras en el
// mismo plano y mirando al mismo lado (la tapa de un eje al ras de la cara de una polea, una franja
// apoyada justo sobre la tapa, el fondo de un zócalo), la GPU no sabe cuál va adelante: los píxeles
// se reparten al azar y, con la pieza girando, titilan todo el tiempo.
//
// Acá se buscan esos pares y se decide uno: gana la cara de MENOS superficie en ese plano (el
// detalle sobre la cara grande; a igual superficie, el sólido agregado después) y se adelanta lo
// justo para quedar SEP por delante. El corrimiento es de milésimas: no se ve, solo ordena.

import * as THREE from 'three';

export const COPLANAR_SEP = 0.004; // separación mínima entre caras de distinto color (unidades de pieza)
const NQ = 200; // cuantización de normales para agrupar planos
const DQ = 1e-4; // cuantización de la distancia al origen de un plano (identidad del plano)

/**
 * parts: geometrías NO indexadas (mismo marco), una por sólido. Modifica posiciones.
 * Devuelve cuántos planos se corrieron.
 */
export function separateCoplanar(parts, sep = COPLANAR_SEP) {
  // 1) triángulos con su plano (sin objetos por triángulo: arreglos planos, claves numéricas)
  let total = 0;
  for (const g of parts) total += (g.attributes.position.count / 3) | 0;
  if (total < 2) return 0;
  const K = new Int32Array(total), IX = new Int32Array(total), NK = new Float64Array(total);
  const N = new Float32Array(total * 3), D = new Float64Array(total), AR = new Float32Array(total);
  const BB = new Float32Array(total * 6); // caja de cada triángulo (descarte rápido)
  let m = 0;
  parts.forEach((g, k) => {
    const p = g.attributes.position.array;
    for (let i = 0; i + 8 < g.attributes.position.count * 3; i += 9) {
      const ax = p[i], ay = p[i + 1], az = p[i + 2];
      const ux = p[i + 3] - ax, uy = p[i + 4] - ay, uz = p[i + 5] - az;
      const vx = p[i + 6] - ax, vy = p[i + 7] - ay, vz = p[i + 8] - az;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const L = Math.hypot(nx, ny, nz);
      if (L < 2e-7) continue;
      nx /= L; ny /= L; nz /= L;
      K[m] = k; IX[m] = i; N[m * 3] = nx; N[m * 3 + 1] = ny; N[m * 3 + 2] = nz;
      D[m] = nx * ax + ny * ay + nz * az; AR[m] = L / 2;
      for (let q = 0; q < 3; q++) {
        BB[m * 6 + q] = Math.min(p[i + q], p[i + 3 + q], p[i + 6 + q]);
        BB[m * 6 + 3 + q] = Math.max(p[i + q], p[i + 3 + q], p[i + 6 + q]);
      }
      NK[m] = (Math.round(nx * NQ) + NQ) * 160801 + (Math.round(ny * NQ) + NQ) * 401 + (Math.round(nz * NQ) + NQ);
      m++;
    }
  });
  // 2) cubetas por (normal, franja de distancia)
  const buckets = new Map();
  for (let t = 0; t < m; t++) {
    const key = NK[t] * 1e7 + Math.floor(D[t] / sep);
    let L = buckets.get(key);
    if (!L) buckets.set(key, (L = []));
    L.push(t);
  }
  const dr = (t) => Math.round(D[t] / DQ);
  // 3) pares de distinto color, mismo sentido, a menos de sep y que se solapen de verdad
  const pa = [[0, 0], [0, 0], [0, 0]], pb = [[0, 0], [0, 0], [0, 0]];
  const proj = (t, ux, uy, uz, vx, vy, vz, out) => {
    const p = parts[K[t]].attributes.position.array;
    for (let q = 0; q < 3; q++) { const o = IX[t] + q * 3; out[q][0] = p[o] * ux + p[o + 1] * uy + p[o + 2] * uz; out[q][1] = p[o] * vx + p[o + 1] * vy + p[o + 2] * vz; }
    return out;
  };
  const shift = new Map(); // `${K}|${plano}` -> { by, lists, k, d }
  for (const [key, L0] of buckets) {
    // solo hace falta mirar la cubeta y la siguiente (la anterior ya miró a esta)
    const L1 = buckets.get(key + 1);
    const lists = L1 ? [L0, L1] : [L0];
    if (L0.length + (L1 ? L1.length : 0) < 2) continue;
    // hace falta más de un sólido en la cubeta (mismo color también: con normales distintas el
    // brillo titila igual)
    let mixed = false;
    const k0 = K[L0[0]];
    for (const Lx of lists) for (const t of Lx) if (K[t] !== k0) { mixed = true; break; }
    if (!mixed) continue;
    // superficie de cada sólido en cada plano de estas cubetas
    const area = new Map();
    for (const Lx of lists) for (const t of Lx) { const id = K[t] * 1e7 + dr(t); area.set(id, (area.get(id) || 0) + AR[t]); }
    const lists3 = [buckets.get(key - 1), L0, L1, buckets.get(key + 2)].filter(Boolean);
    for (let x = 0; x < L0.length; x++) {
      const t = L0[x];
      for (const Lx of lists) for (let y = Lx === L0 ? x + 1 : 0; y < Lx.length; y++) {
        const s = Lx[y];
        if (K[s] === K[t]) continue;
        const bt = t * 6, bs = s * 6, e = 1e-4 + sep;
        if (BB[bt] > BB[bs + 3] + e || BB[bs] > BB[bt + 3] + e || BB[bt + 1] > BB[bs + 4] + e || BB[bs + 1] > BB[bt + 4] + e || BB[bt + 2] > BB[bs + 5] + e || BB[bs + 2] > BB[bt + 5] + e) continue;
        const dot = N[t * 3] * N[s * 3] + N[t * 3 + 1] * N[s * 3 + 1] + N[t * 3 + 2] * N[s * 3 + 2];
        if (dot < 0.9999 || Math.abs(D[t] - D[s]) >= sep - 1e-6) continue;
        const nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2];
        const rx = Math.abs(nx) < 0.9 ? 1 : 0, ry = 1 - rx;
        let ux = ny * 0 - nz * ry, uy = nz * rx - nx * 0, uz = nx * ry - ny * rx;
        const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
        const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
        if (overlap2(proj(t, ux, uy, uz, vx, vy, vz, pa), proj(s, ux, uy, uz, vx, vy, vz, pb)) < 1e-4) continue;
        // gana el de menos superficie en su plano (a igual superficie, el agregado después)
        const At = area.get(K[t] * 1e7 + dr(t)), As = area.get(K[s] * 1e7 + dr(s));
        const later = K[s] > K[t] ? s : t, earlier = later === s ? t : s;
        let win, lose;
        if (At < As * 0.98) { win = t; lose = s; } else if (As < At * 0.98) { win = s; lose = t; } else { win = later; lose = earlier; }
        const by = D[lose] + sep - D[win];
        if (by <= 0) continue;
        const id = `${K[win]}|${NK[win]}|${dr(win)}`;
        const cur = shift.get(id);
        if (!cur) shift.set(id, { by, lists: lists3, k: K[win], d: dr(win), nk: NK[win] });
        else if (cur.by < by) cur.by = by;
      }
    }
  }
  if (!shift.size) return 0;
  // 4) correr los planos ganadores (todos sus triángulos están en estas cubetas o las vecinas)
  const done = new Set();
  for (const { by, lists, k, d, nk } of shift.values()) for (const Lx of lists) for (const t of Lx) {
    if (K[t] !== k || NK[t] !== nk || dr(t) !== d || done.has(t)) continue;
    done.add(t);
    const p = parts[k].attributes.position.array;
    for (let q = 0; q < 3; q++) { const o = IX[t] + q * 3; p[o] += N[t * 3] * by; p[o + 1] += N[t * 3 + 1] * by; p[o + 2] += N[t * 3 + 2] * by; }
  }
  for (const g of parts) g.attributes.position.needsUpdate = true;
  return shift.size;
}

/** Profundidad de solape (SAT) entre dos triángulos 2D; 0 si solo se tocan o no se tocan. */
function overlap2(A, B) {
  let best = Infinity;
  for (const T of [A, B]) for (let i = 0; i < 3; i++) {
    const p = T[i], q = T[(i + 1) % 3];
    let ax = -(q[1] - p[1]), ay = q[0] - p[0];
    const L = Math.hypot(ax, ay);
    if (L < 1e-12) continue;
    ax /= L; ay /= L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const x of A) { const d = x[0] * ax + x[1] * ay; if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const x of B) { const d = x[0] * ax + x[1] * ay; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o < best) best = o;
    if (best <= 0) return 0;
  }
  return best;
}
