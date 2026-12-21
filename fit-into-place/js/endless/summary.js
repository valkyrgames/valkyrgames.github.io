// Siluetas livianas (LOD2) de lo ya armado: formas reconocibles de cada pieza con InstancedMesh
// (un draw call por tipo de silueta, capacidad fija). Sirve para:
//   - la vista final del Infinito clásico: toda la torre sin recargar piezas detalladas;
//   - La Máquina Imposible: módulos lejanos (LOD2) y la vista final.
// Cada grupo de siluetas tiene dueño (owner): se puede sacar entero (cambio de LOD) en O(sus piezas),
// moviendo las últimas instancias a los huecos. Memoria por instancia: matriz + color.

import * as THREE from 'three';
import { GEAR, gearOutline } from '../gear-geo.js';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';

const MAX = 12000;

/** Siluetas: geometrías bajas en polígonos, en el marco de pieza (eje +Z, cara trasera en z=0). */
function shapes() {
  const S = {};
  const span = GEAR.pitchR * 2, R = 1.06;
  const cap = new THREE.Shape();
  cap.absarc(span, 0, R, -Math.PI / 2, Math.PI / 2, false);
  cap.absarc(-span, 0, R, Math.PI / 2, Math.PI * 1.5, false);
  S.frame = new THREE.ExtrudeGeometry(cap, { depth: 0.58, bevelEnabled: false, curveSegments: 6 });
  const pts = gearOutline({}, 3).map(([x, y]) => new THREE.Vector2(x, y));
  S.wheel = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.8, bevelEnabled: false, curveSegments: 1 });
  S.round = new THREE.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  S.arm = new THREE.CylinderGeometry(0.95, 0.95, 1, 10).rotateZ(Math.PI / 2).translate(0.5, 0, 0);
  // fase 5: bloques (palma, dedos, bancada), hélice de tres palas y aro de protección
  S.box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5);
  const blade = new THREE.Shape();
  blade.moveTo(0.82, -0.18); blade.bezierCurveTo(1.15, -0.62, 1.7, -0.6, 1.76, -0.08); blade.bezierCurveTo(1.78, 0.32, 1.32, 0.52, 0.82, 0.2); blade.closePath();
  const bl = [];
  for (let i = 0; i < 3; i++) bl.push(new THREE.ExtrudeGeometry(blade, { depth: 0.12, bevelEnabled: false, curveSegments: 3 }).rotateZ((i / 3) * Math.PI * 2));
  bl.push(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 12).rotateX(Math.PI / 2).translate(0, 0, 0.1));
  S.blades = mergeGeometries(bl.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return g; }));
  const hoop = new THREE.Shape(); hoop.absarc(0, 0, 1.95, 0, Math.PI * 2, false);
  const hh = new THREE.Path(); hh.absarc(0, 0, 1.84, 0, Math.PI * 2, true); hoop.holes.push(hh);
  S.hoop = new THREE.ExtrudeGeometry(hoop, { depth: 1, bevelEnabled: false, curveSegments: 18 });
  for (const g of Object.values(S)) { if (g.attributes.uv) g.deleteAttribute('uv'); g.computeVertexNormals(); g.computeBoundingSphere(); }
  return S;
}
let SHAPES = null;
const _c = new THREE.Color();
/** Las siluetas (compartidas) para armar otras representaciones livianas (LOD1). */
export function silhouetteShapes() { return (SHAPES ||= shapes()); }

export class SummaryView {
  constructor(parent) {
    SHAPES ||= shapes();
    this.group = new THREE.Group();
    this.group.name = 'resumen';
    parent.add(this.group);
    this.mat = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 });
    this.inst = {};
    this.owners = {}; // tipo -> [dueño de cada instancia]
    for (const [k, g] of Object.entries(SHAPES)) {
      const m = new THREE.InstancedMesh(g, this.mat, MAX);
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; // las instancias están por toda la máquina
      this.group.add(m);
      this.inst[k] = m;
      this.owners[k] = [];
    }
    this.handles = new Map(); // dueño -> [[tipo, índice], ...]
    this.column = null;
    this.dirty = false;
  }

  clear() {
    for (const [k, m] of Object.entries(this.inst)) { m.count = 0; this.owners[k].length = 0; }
    this.handles.clear();
    if (this.column) { this.group.remove(this.column); this.column.geometry.dispose(); this.column.material.dispose(); this.column = null; }
    this.dirty = true;
  }

  /** Agrega una silueta de un dueño (por defecto, 'tail'). */
  add(kind, matrix, color, owner = 'tail') {
    const m = this.inst[kind];
    if (!m || m.count >= MAX) return false;
    const i = m.count++;
    m.setMatrixAt(i, matrix);
    m.setColorAt(i, _c.set(color));
    this.owners[kind][i] = owner;
    if (!this.handles.has(owner)) this.handles.set(owner, []);
    this.handles.get(owner).push([kind, i]);
    this.dirty = true;
    return true;
  }

  has(owner) { return this.handles.has(owner); }

  /** Saca todas las siluetas de un dueño (las últimas instancias ocupan los huecos). */
  remove(owner) {
    const list = this.handles.get(owner);
    if (!list) return;
    this.handles.delete(owner);
    // de mayor a menor índice por tipo, así mover la última nunca pisa un hueco pendiente
    list.sort((a, b) => (a[0] === b[0] ? b[1] - a[1] : a[0] < b[0] ? -1 : 1));
    const M = new THREE.Matrix4();
    for (const [k, i] of list) {
      const m = this.inst[k];
      const last = --m.count;
      if (i !== last) {
        m.getMatrixAt(last, M); m.setMatrixAt(i, M);
        m.getColorAt(last, _c); m.setColorAt(i, _c);
        const o = this.owners[k][last];
        this.owners[k][i] = o;
        const h = this.handles.get(o);
        if (h) for (const e of h) if (e[0] === k && e[1] === last) { e[1] = i; break; }
      }
      this.owners[k].length = m.count;
    }
    this.dirty = true;
  }

  commit() {
    if (!this.dirty) return;
    this.dirty = false;
    for (const m of Object.values(this.inst)) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /** Columna resumida para lo más viejo del clásico (cuando ya no entra en las instancias). */
  setColumn(matrix, length, color) {
    if (this.column) { this.group.remove(this.column); this.column.geometry.dispose(); this.column.material.dispose(); }
    const g = new THREE.CylinderGeometry(1.15, 1.15, Math.max(0.01, length), 12).rotateX(Math.PI / 2).translate(0, 0, length / 2);
    this.column = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    this.column.matrixAutoUpdate = false;
    this.column.matrix.copy(matrix);
    this.group.add(this.column);
  }

  get count() { return Object.values(this.inst).reduce((n, m) => n + m.count, 0); }
  get owned() { return this.handles.size; }

  dispose() {
    this.clear();
    this.group.removeFromParent();
    for (const m of Object.values(this.inst)) m.dispose();
    this.mat.dispose();
  }
}

export const SUMMARY_MAX = MAX;
