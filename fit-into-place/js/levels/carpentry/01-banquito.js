// CARPINTERÍA 1 — BANQUITO
//
// Un banquito de cuatro patas abiertas con dos travesaños. Se arma boca abajo, como en el taller:
// el tablero apoya de cara sobre la mesa, las patas entran desde arriba en sus zócalos y los
// travesaños bajan entre las patas hasta encajar en los tacos. La cinemática final lo da vuelta.
//
// Uniones (marco derecho U, el piso en y = 0, el asiento arriba):
//   · pata → tablero: espiga vertical en la cara de arriba de la pata, zócalo en la cara de abajo
//     del tablero. Las patas están abiertas 7° (hacia afuera en x y en z) y su corte de arriba es
//     horizontal, así que entran derechas desde abajo (en la mesa: desde arriba).
//   · travesaño → pata: cada pata derecha (x+) lleva un taco encolado en su cara interior con un
//     zócalo en la cara de abajo; el travesaño lleva la espiga en su cara de arriba y entra
//     vertical. La pata opuesta lleva un taco gemelo sin zócalo que apenas toca el travesaño.
//     Los extremos del travesaño copian la inclinación de las caras interiores de las patas.
// Las patas y los travesaños están inclinados respecto del eje del zócalo: sus patrones tienen una
// sola orientación posible (mono, key2, key3), así la pose de diseño es la única que encaja.

import * as THREE from 'three';
import { roundRectPts } from '../../parts.js';
import { WOOD, buildFrame, woodRoot, woodPart, splay, rand, furnitureFinale } from './wood.js';
import { ease } from '../../live-kit.js';
import { attachScrews, looseScrews, screwIn } from './screws.js';

const D2R = Math.PI / 180;
const TOP = 6.0; // altura del asiento
const SEAT_B = 5.1; // cara de abajo del tablero
const SEAT = { w: 7.2, d: 4.6, r: 0.45 };
const LEG = { x: 2.5, z: 1.35, hw: 0.65, s: 0.72, foot: 0.18 };
const T = Math.tan(7 * D2R); // apertura de las patas
const STR = { y0: 1.3, y1: 2.1, zc: 1.77, hz: 0.5, gap: 0.03, s: 0.55, arch: 0.2 };
const CLEAT = { y1: 2.56, zc: 1.72, hz: 0.6, inset: 0.1, len: 1.2, s: STR.s };
const BT = buildFrame(TOP);
const X = [1, 0, 0], DOWN = [0, -1, 0];

// cara interior de la pata (plano x = ±xIn(y), igual en todo z por la apertura)
const xIn = (y) => LEG.x - LEG.hw + (SEAT_B - y) * T;
// centro de la pata a una altura y
const legC = (sx, sz, y) => [sx * (LEG.x + (SEAT_B - y) * T), sz * (LEG.z + (SEAT_B - y) * T)];
const sockX = xIn(STR.y1) - CLEAT.len / 2 + CLEAT.inset; // zócalo del taco (centro del taco)

// patas: L1 (-x,+z) L2 (+x,+z) L3 (+x,-z) L4 (-x,-z)
const LEGS = [
  { id: 'leg1', name: 'Pata delantera izquierda', sx: -1, sz: 1, pattern: 'mono', ref: X },
  { id: 'leg2', name: 'Pata delantera derecha', sx: 1, sz: 1, pattern: 'key2', ref: X },
  { id: 'leg3', name: 'Pata trasera derecha', sx: 1, sz: -1, pattern: 'mono', ref: [-1, 0, 0] },
  { id: 'leg4', name: 'Pata trasera izquierda', sx: -1, sz: -1, pattern: 'key2', ref: [-1, 0, 0] },
];

// ----------------------------------------------------------------- tablero (raíz)
function seat() {
  return woodRoot(BT, (b) => {
    b.slab('y', roundRectPts(SEAT.w, SEAT.d, SEAT.r), SEAT_B, TOP, WOOD.pine, {
      bevel: 0.09,
      sockets: LEGS.map((l) => ({ id: l.id, at: [l.sx * LEG.x, SEAT_B, l.sz * LEG.z], face: 'bottom', ref: l.ref, pattern: l.pattern, s: LEG.s })),
    });
    // tres tablas encoladas: dos juntas a lo largo
    for (const z of [-0.77, 0.77]) b.box([0, TOP + 0.002, z], [SEAT.w - 0.5, 0.014, 0.05], WOOD.seam, 0.006);
    // vetas claras, apenas en relieve
    const r = rand(7);
    for (let i = 0; i < 9; i++) {
      const band = Math.floor(i / 3) - 1; // una tabla por banda
      const z = band * 1.53 + (r() - 0.5) * 0.9;
      const len = 1.4 + r() * 2.6;
      const x = (r() - 0.5) * (SEAT.w - 1.2 - len);
      b.box([x, TOP + 0.002, z], [len, 0.01, 0.035 + r() * 0.03], WOOD.pineL, 0.004);
    }
    // tornillos de las patas (desde arriba, al ras del asiento)
    for (const l of LEGS) {
      b.lathe('y', [[0, TOP - 0.01], [0.2, TOP - 0.01], [0.2, TOP + 0.015], [0.13, TOP + 0.04], [0, TOP + 0.05]], WOOD.screw, { center: [l.sx * LEG.x, 0, l.sz * LEG.z], seg: 20 });
      b.box([l.sx * LEG.x, TOP + 0.045, l.sz * LEG.z], [0.26, 0.02, 0.05], 0x5d6577, 0.005);
    }
  }, { name: 'Tablero', sym: 0 });
}

// ----------------------------------------------------------------- patas
function leg(l) {
  const host = l.sx > 0 ? (l.sz > 0 ? 'front' : 'back') : null; // patas con zócalo para travesaño
  const twin = l.sx < 0; // taco gemelo (sin zócalo)
  return woodPart(BT, [l.sx * LEG.x, SEAT_B, l.sz * LEG.z], DOWN, l.ref, l.pattern, LEG.s, WOOD.oak, (b) => {
    const S = splay(l.sx * T, l.sz * T, SEAT_B);
    const sq = (w, r) => roundRectPts(w, w, r, l.sx * LEG.x, -l.sz * LEG.z);
    b.prism('y', sq(2 * LEG.hw, 0.2), LEG.foot - 0.02, SEAT_B, WOOD.oak, 0.07).applyMatrix4(S);
    // regatón (fieltro) en el pie
    b.prism('y', sq(2 * LEG.hw - 0.12, 0.22), 0, LEG.foot, WOOD.felt, 0.04).applyMatrix4(S);
    // taco para el travesaño, en la cara interior (encolado: entra 0.1 en la pata)
    const xi = l.sx * (xIn(STR.y1) - CLEAT.len / 2 + CLEAT.inset);
    const outline = roundRectPts(CLEAT.len, 2 * CLEAT.hz, 0.1, xi, -l.sz * CLEAT.zc);
    if (host) {
      b.slab('y', outline, STR.y1, CLEAT.y1, WOOD.walnut, {
        bevel: 0.05,
        sockets: [{ id: host, at: [l.sx * sockX, STR.y1, l.sz * CLEAT.zc], face: 'bottom', ref: X, pattern: 'key3', s: CLEAT.s }],
      });
    } else if (twin) b.prism('y', outline, STR.y1 + 0.02, CLEAT.y1, WOOD.walnut, 0.05);
  }, { name: l.name, sym: 0 });
}

// ----------------------------------------------------------------- travesaños
function stretcher(sz, name) {
  // la espiga va en la cara de arriba, sobre el taco de la pata derecha
  const P = [sockX, STR.y1, sz * CLEAT.zc];
  const m = woodPart(BT, P, DOWN, X, 'key3', STR.s, WOOD.oakD, (b) => {
    const e0 = xIn(STR.y0) - STR.gap, e1 = xIn(STR.y1) - STR.gap;
    // perfil (u = x, v = y): extremos inclinados como las caras de las patas, panza en arco abajo
    const pts = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const u = -1 + (2 * i) / n;
      const x = u * (e0 - 0.35);
      pts.push([x, STR.y0 + STR.arch * (1 - u * u)]);
    }
    const outline = [[-e0, STR.y0], ...pts, [e0, STR.y0], [e1, STR.y1], [-e1, STR.y1]];
    // canónico z: u = x, v = y; el espesor va en z
    b.prism('z', dedupe(outline), sz * STR.zc - STR.hz, sz * STR.zc + STR.hz, WOOD.oakD, 0.06);
  }, { name, sym: 0 });
  // dos tornillos desde la panza del travesaño hacia los tacos de las patas (con el banquito boca
  // abajo quedan arriba, a la vista): llegan flojos y se ajustan con el destornillador
  return attachScrews(m, P, DOWN, X, [-1, 1].map((sx) => ({ p: [sx * sockX, archY(sockX), sz * STR.zc], d: [0, -1, 0], r: 0.15 })));
}

// altura de la panza (arco) del travesaño en x
function archY(x) {
  const e0 = xIn(STR.y0) - STR.gap;
  const u = x / (e0 - 0.35);
  return STR.y0 + STR.arch * (1 - u * u);
}

function dedupe(pts) {
  const out = [];
  for (const p of pts) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) out.push(p); }
  return out;
}

// ----------------------------------------------------------------- cinemática final
// se levanta boca abajo, se da vuelta en el aire, apoya las cuatro patas y la cámara le da la vuelta
const finale = furnitureFinale({ flip: true });

// ----------------------------------------------------------------- máquina viva: armado de taller
// Patas: un mazo las encaja en el tablero golpeando el pie (la primera con dos golpes, las otras
// con uno). Travesaños: el mazo los sube al taco y el destornillador ajusta sus dos tornillos.
// Todo en el marco de diseño (derecho); k.P / k.V lo pasan a la mesa.
// Golpes de mazo sobre `hit` empujando hacia `push` (diseño). La pieza se hunde apenas hacia push.
function malletHits(k, hit, push, hits, { handle = 2.6 } = {}) {
  const up = push.map((v) => -v); // la cabeza llega desde el otro lado
  const m = k.mallet(k.P(hit), null, { up: k.V(up), handle });
  const pv = k.V(push);
  const done = new Set();
  m.scale(0.001);
  const end = hits[hits.length - 1][0] + 0.45;
  let gone = false;
  return {
    end,
    update(t, onHit) {
      m.scale(Math.min(ease.inOut(t / 0.22), 1 - ease.inOut((t - (end - 0.28)) / 0.28)));
      let ang = -18, sink = 0, prev = 0;
      for (const [ti, lift, p] of hits) {
        const upEnd = ti - 0.1;
        if (t >= prev && t < upEnd) ang = -18 - (lift - 18) * ease.inOut((t - prev) / (upEnd - prev));
        else if (t >= upEnd && t < ti) { const u = (t - upEnd) / 0.1; ang = -lift * (1 - u * u); }
        else if (t >= ti && t < ti + 0.16) { const u = (t - ti) / 0.16; ang = -9 * Math.sin(Math.PI * u); sink = 0.035 * p * Math.pow(1 - u, 2); }
        if (t >= ti && !done.has(ti)) { done.add(ti); k.sound.knock(0, p); onHit && onHit(p); }
        prev = ti + 0.16;
      }
      const tl = hits[hits.length - 1][0] + 0.16;
      if (t >= tl) ang = -18 * ease.inOut((t - tl) / 0.3);
      m.swing(ang);
      k.offset(k.mesh, pv[0] * sink, pv[1] * sink, pv[2] * sink);
    },
    dispose() { if (gone) return; gone = true; m.dispose(); k.rest(k.mesh); },
  };
}

function legAct(l) {
  return (k) => {
    const first = k.first('leg');
    const [fx, fz] = legC(l.sx, l.sz, LEG.foot);
    const [jx, jz] = legC(l.sx, l.sz, SEAT_B);
    // la junta pata-tablero: aserrín en sus cuatro esquinas
    const joint = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => k.P([jx + a * LEG.hw, SEAT_B, jz + b * LEG.hw]));
    const hits = first ? [[0.45, 50, 1], [0.88, 36, 0.75]] : [[0.4, 46, 1]];
    const M = malletHits(k, [fx, 0, fz], [0, 1, 0], hits);
    return {
      dur: M.end,
      update(t) { M.update(t, (p) => k.dust(joint, { dir: k.V([0, -0.3, 0]), n: Math.round(2 * p) + 1, speed: 1.1 })); },
      end() { M.dispose(); },
    };
  };
}

function stretcherAct(sz) {
  return (k) => {
    const first = k.first('stretcher');
    const hits = first ? [[0.4, 44, 0.9], [0.8, 32, 0.7]] : [[0.4, 40, 0.9]];
    const M = malletHits(k, [0, STR.y0 + STR.arch, sz * STR.zc], [0, 1, 0], hits, { handle: 2.4 });
    const S = screwIn(k); // después del mazo, los dos tornillos
    const T0 = M.end - 0.15;
    return {
      dur: T0 + (S ? S.dur : 0),
      update(t) {
        if (t < M.end) M.update(t, (p) => k.dust([k.P([sockX, STR.y1, sz * STR.zc])], { dir: k.V([0, -1, 0]), n: Math.round(2 * p) + 1 }));
        else M.dispose();
        if (S && t >= T0) S.update(t - T0);
      },
      end() { M.dispose(); if (S) S.end(); },
    };
  };
}

// ----------------------------------------------------------------- definición del nivel
const LEG_STEP = (l) => ({ id: l.id, name: l.name, make: () => leg(l), host: { part: 'root', socket: l.id } });

export const BANQUITO = {
  id: 'carp-banquito',
  workshop: 'carpinteria',
  order: 1,
  name: 'Banquito',
  subtitle: 'Un banquito de madera de cuatro patas, armado boca abajo como en el taller.',
  doneTitle: '¡BANQUITO TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Banquito', root: seat, zoom: 1.4, showFlip: 180,
      steps: [
        ...LEGS.map(LEG_STEP),
        { id: 'front', name: 'Travesaño delantero', make: () => stretcher(1, 'Travesaño delantero'), host: { part: 'leg2', socket: 'front' } },
        { id: 'back', name: 'Travesaño trasero', make: () => stretcher(-1, 'Travesaño trasero'), host: { part: 'leg3', socket: 'back' } },
      ],
    },
  ],
  restFlip: 180, // armado boca abajo: derecho para mirarlo
  // vista de banco: el banquito boca abajo quieto en el banco y las piezas bajando de arriba, con la
  // cámara de frente y un poco de arriba (como lo ve el carpintero)
  view: { axis: [0.3, 0.88, 0.36], cam: [2.2, 10, 27], look: [0.2, 0.4, 0], yaw: 235, solidPieces: true, socketCam: true },
  liveFrame: BT, // los momentos de la máquina viva están escritos en el marco derecho
  live: {
    ...Object.fromEntries(LEGS.map((l) => [l.id, legAct(l)])),
    front: stretcherAct(1),
    back: stretcherAct(-1),
  },
  livePrep: { front: looseScrews, back: looseScrews }, // los travesaños llegan con los tornillos flojos
  finale,
  exploreMotor: 0, // sin mecanismos
  shots: { center: [0, 3, 0] },
  thumb: { yaw: 32, pitch: 20 },
};

// para las verificaciones por cálculo
export const BANQUITO_GEOM = { TOP, SEAT_B, SEAT, LEG, T, STR, CLEAT, xIn, legC, sockX };
