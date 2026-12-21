// MECÁNICA 7 — AUTO A CONTROL REMOTO
//
// Sobre la base de la pista: el chasis apoyado en su soporte de arranque. En el chasis, los cuatro
// brazos de suspensión con sus amortiguadores y sus ruedas, el motor con su engranaje, la batería, el
// variador, el receptor, el servo con la barra de dirección y los paragolpes. La carrocería roja
// cierra todo y lleva el alerón y la antena. El control remoto se arma aparte (palancas, antena e
// interruptor) y se apoya en la base. Cinemática: el auto arranca, da una vuelta y vuelve a su lugar.
//
// Marco U (derecho): el auto mira a +x; ruedas girando alrededor de Z (centros en y = 0.9).

import * as THREE from 'three';
import { MEC, elecRoot, part, box3, cyl, X, Y, Z, NX, NY, NZ, deviceFinale, discSlab, tire, spin, poseParts, stageProp, mat, gear, rotAbout, toLocal } from './mkit.js';

const WY = 1.0, WRAD = 0.58, XW = [-1.5, 1.5];
const RED = MEC.red, DK = 0x26282f;

function base() {
  return elecRoot((b) => {
    box3(b, [-3.3, 3.3], [-0.16, 0.3], [-2.2, 4.1], 0x5a5f6e, {
      r: 0.2,
      sockets: [{ id: 'remote', face: '+y', at: [1.5, 0.3, 3.1], pattern: 'key2', s: 0.2 }],
    });
    box3(b, [-0.35, 0.35], [0.28, 0.88], [-0.35, 0.35], MEC.yellow, { r: 0.06, sockets: [{ id: 'car', face: '+y', at: [0, 0.88, 0], pattern: 'key2', s: 0.2 }] });
    for (let i = 0; i < 5; i++) b.box([-2.6 + i * 1.3, 0.31, -1.95], [0.7, 0.02, 0.14], MEC.white, 0.01);
    for (let i = 0; i < 5; i++) b.box([-2.6 + i * 1.3, 0.31, 2.1], [0.7, 0.02, 0.14], MEC.white, 0.01);
  }, { name: 'Base de la pista', sym: 0 });
}

// ----------------------------------------------------------------- chasis
const chassis = part([0, 0.88, 0], Y, 'key2', 0.2, DK, (b) => {
  box3(b, [-2.2, 2.2], [0.9, 1.36], [-0.44, 0.44], DK, {
    r: 0.08,
    sockets: [
      { id: 'bat', face: '+y', at: [-0.1, 1.36, -0.24], pattern: 'duo', s: 0.14 },
      { id: 'esc', face: '+y', at: [-0.55, 1.36, 0.24], pattern: 'mono', s: 0.12 },
      { id: 'rx', face: '+y', at: [0.55, 1.36, 0.24], pattern: 'mono', s: 0.12 },
      { id: 'servo', face: '+y', at: [1.25, 1.36, 0], pattern: 'duo', s: 0.12 },
      { id: 'motor', face: '+y', at: [-1.5, 1.36, 0], pattern: 'tri', s: 0.14 },
      { id: 'post', face: '+y', at: [0.1, 1.36, 0.0], pattern: 'mono', s: 0.08 },
    ].filter((s) => s.id !== 'post'),
  });
  for (const s of [-1, 1]) {
    for (const x of [-1.0, 0, 1.0]) box3(b, [x - 0.24, x + 0.24], [0.9, 1.3], s < 0 ? [-0.9, -0.46] : [0.46, 0.9], DK, { r: 0.04, axis: 'y' });
    XW.forEach((x, i) => box3(b, [x - 0.25, x + 0.25], [0.9, 1.36], s < 0 ? [-0.9, -0.44] : [0.44, 0.9], MEC.dark, {
      r: 0.05, sockets: [{ id: `arm${i}${s < 0 ? 'L' : 'R'}`, face: s < 0 ? '-z' : '+z', at: [x, 1.13, s * 0.9], pattern: 'mono', s: 0.12 }],
    }));
  }
  box3(b, [2.2, 2.66], [0.92, 1.34], [-0.45, 0.45], MEC.dark, { r: 0.06, sockets: [{ id: 'bF', face: '+x', at: [2.66, 1.13, 0], pattern: 'mono', s: 0.12 }] });
  box3(b, [-2.66, -2.2], [0.92, 1.34], [-0.45, 0.45], MEC.dark, { r: 0.06, sockets: [{ id: 'bR', face: '-x', at: [-2.66, 1.13, 0], pattern: 'mono', s: 0.12 }] });
  box3(b, [-0.3, 0.12], [1.36, 1.86], [-0.02, 0.16], MEC.steelD, { r: 0.03, sockets: [{ id: 'body', face: '+y', at: [-0.09, 1.86, 0.07], pattern: 'mono', s: 0.07 }] });
}, 'Chasis');

const arm = (i, s) => {
  const x = XW[i];
  const zz = (a, c) => (s < 0 ? [-c, -a] : [a, c]);
  return part([x, 1.13, s * 0.9], s < 0 ? NZ : Z, 'mono', 0.12, MEC.dark, (b) => {
    box3(b, [x - 0.22, x + 0.22], [0.66, 1.14], zz(0.92, 1.36), MEC.dark, { r: 0.05, sockets: [{ id: 'wheel', face: s < 0 ? '-z' : '+z', at: [x, WY, s * 1.36], pattern: 'tri', s: 0.12 }] });
    box3(b, [x - 0.15, x + 0.15], [1.14, 1.6], zz(1.0, 1.3), MEC.dark, { r: 0.04, sockets: [{ id: 'shock', face: '+y', at: [x, 1.6, s * 1.15], pattern: 'mono', s: 0.08 }] });
  }, 'Brazo de suspensión', { sym: 0 });
};
const wheel = (i, s) => {
  const x = XW[i];
  const z0 = s < 0 ? -1.9 : 1.36, z1 = s < 0 ? -1.36 : 1.9;
  return part([x, WY, s * 1.36], s < 0 ? NZ : Z, 'tri', 0.12, MEC.rubber, (b) => {
    discSlab(b, 'z', [x, WY, 0], 0.32, z0, z1, MEC.yellow, [], { n: 6 });
    tire(b, 'z', [x, WY, (z0 + z1) / 2], 0.3, WRAD, 0.27, MEC.rubber, { seg: 32, lugs: 14 });
    // tuerca de la rueda, afuera del cubo
    cyl(b, 'z', 0.13, s < 0 ? z0 - 0.12 : z1, s < 0 ? z0 : z1 + 0.12, MEC.steel, [x, WY, 0], 6);
  }, 'Rueda', { sym: 0 });
};
const shock = (i, s) => {
  const x = XW[i];
  return part([x, 1.6, s * 1.15], Y, 'mono', 0.08, MEC.yellow, (b) => {
    const A = [x, 1.62, s * 1.12], B = [x, 1.76, s * 0.66];
    b.pipe([A, B], 0.07, MEC.steel, { seg: 2, radial: 10 });
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, a = t * 6 * Math.PI * 2;
      const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
      pts.push([A[0] + d[0] * t + Math.cos(a) * 0.12, A[1] + d[1] * t + Math.sin(a) * 0.12 * 0.9, A[2] + d[2] * t + Math.sin(a) * 0.12 * 0.4]);
    }
    b.pipe(pts, 0.025, MEC.red, { seg: 80, radial: 5 });
  }, 'Amortiguador', { sym: 0 });
};

const motor = part([-1.5, 1.36, 0], Y, 'tri', 0.14, MEC.steelD, (b) => {
  box3(b, [-1.75, -1.25], [1.36, 1.445], [-0.4, 0.4], MEC.dark, { r: 0.03, axis: 'y' });
  discSlab(b, 'z', [-1.5, 1.66, 0], 0.22, -0.32, 0.32, MEC.steelD, [{ id: 'gear', at: [-1.5, 1.66, -0.32], face: 'bottom', pattern: 'mono', s: 0.08 }]);
  for (let k = 0; k < 4; k++) b.tube('z', 0.22, 0.24, -0.25 + k * 0.15, -0.2 + k * 0.15, MEC.orange, { center: [-1.5, 1.66, 0], seg: 24 });
}, 'Motor', { sym: 120 });
const spur = part([-1.5, 1.66, -0.32], NZ, 'mono', 0.08, MEC.white, (b) => {
  gear(b, 'z', [-1.5, 1.66, 0], 0.17, 14, -0.42, -0.34, MEC.white);
}, 'Engranaje del motor', { sym: 0 });
const battery = part([-0.1, 1.36, -0.24], Y, 'duo', 0.14, MEC.blue, (b) => {
  box3(b, [-1.05, 0.85], [1.36, 1.7], [-0.42, -0.04], MEC.blue, { r: 0.08, axis: 'x' });
  box3(b, [-0.4, 0.2], [1.6, 1.71], [-0.38, -0.08], MEC.yellow, { r: 0.02, bevel: 0.01, axis: 'y' });
}, 'Batería', { sym: 180 });
const esc = part([-0.55, 1.36, 0.24], Y, 'mono', 0.12, MEC.green, (b) => {
  box3(b, [-0.95, -0.7], [1.36, 1.66], [0.06, 0.42], MEC.green, { r: 0.05, axis: 'y' });
  box3(b, [-0.7, -0.45], [1.36, 1.5], [0.08, 0.4], MEC.steel, { r: 0.03, axis: 'y' });
  for (let k = 0; k < 4; k++) box3(b, [-0.9 + k * 0.06, -0.87 + k * 0.06], [1.66, 1.76], [0.1, 0.38], MEC.steelD, { r: 0.005, bevel: 0.004, axis: 'y' });
}, 'Variador', { sym: 0 });
const rx = part([0.55, 1.36, 0.24], Y, 'mono', 0.12, MEC.dark, (b) => {
  box3(b, [0.3, 0.8], [1.36, 1.62], [0.06, 0.42], MEC.dark, { r: 0.05, axis: 'y' });
  b.box([0.55, 1.63, 0.24], [0.3, 0.02, 0.2], MEC.yellow, 0.01);
}, 'Receptor', { sym: 0 });
const servo = part([1.25, 1.36, 0], Y, 'duo', 0.12, MEC.dark, (b) => {
  box3(b, [1.0, 1.46], [1.36, 1.7], [-0.32, 0.32], MEC.dark, { r: 0.05, sockets: [{ id: 'link', face: '+x', at: [1.46, 1.53, 0], pattern: 'mono', s: 0.08 }] });
}, 'Servo de dirección', { sym: 180 });
const link = part([1.46, 1.53, 0], X, 'mono', 0.08, MEC.steel, (b) => {
  box3(b, [1.48, 1.62], [1.46, 1.6], [-0.06, 0.06], MEC.white, { r: 0.02, axis: 'x' });
  b.pipe([[1.58, 1.53, -0.8], [1.58, 1.53, 0.8]], 0.04, MEC.steel, { seg: 2, radial: 8 });
}, 'Barra de dirección', { sym: 0 });
const bumper = (s) => part([s * 2.66, 1.13, 0], s > 0 ? X : NX, 'mono', 0.12, MEC.dark, (b) => {
  const xs = s > 0 ? [2.68, 2.98] : [-2.98, -2.68];
  box3(b, xs, [0.8, 1.45], [-1.1, 1.1], MEC.dark, { r: 0.12, axis: 'x' });
  if (s > 0) for (const z of [-0.7, 0.7]) b.box([2.99, 1.25, z], [0.04, 0.16, 0.3], 0xfff6c8, 0.02);
  else for (const z of [-0.7, 0.7]) b.box([-2.99, 1.25, z], [0.04, 0.12, 0.3], MEC.red, 0.02);
}, s > 0 ? 'Paragolpes delantero' : 'Paragolpes trasero', { sym: 0 });

const BODYY = 1.9;
const body = part([-0.09, 1.86, 0.07], Y, 'mono', 0.07, RED, (b) => {
  b.prism('y', [[0.85, 1.33], [2.35, 1.1], [2.45, 0], [2.35, -1.1], [0.85, -1.33]].map(([x, z]) => [x, -z]), BODYY, BODYY + 0.12, RED, 0.05);
  b.prism('y', [[-2.4, 1.33], [-1.0, 1.33], [-1.0, -1.33], [-2.4, -1.33]].map(([x, z]) => [x, -z]), BODYY, BODYY + 0.12, RED, 0.05);
  for (const s of [-1, 1]) box3(b, [-0.95, 0.85], [1.1, BODYY + 0.1], s < 0 ? [-1.33, -1.24] : [1.24, 1.33], RED, { r: 0.04, axis: 'z' });
  // cabina: techo, parabrisas y luneta
  box3(b, [-1.0, 0.85], [BODYY, BODYY + 0.6], [-0.95, 0.95], RED, { r: 0.1, sockets: [{ id: 'wing', face: '-x', at: [-1.0, BODYY + 0.38, 0], pattern: 'mono', s: 0.1 }] });
  b.prism('z', [[0.85, BODYY + 0.05], [1.35, BODYY + 0.1], [0.75, BODYY + 0.55]], -0.85, 0.85, 0x1d2a44, 0.04);
  for (const s of [-1, 1]) box3(b, [-0.8, 0.65], [BODYY + 0.18, BODYY + 0.48], s < 0 ? [-0.97, -0.95] : [0.95, 0.97], 0x1d2a44, { r: 0.03, bevel: 0.01, axis: 'z' });
  box3(b, [-0.55, 0.25], [BODYY + 0.6, BODYY + 1.06], [-0.32, 0.32], MEC.white, { r: 0.08, sockets: [{ id: 'ant', face: '+y', at: [-0.15, BODYY + 1.06, 0], pattern: 'mono', s: 0.06 }] });
  b.prism('y', [[0.9, 0.1], [2.4, 0.1], [2.4, -0.1], [0.9, -0.1]], BODYY + 0.12, BODYY + 0.13, MEC.white, 0.01);
  // tapa del soporte central
  box3(b, [-0.3, 0.12], [1.88, BODYY], [-0.02, 0.16], RED, { r: 0.02, bevel: 0.01, axis: 'y' });
}, 'Carrocería', { sym: 0 });
const wing = part([-1.0, BODYY + 0.38, 0], NX, 'mono', 0.1, RED, (b) => {
  for (const s of [-1, 1]) b.pipe([[-1.02, BODYY + 0.38, s * 0.45], [-1.7, BODYY + 0.6, s * 0.6], [-2.2, BODYY + 0.92, s * 0.6]], 0.05, MEC.dark, { seg: 10, radial: 8 });
  b.prism('z', [[-2.75, BODYY + 0.95], [-1.9, BODYY + 0.95], [-1.95, BODYY + 1.06], [-2.75, BODYY + 1.1]], -1.25, 1.25, RED, 0.03);
  for (const s of [-1, 1]) b.prism('z', [[-2.8, BODYY + 0.75], [-1.85, BODYY + 0.85], [-1.85, BODYY + 1.2], [-2.8, BODYY + 1.25]], s < 0 ? -1.3 : 1.25, s < 0 ? -1.25 : 1.3, MEC.white, 0.02);
}, 'Alerón', { sym: 0 });
const antenna = part([-0.15, BODYY + 1.06, 0], Y, 'mono', 0.06, MEC.dark, (b) => {
  b.pipe([[-0.15, BODYY + 1.06, 0], [-0.25, BODYY + 2.1, 0]], 0.03, MEC.dark, { seg: 2, radial: 6 });
  b.lathe('y', [[0, BODYY + 2.08], [0.06, BODYY + 2.1], [0, BODYY + 2.16]], MEC.red, { seg: 10, center: [-0.25, 0, 0] });
}, 'Antena', { sym: 0 });

// ----------------------------------------------------------------- control remoto (subconjunto)
const RC = { x: [0.5, 2.5], z: [2.55, 3.65], y: [0.3, 0.76] };
const remoteRoot = () => elecRoot((b) => {
  box3(b, RC.x, RC.y, RC.z, MEC.dark, {
    r: 0.14,
    sockets: [
      { id: 'stL', face: '+y', at: [0.95, 0.76, 3.1], pattern: 'mono', s: 0.08 },
      { id: 'stR', face: '+y', at: [2.05, 0.76, 3.1], pattern: 'mono', s: 0.08 },
      { id: 'ant', face: '+y', at: [2.3, 0.76, 2.75], pattern: 'mono', s: 0.06 },
      { id: 'sw', face: '+y', at: [1.5, 0.76, 2.8], pattern: 'mono', s: 0.06 },
    ],
  });
  b.box([1.5, 0.77, 3.35], [0.5, 0.02, 0.3], 0x1d2a44, 0.01);
}, { name: 'Control remoto', sym: 0 }, [{ id: 'mount', at: [1.5, 0.3, 3.1], n: [0, 1, 0], ref: X, pattern: 'key2', s: 0.2, color: MEC.dark }]);
const stick = (x, name) => part([x, 0.76, 3.1], Y, 'mono', 0.08, MEC.red, (b) => {
  b.lathe('y', [[0, 0.76], [0.24, 0.76], [0.2, 0.84], [0, 0.86]], MEC.steelD, { seg: 18, center: [x, 0, 3.1] });
  cyl(b, 'y', 0.05, 0.84, 1.18, MEC.steel, [x, 0, 3.1], 8);
  b.lathe('y', [[0, 1.16], [0.12, 1.18], [0.12, 1.3], [0, 1.34]], MEC.red, { seg: 14, center: [x, 0, 3.1] });
}, name, { sym: 0 });
const rcAnt = part([2.3, 0.76, 2.75], Y, 'mono', 0.06, MEC.steel, (b) => {
  b.pipe([[2.3, 0.76, 2.75], [2.3, 2.0, 2.75]], 0.035, MEC.steel, { seg: 2, radial: 6 });
  b.lathe('y', [[0, 1.98], [0.06, 2.0], [0, 2.06]], MEC.dark, { seg: 8, center: [2.3, 0, 2.75] });
}, 'Antena del control', { sym: 0 });
const rcSwitch = part([1.5, 0.76, 2.8], Y, 'mono', 0.06, MEC.yellow, (b) => {
  box3(b, [1.38, 1.62], [0.76, 0.84], [2.7, 2.9], MEC.white, { r: 0.03, axis: 'y' });
  box3(b, [1.43, 1.5], [0.84, 0.96], [2.76, 2.84], MEC.yellow, { r: 0.02, axis: 'y' });
}, 'Interruptor', { sym: 0 });
const REMOTE = {
  id: 'R', name: 'Control remoto', root: remoteRoot, mount: { part: 'root', plug: 'mount' }, show: { dir: [0.5, 0.8, 1] }, showDur: 1.6, zoom: 1.3,
  steps: [
    { id: 'stL', name: 'Palanca de aceleración', make: stick(0.95, 'Palanca de aceleración'), host: { part: 'root', socket: 'stL' } },
    { id: 'stR', name: 'Palanca de dirección', make: stick(2.05, 'Palanca de dirección'), host: { part: 'root', socket: 'stR' } },
    { id: 'ant', name: 'Antena del control', make: rcAnt, host: { part: 'root', socket: 'ant' } },
    { id: 'sw', name: 'Interruptor', make: rcSwitch, host: { part: 'root', socket: 'sw' } },
  ],
};

// ----------------------------------------------------------------- cinemática: una vuelta a la pista
const LOOP_R = 4.6;
const WHEELS = [];
XW.forEach((x, i) => ['L', 'R'].forEach((s) => WHEELS.push({ id: `w${i}${s}`, c: [x, WY, (s === 'L' ? -1 : 1) * 1.63], front: i === 1 })));
function trackProp(g) {
  const road = new THREE.Mesh(new THREE.RingGeometry(LOOP_R - 1.5, LOOP_R + 1.5, 72), mat(0x4b4f5c, { side: THREE.DoubleSide }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.37, LOOP_R);
  g.add(road);
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.12), mat(MEC.white));
    d.position.set(Math.sin(t) * LOOP_R, 0.38, LOOP_R - Math.cos(t) * LOOP_R);
    d.rotation.y = -t;
    g.add(d);
  }
}
function carPose(L, phi, dist, steer) {
  const P = [LOOP_R * Math.sin(phi), 0, LOOP_R - LOOP_R * Math.cos(phi)];
  const M = new THREE.Matrix4().makeTranslation(P[0], 0, P[2]).multiply(new THREE.Matrix4().makeRotationY(-phi));
  poseParts(L, 'A', ['ch'], M);
  const deg = (-dist / WRAD) * (180 / Math.PI);
  for (const w of WHEELS) {
    let pre = M.clone();
    if (w.front) pre = pre.multiply(rotAbout(w.c, Y, -steer));
    spin(L, 'A', [w.id], w.c, Z, deg, pre);
  }
}
const finale = deviceFinale({
  demo: 7,
  look: [0, 0.8, 2.6],
  spin: 10,
  orbit: 5,
  camMargin: 0.9,
  show(L, tl, { u, done }) {
    const g = stageProp(L, 'track', trackProp);
    if (done) { g.visible = false; carPose(L, 0, 0, 0); poseParts(L, 'R', ['stL', 'stR'], new THREE.Matrix4()); return; }
    g.visible = u > -0.5;
    if (u < 0) return;
    // 0..0.6 se prende; 0.6..6.4 da la vuelta (arranca y frena suave)
    const k = Math.max(0, Math.min(1, (u - 0.6) / 5.8));
    const e = k * k * (3 - 2 * k);
    const phi = e * Math.PI * 2;
    const steer = 34 * Math.min(1, k * 8, (1 - k) * 8);
    carPose(L, phi, phi * LOOP_R, steer);
    // las palancas del control acompañan
    const tilt = u > 0.6 && u < 6.4 ? 1 : 0;
    poseParts(L, 'R', ['stL'], rotAbout([0.95, 0.8, 3.1], X, -14 * tilt));
    poseParts(L, 'R', ['stR'], rotAbout([2.05, 0.8, 3.1], Z, (steer / 34) * 14));
    const a = L.game.audio;
    if (a?.ok && u > 0.6 && u < 6.4 && u - (tl.h || 0) > 0.07) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.08, 'bandpass', 600 + 900 * Math.sin(k * Math.PI), 2, 0.05 * (a.volume ?? 1), 0.07); }
  },
});

const steps = [
  { id: 'ch', name: 'Chasis', make: chassis, host: { part: 'root', socket: 'car' } },
];
XW.forEach((_, i) => ['L', 'R'].forEach((s) => {
  const sg = s === 'L' ? -1 : 1;
  steps.push(
    { id: `a${i}${s}`, name: 'Brazo de suspensión', make: arm(i, sg), host: { part: 'ch', socket: `arm${i}${s}` } },
    { id: `w${i}${s}`, name: 'Rueda', make: wheel(i, sg), host: { part: `a${i}${s}`, socket: 'wheel' } },
    { id: `s${i}${s}`, name: 'Amortiguador', make: shock(i, sg), host: { part: `a${i}${s}`, socket: 'shock' } },
  );
}));
steps.push(
  { id: 'motor', name: 'Motor', make: motor, host: { part: 'ch', socket: 'motor' } },
  { id: 'spur', name: 'Engranaje del motor', make: spur, host: { part: 'motor', socket: 'gear' } },
  { id: 'bat', name: 'Batería', make: battery, host: { part: 'ch', socket: 'bat' } },
  { id: 'esc', name: 'Variador', make: esc, host: { part: 'ch', socket: 'esc' } },
  { id: 'rx', name: 'Receptor', make: rx, host: { part: 'ch', socket: 'rx' } },
  { id: 'servo', name: 'Servo de dirección', make: servo, host: { part: 'ch', socket: 'servo' } },
  { id: 'link', name: 'Barra de dirección', make: link, host: { part: 'servo', socket: 'link' } },
  { id: 'bF', name: 'Paragolpes delantero', make: bumper(1), host: { part: 'ch', socket: 'bF' } },
  { id: 'bR', name: 'Paragolpes trasero', make: bumper(-1), host: { part: 'ch', socket: 'bR' } },
  { id: 'body', name: 'Carrocería', make: body, host: { part: 'ch', socket: 'body' } },
  { id: 'wing', name: 'Alerón', make: wing, host: { part: 'body', socket: 'wing' } },
  { id: 'ant', name: 'Antena', make: antenna, host: { part: 'body', socket: 'ant' } },
  { id: 'remote', name: 'Control remoto', sub: REMOTE, host: { part: 'root', socket: 'remote' } },
);

export const AUTO_RC = {
  id: 'mec-auto-rc',
  workshop: 'mecanica',
  order: 7,
  name: 'Auto a control remoto',
  subtitle: 'Chasis con suspensión, motor, batería, electrónica y dirección; carrocería con alerón y su control.',
  doneTitle: '¡AUTO TERMINADO!',
  assemblies: [{ id: 'A', tag: 'A', name: 'Auto a control remoto', root: base, zoom: 1.6, steps }],
  xray: [{ asm: 'A', part: 'body' }],
  // servo y paragolpes atornillados; la tuerca de cada rueda se aprieta con la llave
  screwAt: {
    servo: toLocal([1.25, 1.36, 0], Y).xy([[1.12, 1.7, -0.2, 0.06], [1.38, 1.7, 0.2, 0.06]]),
    bF: toLocal([2.66, 1.13, 0], X).xy([[2.98, 1.0, -0.3, 0.07], [2.98, 1.0, 0.3, 0.07]]),
    bR: toLocal([-2.66, 1.13, 0], NX).xy([[-2.98, 1.0, -0.3, 0.07], [-2.98, 1.0, 0.3, 0.07]]),
  },
  toolOpts: Object.fromEntries(XW.flatMap((_, i) => ['L', 'R'].map((sd) => [`w${i}${sd}`, { wrench: { r: 0.13, h: 0.6 } }]))),
  finale,
  exploreMotor: 0,
  shots: { center: [0, 1.2, 0.8] },
  thumb: { yaw: 30, pitch: 16 },
};
void NY;
