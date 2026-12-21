// MECÁNICA 8 — MÁQUINA DE COSER
//
// Sobre la caja de madera (con su cajón): la cama verde con los dientes de arrastre, la placa de aguja,
// la bobina con su garfio y la tapa corrediza. La estructura (columna y brazo) sube a la cama; adentro
// del brazo, el eje principal con su excéntrica; en el cabezal, la barra de aguja con la aguja y la
// barra del prensatelas con su pie. La tapa frontal (con tensor, tirahilo y lámpara) y la carcasa del
// brazo cierran el mecanismo. Afuera: el volante con su perilla y su manija, los controles de puntada,
// el portacarretes con el carrete, la guía del hilo, el bobinador y la insignia.
// Cinemática: el volante gira, la aguja sube y baja sincronizada y la máquina cose una tela.
//
// Marco U (derecho): la máquina de frente a +z; el eje principal a lo largo de X en y = 3.73, z = -0.1.

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, plateY, X, Y, Z, NX, NY, NZ, deviceFinale, discSlab, spokes, spin, poseParts, stageProp, mat, T, rect, toLocal } from './mkit.js';

const GR = 0x2f8a52, GRD = 0x1f6a3c, GOLD = 0xe0b040, WD = MEC.wood, WDD = MEC.woodD;
const SH = [3.73, -0.1]; // eje principal (y, z)
const NX0 = -2.3; // x de la aguja
const PX = -2.68; // x de la barra del prensatelas
const BED = 1.46;

function base() {
  return elecRoot((b) => {
    box3(b, [-3.6, 3.6], [0, 1.0], [-1.6, 1.32], WD, { r: 0.12, sockets: [{ id: 'bed', face: '+y', at: [0, 1.0, 0], pattern: 'key2', s: 0.28 }] });
    box3(b, [-3.6, 3.6], [0, 1.0], [1.34, 1.8], WDD, { r: 0.1, sockets: [{ id: 'drawer', face: '+z', at: [0, 0.5, 1.8], pattern: 'duo', s: 0.15 }] });
    for (const x of [-3.3, 3.3]) for (const z of [-1.3, 1.5]) b.box([x, -0.05, z], [0.4, 0.1, 0.4], WDD, 0.04);
  }, { name: 'Caja de madera', sym: 0 });
}
const drawer = part([0, 0.5, 1.8], Z, 'duo', 0.15, WD, (b) => {
  box3(b, [-1.3, 1.3], [0.15, 0.85], [1.8, 2.26], WD, { r: 0.08, sockets: [{ id: 'knob', face: '+z', at: [0, 0.5, 2.26], pattern: 'mono', s: 0.08 }] });
}, 'Cajón', { sym: 180 });
const drawerKnob = part([0, 0.5, 2.26], Z, 'mono', 0.08, GOLD, (b) => {
  b.lathe('z', [[0, 2.26], [0.1, 2.26], [0.06, 2.34], [0.14, 2.42], [0, 2.46]], GOLD, { seg: 14, center: [0, 0.5, 0] });
}, 'Tirador del cajón', { sym: 0 });

const bed = part([0, 1.0, 0], Y, 'key2', 0.28, GR, (b) => {
  box3(b, [-3.3, 3.0], [1.0, BED], [-1.1, 1.1], GR, {
    r: 0.14,
    sockets: [
      { id: 'dogs', face: '+y', at: [NX0, BED, -0.3], pattern: 'mono', s: 0.1 },
      { id: 'plate', face: '+y', at: [-2.8, BED, -0.45], pattern: 'mono', s: 0.08 },
      { id: 'bobbin', face: '+y', at: [NX0, BED, 0.6], pattern: 'tri', s: 0.12 },
      { id: 'hook', face: '+y', at: [NX0, BED, 0.92], pattern: 'mono', s: 0.06 },
      { id: 'slide', face: '+y', at: [-1.6, BED, 0.68], pattern: 'mono', s: 0.08 },
      { id: 'frame', face: '+y', at: [2.1, BED, -0.1], pattern: 'key2', s: 0.25 },
    ],
  });
  b.prism('y', [[-3.0, 1.0], [2.7, 1.0], [2.7, 0.98], [-3.0, 0.98]].map(([x, z]) => [x, -z]), BED, BED + 0.005, GOLD, 0.0);
}, 'Cama');
const dogs = part([NX0, BED, -0.3], Y, 'mono', 0.1, MEC.steelD, (b) => {
  box3(b, [NX0 - 0.3, NX0 + 0.3], [BED, 1.52], [-0.42, -0.18], MEC.steelD, { r: 0.03, axis: 'y' });
  for (let i = 0; i < 5; i++) b.prism('z', [[NX0 - 0.26 + i * 0.12, 1.52], [NX0 - 0.18 + i * 0.12, 1.52], [NX0 - 0.2 + i * 0.12, 1.58]], -0.4, -0.2, MEC.steel, 0.005);
}, 'Dientes de arrastre', { sym: 180 });
const nplate = part([-2.8, BED, -0.45], Y, 'mono', 0.08, MEC.steel, (b) => {
  plateY(b, rect(-2.95, -1.65, -0.6, -0.02), [rect(-2.62, -1.98, -0.44, -0.16)], 1.48, 1.6, MEC.steel, 0.02);
  box3(b, [-2.88, -2.72], [BED, 1.48], [-0.53, -0.37], MEC.steel, { r: 0.02, bevel: 0.005, axis: 'y' });
}, 'Placa de aguja', { sym: 0 });
const bobbin = part([NX0, BED, 0.6], Y, 'tri', 0.12, GOLD, (b) => {
  b.lathe('y', [[0, BED], [0.2, BED], [0.2, BED + 0.03], [0.14, BED + 0.04], [0.14, BED + 0.1], [0.2, BED + 0.1], [0.2, BED + 0.12], [0, BED + 0.12]], GOLD, { seg: 24, center: [NX0, 0, 0.6] });
  b.tube('y', 0.14, 0.17, BED + 0.04, BED + 0.1, MEC.red, { center: [NX0, 0, 0.6], seg: 24 });
}, 'Bobina', { sym: 120 });
const hook = part([NX0, BED, 0.92], Y, 'mono', 0.06, MEC.steel, (b) => {
  b.tube('y', 0.25, 0.38, BED, BED + 0.12, MEC.steel, { center: [NX0, 0, 0.6], seg: 32 });
  b.prism('y', [[NX0 + 0.3, -0.3], [NX0 + 0.45, -0.42], [NX0 + 0.36, -0.28]], BED + 0.02, BED + 0.1, MEC.steelD, 0.01);
}, 'Garfio', { sym: 0 });
const slide = part([-1.6, BED, 0.68], Y, 'mono', 0.08, MEC.steel, (b) => {
  box3(b, [-1.72, -1.48], [BED, 1.6], [0.56, 0.8], MEC.steelD, { r: 0.03, axis: 'y' });
  box3(b, [-2.9, -1.4], [1.6, 1.66], [0.46, 0.96], MEC.steel, { r: 0.05, axis: 'y' });
}, 'Tapa corrediza', { sym: 0 });

// ----------------------------------------------------------------- estructura: columna y brazo
const frame = part([2.1, BED, -0.1], Y, 'key2', 0.25, GR, (b) => {
  box3(b, [1.6, 2.6], [BED, 4.42], [-0.65, 0.45], GR, {
    r: 0.14,
    sockets: [
      { id: 'shaft', face: '-x', at: [1.6, SH[0], SH[1]], pattern: 'quad', s: 0.12 },
      { id: 'wheel', face: '+x', at: [2.6, SH[0], SH[1]], pattern: 'hex', s: 0.15 },
    ],
  });
  box3(b, [-3.0, 1.6], [3.96, 4.42], [-0.65, 0.45], GR, {
    r: 0.12,
    sockets: [
      { id: 'spoolPin', face: '+y', at: [0.6, 4.42, -0.1], pattern: 'mono', s: 0.1 },
      { id: 'guide', face: '+y', at: [-0.8, 4.42, -0.1], pattern: 'mono', s: 0.06 },
      { id: 'winder', face: '+y', at: [1.25, 4.42, -0.25], pattern: 'mono', s: 0.07 },
      { id: 'badge', face: '+y', at: [-1.7, 4.42, 0.15], pattern: 'mono', s: 0.06 },
    ],
  });
  box3(b, [-2.0, 1.6], [3.3, 3.96], [-0.65, -0.45], GR, { r: 0.06, axis: 'z' });
  box3(b, [-2.0, 1.6], [3.3, 3.5], [-0.65, 0.45], GR, { r: 0.06, axis: 'y' });
  box3(b, [-1.4, -1.0], [3.5, 3.58], [-0.01, 0.45], GRD, { r: 0.02, sockets: [{ id: 'cover', face: '+z', at: [-1.2, 3.54, 0.45], pattern: 'mono', s: 0.04 }] });
  box3(b, [-3.0, -2.0], [2.5, 3.96], [-0.91, -0.45], GR, {
    r: 0.1,
    sockets: [
      { id: 'nbar', face: '+z', at: [NX0, 3.45, -0.45], pattern: 'mono', s: 0.08 },
      { id: 'pbar', face: '+z', at: [PX, 3.0, -0.45], pattern: 'mono', s: 0.08 },
      { id: 'face', face: '+z', at: [-2.92, 3.7, -0.45], pattern: 'mono', s: 0.05 },
    ],
  });
  box3(b, [1.7, 2.5], [1.8, 3.0], [0.45, 0.91], GRD, {
    r: 0.08,
    sockets: [
      { id: 'lever', face: '+z', at: [1.95, 2.2, 0.91], pattern: 'mono', s: 0.07 },
      { id: 'dial', face: '+z', at: [2.25, 2.68, 0.91], pattern: 'hex', s: 0.08 },
    ],
  });
  // filetes dorados
  b.prism('z', [[-1.9, 4.2], [1.5, 4.2], [1.5, 4.24], [-1.9, 4.24]], 0.45, 0.47, GOLD, 0.0);
}, 'Estructura');

const shaft = part([1.6, SH[0], SH[1]], NX, 'quad', 0.12, MEC.steel, (b) => {
  cyl(b, 'x', 0.1, -1.54, 1.6, MEC.steel, [0, SH[0], SH[1]], 14);
  discSlab(b, 'x', [0, SH[0], SH[1]], 0.22, -2.0, -1.54, MEC.steelD, [{ id: 'crank', at: [-2.0, SH[0], SH[1]], face: 'bottom', pattern: 'tri', s: 0.12 }]);
  for (const x of [-0.6, 0.6]) b.tube('x', 0.1, 0.14, x - 0.1, x + 0.1, MEC.yellowD, { center: [0, SH[0], SH[1]], seg: 16 });
}, 'Eje principal', { sym: 90 });
const crank = part([-2.0, SH[0], SH[1]], NX, 'tri', 0.12, MEC.steelD, (b) => {
  cyl(b, 'x', 0.2, -2.14, -2.0, MEC.steelD, [0, SH[0], SH[1]], 24);
  cyl(b, 'x', 0.05, -2.2, -2.14, MEC.steel, [0, SH[0] - 0.13, SH[1]], 10);
}, 'Excéntrica', { sym: 120 });
const nbar = part([NX0, 3.45, -0.45], Z, 'mono', 0.08, MEC.steel, (b) => {
  box3(b, [NX0 - 0.06, NX0 + 0.06], [3.35, 3.55], [-0.45, -0.05], MEC.steelD, { r: 0.02, axis: 'z' });
  cyl(b, 'y', 0.07, 2.64, 3.9, MEC.steel, [NX0, 0, 0], 12);
  box3(b, [NX0 - 0.09, NX0 + 0.09], [2.2, 2.66], [-0.09, 0.37], MEC.steel, { r: 0.03, sockets: [{ id: 'needle', face: '+z', at: [NX0, 2.43, 0.37], pattern: 'mono', s: 0.05 }] });
}, 'Barra de aguja', { sym: 0 });
const needle = part([NX0, 2.43, 0.37], Z, 'mono', 0.05, MEC.steel, (b) => {
  box3(b, [NX0 - 0.05, NX0 + 0.05], [2.3, 2.48], [0.37, 0.42], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  box3(b, [NX0 - 0.03, NX0 + 0.03], [2.12, 2.3], [0.37, 0.42], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  box3(b, [NX0 - 0.03, NX0 + 0.03], [2.12, 2.18], [-0.03, 0.37], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  b.lathe('y', [[0, 1.75], [0.025, 1.8], [0.025, 2.18], [0, 2.18]], MEC.steel, { seg: 8, center: [NX0, 0, 0] });
}, 'Aguja', { sym: 0 });
const pbar = part([PX, 3.0, -0.45], Z, 'mono', 0.08, MEC.steel, (b) => {
  box3(b, [PX - 0.06, PX + 0.06], [2.9, 3.1], [-0.45, -0.05], MEC.steelD, { r: 0.02, axis: 'z' });
  cyl(b, 'y', 0.06, 2.74, 3.9, MEC.steel, [PX, 0, 0], 12);
  box3(b, [PX - 0.09, PX + 0.09], [2.3, 2.76], [-0.09, 0.37], MEC.steel, { r: 0.03, sockets: [{ id: 'foot', face: '+z', at: [PX, 2.4, 0.37], pattern: 'mono', s: 0.05 }] });
}, 'Barra del prensatelas', { sym: 0 });
const foot = part([PX, 2.4, 0.37], Z, 'mono', 0.05, MEC.steel, (b) => {
  box3(b, [PX - 0.05, PX + 0.05], [2.3, 2.48], [0.37, 0.42], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  box3(b, [PX - 0.05, PX + 0.05], [2.2, 2.4], [0.37, 0.42], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  box3(b, [PX - 0.05, PX + 0.05], [2.2, 2.28], [-0.05, 0.37], MEC.steelD, { r: 0.01, bevel: 0.005, axis: 'z' });
  b.pipe([[PX, 2.24, 0], [PX, 1.85, 0], [PX + 0.08, 1.74, 0]], 0.05, MEC.steel, { seg: 10, radial: 8 });
  for (const s of [-1, 1]) b.prism('y', [[PX - 0.25, s * 0.08], [-2.1, s * 0.08], [-2.0, s * 0.18], [-2.1, s * 0.28], [PX - 0.25, s * 0.28]].map(([x, z]) => [x, -z]), 1.63, 1.7, MEC.steel, 0.02);
  box3(b, [PX - 0.25, PX + 0.2], [1.63, 1.74], [-0.28, 0.28], MEC.steel, { r: 0.03, axis: 'y' });
}, 'Prensatelas', { sym: 0 });
const face = part([-2.92, 3.7, -0.45], Z, 'mono', 0.05, GR, (b) => {
  box3(b, [-3.0, -2.86], [2.5, 3.94], [-0.43, 0.4], GR, { r: 0.04, axis: 'z' });
  box3(b, [-3.0, -1.95], [2.5, 3.94], [0.4, 0.86], GR, {
    r: 0.1,
    sockets: [
      { id: 'tension', face: '+z', at: [-2.75, 3.6, 0.86], pattern: 'mono', s: 0.07 },
      { id: 'takeup', face: '+z', at: [-2.2, 3.55, 0.86], pattern: 'mono', s: 0.06 },
      { id: 'lamp', face: '+z', at: [-2.45, 2.75, 0.86], pattern: 'mono', s: 0.06 },
    ],
  });
  b.prism('z', [[-2.9, 3.0], [-2.05, 3.0], [-2.05, 3.05], [-2.9, 3.05]], 0.86, 0.88, GOLD, 0.0);
}, 'Tapa frontal');
const tension = part([-2.75, 3.6, 0.86], Z, 'mono', 0.07, MEC.steel, (b) => {
  for (let i = 0; i < 2; i++) b.lathe('z', [[0, 0.86 + i * 0.1], [0.15, 0.86 + i * 0.1], [0.15, 0.9 + i * 0.1], [0, 0.92 + i * 0.1]], MEC.steel, { seg: 16, center: [-2.75, 3.6, 0] });
  b.lathe('z', [[0, 1.06], [0.09, 1.06], [0.11, 1.2], [0, 1.22]], MEC.red, { seg: 14, center: [-2.75, 3.6, 0] });
}, 'Tensor de hilo', { sym: 0 });
const takeup = part([-2.2, 3.55, 0.86], Z, 'mono', 0.06, MEC.steel, (b) => {
  b.prism('z', [[-2.24, 3.5], [-2.16, 3.5], [-2.12, 4.25], [-2.28, 4.25]], 0.86, 0.94, MEC.steel, 0.02);
  cyl(b, 'z', 0.06, 0.86, 0.98, MEC.steelD, [-2.2, 4.18, 0], 8);
}, 'Tirahilo', { sym: 0 });
const lamp = part([-2.45, 2.75, 0.86], Z, 'mono', 0.06, MEC.white, (b) => {
  b.lathe('z', [[0, 0.86], [0.18, 0.86], [0.2, 0.98], [0, 1.0]], 0xfff2b8, { seg: 18, center: [-2.45, 2.75, 0] });
}, 'Lámpara', { sym: 0 });
const cover = part([-1.2, 3.54, 0.45], Z, 'mono', 0.04, GR, (b) => {
  box3(b, [-1.93, 1.58], [3.3, 3.94], [0.47, 0.6], GR, { r: 0.06, axis: 'z' });
  b.prism('z', [[-1.6, 3.55], [1.2, 3.55], [1.2, 3.7], [-1.6, 3.7]], 0.6, 0.62, GOLD, 0.01);
}, 'Carcasa del brazo', { sym: 0 });

const wheel = part([2.6, SH[0], SH[1]], X, 'hex', 0.15, GOLD, (b) => {
  discSlab(b, 'x', [0, SH[0], SH[1]], 0.32, 2.6, 3.06, GOLD, [{ id: 'knob', at: [3.06, SH[0], SH[1]], pattern: 'mono', s: 0.1 }]);
  b.tube('x', 0.92, 1.12, 2.64, 2.96, GOLD, { center: [0, SH[0], SH[1]], seg: 48 });
  spokes(b, 'x', [2.8, SH[0], SH[1]], 0.3, 0.94, 5, 0.07, GOLD);
  box3(b, [2.64, 3.1], [SH[0] + 0.92, SH[0] + 1.18], [SH[1] - 0.14, SH[1] + 0.14], GOLD, { r: 0.04, sockets: [{ id: 'handle', face: '+x', at: [3.1, SH[0] + 1.05, SH[1]], pattern: 'mono', s: 0.07 }] });
}, 'Volante', { sym: 0 });
const knob = part([3.06, SH[0], SH[1]], X, 'mono', 0.1, MEC.steel, (b) => {
  b.lathe('x', [[0, 3.06], [0.26, 3.06], [0.28, 3.14], [0.22, 3.3], [0, 3.32]], MEC.steel, { seg: 20, center: [0, SH[0], SH[1]] });
}, 'Perilla del volante', { sym: 0 });
const handle = part([3.1, SH[0] + 1.05, SH[1]], X, 'mono', 0.07, MEC.woodD, (b) => {
  b.lathe('x', [[0, 3.1], [0.08, 3.1], [0.1, 3.3], [0.12, 3.5], [0.08, 3.6], [0, 3.62]], MEC.woodD, { seg: 14, center: [0, SH[0] + 1.05, SH[1]] });
}, 'Manija del volante', { sym: 0 });
const lever = part([1.95, 2.2, 0.91], Z, 'mono', 0.07, MEC.steel, (b) => {
  cyl(b, 'z', 0.1, 0.91, 1.0, MEC.steelD, [1.95, 2.2, 0], 12);
  b.prism('z', [[1.9, 2.2], [2.0, 2.2], [2.42, 2.05], [2.4, 1.95]], 0.98, 1.04, MEC.steel, 0.02);
}, 'Palanca de puntada', { sym: 0 });
const dial = part([2.25, 2.68, 0.91], Z, 'hex', 0.08, MEC.cream, (b) => {
  b.lathe('z', [[0, 0.91], [0.2, 0.91], [0.2, 1.02], [0, 1.04]], MEC.cream, { seg: 20, center: [2.25, 2.68, 0] });
  b.box([2.25, 2.8, 1.04], [0.03, 0.1, 0.02], MEC.red, 0.005);
}, 'Selector de puntada', { sym: 60 });
const spoolPin = part([0.6, 4.42, -0.1], Y, 'mono', 0.1, MEC.steel, (b) => {
  discSlab(b, 'y', [0.6, 0, -0.1], 0.18, 4.42, 4.88, MEC.steel, [{ id: 'spool', at: [0.6, 4.88, -0.1], pattern: 'mono', s: 0.08 }]);
}, 'Portacarretes', { sym: 0 });
const spool = part([0.6, 4.88, -0.1], Y, 'mono', 0.08, MEC.red, (b) => {
  b.lathe('y', [[0, 4.9], [0.32, 4.9], [0.32, 4.96], [0.26, 4.98], [0.26, 5.46], [0.32, 5.48], [0.32, 5.54], [0, 5.54]], MEC.red, { seg: 24, center: [0.6, 0, -0.1] });
  cyl(b, 'y', 0.04, 5.54, 5.8, MEC.steel, [0.6, 0, -0.1], 8);
}, 'Carrete', { sym: 0 });
const guide = part([-0.8, 4.42, -0.1], Y, 'mono', 0.06, MEC.steel, (b) => {
  b.pipe([[-0.8, 4.42, -0.1], [-0.8, 4.7, -0.1], [-0.95, 4.8, -0.1], [-1.05, 4.7, -0.1]], 0.03, MEC.steel, { seg: 12, radial: 6 });
}, 'Guía del hilo', { sym: 0 });
const winder = part([1.25, 4.42, -0.25], Y, 'mono', 0.07, MEC.steel, (b) => {
  b.lathe('y', [[0, 4.42], [0.18, 4.42], [0.18, 4.52], [0.06, 4.54], [0.06, 4.8], [0, 4.8]], MEC.steel, { seg: 16, center: [1.25, 0, -0.25] });
  b.lathe('y', [[0, 4.6], [0.12, 4.6], [0.12, 4.72], [0, 4.72]], GOLD, { seg: 16, center: [1.25, 0, -0.25] });
}, 'Bobinador', { sym: 0 });
const badge = part([-1.7, 4.42, 0.15], Y, 'mono', 0.06, GOLD, (b) => {
  b.prism('y', [[-2.2, -0.05], [-1.2, -0.05], [-1.2, -0.3], [-2.2, -0.3]], 4.42, 4.46, GOLD, 0.01);
}, 'Insignia', { sym: 0 });

// ----------------------------------------------------------------- cinemática: cose
const WHEEL = ['wheel', 'knob', 'handle'], SHAFT = ['shaft', 'crank'];
const STROKE = 0.26;
function cloth(g) {
  const c = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.02, 1.5), mat(0xd93a4a));
  g.add(c);
  for (let i = 0; i < 30; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 0.03), mat(0x1c1d24));
    s.userData.x = -1.7 + i * 0.12;
    g.add(s);
  }
}
const finale = deviceFinale({
  demo: 7,
  look: [-0.6, 2.6, 0.4],
  spin: 26,
  orbit: 5,
  show(L, tl, { u, done }) {
    const g = stageProp(L, 'cloth', cloth);
    if (done) { g.visible = false; spin(L, 'A', WHEEL, [0, SH[0], SH[1]], X, 0); spin(L, 'A', SHAFT, [0, SH[0], SH[1]], X, 0); poseParts(L, 'A', ['nbar'], new THREE.Matrix4()); poseParts(L, 'A', ['spool'], new THREE.Matrix4()); return; }
    g.visible = u > -0.6;
    const w = u < 0 ? 0 : Math.min(14, 2 + u * 5);
    tl.ang = (tl.ang || 0) + w;
    const a = tl.ang;
    spin(L, 'A', WHEEL, [0, SH[0], SH[1]], X, -a);
    spin(L, 'A', SHAFT, [0, SH[0], SH[1]], X, -a);
    const dy = -STROKE * (1 - Math.cos((a * Math.PI) / 180)) / 2;
    poseParts(L, 'A', ['nbar'], T(0, dy, 0));
    spin(L, 'A', ['spool'], [0.6, 0, -0.1], Y, a * 0.3);
    // la tela avanza hacia -x mientras la aguja está arriba (arrastre)
    const stitches = a / 360;
    const fx = 0.9 - stitches * 0.12;
    const [c, ...st] = g.children;
    c.position.set(fx, 1.615, 0);
    for (const m of st) {
      const x = fx + m.userData.x;
      m.position.set(x, 1.627, 0);
      m.visible = x < NX0 - 0.04;
    }
    const au = L.game.audio;
    if (au?.ok && Math.floor(a / 360) !== Math.floor((a - w) / 360)) au._noise(au.ctx.currentTime + 0.005, 0.04, 'bandpass', 1800, 3, 0.06 * (au.volume ?? 1), 0.035);
  },
});

const S = (id, name, make, host, socket) => ({ id, name, make, host: { part: host, socket } });
export const MAQUINA_COSER = {
  id: 'mec-maquina-coser',
  workshop: 'mecanica',
  order: 8,
  name: 'Máquina de coser',
  subtitle: 'Volante, eje y excéntrica mueven la aguja; prensatelas, bobina y garfio, tensor y tirahilo.',
  doneTitle: '¡MÁQUINA DE COSER TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Máquina de coser', root: base, zoom: 1.6,
      steps: [
        S('drawer', 'Cajón', drawer, 'root', 'drawer'),
        S('dknob', 'Tirador del cajón', drawerKnob, 'drawer', 'knob'),
        S('bed', 'Cama', bed, 'root', 'bed'),
        S('dogs', 'Dientes de arrastre', dogs, 'bed', 'dogs'),
        S('plate', 'Placa de aguja', nplate, 'bed', 'plate'),
        S('bobbin', 'Bobina', bobbin, 'bed', 'bobbin'),
        S('hook', 'Garfio', hook, 'bed', 'hook'),
        S('frame', 'Estructura', frame, 'bed', 'frame'),
        S('shaft', 'Eje principal', shaft, 'frame', 'shaft'),
        S('crank', 'Excéntrica', crank, 'shaft', 'crank'),
        S('nbar', 'Barra de aguja', nbar, 'frame', 'nbar'),
        S('pbar', 'Barra del prensatelas', pbar, 'frame', 'pbar'),
        S('foot', 'Prensatelas', foot, 'pbar', 'foot'),
        S('needle', 'Aguja', needle, 'nbar', 'needle'),
        S('slide', 'Tapa corrediza', slide, 'bed', 'slide'),
        S('face', 'Tapa frontal', face, 'frame', 'face'),
        S('tension', 'Tensor de hilo', tension, 'face', 'tension'),
        S('takeup', 'Tirahilo', takeup, 'face', 'takeup'),
        S('lamp', 'Lámpara', lamp, 'face', 'lamp'),
        { ...S('cover', 'Carcasa del brazo', cover, 'frame', 'cover'), toolZoom: 1.3 }, // boca chica, pieza larga: que entren sus dos tornillos
        S('wheel', 'Volante', wheel, 'frame', 'wheel'),
        S('knob', 'Perilla del volante', knob, 'wheel', 'knob'),
        S('handle', 'Manija del volante', handle, 'wheel', 'handle'),
        S('lever', 'Palanca de puntada', lever, 'frame', 'lever'),
        S('dial', 'Selector de puntada', dial, 'frame', 'dial'),
        S('spoolPin', 'Portacarretes', spoolPin, 'frame', 'spoolPin'),
        S('spool', 'Carrete', spool, 'spoolPin', 'spool'),
        S('guide', 'Guía del hilo', guide, 'frame', 'guide'),
        S('winder', 'Bobinador', winder, 'frame', 'winder'),
        { ...S('badge', 'Insignia', badge, 'frame', 'badge'), toolZoom: 0.9 }, // la remachadora entra en cuadro
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'face' }, { asm: 'A', part: 'cover' }],
  // la cama a la caja (esquinas libres), la placa de aguja, la tapa frontal y la carcasa del brazo van
  // atornilladas; la insignia, remachada
  screwAt: {
    bed: toLocal([0, 1.0, 0], Y).xy([[-3.08, BED, -0.86, 0.09], [2.8, BED, -0.86, 0.09], [2.8, BED, 0.86, 0.09], [-3.08, BED, 0.86, 0.09]]),
    plate: toLocal([-2.8, BED, -0.45], Y).xy([[-2.8, 1.6, -0.3, 0.06], [-1.8, 1.6, -0.3, 0.06]]),
    face: toLocal([-2.92, 3.7, -0.45], Z).xy([[-2.86, 2.62, 0.86, 0.06], [-2.08, 2.62, 0.86, 0.06]]),
    cover: toLocal([-1.2, 3.54, 0.45], Z).xy([[-1.8, 3.82, 0.6, 0.06], [1.45, 3.82, 0.6, 0.06]]),
  },
  rivetAt: { badge: toLocal([-1.7, 4.42, 0.15], Y).xy([[-2.1, 4.46, 0.175], [-1.3, 4.46, 0.175]]) },
  rivetR: { badge: 0.06 },
  finale,
  exploreMotor: 0,
  shots: { center: [-0.2, 2.6, 0] },
  thumb: { yaw: 22, pitch: 10 },
};
void NZ;
