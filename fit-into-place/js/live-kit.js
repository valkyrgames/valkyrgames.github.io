// Kit de la máquina viva para momentos a medida de cada nivel (ver js/live.js).
//
// Un nivel declara def.live = { [stepId]: (k) => acto }. Al encastrar esa pieza se llama con un kit
// k (nivel, pieza recién puesta, sonidos, aserrín, poses) y devuelve un ACTO:
//   { dur: segundos, update(t, k) { ... }, end(k) { ... } }
// update recibe el tiempo desde que empezó; end deja todo EXACTO en su pose de armado. Mientras un
// acto corre, el respiro posterior al encastre lo espera y la pieza siguiente no sale.

import * as THREE from 'three';
import { solidsIn, clash } from './tool-clash.js';

const _v = new THREE.Vector3();
export const ease = {
  out: (u) => 1 - Math.pow(1 - clamp01(u), 3),
  inOut: (u) => { u = clamp01(u); return u * u * (3 - 2 * u); },
  // rebote amortiguado: arranca en 1, oscila y se apaga (n medias oscilaciones)
  bounce: (u, n = 3) => { u = clamp01(u); return Math.cos(u * Math.PI * n) * Math.pow(1 - u, 2); },
};
export function clamp01(u) { return u < 0 ? 0 : u > 1 ? 1 : u; }
/** Campana 0 → 1 → 0 entre a y b (con bordes suaves). */
export function bell(t, a, b) { if (t <= a || t >= b) return 0; return Math.sin(Math.PI * (t - a) / (b - a)); }

export function makeKit(L, mesh) {
  const game = L.game;
  const a = game.audio;
  const ok = () => a && a.ok && a.ctx;
  const T = (dt = 0) => a.ctx.currentTime + 0.005 + dt;
  const v = () => a.volume ?? 1;
  const F = L.def.liveFrame || null; // marco de diseño -> raíz (muebles armados boca abajo)
  const live = L.live;
  const TS = L.def.toolScale || 1; // def.toolScale: herramientas más chicas en una máquina de piezas chicas (brazo, humanoide)
  const k = {
    L, mesh, game, TS,
    root: L.rec?.root,
    part: (id) => L.rec?.parts[id],
    /** Punto de diseño (marco del nivel) -> marco de la raíz. */
    P: (p) => (F ? new THREE.Vector3(...p).applyMatrix4(F).toArray() : p),
    /** Dirección de diseño -> marco de la raíz. */
    V: (d) => (F ? new THREE.Vector3(...d).transformDirection(F).toArray() : new THREE.Vector3(...d).normalize().toArray()),
    /** ¿Primera vez que pasa esto en el nivel? (la versión completa la primera; las repetidas, corta) */
    first(key) { if (!live) return true; const n = live.seen.get(key) || 0; live.seen.set(key, n + 1); return n === 0; },
    // ------------------------------------------------ sonidos (sintetizados, cortos)
    sound: {
      /** golpe de madera (martillazo suave o pieza que asienta) */
      knock(dt = 0, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        a._tone(t, 'sine', 170, 70, 0.22 * p, 0.12, 0.001);
        a._noise(t, 0.04, 'bandpass', 900, 2.4, 0.13 * p, 0.035);
        a._mode(t + 0.002, 420, 0.06 * p, 0.07);
      },
      /** crujido de bisagra que abre: un chirrido grave que sube y baja */
      creak(dt = 0, dur = 0.7, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        for (let i = 0; i < 5; i++) {
          const ti = t + (i / 5) * dur;
          const f = a._noise(ti, dur / 5 + 0.03, 'bandpass', 520 + 180 * Math.sin(i * 1.7), 9, 0.035 * p, dur / 5);
          if (f) f.frequency.setValueAtTime(480 + 160 * Math.sin(i * 1.3), ti);
        }
      },
      /** tintineo metálico (bisagra, argolla, cierre) */
      clink(dt = 0, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        a._mode(t, 2480, 0.05 * p, 0.18);
        a._mode(t + 0.003, 3720, 0.03 * p, 0.12);
        a._noise(t, 0.01, 'highpass', 5000, 0.7, 0.04 * p, 0.008);
      },
      /** destornillador: un trinquete de tics */
      screw(dt = 0, n = 6, gap = 0.055, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        for (let i = 0; i < n; i++) {
          a._noise(t + i * gap, 0.012, 'highpass', 3600 + i * 60, 0.8, 0.045 * p, 0.009);
          a._mode(t + i * gap, 1900 + i * 40, 0.018 * p, 0.03);
        }
      },
      /** traba que engancha: clic seco y doble */
      latch(dt = 0, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        a._noise(t, 0.015, 'highpass', 3000, 0.9, 0.09 * p, 0.012);
        a._mode(t, 1500, 0.05 * p, 0.05);
        a._noise(t + 0.06, 0.012, 'highpass', 4200, 0.9, 0.06 * p, 0.008);
        a._mode(t + 0.06, 2600, 0.03 * p, 0.04);
      },
      /** tapa de madera que cae: golpe grave y ancho */
      thud(dt = 0, power = 1) {
        if (!ok()) return; const t = T(dt), p = v() * power;
        a._tone(t, 'sine', 110, 45, 0.3 * p, 0.2, 0.001);
        a._noise(t, 0.06, 'lowpass', 700, 0.8, 0.12 * p, 0.06);
      },
    },
    // ------------------------------------------------ aserrín / polvo
    /**
     * Polvillo en puntos del marco de diseño de la pieza raíz (pts: [[x, y, z], ...]).
     * dir: hacia dónde sale (marco de diseño); color del aserrín.
     */
    dust(pts, { dir = [0, 1, 0], n = 3, color = '#E8C9A0', speed = 1.6, size = 0.32 } = {}) {
      const root = k.root;
      if (!root || !game.fx) return;
      root.updateWorldMatrix(true, false);
      const rig = game.rig;
      rig.updateWorldMatrix(true, false);
      const d = new THREE.Vector3(...dir).transformDirection(root.matrixWorld).normalize();
      const dl = d.clone().transformDirection(rig.matrixWorld.clone().invert()).normalize();
      for (const p of pts) {
        _v.set(p[0], p[1], p[2]).applyMatrix4(root.matrixWorld);
        rig.worldToLocal(_v);
        for (let i = 0; i < n; i++) {
          const vel = dl.clone().multiplyScalar(speed * (0.5 + Math.random()))
            .add(new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.8, (Math.random() - 0.5) * 1.6));
          game.fx._spawn({ pos: _v.clone(), vel, life: 0.45 + Math.random() * 0.35, size: size * (0.6 + Math.random() * 0.7), color, grav: -2.2, drag: 3.4 });
        }
      }
    },
    // ------------------------------------------------ poses
    /**
     * Desplazamiento de una malla en el marco de diseño de la raíz (dx, dy, dz), sobre su pose de
     * armado guardada la primera vez. offset(m, 0, 0, 0) la deja exacta.
     */
    offset(m, dx, dy, dz) {
      if (!m || !m.parent) return;
      const u = m.userData;
      if (!u.liveBase) u.liveBase = { p: m.position.clone() };
      const root = k.root;
      root.updateWorldMatrix(true, false);
      m.parent.updateWorldMatrix(true, false);
      // dirección de diseño -> marco del padre
      const toParent = m.parent.matrixWorld.clone().invert().multiply(root.matrixWorld);
      _v.set(dx, dy, dz).transformDirection(toParent).multiplyScalar(Math.hypot(dx, dy, dz));
      m.position.copy(u.liveBase.p).add(_v);
    },
    // ------------------------------------------------ herramientas
    /**
     * Mazo de carpintero (cabeza de madera, mango) que golpea el punto hit (marco de diseño de la
     * raíz) bajando desde el lado `out` (hacia afuera de la pieza). Devuelve { swing(grados), dispose() }:
     * swing(0) = cabeza apoyada en hit; negativo = levantado.
     */
    mallet(hit, out, opts = {}) {
      // sin dirección dada: se elige el costado (y, si hace falta, un mazo más chico) donde no se mete en
      // ninguna pieza, apoyado, levantado y creciendo desde la mano al aparecer
      if (!out && opts.clear !== false && k.root) {
        const solids = solidsIn(k.root);
        const Up = new THREE.Vector3(...(opts.up || [0, 1, 0])).normalize();
        const view = k.inRoot(game.stage.camera).p.sub(new THREE.Vector3(...hit)).normalize();
        const O0 = new THREE.Vector3().crossVectors(Up, view);
        if (O0.lengthSq() < 1e-6) O0.set(1, 0, 0);
        O0.normalize();
        const { len = 1.25, r = 0.42, handle = 3.0 } = opts;
        let best = null, bn = Infinity;
        for (const f of [1, 0.8, 0.62]) {
          for (const deg of [0, 180, 35, -35, 145, -145, 90, -90]) {
            const o = O0.clone().applyAxisAngle(Up, (deg * Math.PI) / 180).toArray();
            const C = k.mallet(hit, o, { ...opts, clear: false, len: len * f, r: r * f, handle: handle * f });
            let n = 0;
            for (const [a, sc] of [[0, 1], [-48, 1], [-24, 1], [-18, 0.5], [-18, 0.75]]) { C.scale(sc); C.swing(a); n += clash(C.g, solids, { stopAt: bn - n }); if (n >= bn) break; }
            C.scale(1); C.swing(0);
            if (n < bn) { bn = n; if (best) best.dispose(); best = C; } else C.dispose();
            if (!bn) break;
          }
          if (!bn) break;
        }
        return best;
      }
      const { len = 1.25, r = 0.42, handle = 3.0, up = [0, 1, 0], headColor = 0xc98a4b, bandColor = 0x7a4a24, stick = null, metal = false } = opts;
      const root = k.root;
      const H = new THREE.Vector3(...hit);
      const Up = new THREE.Vector3(...up).normalize();
      let O;
      if (out) O = new THREE.Vector3(...out).normalize();
      else {
        // sin dirección dada: el mango va de costado en pantalla (el arco se ve de perfil)
        const cam = k.inRoot(game.stage.camera).p;
        const view = cam.clone().sub(H).normalize();
        O = new THREE.Vector3().crossVectors(Up, view).normalize();
        if (O.lengthSq() < 1e-6) O.set(1, 0, 0);
      }
      O.addScaledVector(Up, -O.dot(Up)).normalize();
      const Ax = new THREE.Vector3().crossVectors(Up, O).normalize(); // eje de la cabeza y del giro
      // mazo de carpintero: la cabeza se para sobre el golpe y pega con su CARA PLANA (eje = Up); el
      // mango sale derecho, perpendicular a la cabeza
      const head = new THREE.Vector3().copy(H).addScaledVector(Up, len / 2);
      const hand = new THREE.Vector3().copy(head).addScaledVector(O, handle);
      // colores: mazo de madera por defecto; martillo de acero (metal) con cabeza metálica y mango propio
      const wood = new THREE.MeshStandardMaterial({ color: headColor, roughness: metal ? 0.3 : 0.6, metalness: metal ? 0.7 : 0 });
      const dark = new THREE.MeshStandardMaterial({ color: bandColor, roughness: metal ? 0.4 : 0.7, metalness: metal ? 0.5 : 0 });
      const stickM = stick != null ? new THREE.MeshStandardMaterial({ color: stick, roughness: 0.5 }) : dark;
      const g = new THREE.Group();
      g.name = 'mazo';
      const hg = new THREE.CylinderGeometry(r, r, len, 24);
      hg.rotateZ(Math.PI / 2); // eje x
      const hm = new THREE.Mesh(hg, wood);
      const bands = [-1, 1].map((s) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.12, 24).rotateZ(Math.PI / 2), dark); b.position.x = s * (len / 2 - 0.12); return b; });
      const headG = new THREE.Group();
      headG.add(hm, ...bands);
      // el eje de la cabeza apunta al golpe: la cara de abajo apoya plana sobre hit
      headG.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), Up);
      headG.position.copy(head);
      const hv = new THREE.Vector3().subVectors(hand, head);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(metal ? 0.09 : 0.11, metal ? 0.11 : 0.13, hv.length(), 12), stickM);
      st.position.copy(head).addScaledVector(hv, 0.5);
      st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hv.clone().normalize());
      // pivote en la mano: el grupo gira alrededor de `hand` sobre Ax
      const pivot = new THREE.Group();
      pivot.position.copy(hand);
      for (const o of [headG, st]) { o.position.sub(hand); pivot.add(o); }
      g.add(pivot);
      for (const o of [hm, ...bands, st]) { o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; } // herramienta: nunca translúcida
      root.add(g);
      const q = new THREE.Quaternion();
      return {
        g,
        swing(deg) { pivot.quaternion.copy(q.setFromAxisAngle(Ax, -deg * Math.PI / 180)); },
        scale(s) { g.scale.setScalar(Math.max(0.001, s)); g.position.copy(hand).multiplyScalar(1 - s); },
        dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); wood.dispose(); dark.dispose(); if (stickM !== dark) stickM.dispose(); },
      };
    },
    /**
     * Destornillador (mango de plástico, caña de acero). set(punta, eje, giro°): la punta en un punto
     * del marco de la raíz, la caña a lo largo de `eje` (hacia afuera de la pieza), girada `giro`.
     */
    screwdriver({ color = 0xe8443a } = {}) {
      const root = k.root;
      const steel = new THREE.MeshStandardMaterial({ color: 0xc9d1de, roughness: 0.3, metalness: 0.6 });
      const grip = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
      const dark = new THREE.MeshStandardMaterial({ color: 0x2b2b38, roughness: 0.6 });
      const g = new THREE.Group();
      g.name = 'destornillador';
      const parts = [
        [new THREE.CylinderGeometry(0.035, 0.05, 0.12, 8), steel, 0.06],   // punta
        [new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), steel, 0.67],    // caña
        [new THREE.CylinderGeometry(0.2, 0.17, 0.25, 16), dark, 1.33],     // virola
        [new THREE.CylinderGeometry(0.24, 0.2, 1.05, 16), grip, 1.97],     // mango
        [new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), grip, 2.49], // cabeza del mango
      ];
      for (const [geo, mat, y] of parts) { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = false; m.raycast = () => {}; m.userData.tool = true; g.add(m); }
      root.add(g);
      const q = new THREE.Quaternion(), qs = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
      return {
        set(tip, axis, spinDeg = 0) {
          g.position.copy(tip);
          q.setFromUnitVectors(Y, axis);
          g.quaternion.copy(q).multiply(qs.setFromAxisAngle(Y, spinDeg * Math.PI / 180));
        },
        scale(s) { g.scale.setScalar(Math.max(0.001, s) * TS); },
        dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); steel.dispose(); grip.dispose(); dark.dispose(); },
      };
    },
    /**
     * Sargento (prensa de carpintero) entre dos caras: a y b son los puntos de contacto (marco de la
     * raíz); la barra corre por `bar` (desplazada desde la línea a-b). set(abierto 0..1, giro°):
     * 0 = mordazas apretando, 1 = abierto. dispose() lo saca.
     */
    clamp(a, b, bar, { open = 0.9 } = {}) {
      const root = k.root;
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), Bo = new THREE.Vector3(...bar);
      const ax = B.clone().sub(A); const len = ax.length(); ax.normalize();
      const steel = new THREE.MeshStandardMaterial({ color: 0x8f98ab, roughness: 0.35, metalness: 0.6 });
      const blue = new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.45 });
      const wood = new THREE.MeshStandardMaterial({ color: 0xc98a4b, roughness: 0.6 });
      const g = new THREE.Group(); g.name = 'sargento';
      // marco local: X = a->b, Y = desde la barra hacia la pieza, Z = X × Y
      const Y = Bo.clone().negate().normalize(); const Z = new THREE.Vector3().crossVectors(ax, Y).normalize();
      const M = new THREE.Matrix4().makeBasis(ax, Y, Z).setPosition(A);
      g.matrixAutoUpdate = false; g.matrix.copy(M);
      const h = Bo.length();
      const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = false; m.raycast = () => {}; m.userData.tool = true; g.add(m); return m; };
      add(new THREE.BoxGeometry(len + 1.6, 0.16, 0.34), steel, len / 2 + 0.3, -h, 0);              // barra
      const put = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.userData.tool = true; parent.add(m); return m; };
      const fixed = new THREE.Group(); g.add(fixed);
      put(fixed, new THREE.BoxGeometry(0.36, h + 0.2, 0.42), blue, -0.2, -h / 2, 0);
      put(fixed, new THREE.BoxGeometry(0.08, 0.55, 0.5), wood, -0.02, 0, 0);
      const slide = new THREE.Group(); g.add(slide);
      put(slide, new THREE.BoxGeometry(0.36, h + 0.2, 0.42), blue, 0.2, -h / 2, 0);
      put(slide, new THREE.BoxGeometry(0.08, 0.55, 0.5), wood, 0.02, 0, 0);
      const screw = new THREE.Group(); slide.add(screw); screw.position.set(0.6, -h * 0.55, 0);
      put(screw, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8).rotateZ(Math.PI / 2), steel, 0, 0, 0);
      put(screw, new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8), wood, 0.38, 0, 0);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.raycast = () => {}; } });
      root.add(g);
      return {
        set(op, spin = 0) { slide.position.x = len + op * open; screw.rotation.x = spin * Math.PI / 180; },
        scale(s) { const sc = Math.max(0.001, s); g.matrix.copy(M).multiply(new THREE.Matrix4().makeTranslation(len / 2, -h, 0)).multiply(new THREE.Matrix4().makeScale(sc, sc, sc)).multiply(new THREE.Matrix4().makeTranslation(-len / 2, h, 0)); },
        dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); steel.dispose(); blue.dispose(); wood.dispose(); },
      };
    },
    /** Punto y eje de una malla hija (tornillo) en el marco de la raíz. */
    inRoot(obj, localPoint = [0, 0, 0], localAxis = [0, 0, 1]) {
      const root = k.root;
      root.updateWorldMatrix(true, false);
      obj.updateWorldMatrix(true, false);
      const inv = root.matrixWorld.clone().invert();
      const p = new THREE.Vector3(...localPoint).applyMatrix4(obj.matrixWorld).applyMatrix4(inv);
      const a = new THREE.Vector3(...localAxis).transformDirection(obj.matrixWorld).transformDirection(inv);
      return { p, a };
    },
    rest(m) { if (m && m.userData.liveBase) { m.position.copy(m.userData.liveBase.p); m.userData.liveBase = null; } },
    // ------------------------------------------------ cámara
    /** Toma de vitrina del conjunto entero mientras dura un momento grande (abrir una tapa). */
    /**
     * upright: la cámara se inclina para que el conjunto se vea DERECHO (su "arriba" arriba en
     * pantalla) aunque la mesa lo tenga girado para el encastre; entra y sale suave (dur = la del acto).
     */
    showCam(t, { margin = 0.9, orbit = 6, dir = null, upright = false, dur = 0 } = {}) {
      if (!k._shot) {
        k._shot = L._showShot(k.root, dir ? { dir } : null, margin);
        k.root.updateWorldMatrix(true, false);
        k._up = new THREE.Vector3(0, 1, 0).transformDirection(k.root.matrixWorld);
      }
      // sin órbita mundial cuando va derecha: la órbita gira alrededor del Y del mundo
      L._showCam(k._shot, upright ? 0 : t, orbit);
      if (upright) {
        const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
        const w = sm(t / 0.45) * (dur ? 1 - sm((t - (dur - 0.45)) / 0.45) : 1);
        game.stage.camera.up.set(0, 1, 0).lerp(k._up, w).normalize();
      }
    },
    /**
     * Pone el conjunto DERECHO (su arriba hacia arriba en pantalla, de tres cuartos hacia la cámara)
     * girando la mesa suave alrededor de su centro, sin tocar la cámara. Llamar en cada cuadro con
     * el tiempo del acto; queda derecho al terminar (la mesa vuelve sola al zócalo siguiente con su
     * giro de siempre).
     */
    uprightTable(t, opts = {}) { return k.showPose(t, opts); },
    /**
     * Pose de taller: gira la mesa (suave, alrededor del centro del conjunto) hasta que la dirección
     * `up` de la raíz apunte arriba en el mundo y `front` mire a la cámara (girado `yaw`).
     * Por defecto: derecho de frente. Un banquito "boca abajo en el banco": up = abajo del diseño.
     */
    showPose(t, { ramp = 0.7, yaw = 28, up = [0, 1, 0], front = [0, 0, 1], zoom = 0 } = {}) {
      const work = L.work, parent = work.parent;
      if (!k._up0 && zoom) k.zoom(zoom);
      if (!k._up0) {
        parent.updateWorldMatrix(true, false);
        work.updateWorldMatrix(true, true);
        const box = new THREE.Box3().setFromObject(k.root);
        const C = box.getCenter(new THREE.Vector3());
        const cam = game.stage.camera.position.clone();
        // orientación buscada de la raíz en el mundo: Y arriba, frente (+Z) hacia la cámara girado `yaw`
        const toCam = cam.clone().sub(C); toCam.y = 0; toCam.normalize();
        const Zw = toCam.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw * Math.PI / 180);
        const Yw = new THREE.Vector3(0, 1, 0);
        const Xw = new THREE.Vector3().crossVectors(Yw, Zw).normalize();
        // base local (de la raíz) que tiene que coincidir con (Xw, Yw, Zw)
        const Yl = new THREE.Vector3(...up).normalize();
        const Zl = new THREE.Vector3(...front); Zl.addScaledVector(Yl, -Zl.dot(Yl)).normalize();
        const Xl = new THREE.Vector3().crossVectors(Yl, Zl).normalize();
        const Mw = new THREE.Matrix4().makeBasis(Xw, Yw, Zw), Ml = new THREE.Matrix4().makeBasis(Xl, Yl, Zl);
        const qRoot = new THREE.Quaternion().setFromRotationMatrix(Mw.multiply(Ml.transpose()));
        const qRoot0 = k.root.getWorldQuaternion(new THREE.Quaternion());
        const qWork0 = work.getWorldQuaternion(new THREE.Quaternion());
        const qWorkT = qRoot.clone().multiply(qRoot0.clone().invert()).multiply(qWork0); // mismo giro aplicado a la mesa
        const pWork0 = work.getWorldPosition(new THREE.Vector3());
        const cInWork = C.clone().sub(pWork0).applyQuaternion(qWork0.clone().invert());
        const pWorkT = C.clone().sub(cInWork.clone().applyQuaternion(qWorkT));
        const qPar = parent.getWorldQuaternion(new THREE.Quaternion()).invert();
        k._up0 = { q0: work.quaternion.clone(), p0: work.position.clone(), q1: qPar.clone().multiply(qWorkT), p1: parent.worldToLocal(pWorkT.clone()) };
      }
      const u = ease.inOut(t / ramp);
      work.quaternion.slerpQuaternions(k._up0.q0, k._up0.q1, u);
      work.position.lerpVectors(k._up0.p0, k._up0.p1, u);
    },
    /**
     * Encuadre del momento: la cámara de juego se corre (suave, con su propio seguimiento) hacia la
     * mitad entre la pieza recién puesta y `point` (donde trabaja la herramienta) y se abre `zoom`.
     * Sin cortes ni giros: es el mismo desplazamiento que usa el Infinito para seguir el zócalo.
     */
    frameOn(point, { zoom = 1.25, k: share = 0.55 } = {}) {
      const st = game.stage;
      k.root.updateWorldMatrix(true, false);
      const pW = new THREE.Vector3(...point).applyMatrix4(k.root.matrixWorld);
      const mW = k.mesh.getWorldPosition(new THREE.Vector3());
      k._fo0 = st.focusOffset.clone();
      st.focusOffset.copy(k._fo0).addScaledVector(pW.sub(mW), share);
      k.zoom(zoom);
    },
    unframe() { if (k._fo0) { game.stage.focusOffset.copy(k._fo0); k._fo0 = null; } k.unzoom(); },
    /** Abre la cámara de juego un poco (o la cierra), con el mismo zoom suave de siempre. */
    zoom(mult) { const st = game.stage; k._zoomMul = (k._zoomMul || 1) * mult; st.zoomTarget *= mult; },
    unzoom() { if (k._zoomMul) { game.stage.zoomTarget /= k._zoomMul; k._zoomMul = 1; } },
    endCam() { if (k._shot) { k._shot = null; game.stage.camera.up.set(0, 1, 0); game.stage.setCamMode('play'); } },
  };
  return k;
}
