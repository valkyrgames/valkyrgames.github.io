// ELECTRODOMÉSTICOS 7 — MICROONDAS
//
// Sobre la base: el motor del plato y la estructura de la cavidad (paredes, piso con su agujero,
// techo y marco frontal). Adentro: el eje, el aro con rodillos y el plato giratorio de vidrio. En el
// compartimiento de la derecha: magnetrón, transformador, ventilador y la placa de control. Después
// la lámpara, el panel frontal con pantalla, teclado, perilla y botón de apertura, la carcasa, dos
// bisagras, la puerta con su ventana y la manija, y las patas.
// Mecanismo real: la puerta gira sobre sus bisagras y se abre alejándose de su traba (probada).
//
// Marco U (se arma derecho, B = U): el piso en y = 0, el frente mira a +z, la bisagra a la izquierda.
//   cavidad x -2.8..0.85, piso y 1.0..1.5, techo 3.0..3.5 · marco z 1.75..2.25 · puerta z 2.25..2.75
//   compartimiento x 1.35..3.2 · carcasa x ±3.6, hasta y 4.1

import * as THREE from 'three';
import { ELEC, elecRoot, part, cablePart, box3, cyl, plateY, plateZ, rect, disc, X, Y, Z, NY, NZ, deviceFinale, lights, move, notes, poseParts, rotAbout, screen } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';
import { t } from '../../i18n.js';

const SILVER = 0xd8dee9, SILVERD = 0xaab3c5, BLACK = 0x2b2f3d;
const PL = [-0.95, 0];
const PIVOT = [-3.0, 0, 2.25];
const DOOR_SOCK = [1.1, 1.0];
const HINGES = [[-3.0, 0.59], [-3.0, 3.43]];

function base() {
  return elecRoot((b) => {
    box3(b, [-3.6, 3.6], [0, 0.5], [-2.5, 2.2], SILVERD, {
      r: 0.2,
      sockets: [
        { id: 'cavity', face: '+y', at: [-3.0, 0.5, 0], pattern: 'mono', s: 0.2 },
        { id: 'motor', face: '+y', at: [PL[0], 0.5, 0], pattern: 'quad', s: 0.3 },
        { id: 'mag', face: '+y', at: [2.3, 0.5, -0.8], pattern: 'key2', s: 0.35 },
        { id: 'tr', face: '+y', at: [2.3, 0.5, 0.75], pattern: 'quad', s: 0.3 },
        { id: 'panel', face: '+y', at: [2.3, 0.5, 2.0], pattern: 'mono', s: 0.2 },
        { id: 'cover', face: '+y', at: [3.42, 0.5, 0], pattern: 'mono', s: 0.18 },
        { id: 'fL', face: '-y', at: [-3.0, 0, -0.3], pattern: 'duo', s: 0.2 },
        { id: 'fR', face: '-y', at: [3.0, 0, -0.3], pattern: 'duo', s: 0.2 },
      ],
    });
    b.boss('cord', [2.6, 0.25, -2.5], NZ, X, 'mono', 0.18, SILVERD, { embed: 0.3, lift: 0.12 }); // salida del cable, atrás
  }, { name: 'Base', sym: 0 });
}

const motor = part([PL[0], 0.5, 0], Y, 'quad', 0.3, ELEC.steel, (b) => {
  box3(b, [-1.4, -0.5], [0.5, 1.0], [-0.45, 0.45], ELEC.steel, { r: 0.08, sockets: [{ id: 'shaft', face: '+y', at: [PL[0], 1.0, 0], pattern: 'quad', s: 0.22 }] });
}, 'Motor del plato');

const cavity = part([-3.0, 0.5, 0], Y, 'mono', 0.2, ELEC.white, (b) => {
  box3(b, [-3.2, -2.8], [0.5, 3.0], [-2.0, 1.75], ELEC.white, { r: 0.06, sockets: [{ id: 'ceil', face: '+y', at: [-3.0, 3.0, -0.6], pattern: 'mono', s: 0.18 }] });
  box3(b, [0.85, 1.35], [0.5, 3.0], [-2.0, 1.75], ELEC.white, {
    r: 0.06,
    sockets: [
      { id: 'fan', face: '+x', at: [1.35, 2.5, -0.8], pattern: 'mono', s: 0.25 },
      { id: 'pcb', face: '+x', at: [1.35, 2.5, 0.9], pattern: 'duo', s: 0.2 },
    ],
  });
  box3(b, [-2.82, 0.87], [0.5, 3.0], [-2.0, -1.6], ELEC.white, { r: 0.05, axis: 'z' });
  plateY(b, rect(-2.82, 0.87, -1.6, 1.75), [disc(0.32, PL[0], PL[1], 24), disc(0.2, -2.15, 0, 14)], 1.0, 1.5, ELEC.white, 0.03);
  box3(b, [-2.4, -1.9], [1.0, 1.5], [-0.25, 0.25], ELEC.white, { r: 0.04, sockets: [{ id: 'ring', face: '+y', at: [-2.15, 1.5, 0], pattern: 'mono', s: 0.2 }] });
  // marco frontal con tacos para la traba de la puerta y las bisagras
  const tabs = [[DOOR_SOCK[0], DOOR_SOCK[1], 'door', 'key3', 0.2], [HINGES[0][0], 1.0, 'hB', 'mono', 0.18], [HINGES[1][0], 3.2, 'hT', 'mono', 0.18]];
  // los zócalos, hechos en el marco mismo (antes: tacos metidos en agujeros, con un aro de más alrededor)
  plateZ(b, rect(-3.2, 1.35, 0.5, 3.6), [rect(-2.8, 0.85, 1.5, 3.0)], 1.75, 2.25, SILVER, 0.04, tabs.map(([x, y, id, pattern, s]) => ({ id, at: [x, y, 2.25], pattern, s })));
}, 'Estructura de la cavidad');

const shaft = part([PL[0], 1.0, 0], Y, 'quad', 0.22, ELEC.steel, (b) => {
  b.slab('y', disc(0.26, PL[0], -PL[1], 18), 1.0, 1.6, ELEC.steel, { bevel: 0.03, sockets: [{ id: 'plate', at: [PL[0], 1.6, 0], face: 'top', ref: X, pattern: 'tri', s: 0.2 }] });
}, 'Eje del plato', { sym: 90 });

const ring = part([-2.15, 1.5, 0], Y, 'mono', 0.2, BLACK, (b) => {
  b.tube('y', 1.0, 1.12, 1.52, 1.58, BLACK, { center: [PL[0], 0, 0], seg: 48 });
  box3(b, [-2.32, -2.0], [1.5, 1.58], [-0.12, 0.12], BLACK, { r: 0.03, bevel: 0.01, axis: 'y' });
  for (let i = 0; i < 3; i++) { const t = (i / 3) * Math.PI * 2 + Math.PI / 3; b.lathe('y', Array.from({ length: 7 }, (_, k) => { const a = -Math.PI / 2 + (k / 6) * Math.PI; return [Math.cos(a) * 0.07, 1.62 + Math.sin(a) * 0.07]; }), ELEC.steel, { seg: 10, center: [PL[0] + Math.cos(t) * 1.06, 0, Math.sin(t) * 1.06] }); }
}, 'Aro con rodillos');

const plate = part([PL[0], 1.6, 0], Y, 'tri', 0.2, 'glass', (b) => {
  cyl(b, 'y', 0.3, 1.6, 1.74, BLACK, [PL[0], 0, 0], 18);
  b.lathe('y', [[0.25, 1.7], [1.6, 1.7], [1.62, 1.78], [1.5, 1.79], [0.25, 1.76]], 'glass', { seg: 48, center: [PL[0], 0, 0] });
}, 'Plato giratorio', { sym: 120 });

const magnetron = part([2.3, 0.5, -0.8], Y, 'key2', 0.35, ELEC.steel, (b) => {
  box3(b, [1.6, 3.0], [0.5, 1.8], [-1.6, 0.0], ELEC.steel, { r: 0.08, axis: 'y' });
  for (let i = 0; i < 6; i++) box3(b, [1.65, 2.95], [0.7 + i * 0.18, 0.76 + i * 0.18], [0.0, 0.08], ELEC.steel, { r: 0.02, bevel: 0.01, axis: 'z' });
  cyl(b, 'y', 0.22, 1.8, 1.86, ELEC.copper, [2.3, 0, -0.8], 16);
}, 'Magnetrón');
const transformer = part([2.3, 0.5, 0.75], Y, 'quad', 0.3, 0x6f7a90, (b) => {
  box3(b, [1.7, 2.9], [0.5, 1.5], [0.25, 1.25], 0x6f7a90, { r: 0.06, axis: 'y' });
  cyl(b, 'x', 0.38, 1.85, 2.75, ELEC.copper, [0, 1.0, 0.75], 20);
}, 'Transformador');
const fan = part([1.35, 2.5, -0.8], X, 'mono', 0.25, BLACK, (b) => {
  box3(b, [1.35, 1.75], [1.9, 3.1], [-1.4, -0.2], BLACK, { r: 0.08, axis: 'x' });
  for (let i = 0; i < 5; i++) { const t = (i / 5) * Math.PI * 2; box3(b, [1.75, 1.8], [2.5 + Math.sin(t) * 0.35 - 0.06, 2.5 + Math.sin(t) * 0.35 + 0.06], [-0.8 + Math.cos(t) * 0.35 - 0.12, -0.8 + Math.cos(t) * 0.35 + 0.12], ELEC.steel, { r: 0.02, bevel: 0.01, axis: 'x' }); }
}, 'Ventilador interno', { ref: Y });
const pcb = part([1.35, 2.5, 0.9], X, 'duo', 0.2, ELEC.pcb, (b) => {
  box3(b, [1.35, 1.5], [1.9, 3.1], [0.4, 1.4], ELEC.pcb, { r: 0.04, axis: 'x' });
  box3(b, [1.5, 1.6], [2.3, 2.7], [0.6, 1.0], BLACK, { r: 0.02, bevel: 0.01, axis: 'x' });
}, 'Placa de control', { ref: Y });
const ceiling = part([-3.0, 3.0, -0.6], Y, 'mono', 0.18, ELEC.white, (b) => {
  box3(b, [-3.2, 1.35], [3.0, 3.5], [-2.0, 1.75], ELEC.white, { r: 0.05, sockets: [{ id: 'light', face: '+y', at: [-2.0, 3.5, -0.5], pattern: 'mono', s: 0.2 }] });
}, 'Techo de la cavidad');
const lamp = part([-2.0, 3.5, -0.5], Y, 'mono', 0.2, ELEC.white, (b) => {
  box3(b, [-2.3, -1.7], [3.5, 3.58], [-0.8, -0.2], 0xfff1a8, { r: 0.04, bevel: 0.01, axis: 'y' });
}, 'Lámpara');

const panel = part([2.3, 0.5, 2.0], Y, 'mono', 0.2, SILVER, (b) => {
  box3(b, [1.4, 3.2], [0.5, 3.58], [1.75, 2.25], SILVER, {
    r: 0.08,
    sockets: [
      { id: 'disp', face: '+z', at: [2.3, 3.0, 2.25], pattern: 'duo', s: 0.25 },
      { id: 'keys', face: '+z', at: [2.3, 2.1, 2.25], pattern: 'quad', s: 0.3 },
      { id: 'knob', face: '+z', at: [2.3, 1.25, 2.25], pattern: 'hex', s: 0.28 },
      { id: 'open', face: '+z', at: [2.3, 0.75, 2.25], pattern: 'duo', s: 0.15 },
    ],
  });
}, 'Panel frontal');
const display = part([2.3, 3.0, 2.25], Z, 'duo', 0.25, BLACK, (b) => {
  box3(b, [1.7, 2.9], [2.75, 3.25], [2.25, 2.35], 0x15182a, { r: 0.06, axis: 'z' });
}, 'Pantalla', { sym: 180 });
const keypad = part([2.3, 2.1, 2.25], Z, 'quad', 0.3, SILVERD, (b) => {
  box3(b, [1.75, 2.85], [1.6, 2.6], [2.25, 2.3], SILVERD, { r: 0.08, axis: 'z' });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) box3(b, [1.85 + c * 0.35, 2.1 + c * 0.35], [1.7 + r * 0.3, 1.92 + r * 0.3], [2.3, 2.38], ELEC.white, { r: 0.05, bevel: 0.02, axis: 'z' });
}, 'Teclado', { sym: 0 });
const knob = part([2.3, 1.25, 2.25], Z, 'hex', 0.28, SILVERD, (b) => {
  b.lathe('z', [[0, 2.25], [0.3, 2.25], [0.32, 2.32], [0.28, 2.55], [0, 2.58]], SILVERD, { seg: 30, center: [2.3, 1.25, 0] });
  box3(b, [2.26, 2.34], [1.32, 1.52], [2.5, 2.6], BLACK, { r: 0.02, bevel: 0.01, axis: 'z' });
}, 'Perilla', { sym: 0 });
const openBtn = part([2.3, 0.75, 2.25], Z, 'duo', 0.15, BLACK, (b) => {
  box3(b, [1.95, 2.65], [0.6, 0.9], [2.25, 2.4], BLACK, { r: 0.08, axis: 'z' });
}, 'Botón de apertura', { sym: 180 });

const cover = part([3.42, 0.5, 0], Y, 'mono', 0.18, SILVER, (b) => {
  box3(b, [3.25, 3.6], [0.5, 3.62], [-2.5, 2.2], SILVER, { r: 0.08, axis: 'x' });
  box3(b, [-3.6, -3.25], [0.5, 3.62], [-2.5, 2.2], SILVER, { r: 0.08, axis: 'x' });
  box3(b, [-3.27, 3.27], [0.5, 3.62], [-2.5, -2.05], SILVER, { r: 0.06, axis: 'z' });
  box3(b, [-3.6, 3.6], [3.6, 4.1], [-2.5, 2.2], SILVER, { r: 0.25, axis: 'y' });
  for (let i = 0; i < 7; i++) box3(b, [3.6, 3.64], [2.0, 3.2], [-1.9 + i * 0.25, -1.78 + i * 0.25], SILVERD, { r: 0.02, bevel: 0.01, axis: 'x' });
}, 'Carcasa');

const hinge = (i) => part([HINGES[i][0], i ? 3.2 : 1.0, 2.25], Z, 'mono', 0.18, ELEC.steel, (b) => {
  // una bisagra de verdad: la hoja atornillada al marco y el nudillo donde gira el perno de la puerta
  box3(b, [-3.2, -2.85], [i ? 3.0 : 0.76, i ? 3.42 : 1.24], [2.25, 2.36], ELEC.steel, { r: 0.04, axis: 'z' });
  box3(b, [-3.2, -2.85], i ? [3.3, 3.42] : [0.56, 0.68], [2.3, 2.42], ELEC.steel, { r: 0.03, axis: 'z' }); // el brazo hasta el nudillo
  cyl(b, 'y', 0.11, i ? 3.3 : 0.5, i ? 3.56 : 0.68, ELEC.steel, [PIVOT[0], 0, 2.42], 18); // nudillo, arriba / abajo de la puerta
}, i ? 'Bisagra superior' : 'Bisagra inferior');

const door = part([DOOR_SOCK[0], DOOR_SOCK[1], 2.25], Z, 'key3', 0.2, SILVER, (b) => {
  box3(b, [0.6, 1.35], [0.7, 3.3], [2.25, 2.75], SILVER, { r: 0.1, sockets: [{ id: 'handle', face: '+z', at: [1.0, 2.4, 2.75], pattern: 'mono', s: 0.2 }] });
  box3(b, [-2.8, -2.5], [0.7, 3.3], [2.25, 2.75], SILVER, { r: 0.1, axis: 'z' });
  box3(b, [-2.52, 0.62], [2.95, 3.3], [2.25, 2.75], SILVER, { r: 0.06, axis: 'z' });
  box3(b, [-2.52, 0.62], [0.7, 1.2], [2.25, 2.75], SILVER, { r: 0.06, axis: 'z' });
  box3(b, [-2.52, 0.62], [1.18, 2.97], [2.4, 2.55], 'glass', { r: 0.03, bevel: 0.01, axis: 'z' });
  box3(b, [-2.52, 0.62], [1.18, 2.97], [2.32, 2.36], 0x2b2f3d, { r: 0.01, bevel: 0.005, axis: 'z' });
  cyl(b, 'y', 0.09, 1.32, 2.92, ELEC.steel, [PIVOT[0], 0, 2.42], 12);
  box3(b, [-3.0, -2.78], [1.32, 2.92], [2.36, 2.48], ELEC.steel, { r: 0.02, bevel: 0.01, axis: 'y' });
}, 'Puerta');
const handle = part([1.0, 2.4, 2.75], Z, 'mono', 0.2, SILVERD, (b) => {
  box3(b, [0.85, 1.15], [1.4, 3.0], [2.95, 3.12], SILVERD, { r: 0.08, axis: 'y' });
  for (const y of [1.55, 2.85]) box3(b, [0.9, 1.1], [y - 0.1, y + 0.1], [2.75, 2.97], SILVERD, { r: 0.04, axis: 'z' });
}, 'Manija');
const foot = (sx) => part([sx * 3.0, 0, -0.3], NY, 'duo', 0.2, BLACK, (b) => {
  box3(b, [sx * 3.0 - 0.2, sx * 3.0 + 0.2], [-0.15, 0], [-2.2, 1.9], BLACK, { r: 0.06, axis: 'y' });
}, sx > 0 ? 'Pata derecha' : 'Pata izquierda', { sym: 180 });

// ----------------------------------------------------------------- cable de alimentación (sale por atrás de la base)
const FLOOR = -0.15, CR = 0.06;
const cord = cablePart([2.6, 0.25, -2.5], NZ, 'mono', 0.18, BLACK, [
  [2.6, 0.25, -2.72], [2.6, 0.15, -3.05], [2.7, FLOOR + CR, -3.5], [3.3, FLOOR + CR, -4.0], [4.4, FLOOR + CR, -4.15], [5.1, FLOOR + 0.15, -4.15],
], (b) => {
  b.lathe('z', [[0, -2.76], [0.1, -2.76], [0.15, -2.66], [0.2, -2.58], [0.2, -2.5], [0, -2.5]], BLACK, { seg: 20, center: [2.6, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: BLACK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismo: la puerta
const DOOR_PARTS = ['door'];
const openDoor = (L, k) => poseParts(L, 'A', DOOR_PARTS, rotAbout(PIVOT, Y, -95 * k));
function animate(L, deg) { openDoor(L, swing(deg)); }

// ----------------------------------------------------------------- cinemática: calienta y suena
function bowlProp(L) {
  let g = L.props?.bowl;
  if (!g) {
    g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.75, 0.45], [0.7, 0.47], [0.46, 0.06], [0, 0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 28), new THREE.MeshStandardMaterial({ color: 0xff8a3d, roughness: 0.4 }));
    const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.05, 24), new THREE.MeshStandardMaterial({ color: 0xffd23a, roughness: 0.4 }));
    soup.position.y = 0.38;
    g.add(bowl, soup);
    g.matrixAutoUpdate = false;
    L.prop('bowl', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 6.8,
  look: [-0.3, 1.9, 0.6],
  spin: 6,
  orbit: 3,
  show(L, tl, { u, done }) {
    const g = bowlProp(L);
    const glow = lights(L, 'mw-glow', [[-2.2, 2.5, 0.4], [-0.95, 2.6, -0.6], [0.2, 2.5, 0.4], [-1.5, 2.2, 1.2]].map((at) => ({ at, color: 0xffb24a, size: 2.8 })));
    const disp = screen(L, 'mw-disp', { at: [2.3, 3.0, 2.36], w: 1.1, h: 0.42, res: 96 });
    if (done) { openDoor(L, 0); poseParts(L, 'A', ['plate'], new THREE.Matrix4()); glow(0); disp(() => {}, 0, 0); g.visible = false; return; }
    // la puerta se cierra · se prende la luz · gira el plato · cuenta regresiva · ding ding ding
    openDoor(L, u < 0.3 ? 1 : Math.max(0, 1 - (u - 0.3) / 0.6));
    if (u < 0) { tl.cl = tl.go = false; tl.b = 0; tl.ang = 0; }
    if (u > 0.85 && !tl.cl) { tl.cl = true; L.game.audio.seatThunk?.(0.5); }
    const run = u > 1.2 && u < 5.4;
    tl.ang = (tl.ang || 0) + (run ? 40 / 60 : 0);
    const R = rotAbout([PL[0], 0, PL[1]], Y, tl.ang);
    poseParts(L, 'A', ['plate'], R);
    glow(run ? 0.55 + 0.05 * Math.sin(u * 10) : 0);
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    g.visible = true;
    g.matrix.copy(root.matrixWorld).multiply(R).multiply(new THREE.Matrix4().makeTranslation(PL[0], 1.79, PL[1] + 0.2));
    g.matrixWorldNeedsUpdate = true;
    const left = Math.max(0, Math.ceil(30 * (1 - (u - 1.2) / 4.2)));
    disp((c, W, H) => {
      c.fillStyle = '#0b0f1a'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#7dffb2'; c.font = `bold ${Math.round(H * 0.7)}px monospace`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(u < 1.2 ? '0:30' : u < 5.4 ? `0:${String(left).padStart(2, '0')}` : t('FIN'), W / 2, H / 2 + 1);
    }, u, u >= 0 ? 1 : 0);
    const a = L.game.audio;
    if (run && a?.ok && u - (tl.h || 0) > 0.2) { tl.h = u; a._noise(a.ctx.currentTime + 0.005, 0.24, 'lowpass', 260, 0.7, 0.04 * (a.volume ?? 1), 0.22); }
    if (u >= 5.4 && tl.b < 3 && u > 5.4 + tl.b * 0.35) { tl.b++; notes(L, [[0, 1760, 0.1, 0.25]]); }
  },
});

export const MICROONDAS = {
  id: 'apl-microondas',
  workshop: 'electrodomesticos',
  order: 7,
  name: 'Microondas',
  subtitle: 'Cavidad con plato giratorio, magnetrón y panel de control; la puerta gira sobre dos bisagras.',
  doneTitle: '¡MICROONDAS TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Microondas', root: base, zoom: 1.8,
      steps: [
        { id: 'motor', name: 'Motor del plato', make: motor, host: { part: 'root', socket: 'motor' } },
        { id: 'shaft', name: 'Eje del plato', make: shaft, host: { part: 'motor', socket: 'shaft' }, face: 0.85  }, // antes de la cavidad: con la cavidad puesta quedaba en el fondo de un pozo
        { id: 'cavity', name: 'Estructura de la cavidad', make: cavity, host: { part: 'root', socket: 'cavity' } },
        { id: 'ring', name: 'Aro con rodillos', make: ring, host: { part: 'cavity', socket: 'ring' } },
        { id: 'plate', name: 'Plato giratorio', make: plate, host: { part: 'shaft', socket: 'plate' } },
        { id: 'mag', name: 'Magnetrón', make: magnetron, host: { part: 'root', socket: 'mag' } },
        { id: 'tr', name: 'Transformador', make: transformer, host: { part: 'root', socket: 'tr' } },
        { id: 'fan', name: 'Ventilador interno', make: fan, host: { part: 'cavity', socket: 'fan' } },
        { id: 'pcb', name: 'Placa de control', make: pcb, host: { part: 'cavity', socket: 'pcb' } },
        { id: 'ceil', name: 'Techo de la cavidad', make: ceiling, host: { part: 'cavity', socket: 'ceil' } },
        { id: 'lamp', name: 'Lámpara', make: lamp, host: { part: 'ceil', socket: 'light' }, zoomMin: 0.55 },
        { id: 'panel', name: 'Panel frontal', make: panel, host: { part: 'root', socket: 'panel' } },
        { id: 'disp', name: 'Pantalla', make: display, host: { part: 'panel', socket: 'disp' } },
        { id: 'keys', name: 'Teclado', make: keypad, host: { part: 'panel', socket: 'keys' } },
        { id: 'knob', name: 'Perilla', make: knob, host: { part: 'panel', socket: 'knob' } },
        { id: 'open', name: 'Botón de apertura', make: openBtn, host: { part: 'panel', socket: 'open' } },
        { id: 'cover', name: 'Carcasa', make: cover, host: { part: 'root', socket: 'cover' }, upright: true, uprightYaw: -72, uprightTilt: 28 }, // mirada desde su costado: baja de arriba sin tapar la pantalla
        { id: 'hB', name: 'Bisagra inferior', make: hinge(0), host: { part: 'cavity', socket: 'hB' } },
        { id: 'hT', name: 'Bisagra superior', make: hinge(1), host: { part: 'cavity', socket: 'hT' } },
        { id: 'door', name: 'Puerta', make: door, host: { part: 'cavity', socket: 'door' }, uprightYaw: -60 },
        { id: 'handle', name: 'Manija', make: handle, host: { part: 'door', socket: 'handle' } },
        { id: 'fL', name: 'Pata izquierda', make: foot(-1), host: { part: 'root', socket: 'fL' } },
        { id: 'fR', name: 'Pata derecha', make: foot(1), host: { part: 'root', socket: 'fR' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'cover' }],
  // magnetrón y transformador, arriba en diagonal (lejos del ventilador y la placa que van encima);
  // ventilador y placa, en las esquinas de su cara; la carcasa, arriba atrás (sobre las paredes);
  // bisagras, dos tornillos cada una en su placa; la manija, en sus dos patas
  screwAt: {
    mag: [[0.5, 0.6], [-0.35, -0.65]], tr: [[-0.45, 0.35], [0.45, -0.35]],
    fan: [[-0.5, -0.5, 0.07], [0.5, 0.5, 0.07]], pcb: [[-0.5, -0.4, 0.06], [0.5, 0.4, 0.06]],
    cover: [[-6.72, 2.25], [-0.12, 2.25]],
    hB: [[-0.02, 0.14, 0.06], [-0.02, -0.14, 0.06]], hT: [[-0.02, 0.12, 0.06], [-0.02, -0.12, 0.06]],
    handle: [[0, -0.85, 0.07], [0, 0.45, 0.07]],
  },
  // el techo de la cavidad se remacha sobre las paredes de los costados
  rivetAt: { ceil: [[0, 1.0], [4.1, 1.0], [4.1, -2.0], [0, -2.0]] },
  toolOpts: { cord: { cable: { yaw: [150, 215], el: 40 } } },
  animate,
  crankRate: 80,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [-0.3, 2, 0.5] },
  thumb: { yaw: 22, pitch: 14 },
};
