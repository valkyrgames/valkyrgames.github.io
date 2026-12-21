// MUSEO: la vista Explorar de una máquina terminada, como un pequeño museo interactivo.
//
// Sirve para todas las máquinas (actuales y futuras) sin código propio de cada una: todo sale de
// la definición del nivel (def.assemblies, sus subconjuntos y uniones) y de la escena ya armada.
//
//   · Explorador jerárquico: máquina → conjuntos → subconjuntos → piezas. Las piezas o
//     subconjuntos repetidos se agrupan (Aspa ×8, Pistón y biela ×8).
//   · Desarmado: por conjuntos, de un conjunto, o paso a paso por las uniones originales.
//     Cada pieza se separa en línea recta (conserva su giro y al volver encastra exacto): por el
//     eje de su zócalo si ese camino está libre, o por la dirección más limpia que encuentra un
//     barrido con la geometría real; lo que la encierra sin remedio se ve translúcido mientras
//     pasa. El corrimiento se aplica encima de los mecanismos: se saca antes de que corran y se
//     vuelve a poner después, así la máquina sigue andando sincronizada aunque esté desarmada.
//   · Velocidad del mecanismo (pausa a ×4): un solo multiplicador del tiempo de los mecanismos,
//     así todo queda en fase. El sonido sigue a la velocidad con rampas suaves.
//   · Aislar, foco de cámara y recorrido automático por los conjuntos (o por def.tour).
//
// Nada de esto toca el guardado: no escribe en localStorage y al salir deja la escena intacta.
//
// Opcionales en la definición del nivel:
//   def.tour = [{ asm: 'B', title, sub, from: [x,y,z], look: [x,y,z], xray, dur }]  (marco de la máquina)
//   def.exploreSound = { kind: 'hum' | 'engine' | 'tick', pitch, whine, fires, every }

import * as THREE from 'three';

const D2R = Math.PI / 180;
export const SPEEDS = [0, 0.25, 0.5, 1, 2, 4];
const clamp01 = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
const ease = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
const easeOut = (k) => { k = clamp01(k); return 1 - (1 - k) * (1 - k) * (1 - k); };

const fadeMats = new Map();
function fadedOf(mat, op) {
  const key = `${op}`;
  let byOp = fadeMats.get(mat);
  if (!byOp) fadeMats.set(mat, (byOp = new Map()));
  let g = byOp.get(key);
  if (!g) {
    g = mat.clone();
    g.transparent = true;
    g.opacity = Math.min(mat.opacity ?? 1, op);
    g.depthWrite = false;
    byOp.set(key, g);
  }
  return g;
}

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4(), _b = new THREE.Box3();
const CORNERS = Array.from({ length: 8 }, () => new THREE.Vector3());
/** Caja de una malla en un marco dado (Finv = inversa del marco, en mundo). */
function meshBoxIn(mesh, Finv, out, world = mesh.matrixWorld) {
  const g = mesh.geometry;
  if (!g) return out;
  if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox;
  if (!bb || bb.isEmpty()) return out;
  _m.multiplyMatrices(Finv, world);
  let i = 0;
  for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) CORNERS[i++].set(x, y, z).applyMatrix4(_m);
  for (const c of CORNERS) out.expandByPoint(c);
  return out;
}
/** Caja de una malla en su pose de armado, en un marco dado. */
function meshBoxRest(mesh, Finv, out) {
  const W = mesh.userData.muRest;
  if (!W) return meshBoxIn(mesh, Finv, out);
  const save = mesh.matrixWorld;
  mesh.matrixWorld = W;
  meshBoxIn(mesh, Finv, out);
  mesh.matrixWorld = save;
  return out;
}
const IDENT = new THREE.Matrix4();
// ---------------------------------------------------------------- barrido con la geometría real
// ¿Una pieza puede salir en línea recta hacia una dirección sin atravesar nada? Se mira en un
// marco con z = dirección: cada malla se rasteriza en una grilla (x, y) y, en cada celda donde
// está la pieza, cualquier superficie ajena más arriba que su cara de abajo (hasta donde llega
// al salir) es un choque. Funciona con cualquier malla (no hace falta que sea cerrada).
const SW_TOL = 0.03;
let _vb = new Float32Array(3 * 4096);
function xformVerts(geo, M) {
  const pos = geo.attributes.position, n = pos.count;
  if (_vb.length < n * 3) _vb = new Float32Array(Math.ceil(n * 4.5));
  const a = _vb, e = M.elements;
  const flat = !pos.isInterleavedBufferAttribute && pos.itemSize === 3 ? pos.array : null;
  for (let i = 0; i < n; i++) {
    const x = flat ? flat[3 * i] : pos.getX(i), y = flat ? flat[3 * i + 1] : pos.getY(i), z = flat ? flat[3 * i + 2] : pos.getZ(i);
    a[3 * i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    a[3 * i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    a[3 * i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  return a;
}
/** Recorre los triángulos de una malla en un marco: fn(celda, z) en cada centro de celda cubierto. */
function rasterMesh(mesh, M, G, fn, zCut) {
  const geo = mesh.geometry;
  const a = xformVerts(geo, M);
  const idx = geo.index ? geo.index.array : null;
  const nt = idx ? idx.length / 3 : geo.attributes.position.count / 3;
  const { x0, y0, h, nx, ny } = G;
  for (let t = 0; t < nt; t++) {
    const i0 = 3 * (idx ? idx[3 * t] : 3 * t), i1 = 3 * (idx ? idx[3 * t + 1] : 3 * t + 1), i2 = 3 * (idx ? idx[3 * t + 2] : 3 * t + 2);
    const ax = a[i0], ay = a[i0 + 1], az = a[i0 + 2], bx = a[i1], by = a[i1 + 1], bz = a[i1 + 2], cx = a[i2], cy = a[i2 + 1], cz = a[i2 + 2];
    if (zCut && az < zCut[0] && bz < zCut[0] && cz < zCut[0]) continue;
    if (zCut && az > zCut[1] && bz > zCut[1] && cz > zCut[1]) continue;
    const det = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (det > -1e-12 && det < 1e-12) continue; // de canto: no tapa nada en esta dirección
    const ia = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / h - 0.5)), ib = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / h - 0.5));
    if (ia > ib) continue;
    const ja = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / h - 0.5)), jb = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / h - 0.5));
    if (ja > jb) continue;
    const inv = 1 / det;
    for (let j = ja; j <= jb; j++) {
      const py = y0 + (j + 0.5) * h;
      for (let i = ia; i <= ib; i++) {
        const px = x0 + (i + 0.5) * h;
        const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) * inv;
        if (l1 < -1e-7) continue;
        const l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) * inv;
        if (l2 < -1e-7 || l1 + l2 > 1 + 1e-7) continue;
        fn(j * nx + i, l1 * az + l2 * bz + (1 - l1 - l2) * cz);
      }
    }
  }
}

const solidMesh = (o) => o.isMesh && !o.isInstancedMesh && o.name !== 'ghostPlug' && o.visible !== false;

export class Museum {
  constructor(level) {
    this.L = level;
    this.game = level.game;
    this.def = level.def;
    this.listeners = new Set();
    this.speed = 1; // velocidad elegida
    this.rate = 1; // velocidad actual (sigue a speed con una rampa corta)
    this.mode = 'none'; // desarmado: none | groups | asm | steps
    this.kG = 0; this.kGT = 0; // desarmado por conjuntos (actual, objetivo)
    this.kA = 0; this.kAT = 0; this.asmNode = null; // desarmado de un conjunto
    this.steps = null;
    this.sel = null; // nodo elegido (pieza o conjunto)
    this.path = []; // camino del explorador (nodos de conjunto abiertos)
    this.iso = null; // nodo aislado
    this.tour = null;
    this.xray = false;
    this.applied = new Map();
    this._snapT = 0;
    this.build();
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) fn(this); }

  // ------------------------------------------------------------ catálogo
  build() {
    const L = this.L;
    const def = this.def;
    L.work.updateMatrixWorld(true);
    // piezas de la escena por su id de paso, y envoltorios de los conjuntos unidos
    this.byId = new Map();
    L.work.traverse((o) => { if (o.userData.stepId) this.byId.set(o.userData.stepId, o); });
    // a qué conjunto principal (etapa) pertenece cada conjunto o subconjunto
    this.stageOf = new Map();
    const mapStage = (a, stage) => { this.stageOf.set(a.id, stage); for (const s of a.steps) if (s.sub) mapStage(s.sub, stage); };
    for (const a of def.assemblies) mapStage(a, a.id);
    // unidades: piezas y envoltorios de conjuntos unidos (lo que se puede mover)
    this.units = new Map();
    const unitOf = (o) => this.units.get(o);
    for (const [id, obj] of this.byId) {
      const asmId = id.slice(0, id.lastIndexOf('.'));
      this.units.set(obj, { obj, id, kind: 'piece', root: id.endsWith('.root'), asm: asmId, stage: this.stageOf.get(asmId) || asmId, name: obj.userData.part?.name || id, order: 1e9, meshes: [] });
    }
    for (const [aid, rec] of Object.entries(L.asm)) {
      const w = rec.wrapper;
      if (!w || !rec.joined || !w.parent) continue;
      this.units.set(w, { obj: w, id: `${aid}@`, kind: 'wrap', root: false, asm: aid, stage: this.stageOf.get(aid) || aid, name: rec.def.name, order: 1e9, meshes: [] });
    }
    // mallas propias de cada pieza (sin las piezas montadas encima)
    for (const u of this.units.values()) {
      if (u.kind !== 'piece') continue;
      const visit = (o) => {
        if (o !== u.obj && this.units.has(o)) return;
        if (o.isMesh && o.name !== 'ghostPlug') u.meshes.push(o);
        for (const c of o.children) visit(c);
      };
      visit(u.obj);
    }
    // jerarquía de unidades (la unidad más cercana hacia arriba)
    for (const u of this.units.values()) {
      let p = u.obj.parent;
      while (p && !this.units.has(p) && p !== L.work) p = p.parent;
      u.parent = p && this.units.has(p) ? unitOf(p) : null;
    }
    for (const u of this.units.values()) u.kids = [];
    for (const u of this.units.values()) if (u.parent) u.parent.kids.push(u);
    // orden de armado original (eventos: base de un conjunto, pieza, unión)
    this.events = [];
    const ev = (e) => { e.i = this.events.length; this.events.push(e); };
    const walk = (a) => {
      if (!a.target) { const o = this.byId.get(`${a.id}.root`); if (o) ev({ type: 'root', units: [unitOf(o)], asm: a }); }
      for (const s of a.steps) {
        const host = (u) => { if (u) u.host = { step: s, owner: a }; return u; };
        if (s.sub) { walk(s.sub); const w = L.asm[s.sub.id]?.wrapper; if (w && this.units.has(w)) ev({ type: 'join', units: [host(unitOf(w))], asm: s.sub, name: s.name || s.sub.name }); }
        else if (s.assembly) { const w = L.asm[s.assembly]?.wrapper; if (w && this.units.has(w)) ev({ type: 'join', units: [host(unitOf(w))], asm: L.asm[s.assembly].def, name: s.name || L.asm[s.assembly].def.name }); }
        else { const o = this.byId.get(`${a.id}.${s.id}`); if (o) ev({ type: 'piece', units: [host(unitOf(o))], asm: a, name: s.name || o.userData.part?.name }); }
      }
    };
    for (const a of def.assemblies) walk(a);
    for (const e of this.events) for (const u of e.units) u.order = e.i;
    // pasos visibles: la base de un conjunto aparece junto con su primera pieza
    this.stepList = [];
    let pend = [];
    for (const e of this.events) {
      if (e.type === 'root') { pend.push(...e.units); continue; }
      this.stepList.push({ ...e, appear: pend, label: e.name, stageName: this._stageName(e.asm) });
      pend = [];
    }
    if (pend.length) this.stepList.push({ type: 'root', units: [], appear: pend, label: pend[0].name, stageName: '' });
    this.stepList.forEach((s, i) => { s.k = i; for (const u of [...s.units, ...s.appear]) u.step = i; });
    // límite de conjuntos: la unidad que une un conjunto principal con otro
    for (const u of this.units.values()) u.boundary = !!u.parent && u.parent.stage !== u.stage;
    this._restMasks();
    this._clearances();
    this.tree = this._buildTree();
  }

  _stageName(a) {
    if (!a) return '';
    const st = this.stageOf.get(a.id) || a.id;
    return this.def.assemblies.find((x) => x.id === st)?.name || a.name || '';
  }

  _restMasks() {
    for (const u of this.units.values()) for (const m of u.meshes) if (m.userData.muMask == null) m.userData.muMask = m.layers.mask;
  }

  /** Mallas de toda la rama de una unidad (lo que se mueve con ella). */
  _branchMeshes(u, out = [], maxOrder = Infinity) {
    if (u.order <= maxOrder) for (const m of u.meshes) if (solidMesh(m)) out.push(m);
    for (const k of u.kids) this._branchMeshes(k, out, maxOrder);
    return out;
  }

  /** Pose de armado (en mundo) de cada unidad y de cada malla, tomada al abrir el museo. */
  _snapshot() {
    this._snapCrank = this.L.crank;
    this.L.work.updateMatrixWorld(true);
    for (const u of this.units.values()) {
      u.rest = u.obj.matrixWorld.clone();
      u.restInv = u.rest.clone().invert();
      // eje de salida = eje del zócalo donde encastró (no el de la pieza: un mecanismo puede
      // inclinarla, como una biela); se guarda en el marco de su padre en la escena
      u.axis = this._socketAxis(u) || new THREE.Vector3().setFromMatrixColumn(u.rest, 2).normalize();
      u.parentRestInv = u.obj.parent ? u.obj.parent.matrixWorld.clone().invert() : null;
      u.axisLocal = u.obj.parent ? u.axis.clone().transformDirection(new THREE.Matrix4().copy(u.obj.parent.matrixWorld).invert()).normalize() : u.axis.clone();
      for (const m of u.meshes) m.userData.muRest = m.matrixWorld.clone();
    }
    for (const u of this.units.values()) {
      u.size = 1;
      const S = new THREE.Box3();
      for (const m of this._branchMeshes(u)) meshBoxIn(m, u.restInv, S);
      if (!S.isEmpty()) { const z = S.getSize(new THREE.Vector3()); u.size = Math.max(z.x, z.y, z.z); }
    }
  }

  /** ¿La pieza encastró con el mecanismo en una pose propia (una biela con su muñón alineado)? */
  _posed(u) { return !!this.def.animate && u.host?.step.crank != null; }

  /** Pose de armado (en mundo) de cada unidad; la separación del paso a paso se calcula al usarla. */
  _clearances() {
    this._snapshot();
    this.stepClear = new Map();
    this.stepClear.dir = new Map();
    this.stepClear.block = new Map();
  }

  /**
   * Pose del mecanismo mientras se mueve un paso: la de ese paso si encastró con una pose propia;
   * si es parte de un subconjunto que se une con pose propia (una biela con su pistón), la de esa
   * unión; si no, la del último paso que la fijó.
   */
  _stepCrank(i) {
    if (!this.def.animate) return null;
    const u = this.stepList[i]?.units[0];
    if (u) for (let p = u; p; p = p.parent) if (this._posed(p)) return p.host.step.crank;
    for (let j = i - 1; j >= 0; j--) { const v = this.stepList[j]?.units[0]; if (v && this._posed(v)) return v.host.step.crank; }
    return null;
  }

  /**
   * Paso a paso: cada pieza sale lo justo para quedar libre de todo lo armado antes (quieto), con
   * el mecanismo en la pose de ese paso. Se calcula recién cuando el paso se ve (y queda guardado).
   */
  _stepClearOf(s) {
    const SC = this.stepClear;
    if (!s.units.length || SC.has(s.units[0])) return SC;
    const list = this._sorted(s.units);
    if (!list.length) { for (const u of s.units) SC.set(u, 0); return SC; }
    const extra = (u) => (u.kind === 'wrap' ? 0.15 : 0.25) * Math.min(u.size, 4);
    let c = this._stepCrank(s.k);
    if (c == null && this.def.animate) c = this._restCrank();
    const L = this.L, c0 = L.crank;
    // la pose de armado guardada tiene que ser la de este paso (la última foto pudo ser en otra)
    const posed = c != null && (Math.abs(c - c0) > 1e-9 || this._snapCrank !== c);
    // sin los corrimientos del museo: el cálculo es sobre la máquina armada
    const saved = [];
    for (const [o, v] of this.applied) { o.position.sub(v); saved.push([o, v]); }
    if (posed) { this.def.animate(L, c); this._snapshot(); }
    const r = this.computeClears(list, null, extra, true);
    for (const [u, v] of r) { SC.set(u, v); SC.dir.set(u, r.dir.get(u)); if (r.block.has(u)) SC.block.set(u, r.block.get(u)); }
    if (posed) { this.def.animate(L, c0); this._snapshot(); }
    for (const [o, v] of saved) o.position.add(v);
    for (const u of s.units) if (!SC.has(u)) SC.set(u, 0);
    return SC;
  }

  /** Pose de reposo del mecanismo (la del armado de los conjuntos), la equivalente más cercana. */
  _restCrank() {
    const per = this.def.crankPeriod || 0;
    return per ? Math.round((this.L.crank || 0) / per) * per : 0;
  }

  /** Gira el mecanismo (parado) hasta una pose, suave. */
  _crankTo(to) {
    const L = this.L;
    if (!this.def.animate) return;
    const per = this.def.crankPeriod || 0;
    if (per) { while (to < L.crank - per / 2) to += per; while (to > L.crank + per / 2) to -= per; }
    if (Math.abs(to - L.crank) < 1e-6) { this._ctw = null; return; }
    if (this._ctw && this._ctw.to === to) return;
    this._ctw = { from: L.crank, to, t: 0, dur: Math.min(1.1, 0.45 + Math.abs(to - L.crank) / 720) };
  }

  _socketAxis(u) {
    const h = u.host;
    if (!h || !h.step.host) return null;
    const hs = h.step.host;
    const rec = hs.asm ? this.L.asm[hs.asm] : this.L.asm[h.owner.target || h.owner.id];
    const mesh = rec?.parts[hs.part];
    const sock = mesh?.userData.part?.sockets?.[hs.socket];
    if (!sock) return null;
    const M = mesh.matrixWorld.clone().multiply(sock.matrix);
    return new THREE.Vector3().setFromMatrixColumn(M, 2).normalize();
  }

  /** Mecanismos con pose (bielas, levas, escape): se recalcula el desarmado en la pose actual. */
  _repose() {
    this._gc = null;
    this._job = null;
    const clear = (n) => { n._ac = null; for (const c of n.children || []) clear(c); };
    clear(this.tree);
    this.L.work.updateMatrixWorld(true);
    this._clearances();
  }

  _sorted(it) { return [...it].filter((u) => !u.root && u.parent).sort((a, b) => a.order - b.order); }

  /** Marco mundo→salida: z = dirección, x = el eje x de la pieza (lo más posible), origen en la pieza. */
  _frame(u, dir) {
    const z = dir.clone().normalize();
    const x = new THREE.Vector3().setFromMatrixColumn(u.rest, 0);
    x.addScaledVector(z, -x.dot(z));
    if (x.lengthSq() < 1e-6) { x.setFromMatrixColumn(u.rest, 1); x.addScaledVector(z, -x.dot(z)); }
    x.normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Matrix4().makeBasis(x, y, z).setPosition(new THREE.Vector3().setFromMatrixPosition(u.rest)).invert();
  }

  /** Por dónde puede salir una unidad: su zócalo primero; si no, hacia afuera, sus ejes, arriba. */
  _dirs(u, center) {
    const c = [u.axis.clone()];
    if (center) { const r = new THREE.Vector3().setFromMatrixPosition(u.rest).sub(center); r.addScaledVector(u.axis, -r.dot(u.axis)); if (r.lengthSq() > 1e-4) c.push(r.normalize()); }
    for (const k of [0, 1, 2]) { const a = new THREE.Vector3().setFromMatrixColumn(u.rest, k).normalize(); c.push(a, a.clone().negate()); }
    c.push(new THREE.Vector3(0, 1, 0), u.axis.clone().negate());
    // y si nada de eso sirve, las 26 direcciones de un cubo en el marco de la máquina
    const q = new THREE.Quaternion();
    this.L.work.getWorldQuaternion(q);
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) c.push(new THREE.Vector3(x, y, z).normalize().applyQuaternion(q));
    const out = [];
    for (const d of c) if (out.every((o) => o.dot(d) < 0.985)) out.push(d);
    return out;
  }

  /**
   * Prueba sacar una unidad en una dirección: cuánto tiene que salir (para quedar más afuera que
   * todo lo que tiene enfrente) y con qué choca en el camino, mirando la geometría real.
   *   disp(o): corrimiento actual de o (mundo) relativo al de la unidad que sale
   */
  _try(u, dir, branch, obst, disp, extra, cFix = null, res = 44) {
    const F = this._frame(u, dir);
    const sh = 0.03;
    const S = new THREE.Box3(), B = new THREE.Box3(), T = new THREE.Matrix4();
    const movers = [];
    for (const x of branch) {
      const d = disp(x);
      for (const m of x.meshes) {
        if (!solidMesh(m) || !m.userData.muRest) continue;
        T.makeTranslation(d.x, d.y, d.z).premultiply(F).multiply(m.userData.muRest);
        B.makeEmpty(); meshBoxIn(m, new THREE.Matrix4().multiplyMatrices(F, new THREE.Matrix4().makeTranslation(d.x, d.y, d.z)), B, m.userData.muRest);
        if (B.isEmpty()) continue;
        S.union(B);
        movers.push({ m, M: T.clone() });
      }
    }
    if (S.isEmpty()) return { dir, c: 0, hits: new Map(), n: 0, brush: [] };
    // lo que está en el camino (cajas) y cuánto hay que salir para pasarlo
    let need = 0;
    const cand = [];
    for (const o of obst) {
      const d = disp(o);
      const Fo = new THREE.Matrix4().multiplyMatrices(F, new THREE.Matrix4().makeTranslation(d.x, d.y, d.z));
      for (const m of o.meshes) {
        if (!solidMesh(m) || !m.userData.muRest) continue;
        B.makeEmpty(); meshBoxIn(m, Fo, B, m.userData.muRest);
        if (B.isEmpty()) continue;
        if (B.max.x - sh <= S.min.x || B.min.x + sh >= S.max.x || B.max.y - sh <= S.min.y || B.min.y + sh >= S.max.y) continue;
        if (B.max.z <= S.min.z + sh) continue; // detrás: no estorba
        cand.push({ o, m, M: Fo.clone().multiply(m.userData.muRest), box: B.clone() });
        if (B.min.z >= S.max.z - sh) continue; // ya está más afuera: si está en el camino, lo dice el barrido
        need = Math.max(need, B.max.z - S.min.z);
      }
    }
    const size = u.size;
    const c = cFix != null ? cFix : Math.min(60, need + 0.15 + 0.12 * Math.min(size, 6) + (extra ? extra(u) : 0));
    // barrido: grilla sobre la huella de lo que sale
    const ext = Math.max(S.max.x - S.min.x, S.max.y - S.min.y);
    const h = Math.max(ext / res, 0.004);
    const G = { x0: S.min.x - h, y0: S.min.y - h, h, nx: Math.ceil((S.max.x - S.min.x) / h) + 2, ny: Math.ceil((S.max.y - S.min.y) / h) + 2 };
    const N = G.nx * G.ny;
    const lo = new Float32Array(N).fill(Infinity), hi = new Float32Array(N).fill(-Infinity);
    // cada celda guarda las superficies de cada malla que sale (z, malla): entre dos superficies
    // de una misma malla está su material (así una caja hueca no cuenta lo que tiene adentro)
    const zs = new Array(N);
    movers.forEach(({ m, M }, mi) => rasterMesh(m, M, G, (k, z) => {
      if (z < lo[k]) lo[k] = z;
      if (z > hi[k]) hi[k] = z;
      (zs[k] || (zs[k] = [])).push(z, mi);
    }));
    if (this.debugTry) {
      const odd = new Map();
      for (let k = 0; k < N; k++) { const L = zs[k]; if (!L) continue; const c = new Map(); for (let i = 1; i < L.length; i += 2) c.set(L[i], (c.get(L[i]) || 0) + 1); for (const [mi, v] of c) if (v & 1) odd.set(mi, (odd.get(mi) || 0) + 1); }
      for (const [mi, v] of odd) this.debugTry.push(`odd ${movers[mi].m.name || mi} ${movers[mi].m.parent?.userData?.stepId || movers[mi].m.userData.stepId}: ${v}`);
    }
    const solidAt = (k, z) => {
      // 1 = dentro del material de alguna malla, 0 = afuera, -1 = justo en una superficie. Una
      // malla abierta en esta celda (cantidad impar de superficies) no dice nada: se ignora
      const L = zs[k];
      const tot = new Map(), below = new Map();
      for (let i = 0; i < L.length; i += 2) {
        if (Math.abs(L[i] - z) < sh) return -1;
        const mi = L[i + 1];
        tot.set(mi, (tot.get(mi) || 0) + 1);
        if (L[i] < z) below.set(mi, (below.get(mi) || 0) + 1);
      }
      for (const [mi, b] of below) if (b & 1 && !(tot.get(mi) & 1)) return 1;
      return 0;
    };
    const top = S.max.z + c;
    const hits = new Map();
    // por celda: 1 = algo ajeno en el camino, 2 = metido en el material de la pieza ya armada (un
    // perno en una placa maciza): eso ya estaba así con la máquina armada y no cuenta
    let mark = null;
    const fn = (k, z) => {
      const p = lo[k];
      if (p === Infinity || z <= p + sh || z >= hi[k] + c) return;
      if (z >= hi[k] + sh) { mark[k] |= 1; return; }
      const s = solidAt(k, z);
      if (s === 1) mark[k] |= 2;
      else if (s === 0) mark[k] |= 1;
    };
    let n = 0;
    const byUnit = new Map();
    const brush = [];
    for (const e of cand) {
      if (e.box.min.z >= top) continue;
      let mk = byUnit.get(e.o);
      if (!mk) byUnit.set(e.o, (mk = new Uint8Array(N)));
      mark = mk;
      rasterMesh(e.m, e.M, G, fn, [S.min.z + sh, top]);
    }
    for (const [o, mk] of byUnit) {
      // lo que ya estaba metido de verdad en la pieza armada (un perno en una placa maciza, un
      // aspa en su cubo) no cuenta: así era la máquina armada; un roce de borde, sí
      let cnt = 0, emb = 0, free = 0;
      for (let k = 0; k < N; k++) { if (mk[k] & 1) cnt++; if (mk[k] & 2) emb++; if (mk[k] === 1) free++; }
      if (this.debugTry) this.debugTry.push(`${o.id} cnt=${cnt} emb=${emb}`);
      if (emb >= 6 && emb >= 0.25 * cnt) {
        // encajada en lo que sale, pero si además le queda en el camino por otro lado (una pata
        // junto al asiento que se desliza), no frena la salida: se ve translúcida mientras pasa
        if (free > 2) brush.push(o);
        continue;
      }
      if (cnt > 0) { hits.set(o, cnt); n += cnt; }
    }
    return { dir, c, hits, n, brush };
  }

  /**
   * Desarmado sin choques. Cada unidad (de lo último que se armó a lo primero) sale en línea
   * recta, por el eje de su zócalo si el camino está libre (el mismo por el que entró); si ahí
   * choca con algo que sigue armado, prueba otras direcciones y se queda con la más limpia. Lo
   * que ya salió y quedó en su camino se corre más afuera. Sale lo justo para quedar más afuera
   * que todo lo que tenía enfrente, contando dónde quedó cada cosa ya desarmada.
   *   list: unidades que se mueven (ordenadas) · scope: lo que se ve (null = todo)
   *   alone: cada una sola contra lo armado antes, quieto (paso a paso)
   */
  computeClears(list, scope, extra, alone = false) {
    const g = this._clearsGen(list, scope, extra, alone);
    let r = g.next();
    while (!r.done) r = g.next();
    return r.value;
  }

  /** Lo mismo, de a una unidad por paso: se reparte en varios fotogramas sin trabar la animación. */
  *_clearsGen(list, scope, extra, alone = false) {
    const L = new Map(); // corrimiento propio de cada unidad (vector en mundo)
    const W = new Map(); // dirección de salida de cada unidad (mundo)
    const total = (u) => { const v = new THREE.Vector3(); if (alone) return v; for (let p = u; p; p = p.parent) { const l = L.get(p); if (l) v.add(l); } return v; };
    const inBranch = (o, u) => { for (let p = o; p; p = p.parent) if (p === u) return true; return false; };
    const all = [...this.units.values()].filter((o) => o.kind === 'piece' && (!scope || scope.has(o)));
    const center = new THREE.Box3();
    for (const o of all) for (const m of o.meshes) if (solidMesh(m)) meshBoxRest(m, IDENT, center);
    const ctr = center.isEmpty() ? null : center.getCenter(new THREE.Vector3());
    const out = new Map();
    out.dir = new Map();
    out.block = new Map(); // lo que igual queda en el camino (encierra a la pieza): se ve translúcido mientras pasa
    const thr = 2;
    const ctx = new Map(), idx = new Map(); // cómo salió cada una y en qué turno
    // corrimiento de x en el momento en que sale la del turno I (solo lo que salió antes)
    const totalAt = (x, I) => { const v = new THREE.Vector3(); for (let p = x; p; p = p.parent) { const l = L.get(p); if (l && idx.get(p) < I) v.add(l); } return v; };
    for (const u of alone ? list : [...list].reverse()) {
      const branch = [];
      const walk = (x) => { if (x.kind === 'piece' && (!scope || scope.has(x))) branch.push(x); for (const k of x.kids) walk(k); };
      walk(u);
      const tp = total(u.parent);
      const disp = (o) => total(o).sub(tp);
      const obst = all.filter((o) => !inBranch(o, u) && (!alone || o.order < u.order));
      const moved = (o) => !alone && total(o).lengthSq() > 1e-10;
      const staticHits = (r) => { let s = 0; for (const [o, k] of r.hits) if (!moved(o)) s += k; return s; };
      let best = null, bestS = Infinity;
      for (const dir of this._dirs(u, ctr)) {
        // primero una grilla gruesa (rápida); el camino elegido se confirma con una fina
        let r = this._try(u, dir, branch, obst, disp, extra);
        let s = staticHits(r);
        if (s <= thr) { r = this._try(u, dir, branch, obst, disp, extra, null, 96); s = staticHits(r); }
        if (s <= thr) { best = r; bestS = s; break; }
        if (s < bestS) { best = r; bestS = s; }
      }
      // lo que ya salió y quedó en el camino se corre más afuera (sobre su propia dirección); si al
      // correrse su camino más largo choca con algo que salió antes que ella, eso también se corre
      if (!alone) {
        const pushChain = (z0, delta, depth) => {
          L.get(z0).addScaledVector(W.get(z0), delta);
          out.set(z0, out.get(z0) + delta);
          const cx = ctx.get(z0);
          if (!cx || depth > 3) return;
          const I = idx.get(z0);
          const tz = totalAt(z0.parent, I);
          const r = this._try(z0, cx.dir, cx.branch, cx.obst, (o) => totalAt(o, I).sub(tz), extra, out.get(z0));
          for (const [o, k] of r.hits) {
            if (k <= thr) continue;
            let z1 = null;
            for (let p = o; p; p = p.parent) if (L.has(p) && idx.get(p) < I && !inBranch(z0, p)) { z1 = p; break; }
            if (z1) pushChain(z1, out.get(z0) * 0.5 + z0.size * 0.6 + 0.3, depth + 1);
          }
        };
        for (let it = 0; it < 4; it++) {
          const push = new Set();
          for (const [o, k] of best.hits) {
            if (k <= thr || !moved(o)) continue;
            let z0 = null;
            for (let p = o; p; p = p.parent) if (L.has(p) && !inBranch(u, p)) { z0 = p; break; }
            if (z0) push.add(z0);
          }
          if (!push.size) break;
          for (const z0 of push) pushChain(z0, best.c + u.size * 0.6 + 0.3, 0);
          best = this._try(u, best.dir, branch, obst, disp, extra, null, 96);
        }
        ctx.set(u, { branch, obst, dir: best.dir.clone().normalize() });
        idx.set(u, idx.size);
      }
      const dw = best.dir.clone().normalize();
      const blk = [];
      for (const [o, k] of best.hits) if (k > 0) blk.push(o);
      if (best.brush) for (const o of best.brush) blk.push(o);
      if (blk.length) out.block.set(u, blk);
      out.set(u, best.c);
      W.set(u, dw);
      out.dir.set(u, u.parentRestInv ? dw.clone().transformDirection(u.parentRestInv) : dw.clone());
      if (!alone) L.set(u, dw.clone().multiplyScalar(best.c));
      if (this.debugPlan) this.debugPlan.push({ id: u.id, c: +best.c.toFixed(2), axis: best.dir.dot(u.axis) > 0.99, n: best.n, hits: [...best.hits].map(([o, k]) => `${o.id}:${k}`).join(' ') });
      yield;
    }
    // en el orden de armado (el escalonado saca primero lo último)
    const ordered = new Map();
    ordered.dir = out.dir;
    ordered.block = out.block;
    for (const u of list) ordered.set(u, out.get(u));
    return ordered;
  }

  /** Separación de cada modo (se calcula una vez por modo o conjunto). */
  _groupArgs() { return [this._sorted([...this.units.values()].filter((u) => u.boundary && !this._posed(u))), null, (u) => 0.25 * Math.min(u.size, 8)]; }
  _asmArgs(node) { return [this._sorted(node.allUnits), new Set(node.allUnits), (u) => 0.12 * Math.min(u.size, 6)]; }

  groupClears() {
    if (!this._gc) { this._job = null; this._gc = this.computeClears(...this._groupArgs()); }
    return this._gc;
  }

  asmClears(node) {
    if (!node._ac) { this._job = null; node._ac = this.computeClears(...this._asmArgs(node)); }
    return node._ac;
  }

  /**
   * Calcula de a poco (≈8 ms por fotograma) la separación que hace falta; true cuando está lista.
   * target: 'groups' o el nodo del conjunto.
   */
  _slice(target) {
    const done = target === 'groups' ? this._gc : target._ac;
    if (done) return true;
    if (!this._job || this._job.target !== target) {
      const args = target === 'groups' ? this._groupArgs() : this._asmArgs(target);
      this._job = { target, gen: this._clearsGen(...args) };
    }
    const t0 = performance.now();
    let r;
    do r = this._job.gen.next(); while (!r.done && performance.now() - t0 < 8);
    if (!r.done) return false;
    if (target === 'groups') this._gc = r.value;
    else target._ac = r.value;
    this._job = null;
    return true;
  }

  // ------------------------------------------------------------ árbol del explorador
  _buildTree() {
    const L = this.L;
    const pieceU = (id) => { const o = this.byId.get(id); return o ? this.units.get(o) : null; };
    const groupNode = (defs, name, tag, stage) => {
      const node = { type: 'group', name, tag, count: defs.length, children: [], stage, defs };
      const keyed = new Map();
      const add = (key, make, fill) => { let c = keyed.get(key); if (!c) { c = make(); keyed.set(key, c); node.children.push(c); } fill(c); };
      for (const d of defs) {
        if (!d.target) {
          const u = pieceU(`${d.id}.root`);
          if (u) add(`p:${u.name}`, () => ({ type: 'piece', name: u.name, units: [] }), (c) => c.units.push(u));
        }
        const subs = new Map();
        for (const s of d.steps) {
          if (s.assembly) continue;
          if (s.sub) {
            const k = s.sub.kind || s.sub.id;
            if (!subs.has(k)) subs.set(k, []);
            subs.get(k).push(s.sub);
            add(`s:${k}`, () => ({ type: 'subslot', key: k }), () => {});
            continue;
          }
          const u = pieceU(`${d.id}.${s.id}`);
          if (u) add(`p:${s.name || u.name}`, () => ({ type: 'piece', name: s.name || u.name, units: [] }), (c) => c.units.push(u));
        }
        for (const [k, list] of subs) {
          const slot = keyed.get(`s:${k}`);
          slot.defs = (slot.defs || []).concat(list);
        }
      }
      node.children = node.children.map((c) => (c.type === 'subslot' ? groupNode(c.defs, c.defs[0].name, '', stage) : c));
      // unidades: piezas, subconjuntos y envoltorios de este conjunto (todas las copias)
      const units = new Set();
      for (const d of defs) { const w = L.asm[d.id]?.wrapper; if (w && this.units.has(w)) units.add(this.units.get(w)); }
      for (const c of node.children) for (const u of c.units || c.allUnits) units.add(u);
      node.allUnits = [...units];
      node.pieces = node.allUnits.filter((u) => u.kind === 'piece');
      // la primera copia (para la miniatura y para aislar uno solo)
      const first = new Set();
      if (defs.length > 1) {
        const d0 = defs[0].id;
        const inFirst = (u) => { for (let p = u; p; p = p.parent) if (p.asm === d0 || (p.kind === 'wrap' && p.asm === d0)) return true; return false; };
        for (const u of node.allUnits) if (inFirst(u)) first.add(u);
      }
      node.one = defs.length > 1 ? [...first] : node.allUnits;
      return node;
    };
    const stages = this.def.assemblies.map((a, i) => {
      const n = groupNode([a], a.name, a.tag || String.fromCharCode(65 + i), a.id);
      return n;
    }).filter((n) => n.pieces.length);
    for (const s of stages) this._finishNode(s);
    const root = { type: 'machine', name: this.def.name, children: stages, allUnits: [...this.units.values()] };
    root.pieces = root.allUnits.filter((u) => u.kind === 'piece');
    root.one = root.allUnits;
    return root;
  }

  _finishNode(n) {
    if (n.type === 'piece') { n.allUnits = n.units; n.pieces = n.units; n.one = n.units.slice(0, 1); n.count = n.units.length; return; }
    for (const c of n.children) this._finishNode(c);
    n.nPieces = n.pieces.length;
  }

  /** Nodo de una pieza tocada en la escena (y el camino de conjuntos hasta ella). */
  findNode(u) {
    const path = [];
    const rec = (n) => {
      if (n.type === 'piece') return n.units.includes(u) ? n : null;
      for (const c of n.children) { path.push(n); const r = rec(c); if (r) return r; path.pop(); }
      return null;
    };
    for (const s of this.tree.children) { const r = rec(s); if (r) return { node: r, path: path.slice() }; }
    return null;
  }

  // ------------------------------------------------------------ cámara
  /** Caja actual (con desarmado) de un conjunto de unidades. */
  boxOf(units, out = new THREE.Box3()) {
    out.makeEmpty();
    this.L.work.updateMatrixWorld(true);
    // solo la geometría de cada malla (expandByObject sumaría todo lo montado encima)
    const add = (m) => { const g = m.geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); _b.copy(g.boundingBox).applyMatrix4(m.matrixWorld); out.union(_b); };
    for (const u of units) for (const m of u.meshes) if (solidMesh(m) && m.layers.mask) add(m);
    if (out.isEmpty()) for (const u of units) for (const m of u.meshes) if (solidMesh(m)) add(m);
    return out;
  }

  /** Lo que la cámara encuadra: lo aislado, lo elegido, o la máquina entera. */
  focusUnits() {
    if (this.tour && this.tour.focus) return this.tour.focus;
    if (this.iso) return this.iso.one;
    if (this.steps) return null; // paso a paso: se encuadra todo lo armado hasta ahora
    if (this.sel) return this.sel.allUnits;
    if (this.mode === 'asm' && this.asmNode) return this.asmNode.allUnits;
    return null;
  }

  updateCam(e, dt) {
    if (this.tour && this.tour.fixed) { e.c.lerp(this.tour.fixed.c, 1 - Math.exp(-dt * 3.2)); return; }
    const focus = this.focusUnits();
    this._camT = (this._camT || 0) - dt;
    const moving = this.kG !== this.kGT || this.kA !== this.kAT || (this.steps && this.steps.p !== this.steps.s);
    if (this._camT <= 0 || moving || focus !== this._lastFocus) {
      this._camT = 0.25;
      this._lastFocus = focus;
      const box = this.boxOf(focus || this.tree.allUnits);
      if (!box.isEmpty()) {
        e.tc = box.getCenter(new THREE.Vector3());
        // lo elegido se ve entero y con aire alrededor; la máquina, como siempre
        const sz = box.getSize(_v);
        const r = sz.length() / 2;
        e.tR = focus ? Math.max(1.1, r * 1.25) : Math.max(this.steps ? 2 : 3, r);
        // cilindro vertical que contiene la caja: el encuadre no corta nada gire como gire
        const pad = focus ? 1.12 : 1;
        const min = focus ? 0.6 : this.steps ? 1.2 : 1.8;
        e.tCyl = { r: Math.max(min, (Math.hypot(sz.x, sz.z) / 2) * pad), h: Math.max(min * 0.6, (sz.y / 2) * pad) };
      }
    }
    if (e.tc) {
      const k = 1 - Math.exp(-dt * 3.2);
      e.c.lerp(e.tc, k);
      e.R += (e.tR - e.R) * k;
      if (e.tCyl) {
        if (!e.cyl) e.cyl = { ...e.tCyl };
        e.cyl.r += (e.tCyl.r - e.cyl.r) * k;
        e.cyl.h += (e.tCyl.h - e.cyl.h) * k;
      }
    }
  }

  /**
   * Zona libre de la pantalla (sin la barra de arriba ni el panel de abajo), suavizada.
   * vis: fracción del alto que queda libre · pan: cuánto subir el encuadre (fracción del alto).
   */
  viewFrac(dt) {
    this._mT = (this._mT || 0) - dt;
    if (this._mT <= 0 && this.measure) {
      this._mT = 0.12;
      try { this._vw = this.measure(); } catch (_) { this._vw = null; }
    }
    const w = this._vw || { top: 0, bottom: 0, right: 0 };
    const v = this._vf || (this._vf = { top: w.top, bottom: w.bottom, right: w.right || 0 });
    const k = 1 - Math.exp(-dt * 6);
    v.top += (w.top - v.top) * k;
    v.bottom += (w.bottom - v.bottom) * k;
    v.right += ((w.right || 0) - v.right) * k;
    return { vis: Math.max(0.35, 1 - v.top - v.bottom), pan: (v.bottom - v.top) / 2, visX: Math.max(0.4, 1 - v.right), panX: v.right / 2 };
  }

  // ------------------------------------------------------------ estado
  select(node, { fly = true } = {}) {
    if (this.tour) this.stopTour();
    this.sel = node && node.type !== 'machine' ? node : null;
    if (this.iso && this.sel && this.iso !== this.sel) this.iso = this.sel;
    if (fly) this._flyIn();
    this.dirty = true;
    this.emit();
  }

  _flyIn() { const e = this.L.ex; if (e) { e.zoomMul = 1; e.idle = 0; if (e.pan) e.pan.set(0, 0, 0); } }

  openGroup(node) {
    if (node.type !== 'group') return;
    const i = this.path.indexOf(node);
    if (i >= 0) this.path.length = i + 1;
    else this.path.push(node);
    this.select(node);
  }

  upTo(i) {
    // i = -1: la máquina entera
    this.path.length = i + 1;
    this.select(i >= 0 ? this.path[i] : null);
  }

  isolate(node = this.sel) {
    if (!node) return;
    if (this.tour) this.stopTour();
    this.iso = this.iso === node ? null : node;
    if (this.iso) this.sel = node;
    this._flyIn();
    this.dirty = true;
    this.emit();
  }

  restore() {
    if (this.tour) this.stopTour();
    this.sel = null; this.iso = null; this.path = [];
    this.setMode('none');
    const e = this.L.ex;
    if (e) { e.zoomMul = 1; e.yaw = e.yaw0; e.pitch = e.pitch0; e.idle = 0; if (e.pan) e.pan.set(0, 0, 0); }
    this.dirty = true;
    this.emit();
  }

  get modified() {
    return !!(this.sel || this.iso || this.mode !== 'none' || this.kG > 0.001 || this.kA > 0.001 || this.tour);
  }

  setSpeed(v) { this.speed = v; this.emit(); }

  /** Modo de desarmado. El anterior se vuelve a armar (animado). */
  /** Máquina de un solo conjunto (un banquito): desarmar "por conjuntos" es desarmarla entera. */
  get single() { return this.tree.children.length < 2; }

  setMode(mode, node = this.sel) {
    if (mode === 'groups' && this.single) { mode = 'asm'; node = this.tree.children[0] || null; }
    if (mode === 'asm') {
      let n = node;
      if (!n || n.type === 'piece') n = this.path[this.path.length - 1] || null;
      if (!n) n = this.tree.children.find((c) => c.nPieces > 1) || null;
      if (this.asmNode !== n) { this.kA = 0; this.kAT = 0; }
      this.asmNode = n;
    }
    if (mode !== 'groups') this.kGT = 0;
    if (mode !== 'asm') this.kAT = 0;
    if (mode === 'steps' && !this.steps) {
      this.steps = { s: 1, p: 0, auto: false, follow: true, wait: 0 };
      if (this.def.animate) { this.rate = 0; this._ctw = null; this.L.crank = this._restCrank(); this.def.animate(this.L, this.L.crank); this._needRepose = true; }
      this.sel = null; this.iso = null;
    }
    if (mode !== 'steps' && this.steps) this.steps.leaving = true;
    this.mode = mode;
    this.dirty = true;
    this.emit();
  }

  /** Separación del modo actual (0 armada · 1 desarmada). */
  get amount() { return this.mode === 'groups' ? this.kGT : this.mode === 'asm' ? this.kAT : 0; }
  setAmount(k, instant = false) {
    k = clamp01(k);
    // con mecanismo de pose, el primer movimiento espera a que se acomode (sigue con rampa rápida)
    if (instant && this.def.animate && !this._posedOk) instant = false, this._slid = true;
    if (this.mode === 'groups') { this.kGT = k; if (instant) this.kG = k; }
    else if (this.mode === 'asm') { this.kAT = k; if (instant) this.kA = k; }
    if (instant) this._slid = true; else if (!this.def.animate || this._posedOk) this._slid = false;
    this.dirty = true;
    this.emit();
  }
  toggleApart() { this.setAmount(this.amount > 0.5 ? 0 : 1); }

  stepGo(d) {
    const st = this.steps;
    if (!st) return;
    st.s = Math.max(1, Math.min(this.stepList.length, st.s + d));
    st.wait = 0;
    this.emit();
  }
  stepAuto(on = !this.steps?.auto) { if (this.steps) { this.steps.auto = on; if (on && this.steps.s >= this.stepList.length) this.steps.s = 1; this.steps.wait = 0; this.emit(); } }
  get stepInfo() {
    const st = this.steps;
    if (!st) return null;
    const s = this.stepList[st.s - 1];
    return { n: st.s, total: this.stepList.length, label: s?.label || '', stage: s?.stageName || '', join: s?.type === 'join', auto: st.auto };
  }

  // ------------------------------------------------------------ xray (vista interior)
  toggleXray() {
    this._clearFade();
    this.xray = !this.xray;
    this.L.setXray(this.xray);
    this.dirty = true;
    return this.xray;
  }

  // ------------------------------------------------------------ recorrido automático
  startTour() {
    const stops = [];
    const def = this.def;
    if (Array.isArray(def.tour) && def.tour.length) {
      for (const t of def.tour) {
        const node = t.asm ? this.tree.children.find((n) => n.stage === t.asm) || null : null;
        stops.push({ node, spec: t, title: t.title || node?.name || def.name, sub: t.sub || '', dur: t.dur || 4.2, xray: t.xray });
      }
    } else {
      stops.push({ node: null, title: def.name, sub: `${this.tree.pieces.length} piezas · ${this.tree.children.length} conjuntos`, dur: 3.6 });
      for (const n of this.tree.children) if (n.nPieces >= 2) stops.push({ node: n, title: n.name, sub: `${n.nPieces} piezas`, dur: 3.8 });
      stops.push({ node: null, title: def.name, sub: 'a toda máquina', dur: 4.2, fast: true });
    }
    if (this.mode !== 'none') this.setMode('none');
    this.sel = null; this.iso = null; this.path = [];
    this.tour = { stops, i: -1, t: 0, speed0: this.speed };
    if (this.speed === 0) this.speed = 1;
    this._nextStop();
    this.dirty = true;
    this.emit();
  }

  stopTour() {
    if (!this.tour) return;
    if (this.tour.xr) { this._clearFade(); this.L.setXray(this.xray); this.dirty = true; }
    if (this.tour.speed0 != null && this.tour.fastSet) this.speed = this.tour.speed0;
    this.tour = null;
    if (this.L.ex) this.L.ex.fixedDist = 0;
    this.emit();
  }

  _nextStop() {
    const T = this.tour;
    T.i++;
    T.t = 0;
    if (T.i >= T.stops.length) { this.stopTour(); return; }
    const st = T.stops[T.i];
    const e = this.L.ex;
    T.focus = st.node ? st.node.allUnits : null;
    const machine = this.boxOf(this.tree.allUnits).getCenter(new THREE.Vector3());
    let yaw = e.yaw, pitch = 16;
    if (st.spec && st.spec.from && st.spec.look) {
      const root = this.L.rec.root;
      root.updateWorldMatrix(true, false);
      const from = new THREE.Vector3(...st.spec.from).applyMatrix4(root.matrixWorld);
      const look = new THREE.Vector3(...st.spec.look).applyMatrix4(root.matrixWorld);
      const d = from.clone().sub(look);
      yaw = Math.atan2(d.x, d.z) / D2R; pitch = Math.asin(d.y / d.length()) / D2R;
      T.fixed = { c: look, dist: d.length() };
    } else {
      T.fixed = null;
      if (st.node) {
        const c = this.boxOf(st.node.allUnits).getCenter(new THREE.Vector3());
        const d = c.clone().sub(machine);
        if (Math.hypot(d.x, d.z) > 0.6) yaw = Math.atan2(d.x, d.z) / D2R + 25;
        else yaw = e.yaw + 70;
        pitch = d.y > 0.5 ? 26 : d.y < -0.5 ? 8 : 18;
      } else yaw = e.yaw + 50;
    }
    // vuelta corta: nunca gira más de media vuelta
    while (yaw - e.yaw > 180) yaw -= 360;
    while (yaw - e.yaw < -180) yaw += 360;
    T.from = { yaw: e.yaw, pitch: e.pitch, zoom: e.zoomMul };
    T.to = { yaw, pitch, zoom: st.node ? 1.05 : 0.95 };
    if (st.fast && this.speed < 2) { this.speed = 2; T.fastSet = true; }
    // vista interior si el conjunto queda tapado (o si la parada lo pide)
    let xr = st.xray;
    if (xr == null && st.node && this.def.xray) xr = this._hidden(st.node, T.to);
    xr = !!xr && !!this.def.xray;
    if (xr !== !!T.xr) { this._clearFade(); this.L.setXray(xr || this.xray); T.xr = xr; this.dirty = true; }
    this.emit();
  }

  /** ¿Lo tapan otras piezas desde donde lo va a mirar la cámara? */
  _hidden(node, to) {
    const e = this.L.ex;
    const box = this.boxOf(node.allUnits);
    const c = box.getCenter(new THREE.Vector3());
    const R = Math.max(0.9, box.getSize(_v).length() / 2);
    const dist = this.L._fitDist(R, 0.9);
    const cam = this.L._orbit(to.yaw, to.pitch, dist, c);
    const own = new Set();
    for (const u of node.allUnits) for (const m of u.meshes) own.add(m);
    const all = [];
    for (const u of this.units.values()) for (const m of u.meshes) if (solidMesh(m)) all.push(m);
    const ray = new THREE.Raycaster();
    let blocked = 0, n = 0;
    for (const off of [[0, 0, 0], [0.3, 0, 0], [-0.3, 0, 0], [0, 0.3, 0], [0, -0.3, 0]]) {
      const p = c.clone().add(new THREE.Vector3(...off).multiplyScalar(R));
      const d = p.clone().sub(cam);
      ray.set(cam, d.clone().normalize());
      ray.far = d.length();
      const h = ray.intersectObjects(all, false)[0];
      n++;
      if (h && !own.has(h.object)) blocked++;
    }
    void e;
    return blocked >= 3;
  }

  _updateTour(dt) {
    const T = this.tour;
    const e = this.L.ex;
    const st = T.stops[T.i];
    T.t += dt;
    const k = ease(T.t / 1.6);
    e.yaw = T.from.yaw + (T.to.yaw - T.from.yaw) * k + T.t * 4;
    e.pitch = T.from.pitch + (T.to.pitch - T.from.pitch) * k;
    e.zoomMul = T.from.zoom + (T.to.zoom - T.from.zoom) * k;
    e.idle = 0;
    e.fixedDist = T.fixed ? T.fixed.dist : 0;
    if (T.t >= st.dur) this._nextStop();
  }

  get tourInfo() {
    const T = this.tour;
    if (!T) return null;
    const st = T.stops[T.i];
    return st ? { title: st.title, sub: st.sub, i: T.i, n: T.stops.length } : null;
  }

  // ------------------------------------------------------------ bucle
  /** Antes de los mecanismos: las unidades vuelven a su lugar de armado. */
  beforeMech(dt = 0) {
    for (const [obj, v] of this.applied) obj.position.sub(v);
    this.applied.clear();
    if (this._ctw) {
      const c = this._ctw;
      c.t += dt;
      const k = ease(c.t / c.dur);
      this.L.crank = c.from + (c.to - c.from) * k;
      this.def.animate(this.L, this.L.crank);
      if (c.t >= c.dur) this._ctw = null;
    }
    if (this._needRepose && this.kG === 0 && this.kA === 0) { this._needRepose = false; this._repose(); }
    if (this.thumbQ && this.thumbQ.length && !this.disposed) this._thumbs();
  }

  // ------------------------------------------------------------ miniaturas (geometría real)
  /** Pide la miniatura de un nodo: un canvas que se pinta en el próximo fotograma. */
  thumb(node) {
    if (!node._thumb) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      c.className = 'mu-thumb';
      node._thumb = c;
      (this.thumbQ || (this.thumbQ = [])).push(node);
    }
    return node._thumb;
  }

  _thumbs() {
    const stage = this.game.stage;
    const R = stage.renderer;
    if (!this._ts) {
      const scene = new THREE.Scene();
      scene.environment = stage.scene.environment;
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb7a8e6, 1.5));
      const key = new THREE.DirectionalLight(0xffffff, 1.9);
      key.position.set(4, 8, 6);
      scene.add(key);
      const cam = new THREE.PerspectiveCamera(28, 1, 0.05, 2000);
      this._ts = { scene, cam, key };
      const e = this.L.ex;
      this._tdir = stage.camera.position.clone().sub(e ? e.c : new THREE.Vector3()).normalize();
      this._tdir.y = Math.max(this._tdir.y, 0.35);
      this._tdir.normalize();
    }
    const { scene, cam, key } = this._ts;
    this.L.work.updateMatrixWorld(true);
    const size = R.getSize(new THREE.Vector2());
    const pr = R.getPixelRatio();
    const S = Math.min(128 / pr, Math.floor(Math.min(size.x, size.y) / 2));
    const px = Math.round(S * pr);
    const gl = R.domElement;
    let n = 0;
    while (this.thumbQ.length && n < 4) {
      const node = this.thumbQ.shift();
      n++;
      const group = new THREE.Group();
      const box = new THREE.Box3();
      for (const u of node.one) for (const m of u.meshes) {
        if (!solidMesh(m)) continue;
        const mat = m.userData.muMat || m.userData.solidMat || m.userData.occMat || m.material;
        const c = new THREE.Mesh(m.geometry, mat);
        c.matrixAutoUpdate = false;
        c.matrix.copy(m.matrixWorld);
        c.matrixWorld.copy(m.matrixWorld);
        group.add(c);
        box.expandByObject(c);
      }
      if (box.isEmpty()) continue;
      scene.add(group);
      const ctr = box.getCenter(new THREE.Vector3());
      const rad = Math.max(0.2, box.getSize(new THREE.Vector3()).length() / 2);
      const dist = rad / Math.sin((cam.fov * D2R) / 2) * 0.98;
      cam.position.copy(ctr).addScaledVector(this._tdir, dist);
      cam.near = Math.max(0.01, dist - rad * 2); cam.far = dist + rad * 2;
      cam.lookAt(ctr);
      cam.updateProjectionMatrix();
      key.position.copy(cam.position).add(new THREE.Vector3(rad * 2, rad * 3, 0));
      group.updateMatrixWorld = () => {}; // matrices ya fijas
      R.setScissorTest(true);
      R.setViewport(0, 0, S, S);
      R.setScissor(0, 0, S, S);
      R.clear();
      R.render(scene, cam);
      const c2 = node._thumb.getContext('2d');
      c2.clearRect(0, 0, 128, 128);
      try { c2.drawImage(gl, 0, gl.height - px, px, px, 0, 0, 128, 128); } catch (_) { /* sin lectura */ }
      scene.remove(group);
      node._thumbReady = true;
      for (const fn of this.listeners) fn(this, 'thumb', node);
    }
    R.setScissorTest(false);
    R.setViewport(0, 0, size.x, size.y);
  }

  /** Después de los mecanismos: desarmado encima de la pose del mecanismo. */
  afterMech(dt) {
    // rampas
    const rk = 1 - Math.exp(-dt * 5);
    // una máquina con mecanismos de pose (biela-manivela, escape) se detiene para desarmarse:
    // se desarma en la pose exacta en que quedó, y arranca de nuevo cuando está armada
    const posed = !!this.def.animate;
    const apart = this.kG > 0 || this.kA > 0 || this.kGT > 0 || this.kAT > 0 || !!this.steps;
    // una pieza elegida o aislada se queda quieta para verla de cerca (si es parte de un mecanismo,
    // la cámara no la puede seguir: el pomo de una morsa o la punta de un péndulo salen de cuadro)
    const look = !!this.iso || (!!this.sel && this.sel.type === 'piece');
    const hold = (this.steps && !this.steps.leaving) || (posed && apart) || look;
    const target = hold ? 0 : this.speed;
    this.rate += (target - this.rate) * Math.max(rk, hold && posed ? 1 - Math.exp(-dt * 9) : 0);
    if (Math.abs(this.rate - target) < (hold ? 0.02 : 0.002)) this.rate = target;
    // antes de desarmar, el mecanismo se para y vuelve a su pose de armado
    let ready = !posed || this._posedOk || (this.kG > 0 || this.kA > 0);
    if (posed && !ready && (this.kGT > 0 || this.kAT > 0) && this.rate === 0) {
      if (!this._ctw) {
        const r = this._restCrank();
        if (Math.abs(this.L.crank - r) > 1e-6) this._crankTo(r);
        else { this._repose(); this._posedOk = true; ready = true; }
      }
    }
    if (posed && this.kG === 0 && this.kA === 0 && this.kGT === 0 && this.kAT === 0) this._posedOk = false;
    // la separación se calcula de a poco antes de que algo se mueva (sin trabar la imagen)
    if (ready && this.kGT > 0 && !this._gc) ready = this._slice('groups');
    if (ready && this.kAT > 0 && this.asmNode && !this.asmNode._ac) ready = this._slice(this.asmNode);
    // la animación dura según cuántas piezas salen (≈0.13 s cada una)
    const nG = this.kG !== this.kGT && this._gc ? this._gc.size : 1;
    const nA = this.kA !== this.kAT && this.asmNode && this.asmNode._ac ? this.asmNode._ac.size : 1;
    const sp = this._slid ? 30 : 1;
    const durG = 0.5 + 0.14 * nG, durA = 0.5 + 0.13 * nA;
    const prevG = this.kG, prevA = this.kA;
    if (ready) {
      this.kG = this._toward(this.kG, this.kGT, (dt * sp) / durG);
      this.kA = this._toward(this.kA, this.kAT, (dt * sp) / durA);
    }
    if (prevA > 0 && this.kA === 0) this.dirty = true;
    if (this.kG === this.kGT && this.kA === this.kAT) this._slid = false;
    if (this.kA === 0 && this.kAT === 0 && this.mode !== 'asm' && this.asmNode) { this.asmNode = null; this.dirty = true; }
    this._updateSteps(dt);
    if (this.tour) this._updateTour(dt);
    // corrimiento de cada unidad (suma de los tres modos)
    const offs = new Map();
    const ghosts = new Set();
    const ghostOf = (C, u, k) => { if (k > 0.001 && k < 0.999) { const b = C.block && C.block.get(u); if (b) for (const o of b) ghosts.add(o); } };
    const add = (u, d, dir) => { if (d <= 1e-5) return; let v = offs.get(u); if (!v) offs.set(u, (v = new THREE.Vector3())); v.addScaledVector(dir || u.axisLocal, d); };
    if (this.kG > 0 || prevG > 0) {
      const C = this.groupClears();
      this._stagger([...C.keys()], this.kG, prevG, (u, k) => { add(u, k * C.get(u), C.dir.get(u)); ghostOf(C, u, k); });
    }
    if (this.asmNode && (this.kA > 0 || prevA > 0)) {
      const C = this.asmClears(this.asmNode);
      this._stagger([...C.keys()], this.kA, prevA, (u, k) => { add(u, k * C.get(u), C.dir.get(u)); ghostOf(C, u, k); });
    }
    if (this.steps) {
      const st = this.steps;
      for (const s of this.stepList) {
        const f = clamp01(st.p - s.k);
        if (f >= 1 || f <= 0) continue; // armada, o todavía oculta
        const SC = this._stepClearOf(s);
        for (const u of s.units) { add(u, (1 - easeOut(f)) * (SC.get(u) || 0), SC.dir.get(u)); ghostOf(SC, u, f); }
      }
    }
    for (const [u, v] of offs) {
      u.obj.position.add(v);
      this.applied.set(u.obj, v);
    }
    if (this.dirty || this.steps) this._visuals();
    this._ghost(ghosts);
    this._flows();
    this._audio(dt);
  }

  /**
   * Lo que encierra a una pieza (un pistón en su cilindro, una biela abrazando su muñón) no se
   * puede esquivar: mientras la pieza pasa, eso se ve translúcido, como en un corte.
   */
  _ghost(set) {
    const key = set.size ? [...set].map((u) => u.id).sort().join('|') : '';
    if (key === (this._ghostKey || '')) return;
    this._ghostKey = key;
    for (const m of this._ghosted || []) { if (m.userData.muGhost) { m.material = m.userData.muGhost; m.userData.muGhost = null; } }
    this._ghosted = [];
    for (const u of set) for (const m of u.meshes) {
      if (!m.isMesh || m.isInstancedMesh || m.userData.muMat || m.userData.muGhost) continue;
      m.userData.muGhost = m.material;
      m.material = fadedOf(m.material, 0.22);
      this._ghosted.push(m);
    }
  }

  /**
   * Flujos de aire y gases: son trazos brillantes sobre el camino de su conjunto, así que solo se
   * ven con la máquina armada y ese conjunto a la vista (no si está oculto, translúcido o separado).
   */
  _flows() {
    const flows = this.L.flows;
    if (!flows || !flows.length) return;
    const apart = this.kG > 0 || this.kA > 0 || !!this.steps;
    for (const f of flows) {
      const rec = this.L.asm[f.fd.asm];
      const u = rec && this.units.get(rec.root);
      let show = !apart;
      if (show && u) show = u._vis !== false && (!this._isoSet || this._isoSet.has(u)) && (!this._hiSet || this._hiSet.has(u));
      const mask = show ? 1 : 0;
      if (f.inst.layers.mask !== mask) { f.inst.layers.mask = mask; f.inst.userData.muFlow = true; }
    }
  }

  _toward(a, b, step) { return a < b ? Math.min(b, a + step) : Math.max(b, a - step); }

  /** Escalonado: al desarmar sale primero lo último que se armó; al armar encastra en el orden original. */
  _stagger(list, k, prev, fn) {
    const n = list.length;
    if (!n) return;
    // de a una: cada pieza termina de salir antes de que arranque la siguiente (así ninguna
    // cruza el camino de otra); el deslizador recorre esa secuencia
    list.forEach((u, i) => {
      const j = n - 1 - i;
      const ki = clamp01(k * n - j);
      const kp = clamp01(prev * n - j);
      fn(u, ease(ki));
      if (ki <= 0 && kp > 0) this._snap(u);
    });
  }

  _updateSteps(dt) {
    const st = this.steps;
    if (!st) return;
    if (st.leaving) {
      // salir del paso a paso: se completa la máquina rápido
      st.s = this.stepList.length;
      st.p = Math.min(st.s, st.p + dt * Math.max(6, (st.s - st.p) * 3));
      if (st.p >= st.s) { this.steps = null; this.dirty = true; this.emit(); }
      return;
    }
    if (st.auto && st.p === st.s) {
      st.wait += dt;
      if (st.wait > 0.55) {
        if (st.s < this.stepList.length) { st.s++; st.wait = 0; this.emit(); }
        else { st.auto = false; this.emit(); }
      }
    }
    if (this.def.animate) {
      // el mecanismo toma la pose con que encastró la pieza que se está moviendo
      const idx = Math.max(st.s, Math.ceil(st.p - 1e-6)) - 1;
      const c = idx >= 0 ? this._stepCrank(idx) : null;
      this._crankTo(c == null ? this._restCrank() : c);
      if (this._ctw || this._needRepose) return;
    }
    if (st.p !== st.s) {
      const before = st.p;
      const far = Math.abs(st.s - st.p);
      const v = far > 2 ? 2 + far * 1.5 : 1.35;
      st.p = this._toward(st.p, st.s, dt * v);
      // encastre de cada pieza al llegar
      if (st.p > before && Math.floor(st.p + 1e-6) > Math.floor(before + 1e-6)) {
        const s = this.stepList[Math.floor(st.p + 1e-6) - 1];
        if (s && s.units[0]) this._snap(s.units[0], true);
      }
    }
  }

  _snap(u, loud = false) {
    const a = this.game.audio;
    if (!a || !a.ok) return;
    const now = a.ctx.currentTime;
    if (now - this._snapT < 0.05) return;
    this._snapT = now;
    try { a.clack(0, loud ? 0.8 : 0.45, true); } catch (_) { /* sin audio */ }
  }

  // ------------------------------------------------------------ visibilidad y resaltado
  _visuals() {
    const st = this.steps;
    if (this.dirty) {
      this.dirty = false;
      // desarmar un conjunto lo separa de la máquina: el resto se oculta mientras está desarmado
      const asmSolo = this.asmNode && (this.kAT > 0 || this.kA > 0) ? this.asmNode.allUnits : null;
      this._isoSet = this.iso ? new Set(this.iso.one) : asmSolo ? new Set(asmSolo) : null;
      const hi = this.sel ? this.sel.allUnits : this.mode === 'asm' && this.asmNode && this.kAT > 0 ? this.asmNode.allUnits : null;
      this._hiSet = hi && !this.iso ? new Set(hi) : null;
      this._applyFade();
    }
    for (const u of this.units.values()) {
      if (u.kind !== 'piece') continue;
      let vis = !this._isoSet || this._isoSet.has(u);
      if (vis && st && u.step != null) vis = st.p > u.step + 1e-4;
      if (u._vis === vis) continue;
      u._vis = vis;
      for (const m of u.meshes) m.layers.mask = vis ? m.userData.muMask ?? 1 : 0;
    }
  }

  _applyFade() {
    this._clearFade();
    const hi = this._hiSet;
    if (!hi) return;
    this._faded = [];
    // lo que está dentro de lo elegido queda sólido; el resto, translúcido
    const keep = new Set();
    for (const u of hi) { keep.add(u); }
    for (const u of this.units.values()) {
      if (u.kind !== 'piece' || keep.has(u)) continue;
      for (const m of u.meshes) {
        if (!m.isMesh || m.isInstancedMesh || m.userData.muMat) continue;
        if (m.userData.muGhost) { m.material = m.userData.muGhost; m.userData.muGhost = null; }
        m.userData.muMat = m.material;
        m.material = fadedOf(m.material, 0.08);
        this._faded.push(m);
      }
    }
  }

  _clearFade() {
    if (!this._faded) return;
    for (const m of this._faded) { if (m.userData.muMat) { m.material = m.userData.muMat; m.userData.muMat = null; } }
    this._faded = null;
    this.dirty = true;
  }

  /** Pieza bajo un punto de la pantalla (null = nada). */
  pick(x, y) {
    const cam = this.game.stage.camera;
    const r = this.game.stage.renderer.domElement.getBoundingClientRect();
    const nd = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(nd, cam);
    const list = [];
    for (const u of this.units.values()) if (u.kind === 'piece' && u._vis !== false) for (const m of u.meshes) if (solidMesh(m) && m.layers.mask && !m.userData.muMat) list.push(m);
    const h = ray.intersectObjects(list, false)[0];
    if (!h) return null;
    let o = h.object;
    while (o && !this.units.has(o)) o = o.parent;
    return o ? this.units.get(o) : null;
  }

  /** Tocar una pieza en la escena: se elige y el explorador abre su conjunto. */
  pickAt(x, y) {
    if (this.steps) return false;
    const u = this.pick(x, y);
    if (!u) { if (this.sel && !this.iso) { this.select(this.path[this.path.length - 1] || null); } return false; }
    const f = this.findNode(u);
    if (!f) return false;
    this.path = f.path;
    this.select(f.node);
    return true;
  }

  // ------------------------------------------------------------ sonido del mecanismo
  _audio(dt) {
    const a = this.game.audio;
    if (!a || !a.ctx) return;
    const ctx = a.ctx;
    const prof = this.def.exploreSound || { kind: 'hum' };
    const drive = Math.max(0, this.rate * this.L.motor);
    const on = a.ok && !this.disposed;
    if (prof.kind === 'tick') {
      // escape de reloj: un golpe por cada 'every' grados del mecanismo, alternando tic y tac
      const every = prof.every || 360;
      const beat = Math.floor((this.L.crank || 0) / every);
      if (this._beat != null && beat !== this._beat && on && drive > 0.02) this._tick(beat & 1);
      this._beat = beat;
      return;
    }
    if (!this.hum && on) this.hum = this._makeHum(prof);
    const h = this.hum;
    if (!h) return;
    const t = ctx.currentTime;
    const p = prof.pitch || 1;
    let g = on ? Math.min(0.075, 0.05 * Math.pow(Math.min(1, drive), 0.8) * (1 + 0.18 * Math.log2(Math.max(1, drive)))) : 0;
    if (prof.kind === 'engine') {
      // el pulso sigue al cigüeñal: fires explosiones por vuelta
      const rev = ((this.def.crankRate || 360) * drive) / 360;
      const f = Math.min(110, Math.max(6, rev * (prof.fires || 4)));
      h.osc.frequency.setTargetAtTime(f, t, 0.12);
      h.lp.frequency.setTargetAtTime(Math.min(1400, 180 + f * 9), t, 0.15);
      h.bp.frequency.setTargetAtTime(Math.min(900, 120 + rev * 70) * p, t, 0.15);
      h.og.gain.setTargetAtTime(g * 0.9, t, 0.1);
      h.ng.gain.setTargetAtTime(g * 0.55, t, 0.1);
    } else {
      const s = Math.sqrt(Math.max(0, drive));
      h.bp.frequency.setTargetAtTime(Math.min(1100, 90 + 260 * s) * p, t, 0.15);
      h.osc.frequency.setTargetAtTime(Math.min(160, 22 + 40 * s) * p, t, 0.15);
      h.og.gain.setTargetAtTime(g * 0.5, t, 0.1);
      h.ng.gain.setTargetAtTime(g, t, 0.1);
      if (h.wosc) {
        h.wosc.frequency.setTargetAtTime(Math.min(1500, 260 + 330 * s) * p, t, 0.2);
        h.wg.gain.setTargetAtTime(g * 0.12 * Math.min(1, drive), t, 0.2);
      }
    }
    if (g === 0 && this._humOff == null) this._humOff = 0;
  }

  _makeHum(prof) {
    const a = this.game.audio;
    const ctx = a.ctx;
    if (!a.noise || !a.master) return null;
    const src = ctx.createBufferSource();
    src.buffer = a.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.value = 150;
    const ng = ctx.createGain(); ng.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.type = prof.kind === 'engine' ? 'sawtooth' : 'triangle';
    osc.frequency.value = 30;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 0.7;
    const og = ctx.createGain(); og.gain.value = 0;
    const out = ctx.createGain(); out.gain.value = 1;
    src.connect(bp).connect(ng).connect(out);
    osc.connect(lp).connect(og).connect(out);
    let wosc = null, wg = null;
    if (prof.whine) {
      wosc = ctx.createOscillator(); wosc.type = 'sine'; wosc.frequency.value = 300;
      wg = ctx.createGain(); wg.gain.value = 0;
      wosc.connect(wg).connect(out);
      wosc.start();
    }
    out.connect(a.master);
    src.start(); osc.start();
    return { src, bp, ng, osc, lp, og, out, wosc, wg };
  }

  _tick(tock) {
    const a = this.game.audio;
    const now = a.ctx.currentTime;
    if (now - (this._tickT || 0) < 0.06) return;
    this._tickT = now;
    const v = 0.55 + 0.25 * Math.min(1, this.rate);
    a._noise(now, 0.018, 'bandpass', tock ? 2300 : 3100, 2.5, 0.09 * v, 0.012);
    a._mode(now, tock ? 1480 : 1960, 0.035 * v, 0.03);
  }

  dispose() {
    this.disposed = true;
    this.stopTour();
    this.beforeMech();
    this._ghost(new Set());
    this._clearFade();
    if (this.xray) { this.L.setXray(false); this.xray = false; }
    for (const u of this.units.values()) for (const m of u.meshes) if (m.userData.muMask != null) { m.layers.mask = m.userData.muMask; m.userData.muMask = null; }
    for (const f of this.L.flows || []) if (f.inst.userData.muFlow) { f.inst.layers.mask = 1; f.inst.userData.muFlow = false; }
    if (this.hum) {
      const h = this.hum;
      const t = this.game.audio.ctx.currentTime;
      h.out.gain.setTargetAtTime(0, t, 0.05);
      setTimeout(() => { try { h.src.stop(); h.osc.stop(); h.wosc?.stop(); h.out.disconnect(); } catch (_) { /* ya parado */ } }, 300);
      this.hum = null;
    }
    this.listeners.clear();
  }
}
