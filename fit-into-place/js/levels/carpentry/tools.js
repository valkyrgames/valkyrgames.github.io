// Caja de herramientas de la carpintería: cada pieza que encastra recibe el trabajo de verdad que le
// toca en un taller. El mueble queda quieto en el banco (vista de banco, ver BENCH) y las
// herramientas trabajan sobre la pieza recién puesta:
//   · mallet  — mazo de carpintero: pega derecho, con la cara plana, sobre el lomo de la pieza
//               (la cara más alejada de la boca) y la termina de clavar (2 golpes la primera vez).
//   · screws  — la pieza (herraje) llega con sus tornillos flojos sobre su cara plana y el
//               destornillador los ajusta uno por uno.
//   · wrench  — llave fija: abraza la tuerca y la aprieta en dos tirones (trinquete).
//   · sand    — taco de lija: va y viene sobre la cara de arriba de la pieza, con polvillo.
// Todo sale de la forma de la pieza (marco de pieza: enchufe en el origen, cuerpo hacia +Z), así un
// nivel solo dice qué herramienta usa cada paso: outfit(def, { stepId: 'screws', otro: ['mallet', 'sand'] }).
// Las piezas sin herramienta ('none') hacen lo de siempre (lo redondo da su vuelta).
import * as THREE from 'three';
import { ease } from '../../live-kit.js';
import { attachLocal, looseScrews, screwIn } from './screws.js';
import { solidsIn, clash, hiddenFrom } from '../../tool-clash.js';

/** Vista de banco: el mueble quieto en el banco, las piezas bajan de arriba, cámara de frente. */
export const BENCH = { axis: [0.3, 0.88, 0.36], cam: [2.2, 10, 27], look: [0.2, 0.4, 0], yaw: 235, solidPieces: true, socketCam: true };

const _v = new THREE.Vector3();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ----------------------------------------------------------------- forma de la pieza
/** Vértices de la pieza (sin herramientas ni tornillos) en el marco local de la malla. */
function localVerts(mesh) {
  if (mesh.userData._verts) return mesh.userData._verts;
  mesh.updateWorldMatrix(true, true);
  const inv = mesh.matrixWorld.clone().invert();
  const out = [];
  const M = new THREE.Matrix4();
  mesh.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.userData.tool) return;
    for (let p = o; p && p !== mesh; p = p.parent) if (p.name === 'tornillo' || p.userData.tool) return;
    M.copy(inv).multiply(o.matrixWorld);
    const P = o.geometry.attributes.position;
    const step = Math.max(1, Math.floor(P.count / 6000));
    for (let i = 0; i < P.count; i += step) { _v.fromBufferAttribute(P, i).applyMatrix4(M); out.push(_v.x, _v.y, _v.z); }
  });
  mesh.userData._verts = out;
  return out;
}

/** El lomo: la cara más alejada de la boca (z máxima). { x, y, z, ext: [x0, x1, y0, y1], span } */
export function topOf(mesh) {
  if (mesh.userData._top) return mesh.userData._top;
  const V = localVerts(mesh);
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 2; i < V.length; i += 3) { z0 = Math.min(z0, V[i]); z1 = Math.max(z1, V[i]); }
  const band = Math.max(0.02, (z1 - z0) * 0.04);
  let sx = 0, sy = 0, n = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < V.length; i += 3) {
    if (V[i + 2] < z1 - band) continue;
    sx += V[i]; sy += V[i + 1]; n++;
    x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); y0 = Math.min(y0, V[i + 1]); y1 = Math.max(y1, V[i + 1]);
  }
  const T = { x: n ? sx / n : 0, y: n ? sy / n : 0, z: z1, ext: [x0, x1, y0, y1], span: z1 - z0 };
  mesh.userData._top = T;
  return T;
}

/**
 * La cara plana más alta y ancha de la pieza (la chapa de un herraje, la tapa de un taco): donde van
 * los tornillos. { z, ext: [x0, x1, y0, y1] }
 */
export function flatOf(mesh) {
  const V = localVerts(mesh);
  const lv = new Map();
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  for (let i = 0; i < V.length; i += 3) {
    const z = V[i + 2];
    if (z < 0.03) continue; // el enchufe
    const x = V[i], y = V[i + 1];
    bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y);
    const key = Math.round(z / 0.02);
    let L = lv.get(key);
    if (!L) lv.set(key, (L = { z, n: 0, x0: x, x1: x, y0: y, y1: y }));
    L.n++; L.x0 = Math.min(L.x0, x); L.x1 = Math.max(L.x1, x); L.y0 = Math.min(L.y0, y); L.y1 = Math.max(L.y1, y);
  }
  const area = Math.max(1e-6, (bx1 - bx0) * (by1 - by0));
  const levels = [...lv.values()].sort((a, b) => b.z - a.z);
  for (const L of levels) {
    const w = L.x1 - L.x0, h = L.y1 - L.y0;
    if (L.n >= 6 && w * h >= area * 0.3 && Math.min(w, h) >= 0.25) return { z: L.z, ext: [L.x0, L.x1, L.y0, L.y1] };
  }
  const T = topOf(mesh);
  return { z: T.z, ext: T.ext };
}

const _rc = new THREE.Raycaster();
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3();
/**
 * Altura (z local) de la cara de la pieza en (x, y), vista desde arriba (+Z de la pieza): la primera
 * cara que mira hacia +Z que toca un rayo que baja. Sin herramientas ni tornillos. null si no hay.
 */
export function surfaceAt(mesh, x, y, zTop = 0) {
  mesh.updateWorldMatrix(true, true);
  _o.set(x, y, zTop + 6).applyMatrix4(mesh.matrixWorld);
  _d.set(0, 0, -1).transformDirection(mesh.matrixWorld);
  _rc.set(_o, _d);
  const skip = (o) => { for (let p = o; p && p !== mesh.parent; p = p.parent) if (p.name === 'tornillo' || p.userData.tool || p.name === 'ghostDepth' || p.name === 'ghostPlug') return true; return false; };
  for (const h of _rc.intersectObject(mesh, true)) {
    if (skip(h.object) || !h.face) continue;
    _n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
    if (_n.dot(_d) > -0.2) continue; // cara de costado o de abajo
    return mesh.worldToLocal(h.point.clone()).z;
  }
  return null;
}

/**
 * Tornillos sobre la cara plana, solo donde el destornillador llega libre: ni su caña ni su mango
 * tocan nada de la pieza (un gancho que se curva sobre la roseta, un asa). Cada tornillo se apoya en
 * la superficie real (una roseta abombada, no solo la parte plana). Prueba dos a lo largo, dos de
 * costado, y si no, uno solo en el lugar más despejado.
 */
export function autoScrews(mesh, at = null, above = null, kind = 'screw', scale = 1) { // scale: def.toolScale (tornillos y despejes más chicos)
  const F = flatOf(mesh);
  const [x0, x1, y0, y1] = F.ext;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0;
  const L = Math.max(w, h), S = Math.min(w, h);
  const r = clamp(S * 0.16, 0.07 * scale, 0.15 * scale);
  const V = localVerts(mesh);
  // altura de la superficie en (x, y): un rayo que baja por -Z de la pieza y toca su cara de verdad
  // (no un vértice cercano: en una cara lisa los vértices están solo en los bordes). null = ahí no hay
  // cara mirando hacia arriba (un hueco, fuera del borde): ese tornillo quedaría flotando.
  const surf = (x, y) => surfaceAt(mesh, x, y, F.z);
  // despeje: distancia a lo que queda por encima, con caña (delgada) y mango (grueso) del destornillador
  const SHAFT = 0.1 * scale, GRIP = 0.3 * scale;
  // caras de lo que se monta encima que pasan cerca de la altura de la cara (pre-filtradas una vez)
  const T = [];
  if (above?.tris && scale < 1) {
    const A = above.tris, zLo = F.z - 0.15, zHi = F.z + 0.35 + 0.3 * scale;
    for (let i = 0; i < A.length; i += 9) {
      const z0 = Math.min(A[i + 2], A[i + 5], A[i + 8]), z1 = Math.max(A[i + 2], A[i + 5], A[i + 8]);
      if (z1 < zLo || z0 > zHi) continue;
      if (Math.max(A[i], A[i + 3], A[i + 6]) < x0 - 0.3 || Math.min(A[i], A[i + 3], A[i + 6]) > x1 + 0.3) continue;
      if (Math.max(A[i + 1], A[i + 4], A[i + 7]) < y0 - 0.3 || Math.min(A[i + 1], A[i + 4], A[i + 7]) > y1 + 0.3) continue;
      T.push(A.slice(i, i + 9));
    }
  }
  // ¿alguna cara de arriba pasa sobre (x, y) a la altura de la cabeza (de z apenas abajo a z + band)?
  const roofed = (x, y, z, band) => {
    for (const t of T) {
      const d = (t[4] - t[7]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[1] - t[7]);
      if (Math.abs(d) < 1e-9) continue;
      const a = ((t[4] - t[7]) * (x - t[6]) + (t[6] - t[3]) * (y - t[7])) / d;
      const b = ((t[7] - t[1]) * (x - t[6]) + (t[0] - t[6]) * (y - t[7])) / d;
      if (a < -1e-6 || b < -1e-6 || a + b > 1 + 1e-6) continue;
      const zt = a * t[2] + b * t[5] + (1 - a - b) * t[8];
      if (zt > z - 0.04 && zt < z + band) return true;
    }
    return false;
  };
  const clear = ([x, y]) => {
    const z = surf(x, y);
    if (z == null || z < F.z - 0.08 || z > F.z + 0.35) return { z: F.z, worst: -Infinity }; // sin cara, o arriba de otra cosa: no va
    let worst = Infinity;
    for (let i = 0; i < V.length; i += 3) {
      const dz = V[i + 2] - z;
      if (dz < 0.25 * scale) continue;
      const d = Math.hypot(V[i] - x, V[i + 1] - y) - (dz > 1.0 * scale ? GRIP : SHAFT);
      if (d < worst) worst = d;
    }
    // lo que se monta después encima de esta pieza (above, en su marco local): la cabeza no puede quedar debajo
    if (T.length) {
      const band = r * 0.9 + 0.01, rr = r * 1.15; // lo que se monta después solo molesta si se mete en la cabeza
      for (const [ox, oy] of [[0, 0], [rr, 0], [-rr, 0], [0, rr], [0, -rr]]) if (roofed(x + ox, y + oy, z, band)) { worst = Math.min(worst, -1); break; }
    }
    if (above) for (let i = 0; i < above.length; i += 3) {
      const dz = above[i + 2] - z;
      if (dz < -0.05 || dz > 2.5 * scale) continue;
      const d = Math.hypot(above[i] - x, above[i + 1] - y) - (dz > 1.0 * scale ? GRIP : dz > 0.3 * scale ? SHAFT : r + 0.06 * scale);
      if (d < worst) worst = d;
    }
    return { z, worst };
  };
  // el nivel dice dónde (agujeros de montaje que no pisan lo que va arriba después): marco local de la pieza
  if (at) return attachLocal(mesh, at.map(([x, y, rr]) => ({ p: [x, y, surf(x, y) ?? F.z], d: [0, 0, 1], r: rr ?? r })), kind); // [x, y, radio de la cabeza (opcional)]
  const dl = L * 0.36, ds = S * 0.36;
  const along = w >= h ? [[cx - dl, cy], [cx + dl, cy]] : [[cx, cy - dl], [cx, cy + dl]];
  const side = w >= h ? [[cx, cy - ds], [cx, cy + ds]] : [[cx - ds, cy], [cx + ds, cy]];
  // la cabeza entera apoya en la misma cara (ni medio en el aire, ni medio metida en un escalón)
  const seated = ([x, y], loose = false) => {
    const z = surf(x, y);
    if (z == null) return false;
    if (loose) { // cara muy curva (una tapa abombada): el borde de la cabeza puede quedar algo despegado, nunca metido
      let off = 0;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, zs = surf(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
        if (zs != null && zs - z > Math.max(0.002, r * 0.12)) return false;
        if (zs == null || z - zs > r * 1.2) off++;
      }
      return off === 0;
    }
    // alrededor nada más alto que el centro (la cabeza no se mete en un escalón) y poco más bajo
    // (en una cara curva, un tubo, el borde de la cabeza queda apenas despegado; al borde de un hueco, no)
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, zs = surf(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
      if (zs == null || zs - z > Math.max(0.002, r * 0.12) || z - zs > r * 0.5) return false;
    }
    return true;
  };
  const okMemo = new Map();
  const ok = (p) => { const key = p.join(); if (!okMemo.has(key)) okMemo.set(key, clear(p).worst > 0.03 && (scale >= 1 || seated(p))); return okMemo.get(key); };
  let pts;
  if (L >= 0.8 && along.every(ok)) pts = along;
  else if (S >= 0.6 && side.every(ok)) pts = side;
  else if (scale < 1) {
    // herramientas a escala (máquinas grandes): grilla sobre la cara, el par simétrico libre más
    // separado; si no hay par, el mejor lugar libre; si no hay ninguno, sin tornillos (otra herramienta)
    const G = [];
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) G.push([x0 + (w * (0.06 + 0.88 * i / 10)), y0 + (h * (0.06 + 0.88 * j / 10))]);
    let best = null, bs = -Infinity;
    for (const p of G) {
      if (!ok(p)) continue;
      const m = [2 * cx - p[0], 2 * cy - p[1]];
      if (!ok(m)) continue;
      const sc = Math.hypot(p[0] - m[0], p[1] - m[1]);
      if (sc > bs + 1e-6 && sc > r * 2.6) { bs = sc; best = [p, m]; }
    }
    if (!best) { const one = G.filter(ok).sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy))[0]; if (one) best = [one]; }
    if (!best) { // cara abombada: el par libre más separado que apoya aunque sea con el borde despegado
      const okL = (p) => clear(p).worst > 0.03 && seated(p, true);
      for (const p of G) {
        if (!okL(p)) continue;
        const m = [2 * cx - p[0], 2 * cy - p[1]];
        const sc = Math.hypot(p[0] - m[0], p[1] - m[1]);
        if (sc > bs + 1e-6 && sc > r * 2.6 && okL(m)) { bs = sc; best = [p, m]; }
      }
    }
    pts = best || [];
  } else if (above) {
    // grilla sobre la cara: el par simétrico (respecto del centro) más separado que quede libre; si no hay, uno solo
    const G = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) G.push([x0 + (w * (0.08 + 0.84 * i / 8)), y0 + (h * (0.08 + 0.84 * j / 8))]);
    const free = new Map(G.map((p) => [p.join(), clear(p).worst]));
    let best = null, bs = -Infinity;
    for (const p of G) {
      const m = [2 * cx - p[0], 2 * cy - p[1]];
      const a1 = free.get(p.join()), b1 = clear(m).worst;
      if (a1 <= 0.03 || b1 <= 0.03) continue;
      const sc = Math.hypot(p[0] - m[0], p[1] - m[1]) + Math.min(a1, b1) * 0.5;
      if (sc > bs) { bs = sc; best = [p, m]; }
    }
    pts = best || [G.sort((a1, b1) => free.get(b1.join()) - free.get(a1.join()))[0]];
  } else pts = [[...along, ...side, [cx, cy]].sort((a1, b1) => clear(b1).worst - clear(a1).worst)[0]];
  return attachLocal(mesh, pts.map(([x, y]) => ({ p: [x, y, clear([x, y]).z], d: [0, 0, 1], r })), kind);
}

// ----------------------------------------------------------------- herramientas
/** Cuánto mide una unidad de la pieza en el marco de la raíz (las piezas chicas vienen escaladas). */
function unitOf(k, m) { return k.inRoot(m, [1, 0, 0]).p.distanceTo(k.inRoot(m, [0, 0, 0]).p) || 1; }
/** Mazo sobre el lomo de la pieza. hammer: martillo de bola de acero (metal), más chico y con eco metálico. */
export function mallet({ hammer = false, size: size0 = 1 } = {}) { // size: escala del mazo (piezas chicas de metal: un martillito)
  return (k) => {
    const size = size0 * (k.TS || 1);
    const m = k.mesh;
    const T = topOf(m);
    const first = k.first('mallet:' + (m.userData.part?.name || ''));
    const top = k.inRoot(m, [T.x, T.y, T.z], [0, 0, 1]);
    // ¿el golpe queda fuera de la pantalla? (piezas largas con la cámara cerca de la boca): la
    // cámara se aleja suave antes de pegar y vuelve al terminar
    const cam = k.game.stage.camera;
    k.root.updateWorldMatrix(true, false);
    let n = 0;
    // también la mano y la cabeza levantada: el mango sale de costado en pantalla (como en k.mallet)
    const hl = clamp(T.span * unitOf(k, m) * 0.8, 2.2 * (k.TS || 1), 3.0) * (hammer ? 0.85 : 1) * size;
    const camP = k.inRoot(cam).p, O = new THREE.Vector3().crossVectors(top.a, camP.clone().sub(top.p).normalize());
    if (O.lengthSq() < 1e-6) O.set(1, 0, 0);
    O.normalize();
    const hand = top.p.clone().addScaledVector(top.a, 0.5 * size).addScaledVector(O, hl);
    const lifted = hand.clone().addScaledVector(O, -hl * 0.67).addScaledVector(top.a, hl * 0.74);
    for (const p of [top.p.clone(), top.p.clone().addScaledVector(top.a, 1.7), hand, lifted]) {
      const w = p.applyMatrix4(k.root.matrixWorld).project(cam);
      if (w.z <= 1) n = Math.max(n, Math.abs(w.x), Math.abs(w.y)); // (detrás de la cámara no cuenta)
    }
    const zf = n > 0.78 ? Math.min(2.4, n / 0.62) : 1;
    const delay = zf > 1 ? 0.5 : 0;
    if (zf > 1) k.zoom(zf);
    const hits = (first ? [[0.42, 48, 1], [0.84, 34, 0.75]] : [[0.38, 44, 1]]).map(([a, b, c]) => [a + delay, b, c]);
    const joint = k.inRoot(m, [0, 0, 0], [0, 0, 1]).p;
    const handle = clamp(T.span * unitOf(k, m) * 0.8, 2.2 * (k.TS || 1), 3.0);
    const make = (sz, out) => k.mallet(top.p.toArray(), out, hammer
      ? { up: top.a.toArray(), handle: handle * 0.85 * sz, len: 0.95 * sz, r: 0.27 * sz, headColor: 0xc9d1de, bandColor: 0x5d6577, stick: 0xd8443a, metal: true }
      : { up: top.a.toArray(), handle: handle * sz, len: 1.25 * sz, r: 0.42 * sz });
    // el mazo no se mete en ninguna pieza (ni apoyado ni levantado): se prueba el mango hacia otros
    // costados y, si la cabeza no entra, un mazo más chico; queda el primero libre
    let M = null;
    {
      const solids = solidsIn(k.root);
      const Up = top.a.clone().normalize();
      let bn = Infinity;
      for (const f of [1, 0.8, 0.62, 0.48]) {
        for (const deg of [0, 180, 35, -35, 145, -145, 90, -90]) {
          const out = O.clone().applyAxisAngle(Up, (deg * Math.PI) / 180).toArray();
          const C = make(size * f, out);
          const grp = k.root.children[k.root.children.length - 1];
          let n = 0;
          // (apoyado, levantado, y creciendo desde la mano al aparecer)
          for (const [a, sc] of [[0, 1], [-48, 1], [-24, 1], [-18, 0.5], [-18, 0.75]]) { C.scale(sc); C.swing(a); const c0 = clash(grp, solids, { stopAt: bn - n }); n += c0; if (n >= bn) break; }
          C.scale(1);
          if (n < bn) { bn = n; if (M) M.dispose(); M = C; } else C.dispose();
          if (!bn) break;
        }
        if (!bn) break;
      }
    }
    M.scale(0.001);
    const push = top.a.clone().negate();
    const end = hits[hits.length - 1][0] + 0.45;
    const done = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; M.dispose(); k.rest(m); if (zf > 1) k.unzoom(); };
    return {
      dur: end,
      update(t) {
        if (gone) return;
        M.scale(Math.min(ease.inOut((t - delay) / 0.22), 1 - ease.inOut((t - (end - 0.28)) / 0.28)));
        let ang = -18, sink = 0, prev = delay;
        for (const [ti, lift, p] of hits) {
          const upEnd = ti - 0.1;
          if (t >= prev && t < upEnd) ang = -18 - (lift - 18) * ease.inOut((t - prev) / (upEnd - prev));
          else if (t >= upEnd && t < ti) { const u = (t - upEnd) / 0.1; ang = -lift * (1 - u * u); }
          else if (t >= ti && t < ti + 0.16) { const u = (t - ti) / 0.16; ang = -9 * Math.sin(Math.PI * u); sink = 0.035 * p * Math.pow(1 - u, 2); }
          if (t >= ti && !done.has(ti)) {
            done.add(ti);
            k.sound.knock(0, p);
            if (hammer) { k.sound.clink(0.005, 0.9 * p); k.dust([top.p.toArray()], { dir: top.a.toArray(), n: 3, color: '#FFE08A', speed: 2.2, size: 0.14 }); }
            else k.dust([joint.toArray()], { dir: top.a.toArray(), n: Math.round(3 * p) + 1, speed: 1.1 });
          }
          prev = ti + 0.16;
        }
        const tl = hits[hits.length - 1][0] + 0.16;
        if (t >= tl) ang = -18 * ease.inOut((t - tl) / 0.3);
        M.swing(ang);
        k.offset(m, push.x * sink, push.y * sink, push.z * sink);
      },
      end: bye,
    };
  };
}

/** Destornillador sobre los tornillos que trajo la pieza (llegaron flojos: ver outfit). */
export function screws({ follow = 0 } = {}) { return (k) => screwIn(k, { follow }); }

/** Taco de lija sobre la cara de arriba. file: lima de acero (metal), con chispitas. */
export function sand({ file = false } = {}) {
  return (k) => {
    const m = k.mesh;
    const T = topOf(m);
    const [x0, x1, y0, y1] = T.ext;
    const w = x1 - x0, h = y1 - y0;
    const alongX = w >= h;
    const L = Math.max(w, h), S = Math.min(w, h);
    if (L < 0.8) return null;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const u1 = unitOf(k, m);
    const half = Math.min(L * 0.36, 3.4 / u1); // en unidades de la pieza
    const s = clamp((S * u1) / 1.1, 0.6, 1.6); // tamaño del taco (marco de la raíz)
    const quick = !k.first(file ? 'file' : 'sand');
    const strokes = quick ? 3 : 5;
    const per = 0.4;
    let t0 = 0.22;
    let dur = t0 + strokes * per + 0.3;
    // el taco: base de corcho, lija abajo, agarre arriba
    const g = new THREE.Group();
    g.name = file ? 'lima' : 'lija';
    const mats = file
      ? [new THREE.MeshStandardMaterial({ color: 0x9aa3b5, roughness: 0.45, metalness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0x6b7385, roughness: 0.8, metalness: 0.5 }), new THREE.MeshStandardMaterial({ color: 0xc4683f, roughness: 0.6 })]
      : [new THREE.MeshStandardMaterial({ color: 0xc79a5b, roughness: 0.9 }), new THREE.MeshStandardMaterial({ color: 0xe0d2a8, roughness: 1 }), new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.5 })];
    const add = (geo, mat, y, x = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, 0); o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; g.add(o); };
    if (file) {
      add(new THREE.BoxGeometry(1.7, 0.08, 0.3), mats[0], 0.04);           // hoja de la lima
      for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.03, 0.02, 0.3), mats[1], 0.09, -0.75 + i * 0.19); // picado
      add(new THREE.CylinderGeometry(0.13, 0.15, 0.8, 14).rotateZ(Math.PI / 2), mats[2], 0.18, 1.25); // mango de madera
    } else {
      add(new THREE.BoxGeometry(1.5, 0.05, 0.8), mats[1], 0.025);
      add(new THREE.BoxGeometry(1.5, 0.32, 0.8), mats[0], 0.21);
      add(new THREE.CapsuleGeometry(0.2, 0.75, 4, 12).rotateZ(Math.PI / 2), mats[2], 0.5);
    }
    g.scale.setScalar(0.001);
    k.root.add(g);
    const axis = alongX ? [1, 0, 0] : [0, 1, 0];
    const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), B = new THREE.Matrix4();
    const audio = k.game.audio;
    let said = -1, gone = false, yoff = 0;
    const place = (u) => {
      const px = alongX ? cx + u * half : cx, py = alongX ? cy : cy + u * half;
      const at = k.inRoot(m, [px, py, T.z + yoff], axis);
      const up = k.inRoot(m, [0, 0, 0], [0, 0, 1]).a;
      X.copy(at.a).normalize(); Y.copy(up).normalize(); Z.crossVectors(X, Y).normalize();
      B.makeBasis(X, Y, Z);
      g.quaternion.setFromRotationMatrix(B);
      g.position.copy(at.p);
      return { p: at.p, up: Y };
    };
    // ¿el recorrido se sale de la pantalla? (estantes y tableros largos con la cámara cerca de la boca):
    // como con el mazo, la cámara se aleja un poco antes de lijar y vuelve al terminar; y el taco va y
    // viene solo por la parte que se ve (de cada lado, hasta donde llega la pantalla)
    const cam = k.game.stage.camera;
    k.root.updateWorldMatrix(true, false);
    const reach = s * 0.9; // medio taco, en el marco de la raíz
    const scr = (u) => {
      const p = place(u).p;
      let n = 0;
      for (const d of [-reach, reach]) {
        const q = p.clone().addScaledVector(X, d).applyMatrix4(k.root.matrixWorld).project(cam);
        n = Math.max(n, q.z <= 1 ? Math.max(Math.abs(q.x), Math.abs(q.y)) : 9);
      }
      return n;
    };
    const nOut = Math.max(scr(-1), scr(1));
    const zf = nOut > 0.82 ? Math.min(1.6, nOut / 0.8) : 1;
    let lo = -1, hi = 1;
    if (zf > 1 || nOut > 0.82) {
      const fits = (u) => scr(u) / zf <= 0.86;
      hi = 0; while (hi < 1 && fits(Math.min(1, hi + 0.05))) hi = Math.min(1, hi + 0.05);
      lo = 0; while (lo > -1 && fits(Math.max(-1, lo - 0.05))) lo = Math.max(-1, lo - 0.05);
    }
    // apoyado sobre la cara sin hundirse en ella (una cara apenas curva, un relieve): se levanta lo justo
    {
      const solids = solidsIn(k.root);
      g.scale.setScalar(s);
      const hits = () => { let n = 0; for (const u of [lo, lo / 2, 0, hi / 2, hi]) { place(u); n += clash(g, solids); } return n; };
      for (let i = 0; i < 8 && hits() > 0; i++) yoff += 0.02 / u1;
      g.scale.setScalar(0.001);
    }
    // (zoom propio, aplicado al empezar a lijar: si va después del mazo, no se mezcla con el del mazo)
    let zoomed = false;
    if (zf > 1) { t0 += 0.5; dur += 0.5; }
    const bye = () => { if (gone) return; gone = true; g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); mats.forEach((x) => x.dispose()); if (zoomed) { zoomed = false; k.game.stage.zoomTarget /= zf; } };
    return {
      dur,
      update(t) {
        if (gone) return;
        if (zf > 1 && !zoomed) { zoomed = true; k.game.stage.zoomTarget *= zf; }
        g.scale.setScalar(Math.max(0.001, s * Math.min(ease.inOut((t - (t0 - 0.22)) / 0.2), 1 - ease.inOut((t - (dur - 0.25)) / 0.25))));
        const ph = Math.max(0, t - t0) / per; // trazos
        const sv = t < t0 ? 0 : t < t0 + strokes * per ? Math.sin(ph * Math.PI) : 0;
        const u = sv >= 0 ? sv * hi : -sv * lo; // de un lado hasta hi, del otro hasta lo
        const at = place(u);
        const i = Math.floor(ph);
        if (t >= t0 && i < strokes && i !== said) {
          said = i;
          if (audio && audio.ok && audio.ctx) audio._noise(audio.ctx.currentTime + 0.005, per * 0.9, 'bandpass', (file ? 4200 : 2600) + (i % 2) * 500, file ? 1.4 : 0.6, 0.06 * (audio.volume ?? 1), per * 0.7);
          k.dust([at.p.toArray()], file ? { dir: at.up.toArray(), n: 3, color: '#FFE7A0', speed: 1.8, size: 0.12 } : { dir: at.up.toArray(), n: 2, color: '#EBDDBF', speed: 0.7, size: 0.2 });
        }
      },
      end: bye,
    };
  };
}

/**
 * La cabeza de una tuerca o bulón, medida de la pieza: perfil radial por franjas de altura (marco
 * local). Busca, de arriba hacia abajo, la franja cuyo radio es el de la cabeza (r si se conoce) y
 * no se confunde con una arandela, una brida o la pieza ancha donde va montada.
 * { r: radio a los vértices, z0, z1: alto de la cabeza, phase: ángulo de un vértice (rad) }
 */
export function headOf(mesh, r = null, h = null) {
  const V = localVerts(mesh);
  let lo = Infinity, hi = -Infinity;
  for (let i = 2; i < V.length; i += 3) if (V[i] >= 0.03) { lo = Math.min(lo, V[i]); hi = Math.max(hi, V[i]); }
  if (!(hi > lo)) return null;
  const N = 48, dz = (hi - lo) / N;
  const bins = [...Array(N)].map(() => ({ r: 0, a: 0, n: 0 }));
  for (let i = 0; i < V.length; i += 3) {
    const z = V[i + 2]; if (z < 0.03) continue;
    const B = bins[Math.min(N - 1, Math.floor((z - lo) / dz))];
    const rr = Math.hypot(V[i], V[i + 1]);
    if (r != null && rr > r * 1.45) continue; // la pieza ancha donde va la tuerca (rueda, cubo) no cuenta
    B.n++; if (rr > B.r) { B.r = rr; B.a = Math.atan2(V[i + 1], V[i]); }
  }
  const zOf = (j) => lo + (j + 0.5) * dz;
  // radio buscado: el dado; si no, el de la parte de arriba de la pieza (la cabeza)
  let want = r;
  if (want == null) { want = 0; for (let j = N - 1; j >= Math.floor(N * 0.75); j--) want = Math.max(want, bins[j].r); }
  if (!(want > 0)) return null;
  const ok = (B, f0, f1) => B.n && B.r >= want * f0 && B.r <= want * f1;
  // primero con tolerancia justa (una arandela o una brida apenas más ancha no cuenta como cabeza);
  // si así no aparece (r aproximado), con más margen
  for (const [a0, a1, b0, b1] of r != null ? [[0.85, 1.12, 0.85, 1.12], [0.75, 1.3, 0.7, 1.35]] : [[0.8, 1.25, 0.7, 1.3]]) {
    let j0 = -1;
    if (h != null) { const jh = Math.max(0, Math.min(N - 1, Math.floor((h - lo) / dz))); for (let d = 0; d < N && j0 < 0; d++) for (const j of [jh - d, jh + d]) if (j >= 0 && j < N && ok(bins[j], a0, a1)) { j0 = j; break; } }
    else for (let j = N - 1; j >= 0; j--) if (ok(bins[j], a0, a1)) { j0 = j; break; }
    if (j0 < 0) continue;
    let ja = j0, jb = j0;
    const inRun = (j) => !bins[j].n || ok(bins[j], b0, b1);
    // una franja más angosta en el medio (el domo o la caña que asoman dentro de la cabeza, que solo
    // tiene vértices en sus aristas) no corta la cabeza si enseguida sigue la cabeza
    const SK = Math.max(4, Math.ceil((want * 0.5) / dz));
    const skip = (j, d) => { for (let s = 1; s <= SK; s++) { const q = j + d * s; if (q < 0 || q >= N) return 0; if (bins[q].n && ok(bins[q], b0, b1)) return s; if (bins[q].n && bins[q].r > want * b1) return 0; } return 0; };
    for (let s; ja > 0;) { if (inRun(ja - 1)) ja--; else if ((s = skip(ja, -1))) ja -= s; else break; }
    for (let s; jb < N - 1;) { if (inRun(jb + 1)) jb++; else if ((s = skip(jb, 1))) jb += s; else break; }
    while (ja < j0 && !bins[ja].n) ja++; // (franjas vacías en las puntas: el largo de una varilla, no la cabeza)
    while (jb > j0 && !bins[jb].n) jb--;
    let best = bins[j0];
    for (let j = ja; j <= jb; j++) if (bins[j].n && bins[j].r > best.r) best = bins[j];
    // alto justo: los vértices de la cabeza (los bins son gruesos en una pieza alta, como un pilar)
    let z0 = zOf(ja) - dz / 2, z1 = zOf(jb) + dz / 2, lo2 = Infinity, hi2 = -Infinity;
    const pad = Math.max(dz, want);
    for (let i = 0; i < V.length; i += 3) {
      const z = V[i + 2]; if (z < z0 - pad || z > z1 + pad) continue;
      const rr = Math.hypot(V[i], V[i + 1]);
      if (rr >= want * b0 && rr <= want * b1) { lo2 = Math.min(lo2, z); hi2 = Math.max(hi2, z); }
    }
    if (hi2 > lo2) { z0 = Math.max(0, lo2); z1 = hi2; }
    return { r: best.r, z0, z1, phase: best.a };
  }
  return null;
}

/**
 * Llave estriada: la boca es un anillo fino con el agujero hexagonal del tamaño justo de la cabeza
 * (alineado con sus caras), del mismo alto que la cabeza. Aprieta en dos tirones de un paso de
 * simetría cada uno: entre tirón y tirón se levanta, vuelve y se calza de nuevo (no gira a través de la
 * tuerca). La tuerca vuelve exacta (simetría).
 */
// dir: hacia dónde va el mango (en el marco del conjunto), para sacarlo de una pared o columna
export function wrench({ r = null, dir = null, h = null } = {}) { // h: altura de la boca (local de la pieza), para una tuerca chica sobre una pieza ancha (el cubo de una rueda)
  return (k) => {
    const m = k.mesh;
    const T = topOf(m);
    const [x0, x1, y0, y1] = T.ext;
    const U = unitOf(k, m);
    const head = headOf(m, r, h);
    // sin cabeza reconocible: el radio dado (o el del lomo) y la altura de antes
    const rl = head ? head.r : (r ?? Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1), 0.15));
    const h0 = head ? head.z0 : T.z * 0.3, h1 = head ? head.z1 : T.z;
    const hc = h ?? (h0 + h1) / 2;
    const phase = head ? head.phase : 0;
    const R = rl * U; // radio de la cabeza a los vértices (mundo de la raíz)
    const sym = m.userData.part?.sym > 0 ? m.userData.part.sym : 60;
    const turn = sym <= 90 ? sym : sym / 2; // cada tirón, un paso de simetría: la boca vuelve a calzar
    const steel = new THREE.MeshStandardMaterial({ color: 0xbfc7d4, roughness: 0.3, metalness: 0.7 });
    const grip = new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.5 });
    const c = k.inRoot(m, [0, 0, hc], [0, 0, 1]);
    const ax = c.a.clone().normalize();
    // alto de la boca: el de la cabeza (un poco menos), ni una chapa finita ni un tubo
    const th = clamp((h1 - h0) * U * 0.82, 0.22 * R, 0.6 * R);
    const g = new THREE.Group();
    g.name = 'llave';
    g.userData.fit = { head: !!head, r: rl, given: r, z0: h0, z1: h1, step: m.userData.part?.name };
    const add = (geo, mat, x) => { const o = new THREE.Mesh(geo, mat); o.position.x = x; o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; g.add(o); return o; };
    const ring = new THREE.Shape();
    const RO = R * 1.26, RH = R * 1.05; // borde de afuera y agujero (vértices), con un pelo de juego
    ring.absarc(0, 0, RO, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    for (let i = 0; i <= 6; i++) { const t = (i % 6) * Math.PI / 3; i ? hole.lineTo(RH * Math.cos(t), RH * Math.sin(t)) : hole.moveTo(RH * Math.cos(t), RH * Math.sin(t)); }
    ring.holes.push(hole);
    const mouth = add(new THREE.ExtrudeGeometry(ring, { depth: th, bevelEnabled: false, curveSegments: 28 }).translate(0, 0, -th / 2), steel, 0);
    const bar = add(new THREE.BoxGeometry(R * 3.4, R * 0.62, th * 0.7), steel, R * 2.9);
    const hand = add(new THREE.BoxGeometry(R * 1.8, R * 0.8, th * 0.95), grip, R * 3.9);
    // reach: largo del mango (1 = normal; una llave más corta entra donde la larga choca con una pared)
    const reachTo = (f) => { bar.scale.x = f; bar.position.x = R * (1.2 + 1.7 * f); hand.scale.x = f; hand.position.x = R * (1.2 + 2.7 * f); };
    // el agujero hexagonal mira con las caras de la cabeza (ángulo de un vértice, en el marco de la llave)
    const vtx = k.inRoot(m, [Math.cos(phase), Math.sin(phase), hc]).p.sub(c.p);
    const _qi = new THREE.Quaternion();
    const align = () => { const v = vtx.clone().applyQuaternion(_qi.copy(g.quaternion).invert()); mouth.rotation.z = Math.atan2(v.y, v.x); };
    g.scale.setScalar(0.001);
    k.root.add(g);
    // ¿el mango (4.8 radios de la tuerca) se sale de cuadro? la cámara se abre lo justo
    k.root.updateWorldMatrix(true, false);
    const sideA = new THREE.Vector3(1, 0, 0).addScaledVector(ax, -ax.x);
    if (sideA.lengthSq() < 1e-4) sideA.set(0, 1, 0).addScaledVector(ax, -ax.y);
    sideA.normalize();
    const sideB = new THREE.Vector3().crossVectors(ax, sideA);
    let nW = 0;
    for (const d of [sideA, sideB, sideA.clone().negate(), sideB.clone().negate()]) {
      const w = c.p.clone().addScaledVector(d, R * 4.8).applyMatrix4(k.root.matrixWorld).project(k.game.stage.camera);
      if (w.z <= 1) nW = Math.max(nW, Math.abs(w.x), Math.abs(w.y));
    }
    const zW = nW > 0.85 ? Math.min(2.4, nW / 0.72) : 1;
    if (zW > 1) k.zoom(zW);
    // el mango hacia la cámara (se ve de frente el tirón)
    // el mango va de costado en la pantalla (hacia la cámara quedaría de punta, un palito); solo si la
    // tuerca mira justo a la cámara se usa la proyección. Se apunta con la cámara de ese momento, hasta
    // el primer tirón (la cámara todavía se está acomodando cuando aparece la llave).
    const X0 = new THREE.Vector3();
    const aim = () => {
      const view = k.inRoot(k.game.stage.camera).p.sub(c.p).normalize();
      X0.copy(view).addScaledVector(ax, -view.dot(ax));
      if (Math.abs(view.dot(ax)) < 0.97) X0.crossVectors(ax, view);
      if (dir) { X0.set(...dir); X0.addScaledVector(ax, -X0.dot(ax)); }
      if (X0.lengthSq() < 1e-6) X0.set(1, 0, 0).addScaledVector(ax, -ax.x);
      X0.normalize();
    };
    aim();
    const base = m.quaternion.clone();
    const qz = new THREE.Quaternion(), qa = new THREE.Quaternion(), B = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3();
    const t0 = 0.42, pull = 0.36, back = 0.38;
    // entra y sale por arriba de la cabeza, a lo largo del eje (no crece desde adentro de la tuerca)
    // cuánto sube para soltar la cabeza: lo justo para pasar por encima (no hasta la punta de una antena)
    const lift0 = (head ? (h1 - hc) * U + th / 2 + R * 0.35 : (Math.max(T.z, h1) - hc) * U + R * 0.6);
    let lift = 0;
    // el mango no se mete en ninguna pieza: se prueban giros alrededor de la tuerca (empezando por el de
    // costado a la cámara), en reposo y al final del tirón, y se queda con el primero libre
    const pose = (wr) => {
      qa.setFromAxisAngle(ax, ((wr + off) * Math.PI) / 180);
      X.copy(X0).applyQuaternion(qa);
      Z.crossVectors(ax, X); // base derecha (X, ax × X, ax): al revés quedaba espejada y la llave salía torcida
      B.makeBasis(X, Z, ax);
      g.quaternion.setFromRotationMatrix(B);
      g.position.copy(c.p).addScaledVector(ax, lift + seat);
    };
    let off = 0, seat = 0;
    if (!dir) {
      const solids = solidsIn(k.root);
      g.scale.setScalar(1);
      let bn = Infinity, bo = 0, bs = 0;
      // (si ningún giro queda libre, la boca sube un poco por la cabeza, sin soltarla: tuercas hundidas)
      const top = Math.max(0, (h1 > h0 ? h1 - hc : 0) * unitOf(k, m) - 0.12 * R);
      let bf = 1, bh = Infinity;
      // (entre las que no chocan, la que menos queda tapada desde la cámara: un mango detrás de un disco no se ve)
      const eye = k.game.stage.camera.getWorldPosition(new THREE.Vector3());
      for (const f of [1, 0.72, 0.5]) {
        reachTo(f);
        for (const sh of [0, 0.5 * top, top]) {
          seat = sh;
          for (const o of [0, 180, 30, -30, 150, -150, 60, -60, 120, -120, 90, -90]) {
            off = o;
            pose(0); align(); let n = clash(g, solids, { stopAt: bn + 1 });
            if (n <= bn) { pose(turn); n += clash(g, solids, { stopAt: bn - n + 1 }); }
            if (n > bn) continue;
            const hd = n === 0 ? hiddenFrom(bar, solids, eye) + hiddenFrom(hand, solids, eye) : 0;
            if (n < bn || (n === 0 && hd + 4 <= bh)) { bn = n; bh = n === 0 ? hd : Infinity; bo = o; bs = sh; bf = f; }
            if (!bn && bh <= 3) break;
          }
          if (!bn || !top) break;
        }
        if (!bn) break;
      }
      off = bo; seat = bs; reachTo(bf);
      g.scale.setScalar(0.001);
    }
    pose(0); align();
    const dur = t0 + 2 * (pull + back) + 0.25;
    const said = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; m.quaternion.copy(base); g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); steel.dispose(); grip.dispose(); if (zW > 1) k.unzoom(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        g.scale.setScalar(Math.max(0.001, Math.min(ease.inOut(t / 0.18), 1 - ease.inOut((t - (dur - 0.12)) / 0.12))));
        lift = lift0 * Math.max(1 - ease.inOut((t - 0.1) / (t0 - 0.12)), ease.inOut((t - (dur - 0.26)) / 0.18));
        // giro de la llave (deg) y de la tuerca (acumulado)
        let wr = 0, nut = 0, hop = 0;
        const u = t - t0;
        if (u <= 0 && !off) aim();
        if (u > 0) {
          const cyc = pull + back, i = Math.min(1, Math.floor(u / cyc)), r = u - i * cyc;
          nut = turn * i;
          if (i > 1 || u >= 2 * cyc) { nut = 2 * turn; wr = 0; }
          else if (r < pull) { const e = ease.inOut(r / pull); wr = turn * e; nut += turn * e; if (!said.has('p' + i)) { said.add('p' + i); k.sound.screw(0, 5, pull / 6, 0.8); } }
          else {
            // se levanta de la cabeza, vuelve y se calza de nuevo (no gira a través de la tuerca)
            const rb = (r - pull) / back;
            wr = turn * (1 - ease.inOut((rb - 0.2) / 0.6)); nut += turn;
            hop = lift0 * Math.sin(Math.PI * clamp(rb, 0, 1));
            if (!said.has('c' + i)) { said.add('c' + i); k.sound.clink(0, 0.5); }
          }
        }
        lift += hop;
        m.quaternion.copy(base).multiply(qz.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (nut * Math.PI) / 180));
        pose(wr);
      },
      end: bye,
    };
  };
}

/**
 * Aceitera: se acerca por encima de la pieza (ejes, husillos, roldanas, engranajes), se inclina y le
 * echa tres gotas de aceite que caen y brillan; después se va.
 */
export function oil({ at = null, up: upL = [0, 0, 1], frame = false } = {}) { // frame: encuadre absoluto (la cámara viene de muy cerca de la boca)
  return (k) => {
    const m = k.mesh;
    const T = topOf(m);
    // at: punto (local de la pieza) donde caen las gotas, p. ej. la rosca justo donde entra en su buje
    const top = k.inRoot(m, at || [T.x, T.y, T.z], upL);
    const up = top.a.clone().normalize();
    const cam = k.inRoot(k.game.stage.camera).p;
    const side = cam.clone().sub(top.p); side.addScaledVector(up, -side.dot(up));
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0).addScaledVector(up, -up.x);
    side.normalize().applyAxisAngle(up, 1.2); // de costado en pantalla: se ve el pico y la gota
    // ¿la aceitera queda fuera de cuadro? (pieza chica con la cámara encima): se abre lo justo
    k.root.updateWorldMatrix(true, false);
    let nO = 0;
    const TS = k.TS || 1;
    for (const p of [top.p.clone(), top.p.clone().addScaledVector(up, 1.7 * TS).addScaledVector(side, 1.1 * TS), top.p.clone().addScaledVector(up, 0.5 * TS).addScaledVector(side, 1.5 * TS)]) {
      const w = p.applyMatrix4(k.root.matrixWorld).project(k.game.stage.camera);
      if (w.z <= 1) nO = Math.max(nO, Math.abs(w.x), Math.abs(w.y));
    }
    let zO = nO > 0.8 ? Math.min(2.4, nO / 0.66) : 1;
    if (frame) {
      // centrada entre el lomo y la aceitera, con la esfera que las contiene ocupando 2/3 de la pantalla
      zO = 1;
      const st = k.game.stage, sc = k.root.matrixWorld.getMaxScaleOnAxis() || 1;
      const c = top.p.clone().addScaledVector(up, 0.9 * TS).addScaledVector(side, 0.6 * TS);
      const half = Math.tan((st.camera.fov * Math.PI) / 360) * Math.min(1, st.camera.aspect);
      const D0 = st.baseCamPos.length() * (st.fitScale || 1);
      k.frameOn(c.toArray(), { zoom: clamp((2.4 * TS * sc) / (half * 0.66) / D0 / st.zoomTarget, 0.35, 3), k: 1 });
    }
    if (zO > 1) k.zoom(zO);
    const g = new THREE.Group(); g.name = 'aceitera';
    const red = new THREE.MeshStandardMaterial({ color: 0xe23b3b, roughness: 0.4, metalness: 0.2 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0b44c, roughness: 0.3, metalness: 0.7 });
    const add = (geo, mat, p, rz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); o.rotation.z = rz; o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; g.add(o); };
    add(new THREE.CylinderGeometry(0.42, 0.48, 0.55, 20), red, [0, 0.28, 0]);            // cuerpo
    add(new THREE.CylinderGeometry(0.2, 0.4, 0.22, 20), brass, [0, 0.66, 0]);            // tapa
    add(new THREE.CylinderGeometry(0.035, 0.07, 1.25, 10), brass, [-0.52, 0.95, 0], 0.85); // pico
    add(new THREE.TorusGeometry(0.18, 0.04, 8, 16, Math.PI), red, [0.48, 0.42, 0], -Math.PI / 2); // asa
    g.scale.setScalar(0.001);
    k.root.add(g);
    // marco: Y = arriba de la pieza, X = hacia el costado (el pico apunta a -X, hacia la pieza)
    const X = side.clone(), Y = up.clone(), Z = new THREE.Vector3();
    const B = new THREE.Matrix4();
    const q0 = new THREE.Quaternion();
    const tilt = new THREE.Quaternion();
    // la punta del pico (marco de la aceitera, sin escala): (-0.97, 1.3); al inclinarse 50° cae sobre el lomo
    const tipL = new THREE.Vector3(-0.97, 1.3, 0);
    let hTip = 0.55; // la punta, tanto por encima del lomo
    const frameAt = (deg) => { X.copy(side).applyAxisAngle(up, (deg * Math.PI) / 180); Z.crossVectors(X, Y).normalize(); B.makeBasis(X, Y, Z); q0.setFromRotationMatrix(B); };
    const poseAt = (a, sc) => {
      tilt.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (a * Math.PI) / 180);
      g.quaternion.copy(q0).multiply(tilt);
      const tipW = tipL.clone().applyQuaternion(tilt).applyQuaternion(q0).multiplyScalar(sc);
      g.position.copy(top.p).addScaledVector(up, hTip * TS).sub(tipW);
    };
    // la aceitera no se mete en ninguna pieza: se prueban costados (empezando por el de perfil a la
    // cámara) y, si ninguno queda libre, la punta un poco más arriba; se mira derecha y ya inclinada
    {
      const solids = solidsIn(k.root);
      let bn = Infinity, best = [0, 0.55];
      for (const h of [0.55, 0.85, 1.2]) {
        hTip = h;
        for (const deg of [0, 180, 40, -40, 140, -140, 80, -80, 110, -110]) {
          frameAt(deg);
          // (la postura entera: llegando chica y derecha, inclinada, y volviendo mientras se achica)
          let n = 0;
          for (const [a, f] of [[78, 1], [0, 1], [39, 1], [20, 0.7], [0, 0.5], [0, 0.3]]) {
            g.scale.setScalar(TS * f); poseAt(a, TS * f);
            n += clash(g, solids, { stopAt: bn - n });
            if (n >= bn) break;
          }
          // (unos pocos puntos son la punta del pico rozando donde echa la gota: eso no cuenta, y así
          // queda la postura de perfil en vez de una que esconde el pico)
          if (n <= 6) n = 0;
          if (n < bn) { bn = n; best = [deg, h]; }
          if (!bn) break;
        }
        if (!bn) break;
      }
      // (si ninguna queda libre es un rincón apretado: mejor la de siempre, cerca de la pieza, que una
      // aceitera flotando lejos; lo tapado se ve en silueta)
      if (bn > 0) best = [0, 0.55];
      frameAt(best[0]); hTip = best[1];
      g.scale.setScalar(0.001);
    }
    const quick = !k.first('oil');
    const drops = quick ? 2 : 3;
    const T0 = 0.3, T1 = 0.55, per = 0.32;
    const dur = T1 + drops * per + 0.4;
    const said = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); red.dispose(); brass.dispose(); if (frame) k.unframe(); else if (zO > 1) k.unzoom(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        const sc = Math.max(0.001, Math.min(ease.inOut(t / 0.25), 1 - ease.inOut((t - (dur - 0.3)) / 0.3))) * (k.TS || 1);
        g.scale.setScalar(sc);
        const a = 78 * ease.inOut((t - T0) / 0.25) * (1 - ease.inOut((t - (dur - 0.45)) / 0.3)); // el pico queda mirando abajo
        poseAt(a, sc); // la punta justo arriba del lomo
        for (let i = 0; i < drops; i++) {
          const ti = T1 + i * per;
          if (t >= ti && !said.has(i)) {
            said.add(i);
            k.dust([top.p.clone().addScaledVector(up, (hTip - 0.1) * TS).toArray()], { dir: up.clone().negate().toArray(), n: 2, color: '#F0A21E', speed: 1.2 * TS, size: 0.3 * TS });
            const au = k.game.audio;
            if (au && au.ok && au.ctx) au._tone(au.ctx.currentTime + 0.12, 'sine', 900, 380, 0.05 * (au.volume ?? 1), 0.12, 0.002);
          }
        }
      },
      end: bye,
    };
  };
}

/**
 * Destornillador que gira la pieza misma (un tornillo suelto, un collar con prisionero): apoya la
 * punta en el centro del lomo y da una vuelta entera; la pieza termina exacta donde estaba.
 */
// at/axis: punta y eje (marco de la pieza) para un prisionero de costado (un collar): ahí la pieza no
// gira, gira solo el tornillito
export function driver({ at = null, axis = null } = {}) {
  return (k) => {
    const m = k.mesh;
    const T = topOf(m);
    const own = !!at; // prisionero propio: la pieza queda quieta
    const tipAt = () => (at ? k.inRoot(m, at, axis || [0, 0, 1]) : k.inRoot(m, [T.x, T.y, T.z + 0.02], [0, 0, 1]));
    const sd = k.screwdriver();
    sd.scale(0.001);
    const base = m.quaternion.clone(), pos0 = m.position.clone();
    // gira sobre su propio centro (el centro del lomo), no sobre el enchufe: un bisel o una tapa con el
    // enchufe en una pestaña de costado daba la vuelta entera alrededor de la pestaña
    const C = new THREE.Vector3(T.x, T.y, 0);
    const qz = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3();
    const quick = !k.first('driver');
    const turns = 1, T0 = 0.25, D = quick ? 0.6 : 0.9;
    const dur = T0 + D + 0.35;
    let said = 0, gone = false;
    const spinTo = (deg) => {
      qz.setFromAxisAngle(Z, (deg * Math.PI) / 180);
      m.quaternion.copy(base).multiply(qz);
      d.copy(C).sub(C.clone().applyQuaternion(qz)).multiply(m.scale).applyQuaternion(base);
      m.position.copy(pos0).add(d);
    };
    // ¿el mango queda fuera de cuadro? (un tornillo chico con la cámara encima): se abre lo justo
    k.root.updateWorldMatrix(true, false);
    const tip0 = tipAt();
    let nD = 0;
    for (const p of [tip0.p.clone(), tip0.p.clone().addScaledVector(tip0.a, 3.4)]) {
      const w = p.applyMatrix4(k.root.matrixWorld).project(k.game.stage.camera);
      if (w.z <= 1) nD = Math.max(nD, Math.abs(w.x), Math.abs(w.y));
    }
    const zD = nD > 0.85 ? Math.min(3, nD / 0.72) : 1;
    if (zD > 1) k.frameOn(tip0.p.clone().addScaledVector(tip0.a, 1.0).toArray(), { zoom: Math.max(1.05, zD * 0.8), k: 1 });
    const bye = () => { if (gone) return; gone = true; m.quaternion.copy(base); m.position.copy(pos0); sd.dispose(); if (zD > 1) k.unframe(); };
    return {
      dur,
      update(t) {
        if (gone) return;
        sd.scale(Math.min(ease.inOut(t / 0.2), 1 - ease.inOut((t - (dur - 0.22)) / 0.22)));
        const u = Math.max(0, Math.min(1, (t - T0) / D));
        const spin = 360 * turns * ease.inOut(u);
        if (!own) spinTo(spin);
        const tip = tipAt();
        const lift = t < T0 ? 0.6 * (1 - ease.inOut(t / T0)) : t > T0 + D ? 0.6 * ease.inOut((t - T0 - D) / 0.3) : 0;
        sd.set(tip.p.clone().addScaledVector(tip.a, lift), tip.a, spin);
        if (t >= T0 && !said) { said = 1; k.sound.screw(0, 8, D / 8, 0.85); }
        if (t >= T0 + D && said === 1) { said = 2; k.sound.clink(0, 0.35); }
      },
      end: bye,
    };
  };
}

/**
 * Patitas de un componente para soldar (se ponen antes de que llegue: la pieza viene con sus patas a la
 * vista). Del borde de la pieza, en los dos extremos del lado largo, sale un alambre doblado que baja
 * hasta su pad de cobre en la plaqueta; el estaño (escondido hasta que se suelda) va arriba del pad.
 */
export function solderLegs(mesh, { legs = 2, pad = true, at = null } = {}) {
  if (mesh.userData._solder) return mesh.userData._solder;
  // Todo en el marco del enchufe: z = 0 es la cara donde la pieza apoya sobre la plaqueta (las clavijas
  // quedan debajo, adentro de la placa). Patas, pads y estaño van SOBRE ese plano, nunca adentro.
  const PM = mesh.userData.part?.plugs?.main?.matrix || new THREE.Matrix4();
  const PI = PM.clone().invert();
  const V = localVerts(mesh), q = new THREE.Vector3();
  let sum = 0;
  for (let i = 0; i < V.length; i += 3) sum += q.set(V[i], V[i + 1], V[i + 2]).applyMatrix4(PI).z;
  const sg = sum >= 0 ? 1 : -1; // de qué lado del plano está el cuerpo
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < V.length; i += 3) {
    q.set(V[i], V[i + 1], V[i + 2]).applyMatrix4(PI);
    if (q.z * sg < 0.02) continue; // clavijas y la cara de apoyo no cuentan para la silueta
    x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
  }
  if (!isFinite(x0)) { x0 = y0 = -0.3; x1 = y1 = 0.3; }
  const z0 = 0;
  const un = 1 / (mesh.scale.x || 1);
  const gap = 0.16 * un, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const alongX = x1 - x0 >= y1 - y0;
  // at: el nivel dice dónde soldar (las patas que la pieza ya tiene, p. ej. las de un chip): solo estaño
  const pts = at ? at.map(([x, y]) => ({ L: [x, y, z0], E: [cx, cy, z0], bare: true })) : (legs === 1 ? [1] : [-1, 1]).map((s) => (alongX
    ? { L: [s < 0 ? x0 - gap : x1 + gap, cy, z0], E: [s < 0 ? x0 : x1, cy, z0] }
    : { L: [cx, s < 0 ? y0 - gap : y1 + gap, z0], E: [cx, s < 0 ? y0 : y1, z0] }));
  const g = new THREE.Group(); g.name = 'patas'; g.userData.tool = true;
  const wireM = new THREE.MeshStandardMaterial({ color: 0xd3d8e2, roughness: 0.3, metalness: 0.85 });
  const padM = new THREE.MeshStandardMaterial({ color: 0xe9a23b, roughness: 0.35, metalness: 0.7 });
  const tinM = new THREE.MeshStandardMaterial({ color: 0xeef1f6, emissive: 0xffb050, emissiveIntensity: 0, roughness: 0.12, metalness: 0.9 });
  const wr = 0.055 * un, hw = 0.16 * un, lift = 0.012 * un; // apenas arriba del cobre de la placa
  const mk = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.raycast = () => {}; o.castShadow = false; o.userData.tool = true; g.add(o); return o; };
  const blobs = pts.map(({ L, E, bare }) => {
    if (bare) {
      const b = mk(new THREE.SphereGeometry(0.075 * un, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), tinM, L[0], L[1], z0 + lift);
      b.scale.set(0.001, 0.001, 0.001);
      return b;
    }
    const dx = L[0] - E[0], dy = L[1] - E[1], len = Math.hypot(dx, dy);
    const bar = mk(new THREE.BoxGeometry(len + wr / 2, wr, wr), wireM, (L[0] + E[0]) / 2 + Math.sign(dx) * wr / 4, (L[1] + E[1]) / 2 + Math.sign(dy) * wr / 4, z0 + hw);
    bar.rotation.z = Math.atan2(dy, dx);
    mk(new THREE.BoxGeometry(wr, wr, hw + wr / 2 - lift), wireM, L[0], L[1], z0 + lift + (hw + wr / 2 - lift) / 2);
    const top = pad ? 0.024 * un : lift;
    if (pad) mk(new THREE.CylinderGeometry(0.15 * un, 0.15 * un, 0.022 * un, 24).rotateX(Math.PI / 2), padM, L[0], L[1], z0 + 0.002 * un + 0.011 * un); // pad (la placa no trae)
    const b = mk(new THREE.SphereGeometry(0.11 * un, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), tinM, L[0], L[1], z0 + top); // cono de estaño
    b.scale.set(0.001, 0.001, 0.001);
    return b;
  });
  if (sg < 0) g.scale.z = -1;
  g.applyMatrix4(PM);
  mesh.add(g);
  // puntos en el marco local de la pieza (los usa el soldador)
  const toL = (a) => q.set(a[0], a[1], a[2] * sg).applyMatrix4(PM).toArray();
  const ptsL = pts.map(({ L, E }) => ({ L: toL(L), E: toL(E) }));
  const n = new THREE.Vector3(0, 0, sg).transformDirection(PM).toArray();
  mesh.userData._solder = { pts: ptsL, z0, blobs, tinM, un, n };
  return mesh.userData._solder;
}

/**
 * Soldador (electrónica): la punta va a cada pata del componente, sobre su pad de cobre; sale un hilito
 * de humo y crece el cono de estaño, que queda puesto. El mango se inclina hacia afuera de la pieza.
 */
export function solder({ legs = 2 } = {}) {
  return (k) => {
    const m = k.mesh;
    const S = solderLegs(m, { legs });
    const u1 = unitOf(k, m);
    const camO = k.game.stage.camera;
    k.root.updateWorldMatrix(true, false);
    const ndc = (p) => { const w = p.clone().applyMatrix4(k.root.matrixWorld).project(camO); return w.z > 1 ? 9 : Math.max(Math.abs(w.x), Math.abs(w.y)); };
    const span = Math.max(...S.pts.map((q) => Math.hypot(q.L[0] - q.E[0], q.L[1] - q.E[1]))) + Math.hypot(S.pts[0].L[0] - S.pts[S.pts.length - 1].L[0], S.pts[0].L[1] - S.pts[S.pts.length - 1].L[1]);
    const s = clamp(span * u1 * 0.4, 0.55, 0.85);
    const pts = S.pts.map(({ L, E }) => {
      const tip = L.map((v, j) => v + S.n[j] * 0.1 * S.un);
      const at = k.inRoot(m, tip, S.n);
      const up = at.a.clone().normalize();
      const out = at.p.clone().sub(k.inRoot(m, E).p);
      out.addScaledVector(up, -out.dot(up));
      if (out.lengthSq() < 1e-8) out.set(1, 0, 0).addScaledVector(up, -up.x);
      out.normalize();
      const dir = up.clone().multiplyScalar(Math.cos(0.6)).addScaledVector(out, Math.sin(0.6)).normalize(); // de la punta al mango
      return { p: at.p, dir, up };
    });
    const best = Math.max(...pts.map((q) => ndc(q.p.clone().addScaledVector(q.dir, 3.1 * s))));
    const up = pts[0].up;
    const zf = best > 0.9 ? Math.min(2.2, best / 0.8) : 1; // lo justo para que entre el soldador entero
    if (zf > 1) k.zoom(zf);
    const g = new THREE.Group(); g.name = 'soldador';
    const tipM = new THREE.MeshStandardMaterial({ color: 0xc9ced8, roughness: 0.3, metalness: 0.8 });
    const hotM = new THREE.MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xff5a1e, emissiveIntensity: 0.0, roughness: 0.4 });
    const gripM = new THREE.MeshStandardMaterial({ color: 0x2f6fd6, roughness: 0.55 });
    const ringM = new THREE.MeshStandardMaterial({ color: 0x24272f, roughness: 0.6 });
    const add = (geo, mat, y) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = false; o.raycast = () => {}; o.userData.tool = true; g.add(o); return o; };
    add(new THREE.ConeGeometry(0.05, 0.28, 12), hotM, 0.14).rotation.x = Math.PI; // punta (apunta a -Y)
    add(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 12), tipM, 0.78);              // caño
    add(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 16), ringM, 1.38);            // protector
    add(new THREE.CylinderGeometry(0.15, 0.13, 1.3, 18), gripM, 2.12);             // mango
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 10), ringM, 2.94);            // cable
    k.root.add(g);
    const Y1 = new THREE.Vector3(0, 1, 0);
    // el soldador no se mete en ninguna pieza (un capacitor alto al lado, la carcasa): para cada pata se
    // prueban otros costados y menos inclinación, apoyado y levantado, y queda el primero libre
    {
      const solids = solidsIn(k.root);
      g.scale.setScalar(s);
      for (const q of pts) {
        const out0 = q.dir.clone().addScaledVector(q.up, -q.dir.dot(q.up)).normalize();
        let bn = Infinity, bd = q.dir;
        for (const tilt of [0.6, 0.35, 0.15]) {
          for (const deg of [0, 45, -45, 90, -90, 135, -135, 180]) {
            const o = out0.clone().applyAxisAngle(q.up, (deg * Math.PI) / 180);
            const d = q.up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(o, Math.sin(tilt)).normalize();
            g.quaternion.setFromUnitVectors(Y1, d);
            let n = 0;
            for (const lf of [0, 0.5]) { g.position.copy(q.p).addScaledVector(d, lf * s); n += clash(g, solids, { stopAt: bn - n }); if (n >= bn) break; }
            if (n < bn) { bn = n; bd = d; }
            if (!bn) break;
          }
          if (!bn) break;
        }
        q.dir = bd;
      }
    }
    g.scale.setScalar(0.001);
    const quick = !k.first('solder');
    const per = quick ? 0.55 : 0.7, T0 = zf > 1 ? 0.65 : 0.3;
    const dur = T0 + pts.length * per + 0.35;
    const said = new Set();
    let gone = false;
    const bye = () => { if (gone) return; gone = true; if (zf > 1) k.unzoom(); S.blobs.forEach((b) => b.scale.set(1, 1, 1)); S.tinM.emissiveIntensity = 0; g.removeFromParent(); g.traverse((x) => { if (x.isMesh) { x.geometry.dispose(); x.material.dispose(); } }); };
    return {
      dur,
      update(t) {
        if (gone) return;
        const sc = Math.max(0.001, s * Math.min(ease.inOut(t / 0.25), 1 - ease.inOut((t - (dur - 0.28)) / 0.28)));
        g.scale.setScalar(sc);
        const i = clamp(Math.floor((t - T0) / per), 0, pts.length - 1);
        const r = (t - T0 - i * per) / per; // 0..1 dentro de cada pata
        // baja, toca (0.25..0.7) y sube un poco para ir a la otra pata
        const lift = t < T0 ? 0.5 : r < 0.25 ? 0.5 * (1 - ease.inOut(r / 0.25)) : r < 0.7 ? 0 : 0.5 * ease.inOut((r - 0.7) / 0.3);
        const P = pts[i].p, dirW = pts[i].dir;
        g.quaternion.setFromUnitVectors(Y1, dirW);
        g.position.copy(P).addScaledVector(dirW, lift * sc);
        const touching = t >= T0 && r >= 0.25 && r < 0.7;
        hotM.emissiveIntensity = touching ? 0.9 : 0.25;
        if (t >= T0 && r >= 0.25) {
          const key = 'p' + i;
          const gr = Math.max(0.001, clamp((r - 0.25) / 0.35, 0, 1));
          S.blobs[i].scale.set(gr, gr, gr);
          S.tinM.emissiveIntensity = touching ? 0.5 : 0;
          if (!said.has(key)) {
            said.add(key);
            k.dust([P.toArray()], { dir: up.toArray(), n: 3, color: '#E9ECF2', speed: 0.9, size: 0.22 });
            const au = k.game.audio;
            if (au && au.ok && au.ctx) au._noise(au.ctx.currentTime + 0.01, per * 0.45, 'highpass', 5200, 0.7, 0.045 * (au.volume ?? 1), per * 0.4);
          }
        }
      },
      end: bye,
    };
  };
}

/**
 * Cable (electrónica): la ficha ya entró en su puerto; el cable se tiende desde ahí hasta la otra punta
 * siguiendo su recorrido, con la ficha de la punta adelante, y termina con un clic al enchufarse. La
 * cámara se abre para que se vea el recorrido entero. La pieza trae userData.cable (kit: cablePart).
 */
/**
 * Cable: la ficha ya quedó en el puerto; el cable se tiende solo hasta el aparato, con la cámara
 * siguiendo la punta (yaw: de dónde a dónde da la vuelta la cámara, en grados; ver cablePart.view).
 */
export function cable({ yaw = [180, 180], el = 45, backdrop = null } = {}) {
  return (k) => {
    const m = k.mesh, C = m.userData.cable;
    if (!C) return null;
    // tranquilo: la cámara llega primero y se queda QUIETA mirando todo el recorrido (seguir la punta
    // mareaba); el cable corre parejo y al final se queda mirando el enchufe
    const hold = 0.7, run = Math.min(4.6, 2.0 + C.length * 0.15), tail = 1.0;
    const dur = hold + run + tail;
    C.set(0);
    let clicked = false, lastTick = 0;
    const st = k.game.stage;
    k._shot = {};
    const sm = (u) => u * u * u * (u * (u * 6 - 15) + 10); // smootherstep: sin tirones al arrancar ni al frenar
    // todo lo que tiene que entrar en cuadro (marco de la malla): el recorrido, la ficha y la zapatilla
    const pts = [];
    for (let i = 0; i <= 40; i++) pts.push(C.curve.getPointAt(i / 40));
    const SB = C.stripBox;
    let wall = null;
    if (SB) {
      const X = new THREE.Vector3(), Yb = new THREE.Vector3(), T = new THREE.Vector3();
      SB.basis.extractBasis(X, Yb, T);
      const o = SB.end.clone().addScaledVector(SB.tg, SB.L);
      for (const a of [0, SB.w]) for (const b of [-1, 1]) for (const c of [-1, 1]) pts.push(o.clone().addScaledVector(T, a).addScaledVector(X, b * SB.l / 2).addScaledVector(Yb, c * SB.h / 2));
      // la pared: justo detrás de la zapatilla, de frente al cable (la zapatilla queda apoyada en el zócalo)
      const tH = T.clone().addScaledVector(C.up, -T.dot(C.up));
      if (tH.lengthSq() > 1e-4) wall = { n: tH.normalize().negate(), p: o.clone().addScaledVector(T, SB.w + 0.04) };
    }
    const c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    const tanV = Math.tan((19 * Math.PI) / 180), asp = st.camera.aspect;
    // la distancia justa para que entre todo (con margen) desde una dirección
    const fit = (dir) => {
      const right = new THREE.Vector3().crossVectors(C.up, dir).normalize(), upv = new THREE.Vector3().crossVectors(dir, right);
      let D = 0;
      for (const p of pts) {
        const q = p.clone().sub(c), z = q.dot(dir);
        D = Math.max(D, z + Math.abs(q.dot(right)) / (tanV * asp * 0.8), z + Math.abs(q.dot(upv)) / (tanV * 0.8));
      }
      return Math.max(D, 4);
    };
    // de las direcciones permitidas (yaw), la que muestra el cable más grande, del lado de la pared
    // (con pared: entre las que encuadran casi igual de cerca, la que mejor la mira de frente)
    const cands = [];
    const tryDir = (yw, e, far = 0) => {
      const dir = C.view(yw, e), D = fit(dir), pos = c.clone().addScaledVector(dir, D);
      if (wall && pos.clone().sub(wall.p).dot(wall.n) < 0.5) return;
      cands.push({ dir, D, pos, far, face: wall ? dir.clone().addScaledVector(C.up, -dir.dot(C.up)).normalize().dot(wall.n) : 0 });
    };
    for (let i = 0; i <= 12; i++) for (const e of [el, Math.min(78, el + 22)]) tryDir(yaw[0] + ((yaw[1] - yaw[0]) * i) / 12, e, e === el ? 0 : 1);
    // ¿qué tapa el cable desde ahí? (un monitor delante del teclado): se cuentan los puntos tapados
    m.updateWorldMatrix(true, false);
    const solids = [];
    k.root.traverse((o) => { if (o.isMesh && o.visible && !o.userData.tool && o.name !== 'glass') { let p = o; while (p && p !== m) p = p.parent; if (!p) solids.push(o); } });
    const rc = new THREE.Raycaster();
    const probe = pts.filter((_, i) => i % 4 === 0 && i <= 40).map((p) => m.localToWorld(p.clone().addScaledVector(C.up, C.r * 2.5))); // un pelo arriba: que el piso o el escritorio donde apoya no cuente
    for (const x of cands) {
      const from = m.localToWorld(x.pos.clone());
      x.hid = 0;
      for (const p of probe) {
        const d = p.clone().sub(from), L = d.length();
        rc.set(from, d.normalize()); rc.far = L - 0.15;
        if (rc.intersectObjects(solids, false).length) x.hid++;
      }
    }
    // si desde el lado pedido algo lo tapa, se prueba la vuelta entera
    if (Math.min(...cands.map((x) => x.hid)) > 0) {
      const n0 = cands.length;
      for (let i = 0; i < 24; i++) for (const e of [el, Math.min(78, el + 22)]) tryDir(i * 15, e, 2);
      for (const x of cands.slice(n0)) {
        const from = m.localToWorld(x.pos.clone());
        x.hid = 0;
        for (const p of probe) { const d = p.clone().sub(from), L = d.length(); rc.set(from, d.normalize()); rc.far = L - 0.15; if (rc.intersectObjects(solids, false).length) x.hid++; }
      }
    }
    const hidMin = Math.min(...cands.map((x) => x.hid));
    const farMin = Math.min(...cands.filter((x) => x.hid <= hidMin).map((x) => x.far));
    const ok = cands.filter((x) => x.hid <= hidMin && x.far === farMin);
    const Dmin = Math.min(...ok.map((x) => x.D));
    let best = null;
    for (const x of ok) if (x.D <= Dmin * 1.3 && (!best || x.face - x.D / Dmin * 0.05 > best.face - best.D / Dmin * 0.05)) best = x;
    if (!best) { const dir = C.view((yaw[0] + yaw[1]) / 2, el); best = { dir, D: fit(dir) }; best.pos = c.clone().addScaledVector(dir, best.D); wall = null; }
    const shot = () => {
      m.updateWorldMatrix(true, false);
      st.cine = { pos: m.localToWorld(best.pos.clone()), look: m.localToWorld(c.clone()), rate: 2.2, fov: 38 };
      if (st.camMode !== 'cine') st.setCamMode('cine');
    };
    // la mesa puede estar girada (el puerto mirando a la cámara): la toma se endereza con el escritorio
    const upW = () => C.view(0, 90).transformDirection(m.matrixWorld);
    const upright = (w) => st.camera.up.set(0, 1, 0).lerp(upW(), w).normalize();
    // escenario (electrodomésticos, con zapatilla): piso y pared, aparecen con la toma y se van con ella
    const set = (backdrop ?? !!SB) ? stageSet(m, C, pts, wall, footprint(k.root, m)) : null;
    const As = k.L.def.assemblies, lastA = As[As.length - 1];
    const last = k.L.assembly === lastA && !k.L.subDef && k.L.si >= lastA.steps.length - 1; // ¿la última pieza del nivel?
    return {
      dur,
      update(t) {
        const u = Math.min(1, Math.max(0, (t - hold) / run));
        const e = sm(u);
        C.set(e);
        shot();
        upright(sm(Math.min(1, t / hold)) * (1 - sm(Math.max(0, (t - (dur - 0.5)) / 0.5))));
        if (set) { const a = sm(Math.min(1, t / hold)), out = Math.min(a, 1 - sm(Math.max(0, (t - (dur - 0.45)) / 0.45))); set.fade(last ? a : out, out); }
        // roce del cable sobre el piso
        if (e - lastTick > 0.06 && e < 0.97) { lastTick = e; k.sound.screw(0, 1, 0.02, 0.35); }
        if (u >= 1 && !clicked) {
          clicked = true;
          k.sound.latch(0, 1.1);
          const end = k.inRoot(m, C.curve.getPointAt(1).toArray(), C.curve.getTangentAt(1).toArray());
          k.dust([end.p.toArray()], { dir: end.a.toArray(), n: 8, color: '#BFE3FF', speed: 1.8, size: 0.12 });
        }
      },
      // vuelta suave a la cámara de armado. Si era la última pieza, la toma queda quieta y el piso
      // se queda (el cable sigue apoyado): la vitrina final arranca desde acá, sin ir y volver
      end() {
        C.set(1);
        if (last && set) { set.fade(1, 0); k.L.cableSet = set; return; }
        if (set) set.dispose(); st.blendSlow = true; k.endCam();
      },
    };
  };
}

/** Piso (y pared) bajo el cable: hijos de la malla, en su marco; fade(0..1). */
/** Esquinas de cada malla de la máquina (sin herramientas), en el marco de m. */
function footprint(root, m) {
  const out = [], v = new THREE.Vector3(), Mi = new THREE.Matrix4();
  if (!root) return out;
  root.updateWorldMatrix(true, true);
  Mi.copy(m.matrixWorld).invert();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.tool || o.userData.ghost || o.name === 'ghostPlug' || o.name === 'ghostDepth' || !o.geometry?.attributes?.position) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    if (b.isEmpty()) return;
    for (let i = 0; i < 8; i++) out.push(v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld).applyMatrix4(Mi).clone());
  });
  return out;
}

function stageSet(m, C, pts, wall, foot = []) {
  const g = new THREE.Group(); g.name = 'escenario';
  const up = C.up.clone().normalize();
  let fy = Infinity;
  for (const p of pts) fy = Math.min(fy, p.dot(up));
  fy -= C.r + 0.004; // el cable apoya en el piso
  const mats = [];
  const mat = (color, rough = 0.85) => { const x = new THREE.MeshStandardMaterial({ color, roughness: rough, transparent: true, opacity: 0, depthWrite: false }); mats.push(x); return x; };
  const add = (geo, mt, M) => { const o = new THREE.Mesh(geo, mt); o.applyMatrix4(M); o.raycast = () => {}; o.receiveShadow = true; o.castShadow = false; g.add(o); return o; };
  // marco del piso: Y = arriba, X/Z cualquiera horizontal (alineado a la pared si hay)
  const any = Math.abs(up.x) < 0.7 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const Xh = (wall ? new THREE.Vector3().crossVectors(up, wall.n) : any.addScaledVector(up, -any.dot(up))).normalize();
  const Zh = new THREE.Vector3().crossVectors(Xh, up).normalize();
  const B = new THREE.Matrix4().makeBasis(Xh, up, Zh);
  // centrado bajo todo (la máquina, el cable y la zapatilla), medido en el plano del piso: centrado
  // solo en el cable la máquina quedaba en el borde del círculo (y afuera en la vitrina final)
  const all = pts.concat(foot);
  const flat = (p) => p.clone().addScaledVector(up, -p.dot(up));
  const ctr = new THREE.Box3().setFromPoints(all.map(flat)).getCenter(new THREE.Vector3());
  const c0 = ctr.clone().addScaledVector(up, fy);
  const R = Math.max(...all.map((p) => flat(p).distanceTo(ctr))) + 2.2;
  add(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), mat(0xeadfcd), new THREE.Matrix4().makeTranslation(c0.x, c0.y, c0.z).multiply(B));
  if (wall) {
    // la pared: de frente al cable, con zócalo; arranca en el piso
    const wp = wall.p.clone().addScaledVector(up, fy - wall.p.dot(up));
    const Wb = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, wall.n).normalize(), up, wall.n);
    const T = (x, y, z) => new THREE.Matrix4().makeTranslation(wp.x, wp.y, wp.z).multiply(Wb).multiply(new THREE.Matrix4().makeTranslation(x, y, z));
    add(new THREE.PlaneGeometry(R * 1.6, 4.5), mat(0xf6f1ea), T(0, 2.25, 0));
    add(new THREE.BoxGeometry(R * 1.6, 0.32, 0.06), mat(0xd7ccbb, 0.6), T(0, 0.16, 0.03));
  }
  m.add(g);
  return {
    // fade(piso, pared): la pared se puede ir sola (el piso se queda bajo el cable hasta la vitrina)
    fade(a, aw = a) { mats.forEach((x, i) => { const v = i === 0 ? a : aw; x.opacity = v; x.depthWrite = v > 0.98; x.transparent = v <= 0.98; }); g.visible = a > 0.01 || aw > 0.01; g.children.forEach((o, i) => { o.visible = (i === 0 ? a : aw) > 0.01; }); },
    dispose() { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); mats.forEach((x) => x.dispose()); },
  };
}

const TOOLS = {
  mallet, screws, sand, wrench, oil, driver, solder, cable,
  hammer: () => mallet({ hammer: true }),
  file: () => sand({ file: true }),
};

/** Herramientas de otros talleres (electrodomésticos: remachadora, pistola de silicona). prep(mesh, def, id): cómo llega la pieza. */
export function registerTool(name, maker, prep = null) { TOOLS[name] = maker; if (prep) PREPS[name] = prep; }
const PREPS = {};

/** Encadena actos: cada herramienta empieza cuando termina la anterior. */
export function seq(makers) {
  return (k) => {
    const acts = [];
    let t = 0;
    for (const mk of makers) { const a = mk(k); if (!a) continue; acts.push({ a, t0: t }); t += a.dur; }
    if (!acts.length) return null;
    const done = new Set();
    const fin = (x) => { if (done.has(x)) return; done.add(x); x.a.end && x.a.end(k); };
    return {
      dur: t,
      update(tt) {
        for (const x of acts) {
          const lt = tt - x.t0;
          if (lt < 0) continue;
          if (lt >= x.a.dur) { fin(x); continue; }
          x.a.update && x.a.update(lt, k);
        }
      },
      end() { acts.forEach(fin); },
    };
  };
}

/**
 * Vértices (en el marco local de `mesh`) de todo lo que después se monta encima de la pieza `id`:
 * sus hijas, y las hijas de sus hijas. Se arman de prueba y se descartan. Para que los tornillos
 * automáticos no queden debajo de un componente que llega más tarde.
 */
export function mountedOn(def, id, mesh) {
  const steps = [];
  const walk = (asm) => { for (const s of asm.steps) { steps.push(s); if (s.sub) walk(s.sub); } };
  def.assemblies.forEach(walk);
  // máquinas grandes con herramientas a escala (toolScale < 1): chequeo fino (caras, vecinos, subconjuntos);
  // los niveles de antes quedan como estaban
  const strict = (def.toolScale || 1) < 1;
  const out = [], tris = [];
  const v = new THREE.Vector3();
  // solo los pasos del mismo (sub)conjunto que la pieza: los ids de pieza se repiten entre subconjuntos
  const mine = new Set(), mineAsm = new Set();
  const own = (asm) => { if (asm.steps.some((s) => s.id === id)) { asm.steps.forEach((s) => mine.add(s)); if (asm.id) mineAsm.add(asm.id); } for (const s of asm.steps) if (s.sub) own(s.sub); };
  def.assemblies.forEach(own);
  const visit = (pid, host, M, depth) => {
    if (depth > 3) return;
    for (const s of steps) {
      // un subconjunto que se monta acá cuenta con su base (la pieza raíz del subconjunto)
      const make = s.sub ? (strict && typeof s.sub.root === 'function' ? s.sub.root : null) : s.make;
      // (también lo que otro conjunto monta más tarde sobre esta pieza: host.asm = el subconjunto de la pieza)
      if (!make || !s.host || s.host.part !== pid || s.assembly || !(s.host.asm ? strict && depth === 0 && mineAsm.has(s.host.asm) : strict ? mine.has(s) : !s.sub)) continue;
      const sock = host.userData.part?.sockets?.[s.host.socket];
      if (!sock) continue;
      let child;
      try { child = make(); } catch (e) { continue; }
      if (!child?.userData?.part) continue;
      const PM = child.userData.part.plugs?.[s.sub ? s.sub.mount?.plug || 'main' : 'main']?.matrix;
      const CM = M.clone().multiply(sock.matrix);
      if (PM) CM.multiply(PM.clone().invert());
      child.updateWorldMatrix(true, true);
      child.traverse((o) => {
        if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.tool) return;
        const OM = CM.clone().multiply(child.matrixWorld.clone().invert().multiply(o.matrixWorld));
        const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 3000));
        for (let i = 0; i < P.count; i += st) { v.fromBufferAttribute(P, i).applyMatrix4(OM); out.push(v.x, v.y, v.z); }
        // y sus caras (los vértices solos no ven una cara lisa grande que pasa por encima de un tornillo)
        const I = o.geometry.index, nt = strict ? (I ? I.count : P.count) / 3 : 0;
        for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) { v.fromBufferAttribute(P, I ? I.getX(3 * t + c) : 3 * t + c).applyMatrix4(OM); tris.push(v.x, v.y, v.z); }
      });
      if (!s.sub) visit(s.id, child, CM, depth + 1);
      child.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); } });
    }
  };
  visit(id, mesh, new THREE.Matrix4(), 0);
  // y las piezas que van después al lado, sobre la misma pieza madre (una tapa vecina que pasa por encima)
  if (strict) try {
    const order = [], asmOf = new Map();
    const walk2 = (asm) => { for (const s of asm.steps) { if (mine.has(s)) { order.push(s); asmOf.set(s, asm); } if (s.sub) walk2(s.sub); } };
    def.assemblies.forEach(walk2);
    const self = order.find((s) => s.id === id && s.make && s.host && !s.host.asm);
    const asm = self && asmOf.get(self);
    const hostMake = self && (self.host.part === 'root' ? (typeof asm.root === 'function' ? asm.root : null) : order.find((s) => s.id === self.host.part)?.make);
    if (hostMake) {
      const host = hostMake();
      const place = (s, child) => {
        const sock = host.userData.part?.sockets?.[s.host.socket];
        const PM = child.userData.part?.plugs?.main?.matrix;
        if (!sock) return null;
        const CM = sock.matrix.clone();
        if (PM) CM.multiply(PM.clone().invert());
        return CM;
      };
      const selfCM = place(self, mesh);
      if (selfCM) {
        const inv = selfCM.clone().invert();
        for (const s of order.slice(order.indexOf(self) + 1)) {
          if (asmOf.get(s) !== asm || s.id === id || s.sub || s.assembly || !s.make || !s.host || s.host.asm || s.host.part !== self.host.part) continue;
          let child; try { child = s.make(); } catch (e) { continue; }
          const CM = child.userData?.part && place(s, child);
          if (!CM) continue;
          const RM = inv.clone().multiply(CM);
          child.updateWorldMatrix(true, true);
          child.traverse((o) => {
            if (!o.isMesh || !o.geometry?.attributes?.position || o.userData.tool) return;
            const OM = RM.clone().multiply(child.matrixWorld.clone().invert().multiply(o.matrixWorld));
            const P = o.geometry.attributes.position, I = o.geometry.index, nt = (I ? I.count : P.count) / 3;
            for (let t = 0; t < nt; t++) for (let c = 0; c < 3; c++) { v.fromBufferAttribute(P, I ? I.getX(3 * t + c) : 3 * t + c).applyMatrix4(OM); tris.push(v.x, v.y, v.z); }
          });
          child.traverse((o) => { if (o.isMesh) o.geometry?.dispose(); });
        }
      }
      host.traverse((o) => { if (o.isMesh) o.geometry?.dispose(); });
    }
  } catch (e) { /* sin vecinos */ }
  if (!out.length && tris.length) out.push(0, 0, -1e3); // (solo caras de vecinos: un vértice lejano para que valga)
  if (out.length) out.tris = tris;
  return out.length ? out : null;
}

/**
 * Equipa un nivel de carpintería: vista de banco, lupa del encastre y las herramientas de cada paso.
 * tools: { stepId: 'mallet' | 'screws' | 'sand' | 'wrench' | 'none' | [varias en orden] };
 * los pasos que no figuran usan `fallback` (el mazo). Los momentos a medida (def.live) se respetan.
 */
export function outfit(def, tools = {}, { view = {}, fallback = 'mallet' } = {}) {
  def.view = { ...BENCH, ...(def.view || {}), ...view };
  def.live = def.live || {};
  def.livePrep = def.livePrep || {};
  const ids = new Set(), stepsOf = {};
  const walk = (asm) => { for (const s of asm.steps) { ids.add(s.id); (stepsOf[s.id] ||= []).push(s); if (s.sub) walk(s.sub); } };
  def.assemblies.forEach(walk);
  // el cable se enchufa con la máquina parada derecha (como queda al final): sin dar vueltas
  for (const [id, spec] of Object.entries(tools)) if ((Array.isArray(spec) ? spec : [spec]).includes('cable')) for (const s of stepsOf[id] || []) if (s.upright == null) s.upright = true;
  for (const id of ids) {
    if (def.live[id]) continue;
    const spec = tools[id] ?? fallback;
    if (!spec || spec === 'none') continue;
    const list = Array.isArray(spec) ? spec : [spec];
    def.live[id] = seq(list.map((n) => TOOLS[n](def.toolOpts?.[id]?.[n]))); // def.toolOpts[id][herramienta]: opciones (p. ej. el radio de la tuerca)
    if (list.includes('screws') && !def.livePrep[id]) def.livePrep[id] = (mesh) => { autoScrews(mesh, def.screwAt?.[id], mountedOn(def, id, mesh), 'screw', def.toolScale || 1); looseScrews(mesh); };
    if (list.includes('cable') && !def.livePrep[id]) def.livePrep[id] = (mesh) => { mesh.userData.cable?.set(0); }; // llega solo la ficha: el cable se tiende después
    if (list.includes('solder') && !def.livePrep[id]) def.livePrep[id] = (mesh) => { solderLegs(mesh, { pad: def.solderPads !== false, at: def.solderAt?.[id] }); }; // llega con sus patitas (si la placa ya tiene pads, no trae los suyos)
    // herramientas registradas: su preparación se suma a la que ya tenga la pieza (p. ej. tornillos + remaches)
    for (const n of list) if (PREPS[n]) { const prev = def.livePrep[id]; def.livePrep[id] = (mesh) => { prev?.(mesh); PREPS[n](mesh, def, id); }; }
  }
  return def;
}
