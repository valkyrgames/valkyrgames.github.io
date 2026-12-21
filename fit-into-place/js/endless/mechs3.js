// Módulos chicos de La Máquina Imposible (4 o 5 piezas cada uno): Carrusel, Radar, Giróscopo,
// Campanario, Planetario y Estación meteorológica. Misma familia que mechs.js / mechs2.js: plástico
// con chaflán, zócalo estándar arriba y enchufe abajo, marco de pieza con el armado sobre +Z.
//
// Todo arma sobre el eje del módulo (no hay piezas a los costados) y lo que se mueve al terminar es
// la pieza entera o una corona que gira con ella, nunca un encastre suelto:
//   · Carrusel: la plataforma con los caballitos y el techo giran juntos;
//   · Radar: la antena gira despacio;
//   · Giróscopo: dos aros inclinados giran en sentidos contrarios;
//   · Campanario: dos campanas hacen vaivén (nodos 'swing' que anima inf2.js);
//   · Planetario: dos planetas orbitan a distinta velocidad;
//   · Estación: las cazoletas del anemómetro giran rápido y la veleta busca el viento.
// silParts3 da las siluetas livianas (L1 / L2), como silParts en mechs.js.

import * as THREE from 'three';
import { FAMILY, PALETTE } from '../snap-pieces.js';
import { registerMaker } from '../pieces.js';
import { GEO } from './mechs.js';

const { circle, socketBlock, addPlug, finish, band } = FAMILY;
const { ext, cylZ, cylX, boxZ, mesh, ringShape, rotPt } = GEO;
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ medidas (las usa modules.js)
export const CAROUSEL_DIM = { baseR: 1.75, baseL: 0.5, poleL: 0.7, horsesL: 1.45, platR: 2.05, horseR: 1.55, canopyL: 0.85, roofR: 2.15 };
export const RADAR_DIM = { baseR: 1.55, baseL: 0.55, mastL: 1.4, turretL: 0.9, dishX: 1.6, dishR: 0.95, dishTilt: 24 };
export const GYRO_DIM = { baseR: 1.5, baseL: 0.5, standL: 0.6, hoopL: 1.0, outerR: 1.72, outerTilt: 20, innerR: 1.28, innerTilt: 20, tube: 0.11 };
export const BELLS_DIM = { baseR: 1.5, baseL: 0.5, towerL: 1.1, yokeL: 1.3, bellX: 1.5, pivot: 1.12, bellH: 0.78, bellR: 0.5, amp: 34, roofL: 0.85, roofR: 1.35 };
export const ORRERY_DIM = { baseR: 1.5, baseL: 0.5, sunL: 1.0, sunR: 1.3, armL: 0.6, aR: 1.65, aSize: 0.34, bR: 1.9, bSize: 0.36 };
export const WEATHER_DIM = { baseR: 1.4, baseL: 0.5, poleL: 1.3, cupsL: 0.7, cupR: 1.5, cupSize: 0.46, vaneL: 0.75, vaneR: 1.7 };

/** Cuerpo estándar: bloque redondo con zócalo, una banda y el enchufe. */
function body(kind, r, L, color, accent, connector, plug, bands = [[0.1, 0.12]], bevel = 0.1) {
  const inner = new THREE.Group();
  socketBlock(inner, circle(r), 0, L, color, connector, bevel);
  for (const [y, h] of bands) band(inner, accent, r + 0.04, y, h);
  addPlug(inner, plug, color);
  return finish(inner, kind, connector, plug, L);
}
/**
 * Superficie de revolución sobre +Z a partir de un perfil cerrado [r, z]. El perfil se da vuelta si
 * hace falta (antihorario = caras hacia afuera): el material es de una sola cara y una pieza con las
 * caras al revés se ve hueca.
 */
function lathe(profile, seg = 28, phi0 = 0, phiLen = Math.PI * 2) {
  let pts = profile.map(([r, z]) => new THREE.Vector2(r, z));
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.x * b.y - b.x * a.y; }
  if (area < 0) pts = pts.reverse();
  return new THREE.LatheGeometry([...pts, pts[0]], seg, phi0, phiLen).rotateX(Math.PI / 2);
}
/** Cono hueco con espesor (techos): no tapa el zócalo de arriba. */
const roofGeo = (r0, r1, z0, z1, seg = 40) => lathe([[r0, z1], [r1, z0], [r1 - 0.08, z0 - 0.06], [r0 - 0.04, z1 - 0.12]], seg);
const torus = (R, tube, seg = 48) => new THREE.TorusGeometry(R, tube, 10, seg);

// ================================================================== CARRUSEL
function makeCarBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CAROUSEL_DIM;
  const g = body('carBase', C.baseR, C.baseL, color, accent, connector, plug, [[0.08, 0.14]], 0.12);
  // escalones de colores alrededor
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; g.add(mesh(cylZ(0.14, C.baseL - 0.03, C.baseL + 0.05, 12), i % 2 ? PALETTE.white : accent, [Math.cos(t) * 1.42, Math.sin(t) * 1.42, 0])); }
  return g;
}
function makeCarPole({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CAROUSEL_DIM;
  return body('carPole', 0.95, C.poleL, color, accent, connector, plug, [[0.1, 0.12], [C.poleL - 0.36, 0.12]]);
}
/** Plataforma con cuatro caballitos en sus barras: todo gira con la corona. */
function makeCarHorses({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CAROUSEL_DIM;
  const g = body('carHorses', 0.95, C.horsesL, color, accent, connector, plug, [[0.42, 0.12]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.97, C.platR), 0.0, 0.18, 0.05, 56), accent));
  ring.add(mesh(ext(ringShape(C.platR - 0.12, C.platR), 0.16, 0.22, 0.02, 56), PALETTE.white));
  for (let i = 0; i < 4; i++) {
    const h = new THREE.Group(); h.rotation.z = (i / 4) * Math.PI * 2 + Math.PI / 4; ring.add(h);
    const z = 0.8 + (i % 2) * 0.14; // dos arriba, dos abajo (como en marcha)
    const col = i % 2 ? PALETTE.white : PALETTE.yellow;
    h.add(mesh(cylZ(0.06, 0.18, C.horsesL - 0.02, 8), PALETTE.ink, [C.horseR, 0, 0]));
    // caballito: cuerpo, cuello, cabeza, patas y montura (de perfil, mirando a +Y = hacia donde gira)
    const hz = new THREE.Group(); hz.position.set(C.horseR, 0, z); hz.scale.setScalar(1.45); h.add(hz);
    hz.add(mesh(boxZ(-0.13, 0.13, -0.32, 0.3, -0.13, 0.12, 0.1, 0.03), col));
    hz.add(mesh(boxZ(-0.1, 0.1, 0.2, 0.38, 0.05, 0.35, 0.06, 0.02), col));
    hz.add(mesh(boxZ(-0.1, 0.1, 0.28, 0.56, 0.26, 0.44, 0.07, 0.02), col));
    hz.add(mesh(boxZ(-0.11, 0.11, -0.12, 0.12, 0.1, 0.17, 0.04, 0.01), accent));
    hz.add(mesh(boxZ(-0.04, 0.04, -0.4, -0.3, -0.05, 0.12, 0.02, 0.01), accent)); // cola
    for (const y of [-0.22, 0.2]) hz.add(mesh(boxZ(-0.06, 0.06, y - 0.05, y + 0.05, -0.36, -0.1, 0.03, 0.01), col));
  }
  g.userData.ring = ring;
  return g;
}
/** Techo a rayas con banderines: gira con los caballitos (sale el módulo de arriba). */
function makeCarCanopy({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const C = CAROUSEL_DIM;
  const g = body('carCanopy', 1.0, C.canopyL, color, accent, connector, plug, [[0.08, 0.1]]);
  const ring = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const seg = lathe([[1.02, 0.78], [C.roofR, 0.12], [C.roofR - 0.09, 0.06], [0.98, 0.66]], 6, (i / 8) * Math.PI * 2, Math.PI / 4);
    ring.add(mesh(seg, i % 2 ? PALETTE.white : accent));
  }
  // festón y banderines en el borde
  ring.add(mesh(ext(ringShape(C.roofR - 0.14, C.roofR + 0.02), -0.08, 0.1, 0.03, 56), PALETTE.yellow));
  for (let i = 0; i < 8; i++) { const [x, y] = rotPt([C.roofR - 0.05, 0], i * 45 + 22.5); ring.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), PALETTE.white, [x, y, 0.02])); }
  g.userData.ring = ring;
  return g;
}

// ================================================================== RADAR
function makeRadarBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = RADAR_DIM;
  const g = body('radarBase', R.baseR, R.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // cuatro patas de apoyo
  for (let i = 0; i < 4; i++) { const m = mesh(boxZ(R.baseR - 0.15, R.baseR + 0.18, -0.16, 0.16, 0, 0.3, 0.06, 0.02), accent); m.rotation.z = (i / 4) * Math.PI * 2 + Math.PI / 4; g.add(m); }
  return g;
}
function makeRadarMast({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = RADAR_DIM;
  const g = body('radarMast', 0.92, R.mastL, color, accent, connector, plug, [[0.1, 0.1], [0.55, 0.1], [1.0, 0.1]]);
  // luz de balizamiento
  g.add(mesh(new THREE.SphereGeometry(0.16, 14, 10), PALETTE.coral, [0.98, 0, R.mastL - 0.42]));
  return g;
}
/** Torreta con la antena parabólica en un brazo: gira entera con la corona. */
function makeRadarDish({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const R = RADAR_DIM;
  const g = body('radarDish', 0.95, R.turretL, color, accent, connector, plug, [[0.1, 0.1]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.97, 1.16), 0.1, 0.5, 0.03, 40), accent));
  ring.add(mesh(cylX(0.13, 1.1, R.dishX + 0.05, 12), PALETTE.ink, [0, 0, 0.3]));
  // plato: casquete grueso (perfil cerrado), mirando hacia afuera e inclinado hacia arriba
  const dish = new THREE.Group(); dish.position.set(R.dishX, 0, 0.42); dish.rotation.y = (90 - R.dishTilt) * D2R; ring.add(dish);
  const prof = []; const n = 10;
  for (let i = 0; i <= n; i++) { const r = (i / n) * R.dishR; prof.push([r, 0.32 * (r / R.dishR) ** 2]); }
  for (let i = n; i >= 0; i--) { const r = (i / n) * (R.dishR - 0.06); prof.push([r, 0.32 * (r / R.dishR) ** 2 - 0.09]); }
  dish.add(mesh(lathe(prof.map(([r, z]) => [Math.max(r, 0.001), z]), 32), PALETTE.white));
  dish.add(mesh(ext(ringShape(R.dishR - 0.05, R.dishR + 0.04), 0.22, 0.34, 0.02, 32), accent));
  dish.add(mesh(cylZ(0.04, 0.0, 0.6, 6), PALETTE.ink));
  dish.add(mesh(new THREE.SphereGeometry(0.11, 12, 8), accent, [0, 0, 0.62]));
  g.userData.ring = ring;
  return g;
}

// ================================================================== GIRÓSCOPO
function makeGyroBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const G = GYRO_DIM;
  const g = body('gyroBase', G.baseR, G.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  for (let i = 0; i < 3; i++) { const [x, y] = rotPt([1.2, 0], i * 120 + 30); g.add(mesh(cylZ(0.16, G.baseL - 0.03, G.baseL + 0.06, 12), PALETTE.white, [x, y, 0])); }
  return g;
}
function makeGyroStand({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const G = GYRO_DIM;
  const g = body('gyroStand', 0.95, G.standL, color, accent, connector, plug, [[0.1, 0.1]]);
  g.add(mesh(ext(ringShape(0.94, 1.12), G.standL - 0.22, G.standL - 0.08, 0.03, 40), accent));
  return g;
}
/** Aro inclinado con dos ejes de pivote: gira entero con la corona (rate/dir en modules.js). */
function makeGyroHoop(kind, R, tilt) {
  return ({ color, accent, connector = 'duo', plug = 'quad' } = {}) => {
    const G = GYRO_DIM;
    const g = body(kind, 0.95, G.hoopL, color, accent, connector, plug, [[0.1, 0.1]]);
    const ring = new THREE.Group();
    ring.add(mesh(ext(ringShape(0.97, 1.12), 0.32, 0.68, 0.03, 40), accent));
    const hoop = new THREE.Group(); hoop.position.z = G.hoopL / 2; hoop.rotation.x = tilt * D2R; ring.add(hoop);
    hoop.add(mesh(torus(R, G.tube), accent));
    for (const s of [1, -1]) {
      hoop.add(mesh(cylX(0.06, 1.1, R - 0.05, 8), PALETTE.ink).translateX(0).rotateZ(s > 0 ? 0 : Math.PI));
      hoop.add(mesh(new THREE.SphereGeometry(0.15, 12, 8), PALETTE.white, [s * R, 0, 0]));
    }
    g.userData.ring = ring;
    return g;
  };
}

// ================================================================== CAMPANARIO
function makeBellBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const B = BELLS_DIM;
  return body('bellBase', B.baseR, B.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
}
function makeBellTower({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const B = BELLS_DIM;
  const g = body('bellTower', 1.05, B.towerL, color, accent, connector, plug, [[0.1, 0.1], [B.towerL - 0.36, 0.1]]);
  // ventanas en arco a los cuatro lados
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Group(); w.rotation.z = (i / 4) * Math.PI * 2; g.add(w);
    w.add(mesh(boxZ(1.0, 1.1, -0.17, 0.17, 0.25, 0.6, 0.08, 0.02), PALETTE.ink));
    w.add(mesh(cylX(0.178, 1.0, 1.112, 14), PALETTE.ink, [0, 0, 0.6])); // apenas más grande que la ventana: sin caras compartidas
  }
  return g;
}
/** Yugo con dos campanas colgadas de sus puntas: cada campana es un nodo 'swing' (vaivén). */
function makeBellYoke({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const B = BELLS_DIM;
  const g = body('bellYoke', 0.95, B.yokeL, color, accent, connector, plug, [[0.1, 0.1]]);
  // travesaño y dos postes en cada punta
  g.add(mesh(boxZ(-B.bellX - 0.22, B.bellX + 0.22, -0.16, 0.16, B.pivot + 0.03, B.pivot + 0.17, 0.06, 0.02), accent));
  for (const s of [1, -1]) for (const y of [-0.42, 0.42]) g.add(mesh(cylZ(0.07, 0.05, B.pivot + 0.17, 8), accent, [s * B.bellX, y, 0]));
  for (const s of [1, -1]) g.add(mesh(boxZ(s * B.bellX - 0.14, s * B.bellX + 0.14, -0.5, 0.5, 0.0, 0.12, 0.05, 0.02), accent));
  const nodes = [];
  [1, -1].forEach((s, i) => {
    const bell = new THREE.Group(); bell.position.set(s * B.bellX, 0, B.pivot);
    // eje del péndulo (a lo largo de Y), el bronce y el badajo; la boca hacia -Z
    bell.add(mesh(cylX(0.05, -0.42, 0.42, 8).rotateZ(Math.PI / 2), PALETTE.ink));
    const H = B.bellH, R = B.bellR;
    bell.add(mesh(lathe([[0.001, -0.02], [0.16, -0.04], [0.3, -0.16], [0.36, -0.42], [R, -H + 0.04], [R + 0.04, -H], [R - 0.06, -H + 0.02], [0.28, -0.44], [0.22, -0.2], [0.001, -0.12]], 28), PALETTE.yellow));
    bell.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), PALETTE.ink, [0, 0, -H + 0.06]));
    bell.add(mesh(ext(ringShape(R - 0.02, R + 0.05), -H + 0.12, -H + 0.2, 0.02, 28), accent));
    nodes.push({ name: `bell${i + 1}`, obj: bell, mv: { kind: 'swing', amp: B.amp, phase: i * 0.5 }, occ: [-R - 0.1, -0.6, -H - 0.08, R + 0.1, 0.6, 0.12] });
  });
  g.userData.nodes = nodes;
  return g;
}
function makeBellRoof({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const B = BELLS_DIM;
  const g = body('bellRoof', 1.0, B.roofL, color, accent, connector, plug, [[0.08, 0.1]]);
  g.add(mesh(roofGeo(1.02, B.roofR, 0.1, 0.62), accent));
  g.add(mesh(ext(ringShape(0.98, B.roofR + 0.02), 0.02, 0.1, 0.02, 40), PALETTE.white));
  return g;
}

// ================================================================== PLANETARIO
function makeOrrBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const O = ORRERY_DIM;
  const g = body('orrBase', O.baseR, O.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // estrellitas en la tapa
  for (let i = 0; i < 6; i++) { const [x, y] = rotPt([1.24, 0], i * 60 + 15); g.add(mesh(cylZ(0.08, O.baseL - 0.02, O.baseL + 0.04, 5), PALETTE.yellow, [x, y, 0])); }
  return g;
}
/** El sol: un collar amarillo con rayos alrededor del eje (fijo). */
function makeOrrSun({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const O = ORRERY_DIM;
  const g = body('orrSun', 0.95, O.sunL, color, accent, connector, plug, [[0.06, 0.08]]);
  g.add(mesh(lathe([[0.94, 0.16], [O.sunR, 0.3], [O.sunR + 0.04, 0.5], [O.sunR, 0.7], [0.94, 0.84]], 40), PALETTE.yellow));
  for (let i = 0; i < 10; i++) { const m = mesh(boxZ(O.sunR - 0.02, O.sunR + 0.22, -0.06, 0.06, 0.44, 0.56, 0.03, 0.01), PALETTE.orange); m.rotation.z = (i / 10) * Math.PI * 2; g.add(m); }
  return g;
}
const planetZ = (size, ringed) => (ringed ? 0.39 + size : 0.27);
/** Planeta en un brazo (corona). ringed = con anillo, como Saturno. */
function makeOrrPlanet(kind, R, size, ringed) {
  return ({ color, accent, connector = 'duo', plug = 'quad' } = {}) => {
    const O = ORRERY_DIM;
    const g = body(kind, 0.95, O.armL, color, accent, connector, plug, [[0.06, 0.08]]);
    const ring = new THREE.Group();
    ring.add(mesh(ext(ringShape(0.97, 1.12), 0.12, 0.42, 0.03, 40), accent));
    ring.add(mesh(boxZ(1.05, R, -0.07, 0.07, 0.22, 0.32, 0.03, 0.01), PALETTE.ink));
    // el planeta del anillo va en un poste alto: así pasa por arriba del otro sin tocarlo
    const z = planetZ(size, ringed);
    if (ringed) ring.add(mesh(cylZ(0.05, 0.27, z, 6), PALETTE.ink, [R, 0, 0]));
    ring.add(mesh(new THREE.SphereGeometry(size, 22, 14), accent, [R, 0, z]));
    if (ringed) { const t = mesh(torus(size * 1.55, 0.05, 32), PALETTE.white, [R, 0, z]); t.rotation.x = 25 * D2R; ring.add(t); }
    else ring.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), PALETTE.white, [R + size + 0.18, 0, z + 0.1])); // luna
    g.userData.ring = ring;
    return g;
  };
}

// ================================================================== ESTACIÓN METEOROLÓGICA
function makeWxBase({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const W = WEATHER_DIM;
  const g = body('wxBase', W.baseR, W.baseL, color, accent, connector, plug, [[0.08, 0.12]], 0.12);
  // casilla de instrumentos de costado
  g.add(mesh(boxZ(-0.4, 0.4, -0.3, 0.3, W.baseL - 0.04, W.baseL + 0.5, 0.06, 0.02), PALETTE.white, [0, -1.05, 0]));
  g.add(mesh(boxZ(-0.48, 0.48, -0.38, 0.38, W.baseL + 0.48, W.baseL + 0.58, 0.05, 0.02), accent, [0, -1.05, 0]));
  return g;
}
function makeWxPole({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const W = WEATHER_DIM;
  const g = body('wxPole', 0.9, W.poleL, color, accent, connector, plug, [[0.1, 0.1], [W.poleL - 0.36, 0.1]]);
  // termómetro pegado al poste
  g.add(mesh(boxZ(0.86, 1.02, -0.13, 0.13, 0.3, 0.95, 0.06, 0.02), PALETTE.white));
  g.add(mesh(boxZ(0.98, 1.05, -0.04, 0.04, 0.36, 0.82, 0.02, 0.01), PALETTE.coral));
  return g;
}
/** Anemómetro: tres cazoletas en brazos (corona rápida). */
function makeWxCups({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const W = WEATHER_DIM;
  const g = body('wxCups', 0.92, W.cupsL, color, accent, connector, plug, [[0.08, 0.08]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.94, 1.1), 0.14, 0.5, 0.03, 40), accent));
  for (let i = 0; i < 3; i++) {
    const a = new THREE.Group(); a.rotation.z = (i / 3) * Math.PI * 2; ring.add(a);
    a.add(mesh(boxZ(1.05, W.cupR, -0.05, 0.05, 0.27, 0.37, 0.03, 0.01), PALETTE.ink));
    // cazoleta: medio casquete con espesor, la boca mirando a -Y (empuja el giro)
    const cup = new THREE.Group(); cup.position.set(W.cupR, 0, 0.32); cup.rotation.x = Math.PI / 2; a.add(cup);
    cup.add(mesh(lathe([[0.001, -W.cupSize], [W.cupSize * 0.7, -W.cupSize * 0.72], [W.cupSize, 0], [W.cupSize - 0.06, 0], [W.cupSize * 0.66, -W.cupSize * 0.62], [0.001, -W.cupSize + 0.06]], 20), PALETTE.white));
  }
  g.userData.ring = ring;
  return g;
}
/** Veleta con flecha y cola (corona lenta); sale el módulo de arriba. */
function makeWxVane({ color, accent, connector = 'duo', plug = 'quad' } = {}) {
  const W = WEATHER_DIM;
  const g = body('wxVane', 0.92, W.vaneL, color, accent, connector, plug, [[0.08, 0.08]]);
  const ring = new THREE.Group();
  ring.add(mesh(ext(ringShape(0.94, 1.1), 0.12, 0.46, 0.03, 40), accent));
  ring.add(mesh(boxZ(-W.vaneR + 0.2, W.vaneR - 0.2, -0.05, 0.05, 0.25, 0.33, 0.03, 0.01), PALETTE.ink));
  const tip = new THREE.Shape(); tip.moveTo(0, -0.32); tip.lineTo(0.55, 0); tip.lineTo(0, 0.32); tip.closePath();
  ring.add(mesh(ext(tip, 0.22, 0.36, 0.02, 4), PALETTE.coral, [W.vaneR - 0.5, 0, 0]));
  // cola: una aleta vertical (en el plano XZ)
  const fin = mesh(boxZ(-W.vaneR, -W.vaneR + 0.6, -0.038, 0.038, 0.05, 0.7, 0.08, 0.01), PALETTE.white); // más fina que la barra
  ring.add(fin);
  g.userData.ring = ring;
  return g;
}

registerMaker('carBase', makeCarBase);
registerMaker('carPole', makeCarPole);
registerMaker('carHorses', makeCarHorses);
registerMaker('carCanopy', makeCarCanopy);
registerMaker('radarBase', makeRadarBase);
registerMaker('radarMast', makeRadarMast);
registerMaker('radarDish', makeRadarDish);
registerMaker('gyroBase', makeGyroBase);
registerMaker('gyroStand', makeGyroStand);
registerMaker('gyroOuter', makeGyroHoop('gyroOuter', GYRO_DIM.outerR, GYRO_DIM.outerTilt));
registerMaker('gyroInner', makeGyroHoop('gyroInner', GYRO_DIM.innerR, -GYRO_DIM.innerTilt));
registerMaker('bellBase', makeBellBase);
registerMaker('bellTower', makeBellTower);
registerMaker('bellYoke', makeBellYoke);
registerMaker('bellRoof', makeBellRoof);
registerMaker('orrBase', makeOrrBase);
registerMaker('orrSun', makeOrrSun);
registerMaker('orrPlanetA', makeOrrPlanet('orrPlanetA', ORRERY_DIM.aR, ORRERY_DIM.aSize, false));
registerMaker('orrPlanetB', makeOrrPlanet('orrPlanetB', ORRERY_DIM.bR, ORRERY_DIM.bSize, true));
registerMaker('wxBase', makeWxBase);
registerMaker('wxPole', makeWxPole);
registerMaker('wxCups', makeWxCups);
registerMaker('wxVane', makeWxVane);

export const MECH3_KINDS = ['carBase', 'carPole', 'carHorses', 'carCanopy', 'radarBase', 'radarMast', 'radarDish', 'gyroBase', 'gyroStand', 'gyroOuter', 'gyroInner', 'bellBase', 'bellTower', 'bellYoke', 'bellRoof', 'orrBase', 'orrSun', 'orrPlanetA', 'orrPlanetB', 'wxBase', 'wxPole', 'wxCups', 'wxVane'];

// ------------------------------------------------------------------ siluetas (L1 / L2)
const M4 = () => new THREE.Matrix4();
const T = (x, y, z) => M4().makeTranslation(x, y, z);
const S = (x, y, z) => M4().makeScale(x, y, z);
const Rz = (a) => M4().makeRotationZ(a);
const Rx = (a) => M4().makeRotationX(a);
const mul = (...ms) => ms.reduce((a, b) => a.multiply(b), M4());
const roundAt = (x, y, z0, z1, r) => mul(T(x, y, z0), S(r, r, z1 - z0));
const boxAt = (x0, x1, y0, y1, z0, z1) => mul(T((x0 + x1) / 2, (y0 + y1) / 2, z0), S(x1 - x0, y1 - y0, z1 - z0));
const HOOP_R = 1.95; // radio del 'hoop' de summary.js

/** Como silParts (mechs.js) para las piezas de este archivo; null si no es una de ellas. */
export function silParts3(rec) {
  const k = rec.spec.kind;
  const fixed = [], spin = [];
  const C = CAROUSEL_DIM, R = RADAR_DIM, G = GYRO_DIM, B = BELLS_DIM, O = ORRERY_DIM, W = WEATHER_DIM;
  const hub = (L, r = 0.95, role = 'main') => fixed.push(['round', roundAt(0, 0, 0, L, r), role]);
  if (k === 'carBase') hub(C.baseL, C.baseR);
  else if (k === 'carPole') hub(C.poleL);
  else if (k === 'carHorses') {
    hub(C.horsesL);
    spin.push(['hoop', mul(S(C.platR / HOOP_R, C.platR / HOOP_R, 0.18)), 'acc']);
    for (let i = 0; i < 4; i++) spin.push(['box', mul(Rz((i / 4) * Math.PI * 2 + Math.PI / 4), boxAt(C.horseR - 0.19, C.horseR + 0.19, -0.46, 0.8, 0.4, 1.45)), i % 2 ? 'white' : 'yellow']);
  } else if (k === 'carCanopy') { hub(C.canopyL, 1.0); spin.push(['hoop', mul(T(0, 0, -0.08), S(C.roofR / HOOP_R, C.roofR / HOOP_R, 0.5)), 'acc']); }
  else if (k === 'radarBase') hub(R.baseL, R.baseR);
  else if (k === 'radarMast') hub(R.mastL, 0.92);
  else if (k === 'radarDish') { hub(R.turretL); spin.push(['round', mul(T(R.dishX + 0.1, 0, 0.42), M4().makeRotationY((90 - R.dishTilt) * D2R), T(0, 0, -0.1), S(R.dishR, R.dishR, 0.32)), 'white']); }
  else if (k === 'gyroBase') hub(G.baseL, G.baseR);
  else if (k === 'gyroStand') hub(G.standL);
  else if (k === 'gyroOuter' || k === 'gyroInner') {
    const r = k === 'gyroOuter' ? G.outerR : G.innerR, t = (k === 'gyroOuter' ? G.outerTilt : -G.innerTilt) * D2R;
    hub(G.hoopL);
    spin.push(['hoop', mul(T(0, 0, G.hoopL / 2), Rx(t), T(0, 0, -0.1), S((r + 0.1) / HOOP_R, (r + 0.1) / HOOP_R, 0.2)), 'acc']);
  } else if (k === 'bellBase') hub(B.baseL, B.baseR);
  else if (k === 'bellTower') hub(B.towerL, 1.05);
  else if (k === 'bellYoke') {
    hub(B.yokeL);
    fixed.push(['box', boxAt(-B.bellX - 0.22, B.bellX + 0.22, -0.16, 0.16, B.pivot, B.pivot + 0.17), 'acc']);
    for (const s of [1, -1]) fixed.push(['round', roundAt(s * B.bellX, 0, B.pivot - B.bellH, B.pivot - 0.05, B.bellR), 'yellow']);
  } else if (k === 'bellRoof') { hub(B.roofL, 1.0); fixed.push(['round', roundAt(0, 0, 0.05, 0.4, B.roofR - 0.1), 'acc']); }
  else if (k === 'orrBase') hub(O.baseL, O.baseR);
  else if (k === 'orrSun') { hub(O.sunL); fixed.push(['round', roundAt(0, 0, 0.16, 0.84, O.sunR), 'yellow']); }
  else if (k === 'orrPlanetA' || k === 'orrPlanetB') {
    const r = k === 'orrPlanetA' ? O.aR : O.bR, s = k === 'orrPlanetA' ? O.aSize : O.bSize;
    hub(O.armL);
    spin.push(['box', boxAt(1.05, r, -0.07, 0.07, 0.22, 0.32), 'ink']);
    const z = planetZ(s, k === 'orrPlanetB');
    spin.push(['round', roundAt(r, 0, z - s * 0.8, z + s * 0.8, s), 'acc']);
  } else if (k === 'wxBase') { hub(W.baseL, W.baseR); fixed.push(['box', boxAt(-0.45, 0.45, -1.4, -0.7, W.baseL, W.baseL + 0.56), 'white']); }
  else if (k === 'wxPole') hub(W.poleL, 0.9);
  else if (k === 'wxCups') { hub(W.cupsL, 0.92); for (let i = 0; i < 3; i++) spin.push(['round', mul(Rz((i / 3) * Math.PI * 2), roundAt(W.cupR, 0, 0.0, 0.64, W.cupSize)), 'white']); }
  else if (k === 'wxVane') { hub(W.vaneL, 0.92); spin.push(['box', boxAt(-W.vaneR, W.vaneR, -0.08, 0.08, 0.2, 0.4), 'acc']); spin.push(['box', boxAt(-W.vaneR, -W.vaneR + 0.55, -0.04, 0.04, 0.1, 0.62), 'white']); }
  else return null;
  return { fixed, spin };
}
export { body, lathe, roofGeo, torus };
