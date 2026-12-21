// INGENIERÍA AVANZADA 5 — ROBOT HUMANOIDE (cierre de la campaña)
//
// Un humanoide amigable de ~1,5 m armado por etapas, de adentro hacia afuera:
//
//   1. ESTRUCTURA CENTRAL: pelvis (raíz), soportes de cadera, rotor de cintura, columna, marco del
//      torso, soportes de hombro, módulo de control, batería de cadera y actuador lumbar.
//   2. CADERA Y PIERNAS: motor y rotor de cadera; cada pierna es un subconjunto (muslo con motor,
//      rotor de rodilla, tibia con pistón, rotor de tobillo, pie, puntera y talón).
//   3. TORSO Y SISTEMAS INTERNOS: subconjunto interno (soporte, carcasa del núcleo, placa, batería,
//      regulador, IMU), ventilador y disipador.
//   4. BRAZOS: rotor de hombro; cada brazo es un subconjunto (brazo, motor, codo, antebrazo, motor y
//      rotor de muñeca).
//   5. MANOS: subconjunto por mano (palma, cuatro dedos de dos falanges y pulgar).
//   6. CABEZA: soporte y rotor del cuello; la cabeza es un subconjunto (cráneo, placa, LEDs de ojos,
//      frente, visor, carcasas, orejas y sensor).
//   7. PANELES Y ACABADO: pecho, espalda, abdomen, cadera, muslos, rodilleras, tibias, brazos,
//      antebrazos y hombros.
//   8. ACTIVACIÓN: el núcleo de energía (último encastre de la campaña).
//
// Jerarquía real: cada articulación es una pieza "rotor" y todo lo que cuelga de ella se mueve con
// ella. Piernas con IK propia (pie plano, sin deslizar), cuerpo trasladado con shiftWork. Cara
// dibujada en un lienzo sobre el visor (expresiones paramétricas). Explorar: animaciones, caras y
// vistas en el panel "Mover" (def.controls).
//
// Marco de diseño (pose de armado = reposo, de pie): mira a +z, su izquierda es +x, pies en y = 0.

import * as THREE from 'three';
import {
  elecRoot, part, box3, cyl, X, Y, Z, NX, NY, NZ, discSlab, poseParts, rotAbout, smooth, glowSprite, shiftWork, mat,
} from './mechanics/mkit.js';
import { floorProp } from './carpentry/wood.js';
import { outfit } from './carpentry/tools.js';
import './appliances/tools.js';
import './mechanics/tools.js';

// ----------------------------------------------------------------- paleta y medidas
const WH = 0xf1f3f7, WH2 = 0xdfe4ec, GR = 0x3b404a, GR2 = 0x2a2e36, OR = 0xff7a1f, ORD = 0xe0601a;
const CY = 0x3fe8ff, BLK = 0x0e1015, ST = 0xb7c0cd, STD = 0x7f8898, CORE_OFF = 0x1d3446;
const D2R = Math.PI / 180;
const CX = 0.95; // cadera (x)
const HY = 4.72, KY = 2.55, AY = 0.6; // cadera, rodilla y tobillo (y)
const LT = HY - KY, LS = KY - AY;
const WP = [0, 6.1, 0]; // cintura
const NP = [0, 9.75, -0.2]; // cuello
const HC = [0, 11.3, 0]; // centro de la cabeza
const HR = [1.25, 1.1, 1.1]; // radios de la carcasa de la cabeza
const CXA = 2.0, AZ = -0.2, SPY = 8.83, EPY = 6.25, WRY = 4.3; // hombro, codo y muñeca
const CORE = [0, 8.15]; // núcleo (x, y)
const CHEST_C = [0, 8.25, -0.2], CHEST_R = [1.42, 1.15, 1.15];
const FZ = [-0.255, -0.085, 0.085, 0.255]; // dedos (z relativo a AZ)
const KNY = 3.1, MDY = 2.62; // nudillo y articulación media (y)
const xs = (s, a, b) => (s > 0 ? [a, b] : [-b, -a]);
const side = (s) => (s > 0 ? 'izquierda' : 'derecha');
const sideM = (s) => (s > 0 ? 'izquierdo' : 'derecho');

// ----------------------------------------------------------------- geometría propia
/**
 * Casco de elipsoide (solido cerrado): parche lat×lon de espesor th. Dirección
 * d = (cos lat · sin lon, sin lat, cos lat · cos lon): lon 0 = frente (+z), lon 90 = +x.
 */
function ellGeo(c, R, lat0, lat1, lon0, lon1, th, step = 5) {
  const nA = Math.max(2, Math.ceil((lat1 - lat0) / step)), nO = Math.max(2, Math.ceil((lon1 - lon0) / step));
  const P = (i, j, k) => {
    const la = (lat0 + ((lat1 - lat0) * i) / nA) * D2R, lo = (lon0 + ((lon1 - lon0) * j) / nO) * D2R;
    const r = [R[0] - k, R[1] - k, R[2] - k];
    return [c[0] + r[0] * Math.cos(la) * Math.sin(lo), c[1] + r[1] * Math.sin(la), c[2] + r[2] * Math.cos(la) * Math.cos(lo)];
  };
  const O = [], I = [];
  for (let i = 0; i <= nA; i++) { O.push([]); I.push([]); for (let j = 0; j <= nO; j++) { O[i].push(P(i, j, 0)); I[i].push(P(i, j, th)); } }
  const pos = [];
  const tri = (a, b, c2) => pos.push(...a, ...b, ...c2);
  const quad = (a, b, c2, d) => { tri(a, b, c2); tri(a, c2, d); };
  for (let i = 0; i < nA; i++) for (let j = 0; j < nO; j++) {
    quad(O[i][j], O[i][j + 1], O[i + 1][j + 1], O[i + 1][j]);
    quad(I[i][j], I[i + 1][j], I[i + 1][j + 1], I[i][j + 1]);
  }
  for (let j = 0; j < nO; j++) {
    quad(O[0][j], I[0][j], I[0][j + 1], O[0][j + 1]);
    quad(O[nA][j], O[nA][j + 1], I[nA][j + 1], I[nA][j]);
  }
  for (let i = 0; i < nA; i++) {
    quad(O[i][0], O[i + 1][0], I[i + 1][0], I[i][0]);
    quad(O[i][nO], I[i][nO], I[i + 1][nO], O[i + 1][nO]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const shell = (b, c, R, la, lo, th, color, step) => b.add(ellGeo(c, R, la[0], la[1], lo[0], lo[1], th, step), color);
/** Banda de arco (placa curva) en el plano xz: centro (cx, cz), radios r0..r1, ángulos a0..a1 (90 = +z). */
function arcBand(cx, cz, r0, r1, a0, a1, n = 18) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; pts.push([cx + Math.cos(a) * r1, -(cz + Math.sin(a) * r1)]); }
  for (let i = n; i >= 0; i--) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; pts.push([cx + Math.cos(a) * r0, -(cz + Math.sin(a) * r0)]); }
  return pts;
}
/** Esfera (articulación) de radio r en c. */
const ball = (b, c, r, color, seg = 24) => b.lathe('y', [...Array(9)].map((_, i) => { const a = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.max(0.0001, Math.cos(a) * r), c[1] + Math.sin(a) * r]; }), color, { seg, center: [c[0], 0, c[2]] });
/** Anillo luminoso fino (cian) alrededor de un eje. */
const ledRing = (b, axis, c, r, w0, w1) => b.tube(axis, r, r + 0.03, w0, w1, CY, { center: c, seg: 32, c: 0.005 });
/** Rotor de articulación sobre el eje x (carcasa naranja con tapas grises). */
function jointX(b, c, r, half) {
  const cc = [0, c[1], c[2]];
  cyl(b, 'x', r, c[0] - half, c[0] + half, OR, cc, 28);
  for (const sg of [-1, 1]) cyl(b, 'x', r * 0.62, sg > 0 ? c[0] + half : c[0] - half - 0.04, sg > 0 ? c[0] + half + 0.04 : c[0] - half, GR, cc, 20);
}

// ----------------------------------------------------------------- 1. ESTRUCTURA CENTRAL
const pelvis = () => elecRoot((b) => {
  box3(b, [-0.7, 0.7], [4.95, 5.5], [-0.5, 0.5], GR, {
    r: 0.14,
    sockets: [
      { id: 'hipL', face: '+x', at: [0.7, 5.22, 0], pattern: 'key2', s: 0.2 },
      { id: 'hipR', face: '-x', at: [-0.7, 5.22, 0], pattern: 'key2', s: 0.2 },
    ],
  });
  box3(b, [-0.48, 0.48], [5.5, 5.96], [-0.4, 0.4], GR2, { r: 0.12, sockets: [{ id: 'waist', face: '+y', at: [0, 5.96, 0], pattern: 'quad', s: 0.2 }] });
  box3(b, [-0.32, 0.32], [5.04, 5.4], [0.5, 0.96], GR2, {
    r: 0.06,
    sockets: [
      { id: 'ctl', face: '+z', at: [-0.16, 5.22, 0.96], pattern: 'mono', s: 0.05 },
      { id: 'cov', face: '+z', at: [0.16, 5.22, 0.96], pattern: 'mono', s: 0.05 },
    ],
  });
  box3(b, [-0.32, 0.32], [5.04, 5.4], [-0.96, -0.5], GR2, { r: 0.06, sockets: [{ id: 'bat', face: '-z', at: [0, 5.22, -0.96], pattern: 'duo', s: 0.08 }] });
  // cinturón naranja y franja cian
  b.box([0, 4.98, 0], [1.3, 0.05, 0.94], OR, 0.02);
  b.box([0, 5.47, 0.51], [0.9, 0.04, 0.01], CY, 0.0);
}, { name: 'Pelvis', sym: 0 });

const hipMount = (s) => part([s * 0.7, 5.22, 0], s > 0 ? X : NX, 'key2', 0.2, GR, (b) => {
  const cx = s * CX;
  box3(b, xs(s, 0.72, 1.2), [4.95, 5.5], [-0.4, 0.4], GR, { r: 0.1, sockets: [{ id: 'rot', face: '-y', at: [cx, 4.95, 0], pattern: 'key2', s: 0.2 }] });
  box3(b, [cx - 0.18, cx + 0.18], [5.0, 5.45], [-0.88, -0.42], GR2, { r: 0.05, sockets: [{ id: 'mot', face: '-z', at: [cx, 5.22, -0.88], pattern: 'duo', s: 0.08 }] });
  b.box([s * 1.21, 5.22, 0], [0.02, 0.3, 0.5], OR, 0.01);
}, `Soporte de cadera ${side(s)}`, { sym: 0 });

const waistRot = part([0, 5.96, 0], Y, 'quad', 0.2, OR, (b) => {
  b.lathe('y', [[0, 5.98], [0.42, 5.98], [0.46, 6.02], [0.46, 6.16], [0.42, 6.2], [0, 6.2]], OR, { seg: 40 });
  ledRing(b, 'y', [0, 0, 0], 0.45, 6.07, 6.11);
  box3(b, [-0.3, 0.3], [6.22, 6.66], [-0.3, 0.3], GR, { r: 0.08, sockets: [{ id: 'spine', face: '+y', at: [0, 6.66, 0], pattern: 'key2', s: 0.2 }] });
}, 'Rotor de cintura', { sym: 90 });

const spine = part([0, 6.66, 0], Y, 'key2', 0.2, ST, (b) => {
  for (let k = 0; k < 3; k++) {
    const y = 6.68 + k * 0.11;
    b.lathe('y', [[0, y], [0.2, y], [0.22, y + 0.03], [0.22, y + 0.06], [0.2, y + 0.09], [0, y + 0.09]], k % 2 ? STD : ST, { seg: 24 });
  }
  box3(b, [-0.2, 0.2], [6.72, 6.98], [-0.5, 0.5], ST, {
    r: 0.05,
    sockets: [
      { id: 'abd', face: '+z', at: [0, 6.85, 0.5], pattern: 'mono', s: 0.06 },
      { id: 'lumb', face: '-z', at: [0, 6.85, -0.5], pattern: 'duo', s: 0.07 },
    ],
  });
  box3(b, [-0.3, 0.3], [7.0, 7.46], [-0.28, 0.28], ST, { r: 0.07, sockets: [{ id: 'frame', face: '+y', at: [0, 7.46, 0], pattern: 'key2', s: 0.22 }] });
}, 'Columna', { sym: 180 });

const frame = part([0, 7.46, 0], Y, 'key2', 0.22, GR, (b) => {
  box3(b, [-0.9, 0.9], [7.48, 7.74], [-0.6, 0.12], GR, { r: 0.1, axis: 'y' });
  box3(b, [-0.55, 0.55], [7.74, 8.58], [-0.8, -0.26], GR2, {
    r: 0.08,
    sockets: [
      { id: 'int', face: '+z', at: [0, 8.15, -0.26], pattern: 'key2', s: 0.2 },
      { id: 'fan', face: '-z', at: [0, 8.3, -0.8], pattern: 'tri', s: 0.1 },
      { id: 'heat', face: '-z', at: [0, 7.93, -0.8], pattern: 'mono', s: 0.06 },
    ],
  });
  box3(b, [0.95, 1.15], [7.74, 8.58], [-0.6, 0.1], GR, { r: 0.05, sockets: [{ id: 'chest', face: '+z', at: [1.05, 8.1, 0.1], pattern: 'mono', s: 0.05 }] });
  box3(b, [-1.15, -0.95], [7.74, 8.58], [-0.6, 0.1], GR, { r: 0.05, sockets: [{ id: 'back', face: '-z', at: [-1.05, 8.1, -0.6], pattern: 'mono', s: 0.05 }] });
  box3(b, [0.4, 1.25], [8.6, 9.06], [-0.45, 0.05], GR, { r: 0.1, sockets: [{ id: 'shL', face: '+x', at: [1.25, SPY, -0.2], pattern: 'key2', s: 0.18 }] });
  box3(b, [-1.25, -0.4], [8.6, 9.06], [-0.45, 0.05], GR, { r: 0.1, sockets: [{ id: 'shR', face: '-x', at: [-1.25, SPY, -0.2], pattern: 'key2', s: 0.18 }] });
  box3(b, [-0.38, 0.38], [8.62, 9.06], [-0.45, 0.05], GR2, { r: 0.08, sockets: [{ id: 'neck', face: '+y', at: [0, 9.06, -0.2], pattern: 'quad', s: 0.16 }] });
  // costillas laterales finas
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) b.box([sx * 0.75, 7.9 + k * 0.22, -0.55], [0.4, 0.06, 0.1], STD, 0.02);
}, 'Marco del torso', { sym: 0 });

const shoulderSup = (s) => part([s * 1.25, SPY, -0.2], s > 0 ? X : NX, 'key2', 0.18, GR, (b) => {
  box3(b, xs(s, 1.27, 1.73), [8.6, 9.06], [-0.45, 0.05], GR, { r: 0.1, sockets: [{ id: 'rot', face: s > 0 ? '+x' : '-x', at: [s * 1.73, SPY, AZ], pattern: 'key2', s: 0.18 }] });
  b.box([s * 1.5, 9.065, -0.2], [0.3, 0.01, 0.3], OR, 0.0);
}, `Soporte de hombro ${sideM(s)}`, { sym: 0 });

const ctlModule = part([-0.16, 5.22, 0.96], Z, 'mono', 0.05, GR2, (b) => {
  box3(b, [-0.3, -0.04], [5.1, 5.34], [0.98, 1.06], 0x1e6b3a, { r: 0.02, axis: 'z' });
  for (let k = 0; k < 3; k++) b.box([-0.24 + k * 0.08, 5.22, 1.07], [0.04, 0.12, 0.02], GR2, 0.005);
  b.box([-0.08, 5.3, 1.065], [0.03, 0.03, 0.01], CY, 0.0);
}, 'Módulo de control', { sym: 0 });

const hipBattery = part([0, 5.22, -0.96], NZ, 'duo', 0.08, GR, (b) => {
  box3(b, [-0.36, 0.36], [5.06, 5.38], [-1.3, -0.98], GR, { r: 0.06, axis: 'z' });
  for (let k = 0; k < 4; k++) b.box([-0.21 + k * 0.14, 5.22, -1.305], [0.08, 0.18, 0.01], k < 3 ? CY : GR2, 0.0);
  b.box([0, 5.36, -1.14], [0.6, 0.04, 0.2], OR, 0.01);
}, 'Batería de cadera', { sym: 180 });

const lumbar = part([0, 6.85, -0.5], NZ, 'duo', 0.07, GR, (b) => {
  box3(b, [-0.18, 0.18], [6.72, 6.98], [-0.8, -0.52], GR, { r: 0.04, axis: 'z' });
  cyl(b, 'y', 0.06, 6.4, 7.35, ST, [0, 0, -0.66], 12);
  cyl(b, 'y', 0.09, 6.98, 7.25, OR, [0, 0, -0.66], 16);
}, 'Actuador lumbar', { sym: 0 });

// ----------------------------------------------------------------- 2. CADERA Y PIERNAS
const hipMotor = (s) => part([s * CX, 5.22, -0.88], NZ, 'duo', 0.08, GR, (b) => {
  const c = [s * CX, 5.22, 0];
  cyl(b, 'z', 0.2, -1.24, -0.9, GR, c, 28);
  for (let k = 0; k < 3; k++) b.tube('z', 0.2, 0.22, -1.18 + k * 0.09, -1.14 + k * 0.09, GR2, { center: c, seg: 28 });
  cyl(b, 'z', 0.12, -1.3, -1.24, OR, c, 20);
}, `Motor de cadera ${side(s)}`, { sym: 0 });

const hipRot = (s) => part([s * CX, 4.95, 0], NY, 'key2', 0.2, OR, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.14, cx + 0.14], [4.86, 4.93], [-0.14, 0.14], GR, { r: 0.03, axis: 'y' });
  jointX(b, [cx, HY, 0], 0.22, 0.26);
  box3(b, [cx - 0.1, cx + 0.1], [4.46, 4.56], [-0.1, 0.1], GR, { r: 0.02, axis: 'y' });
  box3(b, [cx - 0.28, cx + 0.28], [4.04, 4.48], [-0.3, 0.3], GR, { r: 0.08, sockets: [{ id: 'leg', face: '-y', at: [cx, 4.04, 0], pattern: 'key2', s: 0.2 }] });
}, `Rotor de cadera ${side(s)}`, { sym: 0 });

// subconjunto: pierna (raíz = muslo)
const thighRoot = (s) => () => {
  const cx = s * CX;
  return elecRoot((b) => {
    box3(b, [cx - 0.3, cx + 0.3], [3.24, 4.02], [-0.34, 0.34], WH2, {
      r: 0.12,
      sockets: [
        { id: 'panel', face: '+z', at: [cx, 3.8, 0.34], pattern: 'mono', s: 0.05 },
        { id: 'mot', face: '-z', at: [cx, 3.42, -0.34], pattern: 'duo', s: 0.07 },
      ],
    });
    box3(b, [cx - 0.26, cx + 0.26], [2.78, 3.22], [-0.3, 0.3], GR, { r: 0.08, sockets: [{ id: 'knee', face: '-y', at: [cx, 2.78, 0], pattern: 'key2', s: 0.18 }] });
    b.box([cx + s * 0.305, 3.62, 0], [0.01, 0.6, 0.3], GR, 0.0);
  }, { name: `Muslo ${sideM(s)}`, sym: 0 }, [{ id: 'mount', at: [cx, 4.04, 0], n: [0, -1, 0], ref: X, pattern: 'key2', s: 0.2, color: GR }]);
};
const thighMotor = (s) => part([s * CX, 3.42, -0.34], NZ, 'duo', 0.07, GR, (b) => {
  const c = [s * CX, 3.42, 0];
  cyl(b, 'z', 0.16, -0.66, -0.36, GR, c, 24);
  b.tube('z', 0.16, 0.18, -0.56, -0.5, OR, { center: c, seg: 24 });
  cyl(b, 'z', 0.08, -0.72, -0.66, STD, c, 14);
}, 'Motor del muslo', { sym: 0 });
const kneeRot = (s) => part([s * CX, 2.78, 0], NY, 'key2', 0.18, OR, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.12, cx + 0.12], [2.7, 2.76], [-0.12, 0.12], GR, { r: 0.03, axis: 'y' });
  jointX(b, [cx, KY, 0], 0.2, 0.24);
  box3(b, [cx - 0.08, cx + 0.08], [2.3, 2.38], [-0.08, 0.08], GR, { r: 0.02, axis: 'y' });
  box3(b, [cx - 0.22, cx + 0.22], [1.86, 2.3], [-0.26, 0.26], GR, { r: 0.07, sockets: [{ id: 'shin', face: '-y', at: [cx, 1.86, 0], pattern: 'key2', s: 0.18 }] });
}, 'Rotor de rodilla', { sym: 0 });
const shin = (s) => part([s * CX, 1.86, 0], NY, 'key2', 0.18, WH2, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.27, cx + 0.27], [1.24, 1.84], [-0.32, 0.32], WH2, {
    r: 0.1,
    sockets: [
      { id: 'cap', face: '+z', at: [cx, 1.72, 0.32], pattern: 'mono', s: 0.05 },
      { id: 'panel', face: '+z', at: [cx, 1.36, 0.32], pattern: 'mono', s: 0.05 },
      { id: 'pist', face: '-z', at: [cx, 1.54, -0.32], pattern: 'duo', s: 0.06 },
    ],
  });
  box3(b, [cx - 0.22, cx + 0.22], [0.8, 1.24], [-0.25, 0.25], GR, { r: 0.07, sockets: [{ id: 'ankle', face: '-y', at: [cx, 0.8, 0], pattern: 'key2', s: 0.16 }] });
}, 'Tibia', { sym: 0 });
const shinPiston = (s) => part([s * CX, 1.54, -0.32], NZ, 'duo', 0.06, ST, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.1, cx + 0.1], [1.46, 1.62], [-0.5, -0.34], GR, { r: 0.03, axis: 'z' });
  cyl(b, 'y', 0.075, 1.0, 1.62, GR, [cx, 0, -0.44], 14);
  cyl(b, 'y', 0.045, 1.62, 2.2, ST, [cx, 0, -0.44], 12);
  cyl(b, 'y', 0.08, 1.5, 1.56, OR, [cx, 0, -0.44], 14);
}, 'Pistón de la tibia', { sym: 0 });
const ankleRot = (s) => part([s * CX, 0.8, 0], NY, 'key2', 0.16, OR, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.12, cx + 0.12], [0.74, 0.78], [-0.12, 0.12], GR, { r: 0.02, axis: 'y' });
  jointX(b, [cx, AY, 0], 0.16, 0.2);
  box3(b, [cx - 0.18, cx + 0.18], [0.4, 0.66], [0.14, 0.62], GR, { r: 0.05, sockets: [{ id: 'foot', face: '+z', at: [cx, 0.53, 0.62], pattern: 'duo', s: 0.07 }] });
}, 'Rotor de tobillo', { sym: 0 });
const foot = (s) => part([s * CX, 0.53, 0.62], Z, 'duo', 0.07, WH, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.42, cx + 0.42], [0.0, 0.36], [-0.62, 1.05], WH, {
    r: 0.18,
    sockets: [
      { id: 'toe', face: '+z', at: [cx, 0.18, 1.05], pattern: 'mono', s: 0.06 },
      { id: 'heel', face: '-z', at: [cx, 0.18, -0.62], pattern: 'mono', s: 0.06 },
    ],
  });
  box3(b, [cx - 0.3, cx + 0.3], [0.36, 0.64], [0.64, 0.98], WH2, { r: 0.08, axis: 'z' });
  b.box([cx, 0.02, 0.2], [0.86, 0.04, 1.6], GR2, 0.02);
  b.box([cx + s * 0.425, 0.2, 0.2], [0.01, 0.06, 1.2], OR, 0.0);
}, 'Pie', { sym: 0 });
const toeCap = (s) => part([s * CX, 0.18, 1.05], Z, 'mono', 0.06, OR, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.4, cx + 0.4], [0.02, 0.34], [1.07, 1.3], OR, { r: 0.14, axis: 'z' });
  b.box([cx, 0.03, 1.18], [0.78, 0.05, 0.2], GR2, 0.02);
}, 'Puntera', { sym: 0 });
const heel = (s) => part([s * CX, 0.18, -0.62], NZ, 'mono', 0.06, GR, (b) => {
  const cx = s * CX;
  box3(b, [cx - 0.36, cx + 0.36], [0.02, 0.32], [-0.82, -0.64], GR, { r: 0.12, axis: 'z' });
}, 'Talón', { sym: 0 });
const LEG_SUB = (s) => ({
  id: s > 0 ? 'LL' : 'LR', name: `Pierna ${side(s)}`, root: thighRoot(s), mount: { part: 'root', plug: 'mount' },
  show: { dir: [s * 0.8, 0.3, 1] }, showDur: 1.8, zoom: 1.5,
  steps: [
    { id: 'mot', name: 'Motor del muslo', make: thighMotor(s), host: { part: 'root', socket: 'mot' } },
    { id: 'knee', name: 'Rotor de rodilla', make: kneeRot(s), host: { part: 'root', socket: 'knee' }, zoomMax: 0.13 },
    { id: 'shin', name: 'Tibia', make: shin(s), host: { part: 'knee', socket: 'shin' } },
    { id: 'pist', name: 'Pistón de la tibia', make: shinPiston(s), host: { part: 'shin', socket: 'pist' } },
    { id: 'ankle', name: 'Rotor de tobillo', make: ankleRot(s), host: { part: 'shin', socket: 'ankle' }, zoomMax: 0.13 },
    { id: 'foot', name: 'Pie', make: foot(s), host: { part: 'ankle', socket: 'foot' } },
    { id: 'toe', name: 'Puntera', make: toeCap(s), host: { part: 'foot', socket: 'toe' } },
    { id: 'heel', name: 'Talón', make: heel(s), host: { part: 'foot', socket: 'heel' } },
  ],
});

// ----------------------------------------------------------------- 3. TORSO Y SISTEMAS INTERNOS
const intRoot = () => elecRoot((b) => {
  box3(b, [-0.85, 0.85], [7.78, 8.55], [-0.24, 0.21], GR2, {
    r: 0.06,
    sockets: [
      { id: 'house', face: '+z', at: [CORE[0], CORE[1], 0.21], pattern: 'key2', s: 0.2 },
      { id: 'board', face: '+z', at: [-0.67, 8.33, 0.21], pattern: 'mono', s: 0.05 },
      { id: 'imu', face: '+z', at: [-0.67, 7.96, 0.21], pattern: 'mono', s: 0.05 },
      { id: 'bat', face: '+z', at: [0.67, 7.98, 0.21], pattern: 'duo', s: 0.06 },
      { id: 'reg', face: '+z', at: [0.67, 8.36, 0.21], pattern: 'mono', s: 0.05 },
    ],
  });
  for (const sx of [-1, 1]) b.box([sx * 0.42, 8.5, 0.22], [0.06, 0.06, 0.02], OR, 0.0);
}, { name: 'Soporte interno', sym: 0 }, [{ id: 'mount', at: [0, 8.15, -0.26], n: [0, 0, 1], ref: X, pattern: 'key2', s: 0.2, color: GR2 }]);
const coreHouse = part([CORE[0], CORE[1], 0.21], Z, 'key2', 0.2, GR, (b) => {
  const c = [CORE[0], CORE[1], 0];
  discSlab(b, 'z', c, 0.42, 0.23, 0.69, GR, [{ id: 'core', at: [CORE[0], CORE[1], 0.69], pattern: 'key2', s: 0.2 }], { n: 40 });
  b.tube('z', 0.42, 0.47, 0.42, 0.6, STD, { center: c, seg: 40 });
  for (let k = 0; k < 4; k++) {
    const a = (45 + k * 90) * D2R;
    const p = [Math.cos(a) * 0.5, CORE[1] + Math.sin(a) * 0.5, 0.42];
    b.box(p, [0.1, 0.1, 0.3], GR2, 0.02);
    b.box([p[0], p[1], 0.58], [0.06, 0.06, 0.04], OR, 0.01);
  }
}, 'Carcasa del núcleo', { sym: 90 });
const ctrlBoard = part([-0.67, 8.33, 0.21], Z, 'mono', 0.05, 0x1e6b3a, (b) => {
  box3(b, [-0.84, -0.52], [8.18, 8.5], [0.23, 0.27], 0x1e6b3a, { r: 0.02, axis: 'z' });
  b.box([-0.69, 8.36, 0.3], [0.14, 0.14, 0.06], GR2, 0.01);
  for (let k = 0; k < 3; k++) b.box([-0.8 + k * 0.05, 8.22, 0.28], [0.03, 0.06, 0.03], ST, 0.0);
}, 'Placa de control', { sym: 0 });
const imu = part([-0.67, 7.96, 0.21], Z, 'mono', 0.05, GR2, (b) => {
  box3(b, [-0.8, -0.54], [7.84, 8.08], [0.23, 0.36], GR2, { r: 0.03, axis: 'z' });
  b.box([-0.67, 7.96, 0.37], [0.1, 0.1, 0.02], CY, 0.0);
}, 'Sensor de equilibrio (IMU)', { sym: 0 });
const torsoBat = part([0.67, 7.98, 0.21], Z, 'duo', 0.06, GR, (b) => {
  box3(b, [0.53, 0.84], [7.82, 8.14], [0.23, 0.44], GR, { r: 0.04, axis: 'z' });
  b.box([0.68, 7.98, 0.45], [0.24, 0.06, 0.02], CY, 0.0);
}, 'Batería principal', { sym: 180 });
const regulator = part([0.67, 8.36, 0.21], Z, 'mono', 0.05, ST, (b) => {
  box3(b, [0.53, 0.83], [8.24, 8.48], [0.23, 0.33], STD, { r: 0.02, axis: 'z' });
  for (let k = 0; k < 4; k++) b.box([0.57 + k * 0.07, 8.36, 0.37], [0.03, 0.2, 0.08], ST, 0.005);
}, 'Regulador de energía', { sym: 0 });
const INT_SUB = {
  id: 'I', name: 'Sistemas internos', root: intRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.3, 0.3, 1] }, showDur: 1.8, zoom: 1.4,
  steps: [
    { id: 'house', name: 'Carcasa del núcleo', make: coreHouse, host: { part: 'root', socket: 'house' } },
    { id: 'board', name: 'Placa de control', make: ctrlBoard, host: { part: 'root', socket: 'board' } },
    { id: 'imu', name: 'Sensor de equilibrio (IMU)', make: imu, host: { part: 'root', socket: 'imu' } },
    { id: 'bat', name: 'Batería principal', make: torsoBat, host: { part: 'root', socket: 'bat' } },
    { id: 'reg', name: 'Regulador de energía', make: regulator, host: { part: 'root', socket: 'reg' } },
  ],
};
const fan = part([0, 8.3, -0.8], NZ, 'tri', 0.1, GR, (b) => {
  const c = [0, 8.3, 0];
  b.ringPrism('z', [[-0.3, 8.0], [0.3, 8.0], [0.3, 8.58], [-0.3, 8.58]], [...Array(24)].map((_, i) => { const a = (i / 24) * Math.PI * 2; return [Math.cos(a) * 0.24, 8.3 + Math.sin(a) * 0.24]; }), -1.0, -0.82, GR2, 0.02);
  cyl(b, 'z', 0.08, -0.96, -0.82, ST, c, 16);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.box([Math.cos(a) * 0.15, 8.3 + Math.sin(a) * 0.15, -0.9], [0.16, 0.05, 0.03], STD, 0.005, [0, 0, a]); }
}, 'Ventilador', { sym: 0 });
const heatsink = part([0, 7.93, -0.8], NZ, 'mono', 0.06, ST, (b) => {
  box3(b, [-0.4, 0.4], [7.8, 8.0], [-0.88, -0.82], STD, { r: 0.02, axis: 'z' });
  for (let k = 0; k < 9; k++) b.box([-0.36 + k * 0.09, 7.9, -0.96], [0.03, 0.18, 0.16], ST, 0.0);
}, 'Disipador', { sym: 0 });

// ----------------------------------------------------------------- 4. BRAZOS
const shoulderRot = (s) => part([s * 1.73, SPY, AZ], s > 0 ? X : NX, 'key2', 0.18, OR, (b) => {
  const cxa = s * CXA;
  cyl(b, 'x', 0.26, ...xs(s, 1.75, 1.82), GR, [0, SPY, AZ], 28);
  ball(b, [cxa, SPY, AZ], 0.24, OR);
  ledRing(b, 'x', [0, SPY, AZ], 0.2, ...xs(s, 2.18, 2.2));
  box3(b, [cxa - 0.22, cxa + 0.22], [8.1, 8.54], [AZ - 0.24, AZ + 0.24], GR, { r: 0.07, sockets: [{ id: 'arm', face: '-y', at: [cxa, 8.1, AZ], pattern: 'key2', s: 0.18 }] });
  box3(b, [cxa - 0.2, cxa + 0.2], [9.08, 9.52], [AZ - 0.22, AZ + 0.22], GR, { r: 0.07, sockets: [{ id: 'cap', face: '+y', at: [cxa, 9.52, AZ], pattern: 'mono', s: 0.06 }] });
}, `Rotor de hombro ${sideM(s)}`, { sym: 0 });

const upperRoot = (s) => () => {
  const cxa = s * CXA;
  return elecRoot((b) => {
    box3(b, [cxa - 0.24, cxa + 0.24], [7.62, 8.08], [AZ - 0.26, AZ + 0.26], GR, { r: 0.08, axis: 'y' });
    box3(b, [cxa - 0.22, cxa + 0.22], [6.96, 7.62], [AZ - 0.3, AZ + 0.3], WH2, {
      r: 0.1,
      sockets: [
        { id: 'guard', face: '+z', at: [cxa, 7.4, AZ + 0.3], pattern: 'mono', s: 0.05 },
        { id: 'mot', face: '-z', at: [cxa, 7.15, AZ - 0.3], pattern: 'duo', s: 0.06 },
      ],
    });
    box3(b, [cxa - 0.2, cxa + 0.2], [6.5, 6.94], [AZ - 0.24, AZ + 0.24], GR, { r: 0.07, sockets: [{ id: 'elbow', face: '-y', at: [cxa, 6.5, AZ], pattern: 'key2', s: 0.16 }] });
  }, { name: `Brazo ${sideM(s)}`, sym: 0 }, [{ id: 'mount', at: [cxa, 8.1, AZ], n: [0, -1, 0], ref: X, pattern: 'key2', s: 0.18, color: GR }]);
};
const armMotor = (s) => part([s * CXA, 7.15, AZ - 0.3], NZ, 'duo', 0.06, GR, (b) => {
  const c = [s * CXA, 7.15, 0];
  cyl(b, 'z', 0.14, AZ - 0.6, AZ - 0.32, GR, c, 22);
  b.tube('z', 0.14, 0.16, AZ - 0.5, AZ - 0.45, OR, { center: c, seg: 22 });
}, 'Motor del hombro', { sym: 0 });
const elbowRot = (s) => part([s * CXA, 6.5, AZ], NY, 'key2', 0.16, OR, (b) => {
  const cxa = s * CXA;
  box3(b, [cxa - 0.1, cxa + 0.1], [6.42, 6.48], [AZ - 0.1, AZ + 0.1], GR, { r: 0.02, axis: 'y' });
  jointX(b, [cxa, EPY, AZ], 0.18, 0.22);
  box3(b, [cxa - 0.08, cxa + 0.08], [6.04, 6.1], [AZ - 0.08, AZ + 0.08], GR, { r: 0.02, axis: 'y' });
  box3(b, [cxa - 0.2, cxa + 0.2], [5.6, 6.04], [AZ - 0.24, AZ + 0.24], GR, { r: 0.07, sockets: [{ id: 'fore', face: '-y', at: [cxa, 5.6, AZ], pattern: 'key2', s: 0.16 }] });
}, 'Rotor del codo', { sym: 0 });
const forearm = (s) => part([s * CXA, 5.6, AZ], NY, 'key2', 0.16, WH2, (b) => {
  const cxa = s * CXA;
  box3(b, [cxa - 0.2, cxa + 0.2], [4.98, 5.58], [AZ - 0.28, AZ + 0.28], WH2, {
    r: 0.09,
    sockets: [
      { id: 'guard', face: '+z', at: [cxa, 5.3, AZ + 0.28], pattern: 'mono', s: 0.05 },
      { id: 'wmot', face: '-z', at: [cxa, 5.15, AZ - 0.28], pattern: 'duo', s: 0.06 },
    ],
  });
  box3(b, [cxa - 0.18, cxa + 0.18], [4.52, 4.96], [AZ - 0.22, AZ + 0.22], GR, { r: 0.06, sockets: [{ id: 'wrist', face: '-y', at: [cxa, 4.52, AZ], pattern: 'key2', s: 0.14 }] });
}, 'Antebrazo', { sym: 0 });
const wristMotor = (s) => part([s * CXA, 5.15, AZ - 0.28], NZ, 'duo', 0.06, GR, (b) => {
  const c = [s * CXA, 5.15, 0];
  cyl(b, 'z', 0.12, AZ - 0.54, AZ - 0.3, GR, c, 20);
  cyl(b, 'z', 0.07, AZ - 0.6, AZ - 0.54, OR, c, 14);
}, 'Motor de muñeca', { sym: 0 });
const wristRot = (s) => part([s * CXA, 4.52, AZ], NY, 'key2', 0.14, OR, (b) => {
  const cxa = s * CXA;
  ball(b, [cxa, WRY, AZ], 0.15, OR, 20);
  box3(b, [cxa - 0.15, cxa + 0.15], [3.68, 4.13], [AZ - 0.2, AZ + 0.2], GR, { r: 0.06, sockets: [{ id: 'hand', face: '-y', at: [cxa, 3.68, AZ], pattern: 'key2', s: 0.14 }] });
  b.box([cxa, 4.0, AZ + 0.205], [0.18, 0.04, 0.01], CY, 0.0);
}, 'Rotor de muñeca', { sym: 0 });
const ARM_SUB = (s) => ({
  id: s > 0 ? 'AL' : 'AR', name: `Brazo ${sideM(s)}`, root: upperRoot(s), mount: { part: 'root', plug: 'mount' },
  show: { dir: [s * 1, 0.3, 0.8] }, showDur: 1.8, zoom: 1.5,
  steps: [
    { id: 'mot', name: 'Motor del hombro', make: armMotor(s), host: { part: 'root', socket: 'mot' } },
    { id: 'elbow', name: 'Rotor del codo', make: elbowRot(s), host: { part: 'root', socket: 'elbow' }, zoomMax: 0.13 },
    { id: 'fore', name: 'Antebrazo', make: forearm(s), host: { part: 'elbow', socket: 'fore' } },
    { id: 'wmot', name: 'Motor de muñeca', make: wristMotor(s), host: { part: 'fore', socket: 'wmot' } },
    { id: 'wrist', name: 'Rotor de muñeca', make: wristRot(s), host: { part: 'fore', socket: 'wrist' }, zoomMax: 0.13 },
  ],
});

// ----------------------------------------------------------------- 5. MANOS
const palmRoot = (s) => () => {
  const cxa = s * CXA;
  return elecRoot((b) => {
    box3(b, [cxa - 0.12, cxa + 0.12], [3.14, 3.66], [AZ - 0.32, AZ + 0.32], WH, {
      r: 0.08,
      sockets: FZ.map((z, i) => ({ id: `f${i}`, face: '-y', at: [cxa, 3.14, AZ + z], pattern: 'mono', s: 0.04 })),
    });
    box3(b, [cxa - 0.1, cxa + 0.1], [3.26, 3.6], [AZ + 0.32, AZ + 0.78], WH2, { r: 0.06, sockets: [{ id: 'thumb', face: '+z', at: [cxa, 3.43, AZ + 0.78], pattern: 'mono', s: 0.04 }] });
    b.box([cxa - s * 0.125, 3.4, AZ], [0.01, 0.34, 0.5], GR, 0.0); // almohadilla de la palma
    b.box([cxa + s * 0.125, 3.55, AZ], [0.01, 0.06, 0.4], OR, 0.0);
  }, { name: `Mano ${side(s)}`, sym: 0 }, [{ id: 'mount', at: [cxa, 3.68, AZ], n: [0, -1, 0], ref: X, pattern: 'key2', s: 0.14, color: WH }]);
};
const fingerP = (s, i) => part([s * CXA, 3.14, AZ + FZ[i]], NY, 'mono', 0.04, GR, (b) => {
  const cxa = s * CXA, z = AZ + FZ[i];
  cyl(b, 'z', 0.075, z - 0.07, z + 0.07, OR, [cxa, KNY - 0.06, 0], 16);
  box3(b, [cxa - 0.075, cxa + 0.075], [2.68, 3.0], [z - 0.06, z + 0.06], WH2, { r: 0.04, sockets: [{ id: 'd', face: '-y', at: [cxa, 2.68, z], pattern: 'mono', s: 0.04 }] });
}, 'Falange', { sym: 0 });
const fingerD = (s, i) => part([s * CXA, 2.68, AZ + FZ[i]], NY, 'mono', 0.04, GR, (b) => {
  const cxa = s * CXA, z = AZ + FZ[i];
  cyl(b, 'z', 0.07, z - 0.065, z + 0.065, OR, [cxa, 2.59, 0], 16);
  box3(b, [cxa - 0.07, cxa + 0.07], [2.36 - (i === 3 ? -0.06 : 0), 2.56], [z - 0.055, z + 0.055], GR, { r: 0.05, axis: 'y' });
}, 'Punta del dedo', { sym: 0 });
const thumbP = (s) => part([s * CXA, 3.43, AZ + 0.78], Z, 'mono', 0.04, GR, (b) => {
  const cxa = s * CXA;
  cyl(b, 'x', 0.08, cxa - 0.08, cxa + 0.08, OR, [0, 3.43, AZ + 0.88], 16);
  box3(b, [cxa - 0.08, cxa + 0.08], [2.98, 3.36], [AZ + 0.8, AZ + 0.96], WH2, { r: 0.05, sockets: [{ id: 'd', face: '-y', at: [cxa, 2.98, AZ + 0.88], pattern: 'mono', s: 0.04 }] });
}, 'Pulgar', { sym: 0 });
const thumbD = (s) => part([s * CXA, 2.98, AZ + 0.88], NY, 'mono', 0.04, GR, (b) => {
  const cxa = s * CXA;
  cyl(b, 'x', 0.07, cxa - 0.07, cxa + 0.07, OR, [0, 2.9, AZ + 0.88], 14);
  box3(b, [cxa - 0.07, cxa + 0.07], [2.62, 2.86], [AZ + 0.82, AZ + 0.94], GR, { r: 0.05, axis: 'y' });
}, 'Punta del pulgar', { sym: 0 });
const FN = ['índice', 'medio', 'anular', 'meñique'];
const HAND_SUB = (s) => ({
  id: s > 0 ? 'HL' : 'HR', name: `Mano ${side(s)}`, root: palmRoot(s), mount: { part: 'root', plug: 'mount' },
  show: { dir: [s * 1, -0.2, 0.6] }, showDur: 1.8, zoom: 1.2,
  steps: [
    ...[3, 2, 1, 0].map((i) => ({ id: `f${i}`, name: `Falange del ${FN[i]}`, make: fingerP(s, i), host: { part: 'root', socket: `f${i}` } })),
    ...[3, 2, 1, 0].map((i) => ({ id: `d${i}`, name: `Punta del ${FN[i]}`, make: fingerD(s, i), host: { part: `f${i}`, socket: 'd' } })),
    { id: 't0', name: 'Pulgar', make: thumbP(s), host: { part: 'root', socket: 'thumb' } },
    { id: 't1', name: 'Punta del pulgar', make: thumbD(s), host: { part: 't0', socket: 'd' } },
  ],
});

// ----------------------------------------------------------------- 6. CABEZA
const neckSup = part([0, 9.06, -0.2], Y, 'quad', 0.16, GR, (b) => {
  box3(b, [-0.26, 0.26], [9.08, 9.52], [-0.46, 0.06], GR, { r: 0.08, sockets: [{ id: 'rot', face: '+y', at: [0, 9.52, -0.2], pattern: 'quad', s: 0.16 }] });
  for (const sx of [-1, 1]) cyl(b, 'y', 0.035, 9.08, 9.5, ST, [sx * 0.33, 0, -0.32], 10);
}, 'Soporte del cuello', { sym: 0 });
const neckRot = part([0, 9.52, -0.2], Y, 'quad', 0.16, OR, (b) => {
  b.lathe('y', [[0, 9.54], [0.18, 9.54], [0.21, 9.58], [0.21, 9.92], [0.18, 9.96], [0, 9.96]], OR, { seg: 32, center: [0, 0, -0.2] });
  for (let k = 0; k < 3; k++) b.tube('y', 0.21, 0.23, 9.62 + k * 0.1, 9.66 + k * 0.1, GR, { center: [0, 0, -0.2], seg: 32 });
  box3(b, [-0.24, 0.24], [9.98, 10.42], [-0.44, 0.04], GR, { r: 0.08, sockets: [{ id: 'head', face: '+y', at: [0, 10.42, -0.2], pattern: 'key2', s: 0.16 }] });
}, 'Rotor del cuello', { sym: 0 });

const headRoot = () => elecRoot((b) => {
  b.lathe('y', [[0, 10.44], [0.32, 10.44], [0.36, 10.5], [0.36, 10.58], [0, 10.6]], GR, { seg: 32, center: [0, 0, -0.2] });
  box3(b, [-0.5, 0.5], [10.6, 11.7], [-0.62, 0.62], GR2, {
    r: 0.14,
    sockets: [
      { id: 'eyeL', face: '+z', at: [0.3, 11.3, 0.62], pattern: 'mono', s: 0.05 },
      { id: 'eyeR', face: '+z', at: [-0.3, 11.3, 0.62], pattern: 'mono', s: 0.05 },
      { id: 'visor', face: '+z', at: [0, 10.85, 0.62], pattern: 'duo', s: 0.06 },
      { id: 'board', face: '-z', at: [0, 11.0, -0.62], pattern: 'mono', s: 0.05 },
      { id: 'back', face: '-z', at: [0, 11.45, -0.62], pattern: 'duo', s: 0.06 },
    ],
  });
  for (const s of [-1, 1]) {
    box3(b, xs(s, 0.52, 0.98), [10.9, 11.55], [-0.3, 0.3], GR, {
      r: 0.08,
      sockets: [
        { id: s > 0 ? 'earL' : 'earR', face: s > 0 ? '+x' : '-x', at: [s * 0.98, 11.3, 0], pattern: 'mono', s: 0.05 },
        { id: s > 0 ? 'sideL' : 'sideR', face: s > 0 ? '+x' : '-x', at: [s * 0.98, 10.97, 0], pattern: 'mono', s: 0.04 },
      ],
    });
  }
  box3(b, [-0.3, 0.3], [11.72, 12.16], [-0.3, 0.2], GR, {
    r: 0.08,
    sockets: [
      { id: 'sens', face: '+y', at: [0, 12.16, -0.14], pattern: 'mono', s: 0.05 },
      { id: 'fore', face: '+y', at: [0, 12.16, 0.1], pattern: 'mono', s: 0.04 },
    ],
  });
}, { name: 'Cráneo', sym: 0 }, [{ id: 'mount', at: [0, 10.42, -0.2], n: [0, 1, 0], ref: X, pattern: 'key2', s: 0.16, color: GR }]);
const headBoard = part([0, 11.0, -0.62], NZ, 'mono', 0.05, 0x1e6b3a, (b) => {
  box3(b, [-0.3, 0.3], [10.8, 11.2], [-0.68, -0.64], 0x1e6b3a, { r: 0.02, axis: 'z' });
  b.box([0, 11.0, -0.72], [0.18, 0.18, 0.06], GR2, 0.01);
  b.box([0.2, 11.12, -0.7], [0.06, 0.04, 0.03], CY, 0.0);
}, 'Procesador', { sym: 0 });
const eyeLed = (s) => part([s * 0.3, 11.3, 0.62], Z, 'mono', 0.05, GR2, (b) => {
  box3(b, [s * 0.3 - 0.15, s * 0.3 + 0.15], [11.16, 11.44], [0.64, 0.7], GR2, { r: 0.04, axis: 'z' });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box([s * 0.3 - 0.09 + i * 0.06, 11.24 + j * 0.06, 0.71], [0.035, 0.035, 0.02], 0x1c5966, 0.0);
}, 'LED del ojo', { sym: 0 });
const visor = part([0, 10.85, 0.62], Z, 'duo', 0.06, BLK, (b) => {
  shell(b, HC, HR, [-35, 39], [-50, 50], 0.08, BLK, 5);
  box3(b, [-0.12, 0.12], [10.77, 10.93], [0.64, 0.93], GR2, { r: 0.03, axis: 'z' });
}, 'Visor (pantalla)', { sym: 0 });
const forehead = part([0, 12.16, 0.1], Y, 'mono', 0.04, WH, (b) => {
  shell(b, HC, HR, [41, 75], [-48.5, 48.5], 0.08, WH, 5);
  box3(b, [-0.08, 0.08], [12.18, 12.32], [0.02, 0.3], GR, { r: 0.02, axis: 'y' });
}, 'Carcasa frontal', { sym: 0 });
const backShell = part([0, 11.45, -0.62], NZ, 'duo', 0.06, WH, (b) => {
  shell(b, HC, HR, [-35, 75], [131.5, 228.5], 0.08, WH, 5);
  box3(b, [-0.12, 0.12], [11.37, 11.53], [-1.0, -0.64], GR, { r: 0.03, axis: 'z' });
  b.box([0, 11.75, -1.1], [0.5, 0.05, 0.02], OR, 0.0);
}, 'Carcasa trasera', { sym: 0 });
const sideShell = (s) => part([s * 0.98, 10.97, 0], s > 0 ? X : NX, 'mono', 0.04, WH, (b) => {
  const L0 = s > 0 ? 51.5 : 231.5, L1 = s > 0 ? 128.5 : 308.5;
  const h0 = s > 0 ? 72 : 252, h1 = s > 0 ? 108 : 288;
  shell(b, HC, HR, [-35, -14], [L0, L1], 0.08, WH, 5);
  shell(b, HC, HR, [14, 75], [L0, L1], 0.08, WH, 5);
  shell(b, HC, HR, [-14, 14], [L0, h0], 0.08, WH, 5);
  shell(b, HC, HR, [-14, 14], [h1, L1], 0.08, WH, 5);
  box3(b, xs(s, 1.0, 1.13), [10.91, 11.03], [-0.06, 0.06], GR, { r: 0.02, axis: 'x' });
}, `Carcasa ${side(s)}`, { sym: 0 });
const ear = (s) => part([s * 0.98, 11.3, 0], s > 0 ? X : NX, 'mono', 0.05, OR, (b) => {
  const c = [0, 11.3, 0];
  cyl(b, 'x', 0.17, ...xs(s, 1.0, 1.3), GR, c, 24);
  cyl(b, 'x', 0.28, ...xs(s, 1.3, 1.4), OR, c, 32);
  ledRing(b, 'x', c, 0.16, ...xs(s, 1.4, 1.42));
}, `Oreja ${side(s)}`, { sym: 0 });
const sensor = part([0, 12.16, -0.14], Y, 'mono', 0.05, GR, (b) => {
  cyl(b, 'y', 0.13, 12.18, 12.3, GR, [0, 0, -0.14], 20);
  cyl(b, 'y', 0.04, 12.3, 12.62, ST, [0, 0, -0.14], 10);
  ball(b, [0, 12.67, -0.14], 0.07, CY, 14);
}, 'Sensor superior', { sym: 0 });
// la cabeza es chica y sus bocas también: la cámara no baja de un mínimo (con las carcasas, más lejos)
// para no quedar pegada a la cabeza ni dejar que una carcasa pase por delante de la lente
const HEAD_SUB = {
  id: 'H', name: 'Cabeza', root: headRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.5, 0.25, 1] }, showDur: 2.2, zoom: 1.4,
  steps: [
    { id: 'board', name: 'Procesador', make: headBoard, host: { part: 'root', socket: 'board' }, zoomMin: 0.2 },
    { id: 'eyeL', name: 'LED del ojo izquierdo', make: eyeLed(1), host: { part: 'root', socket: 'eyeL' }, zoomMin: 0.2 },
    { id: 'eyeR', name: 'LED del ojo derecho', make: eyeLed(-1), host: { part: 'root', socket: 'eyeR' }, zoomMin: 0.2 },
    { id: 'fore', name: 'Carcasa frontal', make: forehead, host: { part: 'root', socket: 'fore' }, zoomMin: 0.34 },
    { id: 'visor', name: 'Visor (pantalla)', make: visor, host: { part: 'root', socket: 'visor' }, zoomMin: 0.34 },
    { id: 'back', name: 'Carcasa trasera', make: backShell, host: { part: 'root', socket: 'back' }, zoomMin: 0.34 },
    { id: 'sideL', name: 'Carcasa izquierda', make: sideShell(1), host: { part: 'root', socket: 'sideL' }, zoomMin: 0.34 },
    { id: 'sideR', name: 'Carcasa derecha', make: sideShell(-1), host: { part: 'root', socket: 'sideR' }, zoomMin: 0.34 },
    { id: 'earL', name: 'Oreja izquierda', make: ear(1), host: { part: 'root', socket: 'earL' }, zoomMin: 0.2 },
    { id: 'earR', name: 'Oreja derecha', make: ear(-1), host: { part: 'root', socket: 'earR' }, zoomMin: 0.2 },
    { id: 'sens', name: 'Sensor superior', make: sensor, host: { part: 'root', socket: 'sens' }, zoomMin: 0.2 },
  ],
};

// ----------------------------------------------------------------- 7. PANELES
const chestPlate = part([1.05, 8.1, 0.1], Z, 'mono', 0.05, WH, (b) => {
  const T = 0.08;
  shell(b, CHEST_C, CHEST_R, [-38, -30], [-62, 62], T, WH);
  shell(b, CHEST_C, CHEST_R, [17, 36], [-62, 62], T, WH);
  shell(b, CHEST_C, CHEST_R, [-30, 17], [22, 62], T, WH);
  shell(b, CHEST_C, CHEST_R, [-30, 17], [-62, -22], T, WH);
  box3(b, [0.98, 1.12], [8.03, 8.17], [0.12, 0.46], GR, { r: 0.02, axis: 'z' });
  // borde naranja del hueco del núcleo
  shell(b, CHEST_C, [CHEST_R[0] + 0.012, CHEST_R[1] + 0.012, CHEST_R[2] + 0.012], [-30, -27], [-22, 22], 0.03, OR, 4);
  shell(b, CHEST_C, [CHEST_R[0] + 0.012, CHEST_R[1] + 0.012, CHEST_R[2] + 0.012], [14, 17], [-22, 22], 0.03, OR, 4);
}, 'Placa del pecho', { sym: 0 });
const backPlate = part([-1.05, 8.1, -0.6], NZ, 'mono', 0.05, WH, (b) => {
  shell(b, CHEST_C, CHEST_R, [-38, 34], [122, 238], 0.08, WH);
  box3(b, [-1.12, -0.98], [8.03, 8.17], [-1.2, -0.62], GR, { r: 0.02, axis: 'z' });
  for (let k = 0; k < 4; k++) b.box([0, 8.0 + k * 0.12, -1.355], [0.5, 0.04, 0.01], GR2, 0.0);
}, 'Placa de la espalda', { sym: 0 });
const abdomen = part([0, 6.85, 0.5], Z, 'mono', 0.06, WH, (b) => {
  b.prism('y', arcBand(0, -0.3, 0.95, 1.03, 55, 125), 6.3, 7.42, WH, 0.04);
  for (let k = 0; k < 3; k++) b.prism('y', arcBand(0, -0.3, 1.03, 1.045, 70, 110), 6.52 + k * 0.3, 6.56 + k * 0.3, GR, 0.0);
  box3(b, [-0.1, 0.1], [6.78, 6.92], [0.52, 0.68], GR, { r: 0.02, axis: 'z' });
}, 'Panel del abdomen', { sym: 0 });
const pelvisCover = part([0.16, 5.22, 0.96], Z, 'mono', 0.05, WH, (b) => {
  shell(b, [0, 5.2, 0], [1.0, 0.6, 1.35], [-55, 50], [-55, 55], 0.08, WH);
  box3(b, [0.1, 0.22], [5.16, 5.28], [0.98, 1.29], GR, { r: 0.02, axis: 'z' });
}, 'Cubierta de cadera', { sym: 0 });
const thighPanel = (s) => part([s * CX, 3.8, 0.34], Z, 'mono', 0.05, WH, (b) => {
  const cx = s * CX;
  b.prism('y', arcBand(cx, -0.1, 0.6, 0.68, 30, 150), 3.3, 3.98, WH, 0.04);
  b.prism('y', arcBand(cx, -0.1, 0.68, 0.69, 60, 120), 3.5, 3.55, OR, 0.0);
  box3(b, [cx - 0.08, cx + 0.08], [3.73, 3.87], [0.36, 0.52], GR, { r: 0.02, axis: 'z' });
}, `Panel del muslo ${sideM(s)}`, { sym: 0 });
const kneeCap = (s) => part([s * CX, 1.72, 0.32], Z, 'mono', 0.05, OR, (b) => {
  const cx = s * CX;
  b.prism('y', arcBand(cx, 0, 0.42, 0.5, 35, 145), 2.12, 2.76, WH, 0.04);
  box3(b, [cx - 0.1, cx + 0.1], [1.62, 2.12], [0.34, 0.48], GR, { r: 0.03, axis: 'z' });
  b.prism('y', arcBand(cx, 0, 0.5, 0.51, 70, 110), 2.38, 2.5, OR, 0.0);
}, `Rodillera ${side(s)}`, { sym: 0 });
const shinPanel = (s) => part([s * CX, 1.36, 0.32], Z, 'mono', 0.05, WH, (b) => {
  const cx = s * CX;
  b.prism('y', arcBand(cx, 0, 0.44, 0.52, 35, 145), 0.86, 1.56, WH, 0.04);
  box3(b, [cx - 0.08, cx + 0.08], [1.29, 1.43], [0.34, 0.46], GR, { r: 0.02, axis: 'z' });
  b.prism('y', arcBand(cx, 0, 0.52, 0.53, 75, 105), 1.0, 1.4, CY, 0.0);
}, `Panel de la tibia ${side(s)}`, { sym: 0 });
const upperGuard = (s) => part([s * CXA, 7.4, AZ + 0.3], Z, 'mono', 0.05, WH, (b) => {
  const cxa = s * CXA;
  b.prism('y', arcBand(cxa, AZ, 0.4, 0.47, 35, 145), 6.56, 8.0, WH, 0.04);
  box3(b, [cxa - 0.08, cxa + 0.08], [7.33, 7.47], [AZ + 0.32, AZ + 0.42], GR, { r: 0.02, axis: 'z' });
  b.prism('y', arcBand(cxa, AZ, 0.47, 0.48, 60, 120), 7.0, 7.05, OR, 0.0);
}, `Protector del brazo ${sideM(s)}`, { sym: 0 });
const foreGuard = (s) => part([s * CXA, 5.3, AZ + 0.28], Z, 'mono', 0.05, WH, (b) => {
  const cxa = s * CXA;
  b.prism('y', arcBand(cxa, AZ, 0.38, 0.45, 35, 145), 4.62, 5.56, WH, 0.04);
  box3(b, [cxa - 0.08, cxa + 0.08], [5.23, 5.37], [AZ + 0.3, AZ + 0.4], GR, { r: 0.02, axis: 'z' });
  b.prism('y', arcBand(cxa, AZ, 0.45, 0.46, 75, 105), 4.75, 5.4, CY, 0.0);
}, `Protector del antebrazo ${sideM(s)}`, { sym: 0 });
const shoulderCap = (s) => part([s * CXA, 9.52, AZ], Y, 'mono', 0.06, WH, (b) => {
  const c = [s * CXA, 0, AZ];
  b.lathe('y', [[0, 9.54], [0.42, 9.54], [0.44, 9.58], [0.4, 9.68], [0.26, 9.75], [0, 9.77]], WH, { seg: 36, center: c });
  b.tube('y', 0.42, 0.45, 9.55, 9.6, OR, { center: c, seg: 36 });
}, `Hombrera ${side(s)}`, { sym: 0 });

// ----------------------------------------------------------------- 8. NÚCLEO DE ENERGÍA
const coreZ = 0.69;
const core = part([CORE[0], CORE[1], coreZ], Z, 'key2', 0.2, ST, (b) => {
  const c = [CORE[0], CORE[1], 0];
  b.tube('z', 0.3, 0.4, coreZ + 0.02, coreZ + 0.16, ST, { center: c, seg: 40 });
  cyl(b, 'z', 0.3, coreZ + 0.02, coreZ + 0.12, CORE_OFF, c, 40);
  b.tube('z', 0.19, 0.21, coreZ + 0.12, coreZ + 0.15, STD, { center: c, seg: 32 });
  b.tube('z', 0.09, 0.11, coreZ + 0.12, coreZ + 0.15, STD, { center: c, seg: 24 });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; b.box([Math.cos(a) * 0.35, CORE[1] + Math.sin(a) * 0.35, coreZ + 0.17], [0.07, 0.07, 0.03], OR, 0.01); }
}, 'Núcleo de energía', { sym: 90 });

// =================================================================== ANIMACIÓN
// Pose plana: cuerpo (b*), pies (lf*, rf*: desplazamiento del tobillo desde el reposo, marco del
// escenario), cintura (w*), cuello (n*) y brazos (l*/r*: sp hombro adelante, sr hombro afuera, el codo,
// wt giro de muñeca, wb flexión de muñeca, fc cierre de dedos 0..1, tc cierre del pulgar 0..1).
const KEYS = ['bx', 'by', 'bz', 'lfx', 'lfy', 'lfz', 'rfx', 'rfy', 'rfz', 'wy', 'wp', 'wr', 'ny', 'np', 'nr',
  'lsp', 'lsr', 'lel', 'lwt', 'lwb', 'lfc', 'ltc', 'rsp', 'rsr', 'rel', 'rwt', 'rwb', 'rfc', 'rtc'];
const zero = () => Object.fromEntries(KEYS.map((k) => [k, 0]));
const mixP = (a, b, k) => { const o = {}; for (const key of KEYS) o[key] = a[key] + ((b[key] ?? a[key]) - a[key]) * k; return o; };
const over = (a, b) => ({ ...a, ...b });
const sm = (x) => smooth(Math.max(0, Math.min(1, x)));
const win = (t, t0, t1, f = 0.4) => sm((t - t0) / f) * (1 - sm((t - t1 + f) / f)); // ventana suave

const H3 = (s) => [s * CX, HY, 0], K3 = (s) => [s * CX, KY, 0], A3 = (s) => [s * CX, AY, 0];
const SP3 = (s) => [s * CXA, SPY, AZ], EP3 = (s) => [s * CXA, EPY, AZ], WR3 = (s) => [s * CXA, WRY, AZ];
/** IK de pierna en el marco de la pelvis: ángulos (grados) de cadera (roll, pitch), rodilla y tobillo. */
function legIK(s, t) {
  const H = H3(s);
  const dx = t[0] - H[0], dy = t[1] - H[1], dz = t[2] - H[2];
  const phi = Math.atan2(dx, -dy);
  const r = Math.hypot(dx, dy);
  let D = Math.hypot(r, dz);
  D = Math.min(LT + LS - 1e-4, Math.max(Math.abs(LT - LS) + 0.05, D));
  const al = Math.atan2(dz, r);
  const be = Math.acos(Math.max(-1, Math.min(1, (LT * LT + D * D - LS * LS) / (2 * LT * D))));
  const a1 = al + be;
  const k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (LT * LT + LS * LS - D * D) / (2 * LT * LS))));
  return { roll: phi / D2R, hip: -a1 / D2R, knee: k / D2R, ankle: (a1 - k) / D2R };
}
const RA = (p, ax, d) => rotAbout(p, ax, d);
/** Lleva el robot a la pose P. Devuelve las matrices de los eslabones (marco del robot). */
function applyPose(L, P) {
  const M = {};
  const Pz = (asm, id, m) => poseParts(L, asm, [id], m);
  M.waist = RA(WP, Y, P.wy).multiply(RA(WP, X, P.wp)).multiply(RA(WP, Z, P.wr));
  Pz('A', 'waist', M.waist);
  // piernas: objetivo del tobillo en el marco de la pelvis
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const A = A3(s);
    const tgt = [A[0] + P[k + 'fx'] - P.bx, A[1] + P[k + 'fy'] - P.by, A[2] + P[k + 'fz'] - P.bz];
    const q = legIK(s, tgt);
    const Mh = RA(H3(s), Z, q.roll).multiply(RA(H3(s), X, q.hip));
    const Mk = Mh.clone().multiply(RA(K3(s), X, q.knee));
    const Ma = Mk.clone().multiply(RA(A, X, -(q.hip + q.knee))).multiply(RA(A, Z, -q.roll));
    const asm = s > 0 ? 'LL' : 'LR';
    Pz('A', s > 0 ? 'hipRotL' : 'hipRotR', Mh);
    Pz(asm, 'knee', Mk);
    Pz(asm, 'ankle', Ma);
    M[k + 'hip'] = Mh; M[k + 'knee'] = Mk; M[k + 'ankle'] = Ma;
  }
  M.neck = M.waist.clone().multiply(RA(NP, Y, P.ny)).multiply(RA(NP, X, P.np)).multiply(RA(NP, Z, P.nr));
  Pz('A', 'neckRot', M.neck);
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const Ms = M.waist.clone().multiply(RA(SP3(s), X, P[k + 'sp'])).multiply(RA(SP3(s), Z, s * P[k + 'sr']));
    Pz('A', s > 0 ? 'shRotL' : 'shRotR', Ms);
    const arm = s > 0 ? 'AL' : 'AR', hand = s > 0 ? 'HL' : 'HR';
    const Me = Ms.clone().multiply(RA(EP3(s), X, P[k + 'el']));
    Pz(arm, 'elbow', Me);
    const Mw = Me.clone().multiply(RA(WR3(s), Y, s * P[k + 'wt'])).multiply(RA(WR3(s), X, P[k + 'wb']));
    Pz(arm, 'wrist', Mw);
    const fc = P[k + 'fc'], tc = P[k + 'tc'];
    for (let i = 0; i < 4; i++) {
      const z = AZ + FZ[i];
      const Mf = Mw.clone().multiply(RA([s * CXA, KNY, z], Z, -s * fc * (78 + i * 4)));
      Pz(hand, `f${i}`, Mf);
      Pz(hand, `d${i}`, Mf.clone().multiply(RA([s * CXA, MDY, z], Z, -s * fc * 85)));
    }
    const TB = [s * CXA, 3.43, AZ + 0.88];
    const Mt = Mw.clone().multiply(RA(TB, Y, -s * tc * 55)).multiply(RA(TB, X, tc * 35));
    Pz(hand, 't0', Mt);
    Pz(hand, 't1', Mt.clone().multiply(RA([s * CXA, 2.9, AZ + 0.88], X, tc * 30)));
    M[k + 'sh'] = Ms; M[k + 'el'] = Me; M[k + 'wr'] = Mw;
  }
  return M;
}
const ready = (L) => !!(L.asm?.A?.parts?.core && L.asm?.HL?.parts?.t1 && L.asm?.HR?.parts?.t1 && L.asm?.H?.parts?.sens);

// ----------------------------------------------------------------- poses y clips
const CROUCH = over(zero(), { by: -1.25, wp: 14, np: 32, lsp: -14, rsp: -14, lsr: 6, rsr: 6, lel: -18, rel: -18, lfc: 0.35, rfc: 0.35, ltc: 0.2, rtc: 0.2 });
/** Reposo vivo: respira, se balancea apenas, mueve un poco la cabeza. */
function idlePose(t) {
  const P = zero();
  P.by = -0.07 + 0.018 * Math.sin(t * 1.7);
  P.bx = 0.03 * Math.sin(t * 0.45);
  P.wy = 3 * Math.sin(t * 0.37);
  P.ny = 7 * Math.sin(t * 0.29) + 3 * Math.sin(t * 0.83);
  P.np = 2 + 2 * Math.sin(t * 0.61);
  P.nr = 2.5 * Math.sin(t * 0.41);
  for (const k of ['l', 'r']) {
    const ph = k === 'l' ? 0 : 1.3;
    P[k + 'sr'] = 5 + 1.5 * Math.sin(t * 1.7 + ph);
    P[k + 'sp'] = -3 + 2 * Math.sin(t * 0.9 + ph);
    P[k + 'el'] = -10 - 3 * Math.sin(t * 1.1 + ph);
    P[k + 'fc'] = 0.22 + 0.06 * Math.sin(t * 0.7 + ph);
    P[k + 'tc'] = 0.15;
  }
  return P;
}
/**
 * Marcha con pies plantados: una lista de pasos {s: 1 | -1, dz}. Cada pie avanza solo en su paso (en
 * el aire, con altura suave), el cuerpo va al medio de los pies y se corre sobre el pie de apoyo.
 */
function gaitPlan(steps, Ts = 0.62) {
  return { steps, Ts, dur: steps.length * Ts };
}
function gaitAt(plan, t, base) {
  const P = { ...base };
  let lz = 0, rz = 0;
  const n = plan.steps.length;
  const i = Math.max(0, Math.min(n - 1, Math.floor(t / plan.Ts)));
  for (let k = 0; k < n; k++) {
    const st = plan.steps[k];
    const u = k < i ? 1 : k > i ? 0 : sm(((t - k * plan.Ts) / plan.Ts - 0.12) / 0.76);
    if (st.s > 0) lz += st.dz * u; else rz += st.dz * u;
  }
  const st = plan.steps[i];
  const ul = Math.max(0, Math.min(1, (t - i * plan.Ts) / plan.Ts));
  const lift = t >= 0 && t <= plan.dur ? Math.sin(Math.PI * Math.max(0, Math.min(1, (ul - 0.12) / 0.76))) : 0;
  P.lfz = lz; P.rfz = rz;
  P.lfy = st.s > 0 ? 0.34 * lift : 0;
  P.rfy = st.s < 0 ? 0.34 * lift : 0;
  const active = t >= 0 && t <= plan.dur ? 1 : 0;
  P.bz = (lz + rz) / 2;
  P.bx = -st.s * 0.16 * Math.sin(Math.PI * ul) * active;
  P.by = base.by - 0.2 * active + 0.05 * lift;
  P.wr = st.s * 2.5 * Math.sin(Math.PI * ul) * active;
  P.wy = -st.s * 5 * Math.sin(Math.PI * ul) * active;
  // brazos: el contrario al pie que avanza va adelante
  const sw = st.s * 16 * Math.sin(Math.PI * ul) * active;
  P.lsp = base.lsp + sw; P.rsp = base.rsp - sw;
  return P;
}
const walkSteps = (n, len, dir = 1) => [...Array(n)].map((_, k) => ({ s: k % 2 ? -1 : 1, dz: dir * (k === 0 || k === n - 1 ? len / 2 : len) }));

// expresiones (parámetros de la cara): eo apertura, arc ojos felices, big ojos grandes, lx/ly mirada,
// mouth sonrisa (-1..1), mo boca abierta, wink guiño (ojo derecho), spark brillo
const FACES = {
  neutral: { eo: 1, arc: 0, big: 0, lx: 0, ly: 0, mouth: 0.25, mo: 0, wink: 0, spark: 0 },
  happy: { eo: 1, arc: 1, big: 0, lx: 0, ly: 0, mouth: 1, mo: 0.15, wink: 0, spark: 0 },
  surprised: { eo: 1, arc: 0, big: 1, lx: 0, ly: -4, mouth: 0, mo: 1, wink: 0, spark: 0 },
  wink: { eo: 1, arc: 0, big: 0.1, lx: 0, ly: 0, mouth: 0.9, mo: 0.1, wink: 1, spark: 0 },
  thinking: { eo: 0.75, arc: 0, big: 0, lx: -16, ly: -14, mouth: -0.15, mo: 0, wink: 0, spark: 0 },
  excited: { eo: 1, arc: 0.4, big: 0.5, lx: 0, ly: 0, mouth: 1, mo: 0.6, wink: 0, spark: 1 },
};
const FK = Object.keys(FACES.neutral);

/** Clips de animación: dur (s) y fn(t) -> { pose (sobre el reposo), face }. */
const CLIPS = {
  wave: {
    dur: 3.6, face: 'happy',
    fn(t, P) {
      const k = win(t, 0, 3.6, 0.6);
      const w = Math.sin(t * 2 * Math.PI * 1.25);
      return mixP(P, over(P, { rsp: -112, rsr: 22 + 12 * w, rel: -48, rwt: 90, rwb: 6 * w, rfc: 0, rtc: 0, nr: -6, ny: -6 }), k);
    },
  },
  thumbs: {
    dur: 3.0, face: 'wink',
    fn(t, P) {
      const k = win(t, 0, 3.0, 0.55);
      return mixP(P, over(P, { lsp: -18, lsr: 10, lel: -78, lwt: 0, lfc: 1, ltc: 0, nr: 8, np: -2 }), k);
    },
  },
  celebrate: {
    dur: 4.0, face: 'excited',
    fn(t, P, loop = false) {
      const k = loop ? sm(t / 0.5) : win(t, 0, 4.0, 0.5);
      const b = Math.abs(Math.sin(t * Math.PI * 2.2));
      return mixP(P, over(P, {
        by: P.by - 0.28 * b, lsp: -165, rsp: -165, lsr: 22, rsr: 22, lel: -12 - 10 * b, rel: -12 - 10 * b,
        lfc: 1, rfc: 1, ltc: 0.6, rtc: 0.6, np: -10, nr: 6 * Math.sin(t * 5), lwt: 20, rwt: 20,
      }), k);
    },
  },
  surprise: {
    dur: 2.8, face: 'surprised',
    fn(t, P) {
      const k = win(t, 0, 2.8, 0.35);
      return mixP(P, over(P, { lsr: 28, rsr: 28, lsp: -30, rsp: -30, lel: -55, rel: -55, lwt: 70, rwt: 70, lfc: 0, rfc: 0, ltc: 0, rtc: 0, wp: -6, np: -12, by: P.by - 0.05 }), k);
    },
  },
  pose: {
    dur: 4.0, face: 'happy',
    fn(t, P) {
      const k = win(t, 0, 4.0, 0.6);
      return mixP(P, over(P, {
        wy: 14, ny: -18, nr: 10, lsr: 38, lsp: 12, lel: -95, lwt: -30, lfc: 0.9, ltc: 0.5,
        rsp: -18, rsr: 8, rel: -78, rfc: 1, rtc: 0, lfx: 0.12, rfx: -0.12, by: P.by - 0.06,
      }), k);
    },
  },
  look: {
    dur: 5.0, face: 'thinking',
    fn(t, P) {
      const k = win(t, 0, 5.0, 0.6);
      const y = t < 1.6 ? 38 : t < 3.2 ? -38 : 0;
      return mixP(P, over(P, { ny: P.ny + y * win(t, 0.2, 4.6, 0.7), np: 4 }), k);
    },
  },
  hands: {
    dur: 5.4, face: 'surprised',
    fn(t, P) {
      const k = win(t, 0, 5.4, 0.6);
      const c = 0.5 - 0.5 * Math.cos(t * Math.PI * 1.2);
      return mixP(P, over(P, {
        lsp: -18, rsp: -18, lsr: 8, rsr: 8, lel: -86, rel: -86, np: 26, lfc: c, rfc: c, ltc: c, rtc: c,
        lwt: 40 * Math.sin(t * 1.6), rwt: 40 * Math.sin(t * 1.6),
      }), k);
    },
  },
};

// ----------------------------------------------------------------- cara (lienzo sobre el visor)
const FW = 512, FH = 320;
function faceMesh() {
  const cv = document.createElement('canvas');
  cv.width = FW; cv.height = FH;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // parche del visor: lon -45..45, lat -30..35 (algo por delante de la pantalla)
  const g = new THREE.SphereGeometry(1, 40, 24, (90 - 45) * D2R, 90 * D2R, (90 - 35) * D2R, 65 * D2R);
  g.scale(HR[0] + 0.012, HR[1] + 0.012, HR[2] + 0.012);
  g.translate(HC[0], HC[1], HC[2]);
  // la esfera de three.js mira a +z con phi = 90°: x = -cos(phi) → invertir x para que lon + sea +x
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setX(i, -pos.getX(i));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
  m.renderOrder = 950;
  m.matrixAutoUpdate = false;
  m.userData = { cv, ctx: cv.getContext('2d'), tex };
  return m;
}
function drawFace(m, F, on, blink) {
  const { ctx, tex } = m.userData;
  ctx.clearRect(0, 0, FW, FH);
  if (on > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, on);
    ctx.fillStyle = '#5ff0ff';
    ctx.strokeStyle = '#5ff0ff';
    ctx.shadowColor = '#3fe8ff';
    ctx.shadowBlur = 22;
    ctx.lineCap = 'round';
    const ey = 168 + F.ly, sc = 1 + 0.35 * F.big;
    for (const sx of [-1, 1]) {
      const cx = FW / 2 + sx * 82 + F.lx;
      const winkE = sx > 0 ? F.wink : 0; // el ojo derecho de la pantalla guiña
      const open = Math.max(0, F.eo * (1 - blink) * (1 - winkE));
      const arc = Math.max(F.arc, winkE);
      const w = 52 * sc, h = 78 * sc * Math.max(0.06, open);
      // ojo abierto: rectángulo redondeado; ojo feliz/guiño: arco
      if (arc < 0.98) {
        ctx.globalAlpha = Math.min(1, on) * (1 - arc);
        const r = Math.min(w, h) / 2;
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, ey - h / 2, w, h, r);
        ctx.fill();
        if (F.spark > 0.05 && open > 0.4) {
          ctx.save(); ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.min(1, on) * F.spark;
          ctx.beginPath(); ctx.arc(cx + w * 0.18, ey - h * 0.2, 7 * sc, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
      if (arc > 0.02) {
        ctx.globalAlpha = Math.min(1, on) * arc;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.arc(cx, ey + 14, 30 * sc, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      }
    }
    // boca
    ctx.globalAlpha = Math.min(1, on);
    const my = 252, mw = 46 + 18 * Math.max(0, F.mouth);
    if (F.mo > 0.05) {
      ctx.beginPath();
      ctx.ellipse(FW / 2 + F.lx * 0.3, my + 4, mw * (0.35 + 0.35 * (1 - F.big)) * (0.7 + 0.3 * F.mo), 6 + 20 * F.mo, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(FW / 2 - mw + F.lx * 0.3, my);
      ctx.quadraticCurveTo(FW / 2 + F.lx * 0.3, my + 26 * F.mouth, FW / 2 + mw + F.lx * 0.3, my);
      ctx.stroke();
    }
    ctx.restore();
  }
  tex.needsUpdate = true;
}

// ----------------------------------------------------------------- utilería: luces, cara, pulsos
const JOINTS = [
  ['waist', [0, 6.1, 0.47]], ['lhip', [CX, HY, 0.24]], ['rhip', [-CX, HY, 0.24]], ['lknee', [CX, KY, 0.5]], ['rknee', [-CX, KY, 0.5]],
  ['lankle', [CX, AY, 0.2]], ['rankle', [-CX, AY, 0.2]], ['lsh', [CXA, SPY, AZ + 0.26]], ['rsh', [-CXA, SPY, AZ + 0.26]],
  ['lel', [CXA, EPY, AZ + 0.22]], ['rel', [-CXA, EPY, AZ + 0.22]], ['lwr', [CXA, WRY, AZ + 0.17]], ['rwr', [-CXA, WRY, AZ + 0.17]],
  ['neck', [0, 9.75, 0.05]],
];
// cada luz: [matriz del eslabón, distancia (orden del pulso desde el núcleo)]
const JLINK = { waist: ['waist', 1.6], lhip: ['lhip', 2.6], rhip: ['rhip', 2.6], lknee: ['lknee', 3.6], rknee: ['rknee', 3.6], lankle: ['lankle', 4.4], rankle: ['rankle', 4.4], lsh: ['lsh', 1.4], rsh: ['rsh', 1.4], lel: ['lel', 2.3], rel: ['rel', 2.3], lwr: ['lwr', 3.1], rwr: ['rwr', 3.1], neck: ['neck', 1.2] };
function propsBuild(g) {
  const glows = new THREE.Group(); glows.name = 'glows';
  const core = glowSprite(CY, 2.2); core.name = 'core'; core.renderOrder = 955;
  const halo = glowSprite(0x7ff6ff, 4.2); halo.name = 'halo'; halo.renderOrder = 955;
  glows.add(core, halo);
  for (const [id] of JOINTS) { const s = glowSprite(CY, 0.75); s.name = id; s.renderOrder = 955; glows.add(s); }
  // anillos del núcleo encendido (planos aditivos)
  const rings = new THREE.Group(); rings.name = 'rings'; rings.matrixAutoUpdate = false;
  [[0.0, 0.11, 0xbff9ff], [0.19, 0.22, CY], [0.29, 0.31, CY], [0.12, 0.18, 0x2ab8ff]].forEach(([r0, r1, c], i) => {
    const m = new THREE.Mesh(r0 ? new THREE.RingGeometry(r0, r1, 48) : new THREE.CircleGeometry(r1, 32), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.position.set(CORE[0], CORE[1], coreZ + 0.155 + i * 0.002); m.renderOrder = 956; rings.add(m);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), new THREE.MeshBasicMaterial({ color: 0x1fa8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  disc.position.set(CORE[0], CORE[1], coreZ + 0.125); disc.renderOrder = 956; disc.name = 'disc';
  rings.add(disc);
  g.add(glows, rings);
  const face = faceMesh(); face.name = 'face'; g.add(face);
}
const byName = (g, n) => g.getObjectByName(n);
function robotProps(L) {
  let g = L.props?.humanoid;
  if (!g) { g = new THREE.Group(); propsBuild(g); L.prop('humanoid', g); }
  return g;
}
/** Luces del robot: núcleo (0..1), pulso (distancia recorrida, -1 apagado), juntas (0..1), cara. */
function drawLights(L, g, M, { core = 1, pulse = -1, joints = 1, t = 0 }) {
  const root = L.rec.root;
  root.updateWorldMatrix(true, false);
  const RW = root.matrixWorld;
  const V = (p, m) => new THREE.Vector3(...p).applyMatrix4(m ? RW.clone().multiply(m) : RW);
  const gl = byName(g, 'glows');
  const cp = V([CORE[0], CORE[1], coreZ + 0.2], M.waist);
  const flick = 1 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23);
  const c1 = byName(gl, 'core'), c2 = byName(gl, 'halo');
  c1.position.copy(cp); c2.position.copy(cp);
  c1.material.opacity = Math.min(1, core) * flick; c1.visible = core > 0.01;
  c2.material.opacity = Math.max(0, core - 0.4) * 0.5; c2.visible = core > 0.41;
  c2.scale.setScalar(3.4 + 0.5 * Math.sin(t * 2.4));
  const rings = byName(g, 'rings');
  rings.matrix.copy(RW).multiply(M.waist); rings.matrixWorldNeedsUpdate = true;
  rings.children.forEach((m, i) => {
    const on = sm((core - (i === 4 ? 0 : 0.15 + i * 0.18)) / 0.25);
    m.material.opacity = on * (i === 4 ? 0.85 : 0.9) * (i === 2 ? 0.7 + 0.3 * Math.sin(t * 3) : 1);
    m.visible = on > 0.01;
  });
  for (const [id, p] of JOINTS) {
    const s = byName(gl, id);
    const [lk, d] = JLINK[id];
    const mm = lk === 'waist' ? M.waist : lk === 'neck' ? M.neck : lk.endsWith('hip') ? M[lk[0] + 'hip'] : lk.endsWith('knee') ? M[lk[0] + 'knee'] : lk.endsWith('ankle') ? M[lk[0] + 'ankle'] : lk.endsWith('sh') ? M[lk[0] + 'sh'] : lk.endsWith('el') ? M[lk[0] + 'el'] : M[lk[0] + 'wr'];
    s.position.copy(V(p, mm));
    const wave = pulse >= 0 ? Math.max(0, 1 - Math.abs(pulse - d) / 0.6) : 0;
    const lit = pulse >= 0 ? (pulse > d ? 1 : 0) : 1;
    const a = Math.max(wave * 1.0, lit * joints * 0.55);
    s.material.opacity = a; s.visible = a > 0.01;
    s.scale.setScalar(0.6 + wave * 1.1);
  }
}

// ----------------------------------------------------------------- controlador del robot
/**
 * Estado de animación: tiempo de reposo, clip activo, caminata, cara (con parpadeo), y la pose final
 * mezclada. Sirve para la cinemática final y para Explorar (arquitectura pensada para reutilizar
 * el robot como decoración en el futuro, sin depender del nivel).
 */
function newAnim() {
  return { t: 0, clip: null, ct: 0, walk: null, face: { ...FACES.neutral }, faceName: 'neutral', blinkT: 2.5, blink: 0, faceOn: 1, P: null };
}
function animStep(A, dt) {
  A.t += dt;
  let P = idlePose(A.t);
  let fname = A.faceName;
  if (A.walk) {
    A.walk.t += dt;
    const w = A.walk;
    const base = { ...P };
    P = gaitAt(w.plan, w.t, base);
    // los pies quedan donde terminaron (desplazamiento acumulado)
    P.lfz += w.z0; P.rfz += w.z0; P.bz += w.z0;
    const k = sm(w.t / 0.4) * (w.t > w.plan.dur ? 1 - sm((w.t - w.plan.dur) / 0.4) : 1);
    P.by = base.by + (P.by - base.by) * Math.max(k, w.t <= w.plan.dur ? 1 : 0);
    if (w.t > w.plan.dur + 0.45) {
      A.z = w.z0 + w.plan.steps.reduce((m, s2) => m + s2.dz, 0) / 2;
      const next = w.next; A.walk = null;
      if (next) startWalk(A, next.steps, next.next);
    }
  }
  if (A.z) { if (!A.walk) { P.lfz += A.z; P.rfz += A.z; P.bz += A.z; } }
  if (A.clip) {
    A.ct += dt;
    const c = CLIPS[A.clip];
    P = c.fn(A.ct, P);
    fname = c.face;
    if (A.ct >= c.dur) { A.clip = null; }
  }
  // parpadeo
  A.blinkT -= dt;
  if (A.blinkT <= 0) { A.blinkT = 2.2 + Math.random() * 3; A.blinkS = 0; }
  if (A.blinkS != null) { A.blinkS += dt; A.blink = Math.sin(Math.min(1, A.blinkS / 0.18) * Math.PI); if (A.blinkS > 0.18) { A.blinkS = null; A.blink = 0; } }
  const tgt = FACES[fname] || FACES.neutral;
  const kf = Math.min(1, dt * 7);
  for (const k of FK) A.face[k] += (tgt[k] - A.face[k]) * kf;
  A.P = P;
  return P;
}
function startWalk(A, steps, next = null) {
  if (!A.z) A.z = 0;
  A.walk = { plan: gaitPlan(steps), t: 0, z0: A.z, next };
}
function playClip(A, id) { A.clip = id; A.ct = 0; }

// ----------------------------------------------------------------- cinemática final
const T_ = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const WALK = walkSteps(4, 1.2);
const FIN = {
  snap: 0.6, coreOn: [0.8, 3.0], dim: [1.6, 3.0], pulse: [3.2, 6.0], face: 6.4, look: 8.6, hands: 11.4, raise: 15.0, stand: 17.2, walk: 20.0,
};
FIN.walkEnd = FIN.walk + WALK.length * 0.62 + 0.4;
FIN.greet = FIN.walkEnd + 0.4;
FIN.wave = FIN.greet + 1.8;
FIN.thumbs = FIN.wave + 3.6;
FIN.party = FIN.thumbs + 3.0;
FIN.end = FIN.party + 6.5;
/** Guion de la pose: devuelve { P, face, faceOn } en el instante t (segundos desde el encastre). */
function finalePose(t, A) {
  const idle = idlePose(t);
  let P;
  let face = 'neutral';
  // dormido (agachado) hasta pararse
  const standK = sm((t - FIN.stand) / 2.4);
  const sleep = mixP(CROUCH, over(idle, { np: idle.np }), standK);
  P = sleep;
  if (t < FIN.stand) {
    P = { ...CROUCH, by: CROUCH.by + 0.012 * Math.sin(t * 1.5) };
    // levanta la cabeza y mira a los lados
    const hk = sm((t - FIN.look) / 0.8);
    P.np = CROUCH.np + (4 - CROUCH.np) * hk;
    P.wp = CROUCH.wp * (1 - 0.5 * hk);
    const lk = t - FIN.look - 0.6;
    P.ny = lk > 0 && lk < 2.6 ? 34 * Math.sin(Math.min(1, lk / 2.6) * Math.PI * 2) * win(lk, 0, 2.6, 0.5) : 0;
    // mira sus manos: sube los antebrazos, abre y cierra los dedos, gira las muñecas
    const tk = t - FIN.hands;
    const hw = win(tk, 0, FIN.raise - FIN.hands + 0.4, 0.7);
    if (hw > 0) {
      const c = 0.5 - 0.5 * Math.cos(Math.max(0, tk - 0.6) * Math.PI * 1.1);
      const wr = tk > 2.4 ? 45 * Math.sin((tk - 2.4) * 2.6) : 0;
      const H = over(P, { lsp: -16, rsp: -16, lsr: 10, rsr: 10, lel: -84, rel: -84, np: 30, ny: 0, lfc: c, rfc: c, ltc: c * 0.8, rtc: c * 0.8, lwt: wr, rwt: wr });
      P = mixP(P, H, hw);
      face = tk < 1.6 ? 'neutral' : tk < 2.8 ? 'surprised' : 'happy';
    }
    // levanta los brazos de alegría
    const rk = win(t, FIN.raise, FIN.stand + 0.3, 0.6);
    if (rk > 0) { P = mixP(P, over(P, { lsp: -150, rsp: -150, lsr: 18, rsr: 18, lel: -10, rel: -10, lfc: 0.3, rfc: 0.3, np: -6 }), rk); face = 'excited'; }
    if (t > FIN.look - 0.2 && t < FIN.hands) face = 'thinking';
  } else {
    // se para: pasa el peso de un pie al otro
    P = mixP(CROUCH, idle, standK);
    P.bx += 0.14 * Math.sin(Math.max(0, t - FIN.stand - 1.2) * 2.4) * win(t, FIN.stand + 1.2, FIN.walk, 0.5);
    face = 'happy';
  }
  // camina hacia la cámara
  const wt = t - FIN.walk;
  if (wt > 0) {
    const base = idlePose(t);
    const g = gaitAt(gaitPlan(WALK), Math.min(wt, WALK.length * 0.62 + 0.001), base);
    const ke = sm((wt - WALK.length * 0.62) / 0.4);
    P = { ...g };
    if (wt > WALK.length * 0.62) { P.by = g.by + (base.by - g.by) * ke; P.bx *= 1 - ke; P.wr *= 1 - ke; P.wy *= 1 - ke; P.lsp = g.lsp + (base.lsp - g.lsp) * ke; P.rsp = g.rsp + (base.rsp - g.rsp) * ke; P.lfy = 0; P.rfy = 0; }
    face = 'happy';
  }
  // saluda: mira a cámara, inclina la cabeza, sonríe, saluda y pulgar arriba
  const gt = t - FIN.greet;
  if (gt > 0) {
    P = { ...P, nr: P.nr + 12 * win(gt, 0, 1.9, 0.5), np: P.np - 4 };
    face = 'happy';
  }
  if (t > FIN.wave && t < FIN.wave + CLIPS.wave.dur) { P = CLIPS.wave.fn(t - FIN.wave, P); face = 'happy'; }
  if (t > FIN.thumbs && t < FIN.thumbs + CLIPS.thumbs.dur) { P = CLIPS.thumbs.fn(t - FIN.thumbs, P); face = 'wink'; }
  if (t > FIN.party) {
    P = CLIPS.celebrate.fn(t - FIN.party, P, true);
    face = 'excited';
  }
  void A;
  return { P, face, faceOn: sm((t - FIN.face) / 0.6) };
}
function blinkAt(t) {
  // primer parpadeo y luego cada ~3 s
  const bl = [FIN.face + 0.9, FIN.face + 1.35];
  for (let k = FIN.face + 4; k < FIN.end + 60; k += 3.1) bl.push(k);
  for (const b of bl) if (t > b && t < b + 0.2) return Math.sin(((t - b) / 0.2) * Math.PI);
  return 0;
}
function confettiProp(L) {
  let p = L.props?.confetti;
  if (!p) {
    const n = 420;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const col = new Float32Array(n * 3);
    const pal = [0xff7a1f, 0x3fe8ff, 0xffd93d, 0xff4fa0, 0x7cff6b, 0xffffff].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const c = pal[i % pal.length]; col.set([c.r, c.g, c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    p = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    p.renderOrder = 960; p.frustumCulled = false; p.matrixAutoUpdate = false;
    p.userData.seed = [...Array(n)].map(() => [Math.random(), Math.random(), Math.random(), Math.random()]);
    L.prop('confetti', p);
  }
  return p;
}
function dimProp(L) {
  let m = L.props?.dim;
  if (!m) {
    m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: 0x02040a, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    m.renderOrder = 900; m.frustumCulled = false;
    L.prop('dim', m);
  }
  const cam = L.game.stage.camera;
  // siempre un poco más allá del plano cercano (que ahora crece con la distancia de la cámara)
  const d = Math.max(0.5, cam.near * 1.5);
  m.position.copy(cam.position).add(new THREE.Vector3(0, 0, -d).applyQuaternion(cam.quaternion));
  m.quaternion.copy(cam.quaternion);
  m.scale.setScalar(8 * d);
  return m;
}
const CEN = [0, 6.0, 0];
function finale(L, tl, dt) {
  const st = L.game.stage, rec = L.rec, t = tl.t;
  if (!tl.init) {
    tl.init = true;
    L.motor = 0; L.motorTarget = 0;
    tl.prop = floorProp(L, -CEN[1] - 0.004, 9);
    tl.D = new THREE.Matrix4().makeRotationY(-14 * D2R).multiply(T_(-CEN[0], -CEN[1], -CEN[2] + 1.0));
    // si venía corrido (repetición), la posición de partida es la del robot sin desplazar
    if (L._shift) {
      const W = new THREE.Matrix4().compose(tl.start.p, tl.start.q, new THREE.Vector3(1, 1, 1)).multiply(L._shift.clone().invert());
      const s = new THREE.Vector3(); W.decompose(tl.start.p, tl.start.q, s);
    }
    tl.A = newAnim();
  }
  // vitrina
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  tl.D.decompose(p, q, s);
  const k = smooth(Math.min(1, (t - 0.4) / 1.2));
  L.work.position.lerpVectors(tl.start.p, p, k);
  L.work.quaternion.slerpQuaternions(tl.start.q, q, k);
  L.work.updateMatrixWorld(true);
  rec.root.updateWorldMatrix(true, false);
  const F0 = rec.root.matrixWorld.clone();
  const SW = (pp) => new THREE.Vector3(...pp).applyMatrix4(F0);
  const fo = smooth(Math.min(1, (t - 1.0) / 0.8));
  tl.prop.visible = fo > 0.001;
  tl.prop.children[0].material.opacity = 0.92 * fo;
  tl.prop.children[1].material.opacity = fo;
  if (!ready(L)) return;
  const T0 = 0.6, td = t - T0;
  // pose: del armado (de pie) al reposo dormido, después el guion
  const fp = finalePose(Math.max(0, td), tl.A);
  let P = fp.P;
  if (td < 1.4) P = mixP(zero(), CROUCH, sm(td / 1.4));
  shiftWork(L, T_(P.bx, P.by, P.bz));
  const M = applyPose(L, P);
  const g = robotProps(L);
  g.visible = true;
  // núcleo: se enciende de a poco; pulso por el cuerpo; luces del taller bajan
  const coreK = sm((td - FIN.coreOn[0]) / (FIN.coreOn[1] - FIN.coreOn[0]));
  const pulse = td > FIN.pulse[0] && td < FIN.pulse[1] + 0.8 ? ((td - FIN.pulse[0]) / (FIN.pulse[1] - FIN.pulse[0])) * 5 : td >= FIN.pulse[1] + 0.8 ? -1 : -2;
  drawLights(L, g, M, { core: coreK, pulse: pulse === -2 ? 99 : pulse, joints: td > FIN.pulse[0] ? 1 : 0, t: td });
  if (pulse === -2) for (const [id] of JOINTS) byName(byName(g, 'glows'), id).visible = false;
  const dimK = win(td, FIN.dim[0], FIN.party + 0.6, 1.2);
  const dm = dimProp(L);
  dm.visible = dimK > 0.01;
  dm.material.opacity = 0.62 * dimK;
  // cara
  const A = tl.A;
  const tgt = FACES[fp.face] || FACES.neutral;
  for (const kk of FK) A.face[kk] += (tgt[kk] - A.face[kk]) * Math.min(1, dt * 6);
  const fm = byName(g, 'face');
  fm.matrix.copy(rec.root.matrixWorld).multiply(M.neck); fm.matrixWorldNeedsUpdate = true;
  fm.visible = fp.faceOn > 0.01;
  if (fm.visible) drawFace(fm, A.face, fp.faceOn * (0.85 + 0.15 * Math.min(1, Math.max(0, td - FIN.face - 0.3))), blinkAt(td));
  // confeti y luces de fiesta
  const cf = confettiProp(L);
  cf.visible = td > FIN.party - 0.2;
  if (cf.visible) {
    const ct = td - FIN.party + 0.2;
    const pos = cf.geometry.attributes.position;
    cf.userData.seed.forEach(([a, b2, c, d], i) => {
      const tt = (ct * (0.55 + d * 0.4) + a * 3) % 3;
      const r = 1.5 + 5 * b2;
      const ang = c * Math.PI * 2 + tt * 0.6;
      pos.setXYZ(i, Math.cos(ang) * r, 13.5 - tt * 4.6 + Math.sin(ct * 3 + i) * 0.1, Math.sin(ang) * r + 1.5);
    });
    pos.needsUpdate = true;
    cf.matrix.copy(F0); cf.matrixWorldNeedsUpdate = true;
    cf.material.opacity = sm(ct / 0.5);
  }
  // sonido
  const au = L.game.audio;
  if (au?.ok) {
    if (td > 0 && !tl.s0) { tl.s0 = true; au._noise(au.ctx.currentTime + 0.01, 0.5, 'lowpass', 140, 1, 0.22 * (au.volume ?? 1), 0.5); au.seatThunk?.(0.6); }
    if (td > FIN.coreOn[0] && !tl.s1) { tl.s1 = true; au._noise(au.ctx.currentTime + 0.01, 2.2, 'bandpass', 520, 6, 0.05 * (au.volume ?? 1), 2.0); }
    if (td > FIN.pulse[0] && !tl.s2) { tl.s2 = true; au._noise(au.ctx.currentTime + 0.01, 1.4, 'bandpass', 900, 4, 0.04 * (au.volume ?? 1), 1.3); }
    if (td > FIN.face && !tl.s3) { tl.s3 = true; au.seatThunk?.(0.25); }
    // pasos
    const wt = td - FIN.walk;
    const si = Math.floor(wt / 0.62 + 0.15);
    if (wt > 0 && si < WALK.length && si !== tl.step && (wt / 0.62) % 1 > 0.85) { tl.step = si; au._noise(au.ctx.currentTime + 0.005, 0.12, 'lowpass', 220, 1, 0.12 * (au.volume ?? 1), 0.12); }
    if (td > FIN.party && !tl.s4) { tl.s4 = true; au.seatThunk?.(0.5); }
  }
  // textos
  if (td > FIN.party && !tl.b3) { tl.b3 = true; L.game.ui.banner('¡CAMPAÑA COMPLETADA!', 'Ingeniería Avanzada · Robot humanoide'); }
  // cámara: cerca del núcleo, abre al encenderse la cara, sigue la caminata, se aleja en la fiesta
  const body = SW([P.bx, 8 + P.by, P.bz]);
  const coreW = SW([0, CORE[1] + P.by, 0.9 + P.bz]);
  const headW = new THREE.Vector3(...HC).applyMatrix4(rec.root.matrixWorld.clone().multiply(M.neck));
  let look, dist, yaw = 10, elev = 8;
  const fit = (r) => L._fitDist(r, 0.8);
  if (td < FIN.face) {
    const kk = sm((td - FIN.pulse[0]) / 2.5);
    look = coreW.clone().lerp(body, kk);
    dist = fit(1.6) + (fit(6.5) - fit(1.6)) * kk;
    yaw = 6 + td * 2;
  } else if (td < FIN.hands) {
    look = headW.clone().lerp(body, 0.35);
    dist = fit(4.2);
    yaw = 18 - (td - FIN.face) * 2;
    elev = 4;
  } else if (td < FIN.walk) {
    look = body.clone().lerp(headW, 0.3);
    dist = fit(5.6);
    yaw = 12 + (td - FIN.hands) * 2.5;
    elev = 10;
  } else if (td < FIN.party) {
    look = body.clone().lerp(headW, 0.25);
    dist = fit(6.2);
    yaw = 32 - Math.min(1, (td - FIN.walk) / 4) * 26;
    elev = 6;
  } else {
    const kk = sm((td - FIN.party) / 3);
    look = body;
    dist = fit(6.2) + (fit(9.5) - fit(6.2)) * kk;
    yaw = 6 + (td - FIN.party) * 7;
    elev = 6 + 10 * kk;
  }
  st.cine = { pos: L._orbit(yaw + 14, elev, dist, look), look, rate: 1.4, fov: 36 };
  if (st.camMode !== 'cine') st.setCamMode('cine');
  if (td > FIN.end && !tl.panel) { tl.panel = true; L.showResults(); }
}

// ----------------------------------------------------------------- Explorar
function exState(L) {
  if (!L.hum) L.hum = { A: newAnim(), face: null, auto: 0 };
  return L.hum;
}
function mechTick(L, dt, mu) {
  if (L.phase !== 'explore' || !ready(L)) return;
  const R = exState(L);
  const g = robotProps(L);
  // base sin desplazar (el cuerpo se mueve con shiftWork cada cuadro, sin acumular)
  const base = new THREE.Matrix4().compose(L.work.position, L.work.quaternion, L.work.scale);
  if (L._shift) base.multiply(L._shift.clone().invert());
  base.decompose(L.work.position, L.work.quaternion, L.work.scale);
  L.work.updateMatrixWorld(true);
  L._shift = null;
  const apart = !!mu && (mu.kG > 0 || mu.kA > 0 || mu.kGT > 0 || mu.kAT > 0 || !!mu.steps || !!mu.iso);
  if (apart) {
    applyPose(L, zero());
    g.visible = false;
    R.A = newAnim();
    return;
  }
  g.visible = true;
  const A = R.A;
  const P = animStep(A, dt);
  if (R.face) A.faceName = R.face; else if (!A.clip && !A.walk) A.faceName = 'neutral';
  shiftWork(L, T_(P.bx, P.by, P.bz));
  const M = applyPose(L, P);
  drawLights(L, g, M, { core: 1, pulse: -1, joints: 1, t: A.t });
  const fm = byName(g, 'face');
  L.rec.root.updateWorldMatrix(true, false);
  fm.matrix.copy(L.rec.root.matrixWorld).multiply(M.neck); fm.matrixWorldNeedsUpdate = true;
  fm.visible = true;
  drawFace(fm, A.face, 1, A.blink);
  if (L.props?.dim) L.props.dim.visible = false;
  if (L.props?.confetti) L.props.confetti.visible = false;
}
const view = (yaw, pitch, zoom) => (L) => { if (!L.ex) return; L.ex.yaw = yaw; L.ex.pitch = pitch; L.ex.zoomMul = zoom; L.ex.idle = 0; };
const act = (label, fn, on) => ({ label, fn, on });
const clipAct = (label, id) => act(label, (L) => { const A = exState(L).A; if (!A.walk) playClip(A, id); }, (L) => exState(L).A.clip === id);
const faceAct = (label, id) => act(label, (L) => { const R = exState(L); R.face = R.face === id ? null : id; }, (L) => exState(L).face === id);
const controls = {
  title: 'Robot humanoide',
  items: [],
  get: () => 0,
  set: () => {},
  actions: [
    { head: true, label: 'Animaciones' },
    clipAct('Saludar', 'wave'),
    act('Caminar', (L) => { const A = exState(L).A; if (A.walk || A.clip) return; startWalk(A, walkSteps(4, 1.0), { steps: walkSteps(4, 1.0, -1) }); }, (L) => !!exState(L).A.walk),
    clipAct('Celebrar', 'celebrate'),
    clipAct('Sorprenderse', 'surprise'),
    clipAct('Posar', 'pose'),
    clipAct('Mirar alrededor', 'look'),
    clipAct('Mirar sus manos', 'hands'),
    clipAct('Pulgar arriba', 'thumbs'),
    act('Volver a reposo', (L) => { const R = exState(L); R.A.clip = null; R.face = null; }),
    { head: true, label: 'Expresiones' },
    faceAct('Neutral', 'neutral'), faceAct('Feliz', 'happy'), faceAct('Sorpresa', 'surprised'),
    faceAct('Guiño', 'wink'), faceAct('Pensando', 'thinking'), faceAct('Emoción', 'excited'),
    { head: true, label: 'Vistas' },
    act('Frente', view(0, 8, 0.9)), act('Lado', view(90, 8, 0.9)), act('Espalda', view(180, 8, 0.9)), act('Núcleo', view(8, 6, 0.42)),
    act('Repetir el final', (L) => L.replayFinal()),
  ],
  hint: 'Las animaciones vuelven solas al reposo. Usá Rayos X para ver la estructura sin carcasas.',
};

// ----------------------------------------------------------------- definición del nivel
const S = (id, name, make, host, socket, asm) => ({ id, name, make, host: asm ? { asm, part: host, socket } : { part: host, socket } });
const SUB = (id, name, sub, host, socket, asm) => ({ id, name, sub, host: asm ? { asm, part: host, socket } : { part: host, socket } });
const LS_ = [1, -1];
const COVERS = [
  { asm: 'A', part: 'chest' }, { asm: 'A', part: 'backP' }, { asm: 'A', part: 'abd' }, { asm: 'A', part: 'pelCov' },
  ...LS_.flatMap((s) => {
    const k = s > 0 ? 'L' : 'R';
    return [{ asm: 'A', part: `thP${k}` }, { asm: 'A', part: `knC${k}` }, { asm: 'A', part: `shP${k}` }, { asm: 'A', part: `uaG${k}` }, { asm: 'A', part: `faG${k}` }, { asm: 'A', part: `cap${k}` }];
  }),
  { asm: 'H', part: 'back' }, { asm: 'H', part: 'sideL' }, { asm: 'H', part: 'sideR' }, { asm: 'H', part: 'fore' }, { asm: 'H', part: 'visor' },
];
export const HUMANOIDE = {
  id: 'humanoid',
  workshop: 'avanzada',
  name: 'Robot humanoide',
  subtitle: 'El proyecto final: esqueleto articulado, manos con dedos, cara expresiva y un núcleo de energía.',
  doneTitle: '¡ROBOT HUMANOIDE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Robot humanoide', root: pelvis, zoom: 1.9,
      steps: [
        // 1 · estructura central
        S('hipML', 'Soporte de cadera izquierdo', hipMount(1), 'root', 'hipL'),
        S('hipMR', 'Soporte de cadera derecho', hipMount(-1), 'root', 'hipR'),
        S('ctl', 'Módulo de control', ctlModule, 'root', 'ctl'),
        S('bat', 'Batería de cadera', hipBattery, 'root', 'bat'),
        S('waist', 'Rotor de cintura', waistRot, 'root', 'waist'),
        S('spine', 'Columna', spine, 'waist', 'spine'),
        S('lumb', 'Actuador lumbar', lumbar, 'spine', 'lumb'),
        S('frame', 'Marco del torso', frame, 'spine', 'frame'),
        S('shSL', 'Soporte de hombro izquierdo', shoulderSup(1), 'frame', 'shL'),
        S('shSR', 'Soporte de hombro derecho', shoulderSup(-1), 'frame', 'shR'),
        S('neckS', 'Soporte del cuello', neckSup, 'frame', 'neck'),
        // 2 · cadera y piernas
        S('hipMotL', 'Motor de cadera izquierdo', hipMotor(1), 'hipML', 'mot'),
        S('hipRotL', 'Rotor de cadera izquierdo', hipRot(1), 'hipML', 'rot'),
        SUB('legL', 'Pierna izquierda', LEG_SUB(1), 'hipRotL', 'leg'),
        S('hipMotR', 'Motor de cadera derecho', hipMotor(-1), 'hipMR', 'mot'),
        S('hipRotR', 'Rotor de cadera derecho', hipRot(-1), 'hipMR', 'rot'),
        SUB('legR', 'Pierna derecha', LEG_SUB(-1), 'hipRotR', 'leg'),
        // 3 · torso y sistemas internos
        SUB('int', 'Sistemas internos', INT_SUB, 'frame', 'int'),
        S('fan', 'Ventilador', fan, 'frame', 'fan'),
        S('heat', 'Disipador', heatsink, 'frame', 'heat'),
        // 4 · brazos
        S('shRotL', 'Rotor de hombro izquierdo', shoulderRot(1), 'shSL', 'rot'),
        SUB('armL', 'Brazo izquierdo', ARM_SUB(1), 'shRotL', 'arm'),
        S('shRotR', 'Rotor de hombro derecho', shoulderRot(-1), 'shSR', 'rot'),
        SUB('armR', 'Brazo derecho', ARM_SUB(-1), 'shRotR', 'arm'),
        // 5 · manos
        SUB('handL', 'Mano izquierda', HAND_SUB(1), 'wrist', 'hand', 'AL'),
        SUB('handR', 'Mano derecha', HAND_SUB(-1), 'wrist', 'hand', 'AR'),
        // 6 · cabeza
        S('neckRot', 'Rotor del cuello', neckRot, 'neckS', 'rot'),
        SUB('head', 'Cabeza', HEAD_SUB, 'neckRot', 'head'),
        // 7 · paneles y acabado
        S('abd', 'Panel del abdomen', abdomen, 'spine', 'abd'),
        S('backP', 'Placa de la espalda', backPlate, 'frame', 'back'),
        S('chest', 'Placa del pecho', chestPlate, 'frame', 'chest'),
        S('pelCov', 'Cubierta de cadera', pelvisCover, 'root', 'cov'),
        ...LS_.flatMap((s) => {
          const k = s > 0 ? 'L' : 'R', lg = s > 0 ? 'LL' : 'LR', ar = s > 0 ? 'AL' : 'AR';
          return [
            S(`thP${k}`, `Panel del muslo ${sideM(s)}`, thighPanel(s), 'root', 'panel', lg),
            S(`knC${k}`, `Rodillera ${side(s)}`, kneeCap(s), 'shin', 'cap', lg),
            S(`shP${k}`, `Panel de la tibia ${side(s)}`, shinPanel(s), 'shin', 'panel', lg),
            S(`uaG${k}`, `Protector del brazo ${sideM(s)}`, upperGuard(s), 'root', 'guard', ar),
            S(`faG${k}`, `Protector del antebrazo ${sideM(s)}`, foreGuard(s), 'fore', 'guard', ar),
            S(`cap${k}`, `Hombrera ${side(s)}`, shoulderCap(s), `shRot${k}`, 'cap'),
          ];
        }),
        // 8 · activación
        S('core', 'Núcleo de energía', core, 'house', 'core', 'I'),
      ],
    },
  ],
  xray: COVERS,
  xrayUntil: 0,
  finale,
  mechTick,
  controls,
  exploreMotor: 0,
  shots: { center: [0, 6.2, 0] },
  thumb: { yaw: 24, pitch: 10 },
  tour: [
    { asm: 'A', title: 'Estructura central', sub: 'Pelvis, cintura, columna y marco del torso', from: [6, 8, 9], look: [0, 7, 0], xray: true, dur: 4 },
    { asm: 'LL', title: 'Piernas', sub: 'Cadera, rodilla y tobillo con sus motores', from: [7, 3, 7], look: [0.9, 2.4, 0], xray: true, dur: 4 },
    { asm: 'I', title: 'Sistemas internos', sub: 'Núcleo, placa, batería y sensor de equilibrio', from: [2, 9, 6], look: [0, 8.1, 0.3], xray: true, dur: 4 },
    { asm: 'HL', title: 'Manos', sub: 'Cuatro dedos de dos falanges y pulgar', from: [5, 3.5, 3], look: [2, 3.1, 0], dur: 4 },
    { asm: 'H', title: 'Cabeza', sub: 'Visor, LEDs, procesador y sensores', from: [3, 12, 6], look: [0, 11.2, 0], dur: 4 },
  ],
};
// herramientas del banco: el robot mide ~12 unidades (≈ 1,5 m), las herramientas van a su escala.
// Soportes, motores y marcos con Allen; placas y paneles atornillados; lo que
// calza o se enchufa (dedos, LEDs, visor, batería, núcleo), sin herramienta.
HUMANOIDE.toolScale = 0.45;
HUMANOIDE.toolOpts = { frame: { allen: { follow: 0.65 } } }; // el marco del torso es grande: la cámara se arrima a cada tornillo
outfit(HUMANOIDE, {
  hipML: 'allen', hipMR: 'allen', ctl: 'screws', spine: 'allen', lumb: 'allen', frame: 'allen',
  shSL: 'allen', shSR: 'allen', neckS: 'allen',
  hipMotL: 'allen', hipMotR: 'allen',
  mot: 'allen', shin: 'allen', pist: 'oil', foot: 'allen', toe: 'screws', heel: 'screws',
  house: 'allen', board: 'screws', imu: 'screws', reg: 'screws',
  fan: 'screws', heat: 'screws', fore: 'screws', wmot: 'allen', back: 'screws', sideL: 'screws', sideR: 'screws',
  abd: 'screws', backP: 'screws', chest: 'screws', pelCov: 'screws',
  thPL: 'screws', thPR: 'screws', shPL: 'screws', shPR: 'screws', uaGL: 'screws', uaGR: 'screws', faGL: 'screws', faGR: 'screws', capL: 'screws', capR: 'screws',
}, { fallback: 'none', view: { fit: 1.55, axis: [0.25, 0.62, 0.74], axisSide: [0.25, 0.62, 0.74], axisTop: [0.15, 0.62, 0.77], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 90 } });

export const _humanoidMath = { legIK, LT, LS, HY, KY, AY, CX, FIN, CLIPS, FACES, walkSteps, gaitAt, gaitPlan };
