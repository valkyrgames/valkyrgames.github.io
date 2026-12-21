// METALURGIA 5 — GATO MECÁNICO (gato de tornillo de taller)
//
// Un gato de tornillo, parado, que se arma de abajo hacia arriba como el tornillo de banco: la base
// de fundición, el cuerpo rojo atornillado con cuatro bulones, la tuerca de bronce, el husillo con su
// cabeza agujereada, la barra que atraviesa la cabeza con sus dos pomos y el cabezal estriado arriba.
// Lo nuevo: al girar la barra, el husillo sube enroscando en la tuerca; el cabezal no gira (apoya
// la carga) y la levanta derecha.
//
// Marco U (se arma derecho, B = U): el piso en y = 0, el eje del husillo en x = z = 0.
//   base       y 0..1.2 (meseta r 1.45) · cuerpo: brida y 1.2..1.5 (r 1.4), caño hasta 4.0, boca 4.0..4.25
//   tuerca     y 4.25..4.75 · husillo: rosca desde y 1.7, cabeza 5.9..6.75 con la barra en y = 6.3
//   cabezal    y 6.75..7.1
// En reposo el husillo está abajo; el mecanismo solo lo sube.

import { circlePts } from '../../parts.js';
import { METAL, UPRIGHT, metalRoot, metalPart, seatPart, seatSocket, box3, hingePose, swing, machineFinale, propMesh } from './metal.js';

const BT = UPRIGHT;
const BASE = { r0: 2.2, r1: 1.45, top: 1.2 };
const FL = { r: 1.55, y0: 1.2, y1: 1.5 };
const TUBE = { rIn: 0.45, rOut: 0.8, y1: 4.0 };
const MOUTH = { r: 0.95, y1: 4.25 };
const NUT = { r: 0.8, bore: 0.38, y1: 4.75 };
const SCR = { r: 0.36, rr: 0.31, y0: 1.7, y1: 5.9 };
const HEAD = { r: 0.62, y1: 6.6, top: 6.75, hy: 6.3 };
const BAR = { r: 0.12, half: 2.2 };
const CAP = { r: 0.78, y1: 7.1 };
const RISE = 1.4, PITCH = 0.25;
const UP = [0, 1, 0], X = [1, 0, 0];
// la llave de cada bulón con el mango hacia afuera (radial), entre las aletas
export const GATO_BOLT_DIRS = {};
const BOLTS = [45, 135, 225, 315].map((a, i) => ({ id: 'b' + 'ABCD'[i], x: Math.cos((a * Math.PI) / 180) * 1.15, z: Math.sin((a * Math.PI) / 180) * 1.15 })); // lejos del caño: la llave entra sin meterse en él
for (const o of BOLTS) GATO_BOLT_DIRS[o.id] = [o.x, 0, o.z];
const cl = (k) => Math.min(1, Math.max(0, k));
const sm = (k) => { k = cl(k); return k * k * (3 - 2 * k); };

// ----------------------------------------------------------------- base de fundición (raíz)
function base() {
  return metalRoot(BT, (b) => {
    b.lathe('y', [[0, 0], [BASE.r0, 0], [BASE.r0, 0.14], [BASE.r0 - 0.15, 0.28], [BASE.r1 + 0.05, 0.85], [BASE.r1, 0.98], [0, 0.98]], METAL.iron, { seg: 64 });
    b.slab('y', circlePts(BASE.r1, 64), 0.96, BASE.top, METAL.iron, { bevel: 0.05, sockets: [{ id: 'body', at: [0, BASE.top, 0], ref: X, pattern: 'key3', s: 0.75 }] });
    // nervios de la fundición
    for (const a of [0, 90, 180, 270]) {
      const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
      b.box([c * 1.75, 0.45, s * 1.75], [0.7, 0.42, 0.14], METAL.iron, 0.05, [0, -(a * Math.PI) / 180, -0.55]);
    }
  }, { name: 'Base', sym: 0 });
}

// ----------------------------------------------------------------- cuerpo
function body() {
  return metalPart(BT, [0, FL.y0, 0], UP, X, 'key3', 0.75, METAL.red, (b) => {
    b.slab('y', circlePts(FL.r, 64), FL.y0, FL.y1, METAL.red, {
      bevel: 0.05,
      sockets: BOLTS.map((o) => ({ id: o.id, at: [o.x, FL.y1, o.z], ref: X, pattern: 'hex', s: 0.35 })),
    });
    b.tube('y', TUBE.rIn, TUBE.rOut, FL.y1 - 0.02, TUBE.y1, METAL.red, { seg: 48, c: 0.03 });
    // cartelas entre la brida y el caño
    for (const a of [0, 90, 180, 270]) {
      const r = (a * Math.PI) / 180;
      b.box([Math.cos(r) * 0.95, FL.y1 + 0.35, Math.sin(r) * 0.95], [0.4, 0.7, 0.12], METAL.redD, 0.04, [0, -r, 0]);
    }
    // boca de arriba: recibe la tuerca de bronce
    b.slab('y', circlePts(MOUTH.r, 56), TUBE.y1 - 0.02, MOUTH.y1, METAL.red, { bevel: 0.05, sockets: [{ id: 'nut', at: [0, MOUTH.y1, 0], ref: X, pattern: 'key2', s: 0.55 }] });
  }, { name: 'Cuerpo', sym: 0 });
}

function bolt(o) {
  return metalPart(BT, [o.x, FL.y1, o.z], UP, X, 'hex', 0.35, METAL.steel, (b) => {
    b.tube('y', 0, 0.31, FL.y1, FL.y1 + 0.05, METAL.steelD, { center: [o.x, 0, o.z], seg: 28, c: 0.012 });
    b.lathe('y', [[0, FL.y1 + 0.045], [0.24, FL.y1 + 0.045], [0.24, FL.y1 + 0.22], [0.19, FL.y1 + 0.27], [0, FL.y1 + 0.27]], METAL.steel, { center: [o.x, 0, o.z], seg: 6 });
  }, { name: 'Bulón', sym: 60 });
}

// ----------------------------------------------------------------- tuerca de bronce
function nut() {
  const hex = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [Math.cos(a) * NUT.r, Math.sin(a) * NUT.r]; });
  return metalPart(BT, [0, MOUTH.y1, 0], UP, X, 'key2', 0.55, METAL.brass, (b) => {
    b.ringPrism('y', hex, circlePts(NUT.bore, 32), MOUTH.y1, NUT.y1, METAL.brass, 0.05);
    seatSocket(b, 'screw', [0, NUT.y1, 0], UP, X, 0.45);
  }, { name: 'Tuerca de bronce', sym: 60 });
}

// ----------------------------------------------------------------- husillo con su cabeza
function screw() {
  return seatPart(BT, [0, NUT.y1, 0], UP, X, 0.45, METAL.steel, (b) => {
    const prof = [[0, SCR.y0], [SCR.rr, SCR.y0], [SCR.rr, SCR.y0 + 0.05]];
    for (let y = SCR.y0 + 0.05; y < SCR.y1 - 0.1; y += PITCH) prof.push([SCR.r, y + PITCH * 0.3], [SCR.r, y + PITCH * 0.55], [SCR.rr, y + PITCH * 0.85]);
    prof.push([SCR.rr, SCR.y1], [0, SCR.y1]);
    b.lathe('y', prof, METAL.steel, { seg: 28 });
    // cabeza: tambor con los agujeros de la barra (en cruz)
    b.lathe('y', [[0, SCR.y1 - 0.02], [0.45, SCR.y1 - 0.02], [HEAD.r, SCR.y1 + 0.12], [HEAD.r, HEAD.y1], [0, HEAD.y1]], METAL.chrome, { seg: 40 });
    for (const [x, z, ax] of [[HEAD.r, 0, 'x'], [-HEAD.r, 0, 'x'], [0, HEAD.r, 'z'], [0, -HEAD.r, 'z']]) {
      const w = ax === 'x' ? x : z, s = Math.sign(w);
      const prof2 = [[0, w - s * 0.02], [0.15, w - s * 0.02], [0.15, w + s * 0.004], [0, w + s * 0.004]].sort((p, q) => p[1] - q[1]);
      b.lathe(ax, prof2, METAL.iron, { center: [0, HEAD.hy, 0], seg: 20 });
    }
    b.slab('y', circlePts(HEAD.r - 0.04, 40), HEAD.y1 - 0.01, HEAD.top, METAL.chrome, { bevel: 0.03, sockets: [{ id: 'cap', at: [0, HEAD.top, 0], ref: X, pattern: 'key3', s: 0.5 }] });
    seatSocket(b, 'bar', [HEAD.r, HEAD.hy, 0], X, UP, 0.15);
  }, { name: 'Husillo', sym: 0 });
}

// ----------------------------------------------------------------- barra y pomos
function bar() {
  return seatPart(BT, [HEAD.r, HEAD.hy, 0], X, UP, 0.15, METAL.chrome, (b) => {
    b.lathe('x', [[0, -BAR.half], [BAR.r, -BAR.half], [BAR.r, BAR.half], [0, BAR.half]], METAL.chrome, { center: [0, HEAD.hy, 0], seg: 20 });
    seatSocket(b, 'knobR', [BAR.half, HEAD.hy, 0], X, UP, BAR.r + 0.02);
    seatSocket(b, 'knobL', [-BAR.half, HEAD.hy, 0], [-1, 0, 0], UP, BAR.r + 0.02);
  }, { name: 'Barra', sym: 0 });
}

function knob(sx) {
  const x0 = sx * BAR.half;
  return seatPart(BT, [x0, HEAD.hy, 0], [sx, 0, 0], UP, BAR.r + 0.02, METAL.red, (b) => {
    const prof = [[0, 0], [0.2, 0.01], [0.3, 0.12], [0.31, 0.3], [0.22, 0.46], [0, 0.5]].map(([r, w]) => [r, x0 + sx * (w - 0.08)]).sort((p, q) => p[1] - q[1]);
    b.lathe('x', prof, METAL.red, { center: [0, HEAD.hy, 0], seg: 24 });
  }, { name: 'Pomo', sym: 0 });
}

// ----------------------------------------------------------------- cabezal estriado
function cap() {
  return metalPart(BT, [0, HEAD.top, 0], UP, X, 'key3', 0.5, METAL.iron, (b) => {
    b.lathe('y', [[0, HEAD.top], [CAP.r - 0.06, HEAD.top], [CAP.r, HEAD.top + 0.06], [CAP.r, CAP.y1 - 0.05], [CAP.r - 0.05, CAP.y1], [0, CAP.y1]], METAL.iron, { seg: 48 });
    // estrías de agarre arriba
    for (let x = -0.55; x <= 0.56; x += 0.22) { const h = Math.sqrt(Math.max(0, 0.62 - x * x)); box3(b, [x - 0.05, x + 0.05], [CAP.y1 - 0.01, CAP.y1 + 0.06], [-h, h], METAL.steelD, { r: 0.02, bevel: 0.01 }); }
  }, { name: 'Cabezal', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: el husillo sube enroscando
function pose(L, s) {
  const a = L.asm.A;
  if (!a) return 0;
  const rise = RISE * s, turn = (rise / PITCH) * 360;
  hingePose(a.parts.screw, a.root, [0, 0, 0], UP, turn, rise);
  hingePose(a.parts.cap, a.root, [0, 0, 0], UP, -turn, 0); // el cabezal no gira con el husillo
  return rise;
}
function animate(L, deg) { pose(L, swing(deg)); }

// final: una viga cae sobre el cabezal y la barra la levanta
const BEAM = { x: 2.6, h: 0.6, z: 0.6 };
function act(L, tl, u) {
  const rec = L.asm.A;
  const s = sm((u - 1.1) / 2.6);
  const crank = 180 * s;
  if (crank !== L.crank) {
    const turns = (c) => (RISE * swing(c)) / PITCH;
    if (Math.floor(turns(crank) * 2) !== Math.floor(turns(L.crank) * 2)) L.game.audio.tick?.();
    L.crank = crank;
  }
  const rise = pose(L, s);
  let m = L.props?.work;
  if (!m) {
    m = L.prop('work', propMesh((b) => {
      box3(b, [-BEAM.x, BEAM.x], [CAP.y1 + 0.07, CAP.y1 + 0.07 + BEAM.h], [-BEAM.z, BEAM.z], METAL.yellow, { r: 0.06, bevel: 0.04 });
      box3(b, [-BEAM.x + 0.02, BEAM.x - 0.02], [CAP.y1 + 0.22, CAP.y1 + 0.45], [-BEAM.z - 0.02, BEAM.z + 0.02], METAL.yellowD, { r: 0.03, bevel: 0.02, axis: 'x' });
    }));
    rec.root.add(m);
  }
  const k = cl((u - 0.25) / 0.5), land = 0.75;
  const bounce = u > land ? 0.1 * Math.abs(Math.sin((u - land) * 14)) * Math.exp(-(u - land) * 9) : 0;
  m.visible = u > 0.25;
  m.position.set(0, 6 * (1 - k * k) + bounce + rise, 0);
  if (u < 0.2) tl.down = tl.top = false;
  if (u > land && !tl.down) { tl.down = true; L.game.audio.clack?.(0, 0.7, true); }
  if (u > 3.75 && !tl.top) { tl.top = true; L.game.audio.seatThunk?.(1); L.game.stage.camKick = Math.max(L.game.stage.camKick || 0, 0.4); }
}

export const GATO = {
  id: 'metal-gato',
  workshop: 'metal',
  order: 5,
  name: 'Gato mecánico',
  subtitle: 'La barra gira el husillo, que sube enroscando; el cabezal levanta la carga sin girar.',
  doneTitle: '¡GATO MECÁNICO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Gato mecánico', root: base, zoom: 1.5,
      steps: [
        { id: 'body', name: 'Cuerpo', make: body, host: { part: 'root', socket: 'body' } },
        ...BOLTS.map((o) => ({ id: o.id, name: 'Bulón', make: () => bolt(o), host: { part: 'body', socket: o.id } })),
        { id: 'nut', name: 'Tuerca de bronce', make: nut, host: { part: 'body', socket: 'nut' } },
        { id: 'screw', name: 'Husillo', make: screw, host: { part: 'nut', socket: 'screw' } },
        { id: 'bar', name: 'Barra', make: bar, host: { part: 'screw', socket: 'bar' } },
        { id: 'knobR', name: 'Pomo', make: () => knob(1), host: { part: 'bar', socket: 'knobR' } },
        { id: 'knobL', name: 'Pomo', make: () => knob(-1), host: { part: 'bar', socket: 'knobL' } },
        { id: 'cap', name: 'Cabezal', make: cap, host: { part: 'screw', socket: 'cap' } },
      ],
    },
  ],
  animate,
  crankRate: 45,
  crankPeriod: 360,
  finale: machineFinale({ act, actDur: 4.3 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 90 },
  shots: { center: [0, 3.6, 0] },
  thumb: { yaw: 24, pitch: 14 },
};

/** Dónde cae el aceite del husillo: en la rosca, justo arriba de la tuerca (local de la pieza). */
export const GATO_OIL = [SCR.r + 0.08, 0.04, 0];
