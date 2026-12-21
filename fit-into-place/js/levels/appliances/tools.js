// Herramientas nuevas del taller de ELECTRODOMÉSTICOS (se suman a la caja de ../carpentry/tools.js):
//   · rivet — remachadora pop: la pieza de chapa llega con sus remaches puestos a mano (la cabeza
//             apoyada en el agujero y el vástago asomando); la remachadora abraza cada vástago, aprieta
//             dos veces y lo corta con un ¡pop! La cabeza queda al ras. Dónde: def.rivetAt[id] = [[x, y]]
//             en el marco local de la pieza (como screwAt), siempre sobre chapa de verdad.
//   · seal  — pistola de silicona: recorre el cordón de la pieza (kit: beadPart) con la boquilla
//             inclinada hacia atrás y el cordón va saliendo detrás; el gatillo late con cada empujón.
// Las dos dejan la pieza exacta en su pose de armado (armado sin animación, quedan terminadas).
import * as THREE from 'three';
import { ease } from '../../live-kit.js';
import { registerTool, flatOf, surfaceAt } from '../carpentry/tools.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * Encuadre de la herramienta: la cámara de juego se centra en `c` (marco de la raíz) y se aleja o se
 * arrima para que una esfera de radio `R` (marco de la raíz) ocupe `fill` de la pantalla. Absoluto
 * (no depende de dónde estaba la cámara del zócalo anterior). Devuelve si cambió algo.
 */
export function frameTool(k, c, R, fill = 0.42) {
  const st = k.game.stage;
  const sc = k.root.matrixWorld.getMaxScaleOnAxis() || 1;
  const half = Math.tan((st.camera.fov * Math.PI) / 360) * Math.min(1, st.camera.aspect);
  const dist = (R * sc) / (half * fill);
  const D0 = st.baseCamPos.length() * (st.fitScale || 1);
  const mult = clamp(dist / D0 / st.zoomTarget, 0.35, 3);
  k.frameOn(c.toArray(), { zoom: mult, k: 1 });
  return true;
}

// ----------------------------------------------------------------- remaches
let RIVET_GEO = null;
// aluminio más oscuro que la chapa clara y que la nariz de acero: si no, el remache se pierde
const rivetMat = new THREE.MeshStandardMaterial({ color: 0x737d8f, roughness: 0.38, metalness: 0.55 });
const mandrelMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b4, roughness: 0.35, metalness: 0.8 });
function rivetGeos() {
  if (RIVET_GEO) return RIVET_GEO;
  // cabeza abombada (radio 1), apenas más ancha que el agujero; el vástago asoma por el centro
  const head = new THREE.LatheGeometry([[0, -0.02], [0.95, -0.02], [0.95, 0.07], [0.8, 0.24], [0.45, 0.34], [0, 0.36]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(Math.PI / 2);
  // el vástago (lo que agarra la remachadora) asoma corto y fino: no es un clavo, se corta al remachar
  const mandrel = new THREE.CylinderGeometry(0.13, 0.13, 1.5, 8).rotateX(Math.PI / 2).translate(0, 0, 1.0);
  // agujero: un disco oscuro apenas sobre la cara (con polygonOffset: no titila contra la chapa)
  const hole = new THREE.CircleGeometry(0.45, 16).translate(0, 0, 0.004);
  // el cuerpo del remache (el tubito que entra en el agujero) y la cabecita del vástago que asoma abajo:
  // se ven mientras la remachadora lo trae; al apoyarlo quedan adentro de la chapa
  const body = new THREE.CylinderGeometry(0.4, 0.4, 1.0, 14).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  const tip = new THREE.SphereGeometry(0.24, 10, 8).translate(0, 0, -1.02);
  RIVET_GEO = { head, mandrel, hole, body, tip };
  return RIVET_GEO;
}
const holeMat = new THREE.MeshBasicMaterial({ color: 0x23262f, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
/**
 * Estado de un remache: 'hole' (agujero vacío), 'carry' (en la nariz de la remachadora, con su vástago,
 * lift = cuánto falta para apoyar, en radios), 'set' (puesto: la cabeza al ras, sin vástago).
 */
function setRivet(rv, state, lift = 0) {
  rv.g.visible = state !== 'hole';
  rv.hole.visible = state === 'hole';
  rv.mandrel.visible = rv.body.visible = rv.tip.visible = state === 'carry';
  rv.mandrel.position.z = 0;
  rv.head.scale.set(1, 1, 1);
  rv.g.position.copy(rv.base).addScaledVector(rv.dir, state === 'carry' ? lift * rv.r : 0);
}
/** Remaches de una pieza en su marco local: list [{ p, d, r }]. La pieza llega con los agujeros vacíos (prep). */
export function attachRivets(mesh, list) {
  const G = rivetGeos();
  mesh.userData.rivets = (mesh.userData.rivets || []).concat(list.map(({ p, d = [0, 0, 1], r = 0.1 }) => {
    const g = new THREE.Group();
    g.name = 'tornillo'; // para las herramientas y las pruebas es un tornillo más (no se pisa con otros)
    const head = new THREE.Mesh(G.head, rivetMat), mandrel = new THREE.Mesh(G.mandrel, mandrelMat);
    const body = new THREE.Mesh(G.body, rivetMat), tip = new THREE.Mesh(G.tip, mandrelMat);
    for (const o of [head, mandrel, body, tip]) { o.castShadow = false; o.raycast = () => {}; g.add(o); }
    g.scale.setScalar(r);
    const base = new THREE.Vector3(...p), dir = new THREE.Vector3(...d).normalize();
    g.position.copy(base);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    mesh.add(g);
    // el agujero vacío donde va el remache (la pieza llega sin remaches: los trae la remachadora)
    const hole = new THREE.Mesh(G.hole, holeMat);
    hole.raycast = () => {}; hole.castShadow = false; hole.renderOrder = 1;
    hole.scale.setScalar(r); hole.position.copy(base); hole.quaternion.copy(g.quaternion);
    hole.name = 'agujero de remache';
    mesh.add(hole);
    return { g, base, dir, r, mandrel, head, hole, body, tip };
  }));
  // sin remachadora (la pieza se asienta sola, p. ej. al saltear): los remaches quedan puestos
  (mesh.userData.settle = mesh.userData.settle || []).push(() => { for (const rv of mesh.userData.rivets || []) setRivet(rv, 'set'); });
  return mesh;
}
function rivetPrep(mesh, def, id) {
  const at = def.rivetAt?.[id];
  if (!at?.length) return;
  const F = flatOf(mesh);
  const r = def.rivetR?.[id] ?? 0.13;
  attachRivets(mesh, at.map(([x, y]) => ({ p: [x, y, surfaceAt(mesh, x, y, F.z) ?? F.z], r })));
  for (const rv of mesh.userData.rivets || []) setRivet(rv, 'hole');
}

/** Remachadora pop (pinza de dos mangos naranjas, la nariz de acero a lo largo de Y). */
function rivetGun(k) {
  const g = new THREE.Group(); g.name = 'remachadora';
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d1de, roughness: 0.3, metalness: 0.7 });
  const body = new THREE.MeshStandardMaterial({ color: 0xff8a1e, roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f3d, roughness: 0.6 });
  const put = (parent, geo, mat, p = [0, 0, 0], rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.rotation.z = rz; o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; parent.add(o); return o; };
  // nariz de acero pavonado (oscura): el remache claro que trae en la punta se distingue
  const nose = new THREE.MeshStandardMaterial({ color: 0x3e4452, roughness: 0.35, metalness: 0.6 });
  put(g, new THREE.CylinderGeometry(0.06, 0.1, 0.3, 14), nose, [0, 0.15, 0]);        // nariz
  put(g, new THREE.CylinderGeometry(0.15, 0.15, 1.0, 16), body, [0, 0.8, 0]);         // cuerpo
  put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 16), dark, [0, 1.33, 0]);        // tapa
  // como se usa de verdad: la nariz abajo, sobre el remache, y los dos mangos subiendo desde la cabeza,
  // casi a lo largo del eje (no echados de costado, que la hacían ver dada vuelta)
  const arm = (L) => new THREE.BoxGeometry(L, 0.13, 0.15).translate(L / 2, 0, 0);
  const FA = 66 * Math.PI / 180; // mango fijo: 24° del eje
  put(g, arm(1.8), body, [0.1, 1.2, 0], FA);
  put(g, new THREE.BoxGeometry(0.62, 0.17, 0.19).translate(0.31, 0, 0), dark, [0.1 + Math.cos(FA) * 1.2, 1.2 + Math.sin(FA) * 1.2, 0], FA);
  // mango que se aprieta: articulado en la cabeza, del mismo lado, se abre hacia afuera
  const piv = new THREE.Group(); piv.position.set(0.14, 0.62, 0); g.add(piv);
  put(piv, arm(1.8), body);
  put(piv, new THREE.BoxGeometry(0.62, 0.17, 0.19).translate(1.2 + 0.31, 0, 0), dark);
  const OPEN = 0.62, SHUT = 0.98; // radianes: abierto (35°) · apretado (56°, casi junto al fijo, sin tocarlo)
  piv.rotation.z = OPEN;
  k.root.add(g);
  g.scale.setScalar(0.001);
  return {
    g,
    squeeze(u) { piv.rotation.z = OPEN + (SHUT - OPEN) * u; },
    dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); steel.dispose(); nose.dispose(); body.dispose(); dark.dispose(); },
  };
}

export function rivet() {
  return (k) => {
    const m = k.mesh;
    const list = m.userData.rivets || [];
    if (!list.length) return null;
    const gun = rivetGun(k);
    const quick = !k.first('rivet');
    const APP = quick ? 0.2 : 0.28, SQ = quick ? 0.22 : 0.3, GAP = 0.08;
    const per = APP + 2 * SQ + GAP;
    const t0 = 0.45; // baja despacio: se ve el remache en la punta antes de apoyarlo
    const dur = t0 + list.length * per + 0.35;
    // dónde va la nariz: sobre la cabeza, abrazando el vástago
    const noseOf = (rv, lift = 0) => k.inRoot(m, rv.base.clone().addScaledVector(rv.dir, rv.r * 0.37 + lift).toArray(), rv.dir.toArray());
    // de perfil: los mangos en el plano que mira a la cámara
    const camP = k.inRoot(k.game.stage.camera).p;
    const Y1 = new THREE.Vector3(0, 1, 0);
    // los mangos salen hacia donde no hay nada (una pared, un borde levantado): se prueban varios
    // giros alrededor de la nariz, empezando por el de perfil a la cámara
    const solids = [];
    k.root.updateWorldMatrix(true, true);
    k.root.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.tool) return; for (let q = o; q; q = q.parent) if (q.name === 'tornillo' || q.userData?.tool) return; solids.push(o); });
    const rc = new THREE.Raycaster();
    const toW = (p) => p.clone().applyMatrix4(k.root.matrixWorld);
    const orients = new Map();
    const orient = (a, p) => {
      const key = p.toArray().map((x) => x.toFixed(2)).join();
      if (orients.has(key)) return orients.get(key);
      const toCam = camP.clone().sub(p); toCam.addScaledVector(a, -toCam.dot(a));
      if (toCam.lengthSq() < 1e-6) toCam.set(0, 0, 1).addScaledVector(a, -a.z);
      const Z0 = toCam.normalize(), X0 = new THREE.Vector3().crossVectors(a, Z0).normalize();
      let pick = null, far = -1;
      for (const deg of [0, 180, 40, -40, 140, -140, 90, -90]) {
        const Xv = X0.clone().applyAxisAngle(a, deg * Math.PI / 180);
        let hit = Infinity;
        const Zs = new THREE.Vector3().crossVectors(Xv, a).normalize();
        for (const [h0, dx, dy, L, dz] of [[1.2, 0.41, 0.91, 2.0, 0], [0.62, 0.82, 0.57, 2.0, 0], [1.2, 0.41, 0.91, 2.0, 0.14], [1.2, 0.41, 0.91, 2.0, -0.14], [0.62, 0.82, 0.57, 2.0, 0.14], [0.62, 0.82, 0.57, 2.0, -0.14]]) {
          const o0 = p.clone().addScaledVector(a, h0 * s).addScaledVector(Zs, dz * s);
          const o = toW(o0), d = toW(o0.clone().addScaledVector(Xv, dx).addScaledVector(a, dy)).sub(o).normalize();
          rc.set(o, d); rc.far = L * s * (k.root.matrixWorld.getMaxScaleOnAxis() || 1);
          const hh = rc.intersectObjects(solids, false)[0];
          if (hh) hit = Math.min(hit, hh.distance);
        }
        if (hit === Infinity) { pick = Xv; break; }
        if (hit > far) { far = hit; pick = Xv; }
      }
      const Zv = new THREE.Vector3().crossVectors(pick, a).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(pick, a, Zv));
      orients.set(key, q);
      return q;
    };
    // tamaño: la remachadora mide como dos veces y media el ancho de la pieza, entre 0.5 y 0.9
    const span = Math.max(...list.map((rv) => rv.base.distanceTo(list[0].base)), 1);
    const u1 = k.inRoot(m, [1, 0, 0]).p.distanceTo(k.inRoot(m, [0, 0, 0]).p) || 1;
    const s = clamp(span * u1 * 0.35, 0.5, 1.25);
    // encuadre: todos los remaches con la remachadora encima
    k.root.updateWorldMatrix(true, false);
    const c = list.reduce((acc, rv) => acc.add(noseOf(rv).p), new THREE.Vector3()).multiplyScalar(1 / list.length);
    const Rr = Math.max(...list.map((rv) => noseOf(rv).p.distanceTo(c))) + 1.0 * s;
    const framed = frameTool(k, c.clone().addScaledVector(noseOf(list[0]).a, 0.5 * s), Rr, 0.86);
    const said = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; for (const rv of list) setRivet(rv, 'set'); gun.dispose(); if (framed) k.unframe(); };
    const place = (p, a, lift) => { gun.g.quaternion.copy(orient(a, p)); gun.g.position.copy(p).addScaledVector(a, lift); };
    // el remache viaja en la nariz de la remachadora (la cabeza asomando, el vástago adentro) hasta su agujero
    const _w = new THREE.Vector3();
    const carry = (rv) => {
      setRivet(rv, 'carry');
      gun.g.updateWorldMatrix(true, false);
      gun.g.getWorldPosition(_w); m.worldToLocal(_w);
      rv.g.position.copy(_w).addScaledVector(rv.dir, -0.37 * rv.r);
    };
    return {
      dur,
      update(t) {
        if (gone) return;
        gun.g.scale.setScalar(Math.max(0.001, s * Math.min(ease.inOut(t / 0.22), 1 - ease.inOut((t - (dur - 0.25)) / 0.25))));
        if (t < t0) { const n = noseOf(list[0]); place(n.p, n.a, 0.9 * (1 - ease.inOut(t / t0)) + 0.35); gun.squeeze(0); if (t > 0.12) carry(list[0]); return; } // (aparece con la remachadora ya grande)
        const i = clamp(Math.floor((t - t0) / per), 0, list.length - 1);
        const r = t - t0 - i * per;
        const rv = list[i], n = noseOf(rv);
        if (r < APP) {
          // llega desde arriba (o desde el remache anterior), con la nariz tragándose el vástago
          const from = i ? noseOf(list[i - 1]) : null;
          const u = ease.inOut(r / APP);
          if (from) { const p = from.p.clone().addScaledVector(from.a, 0.35).lerp(n.p.clone().addScaledVector(n.a, 0.35), u); place(p, n.a, -0.35 * u); }
          else place(n.p, n.a, 0.35 * (1 - u));
          gun.squeeze(0);
          // (el anterior ya quedó puesto; este llega en la nariz)
          if (i) setRivet(list[i - 1], 'set');
          carry(rv);
        } else if (r < APP + 2 * SQ) {
          const j = r - APP < SQ ? 0 : 1, v = (r - APP - j * SQ) / SQ;
          gun.squeeze(Math.sin(Math.PI * clamp(v * 1.15, 0, 1)));
          place(n.p, n.a, 0);
          // el remache, apoyado en su agujero; el vástago se va metiendo en la nariz con cada apretón
          // y en el segundo se corta (adentro de la remachadora)
          if (!said.has(i + 'pop')) {
            setRivet(rv, 'carry', 0);
            rv.mandrel.position.z = (j + clamp(v * 1.6, 0, 1)) / 2 * 0.8;
          }
          const au = k.game.audio;
          if (!said.has(i + 's' + j)) { said.add(i + 's' + j); if (au && au.ok && au.ctx) au._noise(au.ctx.currentTime + 0.005, 0.12, 'lowpass', 900, 0.8, 0.05 * (au.volume ?? 1), 0.1); }
          if (j === 1 && v > 0.62 && !said.has(i + 'pop')) {
            said.add(i + 'pop');
            k.sound.latch(0, 1.2); k.sound.clink(0.01, 0.6);
            setRivet(rv, 'set');
            rv.head.scale.set(1.08, 1.08, 0.85); // la cabeza asienta
            k.dust([n.p.toArray()], { dir: n.a.toArray(), n: 3, color: '#DDE3EE', speed: 1.4, size: 0.12 });
          }
        } else {
          setRivet(rv, 'set');
          gun.squeeze(0);
          place(n.p, n.a, i === list.length - 1 ? 0.6 * ease.inOut((r - APP - 2 * SQ) / 0.3) : 0.35 * ease.inOut((r - APP - 2 * SQ) / GAP));
        }
      },
      end: bye,
    };
  };
}

// ----------------------------------------------------------------- silicona
function caulkGun(k) {
  const g = new THREE.Group(); g.name = 'pistola de silicona';
  const tube = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.35 });
  const nozzle = new THREE.MeshStandardMaterial({ color: 0xe9edf5, roughness: 0.3, transparent: true, opacity: 0.92 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.4, metalness: 0.2 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9d1de, roughness: 0.3, metalness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2f3d, roughness: 0.6 });
  const put = (parent, geo, mat, p = [0, 0, 0]) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; parent.add(o); return o; };
  put(g, new THREE.CylinderGeometry(0.03, 0.1, 0.5, 12), nozzle, [0, 0.25, 0]);   // boquilla (la punta en el origen)
  put(g, new THREE.CylinderGeometry(0.13, 0.16, 0.12, 14), tube, [0, 0.55, 0]);
  put(g, new THREE.CylinderGeometry(0.28, 0.28, 1.3, 18), tube, [0, 1.26, 0]);        // cartucho
  put(g, new THREE.CylinderGeometry(0.32, 0.32, 0.1, 18), frame, [0, 0.62, 0]);     // aro de adelante
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.06, 1.3, 0.06), frame, [sx * 0.31, 1.26, 0]); // varillas
  put(g, new THREE.BoxGeometry(0.7, 0.14, 0.36), frame, [0, 1.96, 0]);               // culata
  put(g, new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), steel, [0, 2.45, 0]);         // vástago del émbolo
  put(g, new THREE.BoxGeometry(0.16, 0.06, 0.36), steel, [0, 2.9, 0]);
  // empuñadura y gatillo, colgando del lado +X
  put(g, new THREE.BoxGeometry(0.95, 0.24, 0.26).translate(0.47, 0, 0), dark, [0.3, 1.88, 0]);
  const trig = new THREE.Group(); trig.position.set(0.32, 1.68, 0); g.add(trig);
  put(trig, new THREE.BoxGeometry(0.8, 0.12, 0.18).translate(0.4, 0, 0), frame);
  k.root.add(g);
  g.scale.setScalar(0.001);
  return {
    g,
    pull(u) { trig.rotation.z = 0.3 - 0.25 * u; },
    dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); [tube, nozzle, frame, steel, dark].forEach((x) => x.dispose()); },
  };
}

export function seal() {
  return (k) => {
    const m = k.mesh, C = m.userData.bead;
    if (!C) return null;
    const gun = caulkGun(k);
    const quick = !k.first('seal');
    const T0 = 0.45, run = clamp(1.4 + C.length * (quick ? 0.16 : 0.2), 1.6, 4.2), tail = 0.45;
    const dur = T0 + run + tail;
    C.set(0);
    const u1 = k.inRoot(m, [1, 0, 0]).p.distanceTo(k.inRoot(m, [0, 0, 0]).p) || 1;
    const s = clamp(C.length * u1 * 0.1, 0.6, 1.0);
    const at = (e) => {
      const p = C.curve.getPointAt(clamp(e, 0, 1)), tg = C.curve.getTangentAt(clamp(e, 0.0001, 0.9999));
      const P = k.inRoot(m, p.toArray(), C.up.toArray());
      const T = k.inRoot(m, p.clone().add(tg).toArray()).p.sub(P.p).normalize();
      return { p: P.p, up: P.a.clone().normalize(), tg: T };
    };
    // (ver orient); la culata hacia arriba
    // de costado a la cámara: la pistola se recuesta hacia el lado contrario al que mira la cámara (y un
    // poco hacia atrás del avance), lo justo para quedar atravesada en pantalla y no de punta
    const camR = k.inRoot(k.game.stage.camera).p;
    // centro del cordón (en un cordón cerrado, la pistola se recuesta hacia AFUERA de él: hacia adentro
    // cruzaba la pieza que rodea, p. ej. el vaso entero de la licuadora)
    const mid = new THREE.Vector3();
    for (let i = 0; i < 24; i++) mid.add(at(i / 24).p);
    mid.multiplyScalar(1 / 24);
    const orient = (q) => {
      const v = q.p.clone().sub(camR).normalize();
      const w = v.clone().addScaledVector(q.up, -v.dot(q.up));
      if (C.closed) {
        const o = q.p.clone().sub(mid); o.addScaledVector(q.up, -o.dot(q.up));
        if (o.lengthSq() > 1e-6) { o.normalize(); w.normalize().multiplyScalar(0.35).add(o); }
      }
      if (w.lengthSq() < 1e-4) w.copy(q.tg).negate();
      w.normalize().addScaledVector(q.tg, -0.25).normalize();
      const th = clamp(Math.atan2(-q.up.dot(v), w.dot(v)), 0.6, 1.15);
      const a = q.up.clone().multiplyScalar(Math.cos(th)).addScaledVector(w, Math.sin(th)).normalize();
      const Xv = q.up.clone().addScaledVector(a, -q.up.dot(a)).normalize(); // la empuñadura hacia afuera de la cara
      const Zv = new THREE.Vector3().crossVectors(Xv, a).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xv, a, Zv));
    };
    // encuadre: el cordón entero con la pistola encima
    k.root.updateWorldMatrix(true, false);
    const ctr = new THREE.Vector3();
    const pts = Array.from({ length: 13 }, (_, i) => at(i / 12).p);
    pts.forEach((p) => ctr.add(p)); ctr.multiplyScalar(1 / pts.length);
    const Rb = Math.max(...pts.map((p) => p.distanceTo(ctr))) + 0.8 * s;
    const framed = frameTool(k, ctr, Rb, 0.7);
    let gone = false, lastClick = -1;
    const bye = () => { if (gone) return; gone = true; C.set(1); gun.dispose(); if (framed) k.unframe(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        gun.g.scale.setScalar(Math.max(0.001, s * Math.min(ease.inOut(t / 0.3), 1 - ease.inOut((t - (dur - 0.3)) / 0.3))));
        const u = clamp((t - T0) / run, 0, 1);
        const e = u; // parejo: el cordón sale con el mismo grosor de punta a punta
        C.set(e);
        const q = at(e);
        const lift = t < T0 ? 0.5 * (1 - ease.inOut(t / T0)) : u >= 1 ? 0.6 * ease.inOut((t - T0 - run) / tail) : 0;
        gun.g.quaternion.copy(orient(q));
        gun.g.position.copy(q.p).addScaledVector(q.up, C.r * u1 * 0.9 + lift);
        // gatillo: un apretón cada 0.4 s mientras corre
        const ph = t > T0 && u < 1 ? ((t - T0) / 0.4) % 1 : 0;
        gun.pull(Math.sin(Math.PI * ph));
        const n = Math.floor((t - T0) / 0.4);
        if (t > T0 && u < 1 && n !== lastClick) {
          lastClick = n;
          k.sound.screw(0, 2, 0.04, 0.6);
          const au = k.game.audio;
          if (au && au.ok && au.ctx) au._noise(au.ctx.currentTime + 0.01, 0.3, 'lowpass', 600, 0.7, 0.025 * (au.volume ?? 1), 0.25);
        }
      },
      end: bye,
    };
  };
}

registerTool('rivet', rivet, rivetPrep);
registerTool('seal', seal, (mesh) => { mesh.userData.bead?.set(0); });
