// ELECTRODOMÉSTICOS 1 — TOSTADORA
//
// Una tostadora roja de dos ranuras. Sobre la base va la estructura interior (bandeja y tapas de
// los extremos), tres resistencias (una a cada lado de cada ranura) y el mecanismo de elevación:
// las dos parrillas unidas por una barra lateral y la palanca, que asoma por la ranura del frente.
// La carcasa baja de arriba con su ranura del frente abierta abajo (por ahí entra el brazo de la
// palanca); después el selector de tostado y la bandeja de migas.
// Lo nuevo del taller: un MECANISMO REAL. El elevador está armado en su posición de abajo y sube por
// sus guías alejándose de su zócalo (nunca se mete más hondo); lo prueba level-collide en sus poses.
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente (palanca y selector) mira a +z.
//   base y 0..0.5 · estructura y 0.5..1.0 (bandeja) + tapas x ±1.75..2.05 hasta y 3.2
//   resistencias en z -1, 0, 1 (y 1.6..3.0) · ranuras centradas en z ±0.5 · carcasa x ±2.6, z ±1.9,
//   paredes 0.5, techo y 3.2..3.7 · el elevador sube LIFT

import * as THREE from 'three';
import { ELEC, elecRoot, part, cablePart, box3, cyl, plateY, rect, roundRect, X, Y, Z, NZ, deviceFinale, lights, move, notes, smooth } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const RED = 0xe8483c, REDD = 0xc23a30, CHROME = 0xe9eef8, MICA = 0xd9c7a0, WIRE = 0xb9c2d4;
const LIFT = 1.15;
const PANELS = [-1.0, 0, 1.0];
const SLOTS = [-0.5, 0.5];
const BAR = { x0: -1.73, x1: -1.5, y0: 1.1, y1: 1.5 };
const ARM = { x: -1.62, hw: 0.08 };
const KNOB = [1.4, 1.5];
const CORD = [-1.6, 0.25]; // salida del cable, atrás a la izquierda (x, y)

// ----------------------------------------------------------------- base (raíz)
function base() {
  return elecRoot((b) => {
    box3(b, [-0.3, 0.3], [0, 0.5], [-1.9, 0.5], ELEC.dark, { r: 0.04, sockets: [{ id: 'frame', face: '+y', at: [0, 0.5, -0.2], pattern: 'key2', s: 0.3 }] });
    box3(b, [-2.6, -0.3], [0, 0.5], [-1.9, 1.0], ELEC.dark, { r: 0.3, sockets: [{ id: 'cord', face: '-z', at: [CORD[0], CORD[1], -1.9], pattern: 'mono', s: 0.18 }] });
    box3(b, [0.3, 2.6], [0, 0.5], [-1.9, 1.0], ELEC.dark, { r: 0.3, sockets: [{ id: 'case', face: '+y', at: [2.35, 0.5, -0.5], pattern: 'mono', s: 0.25 }] });
    box3(b, [-0.3, 0.3], [0, 0.5], [0.5, 1.0], ELEC.dark, { r: 0.04, sockets: [{ id: 'tray', face: '+z', at: [0, 0.25, 1.0], pattern: 'duo', s: 0.2 }] });
    // patitas
    for (const x of [-2.2, 2.2]) for (const z of [-1.5, 0.6]) cyl(b, 'y', 0.22, -0.12, 0.02, ELEC.black, [x, 0, z], 16);
  }, { name: 'Base', sym: 0 });
}

// ----------------------------------------------------------------- estructura interior
const frame = part([0, 0.5, -0.2], Y, 'key2', 0.3, ELEC.steel, (b) => {
  box3(b, [-2.05, 2.05], [0.52, 1.0], [-1.25, 1.25], ELEC.steel, {
    r: 0.08,
    sockets: [
      ...PANELS.map((z, i) => ({ id: `r${i}`, face: '+y', at: [0, 1.0, z], pattern: 'mono', s: 0.2 })),
      { id: 'lift', face: '+y', at: [-1.62, 1.0, 0], pattern: 'tri', s: 0.15 },
    ],
  });
  for (const sx of [-1, 1]) box3(b, sx < 0 ? [-2.05, -1.75] : [1.75, 2.05], [0.98, 3.2], [-1.25, 1.25], ELEC.steel, { r: 0.06, axis: 'x' });
}, 'Estructura interior');

// ----------------------------------------------------------------- resistencias
const heater = (i) => part([0, 1.0, PANELS[i]], Y, 'mono', 0.2, MICA, (b) => {
  const z = PANELS[i];
  box3(b, [-0.2, 0.2], [1.0, 1.62], [z - 0.2, z + 0.2], ELEC.steel, { r: 0.05, axis: 'y' });
  box3(b, [-1.45, 1.45], [1.6, 3.0], [z - 0.05, z + 0.05], MICA, { r: 0.04, bevel: 0.02, axis: 'z' });
  // alambre en zigzag, a los dos lados de la mica (solo hacia las ranuras que tiene al lado)
  for (const side of [-1, 1]) {
    if ((i === 0 && side < 0) || (i === 2 && side > 0)) continue;
    const pts = [];
    for (let k = 0; k <= 12; k++) pts.push([-1.3 + (2.6 * k) / 12, k % 2 ? 2.85 : 1.75, z + side * 0.085]);
    b.pipe(pts, 0.03, WIRE, { seg: 96, radial: 6 });
  }
}, 'Resistencia');

// ----------------------------------------------------------------- mecanismo de elevación (abajo)
const lifter = part([-1.62, 1.0, 0], Y, 'tri', 0.15, CHROME, (b) => {
  box3(b, [BAR.x0, BAR.x1], [1.0, BAR.y0 + 0.01], [-0.13, 0.13], CHROME, { r: 0.03, bevel: 0.01, axis: 'y' });
  box3(b, [BAR.x0, BAR.x1], [BAR.y0, BAR.y1], [-0.85, 1.42], CHROME, { r: 0.06, axis: 'z' });
  for (const zc of SLOTS) {
    // parrilla: piso y dos alambres verticales de cada lado
    box3(b, [BAR.x1 - 0.02, 1.35], [BAR.y0, 1.24], [zc - 0.25, zc + 0.25], WIRE, { r: 0.04, bevel: 0.02, axis: 'y' });
    for (const dz of [-0.25, 0.25]) for (const x of [-0.8, 0.8]) cyl(b, 'y', 0.03, 1.2, 2.1, WIRE, [x, 0, zc + dz], 8);
  }
  // brazo y mango de la palanca
  box3(b, [ARM.x - ARM.hw, ARM.x + ARM.hw], [1.22, 1.42], [1.38, 2.0], CHROME, { r: 0.04, axis: 'z' });
  box3(b, [-1.95, -1.3], [1.12, 1.52], [1.95, 2.42], ELEC.black, { r: 0.14, axis: 'z' });
}, 'Mecanismo de elevación');

// ----------------------------------------------------------------- carcasa
const casing = part([2.35, 0.5, -0.5], Y, 'mono', 0.25, RED, (b) => {
  box3(b, [2.1, 2.6], [0.5, 3.22], [-1.9, 1.9], RED, { r: 0.12, axis: 'x' });
  box3(b, [-2.6, -2.1], [0.5, 3.22], [-1.9, 1.9], RED, { r: 0.12, axis: 'x' });
  box3(b, [-2.12, 2.12], [0.5, 3.22], [-1.9, -1.4], RED, { r: 0.08, axis: 'z' });
  box3(b, [-2.12, -1.76], [0.5, 3.22], [1.4, 1.9], RED, { r: 0.06, axis: 'z' });
  box3(b, [-1.48, 2.12], [0.5, 3.22], [1.4, 1.9], RED, { r: 0.06, sockets: [{ id: 'knob', face: '+z', at: [KNOB[0], KNOB[1], 1.9], pattern: 'hex', s: 0.3 }] });
  plateY(b, roundRect(5.2, 3.8, 0.7), SLOTS.map((z) => rect(-1.55, 1.55, z - 0.42, z + 0.42)), 3.2, 3.7, RED, 0.1);
  // molduras cromadas y escala del selector
  for (const z of SLOTS) box3(b, [-1.62, 1.62], [3.7, 3.74], [z - 0.47, z + 0.47], CHROME, { r: 0.06, bevel: 0.02, axis: 'y' });
  box3(b, [-2.55, 2.55], [0.55, 0.7], [1.9, 1.95], CHROME, { r: 0.03, bevel: 0.01, axis: 'z' });
  for (let k = 0; k < 6; k++) { const t = (-120 + k * 48) * Math.PI / 180; box3(b, [KNOB[0] + Math.sin(t) * 0.62 - 0.03, KNOB[0] + Math.sin(t) * 0.62 + 0.03], [KNOB[1] + Math.cos(t) * 0.62 - 0.03, KNOB[1] + Math.cos(t) * 0.62 + 0.03], [1.9, 1.93], ELEC.white, { r: 0.01, bevel: 0.005, axis: 'z' }); }
}, 'Carcasa');

const knob = part([KNOB[0], KNOB[1], 1.9], Z, 'hex', 0.3, CHROME, (b) => {
  b.lathe('z', [[0, 1.9], [0.42, 1.9], [0.45, 1.98], [0.42, 2.3], [0.32, 2.4], [0, 2.42]], CHROME, { seg: 32, center: [KNOB[0], KNOB[1], 0] });
  box3(b, [KNOB[0] - 0.05, KNOB[0] + 0.05], [KNOB[1] + 0.08, KNOB[1] + 0.38], [2.34, 2.44], RED, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Selector de tostado', { sym: 0 });

const tray = part([0, 0.25, 1.0], Z, 'duo', 0.2, ELEC.darkL, (b) => {
  box3(b, [-2.4, 2.4], [0.04, 0.45], [1.0, 1.9], ELEC.darkL, { r: 0.08, axis: 'z' });
  box3(b, [-0.6, 0.6], [0.12, 0.36], [1.9, 2.1], CHROME, { r: 0.08, axis: 'z' });
}, 'Bandeja de migas', { sym: 0 });

// ----------------------------------------------------------------- cable de alimentación
// sale por el pasacable de atrás, baja al piso y corre hasta la zapatilla (el piso: la suela de las patitas, y -0.12)
const FLOOR = -0.12, CR = 0.06;
const cord = cablePart([CORD[0], CORD[1], -1.9], NZ, 'mono', 0.18, ELEC.black, [
  [CORD[0], CORD[1], -2.12], [CORD[0], CORD[1] - 0.05, -2.45], [CORD[0] + 0.05, FLOOR + CR, -2.95],
  [CORD[0] + 0.6, FLOOR + CR, -3.55], [0.4, FLOOR + CR, -3.95], [1.6, FLOOR + CR, -4.05], [2.2, FLOOR + 0.15, -4.05],
], (b) => {
  b.lathe('z', [[0, -2.16], [0.1, -2.16], [0.15, -2.05], [0.2, -1.98], [0.2, -1.9], [0, -1.9]], ELEC.black, { seg: 20, center: [CORD[0], CORD[1], 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: ELEC.black, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismo (Explorar): sube y baja
const raise = (L, k) => move(L, 'A', 'lifter', [0, 0, 0], Y, 0, LIFT * k);
function animate(L, deg) { raise(L, swing(deg)); }

// ----------------------------------------------------------------- cinemática: tuesta y salta
const BREAD = 0xf3c98b, TOAST = 0xa8642c;
function breadProp(L) {
  let g = L.props?.bread;
  if (!g) {
    g = new THREE.Group();
    for (const zc of SLOTS) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 0.36, 2, 2, 1), new THREE.MeshStandardMaterial({ color: BREAD, roughness: 0.85 }));
      m.userData.z = zc;
      m.matrixAutoUpdate = false;
      m.castShadow = true;
      g.add(m);
    }
    L.prop('bread', g);
  }
  return g;
}
const GLOW = [];
for (const z of PANELS) for (const x of [-0.9, 0, 0.9]) for (const y of [1.95, 2.65]) GLOW.push({ at: [x, y, z], color: 0xff6a1f, size: 1.3 });
// resplandor que asoma por las ranuras (se ve desde afuera)
for (const z of SLOTS) for (const x of [-1.0, 0, 1.0]) GLOW.push({ at: [x, 3.85, z], color: 0xff7a2a, size: 1.6 });
const finale = deviceFinale({
  demo: 6.2,
  look: [0, 1.6, 0],
  spin: 18,
  orbit: 5,
  show(L, tl, { u, done }) {
    const glow = lights(L, 'ts-glow', GLOW);
    const bread = breadProp(L);
    if (done) { raise(L, 0); move(L, 'A', 'knob', [KNOB[0], KNOB[1], 0], Z, 0, 0); glow(0); bread.visible = false; return; }
    // u < 0.4: arriba con el pan · baja la palanca · tuesta · DING · saltan
    const pop = 4.3;
    let lift;
    if (u < 0.25) lift = 1;
    else if (u < 0.55) lift = 1 - smooth((u - 0.25) / 0.3);
    else if (u < pop) lift = 0;
    else lift = Math.min(1, ((u - pop) / 0.12) ** 0.6);
    raise(L, lift);
    // el selector vuelve de a poco (temporizador) y la resistencia se prende
    const heat = u > 0.6 && u < pop ? Math.min(1, (u - 0.6) / 0.8) : 0;
    move(L, 'A', 'knob', [KNOB[0], KNOB[1], 0], Z, u > 0.55 && u < pop ? -110 * (1 - (u - 0.55) / (pop - 0.55)) : 0, 0);
    glow((i) => heat * (0.55 + 0.25 * Math.sin(u * 7 + i)));
    if (u < 0) { tl.clk = tl.ding = false; }
    if (u >= 0.5 && !tl.clk) { tl.clk = true; L.game.audio.detent?.(); notes(L, [[0.02, 900, 0.04, 0.06]]); }
    if (u >= pop && !tl.ding) { tl.ding = true; notes(L, [[0, 1568, 0.12, 0.8], [0, 3136, 0.03, 0.4]]); L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.25); }
    // pan: sigue a las parrillas; se dora; al saltar sube más y cae de vuelta
    const toast = Math.min(1, Math.max(0, (u - 0.8) / (pop - 0.8)));
    const jump = u > pop ? Math.max(0, 2.3 * (u - pop) * 3.2 - 0.5 * 9.8 * ((u - pop) ** 2) * 1.6) : 0;
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    bread.visible = true;
    bread.children.forEach((m, i) => {
      m.material.color.setHex(BREAD).lerp(new THREE.Color(TOAST), toast);
      const y = 1.24 + 0.85 + LIFT * lift + jump * (i ? 1 : 0.9);
      const tilt = jump > 0 ? Math.sin((u - pop) * 3) * 0.08 * (i ? 1 : -1) : 0;
      m.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, y, m.userData.z)).multiply(new THREE.Matrix4().makeRotationX(tilt));
      m.matrixWorldNeedsUpdate = true;
    });
  },
});

export const TOSTADORA = {
  id: 'apl-tostadora',
  workshop: 'electrodomesticos',
  order: 1,
  name: 'Tostadora',
  subtitle: 'Resistencias, un elevador que sube por sus guías y la palanca que asoma por la carcasa.',
  doneTitle: '¡TOSTADORA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Tostadora', root: base, zoom: 1.5,
      steps: [
        { id: 'frame', name: 'Estructura interior', make: frame, host: { part: 'root', socket: 'frame' } },
        ...PANELS.map((_, i) => ({ id: `r${i}`, name: 'Resistencia', make: heater(i), host: { part: 'frame', socket: `r${i}` } })),
        { id: 'lifter', name: 'Mecanismo de elevación', make: lifter, host: { part: 'frame', socket: 'lift' } },
        { id: 'casing', name: 'Carcasa', make: casing, host: { part: 'root', socket: 'case' } },
        { id: 'knob', name: 'Selector de tostado', make: knob, host: { part: 'casing', socket: 'knob' } },
        { id: 'tray', name: 'Bandeja de migas', make: tray, host: { part: 'root', socket: 'tray' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'casing' }],
  // la estructura de chapa se remacha a la base: en las cuatro esquinas libres (entre las resistencias y las paredes)
  rivetAt: { frame: [[-1.0, 0.93], [1.0, 0.93], [1.0, -1.05], [-1.0, -1.05]] },
  toolOpts: { lifter: { oil: { at: [0, -1.55, 0.42] } }, cord: { cable: { yaw: [150, 215], el: 40 } } },
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 1.8, 0] },
  thumb: { yaw: 28, pitch: 20 },
};
