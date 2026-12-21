// NIVEL 2 — MOTOR V8 MECÁNICO
//
// Marco de la máquina terminada (M): X = eje del cigüeñal (adelante = +X, lado de los accesorios),
// Y = arriba, Z = costado. Banco izquierdo (L) del lado z < 0, derecho (R) del lado z > 0, a 90°.
// Cada banco tiene su marco (x, s, w): s = a lo largo del cilindro (desde el eje del cigüeñal),
// w = X × d. Todas las piezas se dibujan en M (o en el marco de su banco) y se corren para que su
// enchufe quede en el origen: así las posiciones finales salen de las mismas medidas.
//
// Medidas clave (verificadas por cálculo con tools/v8-check.mjs):
//   manivela r = 0.9 · biela L = 3.0 · pistón: corona a +0.75 del bulón, falda a -0.45
//   PMS: corona en s = 4.65 (la junta está en s = 5.0) · PMI: falda en s = 1.65 (camisa desde 1.6)
//   bielas a ±0.34 del centro del muñón (ancho 0.52) · contrapesos/brazos a ±0.64..0.90

import * as THREE from 'three';
import { PartBuilder, COL, circlePts, roundRectPts, hull, frameMatrix } from '../parts.js';
import { outfit } from './carpentry/tools.js';
import './appliances/tools.js';
import './mechanics/tools.js';

const c = Math.SQRT1_2, D2R = Math.PI / 180;
const X = [1, 0, 0], NX = [-1, 0, 0], Y = [0, 1, 0], NY = [0, -1, 0], Z = [0, 0, 1], NZ = [0, 0, -1];
const SD = 0.44; // profundidad de zócalo (bosses: SD * s)

// ----------------------------------------------------------------- ayudas de dibujo
const mat = (...cols) => new THREE.Matrix4().makeBasis(...cols.map((v) => new THREE.Vector3(...v)));
const shift = (P) => new THREE.Matrix4().makeTranslation(-P[0], -P[1], -P[2]);
/** marco para contornos en (y, z) con espesor a lo largo de x (placas perpendiculares al cigüeñal) */
const FYZ = mat(Y, Z, X);
/** dentro de un banco: contorno en (x, -w), espesor a lo largo de s */
const FS = mat(X, NZ, Y);
/** dentro de un banco: contorno en (s, w), espesor a lo largo de x */
const FX = mat(Y, Z, X);

/** Copia lo dibujado en un constructor auxiliar al constructor b, a través de la matriz M. */
function draw(b, M, fn) {
  const t = new PartBuilder();
  t._plugColor = b._plugColor;
  fn(t);
  for (const [g, col] of t.items) { g.applyMatrix4(M); b.items.push([g, col]); }
  for (const g of t.glassItems) { g.applyMatrix4(M); b.glassItems.push(g); }
  for (const [id, s] of Object.entries(t.sockets)) b.sockets[id] = { ...s, matrix: M.clone().multiply(s.matrix) };
  for (const [id, s] of Object.entries(t.plugs)) b.plugs[id] = { ...s, matrix: M.clone().multiply(s.matrix) };
  return b;
}

/** Pieza con su enchufe en P (marco M), dibujada en M o en el marco `frame`. */
function partAt(P, n, ref, pattern, s, color, fn, meta, frame = null) {
  const b = new PartBuilder({ n, ref, pattern, s }).plugColorFor(color);
  draw(b, frame ? shift(P).multiply(frame) : shift(P), fn);
  return b.build(meta);
}

/** Malla hija que comparte el marco local de su pieza (válvulas, botadores, bulón). */
function childAt(P, n, ref, color, fn, frame = null) {
  const b = new PartBuilder({ n, ref, pattern: 'mono', s: 1, virtual: true, rimPts: [[0, 0]] });
  draw(b, frame ? shift(P).multiply(frame) : shift(P), fn);
  return b.build({ name: 'detalle' });
}

const ring = (r, n, cy, cz) => circlePts(r, n).map(([a, b]) => [cy + a, cz + b]);
const circlesHull = (list, extra = 0, n = 40) => hull(list.flatMap(([y, z, r]) => ring(r + extra, n, y, z)));

// ----------------------------------------------------------------- medidas
const PX = [-4.5, -1.5, 1.5, 4.5];
const PH = [0, 90, 270, 180];
const RC = 0.9, LROD = 3.0;
const PIN_S = 3.0; // bulón en el marco de la biela
const BANKS = {
  L: { id: 'L', d: [0, c, -c], w: [0, c, c], ang: -45, inn: 1, xo: -0.35, xm: 5.55, xft: [5.0, 5.3], name: 'izquierda' },
  R: { id: 'R', d: [0, c, c], w: [0, -c, c], ang: 45, inn: -1, xo: 0.35, xm: -5.55, xft: [5.5, 5.8], name: 'derecha' },
};
for (const k of ['L', 'R']) BANKS[k].M = mat(X, BANKS[k].d, BANKS[k].w);
const bp = (B, p) => new THREE.Vector3(...p).applyMatrix4(B.M).toArray();
const bv = (B, v) => new THREE.Vector3(...v).transformDirection(B.M).toArray();
const xcOf = (B, i) => PX[i] + B.xo;
/** boss del escape: entre las lumbreras de los cilindros 2 y 3 */
const exhX = (B) => (xcOf(B, 1) + xcOf(B, 2)) / 2 + 0.3;

// cabeza
const VX = 0.3; // válvulas a ±VX del centro del cilindro
const S_DECK = 5.0, S_HEAD0 = 5.1, S_HEAD1 = 6.0;
const CAM_X0 = -5.34;
const S_CAM = 6.71, CAM_E = 0.12, CAM_R0 = 0.24, TOWER_TOP = 7.2;
// distribución (marco M, plano y-z)
const CAM_YZ = (B) => [S_CAM * B.d[1], S_CAM * B.d[2]];
const TENS = [1.83, -2.89], IDLER = [1.83, 2.89];
const TB_X = [7.3, 7.6];
const timingCircles = (rOff = 0) => [[0, 0, 0.6 + rOff], [...CAM_YZ(BANKS.L), 1.2 + rOff], [...CAM_YZ(BANKS.R), 1.2 + rOff], [...TENS, 0.45 + rOff], [...IDLER, 0.45 + rOff]];
// accesorios (marco M, plano y-z)
const ACC = { crank: [0, 0, 0.9], tens: [1.5, -1.8, 0.45], idler: [3.6, -1.8, 0.45], pump: [4.6, 0, 0.8], alt: [2.6, 2.3, 0.5] };
const AB_X = [8.93, 9.17];
const accCircles = (rOff = 0) => Object.values(ACC).map(([y, z, r]) => [y, z, r + rOff]);

// válvulas: ángulo de leva (rad) para cada válvula de cada cilindro
function valvePhases(B, i) {
  const tdc = B.ang - PH[i];
  const start = tdc + (B.id === 'R' ? 360 : 0);
  return { intake: (-(start + 100) / 2) * D2R, exhaust: (-(start + 620) / 2) * D2R };
}

// ----------------------------------------------------------------- A · BLOQUE Y CIGÜEÑAL
const NOTCH_TOP = 0.85, COJ_TOP = NOTCH_TOP - SD * 0.4;
const TAPA_TOP = -1.6 - SD * 0.4, TAPA_BOT = -2.08;
const CARTER_TOP = TAPA_BOT - SD * 0.6;
const CARTER_BOT = -3.9, STAND_TOP = CARTER_BOT - SD * 0.6;
const VALLEY_TOP = 2.5 + SD * 0.6;
const PLATES = [-6.5, 0, 6.5];

const slotOutline = () => [[-1.28, -1.6], [-1.28, 0], [-0.75, 0], [-0.75, NOTCH_TOP], [0.75, NOTCH_TOP], [0.75, 0], [1.28, 0], [1.28, -1.6]];
// contornos en (z, y) -> slab('x') usa [u, v] = [-z, y]
const zy2uv = (pts) => pts.map(([z, y]) => [-z, y]);
function endPlateOutline() {
  return [[-2.7, -1.6], ...slotOutline(), [2.7, -1.6], [2.7, 0.3], [4.42, 2.65], [2.65, 4.42], [0, 1.77], [-2.65, 4.42], [-4.42, 2.65], [-2.7, 0.3]];
}
function midPlateOutline() {
  return [[-2.7, -1.6], ...slotOutline(), [2.7, -1.6], [2.7, 0.25], [1.84, 0.28], [0.28, 1.84], [0.95, 2.5], [-0.95, 2.5], [-0.28, 1.84], [-1.84, 0.28], [-2.7, 0.25]];
}

function blockRoot() {
  const b = new PartBuilder();
  // placas: trasera, central y delantera (la delantera lleva los zócalos de la distribución)
  b.slab('x', zy2uv(endPlateOutline()), -7.0, -6.0, COL.blue);
  b.slab('x', zy2uv(midPlateOutline()), -0.5, 0.5, COL.blue);
  b.slab('x', zy2uv(endPlateOutline()), 6.0, 7.0, COL.blue, {
    sockets: [
      { id: 'front', at: [7, -0.9, 2.0], ref: Y, pattern: 'key3', s: 0.5 },
      { id: 'tensor', at: [7, TENS[0], TENS[1]], ref: Y, pattern: 'duo', s: 0.4 },
      { id: 'idler', at: [7, IDLER[0], IDLER[1]], ref: Y, pattern: 'tri', s: 0.4 },
    ],
  });
  // bosses: cojinetes (techo de la muesca), tapas (abajo) y el valle (admisión)
  const cojPat = ['duo', 'key2', 'mono'], tapPat = ['mono', 'key3', 'key2'];
  PLATES.forEach((xp, i) => {
    b.boss(`coj${i}`, [xp, COJ_TOP, 0], NY, X, cojPat[i], 0.4, COL.navy, { embed: 0.25, R: 0.4 });
    b.boss(`tapa${i}`, [xp, TAPA_TOP, 1.75], NY, X, tapPat[i], 0.4, COL.navy, { embed: 0.25, R: 0.4 });
  });
  b.boss('valley', [0, VALLEY_TOP, 0], Y, X, 'key2', 0.6, COL.navy, { embed: 0.25 });
  // franjas de color en las placas
  for (const xp of PLATES) b.box([xp, -1.45, -2.0], [1.02, 0.12, 0.9], COL.orange, 0.04);
  // bancos: camisas, cubierta (deck) y paneles de vidrio
  for (const B of [BANKS.L, BANKS.R]) {
    draw(b, B.M, (t) => {
      for (let i = 0; i < 4; i++) t.tube('y', 0.85, 0.95, 1.6, 4.5, COL.steel, { center: [xcOf(B, i), 0, 0], seg: 48 });
      const lo = B.id === 'L' ? -5.95 : -5.12, hi = B.id === 'L' ? 5.12 : 5.95;
      const outline = [[lo, -1.25], [hi, -1.25], [hi, 1.25], [lo, 1.25]];
      const holes = [0, 1, 2, 3].map((i) => circlePts(0.95, 40, xcOf(B, i), 0));
      t.holedPlateIn(outline, holes, 4.5, S_DECK, FS, COL.navy);
      const blo = B.id === 'L' ? 5.12 : -5.95, bhi = B.id === 'L' ? 5.95 : -5.12;
      t.slab('y', [[blo, -1.25], [bhi, -1.25], [bhi, 1.25], [blo, 1.25]], 4.5, S_DECK, COL.navy, {
        sockets: [{ id: `deck${B.id}`, at: [B.xm, S_DECK, -B.inn * 0.62], ref: X, pattern: 'key3', s: 0.4 }],
      });
      for (const sw of [-1, 1]) t.box([0, 3.05, sw * 1.195], [11.84, 2.86, 0.05], 'glass', 0.02); // más corto que sus marcos: las puntas no titilan
      // marcos de los vidrios
      for (const sw of [-1, 1]) for (const ss of [1.66, 4.44]) t.box([0, ss, sw * 1.195], [11.9, 0.1, 0.09], COL.white, 0.03);
    });
  }
  // cigüeñal: zócalo virtual (entra desde abajo), correa de distribución: zócalo virtual
  b.virtualSocket('crank', [0, 0, 0], NY, X, 'mono', roundRectPts(15.6, 2.7, 0.3));
  b.virtualSocket('tbelt', [TB_X[0], 0, 0], X, Y, 'mono', circlesHull(timingCircles(0.12)));
  return b.build({ name: 'Bloque del motor', sym: 360 });
}

function cojinete(i) {
  const xp = PLATES[i];
  const pat = ['duo', 'key2', 'mono'][i];
  return partAt([xp, COJ_TOP, 0], NY, X, pat, 0.4, COL.yellow, (t) => {
    const arc = [];
    for (let k = 0; k <= 20; k++) { const a = Math.PI - (k / 20) * Math.PI; arc.push([0.47 * Math.sin(a), 0.47 * Math.cos(a)]); }
    const yz = [[0, 0.72], [COJ_TOP, 0.72], [COJ_TOP, -0.72], [0, -0.72], ...arc];
    t.prismIn(yz, xp - 0.48, xp + 0.48, FYZ, COL.yellow, 0.03);
  }, { name: 'Cojinete de bancada', sym: 180 });
}

function tapa(i) {
  const xp = PLATES[i];
  const pat = ['mono', 'key3', 'key2'][i];
  return partAt([xp, TAPA_TOP, 1.75], NY, X, pat, 0.4, COL.orange, (t) => {
    const arc = [];
    for (let k = 0; k <= 20; k++) { const a = -(k / 20) * Math.PI; arc.push([Math.min(-0.02, 0.47 * Math.sin(a)), 0.47 * Math.cos(a)]); }
    const yz = [[TAPA_BOT, -1.2], [TAPA_BOT, 2.15], [TAPA_TOP, 2.15], [TAPA_TOP, 1.2], [-0.02, 1.2], ...arc, [-0.02, -1.2]];
    t.prismIn(yz, xp - 0.48, xp + 0.48, FYZ, COL.orange, 0.04);
    if (i === 1) t.boss('carter', [xp, CARTER_TOP, 0], NY, X, 'key2', 0.6, COL.orange, { embed: 0.2 });
    t.box([xp, TAPA_BOT + 0.15, 1.75], [0.5, 0.1, 0.5], COL.ink, 0.03);
  }, { name: 'Tapa de bancada', sym: 0 });
}

function crankRoot() {
  const b = new PartBuilder();
  // muñones de bancada
  for (const [x0, x1] of [[-7.03, -5.38], [-3.62, -2.38], [-0.62, 0.62], [2.38, 3.62], [5.38, 7.03]]) {
    b.lathe('x', [[0, x0], [0.45, x0], [0.45, x1], [0, x1]], COL.steel, { seg: 32 });
  }
  PX.forEach((px, i) => {
    const a = PH[i] * D2R;
    const py = RC * Math.cos(a), pz = RC * Math.sin(a);
    // muñón de biela
    b.lathe('x', [[0, px - 0.66], [0.4, px - 0.66], [0.4, px + 0.66], [0, px + 0.66]], COL.steel, { seg: 32, center: [0, py, pz] });
    // brazos: muñón + contrapeso
    const arm = hull([...ring(0.62, 32, 0, 0), ...ring(0.5, 32, py, pz)]);
    const cw = [];
    for (let k = 0; k <= 16; k++) { const t = a + Math.PI + ((k / 16 - 0.5) * 110) * D2R; cw.push([1.2 * Math.cos(t), 1.2 * Math.sin(t)]); }
    const counter = hull([...cw, ...ring(0.62, 24, 0, 0)]);
    for (const [x0, x1] of [[px - 0.9, px - 0.64], [px + 0.64, px + 0.9]]) {
      b.prismIn(arm, x0, x1, FYZ, COL.white, 0.04);
      b.prismIn(counter, x0 + 0.01, x1 - 0.01, FYZ, COL.navy, 0.04);
    }
    // zócalos virtuales de las bielas (izquierda y derecha del muñón)
    for (const [bk, dx] of [['L', -0.34], ['R', 0.34]]) {
      b.virtualSocket(`pin${bk}${i}`, [px + dx, py, pz], [0, -Math.cos(a), -Math.sin(a)], X, 'mono', roundRectPts(0.52, 1.2, 0.2));
    }
  });
  // bosses de los extremos: trasero (brida) y delantero (piñón)
  b.boss('rear', [-7.03 - SD * 0.5, 0, 0], NX, Y, 'tri', 0.5, COL.steel, { embed: 0.01 });
  b.boss('nose', [7.03 + SD * 0.35, 0, 0], X, Y, 'quad', 0.35, COL.steel, { embed: 0.1, R: 0.4 });
  b.virtualPlug('mount', [0, 0, 0], NY, X, 'mono', roundRectPts(15.6, 2.7, 0.3));
  return b.build({ name: 'Cigüeñal', sym: 0 });
}

function pinion() {
  const x0 = 7.03 + SD * 0.35;
  return partAt([x0, 0, 0], X, Y, 'quad', 0.35, COL.yellow, (t) => {
    t.lathe('x', [[0.3, x0], [0.74, x0], [0.74, x0 + 0.06], [0.3, x0 + 0.06]], COL.navy);
    t.lathe('x', [[0, x0 + 0.06], [0.6, x0 + 0.06], [0.6, 7.68], [0.5, 7.72], [0, 7.72]], COL.yellow, { seg: 48 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; t.lathe('x', [[0, 7.715], [0.08, 7.715], [0.08, 7.725], [0, 7.725]], COL.ink, { seg: 12, center: [0, 0.32 * Math.cos(a), 0.32 * Math.sin(a)] }); }
  }, { name: 'Piñón de distribución', sym: 90 });
}

const BRIDA_X = -7.03 - SD * 0.5;
function crankFlange() {
  return partAt([BRIDA_X, 0, 0], NX, Y, 'tri', 0.5, COL.steel, (t) => {
    t.lathe('x', [[0, BRIDA_X - 0.3], [0.9, BRIDA_X - 0.3], [0.9, BRIDA_X], [0, BRIDA_X]], COL.steel, { seg: 48 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; t.lathe('x', [[0, BRIDA_X - 0.31], [0.09, BRIDA_X - 0.31], [0.09, BRIDA_X - 0.29], [0, BRIDA_X - 0.29]], COL.ink, { seg: 12, center: [0, 0.68 * Math.cos(a), 0.68 * Math.sin(a)] }); }
    t.boss('rear', [BRIDA_X - 0.3 - SD * 0.5, 0, 0], NX, Y, 'hex', 0.5, COL.steel, { embed: 0.1 });
  }, { name: 'Brida del volante', sym: 60 });
}

const FLY_X = BRIDA_X - 0.3 - SD * 0.5;
function flywheel() {
  return partAt([FLY_X, 0, 0], NX, Y, 'hex', 0.5, COL.navy, (t) => {
    t.lathe('x', [[0.3, FLY_X - 0.3], [1.86, FLY_X - 0.3], [1.86, FLY_X], [0.3, FLY_X]], COL.navy, { seg: 72 });
    const teeth = [];
    for (let k = 0; k < 96; k++) { const a = (k / 96) * Math.PI * 2; const r = k % 2 ? 1.93 : 2.0; teeth.push([r * Math.cos(a), r * Math.sin(a)]); }
    t.prismIn(teeth, FLY_X - 0.27, FLY_X - 0.03, FYZ, COL.steel, 0.01);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3; t.lathe('x', [[0, FLY_X - 0.31], [0.16, FLY_X - 0.31], [0.16, FLY_X - 0.29], [0, FLY_X - 0.29]], COL.orange, { seg: 16, center: [0, 1.2 * Math.cos(a), 1.2 * Math.sin(a)] }); }
  }, { name: 'Volante', sym: 60 });
}

function carter() {
  return partAt([0, CARTER_TOP, 0], NY, X, 'key2', 0.6, COL.navy, (t) => {
    t.box([0, CARTER_BOT + 0.1, 0], [14.0, 0.2, 5.4], COL.navy, 0.08);
    for (const sz of [-1, 1]) t.box([0, (CARTER_BOT + 0.2 - 1.62) / 2, sz * 2.55], [14.0, -1.62 - CARTER_BOT - 0.2, 0.3], COL.navy, 0.08);
    for (const sx of [-1, 1]) t.box([sx * 6.875, (CARTER_BOT + 0.2 + CARTER_TOP - 0.02) / 2, 0], [0.25, CARTER_TOP - 0.02 - CARTER_BOT - 0.2, 4.8], COL.navy, 0.06);
    t.box([0, (CARTER_BOT + 0.2 + CARTER_TOP) / 2, 0], [0.8, CARTER_TOP - CARTER_BOT - 0.2, 0.8], COL.navy, 0.06);
    for (const sz of [-1, 1]) t.box([0, -1.75, sz * 2.71], [13.4, 0.1, 0.04], COL.orange, 0.02);
    t.boss('stand', [0, STAND_TOP, 0], NY, X, 'duo', 0.6, COL.navy, { embed: 0.15 });
  }, { name: 'Cárter', sym: 0 });
}

// ----------------------------------------------------------------- B · PISTONES Y BIELAS
const SET_TOP = 3.48; // tope del boss del bulón (marco de la biela)
function rodRoot(pattern) {
  const b = new PartBuilder();
  b.tube('x', 0.41, 0.6, -0.26, 0.26, COL.steel, { seg: 40 });
  b.box([0, -0.62, 0], [0.5, 0.14, 1.0], COL.steel, 0.05);
  b.box([0, 1.65, 0], [0.3, 2.2, 0.3], COL.steel, 0.08);
  b.tube('x', 0.14, 0.24, -0.18, 0.18, COL.steel, { seg: 32, center: [0, PIN_S, 0] });
  b.box([0, 1.65, 0.152], [0.12, 1.6, 0.01], COL.ink, 0.004);
  b.virtualPlug('mount', [0, 0, 0], Y, X, 'mono', roundRectPts(0.52, 1.2, 0.2));
  b.sockets.top = { matrix: frameMatrix([0, SET_TOP, 0], Y, X), pattern, s: 0.45 };
  const m = b.build({ name: 'Biela', sym: 0 });
  // portabulón: gira con el pistón (el pistón siempre queda alineado con su cilindro)
  const pb = new PartBuilder();
  pb.lathe('x', [[0, -0.55], [0.13, -0.55], [0.13, 0.55], [0, 0.55]], COL.steel, { seg: 24, center: [0, PIN_S, 0] });
  for (const sx of [-1, 1]) pb.box([sx * 0.375, 3.08, 0], [0.35, 0.36, 0.44], COL.white, 0.05);
  pb.box([0, 3.28, 0], [1.1, 0.04, 0.56], COL.white, 0.015);
  pb.boss('top', [0, SET_TOP, 0], Y, X, pattern, 0.45, COL.white, { embed: 0.02, R: 0.44 });
  const pin = pb.build({ name: 'Portabulón' });
  m.add(pin);
  m.userData.pinBlock = pin;
  return m;
}

function piston(pattern) {
  return partAt([0, SET_TOP, 0], Y, X, pattern, 0.45, COL.white, (t) => {
    t.lathe('y', [[0, SET_TOP], [0.83, SET_TOP], [0.83, PIN_S + 0.72], [0.8, PIN_S + 0.75], [0, PIN_S + 0.75]], COL.white, { seg: 48 });
    t.tube('y', 0.7, 0.83, PIN_S - 0.45, SET_TOP + 0.01, COL.white, { seg: 48 });
    for (const y of [3.56, 3.63]) t.tube('y', 0.79, 0.834, y - 0.015, y + 0.015, COL.ink, { seg: 48, c: 0.004 });
    t.tube('y', 0.79, 0.834, 3.665, 3.695, COL.orange, { seg: 48, c: 0.004 });
  }, { name: 'Pistón', sym: 360 });
}

const SETS = [];
['L', 'R'].forEach((bk) => PX.forEach((px, i) => {
  const B = BANKS[bk];
  SETS.push({ id: `P${bk}${i}`, bank: bk, i, x: px + (bk === 'L' ? -0.34 : 0.34), phi: PH[i] * D2R, ang: B.ang * D2R, crank: B.ang + 180 - PH[i] });
}));
const SET_PATTERNS = ['quad', 'tri', 'hex', 'duo'];
const setOrder = [0, 4, 1, 5, 2, 6, 3, 7].map((k) => SETS[k]);
const setStep = (S) => {
  const pat = SET_PATTERNS[(S.i + (S.bank === 'R' ? 2 : 0)) % 4];
  return {
    id: S.id,
    sub: {
      id: S.id, kind: 'set', name: 'Pistón y biela', root: () => rodRoot(pat), mount: { part: 'root', plug: 'mount' },
      steps: [{ id: 'piston', name: 'Pistón', make: () => piston(pat), host: { part: 'root', socket: 'top' } }],
    },
    host: { asm: 'A1', part: 'root', socket: `pin${S.bank}${S.i}` },
    attachTo: { asm: 'A', part: 'root' },
    crank: S.crank,
  };
};

// ----------------------------------------------------------------- C · CULATAS Y DISTRIBUCIÓN
// boca de la tapa de válvulas sobre la torre delantera; en la culata derecha un poco más atrás, así el
// tope no asoma por el frente de la tapa (la tapa termina en x 5.95)
const coverX = (B) => (B.id === 'R' ? 5.55 : (B.xft[0] + B.xft[1]) / 2);
function towerXs(B) {
  const xs = [];
  for (let i = 0; i < 3; i++) { const m = (xcOf(B, i) + xcOf(B, i + 1)) / 2; xs.push([m - 0.15, m + 0.15]); }
  xs.push(B.xft);
  return xs;
}

function headRoot(bk) {
  const B = BANKS[bk];
  const b = new PartBuilder();
  draw(b, B.M, (t) => {
    const out = -B.inn;
    const lo = B.id === 'L' ? -5.95 : -5.12, hi = B.id === 'L' ? 5.12 : 5.95;
    const holes = [];
    for (let i = 0; i < 4; i++) for (const dx of [-VX, VX]) holes.push(circlePts(0.1, 16, xcOf(B, i) + dx, 0));
    t.holedPlateIn([[lo, -1.25], [hi, -1.25], [hi, 1.25], [lo, 1.25]], holes, S_HEAD0, S_HEAD1, FS, COL.navy);
    const blo = B.id === 'L' ? 5.12 : -5.95, bhi = B.id === 'L' ? 5.95 : -5.12;
    t.slab('y', [[blo, -1.25], [bhi, -1.25], [bhi, 1.25], [blo, 1.25]], S_HEAD0, S_HEAD1, COL.navy, {
      sockets: [
        { id: 'gasket', at: [B.xm, S_HEAD0, B.inn * 0.62], face: 'bottom', ref: X, pattern: 'key2', s: 0.4 },
        { id: 'springs', at: [B.xm, S_HEAD1, B.inn * 0.86], ref: X, pattern: 'mono', s: 0.4 },
        { id: 'coils', at: [B.xm, S_HEAD1, out * 0.96], ref: X, pattern: 'key2', s: 0.4 },
      ],
    });
    // torres del árbol de levas (la trasera lleva el zócalo del árbol)
    for (const [x0, x1] of towerXs(B)) {
      t.holedPlateIn([[S_HEAD1, -0.6], [TOWER_TOP, -0.6], [TOWER_TOP, 0.6], [S_HEAD1, 0.6]], [circlePts(0.39, 32, S_CAM, 0)], x0, x1, FX, COL.blue);
    }
    t.slab('x', [[0.6, S_HEAD1], [0.6, TOWER_TOP], [-0.6, TOWER_TOP], [-0.6, S_HEAD1]], -5.8, CAM_X0, COL.blue, {
      sockets: [{ id: 'cam', at: [CAM_X0, S_CAM, 0], ref: Y, pattern: 'key3', s: 0.4 }],
    });
    const xf = coverX(B);
    t.boss('cover', [xf, TOWER_TOP + SD * 0.4, 0], Y, X, B.id === 'L' ? 'mono' : 'key2', 0.4, COL.blue, { embed: 0.12, R: 0.38 });
    // escape: boss en la cara exterior
    t.boss('exh', [exhX(B), 5.55, out * (1.25 + SD * 0.5)], [0, 0, out], X, 'key2', 0.5, COL.navy, { embed: 0.2, R: 0.44 });
    // lumbreras (de adorno) y franja
    for (let i = 0; i < 4; i++) {
      t.tube('z', 0.18, 0.26, out > 0 ? 1.2 : -1.251, out > 0 ? 1.251 : -1.2, COL.ink, { seg: 24, center: [xcOf(B, i) + VX, 5.55, 0] });
      t.tube('z', 0.18, 0.26, out > 0 ? -1.251 : 1.2, out > 0 ? -1.2 : 1.251, COL.ink, { seg: 24, center: [xcOf(B, i) - VX, 5.55, 0] });
    }
    t.box([0, 5.95, B.inn * 1.21], [11.6, 0.06, 0.06], COL.orange, 0.02);
  });
  return b.build({ name: `Culata ${B.name}`, sym: 0 });
}

function gasket(bk) {
  const B = BANKS[bk];
  const out = -B.inn;
  const P = bp(B, [B.xm, S_HEAD0, B.inn * 0.62]);
  const n = bv(B, NY);
  const m = partAt(P, n, X, 'key2', 0.4, COL.coral, (t) => {
    const holes = [0, 1, 2, 3].map((i) => circlePts(0.95, 40, xcOf(B, i), 0));
    t.holedPlateIn([[-5.95, -1.25], [5.95, -1.25], [5.95, 1.25], [-5.95, 1.25]], holes, S_DECK, S_HEAD0, FS, COL.coral);
    t.addPlug('mount', [B.xm, S_DECK, out * 0.62], Y, X, 'key3', 0.4);
  }, { name: 'Junta y válvulas', sym: 0 }, B.M);
  // válvulas: hijas que se mueven a lo largo de su eje local Z (= -d, hacia el pistón)
  m.userData.valves = [];
  for (let i = 0; i < 4; i++) {
    const ph = valvePhases(B, i);
    for (const [dx, a, col] of [[-VX, ph.intake, COL.steel], [VX, ph.exhaust, COL.yellow]]) {
      const v = childAt(P, n, X, col, (t) => {
        t.lathe('y', [[0, S_DECK], [0.28, S_DECK], [0.28, S_DECK + 0.04], [0.08, S_DECK + 0.09], [0.07, 6.32], [0, 6.32]], col, { seg: 24, center: [xcOf(B, i) + dx, 0, 0] });
      }, B.M);
      m.add(v);
      m.userData.valves.push({ mesh: v, a });
    }
  }
  return m;
}

function springs(bk) {
  const B = BANKS[bk];
  const P = bp(B, [B.xm, S_HEAD1, B.inn * 0.86]);
  const n = bv(B, Y);
  const m = partAt(P, n, X, 'mono', 0.4, COL.orange, (t) => {
    for (let i = 0; i < 4; i++) {
      const xc = xcOf(B, i);
      t.holedPlateIn([[xc - 0.5, -0.42], [xc + 0.5, -0.42], [xc + 0.5, 0.42], [xc - 0.5, 0.42]], [circlePts(0.1, 16, xc - VX, 0), circlePts(0.1, 16, xc + VX, 0)], S_HEAD1, S_HEAD1 + 0.06, FS, COL.orange);
      t.box([xc, S_HEAD1 + 0.03, B.inn * 0.57], [0.4, 0.06, 0.32], COL.orange, 0.02);
      for (const dx of [-VX, VX]) t.tube('y', 0.2, 0.27, S_HEAD1 + 0.06, 6.3, COL.yellow, { seg: 24, center: [xc + dx, 0, 0] });
    }
    const x0 = B.id === 'L' ? -5.4 : -5.75, x1 = B.id === 'L' ? 5.75 : 5.4;
    t.box([(x0 + x1) / 2, S_HEAD1 + 0.03, B.inn * 0.86], [x1 - x0, 0.06, 0.28], COL.orange, 0.02);
  }, { name: 'Resortes y botadores', sym: 0 }, B.M);
  m.userData.tappets = [];
  for (let i = 0; i < 4; i++) {
    const ph = valvePhases(B, i);
    for (const [dx, a] of [[-VX, ph.intake], [VX, ph.exhaust]]) {
      const tp = childAt(P, n, X, COL.white, (t) => {
        t.lathe('y', [[0, 6.33], [0.17, 6.33], [0.17, 6.47], [0, 6.47]], COL.white, { seg: 24, center: [xcOf(B, i) + dx, 0, 0] });
      }, B.M);
      m.add(tp);
      m.userData.tappets.push({ mesh: tp, a });
    }
  }
  return m;
}

function coils(bk) {
  const B = BANKS[bk];
  const out = -B.inn;
  const P = bp(B, [B.xm, S_HEAD1, out * 0.96]);
  return partAt(P, bv(B, Y), X, 'key2', 0.4, COL.violet, (t) => {
    const x0 = B.id === 'L' ? -5.4 : -5.75, x1 = B.id === 'L' ? 5.75 : 5.4;
    t.box([(x0 + x1) / 2, S_HEAD1 + 0.125, out * 0.96], [x1 - x0, 0.25, 0.32], COL.violet, 0.06);
    for (let i = 0; i < 4; i++) {
      t.lathe('y', [[0, 6.25], [0.15, 6.25], [0.15, 6.52], [0.1, 6.6], [0, 6.6]], COL.white, { seg: 20, center: [xcOf(B, i), 0, out * 0.96] });
      t.box([xcOf(B, i), 6.5, out * 0.96], [0.05, 0.08, 0.31], COL.ink, 0.01);
    }
  }, { name: 'Bobinas', sym: 0 }, B.M);
}

function camshaft(bk) {
  const B = BANKS[bk];
  const x0 = CAM_X0;
  const P = bp(B, [x0, S_CAM, 0]);
  const n = bv(B, X), ref = bv(B, Y);
  // la pieza que se encastra es el buje trasero (quieto); el árbol gira dentro, como hijo
  const m = partAt(P, n, ref, 'key3', 0.4, COL.steel, (t) => {
    t.lathe('x', [[0.17, x0], [0.21, x0], [0.21, x0 + 0.08], [0.17, x0 + 0.08]], COL.navy, { seg: 32, center: [0, S_CAM, 0] });
    t.lathe('x', [[0, x0], [0.17, x0], [0.17, x0 + 0.08], [0, x0 + 0.08]], COL.navy, { seg: 24, center: [0, S_CAM, 0] });
  }, { name: 'Árbol de levas', sym: 0 }, B.M);
  const rotor = childAt(P, n, ref, COL.steel, (t) => {
    t.lathe('x', [[0, x0 + 0.09], [0.16, x0 + 0.09], [0.16, 7.05], [0, 7.05]], COL.steel, { seg: 24, center: [0, S_CAM, 0] });
    for (const [a0, a1] of towerXs(B)) t.lathe('x', [[0, a0 + 0.02], [0.37, a0 + 0.02], [0.37, a1 - 0.02], [0, a1 - 0.02]], COL.steel, { seg: 32, center: [0, S_CAM, 0] });
    for (let i = 0; i < 4; i++) {
      const ph = valvePhases(B, i);
      for (const [dx, a] of [[-VX, ph.intake], [VX, ph.exhaust]]) {
        const xv = xcOf(B, i) + dx;
        t.lathe('x', [[0, xv - 0.1], [CAM_R0, xv - 0.1], [CAM_R0, xv + 0.1], [0, xv + 0.1]], COL.white, { seg: 28, center: [0, S_CAM - CAM_E * Math.cos(a), -CAM_E * Math.sin(a)] });
      }
    }
    t.boss('front', [7.05 + SD * 0.35, S_CAM, 0], X, Y, 'quad', 0.35, COL.steel, { embed: 0.1, R: 0.36 });
  }, B.M);
  m.add(rotor);
  m.userData.rotor = rotor;
  m.userData.part.sockets.front = rotor.userData.part.sockets.front;
  return m;
}

function camPulley(bk) {
  const B = BANKS[bk];
  const x0 = 7.05 + SD * 0.35;
  const [cy, cz] = CAM_YZ(B);
  return partAt([x0, cy, cz], X, Y, 'quad', 0.35, COL.orange, (t) => {
    t.lathe('x', [[0.3, x0], [1.34, x0], [1.34, TB_X[0] - 0.02], [0.3, TB_X[0] - 0.02]], COL.navy, { seg: 64, center: [0, cy, cz] });
    t.lathe('x', [[0, TB_X[0] - 0.02], [1.2, TB_X[0] - 0.02], [1.2, 7.68], [1.0, 7.72], [0, 7.72]], COL.orange, { seg: 64, center: [0, cy, cz] });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; t.lathe('x', [[0, 7.715], [0.14, 7.715], [0.14, 7.725], [0, 7.725]], COL.ink, { seg: 14, center: [0, cy + 0.7 * Math.cos(a), cz + 0.7 * Math.sin(a)] }); }
  }, { name: 'Polea de levas', sym: 90 });
}

function idlerPulley(name, yz, pattern, dots, x0 = 7.0, color = COL.teal) {
  return partAt([x0, yz[0], yz[1]], X, Y, pattern, 0.4, color, (t) => {
    t.lathe('x', [[0, x0], [0.22, x0], [0.22, TB_X[0] - 0.06], [0, TB_X[0] - 0.06]], COL.steel, { seg: 20, center: [0, yz[0], yz[1]] });
    t.lathe('x', [[0.2, TB_X[0] - 0.06], [0.56, TB_X[0] - 0.06], [0.56, TB_X[0] - 0.01], [0.2, TB_X[0] - 0.01]], COL.navy, { seg: 40, center: [0, yz[0], yz[1]] });
    t.lathe('x', [[0, TB_X[0] - 0.01], [0.45, TB_X[0] - 0.01], [0.45, 7.66], [0, 7.66]], color, { seg: 40, center: [0, yz[0], yz[1]] });
    for (let k = 0; k < dots; k++) { const a = (k / dots) * Math.PI * 2; t.lathe('x', [[0, 7.655], [0.07, 7.655], [0.07, 7.665], [0, 7.665]], COL.ink, { seg: 12, center: [0, yz[0] + 0.26 * Math.cos(a), yz[1] + 0.26 * Math.sin(a)] }); }
  }, { name, sym: 360 / dots });
}

/** Correa: placa con agujero (envolventes de las poleas) en el plano y-z, entre x0 y x1. */
function beltPart(name, xr, circles, T, color) {
  const outer = circlesHull(circles.map(([y, z, r]) => [y, z, r + T]), 0, 48);
  const inner = circlesHull(circles.map(([y, z, r]) => [y, z, r + 0.005]), 0, 48);
  const b = new PartBuilder({ n: X, ref: Y, pattern: 'mono', s: 1, virtual: true, rimPts: outer });
  draw(b, shift([xr[0], 0, 0]), (t) => t.holedPlateIn(outer, [inner], xr[0], xr[1], FYZ, color, 0.02));
  const m = b.build({ name, sym: 360 });
  m.userData.part.beltPath = circlesHull(circles.map(([y, z, r]) => [y, z, r + T + 0.01]), 0, 48);
  m.userData.part.beltZ = (xr[1] - xr[0]) / 2;
  return m;
}

// ----------------------------------------------------------------- D · ADMISIÓN
const RUN_Y = 3.6, PLEN_Z = 0.8;
function plenumRoot() {
  const b = new PartBuilder();
  b.box([0, (VALLEY_TOP + 2.97) / 2, 0], [0.8, 2.97 - VALLEY_TOP, 0.8], COL.orange, 0.05);
  b.slab('z', roundRectPts(10.0, 1.3, 0.3, 0, RUN_Y), -PLEN_Z, PLEN_Z, COL.orange, {
    sockets: [
      { id: 'rL', at: [0, RUN_Y, -PLEN_Z], face: 'bottom', ref: X, pattern: 'mono', s: 0.6 },
      { id: 'rR', at: [0, RUN_Y, PLEN_Z], face: 'top', ref: X, pattern: 'key3', s: 0.6 },
    ],
  });
  b.boss('thr', [0, 4.25 + SD * 0.5, 0], Y, X, 'tri', 0.5, COL.orange, { embed: 0.15, R: 0.45 });
  b.boss('iL', [2.5, 4.25 + SD * 0.4, -0.675], Y, X, 'key2', 0.4, COL.orange, { embed: 0.12, R: 0.37 });
  b.boss('iR', [2.5, 4.25 + SD * 0.4, 0.675], Y, X, 'mono', 0.4, COL.orange, { embed: 0.12, R: 0.37 });
  for (const x of [-4.2, -1.4, 1.4, 4.2]) b.box([x, 4.26, 0], [0.12, 0.04, 1.3], COL.white, 0.02);
  b.addPlug('mount', [0, VALLEY_TOP, 0], Y, X, 'key2', 0.6, COL.white);
  return b.build({ name: 'Colector de admisión', sym: 0 });
}

function runnerPath(B, i) {
  const xc = xcOf(B, i);
  const zs = B.id === 'L' ? -1 : 1;
  const E = bp(B, [xc, 5.55, B.inn * 1.3]);
  const E1 = bp(B, [xc, 5.55, B.inn * 1.8]);
  return [[xc, RUN_Y, zs * 0.97], [xc, 4.25, zs * 1.45], E1, E];
}

function runnerRail(bk) {
  const B = BANKS[bk];
  const zs = bk === 'L' ? -1 : 1;
  return partAt([0, RUN_Y, zs * PLEN_Z], [0, 0, zs], X, bk === 'L' ? 'mono' : 'key3', 0.6, COL.yellow, (t) => {
    t.box([0, RUN_Y, zs * 0.89], [9.8, 0.9, 0.18], COL.yellow, 0.05);
    for (let i = 0; i < 4; i++) {
      t.pipe(runnerPath(B, i), 0.2, COL.yellow, { seg: 32, radial: 14 });
      const p = runnerPath(B, i)[3];
      const nrm = bv(B, [0, 0, B.inn]);
      t.latheIn([[0, -0.012], [0.3, -0.012], [0.3, 0.06], [0, 0.06]], frameMatrix(p, nrm, X), COL.navy, 24); // la brida tapa la boca del caño (sin caras superpuestas)
    }
  }, { name: `Conductos de admisión ${B.name}`, sym: 0 });
}

function injectorRail(bk) {
  const B = BANKS[bk];
  const zs = bk === 'L' ? -1 : 1;
  const top = 4.25 + SD * 0.4;
  return partAt([2.5, top, zs * 0.675], Y, X, bk === 'L' ? 'key2' : 'mono', 0.4, COL.coral, (t) => {
    // el riel acompaña a los cilindros de SU bancada (las bancadas están corridas ±0.35 en x)
    t.box([B.xo, top + 0.11, zs * 0.675], [9.4, 0.22, 0.25], COL.coral, 0.06);
    for (let i = 0; i < 4; i++) {
      const xc = xcOf(B, i);
      t.box([xc, top + 0.3, zs * 1.0], [0.24, 0.16, 0.9], COL.coral, 0.05);
      // inyector: baja del brazo y entra en el conducto (cuerpo, anillo y punta metida en el caño)
      t.lathe('y', [[0, 4.3], [0.07, 4.3], [0.07, 4.47], [0.12, 4.47], [0.12, 4.53], [0.1, 4.53], [0.1, top + 0.225], [0, top + 0.225]], COL.white, { seg: 16, center: [xc, 0, zs * 1.42] });
    }
  }, { name: 'Riel de inyectores', sym: 0 });
}

function throttle() {
  const y0 = 4.25 + SD * 0.5;
  return partAt([0, y0, 0], Y, X, 'tri', 0.5, COL.steel, (t) => {
    t.slab('y', circlePts(0.45, 40), y0, 5.0, COL.steel, { sockets: [{ id: 'top', at: [0, 5.0, 0], ref: X, pattern: 'quad', s: 0.5 }] });
    t.box([0.5, y0 + 0.25, 0], [0.12, 0.3, 0.3], COL.orange, 0.04);
  }, { name: 'Cuerpo de aceleración', sym: 120 });
}

function airCleaner() {
  return partAt([0, 5.0, 0], Y, X, 'quad', 0.5, COL.blue, (t) => {
    t.lathe('y', [[0, 5.0], [1.5, 5.0], [1.6, 5.05], [1.6, 5.5], [1.5, 5.56], [0, 5.56]], COL.blue, { seg: 64 });
    t.tube('y', 1.55, 1.63, 5.12, 5.44, COL.white, { seg: 64 });
    t.lathe('y', [[0, 5.55], [0.3, 5.55], [0.3, 5.7], [0.2, 5.75], [0, 5.75]], COL.orange, { seg: 24 });
  }, { name: 'Filtro de aire', sym: 90 });
}

// ----------------------------------------------------------------- E · ESCAPES
const COL_S = 4.3, COL_W = 2.6;
function exhaustPorts(B) {
  const out = -B.inn;
  return [0, 1, 2, 3].map((i) => {
    const xc = xcOf(B, i) + VX;
    return [[xc, 5.55, out * 2.04], [xc, 5.45, out * 2.35], [xc - 0.15, 4.75, out * COL_W], [xc - 0.6, COL_S, out * COL_W]];
  });
}
function manifoldRoot(bk) {
  const B = BANKS[bk];
  const out = -B.inn;
  const b = new PartBuilder();
  const xs = [0, 1, 2, 3].map((i) => xcOf(B, i) + VX);
  const x0 = Math.min(...xs) - 0.45, x1 = Math.max(...xs) + 0.45;
  draw(b, B.M, (t) => {
    const w0 = out < 0 ? -2.08 : 1.62, w1 = out < 0 ? -1.62 : 2.08;
    t.slab('z', roundRectPts(x1 - x0, 0.7, 0.15, (x0 + x1) / 2, 5.55), w0, w1, COL.copper, {
      sockets: [{ id: 'brida', at: [exhX(B), 5.55, out * 1.62], face: out < 0 ? 'top' : 'bottom', ref: X, pattern: 'mono', s: 0.5 }],
    });
    for (const path of exhaustPorts(B)) t.pipe(path, 0.2, COL.copper, { seg: 28, radial: 14 });
    t.pipe([[x1 - 0.2, COL_S, out * COL_W], [0, COL_S, out * COL_W], [-5.4, COL_S, out * COL_W]], 0.27, COL.copper, { seg: 24, radial: 16 });
    t.boss('tail', [-5.4 - SD * 0.4, COL_S, out * COL_W], NX, Y, 'key3', 0.4, COL.copper, { embed: 0.1, R: 0.37 });
  });
  return b.build({ name: `Múltiple de escape ${B.name}`, sym: 0 });
}

function exhaustFlange(bk) {
  const B = BANKS[bk];
  const out = -B.inn;
  const xs = [0, 1, 2, 3].map((i) => xcOf(B, i) + VX);
  const x0 = Math.min(...xs) - 0.4, x1 = Math.max(...xs) + 0.4;
  return partAt(bp(B, [exhX(B), 5.55, out * 1.62]), bv(B, [0, 0, B.inn]), X, 'mono', 0.5, COL.steel, (t) => {
    t.box([(x0 + x1) / 2, 5.55, out * 1.545], [x1 - x0, 0.7, 0.15], COL.steel, 0.04);
    for (const xc of xs) t.tube('z', 0.2, 0.28, out < 0 ? -1.47 : 1.255, out < 0 ? -1.255 : 1.47, COL.steel, { seg: 24, center: [xc, 5.55, 0] });
    t.addPlug('mount', [exhX(B), 5.55, out * (1.25 + SD * 0.5)], [0, 0, out], X, 'key2', 0.5);
  }, { name: 'Brida de escape', sym: 0 }, B.M);
}

function tailPipe(bk) {
  const B = BANKS[bk];
  const out = -B.inn;
  const x0 = -5.4 - SD * 0.4;
  return partAt(bp(B, [x0, COL_S, out * COL_W]), NX, bv(B, Y), 'key3', 0.4, COL.steel, (t) => {
    t.pipe([[x0, COL_S, out * COL_W], [-6.4, 3.85, out * COL_W], [-7.0, 3.1, out * 2.65], [-7.6, 2.7, out * 2.7]], 0.25, COL.steel, { seg: 28, radial: 16 });
    t.tube('x', 0.18, 0.32, -7.75, -7.35, COL.orange, { seg: 24, center: [0, 2.7, out * 2.7] });
  }, { name: 'Caño de escape', sym: 0 }, B.M);
}

// ----------------------------------------------------------------- F · ACCESORIOS DELANTEROS
const FP = [7.8, 8.05];
const HUB = FP[1] + SD * 0.4;
function frontRoot() {
  const b = new PartBuilder();
  const plate = circlesHull([[0, 0, 1.2], [1.5, -1.8, 0.75], [3.6, -1.8, 0.75], [4.6, 0, 1.1], [2.6, 2.3, 0.8], [-0.9, 2.0, 0.55]]);
  b.prismIn(plate, FP[0], FP[1], FYZ, COL.teal, 0.05);
  b.lathe('x', [[0, 7.0], [0.3, 7.0], [0.3, FP[0] + 0.02], [0, FP[0] + 0.02]], COL.teal, { seg: 24, center: [0, -0.9, 2.0] });
  b.addPlug('mount', [7.0, -0.9, 2.0], X, Y, 'key3', 0.5, COL.white);
  const pats = { crank: 'hex', tens: 'duo', idler: 'tri', pump: 'quad', alt: 'key2' };
  for (const [k, [y, z]] of Object.entries(ACC)) b.boss(k, [HUB, y, z], X, Y, pats[k], 0.4, COL.teal, { embed: 0.1 });
  b.virtualSocket('abelt', [AB_X[0], 0, 0], X, Y, 'mono', circlesHull(accCircles(0.12)));
  return b.build({ name: 'Placa de accesorios', sym: 0 });
}

function accPulley(key, name, pattern, dots, color, extra) {
  const [y, z, r] = ACC[key];
  return partAt([HUB, y, z], X, Y, pattern, 0.4, color, (t) => {
    if (extra) extra(t, y, z);
    else t.lathe('x', [[0, HUB], [0.22, HUB], [0.22, AB_X[0] - 0.05], [0, AB_X[0] - 0.05]], COL.steel, { seg: 20, center: [0, y, z] });
    t.lathe('x', [[0.2, AB_X[0] - 0.08], [r + 0.1, AB_X[0] - 0.08], [r + 0.1, AB_X[0] - 0.02], [0.2, AB_X[0] - 0.02]], COL.navy, { seg: 48, center: [0, y, z] });
    t.lathe('x', [[0, AB_X[0] - 0.02], [r, AB_X[0] - 0.02], [r, 9.24], [0, 9.24]], color, { seg: 48, center: [0, y, z] });
    for (let k = 0; k < dots; k++) { const a = (k / dots) * Math.PI * 2 + 0.3; t.lathe('x', [[0, 9.235], [0.08, 9.235], [0.08, 9.245], [0, 9.245]], COL.ink, { seg: 12, center: [0, y + r * (key === 'pump' ? 0.72 : 0.55) * Math.cos(a), z + r * (key === 'pump' ? 0.72 : 0.55) * Math.sin(a)] }); }
    if (key === 'pump') t.boss('front', [9.24 + SD * 0.35, y, z], X, Y, 'hex', 0.35, color, { embed: 0.08, R: 0.36 });
  }, { name, sym: 360 / dots });
}

function fan() {
  const [y, z] = ACC.pump;
  const x0 = 9.24 + SD * 0.35;
  return partAt([x0, y, z], X, Y, 'hex', 0.35, COL.white, (t) => {
    t.lathe('x', [[0, x0], [0.42, x0], [0.42, x0 + 0.28], [0.3, x0 + 0.34], [0, x0 + 0.34]], COL.white, { seg: 32, center: [0, y, z] });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      t.box([x0 + 0.17, y + Math.cos(a) * 1.0, z + Math.sin(a) * 1.0], [0.06, 1.2, 0.42], COL.white, 0.03, [a, 0.4, 0]);
      t.box([x0 + 0.17, y + Math.cos(a) * 1.52, z + Math.sin(a) * 1.52], [0.08, 0.16, 0.44], COL.orange, 0.02, [a, 0.4, 0]);
    }
  }, { name: 'Ventilador', sym: 60 });
}

// ----------------------------------------------------------------- G · CIERRE
function valveCover(bk) {
  const B = BANKS[bk];
  const xf = coverX(B);
  const top = TOWER_TOP + SD * 0.4;
  return partAt(bp(B, [xf, top, 0]), bv(B, Y), X, bk === 'L' ? 'mono' : 'key2', 0.4, COL.coral, (t) => {
    t.box([0, 7.44, 0], [11.9, 0.12, 2.6], COL.coral, 0.05);
    for (const sw of [-1, 1]) t.box([0, 6.7, sw * 1.24], [11.9, 1.36, 0.12], COL.coral, 0.04);
    t.box([-5.89, 6.7, 0], [0.12, 1.36, 2.36], COL.coral, 0.03);
    t.holedPlateIn([[6.02, -1.18], [7.38, -1.18], [7.38, 1.18], [6.02, 1.18]], [circlePts(0.22, 24, S_CAM, 0)], 5.83, 5.95, FX, COL.coral, 0.02);
    for (const x of [-4, -2, 0, 2, 4]) t.box([x, 7.51, 0], [0.16, 0.04, 2.2], COL.white, 0.015);
    t.lathe('y', [[0, 7.5], [0.32, 7.5], [0.32, 7.64], [0, 7.64]], COL.yellow, { seg: 24, center: [-3.3, 0, 0.6] });
  }, { name: `Tapa de válvulas ${B.name}`, sym: 0 }, B.M);
}

function stand() {
  return partAt([0, STAND_TOP, 0], NY, X, 'duo', 0.6, COL.white, (t) => {
    t.lathe('y', [[0, -4.9], [0.7, -4.9], [0.55, -4.6], [0.55, STAND_TOP], [0, STAND_TOP]], COL.white, { seg: 32 });
    t.box([0, -5.05, 0], [11.0, 0.3, 7.0], COL.navy, 0.12);
    for (const sz of [-1, 1]) t.box([0, -4.92, sz * 3.42], [10.2, 0.05, 0.12], COL.glow, 0.02);
  }, { name: 'Base de exhibición', sym: 180 });
}

// ----------------------------------------------------------------- cinemática
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4();
const AXX = new THREE.Vector3(1, 0, 0), AXZ = new THREE.Vector3(0, 0, 1);

function rest(o) {
  if (!o.userData.m0) { o.updateMatrix(); o.userData.m0 = o.matrix.clone(); }
  return o.userData.m0;
}
/** gira una pieza hija alrededor del bulón (en el marco de la biela) */
function pivot(o, beta) {
  if (!o) return;
  _m1.makeTranslation(0, PIN_S, 0).multiply(_m2.makeRotationX(-beta)).multiply(_m3.makeTranslation(0, -PIN_S, 0)).multiply(rest(o));
  _m1.decompose(o.position, o.quaternion, o.scale);
}

function animate(L, deg) {
  const th = deg * D2R;
  const cr = L.asm.A1;
  if (cr && cr.joined) {
    const r = cr.root;
    if (!r.userData.q0) r.userData.q0 = r.quaternion.clone();
    r.quaternion.copy(r.userData.q0).multiply(_q.setFromAxisAngle(AXX, th));
  }
  for (const S of SETS) {
    const rec = L.asm[S.id];
    if (!rec || !rec.joined || !rec.wrapper) continue;
    const a = th + S.phi;
    const py = RC * Math.cos(a), pz = RC * Math.sin(a);
    const dy = Math.cos(S.ang), dz = Math.sin(S.ang);
    const ps = py * dy + pz * dz, pl = -py * dz + pz * dy;
    const sp = ps + Math.sqrt(LROD * LROD - pl * pl);
    const uy = (sp * dy - py) / LROD, uz = (sp * dz - pz) / LROD;
    frameMatrix([S.x, py, pz], [0, uy, uz], X).decompose(rec.wrapper.position, rec.wrapper.quaternion, _s);
    const beta = Math.atan2(dy * uz - dz * uy, dy * uy + dz * uz);
    pivot(rec.parts.piston, beta);
    pivot(rec.root.userData.pinBlock, beta);
  }
  const psi = th / 2;
  for (const bk of ['L', 'R']) {
    const rec = L.asm[`H${bk}`];
    if (!rec) continue;
    const cam = rec.parts.cam;
    if (cam) cam.userData.rotor.quaternion.setFromAxisAngle(AXZ, psi);
    const pul = L.asm.A?.parts[`cp${bk}`];
    if (pul) {
      if (!pul.userData.q0) pul.userData.q0 = pul.quaternion.clone();
      pul.quaternion.copy(pul.userData.q0).multiply(_q2.setFromAxisAngle(AXZ, psi));
    }
    const lift = (v) => (cam ? CAM_E * Math.max(0, Math.cos(v + psi)) : 0);
    for (const v of rec.parts.gasket?.userData.valves || []) v.mesh.position.z = lift(v.a);
    for (const v of rec.parts.springs?.userData.tappets || []) v.mesh.position.z = -lift(v.a);
  }
}

// ----------------------------------------------------------------- definición del nivel
const HEAD_SUB = (bk) => ({
  id: `H${bk}`, kind: 'head', name: `Culata ${BANKS[bk].name}`, root: () => headRoot(bk), mount: { part: 'gasket', plug: 'mount' },
  // la culata es larga y finita: en la mesa queda parada (a lo largo de la pantalla) y la cámara se
  // arrima a la punta donde están las bocas (si no, se ve chiquita y de canto)
  view: { front: [bk === 'L' ? -1 : 1, 0, 0], yaw: 90, up: [0, 1, 0], yawUp: 90 },
  steps: [
    { id: 'gasket', name: 'Junta y válvulas', make: () => gasket(bk), host: { part: 'root', socket: 'gasket' }, zoomMax: 1.3 },
    { id: 'springs', name: 'Resortes y botadores', make: () => springs(bk), host: { part: 'root', socket: 'springs' }, zoomMax: 1.3 },
    { id: `coils${bk}`, name: 'Bobinas', make: () => coils(bk), host: { part: 'root', socket: 'coils' }, zoomMax: 1.3 },
    { id: 'cam', name: 'Árbol de levas', make: () => camshaft(bk), host: { part: 'root', socket: 'cam' }, zoomMax: 1.3 },
  ],
});

const CRANK_RATE = 900; // °/s del cigüeñal con el motor a pleno
const TB_SPEED = CRANK_RATE * D2R * 0.6;
const AB_SPEED = CRANK_RATE * D2R * ACC.crank[2];

export const V8 = {
  id: 'v8',
  number: 2,
  name: 'Motor V8',
  subtitle: 'Armá un V8 mecánico completo, pieza por pieza.',
  doneTitle: '¡MOTOR V8 COMPLETADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Bloque y cigüeñal', root: blockRoot, zoom: 2.2,
      steps: [
        { id: 'coj0', name: 'Cojinete de bancada', make: () => cojinete(0), host: { part: 'root', socket: 'coj0' } },
        { id: 'coj1', name: 'Cojinete de bancada', make: () => cojinete(1), host: { part: 'root', socket: 'coj1' } },
        { id: 'coj2', name: 'Cojinete de bancada', make: () => cojinete(2), host: { part: 'root', socket: 'coj2' } },
        {
          id: 'A1',
          sub: {
            id: 'A1', kind: 'crank', name: 'Cigüeñal', root: crankRoot, mount: { part: 'root', plug: 'mount' },
            steps: [
              { id: 'pinion', name: 'Piñón de distribución', make: pinion, host: { part: 'root', socket: 'nose' } },
              { id: 'brida', name: 'Brida del volante', make: crankFlange, host: { part: 'root', socket: 'rear' } },
              { id: 'fly', name: 'Volante', make: flywheel, host: { part: 'brida', socket: 'rear' } },
            ],
          },
          host: { part: 'root', socket: 'crank' },
        },
        { id: 'tapa0', name: 'Tapa de bancada', make: () => tapa(0), host: { part: 'root', socket: 'tapa0' } },
        { id: 'tapa1', name: 'Tapa de bancada', make: () => tapa(1), host: { part: 'root', socket: 'tapa1' } },
        { id: 'tapa2', name: 'Tapa de bancada', make: () => tapa(2), host: { part: 'root', socket: 'tapa2' } },
        { id: 'carter', name: 'Cárter', make: carter, host: { part: 'tapa1', socket: 'carter' } },
      ],
    },
    {
      id: 'B', tag: 'B', name: 'Pistones y bielas', target: 'A', zoom: 1.6, demoMotor: 0.3,
      steps: setOrder.map(setStep),
    },
    {
      id: 'C', tag: 'C', name: 'Culatas y distribución', target: 'A', zoom: 2.0, demoMotor: 0.3,
      steps: [
        { id: 'HL', sub: HEAD_SUB('L'), host: { asm: 'A', part: 'root', socket: 'deckL' } },
        { id: 'HR', sub: HEAD_SUB('R'), host: { asm: 'A', part: 'root', socket: 'deckR' } },
        { id: 'cpL', name: 'Polea de levas', make: () => camPulley('L'), host: { asm: 'HL', part: 'cam', socket: 'front' } },
        { id: 'cpR', name: 'Polea de levas', make: () => camPulley('R'), host: { asm: 'HR', part: 'cam', socket: 'front' } },
        { id: 'tensor', name: 'Tensor', make: () => idlerPulley('Tensor', TENS, 'duo', 2), host: { asm: 'A', part: 'root', socket: 'tensor' } },
        { id: 'idler', name: 'Rodillo guía', make: () => idlerPulley('Rodillo guía', IDLER, 'tri', 3), host: { asm: 'A', part: 'root', socket: 'idler' } },
        { id: 'tbelt', name: 'Correa de distribución', make: () => beltPart('Correa de distribución', TB_X, timingCircles(), 0.12, COL.violet), host: { asm: 'A', part: 'root', socket: 'tbelt' } },
      ],
    },
    {
      id: 'D', tag: 'D', name: 'Admisión', root: plenumRoot, zoom: 1.5, flowDemo: true,
      mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'runL', name: 'Conductos izquierdos', make: () => runnerRail('L'), host: { part: 'root', socket: 'rL' } },
        { id: 'runR', name: 'Conductos derechos', make: () => runnerRail('R'), host: { part: 'root', socket: 'rR' } },
        { id: 'injL', name: 'Riel de inyectores', make: () => injectorRail('L'), host: { part: 'root', socket: 'iL' } },
        { id: 'injR', name: 'Riel de inyectores', make: () => injectorRail('R'), host: { part: 'root', socket: 'iR' } },
        { id: 'thr', name: 'Cuerpo de aceleración', make: throttle, host: { part: 'root', socket: 'thr' } },
        { id: 'air', name: 'Filtro de aire', make: airCleaner, host: { part: 'thr', socket: 'top' } },
      ],
    },
    {
      id: 'E1', tag: 'E1', name: 'Escape izquierdo', root: () => manifoldRoot('L'), zoom: 1.5, flowDemo: true,
      mount: { part: 'eflange', plug: 'mount' },
      steps: [
        { id: 'eflange', name: 'Brida de escape', make: () => exhaustFlange('L'), host: { part: 'root', socket: 'brida' } },
        { id: 'tail', name: 'Caño de escape', make: () => tailPipe('L'), host: { part: 'root', socket: 'tail' } },
      ],
    },
    {
      id: 'E2', tag: 'E2', name: 'Escape derecho', root: () => manifoldRoot('R'), zoom: 1.5, flowDemo: true,
      mount: { part: 'eflange', plug: 'mount' },
      steps: [
        { id: 'eflange', name: 'Brida de escape', make: () => exhaustFlange('R'), host: { part: 'root', socket: 'brida' } },
        { id: 'tail', name: 'Caño de escape', make: () => tailPipe('R'), host: { part: 'root', socket: 'tail' } },
      ],
    },
    {
      id: 'F', tag: 'F', name: 'Accesorios delanteros', root: frontRoot, zoom: 1.5, demoMotor: 0.35,
      mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'cpul', name: 'Polea del cigüeñal', make: () => accPulley('crank', 'Polea del cigüeñal', 'hex', 6, COL.orange), host: { part: 'root', socket: 'crank' } },
        { id: 'tens', name: 'Tensor', make: () => accPulley('tens', 'Tensor', 'duo', 2, COL.yellow), host: { part: 'root', socket: 'tens' } },
        { id: 'idl', name: 'Rodillo', make: () => accPulley('idler', 'Rodillo', 'tri', 3, COL.yellow), host: { part: 'root', socket: 'idler' } },
        {
          id: 'pump', name: 'Bomba de agua', host: { part: 'root', socket: 'pump' },
          make: () => accPulley('pump', 'Bomba de agua', 'quad', 4, COL.sky, (t, y, z) => {
            t.lathe('x', [[0, HUB], [0.55, HUB], [0.55, 8.6], [0.25, 8.66], [0.25, AB_X[0] - 0.05], [0, AB_X[0] - 0.05]], COL.sky, { seg: 32, center: [0, y, z] });
          }),
        },
        { id: 'fan', name: 'Ventilador', make: fan, host: { part: 'pump', socket: 'front' } },
        {
          id: 'alt', name: 'Alternador', host: { part: 'root', socket: 'alt' },
          make: () => accPulley('alt', 'Alternador', 'key2', 1, COL.white, (t, y, z) => {
            t.lathe('x', [[0, HUB], [0.65, HUB], [0.65, 8.7], [0.22, 8.76], [0.22, AB_X[0] - 0.05], [0, AB_X[0] - 0.05]], COL.violet, { seg: 32, center: [0, y, z] });
            for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; t.box([8.4, y + 0.66 * Math.cos(a), z + 0.66 * Math.sin(a)], [0.5, 0.05, 0.12], COL.ink, 0.01, [a, 0, 0]); }
          }),
        },
      ],
    },
    {
      id: 'G', tag: 'G', name: 'Ensamblaje final', target: 'A', zoom: 2.3,
      steps: [
        { id: 'joinD', name: 'Admisión', assembly: 'D', host: { asm: 'A', part: 'root', socket: 'valley' } },
        { id: 'joinE1', name: 'Escape izquierdo', assembly: 'E1', host: { asm: 'HL', part: 'root', socket: 'exh' } },
        { id: 'joinE2', name: 'Escape derecho', assembly: 'E2', host: { asm: 'HR', part: 'root', socket: 'exh' } },
        { id: 'joinF', name: 'Accesorios', assembly: 'F', host: { asm: 'A', part: 'root', socket: 'front' } },
        { id: 'abelt', name: 'Correa de accesorios', make: () => beltPart('Correa de accesorios', AB_X, accCircles(), 0.1, COL.ink), host: { asm: 'F', part: 'root', socket: 'abelt' } },
        { id: 'coverL', name: 'Tapa de válvulas', make: () => valveCover('L'), host: { asm: 'HL', part: 'root', socket: 'cover' } },
        { id: 'coverR', name: 'Tapa de válvulas', make: () => valveCover('R'), host: { asm: 'HR', part: 'root', socket: 'cover' } },
        { id: 'stand', name: 'Base de exhibición', make: stand, host: { asm: 'A', part: 'carter', socket: 'stand' } },
      ],
    },
  ],
  animate,
  crankRate: CRANK_RATE,
  crankPeriod: 720, // museo: el ciclo completo (las levas giran a media vuelta)
  spinners: [
    { asm: 'A', part: 'tensor', rate: CRANK_RATE * 0.6 / 0.45 },
    { asm: 'A', part: 'idler', rate: CRANK_RATE * 0.6 / 0.45 },
    { asm: 'F', part: 'cpul', rate: CRANK_RATE },
    { asm: 'F', part: 'tens', rate: AB_SPEED / ACC.tens[2] / D2R },
    { asm: 'F', part: 'idl', rate: AB_SPEED / ACC.idler[2] / D2R },
    { asm: 'F', part: 'pump', rate: AB_SPEED / ACC.pump[2] / D2R },
    { asm: 'F', part: 'alt', rate: AB_SPEED / ACC.alt[2] / D2R },
  ],
  belts: [
    { asm: 'C', part: 'tbelt', radius: 0.6, speed: TB_SPEED },
    { asm: 'G', part: 'abelt', radius: ACC.crank[2], speed: AB_SPEED },
  ],
  flows: [
    ...['L', 'R'].map((bk) => ({
      asm: 'D', color: 0x9fe8ff, n: 48, len: 0.45, through: true,
      // el aire entra de costado por el elemento del filtro, baja por la mariposa, se reparte por
      // dentro del colector y sube por cada conducto hasta la boca de la culata (todo por dentro)
      paths: [0, 1, 2, 3].map((i) => {
        const B = BANKS[bk], xc = xcOf(B, i), zs = bk === 'L' ? -1 : 1;
        const a = ((i * 2 + (bk === 'L' ? 0 : 1)) / 8) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        return [[2.4 * ca, 5.28, 2.4 * sa], [1.25 * ca, 5.28, 1.25 * sa], [0.2 * ca, 5.1, 0.2 * sa], [0, 4.6, 0], [0, 4.0, 0],
          [xc * 0.5, 3.65, zs * 0.25], [xc, 3.6, zs * 0.6], ...runnerPath(B, i)];
      }),
    })),
    ...[['E1', 'L'], ['E2', 'R']].map(([asm, bk]) => {
      const B = BANKS[bk];
      const out = -B.inn;
      return {
        asm, color: 0xff8a3d, n: 26, through: true,
        paths: exhaustPorts(B).map((p) => [...p, [-5.4, COL_S, out * COL_W], [-6.4, 3.85, out * COL_W], [-7.0, 3.1, out * 2.65], [-8.6, 2.4, out * 2.75]].map((q) => bp(B, q))),
      };
    }),
  ],
  xray: [{ asm: 'A', part: 'root' }, { asm: 'A', part: 'coverL' }, { asm: 'A', part: 'coverR' }],
  xrayUntil: 9.4,
  accel: 0.5,
  shots: {
    center: [0.3, 1.6, 0],
    window: { look: [0.3, 2.3, -2.4], from: [4.0, 0.6, -12.5], k: 1.0 },
    front: { look: [3.0, 2.0, 0], from: [19, 7.5, 10.5], k: 1.0 },
  },
  exploreSound: { kind: 'engine', fires: 4 }, // museo: 4 explosiones por vuelta del cigüeñal
  stars: { three: 0.8, two: 0.55, maxMissThree: 3, maxMissTwo: 9 },
};

// ----------------------------------------------------------------- banco: herramientas y cámara
// Como la Turbina y el Reloj: el motor queda parado en el banco (su arriba, arriba en pantalla) y cada
// pieza llega con su herramienta; lo que no figura calza a mano. Los tornillos se dan en el marco M
// (o en el del banco) y se pasan al marco local de la pieza (su enchufe en el origen, +Z = afuera).
const locM = (P, n, ref) => {
  const Fi = frameMatrix(P, n, ref).invert();
  return (list) => list.map((p) => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(Fi); return p.length > 3 ? [v.x, v.y, p[3]] : [v.x, v.y]; });
};
const locB = (B, Pb, nb, ref = X) => (list) => locM(bp(B, Pb), bv(B, nb), ref)(list.map((q) => [...bp(B, q.slice(0, 3)), ...q.slice(3)]));
const dotsYZ = (x, cy, cz, r, n, a0, rr, every = 1) => [...Array(n)].map((_, k) => k).filter((k) => k % every === 0)
  .map((k) => { const a = (k / n) * Math.PI * 2 + a0; return [x, cy + r * Math.cos(a), cz + r * Math.sin(a), rr]; });
const BETWEEN = (B) => [xcOf(B, 0) + 1.5, xcOf(B, 2) + 1.5]; // entre los conductos 1-2 y 3-4
const accDots = (key, dots, every, rr) => { const [y, z, r] = ACC[key]; return locM([HUB, y, z], X, Y)(dotsYZ(9.245, y, z, r * (key === 'pump' ? 0.72 : 0.55), dots, 0.3, rr, every)); };

V8.allenAt = {
  brida: locM([BRIDA_X, 0, 0], NX, Y)(dotsYZ(BRIDA_X - 0.3, 0, 0, 0.68, 6, 0, 0.08, 2)),
  fly: locM([FLY_X, 0, 0], NX, Y)(dotsYZ(FLY_X - 0.3, 0, 0, 1.2, 6, 0.3, 0.1, 2)),
  ...Object.fromEntries(PLATES.map((xp, i) => [`tapa${i}`, locM([xp, TAPA_TOP, 1.75], NY, X)([[xp, TAPA_BOT, -0.85, 0.1], [xp, TAPA_BOT, 0.95, 0.1]])])),
  ...Object.fromEntries(['L', 'R'].map((bk) => { const [cy, cz] = CAM_YZ(BANKS[bk]); return [`cp${bk}`, locM([7.05 + SD * 0.35, cy, cz], X, Y)(dotsYZ(7.72, cy, cz, 0.7, 4, 0.4, 0.11))]; })),
  tensor: locM([7.0, ...TENS], X, Y)(dotsYZ(7.665, ...TENS, 0.26, 2, 0, 0.07)),
  idler: locM([7.0, ...IDLER], X, Y)(dotsYZ(7.665, ...IDLER, 0.26, 3, 0, 0.07)),
  cpul: accDots('crank', 6, 2, 0.09),
  tens: accDots('tens', 2, 1, 0.07),
  idl: accDots('idler', 3, 1, 0.07),
  pump: accDots('pump', 4, 1, 0.08),
  alt: accDots('alt', 1, 1, 0.07),
};
V8.screwAt = {
  carter: locM([0, CARTER_TOP, 0], NY, X)([[-6.2, CARTER_BOT, -2.1, 0.12], [6.2, CARTER_BOT, -2.1, 0.12], [-6.2, CARTER_BOT, 2.1, 0.12], [6.2, CARTER_BOT, 2.1, 0.12]]),
  ...Object.fromEntries(['L', 'R'].map((bk) => { const B = BANKS[bk], out = -B.inn; return [`coils${bk}`, locB(B, [B.xm, S_HEAD1, out * 0.96], Y)([[-5.25, S_HEAD1 + 0.25, out * 0.96, 0.09], [5.25, S_HEAD1 + 0.25, out * 0.96, 0.09]])]; })),
  ...Object.fromEntries(['L', 'R'].map((bk) => {
    const B = BANKS[bk], xf = coverX(B), top = TOWER_TOP + SD * 0.4;
    return [`cover${bk}`, locB(B, [xf, top, 0], Y)([[-5.2, 7.5, -0.85, 0.1], [-5.2, 7.5, 0.85, 0.1], [5.2, 7.5, -0.85, 0.1], [5.2, 7.5, 0.85, 0.1]])];
  })),
  ...Object.fromEntries(['L', 'R'].map((bk) => { const zs = bk === 'L' ? -1 : 1; return [`run${bk}`, locM([0, RUN_Y, zs * PLEN_Z], [0, 0, zs], X)(BETWEEN(BANKS[bk]).map((x) => [x, RUN_Y, zs * 0.98, 0.11]))]; })),
  ...Object.fromEntries(['L', 'R'].map((bk) => { const zs = bk === 'L' ? -1 : 1, top = 4.25 + SD * 0.4; return [`inj${bk}`, locM([2.5, top, zs * 0.675], Y, X)(BETWEEN(BANKS[bk]).map((x) => [x, top + 0.22, zs * 0.675, 0.08]))]; })),
};
V8.toolOpts = {
  pinion: { mallet: { hammer: true, size: 0.6 } },
  brida: { allen: { len: 2.4 } },
  fly: { allen: { len: 2.4 } },
  // tapas grandes con la cámara lejos: la cámara se arrima a cada tornillo (se ve la herramienta)
  tapa0: { allen: { follow: 0.6 } }, tapa1: { allen: { follow: 0.6 } }, tapa2: { allen: { follow: 0.6 } },
  cam: { oil: { at: [0.2, 0, 11.8], up: [1, 0, 0], frame: true } }, // la gota cae sobre el árbol, adelante (la punta que se ve; entra desde ahí)
  carter: { screws: { follow: 0.8 } }, coilsL: { screws: { follow: 0.75 } }, coilsR: { screws: { follow: 0.75 } },
  runL: { screws: { follow: 0.65 } }, runR: { screws: { follow: 0.65 } }, injL: { screws: { follow: 0.7 } }, injR: { screws: { follow: 0.7 } }, coverL: { screws: { follow: 0.95 } }, coverR: { screws: { follow: 0.95 } },
};
outfit(V8, {
  coj0: 'oil', coj1: 'oil', coj2: 'oil',
  pinion: 'mallet', brida: 'allen', fly: 'allen',
  tapa0: 'allen', tapa1: 'allen', tapa2: 'allen', carter: 'screws',
  piston: 'oil',
  springs: 'oil', coilsL: 'screws', coilsR: 'screws', cam: 'oil',
  cpL: 'allen', cpR: 'allen', tensor: 'allen', idler: 'allen',
  runL: 'screws', runR: 'screws', injL: 'screws', injR: 'screws',
  cpul: 'allen', tens: 'allen', idl: 'allen', pump: 'allen', alt: 'allen',
  coverL: 'screws', coverR: 'screws',
}, { fallback: 'none', view: { fit: 2.6, axis: [0.25, 0.62, 0.74], axisSide: [0.25, 0.62, 0.74], axisTop: [0.15, 0.62, 0.77], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 90 } });
