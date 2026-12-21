// Constructor genérico de PIEZAS DE NIVEL (máquinas armadas por subensamblajes).
//
// Cada pieza se diseña en "coordenadas de diseño": ejes alineados con la máquina terminada
// (X = adelante, Y = arriba, Z = costado), con el ENCHUFE en el origen. El constructor se encarga
// de llevar todo al marco de pieza que usa el juego (eje del enchufe = +Z local, enchufe hacia -Z).
//
// Zócalos:
//   - 'flush': hundidos en una placa (se construyen con slab(); la cara queda al ras)
//   - 'boss' : buje saliente sobre una superficie curva (ejes radiales, núcleo de la hélice)
//   - 'virtual': sin dientes físicos (la correa: se alinea su forma, no un conector)
// Todos usan el conector estándar (connectors.js), con escala s para piezas chicas.
//
// Regla de pose (ver tests/level.test.mjs): el período del patrón del enchufe es múltiplo de la
// simetría visual de la pieza. Así, al asentar, la pieza puede volver a su pose de diseño sin
// que se note: cualquier encastre válido deja la máquina exactamente igual.

import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { prism2, prismGeometry, multiCollarGeometry, FAMILY } from './snap-pieces.js';
import { CONNECTOR, plugOutline, socketOutline, PATTERNS } from './connectors.js';
import { pieceMaterial } from './pieces.js';
import { separateCoplanar } from './coplanar.js';

const { flatCap, V2 } = FAMILY;

export const COL = {
  blue: 0x4660e8, navy: 0x2f3a9e, orange: 0xff8a1f, yellow: 0xffc21a, white: 0xf6f3ff,
  violet: 0x8b4dff, copper: 0xe07b39, steel: 0xcdd5ea, teal: 0x17c3a5, coral: 0xff5a6e,
  sky: 0x3fb2ff, ink: 0x3b2a7a, glow: 0xfff1a8,
};
const teethColor = (c) => (c === COL.white || c === COL.yellow || c === COL.steel || c === COL.glow ? COL.violet : COL.white);

const v3 = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));

/** Marco: origen pos, Z = n, X = ref (ortogonalizado). */
export { ROT_H };
export function frameMatrix(pos, n, ref) {
  const Z = v3(n).normalize();
  const X = v3(ref);
  X.addScaledVector(Z, -X.dot(Z));
  if (X.lengthSq() < 1e-8) X.set(Math.abs(Z.x) < 0.9 ? 1 : 0, Math.abs(Z.x) < 0.9 ? 0 : 1, 0).addScaledVector(Z, -Z.x);
  X.normalize();
  const Y = new THREE.Vector3().crossVectors(Z, X);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(v3(pos));
}

// canónico (u, v, w) -> diseño, según el eje de la placa / torno
const AXIS = {
  z: new THREE.Matrix4(),
  y: new THREE.Matrix4().makeRotationX(-Math.PI / 2), // (u,v,w) -> (u, w, -v)
  x: new THREE.Matrix4().makeRotationY(Math.PI / 2), // (u,v,w) -> (w, v, -u)
};
const ROT_H = new THREE.Matrix4().makeRotationX(Math.PI / 2); // forma con altura en +Y -> altura en +Z

export function circlePts(r, n = 48, cx = 0, cy = 0) {
  const out = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return out;
}
export function roundRectPts(w, h, r, cx = 0, cy = 0, seg = 6) {
  r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3);
  const out = [];
  const corners = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
  for (const [x, y, a0] of corners) for (let i = 0; i <= seg; i++) {
    const t = ((a0 + (i / seg) * 90) * Math.PI) / 180;
    out.push([cx + x + Math.cos(t) * r, cy + y + Math.sin(t) * r]);
  }
  return out;
}

/** Sector de anillo (grados, antihorario de a0 a a1). */
export function sectorPts(rIn, rOut, a0, a1, n = 40) {
  const out = [];
  for (let i = 0; i <= n; i++) { const t = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; out.push([Math.cos(t) * rOut, Math.sin(t) * rOut]); }
  for (let i = n; i >= 0; i--) { const t = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; out.push([Math.cos(t) * rIn, Math.sin(t) * rIn]); }
  return out;
}

/** Envolvente convexa de puntos 2D (cadena monótona), antihoraria. */
export function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export function ccw(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? pts.slice().reverse() : pts;
}

/**
 * Fondo oscuro a la altura de la boca: el zócalo se lee como un agujero con su silueta entera desde
 * cualquier ángulo (con solo el fondo de abajo, de costado las paredes del color de la pieza lo
 * tapaban y quedaba una media luna, o nada). Justo debajo del chaflán de la boca.
 */
const mouthCap = (depth, s) => Math.min(Math.max(0.006, depth - 0.01), CONNECTOR.mouth * Math.min(1, s) + 0.03 * Math.min(1, s));

export class PartBuilder {
  /**
   * plug: { n, ref, pattern, s } en coordenadas de diseño (n = dirección de la pieza hacia afuera
   * del zócalo donde entra). null para raíces de conjunto. virtual: sin dientes (la correa).
   */
  constructor(plug = null) {
    this.items = [];
    this.glassItems = [];
    this.sockets = {};
    this.plugs = {};
    this.plugDef = plug;
    if (plug && !plug.virtual) this.addPlug('main', [0, 0, 0], plug.n, plug.ref, plug.pattern, plug.s ?? 1);
  }

  add(geo, color) {
    if (color === 'glass') this.glassItems.push(geo);
    else this.items.push([geo, color]);
    return geo;
  }

  /** Geometría construida en marco canónico (+Z) llevada a un marco de diseño. */
  addIn(geo, matrix, color) { geo.applyMatrix4(matrix); return this.add(geo, color); }

  addPlug(id, pos, n, ref, pattern, s = 1, color = null) {
    const F = frameMatrix(pos, n, ref);
    const pts = plugOutline(PATTERNS[pattern].slots).map(([x, y]) => [x * s, y * s]);
    const g = prism2(V2(pts), -CONNECTOR.plugDepth * s, 0.01, 0.03 * s, 0).applyMatrix4(ROT_H);
    this.addIn(g, F, color ?? this._plugColor ?? COL.white);
    this.plugs[id] = { matrix: F, pattern, s };
  }

  /** color de los dientes del enchufe (contraste con el cuerpo) */
  plugColorFor(body) { this._plugColor = teethColor(body); return this; }

  // ------------------------------------------------------------ formas
  /**
   * Placa extruida a lo largo de un eje, con zócalos al ras en sus caras.
   * outline: [[u, v]] en el plano canónico del eje (z: u=x v=y · y: u=x v=-z · x: u=-z v=y).
   * sockets: [{ id, at:[x,y,z] diseño (solo importa el plano), face:'top'|'bottom', ref, pattern, s }]
   */
  slab(axis, outline, w0, w1, color, { sockets = [], bevel = 0.06 } = {}) {
    const M = AXIS[axis];
    const Mi = M.clone().invert();
    const nTop = new THREE.Vector3(0, 0, 1).applyMatrix4(M);
    const P = ccw(outline);
    const top = [], bottom = [];
    for (const sk of sockets) {
      const s = sk.s ?? 1;
      const c = v3(sk.at).applyMatrix4(Mi);
      const face = sk.face || 'top';
      c.z = face === 'top' ? w1 : w0;
      const pos = c.clone().applyMatrix4(M);
      const n = face === 'top' ? nTop.clone() : nTop.clone().negate();
      const F = frameMatrix(pos, n, sk.ref);
      const hole = socketOutline(PATTERNS[sk.pattern].slots).map(([x, y]) => {
        const p = new THREE.Vector3(x * s, y * s, 0).applyMatrix4(F).applyMatrix4(Mi);
        return [p.x, p.y];
      });
      (face === 'top' ? top : bottom).push(ccw(hole));
      this.sockets[sk.id] = { matrix: F, pattern: sk.pattern, s };
    }
    // Cada cara se ahueca lo que pide su zócalo más grande (socketDepth × s, igual que boss()):
    // antes era siempre socketDepth entero y en losas finas (o con zócalos en las dos caras) los
    // collares se pisaban y quedaban caras duplicadas que titilaban (z-fighting).
    const D = CONNECTOR.socketDepth;
    const sOf = (face) => Math.max(0, ...sockets.filter((k) => (k.face || 'top') === face).map((k) => k.s ?? 1));
    let dT = top.length ? D * sOf('top') : 0, dB = bottom.length ? D * sOf('bottom') : 0;
    const room = Math.max(0, w1 - w0 - 0.01); // siempre queda un núcleo macizo de 0.01
    // chaflán de la boca a escala del zócalo (como boss()): fijo en 0.025, en un zócalo chico
    // (s 0.05) era tan grande como el agujero y se veía un embudo brillante y borroso, más ancho
    // que el borde verde
    const sMin = (face) => Math.min(...sockets.filter((k) => (k.face || 'top') === face).map((k) => k.s ?? 1));
    const mouthT = top.length ? CONNECTOR.mouth * Math.min(1, sMin('top')) : 0;
    const mouthB = bottom.length ? CONNECTOR.mouth * Math.min(1, sMin('bottom')) : 0;
    if (dT + dB > room) { const k = room / (dT + dB); dT *= k; dB *= k; }
    const geos = [];
    geos.push(prism2(V2(P), w0 + dB, w1 - dT, dB ? 0 : bevel, dT ? 0 : bevel, !dB).applyMatrix4(ROT_H));
    if (dT) {
      geos.push(multiCollarGeometry(V2(P), top, w1 - dT, w1, Math.min(0.04, bevel), mouthT).applyMatrix4(ROT_H));
      for (const h of top) this.add(flatCap(V2(h), w1 - dT + 0.004).applyMatrix4(ROT_H).applyMatrix4(M), COL.ink);
      for (const h of top) this.add(flatCap(V2(h), w1 - mouthCap(dT, sMin('top'))).applyMatrix4(ROT_H).applyMatrix4(M), COL.ink);
    }
    if (dB) {
      const flip = new THREE.Matrix4().makeRotationX(Math.PI).premultiply(new THREE.Matrix4().makeTranslation(0, 0, w0 + dB));
      const mir = bottom.map((h) => ccw(h.map(([u, v]) => [u, -v])));
      const Pm = ccw(P.map(([u, v]) => [u, -v]));
      geos.push(multiCollarGeometry(V2(Pm), mir, 0, dB, Math.min(0.04, bevel), mouthB).applyMatrix4(ROT_H).applyMatrix4(flip));
      for (const h of mir) this.add(flatCap(V2(h), 0.004).applyMatrix4(ROT_H).applyMatrix4(flip).applyMatrix4(M), COL.ink);
      for (const h of mir) this.add(flatCap(V2(h), dB - mouthCap(dB, sMin('bottom'))).applyMatrix4(ROT_H).applyMatrix4(flip).applyMatrix4(M), COL.ink);
    }
    for (const g of geos) this.add(g.applyMatrix4(M), color);
    return this;
  }

  /** Prisma simple (sin zócalos) a lo largo de un eje. */
  prism(axis, outline, w0, w1, color, bevel = 0.06) {
    const g = prism2(V2(ccw(outline)), w0, w1, bevel, bevel).applyMatrix4(ROT_H).applyMatrix4(AXIS[axis]);
    return this.add(g, color);
  }

  /** Prisma con un agujero pasante (correa, coronas). */
  ringPrism(axis, outer, hole, w0, w1, color, c = 0.04) {
    const g = prismGeometry(V2(ccw(outer)), w0, w1, c, V2(ccw(hole)), w1 - w0, 0).applyMatrix4(ROT_H).applyMatrix4(AXIS[axis]);
    return this.add(g, color);
  }

  /** Sólido de revolución alrededor de un eje. profile: [[r, w]] de abajo hacia arriba. */
  lathe(axis, profile, color, { seg = 40, center = [0, 0, 0] } = {}) {
    const g = new THREE.LatheGeometry(profile.map(([r, w]) => new THREE.Vector2(Math.max(0, r), w)), seg);
    g.applyMatrix4(ROT_H).applyMatrix4(AXIS[axis]);
    g.translate(center[0], center[1], center[2]);
    g.computeVertexNormals();
    return this.add(g, color);
  }

  /** Tubo (anillo) con chaflanes. */
  tube(axis, rIn, rOut, w0, w1, color, { c = 0.05, seg = 64, center = [0, 0, 0] } = {}) {
    c = Math.min(c, (rOut - rIn) / 2.5, (w1 - w0) / 2.5);
    const prof = [
      [rIn + c, w0], [rOut - c, w0], [rOut, w0 + c], [rOut, w1 - c], [rOut - c, w1], [rIn + c, w1], [rIn, w1 - c], [rIn, w0 + c], [rIn + c, w0],
    ];
    return this.lathe(axis, prof, color, { seg, center });
  }

  /** Caja redondeada centrada en c, tamaño [sx, sy, sz] (ejes de diseño). */
  box(c, size, color, r = 0.12, rot = null) {
    const [sx, sy, sz] = size;
    const b = Math.min(r, sz / 2.2, sx / 3, sy / 3);
    const shape = new THREE.Shape(roundRectPts(sx, sy, Math.min(r * 1.5, sx / 2, sy / 2)).map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, sz - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 });
    g.translate(0, 0, -(sz - 2 * b) / 2);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
    g.translate(c[0], c[1], c[2]);
    g.computeVertexNormals();
    return this.add(g, color);
  }

  /** Zócalo saliente (buje) sobre una superficie: tope en pos, mirando a n. */
  boss(id, pos, n, ref, pattern, s, color, { embed = 0.3, R = null, lift = 0 } = {}) {
    // lift: cuánto sobresale de la cara donde va (una boca al ras de una cara plana de la misma pieza
    // queda tapada por esa cara: el zócalo no se ve)
    if (lift) pos = v3(pos).addScaledVector(v3(n).normalize(), lift);
    const F = frameMatrix(pos, n, ref);
    const d = CONNECTOR.socketDepth * s;
    const hole = ccw(socketOutline(PATTERNS[pattern].slots).map(([x, y]) => [x * s, y * s]));
    const circ = circlePts(R ?? 0.98 * s, 40);
    this.addIn(prism2(V2(circ), -d - embed, -d, 0, 0).applyMatrix4(ROT_H), F, color);
    this.addIn(multiCollarGeometry(V2(circ), [hole], -d, 0, 0.03 * s, CONNECTOR.mouth * s).applyMatrix4(ROT_H), F, color);
    this.addIn(flatCap(V2(hole), -d + 0.004).applyMatrix4(ROT_H), F, COL.ink);
    this.addIn(flatCap(V2(hole), -mouthCap(d, s)).applyMatrix4(ROT_H), F, COL.ink);
    this.sockets[id] = { matrix: F, pattern, s };
    return this;
  }

  /** Enchufe sin dientes (conjuntos que se alinean por su forma: cigüeñal, bielas). */
  virtualPlug(id, pos, n, ref, pattern, rimPts) {
    this.plugs[id] = { matrix: frameMatrix(pos, n, ref), pattern, s: 1, virtual: true, rimPts };
    return this;
  }

  /** Torno en un marco cualquiera (F: Z = eje). profile: [[r, h]] a lo largo de Z. */
  latheIn(profile, F, color, seg = 40) {
    const g = new THREE.LatheGeometry(profile.map(([r, w]) => new THREE.Vector2(Math.max(0, r), w)), seg);
    g.applyMatrix4(ROT_H).applyMatrix4(F);
    g.computeVertexNormals();
    return this.add(g, color);
  }

  /**
   * Placa con agujeros pasantes y zócalos al ras en su cara de arriba (w1), como slab(): el zócalo es
   * parte de la placa (sin pestaña metida en un agujero, que dejaba un anillo de más alrededor).
   * sockets: [{ id, at:[x,y,z] (diseño; solo importa el plano), ref, pattern, s }]
   */
  holedSlabIn(outline, holes, w0, w1, F, color, c = 0.03, sockets = []) {
    if (!sockets.length) return this.holedPlateIn(outline, holes, w0, w1, F, color, c);
    const Fi = F.clone().invert();
    const nTop = new THREE.Vector3(0, 0, 1).transformDirection(F);
    const top = [];
    for (const sk of sockets) {
      const s = sk.s ?? 1;
      const q = v3(sk.at).applyMatrix4(Fi); q.z = w1;
      const Fs = frameMatrix(q.applyMatrix4(F), nTop, sk.ref);
      top.push(ccw(socketOutline(PATTERNS[sk.pattern].slots).map(([x, y]) => { const p = new THREE.Vector3(x * s, y * s, 0).applyMatrix4(Fs).applyMatrix4(Fi); return [p.x, p.y]; })));
      this.sockets[sk.id] = { matrix: Fs, pattern: sk.pattern, s };
    }
    const sMax = Math.max(...sockets.map((k) => k.s ?? 1)), sMin = Math.min(...sockets.map((k) => k.s ?? 1));
    const dT = Math.min(CONNECTOR.socketDepth * sMax, Math.max(0, w1 - w0 - 0.01));
    // cuerpo con los agujeros pasantes hasta el fondo de los zócalos; arriba, el cuello con todos los agujeros
    this.add(multiCollarGeometry(V2(ccw(outline)), holes.map(ccw), w0, w1 - dT, 0, 0, true).applyMatrix4(ROT_H).applyMatrix4(F), color);
    this.add(multiCollarGeometry(V2(ccw(outline)), holes.map(ccw).concat(top), w1 - dT, w1, c, CONNECTOR.mouth * Math.min(1, sMin)).applyMatrix4(ROT_H).applyMatrix4(F), color);
    for (const h of top) this.add(flatCap(V2(h), w1 - dT + 0.004).applyMatrix4(ROT_H).applyMatrix4(F), COL.ink);
    for (const h of top) this.add(flatCap(V2(h), w1 - mouthCap(dT, sMin)).applyMatrix4(ROT_H).applyMatrix4(F), COL.ink);
    return this;
  }

  /** Placa con agujeros pasantes en un marco cualquiera (F: Z = espesor). outline/holes en XY. */
  holedPlateIn(outline, holes, w0, w1, F, color, c = 0.03) {
    const g = multiCollarGeometry(V2(ccw(outline)), holes.map(ccw), w0, w1, c, undefined, true).applyMatrix4(ROT_H).applyMatrix4(F);
    return this.add(g, color);
  }

  /** Prisma en un marco cualquiera (F: Z = espesor). */
  prismIn(outline, w0, w1, F, color, bevel = 0.05) {
    const g = prism2(V2(ccw(outline)), w0, w1, bevel, bevel).applyMatrix4(ROT_H).applyMatrix4(F);
    return this.add(g, color);
  }

  /** Tubo curvo (escape, conductos) por puntos de diseño. */
  pipe(points, r, color, { seg = 48, radial = 12 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => v3(p)));
    const g = new THREE.TubeGeometry(curve, seg, r, radial, false);
    this.add(g, color);
    // tapas en los extremos
    for (const [u, sgn] of [[0, -1], [1, 1]]) {
      const P = curve.getPointAt(u), T = curve.getTangentAt(u).multiplyScalar(sgn);
      const F = frameMatrix(P, T, Math.abs(T.y) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      const cap = new THREE.CircleGeometry(r, radial).applyMatrix4(F);
      this.add(cap, color);
    }
    return this;
  }

  /** Zócalo sin dientes (la correa): la guía es la forma de la pieza que llega. */
  virtualSocket(id, pos, n, ref, pattern, rimPts) {
    this.sockets[id] = { matrix: frameMatrix(pos, n, ref), pattern, s: 1, virtual: true, rimPts };
    return this;
  }

  // ------------------------------------------------------------ armado
  /** Hornea todo en un mesh (colores por vértice) + un hijo de vidrio si hace falta. */
  build(meta = {}) {
    const p = this.plugDef;
    // diseño -> marco de pieza (enchufe en el origen, eje +Z)
    const F = p ? frameMatrix([0, 0, 0], p.n, p.ref) : new THREE.Matrix4();
    const Fi = F.clone().invert();
    const color = new THREE.Color();
    const parts = this.items.map(([geo, hex]) => {
      let g = geo.index ? geo.toNonIndexed() : geo;
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(Fi);
      color.setHex(hex).convertSRGBToLinear();
      const n = g.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      g.clearGroups();
      return g;
    });
    // caras de distinto color en el mismo plano: se ordenan para que no titilen (ver coplanar.js)
    // (varias pasadas: al adelantar una cara puede quedar pegada a otra que también se adelantó)
    for (let pass = 0; pass < 6 && separateCoplanar(parts); pass++);
    // verificación (tools/level-intersect.mjs): cada sólido por separado, en marco de pieza
    const solids = PartBuilder.keepSolids ? parts.map((g) => g.clone()) : null;
    const geometry = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const mesh = new THREE.Mesh(geometry, pieceMaterial());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (this.glassItems.length) {
      const gg = mergeGeometries(this.glassItems.map((g) => {
        let x = g.index ? g.toNonIndexed() : g;
        for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal') x.deleteAttribute(k);
        return x.applyMatrix4(Fi);
      }), false);
      const glass = new THREE.Mesh(gg, glassMaterial());
      glass.renderOrder = 3;
      glass.name = 'glass';
      mesh.add(glass);
      if (solids) glass.userData.solids = [gg.clone()];
    }
    const toLocal = (m) => Fi.clone().multiply(m);
    const sockets = {};
    for (const [id, s] of Object.entries(this.sockets)) sockets[id] = { ...s, matrix: toLocal(s.matrix), id };
    const plugs = {};
    for (const [id, s] of Object.entries(this.plugs)) plugs[id] = { ...s, matrix: toLocal(s.matrix), id };
    if (p && p.virtual) plugs.main = { matrix: new THREE.Matrix4(), pattern: p.pattern, s: 1, virtual: true, rimPts: p.rimPts, id: 'main' };
    if (solids) mesh.userData.solids = solids;
    mesh.userData.part = {
      ...meta,
      sockets,
      plugs,
      plug: p ? { pattern: p.pattern, s: p.s ?? 1, virtual: !!p.virtual, rimPts: p.rimPts || null } : null,
      depth: p ? CONNECTOR.plugDepth * (p.virtual ? 1 : p.s ?? 1) : 0,
      radius: geometry.boundingSphere.radius,
    };
    return mesh;
  }
}

PartBuilder.keepSolids = false;

/** Geometría de un enchufe suelto en su propio marco (para resaltarlo en piezas grandes). */
export function plugGeometry(pattern, s = 1) {
  const pts = plugOutline(PATTERNS[pattern].slots).map(([x, y]) => [x * s, y * s]);
  return prism2(V2(pts), -CONNECTOR.plugDepth * s, 0.01, 0.03 * s, 0).applyMatrix4(ROT_H);
}

let _glass = null;
export function glassMaterial() {
  if (!_glass) {
    _glass = new THREE.MeshPhysicalMaterial({
      color: 0xd8ecff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.26,
      depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4,
      // un vidrio al ras de una cara opaca (el fondo de un depósito, un lente sobre su tapa) titilaba: el
      // vidrio queda siempre apenas detrás, así gana la cara opaca y no se reparten los píxeles
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4,
    });
  }
  return _glass;
}

/** Libera geometrías de un objeto y sus hijos (los materiales son compartidos). */
export function disposeTree(o) {
  o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); });
}

// ------------------------------------------------------------ dibujo en el marco de la máquina
// Piezas dibujadas directamente en el marco de la máquina terminada (M) y corridas para que su
// enchufe quede en el origen: la posición final sale de las mismas medidas (la usa el Reloj).

/** Copia lo dibujado en un constructor auxiliar al constructor b, a través de la matriz Mx. */
export function drawInto(b, Mx, fn) {
  const t = new PartBuilder();
  t._plugColor = b._plugColor;
  fn(t);
  for (const [g, col] of t.items) { g.applyMatrix4(Mx); b.items.push([g, col]); }
  for (const g of t.glassItems) { g.applyMatrix4(Mx); b.glassItems.push(g); }
  for (const [id, s] of Object.entries(t.sockets)) b.sockets[id] = { ...s, matrix: Mx.clone().multiply(s.matrix) };
  for (const [id, s] of Object.entries(t.plugs)) b.plugs[id] = { ...s, matrix: Mx.clone().multiply(s.matrix) };
  return b;
}

/** Pieza con su enchufe en P (marco M) mirando a n, dibujada en coordenadas de M. */
export function partAt(P, n, ref, pattern, s, color, fn, meta) {
  const b = new PartBuilder({ n, ref, pattern, s }).plugColorFor(color);
  drawInto(b, new THREE.Matrix4().makeTranslation(-P[0], -P[1], -P[2]), fn);
  return b.build(meta);
}

/** Pieza con enchufe virtual (sin dientes: se alinea su silueta rimPts) en P, dibujada en M. */
export function virtualPartAt(P, n, ref, rimPts, color, fn, meta) {
  const b = new PartBuilder({ n, ref, pattern: 'mono', s: 1, virtual: true, rimPts }).plugColorFor(color);
  drawInto(b, new THREE.Matrix4().makeTranslation(-P[0], -P[1], -P[2]), fn);
  return b.build(meta);
}
