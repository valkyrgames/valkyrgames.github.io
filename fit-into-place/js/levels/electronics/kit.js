// Electrónica: paleta, formas y efectos de luz que comparten los diez aparatos.
//
// Reutiliza el armado de Carpintería (woodRoot / woodPart / hingePose: no tienen nada de madera,
// solo dibujan en un marco y ubican el enchufe). Los aparatos se diseñan en el marco U (y arriba,
// el frente hacia +z) y se arman derechos (B = U), así que el marco de armado es UPRIGHT.
//
// Lo propio del taller:
//   · ELEC: plásticos de carcasa, placas, metales de contactos, LED y goma.
//   · shell(): carcasa de revolución hueca (perfil cerrado r, z), para cuerpos de linterna, perillas,
//     lentes y bocinas.
//   · glowTex() / beamMesh() / spotMesh() / glowSprite(): luz "de mentira" que se ve en la escena
//     clara del juego (mezcla aditiva, sin depender de las luces de la escena). Las texturas se crean
//     recién la primera vez que se usan (en Node no hay canvas: los tests no las tocan).

import * as THREE from 'three';
import { UPRIGHT, woodRoot, woodPart, hingePose, smooth, localBox, box3, floorProp } from '../carpentry/wood.js';
import { frameMatrix, roundRectPts } from '../../parts.js';

export const roundRect = (w, h, r, cx = 0, cy = 0) => roundRectPts(w, h, r, cx, cy);

export { UPRIGHT, hingePose, smooth, localBox, box3 };

export const ELEC = {
  yellow: 0xffd84a, // carcasa principal (más clara que COL.yellow: con las luces del juego se ve amarilla, no naranja)
  yellowD: 0xe7980f,
  dark: 0x3a3f4f, // goma, bisel
  darkL: 0x52586b,
  black: 0x24272f,
  pcb: 0x23a566, // placa
  pcbD: 0x167a49,
  copper: 0xe07b39,
  brass: 0xe0b44c,
  steel: 0xcdd5ea,
  chrome: 0xe9eef8, // reflector
  blue: 0x3f6fe0, // forro de la batería
  blueD: 0x2c4fb8,
  white: 0xf6f3ff,
  led: 0xfff6d6,
  red: 0xff4f6b,
  green: 0x27c46e,
};

/** Raíz de un aparato (sin enchufe), dibujada en el marco derecho. */
export const elecRoot = (fn, meta, plugs = []) => woodRoot(UPRIGHT, fn, meta, plugs);
/** Pieza con su enchufe en P mirando a n (marco derecho). */
export const elecPart = (P, n, ref, pattern, s, color, fn, meta) => woodPart(UPRIGHT, P, n, ref, pattern, s, color, fn, meta);

/**
 * Sólido de revolución a partir de un perfil CERRADO [[r, z], ...] recorrido en sentido antihorario
 * (r a la derecha, z arriba): así las normales miran afuera y el sólido queda cerrado.
 */
export function shell(b, axis, loop, color, { seg = 48, center = [0, 0, 0], c = 0.03 } = {}) {
  // chaflán chico en cada esquina (menos en el eje): el torno suaviza normales y sin chaflán las
  // aristas vivas se ven "infladas"
  const n = loop.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p = loop[i], a = loop[(i + n - 1) % n], q = loop[(i + 1) % n];
    if (p[0] <= 1e-6) { pts.push(p); continue; }
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lq = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const k = Math.min(c, la / 3, lq / 3);
    if (k < 1e-4) { pts.push(p); continue; }
    pts.push([p[0] + ((a[0] - p[0]) * k) / la, p[1] + ((a[1] - p[1]) * k) / la]);
    pts.push([p[0] + ((q[0] - p[0]) * k) / lq, p[1] + ((q[1] - p[1]) * k) / lq]);
  }
  pts.push(pts[0]);
  return b.lathe(axis, pts, color, { seg, center });
}

/** Aro de goma o metal alrededor de un eje (z), con chaflanes. */
export const ring = (b, rIn, rOut, z0, z1, color, seg = 48) => b.tube('z', rIn, rOut, z0, z1, color, { seg });

/** Resorte helicoidal a lo largo de z (contactos de pilas). */
export function spring(b, r, wire, z0, z1, turns, color) {
  const pts = [];
  const n = Math.round(turns * 16);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * turns * Math.PI * 2;
    pts.push([Math.cos(t) * r, Math.sin(t) * r, z0 + ((z1 - z0) * i) / n]);
  }
  b.pipe(pts, wire, color, { seg: n * 2, radial: 8 });
}

// ----------------------------------------------------------------- luz (cinemáticas)
const texCache = {};
/** Textura de degradé radial (blanco al centro, transparente al borde). */
export function glowTex(kind = 'radial') {
  if (texCache[kind]) return texCache[kind];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  if (kind === 'radial') {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  } else {
    // haz: fuerte en la boca (v = 1) y se apaga a lo largo; más tenue hacia los bordes del cono (u)
    const img = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const v = 1 - j / 127; // ConeGeometry: v = 1 en la punta (la boca de la linterna)
      const u = Math.abs(((i / 127) * 2) % 2 - 1);
      const a = Math.pow(v, 1.4) * (0.55 + 0.45 * Math.cos(u * Math.PI * 0.5)) * 255;
      const k = (j * 128 + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = a;
    }
    x.putImageData(img, 0, 0);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  texCache[kind] = t;
  return t;
}

const addMat = (color, map, opacity = 1) => new THREE.MeshBasicMaterial({
  color, map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
});

/** Haz de luz: cono abierto de largo 1 a lo largo de +z (la boca en z = 0), radio de boca r0. */
export function beamMesh(r0, spread, color = 0xfff0b8) {
  const g = new THREE.Group();
  g.name = 'haz';
  for (const [k, op] of [[1, 0.55], [0.62, 0.45]]) {
    const geo = new THREE.CylinderGeometry(r0 * k, (r0 + spread) * k, 1, 48, 1, true);
    geo.rotateX(-Math.PI / 2).translate(0, 0, 0.5); // eje +z, de z = 0 (boca, radio r0) a z = 1
    const m = new THREE.Mesh(geo, addMat(color, glowTex('beam'), op));
    m.renderOrder = 5;
    g.add(m);
  }
  return g;
}

/** Disco de luz (mancha del haz en una pared). */
export function spotMesh(color = 0xfff0b8) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), addMat(color, glowTex('radial'), 1));
  m.renderOrder = 4;
  return m;
}

/** Destello que siempre mira a la cámara (el LED encendido). */
export function glowSprite(color = 0xfff3c4, size = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex('radial'), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.setScalar(size);
  s.renderOrder = 6;
  return s;
}

// ----------------------------------------------------------------- atajos de modelado
export const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NX = [-1, 0, 0], NY = [0, -1, 0], NZ = [0, 0, -1];
const refFor = (n) => (Math.abs(n[1]) > 0.9 ? X : Math.abs(n[0]) > 0.9 ? Y : X);
/** Fábrica de una pieza: enchufe en P mirando a n (la pieza queda del lado de n). */
export const part = (P, n, pattern, s, color, fn, name, { ref = null, sym = 0 } = {}) => () => elecPart(P, n, ref || refFor(n), pattern, s, color, fn, { name, sym });
/**
 * Cable que se tiende (herramienta 'cable'): la pieza que llega es la ficha que se enchufa en P (mirando a
 * n); el cable sale de ahí y recorre `path` (puntos del marco de diseño) hasta su otra punta, donde va
 * otra ficha (`head`: [ancho, alto, largo] o null si el cable entra directo en el aparato).
 * El cable es una malla aparte (no se funde con la pieza) para poder "tenderlo": userData.cable.set(t)
 * muestra el tramo 0..t con la ficha de la punta viajando adelante. Recién armado queda tendido (t = 1).
 * Sirve igual para cables cortos dentro de un aparato (de un conector de la placa a otro).
 */
/** Diseño -> marco local de la malla de una pieza (el mismo camino que hacen woodPart + PartBuilder.build). */
export function localFrame(P, n, ref = null) {
  const rf = ref || refFor(n);
  const Pb = new THREE.Vector3(...P).applyMatrix4(UPRIGHT);
  const nb = new THREE.Vector3(...n).transformDirection(UPRIGHT), rb = new THREE.Vector3(...rf).transformDirection(UPRIGHT);
  return frameMatrix([0, 0, 0], nb.toArray(), rb.toArray()).invert().multiply(new THREE.Matrix4().makeTranslation(-Pb.x, -Pb.y, -Pb.z)).multiply(UPRIGHT);
}

/**
 * Calcomanía horizontal (serigrafía, letras de teclas): un plano con una textura de canvas apoyado
 * en y, centrado en (x, z) de diseño, w x d; el "arriba" del dibujo mira hacia -z (lejos del usuario).
 * draw(ctx, W, H) pinta el canvas (fondo transparente). Sin DOM (tests), no hace nada.
 */
export function decalY(mesh, M, [x, y, z], w, d, draw, { px = 160 } = {}) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = Math.min(4096, Math.round(w * px)); cv.height = Math.round(d * px);
  draw(cv.getContext('2d'), cv.width, cv.height);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z).applyMatrix4(M);
  const pl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  pl.name = 'calco'; pl.raycast = () => {}; pl.castShadow = false;
  mesh.add(pl);
  return pl;
}

export function cablePart(P, n, pattern, s, color, path, fn, name, { r = 0.05, head = [0.2, 0.14, 0.22], headColor = ELEC.dark, ref = null, plug = false, strip = null } = {}) {
  return () => {
    const rf = ref || refFor(n);
    const m = elecPart(P, n, rf, pattern, s, color, fn, { name, sym: 0 });
    // diseño -> marco de la malla (el mismo camino que hace woodPart + PartBuilder.build)
    const M = localFrame(P, n, rf);
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p).applyMatrix4(M)), false, 'centripetal');
    const seg = Math.max(48, Math.round(curve.getLength() * 14)), radial = 10;
    const geo = new THREE.TubeGeometry(curve, seg, r, radial, false);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
    const tube = new THREE.Mesh(geo, mat);
    tube.name = 'cable'; tube.raycast = () => {}; tube.castShadow = false;
    m.add(tube);
    let hd = null;
    if (head) {
      const [w, h, l] = head;
      hd = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, l).translate(0, 0, l / 2), new THREE.MeshStandardMaterial({ color: headColor, roughness: 0.45 }));
      const boot = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.6, r * 1.15, l * 0.5, 14).rotateX(Math.PI / 2).translate(0, 0, -l * 0.2), mat);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, h * 0.55, 0.05).translate(0, 0, l + 0.02), new THREE.MeshStandardMaterial({ color: 0xcfd5e2, roughness: 0.3, metalness: 0.8 }));
      const parts = [body, boot];
      if (plug) {
        // enchufe de tres patas (dos planas en V y la de tierra): las patas apuntan hacia adelante (+z)
        const pin = new THREE.MeshStandardMaterial({ color: 0xd9dee8, roughness: 0.25, metalness: 0.85 });
        for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.07, h * 0.42, l * 0.75).translate(0, 0, l + l * 0.37), pin); b.position.set(sx * w * 0.2, h * 0.12, 0); b.rotation.z = sx * 0.52; parts.push(b); }
        const g = new THREE.Mesh(new THREE.BoxGeometry(w * 0.07, h * 0.4, l * 0.85).translate(0, 0, l + l * 0.42), pin); g.position.set(0, -h * 0.24, 0); parts.push(g);
      } else parts.push(tip);
      for (const o of parts) { o.raycast = () => {}; hd.add(o); }
      hd.name = 'ficha';
      m.add(hd);
    }
    const Z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
    // ficha de enchufe y zapatilla: derechas (el arriba del diseño), no giradas al azar alrededor del cable
    const upM = new THREE.Vector3(0, 1, 0).transformDirection(M);
    const upBasis = (T) => {
      const Yb = upM.clone().addScaledVector(T, -upM.dot(T));
      if (Yb.lengthSq() < 1e-6) Yb.set(1, 0, 0).addScaledVector(T, -T.x);
      Yb.normalize();
      return new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Yb, T).normalize(), Yb, T);
    };
    // zapatilla (strip: { w, h, l, color }): espera al final del recorrido con el tomacorriente mirando a la ficha;
    // aparece cuando el cable empieza a tenderse
    let sp = null;
    if (strip && head) {
      const { w: sw = 0.7, h: sh = 0.3, l: sl = 1.6, color: sc = 0xc3cad8 } = strip;
      sp = new THREE.Group(); sp.name = 'zapatilla';
      const end = curve.getPointAt(1), tg = curve.getTangentAt(1);
      const L = head[2] * 1.2; // la ficha queda con las patas adentro del tomacorriente
      const add = (geo, color, rough = 0.5) => { const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: rough })); o.raycast = () => {}; o.castShadow = false; sp.add(o); return o; };
      // la cara del tomacorriente (z = 0 del grupo) queda donde terminan las patas de la ficha
      add(new THREE.BoxGeometry(sl, sh, sw).translate(0, 0, sw / 2), sc);
      add(new THREE.BoxGeometry(0.26, sh * 0.5, 0.06).translate(0, 0, -0.005), 0x2b2f3d).position.set(0, 0, 0);
      add(new THREE.BoxGeometry(0.18, 0.1, 0.1).translate(0, 0, sw / 2), 0xff4f4f).position.set(sl / 2 - 0.2, sh / 2 + 0.03, 0); // botón rojo
      sp.position.copy(end).addScaledVector(tg, L);
      sp.quaternion.setFromRotationMatrix(upBasis(tg));
      m.add(sp);
    }
    const per = radial * 6;
    const C = {
      curve, t: 1, length: curve.getLength(),
      /** Dirección de cámara (marco de la malla): yaw 0 = desde el usuario (+z), 90 = desde +x; el = altura. */
      view(yaw, el) { const a = yaw * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).transformDirection(M); },
      set(t) {
        C.t = t;
        geo.setDrawRange(0, Math.round(t * seg) * per);
        tube.visible = t > 0.002;
        if (hd) {
          const u = Math.max(0.0001, Math.min(1, t));
          hd.position.copy(curve.getPointAt(u));
          if (plug) hd.quaternion.setFromRotationMatrix(upBasis(curve.getTangentAt(u)));
          else hd.quaternion.copy(q.setFromUnitVectors(Z, curve.getTangentAt(u)));
          hd.visible = t > 0.002;
        }
        if (sp) { const a = Math.min(1, t / 0.12); sp.visible = t > 0.002; sp.scale.setScalar(Math.max(0.001, a * a * (3 - 2 * a))); }
      },
    };
    C.up = upM; C.r = r; C.strip = sp;
    if (sp) { const { w: sw = 0.7, h: sh = 0.3, l: sl = 1.6 } = strip; C.stripBox = { w: sw, h: sh, l: sl, end: curve.getPointAt(1), tg: curve.getTangentAt(1), basis: upBasis(curve.getTangentAt(1)), L: head[2] * 1.2 }; }
    C.set(1);
    m.userData.cable = C;
    (m.userData.settle = m.userData.settle || []).push(() => C.set(1));
    return m;
  };
}

/**
 * Pieza con un cordón de silicona (o de pegamento) que se pone después de encastrarla: `bead` es el
 * recorrido en coordenadas de diseño, `up` la normal de la cara donde se apoya. El cordón crece con la
 * pistola (herramienta 'seal'); armado sin animación queda entero. userData.bead = { curve, up, set(t) }.
 */
export function beadPart(P, n, pattern, s, color, fn, name, { bead, up = [0, 1, 0], r = 0.06, beadColor = 0xf4f6fa, closed = false, ref = null, sym = 0 } = {}) {
  return () => {
    const rf = ref || refFor(n);
    const m = elecPart(P, n, rf, pattern, s, color, fn, { name, sym });
    const M = localFrame(P, n, rf);
    const curve = new THREE.CatmullRomCurve3(bead.map((p) => new THREE.Vector3(...p).applyMatrix4(M)), closed, 'centripetal');
    const seg = Math.max(64, Math.round(curve.getLength() * 16)), radial = 8;
    const geo = new THREE.TubeGeometry(curve, seg, r, radial, closed);
    const tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: beadColor, roughness: 0.3, metalness: 0.0 }));
    tube.name = 'silicona'; tube.raycast = () => {}; tube.castShadow = false;
    m.add(tube);
    const per = radial * 6;
    const C = {
      curve, length: curve.getLength(), t: 1, r, closed,
      up: new THREE.Vector3(...up).transformDirection(M),
      set(t) { C.t = t; geo.setDrawRange(0, Math.round(t * seg) * per); tube.visible = t > 0.002; },
    };
    m.userData.bead = C;
    (m.userData.settle = m.userData.settle || []).push(() => C.set(1));
    return m;
  };
}

/** Placa horizontal (espesor en y) con agujeros pasantes; outline/holes en (x, z). */
export function plateY(b, outline, holes, y0, y1, color, c = 0.03, sockets = []) { // sockets: en la cara de arriba (y1), ver holedSlabIn
  const F = frameMatrix([0, 0, 0], Y, X); // plano (u, v) = (x, -z)
  const m = (pts) => pts.map(([x, z]) => [x, -z]);
  return b.holedSlabIn(m(outline), holes.map(m), y0, y1, F, color, c, sockets.map((k) => ({ ref: X, ...k })));
}
/** Placa vertical (espesor en z) con agujeros pasantes; outline/holes en (x, y). */
export function plateZ(b, outline, holes, z0, z1, color, c = 0.03, sockets = []) { // sockets: en la cara de adelante (z1), ver holedSlabIn
  return b.holedSlabIn(outline, holes, z0, z1, frameMatrix([0, 0, 0], Z, X), color, c, sockets.map((k) => ({ ref: X, ...k })));
}
/** Placa vertical (espesor en x) con agujeros; outline/holes en (z, y) mirando desde +x. */
export function plateX(b, outline, holes, x0, x1, color, c = 0.03) {
  const F = frameMatrix([0, 0, 0], X, NZ); // (u, v) = (-z, y)
  const m = (pts) => pts.map(([z, y]) => [-z, y]);
  return b.holedPlateIn(m(outline), holes.map(m), x0, x1, F, color, c);
}
export const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const disc = (r, cx = 0, cy = 0, n = 32) => {
  const out = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; out.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  return out;
};
/** Cilindro macizo a lo largo de un eje, entre w0 y w1, centrado en c (las otras dos coordenadas). */
export function cyl(b, axis, r, w0, w1, color, c = [0, 0, 0], seg = 32, ch = 0.04) {
  const k = Math.min(ch, r / 3, (w1 - w0) / 3);
  return b.lathe(axis, [[0, w0], [r - k, w0], [r, w0 + k], [r, w1 - k], [r - k, w1], [0, w1]], color, { seg, center: c });
}

// ----------------------------------------------------------------- mecanismos de cinemática
/**
 * Mueve una pieza armada (giro alrededor de un eje y/o corrimiento a lo largo de él), en el marco
 * del conjunto final. Con 0 y 0 vuelve exacta a su pose de armado.
 */
export function move(L, asmId, partId, pivot, axis, angle = 0, shift = 0) {
  const ax = new THREE.Vector3(...axis).normalize();
  const M = new THREE.Matrix4().makeTranslation(pivot[0] + ax.x * shift, pivot[1] + ax.y * shift, pivot[2] + ax.z * shift)
    .multiply(new THREE.Matrix4().makeRotationAxis(ax, (angle * Math.PI) / 180))
    .multiply(new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
  poseParts(L, asmId, [partId], M);
}

/** Destellos (LED encendidos) en puntos del aparato. items: [{ at, color, size }] (marco del aparato). */
export function lights(L, key, items) {
  let g = L.props?.[key];
  if (!g) {
    g = new THREE.Group();
    g.name = key;
    for (const it of items) g.add(glowSprite(it.color ?? 0xfff3c4, it.size ?? 1));
    L.prop(key, g);
  }
  const v = new THREE.Vector3();
  return (on) => {
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.visible = true;
    items.forEach((it, i) => {
      const sp = g.children[i];
      const o = typeof on === 'function' ? on(i, it) : on;
      sp.position.copy(v.set(...it.at).applyMatrix4(root.matrixWorld));
      sp.material.opacity = Math.max(0, Math.min(1, o));
      sp.visible = o > 0.01;
    });
  };
}

/**
 * Pantalla encendida: un plano con una textura de lienzo que se redibuja (draw(ctx, W, H, u)),
 * pegado al aparato en at, mirando a n. w × h en unidades del modelo.
 */
export function screen(L, key, { at, n = Z, ref = X, w, h, res = 128 }) {
  let mesh = L.props?.[key];
  if (!mesh) {
    const c = document.createElement('canvas');
    c.width = res; c.height = Math.max(16, Math.round((res * h) / w));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.matrixAutoUpdate = false;
    mesh.renderOrder = 2;
    mesh.userData.ctx = c.getContext('2d');
    mesh.userData.tex = tex;
    L.prop(key, mesh);
  }
  const F = frameMatrix(at, n, ref);
  return (draw, u, opacity = 1) => {
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    mesh.matrix.multiplyMatrices(root.matrixWorld, F);
    mesh.matrixWorldNeedsUpdate = true;
    mesh.visible = opacity > 0.01;
    mesh.material.opacity = opacity;
    if (!mesh.visible) return;
    const { ctx, tex } = mesh.userData;
    draw(ctx, ctx.canvas.width, ctx.canvas.height, u);
    tex.needsUpdate = true;
  };
}

/** Logo del juego (Fit Into Place) para las pantallas de las cinemáticas (consola, monitor). */
let _logo = null;
export function gameLogo() {
  if (!_logo && typeof Image !== 'undefined') {
    _logo = new Image();
    _logo.src = (globalThis.__SNAP_IMG && globalThis.__SNAP_IMG['img/logo.webp']) || 'img/logo.webp';
  }
  return _logo;
}
/** Dibuja el logo centrado en (cx, cy) con ancho w (si ya cargó). */
export function drawLogo(c, cx, cy, w, alpha = 1) {
  const im = gameLogo();
  if (!im || !im.complete || !im.naturalWidth) return false;
  const h = (w * im.naturalHeight) / im.naturalWidth;
  c.save(); c.globalAlpha = alpha; c.imageSmoothingEnabled = true; c.drawImage(im, cx - w / 2, cy - h / 2, w, h); c.restore();
  return true;
}

/** Notas cortas con el sintetizador del juego: [[retraso s, frecuencia, volumen, caída s], ...]. */
export function notes(L, seq) {
  const a = L.game.audio;
  if (!a || !a.ok) return;
  const t = a.ctx.currentTime + 0.01;
  for (const [dt, f, g = 0.1, dec = 0.3] of seq) a._mode(t + dt, f, g * (a.volume ?? 1), dec);
}

/**
 * Cinemática final de un aparato: se levanta de la mesa girando, apoya en el piso con un rebote,
 * se ENCIENDE (u = 0) y muestra su función durante `demo` segundos mientras la cámara lo rodea.
 * show(L, tl, { t, u, done }) se llama en cada cuadro (u < 0 antes de encender) y sigue después de
 * `demo` (el aparato no se corta); con done = true (tl.reset, al pasar a Explorar) vuelve a su pose de armado.
 * opts: { demo, show, onDelay, rest: giro de vitrina, camElev, camMargin, look }
 */
// front: el aparato no gira durante la cinemática (queda con su yaw de armado + yaw) y la cámara lo mira
// de frente: un aparato con pantalla (la PC) no se da vuelta y muestra lo que pasa en ella
const BLEND_IN = 1.2;
/**
 * Mezcla, durante el primer BLEND_IN de la cinemática, la pose que pone la demo (show) con la pose de
 * armado de cada pieza: así nada salta en el primer cuadro. Solo toca lo que la demo movió; lo que
 * movió una vez y dejó quieto también llega a destino (se recuerda el objetivo).
 */
function blendIn(L, tl, k) {
  if (!tl.blend) {
    const list = [];
    for (const [o, { p, q }] of tl.base || []) list.push({ o, p0: p, q0: q, p: null, q: null, lp: p.clone(), lq: q.clone() });
    tl.blend = list;
  }
  if (tl.blendDone) return;
  for (const b of tl.blend) {
    const o = b.o;
    if (!o.position.equals(b.lp) || !o.quaternion.equals(b.lq)) { b.p = o.position.clone(); b.q = o.quaternion.clone(); }
    if (!b.p) continue;
    o.position.lerpVectors(b.p0, b.p, k);
    o.quaternion.slerpQuaternions(b.q0, b.q, k);
    b.lp.copy(o.position); b.lq.copy(o.quaternion);
  }
  if (k >= 1) tl.blendDone = true;
}

export function deviceFinale({ demo = 5, show = null, onDelay = 0.7, camElev = 16, camMargin = 0.82, look = [0, -0.2, 0], spin = 22, orbit = 14, front = null } = {}) {
  const F = { lift: 2.4, up: [0.4, 1.9], drop: [2.0, 2.42] };
  const landT = F.drop[1];
  const onT = landT + onDelay;
  const endT = onT + demo;
  return function finale(L, tl) {
    const st = L.game.stage, rec = L.rec, t = tl.t;
    if (!tl.init) {
      tl.init = true;
      L.motor = 0; L.motorTarget = 0; L.crank = 0;
      if (show) show(L, tl, { t: 0, u: -1, done: true });
      // poses de armado de las piezas, antes de que la demo las mueva (blendIn)
      tl.blend = null; tl.blendDone = false;
      tl.base = new Map();
      L.work.traverse((o) => { if (o.userData?.part && o !== L.work) tl.base.set(o, { p: o.position.clone(), q: o.quaternion.clone() }); });
      // showFlip: lo que se arma acostado (el parlante) se para para la demo
      tl.tilt = new THREE.Matrix4().makeRotationX(((rec.def.showFlip || 0) * Math.PI) / 180);
      const box = localBox(rec.root).applyMatrix4(tl.tilt);
      tl.c = box.getCenter(new THREE.Vector3());
      tl.R = Math.max(3, box.getSize(new THREE.Vector3()).length() / 2);
      L._dispR = tl.R;
      tl.prop = floorProp(L, box.min.y - tl.c.y - 0.004, tl.R);
      tl.landed = false; tl.done = false;
      tl.reset = () => { if (show && !tl.done) { tl.done = true; show(L, tl, { t: tl.t, u: tl.t - onT, done: true }); } };
    }
    let lift;
    const yaw = front ? (front.yaw ?? 0) : -34 + Math.min(t, landT) * 9;
    // con el cable enchufado y apoyado en el piso no salta (el cable quedaba duro en el aire): gira en su lugar
    const hop = L.cableSet ? 0 : 1;
    if (!hop) lift = 0;
    else if (t < F.drop[0]) lift = F.lift * smooth((t - F.up[0]) / 0.9);
    else if (t < landT) { const u = (t - F.drop[0]) / (landT - F.drop[0]); lift = F.lift * (1 - u * u); }
    else { const u = t - landT; lift = 0.22 * Math.abs(Math.sin(u * 9)) * Math.exp(-u * 7); }
    if (t >= landT && !tl.landed) {
      tl.landed = true;
      if (hop) { L.game.audio.seatThunk?.(0.8); st.camKick = Math.max(st.camKick || 0, 0.3); }
    }
    const fo = smooth((t - 1.45) / 0.8);
    tl.prop.visible = !!hop && fo > 0.001; // con cable, el piso es el de la toma del cable (gira con la máquina)
    const [pane, edge, shade] = tl.prop.children;
    pane.material.opacity = 0.92 * fo;
    edge.material.opacity = fo;
    shade.material.opacity = 0.18 * fo * (1 - 0.7 * Math.min(1, lift / 2.4));
    const D = new THREE.Matrix4().makeTranslation(0, lift, 0)
      .multiply(new THREE.Matrix4().makeRotationY(yaw * Math.PI / 180))
      .multiply(new THREE.Matrix4().makeTranslation(-tl.c.x, -tl.c.y, -tl.c.z))
      .multiply(tl.tilt);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    D.decompose(p, q, sc);
    const k = smooth((t - 0.4) / 1.3);
    L.work.position.lerpVectors(tl.start.p, p, k);
    L.work.quaternion.slerpQuaternions(tl.start.q, q, k);
    // el aparato sigue funcionando después de la demo (detrás del panel también): antes, al cumplirse
    // `demo` segundos volvía de golpe a la pose de armado y parecía teletransportarse. La pose de armado
    // se repone recién al salir de la cinemática (tl.reset, desde Explorar).
    if (show && !tl.done) {
      // con el panel ya arriba el aparato sigue andando, pero su ruido se apaga despacio
      const a = L.game.audio, quiet = 1 - smooth((t - endT - 0.8) / 2.5);
      const v0 = a ? a.volume : 1;
      if (a && quiet < 1) a.volume = v0 * quiet;
      // arranque suave: lo que la demo mueve (la tapa abierta, la patineta al pie de la rampa) sale
      // desde donde quedó al armarlo, no de golpe en el primer cuadro (ver blendIn)
      if (tl.t0 == null) tl.t0 = t; // la cinemática puede empezar con t > 0
      L._finBlend = smooth((t - tl.t0) / BLEND_IN);
      try { show(L, tl, { t, u: t - onT, done: false }); } finally { if (a) a.volume = v0; }
      blendIn(L, tl, L._finBlend);
    }
    // cámara: rodea despacio; al encender se acerca un poco
    const R = tl.R;
    const c = new THREE.Vector3(...look);
    let cam;
    if (t < landT) {
      const cc = hop ? new THREE.Vector3(0, F.lift * 0.45, 0) : c;
      cam = { pos: L._orbit(spin + (front ? 0 : t * 5), camElev, L._fitDist(R + F.lift * 0.5 * hop, camMargin + 0.02), cc), look: cc, rate: 1.6 };
    } else {
      const u = t - landT;
      const near = 1 - 0.1 * smooth((t - onT) / 1.5);
      cam = { pos: L._orbit(front ? spin + Math.sin(u * 0.5) * (front.sway ?? 4) : spin + landT * 5 + u * orbit * Math.min(1, u / 1.2), camElev + 6 * smooth(u / 2.5), L._fitDist(R, camMargin) * near, c), look: c, rate: 1.4 };
    }
    st.cine = { ...cam, fov: 36 };
    if (st.camMode !== 'cine') st.setCamMode('cine');
    if (t > endT + 0.8 && !tl.panel) { tl.panel = true; L.showResults(); }
  };
}

/** Onda de sonido: aros que salen de un punto (timbre, parlante). */
export function rings(L, key, n = 3, color = 0x9fe8ff) {
  let g = L.props?.[key];
  if (!g) {
    g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.matrixAutoUpdate = false;
      g.add(m);
    }
    L.prop(key, g);
  }
  return (at, nrm, u, { speed = 1.2, size = 4, gap = 0.4 } = {}) => {
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    const F = frameMatrix(at, nrm, Math.abs(nrm[1]) > 0.9 ? X : Y);
    g.children.forEach((m, i) => {
      const k = u < 0 ? -1 : ((u * speed - i * gap) % (n * gap));
      const vis = k >= 0 && u >= 0;
      m.visible = vis;
      if (!vis) return;
      const r = 0.6 + (k / (n * gap)) * size;
      m.matrix.multiplyMatrices(root.matrixWorld, F).multiply(new THREE.Matrix4().makeScale(r, r, 1));
      m.matrixWorldNeedsUpdate = true;
      m.material.opacity = 0.7 * (1 - k / (n * gap));
    });
  };
}

/**
 * Pose rígida de varias piezas a la vez: M (Matrix4, marco del conjunto final) aplicada sobre su pose
 * de armado. Con M = identidad vuelven exactas. (Para cadenas de articulaciones: lámpara, palancas.)
 */
export function poseParts(L, asmId, ids, M) {
  const a = L.asm[asmId];
  if (!a) return;
  const root = L.rec.root;
  root.updateWorldMatrix(true, false);
  const rootInv = root.matrixWorld.clone().invert();
  for (const id of ids) {
    const m = a.parts[id];
    if (!m || !m.parent) continue;
    m.parent.updateWorldMatrix(true, false);
    const u = m.userData;
    // pose de armado en el marco del aparato (se toma una sola vez, en reposo)
    if (!u.restInRoot) { m.updateWorldMatrix(false, false); u.restInRoot = rootInv.clone().multiply(m.matrixWorld); }
    // mundo deseado = aparato · M · reposo; local = padre(actual)⁻¹ · deseado (las piezas hijas no se mueven dos veces)
    const want = root.matrixWorld.clone().multiply(M).multiply(u.restInRoot);
    m.parent.matrixWorld.clone().invert().multiply(want).decompose(m.position, m.quaternion, m.scale);
    m.updateMatrixWorld(true);
  }
}
/** Giro de `deg` grados alrededor del eje que pasa por p con dirección axis (marco del conjunto). */
export function rotAbout(p, axis, deg) {
  return new THREE.Matrix4().makeTranslation(p[0], p[1], p[2])
    .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis).normalize(), (deg * Math.PI) / 180))
    .multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
}
