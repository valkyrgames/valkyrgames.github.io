// Piezas de los mecanismos de La Máquina Imposible (fase 5): Biela y pistón, Ventilador y Mano
// robótica. Misma familia que el resto (snap-pieces): plástico con chaflán fino, paleta de la
// familia, conector estándar en la cara delantera y enchufe atrás.
//
// Marco de pieza: forma en XY, eje de armado +Z, cara trasera en z = 0 (como toda la familia).
//
// NODOS. Lo que se mueve o lo que tiene que apuntar a algún lado va en nodos (ver pieces.js):
//   - orientables (aim): el juego los gira sobre Z para que apunten a una dirección de la máquina
//     aunque el jugador encastre la pieza en cualquiera de sus giros válidos (el cuerpo es redondo);
//   - móviles (mv): pistón y biela (kind 'slider' / 'rod'), falanges (kind 'curl').
// Las partes que solo giran sobre el eje de la pieza (manivela, hélice) usan el `ring` de siempre.
//
// SILUETAS (L1/L2): silParts(rec) devuelve partes de baja resolución en el marco de la pieza:
//   fixed: [[forma, matriz, color], ...]  spin: igual pero giran con el módulo (L1).

import * as THREE from 'three';
import { FAMILY, PALETTE, multiCollarGeometry, prism2, prismGeometry } from '../snap-pieces.js';
import { socketOutline } from '../connectors.js';
import { registerMaker } from '../pieces.js';

const { circle, toPts, flatCap, socketBlock, addPlug, finish, band, inkFloor, plastic, resolve, SEAM, SOCKET_DEPTH, V2 } = FAMILY;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ medidas (las usa modules.js)
export const PISTON_DIM = {
  bedL: 0.58, sx: 2.3, pz: 2.9, endR: 1.05, // bancada: muñones de manivela en (±sx, 0) y cilindros en (±sx, ±pz)
  hubR: 0.82, hubL: 0.42, // buje de la manivela
  discR: 1.0, disc: [0.44, 0.64], crankR: 0.62, pinR: 0.17, pinTop: 1.0, // disco y muñequilla
  rodZ: 0.83, rodL: 1.9, // plano de la biela (sobre la bancada) y su largo
  sleeveR: 0.48, sleeve: [-0.6, 1.45], finR: 0.64, pistonR: 0.42,
  mastL: 1.7,
};
export const FAN_DIM = { baseR: 1.55, baseL: 0.62, poleL: 1.3, motorR: 1.25, motorL: 1.0, rotorL: 0.62, bladeR: 1.75, guardL: 0.6, guardR: 1.95 };

// ------------------------------------------------------------------ geometría en Z (marco de pieza)
function ext(shape, z0, z1, bevel = 0.04, seg = 24) {
  const b = Math.min(bevel, (z1 - z0) / 2.4);
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, z1 - z0 - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, z0 + b);
  g.deleteAttribute('uv');
  return g;
}
const cylZ = (r, z0, z1, seg = 24) => new THREE.CylinderGeometry(r, r, z1 - z0, seg).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2);
const cylX = (r, x0, x1, seg = 24) => new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
const cylY = (r, y0, y1, seg = 20) => new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
function rrect(x0, x1, y0, y1, r) {
  r = Math.min(r, (x1 - x0) / 2 - 1e-3, (y1 - y0) / 2 - 1e-3);
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
const boxZ = (x0, x1, y0, y1, z0, z1, r = 0.12, bevel = 0.04) => ext(rrect(x0, x1, y0, y1, r), z0, z1, bevel, 4);
const mesh = (geo, color, pos = null) => { const m = new THREE.Mesh(geo, plastic(color)); if (pos) m.position.set(...pos); return m; };
function ringShape(r0, r1, seg = 48) { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absarc(0, 0, r0, 0, Math.PI * 2, true); s.holes.push(h); s.userData = { seg }; return s; }

/** Envolvente convexa de círculos (r) alrededor de puntos: contorno redondeado (V2, antihorario). */
function hullOfCircles(points, r, seg = 28) {
  const P = [];
  for (const [x, y] of points) for (let i = 0; i < seg; i++) { const t = (i / seg) * Math.PI * 2; P.push([x + Math.cos(t) * r, y + Math.sin(t) * r]); }
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of P) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  hi.pop(); lo.pop();
  return V2([...lo, ...hi]);
}
const rotPt = ([x, y], deg) => { const c = Math.cos(deg * D2R), s = Math.sin(deg * D2R); return [x * c - y * s, x * s + y * c]; };

/** Placa con zócalo central + zócalos laterales (como la placa de engranajes), en marco Y-arriba. */
function plateWithSockets(inner, outline, L, color, accent, connector, slots, rim = true) {
  const yS = L - SOCKET_DEPTH;
  const outer = toPts(outline);
  const holes = [];
  if (resolve(connector)) holes.push(socketOutline(resolve(connector)));
  for (const s of slots) holes.push(socketOutline(resolve(s.pattern)).map(([x, y]) => { const [rx, ry] = rotPt([x, y], s.rot || 0); return [rx + s.x, ry + s.y]; }));
  const body = new THREE.Mesh(prism2(outer, 0, yS, SEAM, 0), plastic(color)); body.name = 'body'; inner.add(body);
  const col = new THREE.Mesh(multiCollarGeometry(outer, holes, yS, L), plastic(color)); col.name = 'socketWall'; inner.add(col);
  for (const h of holes) { const fl = new THREE.Mesh(flatCap(V2(h), yS), inkFloor()); fl.name = 'socketFloor'; inner.add(fl); }
  if (rim) {
    // canto de color en la cara trasera (lee como placa, no como bloque)
    const big = outer.map((p) => p.clone().multiplyScalar(1 + 0.035 / Math.max(1, p.length())));
    const small = outer.map((p) => p.clone().multiplyScalar(Math.max(0.2, 1 - 0.12 / Math.max(1, p.length()))));
    inner.add(new THREE.Mesh(prismGeometry(big, 0.1, 0.2, 0.03, small, 0.1, 0), plastic(accent)));
  }
}

// ================================================================== BIELA Y PISTÓN
// Bancada: placa simétrica a 180° (paralelogramo redondeado) con el zócalo central (sale el mástil)
// y cuatro laterales: dos muñones de manivela y dos apoyos de cilindro.
export function pistonSlots(armDeg = 0) {
  const P = PISTON_DIM;
  return [['C1', P.sx, 0], ['P1', P.sx, P.pz], ['C2', -P.sx, 0], ['P2', -P.sx, -P.pz]].map(([id, x, y]) => { const [rx, ry] = rotPt([x, y], armDeg); return { id, x: rx, y: ry }; });
}
/**
 * Bancada con los dos cilindros ya montados (camisa, pistón y biela son nodos de la bancada): la pieza
 * gira entera mientras el jugador la alinea. Solo las dos manivelas se encastran aparte (C1 y C2).
 */
function makePistonBed({ color, accent, connector = 'duo', plug = 'quad', slotPatterns = ['quad', 'quad'], armDeg = 0, cyl = PALETTE.coral, cylAcc = PALETTE.yellow } = {}) {
  const P = PISTON_DIM;
  const inner = new THREE.Group();
  const pts = [[0, 0], [P.sx, 0], [-P.sx, 0], [P.sx, P.pz], [-P.sx, -P.pz]].map((p) => rotPt(p, armDeg));
  const slots = pistonSlots(armDeg).filter((s) => s.id[0] === 'C').map((s, i) => ({ ...s, z: P.bedL, pattern: slotPatterns[i] }));
  plateWithSockets(inner, hullOfCircles(pts, P.endR), P.bedL, color, accent, connector, slots);
  addPlug(inner, plug, color);
  const g = finish(inner, 'pistonBed', connector, plug, P.bedL);
  // nervios entre muñón y cilindro (lee como bancada de motor)
  for (const s of [1, -1]) {
    const [ax, ay] = rotPt([s * P.sx, s * 0.95], armDeg), [bx, by] = rotPt([s * P.sx, s * (P.pz - 0.95)], armDeg);
    const len = Math.hypot(bx - ax, by - ay);
    const rib = mesh(boxZ(-len / 2, len / 2, -0.16, 0.16, P.bedL - 0.02, P.bedL + 0.1, 0.08), accent);
    rib.position.set((ax + bx) / 2, (ay + by) / 2, 0); rib.rotation.z = Math.atan2(by - ay, bx - ax);
    g.add(rib);
  }
  // cilindros fijos en P1 y P2, cada uno mirando a su manivela
  const nodes = [];
  for (const [k, sp] of [[1, pistonSlots(armDeg)[1]], [2, pistonSlots(armDeg)[3]]]) {
    const cs = pistonSlots(armDeg)[k === 1 ? 0 : 2];
    const hex = (x) => (typeof x === 'string' ? PALETTE[x] : x);
    const c = makeCylinder({ color: hex(cyl), accent: hex(cylAcc), plug: null });
    const pedestal = c.children[0]; // el apoyo redondo (marco Y-arriba de finish)
    pedestal.position.set(sp.x, sp.y, P.bedL); g.add(pedestal);
    const [sl, pi, ro] = c.userData.nodes;
    sl.obj.position.set(sp.x, sp.y, P.bedL);
    sl.obj.rotation.z = Math.atan2(cs.y - sp.y, cs.x - sp.x);
    nodes.push({ ...sl, name: `sleeve${k}`, mv: null }, { ...pi, name: `piston${k}`, parent: `sleeve${k}` }, { ...ro, name: `rod${k}`, parent: `sleeve${k}` });
  }
  g.userData.nodes = nodes;
  g.userData.slots = slots;
  return g;
}

/** Manivela: buje cerrado + disco con muñequilla (gira entero sobre el eje de la pieza: ring). */
function makeCrank({ color, accent, connector = null, plug = 'quad' } = {}) {
  const P = PISTON_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(P.hubR), 0, P.hubL, color, null, 0.06);
  addPlug(inner, plug, color);
  const g = finish(inner, 'crank', connector, plug, P.hubL);
  const ring = new THREE.Group();
  const disc = new THREE.Shape(); disc.absarc(0, 0, P.discR, 0, Math.PI * 2, false);
  for (const a of [150, 210]) { const h = new THREE.Path(); const [x, y] = rotPt([0.5, 0], a); h.absarc(x, y, 0.19, 0, Math.PI * 2, true); disc.holes.push(h); }
  ring.add(mesh(ext(disc, P.disc[0], P.disc[1], 0.035, 40), accent));
  ring.add(mesh(cylZ(P.pinR, P.disc[1] - 0.02, P.pinTop), PALETTE.white, [P.crankR, 0, 0]));
  ring.add(mesh(cylZ(P.pinR + 0.06, P.pinTop - 0.04, P.pinTop + 0.04), PALETTE.ink, [P.crankR, 0, 0]));
  ring.add(mesh(cylZ(0.32, P.disc[1] - 0.02, P.disc[1] + 0.07), PALETTE.ink));
  g.userData.ring = ring;
  return g;
}

/** Cilindro: apoyo redondo + camisa con aletas que apunta a su manivela; adentro, pistón y biela. */
function makeCylinder({ color, accent, connector = null, plug = 'quad' } = {}) {
  const P = PISTON_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.78), 0, 0.3, color, null, 0.06);
  addPlug(inner, plug, color);
  const g = finish(inner, 'cylinder', connector, plug, 0.3);
  const sleeve = new THREE.Group();
  sleeve.add(mesh(boxZ(-0.42, 0.42, -0.32, 0.32, 0.22, P.rodZ, 0.1), color));
  const sl = mesh(cylX(P.sleeveR, P.sleeve[0], P.sleeve[1], 28), color); sl.position.z = P.rodZ; sleeve.add(sl);
  const bore = mesh(cylX(P.sleeveR - 0.07, P.sleeve[1] - 0.01, P.sleeve[1] + 0.006, 28), PALETTE.ink); bore.position.z = P.rodZ; sleeve.add(bore);
  for (let i = 0; i < 5; i++) { const x = -0.52 + i * 0.17; const f = mesh(cylX(P.finR, x, x + 0.07, 28), accent); f.position.z = P.rodZ; sleeve.add(f); }
  const cap = mesh(cylX(P.sleeveR + 0.04, P.sleeve[0] - 0.1, P.sleeve[0] + 0.02, 28), accent); cap.position.z = P.rodZ; sleeve.add(cap);
  const t0 = P.pz - P.crankR - P.rodL; // reposo (muñequilla del lado de afuera)
  const piston = new THREE.Group(); piston.position.set(t0, 0, P.rodZ);
  piston.add(mesh(cylX(P.pistonR, -0.5, 0.14, 24), PALETTE.white));
  piston.add(mesh(cylX(P.pistonR + 0.01, -0.36, -0.3, 24), PALETTE.ink));
  piston.add(mesh(cylX(P.pistonR + 0.01, -0.22, -0.16, 24), PALETTE.ink));
  const rod = new THREE.Group(); rod.position.set(t0, 0, P.rodZ);
  rod.add(mesh(boxZ(0.12, P.rodL - 0.12, -0.12, 0.12, -0.08, 0.08, 0.1, 0.02), accent));
  rod.add(mesh(cylZ(0.21, -0.1, 0.1, 20), accent));
  rod.add(mesh(cylZ(0.25, -0.1, 0.1, 20), accent, [P.rodL, 0, 0]));
  g.userData.nodes = [
    // occ: caja (marco de la camisa) que cubre camisa + todo el recorrido de pistón y biela
    { name: 'sleeve', obj: sleeve, mv: { kind: 'aim' }, occ: [-0.75, -0.9, 0.15, P.pz + P.crankR + 0.3, 0.9, P.rodZ + 0.66] },
    { name: 'piston', obj: piston, parent: 'sleeve', mv: { kind: 'slider' } },
    { name: 'rod', obj: rod, parent: 'sleeve', mv: { kind: 'rod' } },
  ];
  g.userData.aimNode = 'sleeve';
  return g;
}

/** Mástil de salida (alto: deja pasar el mecanismo de abajo antes del módulo siguiente). */
function makeMast({ color, accent, connector = 'duo', plug = 'quad', len = 1.7, grip = false } = {}) {
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.0), 0, len, color, connector, 0.1);
  band(inner, accent, 1.05, 0.1, 0.14);
  if (grip) for (let y = 0.7; y < len - 0.7; y += 0.42) band(inner, accent, 1.04, y, 0.12);
  else band(inner, accent, 1.05, len - 0.75, 0.12);
  addPlug(inner, plug, color);
  return finish(inner, 'mast', connector, plug, len);
}

// ================================================================== VENTILADOR
function makeFanBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const F = FAN_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(F.baseR), 0, F.baseL, color, connector, 0.12);
  band(inner, accent, F.baseR + 0.04, 0.08, 0.13);
  addPlug(inner, plug, color);
  const g = finish(inner, 'fanBase', connector, plug, F.baseL);
  // botonera del pie
  for (const [i, c] of [[0, PALETTE.ink], [1, accent], [2, PALETTE.ink]]) g.add(mesh(cylZ(0.13, F.baseL - 0.02, F.baseL + 0.07, 16), c, [1.05 + i * 0.0, -0.5 + i * 0.5, 0]));
  return g;
}
function makeFanPole({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const F = FAN_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.95), 0, F.poleL, color, connector, 0.08);
  band(inner, accent, 0.99, F.poleL * 0.45, 0.16);
  addPlug(inner, plug, color);
  const g = finish(inner, 'fanPole', connector, plug, F.poleL);
  g.add(mesh(cylX(0.22, 0.9, 1.22, 18), accent, [0, 0, F.poleL * 0.53])); // perilla de la altura
  return g;
}
function makeFanMotor({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const F = FAN_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(F.motorR), 0, F.motorL, color, connector, 0.14);
  band(inner, accent, F.motorR + 0.03, 0.12, 0.12);
  addPlug(inner, plug, color);
  const g = finish(inner, 'fanMotor', connector, plug, F.motorL);
  // rejillas de ventilación del motor
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    const v = mesh(boxZ(-0.05, 0.05, -0.16, 0.16, 0.36, F.motorL - 0.18, 0.04, 0.015), PALETTE.ink);
    v.position.set(Math.cos(t) * (F.motorR - 0.02), Math.sin(t) * (F.motorR - 0.02), 0); v.rotation.z = t;
    g.add(v);
  }
  return g;
}
function bladeShape() {
  const s = new THREE.Shape();
  s.moveTo(0.82, -0.18);
  s.bezierCurveTo(1.15, -0.62, 1.7, -0.6, 1.76, -0.08);
  s.bezierCurveTo(1.78, 0.32, 1.32, 0.52, 0.82, 0.2);
  s.closePath();
  return s;
}
function makeFanRotor({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const F = FAN_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.95), 0, F.rotorL, color, connector, 0.08);
  addPlug(inner, plug, color);
  const g = finish(inner, 'fanRotor', connector, plug, F.rotorL);
  // hélice: tres palas con paso (giran juntas sobre el buje)
  const ring = new THREE.Group();
  const bladeGeo = ext(bladeShape(), -0.05, 0.05, 0.02, 12);
  for (let i = 0; i < 3; i++) {
    const piv = new THREE.Group(); piv.rotation.z = (i / 3) * Math.PI * 2; piv.position.z = 0.32;
    const b = mesh(bladeGeo.clone(), accent); b.rotation.x = 22 * D2R; piv.add(b);
    ring.add(piv);
  }
  ring.add(mesh(cylZ(1.0, 0.18, 0.46, 32), accent));
  g.userData.ring = ring;
  return g;
}
function makeFanGuard({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const F = FAN_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.95), 0, F.guardL, color, connector, 0.08);
  addPlug(inner, plug, color);
  const g = finish(inner, 'fanGuard', connector, plug, F.guardL);
  // rejilla delantera: aro exterior, aro medio y rayos; aro de protección alrededor de las palas
  const zf = 0.42;
  // jaula liviana (se ven las palas): aro delantero, aro trasero y varillas que los unen
  g.add(mesh(ext(ringShape(F.guardR - 0.1, F.guardR), zf - 0.05, zf + 0.06, 0.025, 64), accent));
  g.add(mesh(ext(ringShape(F.guardR - 0.1, F.guardR), -F.rotorL - 0.04, -F.rotorL + 0.06, 0.025, 64), accent));
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) / 8) * Math.PI * 2;
    g.add(mesh(cylZ(0.045, -F.rotorL, zf, 8), accent, [Math.cos(t) * (F.guardR - 0.05), Math.sin(t) * (F.guardR - 0.05), 0]));
  }
  g.add(mesh(ext(ringShape(1.33, 1.43), zf - 0.04, zf + 0.04, 0.015, 56), accent));
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    const sp = mesh(boxZ(0.9, F.guardR - 0.05, -0.04, 0.04, zf - 0.04, zf + 0.04, 0.03, 0.012), accent);
    sp.rotation.z = t; g.add(sp);
  }
  return g;
}

registerMaker('pistonBed', makePistonBed);
registerMaker('crank', makeCrank);
registerMaker('cylinder', makeCylinder);
registerMaker('mast', makeMast);
registerMaker('fanBase', makeFanBase);
registerMaker('fanPole', makeFanPole);
registerMaker('fanMotor', makeFanMotor);
registerMaker('fanRotor', makeFanRotor);
registerMaker('fanGuard', makeFanGuard);

export const MECH_KINDS = ['pistonBed', 'crank', 'cylinder', 'mast', 'fanBase', 'fanPole', 'fanMotor', 'fanRotor', 'fanGuard'];

// ------------------------------------------------------------------ siluetas (L1 / L2)
// Formas de summary.js: round (cilindro r1, z 0..1), box (cubo -0.5..0.5 en XY, z 0..1),
// wheel (engranaje), blades (hélice), arm (cilindro sobre +X), frame (placa de engranajes).
const M = () => new THREE.Matrix4();
const T = (x, y, z) => M().makeTranslation(x, y, z);
const S = (x, y, z) => M().makeScale(x, y, z);
const Rz = (a) => M().makeRotationZ(a);
const Ry = (a) => M().makeRotationY(a);
const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M());
const roundAt = (x, y, z0, z1, r) => mul(T(x, y, z0), S(r, r, z1 - z0));
const boxAt = (x0, x1, y0, y1, z0, z1) => mul(T((x0 + x1) / 2, (y0 + y1) / 2, z0), S(x1 - x0, y1 - y0, z1 - z0));

/**
 * Partes simplificadas de una pieza en su marco. rec = { spec, aims: { nodo: ángulo } }.
 * Devuelve { fixed: [[forma, matriz, rol]], spin: [[forma, matriz, rol]] }; rol: 'main' | 'acc' | 'ink'.
 */
export function silParts(rec) {
  const sp = rec.spec, k = sp.kind, o = sp.opts || {}, aims = rec.aims || {};
  const fixed = [], spin = [];
  if (k === 'pistonBed') {
    const P = PISTON_DIM, a = o.armDeg || 0;
    const pts = [[0, 0], [P.sx, 0], [-P.sx, 0], [P.sx, P.pz], [-P.sx, -P.pz]].map((p) => rotPt(p, a));
    for (const [x, y] of pts) fixed.push(['round', roundAt(x, y, 0, P.bedL, P.endR), 'main']);
    for (const [i, j] of [[0, 1], [0, 2], [1, 3], [2, 4], [1, 4], [2, 3]]) {
      const [ax, ay] = pts[i], [bx, by] = pts[j], len = Math.hypot(bx - ax, by - ay);
      fixed.push(['box', mul(T((ax + bx) / 2, (ay + by) / 2, 0), Rz(Math.atan2(by - ay, bx - ax)), S(len, P.endR * 2, P.bedL)), 'main']);
    }
    // los dos cilindros moldeados en la bancada (apoyo + camisa que mira a su manivela)
    const sl = pistonSlots(a);
    for (const [sp, cs] of [[sl[1], sl[0]], [sl[3], sl[2]]]) {
      const ang = Math.atan2(cs.y - sp.y, cs.x - sp.x), B = T(sp.x, sp.y, P.bedL);
      fixed.push(['round', mul(B, S(0.78, 0.78, 0.3)), 'cyl']);
      fixed.push(['arm', mul(B, Rz(ang), T(P.sleeve[0], 0, P.rodZ), S(P.sleeve[1] - P.sleeve[0], P.sleeveR / 0.95, P.sleeveR / 0.95)), 'cyl']);
      fixed.push(['arm', mul(B, Rz(ang), T(-0.55, 0, P.rodZ), S(0.75, P.finR / 0.95, P.finR / 0.95)), 'cylAcc']);
    }
  } else if (k === 'crank') {
    const P = PISTON_DIM;
    fixed.push(['round', roundAt(0, 0, 0, P.hubL, P.hubR), 'main']);
    spin.push(['round', roundAt(0, 0, P.disc[0], P.disc[1], P.discR), 'acc']);
    spin.push(['round', roundAt(P.crankR, 0, P.disc[1], P.pinTop, P.pinR + 0.05), 'white']);
  } else if (k === 'cylinder') {
    const P = PISTON_DIM, a = aims.sleeve || 0;
    fixed.push(['round', roundAt(0, 0, 0, 0.3, 0.78), 'main']);
    fixed.push(['arm', mul(Rz(a), T(P.sleeve[0], 0, P.rodZ), S(P.sleeve[1] - P.sleeve[0], P.sleeveR / 0.95, P.sleeveR / 0.95)), 'main']);
    fixed.push(['arm', mul(Rz(a), T(-0.55, 0, P.rodZ), S(0.75, P.finR / 0.95, P.finR / 0.95)), 'acc']);
    fixed.push(['arm', mul(Rz(a), T(P.pz - P.crankR - P.rodL, 0, P.rodZ), S(P.rodL, 0.16, 0.12)), 'acc']);
  } else if (k === 'mast') {
    fixed.push(['round', roundAt(0, 0, 0, sp.len || o.len || 1.7, 1.0), 'main']);
  } else if (k === 'fanBase') fixed.push(['round', roundAt(0, 0, 0, FAN_DIM.baseL, FAN_DIM.baseR), 'main']);
  else if (k === 'fanPole') fixed.push(['round', roundAt(0, 0, 0, FAN_DIM.poleL, 0.95), 'main']);
  else if (k === 'fanMotor') fixed.push(['round', roundAt(0, 0, 0, FAN_DIM.motorL, FAN_DIM.motorR), 'main']);
  else if (k === 'fanRotor') {
    fixed.push(['round', roundAt(0, 0, 0, FAN_DIM.rotorL, 0.95), 'main']);
    spin.push(['blades', T(0, 0, 0.27), 'acc']);
  } else if (k === 'fanGuard') {
    fixed.push(['round', roundAt(0, 0, 0, FAN_DIM.guardL, 0.95), 'main']);
    fixed.push(['hoop', mul(T(0, 0, -FAN_DIM.rotorL - 0.04), S(1, 1, FAN_DIM.rotorL + 0.52)), 'main']);
  } else return null;
  return { fixed, spin };
}
void Ry;

// ayudantes de geometría compartidos con los módulos nuevos (mechs2.js)
export const GEO = { ext, cylZ, cylX, cylY, boxZ, mesh, ringShape, rrect, rotPt, hullOfCircles, plateWithSockets };
