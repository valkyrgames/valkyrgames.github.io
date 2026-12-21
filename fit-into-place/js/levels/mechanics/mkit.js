// Ayudas compartidas del taller MECÁNICA: engranajes, ruedas y poses de mecanismos.
// Reutiliza el kit de Electrónica (marco derecho, piezas con enchufe, box3, cinemáticas).

import * as THREE from 'three';
export * from '../electronics/kit.js';
import { poseParts, rotAbout, localFrame } from '../electronics/kit.js';

export const MEC = {
  blue: 0x2f6fe0, blueD: 0x1d4fb0, red: 0xe23a3a, redD: 0xb02626, yellow: 0xffd93d, yellowD: 0xd99a0a,
  orange: 0xff8a1f, green: 0x2fa84f, greenD: 0x1f7a39, steel: 0xc9d1e3, steelD: 0x8a93a6, dark: 0x2b2f3d,
  rubber: 0x24262e, wood: 0xb5773d, woodD: 0x8a5428, cream: 0xf3ead8, white: 0xf4f6fb, black: 0x17191f,
};

/** (u, v) del plano canónico de cada eje: z → (x, y) · y → (x, -z) · x → (-z, y). */
export const uv = (axis, p) => (axis === 'z' ? [p[0], p[1]] : axis === 'y' ? [p[0], -p[2]] : [-p[2], p[1]]);
const REF = { x: [0, 1, 0], y: [1, 0, 0], z: [1, 0, 0] };

/** Contorno de un engranaje recto (dientes trapezoidales, con juego). */
export function gearPts(R, n, cu = 0, cv = 0, phase = 0) {
  const m = (2 * R) / n, p = (Math.PI * 2) / n;
  const Rt = R + m * 0.95, Rr = R - m * 1.15;
  const pts = [];
  for (let k = 0; k < n; k++) {
    const f = phase + k * p;
    for (const [a, r] of [[-0.3, Rr], [-0.13, Rt], [0.13, Rt], [0.3, Rr]]) pts.push([cu + Math.cos(f + a * p) * r, cv + Math.sin(f + a * p) * r]);
  }
  return pts;
}
/** Engranaje en el eje `axis` centrado en c, de w0 a w1 a lo largo del eje. sockets como en slab (at en diseño). */
export function gear(b, axis, c, R, n, w0, w1, color, { phase = 0, sockets = [], bevel = 0.03 } = {}) {
  const [cu, cv] = uv(axis, c);
  b.slab(axis, gearPts(R, n, cu, cv, phase), w0, w1, color, { bevel, sockets: sockets.map((s) => ({ face: 'top', ref: REF[axis], ...s })) });
}
/** Fase del engranaje B para que engrane con A (ángulos en el plano (u, v) del eje). */
export function meshPhase(ca, na, phA, cb, nb) {
  const pA = (Math.PI * 2) / na, pB = (Math.PI * 2) / nb;
  const al = Math.atan2(cb[1] - ca[1], cb[0] - ca[0]);
  const mod = (x, q) => ((x % q) + q) % q;
  const da = mod(al - phA, pA);
  const db = pB * (0.5 - da / pA);
  return al + Math.PI - db;
}
/** Disco (círculo) en el plano de un eje. */
export function circ(axis, c, r, n = 32) {
  const [cu, cv] = uv(axis, c);
  const pts = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push([cu + Math.cos(t) * r, cv + Math.sin(t) * r]); }
  return pts;
}
/** Placa circular con zócalos en una cara. */
export function discSlab(b, axis, c, r, w0, w1, color, sockets = [], { bevel = 0.04, n = 32 } = {}) {
  b.slab(axis, circ(axis, c, r, n), w0, w1, color, { bevel, sockets: sockets.map((s) => ({ face: 'top', ref: REF[axis], ...s })) });
}
/** Neumático: toro achatado con dibujo, alrededor del eje `axis` en c. */
export function tire(b, axis, c, rIn, rOut, half, color, { seg = 40, lugs = 0, lugColor = null } = {}) {
  const k = Math.min(0.12, (rOut - rIn) / 3, half / 2);
  b.lathe(axis, [[rIn, -half], [rOut - k, -half], [rOut, -half + k], [rOut, half - k], [rOut - k, half], [rIn, half], [rIn, -half]], color, { seg, center: c });
  if (lugs) {
    const A = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
    for (let i = 0; i < lugs; i++) {
      const t = (i / lugs) * Math.PI * 2;
      const d = [Math.cos(t), Math.sin(t)];
      const p = [...c];
      const o = [0, 1, 2].filter((q) => q !== A);
      for (const s of [-1, 1]) {
        const q = [...p];
        q[o[0]] += d[0] * (rOut + 0.02); q[o[1]] += d[1] * (rOut + 0.02); q[A] += s * half * 0.45;
        const sz = [0.14, 0.14, 0.14]; sz[A] = half * 0.75;
        b.box(q, sz, lugColor ?? color, 0.03);
      }
    }
  }
}
/** Rayos (palos) de una rueda en el plano del eje. */
export function spokes(b, axis, c, r0, r1, n, rad, color, w = 0, phase = 0) {
  const A = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const o = [0, 1, 2].filter((q) => q !== A);
  for (let i = 0; i < n; i++) {
    const t = phase + (i / n) * Math.PI * 2;
    const P = (r) => { const q = [...c]; q[o[0]] += Math.cos(t) * r; q[o[1]] += Math.sin(t) * r; q[A] += w; return q; };
    b.pipe([P(r0), P(r1)], rad, color, { seg: 2, radial: 8 });
  }
}

/** Gira piezas alrededor de un eje que pasa por p (grados); pre: matriz previa (traslado del aparato). */
export function spin(L, asm, ids, p, axis, deg, pre = null) {
  const R = rotAbout(p, axis, deg);
  poseParts(L, asm, ids, pre ? pre.clone().multiply(R) : R);
}
export const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const I = () => new THREE.Matrix4();

/** Grupo de utilería que sigue al marco del aparato (L.rec.root). */
export function stageProp(L, key, build) {
  let g = L.props?.[key];
  if (!g) { g = new THREE.Group(); build(g); g.matrixAutoUpdate = false; L.prop(key, g); }
  const root = L.rec.root;
  root.updateWorldMatrix(true, false);
  g.matrix.copy(root.matrixWorld);
  if (L._shift) g.matrix.multiply(L._shift.clone().invert());
  g.matrixWorldNeedsUpdate = true;
  return g;
}
/**
 * Mueve el aparato entero (marco de diseño) durante la cinemática: se aplica sobre L.work después de
 * que deviceFinale lo ubica en el cuadro, así que no se acumula. Llamar ANTES de stageProp.
 */
export function shiftWork(L, M) {
  // al empezar la cinemática el corrimiento entra de a poco (deviceFinale: L._finBlend), no de golpe
  const k = L._finBlend ?? 1;
  if (k < 1) {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    M.decompose(p, q, sc);
    M = new THREE.Matrix4().compose(p.multiplyScalar(k), new THREE.Quaternion().slerp(q, k), new THREE.Vector3(1, 1, 1).lerp(sc, k));
  }
  const W = new THREE.Matrix4().compose(L.work.position, L.work.quaternion, L.work.scale);
  W.multiply(M);
  W.decompose(L.work.position, L.work.quaternion, L.work.scale);
  L.work.updateMatrixWorld(true);
  L._shift = M.clone();
}
export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true, ...o });
export const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/**
 * Puntos del marco de diseño -> marco local de la pieza con enchufe en P mirando a n (para screwAt,
 * allenAt y las opciones de las herramientas). xy: [[x, y, z, r?]] -> [[lx, ly, r?]]; p3: [x, y, z] -> [lx, ly, lz].
 */
export function toLocal(P, n, ref = null) {
  const M = localFrame(P, n, ref);
  const f = (p) => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(M);
  return {
    xy: (list) => list.map((p) => { const v = f(p); return p.length > 3 ? [v.x, v.y, p[3]] : [v.x, v.y]; }),
    p3: (p) => f(p).toArray(),
    dir: (d) => { const o = f([0, 0, 0]); return f(d).sub(o).normalize().toArray(); },
  };
}
