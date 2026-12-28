// La Máquina Imposible (Infinito V2) — zócalos 3D, cámara y niveles de detalle (fases 3 y 4).
//
// FASE 5. Cuatro mecanismos (Engranajes, Biela y pistón, Ventilador, Mano robótica) + el Cruce, que
// solo aparece para doblar después de una recta o como escape. Las piezas nuevas (mechs.js) traen
// NODOS: partes orientables (camisa del cilindro, placa de la palma, dedos: apuntan a su dirección en
// la máquina aunque el jugador encastre la pieza en cualquier giro válido) y móviles (pistón, biela,
// falanges). El registro de cada pieza guarda el giro de sus nodos, así cualquier nivel se rearma
// igual. Animación por módulo: un solo ángulo que mueve todo (manivela -> pistón y biela por
// biela-manivela exacta; hélice y aire; dedos que abren y cierran). Solo animan L0 y L1 (L1 reducido:
// lo que gira); L2 y dormidos, nada.
//
// ENCASTRE. Reutiliza el de siempre: la pieza llega por el eje del rig hacia un zócalo en el origen.
// Como en la campaña (level.present), lo que se mueve es la MÁQUINA: antes de cada pieza gira y se
// traslada suave hasta que el zócalo activo queda en el origen mirando a la pieza, con el "arriba"
// de la máquina arriba en pantalla. La pieza siguiente no aparece hasta que la máquina está quieta.
//
// DETALLE (fase 4). Cada módulo guarda un registro compacto de sus piezas (spec + matriz + ruedas +
// brazos) y se dibuja en el nivel que le toca según su distancia al zócalo activo:
//   L0  piezas completas (una malla por pieza) y ruedas girando: el módulo actual, su padre y lo
//       muy cercano;
//   L1  una sola malla por módulo con las partes fijas fusionadas + sus ruedas girando aparte;
//   L2  siluetas instanciadas (summary.js), sin animación;
//   L3  dormido: nada en la GPU, solo el registro.
// Los niveles se recalculan cuando cambia el zócalo (no cada cuadro: con la máquina girando sola no
// cambia nada), con histéresis y con topes por nivel. Primero se construye lo nuevo y después se
// suelta lo viejo, así nunca hay un cuadro sin el módulo. Lo que cruza la línea de la cámara nunca
// queda como silueta (las siluetas no pueden volverse translúcidas): mínimo L1.
//
// TRANSPARENCIA. Solo para lo que tapa la línea cámara-zócalo o cámara-pieza (nueve rayos a cada
// una), nunca para la pieza dueña del zócalo ni para la entrante. Material translúcido propio que
// conserva los colores; vuelve al original cuando deja de tapar por 0,4 s (sin parpadeo).

import * as THREE from 'three';
import { MachineState } from './machine-state.js';
import { GEARS, STEM, CATALOG, ALL, JUNCTION_DIM, GENERIC_IDS } from './modules.js';
const ARM_LEN = JUNCTION_DIM.half + JUNCTION_DIM.armLen; // largo del brazo del cruce (desde el eje)
import { silParts as silParts1, PISTON_DIM, FAN_DIM as PIECE_LEN } from './mechs.js';
import { silParts2, LIGHT_DIM } from './mechs2.js';
import { silParts3 } from './mechs3.js';
import { silParts4 } from './mechs4.js';
const silParts = (p) => silParts1(p) || silParts2(p) || silParts3(p) || silParts4(p);
import { rot } from './geom.js';
import { Machine, MODULES, exitPatternOK } from '../machine.js';
import { createPieceMesh, pieceMaterial } from '../pieces.js';
import { disposeTree, plugGeometry } from '../parts.js';
import { PALETTE as FAM } from '../snap-pieces.js';
import { armSocketMatrix, createArmMesh } from './pieces3d.js';
import { SummaryView, silhouetteShapes } from './summary.js';
import { RING_Z } from '../machine-pieces.js';
import { pickPattern, paramsAt } from '../difficulty.js';
import { clearanceFor } from '../connectors.js';
import { setGhostMesh, ghostMaterial } from '../ghost.js';

const D2R = Math.PI / 180;
const PLAN_MS = 2; // presupuesto del generador por cuadro
const LOD_MS = 3; // presupuesto de reconstrucciones de detalle por cuadro
const ADMIRE = 0.6; // s mirando el módulo recién terminado (si tiene mecanismo)
const ZOOM = 1.3; // distancia de cámara durante el juego (1 = la del clásico)
// distancias (u, desde el zócalo activo a la caja del módulo) y topes de cada nivel
export const LOD = { d0: 9, d1: 26, d2: 64, hyst: 0.15, max0: 12, max1: 40 };
const BUCKET = 24; // celda gruesa para buscar módulos cercanos (u)
let INC_PLUG_MAT = null; // enchufe sólido sobre la pieza que llega cuando pasa a vidrio
const GHOST_OPACITY = 0.4; // lo que tapa (vidrio de una sola capa: ver ghost.js); se sigue viendo, no desaparece
const GHOST_HOLD = 0.4; // s que algo sigue translúcido después de dejar de tapar
const GHOST_HOLD_SPIN = 1.0; // ídem con la estructura girando sola (entra y sale de la línea: sin parpadeo)
const easeSoft = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (k * 6 - 15) + 10));
const ARM_SOCKET = armSocketMatrix();

const JUNCTION_MOD = {
  id: 'stem', name: 'Cruce', palettes: MODULES.gears.palettes, spinSpeed: 0,
  steps: [{ id: 'block', kind: 'junction', host: 'spine', colors: ['frame', 'frameAccent'], exit: true }],
};
// los mecanismos de la fase 5: sus pasos tal cual (el "eje" del módulo es la columna de Machine)
const asPieceDef = (d) => ({ ...d, steps: d.steps.map((st) => ({ ...st, host: st.host === 'axis' ? 'spine' : st.host })) });
const GENERIC = new Set(GENERIC_IDS);
const PIECE_DEFS = { gears: MODULES.gears, stem: JUNCTION_MOD };
for (const id of GENERIC) PIECE_DEFS[id] = asPieceDef(ALL[id]);
// margen de oclusión de las partes que se mueven (lo que pueden barrer desde su reposo)
const SWEEP = { slider: 0.7, rod: 0.7, curl: 1.6, press: 1.1, swing: 0.9 };
let AIR_MAT = null;
/** Golpe de prensa en un ciclo (f en vueltas): cae acelerando, aguanta abajo y sube suave. 0 arriba, 1 abajo. */
function pressCurve(f) {
  f -= Math.floor(f);
  if (f < 0.12) { const k = f / 0.12; return k * k; }
  if (f < 0.3) return 1;
  const k = (f - 0.3) / 0.7;
  return 1 - k * k * (3 - 2 * k);
}
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _one = new THREE.Vector3(1, 1, 1);
const ARM_GROW = 0.3; // s: lo que tarda el brazo de un Cruce en salir del bloque
const easeOutBack = (k) => { const c = 1.5; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

/** Material translúcido para lo que tapa: el de las piezas (colores por vértice) pero transparente. */
// ---- L1: una malla a partir de siluetas, sin clonar ni fusionar geometrías (escribe directo) ----
let SIL = null;
function silArrays() {
  if (SIL) return SIL;
  SIL = {};
  for (const [k, g0] of Object.entries(silhouetteShapes())) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    SIL[k] = { pos: g.attributes.position.array, nor: g.attributes.normal.array, n: g.attributes.position.count };
  }
  return SIL;
}
const _m3 = new THREE.Matrix3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _col = new THREE.Color();
/** parts: [[silueta, matriz, color], ...] -> BufferGeometry no indexada con posición, normal y color. */
function buildMerged(parts) {
  const T = silArrays();
  let n = 0;
  for (const [k] of parts) n += T[k].n;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [k, M, c] of parts) {
    const t = T[k];
    _m3.getNormalMatrix(M);
    _col.set(c).convertSRGBToLinear();
    for (let i = 0; i < t.n; i++, o++) {
      _p.fromArray(t.pos, i * 3).applyMatrix4(M).toArray(pos, o * 3);
      _n.fromArray(t.nor, i * 3).applyMatrix3(_m3).normalize().toArray(nor, o * 3);
      col[o * 3] = _col.r; col[o * 3 + 1] = _col.g; col[o * 3 + 2] = _col.b;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

export class Inf2 {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.stats = { presents: 0, ghostOn: 0, planMaxMs: 0, lodMaxMs: 0, built0: 0, built1: 0, freed: 0 };
  }

  // ------------------------------------------------------------------ partida
  reset(seed) {
    this.dispose();
    const g = this.game;
    this.on = true;
    // los cuatro mecanismos; el Cruce queda solo para doblar o cuando no entra otra cosa
    this.state = new MachineState(seed, { types: this.types || CATALOG });
    this.machine = new Machine();
    this.machine.pickDef = () => this.nextPieceDef();
    this.spinner = new THREE.Group();
    this.work = new THREE.Group();
    this.spinner.add(this.work);
    g.chain.group.add(this.spinner);
    this.entries = new Map(); // id del registro -> entrada (ver newEntry)
    this.queue = [];
    this.planner = null;
    this.lodJobs = [];
    this.ghosts = new Map(); // malla -> { base, t }
    this.grows = []; // brazos de Cruce creciendo
    this.animated = new Set(); // entradas con ruedas girando (L0/L1 terminadas): acotado por los topes
    this.awake = new Set(); // entradas que no están dormidas (L0, L1, L2)
    this.buckets = new Map(); // celda gruesa -> entradas (para buscar solo lo cercano al zócalo)
    this.summary = new SummaryView(this.work);
    // núcleo: la base de siempre (zócalo doble) parada sobre un pedestal
    const spec = { index: 0, kind: 'base', main: 'white', accent: 'sky', plugPattern: null, collarPattern: 'duo', clearance: g.baseClearance() };
    const base = createPieceMesh(spec);
    base.rotation.x = -Math.PI / 2; // +Z de la pieza -> +Y del mundo
    base.position.set(0, 2.6 - spec.len, 0);
    this.work.add(base);
    // pedestal con colores por vértice y el material de las piezas: si algún día tapa y se vuelve
    // translúcido, conserva su color (antes, el translúcido sin colores lo dejaba gris)
    const pg = new THREE.CylinderGeometry(1.7, 2.0, 2.6 - spec.len, 24).translate(0, (2.6 - spec.len) / 2, 0);
    const pc = new THREE.Color(0xd9d2f2).convertSRGBToLinear();
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pg.attributes.position.count * 3).map((_, i) => [pc.r, pc.g, pc.b][i % 3]), 3));
    const ped = new THREE.Mesh(pg, pieceMaterial());
    this.work.add(ped);
    this.core = { mesh: base, spec, ped };
    this.queue.push(this.state.next(0), this.state.next(0));
    this.planNext();
    this.machine.reset(); // startModule -> pickDef -> toma el primero de la cola
    this.ready = false;
    this.tw = null;
    this.admire = 0;
    this.final = null;
    g.stage.zoomTarget = ZOOM;
    this.present(true);
  }

  dispose() {
    if (!this.on) return;
    this.clearGhosts();
    for (const e of this.entries.values()) { this.drop0(e); this.drop1(e); }
    this.entries.clear();
    this.animated?.clear(); this.awake?.clear(); this.buckets?.clear();
    if (this.core) { this.core.mesh.removeFromParent(); disposeTree(this.core.mesh); this.core.ped.removeFromParent(); this.core.ped.geometry.dispose(); }
    this.summary?.dispose();
    this.spinner?.removeFromParent();
    this.game.stage.zoomTarget = 1;
    this.on = false;
  }

  newEntry(rec) {
    // pieces: registro compacto de cada pieza (para reconstruir cualquier nivel de detalle)
    return { id: rec.id, rec, type: rec.type, pieces: [], tier: 0, done: false, l0: null, l1: null, anim: null, spinSpeed: PIECE_DEFS[rec.type].spinSpeed };
  }

  /** Definición de piezas del módulo que empieza (la llama Machine.startModule). */
  nextPieceDef() {
    const rec = this.queue.shift();
    this.curRec = rec;
    if (!this.queue.length) this.queue.push(this.state.next());
    this.planNext();
    this.cur = this.newEntry(rec);
    this.cur.l0 = { meshes: [] };
    this.entries.set(rec.id, this.cur);
    this.awake.add(this.cur);
    const k = this.bucketKey(this.boundsCenter(rec.bounds));
    if (!this.buckets.has(k)) this.buckets.set(k, []);
    this.buckets.get(k).push(this.cur);
    return PIECE_DEFS[rec.type];
  }

  boundsCenter(b) { return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]; }
  bucketKey(c) { return `${Math.floor(c[0] / BUCKET)},${Math.floor(c[1] / BUCKET)},${Math.floor(c[2] / BUCKET)}`; }

  /** Entradas cuyo centro está a menos de r del punto (solo las celdas cercanas). */
  nearEntries(p, r) {
    const out = [];
    const R = Math.ceil(r / BUCKET);
    const ci = [Math.floor(p.x / BUCKET), Math.floor(p.y / BUCKET), Math.floor(p.z / BUCKET)];
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) {
      const l = this.buckets.get(`${ci[0] + i},${ci[1] + j},${ci[2] + k}`);
      if (l) out.push(...l);
    }
    return out;
  }

  planNext() { this.planner = this.state.nextIter(this.game.run ? this.game.run.pieces : 0); }

  // ------------------------------------------------------------------ zócalo activo
  socketFrame() {
    const mod = this.machine.cur;
    const st = this.machine.step;
    if (st.host !== 'spine') {
      const part = mod.parts[st.host.step];
      if (st.host.top) return this.topOf(part.mesh, part.spec);
      const slot = part.mesh.userData.slots.find((s) => s.id === st.host.slot);
      part.mesh.updateMatrix();
      const M = part.mesh.matrix.clone().multiply(this.nodeMatrix(part.mesh, slot.node)).multiply(new THREE.Matrix4().makeTranslation(slot.x, slot.y, slot.z));
      return { M, pattern: slot.pattern, clearance: slot.clearance, host: { part, slot }, owner: part.mesh };
    }
    const axis = mod.def.steps.slice(0, mod.stepIndex).filter((x) => x.host === 'spine').map((x) => mod.parts[x.id]);
    if (axis.length) return this.topOf(axis[axis.length - 1].mesh, axis[axis.length - 1].spec);
    return this.exitOf(this.curRec.parent);
  }

  topOf(mesh, spec) {
    mesh.updateMatrix();
    // la palma lleva su zócalo central en la placa orientable (topNode)
    const M = mesh.matrix.clone().multiply(this.nodeMatrix(mesh, mesh.userData.topNode)).multiply(new THREE.Matrix4().makeTranslation(0, 0, spec.len));
    return { M, pattern: spec.collarPattern, clearance: spec.clearance, host: null, owner: mesh };
  }

  /** Matriz de un nodo de la pieza respecto de la pieza (identidad si no hay nodo). */
  nodeMatrix(mesh, name) {
    const out = new THREE.Matrix4();
    let o = name ? mesh.userData.nodes?.[name] : null;
    const chain = [];
    while (o && o !== mesh) { o.updateMatrix(); chain.unshift(o.matrix); o = o.parent; }
    for (const m of chain) out.multiply(m);
    return out;
  }

  /**
   * Zócalo de salida de un módulo ya terminado (o del núcleo). Engranajes: su acople; Cruce: el
   * zócalo de arriba o un brazo lateral (si la rama sale por un costado que todavía no tenía brazo,
   * el brazo se agrega ahora, apuntando a donde lo planificó el generador). El padre siempre está
   * en L0 (se reconstruye si hiciera falta).
   */
  exitOf(parent) {
    if (!parent) return this.railOf(this.curRec);
    if (parent.id === 0) return this.topOf(this.core.mesh, this.core.spec);
    const e = this.entries.get(parent.id);
    // el padre pasa a detalle completo ya (también si estaba dormido: nada queda a medias)
    this.setTier(e, 0);
    const xi = e.pieces.findIndex((p) => p.exit);
    const hub = e.l0.meshes[xi], rec = e.pieces[xi];
    if (parent.port === 'top') return this.topOf(hub, rec.spec);
    let arm = hub.userData.arms?.[parent.port];
    if (!arm) {
      const pat = this.pickExit();
      const wd = e.rec.ports.find((p) => p.id === parent.port).wd;
      rec.arms[parent.port] = { pattern: pat, clearance: this.clearanceFor(pat), wd };
      arm = this.addArm(hub, rec, parent.port);
    }
    hub.updateMatrix();
    // sin la escala: el brazo puede estar creciendo (recién encastrado) y el zócalo es el final
    const AM = new THREE.Matrix4().compose(arm.position, arm.quaternion, _one);
    return { M: hub.matrix.clone().multiply(AM).multiply(ARM_SOCKET), pattern: arm.userData.pattern, clearance: arm.userData.clearance, host: null, owner: hub };
  }

  /** Brazo de un cruce (registro rec.arms[port]) como malla hija del buje, apuntando a su puerto. */
  addArm(hub, rec, port) {
    const a = rec.arms[port];
    const arm = createArmMesh(rec.spec, a.pattern);
    arm.userData.clearance = a.clearance;
    hub.add(arm);
    (hub.userData.arms ||= {})[port] = arm;
    this.aimArmAt(hub, arm, a.wd);
    return arm;
  }

  /** Riel de emergencia (no pasó en las pruebas): una base nueva donde arranca el módulo. */
  railOf(rec) {
    const spec = { index: 0, kind: 'base', main: 'white', accent: 'sky', plugPattern: null, collarPattern: 'duo', clearance: this.game.baseClearance() };
    const m = createPieceMesh(spec);
    const R = new THREE.Matrix4().makeBasis(...[0, 1, 2].map((c) => new THREE.Vector3(rec.F.R[c], rec.F.R[3 + c], rec.F.R[6 + c])));
    const q = new THREE.Quaternion().setFromRotationMatrix(R).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
    m.quaternion.copy(q);
    m.position.set(...rec.F.p).addScaledVector(new THREE.Vector3(0, 0, 1).applyQuaternion(q), -spec.len);
    this.work.add(m);
    this.cur.l0.meshes.push(m);
    this.cur.pieces.push({ spec, M: this.localMatrix(m), ring: null, arms: {}, exit: false });
    return this.topOf(m, spec);
  }

  /** Orienta un brazo (hijo del buje, apunta a su +X) hacia una dirección del marco de la máquina. */
  aimArmAt(hub, arm, wd) {
    let dl;
    if (!hub.parent || hub.parent === this.work) {
      // buje ya en la máquina (o reconstruyéndose): todo en el marco de la máquina
      hub.updateMatrix();
      dl = new THREE.Vector3(...wd).transformDirection(new THREE.Matrix4().copy(hub.matrix).invert());
    } else {
      // pieza volando (en el grupo de la estructura): por el mundo
      this.work.updateMatrixWorld(true);
      hub.updateMatrixWorld(true);
      const dw = new THREE.Vector3(...wd).transformDirection(this.work.matrixWorld);
      dl = dw.transformDirection(new THREE.Matrix4().copy(hub.matrixWorld).invert());
    }
    arm.rotation.set(0, 0, Math.atan2(dl.y, dl.x));
    arm.updateMatrix();
  }

  pickExit() {
    const g = this.game;
    const n = g.run ? g.run.pieces : 0;
    let pat = null;
    for (let i = 0; i < 10 && !pat; i++) { const c = pickPattern(n + 1, g.prevPatterns, g.rng, g.run.mode.curve); if (exitPatternOK(c)) pat = c; }
    pat = pat || 'duo';
    g.prevPatterns.push(pat);
    if (g.prevPatterns.length > 4) g.prevPatterns.shift();
    return pat;
  }

  clearanceFor(pat) {
    const g = this.game;
    return clearanceFor(pat, paramsAt((g.run ? g.run.pieces : 0) + 1, g.run.mode.curve).perfectTol);
  }

  socketInfo(out) {
    const f = this.socket || this.socketFrame();
    this.work.updateMatrix(); this.spinner.updateMatrix();
    const G = this.spinner.matrix.clone().multiply(this.work.matrix).multiply(f.M);
    out.pos.setFromMatrixPosition(G);
    const xa = _v.setFromMatrixColumn(G, 0);
    out.angle = -Math.atan2(xa.y, xa.x) / D2R;
    out.pattern = f.pattern;
    out.clearance = f.clearance;
    out.host = f.host;
    return out;
  }

  // ------------------------------------------------------------------ presentación (la "cámara")
  present(instant = false) {
    this.socket = this.socketFrame();
    const S = this.socket.M, Si = S.clone().invert();
    const st = this.game.stage;
    const rigInv = st.rig.quaternion.clone().invert();
    const upRig = new THREE.Vector3(0, 1, 0).applyQuaternion(rigInv);
    const upS = new THREE.Vector3(0, 1, 0).transformDirection(Si);
    let phi;
    if (Math.hypot(upS.x, upS.y) > 0.3) phi = Math.atan2(upRig.y, upRig.x) - Math.atan2(upS.y, upS.x);
    else {
      const c = new THREE.Vector3(...this.state.mass).applyMatrix4(Si);
      const toCam = st.baseCamPos.clone().sub(st.lookAt).normalize().applyQuaternion(rigInv);
      const away = Math.atan2(-toCam.y, -toCam.x);
      phi = Math.hypot(c.x, c.y) > 0.6 ? away - Math.atan2(c.y, c.x) : this.lastPhi ?? 0;
    }
    if (this.lastPhi != null) { while (phi - this.lastPhi > Math.PI) phi -= 2 * Math.PI; while (phi - this.lastPhi < -Math.PI) phi += 2 * Math.PI; }
    this.lastPhi = phi;
    const W = new THREE.Matrix4().makeRotationZ(phi).multiply(Si);
    const p1 = new THREE.Vector3(), q1 = new THREE.Quaternion();
    W.decompose(p1, q1, _s);
    this.stats.presents++;
    this.ready = false;
    this.clearGhosts();
    // niveles de detalle para el zócalo nuevo (se ven igual al llegar: primero se construye)
    this.planLod(new THREE.Vector3().setFromMatrixPosition(S), W);
    if (instant) {
      this.work.position.copy(p1); this.work.quaternion.copy(q1);
      this.tw = null; this.turnK = 0; this.settle = 0;
      this.flushLod();
      this.onArrive();
      return;
    }
    const ang = (2 * Math.acos(Math.min(1, Math.abs(this.work.quaternion.dot(q1))))) / D2R;
    const mv = this.work.position.distanceTo(p1);
    // cuánto gira o se mueve para llegar al zócalo nuevo (0..1): un giro grande va más despacio,
    // se asienta un momento y la pieza siguiente llega con más tiempo (game.js)
    const big = Math.min(1, Math.max(ang / 150, mv / 6));
    this.turnK = big;
    const pace = Math.min(1.08, (this.game.drive?.pace || 1) * (this.game.od?.pace || 1)); // la racha apenas lo apura
    // los giros grandes (la máquina enroscada cambia de lado) van bastante más despacio: no marean
    const dur = (0.5 + 1.0 * big + (ang > 120 ? 0.35 : 0)) / pace;
    this.settle = big > 0.35 ? 0.15 + 0.35 * big : 0;
    this.tw = { p0: this.work.position.clone(), q0: this.work.quaternion.clone(), p1, q1, t: 0, dur };
  }

  onArrive() {
    this.ready = true;
    this.updateGhosts(0);
  }

  /** ¿Puede aparecer la pieza siguiente? Máquina quieta, zócalo en su lugar y detalle listo. */
  canSpawn() {
    return this.on && this.ready && !this.tw && this.admire <= 0 && !(this.settle > 0) && !this.lodJobs.some((j) => j.urgent);
  }

  // ------------------------------------------------------------------ piezas
  makeSpec(n, plugPattern, sockAngle, pick, clearanceAt) {
    const st = this.machine.step;
    const rec = this.curRec;
    const Si = this.socket.M.clone().invert();
    const toSock = (d) => new THREE.Vector3(...d).transformDirection(Si);
    if (st.kind === 'gearFrame' || st.orient) {
      const x = toSock(rec.F.R.filter((_, i) => i % 3 === 0));
      this.machine.spread = Math.atan2(x.y, x.x) / D2R - sockAngle;
    }
    if (GENERIC.has(rec.type)) return this.genericSpec(n, plugPattern, sockAngle, pick, clearanceAt);
    this.armPort = null;
    if (st.kind === 'junction') {
      const child = this.queue[0];
      if (child && child.parent && child.parent.id === rec.id && child.parent.port !== 'top') this.armPort = child.parent.port;
    }
    return this.machine.makeSpec(n, plugPattern, sockAngle, pick, clearanceAt);
  }

  /**
   * Spec de una pieza de los mecanismos nuevos. El patrón de cada zócalo se sortea con la curva de
   * siempre, mirando cuántos encastres faltan hasta que lo use su pieza (como en Engranajes).
   */
  genericSpec(n, plugPattern, sockAngle, pick, clearanceAt) {
    const mod = this.machine.cur, st = this.machine.step, steps = mod.def.steps, i = mod.stepIndex, pal = mod.palette;
    const spec = {
      index: n, kind: st.kind, main: pal[st.colors[0]], accent: pal[st.colors[1]], plugPattern,
      collarPattern: null, clearance: 0, module: mod.index, step: st.id, opts: { ...(st.opts || {}) },
    };
    const onTop = (j) => { const h = steps[j].host; return h === 'spine' ? st.host === 'spine' && !steps.slice(i + 1, j).some((x) => x.host === 'spine') : !!(h && h.step === st.id && h.top); };
    let k = 0;
    for (let j = i + 1; j < steps.length && !k; j++) if (onTop(j)) k = j - i;
    if (st.exit) { spec.collarPattern = pick(1, exitPatternOK); spec.clearance = clearanceAt(spec.collarPattern, 1); }
    else if (k) { spec.collarPattern = pick(k); spec.clearance = clearanceAt(spec.collarPattern, k); }
    if (st.slots) {
      const pats = [], cl = [];
      for (const sid of st.slots) {
        const kk = steps.findIndex((x) => x.host && x.host.step === st.id && x.host.slot === sid) - i;
        const p = pick(kk);
        pats.push(p); cl.push(clearanceAt(p, kk));
      }
      spec.opts.slotPatterns = pats;
      spec.slotClearance = cl;
    }
    if (st.orient) { mod.armDeg = this.machine.spread + sockAngle; spec.opts.armDeg = mod.armDeg; }
    // colores extra de la pieza que salen de la paleta del módulo (los cilindros de la bancada)
    if (st.colorOpts) for (const [k, key] of Object.entries(st.colorOpts)) spec.opts[k] = pal[key];
    return spec;
  }

  /** Dirección (marco de la máquina) a la que tiene que apuntar el nodo orientable de la pieza. */
  aimDir(st) {
    if (!st.aim) return null;
    if (st.aim.dir) return rot(this.curRec.F.R, st.aim.dir);
    const target = this.machine.cur.parts[st.aim.toward]?.mesh;
    if (!target) return null;
    const from = new THREE.Vector3().setFromMatrixPosition(this.socket.M);
    return target.position.clone().sub(from).toArray();
  }

  prepareMesh(mesh, spec) {
    this.machine.prepareMesh(mesh);
    const st = this.machine.step;
    const wd = this.aimDir(st);
    if (wd && mesh.userData.aimNode) { mesh.userData.aimWd = wd; mesh.userData.aimTo = mesh.userData.nodes[mesh.userData.aimNode]; }
    if (spec.kind === 'junction' && this.armPort) {
      const arm = createArmMesh(spec);
      arm.userData.clearance = spec.clearance;
      mesh.add(arm);
      mesh.userData.arms = { [this.armPort]: arm };
      // volando, el brazo no se ve: si no, al girar la pieza parece que gira solo el bloque y el
      // brazo queda quieto. Crece desde el bloque al encastrar (seated).
      arm.visible = false;
      mesh.userData.armWd = this.curRec.ports.find((p) => p.id === this.armPort).wd;
    }
  }

  aimArm(inc) {
    if (inc?.mesh.userData.aimTo) this.aimArmAt(inc.mesh, inc.mesh.userData.aimTo, inc.mesh.userData.aimWd);
    const wd = inc?.mesh.userData.armWd;
    if (!wd) return;
    for (const arm of Object.values(inc.mesh.userData.arms)) this.aimArmAt(inc.mesh, arm, wd);
  }

  localMatrix(m) {
    this.work.updateMatrixWorld(true);
    m.updateMatrixWorld(true);
    return new THREE.Matrix4().copy(this.work.matrixWorld).invert().multiply(m.matrixWorld);
  }

  /**
   * La pieza que llega tapa la boca del zócalo: su cuerpo pasa a vidrio y se le pone encima un
   * enchufe sólido (el que hay que alinear). on = false la vuelve a la normal (al encastrar).
   */
  ghostIncoming(mesh, pattern, on) {
    const list = [];
    mesh.traverse((m) => { if (m.isMesh && m.name !== 'ghostDepth' && m.name !== 'ghostPlug') list.push(m); });
    for (const m of list) setGhostMesh(m, on, 0.22, 'incGhost');
    const old = mesh.getObjectByName('ghostPlug');
    if (old) { old.removeFromParent(); old.geometry.dispose(); }
    if (on) {
      if (!INC_PLUG_MAT) INC_PLUG_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, emissive: 0x6a4cff, emissiveIntensity: 0.25 });
      const p = new THREE.Mesh(plugGeometry(pattern, 1), INC_PLUG_MAT);
      p.geometry.computeVertexNormals();
      p.name = 'ghostPlug';
      mesh.add(p);
    }
  }

  /** La pieza quedó encastrada: pasa a ser parte de la máquina y a su registro. */
  seated(inc) {
    if (inc.coverGhost) { this.ghostIncoming(inc.mesh, null, false); inc.coverGhost = false; }
    this.aimArm(inc);
    if (inc.mesh.userData.armWd) for (const arm of Object.values(inc.mesh.userData.arms)) { arm.visible = true; arm.scale.set(0.02, 1, 1); this.grows.push({ arm, hub: inc.mesh, t: 0 }); }
    this.work.attach(inc.mesh);
    inc.mesh.scale.setScalar(1);
    inc.mesh.updateMatrix();
    const e = this.cur;
    e.l0.meshes.push(inc.mesh);
    const ring = inc.mesh.userData.ring;
    const sp = inc.spec;
    const prec = {
      spec: { kind: sp.kind, main: sp.main, accent: sp.accent, collarPattern: sp.collarPattern, plugPattern: sp.plugPattern, opts: sp.opts ? JSON.parse(JSON.stringify(sp.opts)) : {}, len: sp.len, clearance: sp.clearance },
      M: inc.mesh.matrix.clone(), ring: ring ? { base: ring.userData.base, dir: ring.userData.dir, rate: ring.userData.rate ?? 1 } : null, arms: {}, exit: !!this.machine.step.exit,
      aims: null,
    };
    // nodos orientables: su giro queda en el registro (para reconstruir cualquier nivel)
    const an = inc.mesh.userData.aimTo;
    if (an) { prec.aims = { [an.name]: an.rotation.z }; inc.mesh.userData.aimTo = null; }
    if (sp.slotClearance && inc.mesh.userData.slots) inc.mesh.userData.slots.forEach((s, i) => { s.clearance = sp.slotClearance[i]; });
    if (inc.mesh.userData.armWd) for (const [port, arm] of Object.entries(inc.mesh.userData.arms)) prec.arms[port] = { pattern: arm.userData.pattern, clearance: arm.userData.clearance, wd: inc.mesh.userData.armWd };
    e.pieces.push(prec);
    const built = this.machine.seated(inc.mesh, inc.spec, null);
    this.socket = null;
    // pistón y biela quedan enganchados a su manivela desde que se encastran (en reposo)
    this.poseMovers(this.moversOf(e.l0.meshes));
    if (built.completed) {
      // el módulo terminó: su animación la lleva Inf2 (la clase Machine solo arma el actual)
      const mod = built.module;
      e.done = true;
      e.anim = { speed: 0, spin: 0, rings: this.moversOf(e.l0.meshes, true) };
      if (e.anim.rings.length) this.animated.add(e);
      this.machine.modules = this.machine.modules.filter((m) => m !== mod);
      const def = PIECE_DEFS[e.type];
      this.admire = (def.admire ?? (e.spinSpeed > 0 ? ADMIRE : 0)) / ((this.game.drive?.pace || 1) * (this.game.od?.pace || 1));
      // mientras se lo mira, el mecanismo recién armado se ve entero (no viene ninguna pieza)
      if (this.admire > 0) {
        this.clearGhosts();
        // cierre del módulo (como el pasaje entre conjuntos de los niveles): la cámara se abre y lo
        // muestra andando, suena el "tuc" de guardado, y recién después la mesa gira al zócalo
        // siguiente; la pieza nueva sale con todo quieto (canSpawn)
        const ctr = new THREE.Vector3(...this.boundsCenter(e.rec.bounds));
        const w = new THREE.Vector3();
        this.game.stage.startReveal?.(() => this.work.localToWorld(w.copy(ctr)), { dur: Math.max(1.6, this.admire + 1.0), zoom: 1.5, orbit: 0.2 });
        this.admire = Math.max(this.admire, 1.15);
        this.game.audio?.stored?.();
      }
      if (this.admire <= 0) this.present();
    } else this.present();
    return built;
  }

  // ------------------------------------------------------------------ niveles de detalle
  /** Distancia del zócalo a la caja del módulo (0 si está adentro). */
  distTo(e, p) {
    const b = e.rec.bounds;
    const dx = Math.max(b.min[0] - p.x, 0, p.x - b.max[0]);
    const dy = Math.max(b.min[1] - p.y, 0, p.y - b.max[1]);
    const dz = Math.max(b.min[2] - p.z, 0, p.z - b.max[2]);
    return Math.hypot(dx, dy, dz);
  }

  /**
   * Decide el nivel de cada módulo para el zócalo nuevo y encola los cambios. Las mejoras que se
   * ven (subir de nivel) se construyen antes de que la pieza siguiente pueda aparecer.
   */
  planLod(sockPos, W) {
    this.lodJobs = []; // lo pendiente se recalcula con el zócalo nuevo
    const keep = new Set([this.cur?.id, this.curRec?.parent?.id]);
    // la cámara en el marco de la máquina (con la máquina ya en su lugar, y girando si gira sola)
    const corridor = this.corridor(W);
    const list = [];
    // candidatos: lo que no duerme + lo que está cerca (los dormidos lejanos siguen dormidos)
    const cand = new Set(this.awake);
    for (const e of this.nearEntries(sockPos, LOD.d2 * (1 + LOD.hyst) + 40)) cand.add(e);
    for (const k of keep) { const e = this.entries.get(k); if (e) cand.add(e); }
    for (const e of cand) {
      if (e === this.cur) continue;
      const d = this.distTo(e, sockPos);
      // (solo lo cercano puede cruzarse con la línea de la cámara: la cámara está a ~30 u)
      list.push({ e, d, block: d < this.camReach && corridor.some((c) => this.capsuleHitsBox(c, e.rec.bounds)) });
    }
    list.sort((a, b) => a.d - b.d);
    let n0 = 0, n1 = 0;
    const H = 1 + LOD.hyst, h = 1 - LOD.hyst;
    for (const { e, d, block } of list) {
      // umbrales con histéresis según el nivel actual
      const t0 = e.tier <= 0 ? LOD.d0 * H : LOD.d0 * h;
      const t1 = e.tier <= 1 ? LOD.d1 * H : LOD.d1 * h;
      const t2 = e.tier <= 2 ? LOD.d2 * H : LOD.d2 * h;
      let tier = d < t0 ? 0 : d < t1 ? 1 : d < t2 ? 2 : 3;
      if (keep.has(e.id)) tier = 0;
      if (block && tier > 1) tier = 1; // lo que puede tapar tiene que poder volverse translúcido
      if (tier === 0 && !keep.has(e.id) && ++n0 > LOD.max0) tier = 1;
      if (tier === 1 && ++n1 > LOD.max1) tier = block ? 1 : 2;
      if (tier !== e.tier) this.lodJobs.push({ e, tier, urgent: tier < e.tier && tier <= 1 });
    }
    // primero lo que se ve más de cerca
    this.lodJobs.sort((a, b) => (b.urgent - a.urgent) || (a.tier - b.tier));
  }

  /** Cápsulas cámara->zócalo en el marco de la máquina (varias si la estructura gira sola). */
  corridor(W) {
    const g = this.game, st = g.stage;
    st.camera.updateMatrixWorld();
    g.chain.group.updateMatrixWorld(true);
    const camG = g.chain.group.worldToLocal(st.camera.position.clone()); // en el grupo de la estructura
    const spinning = g.run && paramsAt(g.run.pieces, g.run.mode.curve).structureSpin > 0;
    const angles = spinning ? [0, 60, 120, 180, 240, 300] : [-this.game.chain.roll];
    const Wi = W.clone().invert();
    this.camReach = camG.length() + 4;
    const out = [];
    for (const a of angles) {
      // spinner gira alrededor de Z: en el marco del spinner la cámara está rotada al revés
      const c = camG.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), spinning ? a * D2R : (this.game.chain.roll * D2R));
      out.push({ a: new THREE.Vector3(0, 0, 0).applyMatrix4(Wi), b: c.applyMatrix4(Wi), r: 2.2 });
    }
    return out;
  }

  capsuleHitsBox(c, b) {
    const box = new THREE.Box3(new THREE.Vector3(...b.min).addScalar(-c.r), new THREE.Vector3(...b.max).addScalar(c.r));
    const dir = c.b.clone().sub(c.a);
    const len = dir.length();
    const ray = new THREE.Ray(c.a.clone().addScaledVector(dir, 1.2 / len), dir.normalize()); // sin contar el zócalo mismo
    const p = ray.intersectBox(box, _v);
    return !!p && p.distanceTo(c.a) < len;
  }

  /** Ejecuta cambios de nivel dentro del presupuesto (todos, si hace falta ya). */
  runLod(budgetMs = LOD_MS) {
    const t0 = performance.now();
    let n = 0;
    while (this.lodJobs.length && (n === 0 || performance.now() - t0 < budgetMs)) {
      const j = this.lodJobs.shift();
      this.setTier(j.e, j.tier);
      n++;
    }
    if (n) this.summary.commit();
    this.stats.lodMaxMs = Math.max(this.stats.lodMaxMs, performance.now() - t0);
  }

  flushLod() { this.runLod(1e9); }

  setTier(e, tier) {
    if (e.tier === tier) return;
    if (tier === 0) { this.ensure0(e); this.drop1(e); this.summary.remove(e.id); }
    else if (tier === 1) { this.ensure1(e); this.drop0(e); this.summary.remove(e.id); }
    else if (tier === 2) { this.ensure2(e); this.drop0(e); this.drop1(e); }
    else { this.drop0(e); this.drop1(e); this.summary.remove(e.id); }
    e.tier = tier;
    if (tier === 3) this.awake.delete(e); else this.awake.add(e);
  }

  /** L0: piezas completas (si ya están, nada). */
  ensure0(e) {
    if (e.l0) return;
    const meshes = e.pieces.map((p) => {
      const m = createPieceMesh({ ...p.spec, opts: { ...p.spec.opts } });
      m.matrix.copy(p.M); m.matrix.decompose(m.position, m.quaternion, m.scale);
      if (p.ring && m.userData.ring) { m.userData.ring.userData.base = p.ring.base; m.userData.ring.userData.dir = p.ring.dir; m.userData.ring.userData.rate = p.ring.rate ?? 1; m.userData.ring.rotation.z = p.ring.base; }
      if (p.aims) for (const [k, a] of Object.entries(p.aims)) { const nd = m.userData.nodes?.[k]; if (nd) { nd.rotation.z = a; nd.updateMatrix(); } }
      this.work.add(m);
      for (const port of Object.keys(p.arms)) this.addArm(m, p, port);
      return m;
    });
    e.l0 = { meshes };
    const mv = this.moversOf(meshes, !!e.anim);
    this.bindRings(e, mv);
    if (!e.anim) this.poseMovers(mv);
    this.stats.built0++;
  }

  /**
   * L1: el módulo simplificado. Las mismas siluetas de bajo polígono que L2 (placas, engranajes con
   * sus dientes, cuerpos redondos y brazos), con sus colores, fusionadas en UNA malla por módulo; las
   * coronas dentadas van aparte, en pivotes con la matriz de su pieza, y siguen girando.
   */
  ensure1(e) {
    if (e.l1) return;
    const parts = [], rings = [], occ = [];
    const S = new THREE.Matrix4(), T = new THREE.Matrix4();
    const bx = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
    const ang0 = e.anim ? e.anim.spin * D2R : 0;
    for (const p of e.pieces) {
      const k = p.spec.kind, main = FAM[p.spec.main] ?? 0xffffff, acc = FAM[p.spec.accent] ?? main, L = p.spec.len;
      const sil = silParts(p);
      if (sil) {
        // mecanismos de la fase 5: siluetas fijas fusionadas + lo que gira, aparte (manivela, hélice)
        const col = (r) => (r === 'main' ? main : r === 'acc' ? acc : FAM[r] ?? FAM[p.spec.opts?.[r]] ?? main);
        for (const [sh, Mp, r] of sil.fixed) { const W = p.M.clone().multiply(Mp); parts.push([sh, W, col(r)]); occ.push({ inv: W.clone().invert(), box: this.shapeBox(sh) }); }
        if (sil.spin.length) {
          const piv = new THREE.Object3D();
          p.M.decompose(piv.position, piv.quaternion, piv.scale);
          const ring = new THREE.Mesh(buildMerged(sil.spin.map(([sh, Mp, r]) => [sh, Mp, col(r)])), pieceMaterial());
          ring.userData.base = p.ring?.base ?? 0; ring.userData.dir = p.ring?.dir ?? 1; ring.userData.rate = p.ring?.rate ?? 1;
          ring.rotation.z = ring.userData.base + ring.userData.dir * ring.userData.rate * ang0;
          piv.add(ring);
          rings.push({ piv, ring });
          for (const [sh, Mp] of sil.spin) { const W = p.M.clone().multiply(Mp); occ.push({ inv: W.clone().invert(), box: this.shapeBox(sh).clone().applyMatrix4(new THREE.Matrix4()).expandByScalar(0.1) }); }
        }
        continue;
      }
      if (k === 'gearFrame') parts.push(['frame', p.M, main]);
      else if (k === 'gearWheel') {
        parts.push(['round', p.M.clone().multiply(S.makeScale(0.93, 0.93, L)), main]);
        // corona: silueta de engranaje en la banda de los dientes, girando como en L0
        const piv = new THREE.Object3D();
        p.M.decompose(piv.position, piv.quaternion, piv.scale);
        const ring = new THREE.Mesh(buildMerged([['wheel', T.makeTranslation(0, 0, RING_Z[0]).multiply(S.makeScale(1, 1, (RING_Z[1] - RING_Z[0]) / 0.8)).clone(), acc]]), pieceMaterial());
        ring.userData.base = p.ring?.base ?? 0; ring.userData.dir = p.ring?.dir ?? 1;
        ring.rotation.z = ring.userData.base + ring.userData.dir * ang0;
        piv.add(ring);
        rings.push({ piv, ring });
      } else {
        parts.push(['round', p.M.clone().multiply(S.makeScale(1, 1, L)), main]);
        for (const arm of Object.values(p.arms)) {
          const dl = new THREE.Vector3(...arm.wd).transformDirection(p.M.clone().invert());
          const R = new THREE.Matrix4().makeRotationZ(Math.atan2(dl.y, dl.x));
          parts.push(['arm', p.M.clone().multiply(R).multiply(T.makeTranslation(0, 0, L / 2)).multiply(S.makeScale(ARM_LEN, 1, 1)), main]);
        }
      }
      // cajas orientadas de cada pieza (para la oclusión): las de sus siluetas
      const b = k === 'gearFrame' ? bx(-3.5, 3.5, -1.1, 1.1, 0, 0.6) : k === 'gearWheel' ? bx(-1.35, 1.35, -1.35, 1.35, 0, L) : bx(-1.05, 1.05, -1.05, 1.05, 0, L);
      occ.push({ inv: p.M.clone().invert(), box: b });
      for (const arm of Object.values(p.arms)) {
        const dl = new THREE.Vector3(...arm.wd).transformDirection(p.M.clone().invert());
        const M = p.M.clone().multiply(new THREE.Matrix4().makeRotationZ(Math.atan2(dl.y, dl.x)));
        occ.push({ inv: M.invert(), box: bx(0, ARM_LEN + 0.05, -1, 1, L / 2 - 1, L / 2 + 1) });
      }
    }
    const merged = new THREE.Mesh(buildMerged(parts), pieceMaterial());
    merged.name = 'lod1';
    merged.userData.lod1Of = e;
    this.work.add(merged);
    for (const r of rings) { r.piv.userData.ghostKey = merged; this.work.add(r.piv); }
    e.l1 = { mesh: merged, pivots: rings.map((r) => r.piv), occ };
    this.bindRings(e, rings.map((r) => ({ obj: r.ring, base: r.ring.userData.base, dir: r.ring.userData.dir, rate: r.ring.userData.rate ?? 1 })));
    this.stats.built1++;
  }

  /** Caja (marco de la silueta) de una forma de summary.js. */
  shapeBox(sh) {
    const g = silhouetteShapes()[sh];
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox;
  }

  /** L2: siluetas instanciadas (sin animación). */
  ensure2(e) {
    if (this.summary.has(e.id)) return;
    const M = new THREE.Matrix4(), S = new THREE.Matrix4();
    for (const p of e.pieces) {
      const k = p.spec.kind, c = FAM[p.spec.main] ?? 0xffffff;
      const sil = silParts(p);
      if (sil) {
        const acc = FAM[p.spec.accent] ?? c;
        for (const [sh, Mp, r] of [...sil.fixed, ...sil.spin]) this.summary.add(sh, M.copy(p.M).multiply(Mp), r === 'main' ? c : r === 'acc' ? acc : FAM[r] ?? FAM[p.spec.opts?.[r]] ?? c, e.id);
        continue;
      }
      if (k === 'gearFrame') this.summary.add('frame', p.M, c, e.id);
      else if (k === 'gearWheel') this.summary.add('wheel', p.M, FAM[p.spec.accent] ?? c, e.id);
      else this.summary.add('round', M.copy(p.M).multiply(S.makeScale(1, 1, p.spec.len)), c, e.id);
      for (const a of Object.values(p.arms)) {
        // el brazo, en la dirección de su puerto, a media altura del buje
        const dl = new THREE.Vector3(...a.wd).transformDirection(new THREE.Matrix4().copy(p.M).invert());
        const R = new THREE.Matrix4().makeRotationZ(Math.atan2(dl.y, dl.x));
        this.summary.add('arm', M.copy(p.M).multiply(R).multiply(S.makeTranslation(0, 0, 1)).multiply(new THREE.Matrix4().makeScale(ARM_LEN, 1, 1)), c, e.id);
      }
    }
  }

  drop0(e) {
    if (!e.l0) return;
    for (const m of e.l0.meshes) { this.unghostTree(m); m.removeFromParent(); disposeTree(m); }
    e.l0 = null;
    if (!e.l1 && e.anim) { e.anim.rings = []; this.animated.delete(e); }
    this.stats.freed++;
  }

  drop1(e) {
    if (!e.l1) return;
    this.unghostTree(e.l1.mesh);
    e.l1.mesh.removeFromParent(); e.l1.mesh.geometry.dispose();
    for (const p of e.l1.pivots) { this.unghostTree(p); p.removeFromParent(); disposeTree(p); }
    e.l1 = null;
    if (!e.l0 && e.anim) { e.anim.rings = []; this.animated.delete(e); }
    this.stats.freed++;
  }

  bindRings(e, movers) {
    if (!e.anim) return; // el módulo actual: lo anima Machine hasta que termina
    e.anim.rings = movers;
    if (movers.length) this.animated.add(e); else this.animated.delete(e);
    this.poseMovers(movers, e.anim.spin);
  }

  /**
   * Partes que se mueven de un módulo en L0. Primero lo que gira (manivelas, hélices, ruedas),
   * después lo que depende de eso (pistón y biela siguen a la muñequilla de SU manivela) y los dedos.
   * Solo referencias a objetos de las mallas vivas: se sueltan con ellas (drop0).
   */
  moversOf(meshes, fx = false) {
    const spins = [], deps = [];
    const cranks = meshes.filter((m) => m.userData.spec?.kind === 'crank');
    for (const m of meshes) {
      const r = m.userData.ring;
      if (r) spins.push({ obj: r, base: r.userData.base ?? 0, dir: r.userData.dir ?? 1, rate: r.userData.rate ?? 1 });
      // (el ventilador ya no tiene 'aire' translúcido: titilaba al girar)
      // (el faro ya no tiene haz de luz: sus lentes giran y nada más)
      const nd = m.userData.nodes;
      if (!nd) continue;
      // cilindros (camisa + pistón + biela, en la bancada): cada uno sigue a la manivela más cercana
      for (const k of ['', '1', '2']) {
        const sl = nd['sleeve' + k], pi = nd['piston' + k], ro = nd['rod' + k];
        if (!sl || !pi || !cranks.length) continue;
        m.updateMatrix(); sl.updateMatrix();
        const SL = m.matrix.clone().multiply(sl.matrix), at = new THREE.Vector3().setFromMatrixPosition(SL);
        let best = null, bd = 1e9;
        for (const c of cranks) { const d = c.position.distanceTo(at); if (d < bd) { bd = d; best = c; } }
        best.updateMatrix();
        deps.push({ kind: 'piston', ring: best.userData.ring, A: SL.invert().multiply(best.matrix), piston: pi, rod: ro });
      }
      for (const k of ['prox', 'dist']) if (nd[k]?.userData.mv?.kind === 'curl') deps.push({ kind: 'curl', obj: nd[k], max: nd[k].userData.mv.max * D2R });
      // troqueles (bajan de golpe, aguantan y suben) y campanas o péndulos (vaivén)
      for (const o of Object.values(nd)) {
        const mv = o.userData.mv;
        if (mv?.kind === 'press') deps.push({ kind: 'press', obj: o, amp: mv.amp, phase: mv.phase || 0, z0: o.userData.rest.p.z });
        else if (mv?.kind === 'swing') deps.push({ kind: 'swing', obj: o, amp: mv.amp * D2R, phase: mv.phase || 0, x0: o.userData.rest.q.clone() });
      }
    }
    return [...spins, ...deps];
  }

  /** Aplica la pose de las partes móviles para el ángulo de módulo `ang` (grados; null = como están). */
  poseMovers(list, ang = null) {
    const a = ang == null ? null : ang * D2R;
    for (const r of list) {
      if (!r.kind) { if (a != null) r.obj.rotation.z = r.base + r.dir * (r.rate ?? 1) * a; }
      else if (r.kind === 'swing') { r.obj.quaternion.copy(r.x0); r.obj.rotateX(a == null ? 0 : r.amp * Math.sin(a + r.phase * Math.PI * 2)); }
      else if (r.kind === 'press') r.obj.position.z = r.z0 - r.amp * (a == null ? 0 : pressCurve(a / (Math.PI * 2) + r.phase));
      else if (r.kind === 'piston') this.posePiston(r);
      else if (r.kind === 'curl') r.obj.rotation.y = -r.max * (a == null ? 0 : 0.5 - 0.5 * Math.cos(a));
      else if (r.kind === 'air' && a != null) r.obj.rotation.z = a * 0.45;
    }
  }

  /**
   * Aire del ventilador (solo con detalle completo y en marcha): tres estelas muy tenues delante de
   * la rejilla, que giran más lento que las palas. Geometría propia (se libera con la pieza) y un
   * material compartido; nada de partículas.
   */
  airOf(rotor) {
    if (rotor.userData.air) return rotor.userData.air;
    AIR_MAT ||= new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
    const geos = [];
    for (let i = 0; i < 3; i++) geos.push(new THREE.RingGeometry(1.25 + (i % 2) * 0.22, 1.36 + (i % 2) * 0.22, 20, 1, (i / 3) * Math.PI * 2, Math.PI * 0.42));
    const flat = geos.map((g) => { const ng = g.toNonIndexed(); g.dispose(); return ng; });
    let n = 0; for (const g of flat) n += g.attributes.position.array.length;
    const pos = new Float32Array(n); let o = 0;
    for (const g of flat) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const air = new THREE.Mesh(geo, AIR_MAT);
    air.name = 'air';
    air.userData.fx = true;
    air.position.z = PIECE_LEN.rotorL + PIECE_LEN.guardL + 0.12;
    air.renderOrder = 2;
    rotor.add(air);
    rotor.userData.air = air;
    return air;
  }

  /** Pistón y biela según dónde está la muñequilla (cálculo de biela-manivela en el plano de la camisa). */
  posePiston(r) {
    const P = PISTON_DIM;
    const ph = r.ring.rotation.z;
    _v.set(Math.cos(ph) * P.crankR, Math.sin(ph) * P.crankR, 0).applyMatrix4(r.A);
    const py = _v.y, px = _v.x;
    const t = px - Math.sqrt(Math.max(0, P.rodL * P.rodL - py * py));
    r.piston.position.x = t;
    r.rod.position.x = t;
    r.rod.rotation.z = Math.atan2(py, px - t);
  }

  // ------------------------------------------------------------------ transparencia (oclusión)
  /**
   * Lo que tapa la línea cámara-zócalo o cámara-pieza se vuelve translúcido (con retención).
   * Prueba barata y conservadora: dos "tubos" (cámara->boca del zócalo, radio 1,25; cámara->pieza,
   * radio 1,6) contra cajas orientadas de cada pieza (en su propio marco). Si un rayo exacto tocara
   * la pieza, el tubo toca su caja.
   */
  updateGhosts(dt) {
    const st = this.game.stage;
    const cam = st.camera;
    cam.updateMatrixWorld();
    const grp = this.game.chain.group;
    grp.updateMatrixWorld(true);
    this.work.updateMatrixWorld(true);
    const toWork = new THREE.Matrix4().copy(this.work.matrixWorld).invert();
    const camW = cam.position.clone().applyMatrix4(toWork);
    const tubes = [[0, 1.25], [3.3, 1.6]].map(([z, r]) => ({ b: grp.localToWorld(new THREE.Vector3(0, 0, z)).applyMatrix4(toWork), r }));
    const owner = this.socket?.owner;
    const hit = new Set();
    const test = (key, parts) => { for (const pt of parts) if (this.tubeHits(camW, tubes, pt)) { hit.add(key); return; } };
    for (const e of this.awake) {
      if (e.l0) for (const m of e.l0.meshes) if (m !== owner) test(m, this.occOfMesh(m));
      if (e.l1) test(e.l1.mesh, e.l1.occ);
    }
    test(this.core.ped, this.occOfMesh(this.core.ped));
    if (this.core.mesh !== owner) test(this.core.mesh, this.occOfMesh(this.core.mesh));
    const now = this.time || 0;
    const g = this.game;
    this.ghostHold = g.run && paramsAt(g.run.pieces, g.run.mode.curve).structureSpin > 0 ? GHOST_HOLD_SPIN : GHOST_HOLD;
    // no se prende y apaga de golpe: cada objeto va hacia vidrio o hacia sólido de a poco (fadeGhosts)
    for (const o of hit) {
      const gh = this.ghosts.get(o);
      if (gh) { gh.t = now; gh.want = 1; } else { this.ghosts.set(o, { t: now, k: 0, want: 1, op: 1 }); this.stats.ghostOn++; }
    }
    for (const [o, gh] of this.ghosts) if (!hit.has(o) && now - gh.t > this.ghostHold) gh.want = 0;
    void dt;
  }

  /**
   * Fundido de lo que tapa: k va de 0 (sólido) a 1 (vidrio) en ~0,25 s y vuelve en ~0,4 s. La opacidad
   * va en escalones de 0,05 (materiales cacheados por opacidad): nada parpadea entre sólido y vidrio.
   */
  fadeGhosts(dt) {
    for (const [o, gh] of this.ghosts) {
      gh.k = Math.max(0, Math.min(1, gh.k + (gh.want ? dt / 0.25 : -dt / 0.4)));
      const op = gh.k <= 0 ? 1 : Math.round((1 - gh.k * (1 - GHOST_OPACITY)) * 20) / 20;
      if (op !== gh.op) { gh.op = op; for (const x of this.ghostObjs(o)) this.ghostTree(x, op < 1, op); }
      if (gh.k <= 0 && !gh.want) this.ghosts.delete(o);
    }
  }

  /** Objetos que se vuelven translúcidos juntos (un módulo L1 = su malla y sus ruedas). */
  ghostObjs(o) {
    const e = o.userData.lod1Of;
    return e && e.l1 ? [e.l1.mesh, ...e.l1.pivots] : [o];
  }

  /** ¿Algún tubo cámara->objetivo toca la caja (en el marco de la pieza: inv)? */
  tubeHits(camW, tubes, pt) {
    const a = camW.clone().applyMatrix4(pt.inv);
    for (const t of tubes) {
      const b = t.b.clone().applyMatrix4(pt.inv);
      const box = pt.box.clone().expandByScalar(t.r);
      const d = b.clone().sub(a);
      const len = d.length();
      const ray = new THREE.Ray(a, d.multiplyScalar(1 / len));
      const p = ray.intersectBox(box, _v);
      if (p && p.distanceTo(a) < len - 0.6) return true; // lo pegado al zócalo no cuenta
    }
    return false;
  }

  /**
   * Cajas orientadas de una pieza L0 (con brazos y nodos), en el marco de la máquina. Se guardan.
   * Lo que se mueve (pistón, biela, dedos) agranda su caja con lo que puede barrer.
   */
  occOfMesh(m) {
    const nArms = m.children.filter((c) => c.name !== 'ghostDepth').length;
    if (m.userData.occ && m.userData.occN === nArms) return m.userData.occ;
    m.updateMatrix();
    const parts = [];
    const add = (geo, M, grow = 0) => { if (!geo.boundingBox) geo.computeBoundingBox(); parts.push({ inv: M.clone().invert(), box: grow ? geo.boundingBox.clone().expandByScalar(grow) : geo.boundingBox.clone() }); };
    add(m.geometry, m.matrix);
    const walk = (o, M, grow) => {
      for (const ch of o.children) {
        if (ch.userData.fx || ch.name === 'ghostDepth') continue; // el aire del ventilador no tapa nada
        ch.updateMatrix();
        const W = M.clone().multiply(ch.matrix);
        // nodo con su volumen de barrido declarado (camisa con pistón y biela, dedo): una caja exacta
        if (ch.userData.occ) { const o = ch.userData.occ; parts.push({ inv: W.clone().invert(), box: new THREE.Box3(new THREE.Vector3(o[0], o[1], o[2]), new THREE.Vector3(o[3], o[4], o[5])) }); continue; }
        const g2 = Math.max(grow, SWEEP[ch.userData.mv?.kind] || 0);
        if (ch.isMesh) add(ch.geometry, W, g2);
        walk(ch, W, g2);
      }
    };
    walk(m, m.matrix, 0);
    m.userData.occ = parts; m.userData.occN = nArms;
    return parts;
  }

  /** Material translúcido (on) o el original (off), para una pieza y sus hijas. */
  ghostTree(root, on, op = GHOST_OPACITY) {
    const list = [];
    root.traverse((m) => { if (m.isMesh && m.name !== 'ghostDepth' && !m.userData.fx) list.push(m); }); // aire y haz: nunca se vuelven vidrio
    for (const m of list) {
      if (on && m.userData.ghostBase) m.material = ghostMaterial(m.userData.ghostBase, op); // ya es vidrio: solo cambia cuánto
      else setGhostMesh(m, on, op);
    }
  }

  unghostTree(root) {
    if (this.ghosts.has(root)) { for (const x of this.ghostObjs(root)) this.ghostTree(x, false); this.ghosts.delete(root); }
  }

  clearGhosts() {
    for (const o of this.ghosts.keys()) for (const x of this.ghostObjs(o)) this.ghostTree(x, false);
    this.ghosts.clear();
  }

  refreshGhosts() { if (this.on && this.ready) this.updateGhosts(0); }

  // ------------------------------------------------------------------ cuadro a cuadro
  update(dt, incoming) {
    if (!this.on) return;
    this.time = (this.time || 0) + dt;
    if (this.planner) {
      const t0 = performance.now();
      const r = this.state.plan(this.planner, PLAN_MS);
      this.stats.planMaxMs = Math.max(this.stats.planMaxMs, performance.now() - t0);
      if (r) { this.queue.push(r); this.planner = null; if (this.queue.length < 2) this.planNext(); }
    }
    if (this.lodJobs.length) this.runLod();
    this.spinner.rotation.z = -this.game.chain.roll * D2R;
    if (this.admire > 0) {
      this.admire -= dt;
      if (this.admire <= 0) this.present();
    }
    if (this.tw) {
      const w = this.tw;
      w.t += dt;
      const k = easeSoft(w.t / w.dur);
      this.work.position.lerpVectors(w.p0, w.p1, k);
      this.work.quaternion.slerpQuaternions(w.q0, w.q1, k);
      if (w.t >= w.dur) { this.tw = null; this.onArrive(); }
    } else if (this.settle > 0) this.settle -= dt;
    this.aimArm(incoming);
    this.growArms(dt);
    this.machine.update(dt); // ruedas del módulo en construcción
    // ruedas de los módulos terminados con detalle (L0/L1): acotado por los topes de nivel
    for (const e of this.animated) {
      const a = e.anim;
      if (!a || !a.rings.length) continue;
      a.speed += (e.spinSpeed - a.speed) * Math.min(1, dt * 3.2);
      a.spin += a.speed * dt;
      if (a.spin > 1e6) a.spin -= 360 * 2000; // sin perder precisión en partidas largas
      this.poseMovers(a.rings, a.spin);
    }
    // solo jugando: al perder (vista final) o fuera de la partida, todo vuelve a ser sólido
    const playing = this.game.state === 'playing' && !this.final;
    if (playing && this.ready && !this.tw && this.admire <= 0) {
      this._ghostT = (this._ghostT || 0) - dt;
      if (this._ghostT <= 0) { this._ghostT = 0.1; this.updateGhosts(dt); }
    } else if (!playing && this.ghosts.size) this.clearGhosts();
    this.fadeGhosts(dt);
    this.updateFog();
  }

  /** Brazos de Cruce recién encastrados: salen del bloque con un rebote corto. */
  growArms(dt) {
    if (!this.grows.length) return;
    for (const w of this.grows) {
      w.t += dt;
      const k = Math.min(1, w.t / ARM_GROW);
      w.arm.scale.x = k >= 1 ? 1 : Math.max(0.02, easeOutBack(k));
      w.arm.updateMatrix();
      if (k >= 1) delete w.hub.userData.occ; // la caja de oclusión se arma con el brazo entero
    }
    this.grows = this.grows.filter((w) => w.t < ARM_GROW);
  }

  /** Niebla a la medida de la máquina: lo que está a la vista nunca se pierde en ella. */
  updateFog() {
    const fog = this.game.scene.fog;
    const st = this.game.stage;
    if (!fog || this.final) return;
    const dist = st.camera.position.distanceTo(this.game.chain.group.getWorldPosition(_v));
    fog.near = dist + LOD.d2 * 0.55;
    fog.far = dist + LOD.d2 * 1.6;
    st.camera.far = Math.max(st.camera.far, fog.far + 20);
  }

  // ------------------------------------------------------------------ vista final
  /**
   * Toda la máquina (lo cercano con su detalle, el resto como siluetas), parada derecha y centrada,
   * con una cámara que la rodea despacio. Nada se reconstruye en detalle.
   */
  finalView(t) {
    const st = this.game.stage;
    if (!this.final) {
      this.clearGhosts();
      this.tw = null;
      this.lodJobs = [];
      for (const e of this.entries.values()) if (e.tier >= 2) { this.ensure2(e); e.tier = 2; }
      this.summary.commit();
      const B = this.state.bbox;
      const c = new THREE.Vector3(...B.min).add(new THREE.Vector3(...B.max)).multiplyScalar(0.5);
      const size = new THREE.Vector3(...B.max).sub(new THREE.Vector3(...B.min));
      this.spinner.updateMatrixWorld(true);
      const parentQ = this.spinner.getWorldQuaternion(new THREE.Quaternion()).multiply(this.work.quaternion.clone().invert());
      const q1 = parentQ.clone().invert();
      const p1 = c.clone().applyQuaternion(q1).multiplyScalar(-1);
      this.final = { p0: this.work.position.clone(), q0: this.work.quaternion.clone(), p1, q1, R: Math.max(6, size.length() / 2), t0: t };
    }
    const f = this.final;
    const k = easeSoft((t - f.t0) / 1.2);
    this.work.position.lerpVectors(f.p0, f.p1, k);
    this.work.quaternion.slerpQuaternions(f.q0, f.q1, k);
    this.spinner.updateMatrixWorld(true);
    const look = this.spinner.localToWorld(new THREE.Vector3(0, 0, 0));
    const dist = this.game._fitDist ? this.game._fitDist(f.R) : f.R * 2.6;
    const a = 0.7 + (t - f.t0) * 0.12;
    const pos = look.clone().add(new THREE.Vector3(Math.sin(a) * Math.cos(0.32), Math.sin(0.32), Math.cos(a) * Math.cos(0.32)).multiplyScalar(dist));
    st.cine = { pos, look: look.clone().add(new THREE.Vector3(0, -f.R * 0.18, 0)), rate: 1.6, fov: 36 };
    st.camera.far = Math.max(80, dist + f.R * 2 + 20);
    const fog = this.game.scene.fog;
    if (fog) { fog.near = dist + f.R; fog.far = dist + f.R * 4 + 40; }
    if (st.camMode !== 'cine') st.setCamMode('cine');
  }

  /**
   * REVIVIR: sale de la vista final y vuelve al zócalo donde se perdió, al instante y con el detalle
   * de siempre. Sin esto la máquina quedaba parada y centrada como en la vista final (con la niebla
   * congelada) y la cámara de juego apuntaba a cualquier lado.
   */
  resume() {
    if (!this.on || !this.final) return;
    this.final = null;
    this.admire = 0;
    this.present(true);
  }

  debug() {
    const tiers = [0, 0, 0, 0];
    let animParts = 0;
    for (const e of this.entries.values()) { tiers[e.tier]++; if (e.anim) animParts += e.anim.rings.length; }
    animParts += this.machine.modules.reduce((n, m) => n + (m.rings ? m.rings.length : 0), 0);
    return {
      modules: this.state.modules.length - 1, queue: this.queue.length, tiers, lodJobs: this.lodJobs.length,
      animatedParts: animParts, silhouettes: this.summary.count, ghosts: this.ghosts.size, ready: this.ready,
      stats: this.stats, sizes: this.state.sizes(),
    };
  }
}
