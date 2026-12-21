// ELECTRÓNICA 2 — TIMBRE
//
// Un timbre de pared: base gris, plaqueta con altavoz, contactos del pulsador y un LED piloto. La
// carcasa plateada entra de frente sobre todo eso; por sus aberturas pasan el pulsador amarillo
// (hasta los contactos) y la rejilla (hasta el altavoz). Dos tornillos la cierran.
// Lo nuevo: piezas que entran a través de los agujeros de una tapa ya puesta.
//
// Marco U (se arma derecho, B = U): la base apoya en la pared (z = 0), el frente mira a +z.
//   base     x ±2, y ±3, z 0..0.6 · placa z 0.6..1.15 · altavoz y contactos hasta z 1.7
//   carcasa  frente z 1.95..2.45 (agujeros: botón, rejilla, LED, tornillos), paredes hasta la base

import { ELEC, elecRoot, part, box3, shell, cyl, plateZ, rect, disc, roundRect, X, Y, Z, deviceFinale, lights, move, notes, rings } from './kit.js';

const GREY = 0xc9cfdc, SILVER = 0xe8ecf4, BELL = 0xffc21a;
const PCB = { x: 1.6, y0: -2.25, y1: 2.55, z0: 0.6, z1: 1.15 };
const SPK = { y: -1.25, r: 0.75, z1: 1.62 };
const CON = { y: 0.6, z1: 1.7 };
const LED = { x: 1.0, y: 2.15 }; // arriba a la derecha, lejos del pulsador
const COV = { z0: 1.95, z1: 2.45, post: -2.62 };
const SZ = COV.z1 + 0.1; // tope de las orejas de los tornillos (salen del frente)
const SCR = [-1.5, 1.5].map((x) => [x, -2.5]);
const GRILLE = { x: 1.2, y0: -1.9, y1: -0.6 };

function base() {
  return elecRoot((b) => {
    box3(b, [-2, 2], [-3, 3], [0, 0.6], GREY, {
      r: 0.35,
      sockets: [
        { id: 'pcb', face: '+z', at: [0, -0.2, 0.6], pattern: 'key2', s: 0.55 },
        { id: 'cover', face: '+z', at: [0, COV.post, 0.6], pattern: 'mono', s: 0.3 },
      ],
    });
  }, { name: 'Base', sym: 0 });
}

// patas de cada componente (las saca el soldador: los extremos del lado largo, 0.16 afuera de la pieza)
const LEGS = {
  spk: [[-0.94, SPK.y], [0.94, SPK.y]],
  con: [[-0.86, CON.y], [0.86, CON.y]],
  led: [[LED.x - 0.38, LED.y], [LED.x + 0.38, LED.y]],
};
const CHIP = { x0: -1.4, x1: -0.7, y0: 1.55, y1: 2.3 };
const CAP = [0.9, -1.88];
// tornillos de la plaqueta: en las esquinas de abajo, donde no va nada encima
const PCB_SCR = [[-1.4, -2.05], [1.4, -2.05]];
const pcb = part([0, -0.2, PCB.z0], Z, 'key2', 0.55, ELEC.pcb, (b) => {
  box3(b, [-PCB.x, PCB.x], [PCB.y0, PCB.y1], [PCB.z0, PCB.z1], ELEC.pcb, {
    r: 0.14,
    sockets: [
      { id: 'spk', face: '+z', at: [0, SPK.y, PCB.z1], pattern: 'quad', s: 0.55 },
      { id: 'con', face: '+z', at: [0, CON.y, PCB.z1], pattern: 'duo', s: 0.45 },
      { id: 'led', face: '+z', at: [LED.x, LED.y, PCB.z1], pattern: 'mono', s: 0.25 },
    ],
  });
  const Zc = PCB.z1, cu = 0xe9a23b, silk = 0xf3f6ec;
  // pistas de cobre (planas, apenas sobre la placa) y pads donde van las patas
  const tr = (ax, ay, bx, by, w = 0.08) => box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Math.min(ay, by) - w / 2, Math.max(ay, by) + w / 2], [Zc, Zc + 0.006], cu, { r: w / 2 - 0.005, bevel: 0.002 });
  const pad = (x, y, r = 0.17) => cyl(b, 'z', r, Zc, Zc + 0.01, cu, [x, y, 0], 20, 0.003);
  for (const pts of Object.values(LEGS)) for (const [x, y] of pts) pad(x, y);
  // chip oscilador (8 patas) y capacitor, con sus pads
  box3(b, [CHIP.x0, CHIP.x1], [CHIP.y0, CHIP.y1], [Zc, Zc + 0.24], ELEC.black, { r: 0.04, bevel: 0.02 });
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    const y = CHIP.y0 + 0.13 + i * 0.165, x = sx < 0 ? CHIP.x0 - 0.08 : CHIP.x1 + 0.08;
    pad(x, y, 0.07);
    box3(b, [Math.min(x, sx < 0 ? CHIP.x0 : CHIP.x1) - 0.02, Math.max(x, sx < 0 ? CHIP.x0 : CHIP.x1) + 0.02], [y - 0.025, y + 0.025], [Zc + 0.01, Zc + 0.08], ELEC.steel, { r: 0.01, bevel: 0.003 });
  }
  cyl(b, 'z', 0.22, Zc + 0.02, Zc + 0.5, ELEC.blue, [CAP[0], CAP[1], 0]);
  b.tube('z', 0.2, 0.225, Zc + 0.42, Zc + 0.46, ELEC.white, { center: [CAP[0], CAP[1], 0], seg: 24 });
  pad(CAP[0], CAP[1], 0.25);
  // recorrido: contactos y altavoz al chip, LED al chip por arriba, capacitor al altavoz
  const cl = CHIP.x1 + 0.08, ch = CHIP.x0 - 0.08;
  tr(LEGS.con[0][0], LEGS.con[0][1], -1.25, LEGS.con[0][1]); tr(-1.25, LEGS.con[0][1], -1.25, CHIP.y0 - 0.05);
  tr(LEGS.con[1][0], LEGS.con[1][1], 1.35, LEGS.con[1][1]); tr(1.35, LEGS.con[1][1], 1.35, 1.35); tr(1.35, 1.35, -0.45, 1.35); tr(-0.45, 1.35, -0.45, CHIP.y0 + 0.13); tr(-0.45, CHIP.y0 + 0.13, cl, CHIP.y0 + 0.13);
  tr(LEGS.led[0][0], LEGS.led[0][1], cl, LEGS.led[0][1]);
  tr(LEGS.led[1][0], LEGS.led[1][1], LEGS.led[1][0], 2.45); tr(LEGS.led[1][0], 2.45, -1.5, 2.45); tr(-1.5, 2.45, -1.5, CHIP.y1 - 0.13); tr(-1.5, CHIP.y1 - 0.13, ch, CHIP.y1 - 0.13);
  tr(LEGS.spk[0][0], LEGS.spk[0][1], -1.35, LEGS.spk[0][1]); tr(-1.35, LEGS.spk[0][1], -1.35, 0.1); tr(-1.35, 0.1, -1.5, 0.1); tr(-1.5, 0.1, -1.5, CHIP.y0 + 0.3); tr(-1.5, CHIP.y0 + 0.3, ch, CHIP.y0 + 0.3);
  tr(LEGS.spk[1][0], LEGS.spk[1][1], LEGS.spk[1][0], CAP[1] + 0.2);
  // serigrafía: contorno de cada componente y agujeros de montaje
  b.tube('z', 0.84, 0.87, Zc, Zc + 0.004, silk, { center: [0, SPK.y, 0], seg: 48 });
  b.tube('z', 0.3, 0.33, Zc, Zc + 0.004, silk, { center: [LED.x, LED.y, 0], seg: 24 });
  for (const [x0, x1, y0, y1] of [[-0.62, 0.62, 0.14, 0.18], [-0.62, 0.62, 1.02, 1.06], [-0.62, -0.58, 0.14, 1.06], [0.58, 0.62, 0.14, 1.06]]) box3(b, [x0, x1], [y0, y1], [Zc, Zc + 0.004], silk, { r: 0.015, bevel: 0.001 });
}, 'Plaqueta');

const speaker = part([0, SPK.y, PCB.z1], Z, 'quad', 0.55, ELEC.black, (b) => {
  shell(b, 'z', [[0.45, PCB.z1], [SPK.r, PCB.z1], [SPK.r, 1.5], [0.62, SPK.z1], [0.45, SPK.z1]], ELEC.black, { seg: 40, center: [0, SPK.y, 0] });
  b.slab('z', disc(0.47, 0, SPK.y, 32), PCB.z1, SPK.z1, ELEC.darkL, { bevel: 0.02, sockets: [{ id: 'grille', at: [0, SPK.y, SPK.z1], face: 'top', ref: X, pattern: 'tri', s: 0.4 }] });
  b.tube('z', 0.68, 0.78, 1.4, 1.5, ELEC.copper, { center: [0, SPK.y, 0] });
}, 'Altavoz', { sym: 90 });

const contacts = part([0, CON.y, PCB.z1], Z, 'duo', 0.45, ELEC.brass, (b) => {
  box3(b, [-0.5, 0.5], [0.2, 1.0], [PCB.z1, CON.z1], ELEC.brass, { r: 0.1, sockets: [{ id: 'btn', face: '+z', at: [0, CON.y, CON.z1], pattern: 'tri', s: 0.4 }] });
  for (const x of [-0.62, 0.62]) box3(b, [x - 0.08, x + 0.08], [0.35, 0.85], [PCB.z1, 1.55], ELEC.copper, { r: 0.03, bevel: 0.02 });
}, 'Contactos', { sym: 180 });

const led = part([LED.x, LED.y, PCB.z1], Z, 'mono', 0.25, ELEC.green, (b) => {
  b.lathe('z', [[0, PCB.z1], [0.22, PCB.z1], [0.22, 1.25], [0.12, 1.25], [0.12, COV.z0 + 0.05], [0, COV.z0 + 0.05]], ELEC.dark, { seg: 20, center: [LED.x, LED.y, 0] });
  b.lathe('z', [[0, COV.z0 + 0.05], [0.2, COV.z0 + 0.05], [0.2, COV.z1 + 0.04], [0.14, COV.z1 + 0.12], [0, COV.z1 + 0.15]], ELEC.green, { seg: 24, center: [LED.x, LED.y, 0] });
}, 'LED piloto');

const cover = part([0, COV.post, 0.6], Z, 'mono', 0.3, SILVER, (b) => {
  const holes = [
    disc(0.8, 0, CON.y, 36),
    rect(-GRILLE.x - 0.05, GRILLE.x + 0.05, GRILLE.y0 - 0.05, GRILLE.y1 + 0.05),
    disc(0.28, LED.x, LED.y, 16),
  ];
  plateZ(b, roundRect(4, 6, 0.45), holes, COV.z0, COV.z1, SILVER, 0.05);
  // paredes hasta la base
  box3(b, [-1.99, -1.72], [-2.85, 2.85], [0.6, COV.z0], SILVER, { r: 0.1, axis: 'z' });
  box3(b, [1.72, 1.99], [-2.85, 2.85], [0.6, COV.z0], SILVER, { r: 0.1, axis: 'z' });
  box3(b, [-1.7, 1.7], [2.72, 2.99], [0.6, COV.z0], SILVER, { r: 0.1, axis: 'z' });
  box3(b, [-1.7, 1.7], [-2.99, -2.72], [0.6, COV.z0], SILVER, { r: 0.1, axis: 'z' });
  // poste que lleva el enchufe y las orejas de los tornillos
  box3(b, [-0.42, 0.42], [-2.7, -2.3], [0.6, COV.z0], SILVER, { r: 0.08, axis: 'z' });
  SCR.forEach(([x, y], i) => b.slab('z', disc(0.42, x, y, 32), COV.z1, SZ, SILVER, {
    bevel: 0.03, sockets: [{ id: `s${i}`, at: [x, y, SZ], face: 'top', ref: X, pattern: 'hex', s: 0.36 }],
  }));
  // marco del botón
  b.tube('z', 0.82, 1.15, COV.z1, COV.z1 + 0.08, GREY, { center: [0, CON.y, 0] });
}, 'Carcasa');

const button = part([0, CON.y, CON.z1], Z, 'tri', 0.4, BELL, (b) => {
  b.lathe('z', [[0, CON.z1], [0.6, CON.z1], [0.6, COV.z1 + 0.1], [0.78, COV.z1 + 0.1], [0.78, 2.66], [0.68, 2.82], [0.4, 2.92], [0, 2.94]], BELL, { seg: 40, center: [0, CON.y, 0] });
  // campanita en relieve
  b.lathe('z', [[0, 2.9], [0.22, 2.9], [0.22, 2.96], [0.16, 3.0], [0, 3.0]], 0xe7980f, { seg: 20, center: [0, CON.y + 0.05, 0] });
}, 'Pulsador', { sym: 120 });

const grille = part([0, SPK.y, SPK.z1], Z, 'tri', 0.4, GREY, (b) => {
  cyl(b, 'z', 0.32, SPK.z1, COV.z0 + 0.02, GREY, [0, SPK.y, 0], 20);
  box3(b, [-GRILLE.x, GRILLE.x], [GRILLE.y0, GRILLE.y1], [COV.z0, COV.z1 + 0.04], GREY, { r: 0.12, axis: 'z' });
  for (let i = 0; i < 4; i++) { const y = GRILLE.y0 + 0.22 + i * 0.29; box3(b, [-0.95, 0.95], [y, y + 0.12], [COV.z1 + 0.04, COV.z1 + 0.08], ELEC.dark, { r: 0.05, bevel: 0.02, axis: 'z' }); }
}, 'Rejilla', { sym: 0 });

const screw = (i) => part([SCR[i][0], SCR[i][1], SZ], Z, 'hex', 0.36, ELEC.steel, (b) => {
  const [x, y] = SCR[i];
  b.lathe('z', [[0, SZ], [0.36, SZ], [0.36, SZ + 0.08], [0.26, SZ + 0.15], [0, SZ + 0.17]], ELEC.steel, { seg: 24, center: [x, y, 0] });
  cyl(b, 'z', 0.11, SZ + 0.12, SZ + 0.175, 0x3a4150, [x, y, 0], 6); // hueco hexagonal (allen): se ve igual cada 60°
}, i ? 'Tornillo derecho' : 'Tornillo izquierdo', { sym: 60 });

// ----------------------------------------------------------------- cinemática: se pulsa y suena
const finale = deviceFinale({
  demo: 4.6,
  look: [0, 0, 0],
  spin: 8,
  orbit: 4,
  show(L, tl, { u, done }) {
    const led = lights(L, 'tb-led', [{ at: [LED.x, LED.y, COV.z1 + 0.2], color: 0x5dff95, size: 1.0 }, { at: [0, CON.y, 3.1], color: 0xffe08a, size: 1.9 }]);
    const wave = rings(L, 'tb-rings', 3, 0xffe9a0);
    if (done) { move(L, 'A', 'button', [0, CON.y, 0], Z, 0, 0); led(0); wave([0, (GRILLE.y0 + GRILLE.y1) / 2, COV.z1 + 0.25], Z, -1); return; }
    // dos pulsaciones (u = 0 y u = 2.2)
    const pr = (p) => (p >= 0 && p < 0.35 ? Math.sin((p / 0.35) * Math.PI) : 0);
    const k = Math.max(pr(u), pr(u - 2.2));
    move(L, 'A', 'button', [0, CON.y, 0], Z, 0, -0.16 * k);
    for (const [at, key] of [[0.15, 'd1'], [2.35, 'd2']]) if (u >= at && !tl[key]) { tl[key] = true; notes(L, [[0, 659, 0.16, 0.7], [0, 1318, 0.04, 0.4], [0.42, 523, 0.16, 0.9], [0.42, 1046, 0.04, 0.5]]); }
    if (u < 0) { tl.d1 = tl.d2 = false; }
    const ring = (p) => (p >= 0 && p < 1.4 ? 1 : 0);
    led((i) => (i === 0 ? (u >= 0 ? 0.55 + 0.45 * Math.max(pr(u), pr(u - 2.2)) : 0) : 0.7 * Math.max(pr(u), pr(u - 2.2))));
    const w = Math.max(ring(u - 0.15) ? u - 0.15 : -1, ring(u - 2.35) ? u - 2.35 : -1);
    wave([0, (GRILLE.y0 + GRILLE.y1) / 2, COV.z1 + 0.25], Z, w, { speed: 1.1, size: 1.9, gap: 0.3 });
  },
});

export const TIMBRE = {
  id: 'elec-timbre',
  workshop: 'electronica',
  order: 2,
  name: 'Timbre',
  subtitle: 'Plaqueta, altavoz y contactos bajo una tapa: el pulsador y la rejilla entran por sus agujeros.',
  doneTitle: '¡TIMBRE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Timbre', root: base, zoom: 1.5,
      steps: [
        { id: 'pcb', name: 'Plaqueta', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'speaker', name: 'Altavoz', make: speaker, host: { part: 'pcb', socket: 'spk' } },
        { id: 'contacts', name: 'Contactos', make: contacts, host: { part: 'pcb', socket: 'con' } },
        { id: 'led', name: 'LED piloto', make: led, host: { part: 'pcb', socket: 'led' } },
        { id: 'cover', name: 'Carcasa', make: cover, host: { part: 'root', socket: 'cover' } },
        { id: 'button', name: 'Pulsador', make: button, host: { part: 'contacts', socket: 'btn' } },
        { id: 'grille', name: 'Rejilla', make: grille, host: { part: 'speaker', socket: 'grille' } },
        { id: 'screwL', name: 'Tornillo izquierdo', make: screw(0), host: { part: 'cover', socket: 's0' } },
        { id: 'screwR', name: 'Tornillo derecho', make: screw(1), host: { part: 'cover', socket: 's1' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'cover' }],
  solderPads: false, // la plaqueta ya trae sus pads de cobre
  screwAt: { pcb: PCB_SCR.map(([x, y]) => [x, y + 0.2]) }, // marco de la plaqueta (su enchufe está en y = -0.2)
  finale,
  exploreMotor: 0,
  shots: { center: [0, 0, 1] },
  thumb: { yaw: 24, pitch: 12 },
};
