// METALURGIA 9 — MINI TORNO
//
// Un torno de banco verde sobre su bandeja de virutas: la bancada, el cabezal con la tapa de
// poleas, el husillo y el plato de tres mordazas; el carro con su delantal y su volante, el carro
// transversal con su volante, la torreta con la cuchilla y su tornillo; la contrapunta (con la pínula y
// el punto giratorio ya montados) y su volante.
// Lo nuevo: el husillo gira el plato; el carro corre a lo largo de la bancada y el transversal
// acerca la cuchilla a la pieza (cada volante gira con su avance).
//
// Marco U (de frente, B = U): el piso en y = 0; el eje del torno a lo largo de x en y = SY, z = 0.
//   bandeja y 0..0.3 · bancada 0.3..1.2 · cabezal x -3.6..-1.9 · plato -1.85..-1.0 · contrapunta 2.2..3.4
//   carro y 1.2..1.7 · transversal 1.7..2.05 · torreta 2.05..2.75 (cuchilla en y = SY, punta en z = 0.75)

import { roundRectPts, circlePts } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, metalPart, rimPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale, propMesh } from './metal.js';

const BT = UPRIGHT;
const SY = 2.5;
const TRAY = { x: 4.2, z: 1.6, y1: 0.3 };
const BED = { x: 3.6, z: 0.9, y0: 0.3, y1: 1.2 };
const HS = { x0: -3.6, x1: -1.9, y1: 3.3, z: 0.85 };
const CHK = { x0: -1.85, x1: -1.3, r: 0.8, jaw: [-1.3, -1.0] };
const CAR = { x0: -0.3, x1: 0.9, y1: 1.7, apron: [0.92, 1.12], ay0: 0.6 };
const XS = { x0: -0.1, x1: 0.7, y1: 2.05, z0: -0.7, z1: 1.5 };
const POST = { x0: 0.1, x1: 0.5, z0: 0.72, z1: 1.25, y1: 2.75, slot: [SY - 0.07, SY + 0.07] };
const TOOL = { x0: 0.22, x1: 0.38, tip: 0.75, z1: 1.55 };
const CLAMP = { x: 0.3, z: 0.92 };
const TS = { x0: 2.2, x1: 3.4, y1: 2.0, z: 0.8 };
const QUILL = { r: 0.25, x0: 1.7, bore: 0.27 };
const CENTER = { tip: 1.4 };
const TRAV = 0.9, FEED = 0.33;
const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
const JAWS = [30, 150, 270].map((d) => (d * Math.PI) / 180); // arriba queda libre para la pieza
const cl = (k) => Math.min(1, Math.max(0, k));
const sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };

// ----------------------------------------------------------------- bandeja (raíz) y bancada
function tray() {
  return metalRoot(BT, (b) => {
    box3(b, [-TRAY.x, TRAY.x], [0, TRAY.y1], [-TRAY.z, TRAY.z], METAL.iron, {
      r: 0.3, bevel: 0.05,
      sockets: [{ id: 'bed', face: '+y', at: [0, TRAY.y1, 0], pattern: 'key2', s: 0.6 }],
    });
    // reborde de la bandeja
    for (const s of [-1, 1]) {
      box3(b, [-TRAY.x, TRAY.x], [TRAY.y1 - 0.02, 0.5], s > 0 ? [TRAY.z - 0.12, TRAY.z] : [-TRAY.z, -TRAY.z + 0.12], METAL.iron, { r: 0.05, bevel: 0.03, axis: 'z' });
      box3(b, s > 0 ? [TRAY.x - 0.12, TRAY.x] : [-TRAY.x, -TRAY.x + 0.12], [TRAY.y1 - 0.02, 0.5], [-TRAY.z + 0.1, TRAY.z - 0.1], METAL.iron, { r: 0.05, bevel: 0.03, axis: 'x' });
    }
  }, { name: 'Bandeja de virutas', sym: 0 });
}

function bed() {
  return metalPart(BT, [0, TRAY.y1, 0], UP, X, 'key2', 0.6, METAL.green, (b) => {
    box3(b, [-BED.x, BED.x], [BED.y0, BED.y1], [-BED.z, BED.z], METAL.green, {
      r: 0.12, bevel: 0.05,
      sockets: [{ id: 'head', face: '+y', at: [(HS.x0 + HS.x1) / 2, BED.y1, 0], pattern: 'key3', s: 0.55 }],
    });
    // guías pulidas
    for (const z of [[-0.85, -0.55], [0.55, 0.85]]) box3(b, [-BED.x + 0.05, BED.x - 0.05], [BED.y1 - 0.02, BED.y1 + 0.005], z, METAL.steel, { r: 0.02, bevel: 0.01 });
    b.virtualSocket('carriage', [(CAR.x0 + CAR.x1) / 2, BED.y1 + 0.005, 0], UP, X, 'mono', roundRectPts(CAR.x1 - CAR.x0, 2 * BED.z, 0.08));
    b.virtualSocket('tail', [(TS.x0 + TS.x1) / 2, BED.y1 + 0.005, 0], UP, X, 'mono', roundRectPts(TS.x1 - TS.x0, 2 * TS.z, 0.1));
  }, { name: 'Bancada', sym: 0 });
}

// ----------------------------------------------------------------- cabezal, tapa, husillo y plato
function headstock() {
  return metalPart(BT, [(HS.x0 + HS.x1) / 2, BED.y1, 0], UP, X, 'key3', 0.55, METAL.green, (b) => {
    box3(b, [HS.x0, HS.x1], [BED.y1 + 0.005, HS.y1], [-HS.z, HS.z], METAL.green, {
      r: 0.25, bevel: 0.06,
      sockets: [{ id: 'cover', face: '-x', at: [HS.x0, (BED.y1 + HS.y1) / 2, 0], pattern: 'key2', s: 0.5 }],
    });
    b.tube('x', 0.2, 0.55, HS.x1 - 0.02, HS.x1 + 0.03, METAL.greenD, { center: [0, SY, 0], seg: 32, c: 0.02 });
    seatSocket(b, 'spindle', [HS.x1 + 0.03, SY, 0], X, UP, 0.5);
  }, { name: 'Cabezal', sym: 0 });
}

function cover() {
  return metalPart(BT, [HS.x0, (BED.y1 + HS.y1) / 2, 0], [-1, 0, 0], UP, 'key2', 0.5, METAL.greenD, (b) => {
    box3(b, [HS.x0 - 0.4, HS.x0 - 0.005], [BED.y1 + 0.15, HS.y1 - 0.1], [-HS.z + 0.1, HS.z - 0.1], METAL.greenD, { r: 0.3, bevel: 0.06, axis: 'x' });
  }, { name: 'Tapa de poleas', sym: 0 });
}

function spindle() {
  return seatPart(BT, [HS.x1 + 0.03, SY, 0], X, UP, 0.5, METAL.steel, (b) => {
    b.lathe('x', [[0, HS.x1 + 0.035], [0.5, HS.x1 + 0.035], [0.5, CHK.x0 - 0.005], [0, CHK.x0 - 0.005]], METAL.steel, { center: [0, SY, 0], seg: 32 });
    seatSocket(b, 'chuck', [CHK.x0, SY, 0], X, UP, CHK.r);
  }, { name: 'Husillo', sym: 0 });
}

function chuck() {
  return seatPart(BT, [CHK.x0, SY, 0], X, UP, CHK.r, METAL.steel, (b) => {
    b.lathe('x', [[0, CHK.x0], [CHK.r - 0.05, CHK.x0], [CHK.r, CHK.x0 + 0.05], [CHK.r, CHK.x1 - 0.06], [CHK.r - 0.06, CHK.x1], [0, CHK.x1]], METAL.steel, { center: [0, SY, 0], seg: 40 });
    for (const a of JAWS) {
      const ca = Math.cos(a), sa = Math.sin(a);
      // mordaza escalonada: de r 0.43 a 0.7, ancho 0.22 (prisma en x: u = -z, v = y)
      const pts = [[0.43, -0.11], [0.7, -0.11], [0.7, 0.11], [0.43, 0.11]].map(([r, t]) => [-(ca * r - sa * t), SY + sa * r + ca * t]);
      b.prism('x', pts, CHK.jaw[0] - 0.01, CHK.jaw[1], METAL.steelD, 0.02);
    }
  }, { name: 'Plato de tres mordazas', sym: 0 });
}

// ----------------------------------------------------------------- carro, transversal, torreta y cuchilla
// cada volante entra en una punta de eje que sale de su pieza y queda sujeto con una tuerca:
// es redondo, así que entra en cualquier posición (free)
const HUB = 0.14, NUT = { r: 0.11, h: 0.09, bore: 0.05 };
function stub(b, axis, C) {
  const along = axis === 'z' ? C[2] : C[0];
  const center = axis === 'z' ? [C[0], C[1], 0] : [0, C[1], C[2]];
  b.lathe(axis, [[0, along - 0.02], [0.047, along - 0.02], [0.047, along + HUB + NUT.h - 0.005], [0.035, along + HUB + NUT.h + 0.01], [0, along + HUB + NUT.h + 0.01]], METAL.steel, { center, seg: 14 });
}
const nutAt = (axis, C) => (axis === 'z' ? [C[0], C[1], C[2] + HUB] : [C[0] + HUB, C[1], C[2]]);
function nutSeat(b, axis, C) { seatSocket(b, 'nut', nutAt(axis, C), axis === 'z' ? Z : X, axis === 'z' ? X : UP, NUT.r); }
const hex6 = (r, cx, cy) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
function wheelNut(axis, C) {
  const P = nutAt(axis, C);
  return seatPart(BT, P, axis === 'z' ? Z : X, axis === 'z' ? X : UP, NUT.r, METAL.steelD, (b) => {
    if (axis === 'z') b.ringPrism('z', hex6(NUT.r, P[0], P[1]), circlePts(NUT.bore, 16, P[0], P[1]), P[2] + 0.004, P[2] + NUT.h, METAL.steelD, 0.015);
    else b.ringPrism('x', hex6(NUT.r, P[1], P[2]).map(([u, v]) => [v, u]), circlePts(NUT.bore, 16, P[2], P[1]), P[0] + 0.004, P[0] + NUT.h, METAL.steelD, 0.015);
  }, { name: 'Tuerca del volante', sym: 60 });
}

function wheelGeo(b, axis, C, r, color) {
  // volante: aro, rayos, cubo y manija
  if (axis === 'z') {
    const [x, y, z0] = C;
    b.tube('z', r - 0.08, r, z0, z0 + 0.1, color, { center: [x, y, 0], seg: 32, c: 0.02 });
    b.tube('z', 0.05, 0.14, z0, z0 + 0.14, color, { center: [x, y, 0], seg: 20, c: 0.02 });
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; b.box([x + Math.cos(a) * (r / 2), y + Math.sin(a) * (r / 2), z0 + 0.05], [r - 0.15, 0.06, 0.06], color, 0.02, [0, 0, a]); }
    b.lathe('z', [[0, z0 + 0.1], [0.06, z0 + 0.1], [0.07, z0 + 0.4], [0, z0 + 0.42]], METAL.rubber, { center: [x + r - 0.04, y, 0], seg: 12 });
  } else {
    const [x0, y, z] = C;
    b.tube('x', r - 0.08, r, x0, x0 + 0.1, color, { center: [0, y, z], seg: 32, c: 0.02 });
    b.tube('x', 0.05, 0.14, x0, x0 + 0.14, color, { center: [0, y, z], seg: 20, c: 0.02 });
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; b.box([x0 + 0.05, y + Math.sin(a) * (r / 2), z + Math.cos(a) * (r / 2)], [0.06, 0.06, r - 0.15], color, 0.02, [-a, 0, 0]); }
    b.lathe('x', [[0, x0 + 0.1], [0.06, x0 + 0.1], [0.07, x0 + 0.4], [0, x0 + 0.42]], METAL.rubber, { center: [0, y + r - 0.04, z], seg: 12 });
  }
}

const CW = [0.3, 0.95, CAR.apron[1] + 0.005]; // volante del carro (en el delantal)
function carriage() {
  return rimPart(BT, [(CAR.x0 + CAR.x1) / 2, BED.y1 + 0.005, 0], UP, X, roundRectPts(CAR.x1 - CAR.x0, 2 * BED.z, 0.08), METAL.green, (b) => {
    box3(b, [CAR.x0, CAR.x1], [BED.y1 + 0.01, CAR.y1], [-BED.z, BED.z + 0.02], METAL.green, { r: 0.08, bevel: 0.04 });
    box3(b, [CAR.x0, CAR.x1], [CAR.ay0, CAR.y1 - 0.01], CAR.apron, METAL.green, { r: 0.08, bevel: 0.04, axis: 'z' });
    stub(b, 'z', CW);
    seatSocket(b, 'cwheel', CW, Z, X, 0.35);
    b.virtualSocket('cross', [(XS.x0 + XS.x1) / 2, CAR.y1, (XS.z0 + XS.z1) / 2], UP, X, 'mono', roundRectPts(XS.x1 - XS.x0, XS.z1 - XS.z0, 0.06));
  }, { name: 'Carro', sym: 0 });
}

function carriageWheel() {
  return seatPart(BT, CW, Z, X, 0.35, METAL.chrome, (b) => { wheelGeo(b, 'z', CW, 0.35, METAL.chrome); nutSeat(b, 'z', CW); }, { name: 'Volante del carro', sym: 0, free: true });
}

const XW = [(XS.x0 + XS.x1) / 2, (CAR.y1 + XS.y1) / 2, XS.z1 + 0.005]; // volante del transversal
function crossSlide() {
  return rimPart(BT, [(XS.x0 + XS.x1) / 2, CAR.y1, (XS.z0 + XS.z1) / 2], UP, X, roundRectPts(XS.x1 - XS.x0, XS.z1 - XS.z0, 0.06), METAL.green, (b) => {
    box3(b, [XS.x0, XS.x1], [CAR.y1 + 0.005, XS.y1], [XS.z0, XS.z1], METAL.greenD, { r: 0.06, bevel: 0.03 });
    stub(b, 'z', XW);
    seatSocket(b, 'xwheel', XW, Z, X, 0.3);
    b.virtualSocket('post', [(POST.x0 + POST.x1) / 2, XS.y1, (POST.z0 + POST.z1) / 2], UP, X, 'mono', roundRectPts(POST.x1 - POST.x0, POST.z1 - POST.z0, 0.05));
  }, { name: 'Carro transversal', sym: 0 });
}

function crossWheel() {
  return seatPart(BT, XW, Z, X, 0.3, METAL.chrome, (b) => { wheelGeo(b, 'z', XW, 0.3, METAL.chrome); nutSeat(b, 'z', XW); }, { name: 'Volante del transversal', sym: 0, free: true });
}

function toolPost() {
  return rimPart(BT, [(POST.x0 + POST.x1) / 2, XS.y1, (POST.z0 + POST.z1) / 2], UP, X, roundRectPts(POST.x1 - POST.x0, POST.z1 - POST.z0, 0.05), METAL.steelD, (b) => {
    box3(b, [POST.x0, POST.x1], [XS.y1 + 0.005, POST.slot[0]], [POST.z0, POST.z1], METAL.steelD, { r: 0.05, bevel: 0.02 });
    b.ringPrism('y', roundRectPts(POST.x1 - POST.x0, POST.z1 - POST.z0, 0.05, (POST.x0 + POST.x1) / 2, -(POST.z0 + POST.z1) / 2), circlePts(0.065, 16, CLAMP.x, -CLAMP.z), POST.slot[1], POST.y1, METAL.steelD, 0.02);
    // columna del costado que une las dos mitades (la cuchilla entra por adelante)
    box3(b, [POST.x0, POST.x0 + 0.08], [POST.slot[0] - 0.01, POST.slot[1] + 0.01], [POST.z0, POST.z1], METAL.steelD, { r: 0.02, bevel: 0.01 });
    seatSocket(b, 'tool', [(TOOL.x0 + TOOL.x1) / 2, SY, POST.z1], Z, UP, 0.2);
    seatSocket(b, 'clamp', [CLAMP.x, POST.y1, CLAMP.z], UP, X, 0.16);
  }, { name: 'Torreta', sym: 0 });
}

function tool() {
  return seatPart(BT, [(TOOL.x0 + TOOL.x1) / 2, SY, POST.z1], Z, UP, 0.2, METAL.steel, (b) => {
    // barra cuadrada con la punta afilada hacia el eje (prisma en y: u = x, v = -z)
    const pts = [[TOOL.x0, -TOOL.z1], [TOOL.x1, -TOOL.z1], [TOOL.x1, -TOOL.tip - 0.12], [(TOOL.x0 + TOOL.x1) / 2, -TOOL.tip], [TOOL.x0, -TOOL.tip - 0.08]];
    b.prism('y', pts, SY - 0.06, SY + 0.06, METAL.steel, 0.012);
  }, { name: 'Cuchilla', sym: 0 });
}

function clamp() {
  return seatPart(BT, [CLAMP.x, POST.y1, CLAMP.z], UP, X, 0.16, METAL.chrome, (b) => {
    b.lathe('y', [[0, POST.slot[1] + 0.005], [0.05, POST.slot[1] + 0.005], [0.05, POST.y1 + 0.005], [0.16, POST.y1 + 0.005], [0.16, POST.y1 + 0.12], [0.12, POST.y1 + 0.16], [0, POST.y1 + 0.16]], METAL.chrome, { center: [CLAMP.x, 0, CLAMP.z], seg: 6 });
    b.lathe('x', [[0, CLAMP.x - 0.3], [0.04, CLAMP.x - 0.3], [0.04, CLAMP.x + 0.3], [0, CLAMP.x + 0.3]], METAL.chrome, { center: [0, POST.y1 + 0.1, CLAMP.z], seg: 10 });
  }, { name: 'Tornillo de la torreta', sym: 0 });
}

// ----------------------------------------------------------------- contrapunta
const TW = [TS.x1 + 0.005, SY, 0];
function tailstock() {
  return rimPart(BT, [(TS.x0 + TS.x1) / 2, BED.y1 + 0.005, 0], UP, X, roundRectPts(TS.x1 - TS.x0, 2 * TS.z, 0.1), METAL.green, (b) => {
    box3(b, [TS.x0, TS.x1], [BED.y1 + 0.01, TS.y1], [-TS.z, TS.z], METAL.green, { r: 0.15, bevel: 0.05 });
    b.tube('x', QUILL.bore, 0.5, TS.x0, TS.x1, METAL.green, { center: [0, SY, 0], seg: 32, c: 0.05 });
    box3(b, [TS.x0 + 0.1, TS.x1 - 0.1], [TS.y1 - 0.02, SY - 0.3], [-0.4, 0.4], METAL.green, { r: 0.1, bevel: 0.03, axis: 'x' });
    // pínula con el punto giratorio (viene montada en la contrapunta)
    b.lathe('x', [[0, QUILL.x0], [QUILL.r - 0.03, QUILL.x0], [QUILL.r, QUILL.x0 + 0.03], [QUILL.r, TS.x1 - 0.01], [0, TS.x1 - 0.01]], METAL.chrome, { center: [0, SY, 0], seg: 28 });
    b.lathe('x', [[0, CENTER.tip], [0.2, CENTER.tip + 0.17], [0.22, QUILL.x0 - 0.08], [0.22, QUILL.x0 + 0.01], [0, QUILL.x0 + 0.01]], METAL.steel, { center: [0, SY, 0], seg: 24 });
    stub(b, 'x', TW);
    seatSocket(b, 'twheel', TW, X, UP, 0.4);
  }, { name: 'Contrapunta', sym: 0 });
}

function tailWheel() {
  return seatPart(BT, TW, X, UP, 0.4, METAL.chrome, (b) => { wheelGeo(b, 'x', TW, 0.4, METAL.chrome); nutSeat(b, 'x', TW); }, { name: 'Volante de la contrapunta', sym: 0, free: true });
}

// ----------------------------------------------------------------- mecanismo
function pose(L, spin, trav, feed) {
  const a = L.asm.A;
  if (!a) return;
  const P = a.parts;
  hingePose(P.spindle, a.root, [0, SY, 0], X, spin, 0);
  hingePose(P.carriage, a.root, [0, 0, 0], X, 0, trav);
  hingePose(P.cwheel, a.root, [CW[0], CW[1], 0], Z, (trav / 0.3) * 360, 0);
  hingePose(P.cross, a.root, [0, 0, 0], [0, 0, -1], 0, feed);
  hingePose(P.xwheel, a.root, [XW[0], XW[1], 0], Z, -(feed / 0.1) * 360, 0);
}
function animate(L, deg) {
  const s = swing(deg);
  pose(L, deg * 4, TRAV * s, FEED * sm((s - 0.1) / 0.3) * (1 - sm((s - 0.85) / 0.15)));
}

// final: la barra de bronce cae entre el plato y el punto, gira, la cuchilla entra y la recorre
const BAR = { x0: CHK.jaw[0] + 0.02, x1: CENTER.tip - 0.005, r: 0.4 };
function act(L, tl, u) {
  const rec = L.asm.A;
  let m = L.props?.work;
  if (!m) {
    m = L.prop('work', propMesh((b) => {
      b.lathe('x', [[0, BAR.x0], [BAR.r - 0.03, BAR.x0], [BAR.r, BAR.x0 + 0.03], [BAR.r, BAR.x1 - 0.03], [BAR.r - 0.03, BAR.x1], [0.06, BAR.x1], [0.06, BAR.x1 - 0.06], [0, BAR.x1 - 0.06]], METAL.brass, { seg: 10 });
    }));
    rec.root.add(m);
  }
  const d = cl((u - 0.2) / 0.5);
  const spin = 360 * 6 * sm((u - 1.1) / 3.4);
  m.visible = u > 0.2;
  m.position.set(0, SY + 3.5 * (1 - d * d), 0);
  m.rotation.x = (spin * Math.PI) / 180;
  const feed = FEED * (sm((u - 1.4) / 0.5) - sm((u - 3.6) / 0.4));
  const trav = TRAV * sm((u - 1.9) / 1.6);
  const crank = trav / TRAV * 180;
  if (Math.floor(spin / 90) !== Math.floor((tl.lastSpin || 0) / 90)) L.game.audio.tick?.();
  tl.lastSpin = spin;
  L.crank = crank;
  pose(L, spin, trav, feed);
  if (u < 0.1) tl.down = tl.end = false;
  if (u > 0.7 && !tl.down) { tl.down = true; L.game.audio.clack?.(0, 0.7, true); }
  if (u > 4.0 && !tl.end) { tl.end = true; L.game.audio.seatThunk?.(0.6); }
}

export const TORNO = {
  id: 'metal-torno',
  workshop: 'metal',
  order: 10,
  name: 'Mini torno',
  subtitle: 'El husillo gira el plato; el carro recorre la bancada y el transversal acerca la cuchilla.',
  doneTitle: '¡MINI TORNO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Mini torno', root: tray, zoom: 1.7,
      steps: [
        { id: 'bed', name: 'Bancada', make: bed, host: { part: 'root', socket: 'bed' } },
        { id: 'head', name: 'Cabezal', make: headstock, host: { part: 'bed', socket: 'head' } },
        { id: 'cover', name: 'Tapa de poleas', make: cover, host: { part: 'head', socket: 'cover' } },
        { id: 'spindle', name: 'Husillo', make: spindle, host: { part: 'head', socket: 'spindle' } },
        { id: 'chuck', name: 'Plato de tres mordazas', make: chuck, host: { part: 'spindle', socket: 'chuck' } },
        { id: 'carriage', name: 'Carro', make: carriage, host: { part: 'bed', socket: 'carriage' } },
        { id: 'cwheel', name: 'Volante del carro', make: carriageWheel, host: { part: 'carriage', socket: 'cwheel' } },
        { id: 'cnut', name: 'Tuerca del volante', make: () => wheelNut('z', CW), host: { part: 'cwheel', socket: 'nut' } },
        { id: 'cross', name: 'Carro transversal', make: crossSlide, host: { part: 'carriage', socket: 'cross' } },
        { id: 'xwheel', name: 'Volante del transversal', make: crossWheel, host: { part: 'cross', socket: 'xwheel' } },
        { id: 'xnut', name: 'Tuerca del volante', make: () => wheelNut('z', XW), host: { part: 'xwheel', socket: 'nut' } },
        { id: 'post', name: 'Torreta', make: toolPost, host: { part: 'cross', socket: 'post' } },
        { id: 'tool', name: 'Cuchilla', make: tool, host: { part: 'post', socket: 'tool' } },
        { id: 'clamp', name: 'Tornillo de la torreta', make: clamp, host: { part: 'post', socket: 'clamp' } },
        { id: 'tail', name: 'Contrapunta', make: tailstock, host: { part: 'bed', socket: 'tail' } },
        { id: 'twheel', name: 'Volante de la contrapunta', make: tailWheel, host: { part: 'tail', socket: 'twheel' } },
        { id: 'tnut', name: 'Tuerca del volante', make: () => wheelNut('x', TW), host: { part: 'twheel', socket: 'nut' } },
      ],
    },
  ],
  animate,
  crankRate: 40,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.4 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [0, 1.8, 0.2] },
  thumb: { yaw: 24, pitch: 18 },
};
