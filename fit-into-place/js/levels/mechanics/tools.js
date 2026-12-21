// Herramientas nuevas del taller de MECÁNICA (se suman a la caja de ../carpentry/tools.js):
//   · allen  — llave Allen: la pieza llega con sus tornillos de cabeza cilíndrica flojos; el brazo
//              largo de la L entra en el hexágono y la manija corta da vueltas arriba hasta dejarlos al
//              ras. Dónde: def.allenAt[id] = [[x, y, r?]] (marco local de la pieza, como screwAt).
//   · pump   — inflador: se apoya al lado de la rueda, la manguera se calza en la válvula y el émbolo
//              baja cuatro veces; el manómetro sube y el neumático se infla (crece apenas desde su
//              centro). Opciones: { at: válvula (local), dir: hacia dónde mira la válvula (local),
//              hub: centro de la rueda (local), axis: eje de la rueda (local) }.
// Todas dejan la pieza exacta en su pose de armado (armado sin animación, quedan terminadas).
import * as THREE from 'three';
import { ease } from '../../live-kit.js';
import { registerTool, autoScrews, mountedOn } from '../carpentry/tools.js';
import { looseScrews, screwIn } from '../carpentry/screws.js';
import { frameTool } from '../appliances/tools.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const toolMesh = (o) => { o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; return o; };

/** Dirección de costado en pantalla, perpendicular a `ax`, hacia el lado de `pref` si se puede. */
function sideways(k, p, ax, pref = null) {
  const cam = k.inRoot(k.game.stage.camera).p.sub(p).normalize();
  const s = new THREE.Vector3().crossVectors(ax, cam);
  if (s.lengthSq() < 1e-4) s.set(1, 0, 0).addScaledVector(ax, -ax.x);
  s.normalize();
  if (pref && s.dot(pref) < 0) s.negate();
  return s;
}

// ----------------------------------------------------------------- llave Allen
function allenPrep(mesh, def, id) {
  autoScrews(mesh, def.allenAt?.[id], def.allenAt?.[id] ? null : mountedOn(def, id, mesh), 'allen', def.toolScale || 1);
  looseScrews(mesh);
}
export const allen = ({ len = 1.9, follow = 0 } = {}) => (k) => screwIn(k, { allen: true, len, follow });

// ----------------------------------------------------------------- inflador
/**
 * Inflador de pie: cilindro amarillo parado sobre su pie, manija en T que sube y baja, manómetro y
 * manguera negra hasta la válvula.
 */
export function pump({ at = [0, 0, 0], dir = [1, 0, 0], hub = null, axis = null, hose: hoseL = null, strokes = 4, gap = 1.9 } = {}) {
  return (k) => {
    const m = k.mesh;
    const V = k.inRoot(m, at, dir);
    const vd = V.a.clone().normalize();
    // el inflador se para en el piso del aparato (lo más bajo de la raíz), afuera de su huella, al lado
    // de la válvula y del lado de la cámara (que no quede tapado)
    // "arriba" = el eje de la raíz que más apunta hacia arriba en pantalla (un aparato dado vuelta para
    // armarlo desde abajo: el inflador igual se para derecho, sobre lo que en pantalla es el piso)
    const camQ = k.game.stage.camera.getWorldQuaternion(new THREE.Quaternion());
    k.root.updateWorldMatrix(true, false);
    const sUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camQ).transformDirection(k.root.matrixWorld.clone().invert());
    const ai = [0, 1, 2].reduce((best, i) => (Math.abs(sUp.getComponent(i)) > Math.abs(sUp.getComponent(best)) ? i : best), 1);
    const sg = Math.sign(sUp.getComponent(ai)) || 1;
    const up = new THREE.Vector3().setComponent(ai, sg);
    const B = boxOf(k), floor = sg > 0 ? B.min.getComponent(ai) : B.max.getComponent(ai);
    const onFloor = (v, h = 0) => v.setComponent(ai, floor + sg * h);
    const flat = (v) => v.setComponent(ai, 0);
    const camP0 = k.inRoot(k.game.stage.camera).p;
    const toCam = flat(camP0.clone().sub(V.p)).normalize();
    let foot = null, bestS = Infinity;
    for (const hi of [0, 1, 2].filter((i) => i !== ai)) for (const sd of [1, -1]) {
      const f = onFloor(V.p.clone());
      f.setComponent(hi, sd > 0 ? Math.max(B.max.getComponent(hi), V.p.getComponent(hi)) + gap : Math.min(B.min.getComponent(hi), V.p.getComponent(hi)) - gap);
      const d = flat(f.clone().sub(V.p));
      const sc = d.length() - 2.5 * d.normalize().dot(toCam) + (Math.abs(d.dot(toCam)) > 0.8 ? 1.5 : 0); // cerca, de cara a la cámara, y no justo delante
      if (sc < bestS) { bestS = sc; foot = f; }
    }
    const H = 2.4; // alto del cilindro
    // encuadre: la válvula, el inflador entero (con la manija arriba) y la manguera
    const top = foot.clone().addScaledVector(up, H + 1.4);
    const sph = new THREE.Sphere().setFromPoints([V.p, foot, top, onFloor(V.p.clone())]);
    frameTool(k, sph.center, sph.radius, 0.66);
    const g = new THREE.Group(); g.name = 'inflador';
    const yel = new THREE.MeshStandardMaterial({ color: 0xffc21f, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x24262e, roughness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9d1de, roughness: 0.3, metalness: 0.7 });
    const face = new THREE.MeshStandardMaterial({ color: 0xf6f7fb, roughness: 0.5 });
    const red = new THREE.MeshStandardMaterial({ color: 0xe23a3a, roughness: 0.45 });
    const add = (parent, geo, mat, p) => { const o = toolMesh(new THREE.Mesh(geo, mat)); o.position.set(...p); parent.add(o); return o; };
    // marco del inflador: Y arriba, X hacia la válvula (horizontal), Z hacia la cámara (el manómetro se ve)
    const toV = flat(V.p.clone().sub(foot)); if (toV.lengthSq() < 1e-6) toV.copy(toCam).negate(); toV.normalize();
    const Zb = new THREE.Vector3().crossVectors(toV, up).normalize();
    if (Zb.dot(camP0.clone().sub(foot)) < 0) { Zb.negate(); }
    const Xb = new THREE.Vector3().crossVectors(up, Zb).normalize();
    const body = new THREE.Group(); body.name = 'cuerpo';
    body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xb, up, Zb));
    g.add(body);
    add(body, new THREE.BoxGeometry(1.3, 0.12, 0.42), dark, [0, 0.06, 0]);                       // pie (apoyado en el piso)
    add(body, new THREE.CylinderGeometry(0.24, 0.26, H, 18), yel, [0, 0.12 + H / 2, 0]);          // cilindro
    add(body, new THREE.CylinderGeometry(0.27, 0.27, 0.14, 18), dark, [0, 0.12 + H, 0]);          // tapa
    add(body, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 22).rotateX(Math.PI / 2), face, [0, 0.8, 0.3]); // manómetro
    add(body, new THREE.TorusGeometry(0.3, 0.035, 6, 22), dark, [0, 0.8, 0.35]);
    const needle = add(body, new THREE.BoxGeometry(0.035, 0.24, 0.02).translate(0, 0.11, 0), red, [0, 0.8, 0.37]);
    const rod = new THREE.Group(); body.add(rod);
    add(rod, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), steel, [0, 0.12 + H + 0.55, 0]);      // vástago
    add(rod, new THREE.CylinderGeometry(0.09, 0.09, 1.3, 12).rotateZ(Math.PI / 2), dark, [0, 0.12 + H + 1.1, 0]); // manija en T
    // manguera (marco de la raíz, relativa al pie): sale del pie, corre por el piso y sube a la válvula
    const tipP = V.p.clone().addScaledVector(vd, 0.36);
    // hose: por dónde llega la manguera a la válvula (una válvula que mira hacia el cubo: de costado)
    const hd = hoseL ? k.inRoot(m, at, hoseL).a.normalize() : vd;
    const out = tipP.clone().addScaledVector(hd, 0.6);
    const from = onFloor(foot.clone().addScaledVector(toV, 0.3), 0.25);
    const low = onFloor(from.clone().lerp(out, 0.5), 0.07);
    const hOut = sg * (out.getComponent(ai) - floor);
    const pts = [from, onFloor(from.clone().addScaledVector(toV, 0.3), 0.08), low, onFloor(out.clone(), Math.max(0.3, hOut / 2)), out, tipP];
    const hose = add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.clone().sub(foot))), 56, 0.055, 8), dark, [0, 0, 0]);
    void hose;
    const chuck = add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12), dark, [0, 0, 0]);       // acople (calza en la válvula)
    chuck.position.copy(V.p).addScaledVector(vd, 0.18).sub(foot);
    chuck.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vd);
    g.position.copy(foot);
    g.scale.setScalar(0.001);
    k.root.add(g);
    // la rueda se infla desde su centro: llega apenas desinflada (marco local de la pieza)
    const hubL = hub ? new THREE.Vector3(...hub) : null, axL = axis ? new THREE.Vector3(...axis).normalize() : null;
    const M0 = new THREE.Matrix4().compose(m.position.clone(), m.quaternion.clone(), m.scale.clone());
    const inflate = (f) => {
      if (!hubL || !axL) return;
      const s = 0.95 + 0.05 * f, a = axL, w = 1 - s;
      const S = new THREE.Matrix4().set(
        s + w * a.x * a.x, w * a.x * a.y, w * a.x * a.z, 0,
        w * a.y * a.x, s + w * a.y * a.y, w * a.y * a.z, 0,
        w * a.z * a.x, w * a.z * a.y, s + w * a.z * a.z, 0,
        0, 0, 0, 1);
      m.matrixAutoUpdate = false;
      m.matrix.copy(M0).multiply(new THREE.Matrix4().makeTranslation(hubL.x, hubL.y, hubL.z)).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-hubL.x, -hubL.y, -hubL.z));
      m.matrixWorldNeedsUpdate = true;
    };
    const restore = () => { if (!hubL) return; m.matrixAutoUpdate = true; m.updateMatrix(); m.matrixWorldNeedsUpdate = true; };
    inflate(0);
    const quick = !k.first('pump');
    const N = quick ? Math.max(2, strokes - 1) : strokes;
    const IN = 0.45; // la cámara se acomoda antes de que aparezca
    const T0 = IN + 0.45, per = quick ? 0.42 : 0.5;
    const dur = T0 + N * per + 0.45;
    const said = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; restore(); g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); [yel, dark, steel, face, red].forEach((x) => x.dispose()); k.unframe(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        g.scale.setScalar(Math.max(0.001, Math.min(ease.inOut((t - IN) / 0.3), 1 - ease.inOut((t - (dur - 0.3)) / 0.3))));
        // bombeo: la manija baja (rápido) y sube (lento)
        const u = t - T0;
        let lift = 1, f = 0;
        if (u > 0 && u < N * per) {
          const i = Math.floor(u / per), r = (u - i * per) / per;
          lift = r < 0.45 ? 1 - ease.inOut(r / 0.45) : ease.inOut((r - 0.45) / 0.55);
          f = clamp((i + (r < 0.45 ? ease.inOut(r / 0.45) : 1)) / N, 0, 1);
          if (!said.has(i)) {
            said.add(i);
            const au = k.game.audio;
            if (au && au.ok && au.ctx) au._noise(au.ctx.currentTime + 0.01, per * 0.42, 'bandpass', 1400 + i * 160, 1.2, 0.07 * (au.volume ?? 1), per * 0.3);
          }
        } else if (u >= N * per) f = 1;
        rod.position.y = -0.95 * (1 - lift);
        needle.rotation.z = 1.1 - 2.2 * f; // el manómetro sube (de izquierda a derecha)
        inflate(f);
        if (u >= N * per && !said.has('ok')) { said.add('ok'); k.sound.clink(0, 0.4); }
      },
      end: bye,
    };
  };
}
/** Caja del aparato armado (marco de la raíz), sin herramientas ni tornillos sueltos. */
function boxOf(k) {
  const root = k.root;
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), b = new THREE.Box3(), out = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.tool || !o.visible) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.tool || p.name === 'tornillo' || p.name === 'ghostDepth' || p.name === 'ghostPlug' || p.name === 'calco') return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    out.union(b.copy(o.geometry.boundingBox).applyMatrix4(M.copy(inv).multiply(o.matrixWorld)));
  });
  if (out.isEmpty()) out.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 1, 1));
  return out;
}

// ----------------------------------------------------------------- llave de mandril
/**
 * Llave de mandril (T de acero con su piñón): entra por uno de los agujeros del costado del mandril,
 * engrana y da dos vueltas; la broca queda apretada. Opciones: { at: el agujero (local de la pieza),
 * dir: hacia afuera del mandril (local) }.
 */
export function chuckKey({ at = [0, 0, 0], dir = [0, 1, 0] } = {}) {
  return (k) => {
    const m = k.mesh;
    const H = k.inRoot(m, at, dir);
    const ax = H.a.clone().normalize();
    const sph = new THREE.Sphere().setFromPoints([H.p, H.p.clone().addScaledVector(ax, 1.6), H.p.clone().addScaledVector(ax, 1.4).addScaledVector(sideways(k, H.p, ax), 0.8)]);
    frameTool(k, sph.center, Math.max(1.6, sph.radius), 0.6);
    const g = new THREE.Group(); g.name = 'llave de mandril';
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9d1de, roughness: 0.3, metalness: 0.7 });
    const red = new THREE.MeshStandardMaterial({ color: 0xe23a3a, roughness: 0.45 });
    const add = (geo, mat, p, rz = 0) => { const o = toolMesh(new THREE.Mesh(geo, mat)); o.position.set(...p); o.rotation.z = rz; g.add(o); return o; };
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8), steel, [0, 0.15, 0]);           // guía (entra en el agujero)
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), steel, [0, 0.36, 0]);           // piñón
    for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2; add(new THREE.BoxGeometry(0.07, 0.16, 0.07), steel, [Math.cos(t) * 0.22, 0.36, Math.sin(t) * 0.22]); }
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 10), steel, [0, 0.88, 0]);          // caña
    add(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 12), red, [0, 1.38, 0], Math.PI / 2); // manija en T
    g.scale.setScalar(0.001);
    k.root.add(g);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax), qs = new THREE.Quaternion();
    const IN = 0.35, T0 = IN + 0.4, D = 0.9, dur = T0 + D + 0.45;
    let said = 0, gone = false;
    const bye = () => { if (gone) return; gone = true; g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); steel.dispose(); red.dispose(); k.unframe(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        g.scale.setScalar(Math.max(0.001, Math.min(ease.inOut((t - IN) / 0.25), 1 - ease.inOut((t - (dur - 0.25)) / 0.25))));
        const lift = t < T0 ? 0.7 * (1 - ease.inOut((t - IN) / (T0 - IN))) : t > T0 + D ? 0.7 * ease.inOut((t - T0 - D) / 0.35) : 0;
        g.position.copy(H.p).addScaledVector(ax, lift);
        const u = clamp((t - T0) / D, 0, 1);
        g.quaternion.copy(q).multiply(qs.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 720 * ease.inOut(u) * Math.PI / 180));
        if (t >= T0 && !said) { said = 1; k.sound.screw(0, 12, D / 12, 0.8); }
        if (t >= T0 + D && said === 1) { said = 2; k.sound.clink(0, 0.5); }
      },
      end: bye,
    };
  };
}

registerTool('allen', allen, allenPrep);
registerTool('chuckKey', (o) => chuckKey(o));
registerTool('pump', (o) => pump(o));
