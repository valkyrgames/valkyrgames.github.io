// CARPINTERÍA 3 — CAJA DE MADERA
//
// Una caja con tapa: fondo, cuatro paredes con moldura arriba, dos bisagras, la tapa, un cierre y
// dos manijas. Lo nuevo: el primer mecanismo. La tapa gira alrededor del eje de las bisagras.
//
// Marco U (se arma derecha): el fondo apoya en y = 0, el frente mira a +z.
//   fondo      x ±4, y 0..0.8, z ±3
//   paredes    y 0.8..4.2 (cuerpo hasta 3.6 + moldura 3.6..4.2), 1.2 de espesor
//   tapa       y 4.2..5.0, x ±4.1, z -3.1..3.1; gira sobre el eje x en (y 4.2, z -3.3)
// Bisagras de nudillos alternados: los de afuera son de la bisagra (fija a la pared trasera) y el
// del medio es de la tapa. La tapa se ubica con una espiga en la moldura del frente.

import * as THREE from 'three';
import { WOOD, UPRIGHT, woodRoot, woodPart, box3, grain, furnitureFinale, hingePose, swing } from './wood.js';
import { ease } from '../../live-kit.js';
import { frameMatrix } from '../../parts.js';
import { attachScrews, looseScrews, screwIn } from './screws.js';

const BT = UPRIGHT;
const BX = { hx: 4, hz: 3, y0: 0.8, t: 1.2, rim: 3.6, top: 4.2, s: 0.7 };
const LID = { hx: 4.1, z0: -3.1, z1: 3.1, y1: 5.0, s: 0.55 };
const AXIS_P = [0, BX.top, -3.3], OPEN = 100;
const HG = { x: 2.2, s: 0.55, r: 0.17 };
const UP = [0, 1, 0], X = [1, 0, 0];
const zW = BX.hz - BX.t / 2; // centro de las paredes de frente y fondo
const xW = BX.hx - BX.t / 2; // centro de las paredes laterales

// ----------------------------------------------------------------- fondo (raíz)
function bottom() {
  return woodRoot(BT, (b) => {
    box3(b, [-BX.hx, BX.hx], [0, BX.y0], [-BX.hz, BX.hz], WOOD.oakD, {
      r: 0.2,
      sockets: [
        { id: 'front', face: '+y', at: [0, BX.y0, zW], pattern: 'key2', s: BX.s },
        { id: 'back', face: '+y', at: [0, BX.y0, -zW], pattern: 'key3', s: BX.s },
        { id: 'left', face: '+y', at: [-xW, BX.y0, 0], pattern: 'mono', s: BX.s },
        { id: 'right', face: '+y', at: [xW, BX.y0, 0], pattern: 'key2', s: BX.s, ref: [-1, 0, 0] },
      ],
    });
    // patitas
    for (const x of [-3.3, 3.3]) for (const z of [-2.3, 2.3]) box3(b, [x - 0.4, x + 0.4], [-0.25, 0.02], [z - 0.4, z + 0.4], WOOD.felt, { r: 0.15 });
  }, { name: 'Fondo', sym: 0 });
}

// ----------------------------------------------------------------- paredes
/** Pared: cuerpo (con zócalos en su cara de afuera) + moldura de arriba (con zócalos arriba). */
function wall(side) {
  const front = side === 'front', back = side === 'back', left = side === 'left';
  const X0 = front || back ? [-BX.hx, BX.hx] : left ? [-BX.hx, -BX.hx + BX.t] : [BX.hx - BX.t, BX.hx];
  const Z0 = front ? [BX.hz - BX.t, BX.hz] : back ? [-BX.hz, -BX.hz + BX.t] : [-BX.hz + BX.t + 0.02, BX.hz - BX.t - 0.02];
  const P = front ? [0, BX.y0, zW] : back ? [0, BX.y0, -zW] : [left ? -xW : xW, BX.y0, 0];
  const pat = { front: 'key2', back: 'key3', left: 'mono', right: 'key2' }[side];
  const ref = side === 'right' ? [-1, 0, 0] : X;
  const body = front ? WOOD.pine : back ? WOOD.pine : WOOD.birch;
  const name = { front: 'Frente', back: 'Pared trasera', left: 'Lateral izquierdo', right: 'Lateral derecho' }[side];
  return woodPart(BT, P, UP, ref, pat, BX.s, body, (b) => {
    let sockets = [];
    if (front) sockets = [{ id: 'latch', face: '+z', at: [0, 3.0, BX.hz], pattern: 'tri', s: 0.5 }];
    if (back) sockets = [-1, 1].map((k) => ({ id: k < 0 ? 'hgL' : 'hgR', face: '-z', at: [k * HG.x, 3.0, -BX.hz], pattern: k < 0 ? 'key2' : 'mono', s: HG.s }));
    if (side === 'left') sockets = [{ id: 'handle', face: '-x', at: [-BX.hx, 2.3, 0], pattern: 'duo', s: 0.5 }];
    if (side === 'right') sockets = [{ id: 'handle', face: '+x', at: [BX.hx, 2.3, 0], pattern: 'duo', s: 0.5 }];
    box3(b, X0, [BX.y0, BX.rim], Z0, body, { r: 0.12, sockets, axis: front || back ? 'z' : 'x' });
    // moldura (más oscura); la del frente recibe la espiga de la tapa
    const rimSock = front ? [{ id: 'lid', face: '+y', at: [0, BX.top, zW], pattern: 'key3', s: LID.s }] : [];
    box3(b, X0, [BX.rim, BX.top], Z0, WOOD.walnut, { r: 0.12, sockets: rimSock, bevel: 0.04 });
  }, { name, sym: 0 });
}

// ----------------------------------------------------------------- bisagras
function hinge(k, pattern) {
  const x = k * HG.x;
  const P = [x, 3.0, -BX.hz];
  // ref X: el mismo "derecho" que el zócalo de la pared (con UP la bisagra quedaba girada 90°:
  // los nudillos parados al costado de la hoja, como de puerta, y no arriba en el eje de la tapa)
  const m = woodPart(BT, P, [0, 0, -1], X, pattern, HG.s, WOOD.steel, (b) => {
    // hoja atornillada a la pared trasera (los tornillos van aparte: attachScrews)
    box3(b, [x - 0.7, x + 0.7], [2.4, BX.top - 0.12], [-BX.hz - 0.12, -BX.hz], WOOD.steel, { r: 0.08, bevel: 0.02, axis: 'z' });
    // nudillos de afuera (el del medio es de la tapa)
    for (const [a0, a1] of [[x - 0.7, x - 0.25], [x + 0.25, x + 0.7]]) {
      b.lathe('x', [[0, a0], [HG.r, a0], [HG.r, a1], [0, a1]], WOOD.steel, { center: [0, AXIS_P[1], AXIS_P[2]], seg: 20 });
      box3(b, [a0, a1], [BX.top - 0.2, AXIS_P[1]], [-BX.hz - 0.12, AXIS_P[2]], WOOD.steel, { r: 0.03, bevel: 0.01 });
    }
    // perno
    b.lathe('x', [[0, x - 0.78], [0.08, x - 0.78], [0.08, x + 0.78], [0, x + 0.78]], WOOD.steelD, { center: [0, AXIS_P[1], AXIS_P[2]], seg: 12 });
  }, { name: 'Bisagra', sym: 0 });
  return attachScrews(m, P, [0, 0, -1], X, [-0.42, 0.42].map((dx) => ({ p: [x + dx, 2.7, -BX.hz - 0.12], d: [0, 0, -1], r: 0.11 })));
}

// ----------------------------------------------------------------- tapa
function lid() {
  return woodPart(BT, [0, BX.top, zW], UP, X, 'key3', LID.s, WOOD.pine, (b) => {
    box3(b, [-LID.hx, LID.hx], [BX.top, LID.y1], [LID.z0, LID.z1], WOOD.pine, { r: 0.3, bevel: 0.1 });
    // marco en relieve arriba
    box3(b, [-LID.hx + 0.5, LID.hx - 0.5], [LID.y1 - 0.02, LID.y1 + 0.12], [LID.z0 + 0.5, LID.z1 - 0.5], WOOD.cherry, { r: 0.25, bevel: 0.04 });
    grain(b, [-LID.hx + 0.8, LID.hx - 0.8], [LID.z0 + 0.8, LID.z1 - 0.8], LID.y1 + 0.12, 11, 6);
    // hojas y nudillo del medio de cada bisagra (giran con la tapa)
    for (const k of [-1, 1]) {
      const x = k * HG.x;
      box3(b, [x - 0.23, x + 0.23], [AXIS_P[1], BX.top + 0.65], [AXIS_P[2], LID.z0 + 0.02], WOOD.steel, { r: 0.04, bevel: 0.01 });
      b.lathe('x', [[0, x - 0.23], [HG.r, x - 0.23], [HG.r, x + 0.23], [0, x + 0.23]], WOOD.steel, { center: [0, AXIS_P[1], AXIS_P[2]], seg: 20 });
    }
    // argolla del cierre: cuelga del canto de adelante y abraza el botón del cierre (pasador)
    b.pipe([[-0.34, BX.top + 0.35, LID.z1 - 0.02], [-0.37, BX.top - 0.2, LID.z1 + 0.3], [-0.36, 3.05, BX.hz + 0.5], [0, 2.9, BX.hz + 0.53], [0.36, 3.05, BX.hz + 0.5], [0.37, BX.top - 0.2, LID.z1 + 0.3], [0.34, BX.top + 0.35, LID.z1 - 0.02]], 0.06, WOOD.brass, { seg: 32, radial: 8 });
  }, { name: 'Tapa', sym: 0 });
}

// ----------------------------------------------------------------- cierre y manijas
function latch() {
  const P = [0, 3.0, BX.hz];
  const m = woodPart(BT, P, [0, 0, 1], X, 'tri', 0.5, WOOD.brass, (b) => { // ref X, como el zócalo
    box3(b, [-0.55, 0.55], [2.45, 3.55], [BX.hz, BX.hz + 0.14], WOOD.brass, { r: 0.12, bevel: 0.03, axis: 'z' });
    b.lathe('z', [[0, BX.hz + 0.1], [0.24, BX.hz + 0.1], [0.24, BX.hz + 0.3], [0.16, BX.hz + 0.38], [0, BX.hz + 0.4]], WOOD.brass, { center: [0, 3.25, 0], seg: 20 });
  }, { name: 'Cierre', sym: 0 });
  return attachScrews(m, P, [0, 0, 1], X, [-0.32, 0.32].map((x) => ({ p: [x, 2.7, BX.hz + 0.14], d: [0, 0, 1], r: 0.09 })));
}

/**
 * Manija de cofre (de las que cuelgan): una chapa atornillada con dos orejas arriba y un asa de
 * hierro que gira sobre ellas. En reposo cuelga contra la pared; para agarrar la caja se levanta.
 * El asa es una malla aparte (userData.loop) para que pueda bambolearse.
 */
const LOOP = { px: 0.3, py: 2.5, half: 0.92, low: 1.28, r: 0.1 };
function handle(k) {
  const x = k * BX.hx;
  const P = [x, 2.3, 0];
  const m = woodPart(BT, P, [k, 0, 0], UP, 'duo', 0.5, WOOD.steelD, (b) => {
    const xo = x + k * 0.16;
    box3(b, [Math.min(x, xo), Math.max(x, xo)], [1.85, 2.75], [-1.5, 1.5], WOOD.steelD, { r: 0.2, bevel: 0.03, axis: 'x' });
    // orejas donde gira el asa
    for (const z of [-LOOP.half, LOOP.half]) {
      const xa = x + k * 0.16, xb = x + k * (LOOP.px + 0.1);
      box3(b, [Math.min(xa, xb), Math.max(xa, xb)], [LOOP.py - 0.13, LOOP.py + 0.13], [z - 0.12, z + 0.12], WOOD.steel, { r: 0.06, bevel: 0.02, axis: 'z' });
    }
  }, { name: 'Manija', sym: 180 });
  attachScrews(m, P, [k, 0, 0], UP, [[-1.3, 2.1], [1.3, 2.1]].map(([z, y]) => ({ p: [x + k * 0.16, y, z], d: [k, 0, 0], r: 0.09 })));
  // asa colgando: un pivote en las orejas (eje z de diseño) con el hierro como hijo
  const Fi = frameMatrix([0, 0, 0], [k, 0, 0], UP).invert();
  const toLocal = (p) => new THREE.Vector3(p[0] - P[0], p[1] - P[1], p[2] - P[2]).applyMatrix4(Fi);
  const piv = [x + k * LOOP.px, LOOP.py, 0];
  const pts = [[0, 0, -LOOP.half + 0.04], [0.03, -0.45, -LOOP.half + 0.02], [0.06, -LOOP.py + LOOP.low + 0.25, -0.6], [0.06, -LOOP.py + LOOP.low, 0], [0.06, -LOOP.py + LOOP.low + 0.25, 0.6], [0.03, -0.45, LOOP.half - 0.02], [0, 0, LOOP.half - 0.04]]
    .map(([dx, dy, z]) => toLocal([piv[0] + k * dx, piv[1] + dy, z]).sub(toLocal(piv)));
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, LOOP.r, 10, false);
  const asa = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color: WOOD.steel, roughness: 0.35, metalness: 0.4 }));
  const pivot = new THREE.Group();
  pivot.name = 'asa';
  pivot.position.copy(toLocal(piv));
  pivot.add(asa);
  m.add(pivot);
  m.userData.loop = { pivot, axis: new THREE.Vector3(0, 0, 1).transformDirection(Fi), sign: k };
  return m;
}
/** Ángulo del asa (grados; positivo = se levanta hacia afuera). */
function setLoop(m, deg) {
  const L = m.userData.loop;
  if (L) L.pivot.quaternion.setFromAxisAngle(L.axis, (L.sign * deg * Math.PI) / 180);
}

// ----------------------------------------------------------------- mecanismo: la tapa abre y cierra
function animate(L, deg) {
  const a = L.asm.A;
  if (!a || !a.parts.lid) return;
  hingePose(a.parts.lid, a.root, AXIS_P, [1, 0, 0], -OPEN * swing(deg));
}

// ----------------------------------------------------------------- máquina viva: armado de verdad
// Cada pieza se termina de colocar como en un taller, con la herramienta que corresponde y sin
// mover la cámara (todo pasa donde ya se está mirando):
//   paredes   → un mazo las asienta en la ranura del fondo (golpes, aserrín)
//   bisagras, cierre, manijas → llegan con los tornillos flojos y un destornillador los ajusta
//   tapa      → se prueba: abre despacio crujiendo y cierra suave
// Todo vuelve EXACTO a su pose de armado (ver js/live-kit.js).
const WALL = {
  back: { top: [0, BX.top, -zW], out: [0, 0, -1], pts: [[-3, BX.y0, -BX.hz], [0, BX.y0, -BX.hz], [3, BX.y0, -BX.hz]] },
  front: { top: [0, BX.top, zW], out: [0, 0, 1], pts: [[-3, BX.y0, BX.hz], [0, BX.y0, BX.hz], [3, BX.y0, BX.hz]] },
  left: { top: [-xW, BX.top, 0], out: [-1, 0, 0], pts: [[-BX.hx, BX.y0, -2], [-BX.hx, BX.y0, 0], [-BX.hx, BX.y0, 2]] },
  right: { top: [xW, BX.top, 0], out: [1, 0, 0], pts: [[BX.hx, BX.y0, -2], [BX.hx, BX.y0, 0], [BX.hx, BX.y0, 2]] },
};

/** ¿De qué lado de la pared está la cámara? (el mazo y el aserrín salen de ese lado) */
function towardCamera(k, out) {
  const { p } = k.inRoot(k.game.stage.camera);
  const o = new THREE.Vector3(...out);
  const side = p.clone().sub(new THREE.Vector3(0, 2, 0)).dot(o) >= 0 ? 1 : -1;
  return o.multiplyScalar(side).toArray();
}

/**
 * Pared: un mazo la asienta en la ranura del fondo. Se levanta despacio, baja de golpe sobre el
 * canto de arriba y rebota apenas; la pared se hunde un pelo con cada golpe y salta aserrín.
 */
function hammerWall(side, last = false) {
  const W = WALL[side];
  return (k) => {
    // la primera pared, dos golpes; las siguientes, uno (la última, uno más fuerte)
    const hits = k.first('wall') ? [[0.5, 50, 1], [0.95, 38, 0.8]] : last ? [[0.45, 56, 1.15]] : [[0.45, 48, 1]];
    const dur = hits[hits.length - 1][0] + 0.55;
    const out = towardCamera(k, W.out);
    // el mazo baja en el plano de la pared (mango a lo largo de ella): la cámara mira la cara de la
    // pared, así el arco completo se ve de costado
    const along = side === 'back' || side === 'front' ? [1, 0, 0] : [0, 0, 1];
    const m = k.mallet(W.top, along, { handle: 2.8 });
    const done = new Set();
    m.scale(0.001);
    return {
      dur,
      update(t) {
        // aparece y se va creciendo/achicándose (sin saltos)
        m.scale(Math.min(ease.inOut(t / 0.25), 1 - ease.inOut((t - (dur - 0.3)) / 0.3)));
        let ang = -20, sink = 0, prev = 0;
        for (const [ti, lift, p] of hits) {
          const upEnd = ti - 0.1;
          if (t >= prev && t < upEnd) ang = -20 - (lift - 20) * ease.inOut((t - prev) / (upEnd - prev));      // levanta
          else if (t >= upEnd && t < ti) { const u = (t - upEnd) / 0.1; ang = -lift * (1 - u * u); }            // baja acelerando
          else if (t >= ti && t < ti + 0.16) { const u = (t - ti) / 0.16; ang = -9 * Math.sin(Math.PI * u); sink = -0.04 * p * Math.pow(1 - u, 2); }
          if (t >= ti && !done.has(ti)) { done.add(ti); k.sound.knock(0, p); k.dust(W.pts, { dir: [out[0], 0.5, out[2]], n: Math.round(2 * p) + 1, speed: 1.2 }); }
          prev = ti + 0.16;
        }
        const tl = hits[hits.length - 1][0] + 0.16;
        if (t >= tl) ang = -20 * ease.inOut((t - tl) / 0.3);
        m.swing(ang);
        k.offset(k.mesh, 0, sink, 0);
      },
      end() { k.rest(k.mesh); m.dispose(); },
    };
  };
}

/** Manija: se atornilla la chapa; después el asa se levanta (como para agarrar la caja) y cae bamboleándose. */
function handleAct(k) {
  const scr = screwIn(k);
  const D = scr ? scr.dur : 0;
  const m = k.mesh;
  const hits = new Set();
  return {
    dur: D + 2.0,
    update(t) {
      if (t < D) { scr.update(t); return; }
      if (scr && !hits.has('s')) { hits.add('s'); scr.end(); }
      const u = t - D;
      let a;
      if (u < 0.45) a = 85 * ease.inOut(u / 0.45);                       // la levanta
      else if (u < 0.6) a = 85;                                            // la sostiene
      else { const v = u - 0.6; a = 85 * Math.cos(v * 7.5) * Math.exp(-v * 3.2); if (a < 0) a *= 0.35; } // cae y se bambolea
      setLoop(m, a);
      // golpecitos de hierro contra la chapa cuando vuelve a colgar
      const v = u - 0.6;
      [0.21, 0.63].forEach((tv, i) => { if (v > tv && !hits.has(i)) { hits.add(i); k.sound.clink(0, i ? 0.4 : 0.8); } });
    },
    end() { if (scr && !hits.has('s')) scr.end(); setLoop(m, 0); },
  };
}

/** Tapa: se prueba. Abre despacio crujiendo, se queda arriba un instante y cierra suave. */
function lidTest(k) {
  const m = k.mesh;
  hingePose(m, k.root, AXIS_P, [1, 0, 0], 0);
  let creak = 0, tap = 0;
  const dur = 3.6;
  k.zoom(1.4); // la cámara se abre un poco (suave) para que entre la tapa abierta
  return {
    dur,
    update(t) {
      // primero la caja se para derecha (la mesa gira suave); recién ahí se prueba la tapa
      k.uprightTable(t, { ramp: 0.75 });
      const T0 = 0.8;
      let open = 0;
      if (t >= T0 && t < T0 + 1.2) open = ease.inOut((t - T0) / 1.2);
      else if (t >= T0 + 1.2 && t < T0 + 1.6) open = 1;
      else if (t >= T0 + 1.6 && t < T0 + 2.5) open = 1 - ease.inOut((t - T0 - 1.6) / 0.9);
      hingePose(m, k.root, AXIS_P, [1, 0, 0], -OPEN * open);
      if (t > T0 + 0.02 && !creak) { creak = 1; k.sound.creak(0, 1.1, 0.9); }
      if (t > T0 + 2.5 && !tap) { tap = 1; k.sound.knock(0, 0.5); }
    },
    end() { hingePose(m, k.root, AXIS_P, [1, 0, 0], 0); k.unzoom(); },
  };
}

export const CAJA = {
  id: 'carp-caja',
  workshop: 'carpinteria',
  order: 3,
  name: 'Caja de madera',
  subtitle: 'Una caja con tapa con bisagras de verdad, cierre y manijas.',
  doneTitle: '¡CAJA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Caja de madera', root: bottom, zoom: 1.5,
      steps: [
        { id: 'back', name: 'Pared trasera', make: () => wall('back'), host: { part: 'root', socket: 'back' } },
        { id: 'front', name: 'Frente', make: () => wall('front'), host: { part: 'root', socket: 'front' } },
        { id: 'left', name: 'Lateral izquierdo', make: () => wall('left'), host: { part: 'root', socket: 'left' } },
        { id: 'right', name: 'Lateral derecho', make: () => wall('right'), host: { part: 'root', socket: 'right' } },
        { id: 'hgL', name: 'Bisagra izquierda', make: () => hinge(-1, 'key2'), host: { part: 'back', socket: 'hgL' } },
        { id: 'hgR', name: 'Bisagra derecha', make: () => hinge(1, 'mono'), host: { part: 'back', socket: 'hgR' } },
        // el cierre va ANTES que la tapa: la argolla de la tapa cuelga justo delante de su boca
        { id: 'latch', name: 'Cierre', make: latch, host: { part: 'front', socket: 'latch' } },
        { id: 'lid', name: 'Tapa', make: lid, host: { part: 'front', socket: 'lid' } },
        { id: 'hdL', name: 'Manija izquierda', make: () => handle(-1), host: { part: 'left', socket: 'handle' } },
        { id: 'hdR', name: 'Manija derecha', make: () => handle(1), host: { part: 'right', socket: 'handle' } },
      ],
    },
  ],
  animate,
  live: {
    back: hammerWall('back'),
    front: hammerWall('front'),
    left: hammerWall('left'),
    right: hammerWall('right', true),
    hgL: screwIn,
    hgR: screwIn,
    lid: lidTest,
    latch: screwIn,
    hdL: handleAct,
    hdR: handleAct,
  },
  livePrep: { hgL: looseScrews, hgR: looseScrews, latch: looseScrews, hdL: looseScrews, hdR: looseScrews },
  crankRate: 90, // una abierta y cerrada cada 4 s
  crankPeriod: 360,
  finale: furnitureFinale({ demo: 4.2 }),
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 2.5, 0] },
  thumb: { yaw: 30, pitch: 22 },
};
export const CAJA_GEOM = { AXIS_P, OPEN, THREE };
