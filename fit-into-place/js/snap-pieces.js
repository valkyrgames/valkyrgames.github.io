// Basado en /mnt/project-files/piezas/codigo/snap-pieces.js (familia aprobada por Andy).
// v2 del encastre: se conservan los cuerpos, la paleta y las proporciones, pero el conector pasa
// a ser UNO estándar (connectors.js): enchufe macho con dientes que viven adentro del cuerpo y
// zócalo hembra cerrado con la misma silueta + holgura. Al encastrar, las caras quedan al ras.

// Fit Into Place — familia de piezas procedural (three.js r160+)
//
// CONVENCIÓN
// - Eje de ensamblaje: +Z. La estructura crece hacia +Z; cada pieza nueva llega desde +Z
//   con su ENCHUFE (macho) apuntando a -Z y entra en el ZÓCALO (hembra) hundido en la
//   cara +Z de la última pieza.
// - Origen de cada pieza: centro de su cara trasera (z = 0). Cara delantera en z = length.
// - Encadenar: nueva.position.z = anterior.position.z + anterior.userData.length
//   (el enchufe de la nueva queda dentro del zócalo de la anterior).
// - Rotación de juego: alrededor de Z. Orientaciones válidas = k * 360 / symmetry.
//   Ángulo 0 = la llave/saliente principal apunta a +Y (arriba).
//
// userData: { kind, connector (zócalo delantero), plug (enchufe trasero), symmetry, plugSymmetry, length, plugDepth }
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { CONNECTOR, plugOutline, socketOutline } from './connectors.js';

export const PALETTE = {
  yellow: 0xffc21a,
  orange: 0xff7a1f,
  violet: 0x8b4dff,
  teal: 0x17c3a5,
  coral: 0xff5a6e,
  sky: 0x3fb2ff,
  white: 0xf6f3ff,
  ink: 0x3b2a7a, // fondo de zócalos y ventanas
};

// ---------- Conectores: interfaz estándar (medidas en connectors.js) ----------
// Ángulos en grados en el plano XY de la pieza, 0 = +X, antihorario visto desde +Z.
export const PATTERNS = {
  mono: [0], duo: [0, 180], tri: [0, 120, 240], quad: [0, 90, 180, 270],
  hex: [0, 60, 120, 180, 240, 300], key2: [0, 140], key3: [0, 100, 215],
};
export const CONNECTOR_DIMS = { ...CONNECTOR, depth: CONNECTOR.plugDepth };
// biselado de las caras que se apoyan una contra otra: chico, para que la unión sea una línea fina
const SEAM = 0.045;

// symmetry = orientaciones distintas válidas en 360°
export function patternSymmetry(angles) {
  for (let n = angles.length; n >= 1; n--) {
    if (360 % n) continue;
    const step = 360 / n, set = new Set(angles.map((a) => ((a % 360) + 360) % 360));
    if (angles.every((a) => set.has((((a + step) % 360) + 360) % 360))) return n;
  }
  return 1;
}

const V2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
const plugPoints = (angles) => V2(plugOutline(angles));
const socketPoints = (angles) => V2(socketOutline(angles));

// ---------- Materiales ----------
const matCache = new Map();
export function plastic(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.25 }));
  }
  return matCache.get(color);
}
const ink = () => plastic(PALETTE.ink);

// ---------- Geometría (se modela con eje +Y y al final se rota a +Z) ----------
// Formas 2D en plano XY; tras extrudeY el eje y de la forma queda en -Z.
function extrudeY(shape, h, y0, bevel = 0.06, curveSegments = 48) {
  const b = Math.min(bevel, h / 2.2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, h - b * 2), bevelEnabled: b > 0, bevelThickness: b,
    bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + b, 0);
  g.computeVertexNormals();
  return g;
}
const shapeFrom = (pts) => new THREE.Shape(pts);
function circle(r) { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2, false); return s; }
function polygon(n, r, rot = 0) {
  const pts = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2 + rot; pts.push(new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r)); }
  return shapeFrom(pts);
}
function gearShape(teeth, rOut, rIn) {
  const pts = []; const n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 + Math.PI / 2 - ((Math.PI * 2) / n) * 1.5;
    const r = (i % 4 === 1 || i % 4 === 2) ? rOut : rIn;
    pts.push(new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r));
  }
  return shapeFrom(pts);
}
function lobedShape(lobes, rBase, rLobe, pow = 3, rot = Math.PI / 2) {
  const pts = []; const N = 120;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const k = Math.max(0, Math.cos(lobes * (t - rot) / 2)) ** pow; // lóbulos anchos y redondeados
    const r = rBase + (rLobe - rBase) * Math.abs(Math.cos((lobes * (t - rot)) / 2)) ** pow;
    pts.push(new THREE.Vector2(Math.cos(t) * r, Math.sin(t) * r));
  }
  return shapeFrom(pts);
}
function crossShape(arm, half) {
  const p = [[half, half], [half, arm], [-half, arm], [-half, half], [-arm, half], [-arm, -half], [-half, -half], [-half, -arm], [half, -arm], [half, -half], [arm, -half], [arm, half]];
  return shapeFrom(p.map(([x, y]) => new THREE.Vector2(x, y)));
}
function roundRect(d, w, r = 0.06) {
  const s = new THREE.Shape(); const x = -d / 2, y = -w / 2;
  s.moveTo(x + r, y); s.lineTo(x + d - r, y); s.quadraticCurveTo(x + d, y, x + d, y + r);
  s.lineTo(x + d, y + w - r); s.quadraticCurveTo(x + d, y + w, x + d - r, y + w);
  s.lineTo(x + r, y + w); s.quadraticCurveTo(x, y + w, x, y + w - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// ---------- Prisma propio: un solo mesh, chaflán suave, sin caras superpuestas ----------
// Contornos 2D en el plano de la forma; (x, y) a altura h -> (x, h, -y) en el espacio local (eje +Y).
function toPts(shapeOrPts, div = 28) {
  let pts = Array.isArray(shapeOrPts) ? shapeOrPts.map((p) => p.clone()) : shapeOrPts.extractPoints(div).shape;
  const out = [];
  for (const p of pts) if (!out.length || out[out.length - 1].distanceTo(p) > 1e-4) out.push(p);
  if (out.length > 2 && out[0].distanceTo(out[out.length - 1]) < 1e-4) out.pop();
  if (THREE.ShapeUtils.isClockWise(out)) out.reverse();
  return out;
}
function edgeNormals(P) {
  return P.map((p, i) => { const q = P[(i + 1) % P.length]; const d = q.clone().sub(p).normalize(); return new THREE.Vector2(d.y, -d.x); });
}
// desplaza el contorno d hacia afuera (d<0 = hacia adentro), con inglete limitado
// ¿polígono simple? (sin aristas que se crucen ni vértices repetidos)
function simple(P) {
  const n = P.length;
  for (let i = 0; i < n; i++) if (P[i].distanceTo(P[(i + 1) % n]) < 1e-6) return false;
  const cr = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = P[j], d = P[(j + 1) % n];
      if (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) return false;
    }
  }
  return true;
}

// distancia mínima entre los vértices de A y las aristas de B (y al revés)
function minGap(A, B) {
  const seg = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy;
    const t = L > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
    return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
  };
  let m = Infinity;
  for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) m = Math.min(m, seg(p, Q[i], Q[(i + 1) % Q.length]));
  return m;
}

function offset(P, d) {
  const N = edgeNormals(P);
  return P.map((p, i) => {
    const n1 = N[(i - 1 + P.length) % P.length], n2 = N[i];
    const m = n1.clone().add(n2); if (m.lengthSq() < 1e-8) m.copy(n2); m.normalize();
    const k = Math.max(0.5, m.dot(n2));
    return p.clone().addScaledVector(m, d / k);
  });
}
class Builder {
  constructor() { this.pos = []; this.nor = []; }
  tri(a, b, c, na, nb, nc, want) {
    // corrige el sentido para que la cara mire hacia 'want'
    const e1 = new THREE.Vector3().subVectors(b, a), e2 = new THREE.Vector3().subVectors(c, a);
    const fn = new THREE.Vector3().crossVectors(e1, e2);
    if (fn.lengthSq() < 1e-14) return;
    if (fn.dot(want) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
    for (const v of [a, b, c]) this.pos.push(v.x, v.y, v.z);
    for (const n of [na, nb, nc]) this.nor.push(n.x, n.y, n.z);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    return g;
  }
}
const V3 = (p, h) => new THREE.Vector3(p.x, h, -p.y);
const N3 = (n, ny = 0) => new THREE.Vector3(n.x, ny, -n.y).normalize();
const SMOOTH = Math.cos(THREE.MathUtils.degToRad(32));

// paredes laterales entre anillos [{pts, h, ny}] ; inward = paredes que miran hacia adentro (huecos)
function walls(B, rings, inward = false) {
  const P = rings[0].pts, n = P.length;
  const sgn = inward ? -1 : 1;
  const EN = edgeNormals(rings[Math.min(1, rings.length - 1)].pts).map((v) => v.multiplyScalar(sgn));
  const vn = (i, e) => {
    // normal de vértice i para la arista e: suave si el ángulo es chico, dura si no
    const prev = EN[(e - 1 + n) % n], cur = EN[e], next = EN[(e + 1) % n];
    const other = i === e ? prev : next;
    return cur.dot(other) > SMOOTH ? cur.clone().add(other).normalize() : cur.clone();
  };
  for (let r = 0; r < rings.length - 1; r++) {
    const A = rings[r], C = rings[r + 1];
    for (let e = 0; e < n; e++) {
      const i = e, j = (e + 1) % n;
      const ni = vn(i, e), nj = vn(j, e);
      const a = V3(A.pts[i], A.h), b = V3(A.pts[j], A.h), c = V3(C.pts[j], C.h), d = V3(C.pts[i], C.h);
      const na = N3(ni, A.ny), nb = N3(nj, A.ny), nc = N3(nj, C.ny), nd = N3(ni, C.ny);
      const want = N3(EN[e], (A.ny + C.ny) / 2);
      B.tri(a, b, c, na, nb, nc, want); B.tri(a, c, d, na, nc, nd, want);
    }
  }
}
// sin puntos repetidos: un contorno metido para adentro (bisel = radio de la esquina) junta varios
// vértices en uno y el triangulador tapaba el agujero del zócalo con un triángulo grande encima
function dedup(P) {
  const out = [];
  for (const p of P) if (!out.length || out[out.length - 1].distanceTo(p) > 1e-5) out.push(p);
  while (out.length > 3 && out[0].distanceTo(out[out.length - 1]) <= 1e-5) out.pop();
  return out;
}
function cap(B, outer, holes, h, up) {
  outer = dedup(outer); holes = holes.map(dedup);
  // triangulateShape espera contorno horario y huecos antihorarios
  const o = THREE.ShapeUtils.isClockWise(outer) ? outer : outer.slice().reverse();
  const hs = holes.map((h) => (THREE.ShapeUtils.isClockWise(h) ? h.slice().reverse() : h));
  const tris = THREE.ShapeUtils.triangulateShape(o.map((p) => p.clone()), hs.map((h) => h.map((p) => p.clone())));
  const all = o.concat(...hs);
  const n = new THREE.Vector3(0, up ? 1 : -1, 0);
  for (const [i, j, k] of tris) B.tri(V3(all[i], h), V3(all[j], h), V3(all[k], h), n, n, n, n);
}
// Prisma sólido con chaflán c arriba y abajo. hole = contorno del zócalo (opcional) hundido 'holeDepth' desde arriba.
export function prismGeometry(outerShape, y0, y1, c = 0.06, hole = null, holeDepth = 0, hc = 0.025) {
  const P = toPts(outerShape);
  c = Math.min(c, (y1 - y0) / 2.5);
  const B = new Builder();
  const k = 0.75; // inclinación de la normal en el chaflán
  // con zócalo, el chaflán superior es chico para no comerse la pared alrededor de las ranuras
  let ct = hole ? Math.min(c, 0.05) : c;
  let inP = c > 0 ? offset(P, -c) : P;
  let inT = ct > 0 ? offset(P, -ct) : P;
  for (let i = 0; i < 6 && c > 0.004 && !simple(inP); i++) { c *= 0.6; inP = offset(P, -c); }
  for (let i = 0; i < 6 && ct > 0.004 && !simple(inT); i++) { ct *= 0.6; inT = offset(P, -ct); }
  const rings = c > 0
    ? [{ pts: inP, h: y0, ny: -k }, { pts: P, h: y0 + c, ny: -0.15 }, { pts: P, h: y1 - ct, ny: 0.15 }, { pts: inT, h: y1, ny: k }]
    : [{ pts: P, h: y0, ny: 0 }, { pts: P, h: y1, ny: 0 }];
  walls(B, rings);
  const through = hole && holeDepth >= y1 - y0 - 1e-6;
  if (!through) cap(B, inP, [], y0, false);
  if (hole) {
    const H = toPts(hole);
    const Hout = offset(H, hc); // borde del hueco achaflanado
    cap(B, inT, [Hout], y1, true);
    const yf = y1 - holeDepth;
    if (through) {
      cap(B, inP, [Hout], y0, false);
      walls(B, [{ pts: Hout, h: y1, ny: 0.7 }, { pts: H, h: y1 - hc, ny: 0 }, { pts: H, h: y0 + hc, ny: 0 }, { pts: Hout, h: y0, ny: -0.7 }], true);
    } else walls(B, [{ pts: Hout, h: y1, ny: 0.7 }, { pts: H, h: y1 - hc, ny: 0 }, { pts: H, h: yf, ny: 0 }], true);
  } else cap(B, inP, [], y1, true);
  return B.geometry();
}
function flatCap(shapeOrPts, h) { const B = new Builder(); cap(B, toPts(shapeOrPts), [], h, true); return B.geometry(); }

const PLUG_DEPTH = CONNECTOR.plugDepth;
const SOCKET_DEPTH = CONNECTOR.socketDepth;

// connector = array de ángulos (o nombre de PATTERNS) o null para cara lisa
const resolve = (p) => (p == null ? null : Array.isArray(p) ? p : PATTERNS[p]);

// Prisma con chaflanes independientes abajo (cb) y arriba (ct). Sin tapa inferior si capBottom = false.
export function prism2(shapeOrPts, y0, y1, cb, ct, capBottom = true, smooth = true) {
  const P = toPts(shapeOrPts);
  const B = new Builder(); const k = 0.75;
  let pb = cb > 0 ? offset(P, -cb) : P, pt = ct > 0 ? offset(P, -ct) : P;
  for (let i = 0; i < 6 && cb > 0.004 && !simple(pb); i++) { cb *= 0.6; pb = offset(P, -cb); }
  for (let i = 0; i < 6 && ct > 0.004 && !simple(pt); i++) { ct *= 0.6; pt = offset(P, -ct); }
  const rings = [];
  if (cb > 0) rings.push({ pts: pb, h: y0, ny: -k });
  rings.push({ pts: P, h: y0 + cb, ny: cb > 0 ? -0.15 : 0 });
  rings.push({ pts: P, h: y1 - ct, ny: ct > 0 ? 0.15 : 0 });
  if (ct > 0) rings.push({ pts: pt, h: y1, ny: k });
  walls(B, rings);
  if (capBottom) cap(B, pb, [], y0, false);
  cap(B, pt, [], y1, true);
  return B.geometry();
}

// ---- Zócalo cerrado ----
// Collar de y0 a y1 con contorno exterior P y hueco H pasante; chaflán chico arriba (ct) y en
// el borde del hueco (hc). Sin chaflán abajo: continúa el cuerpo sin costura.
function collarGeometry(P, H, y0, y1, ct, hc) {
  const B = new Builder(); const k = 0.75;
  let inT = offset(P, -ct);
  // un bisel igual (o mayor) que el radio de la esquina da vuelta el contorno metido: rulitos que el
  // triangulador tapa con un triángulo grande encima del agujero del zócalo (titila). Se achica.
  for (let i = 0; i < 6 && ct > 0.004 && !simple(inT); i++) { ct *= 0.6; inT = offset(P, -ct); }
  walls(B, [{ pts: P, h: y0, ny: 0 }, { pts: P, h: y1 - ct, ny: 0.15 }, { pts: inT, h: y1, ny: k }]);
  const Hout = offset(H, hc);
  cap(B, inT, [Hout], y1, true);
  walls(B, [{ pts: Hout, h: y1, ny: 0.7 }, { pts: H, h: y1 - hc, ny: 0 }, { pts: H, h: y0, ny: 0 }], true);
  return B.geometry();
}

const inkFloorMat = () => { const m = ink().clone(); m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; return m; };
let _inkFloor; const inkFloor = () => (_inkFloor ||= inkFloorMat());

// Cuerpo completo: sólido de y0 a L-SOCKET_DEPTH + collar con el zócalo + fondo oscuro.
// bevel = chaflán de la cara trasera (se limita a SEAM: es la cara que apoya sobre la pieza anterior).
function socketBlock(g, outerShape, y0, L, color, connector, bevel = 0.09) {
  const ang = resolve(connector);
  const P = toPts(outerShape);
  const cb = Math.min(bevel, SEAM);
  if (!ang) { const m = new THREE.Mesh(prism2(P, y0, L, cb, SEAM), plastic(color)); m.name = 'body'; g.add(m); return; }
  const yS = L - SOCKET_DEPTH;
  // pieza más baja que el zócalo (agujas del reloj): sin cuerpo debajo, el collar ya la cubre entera
  // (un prisma al revés pisaba las paredes del collar y titilaba)
  if (yS > y0 + 1e-3) { const body = new THREE.Mesh(prism2(P, y0, yS, cb, 0), plastic(color)); body.name = 'body'; g.add(body); }
  const H = toPts(socketPoints(ang));
  const collar = new THREE.Mesh(collarGeometry(P, H, yS, L, 0.035, CONNECTOR.mouth), plastic(color)); collar.name = 'socketWall'; g.add(collar);
  // el piso apenas arriba de la tapa del cuerpo: en el mismo plano las dos caras titilan
  const fl = new THREE.Mesh(flatCap(H, yS + 0.004), inkFloor()); fl.name = 'socketFloor'; g.add(fl);
}
function bodyWithSocket(g, outer, L, color, connector, bevel = 0.09) { socketBlock(g, outer(), 0, L, color, connector, bevel); }

// Enchufe: un solo prisma con la silueta estándar, en color de contraste para que se lea antes de
// entrar. Nace 0.01 adentro del cuerpo y tiene un chaflán de entrada en la punta.
export function teethColorFor(color) { return color === PALETTE.white || color === PALETTE.yellow ? PALETTE.violet : PALETTE.white; }
function addPlug(g, type, color) {
  const ang = resolve(type); if (!ang) return;
  const plug = new THREE.Mesh(prism2(plugPoints(ang), -PLUG_DEPTH, 0.01, 0.03, 0), plastic(teethColorFor(color)));
  plug.name = 'plug'; g.add(plug);
}
// a = ángulo en el plano de la forma (0 = +X, 90° = arriba en el juego)
function place(m, r, a, y) { m.position.set(Math.cos(a) * r, y, -Math.sin(a) * r); m.rotation.y = a; return m; }
function lug(g, color, r, a, y, tang, h, radial) {
  g.add(place(new THREE.Mesh(prismGeometry(roundRect(radial, tang), -h / 2, h / 2, 0.05), plastic(color)), r + radial / 2 - 0.05, a, y));
}
// banda = anillo hueco (no invade el zócalo)
function band(g, color, r, y, h) { g.add(new THREE.Mesh(prismGeometry(circle(r), y, y + h, 0.045, circle(r - 0.16), h, 0.0), plastic(color))); }
function stud(g, color, r, a, y, size = 0.11) {
  const geo = new THREE.CylinderGeometry(size, size, 0.08, 20); geo.rotateZ(Math.PI / 2);
  g.add(place(new THREE.Mesh(geo, plastic(color)), r, a, y));
}

function finish(inner, kind, connector, plug, L) {
  inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  inner.rotation.x = Math.PI / 2; // +Y local -> +Z ; y de forma (arriba) -> +Y
  const g = new THREE.Group(); g.add(inner); g.name = kind;
  g.userData = {
    kind, connector, plug, length: L, plugDepth: PLUG_DEPTH,
    symmetry: resolve(connector) ? patternSymmetry(resolve(connector)) : 0,
    plugSymmetry: resolve(plug) ? patternSymmetry(resolve(plug)) : 0,
  };
  return g;
}

// ---------- Familia ----------
// Todas aceptan { color, accent, connector, plug }. plug debe ser el perfil del zócalo de la pieza anterior.

export function makeHub({ color = PALETTE.yellow, accent = PALETTE.white, connector = 'mono', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 1.2, R = 1.12;
  bodyWithSocket(g, () => circle(R), L, color, connector, 0.12);
  // bandas por debajo de la zona del zócalo para no tapar las ranuras abiertas
  band(g, accent, R + 0.05, 0.12, 0.14);
  band(g, accent, R + 0.05, 0.40, 0.14);
  addPlug(g, plug, color);
  return finish(g, 'hub', connector, plug, L);
}

export function makeGear({ color = PALETTE.violet, accent = PALETTE.yellow, connector = 'tri', plug = 'mono', teeth = 10 } = {}) {
  const g = new THREE.Group(); const L = 0.85;
  bodyWithSocket(g, () => gearShape(teeth, 1.42, 1.12), L, color, connector, 0.015);
  for (let i = 0; i < teeth; i += 2) stud(g, accent, 1.42, (i / teeth) * Math.PI * 2 + Math.PI / 2, L / 2, 0.09);
  addPlug(g, plug, color);
  return finish(g, 'gear', connector, plug, L);
}

export function makeWindowRing({ color = PALETTE.orange, connector = 'duo', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 1.0, R = 1.12;
  bodyWithSocket(g, () => circle(R), L, color, connector, 0.14);
  for (let i = 0; i < 6; i++) g.add(place(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.32), ink()), R + 0.003, (i / 6) * Math.PI * 2 + Math.PI / 6, 0.25));
  band(g, PALETTE.white, R + 0.04, 0.0, 0.12);
  addPlug(g, plug, color);
  return finish(g, 'windowRing', connector, plug, L);
}

export function makeNut({ color = PALETTE.violet, connector = 'hex', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 1.0;
  bodyWithSocket(g, () => polygon(6, 1.25, Math.PI / 2), L, color, connector, 0.13);
  addPlug(g, plug, color);
  return finish(g, 'nut', connector, plug, L);
}

export function makeTrefoil({ color = PALETTE.teal, connector = 'key3', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 0.75;
  bodyWithSocket(g, () => lobedShape(3, 1.1, 1.7, 3), L, color, connector, 0.16);
  addPlug(g, plug, color);
  return finish(g, 'trefoil', connector, plug, L);
}

export function makeCross({ color = PALETTE.violet, connector = 'quad', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 0.8;
  bodyWithSocket(g, () => crossShape(1.55, 0.82), L, color, connector, 0.14);
  addPlug(g, plug, color);
  return finish(g, 'cross', connector, plug, L);
}

export function makeLugBlock({ color = PALETTE.white, accent = PALETTE.violet, connector = 'duo', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 1.1, R = 1.12;
  bodyWithSocket(g, () => circle(R), L, color, connector, 0.16);
  lug(g, accent, R, Math.PI / 2, 0.3, 0.5, 0.4, 0.34);
  lug(g, accent, R, Math.PI * 4 / 3, 0.3, 0.5, 0.4, 0.34);
  addPlug(g, plug, color);
  return finish(g, 'lugBlock', connector, plug, L);
}

export function makeRibbed({ color = PALETTE.coral, connector = 'hex', plug = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 1.1, R = 1.1;
  bodyWithSocket(g, () => circle(R), L, color, connector, 0.14);
  for (let i = 0; i < 8; i++) lug(g, color, R - 0.04, (i / 8) * Math.PI * 2 + Math.PI / 8, 0.32, 0.22, 0.46, 0.16);
  addPlug(g, plug, color);
  return finish(g, 'ribbed', connector, plug, L);
}

export function makeSpacer({ color = PALETTE.sky, accent = PALETTE.yellow, connector = 'mono', plug = 'mono' } = {}) {
  // eje corto: tubo fino + collarín; da respiro visual entre piezas anchas
  const g = new THREE.Group(); const L = 1.0;
  const cy = L - SOCKET_DEPTH - 0.12;
  // pestaña trasera del ancho estándar: tapa entero el zócalo de la pieza anterior
  g.add(new THREE.Mesh(prism2(circle(1.0), 0, 0.16, SEAM, 0.05), plastic(accent)));
  g.add(new THREE.Mesh(prism2(circle(0.78), 0.1, cy + 0.06, 0, 0), plastic(color)));
  socketBlock(g, circle(1.12), cy, L, accent, connector, 0.06);
  addPlug(g, plug, color);
  return finish(g, 'spacer', connector, plug, L);
}

// Pieza inicial: tapa sin enchufe
export function makeBase({ color = PALETTE.white, accent = PALETTE.sky, connector = 'mono' } = {}) {
  const g = new THREE.Group(); const L = 0.9;
  bodyWithSocket(g, () => circle(1.12), L, color, connector, 0.12);
  band(g, accent, 1.17, 0.06, 0.16);
  return finish(g, 'base', connector, null, L);
}

export const MAKERS = {
  base: makeBase, hub: makeHub, gear: makeGear, windowRing: makeWindowRing, nut: makeNut,
  trefoil: makeTrefoil, cross: makeCross, lugBlock: makeLugBlock, ribbed: makeRibbed, spacer: makeSpacer,
};
// Conector delantero por defecto de cada pieza
export const DEFAULT_CONNECTOR = { base: 'mono', hub: 'mono', gear: 'tri', windowRing: 'duo', nut: 'hex', trefoil: 'key3', cross: 'quad', lugBlock: 'duo', ribbed: 'hex', spacer: 'mono' };

// Para el juego: cuerpo horneado en coordenadas de pieza (base en z=0, largo en +Z),
// una BufferGeometry por color. Devuelve [{ geometry, color, role }].
// Pasá connector: null / plug: null para obtener el cuerpo liso y poner tu propio collar/buje.
export function bakeGeometries(kind, opts = {}) {
  const grp = MAKERS[kind](opts); grp.updateMatrixWorld(true);
  const byColor = new Map();
  grp.traverse((m) => {
    if (!m.isMesh) return;
    let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    const hex = m.material.color.getHex();
    if (!byColor.has(hex)) byColor.set(hex, []);
    byColor.get(hex).push(geo);
  });
  return [...byColor].map(([color, geos]) => ({ geometry: mergeGeometries(geos), color, role: color === PALETTE.ink ? 'ink' : 'plastic' }));
}

// ---------- Para las piezas de máquina (machine-pieces.js) ----------
// Collar con VARIOS zócalos (placas con ejes laterales). holes = [{ pts:[[x,y]...] }]
export function multiCollarGeometry(outerShape, holes, y0, y1, ct = 0.035, hc = CONNECTOR.mouth, bottom = false) {
  const P = toPts(outerShape);
  const B = new Builder(); const k = 0.75;
  const Hs = holes.map((h) => toPts(V2(h)));
  // un agujero pegado al borde: el bisel de afuera se achica para no comerse el agujero
  if (Hs.length) ct = Math.max(0.004, Math.min(ct, ...Hs.map((H) => minGap(H, P) * 0.6)));
  let inT = offset(P, -ct);
  // un bisel igual (o mayor) que el radio de la esquina da vuelta el contorno metido: rulitos que el
  // triangulador tapa con un triángulo grande encima del agujero del zócalo (titila). Se achica.
  for (let i = 0; i < 6 && ct > 0.004 && !simple(inT); i++) { ct *= 0.6; inT = offset(P, -ct); }
  walls(B, [{ pts: P, h: y0, ny: 0 }, { pts: P, h: y1 - ct, ny: 0.15 }, { pts: inT, h: y1, ny: k }]);
  // el chaflán de cada agujero no puede pasarse del borde de la placa ni pisar otro agujero: si se
  // pasa, la tapa de arriba se triangula mal (triángulos superpuestos que titilan)
  const hcs = Hs.map((H, i) => {
    let room = Math.min(minGap(H, inT), ...Hs.filter((_, j) => j !== i).map((G) => minGap(H, G) / 2));
    return Math.max(0, Math.min(hc, room * 0.8));
  });
  const Houts = Hs.map((H, i) => (hcs[i] > 1e-4 ? offset(H, hcs[i]) : H));
  cap(B, inT, Houts, y1, true);
  Hs.forEach((H, i) => walls(B, hcs[i] > 1e-4 ? [{ pts: Houts[i], h: y1, ny: 0.7 }, { pts: H, h: y1 - hcs[i], ny: 0 }, { pts: H, h: y0, ny: 0 }] : [{ pts: H, h: y1, ny: 0 }, { pts: H, h: y0, ny: 0 }], true));
  if (bottom) cap(B, P, Hs, y0, false); // placa suelta: también se ve de atrás
  return B.geometry();
}
export const FAMILY = { circle, polygon, roundRect, toPts, flatCap, socketBlock, addPlug, finish, band, stud, place, inkFloor, plastic, resolve, SEAM, SOCKET_DEPTH, PLUG_DEPTH, V2 };
