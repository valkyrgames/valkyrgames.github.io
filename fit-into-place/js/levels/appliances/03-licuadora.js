// ELECTRODOMÉSTICOS 3 — LICUADORA
//
// Base roja con el motor adentro, panel de control con perilla y botón de pulso, el acople que asoma
// por arriba, el aro donde se apoya el vaso, las cuchillas, el vaso de vidrio con su asa, la tapa
// (que se traba en el asa) y el tapón del centro.
// Mecanismo real: la tapa se levanta derecha, alejándose de su zócalo (probada en siete alturas).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el panel mira a +z, el asa a -x.
//   base y 0..0.5 · carcasa del motor hasta y 2.9 (paredes 0.5) · aro y 2.9..3.4 · vaso y 3.4..7.0

import * as THREE from 'three';
import { ELEC, elecRoot, part, beadPart, cablePart, box3, cyl, plateY, disc, roundRect, X, Y, Z, NX, NZ, deviceFinale, lights, move, notes, smooth, poseParts, rotAbout } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const RED = 0xe8483c, REDD = 0xc23a30, CHROME = 0xe9eef8, BLACK = 0x2b2f3d;
const TOP = 2.9, COLLAR = 3.4, JAR = { y1: 7.0, rb: 1.55, rt: 1.75 };
const LIDY = [7.02, 7.52];

function base() {
  return elecRoot((b) => {
    box3(b, [-1.9, 1.9], [0, 0.5], [-1.9, 1.9], REDD, {
      r: 0.35,
      sockets: [
        { id: 'motor', face: '+y', at: [0, 0.5, 0], pattern: 'quad', s: 0.45 },
        { id: 'case', face: '+y', at: [0, 0.5, -1.55], pattern: 'mono', s: 0.25 },
      ],
    });
    b.boss('cord', [1.0, 0.25, -1.9], NZ, X, 'mono', 0.18, REDD, { embed: 0.3, lift: 0.12 }); // salida del cable (ref X: la del cable)
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) cyl(b, 'y', 0.25, -0.12, 0.02, BLACK, [x, 0, z], 16);
  }, { name: 'Base', sym: 0 });
}

const motor = part([0, 0.5, 0], Y, 'quad', 0.45, ELEC.steel, (b) => {
  b.slab('y', disc(1.25, 0, 0, 40), 0.5, 0.62, ELEC.steel, { bevel: 0.03 }); // brida: se atornilla a la base
  cyl(b, 'y', 0.9, 0.6, 1.7, ELEC.copper, [0, 0, 0], 32);
  b.slab('y', disc(0.62, 0, 0, 28), 1.7, 2.2, ELEC.steel, { bevel: 0.04, sockets: [{ id: 'cup', at: [0, 2.2, 0], face: 'top', ref: X, pattern: 'hex', s: 0.35 }] });
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; box3(b, [Math.cos(t) * 0.92 - 0.06, Math.cos(t) * 0.92 + 0.06], [0.6, 1.6], [Math.sin(t) * 0.92 - 0.06, Math.sin(t) * 0.92 + 0.06], ELEC.steel, { r: 0.02, bevel: 0.01, axis: 'y' }); }
}, 'Motor', { sym: 90 });

const housing = part([0, 0.5, -1.55], Y, 'mono', 0.25, RED, (b) => {
  box3(b, [1.5, 1.8], [0.5, TOP], [-1.8, 1.8], RED, { r: 0.12, axis: 'x' });
  box3(b, [-1.8, -1.5], [0.5, TOP], [-1.8, 1.8], RED, { r: 0.12, axis: 'x' });
  box3(b, [-1.52, 1.52], [0.5, TOP], [-1.8, -1.3], RED, { r: 0.1, axis: 'z' });
  box3(b, [-1.52, 1.52], [0.5, TOP], [1.3, 1.8], RED, { r: 0.1, sockets: [{ id: 'panel', face: '+z', at: [0, 1.4, 1.8], pattern: 'key2', s: 0.3 }] });
  plateY(b, roundRect(3.6, 3.6, 0.5), [disc(0.5, 0, 0, 28)], TOP - 0.5, TOP, RED, 0.06, [{ id: 'collar', at: [1.25, TOP, 0], pattern: 'mono', s: 0.22 }]);
}, 'Carcasa del motor');

const panel = part([0, 1.4, 1.8], Z, 'key2', 0.3, BLACK, (b) => {
  box3(b, [-1.3, 1.3], [0.75, 2.05], [1.8, 2.3], BLACK, {
    r: 0.2,
    sockets: [
      { id: 'knob', face: '+z', at: [-0.5, 1.4, 2.3], pattern: 'hex', s: 0.3 },
      { id: 'pulse', face: '+z', at: [0.75, 1.4, 2.3], pattern: 'duo', s: 0.22 },
    ],
  });
}, 'Panel de control');

const knob = part([-0.5, 1.4, 2.3], Z, 'hex', 0.3, CHROME, (b) => {
  b.lathe('z', [[0, 2.3], [0.42, 2.3], [0.45, 2.38], [0.42, 2.66], [0.3, 2.74], [0, 2.75]], CHROME, { seg: 30, center: [-0.5, 1.4, 0] });
  box3(b, [-0.55, -0.45], [1.48, 1.78], [2.68, 2.78], RED, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Perilla', { sym: 0 });

const pulse = part([0.75, 1.4, 2.3], Z, 'duo', 0.22, ELEC.white, (b) => {
  b.lathe('z', [[0, 2.3], [0.26, 2.3], [0.26, 2.46], [0.18, 2.52], [0, 2.53]], ELEC.white, { seg: 24, center: [0.75, 1.4, 0] });
}, 'Botón de pulso', { sym: 180 });

const coupling = part([0, 2.2, 0], Y, 'hex', 0.35, ELEC.steel, (b) => {
  b.slab('y', disc(0.4, 0, 0, 24), 2.2, 3.0, ELEC.steel, { bevel: 0.03, sockets: [{ id: 'blades', at: [0, 3.0, 0], face: 'top', ref: X, pattern: 'tri', s: 0.28 }] });
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; box3(b, [Math.cos(t) * 0.38 - 0.05, Math.cos(t) * 0.38 + 0.05], [2.8, 3.0], [Math.sin(t) * 0.38 - 0.05, Math.sin(t) * 0.38 + 0.05], BLACK, { r: 0.02, bevel: 0.01, axis: 'y' }); }
}, 'Acople', { sym: 60 });

const collar = part([1.25, TOP, 0], Y, 'mono', 0.22, BLACK, (b) => {
  plateY(b, disc(1.62, 0, 0, 48), [disc(0.9, 0, 0, 40)], TOP + 0.02, COLLAR, BLACK, 0.04, [{ id: 'jar', at: [-1.25, COLLAR, 0], pattern: 'key3', s: 0.2 }]);
}, 'Aro del vaso');

const blades = part([0, 3.0, 0], Y, 'tri', 0.28, CHROME, (b) => {
  cyl(b, 'y', 0.32, 3.0, 3.48, ELEC.steel, [0, 0, 0], 20);
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + 0.3;
    const y = 3.5 + (i % 2) * 0.12;
    const pts = [[0.2, -0.1], [1.0, -0.16], [1.05, 0.06], [0.2, 0.1]].map(([r, w]) => [Math.cos(t) * r - Math.sin(t) * w, Math.sin(t) * r + Math.cos(t) * w]);
    b.prism('y', pts.map(([x, z]) => [x, -z]), y, y + 0.06, CHROME, 0.01);
  }
  b.prism('y', Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [Math.cos(a) * 0.19, Math.sin(a) * 0.19]; }), 3.68, 3.86, ELEC.steel, 0.015); // tuerca (la ajusta la llave)
}, 'Cuchillas', { sym: 90 });

// el vidrio se sella a su base con un cordón de silicona alrededor (herramienta 'seal')
const JAR_SEAL = Array.from({ length: 40 }, (_, i) => { const a = -(i / 40) * Math.PI * 2; return [Math.cos(a) * 1.6, 3.665, Math.sin(a) * 1.6]; });
const jar = beadPart([-1.25, COLLAR, 0], Y, 'key3', 0.2, 'glass', (b) => {
  b.lathe('y', [[1.12, COLLAR + 0.02], [1.6, COLLAR + 0.02], [1.6, 3.62], [1.12, 3.62]], 0xbfe6ff, { seg: 48 });
  b.lathe('y', [[JAR.rb - 0.1, 3.6], [JAR.rb, 3.6], [JAR.rt, JAR.y1], [JAR.rt - 0.1, JAR.y1]], 'glass', { seg: 48 });
  b.boss('handle', [-1.86, 5.6, 0], NX, Y, 'duo', 0.28, BLACK, { embed: 0.3 });
  for (let i = 1; i < 5; i++) { const y = 3.9 + i * 0.6; const r = JAR.rb + ((y - 3.6) / (JAR.y1 - 3.6)) * (JAR.rt - JAR.rb); b.tube('y', r - 0.02, r + 0.02, y, y + 0.04, ELEC.white, { seg: 40 }); }
}, 'Vaso', { bead: JAR_SEAL, up: Y, r: 0.045, closed: true });

const handle = part([-1.86, 5.6, 0], NX, 'duo', 0.28, BLACK, (b) => {
  box3(b, [-2.7, -2.25], [3.9, 6.95], [-0.3, 0.3], BLACK, { r: 0.18, axis: 'y' });
  box3(b, [-2.6, -1.86], [5.35, 5.85], [-0.26, 0.26], BLACK, { r: 0.12, axis: 'x' });
  box3(b, [-2.6, -1.75], [3.9, 4.3], [-0.26, 0.26], BLACK, { r: 0.12, axis: 'x' });
  box3(b, [-2.7, -1.85], [6.45, 6.95], [-0.3, 0.3], BLACK, { r: 0.12, sockets: [{ id: 'lid', face: '+y', at: [-2.15, 6.95, 0], pattern: 'mono', s: 0.2 }] });
}, 'Asa');

const lid = part([-2.15, 6.95, 0], Y, 'mono', 0.2, BLACK, (b) => {
  b.slab('y', disc(JAR.rt + 0.04, 0, 0, 48), LIDY[0], LIDY[1], BLACK, { bevel: 0.08, sockets: [{ id: 'cap', at: [0, LIDY[1], 0], face: 'top', ref: X, pattern: 'quad', s: 0.3 }] });
  box3(b, [-2.45, -1.82], [6.95, 7.3], [-0.28, 0.28], BLACK, { r: 0.08, axis: 'y' });
}, 'Tapa', { sym: 0 });

const cap = part([0, LIDY[1], 0], Y, 'quad', 0.3, 'glass', (b) => {
  // el vidrio entra un poco en la tapa y el núcleo arranca más arriba (sus fondos coincidían y, vistos a través del vidrio, titilaban)
  b.lathe('y', [[0, LIDY[1] - 0.03], [0.5, LIDY[1] - 0.03], [0.5, 7.82], [0.42, 7.9], [0, 7.9]], 'glass', { seg: 28 });
  cyl(b, 'y', 0.36, LIDY[1] + 0.02, 7.6, 0xbfe6ff, [0, 0, 0], 20);
}, 'Tapón', { sym: 90 });

// ----------------------------------------------------------------- cable de alimentación (sale por atrás de la base)
const FLOOR = -0.12, CR = 0.06;
const cord = cablePart([1.0, 0.25, -1.9], NZ, 'mono', 0.18, BLACK, [
  [1.0, 0.25, -2.12], [1.0, 0.2, -2.45], [1.1, FLOOR + CR, -2.95], [1.7, FLOOR + CR, -3.5], [2.7, FLOOR + CR, -3.7], [3.4, FLOOR + 0.15, -3.7],
], (b) => {
  b.lathe('z', [[0, -2.16], [0.1, -2.16], [0.15, -2.05], [0.2, -1.98], [0.2, -1.9], [0, -1.9]], BLACK, { seg: 20, center: [1.0, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: BLACK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismo: la tapa se levanta
const liftLid = (L, k) => move(L, 'A', 'lid', [0, 0, 0], Y, 0, 0.9 * k);
function animate(L, deg) { liftLid(L, swing(deg)); }

// ----------------------------------------------------------------- cinemática: frutas → licuado
const FRUIT = [[0xff3d55, 0.42, [0.3, 0.2]], [0xffd84a, 0.38, [-0.4, -0.3]], [0x7bd36a, 0.36, [0.1, -0.5]], [0xff8a3d, 0.4, [-0.2, 0.45]]];
function fruitProps(L) {
  let g = L.props?.fruit;
  if (!g) {
    g = new THREE.Group();
    for (const [c, r] of FRUIT) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, flatShading: true })); m.matrixAutoUpdate = false; g.add(m); }
    const juice = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.42, 1, 40), new THREE.MeshStandardMaterial({ color: 0xff7aa8, roughness: 0.35, transparent: true, opacity: 0.85 }));
    juice.matrixAutoUpdate = false;
    g.add(juice);
    L.prop('fruit', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 6.6,
  look: [0, 3.6, 0],
  spin: 10,
  orbit: 5,
  camMargin: 0.86,
  show(L, tl, { u, done }) {
    const g = fruitProps(L);
    const glow = lights(L, 'lq-led', [{ at: [0.75, 1.4, 2.6], color: 0x7dffb2, size: 0.9 }]);
    const spinParts = (deg) => poseParts(L, 'A', ['blades'], rotAbout([0, 0, 0], Y, deg));
    if (done) { liftLid(L, 0); spinParts(0); move(L, 'A', 'knob', [-0.5, 1.4, 0], Z, 0, 0); glow(0); g.visible = false; return; }
    g.visible = true;
    // frutas caen con la tapa levantada, la tapa baja, gira la perilla y arrancan las cuchillas
    const lidK = u < 1.4 ? 1 : 1 - smooth((u - 1.4) / 0.4);
    liftLid(L, lidK);
    const run = u > 2.0 ? Math.min(1, (u - 2.0) / 1.2) : 0;
    move(L, 'A', 'knob', [-0.5, 1.4, 0], Z, -90 * Math.min(1, Math.max(0, (u - 1.8) / 0.3)), 0);
    tl.ang = (tl.ang || 0) + (run * 1800) / 60;
    spinParts(tl.ang % 360);
    glow(run > 0 ? 1 : 0);
    const a = L.game.audio;
    if (u < 0) { tl.ang = 0; tl.hum = 0; }
    if (run > 0.2 && a?.ok && u - (tl.hum || 0) > 0.12) { tl.hum = u; a._noise(a.ctx.currentTime + 0.005, 0.14, 'bandpass', 220 + 420 * run, 2, 0.05 * run * (a.volume ?? 1), 0.12); }
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    const blend = Math.max(0, Math.min(1, (u - 2.4) / 2.2));
    g.children.forEach((m, i) => {
      if (i < FRUIT.length) {
        const [, , [x, z]] = FRUIT[i];
        const t0 = 0.1 + i * 0.22;
        const fall = Math.max(0, Math.min(1, (u - t0) / 0.7));
        const y = 9.2 - fall * fall * (9.2 - (3.9 + (i % 2) * 0.5));
        const sw = blend * 6 + i;
        const r = Math.max(0, 1 - blend * 1.4);
        m.visible = r > 0.02 && u >= t0 - 0.05;
        m.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(x * Math.cos(sw) - z * Math.sin(sw), y, x * Math.sin(sw) + z * Math.cos(sw))).multiply(new THREE.Matrix4().makeRotationY(u * 3).scale(new THREE.Vector3(r, r, r)));
      } else {
        const h = 0.2 + blend * 2.0;
        m.visible = blend > 0.01;
        m.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 3.62 + h / 2, 0)).multiply(new THREE.Matrix4().makeScale(1, h, 1));
        m.material.color.setHex(0xff7aa8).lerp(new THREE.Color(0xff4f7a), 0.3 + 0.2 * Math.sin(u * 8));
      }
      m.matrixWorldNeedsUpdate = true;
    });
  },
});

export const LICUADORA = {
  id: 'apl-licuadora',
  workshop: 'electrodomesticos',
  order: 3,
  name: 'Licuadora',
  subtitle: 'Motor, acople y cuchillas bajo un vaso de vidrio; la tapa se traba en el asa.',
  doneTitle: '¡LICUADORA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Licuadora', root: base, zoom: 1.6,
      steps: [
        { id: 'motor', name: 'Motor', make: motor, host: { part: 'root', socket: 'motor' } },
        { id: 'housing', name: 'Carcasa del motor', make: housing, host: { part: 'root', socket: 'case' } },
        { id: 'panel', name: 'Panel de control', make: panel, host: { part: 'housing', socket: 'panel' } },
        { id: 'knob', name: 'Perilla', make: knob, host: { part: 'panel', socket: 'knob' } },
        { id: 'pulse', name: 'Botón de pulso', make: pulse, host: { part: 'panel', socket: 'pulse' } },
        { id: 'coupling', name: 'Acople', make: coupling, host: { part: 'motor', socket: 'cup' } },
        { id: 'collar', name: 'Aro del vaso', make: collar, host: { part: 'housing', socket: 'collar' } },
        { id: 'blades', name: 'Cuchillas', make: blades, host: { part: 'coupling', socket: 'blades' } },
        { id: 'jar', name: 'Vaso', make: jar, host: { part: 'collar', socket: 'jar' }, zoomMin: 0.95 },
        { id: 'handle', name: 'Asa', make: handle, host: { part: 'jar', socket: 'handle' } },
        { id: 'lid', name: 'Tapa', make: lid, host: { part: 'handle', socket: 'lid' } },
        { id: 'cap', name: 'Tapón', make: cap, host: { part: 'lid', socket: 'cap' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'housing' }],
  // la brida del motor va atornillada en diagonal, entre las costillas; el panel, en dos esquinas libres de la perilla y el botón
  screwAt: { motor: [[1.0, -0.41], [-1.0, 0.41]], panel: [[-1.08, 0.45], [1.08, -0.45]] },
  toolOpts: { cord: { cable: { yaw: [150, 215], el: 40 } } },
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 3.8, 0] },
  thumb: { yaw: 28, pitch: 14 },
};
