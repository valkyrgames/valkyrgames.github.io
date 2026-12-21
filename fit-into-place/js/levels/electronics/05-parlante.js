// ELECTRÓNICA 5 — PARLANTE PORTÁTIL
//
// Un parlante bluetooth de dos woofers. Se arma ACOSTADO, con el frente mirando arriba, para que se
// vea todo lo de adentro: la bandeja (fondo y paredes), la plaqueta con el amplificador, el módulo
// bluetooth y el USB-C (que asoma por la ranura de la pared de abajo), la batería con su cable al
// conector de la plaqueta y los dos woofers. Después cierra el frente con cuatro tornillos, y sobre
// él van las rejillas, los aros de LED y los controles (entre los dos woofers). El asa va en la pared
// de arriba y las patas en la de abajo. En la cinemática se para (showFlip) y suena.
//
// Marco U (acostado): el fondo apoya en y = 0 y el frente mira a +y. La pared de ARRIBA del parlante
// es la de z = -2.2 (asa) y la de ABAJO la de z = +2.2 (patas y USB).
//   bandeja x ±4, z ±2.2, fondo y 0..0.45, paredes hasta y 2.15 · frente y 2.15..2.55
//   woofers en (±2.1, z 0.15) · plaqueta x ±0.7, z -0.45..1.82 · batería z -1.85..-0.68

import { ELEC, elecRoot, part, box3, cyl, shell, plateY, plateZ, rect, disc, roundRect, X, Y, Z, NZ, deviceFinale, lights, move, notes } from './kit.js';

const CASE = 0x2f5fd6, CASED = 0x2346a8, GRILLE = 0x2b2f3d, MESH = 0x4a5164;
const FL = 0.45, WT = 2.15, FT = 2.55; // fondo, tope de las paredes, tope del frente
const IN = { x: 3.65, z: 1.85 }; // cara de adentro de las paredes
const WX = 2.2, WZ = 0.15, CONE = 1.18, HOLE = 1.28;
const RING = { r0: 1.33, r1: 1.52 }; // aro de LED (por afuera de la boca, lejos de la botonera)
const PCB = { x: 0.7, z0: -0.45, z1: 1.82, y1: 0.7 };
const PCBZ = (PCB.z0 + PCB.z1) / 2;
const AMP = { z: 0.25 }, BTM = { z: 0.95 }, USB = { z: 1.55 };
const PIN = (i) => AMP.z - 0.21 + i * 0.14;
const BAT = { x: 0.65, z0: -1.85, z1: -0.68, y1: 1.2 };
const HDR = { z: -0.26 };
const PCB_SCR = [[-0.47, -0.27], [0.47, -0.27]];
const PANEL_SCR = [[-3.35, -1.55], [3.35, -1.55], [-3.35, 1.55], [3.35, 1.55]]; // sobre los postes de las esquinas
const CTRL = { pwr: -1.4, vol: -0.35, bt: 0.7 };
const SLOT = { x: 0.34, y0: 0.66, y1: 1.0 };

// ----------------------------------------------------------------- bandeja (raíz)
function housing() {
  return elecRoot((b) => {
    box3(b, [-4, 4], [0, FL], [-2.2, 2.2], CASED, {
      r: 0.5, axis: 'y',
      sockets: [
        { id: 'pcb', face: '+y', at: [0, FL, PCBZ], pattern: 'key3', s: 0.4 },
        { id: 'bat', face: '+y', at: [0, FL, (BAT.z0 + BAT.z1) / 2], pattern: 'duo', s: 0.35 },
        { id: 'wL', face: '+y', at: [-WX, FL, WZ], pattern: 'quad', s: 0.5 },
        { id: 'wR', face: '+y', at: [WX, FL, WZ], pattern: 'quad', s: 0.5 },
      ],
    });
    // paredes de los costados
    for (const sx of [-1, 1]) box3(b, sx < 0 ? [-4, -IN.x] : [IN.x, 4], [FL - 0.05, WT], [-2.2, 2.2], CASE, { r: 0.12, axis: 'y' });
    // pared de arriba (asa) y de abajo (patas, con la ranura del USB-C)
    box3(b, [-IN.x, IN.x], [FL - 0.05, WT], [-2.2, -IN.z], CASE, {
      r: 0.08, axis: 'y',
      sockets: [
        { id: 'front', face: '+y', at: [0, WT, -2.02], pattern: 'mono', s: 0.4 },
      ],
    });
    // bases del asa (oscuras, sobre la pared de arriba): el asa se encastra en la izquierda
    for (const x of [-3, 3]) box3(b, [x - 0.45, x + 0.45], [0.75, 1.85], [-2.3, -2.15], ELEC.dark, {
      r: 0.12, axis: 'z', ...(x < 0 ? { sockets: [{ id: 'handle', face: '-z', at: [x, 1.3, -2.3], pattern: 'mono', s: 0.5 }] } : {}),
    });
    box3(b, [-IN.x, -SLOT.x], [FL - 0.05, WT], [IN.z, 2.2], CASE, { r: 0.08, axis: 'y', sockets: [{ id: 'f0', face: '+z', at: [-3, 1.3, 2.2], pattern: 'quad', s: 0.35 }] });
    box3(b, [SLOT.x, IN.x], [FL - 0.05, WT], [IN.z, 2.2], CASE, { r: 0.08, axis: 'y', sockets: [{ id: 'f1', face: '+z', at: [3, 1.3, 2.2], pattern: 'quad', s: 0.35 }] });
    // postes de las esquinas: ahí van los tornillos del frente
    for (const [x, z] of PANEL_SCR) box3(b, x < 0 ? [-IN.x - 0.02, x + 0.27] : [x - 0.27, IN.x + 0.02], [FL - 0.05, WT], z < 0 ? [-IN.z - 0.02, z + 0.27] : [z - 0.27, IN.z + 0.02], CASED, { r: 0.08, axis: 'y' });
    box3(b, [-SLOT.x - 0.02, SLOT.x + 0.02], [FL - 0.05, SLOT.y0], [IN.z, 2.2], CASE, { r: 0.03, bevel: 0.02 });
    box3(b, [-SLOT.x - 0.02, SLOT.x + 0.02], [SLOT.y1, WT], [IN.z, 2.2], CASE, { r: 0.03, bevel: 0.02 });
  }, { name: 'Carcasa', sym: 0 });
}

// ----------------------------------------------------------------- plaqueta y lo que va soldado
const pcb = part([0, FL, PCBZ], Y, 'key3', 0.4, ELEC.pcb, (b) => {
  const Yc = PCB.y1, cu = 0xe9a23b, silk = 0xf3f6ec;
  box3(b, [-PCB.x, PCB.x], [FL, Yc], [PCB.z0, PCB.z1], ELEC.pcb, {
    r: 0.08,
    sockets: [
      { id: 'amp', face: '+y', at: [0, Yc, AMP.z], pattern: 'quad', s: 0.25 },
      { id: 'btm', face: '+y', at: [0, Yc, BTM.z], pattern: 'duo', s: 0.22 },
      { id: 'usb', face: '+y', at: [0, Yc, USB.z], pattern: 'mono', s: 0.2 },
    ],
  });
  const tr = (ax, az, bx, bz, w = 0.05) => box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Yc, Yc + 0.006], [Math.min(az, bz) - w / 2, Math.max(az, bz) + w / 2], cu, { r: w / 2 - 0.005, bevel: 0.002 });
  const pad = (x0, x1, z0, z1) => box3(b, [x0, x1], [Yc, Yc + 0.01], [z0, z1], cu, { r: 0.015, bevel: 0.003 });
  // pads: 8 del amplificador, los del módulo y las del USB-C
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) pad(sx < 0 ? -0.48 : 0.31, sx < 0 ? -0.31 : 0.48, PIN(i) - 0.045, PIN(i) + 0.045);
  for (const sx of [-1, 1]) for (const dz of [-0.12, 0, 0.12]) pad(sx < 0 ? -0.5 : 0.36, sx < 0 ? -0.36 : 0.5, BTM.z + dz - 0.04, BTM.z + dz + 0.04);
  for (const sx of [-1, 1]) pad(sx < 0 ? -0.46 : 0.28, sx < 0 ? -0.28 : 0.46, USB.z - 0.1, USB.z - 0.02);
  // conector blanco de la batería
  box3(b, [-0.16, 0.16], [Yc, Yc + 0.13], [HDR.z - 0.07, HDR.z + 0.07], ELEC.white, { r: 0.02, bevel: 0.01 });
  box3(b, [-0.11, 0.11], [Yc + 0.08, Yc + 0.135], [HDR.z - 0.045, HDR.z + 0.045], 0x9aa1b3, { r: 0.01, bevel: 0.005 });
  // pistas: dos buses por los costados (amplificador -> módulo -> USB-C) y el conector al amplificador
  for (const sx of [-1, 1]) {
    tr(sx * 0.48, PIN(3), sx * 0.6, PIN(3)); tr(sx * 0.6, PIN(3), sx * 0.6, USB.z - 0.06);
    tr(sx * 0.6, BTM.z, sx * 0.5, BTM.z); tr(sx * 0.6, USB.z - 0.06, sx * 0.46, USB.z - 0.06);
    tr(sx * 0.16, HDR.z, sx * 0.24, HDR.z); tr(sx * 0.24, HDR.z, sx * 0.24, PIN(0) - 0.08); tr(sx * 0.24, PIN(0) - 0.08, sx * 0.36, PIN(0) - 0.08); tr(sx * 0.36, PIN(0) - 0.08, sx * 0.36, PIN(0) - 0.045);
  }
  // serigrafía
  for (const z of [AMP.z - 0.36, AMP.z + 0.36]) box3(b, [-0.3, 0.3], [Yc, Yc + 0.004], [z - 0.015, z + 0.015], silk, { r: 0.01, bevel: 0.001 });
  for (const z of [BTM.z - 0.3, BTM.z + 0.3]) box3(b, [-0.34, 0.34], [Yc, Yc + 0.004], [z - 0.015, z + 0.015], silk, { r: 0.01, bevel: 0.001 });
}, 'Plaqueta');

const amp = part([0, PCB.y1, AMP.z], Y, 'quad', 0.25, ELEC.black, (b) => {
  box3(b, [-0.3, 0.3], [PCB.y1 + 0.03, PCB.y1 + 0.19], [AMP.z - 0.3, AMP.z + 0.3], ELEC.black, { r: 0.04, bevel: 0.02 });
  cyl(b, 'y', 0.045, PCB.y1 + 0.19, PCB.y1 + 0.196, 0x4a4f5c, [-0.17, 0, AMP.z - 0.18], 12, 0.002);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    box3(b, sx < 0 ? [-0.36, -0.3] : [0.3, 0.36], [PCB.y1 + 0.02, PCB.y1 + 0.1], [PIN(i) - 0.03, PIN(i) + 0.03], ELEC.steel, { r: 0.01, bevel: 0.004 });
    box3(b, sx < 0 ? [-0.44, -0.34] : [0.34, 0.44], [PCB.y1 + 0.01, PCB.y1 + 0.04], [PIN(i) - 0.03, PIN(i) + 0.03], ELEC.steel, { r: 0.01, bevel: 0.004 });
  }
}, 'Amplificador', { sym: 180 });

const btModule = part([0, PCB.y1, BTM.z], Y, 'duo', 0.22, 0x1f3f8f, (b) => {
  box3(b, [-0.44, 0.44], [PCB.y1 + 0.012, PCB.y1 + 0.05], [BTM.z - 0.24, BTM.z + 0.24], 0x1f3f8f, { r: 0.03, bevel: 0.01 });
  box3(b, [-0.3, 0.3], [PCB.y1 + 0.05, PCB.y1 + 0.15], [BTM.z - 0.2, BTM.z + 0.1], ELEC.steel, { r: 0.02, bevel: 0.01 });
  for (let i = 0; i < 4; i++) box3(b, [-0.28 + i * 0.15, -0.2 + i * 0.15], [PCB.y1 + 0.05, PCB.y1 + 0.058], [BTM.z + 0.14, BTM.z + 0.2], 0xe9a23b, { r: 0.005, bevel: 0.002 }); // antena impresa
  for (const sx of [-1, 1]) for (const dz of [-0.12, 0, 0.12]) box3(b, sx < 0 ? [-0.46, -0.4] : [0.4, 0.46], [PCB.y1 + 0.012, PCB.y1 + 0.05], [BTM.z + dz - 0.03, BTM.z + dz + 0.03], 0xe9c46a, { r: 0.008, bevel: 0.003 });
}, 'Módulo bluetooth', { sym: 0 });

const usb = part([0, PCB.y1, USB.z], Y, 'mono', 0.2, ELEC.steel, (b) => {
  box3(b, [-0.28, 0.28], [PCB.y1 + 0.02, PCB.y1 + 0.24], [1.38, PCB.z1], ELEC.steel, { r: 0.09, axis: 'z' });
  box3(b, [-0.2, 0.2], [PCB.y1 + 0.07, PCB.y1 + 0.19], [PCB.z1 - 0.01, PCB.z1 + 0.004], ELEC.black, { r: 0.05, bevel: 0.01, axis: 'z' });
  for (const sx of [-1, 1]) box3(b, sx < 0 ? [-0.42, -0.27] : [0.27, 0.42], [PCB.y1 + 0.012, PCB.y1 + 0.05], [USB.z - 0.09, USB.z - 0.03], ELEC.steel, { r: 0.008, bevel: 0.003 });
}, 'Puerto USB-C');

// ----------------------------------------------------------------- batería y woofers
const battery = part([0, FL, (BAT.z0 + BAT.z1) / 2], Y, 'duo', 0.35, ELEC.blue, (b) => {
  box3(b, [-BAT.x, BAT.x], [FL + 0.01, BAT.y1], [BAT.z0, BAT.z1], ELEC.blue, { r: 0.1, axis: 'y' });
  box3(b, [-0.45, 0.45], [BAT.y1, BAT.y1 + 0.02], [-1.55, -1.0], ELEC.white, { r: 0.04, bevel: 0.008, axis: 'y' });
  // cable (rojo y negro) hasta el conector de la plaqueta
  for (const [dx, c] of [[-0.035, ELEC.red], [0.035, ELEC.black]]) {
    b.pipe([[dx, 1.0, BAT.z1 - 0.02], [dx, 1.02, BAT.z1 + 0.14], [dx, 0.98, HDR.z - 0.2], [dx, PCB.y1 + 0.2, HDR.z - 0.07]], 0.03, c, { seg: 24, radial: 8 });
  }
  box3(b, [-0.1, 0.1], [PCB.y1 + 0.14, PCB.y1 + 0.24], [HDR.z - 0.1, HDR.z + 0.03], ELEC.white, { r: 0.02, bevel: 0.008 }); // fichita
}, 'Batería', { sym: 0 });

const woofer = (sx) => part([sx * WX, FL, WZ], Y, 'quad', 0.5, ELEC.black, (b) => {
  const c = [sx * WX, 0, WZ];
  cyl(b, 'y', 0.6, FL, 1.0, ELEC.steel, c, 36); // imán
  cyl(b, 'y', 0.3, 0.98, 1.35, ELEC.steel, c, 20); // polo
  shell(b, 'y', [[0.5, 0.98], [0.62, 0.98], [CONE, 1.9], [CONE + 0.04, 1.98], [CONE - 0.08, 1.98], [0.48, 1.1]], 0x3b4150, { seg: 48, center: c });
  b.tube('y', CONE - 0.12, CONE + 0.04, 1.9, 2.02, ELEC.black, { center: c, seg: 48 }); // suspensión
  b.boss('cap', [c[0], 1.85, WZ], Y, X, 'tri', 0.4, ELEC.darkL, { embed: 0.3 });
}, sx < 0 ? 'Woofer izquierdo' : 'Woofer derecho', { sym: 90 });

// ----------------------------------------------------------------- frente y lo de afuera
const front = part([0, WT, -2.02], Y, 'mono', 0.4, CASE, (b) => {
  plateY(b, roundRect(8, 4.4, 0.5, 0, 0), [disc(HOLE, -WX, WZ, 48), disc(HOLE, WX, WZ, 48)], WT + 0.005, FT, CASE, 0.05);
  // tacos de los aros de LED y de los controles (zócalos sobre el frente)
  for (const [sx, id] of [[-1, 'ringL'], [1, 'ringR']]) b.slab('y', disc(0.3, sx * WX, -(WZ + 1.62), 28), FT - 0.1, FT + 0.05, CASED, { bevel: 0.02, sockets: [{ id, at: [sx * WX, FT + 0.05, WZ + 1.62], face: 'top', ref: X, pattern: 'mono', s: 0.3 }] });
  box3(b, [-0.42, 0.42], [FT - 0.02, FT], [CTRL.pwr - 0.42, CTRL.bt + 0.42], CASED, {
    r: 0.25, axis: 'y',
    sockets: [
      { id: 'pwr', face: '+y', at: [0, FT, CTRL.pwr], pattern: 'tri', s: 0.28 },
      { id: 'vol', face: '+y', at: [0, FT, CTRL.vol], pattern: 'hex', s: 0.3 },
      { id: 'bt', face: '+y', at: [0, FT, CTRL.bt], pattern: 'duo', s: 0.26 },
    ],
  });
}, 'Frente');

const grille = (sx) => part([sx * WX, 1.85, WZ], Y, 'tri', 0.4, GRILLE, (b) => {
  const c = [sx * WX, 0, WZ];
  cyl(b, 'y', 0.3, 1.85, 2.42, GRILLE, c, 20);
  cyl(b, 'y', HOLE - 0.04, 2.36, 2.62, GRILLE, c, 48);
  for (const r of [0.42, 0.78, 1.12]) b.tube('y', r, r + 0.1, 2.62, 2.66, MESH, { center: c, seg: 40 });
}, sx < 0 ? 'Rejilla izquierda' : 'Rejilla derecha', { sym: 120 });

const ledRing = (sx) => part([sx * WX, FT + 0.05, WZ + 1.62], Y, 'mono', 0.3, 0x6fe9ff, (b) => {
  b.tube('y', RING.r0, RING.r1, FT + 0.005, FT + 0.12, 0x6fe9ff, { center: [sx * WX, 0, WZ], seg: 64 });
  cyl(b, 'y', 0.28, FT + 0.05, FT + 0.14, 0x6fe9ff, [sx * WX, 0, WZ + 1.62], 24); // lengüeta sobre su base
}, sx < 0 ? 'Aro LED izquierdo' : 'Aro LED derecho');

const power = part([0, FT, CTRL.pwr], Y, 'tri', 0.28, ELEC.red, (b) => {
  b.lathe('y', [[0, FT], [0.3, FT], [0.3, FT + 0.14], [0.25, FT + 0.2], [0, FT + 0.2]], ELEC.red, { seg: 28, center: [0, 0, CTRL.pwr] });
  b.tube('y', 0.09, 0.12, FT + 0.2, FT + 0.215, ELEC.white, { center: [0, 0, CTRL.pwr], seg: 20 });
}, 'Botón de encendido', { sym: 0 });
const volume = part([0, FT, CTRL.vol], Y, 'hex', 0.3, ELEC.dark, (b) => {
  b.lathe('y', [[0, FT], [0.4, FT], [0.42, FT + 0.06], [0.42, FT + 0.34], [0.35, FT + 0.4], [0, FT + 0.4]], ELEC.dark, { seg: 32, center: [0, 0, CTRL.vol] });
  box3(b, [-0.04, 0.04], [FT + 0.4, FT + 0.42], [CTRL.vol - 0.34, CTRL.vol - 0.08], ELEC.white, { r: 0.015, bevel: 0.005, axis: 'y' });
}, 'Perilla de volumen', { sym: 0 });
const btButton = part([0, FT, CTRL.bt], Y, 'duo', 0.26, 0x4fa3ff, (b) => {
  b.lathe('y', [[0, FT], [0.28, FT], [0.28, FT + 0.12], [0.23, FT + 0.17], [0, FT + 0.17]], 0x4fa3ff, { seg: 28, center: [0, 0, CTRL.bt] });
}, 'Botón bluetooth', { sym: 0 });

const handle = part([-3, 1.3, -2.3], NZ, 'mono', 0.5, ELEC.dark, (b) => {
  for (const x of [-3, 3]) box3(b, [x - 0.36, x + 0.36], [0.95, 1.65], [-2.95, -2.3], ELEC.dark, { r: 0.14, axis: 'z' });
  box3(b, [-3.34, 3.34], [0.92, 1.68], [-3.35, -2.85], ELEC.dark, { r: 0.22, axis: 'x' });
  for (let i = 0; i < 9; i++) { const x = -1.6 + i * 0.4; box3(b, [x - 0.08, x + 0.08], [1.0, 1.6], [-3.4, -3.33], ELEC.darkL, { r: 0.03, bevel: 0.01, axis: 'z' }); }
}, 'Asa');

const foot = (i) => part([i ? 3 : -3, 1.3, 2.2], Z, 'quad', 0.35, ELEC.black, (b) => {
  cyl(b, 'z', 0.42, 2.2, 2.48, ELEC.black, [i ? 3 : -3, 1.3, 0], 28);
}, i ? 'Pata derecha' : 'Pata izquierda', { sym: 90 });

// ----------------------------------------------------------------- cinemática: se para y suena
const GLOW = [];
for (const sx of [-1, 1]) for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; GLOW.push({ at: [sx * WX + Math.cos(t) * 1.43, FT + 0.16, WZ + Math.sin(t) * 1.43], size: 0.85, sx, i }); }
const HUE = [0x6fe9ff, 0xb48cff, 0xff7ad0, 0x7dffb2];
const BEAT = 0.42;
const finale = deviceFinale({
  demo: 6.2,
  look: [0, 0, 0],
  spin: 6,
  orbit: 4,
  show(L, tl, { u, done }) {
    const ring = lights(L, 'pl-ring', GLOW.map((r) => ({ ...r, color: HUE[(r.i + (r.sx > 0 ? 2 : 0)) % 4] })));
    const btLed = lights(L, 'pl-bt', [{ at: [0, FT + 0.25, CTRL.bt], color: 0x7fc4ff, size: 1 }]);
    if (done) { for (const s of ['grL', 'grR']) move(L, 'A', s, [0, 0, 0], Y, 0, 0); move(L, 'A', 'power', [0, 0, 0], Y, 0, 0); ring(0); btLed(0); return; }
    const pk = u >= 0 && u < 0.3 ? Math.sin((u / 0.3) * Math.PI) : 0;
    move(L, 'A', 'power', [0, 0, 0], Y, 0, -0.08 * pk);
    const n = Math.floor((u - 0.5) / BEAT);
    if (u < 0) tl.beat = -1;
    if (u >= 0.5 && n !== tl.beat && n < 12) {
      tl.beat = n;
      const mel = [523, 659, 784, 659, 587, 698, 880, 698, 523, 659, 784, 1046];
      const a = L.game.audio;
      if (a?.ok) a._tone(a.ctx.currentTime + 0.005, 'sine', 140, 48, 0.32 * (a.volume ?? 1), 0.22, 0.002);
      notes(L, [[0.0, mel[n], 0.07, 0.3]]);
    }
    const ph = u >= 0.5 ? ((u - 0.5) % BEAT) / BEAT : 1;
    const kick = u >= 0.5 && u < 0.5 + 12 * BEAT ? Math.exp(-ph * 7) : 0;
    for (const s of ['grL', 'grR']) move(L, 'A', s, [0, 0, 0], Y, 0, 0.08 * kick); // las rejillas laten con el bombo
    const on = u < 0 ? 0 : Math.min(1, u / 0.4);
    ring((i, it) => on * (0.45 + 0.55 * kick) * (0.6 + 0.4 * Math.sin(u * 5 + it.i * 0.9 * it.sx)));
    btLed(u > 0.2 ? 0.6 + 0.4 * Math.sin(u * 6) : 0);
  },
});

export const PARLANTE = {
  id: 'elec-parlante',
  workshop: 'electronica',
  order: 5,
  name: 'Parlante portátil',
  subtitle: 'Se arma acostado: plaqueta, batería y woofers adentro; el frente se atornilla y lleva rejillas, luces y controles.',
  doneTitle: '¡PARLANTE TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Parlante', root: housing, zoom: 1.45, showFlip: 90,
      steps: [
        { id: 'pcb', name: 'Plaqueta', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'amp', name: 'Amplificador', make: amp, host: { part: 'pcb', socket: 'amp' } },
        { id: 'btm', name: 'Módulo bluetooth', make: btModule, host: { part: 'pcb', socket: 'btm' } },
        { id: 'usb', name: 'Puerto USB-C', make: usb, host: { part: 'pcb', socket: 'usb' } },
        { id: 'battery', name: 'Batería', make: battery, host: { part: 'root', socket: 'bat' } },
        { id: 'wL', name: 'Woofer izquierdo', make: woofer(-1), host: { part: 'root', socket: 'wL' } },
        { id: 'wR', name: 'Woofer derecho', make: woofer(1), host: { part: 'root', socket: 'wR' } },
        { id: 'front', name: 'Frente', make: front, host: { part: 'root', socket: 'front' } },
        { id: 'grL', name: 'Rejilla izquierda', make: grille(-1), host: { part: 'wL', socket: 'cap' } },
        { id: 'grR', name: 'Rejilla derecha', make: grille(1), host: { part: 'wR', socket: 'cap' } },
        { id: 'ringL', name: 'Aro LED izquierdo', make: ledRing(-1), host: { part: 'front', socket: 'ringL' } },
        { id: 'ringR', name: 'Aro LED derecho', make: ledRing(1), host: { part: 'front', socket: 'ringR' } },
        { id: 'power', name: 'Botón de encendido', make: power, host: { part: 'front', socket: 'pwr' } },
        { id: 'volume', name: 'Perilla de volumen', make: volume, host: { part: 'front', socket: 'vol' } },
        { id: 'bt', name: 'Botón bluetooth', make: btButton, host: { part: 'front', socket: 'bt' } },
        { id: 'handle', name: 'Asa', make: handle, host: { part: 'root', socket: 'handle' } },
        { id: 'footL', name: 'Pata izquierda', make: foot(0), host: { part: 'root', socket: 'f0' } },
        { id: 'footR', name: 'Pata derecha', make: foot(1), host: { part: 'root', socket: 'f1' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'front' }],
  finale,
  exploreMotor: 0,
  view: { cam: [2.2, 17, 21], front: [1, 0, 0] }, // acostado y con paredes altas: la cámara mira desde arriba y desde el costado largo (la pared más lejana a lo de adentro)
  shots: { center: [0, 1.2, 0] },
  thumb: { yaw: 22, pitch: 14 },
  restFlip: 90, // la foto y el plano, parado
  // marco local de cada pieza (enchufe en el origen; en las piezas que entran por +y: x = x, y = -(z - z del enchufe))
  screwAt: {
    pcb: PCB_SCR.map(([x, z]) => [x, -(z - PCBZ)]),
    front: PANEL_SCR.map(([x, z]) => [x, -(z + 2.02)]),
  },
  solderAt: {
    amp: [[-0.41, 0.21], [0.41, 0.21], [-0.41, -0.21], [0.41, -0.21]],
    btm: [[-0.43, 0.12], [0.43, 0.12], [-0.43, -0.12], [0.43, -0.12]],
    usb: [[-0.36, 0.06], [0.36, 0.06]],
  },
  solderPads: false,
};
