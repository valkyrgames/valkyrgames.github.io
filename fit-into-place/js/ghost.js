// Fantasmas (piezas translúcidas) limpios.
//
// Una pieza translúcida dibujada tal cual muestra TODAS sus capas a la vez (la cara de adelante, las
// paredes de adentro, la de atrás, las piezas montadas), cada una con su brillo: se ve como una
// mancha gris lavada y "borrosa" encima del zócalo. Acá cada fantasma se dibuja en dos pasadas:
//   1. solo profundidad (no pinta nada), para quedarse con la superficie más cercana;
//   2. el color translúcido, que entonces pinta una sola capa: un vidrio liso.
// Lo opaco (el zócalo, su borde, el enchufe sólido) ya se dibujó antes y se ve nítido a través.
// Además el fantasma casi no refleja el entorno: sin brillos que tapen la boca del zócalo.

import * as THREE from 'three';

const GHOST_ORDER = 6; // después de lo translúcido común (vidrios: 0)
const cache = new WeakMap(); // material original -> Map(opacidad -> fantasma)
let depthMat = null;

/** Material translúcido de una sola capa a partir del original (cacheado). */
export function ghostMaterial(mat, op = 0.3) {
  let byOp = cache.get(mat);
  if (!byOp) cache.set(mat, (byOp = new Map()));
  let g = byOp.get(op);
  if (!g) {
    g = mat.clone();
    g.transparent = true;
    g.opacity = Math.min(mat.opacity ?? 1, op);
    g.depthWrite = false;
    g.depthFunc = THREE.LessEqualDepth;
    if ('envMapIntensity' in g) g.envMapIntensity = (mat.envMapIntensity ?? 1) * 0.3;
    if ('roughness' in g) g.roughness = Math.max(mat.roughness ?? 0.5, 0.75);
    if ('clearcoat' in g) g.clearcoat = 0;
    g.userData.ghost = true;
    byOp.set(op, g);
  }
  return g;
}

function depthOnly() {
  if (!depthMat) {
    depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true, opacity: 0 });
    depthMat.name = 'fantasma-profundidad';
  }
  return depthMat;
}

/**
 * Pasa una malla a fantasma (o la vuelve a la normal). Guarda el material original en
 * userData[key] y agrega/quita su pasada de profundidad. Devuelve true si cambió algo.
 * prepass = false: sin pasada de profundidad (se ven todas sus capas). Hace falta cuando el zócalo
 * activo está ADENTRO de esa pieza (la dueña del zócalo): con la pasada, la cara de afuera lo taparía.
 */
export function setGhostMesh(m, on, op = 0.3, key = 'ghostBase', { prepass = true } = {}) {
  if (!m.isMesh) return false;
  if (on) {
    if (m.userData[key]) return false;
    m.userData[key] = m.material;
    m.material = ghostMaterial(m.material, op);
    m.userData.ghostOrder = m.renderOrder;
    // sin pasada de profundidad va ANTES que las pasadas de los demás fantasmas (si no, el vidrio de
    // adelante la borraría con su profundidad)
    m.renderOrder = prepass ? GHOST_ORDER + 1 : GHOST_ORDER - 1;
    if (prepass && !m.isInstancedMesh && !m.isSkinnedMesh) {
      const d = new THREE.Mesh(m.geometry, depthOnly());
      d.name = 'ghostDepth';
      d.renderOrder = GHOST_ORDER;
      d.raycast = () => {};
      d.matrixAutoUpdate = false;
      m.add(d);
      m.userData.ghostDepth = d;
    }
    return true;
  }
  if (!m.userData[key]) return false;
  m.material = m.userData[key];
  m.userData[key] = null;
  m.renderOrder = m.userData.ghostOrder ?? 0;
  const d = m.userData.ghostDepth;
  if (d) { d.removeFromParent(); m.userData.ghostDepth = null; }
  return true;
}

const _ray = new THREE.Raycaster();
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _l = new THREE.Vector3();
/**
 * ¿Cuánto de la boca del zócalo tapa la pieza que llega (sin contar su propio enchufe)?
 * group: marco del encastre (la pieza vuela por su +Z hacia pos); r: radio de la boca en ese marco;
 * plugS: escala del enchufe en el marco de la pieza. Devuelve la fracción de rayos tapados (0..1).
 */
export function incomingCover(cam, group, pos, r, mesh, plugS = 1, depth = 0.42) {
  const list = [];
  mesh.traverse((o) => { if (o.isMesh && o.visible && o.name !== 'ghostDepth' && o.name !== 'ghostPlug') list.push(o); });
  if (!list.length) return 0;
  group.updateWorldMatrix(true, false);
  mesh.updateWorldMatrix(true, true);
  let hit = 0, n = 0;
  const shoot = (x, y) => {
    _p.set(pos.x + x, pos.y + y, pos.z + 0.04);
    group.localToWorld(_p);
    _d.copy(_p).sub(cam.position);
    const far = _d.length();
    _ray.set(cam.position, _d.multiplyScalar(1 / far));
    _ray.far = far - 0.01;
    n++;
    for (const h of _ray.intersectObjects(list, false)) {
      _l.copy(h.point); mesh.worldToLocal(_l);
      const plug = _l.z < 0.03 && _l.z > -depth * plugS - 0.05 && Math.hypot(_l.x, _l.y) < 0.85 * plugS;
      if (!plug) { hit++; return; }
    }
  };
  shoot(0, 0);
  for (const k of [0.55, 1]) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; shoot(Math.cos(a) * r * k, Math.sin(a) * r * k); }
  return hit / n;
}
