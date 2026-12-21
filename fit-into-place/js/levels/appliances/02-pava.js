// ELECTRODOMÉSTICOS 2 — PAVA ELÉCTRICA
//
// Una pava de acero: base de alimentación con su LED, contactos del centro, el recipiente, la
// resistencia en el fondo, el indicador de agua, el asa con su interruptor, el pico y la tapa (que
// se traba en el pico) con su botón.
// Mecanismo real: la tapa gira sobre una bisagra atrás y se abre alejándose de su zócalo del pico
// (level-collide la prueba abierta en siete ángulos).
//
// Marco U (se arma derecha, B = U): el piso en y = 0, el pico mira a +x, el indicador a +z.
//   base y 0..0.5 (r 2.1) · contactos 0.5..1.0 · recipiente fondo 1.0..1.5, pared r 1.6..1.8 hasta 4.6
//   tapa y 4.62..5.12 · bisagra de la tapa en (x -1.9, y 4.62)

import * as THREE from 'three';
import { ELEC, elecRoot, part, beadPart, cablePart, box3, cyl, disc, X, Y, Z, NX, deviceFinale, lights, move, notes, smooth, screen } from '../electronics/kit.js';
import { swing } from '../carpentry/wood.js';

const STEEL = 0xd8dee9, STEELD = 0xaab3c5, BLACK = 0x2b2f3d, BLUE = 0x3fa9ff;
const R = { in: 1.6, out: 1.8, top: 4.6 };
const LID = { y0: 4.62, y1: 5.12, r: 1.78 };
const HINGE = [-1.9, LID.y0, 0];
const SPOUT = { x0: 1.96, y: 3.6 };
const LIDPLUG = [2.28, 4.3, 0];

function base() {
  return elecRoot((b) => {
    b.slab('y', disc(2.1, 0, 0, 56), 0, 0.5, BLACK, { bevel: 0.12, sockets: [{ id: 'con', at: [0, 0.5, 0], face: 'top', ref: X, pattern: 'quad', s: 0.45 }] });
    b.boss('led', [2.12, 0.25, 0.0], X, Y, 'mono', 0.18, BLACK, { embed: 0.3 });
    b.boss('cord', [-2.12, 0.25, 0.0], NX, Y, 'mono', 0.18, BLACK, { embed: 0.3, lift: 0.12 });
  }, { name: 'Base de alimentación', sym: 0 });
}

const contacts = part([0, 0.5, 0], Y, 'quad', 0.45, ELEC.steel, (b) => {
  b.slab('y', disc(0.6, 0, 0, 32), 0.5, 1.0, ELEC.steel, { bevel: 0.04, sockets: [{ id: 'body', at: [0, 1.0, 0], face: 'top', ref: X, pattern: 'key2', s: 0.4 }] });
  b.tube('y', 0.62, 0.75, 0.5, 0.62, ELEC.copper, { seg: 32 });
}, 'Contactos', { sym: 90 });

const body = part([0, 1.0, 0], Y, 'key2', 0.4, STEEL, (b) => {
  b.slab('y', disc(R.out, 0, 0, 56), 1.0, 1.5, STEELD, { bevel: 0.08, sockets: [{ id: 'coil', at: [0, 1.5, 0], face: 'top', ref: X, pattern: 'tri', s: 0.35 }] });
  b.tube('y', R.in, R.out, 1.48, R.top, STEEL, { seg: 56 });
  b.boss('handle', [-1.96, 3.9, 0], NX, Y, 'key3', 0.3, STEELD, { embed: 0.3 });
  b.boss('spout', [SPOUT.x0, SPOUT.y, 0], X, Y, 'duo', 0.3, STEELD, { embed: 0.3 });
  b.boss('gauge', [0, 2.9, 1.95], Z, X, 'mono', 0.25, STEELD, { embed: 0.3 });
  b.tube('y', R.out - 0.01, R.out + 0.04, 1.5, 1.62, BLACK, { seg: 56 });
}, 'Recipiente', { sym: 0 });

const coil = part([0, 1.5, 0], Y, 'tri', 0.35, ELEC.copper, (b) => {
  cyl(b, 'y', 0.42, 1.5, 1.62, ELEC.steel, [0, 0, 0], 24);
  const pts = [];
  for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2; pts.push([Math.cos(t) * 1.05, 1.62, Math.sin(t) * 1.05]); }
  b.pipe(pts, 0.08, ELEC.copper, { seg: 96, radial: 10 });
  for (const t of [0, Math.PI]) b.pipe([[Math.cos(t) * 0.4, 1.58, Math.sin(t) * 0.4], [Math.cos(t) * 1.0, 1.6, Math.sin(t) * 1.0]], 0.06, ELEC.copper, { seg: 4, radial: 8 });
}, 'Resistencia', { sym: 120 });

// el visor se sella con un cordón de silicona alrededor del vidrio (herramienta 'seal')
const GLASS = { x: 0.2, y0: 1.9, y1: 4.1 }, SEAL_R = 0.035;
const sealLoop = (() => {
  const x = GLASS.x + 0.025, y0 = GLASS.y0 - 0.025, y1 = GLASS.y1 + 0.025, c = 0.07, z = 2.1 + SEAL_R * 0.6, pts = [];
  const corner = (cx, cy, a0) => { for (let k = 0; k <= 3; k++) { const a = a0 + (k / 3) * (Math.PI / 2); pts.push([cx + Math.cos(a) * c, cy + Math.sin(a) * c, z]); } };
  corner(x - c, y0 + c, -Math.PI / 2); corner(x - c, y1 - c, 0); corner(-x + c, y1 - c, Math.PI / 2); corner(-x + c, y0 + c, Math.PI);
  return pts;
})();
const gauge = beadPart([0, 2.9, 1.95], Z, 'mono', 0.25, BLACK, (b) => {
  box3(b, [-0.32, 0.32], [1.75, 4.25], [1.95, 2.1], BLACK, { r: 0.12, axis: 'z' });
  box3(b, [-GLASS.x, GLASS.x], [GLASS.y0, GLASS.y1], [2.07, 2.18], 'glass', // el vidrio entra un poco en el marco (al ras, a través del vidrio titilaba)
    { r: 0.08, bevel: 0.02, axis: 'z' });
  for (let i = 0; i < 4; i++) box3(b, [0.265, 0.31], [2.2 + i * 0.5, 2.24 + i * 0.5], [2.1, 2.13], ELEC.white, { r: 0.01, bevel: 0.005, axis: 'z' });
}, 'Indicador de agua', { bead: sealLoop, up: Z, r: SEAL_R, closed: true });

const handle = part([-1.96, 3.9, 0], NX, 'key3', 0.3, BLACK, (b) => {
  box3(b, [-2.75, -1.96], [3.55, 4.35], [-0.32, 0.32], BLACK, { r: 0.2, sockets: [{ id: 'sw', face: '+y', at: [-2.35, 4.35, 0], pattern: 'duo', s: 0.22 }] });
  box3(b, [-3.05, -2.62], [1.9, 4.2], [-0.3, 0.3], BLACK, { r: 0.18, axis: 'y' });
  box3(b, [-2.9, -1.95], [1.85, 2.3], [-0.28, 0.28], BLACK, { r: 0.16, axis: 'x' });
}, 'Asa');

const switchPart = part([-2.35, 4.35, 0], Y, 'duo', 0.22, ELEC.white, (b) => {
  box3(b, [-2.6, -2.1], [4.35, 4.5], [-0.2, 0.2], ELEC.white, { r: 0.06, axis: 'y' });
  box3(b, [-2.55, -2.35], [4.5, 4.6], [-0.14, 0.14], BLUE, { r: 0.04, bevel: 0.02, axis: 'y' });
}, 'Interruptor', { sym: 180 });

const spout = part([SPOUT.x0, SPOUT.y, 0], X, 'duo', 0.3, STEEL, (b) => {
  box3(b, [SPOUT.x0, 2.62], [3.4, 4.3], [-0.38, 0.38], STEEL, { r: 0.14, sockets: [{ id: 'lid', face: '+y', at: [LIDPLUG[0], 4.3, 0], pattern: 'mono', s: 0.22 }] });
  b.lathe('x', [[0.32, 2.58], [0.36, 2.58], [0.24, 3.15], [0.2, 3.15]], STEEL, { seg: 24, center: [0, 4.05, 0] });
}, 'Pico');

const lid = part(LIDPLUG, Y, 'mono', 0.22, STEEL, (b) => {
  b.slab('y', disc(LID.r, 0, 0, 56), LID.y0, LID.y1, STEEL, { bevel: 0.1, sockets: [{ id: 'btn', at: [0, LID.y1, 0], face: 'top', ref: X, pattern: 'tri', s: 0.3 }] });
  box3(b, [1.86, 2.58], [4.3, LID.y0 + 0.25], [-0.26, 0.26], STEEL, { r: 0.08, axis: 'y' });
  cyl(b, 'z', 0.1, -0.5, 0.5, STEELD, [-1.85, LID.y0 + 0.08, 0], 12); // nudillo de la bisagra
}, 'Tapa', { sym: 0 });

const lidBtn = part([0, LID.y1, 0], Y, 'tri', 0.3, BLACK, (b) => {
  b.lathe('y', [[0, LID.y1], [0.45, LID.y1], [0.45, LID.y1 + 0.18], [0.3, LID.y1 + 0.28], [0, LID.y1 + 0.3]], BLACK, { seg: 28 });
}, 'Botón de la tapa', { sym: 120 });

const led = part([2.12, 0.25, 0], X, 'mono', 0.18, BLUE, (b) => {
  box3(b, [2.12, 2.22], [0.12, 0.38], [-0.35, 0.35], 0x8fd4ff, { r: 0.06, bevel: 0.02, axis: 'x' });
}, 'LED');

// ----------------------------------------------------------------- cable de alimentación (sale de la base, por atrás del asa)
const CR = 0.06;
const cord = cablePart([-2.12, 0.25, 0], NX, 'mono', 0.18, BLACK, [
  [-2.36, 0.25, 0], [-2.7, 0.18, 0.02], [-3.05, CR, -0.15], [-3.35, CR, -0.9], [-3.3, CR, -1.9], [-3.25, 0.15, -2.6],
], (b) => {
  b.lathe('x', [[0, -2.38], [0.1, -2.38], [0.15, -2.28], [0.2, -2.2], [0.2, -2.12], [0, -2.12]], BLACK, { seg: 20, center: [0, 0.25, 0] });
}, 'Cable de alimentación', { r: CR, head: [0.36, 0.22, 0.34], headColor: BLACK, plug: true, strip: { w: 0.55, h: 0.3, l: 1.7 } });

// ----------------------------------------------------------------- mecanismo: la tapa se abre
const openLid = (L, k) => move(L, 'A', 'lid', HINGE, Z, 72 * k, 0);
function animate(L, deg) { openLid(L, swing(deg)); }

// ----------------------------------------------------------------- cinemática: hierve y se apaga
const STEAM = [];
for (let i = 0; i < 7; i++) STEAM.push({ at: [3.2 + i * 0.12, 4.2 + i * 0.45, (i % 2 ? 0.15 : -0.15)], color: 0xffffff, size: 0.9 + i * 0.25, i });
const finale = deviceFinale({
  demo: 6.8,
  look: [0, 2.3, 0],
  spin: 4,
  orbit: 6,
  show(L, tl, { u, done }) {
    const ledG = lights(L, 'pv-led', [{ at: [2.28, 0.25, 0], color: 0x5fc0ff, size: 1.3 }, { at: [-2.35, 4.7, 0], color: 0x5fc0ff, size: 0.8 }]);
    const steam = lights(L, 'pv-steam', STEAM);
    const water = screen(L, 'pv-water', { at: [0, 3.0, 2.14], w: 0.38, h: 2.15, res: 32 }); // dentro del vidrio, lejos del marco (a 0.005 titilaba)
    if (done) { openLid(L, 0); move(L, 'A', 'sw', [0, 0, 0], Y, 0, 0); ledG(0); steam(0); water(() => {}, 0, 0); return; }
    // tapa abierta → se cierra · clic del interruptor · hierve · vapor · clic de apagado
    openLid(L, u < 0.2 ? 1 : 1 - smooth((u - 0.2) / 0.5));
    const offT = 5.3;
    const on = u >= 0.9 && u < offT;
    move(L, 'A', 'sw', [0, 0, 0], Y, 0, on ? -0.06 : 0);
    if (u < 0) { tl.c1 = tl.c2 = false; tl.bub = 0; }
    if (u >= 0.9 && !tl.c1) { tl.c1 = true; L.game.audio.detent?.(); }
    if (u >= offT && !tl.c2) { tl.c2 = true; L.game.audio.detent?.(); notes(L, [[0.05, 1200, 0.05, 0.1]]); }
    ledG(on ? 1 : 0);
    const boil = on ? Math.min(1, (u - 0.9) / 3) : u >= offT ? Math.max(0, 1 - (u - offT) * 0.8) : 0;
    const a = L.game.audio;
    if (boil > 0.4 && a?.ok && u - (tl.bub || 0) > 0.09) { tl.bub = u; a._noise(a.ctx.currentTime + 0.005, 0.06, 'bandpass', 500 + 900 * Math.random(), 1.4, 0.03 * boil * (a.volume ?? 1), 0.05); }
    steam((i, it) => (boil > 0.5 ? (0.25 + 0.35 * Math.sin(u * 3 - it.i * 0.8) ** 2) * (boil - 0.5) * 2 * (1 - it.i / 9) : 0));
    // nivel del agua en el indicador, con burbujas cuando hierve
    water((c, W, H, uu) => {
      c.clearRect(0, 0, W, H);
      const lvl = H * 0.32;
      c.fillStyle = on ? '#58b8ff' : '#7cc8ff'; c.fillRect(0, lvl, W, H - lvl);
      if (boil > 0.2) { c.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 6; i++) { const y = H - ((uu * 90 + i * 37) % (H - lvl)); c.beginPath(); c.arc(6 + (i * 11) % (W - 10), y, 2 + (i % 2), 0, Math.PI * 2); c.fill(); } }
    }, u, 1);
  },
});

export const PAVA = {
  id: 'apl-pava',
  workshop: 'electrodomesticos',
  order: 2,
  name: 'Pava eléctrica',
  subtitle: 'Recipiente sobre su base de contactos, resistencia, indicador de agua y una tapa con bisagra.',
  doneTitle: '¡PAVA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Pava eléctrica', root: base, zoom: 1.5,
      steps: [
        { id: 'con', name: 'Contactos', make: contacts, host: { part: 'root', socket: 'con' } },
        { id: 'body', name: 'Recipiente', make: body, host: { part: 'con', socket: 'body' } },
        { id: 'coil', name: 'Resistencia', make: coil, host: { part: 'body', socket: 'coil' }, face: 0.85 }, // la cámara mira desde arriba, adentro del recipiente
        { id: 'gauge', name: 'Indicador de agua', make: gauge, host: { part: 'body', socket: 'gauge' } },
        { id: 'handle', name: 'Asa', make: handle, host: { part: 'body', socket: 'handle' } },
        { id: 'sw', name: 'Interruptor', make: switchPart, host: { part: 'handle', socket: 'sw' } },
        { id: 'spout', name: 'Pico', make: spout, host: { part: 'body', socket: 'spout' } },
        { id: 'lid', name: 'Tapa', make: lid, host: { part: 'spout', socket: 'lid' } },
        { id: 'lidBtn', name: 'Botón de la tapa', make: lidBtn, host: { part: 'lid', socket: 'btn' } },
        { id: 'led', name: 'LED', make: led, host: { part: 'root', socket: 'led' } },
        { id: 'cord', name: 'Cable de alimentación', make: cord, host: { part: 'root', socket: 'cord' } },
      ],
    },
  ],
  // la resistencia se atornilla al fondo por su centro (lejos de los dos brazos de cobre); el pico de chapa va remachado
  screwAt: { coil: [[0, 0.24], [0, -0.24]] },
  rivetAt: { spout: [[-0.05, 0.22], [-0.05, -0.22]] },
  toolOpts: { cord: { cable: { yaw: [240, 320], el: 40 } } },
  animate,
  crankRate: 90,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 2.5, 0] },
  thumb: { yaw: 30, pitch: 16 },
};
