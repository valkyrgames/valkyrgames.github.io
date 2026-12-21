// ELECTRÓNICA 6 — RADIO RETRO
//
// Una radio a válvulas: sobre el chasis van la plaqueta (con dos válvulas y un condensador), el
// transformador y el altavoz. El gabinete de madera baja de arriba, el panel frontal entra de frente
// con su ventana del dial y la boca del altavoz; después la tela, el dial, las perillas, el botón de
// banda, la antena, el asa, la tapa trasera y las cuatro patas.
// Lo nuevo: un gabinete que se calza sobre todo el chasis armado y piezas que entran por atrás.
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente mira a +z.
//   chasis   x ±4, y 0..0.5, z -1.6..1.3 · gabinete hasta y 4.6 (paredes x ±3.45..4)
//   panel    z 1.3..1.8 · tapa trasera z -2.0..-1.6

import * as THREE from 'three';
import { ELEC, elecRoot, part, box3, cyl, shell, plateZ, rect, disc, roundRect, X, Y, Z, NY, NZ, deviceFinale, lights, move, notes, screen } from './kit.js';

const WOOD = 0xc8763a, WOODD = 0xa65c2a, CREAM = 0xf3e2c0, CLOTH = 0xb59a74, BRASS = ELEC.brass, METAL = 0xb9c2d4;
const CH = { y1: 0.5, z0: -1.6, z1: 1.3, zm0: -1.1, zm1: 0.8 };
const SPK = { x: -1.6, y: 2.3, r: 1.2 };
const SPK_SCR = [[-3.02, 0.6], [-0.18, 0.6]]; // en las orejas, afuera del cono (el destornillador baja libre)
const WIN = { x0: 0.3, x1: 3.4, y0: 2.95, y1: 3.9 };
const PZ = { z0: 1.3, z1: 1.8 };
const KN = { tune: [0.6, 1.3], vol: [2.9, 1.3], band: [1.75, 1.3], dial: [1.85, 2.6] };
const HOOD = { top: 4.1, y1: 4.6, wall: 3.45 };
const FEET = [[-3.3, -0.6], [3.3, -0.6], [-3.3, 0.4], [3.3, 0.4]];
const BACK_SCR = [[-3.7, 0.28], [3.7, 0.28], [-3.7, 4.3], [3.7, 4.3]]; // (x, y): sobre el chasis y el techo del gabinete

function chassis() {
  return elecRoot((b) => {
    box3(b, [-4, 4], [0, CH.y1], [CH.zm0, CH.zm1], METAL, {
      r: 0.1,
      sockets: [
        { id: 'pcb', face: '+y', at: [1.45, CH.y1, -0.35], pattern: 'key2', s: 0.4 },
        { id: 'tr', face: '+y', at: [-2.4, CH.y1, -0.5], pattern: 'quad', s: 0.4 },
        { id: 'spk', face: '+y', at: [SPK.x, CH.y1, 0.55], pattern: 'key3', s: 0.3 },
        { id: 'hood', face: '+y', at: [3.72, CH.y1, 0], pattern: 'mono', s: 0.28 },
        ...FEET.map(([x, z], i) => ({ id: `f${i}`, face: '-y', at: [x, 0, z], pattern: 'quad', s: 0.3 })),
      ],
    });
    box3(b, [-4, 4], [0, CH.y1], [CH.zm1, CH.z1], METAL, { r: 0.08, sockets: [{ id: 'panel', face: '+z', at: [0, 0.25, CH.z1], pattern: 'mono', s: 0.25 }] });
    box3(b, [-4, 4], [0, CH.y1], [CH.z0, CH.zm0], METAL, { r: 0.08, sockets: [{ id: 'back', face: '-z', at: [0, 0.25, CH.z0], pattern: 'mono', s: 0.25 }] });
  }, { name: 'Chasis', sym: 0 });
}

// plaqueta (marco absoluto): x -0.4..3.3, z -1.0..0.3, cara de arriba en y = 1.0
const PB = { x0: -0.4, x1: 3.3, z0: -1.0, z1: 0.3, y1: 1.0 };
const VZ = -0.4; // fila de las válvulas y el condensador
const CAPL = [[2.14, VZ], [3.06, VZ]]; // patas del condensador
const TRP = [[-0.18, -0.5], [-0.18, -0.3]]; // cables del transformador
const SPP = [[-0.18, 0.0], [-0.18, 0.17]]; // cables del altavoz
const PCB_SCR = [[-0.2, -0.84], [3.12, 0.12]];
const pcb = part([1.45, CH.y1, -0.35], Y, 'key2', 0.4, ELEC.pcb, (b) => {
  const Yc = PB.y1, cu = 0xe9a23b;
  box3(b, [PB.x0, PB.x1], [CH.y1, Yc], [PB.z0, PB.z1], ELEC.pcb, {
    r: 0.1,
    sockets: [
      { id: 'v1', face: '+y', at: [0.4, Yc, VZ], pattern: 'tri', s: 0.3 },
      { id: 'v2', face: '+y', at: [1.4, Yc, VZ], pattern: 'tri', s: 0.3 },
      { id: 'cap', face: '+y', at: [2.6, Yc, VZ], pattern: 'duo', s: 0.3 },
    ],
  });
  // como la del timbre, pero sin chiches: pistas y pads con relieve (no titilan de lejos)
  const tr = (ax, az, bx, bz, w = 0.08) => box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Yc, Yc + 0.02], [Math.min(az, bz) - w / 2, Math.max(az, bz) + w / 2], cu, { r: w / 2 - 0.005, bevel: 0.006 });
  const pad = (x, z, r = 0.12) => cyl(b, 'y', r, Yc, Yc + 0.03, cu, [x, 0, z], 20, 0.008);
  // zócalos cerámicos de las válvulas (las válvulas se enchufan, no se sueldan)
  // aro cerámico alrededor de cada válvula (la válvula se apoya en la placa, adentro del aro: nada coplanar)
  for (const x of [0.4, 1.4]) b.tube('y', 0.37, 0.46, Yc, Yc + 0.08, 0xece6da, { center: [x, 0, VZ], seg: 32 });
  for (const [x, z] of [...CAPL, ...TRP, ...SPP]) pad(x, z);
  // pistas: transformador y altavoz a las válvulas, válvula a válvula y al condensador
  tr(TRP[0][0], TRP[0][1], 0.1, TRP[0][1]);
  tr(TRP[1][0], TRP[1][1], 0.1, TRP[1][1]);
  tr(SPP[0][0], SPP[0][1], 0.4, SPP[0][1]);
  tr(SPP[1][0], SPP[1][1], 1.4, SPP[1][1]); tr(1.4, SPP[1][1], 1.4, 0.0);
  tr(0.75, VZ, 1.05, VZ);
  tr(1.75, VZ, CAPL[0][0], VZ);
  tr(CAPL[1][0], VZ, CAPL[1][0], -0.9); tr(CAPL[1][0], -0.9, 1.4, -0.9); tr(1.4, -0.9, 1.4, -0.8);
}, 'Plaqueta');

const TR_SCR = [[-3.4, -0.85], [-1.4, -0.85]]; // en la punta de las orejas, lejos de los cables
const transformer = part([-2.4, CH.y1, -0.5], Y, 'quad', 0.4, METAL, (b) => {
  box3(b, [-3.62, -1.18], [CH.y1, CH.y1 + 0.08], [-1.05, 0.05], 0x4f586b, { r: 0.08, bevel: 0.02, axis: 'y' }); // pie con dos orejas
  box3(b, [-3.2, -1.6], [CH.y1 + 0.08, 1.6], [-1.0, 0.0], 0x6f7a90, { r: 0.08, axis: 'y' });
  cyl(b, 'x', 0.45, -3.05, -1.75, ELEC.copper, [0, 1.05, -0.5], 24);
  // cables soldados a la plaqueta
  for (const [[x, z], c] of [[TRP[0], ELEC.red], [TRP[1], 0xffd23a]]) {
    b.pipe([[-1.58, 1.25, z], [-1.0, 1.28, z], [-0.5, 1.15, z], [x, 1.03, z]], 0.035, c, { seg: 24, radial: 8 });
    b.lathe('y', [[0, 1.0], [0.08, 1.0], [0.05, 1.06], [0, 1.08]], 0xeef1f6, { seg: 14, center: [x, 0, z] });
  }
}, 'Transformador', { sym: 0 });

const valve = (x, name) => part([x, 1.0, -0.4], Y, 'tri', 0.3, ELEC.dark, (b) => {
  cyl(b, 'y', 0.34, 1.0, 1.3, ELEC.dark, [x, 0, -0.4], 24);
  b.lathe('y', [[0.28, 1.3], [0.28, 2.2], [0.2, 2.36], [0.06, 2.42], [0, 2.44]], 'glass', { seg: 24, center: [x, 0, -0.4] });
  cyl(b, 'y', 0.12, 1.25, 2.0, 0xd9a07a, [x, 0, -0.4], 12); // placa interna
}, name, { sym: 120 });

const capacitor = part([2.6, 1.0, -0.4], Y, 'duo', 0.3, ELEC.blue, (b) => {
  cyl(b, 'y', 0.3, 1.0, 1.95, ELEC.blue, [2.6, 0, -0.4], 24);
  b.tube('y', 0.29, 0.31, 1.75, 1.8, ELEC.white, { center: [2.6, 0, -0.4] });
}, 'Condensador', { sym: 180 });

const speaker = part([SPK.x, CH.y1, 0.55], Y, 'key3', 0.3, ELEC.dark, (b) => {
  box3(b, [SPK.x - 1.6, SPK.x + 1.6], [CH.y1, CH.y1 + 0.08], [0.32, 0.88], 0x4f586b, { r: 0.08, bevel: 0.02, axis: 'y' }); // pie con orejas
  box3(b, [SPK.x - 0.6, SPK.x + 0.6], [CH.y1 + 0.08, 1.15], [0.3, 0.8], ELEC.dark, { r: 0.06, axis: 'y' });
  for (const [[x, z], c, dz] of [[SPP[0], ELEC.black, -0.05], [SPP[1], ELEC.red, 0.05]]) { // dz: los dos cables no salen del mismo punto (se pisaban y titilaban)
    b.pipe([[SPK.x + 0.3, SPK.y - 0.3, -0.28 + dz], [-1.0, 1.7, -0.2 + dz], [-0.5, 1.25, z], [x, 1.03, z]], 0.035, c, { seg: 24, radial: 8 });
    b.lathe('y', [[0, 1.0], [0.08, 1.0], [0.05, 1.06], [0, 1.08]], 0xeef1f6, { seg: 14, center: [x, 0, z] });
  }
  const c = [SPK.x, SPK.y, 0];
  cyl(b, 'z', 0.48, -0.3, 0.42, ELEC.steel, c, 24); // imán
  shell(b, 'z', [[0.4, 0.35], [0.5, 0.35], [SPK.r, 1.1], [SPK.r + 0.04, 1.2], [SPK.r - 0.06, 1.2], [0.4, 0.45]], 0x8a7a66, { seg: 44, center: c });
  cyl(b, 'z', 0.25, 0.4, 0.82, ELEC.dark, c, 16);
  b.boss('cap', [SPK.x, SPK.y, 1.22], Z, X, 'tri', 0.35, ELEC.dark, { embed: 0.3 });
}, 'Altavoz', { sym: 0 });

const hood = part([3.72, CH.y1, 0], Y, 'mono', 0.28, WOOD, (b) => {
  box3(b, [-4, 4], [HOOD.top, HOOD.y1], [CH.z0, CH.z1], WOOD, {
    r: 0.45,
    sockets: [
      { id: 'ant', face: '+y', at: [3.0, HOOD.y1, -1.0], pattern: 'mono', s: 0.3 },
      { id: 'handle', face: '+y', at: [-2.2, HOOD.y1, 0], pattern: 'key3', s: 0.35 },
    ],
  });
  for (const sx of [-1, 1]) box3(b, sx < 0 ? [-4, -HOOD.wall] : [HOOD.wall, 4], [CH.y1, HOOD.top + 0.05], [CH.z0, CH.z1], WOOD, { r: 0.12, axis: 'y' });
}, 'Gabinete');

const panelHoles = [rect(WIN.x0, WIN.x1, WIN.y0, WIN.y1), disc(SPK.r, SPK.x, SPK.y, 48), ...Object.values(KN).map(([x, y]) => disc(0.3, x, y, 18))];
const panel = part([0, 0.25, CH.z1], Z, 'mono', 0.25, CREAM, (b) => {
  plateZ(b, roundRect(8, 4.6, 0.4, 0, 2.3), panelHoles, PZ.z0, PZ.z1, CREAM, 0.05);
  const tab = (id, [x, y], pattern, s) => box3(b, [x - 0.38, x + 0.38], [y - 0.38, y + 0.38], [PZ.z0, PZ.z1], CREAM, { r: 0.1, sockets: [{ id, face: '+z', at: [x, y, PZ.z1], pattern, s }] });
  tab('tune', KN.tune, 'hex', 0.35); tab('vol', KN.vol, 'hex', 0.35); tab('band', KN.band, 'duo', 0.25); tab('dial', KN.dial, 'mono', 0.3);
  box3(b, [-3.9, 3.9], [0.0, 0.28], [PZ.z1, PZ.z1 + 0.06], WOODD, { r: 0.06, bevel: 0.02, axis: 'z' }); // zócalo de madera
}, 'Panel frontal');

const cloth = part([SPK.x, SPK.y, 1.22], Z, 'tri', 0.35, CLOTH, (b) => {
  cyl(b, 'z', 0.25, 1.22, PZ.z1 + 0.02, CLOTH, [SPK.x, SPK.y, 0], 16);
  cyl(b, 'z', SPK.r + 0.12, PZ.z1, PZ.z1 + 0.1, CLOTH, [SPK.x, SPK.y, 0], 48);
  for (let i = -4; i <= 4; i++) { const y = SPK.y + i * 0.26; const w = Math.sqrt(Math.max(0, (SPK.r - 0.05) ** 2 - (i * 0.26) ** 2)); if (w > 0.2) box3(b, [SPK.x - w, SPK.x + w], [y - 0.05, y + 0.05], [PZ.z1 + 0.1, PZ.z1 + 0.16], WOODD, { r: 0.04, bevel: 0.02, axis: 'z' }); }
  b.tube('z', SPK.r + 0.06, SPK.r + 0.2, PZ.z1 + 0.08, PZ.z1 + 0.2, BRASS, { center: [SPK.x, SPK.y, 0] });
}, 'Tela del altavoz', { sym: 0 });

const dial = part([KN.dial[0], KN.dial[1], PZ.z1], Z, 'mono', 0.3, BRASS, (b) => {
  const fr = rect(WIN.x0 - 0.12, WIN.x1 + 0.12, WIN.y0 - 0.12, WIN.y1 + 0.12);
  plateZ(b, fr, [rect(WIN.x0 + 0.02, WIN.x1 - 0.02, WIN.y0 + 0.02, WIN.y1 - 0.02)], PZ.z1, PZ.z1 + 0.14, BRASS, 0.03);
  box3(b, [KN.dial[0] - 0.3, KN.dial[0] + 0.3], [KN.dial[1] - 0.3, WIN.y0 - 0.08], [PZ.z1, PZ.z1 + 0.14], BRASS, { r: 0.08, bevel: 0.03, axis: 'z' });
  box3(b, [WIN.x0 + 0.04, WIN.x1 - 0.04], [WIN.y0 + 0.04, WIN.y1 - 0.04], [1.62, 1.78], 'glass', { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Dial');

const knob = (key, name, color) => part([KN[key][0], KN[key][1], PZ.z1], Z, 'hex', 0.35, color, (b) => {
  const [x, y] = KN[key];
  b.lathe('z', [[0, PZ.z1], [0.55, PZ.z1], [0.58, PZ.z1 + 0.08], [0.55, PZ.z1 + 0.42], [0.42, PZ.z1 + 0.55], [0, PZ.z1 + 0.58]], color, { seg: 36, center: [x, y, 0] });
  box3(b, [x - 0.05, x + 0.05], [y + 0.1, y + 0.45], [PZ.z1 + 0.5, PZ.z1 + 0.6], ELEC.white, { r: 0.02, bevel: 0.01, axis: 'z' });
}, name, { sym: 0 });

const band = part([KN.band[0], KN.band[1], PZ.z1], Z, 'duo', 0.25, ELEC.dark, (b) => {
  box3(b, [KN.band[0] - 0.24, KN.band[0] + 0.24], [KN.band[1] - 0.2, KN.band[1] + 0.2], [PZ.z1, PZ.z1 + 0.32], ELEC.dark, { r: 0.08, axis: 'z' });
}, 'Botón de banda', { sym: 180 });

const antenna = part([3.0, HOOD.y1, -1.0], Y, 'mono', 0.3, ELEC.steel, (b) => {
  cyl(b, 'y', 0.32, HOOD.y1, HOOD.y1 + 0.3, ELEC.steel, [3.0, 0, -1.0], 6, 0.03); // tuerca de la base (se ajusta con llave)
  cyl(b, 'y', 0.09, HOOD.y1 + 0.3, 6.6, ELEC.steel, [3.0, 0, -1.0], 12);
  cyl(b, 'y', 0.06, 6.6, 7.6, ELEC.steel, [3.0, 0, -1.0], 10);
  b.lathe('y', Array.from({ length: 9 }, (_, i) => { const t = -Math.PI / 2 + (i / 8) * Math.PI; return [Math.cos(t) * 0.14, 7.66 + Math.sin(t) * 0.14]; }), ELEC.steel, { seg: 14, center: [3.0, 0, -1.0] });
}, 'Antena');

const handle = part([-2.2, HOOD.y1, 0], Y, 'key3', 0.35, ELEC.dark, (b) => {
  for (const x of [-2.2, 2.2]) box3(b, [x - 0.35, x + 0.35], [HOOD.y1, 5.3], [-0.35, 0.35], BRASS, { r: 0.12, axis: 'y' });
  box3(b, [-2.6, 2.6], [5.05, 5.45], [-0.38, 0.38], ELEC.dark, { r: 0.18, axis: 'x' });
}, 'Asa');

const back = part([0, 0.25, CH.z0], NZ, 'mono', 0.25, WOODD, (b) => {
  const slots = [];
  for (let i = 0; i < 6; i++) slots.push(rect(-2.6 + i * 0.95, -2.15 + i * 0.95, 1.6, 3.6));
  plateZ(b, roundRect(8, 4.6, 0.4, 0, 2.3), slots, -2.0, CH.z0, WOODD, 0.04);
}, 'Tapa trasera');

const foot = (i) => part([FEET[i][0], 0, FEET[i][1]], NY, 'quad', 0.3, WOODD, (b) => {
  b.lathe('y', [[0, -0.35], [0.28, -0.35], [0.4, -0.05], [0.42, 0], [0, 0]], WOODD, { seg: 20, center: [FEET[i][0], 0, FEET[i][1]] });
}, `Pata ${i + 1}`, { sym: 90 });

// ----------------------------------------------------------------- cinemática: se ilumina, sintoniza y suena
const MELODY = [392, 440, 494, 587, 494, 440, 392, 330, 392, 440, 392, 294, 330, 392];
const finale = deviceFinale({
  demo: 6.4,
  look: [0, 2.6, 0],
  spin: 4,
  orbit: 4,
  camMargin: 0.92,
  show(L, tl, { u, done }) {
    const glow = lights(L, 'rd-glow', [0, 1, 2, 3].map((i) => ({ at: [0.7 + i * 0.85, 3.42, 2.0], color: 0xffc46b, size: 1.6 })));
    const scr = screen(L, 'rd-dial', { at: [(WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, 1.6], w: WIN.x1 - WIN.x0 - 0.1, h: WIN.y1 - WIN.y0 - 0.1, res: 160 });
    if (done) { move(L, 'A', 'tune', [KN.tune[0], KN.tune[1], 0], Z, 0, 0); move(L, 'A', 'antenna', [0, 0, 0], Y, 0, 0); glow(0); scr(() => {}, 0, 0); return; }
    const on = u < 0 ? 0 : Math.min(1, u / 0.6);
    const tune = Math.max(0, Math.min(1, (u - 0.8) / 2.2));
    const tk = tune * tune * (3 - 2 * tune);
    move(L, 'A', 'tune', [KN.tune[0], KN.tune[1], 0], Z, -260 * tk, 0);
    glow(on * 0.55);
    scr((c, Wd, H) => {
      c.fillStyle = `rgb(${40 + 180 * on | 0},${26 + 120 * on | 0},${10 + 40 * on | 0})`; c.fillRect(0, 0, Wd, H);
      c.fillStyle = 'rgba(60,30,10,0.85)';
      for (let i = 0; i <= 20; i++) { const x = 6 + (i * (Wd - 12)) / 20; c.fillRect(x, H * 0.62, 1, i % 5 ? H * 0.12 : H * 0.22); }
      c.font = `bold ${Math.round(H * 0.2)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'top';
      ['88', '92', '96', '100', '104', '108'].forEach((t, i) => c.fillText(t, 6 + (i * (Wd - 12)) / 5, H * 0.18));
      const nx = 6 + (0.12 + 0.62 * tk + 0.01 * Math.sin(u * 20) * (tune < 1 ? 1 : 0)) * (Wd - 12);
      c.fillStyle = '#e8322f'; c.fillRect(nx - 1.5, H * 0.08, 3, H * 0.86);
    }, u, 1);
    // estática mientras sintoniza, después la melodía
    if (u < 0) { tl.mn = -1; tl.st = 0; }
    const a = L.game.audio;
    if (u > 0.9 && u < 2.9 && a?.ok && u - (tl.st || 0) > 0.12) { tl.st = u; a._noise(a.ctx.currentTime + 0.005, 0.1, 'bandpass', 1800 + 1400 * Math.random(), 0.7, 0.02 * (a.volume ?? 1), 0.08); }
    const n = Math.floor((u - 3.1) / 0.24);
    if (u >= 3.1 && n !== tl.mn && n < MELODY.length) { tl.mn = n; notes(L, [[0, MELODY[n], 0.09, 0.35], [0, MELODY[n] / 2, 0.05, 0.4]]); }
  },
});

export const RADIO = {
  id: 'elec-radio',
  workshop: 'electronica',
  order: 6,
  name: 'Radio retro',
  subtitle: 'Válvulas, transformador y altavoz en el chasis; el gabinete de madera se calza encima.',
  doneTitle: '¡RADIO TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Radio', root: chassis, zoom: 1.7,
      steps: [
        { id: 'pcb', name: 'Plaqueta', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'tr', name: 'Transformador', make: transformer, host: { part: 'root', socket: 'tr' } },
        { id: 'v1', name: 'Válvula', make: valve(0.4, 'Válvula'), host: { part: 'pcb', socket: 'v1' } },
        { id: 'v2', name: 'Válvula', make: valve(1.4, 'Válvula'), host: { part: 'pcb', socket: 'v2' } },
        { id: 'cap', name: 'Condensador', make: capacitor, host: { part: 'pcb', socket: 'cap' } },
        { id: 'spk', name: 'Altavoz', make: speaker, host: { part: 'root', socket: 'spk' } },
        { id: 'hood', name: 'Gabinete', make: hood, host: { part: 'root', socket: 'hood' } },
        { id: 'panel', name: 'Panel frontal', make: panel, host: { part: 'root', socket: 'panel' } },
        { id: 'cloth', name: 'Tela del altavoz', make: cloth, host: { part: 'spk', socket: 'cap' } },
        { id: 'dial', name: 'Dial', make: dial, host: { part: 'panel', socket: 'dial' } },
        { id: 'tune', name: 'Perilla de sintonía', make: knob('tune', 'Perilla de sintonía', BRASS), host: { part: 'panel', socket: 'tune' } },
        { id: 'vol', name: 'Perilla de volumen', make: knob('vol', 'Perilla de volumen', BRASS), host: { part: 'panel', socket: 'vol' } },
        { id: 'band', name: 'Botón de banda', make: band, host: { part: 'panel', socket: 'band' } },
        { id: 'antenna', name: 'Antena', make: antenna, host: { part: 'hood', socket: 'ant' } },
        { id: 'handle', name: 'Asa', make: handle, host: { part: 'hood', socket: 'handle' } },
        { id: 'back', name: 'Tapa trasera', make: back, host: { part: 'root', socket: 'back' } },
        ...FEET.map((_, i) => ({ id: `f${i}`, name: `Pata ${i + 1}`, make: foot(i), host: { part: 'root', socket: `f${i}` } })),
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'hood' }, { asm: 'A', part: 'panel' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 2.3, 0] },
  thumb: { yaw: 24, pitch: 14 },
  // marco local de cada pieza (enchufe en el origen)
  screwAt: {
    pcb: PCB_SCR.map(([x, z]) => [x - 1.45, -(z + 0.35)]),
    tr: TR_SCR.map(([x, z]) => [x + 2.4, -(z + 0.5)]),
    spk: SPK_SCR.map(([x, z]) => [x - SPK.x, -(z - 0.55)]),
    back: BACK_SCR.map(([x, y]) => [x, 0.25 - y]),
  },
  solderPads: false,
  toolOpts: { antenna: { wrench: { r: 0.32 } } }, // la llave abraza la tuerca de la base (no la punta)
};
