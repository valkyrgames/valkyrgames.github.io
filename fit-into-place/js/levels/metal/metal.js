// Metalurgia: colores de taller, piezas con asiento redondo (para lo que gira) y lo que se
// comparte entre los diez proyectos. Reutiliza los marcos de armado, las piezas y la cinemática de
// Carpintería (../carpentry/wood.js): acá solo se agrega lo propio del metal.
//
// Asiento redondo: las piezas que GIRAN sobre su eje (husillos, manivelas, poleas) no pueden llevar
// el conector dentado (al girar, los dientes atravesarían el zócalo). Entran en un asiento liso
// (enchufe virtual: se alinea su silueta circular), como un buje o un cojinete de verdad.

import * as THREE from 'three';
import { PartBuilder, drawInto, circlePts } from '../../parts.js';

export { UPRIGHT, buildFrame, woodRoot as metalRoot, woodPart as metalPart, box3, hingePose, swing, smooth, furnitureFinale as machineFinale } from '../carpentry/wood.js';

export const METAL = {
  blue: 0x2f6fe0, blueD: 0x2453b5, // pintura azul (morsa, prensa)
  red: 0xe23b3b, redD: 0xb32b2b,
  yellow: 0xffc21a, yellowD: 0xe39b12,
  green: 0x2fae5a, greenD: 0x22864a,
  chrome: 0xe3e9f3, steel: 0xc3cbdb, steelD: 0x7c879d, iron: 0x4d5568, // acero y fundición
  brass: 0xe0b44c, rubber: 0x2b2f3a, wood: 0xc4683f, mark: 0xff8a1f,
};

/** Pieza con asiento redondo de radio r en P (mirando a n), dibujada en el marco derecho U. */
export function seatPart(BT, P, n, ref, r, color, fn, meta) {
  const Pb = new THREE.Vector3(...P).applyMatrix4(BT);
  const nb = new THREE.Vector3(...n).transformDirection(BT);
  const rb = new THREE.Vector3(...ref).transformDirection(BT);
  const b = new PartBuilder({ n: nb.toArray(), ref: rb.toArray(), pattern: 'mono', s: 1, virtual: true, rimPts: circlePts(r, 40) }).plugColorFor(color);
  drawInto(b, new THREE.Matrix4().makeTranslation(-Pb.x, -Pb.y, -Pb.z).multiply(BT), fn);
  return b.build(meta);
}

/** Asiento redondo (sin dientes) en la cara de una pieza: at en U, n hacia afuera. */
export function seatSocket(b, id, at, n, ref, r) {
  b.virtualSocket(id, at, n, ref, 'mono', circlePts(r, 40));
}

/** Pieza suelta para la cinemática final (no es parte del armado): la barra que sujeta la morsa, etc. */
export function propMesh(fn) {
  const b = new PartBuilder();
  fn(b);
  const m = b.build({ name: 'utilería' });
  m.name = 'utilería';
  return m;
}

/**
 * Guion de final para las herramientas que sujetan o aprietan (prensa, gato, llave): abre con su
 * mecanismo, entra la pieza de trabajo (utilería) y cierra hasta morderla, con un golpe seco.
 * T: tiempos desde el aterrizaje { open: [a, b], drop: t, close: [c, d] }. turns(crank): vueltas
 * del husillo (suena un clic cada media vuelta). prop(b): dibuja la pieza en el marco U del conjunto.
 * dropDir: desde dónde llega (unidades), por defecto desde arriba.
 */
export function squeezeAct({ T = { open: [0.4, 1.7], drop: 1.75, close: [2.6, 3.9] }, turns = () => 0, prop, dropDir = [0, 7, 0], asm = 'A' } = {}) {
  const sm = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  return function act(L, tl, u) {
    const rec = L.asm[asm];
    const crank = u < T.close[0] ? 180 * sm((u - T.open[0]) / (T.open[1] - T.open[0])) : 180 + 180 * sm((u - T.close[0]) / (T.close[1] - T.close[0]));
    if (crank !== L.crank) {
      if (Math.floor(turns(crank) * 2) !== Math.floor(turns(L.crank) * 2)) L.game.audio.tick?.();
      L.crank = crank;
      L.def.animate(L, crank);
    }
    let m = L.props?.work;
    if (!m && prop) { m = L.prop('work', propMesh(prop)); rec.root.add(m); }
    if (m) {
      const k = Math.min(1, Math.max(0, (u - T.drop) / 0.55));
      const land = T.drop + 0.55;
      const b = u > land ? 0.12 * Math.abs(Math.sin((u - land) * 14)) * Math.exp(-(u - land) * 9) : 0;
      const f = 1 - k * k;
      const len = Math.hypot(...dropDir) || 1;
      m.visible = u > T.drop;
      m.position.set(dropDir[0] * f + (dropDir[0] / len) * b, dropDir[1] * f + (dropDir[1] / len) * b, dropDir[2] * f + (dropDir[2] / len) * b);
      if (u > land && !tl.workDown) { tl.workDown = true; L.game.audio.clack?.(0, 0.7, true); }
    }
    if (u < 0.3) tl.workDown = tl.clamped = false;
    if (u > T.close[1] && !tl.clamped) {
      tl.clamped = true;
      L.game.audio.seatThunk?.(1);
      L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.45);
    }
  };
}

/** Redondea las esquinas de un contorno (cóncavas o convexas) con radio r (curva de 4 tramos). */
export function filletPts(pts, r = 0.08, seg = 4) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], c = pts[(i + 1) % n];
    const l1 = Math.hypot(a[0] - p[0], a[1] - p[1]), l2 = Math.hypot(c[0] - p[0], c[1] - p[1]);
    const d = Math.min(r, l1 * 0.45, l2 * 0.45);
    const s = [p[0] + ((a[0] - p[0]) / l1) * d, p[1] + ((a[1] - p[1]) / l1) * d];
    const e = [p[0] + ((c[0] - p[0]) / l2) * d, p[1] + ((c[1] - p[1]) / l2) * d];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  }
  return out;
}

/** Pieza con enchufe virtual de silueta cualquiera (rim en el marco del enchufe), dibujada en U. */
export function rimPart(BT, P, n, ref, rim, color, fn, meta) {
  const Pb = new THREE.Vector3(...P).applyMatrix4(BT);
  const nb = new THREE.Vector3(...n).transformDirection(BT);
  const rb = new THREE.Vector3(...ref).transformDirection(BT);
  const b = new PartBuilder({ n: nb.toArray(), ref: rb.toArray(), pattern: 'mono', s: 1, virtual: true, rimPts: rim }).plugColorFor(color);
  drawInto(b, new THREE.Matrix4().makeTranslation(-Pb.x, -Pb.y, -Pb.z).multiply(BT), fn);
  return b.build(meta);
}
