// ELECTRÓNICA 9 — CONSOLA PORTÁTIL
//
// Una consola de mano: en la carcasa trasera va la placa principal con procesador, memoria, ranura
// del cartucho, altavoz, pantalla, membranas de los botones y el motor de vibración. La carcasa
// frontal cierra con sus agujeros; después el cristal, la rejilla, la cruceta, A, B, START, SELECT y
// el LED. Por arriba entran el cartucho y el encendido, por abajo el volumen y el auricular, y por
// atrás la batería, su tapa, cuatro tornillos y dos patas de goma.
// Lo nuevo: el cartucho entra de canto por la ranura de arriba, entre las dos carcasas.
//
// Marco U (se arma parada, B = U): y = 0 abajo, la pantalla mira a +z.
//   carcasa trasera: fondo z -0.6..-0.1, paredes hasta z 1.0 · frontal z 1.0..1.5 · x ±2.4, y 0..7

import { ELEC, elecRoot, part, box3, cyl, plateZ, rect, disc, roundRect, X, Y, Z, NY, NZ, deviceFinale, lights, move, notes, screen, drawLogo, gameLogo } from './kit.js';

const SHELL = 0xffd84a, SHELLD = 0xe7b52a, GREY = 0x8a93a6, MEMB = 0x4a4f62;
const PCB = { x: 1.75, y0: 1.05, y1: 5.85, z0: -0.1, z1: 0.4 };
const WIN = { x: 1.75, y0: 3.4, y1: 5.3 };
const DPAD = [-1.1, 2.17], BA = [1.45, 2.5], BB = [0.8, 1.95], START = [-0.35, 1.25], SELECT = [0.35, 1.25];
const SPK = [1.3, 1.33], LED = [-1.6, 3.0], BEZ = [0, 5.85], FRONT = [-1.6, 0.75];
const SCREWS = [[-2.0, 0.6], [2.0, 0.6], [-2.0, 6.4], [2.0, 6.4]];
const FEET = [[-1.2, 5.8], [1.2, 5.8]];
const RAMY = 1.85;
const PCB_SCR = [[-1.5, 3.15], [1.5, 3.15]];
// patas (marco absoluto) de lo que se suelda: cada una cae sobre su pad de la placa
const LEGS = {
  cpu: [[-0.395, 2.68], [0.295, 2.56]],
  ram: [[-0.29, RAMY + 0.25], [0.19, RAMY - 0.25]],
  slot: [[-0.9, 5.22], [0.9, 5.22]],
  spk: [[0.9, 1.24], [0.9, 1.42]],
  motor: [[-1.45, 1.57], [-1.15, 1.57]],
};
const PLUG = { cpu: [-0.05, 2.62], ram: [-0.05, RAMY], slot: [0, 5.58], spk: SPK, motor: [-1.3, 1.3] };

function backShell() {
  return elecRoot((b) => {
    box3(b, [-2.4, 2.4], [0, 7], [-0.6, -0.1], SHELLD, {
      r: 0.55,
      sockets: [
        { id: 'pcb', face: '+z', at: [0.9, 3.2, -0.1], pattern: 'key3', s: 0.45 },
        { id: 'bat', face: '-z', at: [0, 2.0, -0.6], pattern: 'quad', s: 0.45 },
        ...SCREWS.map(([x, y], i) => ({ id: `sc${i}`, face: '-z', at: [x, y, -0.6], pattern: 'hex', s: 0.25 })),
        ...FEET.map(([x, y], i) => ({ id: `ft${i}`, face: '-z', at: [x, y, -0.6], pattern: 'quad', s: 0.25 })),
      ],
    });
    box3(b, [-2.4, -1.9], [0.45, 6.55], [-0.12, 1.0], SHELLD, { r: 0.1, axis: 'z' });
    box3(b, [1.9, 2.4], [0.45, 6.55], [-0.12, 1.0], SHELLD, { r: 0.1, axis: 'z' });
    box3(b, [-1.95, 1.95], [0, 0.5], [-0.12, 1.0], SHELLD, {
      r: 0.1,
      sockets: [
        { id: 'jack', face: '-y', at: [-1.2, 0, 0.45], pattern: 'mono', s: 0.2 },
        { id: 'vol', face: '-y', at: [1.2, 0, 0.45], pattern: 'duo', s: 0.25 },
      ],
    });
    box3(b, [-2.4, -1.25], [6.5, 7], [-0.12, 1.0], SHELLD, { r: 0.1, sockets: [{ id: 'pwr', face: '+y', at: [-1.6, 7, 0.45], pattern: 'mono', s: 0.25 }] });
    box3(b, [1.25, 2.4], [6.5, 7], [-0.12, 1.0], SHELLD, { r: 0.1, axis: 'y' });
    // postes de la carcasa frontal (uno lleva el zócalo)
    box3(b, [FRONT[0] - 0.25, FRONT[0] + 0.25], [0.5, 1.0], [-0.12, 1.0], SHELLD, { r: 0.05, sockets: [{ id: 'front', face: '+z', at: [FRONT[0], FRONT[1], 1.0], pattern: 'mono', s: 0.25 }] });
    for (const [x, y] of [[1.6, 0.75], [-1.6, 6.2], [1.6, 6.2]]) box3(b, [x - 0.25, x + 0.25], [y - 0.25, y + 0.25], [-0.12, 1.0], SHELLD, { r: 0.05, axis: 'z' });
  }, { name: 'Carcasa trasera', sym: 0 });
}

const pcb = part([0.9, 3.2, PCB.z0], Z, 'key3', 0.45, ELEC.pcb, (b) => {
  const Zc = PCB.z1, cu = 0xe9a23b;
  box3(b, [-PCB.x, PCB.x], [PCB.y0, PCB.y1], [PCB.z0, PCB.z1], ELEC.pcb, {
    r: 0.1,
    sockets: [
      { id: 'cpu', face: '+z', at: [-0.05, 2.62, Zc], pattern: 'quad', s: 0.3 },
      { id: 'ram', face: '+z', at: [-0.05, RAMY, Zc], pattern: 'mono', s: 0.22 },
      { id: 'slot', face: '+z', at: [0, 5.58, Zc], pattern: 'key2', s: 0.3 },
      { id: 'spk', face: '+z', at: [SPK[0], SPK[1], Zc], pattern: 'tri', s: 0.25 },
      { id: 'screen', face: '+z', at: [0, 4.35, Zc], pattern: 'key2', s: 0.4 },
      { id: 'memL', face: '+z', at: [-1.1, 2.17, Zc], pattern: 'mono', s: 0.35 },
      { id: 'memR', face: '+z', at: [1.1, 2.25, Zc], pattern: 'key2', s: 0.35 },
      { id: 'motor', face: '+z', at: [-1.3, 1.3, Zc], pattern: 'duo', s: 0.2 },
      { id: 'start', face: '+z', at: [START[0], START[1], Zc], pattern: 'duo', s: 0.2 },
      { id: 'select', face: '+z', at: [SELECT[0], SELECT[1], Zc], pattern: 'duo', s: 0.2 },
    ],
  });
  // como la del timbre: pistas y pads con relieve
  const tr = (pts, w = 0.07) => { for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Math.min(ay, by) - w / 2, Math.max(ay, by) + w / 2], [Zc, Zc + 0.02], cu, { r: w / 2 - 0.005, bevel: 0.006, axis: 'z' }); } };
  const pad = (x, y, r = 0.1) => cyl(b, 'z', r, Zc, Zc + 0.03, cu, [x, y, 0], 18, 0.008);
  for (const L of Object.values(LEGS)) for (const [x, y] of L) pad(x, y);
  // filas de pads finitos debajo de las patas del procesador, la memoria y la ranura
  const strip = (x0, x1, y0, y1) => box3(b, [Math.min(x0, x1), Math.max(x0, x1)], [Math.min(y0, y1), Math.max(y0, y1)], [Zc, Zc + 0.015], cu, { r: 0.02, bevel: 0.004, axis: 'z' });
  for (const s of [-1, 1]) { strip(-0.05 + s * 0.28, -0.05 + s * 0.41, 2.4, 2.84); strip(-0.27, 0.17, 2.62 + s * 0.28, 2.62 + s * 0.41); strip(-0.33, 0.23, RAMY + s * 0.2, RAMY + s * 0.3); }
  strip(-1.08, 1.08, 5.17, 5.27);
  for (const [x, y] of [[START[0], START[1]], [SELECT[0], SELECT[1]]]) b.tube('z', 0.15, 0.24, Zc, Zc + 0.03, cu, { center: [x, y, 0], seg: 22 });
  tr([[LEGS.spk[0][0], LEGS.spk[0][1]], [0.6, 1.24], [0.6, 1.62], [0.35, 1.62], [0.35, RAMY - 0.25]]);
  tr([[LEGS.motor[1][0], LEGS.motor[1][1]], [-0.75, 1.57], [-0.75, RAMY - 0.25], [-0.29, RAMY - 0.25]]);
  tr([[-0.05, RAMY + 0.29], [-0.05, 2.18]]);
  tr([[-0.48, 2.62], [-0.65, 2.62], [-0.65, 3.18], [-0.3, 3.18]]);
  tr([[0.38, 2.62], [0.55, 2.62], [0.55, 3.18], [0.3, 3.18]]);
  box3(b, [-0.3, 0.3], [3.1, 3.26], [Zc, Zc + 0.09], ELEC.black, { r: 0.03, bevel: 0.01, axis: 'z' }); // conector de la pantalla
}, 'Placa principal');

const pins = (b, x0, x1, y0, y1, step, horiz) => {
  for (let v = horiz ? x0 : y0; v <= (horiz ? x1 : y1) + 1e-6; v += step) box3(b, horiz ? [v - 0.025, v + 0.025] : [x0, x1], horiz ? [y0, y1] : [v - 0.025, v + 0.025], [PCB.z1 + 0.015, PCB.z1 + 0.05], ELEC.steel, { r: 0.008, bevel: 0.003, axis: 'z' });
};
const cpu = part([-0.05, 2.62, PCB.z1], Z, 'quad', 0.3, ELEC.black, (b) => {
  const [x, y] = PLUG.cpu;
  box3(b, [x - 0.3, x + 0.3], [y - 0.3, y + 0.3], [PCB.z1 + 0.02, PCB.z1 + 0.18], ELEC.black, { r: 0.04, bevel: 0.02, axis: 'z' });
  cyl(b, 'z', 0.05, PCB.z1 + 0.18, PCB.z1 + 0.185, ELEC.darkL, [x - 0.18, y + 0.18, 0], 12);
  for (const s of [-1, 1]) { pins(b, x + s * 0.3 + (s < 0 ? -0.09 : 0), x + s * 0.3 + (s > 0 ? 0.09 : 0), y - 0.18, y + 0.18, 0.12, false); pins(b, x - 0.18, x + 0.18, y + s * 0.3 + (s < 0 ? -0.09 : 0), y + s * 0.3 + (s > 0 ? 0.09 : 0), 0.12, true); }
}, 'Procesador', { sym: 90 });
const ram = part([-0.05, RAMY, PCB.z1], Z, 'mono', 0.22, 0x2f3a9e, (b) => {
  const [x, y] = PLUG.ram;
  box3(b, [x - 0.3, x + 0.3], [y - 0.2, y + 0.2], [PCB.z1 + 0.02, PCB.z1 + 0.16], 0x2f3a9e, { r: 0.03, bevel: 0.015, axis: 'z' });
  for (const s of [-1, 1]) pins(b, x - 0.24, x + 0.24, s < 0 ? y - 0.29 : y + 0.2, s < 0 ? y - 0.2 : y + 0.29, 0.12, true);
}, 'Memoria');
const slot = part([0, 5.58, PCB.z1], Z, 'key2', 0.3, ELEC.dark, (b) => {
  box3(b, [-1.2, 1.2], [5.3, 5.85], [PCB.z1, 1.0], ELEC.dark, { r: 0.06, sockets: [{ id: 'cart', face: '+y', at: [0, 5.85, 0.7], pattern: 'quad', s: 0.3 }] });
  pins(b, -1.0, 1.0, 5.17, 5.3, 0.1, true); // peine de patas sobre su fila de pads
}, 'Ranura del cartucho');
const cartridge = part([0, 5.85, 0.7], Y, 'quad', 0.3, GREY, (b) => {
  box3(b, [-1.15, 1.15], [5.85, 7.7], [0.45, 0.95], GREY, { r: 0.1, axis: 'z' });
  box3(b, [-0.85, 0.85], [6.3, 7.4], [0.95, 0.98], 0xff5a6e, { r: 0.06, bevel: 0.01, axis: 'z' });
  for (let i = 0; i < 4; i++) box3(b, [-1.0 + i * 0.6, -0.7 + i * 0.6], [7.55, 7.62], [0.47, 0.93], 0x6f7a90, { r: 0.02, bevel: 0.01, axis: 'y' });
}, 'Cartucho');
const speaker = part([SPK[0], SPK[1], PCB.z1], Z, 'tri', 0.25, ELEC.black, (b) => {
  b.slab('z', disc(0.29, SPK[0], SPK[1], 24), PCB.z1, 0.9, ELEC.black, { bevel: 0.02, sockets: [{ id: 'grille', at: [SPK[0], SPK[1], 0.9], face: 'top', ref: X, pattern: 'tri', s: 0.25 }] });
  b.tube('z', 0.12, 0.2, 0.9, 0.92, ELEC.steel, { center: [SPK[0], SPK[1], 0], seg: 20 });
  for (const [x, y] of LEGS.spk) box3(b, [x - 0.03, SPK[0] - 0.25], [y - 0.035, y + 0.035], [PCB.z1 + 0.02, PCB.z1 + 0.06], ELEC.steel, { r: 0.01, bevel: 0.004, axis: 'z' }); // lengüetas
}, 'Altavoz', { sym: 120 });
const screenMod = part([0, 4.35, PCB.z1], Z, 'key2', 0.4, ELEC.black, (b) => {
  box3(b, [-1.6, 1.6], [3.5, 5.2], [PCB.z1, 0.86], 0x9aa3b5, { r: 0.06, axis: 'z' }); // marco de chapa del módulo
  box3(b, [-1.52, 1.52], [3.58, 5.12], [0.86, 0.9], ELEC.black, { r: 0.05, bevel: 0.015, axis: 'z' });
  box3(b, [-1.42, 1.42], [3.66, 5.04], [0.9, 0.915], 0x3c5a3c, { r: 0.04, bevel: 0.006, axis: 'z' });
  box3(b, [-0.24, 0.24], [3.18, 3.52], [PCB.z1 + 0.09, PCB.z1 + 0.12], 0xd98a2b, { r: 0.02, bevel: 0.006, axis: 'z' }); // cinta flex al conector
}, 'Pantalla');
const memL = part([-1.1, 2.17, PCB.z1], Z, 'mono', 0.35, 0x3b2a7a, (b) => {
  // membrana de goma finita con un domo debajo de la cruceta
  box3(b, [-1.65, -0.55], [1.72, 2.7], [PCB.z1, PCB.z1 + 0.06], MEMB, { r: 0.12, bevel: 0.02, axis: 'z' });
  b.lathe('z', [[0, PCB.z1 + 0.06], [0.5, PCB.z1 + 0.06], [0.46, 0.7], [0.4, 0.9], [0, 0.9]], MEMB, { seg: 28, center: [DPAD[0], DPAD[1], 0] });
  b.boss('dpad', [DPAD[0], DPAD[1], 0.9], Z, X, 'quad', 0.35, MEMB, { embed: 0.05 });
}, 'Membrana izquierda');
const memR = part([1.1, 2.25, PCB.z1], Z, 'key2', 0.35, 0x3b2a7a, (b) => {
  box3(b, [0.45, 1.75], [1.68, 2.85], [PCB.z1, PCB.z1 + 0.06], MEMB, { r: 0.12, bevel: 0.02, axis: 'z' });
  for (const [k, [x, y]] of [['a', BA], ['b', BB]]) {
    b.lathe('z', [[0, PCB.z1 + 0.06], [0.3, PCB.z1 + 0.06], [0.27, 0.7], [0.22, 0.9], [0, 0.9]], MEMB, { seg: 24, center: [x, y, 0] });
    b.boss(k, [x, y, 0.9], Z, X, 'tri', 0.25, MEMB, { embed: 0.05 });
  }
}, 'Membrana derecha');
const motor = part([-1.3, 1.3, PCB.z1], Z, 'duo', 0.2, ELEC.steel, (b) => {
  box3(b, [-1.62, -0.98], [1.12, 1.48], [PCB.z1, 0.55], ELEC.dark, { r: 0.04, axis: 'z' });
  for (const [x, y] of LEGS.motor) box3(b, [x - 0.03, x + 0.03], [1.46, y + 0.03], [PCB.z1 + 0.02, PCB.z1 + 0.06], ELEC.steel, { r: 0.01, bevel: 0.004, axis: 'z' }); // patitas
  cyl(b, 'x', 0.22, -1.6, -1.0, ELEC.steel, [0, 1.3, 0.62], 18);
  cyl(b, 'x', 0.13, -1.0, -0.82, ELEC.brass, [0, 1.3, 0.62], 12);
}, 'Motor de vibración');

const frontHoles = [rect(-WIN.x, WIN.x, WIN.y0, WIN.y1), disc(0.55, DPAD[0], DPAD[1], 32), disc(0.3, BA[0], BA[1], 20), disc(0.3, BB[0], BB[1], 20), disc(0.2, START[0], START[1], 16), disc(0.2, SELECT[0], SELECT[1], 16), disc(0.3, SPK[0], SPK[1], 18), disc(0.22, LED[0], LED[1], 14), disc(0.28, BEZ[0], BEZ[1], 16)];
const front = part([FRONT[0], FRONT[1], 1.0], Z, 'mono', 0.25, SHELL, (b) => {
  plateZ(b, roundRect(4.8, 7, 0.6, 0, 3.5), frontHoles, 1.02, 1.5, SHELL, 0.05);
  box3(b, [LED[0] - 0.26, LED[0] + 0.26], [LED[1] - 0.26, LED[1] + 0.26], [1.02, 1.5], SHELL, { r: 0.06, sockets: [{ id: 'led', face: '+z', at: [LED[0], LED[1], 1.5], pattern: 'mono', s: 0.2 }] });
  box3(b, [BEZ[0] - 0.35, BEZ[0] + 0.35], [BEZ[1] - 0.33, BEZ[1] + 0.33], [1.02, 1.5], SHELL, { r: 0.06, sockets: [{ id: 'bezel', face: '+z', at: [BEZ[0], BEZ[1], 1.5], pattern: 'mono', s: 0.3 }] });
  for (let i = 0; i < 3; i++) box3(b, [1.5, 2.15], [0.55 + i * 0.16, 0.6 + i * 0.16], [1.5, 1.53], SHELLD, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Carcasa frontal');

const bezel = part([BEZ[0], BEZ[1], 1.5], Z, 'mono', 0.3, 0x3a4052, (b) => {
  plateZ(b, roundRect(4.1, 3.0, 0.3, 0, 4.65), [rect(-1.7, 1.7, 3.45, 5.25)], 1.5, 1.64, 0x3a4052, 0.03);
  box3(b, [-1.72, 1.72], [3.42, 5.28], [1.1, 1.6], 'glass', { r: 0.05, bevel: 0.02, axis: 'z' });
}, 'Cristal');
const grille = part([SPK[0], SPK[1], 0.9], Z, 'tri', 0.25, SHELLD, (b) => {
  cyl(b, 'z', 0.22, 0.92, 1.52, SHELLD, [SPK[0], SPK[1], 0], 14);
  cyl(b, 'z', 0.42, 1.5, 1.58, SHELLD, [SPK[0], SPK[1], 0], 24);
}, 'Rejilla', { sym: 120 });
const dpad = part([DPAD[0], DPAD[1], 0.9], Z, 'quad', 0.35, ELEC.dark, (b) => {
  const [x, y] = DPAD;
  box3(b, [x - 0.17, x + 0.17], [y - 0.5, y + 0.5], [0.9, 1.78], ELEC.dark, { r: 0.06, axis: 'z' });
  box3(b, [x - 0.5, x + 0.5], [y - 0.17, y + 0.17], [0.9, 1.78], ELEC.dark, { r: 0.06, axis: 'z' });
}, 'Cruceta', { sym: 90 });
const round = (pos, id, color, name) => part([pos[0], pos[1], 0.9], Z, 'tri', 0.25, color, (b) => {
  cyl(b, 'z', 0.25, 0.9, 1.53, color, [pos[0], pos[1], 0], 18);
  b.lathe('z', [[0, 1.52], [0.36, 1.52], [0.36, 1.68], [0.3, 1.76], [0, 1.78]], color, { seg: 24, center: [pos[0], pos[1], 0] });
}, name, { sym: 120 });
const pill = (pos, name) => part([pos[0], pos[1], PCB.z1], Z, 'duo', 0.2, ELEC.darkL, (b) => {
  cyl(b, 'z', 0.15, PCB.z1, 1.53, ELEC.darkL, [pos[0], pos[1], 0], 14);
  box3(b, [pos[0] - 0.24, pos[0] + 0.24], [pos[1] - 0.1, pos[1] + 0.1], [1.52, 1.66], ELEC.darkL, { r: 0.08, axis: 'z' });
}, name, { sym: 180 });
const led = part([LED[0], LED[1], 1.5], Z, 'mono', 0.2, ELEC.red, (b) => {
  b.lathe('z', [[0, 1.5], [0.15, 1.5], [0.15, 1.58], [0.1, 1.64], [0, 1.65]], 0xff4f6b, { seg: 16, center: [LED[0], LED[1], 0] });
}, 'LED');
const pwr = part([-1.6, 7, 0.45], Y, 'mono', 0.25, ELEC.dark, (b) => {
  box3(b, [-1.95, -1.3], [7, 7.18], [0.2, 0.7], ELEC.dark, { r: 0.06, axis: 'y' });
  box3(b, [-1.82, -1.6], [7.18, 7.3], [0.3, 0.6], ELEC.darkL, { r: 0.04, bevel: 0.01, axis: 'y' });
}, 'Interruptor de encendido');
const vol = part([1.2, 0, 0.45], NY, 'duo', 0.25, ELEC.dark, (b) => {
  cyl(b, 'x', 0.3, 0.95, 1.45, ELEC.dark, [0, -0.33, 0.45], 20);
  box3(b, [1.05, 1.35], [-0.08, 0], [0.3, 0.6], ELEC.dark, { r: 0.03, bevel: 0.01, axis: 'y' });
}, 'Volumen', { sym: 180 });
const jack = part([-1.2, 0, 0.45], NY, 'mono', 0.2, ELEC.steel, (b) => {
  b.tube('y', 0.08, 0.2, -0.12, 0, ELEC.steel, { center: [-1.2, 0, 0.45], seg: 16 });
}, 'Auriculares');
const battery = part([0, 2.0, -0.6], NZ, 'quad', 0.45, ELEC.blue, (b) => {
  box3(b, [-1.4, 1.4], [1.0, 4.0], [-1.1, -0.6], ELEC.blue, { r: 0.12, sockets: [{ id: 'cover', face: '-z', at: [0, 2.5, -1.1], pattern: 'mono', s: 0.3 }] });
}, 'Batería', { sym: 180 });
const cover = part([0, 2.5, -1.1], NZ, 'mono', 0.3, SHELLD, (b) => {
  box3(b, [-1.65, 1.65], [0.8, 4.2], [-1.26, -1.1], SHELLD, { r: 0.3, bevel: 0.04, axis: 'z' });
  for (let i = 0; i < 4; i++) box3(b, [-0.6, 0.6], [3.4 + i * 0.16, 3.46 + i * 0.16], [-1.3, -1.26], SHELL, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Tapa de la batería');
const screw = (i) => part([SCREWS[i][0], SCREWS[i][1], -0.6], NZ, 'hex', 0.25, ELEC.steel, (b) => {
  // cabeza de tornillo de verdad: chata, de canto redondeado y con la cruz donde calza el destornillador
  const [x, y] = SCREWS[i];
  b.lathe('z', [[0, -0.7], [0.19, -0.7], [0.235, -0.675], [0.25, -0.64], [0.25, -0.6], [0, -0.6]], ELEC.steel, { seg: 24, center: [x, y, 0] });
  box3(b, [x - 0.14, x + 0.14], [y - 0.028, y + 0.028], [-0.712, -0.69], ELEC.black, { r: 0.01, bevel: 0.004, axis: 'z' });
  box3(b, [x - 0.028, x + 0.028], [y - 0.14, y + 0.14], [-0.712, -0.69], ELEC.black, { r: 0.01, bevel: 0.004, axis: 'z' });
}, 'Tornillo', { sym: 60 });
const foot = (i) => part([FEET[i][0], FEET[i][1], -0.6], NZ, 'quad', 0.25, ELEC.black, (b) => {
  cyl(b, 'z', 0.32, -0.8, -0.6, ELEC.black, [FEET[i][0], FEET[i][1], 0], 18);
}, 'Pata de goma', { sym: 90 });

// ----------------------------------------------------------------- cinemática: arranca y juega
gameLogo(); // que ya esté cargado cuando prenda la pantalla
function game(c, W, H, u) {
  c.fillStyle = '#9bbc0f'; c.fillRect(0, 0, W, H);
  const ink = '#0f380f', mid = '#306230';
  if (u < 2.2) { // el logo del juego baja y se queda un momento
    const y = Math.min(H * 0.5, -H * 0.4 + u * H * 1.1);
    if (!drawLogo(c, W / 2, y, W * 0.5)) {
      c.fillStyle = ink; c.font = `bold ${Math.round(H * 0.14)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('FIT INTO PLACE', W / 2, y);
    }
    return;
  }
  // corredor original: un tornillito que salta tuercas
  const t = u - 2.2, sp = 70;
  c.fillStyle = mid; c.fillRect(0, H * 0.8, W, H * 0.2);
  for (let i = 0; i < 6; i++) { const x = ((i * 47 - t * sp * 0.4) % (W + 40) + W + 40) % (W + 40) - 20; c.fillRect(x, H * 0.18 + (i % 3) * 8, 14, 4); }
  const obs = [];
  for (let i = 0; i < 5; i++) obs.push(W + i * 70 - ((t * sp) % 350));
  c.fillStyle = ink;
  let jump = 0;
  for (const x of obs) {
    c.beginPath(); c.arc(x, H * 0.8 - 6, 6, 0, Math.PI * 2); c.fill();
    const d = x - W * 0.25;
    if (d > -14 && d < 26) jump = Math.max(jump, Math.sin(((26 - d) / 40) * Math.PI));
  }
  const py = H * 0.8 - 12 - jump * 22;
  c.fillRect(W * 0.25 - 6, py, 12, 12);
  c.fillStyle = '#9bbc0f'; c.fillRect(W * 0.25 + 1, py + 3, 3, 3);
  c.fillStyle = ink; c.font = `bold ${Math.round(H * 0.1)}px monospace`; c.textAlign = 'right'; c.textBaseline = 'top';
  c.fillText(String(Math.floor(t * 37)).padStart(4, '0'), W - 4, 4);
}
const finale = deviceFinale({
  demo: 6.4,
  look: [0, 3.6, 0.5],
  spin: 6,
  orbit: 3,
  camMargin: 0.9,
  show(L, tl, { u, done }) {
    const led = lights(L, 'cs-led', [{ at: [LED[0], LED[1], 1.7], color: 0xff6b7d, size: 1 }]);
    const scr = screen(L, 'cs-scr', { at: [0, (3.45 + 5.25) / 2, 1.62], w: 3.3, h: 1.7, res: 160 });
    if (done) { move(L, 'A', 'pwr', [0, 0, 0], X, 0, 0); for (const k of ['a', 'b', 'dpad']) move(L, 'A', k, [0, 0, 0], Z, 0, 0); led(0); scr(() => {}, 0, 0); return; }
    move(L, 'A', 'pwr', [0, 0, 0], X, 0, u >= 0 ? 0.3 * Math.min(1, u / 0.2) : 0);
    led(u >= 0 ? 1 : 0);
    scr(game, u, u >= 0.3 ? 1 : 0);
    // los botones acompañan los saltos
    const t = u - 2.2, ph = (t * 70) % 70;
    const jp = t > 0 && ph > 30 && ph < 44 ? 1 : 0;
    move(L, 'A', 'a', [0, 0, 0], Z, 0, -0.1 * jp);
    move(L, 'A', 'dpad', [0, 0, 0], Z, 0, t > 0 ? -0.05 * (Math.sin(t * 3) > 0.6 ? 1 : 0) : 0);
    if (u < 0) { tl.boot = false; tl.j = -1; }
    if (u >= 0.4 && !tl.boot) { tl.boot = true; notes(L, [[0, 523, 0.08, 0.2], [0.12, 784, 0.08, 0.2], [0.24, 1046, 0.1, 0.5]]); }
    const k = Math.floor((t * 70 - 36) / 70);
    if (t > 0 && k !== tl.j && k >= 0) { tl.j = k; notes(L, [[0, 880, 0.05, 0.08], [0.05, 1320, 0.05, 0.1]]); }
  },
});

export const CONSOLA = {
  id: 'elec-consola',
  workshop: 'electronica',
  order: 9,
  name: 'Consola portátil',
  subtitle: 'Placa, pantalla y membranas entre dos carcasas; el cartucho entra de canto por arriba.',
  doneTitle: '¡CONSOLA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Consola', root: backShell, zoom: 1.6,
      steps: [
        { id: 'pcb', name: 'Placa principal', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'cpu', name: 'Procesador', make: cpu, host: { part: 'pcb', socket: 'cpu' } },
        { id: 'ram', name: 'Memoria', make: ram, host: { part: 'pcb', socket: 'ram' } },
        { id: 'slot', name: 'Ranura del cartucho', make: slot, host: { part: 'pcb', socket: 'slot' } },
        { id: 'spk', name: 'Altavoz', make: speaker, host: { part: 'pcb', socket: 'spk' } },
        { id: 'screen', name: 'Pantalla', make: screenMod, host: { part: 'pcb', socket: 'screen' } },
        { id: 'memL', name: 'Membrana izquierda', make: memL, host: { part: 'pcb', socket: 'memL' } },
        { id: 'memR', name: 'Membrana derecha', make: memR, host: { part: 'pcb', socket: 'memR' } },
        { id: 'motor', name: 'Motor de vibración', make: motor, host: { part: 'pcb', socket: 'motor' } },
        { id: 'front', name: 'Carcasa frontal', make: front, host: { part: 'root', socket: 'front' } },
        { id: 'bezel', name: 'Cristal', make: bezel, host: { part: 'front', socket: 'bezel' } },
        { id: 'grille', name: 'Rejilla', make: grille, host: { part: 'spk', socket: 'grille' } },
        { id: 'dpad', name: 'Cruceta', make: dpad, host: { part: 'memL', socket: 'dpad' } },
        { id: 'a', name: 'Botón A', make: round(BA, 'a', ELEC.red, 'Botón A'), host: { part: 'memR', socket: 'a' } },
        { id: 'b', name: 'Botón B', make: round(BB, 'b', 0xff8a3d, 'Botón B'), host: { part: 'memR', socket: 'b' } },
        { id: 'start', name: 'START', make: pill(START, 'START'), host: { part: 'pcb', socket: 'start' } },
        { id: 'select', name: 'SELECT', make: pill(SELECT, 'SELECT'), host: { part: 'pcb', socket: 'select' } },
        { id: 'led', name: 'LED', make: led, host: { part: 'front', socket: 'led' } },
        { id: 'cart', name: 'Cartucho', make: cartridge, host: { part: 'slot', socket: 'cart' } },
        { id: 'pwr', name: 'Interruptor de encendido', make: pwr, host: { part: 'root', socket: 'pwr' } },
        { id: 'vol', name: 'Volumen', make: vol, host: { part: 'root', socket: 'vol' } },
        { id: 'jack', name: 'Auriculares', make: jack, host: { part: 'root', socket: 'jack' } },
        { id: 'bat', name: 'Batería', make: battery, host: { part: 'root', socket: 'bat' } },
        { id: 'cover', name: 'Tapa de la batería', make: cover, host: { part: 'bat', socket: 'cover' } },
        ...SCREWS.map((_, i) => ({ id: `sc${i}`, name: 'Tornillo', make: screw(i), host: { part: 'root', socket: `sc${i}` } })),
        ...FEET.map((_, i) => ({ id: `ft${i}`, name: 'Pata de goma', make: foot(i), host: { part: 'root', socket: `ft${i}` } })),
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'front' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 3.5, 0.4] },
  thumb: { yaw: 22, pitch: 12 },
  // marco local de cada pieza (enchufe en el origen)
  screwAt: { pcb: PCB_SCR.map(([x, y]) => [x - 0.9, y - 3.2]) },
  solderAt: Object.fromEntries(Object.entries(LEGS).map(([id, L]) => [id, L.map(([x, y]) => [x - PLUG[id][0], y - PLUG[id][1]])])),
  solderPads: false,
};
