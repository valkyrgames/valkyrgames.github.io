// Tornillos de verdad, compartidos por la carpintería: mallas aparte que llegan flojas y entran
// girando con el destornillador (máquina viva). Armado sin animación, quedan al ras.
import * as THREE from 'three';
import { frameMatrix } from '../../parts.js';
import { ease } from '../../live-kit.js';
import { WOOD } from './wood.js';
import { solidsIn, clash, isToolGroup } from '../../tool-clash.js';

// Los herrajes (bisagras, cierre, manijas) traen sus tornillos como mallas aparte: así pueden
// llegar flojos y entrar girando con el destornillador (máquina viva). Armado sin animación, quedan
// al ras como siempre.
let SCREW_GEO = null;
const screwMat = new THREE.MeshStandardMaterial({ color: WOOD.screw, roughness: 0.35, metalness: 0.5 });
const slotMat = new THREE.MeshStandardMaterial({ color: 0x3c4150, roughness: 0.6 });
function screwGeos() {
  if (SCREW_GEO) return SCREW_GEO;
  const head = new THREE.LatheGeometry([[0, -0.01], [1, -0.01], [1, 0.15], [0.65, 0.4], [0, 0.5]].map(([r, h]) => new THREE.Vector2(r, h)), 20).rotateX(Math.PI / 2);
  const shaft = new THREE.CylinderGeometry(0.38, 0.3, 4, 10).rotateX(Math.PI / 2).translate(0, 0, -2);
  const slot = new THREE.BoxGeometry(1.5, 0.22, 0.12).translate(0, 0, 0.45);
  // tornillo Allen (cabeza cilíndrica con hexágono hundido): mecánica
  const cap = new THREE.LatheGeometry([[0, -0.01], [1, -0.01], [1, 0.5], [0.9, 0.6], [0.62, 0.6], [0.62, 0.44], [0, 0.44]].map(([r, h]) => new THREE.Vector2(r, h)), 24).rotateX(Math.PI / 2);
  // el hexágono queda hundido en la cabeza, bien separado del fondo y del borde (sin caras casi juntas que titilen)
  const hex = new THREE.CylinderGeometry(0.46, 0.46, 0.1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.47);
  SCREW_GEO = { head, shaft, slot, cap, hex };
  return SCREW_GEO;
}
const capMat = new THREE.MeshStandardMaterial({ color: 0x4a5160, roughness: 0.35, metalness: 0.65 });
const hexMat = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.7 });
/** Mallas de un tornillo: común (cabeza gota con ranura) o Allen (cabeza cilíndrica, hexágono hundido). */
function screwMeshes(G, kind) {
  return kind === 'allen' ? [[G.cap, capMat], [G.shaft, capMat], [G.hex, hexMat]] : [[G.head, screwMat], [G.shaft, screwMat], [G.slot, slotMat]];
}
/** Tornillos hijos de una pieza. P, n, ref: los de su enchufe (como woodPart); list: [{ p, d, r }]. */
export function attachScrews(mesh, P, n, ref, list) {
  const Fi = frameMatrix([0, 0, 0], n, ref).invert();
  const G = screwGeos();
  mesh.userData.screws = list.map(({ p, d, r = 0.1 }) => {
    const g = new THREE.Group();
    g.name = 'tornillo';
    for (const [geo, mat] of [[G.head, screwMat], [G.shaft, screwMat], [G.slot, slotMat]]) { const m = new THREE.Mesh(geo, mat); m.castShadow = false; if (geo === G.shaft) m.name = 'cana'; g.add(m); }
    g.scale.setScalar(r); // radio de la cabeza = r (la geometría tiene radio 1)
    const base = new THREE.Vector3(p[0] - P[0], p[1] - P[1], p[2] - P[2]).applyMatrix4(Fi);
    const dir = new THREE.Vector3(...d).transformDirection(Fi);
    const sc = { g, base, dir, r };
    fitShaft(mesh, sc);
    setScrew(sc, 0, 0);
    mesh.add(g);
    return sc;
  });
  return mesh;
}
/** Tornillos hijos de una pieza, dados en el marco local de la malla. list: [{ p, d, r }]. */
export function attachLocal(mesh, list, kind = 'screw') {
  const G = screwGeos();
  const prev = mesh.userData.screws || [];
  mesh.userData.screws = prev.concat(list.map(({ p, d = [0, 0, 1], r = 0.1 }) => {
    const g = new THREE.Group();
    g.name = 'tornillo';
    g.userData.kind = kind;
    for (const [geo, mat] of screwMeshes(G, kind)) { const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.raycast = () => {}; if (geo === G.shaft) m.name = 'cana'; g.add(m); }
    g.scale.setScalar(r);
    const sc = { g, base: new THREE.Vector3(...p), dir: new THREE.Vector3(...d).normalize(), r };
    fitShaft(mesh, sc);
    setScrew(sc, 0, 0);
    mesh.add(g);
    return sc;
  }));
  return mesh;
}
/**
 * La caña no puede salir por el otro lado de la pieza (una base de monitor finita, una chapa): se mide
 * cuánta pieza hay debajo de la cabeza, a lo largo del tornillo, y la caña se acorta a eso.
 */
const _ray = new THREE.Raycaster();
const _probe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
function fitShaft(mesh, sc) {
  const cana = sc.g.children.find((m) => m.name === 'cana');
  if (!cana || !mesh.geometry) return;
  const tmp = new THREE.Mesh(mesh.geometry, _probe);
  const o = sc.base.clone().addScaledVector(sc.dir, -0.01);
  _ray.set(o, sc.dir.clone().negate());
  _ray.near = 0; _ray.far = 4 * sc.r + 0.05;
  const hit = _ray.intersectObject(tmp, false)[0];
  if (!hit) return; // sin cara debajo dentro del largo: el tornillo entra en lo que hay abajo (la otra pieza)
  // (la primera cara que cruza es la de atrás de la pieza: la caña termina un poco antes)
  sc.cana = cana;
  sc.fit = Math.max(0.3 * sc.r, hit.distance - 0.02);
}
const _zq = new THREE.Quaternion(), _sq = new THREE.Quaternion(), _Z = new THREE.Vector3(0, 0, 1);
/** h: cuánto sobresale (0 = al ras); spin: giro en grados. */
export function setScrew(sc, h, spin) {
  // (mientras está flojo, la caña alcanza para no dejar la cabeza flotando; ajustado, no asoma atrás)
  if (sc.cana) sc.cana.scale.z = Math.min(1, Math.max(sc.fit, h + 0.03) / (4 * sc.r));
  sc.g.position.copy(sc.base).addScaledVector(sc.dir, h);
  sc.g.quaternion.copy(_zq.setFromUnitVectors(_Z, sc.dir)).multiply(_sq.setFromAxisAngle(_Z, spin * Math.PI / 180));
}
export const LOOSE = 0.34; // cuánto sobresalen los tornillos flojos
/** La pieza llega con los tornillos flojos (puestos a mano, sin ajustar). */
// tornillos chiquitos (herramientas a escala): sobresalen en proporción, sin que la cabeza quede flotando sobre la caña
const looseOf = (sc) => (sc.r < 0.065 ? sc.r * 3.4 : LOOSE);
export function looseScrews(mesh) { (mesh.userData.screws || []).forEach((sc, i) => setScrew(sc, looseOf(sc), 40 + i * 70)); }

/**
 * Tornillos: el destornillador llega al primero, lo ajusta (gira y baja hasta quedar al ras), pasa
 * al siguiente y se va. Los tornillos llegaron flojos (livePrep: looseScrews).
 */
export function screwIn(k, { allen = false, len = 1.9, follow = 0 } = {}) { // follow: la cámara se arrima a cada tornillo (zoom relativo), para tapas grandes con la cámara lejos
  const screws = (k.mesh.userData.screws || []).filter((sc) => (sc.g.userData.kind === 'allen') === allen);
  if (!screws.length) return null;
  const sd = allen ? allenKey(k, len) : k.screwdriver();
  sd.scale(0.001);
  // el primer herraje se atornilla con calma; los siguientes, más rápido
  const quick = !k.first(allen ? 'allen' : 'screws');
  const APP = quick ? 0.16 : 0.22, DRIVE = quick ? 0.38 : 0.6, GAP = quick ? 0.06 : 0.12;
  const tipOf = (sc, h) => k.inRoot(sc.g.parent, sc.base.clone().addScaledVector(sc.dir, h + sc.r * (allen ? 0.45 : 0.5)).toArray(), sc.dir.toArray());
  let last = null;
  const said = new Set();
  // si algún tornillo (con el destornillador encima) queda fuera de cuadro, la cámara se abre lo justo
  const camO = k.game.stage.camera;
  k.root.updateWorldMatrix(true, false);
  const ndc = (p) => { const w = p.clone().applyMatrix4(k.root.matrixWorld).project(camO); return w.z > 1 ? 9 : Math.max(Math.abs(w.x), Math.abs(w.y)); };
  // (el destornillador entero: la punta y la cabeza del mango, 2.75 más arriba; el primero llega bajando)
  const TS = k.TS || 1; // herramientas a escala del nivel
  const reachL = (allen ? len + 0.6 : 2.8) * TS;
  // (la llave Allen además barre su manija alrededor del eje: se mira el círculo que hace arriba)
  const sweep = (to) => { if (!allen) return 0; const s1 = new THREE.Vector3(1, 0, 0).addScaledVector(to.a, -to.a.x); if (s1.lengthSq() < 1e-3) s1.set(0, 1, 0).addScaledVector(to.a, -to.a.y); s1.normalize(); const s2 = new THREE.Vector3().crossVectors(to.a, s1); const top = to.p.clone().addScaledVector(to.a, (len + 0.16) * TS); return Math.max(...[s1, s2, s1.clone().negate(), s2.clone().negate()].map((d) => ndc(top.clone().addScaledVector(d, 1.0 * TS)))); };
  const best = Math.max(...screws.map((sc, i) => { const to = tipOf(sc, looseOf(sc)); return Math.max(ndc(to.p), ndc(to.p.clone().addScaledVector(to.a, reachL + (i ? 0 : 0.4 * TS))), sweep(to)); }));
  const zf = follow ? 1 : best > 0.85 ? Math.min(3.2, best / 0.72) : 1;
  // seguir: la cámara va de tornillo en tornillo, cerca (se ve la herramienta trabajando)
  const st = k.game.stage, mW = k.mesh.getWorldPosition(new THREE.Vector3());
  let fo0 = null, onI = -1;
  const look = (i) => {
    if (!follow || onI === i) return;
    onI = i;
    if (!fo0) { fo0 = st.focusOffset.clone(); k.zoom(follow); }
    const to = tipOf(screws[i], 0);
    const pW = to.p.clone().addScaledVector(to.a, 0.6 * TS).applyMatrix4(k.root.matrixWorld);
    st.focusOffset.copy(fo0).add(pW.sub(mW));
  };
  if (zf > 1) {
    // centrada en los tornillos (p. ej. las cuatro esquinas de una tapa grande) y abierta lo justo
    const c = screws.reduce((s, sc) => { const to = tipOf(sc, 0); return s.add(to.p).addScaledVector(to.a, 1.0 * TS); }, new THREE.Vector3()).multiplyScalar(1 / screws.length);
    k.frameOn(c.toArray(), { zoom: Math.max(1.05, zf * 0.8), k: 1 });
  }
  // de un tornillo al otro: si en línea recta pasaría por adentro de la pieza (un domo, una pared, la
  // lama de un respaldo entre los dos tornillos), salta en arco por arriba o la rodea por un costado,
  // lo justo
  const sdG = [...k.root.children].reverse().find((c) => isToolGroup(c));
  const hop = screws.map(() => ({ H: 0, L: 0, side: new THREE.Vector3() }));
  const hopOf = (u) => Math.min(1, 3 * u, 3 * (1 - u)); // sube, cruza alto y baja
  const along = (i, fr, to, u) => { const h = hop[i]; return fr.p.clone().lerp(to.p, u).addScaledVector(to.a, h.H * TS * hopOf(u)).addScaledVector(h.side, h.L * TS * Math.sin(Math.PI * u)); };
  if (sdG && screws.length > 1) {
    const solids = solidsIn(k.root);
    sd.scale(1);
    for (let i = 1; i < screws.length; i++) {
      const fr = tipOf(screws[i - 1], 0); fr.p.addScaledVector(fr.a, 0.25 * TS);
      const to = tipOf(screws[i], looseOf(screws[i]));
      const side = new THREE.Vector3().crossVectors(to.a, to.p.clone().sub(fr.p));
      if (side.lengthSq() < 1e-8) side.set(1, 0, 0); side.normalize();
      // (la cámara: primero el costado que da hacia ella, así el destornillador pasa por delante)
      const cam = k.inRoot(k.game.stage.camera).p;
      if (side.dot(cam.sub(fr.p)) < 0) side.negate();
      let bn = Infinity, best = null;
      for (const [H, L] of [[0, 0], [0.5, 0], [1, 0], [1.6, 0], [0.4, 1], [0.4, -1], [0.4, 1.7], [0.4, -1.7], [2.4, 0], [0.6, 2.6], [0.6, -2.6], [3.5, 0], [5, 0]]) {
        hop[i].H = H; hop[i].L = L; hop[i].side.copy(side);
        let n = 0;
        for (const u of [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) { sd.set(along(i, fr, to, u), to.a, 0); n += clash(sdG, solids, { stopAt: bn - n }); if (n >= bn) break; }
        if (n < bn) { bn = n; best = [H, L]; }
        if (!bn) break;
      }
      hop[i].H = best[0]; hop[i].L = best[1];
    }
    sd.scale(0.001);
  }
  const t0 = zf > 1.3 ? 0.55 : 0.2; // si la cámara se abre mucho, el destornillador espera que llegue
  const slot = (i) => t0 + i * (APP + DRIVE + GAP);
  const dur = slot(screws.length) + 0.3;
  return {
    dur,
    update(t) {
      sd.scale(Math.min(ease.inOut((t - t0 + 0.2) / 0.2), 1 - ease.inOut((t - (dur - 0.25)) / 0.25)));
      if (t < slot(0)) { // aparece ya en su lugar: arriba del primer tornillo, bajando (sin pasar por el medio)
        const to = tipOf(screws[0], looseOf(screws[0]));
        sd.set(to.p.clone().addScaledVector(to.a, (1.2 + 0.6 * (1 - ease.inOut(t / slot(0)))) * TS), to.a, 0);
      }
      if (follow) { let i = 0; while (i < screws.length - 1 && t > slot(i + 1) - 0.1) i++; look(i); }
      for (let i = 0; i < screws.length; i++) {
        const sc = screws[i], a = slot(i), b = a + APP, c = b + DRIVE;
        if (t < a || t >= c + GAP && i < screws.length - 1) continue;
        if (t < b) { // se acerca (desde arriba del tornillo, o desde el anterior)
          const to = tipOf(sc, looseOf(sc));
          const from = last || { p: to.p.clone().addScaledVector(to.a, 1.2 * TS), a: to.a };
          const u = ease.inOut((t - a) / APP);
          sd.set(last ? along(i, from, to, u) : from.p.clone().lerp(to.p, u), to.a, 0);
        } else if (t < c) { // ajusta: 3 vueltas, baja hasta el ras
          const u = (t - b) / DRIVE;
          const h = looseOf(sc) * (1 - ease.inOut(u));
          const spin = 40 + i * 70 + 1080 * ease.inOut(u);
          setScrew(sc, h, spin);
          const tip = tipOf(sc, h);
          sd.set(tip.p, tip.a, allen ? spin - 40 - i * 70 : spin);
          if (!said.has(i)) { said.add(i); k.sound.screw(0, 9, DRIVE / 9, 0.9); }
        } else { // ajustado: queda al ras
          setScrew(sc, 0, 0);
          last = tipOf(sc, 0);
          last.p.addScaledVector(last.a, 0.25 * TS);
          if (!said.has('end' + i)) { said.add('end' + i); k.sound.clink(0, 0.35); }
          if (i === screws.length - 1) { // se retira
            const u = ease.inOut((t - c) / 0.3);
            sd.set(last.p.clone().addScaledVector(last.a, u * 0.9 * TS), last.a, 0);
          }
        }
      }
    },
    end() { for (const sc of screws) setScrew(sc, 0, 0); sd.dispose(); if (zf > 1) k.unframe(); if (fo0) { st.focusOffset.copy(fo0); k.unzoom(); } },
  };
}


/**
 * Llave Allen (L hexagonal): el brazo largo entra en el hexágono del tornillo (a lo largo del eje) y el
 * corto hace de manija: al girar, la manija da vueltas arriba (el giro rápido de un mecánico). Misma
 * interfaz que el destornillador del kit: set(punta, eje, giro°), scale(s), dispose().
 */
export function allenKey(k, LONG = 1.9) {
  const black = new THREE.MeshStandardMaterial({ color: 0x2a2e38, roughness: 0.35, metalness: 0.7 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0xff8a1f, roughness: 0.5 });
  const g = new THREE.Group(); g.name = 'llave allen';
  const SHORT = 0.8, R = 0.065;
  const add = (geo, mat, p, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.rotation.z = rz; o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(R, R, LONG, 6), black, [0, LONG / 2, 0]);                     // brazo largo (entra en el tornillo)
  add(new THREE.TorusGeometry(0.16, R, 6, 10, Math.PI / 2), black, [0.16, LONG, 0], Math.PI / 2); // codo
  add(new THREE.CylinderGeometry(R, R, SHORT, 6), black, [0.16 + SHORT / 2, LONG + 0.16, 0], Math.PI / 2); // brazo corto
  add(new THREE.CylinderGeometry(R * 2.1, R * 2.1, SHORT * 0.62, 12), sleeve, [0.2 + SHORT * 0.6, LONG + 0.16, 0], Math.PI / 2); // funda de goma
  k.root.add(g);
  const q = new THREE.Quaternion(), qs = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  return {
    set(tip, axis, spinDeg = 0) { g.position.copy(tip); q.setFromUnitVectors(Y, axis); g.quaternion.copy(q).multiply(qs.setFromAxisAngle(Y, (spinDeg * Math.PI) / 180)); },
    scale(s) { g.scale.setScalar(Math.max(0.001, s) * (k.TS || 1)); },
    dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); black.dispose(); sleeve.dispose(); },
  };
}
