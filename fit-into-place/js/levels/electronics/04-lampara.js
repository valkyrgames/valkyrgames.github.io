// ELECTRÓNICA 4 — LÁMPARA DE ESCRITORIO
//
// Una lámpara articulada: base redonda con interruptor y pie de goma, columna, brazo inferior,
// codo, brazo superior, junta de cabeza y la pantalla con su LED y difusor. Dos resortes acompañan
// los brazos y dos perillas aprietan las juntas.
// Lo nuevo: encastres en direcciones inclinadas (cada brazo entra a lo largo de su propio eje) y la
// primera cadena de articulaciones: en la cinemática se mueven los brazos y la cabeza a la vez.
//
// Marco U (se arma derecha, B = U): la base apoya en y = 0, la pantalla mira hacia adelante (+z).
//   base y 0..0.6 (r 2.4) · columna y 0.6..1.5 + rótula en (0, 1.75, 0) · brazo inferior hacia
//   atrás y arriba (D1), codo, brazo superior hacia adelante (D2), junta y pantalla mirando a A.

import * as THREE from 'three';
import { ELEC, elecRoot, part, box3, cyl, disc, X, Y, NX, NY, deviceFinale, lights, notes, poseParts, rotAbout, beamMesh, spotMesh } from './kit.js';
import { frameMatrix } from '../../parts.js';

const RED = 0xff4f6b, REDD = 0xd8324f, STEEL = ELEC.steel;
const v = (a) => new THREE.Vector3(...a);
const nz = (a) => v(a).normalize().toArray();
const add = (p, d, k = 1) => v(p).addScaledVector(v(d), k).toArray();
const D1 = nz([0, 4, -1.6]), D2 = nz([0, 1.2, 4.0]), A = nz([0, -0.75, 0.66]);
const C1 = [0, 1.75, 0];
// los bujes salientes quedan a 0.72 del centro de cada rótula: el hueco del zócalo queda afuera de la bola
const BOSS = 0.72;
const P1 = add(C1, D1, BOSS), L1 = 3.4, P2 = add(P1, D1, L1), C2 = add(P2, D1, 0.5);
const PA = add(C2, D2, BOSS), L2 = 3.2, P3 = add(PA, D2, L2), C3 = add(P3, D2, 0.45);
const PS = add(C3, A, 0.68);
const LEDP = add(PS, A, 0.65), LEDH = 0.78, DIFP = add(LEDP, A, LEDH);
const SIDE = 0.68; // bujes laterales de resortes y perillas
const SPR = 0.8; // eje de los resortes (x)

/** Torno a lo largo de la dirección d desde p: profile [[r, h]]. */
const latheAlong = (b, p, d, profile, color, seg = 32) => b.latheIn(profile, frameMatrix(p, d, Math.abs(d[0]) > 0.9 ? Y : X), color, seg);
const rod = (b, p, d, r, len, color) => latheAlong(b, p, d, [[0, 0], [r - 0.03, 0], [r, 0.03], [r, len - 0.03], [r - 0.03, len], [0, len]], color, 24);
const ball = (b, c, r, color) => b.lathe('y', Array.from({ length: 13 }, (_, i) => { const t = -Math.PI / 2 + (i / 12) * Math.PI; return [Math.cos(t) * r, c[1] + Math.sin(t) * r]; }), color, { seg: 28, center: [c[0], 0, c[2]] });
function helix(b, s, d, len, r, wire, turns, color) {
  const u = v(X), w = new THREE.Vector3().crossVectors(v(d), u).normalize();
  const pts = [];
  const n = Math.round(turns * 14);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * turns * Math.PI * 2;
    pts.push(v(s).addScaledVector(v(d), (len * i) / n).addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r).toArray());
  }
  b.pipe(pts, wire, color, { seg: n * 2, radial: 8 });
}

// ----------------------------------------------------------------- base (raíz)
function base() {
  return elecRoot((b) => {
    b.slab('y', disc(2.4, 0, 0, 56), 0, 0.6, RED, {
      bevel: 0.12,
      sockets: [
        { id: 'post', at: [0, 0.6, 0], face: 'top', ref: X, pattern: 'quad', s: 0.5 },
        { id: 'sw', at: [1.45, 0.6, 0.85], face: 'top', ref: X, pattern: 'mono', s: 0.3 },
        { id: 'foot', at: [1.95, 0, 0], face: 'bottom', ref: X, pattern: 'key2', s: 0.3 },
      ],
    });
    b.tube('y', 0.7, 0.95, 0.6, 0.68, STEEL, { center: [0, 0, 0] });
  }, { name: 'Base', sym: 0 });
}

const foot = part([1.95, 0, 0], NY, 'key2', 0.3, ELEC.black, (b) => {
  b.tube('y', 1.55, 2.32, -0.16, 0, ELEC.black, { seg: 56 });
}, 'Pie de goma');

const swtch = part([1.45, 0.6, 0.85], Y, 'mono', 0.3, ELEC.dark, (b) => {
  box3(b, [1.1, 1.8], [0.6, 0.85], [0.6, 1.1], ELEC.dark, { r: 0.08, axis: 'y' });
  box3(b, [1.32, 1.58], [0.85, 1.12], [0.72, 0.98], ELEC.white, { r: 0.05, bevel: 0.03, axis: 'y' });
}, 'Interruptor');

const post = part([0, 0.6, 0], Y, 'quad', 0.5, STEEL, (b) => {
  cyl(b, 'y', 0.45, 0.6, 1.55, STEEL, [0, 0, 0], 28);
  ball(b, C1, 0.5, STEEL);
  b.boss('arm1', P1, D1, X, 'tri', 0.4, STEEL, { embed: 0.3 });
  b.boss('spr1', [SIDE, C1[1], 0], X, Y, 'mono', 0.25, STEEL, { embed: 0.3 });
}, 'Columna', { sym: 0 });

const arm1 = part(P1, D1, 'tri', 0.4, RED, (b) => {
  rod(b, P1, D1, 0.25, L1 - 0.4 * 0.44, RED); // el último tramo es el hueco del buje
  b.boss('elbow', P2, D1, X, 'duo', 0.4, REDD, { embed: 0.3 });
}, 'Brazo inferior');

const spring = (from, d, len, armR) => (b) => {
  latheAlong(b, from, X, [[0, 0], [0.09, 0], [0.09, SPR - from[0] + 0.12], [0, SPR - from[0] + 0.12]], STEEL, 12);
  helix(b, [SPR, from[1], from[2]], d, len, 0.13, 0.035, 9, STEEL);
  // la otra punta se engancha al brazo: alambre hasta una abrazadera que lo rodea
  const end = add([SPR, from[1], from[2]], d, len);
  b.pipe([end, add(end, d, 0.06), [armR + 0.02, ...add(end, d, 0.06).slice(1)]], 0.035, STEEL, { seg: 6, radial: 8 });
  latheAlong(b, add([0, from[1], from[2]], d, len), d, [[armR - 0.01, -0.02], [armR + 0.06, -0.02], [armR + 0.06, 0.14], [armR - 0.01, 0.14]], STEEL, 28);
};
const spring1 = part([SIDE, C1[1], 0], X, 'mono', 0.25, STEEL, spring([SIDE, C1[1], 0], D1, 3.3, 0.25), 'Resorte inferior', { ref: Y });

const elbow = part(P2, D1, 'duo', 0.4, STEEL, (b) => {
  ball(b, C2, 0.5, STEEL);
  b.boss('arm2', PA, D2, X, 'key3', 0.4, STEEL, { embed: 0.3 });
  b.boss('spr2', [SIDE, C2[1], C2[2]], X, Y, 'key2', 0.25, STEEL, { embed: 0.3 });
  b.boss('knob', [-SIDE, C2[1], C2[2]], NX, Y, 'hex', 0.3, STEEL, { embed: 0.3 });
}, 'Codo');

const knob = (c, name) => part([-SIDE, c[1], c[2]], NX, 'hex', 0.3, ELEC.dark, (b) => {
  latheAlong(b, [-SIDE, c[1], c[2]], NX, [[0, 0], [0.42, 0], [0.45, 0.06], [0.45, 0.3], [0.36, 0.38], [0, 0.38]], ELEC.dark, 6);
}, name, { ref: Y, sym: 60 });

const arm2 = part(PA, D2, 'key3', 0.4, RED, (b) => {
  rod(b, PA, D2, 0.23, L2 - 0.38 * 0.44, RED);
  b.boss('head', P3, D2, X, 'quad', 0.38, REDD, { embed: 0.3 });
}, 'Brazo superior');

const spring2 = part([SIDE, C2[1], C2[2]], X, 'key2', 0.25, STEEL, spring([SIDE, C2[1], C2[2]], D2, 2.7, 0.23), 'Resorte superior', { ref: Y });

const head = part(P3, D2, 'quad', 0.38, STEEL, (b) => {
  ball(b, C3, 0.45, STEEL);
  b.boss('shade', PS, A, X, 'tri', 0.4, STEEL, { embed: 0.3 });
  b.boss('knob', [-SIDE, C3[1], C3[2]], NX, Y, 'hex', 0.3, STEEL, { embed: 0.3 });
}, 'Junta de cabeza');

const shade = part(PS, A, 'tri', 0.4, RED, (b) => {
  // cáscara roja por fuera y forro claro por dentro: dos sólidos pegados (la cara que comparten queda adentro)
  latheAlong(b, PS, A, [[0, 0], [0.5, 0], [0.62, 0.35], [1.72, 2.08], [1.75, 2.14], [1.66, 2.14], [1.645, 2.1], [0.56, 0.42], [0, 0.42]], RED, 48);
  latheAlong(b, PS, A, [[0, 0.42], [0.56, 0.42], [1.645, 2.1], [1.62, 2.1], [0.52, 0.47], [0, 0.47]], 0xfff2e0, 48);
  b.boss('led', LEDP, A, X, 'quad', 0.35, STEEL, { embed: 0.15 });
}, 'Pantalla', { sym: 0 });

const led = part(LEDP, A, 'quad', 0.35, ELEC.white, (b) => {
  latheAlong(b, LEDP, A, [[0, 0], [0.32, 0], [0.32, 0.25], [0.42, 0.42], [0.4, 0.6], [0.28, 0.66], [0, 0.67]], ELEC.led, 28);
  b.boss('dif', DIFP, A, X, 'duo', 0.25, ELEC.white, { embed: 0.25 });
}, 'LED', { sym: 90 });

const diffuser = part(DIFP, A, 'duo', 0.25, ELEC.white, (b) => {
  const k = 2.06 - 0.65 - LEDH; // del LED a la boca
  latheAlong(b, DIFP, A, [[0, 0], [0.13, 0], [0.13, k], [0, k]], ELEC.white, 16);
  // difusor opalino (opaco, sin vidrio: no se ve borroso) con su aro
  latheAlong(b, add(DIFP, A, k - 0.06), A, [[0, -0.02], [1.42, -0.02], [1.42, 0], [1.34, 0.05], [0, 0.07]], 0xfff7ea, 48);
  latheAlong(b, add(DIFP, A, k - 0.09), A, [[1.34, 0], [1.44, 0], [1.44, 0.1], [1.34, 0.1]], ELEC.white, 48);
}, 'Difusor', { sym: 180 });

// ----------------------------------------------------------------- cinemática
const UPPER = ['arm2', 'spring2', 'head', 'knobH', 'shade', 'led', 'diff'];
const HEAD = ['shade', 'led', 'diff'];
function props(L) {
  let g = L.props?.lamp;
  if (!g) {
    g = new THREE.Group();
    const beam = beamMesh(1.5, 2.2, 0xfff0c8);
    beam.matrixAutoUpdate = false;
    const spot = spotMesh(0xffe7b0);
    spot.rotation.x = -Math.PI / 2;
    g.add(beam, spot);
    L.prop('lamp', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 6,
  look: [0, 1.2, 0],
  camMargin: 0.95,
  show(L, tl, { u, done }) {
    const g = props(L);
    const [beam, spot] = g.children;
    const glow = lights(L, 'lamp-led', [{ at: add(LEDP, A, 0.55), color: 0xfff1c0, size: 3.2 }]);
    const I = new THREE.Matrix4();
    if (done) { poseParts(L, 'A', UPPER, I); poseParts(L, 'A', ['arm1', 'spring1', 'elbow', 'knobE'], I); glow(0); g.visible = false; return; }
    g.visible = true;
    // clic del interruptor y la luz prende
    if (u >= 0 && !tl.clk) { tl.clk = true; L.game.audio.detent?.(); notes(L, [[0.05, 1200, 0.03, 0.08]]); }
    if (u < 0) tl.clk = false;
    const on = u < 0 ? 0 : Math.min(1, u / 0.25) * (u < 0.12 ? 0.6 : 1);
    // articulaciones: el brazo inferior cabecea, el codo abre y la cabeza mira de lado a lado
    const m = Math.max(0, Math.min(1, (u - 1.0) / 1.0));
    const a1 = 7 * Math.sin((u - 1) * 1.1) * m;
    const a2 = -10 * Math.sin((u - 1) * 0.9) * m;
    const a3 = 14 * Math.sin((u - 1) * 1.4) * m;
    const M1 = rotAbout(C1, X, a1);
    const M2 = M1.clone().multiply(rotAbout(C2, X, a2));
    const M3 = M2.clone().multiply(rotAbout(C3, [0, 1, 0], a3));
    poseParts(L, 'A', ['arm1', 'spring1', 'elbow', 'knobE'], M1);
    poseParts(L, 'A', ['arm2', 'spring2', 'head', 'knobH'], M2);
    poseParts(L, 'A', HEAD, M3);
    // haz y mancha en el piso, desde la boca de la pantalla
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    const W = root.matrixWorld.clone().multiply(M3);
    const mouth = v(add(PS, A, 2.0)).applyMatrix4(W);
    const dir = v(A).transformDirection(W);
    const floorY = tl.prop.position.y + 0.01;
    const len = Math.max(1, (mouth.y - floorY) / Math.max(0.2, -dir.y));
    beam.matrix.compose(mouth, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), new THREE.Vector3(1, 1, len));
    beam.visible = on > 0.01;
    for (const c of beam.children) c.material.opacity = 0.42 * on;
    const hit = mouth.clone().addScaledVector(dir, len);
    spot.position.set(hit.x, floorY, hit.z);
    spot.scale.setScalar(3.6);
    spot.material.opacity = on;
    spot.visible = beam.visible;
    glow(on);
    // el destello del LED sigue a la cabeza
    const gl = L.props['lamp-led'].children[0];
    gl.position.copy(v(add(LEDP, A, 0.55)).applyMatrix4(W));
  },
});

export const LAMPARA = {
  id: 'elec-lampara',
  workshop: 'electronica',
  order: 4,
  name: 'Lámpara de escritorio',
  subtitle: 'Brazos que entran inclinados, articulaciones con resortes y una pantalla con LED.',
  doneTitle: '¡LÁMPARA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Lámpara', root: base, zoom: 1.7,
      steps: [
        { id: 'foot', name: 'Pie de goma', make: foot, host: { part: 'root', socket: 'foot' } },
        { id: 'switch', name: 'Interruptor', make: swtch, host: { part: 'root', socket: 'sw' } },
        { id: 'post', name: 'Columna', make: post, host: { part: 'root', socket: 'post' } },
        { id: 'arm1', name: 'Brazo inferior', make: arm1, host: { part: 'post', socket: 'arm1' } },
        { id: 'spring1', name: 'Resorte inferior', make: spring1, host: { part: 'post', socket: 'spr1' } },
        { id: 'elbow', name: 'Codo', make: elbow, host: { part: 'arm1', socket: 'elbow' } },
        { id: 'knobE', name: 'Perilla del codo', make: knob(C2, 'Perilla del codo'), host: { part: 'elbow', socket: 'knob' } },
        { id: 'arm2', name: 'Brazo superior', make: arm2, host: { part: 'elbow', socket: 'arm2' } },
        { id: 'spring2', name: 'Resorte superior', make: spring2, host: { part: 'elbow', socket: 'spr2' } },
        { id: 'head', name: 'Junta de cabeza', make: head, host: { part: 'arm2', socket: 'head' } },
        { id: 'knobH', name: 'Perilla de la cabeza', make: knob(C3, 'Perilla de la cabeza'), host: { part: 'head', socket: 'knob' } },
        { id: 'shade', name: 'Pantalla', make: shade, host: { part: 'head', socket: 'shade' } },
        { id: 'led', name: 'LED', make: led, host: { part: 'shade', socket: 'led' } },
        { id: 'diff', name: 'Difusor', make: diffuser, host: { part: 'led', socket: 'dif' } },
      ],
    },
  ],
  finale,
  exploreMotor: 0,
  screwAt: { switch: [[-0.25, 0], [0.25, 0]] }, // en la chapa del interruptor, a los lados de la tecla
  shots: { center: [0, 4, 1] },
  thumb: { yaw: -58, pitch: 14 },
};
export const LAMPARA_GEOM = { C1, C2, C3, D1, D2, A, PS, LEDP };
