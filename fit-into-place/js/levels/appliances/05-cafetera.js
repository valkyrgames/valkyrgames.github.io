// ELECTRODOMÉSTICOS 5 — CAFETERA
//
// Una cafetera espresso roja: sobre el chasis van la bomba, la caldera, el conducto de cobre que las
// une, el depósito de agua (atrás, transparente) y el grupo. La carcasa baja de arriba; en su frente
// van el manómetro, dos botones y el LED; al costado la perilla y la lanza de vapor. Después el
// portafiltro (abajo del grupo), la bandeja de goteo con su rejilla, la tapa del depósito y la
// baranda del calientatazas.
// Mecanismos reales: la bandeja sale como un cajón y la tapa del depósito se levanta (probadas).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el frente mira a +z.
//   chasis y 0..0.5 · caldera en (0.6, z -0.4) · grupo en (0.6, z 1.25), y 2.1..2.6 · carcasa hasta y 5.1

import * as THREE from 'three';
import { ELEC, elecRoot, part, cablePart, box3, cyl, plateY, rect, disc, roundRect, X, Y, Z, NY, NZ, deviceFinale, lights, move, notes, smooth, screen } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const RED = 0xe8483c, CHROME = 0xe9eef8, BLACK = 0x2b2f3d;
const GH = [0.6, 1.25];
const TOP = 4.6;

function chassis() {
  return elecRoot((b) => {
    box3(b, [-2.4, 2.4], [0, 0.5], [-1.8, 0.9], BLACK, {
      r: 0.25,
      sockets: [
        { id: 'pump', face: '+y', at: [-1.2, 0.5, -0.6], pattern: 'key2', s: 0.35 },
        { id: 'boiler', face: '+y', at: [0.6, 0.5, -0.4], pattern: 'quad', s: 0.4 },
        { id: 'tank', face: '+y', at: [0, 0.5, -1.45], pattern: 'mono', s: 0.25 },
        { id: 'case', face: '+y', at: [2.15, 0.5, 0], pattern: 'mono', s: 0.25 },
      ],
    });
    box3(b, [-2.4, 2.4], [0, 0.5], [0.9, 1.8], BLACK, { r: 0.2, sockets: [{ id: 'tray', face: '+z', at: [GH[0], 0.25, 1.8], pattern: 'duo', s: 0.2 }] });
    b.boss('cord', [-1.9, 0.25, -1.8], NZ, X, 'mono', 0.18, BLACK, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás
  }, { name: 'Chasis', sym: 0 });
}

const pump = part([-1.2, 0.5, -0.6], Y, 'key2', 0.35, ELEC.steel, (b) => {
  box3(b, [-1.6, -0.8], [0.5, 1.5], [-1.0, -0.2], ELEC.steel, { r: 0.1, sockets: [{ id: 'pipe', face: '+y', at: [-1.2, 1.5, -0.6], pattern: 'mono', s: 0.25 }] });
  cyl(b, 'x', 0.3, -1.75, -1.6, ELEC.copper, [0, 1.0, -0.6], 16);
}, 'Bomba');

const boiler = part([0.6, 0.5, -0.4], Y, 'quad', 0.4, ELEC.copper, (b) => {
  // brida: se atornilla al chasis, con orejas a los costados (los tornillos lejos de la caldera: el
  // mango del destornillador entra sin rozarla)
  b.slab('y', roundRect(2.0, 1.44, 0.5, 0.6, 0.4), 0.5, 0.6, ELEC.steel, { bevel: 0.03 });
  b.lathe('y', [[0, 0.58], [0.6, 0.58], [0.6, 2.2], [0.5, 2.3], [0, 2.3]], ELEC.copper, { seg: 32, center: [0.6, 0, -0.4] });
  b.boss('group', [0.6, 2.3, 0.35], Z, X, 'duo', 0.3, ELEC.steel, { embed: 0.3 });
}, 'Caldera');

const pipe = part([-1.2, 1.5, -0.6], Y, 'mono', 0.25, ELEC.copper, (b) => {
  cyl(b, 'y', 0.2, 1.5, 1.66, ELEC.copper, [-1.2, 0, -0.6], 14);
  b.pipe([[-1.2, 1.6, -0.6], [-1.2, 2.5, -0.6], [-0.9, 2.72, -0.55], [0.3, 2.72, -0.42], [0.6, 2.55, -0.4], [0.6, 2.33, -0.4]], 0.08, ELEC.copper, { seg: 60, radial: 10 });
}, 'Conducto');

const tank = part([0, 0.5, -1.45], Y, 'mono', 0.25, 'glass', (b) => {
  box3(b, [-1.85, 1.85], [0.515, 4.3], [-1.75, -1.15], 'glass', { r: 0.1, sockets: [{ id: 'lid', face: '+y', at: [0, 4.3, -1.45], pattern: 'key3', s: 0.2 }] });
  box3(b, [-1.78, 1.78], [0.55, 3.2], [-1.7, -1.2], 0x8fd4ff, { r: 0.06, bevel: 0.02, axis: 'y' });
}, 'Depósito de agua');

const group = part([0.6, 2.3, 0.35], Z, 'duo', 0.3, CHROME, (b) => {
  box3(b, [0.3, 0.9], [2.12, 2.5], [0.35, 0.8], CHROME, { r: 0.1, axis: 'z' });
  box3(b, [0.1, 1.1], [2.12, 2.62], [0.78, 1.8], CHROME, { r: 0.22, sockets: [{ id: 'pf', face: '+z', at: [GH[0], 2.37, 1.8], pattern: 'tri', s: 0.2 }] });
}, 'Grupo');

const casing = part([2.15, 0.5, 0], Y, 'mono', 0.25, RED, (b) => {
  box3(b, [1.9, 2.4], [0.5, TOP], [-1.8, 0.9], RED, {
    r: 0.15,
    sockets: [
      { id: 'steam', face: '+x', at: [2.4, 3.6, 0.3], pattern: 'hex', s: 0.3 },
      { id: 'wand', face: '+x', at: [2.4, 2.6, 0.3], pattern: 'mono', s: 0.2 },
    ],
  });
  box3(b, [-2.4, -1.9], [0.5, TOP], [-1.8, 0.9], RED, { r: 0.15, axis: 'x' });
  box3(b, [-1.92, 1.92], [2.8, TOP], [0.4, 0.9], RED, {
    r: 0.1,
    sockets: [
      { id: 'gauge', face: '+z', at: [-0.9, 3.8, 0.9], pattern: 'quad', s: 0.35 },
      { id: 'b1', face: '+z', at: [0.4, 3.3, 0.9], pattern: 'duo', s: 0.2 },
      { id: 'b2', face: '+z', at: [1.2, 3.3, 0.9], pattern: 'duo', s: 0.2 },
      { id: 'led', face: '+z', at: [0.8, 4.2, 0.9], pattern: 'mono', s: 0.15 },
    ],
  });
  plateY(b, roundRect(4.8, 2.7, 0.35, 0, -0.45), [rect(-1.25, 1.25, -1.75, -1.15)], TOP, TOP + 0.5, RED, 0.08, [{ id: 'rail', at: [1.6, TOP + 0.5, 0.3], pattern: 'mono', s: 0.2 }]);
}, 'Carcasa');

const gauge = part([-0.9, 3.8, 0.9], Z, 'quad', 0.35, CHROME, (b) => {
  b.lathe('z', [[0, 0.9], [0.55, 0.9], [0.55, 1.12], [0.45, 1.14], [0, 1.08]], CHROME, { seg: 36, center: [-0.9, 3.8, 0] });
}, 'Manómetro', { sym: 90 });
const button = (x, name, c) => part([x, 3.3, 0.9], Z, 'duo', 0.2, c, (b) => {
  b.lathe('z', [[0, 0.9], [0.24, 0.9], [0.24, 1.05], [0.18, 1.1], [0, 1.1]], c, { seg: 20, center: [x, 3.3, 0] });
}, name, { sym: 180 });
const led = part([0.8, 4.2, 0.9], Z, 'mono', 0.15, 0x7dffb2, (b) => {
  b.lathe('z', [[0, 0.9], [0.13, 0.9], [0.13, 0.96], [0, 1.0]], 0x7dffb2, { seg: 14, center: [0.8, 4.2, 0] });
}, 'LED');
const steamKnob = part([2.4, 3.6, 0.3], X, 'hex', 0.3, CHROME, (b) => {
  b.lathe('x', [[0, 2.4], [0.38, 2.4], [0.4, 2.48], [0.36, 2.72], [0, 2.75]], CHROME, { seg: 28, center: [0, 3.6, 0.3] });
}, 'Perilla de vapor', { ref: Y, sym: 60 });
const wand = part([2.4, 2.6, 0.3], X, 'mono', 0.2, CHROME, (b) => {
  b.prism('x', Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [-(0.3 + Math.cos(a) * 0.25), 2.6 + Math.sin(a) * 0.25]; }), 2.4, 2.6, CHROME, 0.02); // tuerca de la lanza
  b.pipe([[2.55, 2.6, 0.3], [2.8, 2.55, 0.32], [2.9, 2.0, 0.5], [2.9, 1.55, 0.6]], 0.07, CHROME, { seg: 30, radial: 8 });
}, 'Lanza de vapor', { ref: Y });
const portafilter = part([GH[0], 2.37, 1.8], Z, 'tri', 0.2, CHROME, (b) => {
  box3(b, [GH[0] - 0.14, GH[0] + 0.14], [1.82, 2.6], [1.8, 2.0], CHROME, { r: 0.05, axis: 'z' });
  b.lathe('y', [[0, 1.68], [0.38, 1.68], [0.47, 1.85], [0.47, 2.08], [0, 2.08]], CHROME, { seg: 28, center: [GH[0], 0, GH[1]] });
  cyl(b, 'y', 0.1, 1.5, 1.7, CHROME, [GH[0], 0, GH[1]], 10);
  box3(b, [GH[0] - 0.14, GH[0] + 0.14], [1.82, 2.0], [GH[1] + 0.4, GH[1] + 0.75], CHROME, { r: 0.05, axis: 'z' });
  box3(b, [GH[0] - 0.18, GH[0] + 0.18], [1.78, 2.04], [GH[1] + 0.75, GH[1] + 1.75], BLACK, { r: 0.12, axis: 'z' });
}, 'Portafiltro');
const tray = part([GH[0], 0.25, 1.8], Z, 'duo', 0.2, ELEC.dark, (b) => {
  box3(b, [-0.9, 2.1], [0.02, 0.85], [1.8, 2.3], ELEC.dark, { r: 0.12, axis: 'z' });
  box3(b, [-0.9, 2.1], [0.52, 1.0], [0.95, 1.8], ELEC.dark, { r: 0.08, sockets: [{ id: 'grid', face: '+y', at: [GH[0], 1.0, 1.4], pattern: 'mono', s: 0.2 }] });
}, 'Bandeja de goteo');
const grid = part([GH[0], 1.0, 1.4], Y, 'mono', 0.2, CHROME, (b) => {
  box3(b, [-0.8, 2.0], [1.0, 1.08], [1.0, 2.2], CHROME, { r: 0.05, bevel: 0.02, axis: 'y' });
  for (let i = 0; i < 6; i++) box3(b, [-0.7 + i * 0.45, -0.55 + i * 0.45], [1.08, 1.1], [1.1, 2.1], BLACK, { r: 0.02, bevel: 0.005, axis: 'y' });
}, 'Rejilla de la bandeja');
const lid = part([0, 4.3, -1.45], Y, 'key3', 0.2, BLACK, (b) => {
  box3(b, [-1.2, 1.2], [4.32, TOP + 0.62], [-1.72, -1.18], BLACK, { r: 0.1, axis: 'y' });
}, 'Tapa del depósito');
const rail = part([1.6, TOP + 0.5, 0.3], Y, 'mono', 0.2, CHROME, (b) => {
  cyl(b, 'y', 0.12, TOP + 0.5, TOP + 0.8, CHROME, [1.6, 0, 0.3], 10);
  b.pipe([[1.6, TOP + 0.8, 0.3], [1.6, TOP + 0.8, -0.6], [-1.6, TOP + 0.8, -0.6], [-1.6, TOP + 0.8, 0.3], [1.5, TOP + 0.8, 0.3]], 0.06, CHROME, { seg: 40, radial: 8 });
  for (const [x, z] of [[-1.6, 0.3], [-1.6, -0.6], [1.6, -0.6]]) cyl(b, 'y', 0.06, TOP + 0.5, TOP + 0.8, CHROME, [x, 0, z], 8);
}, 'Calientatazas');

// ----------------------------------------------------------------- mecanismos: bandeja y tapa
// ----------------------------------------------------------------- cable de alimentación (sale por atrás del chasis)
const CR = 0.06;
const cord = cablePart([-1.9, 0.25, -1.8], NZ, 'mono', 0.18, BLACK, [
  [-1.9, 0.25, -2.02], [-1.9, 0.18, -2.35], [-2.0, CR, -2.8], [-2.6, CR, -3.3], [-3.6, CR, -3.4], [-4.3, 0.15, -3.4],
], (b) => {
  b.lathe('z', [[0, -2.06], [0.1, -2.06], [0.15, -1.96], [0.2, -1.88], [0.2, -1.8], [0, -1.8]], BLACK, { seg: 20, center: [-1.9, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: BLACK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

function animate(L, deg) {
  const k = swing(deg);
  move(L, 'A', 'tray', [0, 0, 0], Z, 0, 0.7 * k);
  move(L, 'A', 'lid', [0, 0, 0], Y, 0, 0.5 * k);
}

// ----------------------------------------------------------------- cinemática: un café
function cupProp(L) {
  let g = L.props?.cup;
  if (!g) {
    g = new THREE.Group();
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.2, 0], [0.34, 0.02], [0.4, 0.4], [0.36, 0.4], [0.3, 0.06], [0, 0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 28), white);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16), white);
    handle.position.set(0.42, 0.22, 0);
    const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 1, 24), new THREE.MeshStandardMaterial({ color: 0x5a3220, roughness: 0.3 }));
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), new THREE.MeshStandardMaterial({ color: 0x6b3b22, roughness: 0.3 }));
    g.add(cup, handle, coffee, stream);
    g.matrixAutoUpdate = false;
    L.prop('cup', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 7,
  look: [0.4, 2.2, 0.6],
  spin: 16,
  orbit: 3,
  show(L, tl, { u, done }) {
    const g = cupProp(L);
    const [, , coffee, stream] = g.children;
    const glow = lights(L, 'cf-led', [{ at: [0.8, 4.2, 1.05], color: 0x7dffb2, size: 0.8 }]);
    const steam = lights(L, 'cf-steam', [0, 1, 2, 3, 4].map((i) => ({ at: [2.9 + i * 0.05, 1.4 - 0.0 + i * 0.0, 0.62 + i * 0.12], color: 0xffffff, size: 0.6 + i * 0.25, i })));
    const dial = screen(L, 'cf-dial', { at: [-0.9, 3.8, 1.13], w: 0.86, h: 0.86, res: 64 });
    if (done) { move(L, 'A', 'b1', [0, 0, 0], Z, 0, 0); glow(0); steam(0); dial(() => {}, 0, 0); g.visible = false; return; }
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.matrix.copy(root.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(GH[0], 1.1, GH[1] + 0.05));
    g.matrixWorldNeedsUpdate = true;
    g.visible = true;
    move(L, 'A', 'b1', [0, 0, 0], Z, 0, u >= 0 && u < 0.3 ? -0.08 : 0);
    glow(u >= 0 ? 1 : 0);
    const heat = Math.max(0, Math.min(1, (u - 0.3) / 1.6));
    dial((c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.beginPath(); c.arc(W / 2, H / 2, W * 0.46, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#2b2f3d'; c.lineWidth = 2;
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.75 + i * 0.1875); c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * W * 0.36, H / 2 + Math.sin(a) * H * 0.36); c.lineTo(W / 2 + Math.cos(a) * W * 0.42, H / 2 + Math.sin(a) * H * 0.42); c.stroke(); }
      c.fillStyle = '#27c46e'; c.beginPath(); c.arc(W / 2, H / 2, W * 0.42, Math.PI * 1.6, Math.PI * 1.9); c.lineTo(W / 2, H / 2); c.fill();
      const a = Math.PI * (0.75 + heat * 1.0 + (u > 2 && u < 5.4 ? 0.03 * Math.sin(u * 20) : 0));
      c.strokeStyle = '#e8322f'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2, H / 2); c.lineTo(W / 2 + Math.cos(a) * W * 0.38, H / 2 + Math.sin(a) * H * 0.38); c.stroke();
    }, u, 1);
    // sirve: chorro desde el portafiltro y la taza se llena
    const pour = u > 2.2 && u < 5.4;
    const fill = Math.max(0, Math.min(1, (u - 2.4) / 2.8));
    stream.visible = pour;
    const top = 1.5 - 1.1, bot = 0.06 + fill * 0.3;
    stream.position.set(0, (top + bot) / 2, -0.05);
    stream.scale.set(1, Math.max(0.01, top - bot), 1);
    coffee.visible = fill > 0.01;
    coffee.position.set(0, 0.06 + (fill * 0.3) / 2, 0);
    coffee.scale.set(0.85 + 0.15 * fill, Math.max(0.01, fill * 0.3), 0.85 + 0.15 * fill);
    steam((i, it) => (u > 0.8 && u < 2.2 ? 0.5 * Math.sin(u * 4 - it.i) ** 2 : u > 5.4 ? 0.35 * Math.sin(u * 3 - it.i) ** 2 : 0));
    if (u < 0) { tl.pz = 0; tl.k = false; }
    const a = L.game.audio;
    if (u >= 0 && !tl.k) { tl.k = true; L.game.audio.detent?.(); }
    if ((pour || (u > 0.8 && u < 2.2)) && a?.ok && u - (tl.pz || 0) > 0.1) { tl.pz = u; a._noise(a.ctx.currentTime + 0.005, 0.12, 'bandpass', pour ? 900 : 2600, 1.2, 0.03 * (a.volume ?? 1), 0.1); }
  },
});

export const CAFETERA = {
  id: 'apl-cafetera',
  workshop: 'electrodomesticos',
  order: 5,
  name: 'Cafetera',
  subtitle: 'Bomba, caldera y depósito bajo la carcasa; grupo, portafiltro y una bandeja que sale como cajón.',
  doneTitle: '¡CAFETERA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Cafetera', root: chassis, zoom: 1.6,
      steps: [
        { id: 'pump', name: 'Bomba', make: pump, host: { part: 'root', socket: 'pump' } },
        { id: 'boiler', name: 'Caldera', make: boiler, host: { part: 'root', socket: 'boiler' } },
        { id: 'pipe', name: 'Conducto', make: pipe, host: { part: 'pump', socket: 'pipe' } },
        { id: 'tank', name: 'Depósito de agua', make: tank, host: { part: 'root', socket: 'tank' } },
        { id: 'lid', name: 'Tapa del depósito', make: lid, host: { part: 'tank', socket: 'lid' } }, // antes de la carcasa: su boca queda a la vista (después quedaba en el fondo del hueco de la carcasa)
        { id: 'tray', name: 'Bandeja de goteo', make: tray, host: { part: 'root', socket: 'tray' } },
        { id: 'grid', name: 'Rejilla de la bandeja', make: grid, host: { part: 'tray', socket: 'grid' } },
        { id: 'group', name: 'Grupo', make: group, host: { part: 'boiler', socket: 'group' } },
        { id: 'casing', name: 'Carcasa', make: casing, host: { part: 'root', socket: 'case' } },
        { id: 'gauge', name: 'Manómetro', make: gauge, host: { part: 'casing', socket: 'gauge' } },
        { id: 'b1', name: 'Botón de café', make: button(0.4, 'Botón de café', ELEC.white), host: { part: 'casing', socket: 'b1' } },
        { id: 'b2', name: 'Botón de vapor', make: button(1.2, 'Botón de vapor', BLACK), host: { part: 'casing', socket: 'b2' } },
        { id: 'led', name: 'LED', make: led, host: { part: 'casing', socket: 'led' } },
        { id: 'steam', name: 'Perilla de vapor', make: steamKnob, host: { part: 'casing', socket: 'steam' } },
        { id: 'wand', name: 'Lanza de vapor', make: wand, host: { part: 'casing', socket: 'wand' } },
        { id: 'pf', name: 'Portafiltro', make: portafilter, host: { part: 'group', socket: 'pf' } },
        { id: 'rail', name: 'Calientatazas', make: rail, host: { part: 'casing', socket: 'rail' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'casing' }],
  // la caldera, por su brida (a los costados, lejos del depósito y la bomba); el grupo, al frente a los lados del portafiltro
  screwAt: { boiler: [[-0.86, 0, 0.08], [0.86, 0, 0.08]], group: [[-0.38, -0.06, 0.07], [0.38, 0.2, 0.07]] },
  // la carcasa de chapa se remacha arriba, en las cuatro esquinas (sobre las paredes de los costados)
  rivetAt: { casing: [[-4.3, -0.65], [0, -0.65], [0, 1.55], [-4.3, 1.55]] },
  toolOpts: { wand: { wrench: { r: 0.25, dir: [0, 0, -1] } }, cord: { cable: { yaw: [150, 215], el: 40 } } },
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 2.5, 0] },
  thumb: { yaw: 26, pitch: 14 },
};
