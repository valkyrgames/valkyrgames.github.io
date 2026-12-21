// ELECTRÓNICA 7 — JOYSTICK
//
// Un joystick arcade: plaqueta con cuatro microinterruptores alrededor del mecanismo de centrado,
// el resorte y el eje de la palanca. La carcasa baja con los agujeros; después la arandela, la bola
// roja, el puerto USB y las cuatro patas de goma. Los seis botones y START van antes de la carcasa, sobre la
// plaqueta, y asoman por los biseles cuando la carcasa baja.
// Lo nuevo: una pieza (el eje) que atraviesa la carcasa ya puesta y recibe la bola por arriba.
//
// Marco U (se arma derecho, B = U): el piso en y = 0, el frente (cable) mira a +z.
//   base x ±3, y 0..0.5, z ±2.2 · plaqueta y 0.5..1.0 · carcasa: paredes hasta y 3.1, tapa 3.1..3.5
//   palanca en (-1.3, 0): mecanismo 1..2, resorte 2..3.1, eje hasta 5.1, bola encima

import * as THREE from 'three';
import { ELEC, elecRoot, part, box3, cyl, plateY, disc, roundRect, X, Y, Z, NY, deviceFinale, lights, move, notes, poseParts, rotAbout } from './kit.js';

const CASE = 0x23262f, CASEL = 0x2b2f3a, PANEL = 0x2f55d4, BEZEL = 0xd9dee8, RED = 0xff3d55;
const LX = -1.3;
const BTN = [];
[0.55, 1.35, 2.15].forEach((x, i) => [0.55, -0.45].forEach((z, j) => BTN.push({ x, z, c: [0xff3d55, 0xffc21a, 0x27c46e, 0x2f9bff, 0x8b4dff, 0xff8a3d][i * 2 + j] })));
const START = [1.35, -1.45];
const SW = [[LX, 1.15], [LX, -1.15], [-2.2, 0], [-0.4, 0]];
// patas de cada microinterruptor: a los dos costados (perpendicular a la palanca), sobre pads de la plaqueta
const SWU = [[0, -1], [0, 1], [1, 0], [-1, 0]]; // hacia el mecanismo
const SWL = SW.map(([x, z], i) => { const [ux, uz] = SWU[i]; return [[x + uz * 0.36, z + ux * 0.36], [x - uz * 0.36, z - ux * 0.36]]; });
const PB = { x0: -2.45, x1: 2.45, z0: -1.85, z1: 1.55, y1: 1.0 };
const PCB_SCR = [[-2.25, 1.35], [2.3, -1.65]];
const CHIP = { x0: 0.45, x1: 2.25, z0: 1.1, z1: 1.42 };
const FEET = [[-2.4, -1.35], [2.4, -1.35], [-2.4, 1.35], [2.4, 1.35]];
const WASH = [LX + 0.88, 0];
const PIV = [LX, 2.6, 0];

function base() {
  return elecRoot((b) => {
    box3(b, [-3, 3], [0, 0.5], [-2.2, 1.7], CASE, {
      r: 0.3,
      sockets: [
        { id: 'pcb', face: '+y', at: [0.3, 0.5, -0.2], pattern: 'key2', s: 0.45 },
        { id: 'shell', face: '+y', at: [2.75, 0.5, -0.5], pattern: 'mono', s: 0.25 },
        ...FEET.map(([x, z], i) => ({ id: `f${i}`, face: '-y', at: [x, 0, z], pattern: 'quad', s: 0.3 })),
      ],
    });
    box3(b, [-3, 3], [0, 0.5], [1.7, 2.2], CASE, { r: 0.12, sockets: [{ id: 'usb', face: '+z', at: [1.5, 0.25, 2.2], pattern: 'mono', s: 0.25 }] });
  }, { name: 'Base', sym: 0 });
}

const pcb = part([0.3, 0.5, -0.2], Y, 'key2', 0.45, ELEC.pcb, (b) => {
  const Yc = PB.y1, cu = 0xe9a23b;
  box3(b, [PB.x0, PB.x1], [0.5, Yc], [PB.z0, PB.z1], ELEC.pcb, {
    r: 0.12,
    sockets: [
      { id: 'gate', face: '+y', at: [LX, Yc, 0], pattern: 'quad', s: 0.45 },
      ...SW.map(([x, z], i) => ({ id: `sw${i}`, face: '+y', at: [x, Yc, z], pattern: 'mono', s: 0.22 })),
      ...BTN.map((k, i) => ({ id: `b${i}`, face: '+y', at: [k.x, Yc, k.z], pattern: 'tri', s: 0.25 })),
      { id: 'start', face: '+y', at: [START[0], Yc, START[1]], pattern: 'duo', s: 0.22 },
    ],
  });
  // como la del timbre: pistas y pads con relieve, sin chiches
  const tr = (pts, w = 0.08) => { for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i]; box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Yc - 0.01, Yc + 0.02], [Math.min(az, bz) - w / 2, Math.max(az, bz) + w / 2], cu, { r: w / 2 - 0.005, bevel: 0.006 }); } };
  const pad = (x, z, r = 0.12) => cyl(b, 'y', r, Yc - 0.01, Yc + 0.03, cu, [x, 0, z], 20, 0.008); // todo lo pintado arranca adentro de la placa: nada coplanar con su cara
  for (const L of SWL) for (const [x, z] of L) pad(x, z);
  for (const k of BTN) b.tube('y', 0.22, 0.34, Yc - 0.01, Yc + 0.03, cu, { center: [k.x, 0, k.z], seg: 28 });
  b.tube('y', 0.22, 0.3, Yc - 0.01, Yc + 0.03, cu, { center: [START[0], 0, START[1]], seg: 24 });
  // chip controlador (USB) con sus patitas
  box3(b, [CHIP.x0, CHIP.x1], [Yc - 0.01, Yc + 0.14], [CHIP.z0, CHIP.z1], ELEC.black, { r: 0.04, bevel: 0.02 });
  for (let i = 0; i < 9; i++) {
    const x = CHIP.x0 + 0.1 + i * 0.2;
    for (const [z0, z1] of [[CHIP.z0 - 0.1, CHIP.z0], [CHIP.z1, CHIP.z1 + 0.1]]) box3(b, [x - 0.03, x + 0.03], [Yc - 0.01, Yc + 0.06], [z0, z1], ELEC.steel, { r: 0.01, bevel: 0.004 });
  }
  // pistas: botones de arriba y microinterruptores al chip; los de abajo y START a la masa
  for (const k of BTN.filter((k) => k.z > 0)) tr([[k.x, k.z + 0.3], [k.x, CHIP.z0 - 0.06]]);
  tr([[SWL[3][1][0], SWL[3][1][1]], [-0.4, 1.2], [CHIP.x0 - 0.04, 1.2]]);
  tr([[SWL[0][1][0], SWL[0][1][1]], [SWL[0][1][0], 1.32], [CHIP.x0 - 0.04, 1.32]]);
  tr([[2.15, -0.45], [2.15, -0.95], [0.55, -0.95], [0.55, -0.45]]);
  tr([[1.35, -0.45], [1.35, -1.45]]);
  tr([[SWL[1][0][0], SWL[1][0][1]], [SWL[1][0][0], -1.45], [0.3, -1.45], [0.3, -0.95], [0.55, -0.95]]);
  tr([[SWL[2][1][0], SWL[2][1][1]], [SWL[2][1][0], -1.6], [SWL[1][0][0], -1.6], [SWL[1][0][0], -1.45]]);
}, 'Plaqueta');

const micro = (i) => part([SW[i][0], 1.0, SW[i][1]], Y, 'mono', 0.22, ELEC.black, (b) => {
  const [x, z] = SW[i], [ux, uz] = SWU[i], lv = Math.hypot(LX - x, z) - 0.6; // la palanquita llega al émbolo del mecanismo
  box3(b, [x - 0.22, x + 0.22], [1.0, 1.4], [z - 0.22, z + 0.22], ELEC.black, { r: 0.05, axis: 'y' });
  // palanquita roja hacia el mecanismo (la empuja el émbolo de acero)
  const ax = [x + ux * 0.22, x + ux * lv].sort((p, q) => p - q), az = [z + uz * 0.22, z + uz * lv].sort((p, q) => p - q);
  box3(b, ux ? ax : [x - 0.07, x + 0.07], [1.25, 1.37], uz ? az : [z - 0.07, z + 0.07], ELEC.red, { r: 0.03, bevel: 0.01 });
  // dos patas de chapa a los costados, que bajan a sus pads
  for (const [px, pz] of SWL[i]) {
    const dx = Math.sign(px - x), dz = Math.sign(pz - z);
    box3(b, dx ? [Math.min(x + dx * 0.2, px), Math.max(x + dx * 0.2, px)].map((v, k) => v + (k ? 0.02 : -0.02)) : [px - 0.05, px + 0.05], [1.0, 1.08], dz ? [Math.min(z + dz * 0.2, pz), Math.max(z + dz * 0.2, pz)].map((v, k) => v + (k ? 0.02 : -0.02)) : [pz - 0.05, pz + 0.05], ELEC.steel, { r: 0.015, bevel: 0.005 });
  }
}, 'Microinterruptor');

const gate = part([LX, 1.0, 0], Y, 'quad', 0.45, ELEC.darkL, (b) => {
  box3(b, [LX - 0.66, LX + 0.66], [1.0, 1.1], [-0.66, 0.66], 0x5d6680, { r: 0.1, bevel: 0.02, axis: 'y' }); // brida atornillada
  box3(b, [LX - 0.5, LX + 0.5], [1.1, 2.0], [-0.5, 0.5], ELEC.darkL, { r: 0.1, axis: 'y', sockets: [{ id: 'spring', face: '+y', at: [LX, 2.0, 0], pattern: 'quad', s: 0.4 }] });
  // cuatro émbolos de acero que empujan las palanquitas de los microinterruptores
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) box3(b, [LX + dx * 0.55 - (dx ? 0.06 : 0.09), LX + dx * 0.55 + (dx ? 0.06 : 0.09)], [1.24, 1.42], [dz * 0.55 - (dz ? 0.06 : 0.09), dz * 0.55 + (dz ? 0.06 : 0.09)], ELEC.steel, { r: 0.03, bevel: 0.01 });
}, 'Mecanismo de centrado', { sym: 90 });

const springPart = part([LX, 2.0, 0], Y, 'quad', 0.4, ELEC.steel, (b) => {
  cyl(b, 'y', 0.5, 2.0, 2.12, ELEC.steel, [LX, 0, 0], 28);
  const pts = [];
  for (let i = 0; i <= 64; i++) { const t = (i / 64) * 4 * Math.PI * 2; pts.push([LX + Math.cos(t) * 0.38, 2.12 + (0.48 * i) / 64, Math.sin(t) * 0.38]); }
  b.pipe(pts, 0.045, ELEC.steel, { seg: 128, radial: 8 });
  b.slab('y', disc(0.5, LX, 0, 32), 2.6, 3.1, ELEC.steel, { bevel: 0.03, sockets: [{ id: 'shaft', at: [LX, 3.1, 0], face: 'top', ref: X, pattern: 'tri', s: 0.3 }] });
}, 'Resorte', { sym: 90 });

const shaft = part([LX, 3.1, 0], Y, 'tri', 0.3, ELEC.steel, (b) => {
  cyl(b, 'y', 0.18, 3.1, 4.62, ELEC.steel, [LX, 0, 0], 16);
  b.slab('y', disc(0.3, LX, 0, 24), 4.6, 5.1, ELEC.steel, { bevel: 0.03, sockets: [{ id: 'ball', at: [LX, 5.1, 0], face: 'top', ref: X, pattern: 'tri', s: 0.3 }] });
}, 'Eje de la palanca', { sym: 120 });

const holes = [disc(0.65, LX, 0, 32), ...BTN.map((k) => disc(0.3, k.x, k.z, 24)), disc(0.25, START[0], START[1], 20), disc(0.3, WASH[0], WASH[1], 16)];
const shell = part([2.75, 0.5, -0.5], Y, 'mono', 0.25, CASEL, (b) => {
  plateY(b, roundRect(6, 4.4, 0.5), holes, 3.1, 3.5, PANEL, 0.04);
  // biseles claros alrededor de cada botón (los botones entran por adentro)
  for (const k of BTN) b.tube('y', 0.3, 0.42, 3.49, 3.58, BEZEL, { center: [k.x, 0, k.z], seg: 32 });
  b.tube('y', 0.25, 0.33, 3.49, 3.56, BEZEL, { center: [START[0], 0, START[1]], seg: 28 });
  // paredes: un solo marco con el mismo contorno que la tapa (antes eran cuatro cajas que se pisaban en
  // las esquinas y asomaban por el costado de la tapa: titilaban)
  plateY(b, roundRect(6, 4.4, 0.5), [roundRect(5.0, 3.8, 0.3)], 0.5, 3.1, CASEL, 0.04);
  box3(b, [WASH[0] - 0.33, WASH[0] + 0.33], [2.98, 3.5], [-0.33, 0.33], CASEL, { r: 0.08, sockets: [{ id: 'washer', face: '+y', at: [WASH[0], 3.5, 0], pattern: 'mono', s: 0.25 }] });
  // franja decorativa
  box3(b, [-2.9, 2.9], [3.49, 3.53], [1.6, 1.8], RED, { r: 0.04, bevel: 0.01, axis: 'y' });
  box3(b, [-2.9, 2.9], [3.49, 3.53], [1.86, 1.92], 0xffc21a, { r: 0.02, bevel: 0.008, axis: 'y' });
}, 'Carcasa');

const washer = part([WASH[0], 3.5, 0], Y, 'mono', 0.25, ELEC.black, (b) => {
  b.tube('y', 0.25, 1.15, 3.5, 3.62, ELEC.black, { center: [LX, 0, 0], seg: 40 });
}, 'Arandela');

const ball = part([LX, 5.1, 0], Y, 'tri', 0.3, RED, (b) => {
  const c = 5.62, r = 0.78, cut = Math.sqrt(r * r - (c - 5.1) ** 2);
  const prof = [[0, 5.1], [cut, 5.1]];
  const a0 = Math.asin((5.1 - c) / r);
  for (let i = 1; i <= 14; i++) { const t = a0 + (i / 14) * (Math.PI / 2 - a0); prof.push([Math.cos(t) * r, c + Math.sin(t) * r]); }
  b.lathe('y', prof, RED, { seg: 36, center: [LX, 0, 0] });
}, 'Bola', { sym: 120 });

const button = (i) => part([BTN[i].x, 1.0, BTN[i].z], Y, 'tri', 0.25, BTN[i].c, (b) => {
  const { x, z, c } = BTN[i];
  // botón de arcade de verdad: microswitch negro sobre su aro de la plaqueta, cuerpo oscuro con la tuerca
  // que lo traba debajo de la tapa, y el capuchón de color que asoma por el bisel
  box3(b, [x - 0.24, x + 0.24], [1.0, 1.34], [z - 0.24, z + 0.24], ELEC.black, { r: 0.05, bevel: 0.015, axis: 'y' });
  cyl(b, 'y', 0.22, 1.34, 3.47, ELEC.dark, [x, 0, z], 20);
  b.lathe('y', [[0.2, 2.94], [0.36, 2.94], [0.36, 3.06], [0.2, 3.06]], ELEC.darkL, { seg: 6, center: [x, 0, z] }); // tuerca
  b.lathe('y', [[0, 3.48], [0.26, 3.48], [0.26, 3.66], [0.2, 3.76], [0, 3.79]], c, { seg: 28, center: [x, 0, z] }); // botón cóncavo de arcade, adentro del bisel
}, 'Botón', { sym: 120 });

const start = part([START[0], 1.0, START[1]], Y, 'duo', 0.22, ELEC.white, (b) => {
  box3(b, [START[0] - 0.2, START[0] + 0.2], [1.0, 1.3], [START[1] - 0.2, START[1] + 0.2], ELEC.black, { r: 0.05, bevel: 0.015, axis: 'y' });
  cyl(b, 'y', 0.17, 1.3, 3.47, ELEC.dark, [START[0], 0, START[1]], 16);
  b.lathe('y', [[0, 3.48], [0.21, 3.48], [0.21, 3.62], [0.15, 3.68], [0, 3.69]], ELEC.white, { seg: 24, center: [START[0], 0, START[1]] });
}, 'Botón START', { sym: 180 });

const usb = part([1.5, 0.25, 2.2], Z, 'mono', 0.25, ELEC.steel, (b) => {
  box3(b, [0.9, 2.1], [0.07, 0.43], [2.2, 2.27], 0x5d6680, { r: 0.1, bevel: 0.015, axis: 'z' }); // chapa atornillada al frente
  box3(b, [1.24, 1.76], [0.12, 0.38], [2.27, 2.42], ELEC.steel, { r: 0.05, bevel: 0.015, axis: 'z' });
  box3(b, [1.32, 1.68], [0.18, 0.32], [2.4, 2.43], ELEC.dark, { r: 0.03, bevel: 0.005, axis: 'z' }); // boca del conector
}, 'Puerto USB');

const foot = (i) => part([FEET[i][0], 0, FEET[i][1]], NY, 'quad', 0.3, ELEC.black, (b) => {
  cyl(b, 'y', 0.4, -0.22, 0, ELEC.black, [FEET[i][0], 0, FEET[i][1]], 20);
}, 'Pata de goma', { sym: 90 });

// ----------------------------------------------------------------- cinemática: palanca y botones
const SEQ = [0, 3, 4, 1, 2, 5]; // orden de las pulsaciones
const finale = deviceFinale({
  demo: 6.4,
  look: [0, 1.6, 0],
  spin: 12,
  orbit: 6,
  show(L, tl, { u, done }) {
    const glow = lights(L, 'js-btn', BTN.map((k) => ({ at: [k.x, 3.95, k.z], color: k.c, size: 1.3 })).concat([{ at: [START[0], 3.8, START[1]], color: 0xffffff, size: 1 }]));
    const I = new THREE.Matrix4();
    if (done) { poseParts(L, 'A', ['shaft', 'ball'], I); BTN.forEach((_, i) => move(L, 'A', `b${i}`, [0, 0, 0], Y, 0, 0)); glow(0); return; }
    // palanca: arriba, derecha, abajo, izquierda y un círculo
    const t = Math.max(0, u - 0.3);
    const amp = 16 * Math.min(1, t / 0.4) * (u < 3.4 ? 1 : 0);
    const ang = t * Math.PI * 1.6;
    const ax = [Math.sin(ang), 0, Math.cos(ang)];
    poseParts(L, 'A', ['shaft', 'ball'], rotAbout(PIV, ax, amp));
    // botones: se aprietan de a uno y se encienden; al final, todos juntos
    const press = (i) => { const p = u - 3.4 - SEQ.indexOf(i) * 0.38; return p >= 0 && p < 0.3 ? Math.sin((p / 0.3) * Math.PI) : 0; };
    BTN.forEach((_, i) => move(L, 'A', `b${i}`, [0, 0, 0], Y, 0, -0.12 * press(i)));
    const all = u > 6.0 ? 1 : 0;
    glow((i) => (i === 6 ? (u >= 0 ? 0.5 + 0.5 * Math.sin(u * 6) : 0) : Math.max(press(i) > 0.05 ? 1 : 0, all, u >= 0 && u < 0.6 ? 0.8 : 0)));
    if (u < 0) tl.bp = -1;
    const k = Math.floor((u - 3.4) / 0.38);
    if (u >= 3.4 && k !== tl.bp && k < 6) { tl.bp = k; notes(L, [[0, [523, 659, 784, 1046, 880, 1318][k], 0.08, 0.18]]); }
    if (u >= 0 && !tl.on) { tl.on = true; notes(L, [[0, 440, 0.06, 0.12], [0.1, 880, 0.06, 0.2]]); }
    if (u < 0) tl.on = false;
  },
});

export const JOYSTICK = {
  id: 'elec-joystick',
  workshop: 'electronica',
  order: 7,
  name: 'Joystick',
  subtitle: 'Microinterruptores, mecanismo de centrado y una palanca que atraviesa la carcasa.',
  doneTitle: '¡JOYSTICK TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Joystick', root: base, zoom: 1.6,
      steps: [
        { id: 'pcb', name: 'Plaqueta', make: pcb, host: { part: 'root', socket: 'pcb' } },
        ...SW.map((_, i) => ({ id: `sw${i}`, name: 'Microinterruptor', make: micro(i), host: { part: 'pcb', socket: `sw${i}` } })),
        { id: 'gate', name: 'Mecanismo de centrado', make: gate, host: { part: 'pcb', socket: 'gate' } },
        { id: 'spring', name: 'Resorte', make: springPart, host: { part: 'gate', socket: 'spring' } },
        { id: 'shaft', name: 'Eje de la palanca', make: shaft, host: { part: 'spring', socket: 'shaft' } },
        // los botones van a la plaqueta con la tapa abierta (se ve dónde calzan); después la carcasa baja y asoman por sus biseles
        ...BTN.map((_, i) => ({ id: `b${i}`, name: 'Botón', make: button(i), host: { part: 'pcb', socket: `b${i}` } })),
        { id: 'start', name: 'Botón START', make: start, host: { part: 'pcb', socket: 'start' } },
        { id: 'shell', name: 'Carcasa', make: shell, host: { part: 'root', socket: 'shell' } },
        { id: 'washer', name: 'Arandela', make: washer, host: { part: 'shell', socket: 'washer' } },
        { id: 'ball', name: 'Bola', make: ball, host: { part: 'shaft', socket: 'ball' } },
        { id: 'usb', name: 'Puerto USB', make: usb, host: { part: 'root', socket: 'usb' } },
        ...FEET.map((_, i) => ({ id: `f${i}`, name: 'Pata de goma', make: foot(i), host: { part: 'root', socket: `f${i}` } })),
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'shell' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 2, 0] },
  thumb: { yaw: 26, pitch: 28 },
  // marco local de cada pieza (enchufe en el origen)
  screwAt: {
    pcb: PCB_SCR.map(([x, z]) => [x - 0.3, -(z + 0.2)]),
    gate: [[-0.56, -0.56], [0.56, -0.56]], // las dos esquinas del lado de la cámara (las de atrás las tapa el mecanismo)
    usb: [[-0.46, 0], [0.46, 0]],
  },
  solderAt: Object.fromEntries(SW.map(([x0, z0], i) => [`sw${i}`, SWL[i].map(([x, z]) => [x - x0, -(z - z0)])])),
  solderPads: false,
};
