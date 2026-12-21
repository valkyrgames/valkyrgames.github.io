// Módulos raros de La Máquina Imposible (4 piezas cada uno, todo sobre el eje, nada de bandejas):
//   · Platillo: un plato volador que gira con sus luces sobre un haz de luz;
//   · Trompo: una peonza a rayas que gira rápido, con su manija;
//   · Tazas: una calesita de tacitas bajo una sombrilla;
//   · Cohete: aletas que giran despacio y propulsores que orbitan, con la nariz arriba;
//   · Medusa: una campana con tentáculos que se mecen (nodos 'swing', como las campanas).
// Misma familia que mechs3.js: cuerpo redondo con zócalo arriba y enchufe abajo, armado sobre +Z.
// Lo que se mueve al terminar es una corona entera (userData.ring) o un nodo de vaivén.
// silParts4 da las siluetas livianas (L1 / L2), como silParts3.

import * as THREE from 'three';
import { PALETTE } from '../snap-pieces.js';
import { registerMaker } from '../pieces.js';
import { GEO } from './mechs.js';
import { body, lathe, roofGeo, torus } from './mechs3.js';

const { ext, cylZ, boxZ, mesh, ringShape, rotPt } = GEO;
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ medidas (las usa modules.js)
export const UFO_DIM = { baseR: 1.45, baseL: 0.5, beamL: 1.1, beamR: 1.35, saucerL: 0.9, saucerR: 2.1 };
export const TOP_DIM = { baseR: 1.4, baseL: 0.5, bodyL: 1.25, topR: 1.75, handleL: 0.8 };
export const CUPS_DIM = { baseR: 1.6, baseL: 0.5, poleL: 0.6, rideL: 1.25, platR: 2.05, cupX: 1.45, cupR: 0.42, umbL: 0.8, umbR: 1.75 };
export const ROCKET_DIM = { baseR: 1.45, baseL: 0.5, bodyL: 1.4, finR: 1.75, ringL: 0.75, podR: 1.45, noseL: 0.95 };
export const JELLY_DIM = { baseR: 1.4, baseL: 0.5, stemL: 1.0, bellL: 1.55, bellR: 1.8, tentX: 1.5, tentL: 1.1, amp: 20 };

const sphere = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);

// ================================================================== PLATILLO
function makeUfoBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const U = UFO_DIM;
  const g = body('ufoBase', U.baseR, U.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // tres patas de aterrizaje con pie redondo
  for (let i = 0; i < 3; i++) {
    const [x, y] = rotPt([1.28, 0], i * 120 + 30);
    g.add(mesh(cylZ(0.07, U.baseL - 0.02, U.baseL + 0.3, 8), PALETTE.ink, [x, y, 0]));
    g.add(mesh(sphere(0.15), PALETTE.white, [x, y, U.baseL + 0.3]));
  }
  return g;
}
/** Haz de luz: un cono amarillo que se abre hacia abajo (fijo), con anillos. */
function makeUfoBeam({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const U = UFO_DIM;
  const g = body('ufoBeam', 0.9, U.beamL, color, accent, connector, plug, [[U.beamL - 0.3, 0.1]]);
  g.add(mesh(lathe([[0.9, U.beamL - 0.25], [U.beamR, 0.05], [U.beamR - 0.08, 0.0], [0.86, U.beamL - 0.33]], 40), PALETTE.yellow));
  for (const [z, r] of [[0.3, U.beamR - 0.12], [0.62, 1.06]]) g.add(mesh(ext(ringShape(r - 0.02, r + 0.07), z, z + 0.08, 0.02, 40), PALETTE.white));
  return g;
}
/** El plato: disco ancho con luces en el borde; gira entero con la corona. */
function makeUfoSaucer({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const U = UFO_DIM;
  const g = body('ufoSaucer', 0.95, U.saucerL, color, accent, connector, plug, [[0.06, 0.08]]);
  const ring = new THREE.Group();
  ring.add(mesh(lathe([[0.97, 0.72], [1.5, 0.6], [U.saucerR, 0.38], [U.saucerR, 0.3], [1.5, 0.12], [0.97, 0.08]], 56), PALETTE.white));
  ring.add(mesh(ext(ringShape(U.saucerR - 0.1, U.saucerR + 0.04), 0.3, 0.4, 0.02, 56), accent));
  for (let i = 0; i < 10; i++) {
    const [x, y] = rotPt([U.saucerR - 0.32, 0], i * 36);
    ring.add(mesh(sphere(0.11, 12, 8), i % 2 ? PALETTE.yellow : PALETTE.coral, [x, y, 0.5]));
  }
  g.userData.ring = ring;
  return g;
}

// ================================================================== TROMPO
function makeTopBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const T = TOP_DIM;
  const g = body('topBase', T.baseR, T.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  g.add(mesh(ext(ringShape(1.05, T.baseR + 0.05), T.baseL - 0.02, T.baseL + 0.08, 0.02, 48), PALETTE.white));
  return g;
}
/** La peonza: un cono a rayas con la punta abajo (gira rápido con la corona). */
function makeTopBody({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const T = TOP_DIM;
  const g = body('topBody', 0.95, T.bodyL, color, accent, connector, plug, [[0.06, 0.08]]);
  const ring = new THREE.Group();
  const prof = [[0.97, 0.06], [1.2, 0.18], [T.topR, 0.68], [T.topR - 0.05, 0.86], [1.25, 1.12], [0.97, T.bodyL - 0.05]];
  for (let i = 0; i < 8; i++) ring.add(mesh(lathe(prof, 6, (i / 8) * TAU, TAU / 8), i % 2 ? PALETTE.white : accent));
  ring.add(mesh(torus(T.topR - 0.02, 0.06, 56), PALETTE.yellow, [0, 0, 0.77]));
  g.userData.ring = ring;
  return g;
}
/** Manija: un cuello con perilla de colores (gira con el trompo); sale el módulo de arriba. */
function makeTopHandle({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const T = TOP_DIM;
  const g = body('topHandle', 0.92, T.handleL, color, accent, connector, plug, [[0.08, 0.08]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.94, 1.12), 0.12, 0.56, 0.03, 40), accent));
  for (let i = 0; i < 4; i++) { const [x, y] = rotPt([1.12, 0], i * 90 + 45); ring.add(mesh(sphere(0.13, 12, 8), PALETTE.white, [x, y, 0.34])); }
  g.userData.ring = ring;
  return g;
}

// ================================================================== TAZAS
function makeCupsBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CUPS_DIM;
  const g = body('cupsBase', C.baseR, C.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  for (let i = 0; i < 12; i++) { const [x, y] = rotPt([1.4, 0], i * 30); g.add(mesh(sphere(0.07, 8, 6), i % 2 ? PALETTE.white : PALETTE.yellow, [x, y, C.baseL])); }
  return g;
}
function makeCupsPole({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CUPS_DIM;
  return body('cupsPole', 0.92, C.poleL, color, accent, connector, plug, [[0.1, 0.1], [C.poleL - 0.28, 0.1]]);
}
/** Plataforma con tres tacitas (asa y platito): gira entera con la corona. */
function makeCupsRide({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CUPS_DIM;
  const g = body('cupsRide', 0.95, C.rideL, color, accent, connector, plug, [[0.08, 0.1]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.97, C.platR), 0.12, 0.3, 0.05, 56), accent));
  const cols = [PALETTE.coral, PALETTE.sky, PALETTE.yellow];
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Group(); a.rotation.z = (i / 3) * TAU; ring.add(a);
    const cup = new THREE.Group(); cup.position.set(C.cupX, 0, 0.3); a.add(cup);
    cup.add(mesh(cylZ(C.cupR + 0.12, 0.0, 0.08, 20), PALETTE.white)); // platito
    const R = C.cupR, H = 0.62;
    cup.add(mesh(lathe([[0.001, 0.06], [R * 0.7, 0.06], [R, H * 0.45], [R + 0.05, H], [R - 0.05, H], [R - 0.08, H * 0.5], [0.001, 0.16]], 22), cols[i]));
    const handle = mesh(torus(0.16, 0.045, 14), PALETTE.white, [R + 0.08, 0, H * 0.55]); handle.rotation.x = Math.PI / 2; cup.add(handle);
  }
  g.userData.ring = ring;
  return g;
}
/** Sombrilla a gajos (fija); sale el módulo de arriba. */
function makeCupsUmbrella({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CUPS_DIM;
  const g = body('cupsUmb', 1.0, C.umbL, color, accent, connector, plug, [[0.08, 0.1]]);
  for (let i = 0; i < 6; i++) {
    const seg = lathe([[1.02, 0.66], [C.umbR, 0.12], [C.umbR - 0.09, 0.06], [0.98, 0.56]], 6, (i / 6) * TAU, TAU / 6);
    g.add(mesh(seg, i % 2 ? PALETTE.white : accent));
  }
  for (let i = 0; i < 6; i++) { const [x, y] = rotPt([C.umbR - 0.04, 0], i * 60); g.add(mesh(sphere(0.09, 10, 8), PALETTE.yellow, [x, y, 0.08])); }
  return g;
}

// ================================================================== COHETE
function makeRkBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = ROCKET_DIM;
  const g = body('rkBase', R.baseR, R.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // plataforma de lanzamiento con franjas de peligro
  for (let i = 0; i < 8; i++) { const m = mesh(boxZ(1.05, R.baseR - 0.05, -0.12, 0.12, R.baseL - 0.03, R.baseL + 0.04, 0.02, 0.01), i % 2 ? PALETTE.ink : PALETTE.yellow); m.rotation.z = (i / 8) * TAU; g.add(m); }
  return g;
}
/** Fuselaje con ojos de buey y tres aletas que giran despacio. */
function makeRkBody({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = ROCKET_DIM;
  const g = body('rkBody', 0.95, R.bodyL, color, accent, connector, plug, [[R.bodyL - 0.3, 0.1]]);
  for (let i = 0; i < 3; i++) {
    const w = new THREE.Group(); w.rotation.z = (i / 3) * TAU + Math.PI / 3; g.add(w);
    w.add(mesh(cylZ(0.2, 0, 0.08, 18).rotateY(Math.PI / 2), PALETTE.white, [0.93, 0, 0.85]));
    w.add(mesh(cylZ(0.13, 0, 0.1, 18).rotateY(Math.PI / 2), PALETTE.sky, [0.95, 0, 0.85]));
  }
  const ring = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Group(); f.rotation.z = (i / 3) * TAU; ring.add(f);
    const s = new THREE.Shape(); s.moveTo(0.94, -0.05); s.lineTo(R.finR, -0.05); s.lineTo(R.finR, 0.25); s.lineTo(0.94, 0.75); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
    geo.translate(0, 0, -0.06).rotateX(Math.PI / 2).translate(0, 0, 0.12);
    f.add(mesh(geo, accent));
  }
  g.userData.ring = ring;
  return g;
}
/** Anillo de propulsores: cuatro cápsulas que orbitan alrededor del fuselaje. */
function makeRkRing({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = ROCKET_DIM;
  const g = body('rkRing', 0.92, R.ringL, color, accent, connector, plug, [[0.08, 0.08]]);
  const ring = new THREE.Group();
  ring.add(mesh(torus(R.podR - 0.25, 0.05, 48), PALETTE.ink, [0, 0, 0.38]));
  for (let i = 0; i < 4; i++) {
    const [x, y] = rotPt([R.podR - 0.25, 0], i * 90 + 45);
    ring.add(mesh(lathe([[0.001, 0.08], [0.18, 0.12], [0.22, 0.4], [0.15, 0.62], [0.001, 0.68]], 16), i % 2 ? PALETTE.white : accent, [x, y, 0]));
    ring.add(mesh(cylZ(0.12, 0.02, 0.1, 12), PALETTE.orange, [x, y, 0]));
  }
  g.userData.ring = ring;
  return g;
}
/** Nariz: un cono hueco (no tapa el zócalo) con punta de color; sale el módulo de arriba. */
function makeRkNose({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = ROCKET_DIM;
  const g = body('rkNose', 0.95, R.noseL, color, accent, connector, plug, [[0.08, 0.08]]);
  g.add(mesh(roofGeo(1.0, 1.32, 0.06, 0.8), accent));
  g.add(mesh(ext(ringShape(0.98, 1.36), 0.02, 0.1, 0.02, 40), PALETTE.white));
  return g;
}

// ================================================================== MEDUSA
function makeJfBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const J = JELLY_DIM;
  const g = body('jfBase', J.baseR, J.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // corales: bultitos de alturas distintas
  for (let i = 0; i < 7; i++) { const [x, y] = rotPt([1.18, 0], i * 51 + 10); const h = 0.12 + (i % 3) * 0.08; g.add(mesh(sphere(0.12 + (i % 2) * 0.04, 10, 8), i % 2 ? PALETTE.coral : PALETTE.white, [x, y, J.baseL + h * 0.4])); }
  return g;
}
/** Tallo con burbujas. */
function makeJfStem({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const J = JELLY_DIM;
  const g = body('jfStem', 0.9, J.stemL, color, accent, connector, plug, [[0.1, 0.1]]);
  for (let i = 0; i < 5; i++) { const [x, y] = rotPt([0.98, 0], i * 72 + 20); g.add(mesh(sphere(0.07 + (i % 3) * 0.03, 10, 8), PALETTE.white, [x, y, 0.3 + i * 0.13])); }
  return g;
}
/** Campana de la medusa con seis tentáculos ondulados que se mecen (nodos 'swing'). */
function makeJfBell({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const J = JELLY_DIM;
  const g = body('jfBell', 0.95, J.bellL, color, accent, connector, plug, [[0.06, 0.08]]);
  // campana: casquete con espesor que nace del cuerpo y se abre hacia abajo
  g.add(mesh(lathe([[0.97, J.bellL - 0.12], [1.45, J.bellL - 0.28], [J.bellR, 0.75], [J.bellR - 0.02, 0.55], [J.bellR - 0.12, 0.55], [1.38, J.bellL - 0.4], [0.97, J.bellL - 0.3]], 48), accent));
  for (let i = 0; i < 12; i++) { const [x, y] = rotPt([J.bellR - 0.06, 0], i * 30); g.add(mesh(sphere(0.1, 10, 8), PALETTE.white, [x, y, 0.58])); }
  // ojitos
  for (const s of [1, -1]) g.add(mesh(sphere(0.09, 10, 8), PALETTE.ink, [s * 0.32, -1.32, J.bellL - 0.42]));
  const nodes = [];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Group();
    const [x, y] = rotPt([J.tentX, 0], i * 60 + 30);
    t.position.set(x, y, 0.62); t.rotation.z = (i * 60 + 30) * D2R;
    // tentáculo: cadena de bolitas que se achican hacia abajo, ondulada
    for (let k = 0; k < 6; k++) {
      const z = -0.08 - k * (J.tentL / 6), off = Math.sin(k * 1.3) * 0.08;
      t.add(mesh(sphere(0.17 - k * 0.018, 12, 10), k % 2 ? PALETTE.white : accent, [0, off, z]));
    }
    nodes.push({ name: `tent${i + 1}`, obj: t, mv: { kind: 'swing', amp: J.amp, phase: (i % 3) / 3 }, occ: [-0.2, -0.6, -J.tentL - 0.2, 0.2, 0.6, 0.12] });
  }
  g.userData.nodes = nodes;
  return g;
}

registerMaker('ufoBase', makeUfoBase);
registerMaker('ufoBeam', makeUfoBeam);
registerMaker('ufoSaucer', makeUfoSaucer);
registerMaker('topBase', makeTopBase);
registerMaker('topBody', makeTopBody);
registerMaker('topHandle', makeTopHandle);
registerMaker('cupsBase', makeCupsBase);
registerMaker('cupsPole', makeCupsPole);
registerMaker('cupsRide', makeCupsRide);
registerMaker('cupsUmb', makeCupsUmbrella);
registerMaker('rkBase', makeRkBase);
registerMaker('rkBody', makeRkBody);
registerMaker('rkRing', makeRkRing);
registerMaker('rkNose', makeRkNose);
registerMaker('jfBase', makeJfBase);
registerMaker('jfStem', makeJfStem);
registerMaker('jfBell', makeJfBell);

export const MECH4_KINDS = ['ufoBase', 'ufoBeam', 'ufoSaucer', 'topBase', 'topBody', 'topHandle', 'cupsBase', 'cupsPole', 'cupsRide', 'cupsUmb', 'rkBase', 'rkBody', 'rkRing', 'rkNose', 'jfBase', 'jfStem', 'jfBell'];

// ------------------------------------------------------------------ siluetas (L1 / L2)
const M4 = () => new THREE.Matrix4();
const Tm = (x, y, z) => M4().makeTranslation(x, y, z);
const Sm = (x, y, z) => M4().makeScale(x, y, z);
const Rz = (a) => M4().makeRotationZ(a);
const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
const roundAt = (x, y, z0, z1, r) => mul(Tm(x, y, z0), Sm(r, r, z1 - z0));
const boxAt = (x0, x1, y0, y1, z0, z1) => mul(Tm((x0 + x1) / 2, (y0 + y1) / 2, z0), Sm(x1 - x0, y1 - y0, z1 - z0));
const HOOP_R = 1.95; // radio del 'hoop' de summary.js

/** Como silParts3 para las piezas de este archivo; null si no es una de ellas. */
export function silParts4(rec) {
  const k = rec.spec.kind;
  const fixed = [], spin = [];
  const U = UFO_DIM, T = TOP_DIM, C = CUPS_DIM, R = ROCKET_DIM, J = JELLY_DIM;
  const hub = (L, r = 0.95, role = 'main') => fixed.push(['round', roundAt(0, 0, 0, L, r), role]);
  if (k === 'ufoBase') hub(U.baseL, U.baseR);
  else if (k === 'ufoBeam') { hub(U.beamL, 0.9); fixed.push(['round', roundAt(0, 0, 0.05, 0.5, U.beamR - 0.1), 'yellow']); }
  else if (k === 'ufoSaucer') { hub(U.saucerL); spin.push(['hoop', mul(Tm(0, 0, 0.12), Sm(U.saucerR / HOOP_R, U.saucerR / HOOP_R, 0.6)), 'white']); }
  else if (k === 'topBase') hub(T.baseL, T.baseR);
  else if (k === 'topBody') { hub(T.bodyL); spin.push(['round', roundAt(0, 0, 0.3, 1.0, T.topR - 0.1), 'acc']); }
  else if (k === 'topHandle') hub(T.handleL, 1.1, 'acc');
  else if (k === 'cupsBase') hub(C.baseL, C.baseR);
  else if (k === 'cupsPole') hub(C.poleL, 0.92);
  else if (k === 'cupsRide') {
    hub(C.rideL);
    spin.push(['hoop', mul(Tm(0, 0, 0.12), Sm(C.platR / HOOP_R, C.platR / HOOP_R, 0.18)), 'acc']);
    for (let i = 0; i < 3; i++) spin.push(['round', mul(Rz((i / 3) * TAU), roundAt(C.cupX, 0, 0.3, 0.92, C.cupR)), i === 0 ? 'coral' : i === 1 ? 'sky' : 'yellow']);
  } else if (k === 'cupsUmb') { hub(C.umbL, 1.0); fixed.push(['round', roundAt(0, 0, 0.1, 0.5, C.umbR - 0.15), 'acc']); }
  else if (k === 'rkBase') hub(R.baseL, R.baseR);
  else if (k === 'rkBody') { hub(R.bodyL); for (let i = 0; i < 3; i++) spin.push(['box', mul(Rz((i / 3) * TAU), boxAt(0.94, R.finR, -0.08, 0.08, 0.0, 0.7)), 'acc']); }
  else if (k === 'rkRing') { hub(R.ringL, 0.92); for (let i = 0; i < 4; i++) spin.push(['round', mul(Rz((i * 90 + 45) * D2R), roundAt(R.podR - 0.25, 0, 0.08, 0.68, 0.22)), i % 2 ? 'white' : 'acc']); }
  else if (k === 'rkNose') { hub(R.noseL); fixed.push(['round', roundAt(0, 0, 0.05, 0.5, 1.2), 'acc']); }
  else if (k === 'jfBase') hub(J.baseL, J.baseR);
  else if (k === 'jfStem') hub(J.stemL, 0.9);
  else if (k === 'jfBell') { hub(J.bellL); fixed.push(['round', roundAt(0, 0, 0.55, J.bellL - 0.2, J.bellR - 0.1), 'acc']); }
  else return null;
  return { fixed, spin };
}
