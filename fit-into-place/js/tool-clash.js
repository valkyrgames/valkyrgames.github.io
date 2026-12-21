// ¿La herramienta se mete en alguna pieza? Puntos de la superficie de la herramienta (vértices y centros
// de triángulos, corridos un poquito hacia su centro) contra las piezas de la máquina: un punto está
// adentro si en las tres direcciones (±) lo primero que cruza es una cara vista de atrás. Las
// herramientas lo usan para elegir, entre varias posturas posibles, la que no traspasa nada.
import * as THREE from 'three';

const V = THREE.Vector3;
const SAMPLES = new WeakMap();
const w = new V(), dd = new V();

function samplesOf(geo) {
  let s = SAMPLES.get(geo);
  if (s) return s;
  const pos = geo.attributes.position, idx = geo.index;
  // cada punto con la normal de su cara: se corre hacia adentro de la herramienta por esa normal
  const pts = [], nrm = [];
  const nTri = (idx ? idx.count : pos.count) / 3;
  const step = Math.max(1, Math.floor(nTri / 90)); // como mucho ~90 triángulos por malla
  const a = new V(), b = new V(), d = new V(), e1 = new V(), e2 = new V();
  for (let t = 0; t < nTri; t += step) {
    const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); d.fromBufferAttribute(pos, i2);
    const n = e1.subVectors(b, a).cross(e2.subVectors(d, a));
    if (n.lengthSq() < 1e-14) continue;
    n.normalize();
    for (const p of [a.clone().add(b).add(d).multiplyScalar(1 / 3), a.clone().add(b).multiplyScalar(0.5), a.clone()]) { pts.push(p); nrm.push(n.clone()); }
  }
  s = { pts, nrm };
  SAMPLES.set(geo, s);
  return s;
}

const isTool = (o) => { for (let q = o; q; q = q.parent) if (q.userData?.tool) return true; return false; };
const isScrew = (o) => { for (let q = o; q; q = q.parent) if (q.name === 'tornillo') return true; return false; };
const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };

export { insideOf };
/** Piezas sólidas a la vista dentro de root (sin herramientas, tornillos ni fantasmas). */
export function solidsIn(root, skip = null) {
  const out = [];
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if (!o.isMesh || o.userData.tool || o.userData.ghost || !shown(o) || isTool(o) || isScrew(o)) return;
    if (skip && skip(o)) return;
    const m = o.material;
    if (!m || Array.isArray(m) || m.visible === false || (m.transparent && m.opacity < 0.6)) return;
    const ty = o.geometry?.type;
    if (ty === 'CircleGeometry' || ty === 'PlaneGeometry' || !o.geometry?.attributes?.position) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    out.push({ o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
  });
  return out;
}

// Aceleración: por cada geometría (en su marco local) y cada eje, una grilla 2D sobre los otros dos ejes
// con los triángulos que caen en cada celda. Un rayo a lo largo del eje solo mira los triángulos de su
// celda (las piezas son mallas de miles de triángulos y se prueban cientos de puntos).
const GRIDS = new WeakMap();
const NB = 20;
function gridOf(geo) {
  let G = GRIDS.get(geo);
  if (G) return G;
  const pos = geo.attributes.position, idx = geo.index;
  const nTri = (idx ? idx.count : pos.count) / 3;
  const P = new Float32Array(nTri * 9), N = new Float32Array(nTri * 3);
  const a = new V(), b = new V(), c = new V(), e1 = new V(), e2 = new V();
  for (let t = 0; t < nTri; t++) {
    const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
    a.fromBufferAttribute(pos, i0); b.fromBufferAttribute(pos, i1); c.fromBufferAttribute(pos, i2);
    a.toArray(P, 9 * t); b.toArray(P, 9 * t + 3); c.toArray(P, 9 * t + 6);
    e1.subVectors(b, a).cross(e2.subVectors(c, a)).toArray(N, 3 * t); // (sin normalizar: solo importa el signo)
  }
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox, lo = bb.min.toArray(), hi = bb.max.toArray();
  const axes = [0, 1, 2].map((ax) => {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    const u0 = lo[u], v0 = lo[v], su = NB / Math.max(1e-9, hi[u] - lo[u]), sv = NB / Math.max(1e-9, hi[v] - lo[v]);
    const cells = Array.from({ length: NB * NB }, () => []);
    for (let t = 0; t < nTri; t++) {
      if (Math.abs(N[3 * t + ax]) < 1e-12) continue; // de canto al rayo: no cruza
      const us = [P[9 * t + u], P[9 * t + 3 + u], P[9 * t + 6 + u]], vs = [P[9 * t + v], P[9 * t + 3 + v], P[9 * t + 6 + v]];
      const cu0 = Math.max(0, Math.floor((Math.min(...us) - u0) * su)), cu1 = Math.min(NB - 1, Math.floor((Math.max(...us) - u0) * su));
      const cv0 = Math.max(0, Math.floor((Math.min(...vs) - v0) * sv)), cv1 = Math.min(NB - 1, Math.floor((Math.max(...vs) - v0) * sv));
      for (let i = cu0; i <= cu1; i++) for (let j = cv0; j <= cv1; j++) cells[i * NB + j].push(t);
    }
    return { u, v, u0, v0, su, sv, cells };
  });
  G = { P, N, axes };
  GRIDS.set(geo, G);
  return G;
}
// rayo a lo largo de un eje local (en los dos sentidos): ¿cantidad impar de cruces y lo más cercano
// visto de atrás, de cada lado?
function axisInside(G, A, ax, q) {
  const { u, v } = A;
  const iu = Math.floor((q[u] - A.u0) * A.su), iv = Math.floor((q[v] - A.v0) * A.sv);
  if (iu < 0 || iv < 0 || iu >= NB || iv >= NB) return false;
  const P = G.P, N = G.N;
  let up = 0, dn = 0, tUp = Infinity, tDn = -Infinity, fUp = false, fDn = false;
  const pu = q[u], pv = q[v];
  for (const t of A.cells[iu * NB + iv]) {
    const o = 9 * t;
    const au = P[o + u], av = P[o + v], bu = P[o + 3 + u], bv = P[o + 3 + v], cu = P[o + 6 + u], cv = P[o + 6 + v];
    // ¿(pu, pv) adentro del triángulo proyectado? (signos de las tres aristas)
    const d1 = (bu - au) * (pv - av) - (bv - av) * (pu - au);
    const d2 = (cu - bu) * (pv - bv) - (cv - bv) * (pu - bu);
    const d3 = (au - cu) * (pv - cv) - (av - cv) * (pu - cu);
    if ((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) continue;
    // dónde lo cruza el rayo (plano del triángulo)
    const nx = N[3 * t], ny = N[3 * t + 1], nz = N[3 * t + 2], na = N[3 * t + ax];
    const dot = nx * (q[0] - P[o]) + ny * (q[1] - P[o + 1]) + nz * (q[2] - P[o + 2]);
    const s = -dot / na; // q + s·eje está en el plano
    if (s > 0) { up++; if (s < tUp) { tUp = s; fUp = na > 0; } } else { dn++; if (s > tDn) { tDn = s; fDn = na < 0; } }
  }
  return up % 2 === 1 && dn % 2 === 1 && fUp && fDn;
}
const _inv = new THREE.Matrix4(), _q = new V(), _qa = [0, 0, 0];
function insideOf(o, p, inv = null) {
  const G = gridOf(o.geometry);
  _q.copy(p).applyMatrix4(inv || _inv.copy(o.matrixWorld).invert());
  // (un corrimiento mínimo: que el rayo no pase justo por una arista o un vértice)
  _qa[0] = _q.x + 1.3e-5; _qa[1] = _q.y + 2.9e-5; _qa[2] = _q.z + 0.7e-5;
  for (let ax = 0; ax < 3; ax++) if (!axisInside(G, G.axes[ax], ax, _qa)) return false;
  return true;
}

/**
 * Cuántos puntos de la herramienta g quedan adentro de las piezas (solids: de solidsIn, para no
 * recorrer la máquina en cada prueba). inset: cuánto se corren los puntos hacia adentro de la herramienta
 * (un roce justo en la superficie no cuenta).
 */
export function clash(g, solids, { inset = 0.03, stopAt = Infinity } = {}) {
  g.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(g);
  const near = solids.filter((s) => s.box.intersectsBox(box));
  if (!near.length) return 0;
  for (const s of near) (s.inv ||= new THREE.Matrix4()).copy(s.o.matrixWorld).invert();
  let n = 0;
  const tn = new THREE.Matrix3();
  g.traverse((t) => {
    if (n >= stopAt || !t.isMesh || !t.visible || t.userData.ghost || !t.geometry?.attributes?.position) return;
    const { pts, nrm } = samplesOf(t.geometry);
    tn.getNormalMatrix(t.matrixWorld);
    // (en una pieza fina o chiquita, el corrimiento no puede pasarla de lado a lado)
    if (!t.geometry.boundingBox) t.geometry.computeBoundingBox();
    const ext = t.geometry.boundingBox.getSize(dd).multiplyScalar(t.getWorldScale(w).x);
    const ins = Math.min(inset, 0.3 * Math.min(ext.x, ext.y, ext.z));
    for (let i = 0; i < pts.length; i++) {
      w.copy(pts[i]).applyMatrix4(t.matrixWorld);
      dd.copy(nrm[i]).applyMatrix3(tn).normalize();
      w.addScaledVector(dd, -ins);
      for (const s of near) if (s.box.containsPoint(w) && insideOf(s.o, w, s.inv)) { n++; break; }
      if (n >= stopAt) return;
    }
  });
  return n;
}

/**
 * Cuántos puntos de la herramienta g quedan tapados por piezas, mirando desde eye (mundo). Sirve para
 * desempatar posturas que no chocan: mejor la que se ve. max: puntos por malla (salteados).
 */
const _ray = new THREE.Raycaster(), _hits = [], MESH_RAY = THREE.Mesh.prototype.raycast;
export function hiddenFrom(g, solids, eye, { max = 16, stopAt = Infinity } = {}) {
  g.updateWorldMatrix(true, true);
  const objs = solids.map((s) => s.o);
  let n = 0;
  const p = new V(), d = new V();
  g.traverse((t) => {
    if (n >= stopAt || !t.isMesh || !t.visible || t.userData.ghost || !t.geometry?.attributes?.position) return;
    const { pts } = samplesOf(t.geometry);
    const step = Math.max(1, Math.floor(pts.length / max));
    for (let i = 0; i < pts.length; i += step) {
      p.copy(pts[i]).applyMatrix4(t.matrixWorld);
      // (desde el ojo hacia el punto: las caras que tapan miran a la cámara, y el rayo de Mesh descarta las de atrás)
      d.subVectors(p, eye);
      const far = d.length();
      _ray.set(eye, d.normalize());
      _ray.near = 0; _ray.far = far - 0.02;
      // (las piezas suelen tener el raycast apagado para el toque: se usa el de Mesh directo)
      _hits.length = 0;
      for (const o of objs) { MESH_RAY.call(o, _ray, _hits); if (_hits.length) break; }
      if (_hits.length) n++;
      if (n >= stopAt) return;
    }
  });
  return n;
}

/**
 * Prueba posturas y se queda con la que menos choca (a igualdad, la primera: las posturas van de la
 * preferida a la menos). pose(i) acomoda la herramienta para la postura i; al final queda en la elegida.
 * Devuelve { i, n } (n: puntos adentro en la elegida).
 */
export function bestPose(g, solids, count, pose, opts = {}) {
  let bi = 0, bn = Infinity;
  for (let i = 0; i < count; i++) {
    pose(i);
    const n = clash(g, solids, { ...opts, stopAt: bn });
    if (n < bn) { bn = n; bi = i; }
    if (bn === 0) break;
  }
  pose(bi);
  return { i: bi, n: bn };
}

// ----------------------------------------------------------------- silueta
// Red de seguridad: lo que de una herramienta queda tapado (detrás de una pieza, o metido en un rincón
// donde ninguna postura queda libre) se ve como una silueta suave del mismo color, como en tantos
// juegos, en vez de desaparecer o de verse cortado por la pieza. Comparte la geometría de la
// herramienta (se va con ella) y solo se dibuja donde la herramienta está detrás de algo.
const GHOST_MATS = new Map();
function ghostMat(color) {
  const key = color.getHex();
  let m = GHOST_MATS.get(key);
  if (!m) {
    // Va en la pasada opaca (transparent: false + mezcla a mano) para dibujarse ANTES que las herramientas:
    // así solo se ve a través de las piezas, nunca a través de la propia herramienta (eso la dejaba pálida).
    m = new THREE.MeshBasicMaterial({ color: color.clone().lerp(new THREE.Color(0xffffff), 0.25), opacity: 0.3, depthWrite: false, depthFunc: THREE.GreaterDepth,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation });
    GHOST_MATS.set(key, m);
  }
  return m;
}
/** ¿Es un grupo de herramienta? (solo mallas de herramienta adentro: no una pieza con sus patitas soldadas) */
export function isToolGroup(c) {
  if (c.name === 'patas' || c.userData.notTool) return false;
  let tool = false, other = false;
  c.traverse((o) => { if (!o.isMesh || o.userData.ghost) return; if (o.userData.tool) tool = true; else other = true; });
  if (other) c.userData.notTool = true; // (una pieza no se vuelve herramienta: no se vuelve a mirar)
  return tool && !other;
}
/** Agrega la silueta a las herramientas nuevas que cuelgan de root (barato: solo mira los hijos directos). */
export function ghostTools(root) {
  if (!root) return;
  for (const c of root.children) {
    if (c.userData.ghosted || !isToolGroup(c)) continue;
    c.userData.ghosted = true;
    const list = [];
    c.traverse((o) => { if (o.isMesh && o.userData.tool && !o.userData.ghost && o.material?.color) list.push(o); });
    for (const o of list) {
      const gh = new THREE.Mesh(o.geometry, ghostMat(o.material.color));
      gh.userData.ghost = true; gh.raycast = () => {}; gh.castShadow = false; gh.receiveShadow = false;
      gh.renderOrder = 10;
      o.renderOrder = Math.max(o.renderOrder, 11);
      o.add(gh);
    }
  }
}
