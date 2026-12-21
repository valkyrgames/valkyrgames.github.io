// Carpintería: maderas, herrajes, marcos de armado, mecanismos simples y la cinemática final que
// comparten los diez muebles.
//
// Los muebles se DISEÑAN derechos (marco U: y arriba, el piso en y = 0, el frente hacia +z) porque
// así se razonan las medidas. Los que llevan patas debajo de un tablero se ARMAN boca abajo, como
// en un taller real: la mesa de armado usa el marco B = U dado vuelta (giro de 180° sobre X) y
// subido para que la cara de arriba del mueble apoye en y = 0. Los demás se arman derechos (B = U).
// La cinemática final los deja derechos (def.restFlip) y la vitrina entre conjuntos también
// (showFlip de cada conjunto armado boca abajo).

import * as THREE from 'three';
import { PartBuilder, drawInto, roundRectPts } from '../../parts.js';

const D2R = Math.PI / 180;

export const WOOD = {
  pine: 0xe9a35a, // tableros
  pineL: 0xf3bd7c, // vetas claras
  oak: 0xd98b44, // patas, piezas de estructura
  oakD: 0xc9773a, // travesaños
  walnut: 0xb86a33, // tacos
  cherry: 0xc4683f, // acentos rojizos
  birch: 0xf0c890, // madera clara
  seam: 0xa45a2a, // juntas entre tablas
  felt: 0x5b463c, // regatones
  screw: 0x8a93a6, // tornillos
  steel: 0xb9c2d4, // herrajes
  steelD: 0x6f7a90, // herrajes oscuros
  brass: 0xe0b44c, // bronce
  fabric: 0x5a7fd6, // tapizado azul
  fabricL: 0x7d9be3,
  cream: 0xf4e7cf, // almohadones
};

// ----------------------------------------------------------------- marcos de armado
/** Marco de armado B = U dado vuelta, con la cara superior del mueble (altura top) en y = 0. */
export function buildFrame(top) {
  return new THREE.Matrix4().makeTranslation(0, top, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI));
}
/** Marco de armado derecho (B = U). */
export const UPRIGHT = new THREE.Matrix4();

/** Raíz de un conjunto (sin enchufe): fn dibuja en el marco derecho U. plugs: enchufes de montaje. */
export function woodRoot(BT, fn, meta, plugs = []) {
  const b = new PartBuilder();
  drawInto(b, BT, fn);
  for (const p of plugs) {
    const P = new THREE.Vector3(...p.at).applyMatrix4(BT);
    const n = new THREE.Vector3(...p.n).transformDirection(BT);
    const r = new THREE.Vector3(...(p.ref || [1, 0, 0])).transformDirection(BT);
    b.plugColorFor(p.color ?? WOOD.oak).addPlug(p.id || 'mount', P.toArray(), n.toArray(), r.toArray(), p.pattern, p.s);
  }
  return b.build(meta);
}

/**
 * Pieza con su enchufe en P mirando a n (todo en el marco derecho U), dibujada por fn en U.
 * Queda expresada en el marco de armado B, con el enchufe en el origen.
 */
export function woodPart(BT, P, n, ref, pattern, s, color, fn, meta) {
  const Pb = new THREE.Vector3(...P).applyMatrix4(BT);
  const nb = new THREE.Vector3(...n).transformDirection(BT);
  const rb = new THREE.Vector3(...ref).transformDirection(BT);
  const b = new PartBuilder({ n: nb.toArray(), ref: rb.toArray(), pattern, s }).plugColorFor(color);
  drawInto(b, new THREE.Matrix4().makeTranslation(-Pb.x, -Pb.y, -Pb.z).multiply(BT), fn);
  return b.build(meta);
}

// ----------------------------------------------------------------- formas
const AXI = { x: 0, y: 1, z: 2 };
const DEF_REF = { x: [0, 1, 0], y: [1, 0, 0], z: [1, 0, 0] };
/**
 * Bloque de madera entre X = [x0, x1], Y, Z (marco U), con cantos redondeados. Extruido a lo largo
 * de axis (o del eje de sus zócalos). sockets: [{ id, face: '+y' | '-y' | '+x' | ..., at: [x, y, z],
 * pattern, s, ref }] (todas en caras del mismo eje; at: el centro del zócalo, sobre esa cara).
 */
export function box3(b, X, Y, Z, color, { axis = null, r = 0.1, bevel = 0.05, sockets = [] } = {}) {
  if (sockets.length) axis = sockets[0].face[1];
  axis = axis || 'y';
  let U, V;
  if (axis === 'y') { U = X; V = [-Z[1], -Z[0]]; } else if (axis === 'x') { U = [-Z[1], -Z[0]]; V = Y; } else { U = X; V = Y; }
  const w = [X, Y, Z][AXI[axis]];
  const pts = roundRectPts(U[1] - U[0], V[1] - V[0], r, (U[0] + U[1]) / 2, (V[0] + V[1]) / 2);
  if (!sockets.length) return b.prism(axis, pts, w[0], w[1], color, bevel);
  b.slab(axis, pts, w[0], w[1], color, {
    bevel,
    sockets: sockets.map((k) => ({ id: k.id, at: k.at, face: k.face[0] === '+' ? 'top' : 'bottom', ref: k.ref || DEF_REF[axis], pattern: k.pattern, s: k.s })),
  });
  return null;
}

/** Vetas claras sobre una cara de arriba (y = yTop) de un rectángulo X × Z. */
export function grain(b, X, Z, yTop, seed = 1, n = 6, color = WOOD.pineL, along = 'x', avoid = []) {
  // avoid: rectángulos [x0, x1, z0, z1] donde apoya otra pieza (la veta no se mete debajo)
  const r = rand(seed);
  const hit = (x0, x1, z0, z1) => avoid.some(([a0, a1, c0, c1]) => x1 > a0 - 0.05 && x0 < a1 + 0.05 && z1 > c0 - 0.05 && z0 < c1 + 0.05);
  for (let i = 0; i < n; i++) {
    if (along === 'x') {
      const len = (X[1] - X[0]) * (0.25 + r() * 0.4);
      const x = X[0] + 0.3 + len / 2 + r() * Math.max(0, X[1] - X[0] - 0.6 - len);
      const z = Z[0] + 0.25 + r() * (Z[1] - Z[0] - 0.5);
      const w = 0.035 + r() * 0.03;
      if (hit(x - len / 2, x + len / 2, z - w / 2, z + w / 2)) continue;
      b.box([x, yTop + 0.002, z], [len, 0.01, w], color, 0.004);
    } else {
      const len = (Z[1] - Z[0]) * (0.25 + r() * 0.4);
      const z = Z[0] + 0.3 + len / 2 + r() * Math.max(0, Z[1] - Z[0] - 0.6 - len);
      const x = X[0] + 0.25 + r() * (X[1] - X[0] - 0.5);
      const w = 0.035 + r() * 0.03;
      if (hit(x - w / 2, x + w / 2, z - len / 2, z + len / 2)) continue;
      b.box([x, yTop + 0.002, z], [w, 0.01, len], color, 0.004);
    }
  }
}

/** Cabeza de tornillo sobre una cara horizontal (dir +1 = cara de arriba en y, -1 = de abajo). */
export function screwTop(b, x, y, z, dir = 1, r = 0.18) {
  const prof = dir > 0
    ? [[0, y - 0.01], [r, y - 0.01], [r, y + 0.015], [r * 0.65, y + 0.04], [0, y + 0.05]]
    : [[0, y - 0.05], [r * 0.65, y - 0.04], [r, y - 0.015], [r, y + 0.01], [0, y + 0.01]];
  b.lathe('y', prof, WOOD.screw, { center: [x, 0, z], seg: 18 });
}

/** Cabeza de tornillo sobre una cara vertical que mira a +z (dir 1) o -z (dir -1). */
export function screwFront(b, x, y, z, dir = 1, r = 0.16) {
  const prof = [[0, -0.01], [r, -0.01], [r, 0.015], [r * 0.65, 0.04], [0, 0.05]].map(([q, w]) => [q, z + w * dir]);
  b.lathe('z', dir > 0 ? prof : prof.reverse(), WOOD.screw, { center: [x, y, 0], seg: 18 });
}

/** Matriz de "patas abiertas": corre x y z según la distancia a la altura yTop. */
export function splay(kx, kz, yTop) {
  return new THREE.Matrix4().set(
    1, -kx, 0, kx * yTop,
    0, 1, 0, 0,
    0, -kz, 1, kz * yTop,
    0, 0, 0, 1,
  );
}

/** Generador pseudoaleatorio estable (para vetas). */
export function rand(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
/** Ida y vuelta suave de 0 a 1 y de vuelta a 0 en una vuelta de manivela (360°). */
export const swing = (deg) => 0.5 - 0.5 * Math.cos(deg * D2R);

// ----------------------------------------------------------------- mecanismos
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
/**
 * Pose de una pieza que gira alrededor de un eje (bisagra, husillo) y/o se corre a lo largo de él
 * (corredera, rosca). pivot y axis en el marco de armado B del conjunto `root`; angle en grados,
 * shift en unidades. Con 0 y 0 vuelve exacto a su pose de armado (se guarda la primera vez).
 */
export function hingePose(mesh, root, pivot, axis, angle = 0, shift = 0) {
  if (!mesh || !mesh.parent) return;
  const u = mesh.userData;
  if (!u.hinge) {
    if (angle !== 0 || shift !== 0) return; // la pose de armado se toma en reposo
    root.updateMatrixWorld(true);
    const toParent = mesh.parent.matrixWorld.clone().invert().multiply(root.matrixWorld);
    u.hinge = {
      p: new THREE.Vector3(...pivot).applyMatrix4(toParent),
      a: new THREE.Vector3(...axis).transformDirection(toParent),
      base: new THREE.Matrix4().compose(mesh.position, mesh.quaternion, mesh.scale),
    };
  }
  const h = u.hinge;
  _m1.makeTranslation(h.p.x + h.a.x * shift, h.p.y + h.a.y * shift, h.p.z + h.a.z * shift)
    .multiply(_m2.makeRotationAxis(h.a, angle * D2R))
    .multiply(_m3.makeTranslation(-h.p.x, -h.p.y, -h.p.z))
    .multiply(h.base);
  _m1.decompose(mesh.position, mesh.quaternion, mesh.scale);
}

// ----------------------------------------------------------------- cinemática
/** Caja de un objeto en su propio marco (sin importar cómo esté girado en el mundo). */
export function localBox(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  const box = new THREE.Box3(), b = new THREE.Box3(), m = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.name === 'ghostPlug') return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    box.union(b);
  });
  return box;
}

export function floorProp(L, y, R) {
  let g = L.props?.floor;
  if (!g) {
    g = new THREE.Group();
    g.name = 'piso';
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf6e2c4, roughness: 0.8, transparent: true, opacity: 0.92 }));
    disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.05, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe0b98a, roughness: 0.8, transparent: true }));
    ring.position.y = -0.0003;
    const shade = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6b4423, transparent: true, opacity: 0.16, depthWrite: false }));
    shade.position.y = 0.0006;
    g.add(disc, ring, shade);
    L.prop('floor', g);
  }
  g.position.set(0, y, 0);
  g.scale.setScalar(Math.max(7.5, R * 1.3));
  return g;
}

function wallProp(L, z, R) {
  let g = L.props?.wall;
  if (!g) {
    g = new THREE.Group();
    g.name = 'pared';
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), new THREE.MeshStandardMaterial({ color: 0xf3e6d6, roughness: 0.9, transparent: true, opacity: 0.95 }));
    pane.receiveShadow = true;
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.03), new THREE.MeshStandardMaterial({ color: 0xe0b98a, roughness: 0.8, transparent: true }));
    edge.position.set(0, -0.335, 0.0004);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), new THREE.MeshBasicMaterial({ color: 0x6b4423, transparent: true, opacity: 0.12, depthWrite: false }));
    shade.position.set(0, -0.02, 0.0008);
    g.add(pane, edge, shade);
    L.prop('wall', g);
  }
  g.position.set(0, 0, z);
  g.scale.setScalar(Math.max(14, R * 2.6));
  return g;
}

/**
 * Cinemática final de un mueble:
 *  1. se levanta de la mesa (boca abajo si se armó así) girando despacio;
 *  2. si se armó boca abajo, se da vuelta en el aire;
 *  3. apoya en el piso (o se cuelga en la pared) con un rebote corto;
 *  4. si tiene mecanismo, lo muestra (tapa, giro, cajones, balanceo) mientras la cámara lo rodea.
 * opts: { flip, mount: 'floor' | 'wall', demo: segundos de mecanismo } (sin frase al final: el nivel termina tranquilo)
 */
// act (opcional, lo usan los talleres de máquinas): guion propio del mecanismo después del aterrizaje,
// act(L, tl, u) con u = segundos desde que apoyó; dura actDur segundos (los muebles no lo usan).
// hang: cuelga a esa altura sobre el piso (aparejos); early: act desde el principio (u < 0); orbit: grados por segundo que gira la cámara al final.
export function furnitureFinale({ flip = false, pre = 0, mount = 'floor', demo = 0, motor = 1, rate = 0.9, act = null, actDur = 0, hang = 0, orbit = 22, early = false } = {}) {
  const wall = mount === 'wall';
  // solo se levanta alto el que tiene que darse vuelta en el aire; el que ya está derecho apenas se asienta
  const F = { lift: wall ? 0 : flip ? 2.6 : 0.45, up: [0.4, 1.9], flip: [1.9, 3.2], drop: wall ? [0.4, 2.2] : flip ? [3.2, 3.62] : [2.0, 2.42] };
  const landT = F.drop[1];
  const demoT = [landT + 0.9, landT + 0.9 + demo];
  const results = Math.max(landT + 3.8, demo ? demoT[1] + 0.8 : 0, act ? landT + actDur + 1.2 : 0);
  return function finale(L, tl) {
    const st = L.game.stage, rec = L.rec, t = tl.t;
    if (!tl.init) {
      tl.init = true;
      L.motor = 0; L.motorTarget = 0; L.crank = 0;
      if (L.def.animate) L.def.animate(L, 0);
      tl.base = flip && tl.replay ? 180 : 0; // al repetirla ya está derecho: da una vuelta entera
      const box = localBox(rec.root);
      tl.c = box.getCenter(new THREE.Vector3());
      tl.R = Math.max(3, box.getSize(new THREE.Vector3()).length() / 2);
      L._dispR = tl.R;
      // la caja ya derecha (con el giro final) ubica el piso o la pared
      const Rx = new THREE.Matrix4().makeRotationX(((flip ? 180 : 0) + pre) * D2R).multiply(new THREE.Matrix4().makeTranslation(-tl.c.x, -tl.c.y, -tl.c.z));
      const up = box.clone().applyMatrix4(Rx);
      tl.prop = wall ? wallProp(L, up.min.z - 0.004, tl.R) : floorProp(L, up.min.y - 0.004 - hang, tl.R + hang * 0.5);
      tl.landed = false;
    }
    // pose: vitrina girada (yaw), dada vuelta (flip) y levantada (lift), o acercándose a la pared
    let yaw = 0, lift = 0, toWall = 0;
    if (wall) {
      if (t < landT) toWall = 3.2 * (1 - smooth((t - 0.4) / (landT - 0.4)));
      else { const u = t - landT; toWall = 0.12 * Math.abs(Math.sin(u * 10)) * Math.exp(-u * 8); }
    } else {
      yaw = -34 + Math.min(t, landT) * 9;
      if (t < F.drop[0]) lift = F.lift * smooth((t - F.up[0]) / 0.9);
      else if (t < landT) { const u = (t - F.drop[0]) / (landT - F.drop[0]); lift = F.lift * (1 - u * u); }
      else { const u = t - landT; lift = 0.22 * Math.abs(Math.sin(u * 9)) * Math.exp(-u * 7); }
    }
    if (t >= landT && !tl.landed) {
      tl.landed = true;
      L.game.audio.seatThunk?.(0.9);
      st.camKick = Math.max(st.camKick || 0, 0.35);
    }
    const fl = pre + (flip ? tl.base + 180 * smooth((t - F.flip[0]) / (F.flip[1] - F.flip[0])) : 0);
    // el piso o la pared aparecen cuando el mueble ya está en el aire (nunca lo atraviesan)
    // (la pared aparece cuando el mueble ya giró de frente a ella: antes la cruzaría)
    const fo = wall ? smooth((t - 1.45) / 0.6) : smooth((t - (flip ? F.flip[0] + 0.3 : 1.45)) / 0.8);
    tl.prop.visible = fo > 0.001;
    const [pane, edge, shade] = tl.prop.children;
    pane.material.opacity = (wall ? 0.95 : 0.92) * fo;
    edge.material.opacity = fo;
    shade.material.opacity = (wall ? 0.12 : 0.18) * fo * (1 - 0.7 * Math.min(1, (lift + toWall) / 2.6));
    const D = new THREE.Matrix4().makeTranslation(0, lift, toWall)
      .multiply(new THREE.Matrix4().makeRotationY(yaw * D2R))
      .multiply(new THREE.Matrix4().makeRotationX(fl * D2R))
      .multiply(new THREE.Matrix4().makeTranslation(-tl.c.x, -tl.c.y, -tl.c.z));
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    D.decompose(p, q, sc);
    const k = smooth((t - 0.4) / 1.3);
    L.work.position.lerpVectors(tl.start.p, p, k);
    L.work.quaternion.slerpQuaternions(tl.start.q, q, k);
    if (demo) { L.motorTarget = t >= demoT[0] && t < demoT[1] ? motor : 0; L.motorRate = rate; }
    if (act && (t >= landT || early)) act(L, tl, t - landT); // early: la utilería del acto está desde el principio
    // cámara
    const R = tl.R;
    let cam;
    if (wall) {
      const c = new THREE.Vector3(0, 0, toWall * 0.5);
      const a = t < landT ? 16 : 16 * Math.cos((t - landT) * 0.5) + 8 * Math.sin((t - landT) * 0.8);
      cam = { pos: L._orbit(a, 12 + 6 * smooth((t - landT) / 2), L._fitDist(R, 0.8), c), look: c, rate: 1.5 };
    } else if (t < landT) {
      const c = new THREE.Vector3(0, F.lift * 0.45 - hang * 0.4, 0);
      cam = { pos: L._orbit(22 + t * 5, 16, L._fitDist(R + F.lift * 0.5 + hang * 0.45, 0.82), c), look: c, rate: 1.6 };
    } else {
      const u = t - landT;
      const c = new THREE.Vector3(0, -0.25 - hang * 0.4, 0);
      cam = { pos: L._orbit(22 + landT * 5 + u * orbit * Math.min(1, u / 1.2), 16 + 8 * smooth(u / 2.5), L._fitDist(R + hang * 0.45, 0.8), c), look: c, rate: 1.4 };
    }
    st.cine = { ...cam, fov: 36 };
    if (st.camMode !== 'cine') st.setCamMode('cine');
    if (t > results && !tl.panel) { tl.panel = true; L.showResults(); }
  };
}
