// Miniaturas 3D de los proyectos (tarjetas de la campaña), hechas con el modelo real del nivel.
//
// Un renderer chico aparte (para no tocar el lienzo del juego) arma el proyecto entero con sus
// piezas y zócalos de verdad, lo saca en una imagen y se cachea en memoria. Se hacen de a una por
// cuadro y el renderer se libera solo un rato después de la última.
// Los proyectos con def.thumb (los muebles) se fotografían así; Turbina, V8 y Reloj usan su
// imagen img/levels/<id>.webp.

import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { disposeTree } from './parts.js';

const D2R = Math.PI / 180;
const cache = new Map(); // id -> dataURL
const queue = [];
let R = null; // { renderer, scene, camera, env }
let idle = 0, raf = 0;

/**
 * Arma al instante un proyecto entero (conjuntos, subconjuntos anidados y uniones), con la misma
 * regla que el nivel: cada pieza (o conjunto, por su enchufe de montaje) va al zócalo que la recibe.
 */
export function assembleSimple(def) {
  const asm = {};
  const wrap = (rec) => {
    const root = rec.root;
    root.removeFromParent();
    root.position.set(0, 0, 0); root.quaternion.identity(); root.scale.setScalar(1);
    root.updateMatrixWorld(true);
    const mp = rec.parts[rec.def.mount.part];
    const plug = mp.userData.part.plugs[rec.def.mount.plug];
    const w = new THREE.Group();
    w.add(root);
    mp.matrixWorld.clone().multiply(plug.matrix).invert().decompose(root.position, root.quaternion, root.scale);
    return w;
  };
  const run = (steps, rec) => {
    for (const step of steps) {
      let mesh;
      if (step.sub) { const r = build(step.sub); mesh = wrap(r); } else if (step.assembly) mesh = wrap(asm[step.assembly]);
      else mesh = step.make();
      const hr = step.host.asm ? asm[step.host.asm] : rec;
      const host = hr.parts[step.host.part];
      const sock = host.userData.part.sockets[step.host.socket];
      if (!sock) throw new Error(`zócalo ${step.host.socket}`);
      let parent = host;
      if (step.attachTo) parent = typeof step.attachTo === 'string' ? rec.parts[step.attachTo] : asm[step.attachTo.asm].parts[step.attachTo.part];
      hr.root.updateMatrixWorld(true);
      rec.root.updateMatrixWorld(true);
      const want = host.matrixWorld.clone().multiply(sock.matrix);
      const local = parent.matrixWorld.clone().invert().multiply(want);
      parent.add(mesh);
      local.decompose(mesh.position, mesh.quaternion, mesh.scale);
      mesh.scale.setScalar(1);
      if (!step.sub && !step.assembly) rec.parts[step.id] = mesh;
    }
  };
  const build = (a) => {
    const root = a.root();
    const rec = { def: a, root, parts: { root } };
    asm[a.id] = rec;
    run(a.steps, rec);
    return rec;
  };
  let last = null;
  for (const a of def.assemblies) {
    if (a.target) { last = asm[a.target]; run(a.steps, last); } else last = build(a);
  }
  return last.root;
}

function setup(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf3c6e6, 0.9));
  const key = new THREE.DirectionalLight(0xfff4e6, 2.2);
  key.position.set(4, 9, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd6e4ff, 0.8);
  rim.position.set(-6, 3, -6);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
  return { renderer, scene, camera, env, size };
}

function release() {
  if (!R) return;
  R.env.dispose();
  R.renderer.dispose();
  R.renderer.forceContextLoss?.();
  R = null;
}

/** Renderiza un proyecto y devuelve la imagen (dataURL), o null si no se puede armar así. */
export function renderThumb(def, size = 320) {
  if (cache.has(def.id)) return cache.get(def.id);
  let model = null;
  try { model = assembleSimple(def); } catch (e) { console.warn('miniatura', def.id, e); }
  if (!model) { cache.set(def.id, null); return null; }
  if (!R || R.size !== size) { release(); R = setup(size); }
  const th = def.thumb || {};
  const g = new THREE.Group();
  g.add(model);
  model.rotation.x = (def.restFlip || 0) * D2R; // los muebles se arman boca abajo: derechos para la foto
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  const rad = box.getSize(new THREE.Vector3()).length() / 2;
  model.position.sub(c);
  R.scene.add(g);
  const yaw = (th.yaw ?? 32) * D2R, pitch = (th.pitch ?? 20) * D2R;
  const dist = (rad * (th.margin || 1.04)) / Math.sin((R.camera.fov * D2R) / 2);
  R.camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  R.camera.near = dist / 20; R.camera.far = dist * 3;
  R.camera.updateProjectionMatrix();
  R.camera.lookAt(0, 0, 0);
  R.renderer.render(R.scene, R.camera);
  let url = null;
  try { url = R.renderer.domElement.toDataURL('image/webp', 0.9); } catch (_) { url = null; }
  R.scene.remove(g);
  disposeTree(model);
  cache.set(def.id, url);
  return url;
}

// ------------------------------------------------------------ planos (dibujo técnico)
const planCache = new Map();
// caras opacas apenas más claras que el papel: tapan las líneas de atrás (dibujo limpio, sin líneas ocultas)
const fillMat = new THREE.MeshBasicMaterial({ color: 0x3a70c4, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 });
const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff });

/**
 * Dibujo de plano de un proyecto (o de un conjunto): las aristas de cada pieza en líneas blancas y
 * las caras con un velo celeste, sobre fondo transparente (el papel azul lo pone la tarjeta). Sale
 * igual de prolijo en máquinas oscuras y en muebles. dataURL o null.
 */
export function renderPlan(def, size = 520) {
  const key = 'plan:' + def.id;
  if (planCache.has(key)) return planCache.get(key);
  let model = null;
  try { model = assembleSimple(def); } catch (e) { console.warn('plano', def.id, e); }
  const url = model ? drawPlan(model, def.restFlip || 0, def.thumb || {}, size) : null;
  planCache.set(key, url);
  return url;
}

/** Plano de una pieza suelta (make() devuelve su malla). */
export function renderPlanMesh(key, make, size = 240) {
  if (planCache.has(key)) return planCache.get(key);
  let model = null;
  try { model = make(); } catch (e) { console.warn('plano', key, e); }
  const url = model ? drawPlan(model, 0, { yaw: 35, pitch: 28 }, size) : null;
  planCache.set(key, url);
  return url;
}

function drawPlan(model, flip, th, size) {
  if (!R || R.size !== size) { release(); R = setup(size); }
  const holder = new THREE.Group();
  holder.add(model);
  model.rotation.x = flip * D2R;
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  const rad = Math.max(0.2, box.getSize(new THREE.Vector3()).length() / 2);
  // el dibujo: una copia en líneas de cada malla, en su lugar
  const draw = new THREE.Group();
  const edges = [];
  holder.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.visible === false) return;
    const e = new THREE.EdgesGeometry(o.geometry, 32);
    edges.push(e);
    const L = new THREE.LineSegments(e, lineMat);
    const F = new THREE.Mesh(o.geometry, fillMat);
    for (const x of [L, F]) { x.matrixAutoUpdate = false; x.matrix.copy(o.matrixWorld); draw.add(x); }
  });
  draw.position.sub(c); draw.updateMatrix();
  const wrap = new THREE.Group(); wrap.add(draw);
  R.scene.add(wrap);
  const yaw = (th.yaw ?? 32) * D2R, pitch = (th.pitch ?? 20) * D2R;
  const dist = (rad * 1.02) / Math.sin((R.camera.fov * D2R) / 2);
  R.camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  R.camera.near = dist / 20; R.camera.far = dist * 3;
  R.camera.updateProjectionMatrix();
  R.camera.lookAt(0, 0, 0);
  const tm = R.renderer.toneMapping;
  R.renderer.toneMapping = THREE.NoToneMapping;
  R.renderer.render(R.scene, R.camera);
  R.renderer.toneMapping = tm;
  let url = null;
  try { url = R.renderer.domElement.toDataURL('image/png'); } catch (_) { url = null; }
  R.scene.remove(wrap);
  edges.forEach((e) => e.dispose());
  disposeTree(model);
  return url;
}

/** Pide el plano de una pieza suelta: cb(url | null). */
export function planForMesh(key, make, cb) {
  key = 'piece:' + key;
  if (planCache.has(key)) { cb(planCache.get(key)); return; }
  queue.push({ def: { id: key }, cbs: [cb], mesh: make, key });
  if (!raf) raf = requestAnimationFrame(pump);
}

/** Pide el plano de un proyecto o conjunto: cb(url | null). */
export function planFor(def, cb) {
  const key = 'plan:' + def.id;
  if (planCache.has(key)) { cb(planCache.get(key)); return; }
  queue.push({ def, cbs: [cb], plan: true });
  if (!raf) raf = requestAnimationFrame(pump);
}

/** Plano de un conjunto (o subconjunto) solo, con los conjuntos que une adentro, derecho. */
export function planForPart(def, a, cb) {
  const need = [];
  const add = (x) => {
    if (!x || need.includes(x)) return;
    for (const st of x.steps) if (st.assembly) add(def.assemblies.find((y) => y.id === st.assembly));
    need.push(x);
  };
  add(a);
  planFor({ id: `${def.id}@${a.id}`, assemblies: need, thumb: def.thumb || {}, restFlip: a.showFlip || 0 }, cb);
}

function pump() {
  raf = 0;
  const job = queue.shift();
  if (job) {
    let url = null;
    try { url = job.mesh ? renderPlanMesh(job.key, job.mesh) : job.plan ? renderPlan(job.def) : renderThumb(job.def); } catch (e) { console.warn('miniatura', job.def.id, e); }
    for (const cb of job.cbs) cb(url);
    idle = 0;
  }
  if (queue.length) { raf = requestAnimationFrame(pump); return; }
  // sin trabajo: se libera el renderer al rato (vuelve a crearse si hace falta)
  if (R && (idle += 1) < 180) raf = requestAnimationFrame(pump);
  else release();
}

/** Pide la miniatura de un proyecto: cb(url | null), al instante si ya está hecha. */
export function thumbFor(def, cb) {
  if (cache.has(def.id)) { cb(cache.get(def.id)); return; }
  const j = queue.find((q) => q.def.id === def.id);
  if (j) j.cbs.push(cb); else queue.push({ def, cbs: [cb] });
  if (!raf) raf = requestAnimationFrame(pump);
}

/**
 * Foto de un conjunto (o subconjunto) solo, para el plano: un proyecto de mentira con ese conjunto
 * (y los que une adentro), derecho si se arma boca abajo (showFlip).
 */
export function thumbForPart(def, a, cb) {
  const need = [];
  const add = (x) => {
    if (!x || need.includes(x)) return;
    for (const s of x.steps) if (s.assembly) add(def.assemblies.find((y) => y.id === s.assembly));
    need.push(x);
  };
  add(a);
  thumbFor({ id: `${def.id}@${a.id}`, assemblies: need, thumb: def.thumb || {}, restFlip: a.showFlip || 0 }, cb);
}

/** ¿El proyecto tiene miniatura 3D propia (y no una imagen fija)? */
export const has3DThumb = (def) => !!def.thumb;
