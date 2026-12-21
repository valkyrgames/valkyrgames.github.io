// Piezas para el juego: hornea la familia (snap-pieces.js) en UN mesh por pieza
// (colores por vértice, material compartido => 1 draw call) y arma el brillo del borde del zócalo.
//
// Marco de pieza: eje +Z, origen en la cara trasera, cara delantera en z = length.
// El enchufe sobresale hacia -Z. Ángulos de conector como en snap-pieces.js:
// 0° = +X, antihorario visto desde +Z. El juego rota cada pieza con rotation.z = -ángulo.

import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { MAKERS, PALETTE as FAM, teethColorFor } from './snap-pieces.js';
import { MACHINE_MAKERS } from './machine-pieces.js';
import { PATTERNS, CONNECTOR, socketOutline } from './connectors.js';

export const PLUG_DEPTH = CONNECTOR.plugDepth;

const color = new THREE.Color();

function prepare(geo, hex, matrix) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(matrix);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  color.setHex(hex).convertSRGBToLinear();
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = color.r; arr[i * 3 + 1] = color.g; arr[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.clearGroups();
  return g;
}

const tmpMat = new THREE.Matrix4();
/**
 * spec = { kind, main, accent, plugPattern|null, collarPattern }
 * main/accent: nombres de la paleta de la familia (yellow, orange, violet, teal, coral, sky, white).
 * Devuelve el mesh horneado; también deja spec.len y, en mesh.userData.parts, la geometría
 * separada por rol (cuerpo / enchufe) para las verificaciones.
 */
function bake(grp) {
  grp.updateMatrixWorld(true);
  const parts = [];
  grp.traverse((m) => {
    if (!m.isMesh) return;
    const hex = m.material.color.getHex();
    const g = prepare(m.geometry, hex, m.matrixWorld);
    // el fondo oscuro del zócalo se adelanta un pelo para que nunca parpadee contra el cuerpo
    if (hex === FAM.ink) g.applyMatrix4(tmpMat.makeTranslation(0, 0, 0.004));
    parts.push(g);
    m.geometry.dispose();
  });
  const geometry = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  geometry.computeBoundingSphere();
  return geometry;
}

const ALL_MAKERS = { ...MAKERS, ...MACHINE_MAKERS };
/** Piezas nuevas sin tocar las de siempre (La Máquina Imposible registra las suyas). */
export function registerMaker(kind, fn) { if (!ALL_MAKERS[kind]) ALL_MAKERS[kind] = fn; }
export const makerFor = (kind) => ALL_MAKERS[kind]; // (herramientas: revisión de caras superpuestas)

// ---------- caché de geometría (rendimiento) ----------
// Modelar una pieza cuesta 5–25 ms (en un Android medio, un tirón visible en cada pieza nueva).
// La forma solo depende de (tipo, zócalo, opts) y del enchufe; los colores van por vértice.
// Se modela una vez con colores "centinela", se guarda la geometría y cada pieza nueva copia los
// arrays y pinta sus colores: el resultado es idéntico al horneado directo, en ~0.3 ms.
const S_MAIN = 0x0a0b0c, S_ACC = 0x0c0b0a; // nunca están en la paleta
const BODY_TPL = new Map(), PLUG_TPL = new Map();
const TPL_MAX = 48;

/** Hornea el grupo en arrays crudos + rangos de vértices con su "rol" de color. */
function bakeTemplate(grp, onlyPlug = false) {
  grp.updateMatrixWorld(true);
  const parts = [], ranges = [];
  let count = 0;
  grp.traverse((m) => {
    if (!m.isMesh) return;
    const isPlug = m.name === 'plug';
    if (onlyPlug !== isPlug) { m.geometry.dispose(); return; }
    const hex = m.material.color.getHex();
    const g = prepare(m.geometry, hex, m.matrixWorld);
    if (hex === FAM.ink) g.applyMatrix4(tmpMat.makeTranslation(0, 0, 0.004));
    const n = g.attributes.position.count;
    ranges.push({ start: count, count: n, slot: isPlug ? 3 : hex === S_MAIN ? 1 : hex === S_ACC ? 2 : 0, hex });
    count += n;
    parts.push(g);
    m.geometry.dispose();
  });
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o);
    nor.set(g.attributes.normal.array, o);
    o += g.attributes.position.array.length;
    g.dispose();
  }
  return { pos, nor, ranges, count };
}

function geometryFrom(tpls, cols) {
  let n = 0;
  for (const t of tpls) n += t.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const t of tpls) {
    pos.set(t.pos, o * 3);
    nor.set(t.nor, o * 3);
    for (const r of t.ranges) {
      color.setHex(r.slot ? cols[r.slot] : r.hex).convertSRGBToLinear();
      for (let i = (o + r.start) * 3, e = (o + r.start + r.count) * 3; i < e; i += 3) { col[i] = color.r; col[i + 1] = color.g; col[i + 2] = color.b; }
    }
    o += t.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

function lru(map, key, make) {
  let v = map.get(key);
  if (v) { map.delete(key); map.set(key, v); return v; }
  v = make();
  map.set(key, v);
  if (map.size > TPL_MAX) map.delete(map.keys().next().value);
  return v;
}

function bodyTemplate(spec) {
  const key = `${spec.kind}|${spec.collarPattern}|${spec.opts ? JSON.stringify(spec.opts) : ''}`;
  return lru(BODY_TPL, key, () => {
    const opts = { ...(spec.opts || {}), color: S_MAIN, accent: S_ACC, connector: spec.collarPattern };
    if (spec.kind !== 'base') opts.plug = null;
    const grp = ALL_MAKERS[spec.kind](opts);
    const t = bakeTemplate(grp);
    t.len = grp.userData.length;
    t.slots = grp.userData.slots ? JSON.stringify(grp.userData.slots) : null;
    t.ring = grp.userData.ring ? bakeTemplate(grp.userData.ring) : null;
    t.meta = grp.userData.aimNode || grp.userData.topNode ? { aimNode: grp.userData.aimNode || null, topNode: grp.userData.topNode || null } : null;
    t.nodes = grp.userData.nodes ? grp.userData.nodes.map((n) => nodeTemplate(n, (o) => bakeTemplate(o))) : null;
    return t;
  });
}

// ---------- nodos (La Máquina Imposible) ----------
// Una pieza puede traer partes con su propio pivote: móviles (pistón, biela, dedos, hélice) u
// orientables (brazos que apuntan a una dirección de la máquina). Cada nodo se hornea en SU marco
// (pivote en el origen) y se guarda la matriz del pivote; nodes = [{ name, obj, parent, mv, slots }].
function nodeTemplate(n, bakeFn) {
  const o = n.obj;
  o.updateMatrix();
  const matrix = o.matrix.toArray();
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
  o.updateMatrixWorld(true);
  let has = false;
  o.traverse((m) => { if (m.isMesh) has = true; });
  const tpl = has ? bakeFn(o) : null;
  return { name: n.name, parent: n.parent || null, mv: n.mv ? JSON.stringify(n.mv) : null, occ: n.occ || null, matrix, tpl };
}

/** Arma los nodos de una pieza (mallas u objetos vacíos) colgados de la malla principal. */
function attachNodes(mesh, nodes, geoOf) {
  const map = {};
  for (const n of nodes) {
    const o = n.tpl ? new THREE.Mesh(geoOf(n.tpl), pieceMaterial()) : new THREE.Object3D();
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    o.name = n.name;
    new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    if (n.mv) o.userData.mv = JSON.parse(n.mv);
    if (n.occ) o.userData.occ = n.occ;
    o.userData.rest = { p: o.position.clone(), q: o.quaternion.clone() };
    (n.parent ? map[n.parent] : mesh).add(o);
    map[n.name] = o;
  }
  mesh.userData.nodes = map;
}

function plugTemplate(pattern) {
  return lru(PLUG_TPL, pattern, () => bakeTemplate(MAKERS.nut({ color: S_MAIN, connector: null, plug: pattern }), true));
}

export function createPieceMesh(spec) {
  const main = FAM[spec.main], accent = FAM[spec.accent];
  const hasPlug = spec.kind !== 'base' && spec.plugPattern != null;
  if (main === undefined || accent === undefined || !ALL_MAKERS[spec.kind] || (hasPlug && !PATTERNS[spec.plugPattern])) return createPieceMeshDirect(spec);
  const body = bodyTemplate(spec);
  const plug = hasPlug ? plugTemplate(spec.plugPattern) : null;
  const cols = [0, main, accent, teethColorFor(main)];
  spec.len = body.len;
  const mesh = new THREE.Mesh(geometryFrom(plug ? [body, plug] : [body], cols), pieceMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (body.slots) mesh.userData.slots = JSON.parse(body.slots);
  if (body.ring) {
    const ring = new THREE.Mesh(geometryFrom([body.ring], cols), pieceMaterial());
    ring.castShadow = true;
    ring.receiveShadow = true;
    ring.name = 'ring';
    mesh.add(ring);
    mesh.userData.ring = ring;
  }
  if (body.nodes) attachNodes(mesh, body.nodes, (t) => geometryFrom([t], cols));
  if (body.meta) Object.assign(mesh.userData, body.meta);
  mesh.userData.spec = spec;
  return mesh;
}

/** Horneado directo (sin caché). Se usa de respaldo y en las verificaciones. */
export function createPieceMeshDirect(spec) {
  const opts = { ...(spec.opts || {}), color: FAM[spec.main], accent: FAM[spec.accent], connector: spec.collarPattern };
  if (spec.kind !== 'base') opts.plug = spec.plugPattern;
  const grp = ALL_MAKERS[spec.kind](opts);
  const geometry = bake(grp);
  spec.len = grp.userData.length;
  const mesh = new THREE.Mesh(geometry, pieceMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // pieza de máquina: zócalos extra y parte móvil (un mesh hijo que gira sobre su eje)
  if (grp.userData.slots) mesh.userData.slots = grp.userData.slots;
  if (grp.userData.ring) {
    const ring = new THREE.Mesh(bake(grp.userData.ring), pieceMaterial());
    ring.castShadow = true;
    ring.receiveShadow = true;
    ring.name = 'ring';
    mesh.add(ring);
    mesh.userData.ring = ring;
  }
  if (grp.userData.nodes) attachNodes(mesh, grp.userData.nodes.map((n) => nodeTemplate(n, (o) => bake(o))), (g) => g);
  if (grp.userData.aimNode) mesh.userData.aimNode = grp.userData.aimNode;
  if (grp.userData.topNode) mesh.userData.topNode = grp.userData.topNode;
  mesh.userData.spec = spec;
  return mesh;
}

// ---------- brillo del borde del zócalo ----------
// Una banda finita que copia el contorno de la boca del zócalo, apoyada sobre la cara delantera.
// Es la única ayuda visual en juego: se enciende suave cuando la pieza que llega está alineada.
function offsetPts(P, d) {
  const n = P.length;
  const N = P.map((p, i) => { const q = P[(i + 1) % n]; const dx = q[0] - p[0], dy = q[1] - p[1]; const l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  return P.map((p, i) => {
    const a = N[(i - 1 + n) % n], b = N[i];
    let mx = a[0] + b[0], my = a[1] + b[1];
    const l = Math.hypot(mx, my) || 1; mx /= l; my /= l;
    const k = Math.max(0.5, mx * b[0] + my * b[1]);
    return new THREE.Vector2(p[0] + mx * d / k, p[1] + my * d / k);
  });
}
const RIM_CACHE = new Map();
/** Igual que antes, pero se triangula una sola vez por patrón (cada pieza nueva recibe una copia). */
export function buildSocketRimGeometry(pattern) {
  let g = RIM_CACHE.get(pattern);
  if (!g) { g = buildSocketRimGeometryDirect(pattern); RIM_CACHE.set(pattern, g); }
  return g.clone();
}
function buildSocketRimGeometryDirect(pattern) {
  let P = socketOutline(PATTERNS[pattern].slots);
  // antihorario => normales de arista hacia afuera con (dy, -dx)
  let area = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }
  if (area < 0) P = P.slice().reverse();
  const outer = offsetPts(P, CONNECTOR.mouth + 0.085); // más ancha: el rojo de "no entra" se lee de lejos
  const inner = offsetPts(P, CONNECTOR.mouth + 0.008);
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(inner.slice().reverse()));
  return new THREE.ShapeGeometry(shape, 1);
}

// ---------- material compartido ----------
let sharedMaterial = null;
export function pieceMaterial() {
  if (!sharedMaterial) {
    sharedMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.0,
      envMapIntensity: 0.9,
    });
  }
  return sharedMaterial;
}
