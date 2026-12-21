// ELECTRÓNICA 8 — CÁMARA DIGITAL (compacta retro: placas de aluminio arriba y abajo, cuero negro)
//
// Se arma alrededor de un chasis: adelante el sensor, la batería y el capacitor del flash, la
// carcasa delantera de cuero con su montura y el lente en tres tramos (tubo, anillo de enfoque,
// frontal); la ventana del flash, el visor, el LED de autofoco y el agarre. Arriba la placa de
// aluminio con disparador, dial de modos, encendido y zapata; abajo la otra placa con la rosca del
// trípode. Atrás la placa principal con procesador y memoria, la carcasa trasera, la pantalla y los
// botones; a los costados los enganches de la correa.
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el lente mira a +z.
//   chasis x ±3, y 0.5..3.3, z ±0.5 · carcasas z 0.5..1.0 (adelante) y -1.0..-0.5 (atrás)
//   placas de aluminio y 3.3..3.75 (arriba) y 0.1..0.5 (abajo) · lente en (0.6, 1.85)

import { ELEC, elecRoot, part, box3, cyl, plateZ, rect, disc, roundRect, X, Y, Z, NX, NY, NZ, deviceFinale, lights, move, notes, screen } from './kit.js';

const ALU = 0xdfe4ee, ALUD = 0xb9c1d0, LEATHER = 0x2c303b, LEATHERL = 0x3a3f4d, FRAME = 0x1f222b;
const LENS = [0.6, 1.85];
const FLW = { x0: 1.85, x1: 2.85, y0: 2.68, y1: 3.08 }; // ventana del flash (arriba a la derecha)
const VF = { x0: -1.75, x1: -1.0, y0: 2.68, y1: 3.08 }; // visor
const GRIP = { x0: -3.12, x1: -2.25, y0: 0.62, y1: 2.5 };
const TOP = { shutter: [2.25, 0.3], dial: [1.0, 0], power: [2.35, -0.5], shoe: [-0.7, 0] };
const SCR = { x0: -2.6, x1: 0.8, y0: 0.85, y1: 2.95 };
const BACKB = { pad: [2.0, 1.45], keys: [2.1, 2.6] };
const FZ = 1.0, RZ = -1.0; // caras de las carcasas

function chassis() {
  return elecRoot((b) => {
    box3(b, [-3, 3], [0.5, 3.3], [-0.5, 0.5], FRAME, {
      r: 0.12,
      sockets: [
        { id: 'sensor', face: '+z', at: [LENS[0], LENS[1], 0.5], pattern: 'key2', s: 0.4 },
        { id: 'bat', face: '+z', at: [-2.2, 1.5, 0.5], pattern: 'quad', s: 0.4 },
        { id: 'cap', face: '+z', at: [2.35, 2.88, 0.5], pattern: 'mono', s: 0.25 },
        { id: 'front', face: '+z', at: [-0.9, 0.85, 0.5], pattern: 'duo', s: 0.3 },
        { id: 'finder', face: '+z', at: [(VF.x0 + VF.x1) / 2, (VF.y0 + VF.y1) / 2, 0.5], pattern: 'mono', s: 0.2 },
      ],
    });
    // cara de atrás, arriba, abajo y costados (cada una con sus zócalos)
    box3(b, [-2.9, 2.9], [0.6, 3.2], [-0.52, -0.5], FRAME, {
      r: 0.1,
      sockets: [
        { id: 'pcb', face: '-z', at: [0.2, 1.9, -0.52], pattern: 'key3', s: 0.45 },
        { id: 'rear', face: '-z', at: [-2.5, 0.75, -0.52], pattern: 'mono', s: 0.2 },
      ],
    });
    box3(b, [-2.9, 2.9], [3.3, 3.32], [-0.4, 0.4], FRAME, { r: 0.1, sockets: [{ id: 'top', face: '+y', at: [0.2, 3.32, 0], pattern: 'key2', s: 0.4 }] });
    box3(b, [-2.9, 2.9], [0.48, 0.5], [-0.4, 0.4], FRAME, { r: 0.1, sockets: [{ id: 'base', face: '-y', at: [-0.4, 0.48, 0], pattern: 'key2', s: 0.4 }] });
    for (const sx of [-1, 1]) box3(b, sx > 0 ? [3, 3.02] : [-3.02, -3], [2.3, 2.9], [-0.3, 0.3], FRAME, { r: 0.08, sockets: [{ id: sx > 0 ? 'strapR' : 'strapL', face: sx > 0 ? '+x' : '-x', at: [sx * 3.02, 2.6, 0], pattern: 'mono', s: 0.22 }] });
  }, { name: 'Chasis', sym: 0 });
}

// ----------------------------------------------------------------- adentro, adelante
const sensor = part([LENS[0], LENS[1], 0.5], Z, 'key2', 0.4, ELEC.pcb, (b) => {
  // plaqueta más grande que el tubo del lente: sus esquinas quedan a la vista para los tornillos
  box3(b, [LENS[0] - 0.8, LENS[0] + 0.8], [LENS[1] - 0.8, LENS[1] + 0.8], [0.5, 0.62], ELEC.pcb, { r: 0.08, sockets: [{ id: 'lens', face: '+z', at: [LENS[0], LENS[1], 0.62], pattern: 'key2', s: 0.4 }] });
  box3(b, [LENS[0] - 0.36, LENS[0] + 0.36], [LENS[1] - 0.28, LENS[1] + 0.28], [0.62, 0.7], 0x5b4bd6, { r: 0.04, bevel: 0.01, axis: 'z' });
}, 'Sensor');

const battery = part([-2.2, 1.5, 0.5], Z, 'quad', 0.4, ELEC.blue, (b) => {
  box3(b, [-2.75, -1.65], [0.72, 2.3], [0.5, 0.88], ELEC.blue, { r: 0.12, axis: 'z' });
  box3(b, [-2.6, -1.8], [1.3, 1.7], [0.88, 0.9], ELEC.white, { r: 0.05, bevel: 0.01, axis: 'z' });
  for (const x of [-2.45, -2.2, -1.95]) box3(b, [x - 0.05, x + 0.05], [2.22, 2.31], [0.62, 0.76], ELEC.brass, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Batería', { sym: 180 });

const flashCap = part([2.35, 2.88, 0.5], Z, 'mono', 0.25, ELEC.black, (b) => {
  box3(b, [1.95, 2.75], [2.68, 3.08], [0.5, 0.56], ELEC.pcb, { r: 0.05, axis: 'z' });
  cyl(b, 'x', 0.17, 1.6, 2.8, ELEC.black, [0, 2.88, 0.74], 20);
  cyl(b, 'x', 0.175, 1.595, 1.72, ALUD, [0, 2.88, 0.74], 20);
  box3(b, [2.13, 2.57], [2.66, 3.1], [0.86, 0.92], ELEC.pcbD, { r: 0.06, // más grande que el zócalo (antes el agujero se salía de la placa)
    sockets: [{ id: 'win', face: '+z', at: [2.35, 2.88, 0.92], pattern: 'mono', s: 0.2 }] });
}, 'Capacitor del flash');

// ----------------------------------------------------------------- carcasa delantera (cuero)
const MOUNTP = [LENS[0] + 1.1, LENS[1]];
const frontShell = part([-0.9, 0.85, 0.5], Z, 'duo', 0.3, LEATHER, (b) => {
  const holes = [disc(0.95, LENS[0], LENS[1], 56), rect(FLW.x0, FLW.x1, FLW.y0, FLW.y1), rect(VF.x0, VF.x1, VF.y0, VF.y1)];
  plateZ(b, roundRect(6.4, 2.8, 0.4, 0, 1.9), holes, FZ - 0.1, FZ, LEATHER, 0.04);
  // paredes hasta el chasis
  box3(b, [-3.2, -3.0], [0.5, 3.3], [0.5, FZ - 0.08], LEATHER, { r: 0.08, axis: 'z' });
  box3(b, [3.0, 3.2], [0.5, 3.3], [0.5, FZ - 0.08], LEATHER, { r: 0.08, axis: 'z' });
  box3(b, [-3.0, 3.0], [3.12, 3.3], [0.5, FZ - 0.08], LEATHER, { r: 0.06, axis: 'z' });
  box3(b, [-3.0, 3.0], [0.5, 0.68], [0.5, FZ - 0.08], LEATHER, { r: 0.06, axis: 'z' });
  cyl(b, 'z', 0.2, 0.5, FZ - 0.08, LEATHERL, [-0.9, 0.85, 0], 16);
  // pespunte: dos líneas finas arriba y abajo
  for (const y of [0.66, 3.14]) box3(b, [-3.0, 3.0], [y - 0.012, y + 0.012], [FZ, FZ + 0.006], LEATHERL, { r: 0.006, bevel: 0.002, axis: 'z' });
  const tab = (id, [x, y], pattern, s, h = 0.26) => box3(b, [x - h, x + h], [y - h, y + h], [FZ - 0.1, FZ], LEATHER, { r: 0.06, sockets: [{ id, face: '+z', at: [x, y, FZ], pattern, s }] });
  tab('mount', MOUNTP, 'mono', 0.22, 0.2);
  tab('grip', [(GRIP.x0 + GRIP.x1) / 2, (GRIP.y0 + GRIP.y1) / 2], 'duo', 0.3, 0.3);
}, 'Carcasa delantera');

const mount = part([MOUNTP[0], MOUNTP[1], FZ], Z, 'mono', 0.22, ALU, (b) => {
  b.tube('z', 0.97, 1.22, FZ, FZ + 0.16, ALU, { center: [LENS[0], LENS[1], 0], seg: 64 });
  b.tube('z', 1.12, 1.22, FZ + 0.16, FZ + 0.2, ALUD, { center: [LENS[0], LENS[1], 0], seg: 64 });
}, 'Montura');

const lensBase = part([LENS[0], LENS[1], 0.62], Z, 'key2', 0.4, FRAME, (b) => {
  // el tubo apoya en la plaqueta con una pollera hueca: el chip del sensor queda adentro, sin atravesar nada
  b.tube('z', 0.66, 0.9, 0.62, 0.76, FRAME, { center: [LENS[0], LENS[1], 0], seg: 56 });
  b.slab('z', disc(0.9, LENS[0], LENS[1], 56), 0.76, 1.62, FRAME, { bevel: 0.04, sockets: [{ id: 'focus', at: [LENS[0], LENS[1], 1.62], face: 'top', ref: X, pattern: 'quad', s: 0.4 }] });
  b.tube('z', 0.89, 0.93, 1.3, 1.42, ALU, { center: [LENS[0], LENS[1], 0], seg: 56 });
}, 'Tubo del lente', { sym: 0 });

const focusRing = part([LENS[0], LENS[1], 1.62], Z, 'quad', 0.4, FRAME, (b) => {
  b.slab('z', disc(0.84, LENS[0], LENS[1], 56), 1.62, 2.1, FRAME, { bevel: 0.03, sockets: [{ id: 'front', at: [LENS[0], LENS[1], 2.1], face: 'top', ref: X, pattern: 'tri', s: 0.35 }] });
  // estrías de goma del anillo de enfoque
  for (let i = 0; i < 28; i++) {
    const t = (i / 28) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    box3(b, [LENS[0] + c * 0.86 - 0.05, LENS[0] + c * 0.86 + 0.05], [LENS[1] + s * 0.86 - 0.05, LENS[1] + s * 0.86 + 0.05], [1.68, 2.04], LEATHERL, { r: 0.025, bevel: 0.01, axis: 'z' });
  }
  b.tube('z', 0.84, 0.9, 1.62, 1.66, ALU, { center: [LENS[0], LENS[1], 0], seg: 56 });
}, 'Anillo de enfoque', { sym: 90 });

const lensFront = part([LENS[0], LENS[1], 2.1], Z, 'tri', 0.35, FRAME, (b) => {
  const c = [LENS[0], LENS[1], 0];
  b.tube('z', 0.58, 0.78, 2.1, 2.5, FRAME, { center: c, seg: 56 });
  b.tube('z', 0.62, 0.8, 2.5, 2.6, ALU, { center: c, seg: 56 });
  cyl(b, 'z', 0.59, 2.1, 2.2, 0x141a33, c, 48);
  b.lathe('z', [[0, 2.2], [0.59, 2.2], [0.59, 2.36], [0.32, 2.47], [0, 2.49]], 'glass', { seg: 48, center: c });
  box3(b, [LENS[0] - 0.05, LENS[0] + 0.05], [LENS[1] + 0.66, LENS[1] + 0.74], [2.6, 2.62], ELEC.red, { r: 0.03, bevel: 0.01, axis: 'z' }); // punto rojo
}, 'Lente frontal', { sym: 120 });

const flashWin = part([2.35, 2.88, 0.92], Z, 'mono', 0.2, ALU, (b) => {
  box3(b, [FLW.x0 + 0.02, FLW.x1 - 0.02], [FLW.y0 + 0.02, FLW.y1 - 0.02], [0.92, FZ + 0.04], ALU, { r: 0.06, axis: 'z' });
  box3(b, [FLW.x0 + 0.08, FLW.x1 - 0.08], [FLW.y0 + 0.07, FLW.y1 - 0.07], [FZ + 0.04, FZ + 0.07], 0xfff8e6, { r: 0.04, bevel: 0.01, axis: 'z' });
  for (let i = 0; i < 5; i++) { const x = FLW.x0 + 0.2 + i * 0.15; box3(b, [x - 0.012, x + 0.012], [FLW.y0 + 0.09, FLW.y1 - 0.09], [FZ + 0.07, FZ + 0.08], 0xe9dfc4, { r: 0.006, bevel: 0.002, axis: 'z' }); }
}, 'Ventana del flash');

const finder = part([(VF.x0 + VF.x1) / 2, (VF.y0 + VF.y1) / 2, 0.5], Z, 'mono', 0.2, ALU, (b) => {
  box3(b, [VF.x0 + 0.02, VF.x1 - 0.02], [VF.y0 + 0.02, VF.y1 - 0.02], [0.5, FZ + 0.04], ALU, { r: 0.06, axis: 'z' });
  box3(b, [VF.x0 + 0.08, VF.x1 - 0.08], [VF.y0 + 0.07, VF.y1 - 0.07], [FZ + 0.04, FZ + 0.06], 'glass', { r: 0.04, bevel: 0.01, axis: 'z' });
}, 'Visor');

const grip = part([(GRIP.x0 + GRIP.x1) / 2, (GRIP.y0 + GRIP.y1) / 2, FZ], Z, 'duo', 0.3, LEATHER, (b) => {
  box3(b, [GRIP.x0, GRIP.x1], [GRIP.y0, GRIP.y1], [FZ, FZ + 0.4], LEATHERL, { r: 0.3, axis: 'z' });
  for (let i = 0; i < 7; i++) { const y = GRIP.y0 + 0.28 + i * 0.22; box3(b, [GRIP.x0 + 0.08, GRIP.x1 - 0.08], [y - 0.035, y + 0.035], [FZ + 0.4, FZ + 0.44], LEATHER, { r: 0.03, bevel: 0.01, axis: 'z' }); }
}, 'Agarre');

// ----------------------------------------------------------------- placas de aluminio
const topPlate = part([0.2, 3.32, 0], Y, 'key2', 0.4, ALU, (b) => {
  box3(b, [-3.22, 3.22], [3.3, 3.72], [-1.04, 1.04], ALU, {
    r: 0.38,
    sockets: Object.entries(TOP).map(([id, [x, z]]) => ({ id, face: '+y', at: [x, 3.72, z], pattern: { shutter: 'duo', dial: 'hex', power: 'mono', shoe: 'key2' }[id], s: 0.26 })),
  });
  box3(b, [-3.1, 3.1], [3.28, 3.3], [-0.98, 0.98], ALUD, { r: 0.34, bevel: 0.01 });
}, 'Placa superior');

const shutter = part([TOP.shutter[0], 3.72, TOP.shutter[1]], Y, 'duo', 0.26, ALU, (b) => {
  const [x, z] = TOP.shutter;
  b.lathe('y', [[0, 3.72], [0.42, 3.72], [0.42, 3.86], [0, 3.86]], FRAME, { seg: 32, center: [x, 0, z] }); // palanca del zoom
  box3(b, [x + 0.36, x + 0.6], [3.74, 3.84], [z - 0.07, z + 0.07], FRAME, { r: 0.03, bevel: 0.01 });
  b.lathe('y', [[0, 3.86], [0.27, 3.86], [0.27, 3.98], [0.22, 4.02], [0, 4.03]], ALU, { seg: 28, center: [x, 0, z] });
}, 'Disparador', { sym: 180 });

const dial = part([TOP.dial[0], 3.72, TOP.dial[1]], Y, 'hex', 0.26, ALU, (b) => {
  const [x, z] = TOP.dial;
  b.lathe('y', [[0, 3.72], [0.6, 3.72], [0.62, 3.78], [0.62, 4.04], [0.58, 4.08], [0, 4.08]], ALU, { seg: 48, center: [x, 0, z] });
  for (let i = 0; i < 36; i++) { const t = (i / 36) * Math.PI * 2; box3(b, [x + Math.cos(t) * 0.62 - 0.025, x + Math.cos(t) * 0.62 + 0.025], [3.8, 4.02], [z + Math.sin(t) * 0.62 - 0.025, z + Math.sin(t) * 0.62 + 0.025], ALUD, { r: 0.01, bevel: 0.005 }); }
  const marks = [0xffc21a, ELEC.red, ELEC.green, 0x2f9bff, 0xffffff, 0x8b4dff];
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; box3(b, [x + Math.cos(t) * 0.4 - 0.05, x + Math.cos(t) * 0.4 + 0.05], [4.08, 4.1], [z + Math.sin(t) * 0.4 - 0.05, z + Math.sin(t) * 0.4 + 0.05], marks[i], { r: 0.03, bevel: 0.01 }); }
  cyl(b, 'y', 0.16, 4.08, 4.11, FRAME, [x, 0, z], 20);
}, 'Dial de modos', { sym: 60 });

const power = part([TOP.power[0], 3.72, TOP.power[1]], Y, 'mono', 0.2, ELEC.red, (b) => {
  const [x, z] = TOP.power;
  b.lathe('y', [[0, 3.72], [0.17, 3.72], [0.17, 3.8], [0.14, 3.84], [0, 3.84]], ELEC.red, { seg: 20, center: [x, 0, z] });
}, 'Encendido');

const shoe = part([TOP.shoe[0], 3.72, TOP.shoe[1]], Y, 'key2', 0.26, ALUD, (b) => {
  const [x, z] = TOP.shoe;
  box3(b, [x - 0.5, x + 0.5], [3.72, 3.8], [z - 0.45, z + 0.45], FRAME, { r: 0.06 });
  for (const s of [-1, 1]) {
    box3(b, [x - 0.5, x + 0.5], [3.8, 3.9], [z + s * 0.45 - 0.07 * s - 0.035, z + s * 0.45 - 0.07 * s + 0.035], ALUD, { r: 0.02, bevel: 0.01 });
    box3(b, [x - 0.5, x + 0.5], [3.9, 3.94], [z + s * 0.32 - 0.1, z + s * 0.32 + 0.1], ALUD, { r: 0.02, bevel: 0.01 });
  }
  cyl(b, 'y', 0.06, 3.8, 3.83, ELEC.brass, [x, 0, z], 12);
}, 'Zapata');

const basePlate = part([-0.4, 0.48, 0], NY, 'key2', 0.4, ALU, (b) => {
  box3(b, [-3.22, 3.22], [0.08, 0.5], [-1.04, 1.04], ALU, { r: 0.38, sockets: [{ id: 'tripod', face: '-y', at: [LENS[0], 0.08, 0], pattern: 'hex', s: 0.24 }] });
}, 'Placa inferior');

const tripod = part([LENS[0], 0.08, 0], NY, 'hex', 0.24, ALUD, (b) => {
  b.tube('y', 0.12, 0.3, 0.02, 0.08, ALUD, { seg: 24, center: [LENS[0], 0, 0] });
}, 'Rosca de trípode', { sym: 60 });

const strap = (sx) => part([sx * 3.02, 2.6, 0], sx > 0 ? X : NX, 'mono', 0.22, ALU, (b) => {
  box3(b, sx > 0 ? [3.02, 3.3] : [-3.3, -3.02], [2.42, 2.78], [-0.2, 0.2], ALU, { r: 0.08, axis: 'x' });
  b.tube('z', 0.12, 0.2, -0.05, 0.05, ALU, { center: [sx * 3.42, 2.6, 0], seg: 20 });
}, sx > 0 ? 'Enganche derecho' : 'Enganche izquierdo');

// ----------------------------------------------------------------- atrás
const pcb = part([0.2, 1.9, -0.52], NZ, 'key3', 0.45, ELEC.pcb, (b) => {
  box3(b, [-2.7, 2.7], [0.95, 3.05], [-0.64, -0.52], ELEC.pcb, {
    r: 0.1,
    sockets: [
      { id: 'cpu', face: '-z', at: [1.9, 2.45], pattern: 'quad', s: 0.3 },
      { id: 'mem', face: '-z', at: [1.9, 1.25], pattern: 'mono', s: 0.3 },
      { id: 'screen', face: '-z', at: [-0.9, 1.9], pattern: 'key2', s: 0.35 },
    ].map((k) => ({ ...k, at: [k.at[0], k.at[1], -0.64] })),
  });
  for (const y of [1.1, 2.9]) box3(b, [-2.5, 1.2], [y - 0.02, y + 0.02], [-0.65, -0.64], ELEC.copper, { r: 0.01, bevel: 0.003, axis: 'z' });
}, 'Placa principal');

const cpu = part([1.9, 2.45, -0.64], NZ, 'quad', 0.3, ELEC.black, (b) => {
  box3(b, [1.5, 2.3], [2.05, 2.85], [-0.82, -0.64], ELEC.black, { r: 0.04, axis: 'z' });
  box3(b, [1.65, 2.15], [2.2, 2.7], [-0.84, -0.82], ALUD, { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Procesador', { sym: 90 });

const memory = part([1.9, 1.25, -0.64], NZ, 'mono', 0.3, ELEC.dark, (b) => {
  box3(b, [1.45, 2.35], [0.95, 1.55], [-0.82, -0.64], ELEC.dark, { r: 0.04, axis: 'z' });
  box3(b, [1.6, 2.2], [1.05, 1.45], [-0.84, -0.82], 0x2f9bff, { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Memoria');

const rearHoles = [rect(SCR.x0 - 0.06, SCR.x1 + 0.06, SCR.y0 - 0.06, SCR.y1 + 0.06), disc(0.2, BACKB.pad[0], BACKB.pad[1], 16), roundRect(1.1, 0.42, 0.18, BACKB.keys[0], BACKB.keys[1])];
const rearShell = part([-2.5, 0.75, -0.52], NZ, 'mono', 0.2, LEATHER, (b) => {
  plateZ(b, roundRect(6.4, 2.8, 0.4, 0, 1.9), rearHoles, RZ, RZ + 0.1, LEATHER, 0.04);
  box3(b, [-3.2, -3.0], [0.5, 3.3], [RZ + 0.08, -0.5], LEATHER, { r: 0.08, axis: 'z' });
  box3(b, [3.0, 3.2], [0.5, 3.3], [RZ + 0.08, -0.5], LEATHER, { r: 0.08, axis: 'z' });
  box3(b, [-3.0, 3.0], [3.12, 3.3], [RZ + 0.08, -0.5], LEATHER, { r: 0.06, axis: 'z' });
  box3(b, [-3.0, 3.0], [0.5, 0.68], [RZ + 0.08, -0.5], LEATHER, { r: 0.06, axis: 'z' });
  cyl(b, 'z', 0.16, RZ + 0.08, -0.52, LEATHERL, [-2.5, 0.75, 0], 16);
  // apoyapulgar
  box3(b, [2.0, 2.9], [1.95, 2.25], [RZ - 0.06, RZ], LEATHERL, { r: 0.12, axis: 'z' });
  box3(b, [BACKB.pad[0] - 0.26, BACKB.pad[0] + 0.26], [BACKB.pad[1] - 0.26, BACKB.pad[1] + 0.26], [RZ, RZ + 0.1], LEATHER, { r: 0.06, sockets: [{ id: 'pad', face: '-z', at: [BACKB.pad[0], BACKB.pad[1], RZ], pattern: 'quad', s: 0.18 }] });
  box3(b, [BACKB.keys[0] - 0.12, BACKB.keys[0] + 0.12], [BACKB.keys[1] - 0.12, BACKB.keys[1] + 0.12], [RZ, RZ + 0.1], LEATHER, { r: 0.04, sockets: [{ id: 'keys', face: '-z', at: [BACKB.keys[0], BACKB.keys[1], RZ], pattern: 'mono', s: 0.1 }] });
}, 'Carcasa trasera');

const screenPart = part([-0.9, 1.9, -0.64], NZ, 'key2', 0.35, ELEC.black, (b) => {
  cyl(b, 'z', 0.25, RZ + 0.06, -0.64, ELEC.dark, [-0.9, 1.9, 0], 16);
  box3(b, [SCR.x0, SCR.x1], [SCR.y0, SCR.y1], [RZ - 0.06, RZ + 0.06], ELEC.black, { r: 0.1, axis: 'z' });
  box3(b, [SCR.x0 + 0.08, SCR.x1 - 0.08], [SCR.y0 + 0.08, SCR.y1 - 0.08], [RZ - 0.08, RZ - 0.06], 0x1b2340, { r: 0.06, bevel: 0.01, axis: 'z' });
}, 'Pantalla');

const pad = part([BACKB.pad[0], BACKB.pad[1], RZ], NZ, 'quad', 0.18, FRAME, (b) => {
  const [x, y] = BACKB.pad;
  b.lathe('z', [[0, RZ - 0.16], [0.4, RZ - 0.14], [0.48, RZ - 0.06], [0.48, RZ], [0, RZ]], FRAME, { seg: 40, center: [x, y, 0] });
  b.lathe('z', [[0, RZ - 0.2], [0.17, RZ - 0.18], [0.19, RZ - 0.12], [0, RZ - 0.12]], ALU, { seg: 20, center: [x, y, 0] });
  for (let i = 0; i < 4; i++) { const t = (i / 4) * Math.PI * 2; box3(b, [x + Math.cos(t) * 0.32 - 0.04, x + Math.cos(t) * 0.32 + 0.04], [y + Math.sin(t) * 0.32 - 0.04, y + Math.sin(t) * 0.32 + 0.04], [RZ - 0.17, RZ - 0.15], ALUD, { r: 0.02, bevel: 0.005, axis: 'z' }); }
}, 'Botonera', { sym: 90 });

const keys = part([BACKB.keys[0], BACKB.keys[1], RZ], NZ, 'mono', 0.1, FRAME, (b) => {
  const [x, y] = BACKB.keys;
  box3(b, [x - 0.52, x + 0.52], [y - 0.18, y + 0.18], [RZ - 0.04, RZ], FRAME, { r: 0.16, axis: 'z' });
  for (const [dx, col] of [[-0.25, LEATHERL], [0.25, ELEC.green]]) b.lathe('z', [[0, RZ - 0.13], [0.13, RZ - 0.12], [0.15, RZ - 0.07], [0.15, RZ - 0.04], [0, RZ - 0.04]], col, { seg: 20, center: [x + dx, y, 0] });
}, 'Botones');

// ----------------------------------------------------------------- cinemática: lente, foco, flash y foto
function drawPhoto(c, W, H, k) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#7cc8ff'); g.addColorStop(1, '#f4b6e8');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(W * 0.75, H * 0.3, H * 0.13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#3fbf7f'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.7); c.quadraticCurveTo(W * 0.3, H * 0.45, W * 0.6, H * 0.72); c.quadraticCurveTo(W * 0.8, H * 0.6, W, H * 0.68); c.lineTo(W, H); c.fill();
  c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - k * 2)})`; c.fillRect(0, 0, W, H);
}
const finale = deviceFinale({
  demo: 6.6,
  look: [0, 1.9, 0.4],
  spin: 6,
  orbit: 26,
  show(L, tl, { u, done }) {
    const fx = lights(L, 'cam-fx', [{ at: [(FLW.x0 + FLW.x1) / 2, (FLW.y0 + FLW.y1) / 2, FZ + 0.3], color: 0xffffff, size: 16 }, { at: [(VF.x0 + VF.x1) / 2, (VF.y0 + VF.y1) / 2, FZ + 0.15], color: 0xff9a4d, size: 1.1 }]);
    const scr = screen(L, 'cam-scr', { at: [(SCR.x0 + SCR.x1) / 2, (SCR.y0 + SCR.y1) / 2, RZ - 0.09], n: NZ, ref: NX, w: SCR.x1 - SCR.x0 - 0.2, h: SCR.y1 - SCR.y0 - 0.2, res: 128 });
    const lens = (e, f) => { move(L, 'A', 'lensB', [0, 0, 0], Z, 0, e); move(L, 'A', 'focus', [LENS[0], LENS[1], 0], Z, 0, e); move(L, 'A', 'lensF', [LENS[0], LENS[1], 0], Z, 0, e + f); };
    if (done) { lens(0, 0); move(L, 'A', 'shutter', [0, 0, 0], Y, 0, 0); move(L, 'A', 'power', [0, 0, 0], Y, 0, 0); fx(0); scr(() => {}, 0, 0); return; }
    // encendido: el lente sale entero (tubo, anillo y frontal juntos, por la montura)
    move(L, 'A', 'power', [0, 0, 0], Y, 0, u >= 0 && u < 0.25 ? -0.06 * Math.sin((u / 0.25) * Math.PI) : 0);
    const ext = Math.max(0, Math.min(1, (u - 0.2) / 0.9));
    const e = 0.6 * ext * ext * (3 - 2 * ext);
    // enfoque: el anillo gira y el frontal busca (va y viene) con la luz de aviso del visor titilando
    const f = u > 1.3 && u < 2.4 ? 0.05 * Math.sin((u - 1.3) * 14) * (1 - (u - 1.3) / 1.1) : 0;
    lens(e, Math.max(0, f));
    move(L, 'A', 'focus', [LENS[0], LENS[1], 0], Z, u > 1.3 && u < 2.4 ? 25 * Math.sin((u - 1.3) * 5) : 0, e);
    // disparo
    const sp = u - 2.6;
    move(L, 'A', 'shutter', [0, 0, 0], Y, 0, sp >= 0 && sp < 0.25 ? -0.08 * Math.sin((sp / 0.25) * Math.PI) : 0);
    if (u < 0) { tl.snap = false; tl.beep = false; }
    if (u > 1.3 && !tl.beep) { tl.beep = true; notes(L, [[0, 1760, 0.04, 0.08], [0.12, 1760, 0.04, 0.08]]); }
    if (sp >= 0.1 && !tl.snap) {
      tl.snap = true;
      const a = L.game.audio;
      if (a?.ok) { a._noise(a.ctx.currentTime + 0.005, 0.03, 'highpass', 3000, 0.8, 0.12 * (a.volume ?? 1), 0.02); a._noise(a.ctx.currentTime + 0.09, 0.04, 'bandpass', 1500, 1.2, 0.1 * (a.volume ?? 1), 0.03); }
      L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.3);
    }
    const flash = sp >= 0.1 ? Math.exp(-(sp - 0.1) * 9) : 0;
    fx((i) => (i === 0 ? flash : u > 1.3 && u < 2.5 && Math.sin(u * 30) > 0 ? 1 : 0));
    // la foto aparece en la pantalla de atrás
    scr((c, W, H) => {
      if (u < 0.3) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); return; }
      if (sp < 0.1) { // vista en vivo
        drawPhoto(c, W, H, 1);
        c.strokeStyle = '#fff'; c.lineWidth = 2; const s = 14 + (u > 1.3 && u < 2.4 ? 4 * Math.sin(u * 14) : 0);
        c.strokeRect(W / 2 - s, H / 2 - s, s * 2, s * 2);
        return;
      }
      drawPhoto(c, W, H, (sp - 0.1) * 1.5);
    }, u, u < 0 ? 0 : 1);
  },
});

export const CAMARA = {
  id: 'elec-camara',
  workshop: 'electronica',
  order: 8,
  name: 'Cámara digital',
  subtitle: 'Una compacta retro: sensor y lente en tres tramos adelante, placas de aluminio arriba y abajo, pantalla atrás.',
  doneTitle: '¡CÁMARA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Cámara', root: chassis, zoom: 1.6,
      steps: [
        { id: 'sensor', name: 'Sensor', make: sensor, host: { part: 'root', socket: 'sensor' } },
        { id: 'battery', name: 'Batería', make: battery, host: { part: 'root', socket: 'bat' } },
        { id: 'cap', name: 'Capacitor del flash', make: flashCap, host: { part: 'root', socket: 'cap' } },
        { id: 'pcb', name: 'Placa principal', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'cpu', name: 'Procesador', make: cpu, host: { part: 'pcb', socket: 'cpu' } },
        { id: 'mem', name: 'Memoria', make: memory, host: { part: 'pcb', socket: 'mem' } },
        { id: 'top', name: 'Placa superior', make: topPlate, host: { part: 'root', socket: 'top' } },
        { id: 'base', name: 'Placa inferior', make: basePlate, host: { part: 'root', socket: 'base' } },
        { id: 'front', name: 'Carcasa delantera', make: frontShell, host: { part: 'root', socket: 'front' } },
        { id: 'lensB', name: 'Tubo del lente', make: lensBase, host: { part: 'sensor', socket: 'lens' } },
        { id: 'mount', name: 'Montura', make: mount, host: { part: 'front', socket: 'mount' } },
        { id: 'focus', name: 'Anillo de enfoque', make: focusRing, host: { part: 'lensB', socket: 'focus' } },
        { id: 'lensF', name: 'Lente frontal', make: lensFront, host: { part: 'focus', socket: 'front' } },
        { id: 'flashWin', name: 'Ventana del flash', make: flashWin, host: { part: 'cap', socket: 'win' } },
        { id: 'finder', name: 'Visor', make: finder, host: { part: 'root', socket: 'finder' } },
        { id: 'grip', name: 'Agarre', make: grip, host: { part: 'front', socket: 'grip' } },
        { id: 'shutter', name: 'Disparador', make: shutter, host: { part: 'top', socket: 'shutter' } },
        { id: 'dial', name: 'Dial de modos', make: dial, host: { part: 'top', socket: 'dial' } },
        { id: 'power', name: 'Encendido', make: power, host: { part: 'top', socket: 'power' } },
        { id: 'shoe', name: 'Zapata', make: shoe, host: { part: 'top', socket: 'shoe' } },
        { id: 'tripod', name: 'Rosca de trípode', make: tripod, host: { part: 'base', socket: 'tripod' } },
        { id: 'rear', name: 'Carcasa trasera', make: rearShell, host: { part: 'root', socket: 'rear' } },
        { id: 'screen', name: 'Pantalla', make: screenPart, host: { part: 'pcb', socket: 'screen' } },
        { id: 'pad', name: 'Botonera', make: pad, host: { part: 'rear', socket: 'pad' } },
        { id: 'keys', name: 'Botones', make: keys, host: { part: 'rear', socket: 'keys' } },
        { id: 'strapL', name: 'Enganche izquierdo', make: strap(-1), host: { part: 'root', socket: 'strapL' } },
        { id: 'strapR', name: 'Enganche derecho', make: strap(1), host: { part: 'root', socket: 'strapR' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'front' }, { asm: 'A', part: 'rear' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 1.9, 0.4] },
  thumb: { yaw: 28, pitch: 16 },
  screwAt: { sensor: [[0.68, 0.68], [-0.68, -0.68]], top: [[-2.6, 0], [2.55, 0.05]], shoe: [[-0.35, 0], [0.35, 0]] }, // placa superior: sobre el chasis (las carcasas llegan después); zapata: en el fondo del canal // esquinas de la plaqueta del sensor, afuera del tubo del lente
};
