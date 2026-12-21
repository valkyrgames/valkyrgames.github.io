// MECÁNICA 4 — TALADRO ELÉCTRICO
//
// Se arma sobre la media carcasa izquierda (la raíz): en el cañón, el ventilador, las escobillas, el
// motor, la transmisión planetaria, el anillo de torque, el mandril y la broca; en la empuñadura, el
// módulo de control con el gatillo y el selector; la luz LED y la goma de la empuñadura. La media
// carcasa derecha cierra todo y abajo encastra la batería con su traba y su indicador de carga.
// Cinemática: el taladro se enciende y perfora un taco de madera.
//
// Marco U (derecho): el taladro de perfil en el plano XY, la broca apunta a +x por y = 4.0 (z = 0).

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, plateZ, X, Y, Z, NX, NY, deviceFinale, discSlab, poseParts, spin, T, stageProp, mat, shiftWork, toLocal } from './mkit.js';

const AY = 4.0;
const A = [0, AY, 0];
const YEL = MEC.yellow, BLK = 0x2a2c33;

const OUT = [[-2.4, 4.8], [1.2, 4.8], [1.2, 3.2], [-0.4, 3.2], [-0.4, 1.4], [0.6, 1.4], [0.6, 0.95], [-2.0, 0.95], [-2.0, 1.4], [-1.6, 1.4], [-1.6, 3.2], [-2.4, 3.2]];
// media carcasa: placa lateral + paredes (s = -1 izquierda, +1 derecha)
function half(b, s, sockets = {}) {
  const Zs = (a, c) => (s < 0 ? [-c, -a] : [a, c]);
  plateZ(b, OUT, [], ...Zs(0.6, 0.75), s < 0 ? YEL : YEL, 0.05);
  const W = Zs(0.02, 0.6);
  box3(b, [-2.4, -1.9], [3.2, 4.8], W, BLK, sockets.bulk ? { r: 0.06, sockets: sockets.bulk } : { r: 0.06, axis: 'z' });
  box3(b, [-1.9, 1.2], [4.62, 4.8], W, YEL, sockets.top ? { r: 0.04, sockets: sockets.top } : { r: 0.04, axis: 'z' });
  box3(b, [-0.4, 1.2], [3.2, 3.38], W, YEL, { r: 0.04, axis: 'z' });
  box3(b, [-1.9, -1.6], [3.2, 3.38], W, YEL, { r: 0.04, axis: 'z' });
  box3(b, [-1.6, -1.14], [1.4, 3.38], W, BLK, sockets.back ? { r: 0.06, sockets: sockets.back } : { r: 0.06, axis: 'z' });
  box3(b, [-0.58, -0.4], [1.4, 2.0], W, BLK, { r: 0.04, axis: 'z' });
  box3(b, [-0.58, -0.4], [2.95, 3.38], W, BLK, { r: 0.04, axis: 'z' });
  box3(b, [-2.0, 0.6], [0.95, 1.4], W, BLK, sockets.foot ? { r: 0.06, sockets: sockets.foot } : { r: 0.06, axis: 'z' });
  // rejillas de ventilación
  for (let i = 0; i < 4; i++) box3(b, [-2.3 + i * 0.12, -2.24 + i * 0.12], [3.6, 4.4], Zs(0.75, 0.78), BLK, { r: 0.02, bevel: 0.01, axis: 'z' });
}
function root() {
  return elecRoot((b) => {
    half(b, -1, {
      bulk: [{ id: 'fan', face: '+x', at: [-1.9, AY, -0.31], pattern: 'tri', s: 0.2 }],
      top: [{ id: 'right', face: '+z', at: [-0.4, 4.71, -0.02], pattern: 'mono', s: 0.08 }],
      back: [{ id: 'grip', face: '-x', at: [-1.6, 2.3, -0.31], pattern: 'mono', s: 0.12 }],
      foot: [
        { id: 'board', face: '+y', at: [-0.86, 1.4, -0.31], pattern: 'duo', s: 0.12 },
        { id: 'led', face: '+y', at: [0.2, 1.4, -0.31], pattern: 'mono', s: 0.1 },
        { id: 'bat', face: '-y', at: [-1.6, 0.95, -0.31], pattern: 'key2', s: 0.22 },
      ],
    });
  }, { name: 'Carcasa izquierda', sym: 0 });
}

const rot = (x0, x1, r, color, sock, name, extra) => part([x0, AY, sock.at ? sock.at[2] : 0], X, sock.plug || 'quad', sock.ps || 0.2, color, (b) => {
  discSlab(b, 'x', A, r, x0, x1, color, sock.next ? [{ id: sock.next, at: [x1, AY, 0], pattern: sock.np || 'quad', s: sock.ns || 0.2 }] : []);
  extra?.(b);
}, name, { sym: 0 });

const fan = part([-1.9, AY, -0.31], X, 'tri', 0.2, MEC.dark, (b) => {
  discSlab(b, 'x', A, 0.45, -1.9, -1.44, MEC.dark, [{ id: 'brush', at: [-1.44, AY, 0], pattern: 'quad', s: 0.2 }]);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; b.box([-1.67, AY + Math.cos(t) * 0.48, Math.sin(t) * 0.48], [0.4, 0.1, 0.1], MEC.white, 0.02); }
}, 'Ventilador', { sym: 0 });
const brush = rot(-1.44, -0.98, 0.52, MEC.dark, { next: 'motor' }, 'Escobillas', (b) => {
  for (const s of [-1, 1]) b.box([-1.21, AY + s * 0.52, 0], [0.26, 0.12, 0.2], MEC.orange, 0.03);
});
const motor = rot(-0.98, 0.2, 0.55, MEC.steelD, { next: 'gear' }, 'Motor', (b) => {
  for (let i = 0; i < 5; i++) b.tube('x', 0.55, 0.57, -0.86 + i * 0.22, -0.78 + i * 0.22, MEC.orange, { center: A, seg: 32 });
});
const gearbox = rot(0.2, 1.1, 0.5, MEC.steel, { next: 'clutch' }, 'Transmisión');
const clutch = rot(1.1, 1.56, 0.58, BLK, { next: 'chuck', np: 'hex' }, 'Anillo de torque', (b) => {
  for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; b.box([1.33, AY + Math.cos(t) * 0.58, Math.sin(t) * 0.58], [0.3, 0.05, 0.05], YEL, 0.01); }
});
const chuck = part([1.56, AY, 0], X, 'hex', 0.2, BLK, (b) => {
  b.lathe('x', [[0, 1.56], [0.48, 1.56], [0.5, 1.7], [0.44, 2.0], [0.34, 2.26], [0, 2.26]], BLK, { seg: 24, center: A });
  discSlab(b, 'x', A, 0.3, 2.24, 2.7, MEC.steel, [{ id: 'bit', at: [2.7, AY, 0], pattern: 'tri', s: 0.12 }]);
  for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; b.box([1.85, AY + Math.cos(t) * 0.47, Math.sin(t) * 0.47], [0.4, 0.06, 0.06], MEC.dark, 0.01); }
}, 'Mandril', { sym: 60 });
const bit = part([2.7, AY, 0], X, 'tri', 0.12, MEC.steel, (b) => {
  cyl(b, 'x', 0.13, 2.7, 3.1, MEC.steel, A, 12);
  const pts = [];
  for (let i = 0; i <= 120; i++) { const x = 3.1 + (1.5 * i) / 120, t = i * 0.42; pts.push([x, AY + Math.cos(t) * 0.07, Math.sin(t) * 0.07]); }
  b.pipe(pts, 0.065, MEC.steel, { seg: 240, radial: 6 });
  b.lathe('x', [[0.1, 4.6], [0, 4.85]], MEC.steel, { seg: 12, center: A });
}, 'Broca', { sym: 120 });

const board = part([-0.86, 1.4, -0.31], Y, 'duo', 0.12, MEC.green, (b) => {
  box3(b, [-1.1, -0.62], [1.42, 2.9], [-0.5, -0.04], MEC.green, {
    r: 0.04,
    sockets: [
      { id: 'trig', face: '+x', at: [-0.62, 2.25, -0.27], pattern: 'duo', s: 0.12 },
      { id: 'sel', face: '+x', at: [-0.62, 2.72, -0.27], pattern: 'mono', s: 0.08 },
    ],
  });
  b.pipe([[-0.86, 2.9, -0.27], [-0.9, 3.2, -0.27], [-0.95, 3.36, -0.2]], 0.04, MEC.red, { seg: 12, radial: 6 });
}, 'Módulo de control', { sym: 180 });
const trigger = part([-0.62, 2.25, -0.27], X, 'duo', 0.12, BLK, (b) => {
  box3(b, [-0.62, -0.2], [2.04, 2.46], [-0.3, 0.3], BLK, { r: 0.1, axis: 'z' });
  box3(b, [-0.24, 0.02], [2.02, 2.48], [-0.3, 0.3], BLK, { r: 0.12, axis: 'z' });
}, 'Gatillo', { sym: 180 });
const selector = part([-0.62, 2.72, -0.27], X, 'mono', 0.08, MEC.red, (b) => {
  box3(b, [-0.62, -0.25], [2.6, 2.86], [-0.42, 0.42], MEC.red, { r: 0.06, axis: 'x' });
}, 'Selector de giro', { sym: 0 });
const led = part([0.2, 1.4, -0.31], Y, 'mono', 0.1, MEC.white, (b) => {
  box3(b, [0.02, 0.4], [1.4, 1.58], [-0.42, 0.0], BLK, { r: 0.04, axis: 'y' });
  b.lathe('y', [[0, 1.58], [0.12, 1.58], [0.1, 1.68], [0, 1.7]], 0xfff6c8, { seg: 14, center: [0.21, 0, -0.21] });
}, 'Luz LED', { sym: 0 });
const grip = part([-1.6, 2.3, -0.31], NX, 'mono', 0.12, BLK, (b) => {
  box3(b, [-1.8, -1.62], [1.5, 3.1], [-0.78, 0.78], BLK, { r: 0.08, axis: 'x' });
  for (let i = 0; i < 6; i++) box3(b, [-1.84, -1.8], [1.62 + i * 0.25, 1.72 + i * 0.25], [-0.65, 0.65], 0x3b3e47, { r: 0.02, bevel: 0.01, axis: 'x' });
}, 'Goma de la empuñadura', { sym: 0 });
const right = part([-0.4, 4.71, -0.02], Z, 'mono', 0.08, YEL, (b) => {
  half(b, 1);
  b.prism('z', [[-1.6, 4.3], [0.8, 4.3], [0.6, 3.6], [-1.4, 3.6]], 0.75, 0.79, BLK, 0.02);
}, 'Carcasa derecha', { sym: 0 });
const battery = part([-1.6, 0.95, -0.31], NY, 'key2', 0.22, BLK, (b) => {
  box3(b, [-2.1, 0.7], [0.0, 0.93], [-0.85, 0.85], BLK, {
    r: 0.14,
    sockets: [
      { id: 'latch', face: '+x', at: [0.7, 0.62, 0.3], pattern: 'mono', s: 0.1 },
      { id: 'ind', face: '+x', at: [0.7, 0.62, -0.45], pattern: 'mono', s: 0.08 },
    ],
  });
  box3(b, [-2.12, 0.72], [0.0, 0.32], [-0.87, 0.87], YEL, { r: 0.1, axis: 'y' });
}, 'Batería');
const latch = part([0.7, 0.62, 0.3], X, 'mono', 0.1, MEC.red, (b) => {
  box3(b, [0.7, 0.88], [0.5, 0.78], [0.05, 0.55], MEC.red, { r: 0.06, axis: 'x' });
}, 'Traba de la batería', { sym: 0 });
const LEDS = [0x27c46e, 0x27c46e, 0xffc21f];
const indicator = part([0.7, 0.62, -0.45], X, 'mono', 0.08, MEC.dark, (b) => {
  box3(b, [0.7, 0.78], [0.5, 0.74], [-0.75, -0.15], MEC.dark, { r: 0.04, axis: 'x' });
  LEDS.forEach((c, i) => b.box([0.79, 0.62, -0.65 + i * 0.2], [0.03, 0.08, 0.12], c, 0.01));
}, 'Indicador de carga', { sym: 0 });

// ----------------------------------------------------------------- cinemática: perfora un taco
const SPIN = ['brush', 'motor', 'gear', 'clutch', 'chuck', 'bit'];
const BLOCK = [5.0, 6.6];
function chips(g, u, push) {
  const parts = g.children.slice(3);
  parts.forEach((m, i) => {
    const t = ((u * 1.3 + i / parts.length) % 1);
    const a = i * 2.39;
    m.visible = push > 0.05;
    m.position.set(BLOCK[0] - 0.1 - t * 0.6, AY + Math.cos(a) * (0.2 + t * 1.2) - t * t * 1.6, Math.sin(a) * (0.2 + t * 1.0));
    m.rotation.set(t * 9 + i, i, t * 5);
  });
}
const finale = deviceFinale({
  demo: 6.5,
  look: [1.6, 3.2, 0],
  spin: 8,
  orbit: 6,
  show(L, tl, { u, done }) {
    if (!done && u >= 0) {
      const push0 = Math.max(0, Math.min(1, (u - 1.4) / 3.6));
      const dx0 = (BLOCK[0] - 4.85) * Math.min(1, (u - 0.4) / 1.0) * (u > 0.4 ? 1 : 0) + 1.1 * push0;
      const back0 = u > 5.6 ? Math.min(1, (u - 5.6) / 0.8) : 0;
      shiftWork(L, T(dx0 * (1 - back0) - 0.3 * back0, 0, 0));
    } else L._shift = null;
    const g = stageProp(L, 'drillBlock', (gg) => {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(BLOCK[1] - BLOCK[0], 1.8, 1.8), mat(MEC.wood));
      blk.position.set((BLOCK[0] + BLOCK[1]) / 2, AY, 0);
      gg.add(blk);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, AY - 0.9, 0.9), mat(MEC.steelD));
      st.position.set((BLOCK[0] + BLOCK[1]) / 2, (AY - 0.9) / 2, 0);
      const ft = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.2, 1.8), mat(MEC.dark));
      ft.position.set((BLOCK[0] + BLOCK[1]) / 2, 0.1, 0);
      gg.add(st, ft);
      for (let i = 0; i < 14; i++) gg.add(new THREE.Mesh(new THREE.TetrahedronGeometry(0.11), mat(0xe2b47c)));
    });
    if (done) { g.visible = false; spin(L, 'A', SPIN, A, X, 0); poseParts(L, 'A', ['trig'], new THREE.Matrix4()); L._shift = null; return; }
    g.visible = u > -0.6;
    if (u < 0) { chips(g, 0, 0); return; }
    const on = u > 0.4;
    poseParts(L, 'A', ['trig'], T(on ? -0.14 : 0, 0, 0));
    const w = on ? Math.min(40, (u - 0.4) * 30) : 0;
    tl.ang = ((tl.ang || 0) + w) % 360;
    // avanza hasta tocar el taco (la punta en x 4.85) y entra 1.1
    const push = Math.max(0, Math.min(1, (u - 1.4) / 3.6));
    spin(L, 'A', SPIN, A, X, tl.ang);
    chips(g, u, push * (u > 5.6 ? 0 : 1));
    const a = L.game.audio;
    if (a?.ok && on && u - (tl.h || 0) > 0.09) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.1, 'bandpass', 500 + w * 30 + push * 400, 1.5, (0.04 + push * 0.04) * (a.volume ?? 1), 0.09); }
  },
});

export const TALADRO = {
  id: 'mec-taladro',
  workshop: 'mecanica',
  order: 4,
  name: 'Taladro eléctrico',
  subtitle: 'Motor, transmisión y mandril dentro de la carcasa; gatillo, selector y batería con traba.',
  doneTitle: '¡TALADRO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Taladro eléctrico', root, zoom: 1.6,
      steps: [
        { id: 'board', name: 'Módulo de control', make: board, host: { part: 'root', socket: 'board' } },
        { id: 'trig', name: 'Gatillo', make: trigger, host: { part: 'board', socket: 'trig' } },
        { id: 'sel', name: 'Selector de giro', make: selector, host: { part: 'board', socket: 'sel' } },
        { id: 'led', name: 'Luz LED', make: led, host: { part: 'root', socket: 'led' } },
        { id: 'grip', name: 'Goma de la empuñadura', make: grip, host: { part: 'root', socket: 'grip' } },
        { id: 'fan', name: 'Ventilador', make: fan, host: { part: 'root', socket: 'fan' } },
        { id: 'brush', name: 'Escobillas', make: brush, host: { part: 'fan', socket: 'brush' } },
        { id: 'motor', name: 'Motor', make: motor, host: { part: 'brush', socket: 'motor' } },
        { id: 'gear', name: 'Transmisión', make: gearbox, host: { part: 'motor', socket: 'gear' } },
        { id: 'clutch', name: 'Anillo de torque', make: clutch, host: { part: 'gear', socket: 'clutch' } },
        { id: 'chuck', name: 'Mandril', make: chuck, host: { part: 'clutch', socket: 'chuck' } },
        { id: 'right', name: 'Carcasa derecha', make: right, host: { part: 'root', socket: 'right' } },
        { id: 'bat', name: 'Batería', make: battery, host: { part: 'root', socket: 'bat' } },
        { id: 'latch', name: 'Traba de la batería', make: latch, host: { part: 'bat', socket: 'latch' } },
        { id: 'ind', name: 'Indicador de carga', make: indicator, host: { part: 'bat', socket: 'ind' } },
        { id: 'bit', name: 'Broca', make: bit, host: { part: 'chuck', socket: 'bit' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'right' }],
  // la media carcasa derecha se atornilla sobre las paredes de la izquierda (donde hay material detrás)
  screwAt: { right: toLocal([-0.4, 4.71, -0.02], Z).xy([[-2.15, 4.45, 0.75, 0.09], [-2.15, 3.45, 0.75, 0.09], [0.9, 3.29, 0.75, 0.08], [-1.37, 2.4, 0.75, 0.09], [-1.6, 1.17, 0.75, 0.09], [0.3, 1.17, 0.75, 0.09]]) },
  toolOpts: {
    bit: { chuckKey: { at: toLocal([2.7, AY, 0], X).p3([1.85, AY, 0.47]), dir: toLocal([2.7, AY, 0], X).dir([0, 0, 1]) } }, // la llave entra por un agujero del mandril
  },
  finale,
  exploreMotor: 0,
  shots: { center: [0.6, 2.8, 0] },
  thumb: { yaw: 18, pitch: 8 },
};
void Z;
