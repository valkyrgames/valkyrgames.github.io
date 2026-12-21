// Módulos nuevos de La Máquina Imposible: Reloj, Molino, Faro y Prensa hidráulica.
// Misma familia que mechs.js (plástico con chaflán, conector estándar arriba y enchufe abajo) y el
// mismo marco de pieza: forma en XY, eje de armado +Z, cara trasera en z = 0.
//
// Lo que se mueve al terminar cada módulo:
//   · Reloj: las agujas son coronas (ring) que giran sobre el eje; la de las horas va 12 veces más
//     lenta (ring.rate en modules.js);
//   · Molino: las aspas, una corona que gira despacio;
//   · Faro: la linterna gira y su haz de luz (un efecto translúcido que pone inf2.js) barre alrededor;
//   · Prensa: cada martillo es un nodo 'press' que BAJA de golpe, aguanta y sube despacio (inf2.js).
// silParts2 da las siluetas livianas (L1/L2) de estas piezas, como silParts en mechs.js.

import * as THREE from 'three';
import { FAMILY, PALETTE } from '../snap-pieces.js';
import { registerMaker } from '../pieces.js';
import { GEO } from './mechs.js';

const { circle, socketBlock, addPlug, finish, band } = FAMILY;
const { ext, cylZ, boxZ, mesh, ringShape, rrect, rotPt, hullOfCircles, plateWithSockets } = GEO;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ medidas (las usa modules.js)
export const CLOCK_DIM = { baseR: 1.35, baseL: 0.55, caseR: 1.05, caseL: 0.9, dialL: 0.35, dialR: 2.0, faceZ: 0.28, handL: 0.3, hourR: 1.35, minR: 1.8, bellL: 0.9 };
export const MILL_DIM = { baseR: 1.5, baseL: 0.6, towerR: 1.15, towerL: 1.5, capR: 1.2, capL: 0.6, eave: 1.45, sailsL: 0.55, sailR: 2.6, sailW: 0.95 };
export const LIGHT_DIM = { baseR: 1.6, baseL: 0.5, towerR: 1.1, towerL: 1.2, galL: 0.35, galR: 1.7, lampL: 0.7, lensR: 1.32, domeL: 0.8, domeR: 1.3, beam: 5.5 };
export const PRESS_DIM = { bedL: 0.55, sx: 2.3, endR: 1.0, hubR: 0.8, hubL: 0.3, anvil: 0.55, post: 0.62, beam: [1.95, 2.25], die: 0.42, dieRest: 1.6, dieLow: 0.58, rodL: 0.7, pumpL: 1.0, tankL: 0.6, mastL: 1.2 };

// ================================================================== RELOJ
function makeClockBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CLOCK_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(C.baseR), 0, C.baseL, color, connector, 0.12);
  band(inner, accent, C.baseR + 0.04, 0.1, 0.13);
  addPlug(inner, plug, color);
  const g = finish(inner, 'clockBase', connector, plug, C.baseL);
  // cuatro patitas redondas
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(mesh(cylZ(0.2, 0.02, 0.2, 16), accent, [Math.cos(t) * 1.15, Math.sin(t) * 1.15, 0])); }
  return g;
}
function makeClockCase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CLOCK_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(C.caseR), 0, C.caseL, color, connector, 0.1);
  band(inner, accent, C.caseR + 0.03, C.caseL * 0.45, 0.14);
  addPlug(inner, plug, color);
  const g = finish(inner, 'clockCase', connector, plug, C.caseL);
  // llave de la cuerda, de costado
  g.add(mesh(GEO.cylX(0.13, C.caseR - 0.05, C.caseR + 0.25, 12), PALETTE.ink, [0, 0, 0.45]));
  g.add(mesh(boxZ(-0.08, 0.08, -0.32, 0.32, 0.25, 0.65, 0.06, 0.02), accent, [1.33, 0, 0]));
  return g;
}
function makeClockDial({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CLOCK_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.98), 0, C.dialL, color, connector, 0.08);
  addPlug(inner, plug, color);
  const g = finish(inner, 'clockDial', connector, plug, C.dialL);
  // esfera blanca con bisel de color y las 12 marcas (mira hacia arriba: se lee mientras se arma)
  g.add(mesh(ext(ringShape(C.dialR - 0.2, C.dialR), 0, C.faceZ + 0.1, 0.04, 64), color));
  g.add(mesh(ext(ringShape(0.9, C.dialR - 0.19), 0.02, C.faceZ, 0.03, 64), PALETTE.white));
  for (let i = 0; i < 12; i++) {
    const big = i % 3 === 0, t = (i / 12) * Math.PI * 2;
    const m = mesh(boxZ(C.dialR - (big ? 0.62 : 0.48), C.dialR - 0.3, big ? -0.08 : -0.045, big ? 0.08 : 0.045, C.faceZ - 0.02, C.faceZ + 0.04, 0.03, 0.01), big ? accent : PALETTE.ink);
    m.rotation.z = t; g.add(m);
  }
  return g;
}
function handShape(r0, r1, w) {
  const s = new THREE.Shape();
  s.moveTo(r0, -w); s.lineTo(r1 - 0.28, -w); s.lineTo(r1, 0); s.lineTo(r1 - 0.28, w); s.lineTo(r0, w); s.closePath();
  return s;
}
/** Aguja: buje con zócalo y la aguja en una corona (gira sobre el eje). hour = la corta. */
// rb: radio del cuerpo. Las agujas son más bajas que el zócalo y su cuerpo baja hasta la pieza de
// abajo: la del minutero es un poco más fina para que las paredes no queden en la misma superficie.
function makeClockHand(kind, r1, w, rb = 0.95) {
  return ({ color, accent, connector = 'duo', plug = 'quad' } = {}) => {
    const C = CLOCK_DIM;
    const inner = new THREE.Group();
    socketBlock(inner, circle(rb), 0, C.handL, color, connector, 0.06);
    addPlug(inner, plug, color);
    const g = finish(inner, kind, connector, plug, C.handL);
    const ring = new THREE.Group();
    ring.add(mesh(ext(handShape(0.6, r1, w), 0.05, 0.14, 0.025, 4), accent));
    ring.add(mesh(cylZ(0.16, 0.04, 0.16, 14), PALETTE.ink, [-0.75, 0, 0])); // contrapeso
    g.userData.ring = ring;
    return g;
  };
}
function makeClockBell({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CLOCK_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.0), 0, C.bellL, color, connector, 0.1);
  band(inner, accent, 1.04, 0.1, 0.12);
  addPlug(inner, plug, color);
  const g = finish(inner, 'clockBell', connector, plug, C.bellL);
  // dos campanas de despertador a los costados
  for (const s of [1, -1]) {
    const bell = new THREE.SphereGeometry(0.46, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
    g.add(mesh(bell, accent, [s * 1.4, 0, 0.32]));
    g.add(mesh(cylZ(0.07, 0.12, 0.34, 8), PALETTE.ink, [s * 1.4, 0, 0]));
    g.add(mesh(cylZ(0.1, 0.76, 0.86, 10), PALETTE.ink, [s * 1.4, 0, 0]));
  }
  return g;
}

// ================================================================== MOLINO
function makeMillBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const M = MILL_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(M.baseR), 0, M.baseL, color, connector, 0.12);
  band(inner, accent, M.baseR + 0.04, 0.08, 0.14);
  addPlug(inner, plug, color);
  const g = finish(inner, 'millBase', connector, plug, M.baseL);
  // piedras sueltas alrededor
  for (let i = 0; i < 7; i++) { const t = (i / 7) * Math.PI * 2 + 0.3; g.add(mesh(cylZ(0.13, M.baseL - 0.03, M.baseL + 0.05, 10), PALETTE.white, [Math.cos(t) * 1.25, Math.sin(t) * 1.25, 0])); }
  return g;
}
function makeMillTower({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const M = MILL_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(M.towerR), 0, M.towerL, color, connector, 0.1);
  band(inner, accent, M.towerR + 0.03, 0.25, 0.12);
  band(inner, accent, M.towerR + 0.03, M.towerL - 0.38, 0.12);
  addPlug(inner, plug, color);
  const g = finish(inner, 'millTower', connector, plug, M.towerL);
  // puerta y ventanas
  const door = mesh(boxZ(-0.08, 0.08, -0.26, 0.26, 0.12, 0.72, 0.18, 0.03), PALETTE.ink); door.position.x = M.towerR - 0.02; g.add(door);
  for (const a of [120, 240]) { const w = mesh(boxZ(-0.06, 0.06, -0.15, 0.15, 0.8, 1.14, 0.1, 0.02), PALETTE.ink); const [x, y] = rotPt([M.towerR - 0.02, 0], a); w.position.set(x, y, 0); w.rotation.z = a * D2R; g.add(w); }
  return g;
}
function makeMillCap({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const M = MILL_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(M.capR), 0, M.capL, color, connector, 0.1);
  addPlug(inner, plug, color);
  const g = finish(inner, 'millCap', connector, plug, M.capL);
  // alero del techo
  const eave = new THREE.CylinderGeometry(M.capR + 0.02, M.eave, 0.3, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.17);
  g.add(mesh(eave, accent));
  g.add(mesh(ext(ringShape(M.capR - 0.05, M.eave), 0.0, 0.06, 0.02, 40), accent));
  return g;
}
function makeMillSails({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const M = MILL_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.95), 0, M.sailsL, color, connector, 0.08);
  addPlug(inner, plug, color);
  const g = finish(inner, 'millSails', connector, plug, M.sailsL);
  // cuatro aspas de enrejado (giran juntas sobre el buje)
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.96, 1.18), 0.12, 0.42, 0.03, 40), accent));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = (i / 4) * Math.PI * 2;
    arm.add(mesh(boxZ(1.1, M.sailR, -0.1, 0.1, 0.18, 0.36, 0.06, 0.02), accent));
    // la tela va inclinada sobre su larguero (como un molino de verdad): se lee de frente y de costado
    const sail = new THREE.Group(); sail.position.z = 0.27; sail.rotation.x = 22 * D2R; arm.add(sail);
    sail.add(mesh(boxZ(1.3, M.sailR - 0.04, 0.1, M.sailW, -0.04, 0.04, 0.08, 0.015), PALETTE.white));
    // borde y listones apenas más grandes que la tela: ninguna cara en el mismo plano (titilaban)
    sail.add(mesh(boxZ(1.29, M.sailR - 0.03, M.sailW - 0.08, M.sailW + 0.012, -0.05, 0.07, 0.03, 0.01), accent));
    for (const x of [1.72, 2.16]) sail.add(mesh(boxZ(x - 0.035, x + 0.035, 0.088, M.sailW - 0.01, -0.01, 0.07, 0.02, 0.01), accent));
    ring.add(arm);
  }
  g.userData.ring = ring;
  return g;
}

// ================================================================== FARO
function makeLightBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const L = LIGHT_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(L.baseR), 0, L.baseL, color, connector, 0.12);
  band(inner, accent, L.baseR + 0.04, 0.08, 0.12);
  addPlug(inner, plug, color);
  const g = finish(inner, 'lightBase', connector, plug, L.baseL);
  // rocas al pie
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2 + 0.5; g.add(mesh(new THREE.SphereGeometry(0.26, 12, 8).scale(1, 0.8, 0.6).translate(Math.cos(t) * 1.3, Math.sin(t) * 1.3, L.baseL - 0.04), PALETTE.white)); }
  return g;
}
function makeLightTower({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const L = LIGHT_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(L.towerR), 0, L.towerL, color, connector, 0.1);
  // franjas anchas, como un faro de verdad
  band(inner, accent, L.towerR + 0.03, 0.32, 0.5);
  addPlug(inner, plug, color);
  const g = finish(inner, 'lightTower', connector, plug, L.towerL);
  const w = mesh(boxZ(-0.06, 0.06, -0.13, 0.13, 0.95, 1.12, 0.1, 0.02), PALETTE.ink); w.position.x = L.towerR - 0.01; g.add(w);
  return g;
}
function makeLightGallery({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const L = LIGHT_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.0), 0, L.galL, color, connector, 0.06);
  addPlug(inner, plug, color);
  const g = finish(inner, 'lightGallery', connector, plug, L.galL);
  // balcón con baranda
  g.add(mesh(ext(ringShape(0.95, L.galR), 0, 0.14, 0.03, 48), accent));
  for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; g.add(mesh(cylZ(0.045, 0.12, 0.5, 6), PALETTE.ink, [Math.cos(t) * (L.galR - 0.1), Math.sin(t) * (L.galR - 0.1), 0])); }
  g.add(mesh(ext(ringShape(L.galR - 0.17, L.galR - 0.03), 0.46, 0.54, 0.02, 48), accent));
  return g;
}
function makeLightLamp({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const L = LIGHT_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(0.95), 0, L.lampL, color, connector, 0.08);
  addPlug(inner, plug, color);
  const g = finish(inner, 'lightLamp', connector, plug, L.lampL);
  // linterna: dos lentes enfrentadas que giran (sin haz de luz)
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.96, 1.08), 0.08, L.lampL - 0.1, 0.02, 40), accent));
  for (const s of [1, -1]) {
    ring.add(mesh(boxZ(-0.12, 0.12, -0.36, 0.36, 0.14, L.lampL - 0.14, 0.1, 0.03), PALETTE.yellow, [s * 1.2, 0, 0]));
    ring.add(mesh(boxZ(-0.04, 0.04, -0.42, 0.42, 0.1, L.lampL - 0.1, 0.04, 0.01), PALETTE.ink, [s * 1.07, 0, 0]));
  }
  g.userData.ring = ring;
  return g;
}
function makeLightDome({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const L = LIGHT_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.0), 0, L.domeL, color, connector, 0.1);
  addPlug(inner, plug, color);
  const g = finish(inner, 'lightDome', connector, plug, L.domeL);
  // techo cónico (alrededor del zócalo: no lo tapa) y una ventilación
  const roof = new THREE.CylinderGeometry(1.02, L.domeR, 0.42, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.27);
  g.add(mesh(roof, accent));
  g.add(mesh(ext(ringShape(0.98, L.domeR), 0.02, 0.08, 0.02, 40), accent));
  band(inner, accent, 1.04, L.domeL - 0.22, 0.1);
  return g;
}

// ================================================================== PRENSA HIDRÁULICA
export function pressSlots(armDeg = 0) {
  const P = PRESS_DIM;
  return [['R', P.sx, 0], ['L', -P.sx, 0]].map(([id, x, y]) => { const [rx, ry] = rotPt([x, y], armDeg); return { id, x: rx, y: ry }; });
}
function makePressBed({ color, accent, connector = 'duo', plug = 'quad', slotPatterns = ['quad', 'quad'], armDeg = 0 } = {}) {
  const P = PRESS_DIM;
  const inner = new THREE.Group();
  const pts = [[0, 0], [P.sx, 0], [-P.sx, 0]].map((p) => rotPt(p, armDeg));
  const slots = pressSlots(armDeg).map((s, i) => ({ ...s, z: P.bedL, pattern: slotPatterns[i] }));
  plateWithSockets(inner, hullOfCircles(pts, P.endR), P.bedL, color, accent, connector, slots);
  addPlug(inner, plug, color);
  const g = finish(inner, 'pressBed', connector, plug, P.bedL);
  // tornillos de anclaje en las puntas
  for (const s of [1, -1]) for (const t of [-1, 1]) { const [x, y] = rotPt([s * (P.sx + 0.0), t * 0.78], armDeg); g.add(mesh(cylZ(0.1, P.bedL - 0.02, P.bedL + 0.06, 10), PALETTE.ink, [x, y, 0])); }
  g.userData.slots = slots;
  return g;
}
/** Martillo: yunque, dos columnas, travesaño y el troquel que baja (nodo 'press'). */
function makePressRam({ color, accent, connector = null, plug = 'quad', phase = 0 } = {}) {
  const P = PRESS_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(P.hubR), 0, P.hubL, color, null, 0.06);
  addPlug(inner, plug, color);
  const g = finish(inner, 'pressRam', connector, plug, P.hubL);
  g.add(mesh(boxZ(-0.55, 0.55, -0.55, 0.55, P.hubL - 0.02, P.anvil, 0.12, 0.03), PALETTE.ink));
  for (const s of [1, -1]) g.add(mesh(cylZ(0.13, P.hubL, P.beam[1] - 0.05, 12), accent, [s * P.post, 0, 0]));
  g.add(mesh(boxZ(-0.82, 0.82, -0.3, 0.3, P.beam[0], P.beam[1], 0.14, 0.04), color));
  g.add(mesh(cylZ(0.27, P.beam[1] - 0.02, P.beam[1] + 0.2, 16), accent));
  const die = new THREE.Group(); die.position.z = P.dieRest;
  die.add(mesh(boxZ(-P.die, P.die, -P.die, P.die, -0.26, 0, 0.1, 0.03), accent));
  die.add(mesh(boxZ(-P.die + 0.05, P.die - 0.05, -P.die + 0.05, P.die - 0.05, -0.32, -0.24, 0.08, 0.02), PALETTE.ink));
  die.add(mesh(cylZ(0.12, -0.02, P.rodL, 12), PALETTE.white));
  g.userData.nodes = [
    // occ: el troquel en todo su recorrido (marco del nodo en reposo)
    { name: 'die', obj: die, mv: { kind: 'press', amp: P.dieRest - P.dieLow, phase }, occ: [-P.die - 0.05, -P.die - 0.05, -0.35 - (P.dieRest - P.dieLow), P.die + 0.05, P.die + 0.05, P.rodL + 0.05] },
  ];
  return g;
}
function makePressPump({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const P = PRESS_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.05), 0, P.pumpL, color, connector, 0.1);
  band(inner, accent, 1.08, 0.12, 0.12);
  addPlug(inner, plug, color);
  const g = finish(inner, 'pressPump', connector, plug, P.pumpL);
  // manómetro de costado
  const dial = new THREE.Group(); dial.position.set(1.12, 0, 0.55); dial.rotation.y = Math.PI / 2;
  dial.add(mesh(cylZ(0.34, -0.06, 0.12, 24), accent));
  dial.add(mesh(cylZ(0.27, 0.11, 0.15, 24), PALETTE.white));
  dial.add(mesh(boxZ(-0.03, 0.03, 0, 0.22, 0.15, 0.18, 0.02, 0.005), PALETTE.coral));
  g.add(dial);
  return g;
}
function makePressTank({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const P = PRESS_DIM;
  const inner = new THREE.Group();
  socketBlock(inner, circle(1.0), 0, P.tankL, color, connector, 0.08);
  band(inner, accent, 1.04, 0.2, 0.2);
  addPlug(inner, plug, color);
  return finish(inner, 'pressTank', connector, plug, P.tankL);
}

registerMaker('clockBase', makeClockBase);
registerMaker('clockCase', makeClockCase);
registerMaker('clockDial', makeClockDial);
registerMaker('clockHour', makeClockHand('clockHour', CLOCK_DIM.hourR, 0.12));
registerMaker('clockMinute', makeClockHand('clockMinute', CLOCK_DIM.minR, 0.08, 0.91));
registerMaker('clockBell', makeClockBell);
registerMaker('millBase', makeMillBase);
registerMaker('millTower', makeMillTower);
registerMaker('millCap', makeMillCap);
registerMaker('millSails', makeMillSails);
registerMaker('lightBase', makeLightBase);
registerMaker('lightTower', makeLightTower);
registerMaker('lightGallery', makeLightGallery);
registerMaker('lightLamp', makeLightLamp);
registerMaker('lightDome', makeLightDome);
registerMaker('pressBed', makePressBed);
registerMaker('pressRam', makePressRam);
registerMaker('pressPump', makePressPump);
registerMaker('pressTank', makePressTank);

export const MECH2_KINDS = ['clockBase', 'clockCase', 'clockDial', 'clockHour', 'clockMinute', 'clockBell', 'millBase', 'millTower', 'millCap', 'millSails', 'lightBase', 'lightTower', 'lightGallery', 'lightLamp', 'lightDome', 'pressBed', 'pressRam', 'pressPump', 'pressTank'];

// ------------------------------------------------------------------ siluetas (L1 / L2)
const M4 = () => new THREE.Matrix4();
const T = (x, y, z) => M4().makeTranslation(x, y, z);
const S = (x, y, z) => M4().makeScale(x, y, z);
const Rz = (a) => M4().makeRotationZ(a);
const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
const roundAt = (x, y, z0, z1, r) => mul(T(x, y, z0), S(r, r, z1 - z0));
const boxAt = (x0, x1, y0, y1, z0, z1) => mul(T((x0 + x1) / 2, (y0 + y1) / 2, z0), S(x1 - x0, y1 - y0, z1 - z0));

/** Como silParts (mechs.js) para las piezas de este archivo; null si no es una de ellas. */
export function silParts2(rec) {
  const sp = rec.spec, k = sp.kind, o = sp.opts || {};
  const fixed = [], spin = [];
  const C = CLOCK_DIM, Mi = MILL_DIM, L = LIGHT_DIM, P = PRESS_DIM;
  if (k === 'clockBase') fixed.push(['round', roundAt(0, 0, 0, C.baseL, C.baseR), 'main']);
  else if (k === 'clockCase') fixed.push(['round', roundAt(0, 0, 0, C.caseL, C.caseR), 'main']);
  else if (k === 'clockDial') { fixed.push(['round', roundAt(0, 0, 0, C.faceZ + 0.1, C.dialR), 'main']); fixed.push(['round', roundAt(0, 0, C.faceZ, C.faceZ + 0.02, C.dialR - 0.2), 'white']); }
  else if (k === 'clockHour' || k === 'clockMinute') { fixed.push(['round', roundAt(0, 0, 0, C.handL, 0.95), 'main']); spin.push(['box', boxAt(0.6, k === 'clockHour' ? C.hourR : C.minR, -0.1, 0.1, 0.05, 0.14), 'acc']); }
  else if (k === 'clockBell') { fixed.push(['round', roundAt(0, 0, 0, C.bellL, 1.0), 'main']); for (const s of [1, -1]) fixed.push(['round', roundAt(s * 1.4, 0, 0.32, 0.78, 0.46), 'acc']); }
  else if (k === 'millBase') fixed.push(['round', roundAt(0, 0, 0, Mi.baseL, Mi.baseR), 'main']);
  else if (k === 'millTower') fixed.push(['round', roundAt(0, 0, 0, Mi.towerL, Mi.towerR), 'main']);
  else if (k === 'millCap') { fixed.push(['round', roundAt(0, 0, 0, Mi.capL, Mi.capR), 'main']); fixed.push(['round', roundAt(0, 0, 0, 0.3, Mi.eave), 'acc']); }
  else if (k === 'millSails') { fixed.push(['round', roundAt(0, 0, 0, Mi.sailsL, 0.95), 'main']); for (let i = 0; i < 4; i++) spin.push(['box', mul(Rz((i / 4) * Math.PI * 2), boxAt(1.1, Mi.sailR, -0.1, Mi.sailW, 0.18, 0.36)), 'white']); }
  else if (k === 'lightBase') fixed.push(['round', roundAt(0, 0, 0, L.baseL, L.baseR), 'main']);
  else if (k === 'lightTower') { fixed.push(['round', roundAt(0, 0, 0, L.towerL, L.towerR), 'main']); fixed.push(['round', roundAt(0, 0, 0.32, 0.82, L.towerR + 0.03), 'acc']); }
  else if (k === 'lightGallery') { fixed.push(['round', roundAt(0, 0, 0, L.galL, 1.0), 'main']); fixed.push(['round', roundAt(0, 0, 0, 0.14, L.galR), 'acc']); }
  else if (k === 'lightLamp') { fixed.push(['round', roundAt(0, 0, 0, L.lampL, 0.95), 'main']); for (const s of [1, -1]) spin.push(['box', boxAt(s * 1.2 - 0.12, s * 1.2 + 0.12, -0.36, 0.36, 0.14, L.lampL - 0.14), 'yellow']); }
  else if (k === 'lightDome') { fixed.push(['round', roundAt(0, 0, 0, L.domeL, 1.0), 'main']); fixed.push(['round', roundAt(0, 0, 0.06, 0.48, L.domeR - 0.1), 'acc']); }
  else if (k === 'pressBed') {
    const a = o.armDeg || 0;
    const pts = [[0, 0], [P.sx, 0], [-P.sx, 0]].map((p) => rotPt(p, a));
    for (const [x, y] of pts) fixed.push(['round', roundAt(x, y, 0, P.bedL, P.endR), 'main']);
    fixed.push(['box', mul(Rz(a * D2R), boxAt(-P.sx, P.sx, -P.endR, P.endR, 0, P.bedL)), 'main']);
  } else if (k === 'pressRam') {
    fixed.push(['round', roundAt(0, 0, 0, P.hubL, P.hubR), 'main']);
    fixed.push(['box', boxAt(-0.55, 0.55, -0.55, 0.55, P.hubL, P.anvil), 'ink']);
    for (const s of [1, -1]) fixed.push(['box', boxAt(s * P.post - 0.13, s * P.post + 0.13, -0.13, 0.13, P.hubL, P.beam[1]), 'acc']);
    fixed.push(['box', boxAt(-0.82, 0.82, -0.3, 0.3, P.beam[0], P.beam[1]), 'main']);
    fixed.push(['box', boxAt(-P.die, P.die, -P.die, P.die, P.dieRest - 0.26, P.dieRest), 'acc']);
  } else if (k === 'pressPump') fixed.push(['round', roundAt(0, 0, 0, P.pumpL, 1.05), 'main']);
  else if (k === 'pressTank') fixed.push(['round', roundAt(0, 0, 0, P.tankL, 1.0), 'main']);
  else return null;
  return { fixed, spin };
}
