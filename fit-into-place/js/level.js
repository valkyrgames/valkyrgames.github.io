// MODO NIVELES: una máquina completa armada por SUBENSAMBLAJES.
//
// Cómo encaja con el encastre de siempre:
//   La cámara de encastre aprobada no se mueve. Lo que se mueve es la "mesa de trabajo" (work):
//   antes de cada pieza, el conjunto gira y se acomoda para que el zócalo activo quede en el
//   origen mirando hacia donde llegan las piezas, con el resto del conjunto del lado contrario a
//   la cámara (nunca tapa la pieza que llega). Así un zócalo lateral, uno de abajo o uno radial
//   del núcleo de la hélice se juegan igual: girar -> alinear -> encastrar.
//
// Uniones: un conjunto terminado se convierte en una PIEZA GRANDE cuyo enchufe es su punto de
// montaje (mount). Llega volando como cualquier pieza y el jugador lo encastra.
//
// Pose: al asentar, la pieza vuelve exactamente a su pose de diseño (ver parts.js: el período del
// enchufe es múltiplo de la simetría visual de la pieza, así que no se nota).

import * as THREE from 'three';
import { setGhostMesh } from './ghost.js';
import { LiveBuild } from './live.js';
import { CONFIG } from './config.js';
import { clearanceFor } from './connectors.js';
import { paramsAt } from './difficulty.js';
import { buildSocketRimGeometry } from './pieces.js';
import { CONNECTOR } from './connectors.js';
import { plugGeometry, COL } from './parts.js';
import { Museum } from './museum.js';
import { noteLevelComplete } from './platform/monetization.js';

// Piezas grandes en vuelo: se ven translúcidas y solo el enchufe queda sólido, así nunca tapan
// el zócalo donde van. Al asentar (CLACK) vuelven a ser opacas.
const GHOST_R = 1.75;
// Máquina viva (js/live.js): en todos los niveles. ?vivo=0 la apaga (para comparar).
const LIVE_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('vivo') : null;
const liveFor = () => LIVE_Q !== '0';
const OCC_OPACITY = 0.16; // lo que tapa el zócalo activo (vidrio de una sola capa: ver ghost.js)
let plugMat = null;

const D2R = Math.PI / 180;
const PROGRESS_KEY = 'snappart.levels.v1';

// Curva del nivel por número de encastre (0..N): arranca amable y se afila de a poco.
export const LEVEL_CURVE = {
  approach: [[0, 2.9], [9, 2.65], [21, 2.4], [30, 2.25], [43, 2.15]],
  perfectTol: [[0, 13], [9, 12], [21, 11], [38, 10]],
  goodExtra: [[0, 7], [43, 6]],
  offsetMin: [[0, 16], [10, 20], [30, 24]],
  offsetMax: [[0, 34], [9, 50], [21, 64], [38, 72]],
  structureSpin: [[0, 0]],
  unlocks: {},
  bodies: {},
};

/** Punto de guardado: la partida sigue desde el próximo conjunto aunque se cierre el juego. */
export function saveCheckpoint(id, cp) {
  const all = loadProgress();
  all[id] = { ...(all[id] || {}), checkpoint: cp };
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(all)); } catch (_) { /* sin storage */ }
}

export function loadProgress() {
  try { return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {}; } catch (_) { return {}; }
}
export function saveLevelResult(id, result) {
  const all = loadProgress();
  const prev = all[id] || {};
  // los niveles no tienen estrellas: se guarda que la máquina está armada y las mejores marcas
  // (los campos viejos `stars`/`goalsMet`/`bestScore`/`bestCombo` de partidas anteriores quedan sin uso:
  // los niveles ya no tienen puntos ni combos)
  all[id] = {
    ...prev,
    completed: true,
    bestPerfects: Math.max(prev.bestPerfects || 0, result.perfects),
    plays: (prev.plays || 0) + 1,
    checkpoint: null,
    last: result,
  };
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(all)); } catch (_) { /* sin storage */ }
  return all[id];
}

/** Encastres totales de un nivel (los subconjuntos anidados cuentan sus piezas + la unión). */
export function levelTotal(def) {
  const count = (steps) => steps.reduce((a, st) => a + 1 + (st.sub ? count(st.sub.steps) : 0), 0);
  return def.assemblies.reduce((a, x) => a + count(x.steps), 0);
}

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
// arranque y frenado más suaves (smootherstep) para el giro de la mesa entre encastres
const easeSoft = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (k * (k * 6 - 15) + 10));
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * ¿La pieza se ve igual girándola sobre su eje (+Z del marco de pieza)? Mide el contorno visto de
 * frente (la función soporte: hasta dónde llega la pieza en cada dirección). Redonda: 1 (cualquier
 * giro); si se repite cada 60, 90 o 120 grados (tuerca, cuadrado, tres brazos): ese paso; si no, 0.
 */
export function roundStep(mesh) {
  if (mesh.userData._roundStep != null) return mesh.userData._roundStep;
  const pts = [];
  mesh.updateWorldMatrix(true, true);
  const inv = mesh.matrixWorld.clone().invert();
  const M = new THREE.Matrix4(), v = new THREE.Vector3();
  mesh.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.tool || o.name === 'ghostDepth' || o.name === 'ghostPlug') return;
    M.copy(inv).multiply(o.matrixWorld);
    const P = o.geometry.attributes.position;
    const stp = Math.max(1, Math.floor(P.count / 4000));
    for (let i = 0; i < P.count; i += stp) { v.fromBufferAttribute(P, i).applyMatrix4(M); pts.push(v.x, v.y); }
  });
  let res = 0;
  if (pts.length) {
    const N = 120, h = new Float32Array(N); // cada 3°
    for (let k = 0; k < N; k++) {
      const c = Math.cos((k * 3 * Math.PI) / 180), s = Math.sin((k * 3 * Math.PI) / 180);
      let m = -Infinity;
      for (let i = 0; i < pts.length; i += 2) m = Math.max(m, pts[i] * c + pts[i + 1] * s);
      h[k] = m;
    }
    const hmax = Math.max(...h), hmin = Math.min(...h);
    if (hmax > 0.02 && hmin / hmax >= 0.97) res = 1;
    else if (hmin > 0) {
      for (const P of [60, 90, 120]) {
        const d = P / 3;
        let worst = 0;
        for (let k = 0; k < N; k++) worst = Math.max(worst, Math.abs(h[k] - h[(k + d) % N]));
        if (worst / hmax < 0.02) { res = P; break; }
      }
    }
  }
  mesh.userData._roundStep = res;
  return res;
}

/**
 * Cada cuántos grados la pieza se ve IGUAL de verdad (forma y color, no solo el contorno): una
 * ranura de tornillo, una muesca o una rueda dentada cuentan. Se muestrea la superficie de la pieza
 * y se prueba girarla sobre su eje de encastre. candidates: pasos a probar, de menor a mayor; 1 =
 * cualquier giro. Devuelve el primero que la deja igual, o 360. Así nunca entra en una posición que
 * después, al asentarse, salte a otra que se ve distinta.
 */
const _visCache = new Map();
export function visualStep(mesh, candidates, cacheKey) {
  if (cacheKey && _visCache.has(cacheKey)) return _visCache.get(cacheKey);
  const PM = mesh.userData.part?.plugs?.main?.matrix;
  mesh.updateWorldMatrix(true, true);
  const T = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  if (PM) T.premultiply(PM.clone().invert());
  const M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tris = []; let total = 0;
  mesh.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position || o.userData.tool || o.name === 'ghostDepth' || o.name === 'ghostPlug') return;
    for (let p = o; p && p !== mesh; p = p.parent) if (p.userData.tool) return;
    M.copy(T).multiply(o.matrixWorld);
    const G = o.geometry, P = G.attributes.position, Co = G.attributes.color, I = G.index;
    const n = (I ? I.count : P.count) / 3, at = (k) => (I ? I.getX(k) : k);
    for (let f = 0; f < n; f++) {
      const ia = at(3 * f), ib = at(3 * f + 1), ic = at(3 * f + 2);
      A.fromBufferAttribute(P, ia).applyMatrix4(M); B.fromBufferAttribute(P, ib).applyMatrix4(M); C.fromBufferAttribute(P, ic).applyMatrix4(M);
      const area = e1.subVectors(B, A).cross(e2.subVectors(C, A)).length() / 2;
      if (area < 1e-7) continue;
      const col = Co ? Math.round(Co.getX(ia) * 4) * 25 + Math.round(Co.getY(ia) * 4) * 5 + Math.round(Co.getZ(ia) * 4) : 0;
      tris.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, area, col);
      total += area;
    }
  });
  let res = 360;
  if (total > 0) {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const q = Math.max(0.02, Math.sqrt(total / 50000)); // celda: ~50 mil muestras como mucho
    const per = 1 / (q * q);
    const pts = [];
    for (let i = 0; i < tris.length; i += 11) {
      let ns = tris[i + 9] * per;
      while (ns > 0) {
        if (ns < 1 && rnd() > ns) break;
        ns--;
        let u = rnd(), w = rnd(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
        pts.push(tris[i] + (tris[i + 3] - tris[i]) * u + (tris[i + 6] - tris[i]) * w,
          tris[i + 1] + (tris[i + 4] - tris[i + 1]) * u + (tris[i + 7] - tris[i + 1]) * w,
          tris[i + 2] + (tris[i + 5] - tris[i + 2]) * u + (tris[i + 8] - tris[i + 2]) * w, tris[i + 10]);
      }
    }
    const key = (x, y, z, c) => (Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q) + ',' + c);
    const set = new Set();
    for (let i = 0; i < pts.length; i += 4) set.add(key(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]));
    const near = (x, y, z, c) => {
      const X = Math.round(x / q), Y = Math.round(y / q), Z = Math.round(z / q);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) if (set.has((X + a) + ',' + (Y + b) + ',' + (Z + d) + ',' + c)) return true;
      return false;
    };
    const nq = Math.min(3000, pts.length / 4), stride = Math.max(1, Math.floor(pts.length / 4 / nq));
    const same = (deg) => {
      const r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      const tot = Math.ceil(pts.length / 4 / stride), lim = tot * 0.015;
      let miss = 0;
      for (let i = 0; i < pts.length; i += 4 * stride) { const x = pts[i], y = pts[i + 1]; if (!near(x * c - y * s, x * s + y * c, pts[i + 2], pts[i + 3]) && ++miss > lim) return false; }
      return true;
    };
    for (const st of candidates) {
      if (st >= 360) break;
      if (st <= 1 ? same(37) && same(101) : same(st)) { res = st; break; }
    }
  }
  if (cacheKey) _visCache.set(cacheKey, res);
  return res;
}

export class Level {
  constructor(game, def, { play = false } = {}) {
    this.game = game;
    this.def = def;
    // vista propia del nivel (def.view): por dónde llegan las piezas y desde dónde mira la cámara.
    // Ej.: un mueble que se arma boca abajo en el banco, con las piezas bajando de arriba.
    // Solo al jugarlo (play): las vitrinas del menú arman niveles sin tocar la cámara del juego.
    if (def.view && play) {
      const st = game.stage;
      this._view0 = { axis: st.axis.clone(), cam: st.baseCamPos.clone(), look: st.lookAt.clone() };
      if (def.view.axis) st.setAxis(new THREE.Vector3(...def.view.axis));
      if (def.view.cam) st.baseCamPos.set(...def.view.cam);
      if (def.view.look) st.lookAt.set(...def.view.look);
    }
    this.live = liveFor(def.id) ? new LiveBuild(this) : null;
    this.asm = {};
    this.ai = -1;
    this.si = 0;
    this.subDef = null;
    this.subStack = [];
    this.crank = 0;
    this.flows = [];
    this.phase = 'idle';
    this.placed = 0;
    this.total = levelTotal(def);
    this.work = new THREE.Group();
    this.work.name = 'mesa';
    this.tw = null;
    this.t = 0;
    this.motor = 0;
    this.motorTarget = 0;
    this.motorRate = 1;
    this.spinBase = new Map();
    this.timeline = null;
    this.awayDeg = this._awayAngle();
    this.lugs = null;
    this.air = null;
  }

  // ------------------------------------------------------------ ciclo
  /**
   * cp: punto de guardado ({ placed, next, ... }) o un número de conjuntos ya terminados.
   * El guardado es por encastre: se rearma al instante hasta el encastre `placed`, incluso a mitad
   * de un conjunto o de un subconjunto anidado (el orden de armado es fijo, así que alcanza el número).
   */
  start(cp = 0) {
    this.game.stage.blendSlow = true;
    this.game.chain.group.add(this.work);
    if (typeof cp === 'number') {
      if (cp > 0) this.fastForward(cp);
      this.beginAssembly(cp);
      return;
    }
    const r = this.fastForwardTo(cp.placed || 0);
    if (r.partial) this.resumeAssembly();
    else if (r.next < this.def.assemblies.length) this.beginAssembly(r.next);
    else this.beginAssembly(0);
  }

  /** Rearma al instante los primeros `target` encastres. partial = quedó a mitad de un conjunto. */
  fastForwardTo(target) {
    const A = this.def.assemblies;
    for (let i = 0; i < A.length; i++) {
      const a = A[i];
      this.ai = i; this.si = 0; this.subDef = null; this.subStack = [];
      let rec;
      if (a.target) { rec = this.asm[a.target]; rec.stage = a.id; }
      else {
        const root = a.root();
        root.userData.stepId = `${a.id}.root`;
        rec = { def: a, root, parts: { root }, done: false };
        this.asm[a.id] = rec;
      }
      const root = rec.root;
      root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
      this.work.add(root);
      for (;;) {
        const step = this.step;
        if (!step) {
          if (!this.subDef) break;
          this.exitSub(true);
          continue;
        }
        if (this.placed >= target) {
          this.nextMesh = null;
          if (this.def.animate) this.def.animate(this, this.crank);
          return { partial: true };
        }
        if (step.sub && !this.asm[step.sub.id]) { this.enterSub(step, true); continue; }
        if (step.crank != null && this.def.animate) { this.crank = step.crank; this.def.animate(this, this.crank); }
        const L = this.makeIncoming();
        this.setGhost(L.mesh, false);
        this._attach(L.mesh);
        Level.settle(L.mesh);
        this.placed++;
        this.si++;
      }
      if (!a.target) rec.done = true;
      this.animateRest();
      root.removeFromParent();
      root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
      this.nextMesh = null;
      if (this.placed >= target) return { partial: false, next: i + 1 };
    }
    return { partial: false, next: A.length };
  }

  /**
   * Deja una pieza como queda después de su herramienta: tornillos al ras, estaño puesto y lo que la
   * pieza haya pedido (p. ej. un cable ya tendido). Lo usan el rearmado instantáneo (partida guardada,
   * la máquina armada del menú, el ensamblaje final que sigue de una partida): sin esto, las piezas
   * de una máquina viva quedaban "como de la caja" (tornillos flojos, sin estaño).
   */
  static settle(mesh) {
    for (const sc of mesh.userData.screws || []) {
      sc.g.position.copy(sc.base);
      sc.g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), sc.dir);
    }
    const S = mesh.userData._solder;
    if (S) { S.blobs.forEach((b) => b.scale.set(1, 1, 1)); S.tinM.emissiveIntensity = 0; }
    for (const f of mesh.userData.settle || []) f(mesh);
  }

  /** Sigue un conjunto rearmado a mitad (partida guardada por encastre). */
  resumeAssembly() {
    const top = this.def.assemblies[this.ai];
    this.game.stage.zoomTarget = top.zoom || 1;
    this.game.ui.banner(`${top.tag || String.fromCharCode(65 + this.ai)} · ${top.name}`, 'seguís donde lo dejaste');
    this.present(true);
  }

  /** Arma la máquina entera al instante (para explorarla sin rearmarla). */
  buildAll() {
    this.game.chain.group.add(this.work);
    this.fastForwardTo(this.total);
    const A = this.def.assemblies;
    const last = A[A.length - 1];
    this.ai = A.length - 1; this.si = last.steps.length; this.subDef = null; this.subStack = [];
    const rec = this.rec;
    rec.root.position.set(0, 0, 0); rec.root.quaternion.identity(); rec.root.scale.setScalar(1);
    this.work.add(rec.root);
    this.animateRest();
  }

  /** Guardado automático después de cada encastre confirmado. */
  saveStep() {
    const st = this.game.run;
    if (!st) return;
    const asmDone = !this.subDef && this.si >= this.assembly.steps.length;
    if (asmDone && this.ai === this.def.assemblies.length - 1) return; // terminado: lo guarda saveLevelResult
    saveCheckpoint(this.def.id, {
      next: asmDone ? this.ai + 1 : this.ai, placed: this.placed, mid: !asmDone, v: 2,
      run: { score: st.score, pieces: st.pieces, perfects: st.perfects, goods: st.goods, misses: st.misses, combo: st.combo, bestCombo: st.bestCombo },
    });
  }

  /** Rearma al instante (sin animación) los conjuntos ya terminados de una partida guardada. */
  fastForward(n) {
    for (let i = 0; i < n; i++) {
      const a = this.def.assemblies[i];
      this.ai = i; this.si = 0; this.subDef = null; this.subStack = [];
      let rec;
      if (a.target) rec = this.asm[a.target];
      else {
        const root = a.root();
        root.userData.stepId = `${a.id}.root`;
        rec = { def: a, root, parts: { root }, done: true };
        this.asm[a.id] = rec;
      }
      const root = rec.root;
      root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
      this.work.add(root);
      for (;;) {
        const step = this.step;
        if (!step) {
          if (!this.subDef) break;
          this.exitSub(true);
          continue;
        }
        if (step.sub && !this.asm[step.sub.id]) { this.enterSub(step, true); continue; }
        if (step.crank != null && this.def.animate) { this.crank = step.crank; this.def.animate(this, this.crank); }
        const L = this.makeIncoming();
        this.setGhost(L.mesh, false);
        this._attach(L.mesh);
        Level.settle(L.mesh);
        this.placed++;
        this.si++;
      }
      this.animateRest();
      root.removeFromParent();
      root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    }
    this.nextMesh = null;
  }

  // ------------------------------------------------------------ subconjuntos anidados
  /** Abre una mesa secundaria: el conjunto actual se guarda y se arma el subconjunto. */
  enterSub(step, instant = false) {
    const sub = step.sub;
    this.subStack.push({ si: this.si, subDef: this.subDef });
    const parentRoot = this.rec.root;
    // el conjunto padre se hace a un lado (se achica) mientras aparece la mesa del subconjunto
    if (!instant) this._aside(parentRoot);
    parentRoot.removeFromParent();
    this.subDef = sub;
    this.si = 0;
    const root = sub.root();
    root.userData.stepId = `${sub.id}.root`;
    this.asm[sub.id] = { def: sub, root, parts: { root }, done: false, parentRoot };
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    this.work.add(root);
    if (!instant) {
      this.pop = { obj: root, t: 0, dur: 0.55 };
      const seen = this._subSeen || (this._subSeen = new Set());
      if (!seen.has(sub.kind || sub.id)) this.game.ui.banner(sub.name, `${sub.steps.length + 1} encastres`);
      this.present(true);
    }
  }

  /** Subconjunto terminado: vuelve el conjunto padre y el subconjunto pasa a ser la pieza que llega. */
  exitSub(instant = false) {
    const rec = this.rec;
    rec.done = true;
    if (instant) (this._subSeen || (this._subSeen = new Set())).add(rec.def.kind || rec.def.id);
    // el subconjunto terminado se hace a un lado: vuelve enseguida como la pieza que llega
    if (!instant) this._aside(rec.root);
    rec.root.removeFromParent();
    rec.root.position.set(0, 0, 0); rec.root.quaternion.identity(); rec.root.scale.setScalar(1);
    const back = this.subStack.pop();
    this.subDef = back.subDef;
    this.si = back.si;
    const parentRoot = rec.parentRoot;
    parentRoot.position.set(0, 0, 0); parentRoot.quaternion.identity(); parentRoot.scale.setScalar(1);
    this.work.add(parentRoot);
    if (!instant) {
      // y el conjunto padre vuelve a la mesa creciendo (no aparece de golpe)
      this.present(true); // la pose se calcula con el conjunto a tamaño real
      this.pop = { obj: parentRoot, t: 0, dur: 0.6, force: true };
      parentRoot.scale.setScalar(0.01);
    }
  }

  /**
   * Subconjunto terminado: se luce. La cámara se aleja y lo muestra entero desde un buen ángulo
   * (sub.show.dir, en el marco del subconjunto) con una órbita lenta; si tiene movimiento, lo
   * demuestra (sub.demo). La primera vez de un tipo es completa; las repetidas, una toma corta.
   */
  startSubShow() {
    const sub = this.subDef;
    const seen = this._subSeen || (this._subSeen = new Set());
    const first = !seen.has(sub.kind || sub.id);
    seen.add(sub.kind || sub.id);
    this.phase = 'subshow';
    const dur = first ? (sub.showDur || (sub.demo ? 2.6 : 2.0)) * 1.4 : (sub.repeatDur || 1.0) * 1.7;
    // cada subconjunto terminado tiene su cartel, también los repetidos (el segundo cajón, cada
    // pistón): cada uno es un logro que se festeja
    const card = true;
    this.subShow = { t: 0, dur: card && !first ? Math.max(dur, 2.4) : dur, first, card, root: this.rec.root, sub, shot: null };
    // sub.showFlip: subconjuntos armados boca abajo (la estructura de una mesa) se dan vuelta al
    // terminarlos y se lucen derechos: medio giro suave alrededor del eje horizontal de la pantalla
    if (sub.showFlip) {
      const root = this.rec.root, parent = root.parent;
      this.game.scene.updateMatrixWorld(true);
      const cw = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3());
      const inv = parent.matrixWorld.clone().invert();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.game.stage.camera.quaternion).transformDirection(inv);
      const flip = { root, q0: root.quaternion.clone(), p0: root.position.clone(), c: cw.applyMatrix4(inv), axis: right, deg: sub.showFlip };
      flip.set = (k) => {
        const q = new THREE.Quaternion().setFromAxisAngle(flip.axis, flip.deg * k * D2R);
        root.quaternion.copy(q).multiply(flip.q0);
        root.position.copy(flip.p0).sub(flip.c).applyQuaternion(q).add(flip.c);
      };
      flip.set(1);
      this.subShow.shot = this._showShot(root, null, first ? 0.95 : 1.05);
      flip.set(0);
      this.subShow.flip = flip;
    } else this.subShow.shot = this._showShot(this.rec.root, sub.show, first ? 0.95 : 1.05);
    // la primera vez de un tipo: cartel chico (nombre + SIGUIENTE) y queda andando hasta el toque;
    // las repetidas (8 pistones, 2 piernas...) siguen con su toma corta y un ✓
    if (!card) this.game.ui.banner(sub.name, '✓', 'done');
  }

  /**
   * Lo armado hasta ahora se luce antes de pasar a un subconjunto: la cámara se aleja y lo muestra
   * con una órbita lenta, sale el cartel (nombre + SIGUIENTE) y recién con el toque se abre la mesa
   * del subconjunto. Devuelve false si no corresponde (nada armado todavía).
   */
  startStageShow(nextStep) {
    if (this.si === 0 || !this.rec || !this.rec.root) return false;
    const done = this._stageShown || (this._stageShown = new Set());
    const key = `${this.subDef ? this.subDef.id : this.assembly.id}:${nextStep.id}`;
    if (done.has(key)) return false;
    done.add(key);
    const prev = (this.subDef ? this.subDef.steps : this.assembly.steps)[this.si - 1];
    // nombre: el subconjunto recién instalado ("Cajón de abajo") o lo que se viene armando (la raíz)
    const name = (prev && prev.sub && prev.name) || this.rec.root.userData.part?.name || this.assembly.name;
    this.phase = 'stageshow';
    this.game.stage.zoomTarget = 1;
    // si viene de la toma de unión (que ya lo mostró girando), el cartel sale enseguida
    const after = !!this._joinEnded;
    this._joinEnded = false;
    this.stageShow = { t: 0, dur: 2.2, cardAt: after ? 0.2 : 0.9, name, next: nextStep, shot: this._showShot(this.rec.root, this.rec.def.show, 1.0) };
    return true;
  }

  updateStageShow(dt) {
    const sh = this.stageShow;
    sh.t += dt;
    this._showCam(sh.shot, sh.t);
    if (!sh.go && sh.t >= sh.cardAt) {
      if (!sh.asked) { sh.asked = true; this.game.ui.stageDone(sh.name, 'Siguiente', () => { sh.go = true; }); }
      if (this.game.bot && sh.t >= sh.dur) { this.game.ui.stageDone(null); sh.go = true; }
      if (!sh.go) return;
    }
    if (sh.go && sh.t >= sh.dur * 0.5) {
      this.stageShow = null;
      this.game.stage.setCamMode('play');
      this.enterSub(sh.next);
    }
  }

  /** Toma de vitrina: centro y radio del objeto en el mundo, y una dirección de cámara linda. */
  _showShot(obj, show = null, margin = 0.95) {
    this.game.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    const R = Math.max(1.2, box.getSize(new THREE.Vector3()).length() / 2);
    const cam = this.game.stage.camera;
    let dir;
    if (show && show.dir) dir = new THREE.Vector3(...show.dir).normalize().transformDirection(obj.matrixWorld);
    else {
      // desde donde está la cámara, girada a 3/4 y un poco más alta
      dir = cam.position.clone().sub(c).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.62);
      dir.y += 0.35;
    }
    dir.normalize();
    return { c, R, dir, dist: this._fitDist(R, margin) };
  }

  _showCam(shot, t, orbitDegPerS = 9) {
    const dir = shot.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), t * orbitDegPerS * D2R);
    const stage = this.game.stage;
    stage.cine = { pos: shot.c.clone().addScaledVector(dir, shot.dist), look: shot.c, rate: 3.4, fov: 36 };
    if (stage.camMode !== 'cine') stage.setCamMode('cine');
  }

  updateSubShow(dt) {
    const ease01 = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    const sh = this.subShow;
    sh.t += dt;
    if (sh.flip) sh.flip.set(ease01((sh.t - 0.2) / 0.9));
    this._showCam(sh.shot, sh.t);
    if (sh.first && sh.sub.demo && sh.t > 0.55) sh.sub.demo(this, sh.t - 0.55, sh.dur - 0.85);
    if (sh.card && !sh.go && sh.t >= sh.dur * 0.55) {
      if (!sh.asked) {
        sh.asked = true;
        this.game.ui.stageDone(sh.sub.name, 'Siguiente', () => { sh.go = true; });
      }
      // los bots (pruebas) no tocan: siguen solos
      if (this.game.bot && sh.t >= sh.dur) { this.game.ui.stageDone(null); sh.go = true; }
      if (!sh.go) return;
    }
    if (sh.t >= sh.dur) {
      if (sh.sub.demo) sh.sub.demo(this, null);
      if (this.def.animate) this.def.animate(this, this.crank);
      this.subShow = null;
      this.game.stage.setCamMode('play');
      this.exitSub(false);
    }
  }

  /**
   * Unión: un conjunto (o subconjunto) recién instalado en la máquina. La cámara se aleja para que
   * se vea cómo se va formando la máquina y vuelve al encastre.
   */
  startJoinShow(step, then) {
    const rec = this.rec;
    this.phase = 'joinshow';
    const name = step.name || (step.sub && step.sub.name) || '';
    // vista de banco (muebles): sin vuelta de cámara; el cartel avisa y se sigue armando ahí mismo
    const bench = !!this.def.view;
    this.joinShow = { t: 0, dur: bench ? 0.7 : step.assembly ? 3.0 : 2.3, then, bench, shot: bench ? null : this._showShot(rec.root, rec.def.show, 0.82) };
    this.game.ui.banner(name, 'instalado ✓', 'done');
  }

  updateJoinShow(dt) {
    const js = this.joinShow;
    js.t += dt;
    if (!js.bench) this._showCam(js.shot, js.t, 7);
    if (js.t >= js.dur) {
      this.joinShow = null;
      this._joinEnded = !js.bench;
      this.game.stage.setCamMode('play');
      js.then();
      this._joinEnded = false;
    }
  }

  /** Mecanismos (biela-manivela, levas...) de vuelta a su pose de diseño. */
  animateRest() {
    this.crank = 0;
    if (this.def.animate) this.def.animate(this, 0);
  }

  dispose() {
    if (this.live) this.live.stop();
    if (this._view0) {
      const st = this.game.stage, v = this._view0;
      st.setAxis(v.axis); st.baseCamPos.copy(v.cam); st.lookAt.copy(v.look);
      this._view0 = null;
    }
    if (this.museum) { this.museum.dispose(); this.museum = null; }
    this.game.stage.blendSlow = false;
    this.work.removeFromParent();
    const seen = new Set();
    const kill = (o) => { if (!o || seen.has(o)) return; seen.add(o); o.removeFromParent(); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); };
    kill(this.work);
    for (const a of Object.values(this.asm)) kill(a.wrapper || a.root);
    if (this.air) this.air.material.dispose();
    for (const f of this.flows) f.material.dispose();
    if (this.nextMesh) { kill(this.nextMesh); this.nextMesh = null; }
    for (const o of Object.values(this.props || {})) { kill(o); o.traverse((m) => { if (m.material) m.material.dispose(); }); }
    this.props = null;
    this.game.stage.reveal = null;
  }

  /** Objeto de escena propio de la cinemática de un nivel (un piso, una mesa): se libera al salir. */
  prop(key, obj) {
    (this.props || (this.props = {}))[key] = obj;
    this.game.scene.add(obj);
    return obj;
  }

  /** Conjunto en construcción: el de la fase, o el subconjunto anidado que se arma en la mesa. */
  get assembly() { return this.subDef || this.def.assemblies[this.ai]; }
  get step() { return this.assembly?.steps[this.si]; }
  get rec() { return this.asm[this.assembly.target || this.assembly.id]; }

  beginAssembly(i) {
    const rec = this._setupAssembly(i);
    const a = this.assembly;
    const root = rec.root;
    root.position.set(0, 0, 0);
    root.quaternion.identity();
    root.scale.setScalar(1);
    this.work.add(root);
    this.pop = { obj: root, t: 0, dur: 0.7 };
    this.game.stage.zoomTarget = a.zoom || 1;
    this._assemblyBanner(a, i);
    this.present(true);
  }

  /** Deja listo el conjunto i (raíz nueva, o el conjunto sobre el que se sigue armando). */
  _setupAssembly(i) {
    this.ai = i;
    this.si = 0;
    const a = this.assembly;
    if (a.target) {
      const rec = this.asm[a.target];
      rec.stage = a.id;
      return rec;
    }
    const root = a.root();
    root.userData.stepId = `${a.id}.root`;
    const rec = { def: a, root, parts: { root }, done: false };
    this.asm[a.id] = rec;
    return rec;
  }

  _assemblyBanner(a, i) {
    this.game.ui.banner(`${a.tag || String.fromCharCode(64 + i + 1)} · ${a.name}`, a.sub || a.joinHint ? a.joinHint : `${levelTotal({ assemblies: [a] })} encastres`);
  }

  // ------------------------------------------------------------ zócalos
  hostOf(step = this.step) {
    const h = step.host;
    const rec = h.asm ? this.asm[h.asm] : this.rec;
    const mesh = rec.parts[h.part];
    const sock = mesh.userData.part.sockets[h.socket];
    if (!sock) throw new Error(`zócalo ${h.socket} no existe en ${h.part}`);
    return { rec, mesh, sock };
  }

  /** Matriz del zócalo activo en coordenadas de la mesa. */
  socketInWork(out = new THREE.Matrix4()) {
    const { mesh, sock } = this.hostOf();
    this.work.updateWorldMatrix(true, true);
    _m.copy(this.work.matrixWorld).invert();
    return out.copy(_m).multiply(mesh.matrixWorld).multiply(sock.matrix);
  }

  /** Información para el encastre (en coordenadas del grupo de la estructura). */
  socketInfo(out) {
    const step = this.step;
    out.host = null;
    if (!step || this.phase === 'outro' || this.phase === 'final' || this.phase === 'done' || this.phase === 'explore' || this.phase === 'built') {
      out.pos.set(0, 0, 0); out.angle = 0; out.pattern = 'quad'; out.clearance = 10; out.s = 1; out.virtual = false; out.rimPts = null; out.key = 'none';
      return out;
    }
    const { sock } = this.hostOf(step);
    this.work.updateMatrix();
    const S = this.socketInWork(_m2);
    const G = this.work.matrix.clone().multiply(S);
    out.pos.setFromMatrixPosition(G);
    const xa = new THREE.Vector3().setFromMatrixColumn(G, 0);
    out.angle = -Math.atan2(xa.y, xa.x) / D2R; // ángulo de juego (la malla gira -ángulo)
    out.pattern = sock.pattern;
    out.s = sock.s || 1;
    out.virtual = !!sock.virtual;
    out.rimPts = sock.rimPts || null;
    out.key = `${sock.pattern}:${out.s}:${out.virtual ? step.id : ''}`;
    const p = paramsAt(this.placed, LEVEL_CURVE);
    out.clearance = clearanceFor(sock.pattern, p.perfectTol);
    return out;
  }

  /** Lado de la pantalla opuesto a la cámara, en el plano del zócalo (grados, marco del grupo). */
  _awayAngle() {
    const st = this.game.stage;
    const toCam = st.baseCamPos.clone().sub(st.lookAt).normalize().applyQuaternion(st.rig.quaternion.clone().invert());
    return Math.atan2(-toCam.y, -toCam.x) / D2R;
  }

  /**
   * step.face (0..1): la cámara se para más de frente al zócalo (sobre el eje por donde llegan las
   * piezas), para ver de frente lo que se arma (una placa madre adentro del gabinete). La mesa no se
   * inclina: el encastre sigue siendo derecho. Solo con vista propia (def.view), que se restaura al salir.
   */
  _faceCam(f, instant = false) {
    if (!this._view0) return;
    const st = this.game.stage, base = this.def.view.cam ? new THREE.Vector3(...this.def.view.cam) : this._view0.cam;
    const to = base.clone();
    if (f > 0) to.copy(base.clone().normalize().lerp(st.axis, f).normalize().multiplyScalar(base.length()));
    if (to.distanceTo(st.baseCamPos) < 1e-3) return;
    if (instant) { st.baseCamPos.copy(to); this._camTw = null; return; }
    this._camTw = { from: st.baseCamPos.clone(), to, t: 0, dur: 0.9 };
  }

  /** Lleva el zócalo activo al origen, mirando a +Z y con el conjunto lejos de la cámara. */
  present(instant = false) {
    this.clearOccluders();
    this.buildT = 0;
    const st = this.step;
    if (st && st.sub && !this.asm[st.sub.id]) {
      // en el banco, antes de pasar a armar un subconjunto (un cajón), lo hecho hasta ahí se luce
      // con su cartel: así no salta de golpe a la mesa del subconjunto
      if (!instant && this.startStageShow(st)) return;
      this.enterSub(st);
      return;
    }
    // el cigüeñal gira hasta que el muñón de esta biela queda alineado con su cilindro:
    // la pose de la mesa se calcula con el cigüeñal ya en su lugar
    let crankFrom = null;
    if (st && st.crank != null && this.def.animate) {
      let to = st.crank;
      while (to < this.crank - 180) to += 360;
      while (to > this.crank + 180) to -= 360;
      crankFrom = this.crank;
      this.crankTw = { from: this.crank, to, t: 0, dur: instant ? 0 : 0.55 };
      this.crank = to; this.def.animate(this, to);
    }
    const S = this.socketInWork(new THREE.Matrix4());
    const Si = S.clone().invert();
    // zócalo del paso anterior (en el marco de la mesa, del mismo conjunto) y el de ahora
    const sockPrev = this._sockPrev && this._sockPrev.rec === this.rec ? this._sockPrev.p : null;
    this._sockPrev = { rec: this.rec, p: new THREE.Vector3().setFromMatrixPosition(S) };
    // centro del conjunto, visto desde el zócalo
    const box = new THREE.Box3().setFromObject(this.rec.root);
    const cW = box.getCenter(new THREE.Vector3());
    const c = this.work.worldToLocal(cW.clone()).applyMatrix4(Si);
    let phi;
    if (Math.hypot(c.x, c.y) > 0.6) phi = this.awayDeg - Math.atan2(c.y, c.x) / D2R;
    else {
      // conjunto centrado sobre el eje del zócalo: que "arriba" de la máquina quede arriba
      const up = new THREE.Vector3(0, 1, 0).transformDirection(Si);
      const alt = new THREE.Vector3(1, 0, 0).transformDirection(Si);
      const u = Math.hypot(up.x, up.y) > 0.3 ? up : alt;
      phi = 90 - Math.atan2(u.y, u.x) / D2R;
    }
    // vista de banco (def.view.yaw): el mueble no gira entre pieza y pieza; siempre queda con el
    // mismo frente a la cámara y solo se corre para traer el zócalo al centro
    if (this.def.view && this.def.view.yaw != null && this.rec && this.rec.root) {
      this.work.updateMatrixWorld(true);
      const toWork = this.work.matrixWorld.clone().invert().multiply(this.rec.root.matrixWorld);
      // referencia: el frente del mueble mirando a la cámara; si el zócalo mira justo al frente (muebles
      // de pared), el "arriba" del mueble lejos de la cámara (del otro lado: yaw + 180)
      // un conjunto puede pedir su propio frente (los laterales de la mecedora se miran de costado)
      const v = { ...this.def.view, ...((this.subDef || this.assembly).view || {}) };
      const refs = [[v.front || [0, 0, 1], v.yaw], [v.up || [0, 1, 0], v.yawUp ?? v.yaw + 180]];
      for (const [d, yaw] of refs) {
        const f = new THREE.Vector3(...d).transformDirection(toWork).transformDirection(Si);
        if (Math.hypot(f.x, f.y) > 0.35) { phi = yaw - Math.atan2(f.y, f.x) / D2R; break; }
      }
    }
    // view.axisSide / view.axisTop: el eje de llegada según la boca. Una boca de costado se mira desde
    // un poco más arriba (la máquina parada, vista de arriba y de frente) y una que mira hacia arriba,
    // desde un poco más adelante (lo que sale de ella apunta hacia arriba en pantalla, no hacia abajo)
    if (this.def.view && this.def.view.axisSide && this.rec && this.rec.root) {
      this.work.updateMatrixWorld(true);
      const toWork = this.work.matrixWorld.clone().invert().multiply(this.rec.root.matrixWorld);
      const n = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize();
      const up = new THREE.Vector3(0, 1, 0).transformDirection(toWork);
      const to = new THREE.Vector3(...(Math.abs(n.dot(up)) < 0.6 ? this.def.view.axisSide : this.def.view.axisTop)).normalize();
      const st0 = this.game.stage;
      if (to.angleTo(st0.axis) > 1e-3) {
        if (instant) { st0.setAxis(to); this._axTw = null; } else this._axTw = { from: st0.axis.clone(), to, t: 0 };
      }
    }
    if (this.step.roll != null) phi += this.step.roll;
    if (crankFrom != null && !instant) { this.crank = crankFrom; this.def.animate(this, crankFrom); }
    else if (crankFrom != null) this.crankTw = null;
    this.game.stage.zoomTarget = this.stepZoom();
    // step.upright (el cable): la máquina queda parada derecha, como va a quedar en la vitrina, con la
    // boca de costado hacia la cámara. Antes se daba vuelta entera para mostrar la boca (de atrás o de
    // abajo) y después la toma del cable y la vitrina la volvían a girar: muchas vueltas seguidas.
    // view.upright (electrodomésticos): una boca de costado también se pone con la máquina parada
    // derecha y vista un poco desde arriba (antes se acostaba y la boca de frente se miraba desde abajo)
    let side = false;
    if (this.def.view && this.def.view.upright && this.rec && this.rec.root) {
      this.work.updateMatrixWorld(true);
      const rr = new THREE.Quaternion();
      this.work.matrixWorld.clone().invert().multiply(this.rec.root.matrixWorld).decompose(new THREE.Vector3(), rr, new THREE.Vector3());
      const nr = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize().applyQuaternion(rr.invert());
      side = Math.abs(nr.y) < 0.6; // solo de costado (arriba/abajo siguen como siempre: la pieza llega cruzada, sin tapar la boca)
    }
    const W = (this.step.upright || side) && this.rec && this.rec.root ? this._uprightW(S, instant) : new THREE.Matrix4().makeRotationZ(phi * D2R).multiply(Si);
    this._faceCam(this.step.face || 0, instant);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
    W.decompose(pos, quat, scl);
    if (instant) {
      this.work.position.copy(pos);
      this.work.quaternion.copy(quat);
      this.tw = null;
      this.phase = 'build';
    } else {
      // giro suave: cuanto más tiene que girar o moverse la mesa, más tiempo se toma
      const ang = 2 * Math.acos(Math.min(1, Math.abs(this.work.quaternion.dot(quat)))) / D2R;
      const mv = this.work.position.distanceTo(pos) / Math.max(0.3, this.game.stage.zoomTarget * 4);
      // en el banco, dar vuelta el mueble se hace despacio (como lo daría vuelta el carpintero)
      const dur = this.def.view ? 0.7 + 1.5 * Math.min(1, Math.max(ang / 180, mv)) : 0.55 + 0.75 * Math.min(1, Math.max(ang / 180, mv));
      this.tw = { p0: this.work.position.clone(), q0: this.work.quaternion.clone(), p1: pos, q1: quat, t: 0, dur, soft: true };
      // en el banco la mesa gira alrededor del punto entre el zócalo anterior y el nuevo (no de su
      // origen): la máquina se corre derecho de una boca a la otra, sin barrer fuera de cuadro
      if (this.def.view && sockPrev) this.tw.c = sockPrev.clone().add(this._sockPrev.p).multiplyScalar(0.5);
      this.tw.clear = this._turnClearance(this.tw, this.game.stage.zoomTarget);
      this.phase = 'present';
    }
  }

  /** Pose de la mesa en el giro (k de 0 a 1): con tw.c gira alrededor de ese punto (marco de la mesa). */
  _twPose(tw, k) {
    const w = this.work;
    w.quaternion.slerpQuaternions(tw.q0, tw.q1, k);
    if (!tw.c) { w.position.lerpVectors(tw.p0, tw.p1, k); return; }
    const a = tw.c.clone().applyQuaternion(tw.q0).add(tw.p0), b = tw.c.clone().applyQuaternion(tw.q1).add(tw.p1);
    w.position.lerpVectors(a, b, k).sub(tw.c.clone().applyQuaternion(w.quaternion));
  }

  /**
   * ¿La cámara queda adentro de alguna pieza mientras la mesa gira? Con zócalos chicos la cámara va
   * muy cerca, y al girar un conjunto grande (una cabeza, una pierna) las piezas le pasaban por
   * encima. Para unas poses del giro se busca cuánto hay que abrir el zoom para que la cámara quede
   * afuera de la caja de cada pieza (con un margen). Devuelve { z1, need[] } (need: abrir de más, 0 = nada).
   */
  _turnClearance(tw, z1) {
    const _t0 = performance.now();
    const st = this.game.stage, work = this.work;
    if (!work || !st.baseCamPos || !(z1 > 0)) return null;
    const p = work.position.clone(), q = work.quaternion.clone();
    work.updateMatrixWorld(true);
    const Winv = work.matrixWorld.clone().invert();
    const boxes = [];
    work.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry) return;
      for (let a = o; a && a !== work; a = a.parent) if (!a.visible) return;
      const m = o.material;
      if (m && (Array.isArray(m) ? m[0] : m).transparent && (Array.isArray(m) ? m[0] : m).opacity < 0.6) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      if (!bb || bb.isEmpty()) return;
      // de la mesa a la pieza (constante durante el giro)
      const inv = Winv.clone().multiply(o.matrixWorld).invert();
      const sc = new THREE.Vector3().setFromMatrixScale(o.matrixWorld);
      boxes.push({ inv, bb, pad: 0.06 / Math.max(1e-3, Math.min(sc.x, sc.y, sc.z)) });
    });
    if (!boxes.length) return null;
    const B = st.baseCamPos.clone().multiplyScalar(st.fitScale || 1), F = st.focusOffset ? st.focusOffset.clone() : new THREE.Vector3();
    const N = 10, need = [];
    const a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), A = new THREE.Vector3(), D = new THREE.Vector3(), M = new THREE.Matrix4();
    let any = false;
    for (let i = 0; i <= N; i++) {
      const k = tw.soft ? easeSoft(i / N) : ease(i / N);
      this._twPose(tw, k);
      work.updateMatrixWorld(true);
      M.copy(work.matrixWorld).invert();
      // cámara (en la mesa) = A + D·z
      a0.copy(F).applyMatrix4(M); b0.copy(B).add(F).applyMatrix4(M); b0.sub(a0);
      // tramos de z en que la cámara cae adentro de alguna caja
      const spans = [];
      for (const bx of boxes) {
        A.copy(a0).applyMatrix4(bx.inv); D.copy(b0).add(a0).applyMatrix4(bx.inv).sub(A);
        let lo = -Infinity, hi = Infinity;
        for (const ax of ['x', 'y', 'z']) {
          const mn = bx.bb.min[ax] - bx.pad, mx = bx.bb.max[ax] + bx.pad;
          if (Math.abs(D[ax]) < 1e-9) { if (A[ax] < mn || A[ax] > mx) { lo = 1; hi = 0; break; } continue; }
          let t1 = (mn - A[ax]) / D[ax], t2 = (mx - A[ax]) / D[ax];
          if (t1 > t2) [t1, t2] = [t2, t1];
          lo = Math.max(lo, t1); hi = Math.min(hi, t2);
          if (lo > hi) break;
        }
        if (lo <= hi && hi > z1) spans.push([lo, hi]);
      }
      // el menor zoom ≥ z1 que no cae en ningún tramo
      let z = z1;
      for (let moved = true, g = 0; moved && g < 50; g++) {
        moved = false;
        for (const [lo, hi] of spans) if (z >= lo && z <= hi) { z = hi * 1.08; moved = true; }
      }
      z = Math.min(z, z1 * 4);
      need.push(z / z1 - 1);
      if (z > z1 * 1.001) any = true;
    }
    work.position.copy(p); work.quaternion.copy(q); work.updateMatrixWorld(true);
    if (typeof window !== 'undefined' && window.__snap) (window.__turnLog || (window.__turnLog = [])).push({ step: this.step?.id, ms: +(performance.now() - _t0).toFixed(1), n: boxes.length, need: need.map((x) => +x.toFixed(2)) });
    return any ? { z1, need } : null;
  }

  /** Pose de la mesa con el conjunto derecho (su +Y arriba) y la boca S mirando de costado a la cámara. */
  _uprightW(S, instant = false) {
    const st0 = this.game.stage;
    this.work.updateMatrixWorld(true);
    const rootInWork = this.work.matrixWorld.clone().invert().multiply(this.rec.root.matrixWorld);
    const rr = new THREE.Quaternion();
    rootInWork.decompose(new THREE.Vector3(), rr, new THREE.Vector3());
    const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (this.rec.def.showFlip || 0) * D2R);
    const n = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize().applyQuaternion(rr.clone().invert()).applyQuaternion(flip);
    let yaw = this.step.uprightYaw ?? -30; // boca hacia arriba: uprightYaw es el giro de la máquina (un lateral: mirado desde su lado, bajando de arriba sin tapar)
    if (Math.hypot(n.x, n.z) > 0.35) yaw = (this.step.uprightYaw ?? 26) - Math.atan2(n.x, n.z) / D2R; // la boca, casi de frente a la cámara
    const want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (this.step.uprightTilt ?? 20) * D2R) // un poco desde arriba (step.uprightTilt/uprightYaw: un hueco hondo se mira más de frente)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw * D2R))
      .multiply(flip);
    // el eje de llegada pasa a ser la normal de la boca tal como queda en pantalla: el enchufe entra
    // derecho por su boca (si no, llegaba por el eje de siempre, torcido y lejos de la boca)
    const Q = want.clone().multiply(rr.clone().invert());
    const a = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize().applyQuaternion(Q);
    if (a.angleTo(st0.axis) > 1e-3) {
      // el eje cambia de una vez y la mesa se compensa: en pantalla no se mueve nada, y después la
      // mesa gira derecho a su pose (con los dos giros a la vez la máquina cabeceaba en el camino)
      const qOld = st0.rig.quaternion.clone();
      st0.setAxis(a); this._axTw = null;
      const M = st0.rig.quaternion.clone().invert().multiply(qOld);
      this.work.position.applyQuaternion(M); this.work.quaternion.premultiply(M);
      this.work.updateMatrixWorld(true);
    }
    const q = st0.rigQuat(a).invert().multiply(Q);
    const W = new THREE.Matrix4().makeRotationFromQuaternion(q);
    const p = new THREE.Vector3().setFromMatrixPosition(S).applyMatrix4(W);
    return new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z).multiply(W);
  }

  /**
   * Zoom de cámara para el paso actual: los conectores chicos se ven de cerca, las piezas y
   * conjuntos grandes alejan la cámara lo justo para que entren.
   */
  stepZoom() {
    const step = this.step;
    const { sock } = this.hostOf(step);
    let R;
    if (step.assembly || step.sub) R = this.wrapper(step.assembly || step.sub.id).userData.part.radius;
    else {
      if (!this.nextMesh || this.nextMesh.userData.forStep !== step) {
        this.nextMesh = step.make();
        this.nextMesh.userData.forStep = step;
      }
      R = this.extentOf(this.nextMesh);
    }
    // el zócalo manda: su boca se ve siempre de un tamaño legible (~55-75 px en un teléfono);
    // la pieza o el conjunto que llega puede pedir alejarse, pero solo hasta ahí (si no entra
    // entera, vuela translúcida con el enchufe sólido)
    const sEff = this.socketScale(sock);
    const z = Math.max(1.12 * sEff, Math.min(R / 1.7, (this.def.view?.fit || 1.55) * sEff)); // view.fit: cuánto puede alejarse por una pieza grande (electrodomésticos: piezas grandes, bocas chicas)
    // en pantallas más bajas (celus chicos, horizontal) la cámara se arrima en proporción, así la
    // boca mide lo mismo en píxeles que en un teléfono de 844 de alto. El tope de abajo deja que los
    // conectores más chicos (dedos, tornillos, tapitas: s ≈ 0.04) se vean igual de grandes que el resto.
    // step.zoomMin: un paso puede pedir la cámara más lejos (p. ej. al dar vuelta todo el escritorio, que no pase por adentro de nada)
    // step.zoomMax: un paso puede pedir la cámara más cerca (una pieza muy larga con su boca en una punta)
    return Math.min(step.zoomMax || 2.4, Math.max(0.045, step.zoomMin || 0, z * this._screenK()));
  }

  /** Escala del zoom de armado según el alto real de la pantalla (1 en un teléfono común). */
  _screenK() {
    const h = typeof window !== 'undefined' ? window.innerHeight : 844;
    return Math.min(1, Math.max(0.6, h / 800));
  }

  /** Tamaño real de una pieza suelta (el radio declarado no cuenta lo largo de un eje). */
  extentOf(mesh) {
    const part = mesh.userData.part;
    if (part.extent == null) {
      const b = new THREE.Box3().setFromObject(mesh);
      part.extent = Math.max(part.radius || 0, Math.max(b.min.length(), b.max.length()) * 0.8);
    }
    return part.extent;
  }

  /** Tamaño efectivo de la boca del zócalo (1 = conector estándar). */
  /**
   * ¿La boca del zócalo activo está tapada por una cara al ras (otro sólido de la pieza pegado
   * encima, una tapa del mismo color)? Ahí no se ve el agujero: el juego le dibuja uno oscuro.
   * Un rayo entra por el eje del zócalo: si choca antes de meterse un tercio del hondo, está tapado.
   */
  socketCovered() {
    const step = this.step;
    if (!step) return false;
    const key = `${this.assembly?.id}.${step.id}.${this.placed}`;
    if (this._covKey === key) return this._cov;
    this._covKey = key;
    this._cov = false;
    const { mesh, sock } = this.hostOf(step);
    if (!mesh || sock.virtual) return false;
    this.work.updateWorldMatrix(true, true);
    const S = mesh.matrixWorld.clone().multiply(sock.matrix);
    const c = new THREE.Vector3().setFromMatrixPosition(S);
    const sc = new THREE.Vector3().setFromMatrixColumn(S, 0).length();
    const n = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize();
    const depth = CONNECTOR.socketDepth * this.socketScale(sock) * sc;
    const lift = 0.05 * sc;
    const list = [];
    this.work.traverse((o) => { if (o.isMesh && o.visible && o.name !== 'ghostPlug' && o.name !== 'ghostDepth') list.push(o); });
    const ray = this._covRay || (this._covRay = new THREE.Raycaster());
    ray.set(c.clone().addScaledVector(n, lift), n.clone().negate());
    ray.near = 0; ray.far = lift + depth;
    const h = ray.intersectObjects(list, false)[0];
    this._cov = !!h && h.distance < lift + depth * 0.3;
    // dónde está la cara que la tapa: el agujero dibujado va apenas encima (si no, quedaba debajo de
    // una tapa un poco más alta y no se veía, o se veía cortado)
    this._covAt = this._cov ? h.point.clone() : null;
    return this._cov;
  }

  socketScale(sock) {
    // asiento liso: su borde manda, pero uno grande (una chapa entera) no aleja la cámara de más
    if (sock.virtual && sock.rimPts) return Math.min(0.45, Math.max(...sock.rimPts.map(([x, y]) => Math.hypot(x, y))) / CONNECTOR.tipR);
    return sock.s || 1;
  }

  canSpawn() {
    // la pieza sale cuando la mesa terminó de girar y la cámara ya se acomodó al zócalo nuevo
    const st = this.game.stage;
    const settled = st.camMode === 'play' && Math.abs(Math.log(st.zoom / st.zoomTarget)) < 0.08 && (st.camErr ?? 0) < 0.05;
    // después de un pasaje entre conjuntos, un respiro con el zócalo ya de frente antes de la pieza
    const beat = this._settleBeat || 0.25;
    const ok = this.phase === 'build' && !this.crankTw && !this.pop && !this.stash && (this.buildT || 0) > beat && (settled || this.buildT > 2.5);
    if (ok) this._settleBeat = 0;
    return ok;
  }

  // ------------------------------------------------------------ pieza que llega
  makeIncoming() {
    const step = this.step;
    const zoom = this.stepZoom();
    let mesh, keep = false;
    if (step.assembly || step.sub) {
      mesh = this.wrapper(step.assembly || step.sub.id);
      keep = true;
    } else {
      mesh = this.nextMesh && this.nextMesh.userData.forStep === step ? this.nextMesh : step.make();
      this.nextMesh = null;
      mesh.userData.stepId = `${this.assembly.id}.${step.id}`;
      // máquina viva: la pieza llega "como de la caja" (tornillos sin ajustar, etc.)
      if (this.live && this.def.livePrep && this.def.livePrep[step.id]) this.def.livePrep[step.id](mesh);
    }
    const part = mesh.userData.part;
    const { sock } = this.hostOf(step);
    if (part.plug.pattern !== sock.pattern) console.warn(`patrón distinto en ${step.id}: ${part.plug.pattern} vs ${sock.pattern}`);
    const big = Math.max(0, (part.radius || 1.5) - 2);
    // una pieza mucho más grande que lo que entra en pantalla vuela casi invisible (silueta
    // tenue): lo que se lee es su enchufe sólido entrando en la boca del zócalo
    const ext = keep ? part.radius || 0 : this.extentOf(mesh);
    const huge = ext / Math.max(0.3, zoom) > 4.2;
    // (vista de banco: la pieza baja desde arriba y no tapa la boca; queda sólida salvo que de verdad
    // tape, y eso lo resuelve la regla de la pieza que se cruza, en game.js)
    const solid = this.def.view && this.def.view.solidPieces && !step.assembly && !step.sub && !step.ghost;
    if (!solid && (step.assembly || step.sub || ext / Math.min(1, zoom) > GHOST_R)) this.setGhost(mesh, true, sock.pattern, sock.s || 1, !!sock.virtual, true, huge ? 0.14 : 0.3);
    return {
      mesh,
      keep,
      // fitStep: cada cuántos grados la pieza se ve igual. Un conjunto entero o una pieza sin simetría
      // entran en una sola posición (aunque el conector tenga varias): nunca quedan torcidas
      spec: { index: this.placed + 1, kind: step.id, plugPattern: sock.pattern, collarPattern: null, name: step.name, ...this.fitOf(step, part, mesh, sock) },
      depth: part.depth || CONNECTOR.plugDepth,
      // con la cámara cerca (conectores chicos) el vuelo se acorta en proporción: nace en pantalla
      spawnZ: (CONFIG.flight.spawnZ + big * 0.75) * Math.min(1, zoom / 0.67),
      flightK: Math.min(1, zoom / 0.67), // la distancia de captura se acorta igual
      approachMul: step.assembly ? 1.3 : step.sub ? 1.12 : 1,
    };
  }

  /**
   * Cómo encastra la pieza. fitStep: cada cuántos grados se ve igual (un conjunto entero o una pieza
   * sin simetría entran en una sola posición, aunque el conector tenga varias: nunca quedan torcidas).
   * free: sobre un asiento liso (sin dientes), una pieza redonda (perno, eje, roldana) o de 6/4/3
   * caras iguales (tuerca) entra en cualquier posición: no tiene sentido pedirle un giro exacto.
   */
  fitOf(step, part, mesh, sock) {
    if (step.assembly || step.sub) return { fitStep: 360 };
    const own = part.sym > 0 && part.sym < 360 ? part.sym : 360;
    const ck = `${this.def.id}/${this.assembly?.id}/${step.id}`;
    // múltiplos del paso de la pieza que dan una vuelta justa: el primero en que se ve igual
    const mult = (st) => { const out = []; for (let m = 1; m * st < 360; m++) if (360 % (m * st) === 0) out.push(m * st); return out; };
    const real = () => (own >= 360 ? 360 : visualStep(mesh, mult(own), ck));
    if (!sock.virtual) return { fitStep: real() };
    // libre (asiento liso): entra como venga, pero se acomoda al giro más cercano en que se ve igual,
    // así al asentarse no salta (una rueda dentada gira a su diente más cercano; una asimétrica, a 0)
    const DIV = [1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36, 40, 45, 60, 72, 90, 120, 180];
    if (part.free) return { fitStep: visualStep(mesh, DIV, ck), free: true }; // la pieza lo pide (un volante: entra en cualquier posición)
    const round = roundStep(mesh);
    return round ? { fitStep: visualStep(mesh, DIV, ck), free: true } : { fitStep: real() };
  }

  /** Un conjunto terminado, envuelto para que su enchufe de montaje quede en el origen. */
  wrapper(id) {
    const rec = this.asm[id];
    if (rec.wrapper) {
      rec.wrapper.rotation.set(0, 0, 0);
      rec.wrapper.scale.setScalar(1);
      return rec.wrapper;
    }
    const root = rec.root;
    root.removeFromParent();
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    root.updateMatrixWorld(true);
    const mp = rec.parts[rec.def.mount.part];
    const plug = mp.userData.part.plugs[rec.def.mount.plug];
    const Mnt = mp.matrixWorld.clone().multiply(plug.matrix);
    const w = new THREE.Group();
    w.name = `conjunto ${id}`;
    w.add(root);
    Mnt.clone().invert().decompose(root.position, root.quaternion, root.scale);
    w.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(w);
    const radius = Math.max(box.min.length(), box.max.length()) * 0.8;
    w.userData.part = { plug: { pattern: plug.pattern, s: plug.s, virtual: !!plug.virtual, rimPts: plug.rimPts || null }, depth: CONNECTOR.plugDepth * (plug.virtual ? 1 : plug.s), radius };
    rec.wrapper = w;
    return w;
  }

  setGhost(mesh, on, pattern, s = 1, virtual = false, deep = true, op = 0.3) {
    if (!!mesh.userData.ghost === on) return;
    mesh.userData.ghost = on;
    const visit = deep ? (fn) => mesh.traverse(fn) : (fn) => { fn(mesh); for (const c of mesh.children) if (c.name === 'glass') fn(c); };
    visit((o) => {
      if (!o.isMesh || o.name === 'ghostPlug' || o.name === 'ghostDepth' || o.isInstancedMesh || o.userData.tool) return;
      if (on) { if (setGhostMesh(o, true, op, 'solidMat')) o.castShadow = false; }
      else if (setGhostMesh(o, false, op, 'solidMat')) o.castShadow = true;
    });
    if (on && !virtual) {
      if (!plugMat) plugMat = new THREE.MeshStandardMaterial({ color: COL.white, roughness: 0.35, emissive: 0x6a4cff, emissiveIntensity: 0.25 });
      const g = plugGeometry(pattern, s);
      g.computeVertexNormals();
      const p = new THREE.Mesh(g, plugMat);
      p.name = 'ghostPlug';
      p.renderOrder = 5;
      mesh.add(p);
    } else if (!on) {
      const p = mesh.getObjectByName('ghostPlug');
      if (p) { p.removeFromParent(); p.geometry.dispose(); }
    }
  }

  // ------------------------------------------------------------ zócalo a la vista
  /**
   * Lo que tapa la boca del zócalo activo desde la cámara (la carcasa alrededor de un cilindro,
   * un volante adelante del cigüeñal, el tambor alrededor del resorte) se vuelve translúcido
   * mientras dura ese encastre: el zócalo y su patrón siempre se ven. Solo se agregan piezas
   * (nunca se sacan durante el mismo encastre), así no titila; al asentar vuelve todo a opaco.
   */
  updateOccluders(dt) {
    const active = this.phase === 'build' && this.step && this.game.state === 'playing';
    // mientras la herramienta trabaja sobre la pieza recién puesta (una llave en un bulón detrás del
    // caño), lo que tapaba el zócalo sigue translúcido: si no, la llave se ve "atravesando" la pieza
    if (!active && this.occ && this.phase === 'admire' && this.live && this.live.busy) return;
    if (!active) { if (this.occ) this.clearOccluders(); return; }
    this._occT = (this._occT || 0) - dt;
    if (this.occ && this.occ.key === this.placed && this._occT > 0) return;
    this._occT = 0.12;
    if (!this.occ || this.occ.key !== this.placed) { this.clearOccluders(); this.occ = { key: this.placed, meshes: new Set(), parts: new Set() }; }
    const occ = this.occ;
    const { mesh, sock } = this.hostOf();
    const cam = this.game.stage.camera;
    this.work.updateWorldMatrix(true, true);
    const S = mesh.matrixWorld.clone().multiply(sock.matrix);
    const c = new THREE.Vector3().setFromMatrixPosition(S);
    const ex = new THREE.Vector3().setFromMatrixColumn(S, 0);
    const sc = ex.length();
    ex.normalize();
    const ey = new THREE.Vector3().setFromMatrixColumn(S, 1).normalize();
    const ez = new THREE.Vector3().setFromMatrixColumn(S, 2).normalize();
    const r = this.socketScale(sock) * CONNECTOR.tipR * sc;
    const lift = Math.max(0.02, r * 0.08);
    const pts = [c.clone().addScaledVector(ez, lift)];
    for (const k of [0.5, 0.95]) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push(c.clone().addScaledVector(ex, Math.cos(a) * r * k).addScaledVector(ey, Math.sin(a) * r * k).addScaledVector(ez, lift));
    }
    const list = [];
    this.work.traverse((o) => { if (o.isMesh && o.visible && o.name !== 'ghostPlug' && !occ.meshes.has(o)) list.push(o); });
    if (!list.length) return;
    const ray = this._ray || (this._ray = new THREE.Raycaster());
    const from = cam.position;
    const d = new THREE.Vector3();
    for (const p of pts) {
      d.copy(p).sub(from);
      const far = d.length() - 0.01;
      ray.set(from, d.normalize());
      ray.far = far;
      for (const h of ray.intersectObjects(list, false)) this._fadePart(h.object);
    }
  }

  /** La pieza dueña de esta malla pasa a translúcida (sin tocar las piezas montadas sobre ella). */
  _fadePart(o) {
    let owner = o;
    while (owner && !owner.userData.stepId && owner !== this.work) owner = owner.parent;
    if (!owner || owner === this.work) owner = o;
    const occ = this.occ;
    // la dueña del zócalo solo se aclara si ella misma lo tapa (zócalo adentro de un tubo, una
    // carcasa): sin pasada de profundidad, para que su propio zócalo se vea a través
    const isHost = owner === this.hostOf().mesh;
    if (occ.parts.has(owner)) return;
    occ.parts.add(owner);
    const visit = (m) => {
      if (m !== owner && m.userData.stepId) return; // otra pieza montada encima
      if (m.isMesh && m.name !== 'ghostPlug' && m.name !== 'ghostDepth' && !m.userData.tool && !m.userData.solidMat && !m.userData.occMat) {
        setGhostMesh(m, true, isHost ? 0.14 : OCC_OPACITY, 'occMat', { prepass: !isHost });
        m.castShadow = false;
        occ.meshes.add(m);
      }
      for (const ch of m.children) visit(ch);
    };
    visit(owner);
  }

  clearOccluders() {
    if (!this.occ) return;
    for (const m of this.occ.meshes) {
      if (setGhostMesh(m, false, OCC_OPACITY, 'occMat')) m.castShadow = true;
    }
    this.occ = null;
  }

  // ------------------------------------------------------------ asentar
  seat(inc) {
    const step = this.step;
    this.setGhost(inc.mesh, false);
    this._attach(inc.mesh);
    this.placed++;
    this.si++;
    this.saveStep();
    if (this.live) this.live.onSeat(inc.mesh, step.id);
    // lo translúcido se queda mientras la herramienta trabaja (ver updateOccluders)
    if (!(this.live && this.live.busy)) this.clearOccluders();
    // step.toolZoom: la herramienta de ese paso (llave, remachadora) pide la cámara un poco más lejos,
    // recién al encastrar: mientras la pieza llega, la boca se ve de cerca como en cualquier paso
    if (step.toolZoom) this.game.stage.zoomTarget = Math.max(this.game.stage.zoomTarget, step.toolZoom * this._screenK());
    const more = this.si < this.assembly.steps.length;
    // uniones: un conjunto terminado, o la primera instalación de un tipo de subconjunto
    const seen = this._joinSeen || (this._joinSeen = new Set());
    const kind = step.sub ? step.sub.kind || step.sub.id : null;
    const showJoin = more && this.def.joinShows !== false && (step.assembly || (kind && !seen.has(kind)));
    if (kind) seen.add(kind);
    if (showJoin) this.startJoinShow(step, () => this.afterSeat());
    else if (more) {
      // un respiro para ver la pieza recién puesta: la cámara se abre un poco y recién después
      // la mesa gira hacia el zócalo siguiente
      this.phase = 'admire';
      this.admire = { t: 0, dur: 0.6 };
      this.game.stage.zoomTarget *= 1.14;
    } else if (this.live && this.live.busy) {
      // la última pieza también se luce antes de la cinemática final
      this.phase = 'admire';
      this.admire = { t: 0, dur: 0.2 };
    } else this.afterSeat();
  }

  afterSeat() {
    if (this.si >= this.assembly.steps.length) {
      if (this.subDef) this.startSubShow();
      else if (this.ai === this.def.assemblies.length - 1) this.startFinal();
      else this.startOutro();
    } else this.present(false);
  }

  _attach(mesh) {
    const step = this.step;
    const inc = { mesh };
    const { mesh: host, sock } = this.hostOf(step);
    let parent = host;
    if (step.attachTo) parent = typeof step.attachTo === 'string' ? this.rec.parts[step.attachTo] : this.asm[step.attachTo.asm].parts[step.attachTo.part];
    host.updateWorldMatrix(true, false);
    parent.updateWorldMatrix(true, false);
    const want = host.matrixWorld.clone().multiply(sock.matrix);
    const local = parent.matrixWorld.clone().invert().multiply(want);
    parent.add(inc.mesh);
    local.decompose(inc.mesh.position, inc.mesh.quaternion, inc.mesh.scale);
    inc.mesh.scale.setScalar(1);
    if (step.assembly || step.sub) this.asm[step.assembly || step.sub.id].joined = true;
    else this.rec.parts[step.id] = inc.mesh;
    const bd = (this.def.belts || (this.def.belt ? [this.def.belt] : [])).find((b) => b.part === step.id && b.asm === this.assembly.id);
    if (bd) this.addBeltLugs(inc.mesh, bd);
    // mecanismos con cinemática propia: la pieza nueva toma la pose del momento (levas, válvulas, bielas)
    if (this.def.animate) this.def.animate(this, this.crank);
  }

  // ------------------------------------------------------------ cinemáticas
  displayMatrix(yawDeg, spinXDeg = 0, rec = this.rec) {
    // el conjunto parado derecho en el mundo, centrado y girando como en una vitrina
    const root = rec.root;
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(root);
    const cW = box.getCenter(new THREE.Vector3());
    const c = root.worldToLocal(cW);
    if (rec.def.showCenter) c.set(...rec.def.showCenter);
    this._dispR = box.getSize(new THREE.Vector3()).length() / 2;
    // showFlip: conjuntos que se arman boca abajo (muebles) se muestran derechos en la vitrina
    return new THREE.Matrix4().makeRotationY(yawDeg * D2R)
      .multiply(new THREE.Matrix4().makeRotationX((spinXDeg + (rec.def.showFlip || 0)) * D2R))
      .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  }

  /** Mueve la mesa (que pasa a colgar de la escena) hacia una pose de mundo. */
  toWorld(target, k) {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    target.decompose(p, q, s);
    this.work.position.lerp(p, k);
    this.work.quaternion.slerp(q, k);
  }

  startOutro() {
    this.game.music?.resolve();
    const st = this.game.run;
    saveCheckpoint(this.def.id, { next: this.ai + 1, placed: this.placed, run: { score: st.score, pieces: st.pieces, perfects: st.perfects, goods: st.goods, misses: st.misses, combo: st.combo, bestCombo: st.bestCombo } });
    const a = this.assembly;
    const rec = this.rec;
    rec.done = true;
    this.phase = 'outro';
    this.timeline = { t: 0, kind: 'outro', yaw0: -32, dur: (a.outroDur || 2.7) + 1.4 };
    // el cartel del conjunto terminado sale cuando llega a la vitrina (stageDone): sin banner aparte
    this.game.stage.reveal = null;
  }

  startFinal() {
    this.game.music?.resolve();
    this.phase = 'final';
    this.timeline = { t: 0, kind: 'final', yaw0: -28 };
    this.game.ui.banner(this.def.name, 'ensamblaje completo ✓', 'done');
    const st = this.game.run;
    this.result = {
      perfects: st.perfects, goods: st.goods, misses: st.misses, total: this.total,
    };
    this.saved = saveLevelResult(this.def.id, this.result);
    if (this.game.tracking?.()) this.game.profile.project(this.result);
    // cuenta para el intersticial cada 3 niveles (solo hay anuncios en la app Android)
    if (this.game.tracking?.()) noteLevelComplete();
  }

  /** Vista interior: las carcasas indicadas pasan a translúcidas (como las piezas grandes en vuelo). */
  setXray(on) {
    for (const x of this.def.xray || []) {
      const mesh = this.asm[x.asm]?.parts[x.part];
      if (mesh) this.setGhost(mesh, on, 'mono', 1, true, false);
    }
  }

  /** Termina la cinemática: aparece el panel de resultados. */
  showResults() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    // la cinemática repetida desde Explorar vuelve a Explorar (no al panel de resultados)
    if (this.timeline && this.timeline.backToExplore) { this.game.enterExplore(); return; }
    this.game.ui.levelDone(this.result, this.def, this.saved, this.game.nextLevel(this.def));
  }

  replayFinal() {
    const fromExplore = this.phase === 'explore';
    if (fromExplore) this.exitExplore();
    if (this.phase !== 'final' && this.phase !== 'done') return;
    this.phase = 'final';
    this.timeline = { t: 0.4, kind: 'final', yaw0: -28, replay: true, backToExplore: fromExplore };
    this.setXray(false);
    this.motorTarget = 0;
    this.motor = 0;
    this.game.ui.levelDone(null);
  }

  _cineAttach() {
    // matrices al día antes de cambiar de padre: si no, attach usa la del cuadro anterior y la
    // máquina salta al empezar la cinemática
    if (this.work.parent !== this.game.scene) { this.game.scene.updateMatrixWorld(true); this.game.scene.attach(this.work); }
  }

  _shotFrom(fromM, lookM, rec, k = 1) {
    const root = rec.root;
    root.updateWorldMatrix(true, false);
    const from = new THREE.Vector3(...fromM).applyMatrix4(root.matrixWorld);
    const look = new THREE.Vector3(...lookM).applyMatrix4(root.matrixWorld);
    // en pantallas angostas la toma se aleja lo justo para que entre de ancho
    from.sub(look).multiplyScalar(k * this._portrait()).add(look);
    return { from, look };
  }

  /** Cuánto alejar una toma pensada para 9:16 según el ancho real de la pantalla. */
  _portrait() {
    return Math.min(1.6, Math.max(0.85, Math.pow(0.5625 / this.game.stage.camera.aspect, 0.85)));
  }

  /** Distancia para que una esfera de radio R entre de ancho y de alto. */
  _fitDist(R, margin = 1) {
    // la toma pidió encuadrar algo de este tamaño: si es la máquina entera, _fitGuard corrige la
    // distancia con la forma real (una esfera al 80 % corta lo largo y finito)
    this._fitR = Math.max(this._fitR || 0, R);
    const cam = this.game.stage.camera;
    const v = (cam.fov * D2R) / 2;
    const h = Math.atan(Math.tan(v) * cam.aspect);
    return (R * margin) / Math.sin(Math.min(v, h));
  }

  _orbit(yawDeg, elevDeg, dist, center) {
    const y = yawDeg * D2R, e = elevDeg * D2R;
    return center.clone().add(new THREE.Vector3(Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)).multiplyScalar(dist));
  }

  updateOutro(dt) {
    const tl = this.timeline;
    tl.t += dt;
    const stage = this.game.stage;
    const rec = this.rec;
    const a = this.assembly;
    if (tl.t > 0.28 && !tl.attached) { this._cineAttach(); tl.attached = true; tl.start = { p: this.work.position.clone(), q: this.work.quaternion.clone() }; }
    if (!tl.attached) return;
    const k = easeSoft((tl.t - 0.28) / 1.3);
    // tv: reloj de la vitrina; sigue corriendo mientras espera el toque (la máquina no se congela)
    const tv = tl.t + (tl.hold || 0);
    const yaw = tl.yaw0 + (tv - 0.28) * 24;
    const spinX = a.showcaseSpin ? Math.max(0, tv - 0.6) * a.showcaseSpin * Math.min(1, (tv - 0.6) / 0.8) : 0;
    const D = this.displayMatrix(yaw, spinX, rec);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    D.decompose(p, q, s);
    this.work.position.lerpVectors(tl.start.p, p, k);
    this.work.quaternion.slerpQuaternions(tl.start.q, q, k);
    if (a.demoMotor) { this.motorTarget = tl.t > 0.9 && tl.t < tl.dur - 0.5 ? a.demoMotor : 0; this.motorRate = 2.2; }
    if (a.demo && tv > 0.9) a.demo(this, tv - 0.9, tl);
    this.flowBoost = a.flowDemo && tl.t > 0.9 ? 1 : 0;
    const R = Math.max(3, this._dispR || 5);
    const dist = this._fitDist(R, 0.78);
    stage.cine = { pos: this._orbit(32, 20, dist, new THREE.Vector3(0, 0, 0)), look: new THREE.Vector3(0, -R * 0.12, 0), rate: 3.2, fov: 36 };
    if (stage.camMode !== 'cine') stage.setCamMode('cine');
    tl.yawNow = yaw;
    // el conjunto queda girando en la vitrina hasta que el jugador toca CONTINUAR;
    // al tocar se guarda (vuela al progreso) y entra el conjunto siguiente (startIntro)
    if (!tl.go && tl.t >= tl.dur - 0.6) {
      tl.hold = (tl.hold || 0) + (tl.t - (tl.dur - 0.6));
      tl.t = tl.dur - 0.6;
      if (!tl.asked) {
        tl.asked = true;
        this.game.ui.stageDone(a.name, 'Siguiente', () => { tl.go = true; });
      }
    }
    if (tl.go) this.startIntro();
  }

  /**
   * Pasaje entre conjuntos, sin cortes:
   *  1. cierre: el conjunto terminado toma impulso y vuela hacia la barra de progreso (que late al
   *     recibirlo), mientras la cámara sigue en la vitrina;
   *  2. presentación: el conjunto siguiente aparece en la misma vitrina, entero y girando, con su
   *     cartel (si se sigue armando sobre el mismo conjunto, este se queda y solo cambia el cartel);
   *  3. acercamiento: la mesa gira hasta dejar el zócalo de frente y la cámara baja suave al
   *     encuadre de armado; recién con todo quieto sale la primera pieza (canSpawn).
   */
  startIntro() {
    const prev = this.rec;
    const nextDef = this.def.assemblies[this.ai + 1];
    const keep = !!nextDef.target && this.asm[nextDef.target] === prev;
    const yaw0 = this.timeline.yawNow ?? -32;
    this.motorTarget = 0;
    this.flowBoost = 0;
    if (keep) this._restMechanisms();
    else {
      this.game.scene.attach(prev.root);
      this.stash = { root: prev.root, t: 0, p0: prev.root.position.clone(), q0: prev.root.quaternion.clone(), s0: prev.root.scale.x, R: Math.max(1.5, this._dispR || 4) };
    }
    this.work.scale.setScalar(1);
    const rec = this._setupAssembly(this.ai + 1);
    const root = rec.root;
    if (!keep) {
      root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
      this.work.add(root);
    }
    // centro y tamaño del conjunto nuevo (con escala 1), para la vitrina
    this.work.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(root);
    const c = root.worldToLocal(box.getCenter(new THREE.Vector3()));
    if (rec.def.showCenter) c.set(...rec.def.showCenter);
    const R = Math.max(1.5, box.getSize(new THREE.Vector3()).length() / 2);
    // la vitrina lo muestra con el primer zócalo mirando a la cámara (girado apenas, así se ve en
    // relieve y se entiende dónde va a ir la pieza); si el zócalo mira para arriba, vista de 3/4
    let yawIn = keep ? yaw0 : yaw0 - 40;
    const st0 = this.step;
    if (!keep && st0 && st0.host) {
      const { mesh, sock } = this.hostOf(st0);
      mesh.updateWorldMatrix(true, false);
      const n = new THREE.Vector3().setFromMatrixColumn(mesh.matrixWorld.clone().multiply(sock.matrix), 2).normalize();
      n.transformDirection(root.matrixWorld.clone().invert());
      if (Math.hypot(n.x, n.z) > 0.45) yawIn = 32 - Math.atan2(n.x, n.z) / D2R - 26;
    }
    if (!keep) root.scale.setScalar(0.01);
    this.phase = 'intro';
    this.timeline = {
      t: 0, kind: 'intro', keep, c, R, root,
      yaw0: yawIn,
      appear: keep ? 0.15 : 0.38, // el siguiente entra cuando el anterior ya va saliendo
      hold: keep ? 1.3 : 1.85,   // cuánto se luce entero antes de acercarse al zócalo
    };
    this.game.stage.zoomTarget = this.assembly.zoom || 1;
  }

  updateIntro(dt) {
    const tl = this.timeline;
    tl.t += dt;
    const stage = this.game.stage;
    const a = this.assembly;
    const ta = tl.t - tl.appear;
    if (ta >= 0 && !tl.banner) { tl.banner = true; this._assemblyBanner(a, this.ai); }
    if (!tl.keep) {
      // aparece con un pequeño rebote, ya girando en la vitrina
      const k = Math.min(1, Math.max(0, ta / 0.8));
      const s = k <= 0 ? 0.01 : Math.max(0.01, easeSoft(k) * (1 + Math.sin(k * Math.PI) * 0.08));
      tl.root.scale.setScalar(s);
    }
    const yaw = tl.yaw0 + tl.t * (a.introSpin ?? (tl.keep ? 22 : 16)); // introSpin: un conjunto chico (un mouse) no gira en la vitrina
    // la vitrina lo muestra derecho (los conjuntos armados boca abajo llevan showFlip), así al seguir
    // armando no aparece dado vuelta para después volver a darse vuelta
    const flip = (this.asm[a.target || a.id]?.def.showFlip || 0) * D2R;
    const D = new THREE.Matrix4().makeRotationY(yaw * D2R).multiply(new THREE.Matrix4().makeRotationX(flip)).multiply(new THREE.Matrix4().makeTranslation(-tl.c.x, -tl.c.y, -tl.c.z));
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    D.decompose(p, q, sc);
    const kk = 1 - Math.exp(-dt * (tl.keep ? 4 : 9));
    this.work.position.lerp(p, kk);
    this.work.quaternion.slerp(q, kk);
    // la misma toma de vitrina, reencuadrada de a poco al tamaño del conjunto nuevo
    const dist = this._fitDist(Math.max(a.introMinR ?? 3, tl.R), 0.84);
    stage.cine = { pos: this._orbit(32, 20, dist, new THREE.Vector3(0, 0, 0)), look: new THREE.Vector3(0, -tl.R * 0.1, 0), rate: 2.2, fov: 36 };
    if (stage.camMode !== 'cine') stage.setCamMode('cine');
    if (tl.t >= tl.hold) {
      tl.root.scale.setScalar(1);
      // la mesa vuelve al grupo de juego sin saltar y gira hasta dejar el zócalo de frente
      this.game.chain.group.attach(this.work);
      this.timeline = null;
      // la cámara de juego entra apenas después: primero se ve girar la mesa en la vitrina
      this._camHold = 0.45;
      this._settleBeat = 0.3;
      // la pose del zócalo se calcula con la mesa en reposo (como siempre), y el giro sale de la vitrina
      const p0 = this.work.position.clone(), q0 = this.work.quaternion.clone();
      this.work.position.set(0, 0, 0); this.work.quaternion.identity();
      this.work.updateMatrixWorld(true);
      this.present(false);
      if (this.tw) { this.tw.p0.copy(p0); this.tw.q0.copy(q0); this.work.position.copy(p0); this.work.quaternion.copy(q0); }
      // el giro hacia el zócalo acompaña el acercamiento de la cámara (que no se adelante ella)
      if (this.tw) { this.tw.dur = Math.max(this.tw.dur, 1.25); this.tw.soft = false; }
    }
  }

  /**
   * Un conjunto que sale de la mesa sin irse del nivel: el conjunto real se saca como siempre y en
   * su lugar queda una copia liviana (mismas geometrías y materiales) que se achica en 0.35 s.
   */
  _aside(root) {
    if (this.stash) this._endStash();
    this.game.scene.updateMatrixWorld(true);
    const ghost = new THREE.Group();
    ghost.name = 'a un lado';
    root.traverseVisible((o) => {
      if (!o.isMesh) return;
      const m = new THREE.Mesh(o.geometry, o.material);
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      ghost.add(m);
    });
    root.removeFromParent();
    if (!ghost.children.length) return;
    const box = new THREE.Box3().setFromObject(ghost);
    const c = box.getCenter(new THREE.Vector3());
    for (const m of ghost.children) m.position.sub(c);
    ghost.position.copy(c);
    this.game.scene.add(ghost);
    this.stash = { root: ghost, aside: true, t: 0, s0: 1 };
  }

  _endStash() {
    const s = this.stash;
    this.stash = null;
    s.root.removeFromParent();
    if (s.aside) return; // la copia se descarta (comparte geometrías: no se liberan)
    s.root.position.set(0, 0, 0); s.root.quaternion.identity(); s.root.scale.setScalar(1);
    {
      this.game.ui.levelStored?.();
      this.game.audio.stored?.();
      this._restMechanisms();
    }
  }

  /** El conjunto terminado vuela hacia la barra de progreso y se guarda. */
  updateStash(dt) {
    const s = this.stash;
    s.t += dt;
    const root = s.root;
    if (s.aside) {
      const k = Math.min(1, s.t / 0.35);
      root.scale.setScalar(Math.max(0.005, s.s0 * Math.pow(1 - k, 2)));
      if (k >= 1) this._endStash();
      return;
    }
    const T0 = 0.16, T1 = 0.62;
    if (s.t < T0) {
      // impulso: se agacha apenas y se agranda
      const k = Math.sin((s.t / T0) * Math.PI / 2);
      root.position.copy(s.p0); root.position.y -= s.R * 0.06 * k;
      root.scale.setScalar(s.s0 * (1 + 0.07 * k));
    } else {
      if (!s.wh) { s.wh = true; this.game.audio.whoosh(); }
      const k = Math.min(1, (s.t - T0) / T1);
      const e = k * k * (1.6 - 0.6 * k); // acelera al salir
      root.position.copy(s.p0);
      root.position.y += -s.R * 0.06 + e * (s.R * 2.4 + 5);
      root.scale.setScalar(Math.max(0.005, s.s0 * 1.07 * Math.pow(1 - k, 1.4)));
      root.quaternion.copy(s.q0).premultiply(_q.setFromAxisAngle(_up, e * 0.9));
    }
    if (s.t >= T0 + T1) this._endStash();
  }

  /** Los mecanismos vuelven a su pose de reposo (sus zócalos se usan en las uniones). */
  _restMechanisms() {
    for (const [mesh, q] of this.spinBase) mesh.quaternion.copy(q);
    const prevDef = this.def.assemblies[this.ai];
    if (prevDef && prevDef.demo) prevDef.demo(this, null);
    this.motor = this.motorTarget = 0;
    this.flowBoost = 0;
    this.animateRest();
  }

  updateFinal(dt) {
    const tl = this.timeline;
    tl.t += dt;
    const stage = this.game.stage;
    const rec = this.rec;
    const sh = this.def.shots;
    if (tl.t > 0.4 && !tl.attached) {
      this._cineAttach();
      tl.attached = true;
      tl.start = { p: this.work.position.clone(), q: this.work.quaternion.clone() };
      this.game.ui.hud(false);
      this.ensureAir();
    }
    if (!tl.attached) return;
    this._fitR = 0;
    // guion propio del nivel (actos, tomas y mecanismos): def.finale(level, timeline, dt)
    if (this.def.finale) { this.def.finale(this, tl, dt); this._fitGuard(dt); return; }
    // la máquina queda parada derecha; gira despacio solo al principio
    const t = tl.t;
    const yaw = tl.yaw0 + Math.min(t, 2.8) * 6;
    if (!tl.D || t < 3) tl.D = this.displayMatrix(yaw, 0, rec);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    tl.D.decompose(p, q, s);
    const k = ease((t - 0.4) / 1.2);
    this.work.position.lerpVectors(tl.start.p, p, k);
    this.work.quaternion.slerpQuaternions(tl.start.q, q, k);
    const R = Math.max(4, this._dispR || 8);
    const center = new THREE.Vector3(...sh.center);
    rec.root.updateWorldMatrix(true, false);
    const cW = center.clone().applyMatrix4(rec.root.matrixWorld);
    let cam;
    if (t < 3.0) {
      // 1. revelación
      cam = { pos: this._orbit(40 + t * 6, 16, this._fitDist(R, 0.66), cW), look: cW, rate: 1.8 };
      this.motorTarget = 0;
    } else if (t < 6.4) {
      // 2. vista interior por la ventana  ·  3. arranca el motor
      const w = this._shotFrom(sh.window.from, sh.window.look, rec, sh.window.k || 1);
      cam = { pos: w.from, look: w.look, rate: 1.5 };
      if (t > 3.7) { this.motorTarget = 0.32; this.motorRate = 0.5; }
      if (!tl.xray && this.def.xray) { tl.xray = true; this.setXray(true); }
    } else if (t < 9.8) {
      // 4. la turbina toma velocidad
      const f = this._shotFrom(sh.front.from, sh.front.look, rec, sh.front.k || 1);
      cam = { pos: f.from, look: f.look, rate: 1.3 };
      this.motorTarget = 1; this.motorRate = this.def.accel || 0.42;
      if (tl.xray && t > (this.def.xrayUntil || 6.4)) { tl.xray = false; this.setXray(false); }
    } else {
      // 5. órbita a toda máquina
      const a = 60 + (t - 9.8) * 16;
      cam = { pos: this._orbit(a, 14, this._fitDist(R, 0.72), cW), look: cW.clone().add(new THREE.Vector3(0, -R * 0.12, 0)), rate: 1.2 };
      this.motorTarget = 1;
      if (t > 11.2 && !tl.panel) { tl.panel = true; this.showResults(); }
    }
    stage.cine = { ...cam, fov: 36 };
    if (stage.camMode !== 'cine') stage.setCamMode('cine');
    this._fitGuard(dt);
  }

  /** Puntos de muestra de la máquina (esquinas de la caja de cada mesh, en coordenadas locales). */
  _fitPoints() {
    const out = [];
    this.rec.root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.name === 'ghostPlug' || !o.geometry) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      if (!b || b.isEmpty()) return;
      const pts = [];
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z));
      out.push({ o, pts });
    });
    return out;
  }

  /**
   * Zona de la pantalla que queda libre con el panel de resultados (suavizada), en coordenadas
   * normalizadas: { bot, right } = cuánto tapa el panel desde abajo (celu vertical) o desde la
   * derecha (horizontal), de 0 a 2.
   */
  _panelFree(dt) {
    this._pfT = (this._pfT || 0) - dt;
    if (this._pfT <= 0) {
      this._pfT = 0.15;
      const t = { bot: 0, right: 0 };
      const el = typeof document !== 'undefined' && document.getElementById('lvdone');
      if (el && el.classList.contains('show')) {
        const pn = el.querySelector('.panel');
        const r = pn && pn.getBoundingClientRect();
        const W = window.innerWidth, H = window.innerHeight;
        if (r && r.height > 0 && r.top < H) {
          // panel abajo a lo ancho (vertical) o a un costado (horizontal)
          if (r.width > W * 0.6 || r.left < W * 0.3) t.bot = Math.min(1.4, (2 * (H - r.top + 12)) / H);
          else t.right = Math.min(1.4, (2 * (W - r.left + 12)) / W);
        }
      }
      this._pfTarget = t;
    }
    const T = this._pfTarget || { bot: 0, right: 0 };
    const v = this._pf || (this._pf = { bot: 0, right: 0 });
    const k = 1 - Math.exp(-dt * 5);
    v.bot += (T.bot - v.bot) * k;
    v.right += (T.right - v.right) * k;
    return v;
  }

  /**
   * Encuadre de la cinemática final con la forma real: si la toma pidió la máquina entera
   * (_fitDist con un radio parecido al de la máquina), aleja la cámara lo justo para que nada quede
   * fuera de pantalla, y con el panel de resultados arriba corre el encuadre a la zona libre.
   * Las tomas de detalle (radio chico o _shotFrom) quedan como las pensó el nivel.
   */
  _fitGuard(dt) {
    const st = this.game.stage, cine = st.cine;
    const fr = this._fitR || 0;
    this._fitR = 0;
    if (!cine || !cine.pos || !cine.look || !this.rec) return;
    if (!this._fitPts || this._fitPtsFor !== this.rec) {
      this._fitPts = this._fitPoints(); this._fitPtsFor = this.rec;
      // radio de la máquina en su propio marco (la caja de mundo crece si está inclinada)
      this.rec.root.updateWorldMatrix(true, true);
      const inv = this.rec.root.matrixWorld.clone().invert();
      const box = new THREE.Box3(), q = new THREE.Vector3();
      for (const { o, pts } of this._fitPts) for (const pt of pts) box.expandByPoint(q.copy(pt).applyMatrix4(o.matrixWorld).applyMatrix4(inv));
      this._fitMR = Math.max(1, box.isEmpty() ? 1 : box.getSize(new THREE.Vector3()).length() / 2);
      this._fitD = 0; this._fitSx = 0; this._fitSy = 0; this._fitCx = 0; this._fitCy = 0;
    }
    const pf = this._panelFree(dt);
    const want = fr > 0 && fr >= this._fitMR * 0.75;
    const k = 1 - Math.exp(-dt * 4);
    const basis = (c) => {
      const fwd = c.look.clone().sub(c.pos).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0));
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      return { fwd, right, up: new THREE.Vector3().crossVectors(right, fwd).normalize() };
    };
    if (!want) { this._fitD *= 1 - k; this._fitCx = (this._fitCx || 0) * (1 - k); this._fitCy = (this._fitCy || 0) * (1 - k); }
    else {
      this.game.scene.updateMatrixWorld(true);
      const cam = st.camera;
      const pos = cine.pos;
      const { fwd, right, up } = basis(cine);
      const tV = Math.tan(((cine.fov ?? cam.fov) * D2R) / 2), tH = tV * cam.aspect;
      // zona útil en coordenadas normalizadas (-1..1), sin lo que tapa el panel: centro (cx, cy) y
      // medio ancho / medio alto (hx, hy). Sin panel la toma queda centrada como la pensó el nivel.
      const xHi = 0.9 - pf.right, yLo = -0.9 + pf.bot;
      const cx = pf.right > 0.04 ? (xHi - 0.9) / 2 : 0, hx = pf.right > 0.04 ? (xHi + 0.9) / 2 : 0.9;
      const cy = pf.bot > 0.04 ? (0.86 + yLo) / 2 : 0, hy = pf.bot > 0.04 ? (0.86 - yLo) / 2 : 0.86;
      const zl = cine.look.distanceTo(pos);
      const v = new THREE.Vector3();
      let need = 0, any = false;
      for (const { o, pts } of this._fitPts) {
        let vis = true;
        for (let a = o; a && a !== this.rec.root.parent; a = a.parent) if (!a.visible) { vis = false; break; }
        if (!vis) continue;
        const mt = o.material;
        if (mt && !Array.isArray(mt) && mt.transparent && mt.opacity < 0.15) continue;
        for (const q of pts) {
          v.copy(q).applyMatrix4(o.matrixWorld).sub(pos);
          const z = v.dot(fwd), x = v.dot(right), y = v.dot(up);
          // con la cámara corrida para que el centro de la toma caiga en (cx, cy) y alejada d:
          // ndc - c = (x + c·t·(zl - z)) / (t·(z + d))  →  d ≥ |x + c·t·(zl - z)| / (h·t) - z
          need = Math.max(need, Math.abs(x + cx * tH * (zl - z)) / (hx * tH) - z, Math.abs(y + cy * tV * (zl - z)) / (hy * tV) - z);
          any = true;
        }
      }
      if (any) {
        // se aleja rápido (nunca se ve cortada) y vuelve despacio (sin bombeo)
        this._fitD += (need - this._fitD) * (need > this._fitD ? 1 - Math.exp(-dt * 10) : k * 0.5);
        this._fitCx = (this._fitCx || 0) + (cx - (this._fitCx || 0)) * k;
        this._fitCy = (this._fitCy || 0) + (cy - (this._fitCy || 0)) * k;
      }
    }
    const tV0 = Math.tan(((cine.fov ?? st.camera.fov) * D2R) / 2), tH0 = tV0 * st.camera.aspect;
    const zl0 = cine.look.distanceTo(cine.pos) + Math.max(0, this._fitD);
    this._fitSx = -(this._fitCx || 0) * tH0 * zl0;
    this._fitSy = -(this._fitCy || 0) * tV0 * zl0;
    if (this._fitD < 1e-4 && Math.abs(this._fitSx) < 1e-4 && Math.abs(this._fitSy) < 1e-4) return;
    const { fwd, right, up } = basis(cine);
    const sh = right.multiplyScalar(this._fitSx).addScaledVector(up, this._fitSy);
    st.cine = { ...cine, pos: cine.pos.clone().addScaledVector(fwd, -this._fitD).add(sh), look: cine.look.clone().add(sh) };
  }

  // ------------------------------------------------------------ explorar la máquina terminada
  /**
   * Vista libre de la máquina terminada: se gira arrastrando, se acerca con pellizco o rueda,
   * los mecanismos andan y se puede ver el interior. Sirve para todos los niveles.
   */
  enterExplore() {
    if (this.phase !== 'done' && this.phase !== 'final' && this.phase !== 'built') return;
    this._cineAttach();
    const rec = this.rec;
    // la máquina parada derecha en la vitrina (igual que en la final)
    if (this.phase === 'built') {
      const D = this.displayMatrix(-28, 0, rec);
      D.decompose(this.work.position, this.work.quaternion, _s);
    }
    // la cinemática deja el aparato andando: vuelve a su pose de armado antes de explorar
    if (this.timeline && this.timeline.reset) this.timeline.reset();
    for (const o of Object.values(this.props || {})) o.visible = false;
    this.phase = 'explore';
    this.timeline = null;
    this.game.ui.levelDone(null);
    this.game.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rec.root);
    const c = box.getCenter(new THREE.Vector3());
    const R = Math.max(3, box.getSize(new THREE.Vector3()).length() / 2);
    const cam = this.game.stage.camera.position.clone().sub(c);
    const dist = this._fitDist(R, 0.8);
    const yaw = Math.atan2(cam.x, cam.z) / D2R, pitch = Math.max(-20, Math.min(60, Math.asin(cam.y / Math.max(1e-3, cam.length())) / D2R));
    // la distancia sale del tamaño de lo encuadrado (R) por el zoom del jugador (zoomMul)
    this.ex = { c, R, tR: R, dist, zoomMul: 1, fixedDist: 0, yaw, pitch, yaw0: yaw, pitch0: pitch, idle: 0, pan: new THREE.Vector3() };
    this.motorTarget = this.def.exploreMotor ?? 1;
    this.motorRate = 0.8;
    // museo: explorador por conjuntos, desarmado, velocidad, aislar y recorrido (js/museum.js)
    if (this.museum) this.museum.dispose();
    this.museum = new Museum(this);
  }

  /**
   * at = { x, y } (píxeles de pantalla): el zoom va hacia ese punto (el dedo o el mouse), así se
   * puede acercar a un detalle de una punta de la máquina y no solo al centro.
   */
  exploreInput(dx, dy, zoom = 1, at = null) {
    const e = this.ex;
    if (!e) return;
    if (this.museum && this.museum.tour && (dx || dy || zoom !== 1)) this.museum.stopTour();
    e.yaw -= dx * 0.35;
    e.pitch = Math.max(-35, Math.min(75, e.pitch + dy * 0.3));
    const z0 = e.zoomMul;
    e.zoomMul = Math.max(0.18, Math.min(1.9, e.zoomMul * zoom));
    const f = e.zoomMul / z0;
    if (at && f !== 1 && e.pan) {
      const { right, up, tV, W, H } = this._exBasis();
      const nx = (at.x / W) * 2 - 1, ny = 1 - (at.y / H) * 2;
      const d = e.dist || 1;
      // el punto bajo el dedo (en el plano del centro) queda bajo el dedo después del zoom
      e.pan.addScaledVector(right, nx * tV * (W / H) * d * (1 - f)).addScaledVector(up, ny * tV * d * (1 - f));
      this._clampPan();
    }
    e.idle = 0;
  }

  /** Arrastre con dos dedos: mueve la vista (dx, dy en píxeles). */
  explorePan(dx, dy) {
    const e = this.ex;
    if (!e || !e.pan) return;
    if (this.museum && this.museum.tour) this.museum.stopTour();
    const { right, up, tV, H } = this._exBasis();
    const wpp = (2 * (e.dist || 1) * tV) / H;
    e.pan.addScaledVector(right, -dx * wpp).addScaledVector(up, dy * wpp);
    this._clampPan();
    e.idle = 0;
  }

  _exBasis() {
    const cam = this.game.stage.camera;
    cam.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).normalize();
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).normalize();
    return { right, up, tV: Math.tan((cam.fov * D2R) / 2), W: window.innerWidth, H: window.innerHeight };
  }

  _clampPan() {
    const e = this.ex;
    const max = Math.max(1, e.R * 1.2);
    if (e.pan.length() > max) e.pan.setLength(max);
  }

  toggleXray() {
    if (!this.ex || !this.museum) return false;
    return this.museum.toggleXray();
  }

  exitExplore() {
    if (this.museum) { this.museum.dispose(); this.museum = null; }
    this.ex = null;
    this.phase = 'done';
  }

  updateExplore(dt) {
    const e = this.ex;
    const mu = this.museum;
    e.idle += dt;
    if (e.idle > 4 && !(mu && mu.tour)) e.yaw += dt * 6; // sin tocar, gira sola despacio
    if (mu) mu.updateCam(e, dt);
    // el encuadre usa solo la zona libre de la pantalla (sin los paneles del museo)
    const vf = mu ? mu.viewFrac(dt) : { vis: 1, pan: 0, visX: 1, panX: 0 };
    const cam = this.game.stage.camera;
    const v = (36 * D2R) / 2;
    let fit = (e.R * 0.8) / Math.sin(Math.min(Math.atan(Math.tan(v) * vf.vis), Math.atan(Math.tan(v) * cam.aspect * vf.visX)));
    if (e.cyl) {
      // encuadre justo del cilindro que contiene lo que se mira, en la zona libre de la pantalla
      const tV = Math.tan(v) * vf.vis, tH = Math.tan(v) * cam.aspect * vf.visX;
      const p = Math.abs(e.pitch) * D2R;
      const dH = e.cyl.r / Math.sin(Math.atan(tH));
      const dV = (e.cyl.h * Math.cos(p) + e.cyl.r * Math.sin(p)) / tV + e.cyl.r * Math.cos(p) * 0.6;
      fit = Math.max(dH, dV) * 1.04;
    }
    e.dist = e.fixedDist || fit * e.zoomMul;
    // el paneo del jugador vuelve solo al centro si se aleja del todo (o al elegir algo en el museo)
    if (e.pan && e.zoomMul >= 0.98 && e.idle > 1.5) e.pan.multiplyScalar(Math.exp(-dt * 2));
    const ctr = e.pan ? e.c.clone().add(e.pan) : e.c;
    const pos = this._orbit(e.yaw, e.pitch, e.dist, ctr);
    const look = ctr.clone();
    if (Math.abs(vf.pan) > 1e-3 || vf.panX > 1e-3) {
      const fwd = look.clone().sub(pos).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      const H = 2 * e.dist * Math.tan(v);
      const sh = up.multiplyScalar(-vf.pan * H).addScaledVector(right, vf.panX * H * cam.aspect);
      pos.add(sh); look.add(sh);
    }
    const stage = this.game.stage;
    stage.cine = { pos, look, rate: 9, fov: 36 };
    if (stage.camMode !== 'cine') stage.setCamMode('cine');
  }

  // ------------------------------------------------------------ mecanismos
  spin(dt) {
    const sp = this.def.spinners || [];
    const m = this.motor;
    this.updateFlows(dt);
    if (this.def.animate && m > 1e-4) {
      this.crank += (this.def.crankRate || 360) * m * dt;
      this.def.animate(this, this.crank);
    }
    if (m <= 1e-4) return;
    // armando con la máquina viva: solo gira lo conectado a la fuente, y nunca lo que está dando
    // su vuelta de encastre (si no, su pose de reposo quedaría guardada a mitad de la vuelta)
    const building = this.live && (this.phase === 'build' || this.phase === 'admire' || this.phase === 'present');
    const driven = building ? this.live.drivenPrefix() : null;
    for (const s of sp) {
      const rec = this.asm[s.asm];
      const mesh = rec?.parts[s.part];
      if (!mesh || !mesh.parent) continue;
      if (driven && !driven.includes(mesh)) continue;
      if (this.live && this.live.spins.some((x) => x.mesh === mesh)) continue;
      if (!this.spinBase.has(mesh)) this.spinBase.set(mesh, mesh.quaternion.clone());
      const root = rec.joined && this.asm[this.def.assemblies.find((x) => x.target).target]?.root || rec.root;
      root.updateWorldMatrix(true, false);
      mesh.updateWorldMatrix(true, false);
      const ax = _v.setFromMatrixColumn(root.matrixWorld, 0).normalize();
      const z = new THREE.Vector3().setFromMatrixColumn(mesh.matrixWorld, 2).normalize();
      const sign = Math.sign(z.dot(ax)) || 1;
      mesh.rotateZ(sign * s.rate * m * dt * D2R);
    }
    for (const l of this.lugsAll || []) l.advance(dt, m);
    if (this.air) this.air.update(dt, m);
  }

  addBeltLugs(beltMesh, def = this.def.belt) {
    const part = beltMesh.userData.part;
    const path = part.beltPath;
    const N = 30;
    const geo = new THREE.BoxGeometry(0.1, 0.07, 0.26);
    const mat = new THREE.MeshStandardMaterial({ color: 0x5b2fd0, roughness: 0.4 });
    const inst = new THREE.InstancedMesh(geo, mat, N);
    inst.castShadow = false;
    beltMesh.add(inst);
    const L = [0];
    for (let i = 1; i <= path.length; i++) {
      const a = path[i - 1], b = path[i % path.length];
      L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const total = L[path.length];
    const at = (s) => {
      s = ((s % total) + total) % total;
      let i = 1;
      while (L[i] < s) i++;
      const a = path[i - 1], b = path[i % path.length];
      const k = (s - L[i - 1]) / (L[i] - L[i - 1] || 1);
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    };
    const dummy = new THREE.Object3D();
    let off = 0;
    const self = this;
    const place = () => {
      for (let i = 0; i < N; i++) {
        const p = at(off + (i / N) * total);
        dummy.position.set(p.x, p.y, part.beltZ);
        dummy.rotation.set(0, 0, p.ang);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };
    place();
    const pul = (this.def.spinners || []).find((s) => s.drives === 'belt');
    const speed = def.speed ?? (pul.rate * D2R) * def.radius;
    (this.lugsAll || (this.lugsAll = [])).push({
      advance(dt, m) {
        off += speed * m * dt;
        place();
      },
    });
  }

  ensureAir() {
    if (this.air || !this.def.shots.rotorAxis) return;
    const ax = this.def.shots.rotorAxis;
    const N = 54;
    const geo = new THREE.BoxGeometry(1, 0.035, 0.035);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false });
    const inst = new THREE.InstancedMesh(geo, mat, N);
    inst.frustumCulled = false;
    this.asm[this.def.assemblies.find((x) => x.target).target].root.add(inst);
    const seeds = [];
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(0.08 + Math.random() * 0.92) * ax.radius;
      const t = Math.random() * Math.PI * 2;
      seeds.push({ y: Math.cos(t) * r, z: Math.sin(t) * r, ph: Math.random(), len: 0.8 + Math.random() * 1.6 });
    }
    const dummy = new THREE.Object3D();
    let clock = 0;
    const span = 11;
    this.air = {
      material: mat,
      update(dt, m) {
        clock += dt * (2 + 16 * m * m);
        mat.opacity = Math.max(0, Math.min(0.6, (m - 0.2) * 1.2));
        for (let i = 0; i < N; i++) {
          const s = seeds[i];
          const u = (s.ph + clock / span) % 1;
          const fade = Math.sin(Math.PI * u);
          dummy.position.set(ax.origin[0] + u * span, ax.origin[1] + s.y * (1 + u * 0.25), ax.origin[2] + s.z * (1 + u * 0.25));
          dummy.scale.set(Math.max(0.01, s.len * fade * (0.4 + m)), fade, fade);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        }
        inst.instanceMatrix.needsUpdate = true;
      },
    };
  }

  // ------------------------------------------------------------ bucle
  update(dt) {
    this.t += dt;
    if (this._camTw) {
      const c = this._camTw;
      c.t += dt;
      const u = Math.min(1, c.t / c.dur);
      this.game.stage.baseCamPos.lerpVectors(c.from, c.to, u * u * (3 - 2 * u));
      if (u >= 1) this._camTw = null;
    }
    if (this.pop) {
      this.pop.t += dt;
      const k = Math.min(1, this.pop.t / this.pop.dur);
      const s = k < 1 ? Math.max(0.01, easeSoft(k) * (1 + Math.sin(k * Math.PI) * 0.1)) : 1;
      if (this.pop.force || (this.assembly && !this.assembly.target)) this.pop.obj.scale.setScalar(s);
      if (k >= 1) this.pop = null;
    }
    if (this.crankTw) {
      const c = this.crankTw;
      c.t += dt;
      const k = c.dur ? ease(c.t / c.dur) : 1;
      this.crank = c.from + (c.to - c.from) * k;
      this.def.animate(this, this.crank);
      if (k >= 1) this.crankTw = null;
    }
    if (this._axTw) {
      // el eje gira junto con la mesa (mismo tiempo que el giro de la mesa, o 0.8 s)
      const a = this._axTw, D = this.tw ? Math.max(0.5, this.tw.dur) : 0.8;
      a.t += dt;
      const k = easeSoft(Math.min(1, a.t / D));
      this.game.stage.setAxis(a.from.clone().lerp(a.to, k).normalize());
      if (a.t >= D) this._axTw = null;
    }
    if (this.tw) {
      this.tw.t += dt;
      const k = this.tw.soft ? easeSoft(this.tw.t / this.tw.dur) : ease(this.tw.t / this.tw.dur);
      this._twPose(this.tw, k);
      // la cámara se abre lo justo mientras la mesa gira, para no meterse adentro de ninguna pieza
      const C = this.tw.clear;
      if (C && this.phase === 'present') {
        const u = Math.min(1, this.tw.t / this.tw.dur), n = C.need.length - 1;
        let w = 0;
        for (let i = 0; i <= n; i++) {
          const d = (i / n - u) * 4.5; // mira un poco adelante: la cámara tarda en llegar
          if (d > -0.6 && d < 1.4) w = Math.max(w, C.need[i] * (d < 0 ? 1 + d / 0.6 : 1));
        }
        this.game.stage.zoomTarget = C.z1 * (1 + w);
      }
      if (this.tw.t >= this.tw.dur) { if (C && this.phase === 'present') this.game.stage.zoomTarget = C.z1; this.tw = null; if (this.phase === 'present') this.phase = 'build'; }
    }
    this.buildT = this.phase === 'build' ? (this.buildT || 0) + dt : 0;
    this.updateOccluders(dt);
    if (this.phase === 'admire') {
      this.admire.t += dt;
      // tocar durante el momento lo saltea (el que quiere jugar rápido no espera)
      if (this.live && this.live.busy && !this.game.bot && this.game.input?.consumeTap?.()) this.live.skip();
      // con la máquina viva, el respiro espera a que termine la reacción (con un tope)
      const waitLive = this.live && this.live.busy && this.admire.t < this.live.maxWait;
      if (this.admire.t >= this.admire.dur && !waitLive) { this.admire = null; this.afterSeat(); }
    }
    if (this.phase === 'subshow') this.updateSubShow(dt);
    else if (this.phase === 'stageshow') this.updateStageShow(dt);
    else if (this.phase === 'joinshow') this.updateJoinShow(dt);
    if (this.stash) this.updateStash(dt);
    if (this._camHold > 0) {
      this._camHold -= dt;
      if (this._camHold <= 0 || this.phase !== 'present') { this._camHold = 0; this.game.stage.setCamMode('play'); }
    }
    if (this.phase === 'outro') this.updateOutro(dt);
    else if (this.phase === 'intro') this.updateIntro(dt);
    else if (this.phase === 'final' || this.phase === 'done') this.updateFinal(dt);
    else if (this.phase === 'explore') this.updateExplore(dt);
    if (this.live) {
      this.live.update(dt);
      // ralentí mientras se arma (solo máquinas con motor y sin mecanismo de biela propio)
      if ((this.phase === 'build' || this.phase === 'admire' || this.phase === 'present') && !this.def.animate) {
        const idle = this.live.idleMotor();
        if (idle === null) this.motor = this.motorTarget = 0; // freno en seco: el zócalo que sigue va en la cadena
        else this.motorTarget = idle;
        this.motorRate = 1.5;
      }
    }
    this.motor += (this.motorTarget - this.motor) * Math.min(1, dt * this.motorRate);
    // en el museo: los mecanismos corren a la velocidad elegida y el desarmado va por encima
    const mu = this.phase === 'explore' ? this.museum : null;
    if (mu) mu.beforeMech(dt);
    // mecanismos propios del nivel que se mueven fuera de def.animate (articulaciones, mangueras)
    if (this.def.mechTick) this.def.mechTick(this, mu ? dt * mu.rate : dt, mu);
    // en pausa los mecanismos no se tocan (ni siquiera su pose): la máquina queda congelada
    if (!mu || mu.rate > 0) this.spin(mu ? dt * mu.rate : dt);
    if (mu) mu.afterMech(dt);
  }

  /**
   * Flujos estilizados (aire que entra, gases de escape): trazos que recorren un camino fijo en el
   * marco de un conjunto. Se crean una vez y se encienden con el motor o en la cinemática del conjunto.
   */
  updateFlows(dt) {
    const defs = this.def.flows || [];
    for (const fd of defs) {
      const rec = this.asm[fd.asm];
      if (!rec) continue;
      let f = this.flows.find((x) => x.fd === fd);
      if (!f) {
        const N = fd.n || 26;
        const geo = new THREE.BoxGeometry(1, 0.06, 0.06);
        const mat = new THREE.MeshBasicMaterial({ color: fd.color || 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
        const inst = new THREE.InstancedMesh(geo, mat, N);
        inst.frustumCulled = false;
        inst.renderOrder = 6;
        const curves = fd.paths.map((pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
        f = { fd, inst, material: mat, curves, seeds: Array.from({ length: N }, (_, i) => ({ c: i % curves.length, ph: Math.random() })), clock: 0 };
        rec.root.add(inst);
        this.flows.push(f);
      }
      const on = Math.max(this.motor, this.flowBoost && this.assembly?.id === fd.asm ? 0.8 : 0, this.phase === 'final' || this.phase === 'done' ? this.motor : 0);
      f.material.opacity += ((on > 0.15 ? 0.75 : 0) - f.material.opacity) * Math.min(1, dt * 4);
      f.inst.visible = f.material.opacity > 0.01;
      if (!f.inst.visible) continue;
      // fd.through: en la cinemática de su conjunto el flujo se ve a través de los caños (va por dentro)
      f.material.depthTest = !(fd.through && this.flowBoost && this.assembly?.id === fd.asm);
      f.clock += dt * (0.35 + on * 0.9);
      const dummy = this._fd || (this._fd = new THREE.Object3D());
      const p = new THREE.Vector3(), tng = new THREE.Vector3();
      f.seeds.forEach((sd, i) => {
        const u = (sd.ph + f.clock) % 1;
        const c = f.curves[sd.c];
        c.getPointAt(u, p); c.getTangentAt(u, tng);
        dummy.position.copy(p);
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tng);
        const fade = Math.sin(Math.PI * u);
        dummy.scale.set((0.5 + on * 0.6) * (fd.len || 1), fade, fade);
        dummy.updateMatrix();
        f.inst.setMatrixAt(i, dummy.matrix);
      });
      f.inst.instanceMatrix.needsUpdate = true;
    }
  }

  /** Brillo del zócalo para zócalos escalados o virtuales. */
  rimGeometry(info) {
    if (info.virtual && info.rimPts) {
      const P = info.rimPts;
      const shape = new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x * 1.05, y * 1.08)));
      shape.holes.push(new THREE.Path(P.map(([x, y]) => new THREE.Vector2(x, y)).reverse()));
      return new THREE.ShapeGeometry(shape, 1);
    }
    return buildSocketRimGeometry(info.pattern);
  }

  debug() {
    return { phase: this.phase, assembly: this.assembly?.id, step: this.step?.id || null, placed: this.placed, total: this.total, motor: +this.motor.toFixed(2), result: this.result || null };
  }
}
