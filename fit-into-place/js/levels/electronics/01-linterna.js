// ELECTRÓNICA 1 — LINTERNA
//
// Una linterna de mano amarilla con manija: la carcasa trae adentro un tabique (el soporte de la
// batería y del reflector). Por atrás entran la batería, la placa de contactos con su resorte y la
// tapa; por adelante el reflector, el LED y el bisel con la lente; arriba, el interruptor.
// Lo nuevo del taller: piezas que entran POR ADENTRO de una carcasa hueca (la boca del tubo es la
// guía), un componente que va dentro de otro (el LED en el fondo del reflector) y la primera
// cinemática que se enciende: clic, el LED titila, prende y el haz barre una pared.
//
// Marco U (se arma derecha, B = U): el eje de la linterna es z, el frente (la lente) mira a +z.
//   carcasa   tubo r 1.1..1.45, z -4.5..0.9 · cabeza abocinada hasta r 2.1, z 2.3..3.5 (adentro r 1.78)
//   tabique   r 1.15, z 1.2..2.2 (zócalo de la batería atrás, del reflector adelante)
//   batería   r 0.95, z -3.2..1.2 · contactos z -4.15..-3.2 · tapa z -5.35..-4.15
//   reflector z 2.2..3.46 (boca r 1.72) · LED z 2.75..3.24 · bisel z 3.5..4.05 (lente r 1.71)
//   interruptor sobre la carcasa en (y 1.62, z 0.4) · manija y 1.3..3.0, z -3.5..-0.45

import * as THREE from 'three';
import { circlePts, roundRectPts } from '../../parts.js';
import {
  ELEC, elecRoot, elecPart, shell, ring, spring, hingePose, smooth, localBox, beamMesh, spotMesh, glowSprite,
} from './kit.js';

const D2R = Math.PI / 180;
const BODY = { rIn: 1.1, rOut: 1.45, z0: -4.5, flare: 0.9 };
const HEAD = { r: 2.1, rIn: 1.78, z0: 2.3, z1: 3.5 };
const WALL = { r: 1.15, z0: 1.2, z1: 2.2, s: 0.7 };
const BAT = { r: 0.95, z0: -3.2, z1: 1.2 };
const CON = { z0: -4.15, plate: -3.62 };
const CAP = { z0: -5.35, r: 1.56 };
const REF = { hub: 0.66, top: 2.75, mouth: 1.72, z1: 3.46 };
const LENS = { z0: 3.5, z1: 4.05, r: 1.71 };
const SW = { y: 1.7, z: 0.4, s: 0.45, up: 0.12 };
const LUG = { y: 2.3, z0: 2.7, s: 0.3 };
const Z = [0, 0, 1], BACK = [0, 0, -1], UP = [0, 1, 0], X = [1, 0, 0];

// ----------------------------------------------------------------- carcasa (raíz)
function housing() {
  return elecRoot((b) => {
    // tubo + cabeza abocinada, hueca: atrás la boca de la batería, adelante la del reflector
    shell(b, 'z', [
      [BODY.rIn, BODY.z0], [BODY.rOut, BODY.z0], [BODY.rOut, BODY.flare], [HEAD.r, HEAD.z0], [HEAD.r, HEAD.z1],
      [HEAD.rIn, HEAD.z1], [HEAD.rIn, WALL.z1], [BODY.rIn, WALL.z1],
    ], ELEC.yellow, { seg: 64 });
    // tabique interior: zócalos a los dos lados
    b.slab('z', circlePts(WALL.r, 48), WALL.z0, WALL.z1, ELEC.black, {
      bevel: 0.02,
      sockets: [
        { id: 'bat', at: [0, 0, WALL.z0], face: 'bottom', ref: X, pattern: 'quad', s: WALL.s },
        { id: 'refl', at: [0, 0, WALL.z1], face: 'top', ref: X, pattern: 'tri', s: WALL.s },
      ],
    });
    // goma antideslizante: tres aros
    for (const z of [-4.05, -2.5, -0.95]) ring(b, BODY.rOut - 0.04, BODY.rOut + 0.08, z, z + 0.42, ELEC.dark);
    // manija: dos parantes y la barra (goma oscura)
    for (const z of [-3.15, -0.8]) b.box([0, 1.95, z], [0.72, 1.4, 0.7], ELEC.dark, 0.16);
    b.box([0, 2.78, -1.98], [0.86, 0.5, 3.1], ELEC.dark, 0.2);
    for (let i = 0; i < 5; i++) b.box([0, 3.04, -3.0 + i * 0.52], [0.7, 0.05, 0.22], ELEC.darkL, 0.02);
    // oreja del bisel, arriba de la cabeza
    b.slab('z', roundRectPts(0.9, 0.9, 0.18, 0, LUG.y), LUG.z0, HEAD.z1, ELEC.yellow, {
      bevel: 0.05,
      sockets: [{ id: 'bezel', at: [0, LUG.y, HEAD.z1], face: 'top', ref: X, pattern: 'mono', s: LUG.s }],
    });
    // zócalo del interruptor (buje de goma)
    b.boss('sw', [0, SW.y, SW.z], UP, X, 'duo', SW.s, ELEC.black, { embed: 0.32 });
  }, { name: 'Carcasa', sym: 0 });
}

// ----------------------------------------------------------------- piezas de atrás
function battery() {
  return elecPart([0, 0, BAT.z1], BACK, X, 'quad', WALL.s, ELEC.blue, (b) => {
    b.slab('z', circlePts(BAT.r, 48), BAT.z0, BAT.z1, ELEC.blue, {
      bevel: 0.06,
      sockets: [{ id: 'neg', at: [0, 0, BAT.z0], face: 'bottom', ref: X, pattern: 'quad', s: 0.6 }],
    });
    // forro: casquete de cobre adelante (el +), franja blanca y fondo gris
    ring(b, BAT.r - 0.05, BAT.r + 0.025, 0.5, BAT.z1, ELEC.copper);
    ring(b, BAT.r - 0.05, BAT.r + 0.02, -1.2, -0.9, ELEC.white);
    ring(b, BAT.r - 0.05, BAT.r + 0.02, BAT.z0, BAT.z0 + 0.3, ELEC.steel);
  }, { name: 'Batería', sym: 90 });
}

function contacts() {
  return elecPart([0, 0, BAT.z0], BACK, X, 'quad', 0.6, ELEC.brass, (b) => {
    b.slab('z', circlePts(1.0, 48), CON.z0, CON.plate, ELEC.brass, {
      bevel: 0.04,
      sockets: [{ id: 'cap', at: [0, 0, CON.z0], face: 'bottom', ref: X, pattern: 'hex', s: 0.6 }],
    });
    // perno de contacto (lleva el enchufe) y el resorte alrededor
    b.lathe('z', [[0, CON.plate - 0.01], [0.33, CON.plate - 0.01], [0.33, BAT.z0 - 0.04], [0.28, BAT.z0], [0, BAT.z0]], ELEC.brass, { seg: 24 });
    spring(b, 0.64, 0.055, CON.plate + 0.03, BAT.z0 - 0.06, 3, ELEC.steel);
    // dos lengüetas de bronce que tocan la carcasa (cerrar el circuito)
    for (const x of [-1, 1]) b.box([x * 0.82, 0, CON.plate + 0.1], [0.22, 0.42, 0.2], ELEC.copper, 0.05);
  }, { name: 'Contactos', sym: 180 });
}

function tailCap() {
  return elecPart([0, 0, CON.z0], BACK, X, 'hex', 0.6, ELEC.dark, (b) => {
    // (queda 0.02 de aire contra la boca del tubo: la junta se lee como línea fina)
    shell(b, 'z', [[0, CAP.z0], [CAP.r - 0.16, CAP.z0], [CAP.r, CAP.z0 + 0.16], [CAP.r, BODY.z0 - 0.02], [1.04, BODY.z0 - 0.02], [1.04, CON.z0], [0, CON.z0]], ELEC.dark, { seg: 48 });
    // estrías para enroscarla
    for (let i = 0; i < 12; i++) {
      const a = (i * 30) * D2R;
      b.box([Math.cos(a) * CAP.r, Math.sin(a) * CAP.r, (CAP.z0 + BODY.z0) / 2 + 0.05], [0.16, 0.16, 0.6], ELEC.darkL, 0.05, [0, 0, a]);
    }
    // botón de la cola (tapa de goma)
    b.lathe('z', [[0, CAP.z0 - 0.12], [0.55, CAP.z0 - 0.1], [0.62, CAP.z0 + 0.02], [0, CAP.z0 + 0.02]], ELEC.black, { seg: 32 });
  }, { name: 'Tapa trasera', sym: 30 });
}

// ----------------------------------------------------------------- piezas de adelante
function reflector() {
  return elecPart([0, 0, WALL.z1], Z, X, 'tri', WALL.s, ELEC.chrome, (b) => {
    b.slab('z', circlePts(REF.hub, 40), WALL.z1, REF.top, ELEC.steel, {
      bevel: 0.03,
      sockets: [{ id: 'led', at: [0, 0, REF.top], face: 'top', ref: X, pattern: 'quad', s: 0.5 }],
    });
    // copa parabólica cromada (pared fina)
    const cup = [];
    const n = 10;
    for (let i = 0; i <= n; i++) { const k = i / n; cup.push([0.8 + (REF.mouth - 0.8) * Math.sqrt(k), WALL.z1 + (REF.z1 - 0.06 - WALL.z1) * k]); }
    const inner = [];
    for (let i = n; i >= 0; i--) { const k = i / n; inner.push([0.64 + (REF.mouth - 0.1 - 0.64) * Math.sqrt(k), REF.top + 0.006 + (REF.z1 - REF.top - 0.006) * k]); } // apenas arriba del cubo: no comparten cara
    shell(b, 'z', [[0.6, WALL.z1], ...cup, [REF.mouth, REF.z1], ...inner, [0.6, REF.top + 0.006]], ELEC.chrome, { seg: 56 });
  }, { name: 'Reflector', sym: 120 });
}

function led() {
  const z0 = REF.top, z1 = z0 + 0.15;
  return elecPart([0, 0, z0], Z, X, 'quad', 0.5, ELEC.pcb, (b) => {
    b.prism('z', circlePts(0.55, 32), z0, z1, ELEC.pcb, 0.03);
    // pistas y pads de cobre (simétricos de a 90°)
    for (let i = 0; i < 4; i++) {
      const a = (45 + i * 90) * D2R;
      b.box([Math.cos(a) * 0.36, Math.sin(a) * 0.36, z1 + 0.01], [0.16, 0.16, 0.03], ELEC.copper, 0.02);
    }
    // el LED: cuerpo cuadrado blanco y la cúpula
    b.box([0, 0, z1 + 0.07], [0.42, 0.42, 0.14], ELEC.white, 0.04);
    b.lathe('z', [[0, z1 + 0.13], [0.17, z1 + 0.13], [0.17, z1 + 0.2], [0.12, z1 + 0.29], [0, z1 + 0.32]], ELEC.led, { seg: 24 });
  }, { name: 'LED', sym: 90 });
}

function bezel() {
  return elecPart([0, LUG.y, HEAD.z1], Z, X, 'mono', LUG.s, ELEC.dark, (b) => {
    ring(b, LENS.r + 0.01, 2.25, LENS.z0, LENS.z1, ELEC.dark, 64);
    ring(b, 1.55, LENS.r + 0.03, 3.78, LENS.z1, ELEC.dark, 64); // reborde que sujeta la lente
    for (let i = 0; i < 16; i++) {
      const a = (i * 22.5) * D2R;
      b.box([Math.cos(a) * 2.25, Math.sin(a) * 2.25, (LENS.z0 + LENS.z1) / 2], [0.14, 0.14, 0.42], ELEC.darkL, 0.04, [0, 0, a]);
    }
    b.box([0, LUG.y, (LENS.z0 + LENS.z1) / 2], [0.9, 0.9, LENS.z1 - LENS.z0], ELEC.dark, 0.14);
    // lente de vidrio
    b.lathe('z', [[0, 3.53], [LENS.r, 3.53], [LENS.r, 3.75], [0, 3.75]], 'glass', { seg: 48 });
  }, { name: 'Bisel con lente', sym: 0 });
}

function switchButton() {
  return elecPart([0, SW.y, SW.z], UP, X, 'duo', SW.s, ELEC.red, (b) => {
    b.lathe('y', [[0, SW.y], [0.44, SW.y], [0.44, SW.y + 0.1], [0.38, SW.y + 0.24], [0.22, SW.y + 0.33], [0, SW.y + 0.35]], ELEC.red, { seg: 32, center: [0, 0, SW.z] });
  }, { name: 'Interruptor', sym: 0 });
}

// ----------------------------------------------------------------- mecanismo: el interruptor
// Pulsador con retención: apagado queda SW.up más alto; prendido, hundido en su pose de armado.
// (Solo se mueve hacia afuera del zócalo: el enchufe nunca se mete más hondo que al encastrar.)
function raise(L, up) {
  const a = L.asm.A;
  const m = a?.parts.switch;
  if (!m) return;
  if (!m.userData.hinge) hingePose(m, a.root, [0, SW.y, SW.z], UP, 0, 0); // guarda la pose de armado
  hingePose(m, a.root, [0, SW.y, SW.z], UP, 0, SW.up * up);
}
// Explorar con el motor andando: se prende y se apaga una vez por vuelta.
function animate(L, deg) {
  const u = ((deg % 360) + 360) % 360;
  raise(L, u < 180 ? smooth(u / 40) * (1 - smooth((u - 140) / 40)) : 0);
}

// ----------------------------------------------------------------- cinemática final
// 1. la linterna se levanta y gira de tres cuartos; 2. clic del interruptor; 3. el LED titila y
// prende; 4. el haz sale de la lente y barre de un lado al otro mientras la cámara se corre al
// costado para verlo entero.
// titila dos veces y queda prendida
function lightAt(t) {
  if (t >= 3.27) return Math.min(1, 0.6 + ((t - 3.27) / 0.3) * 0.4);
  return (t >= 3.0 && t < 3.06) || (t >= 3.14 && t < 3.19) ? 0.8 : 0;
}
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();

function props(L) {
  let p = L.props?.beam;
  if (!p) {
    const g = new THREE.Group();
    g.name = 'luz-linterna';
    const beam = beamMesh(1.6, 2.6);
    beam.matrixAutoUpdate = false;
    const lens = spotMesh(0xfff6d6);
    lens.matrixAutoUpdate = false;
    const glow = glowSprite(0xfff3c4, 3);
    g.add(beam, lens, glow);
    p = L.prop('beam', g);
  }
  return p;
}

function finale(L, tl) {
  const st = L.game.stage, rec = L.rec, t = tl.t;
  const g = props(L);
  const [beam, lens, glow] = g.children;
  if (!tl.init) {
    tl.init = true;
    L.motor = 0; L.motorTarget = 0; L.crank = 0;
    raise(L, 1);
    const box = localBox(rec.root);
    tl.c = box.getCenter(new THREE.Vector3());
    tl.R = Math.max(3, box.getSize(new THREE.Vector3()).length() / 2);
    L._dispR = tl.R;
    tl.clicked = tl.lit = false;
  }
  g.visible = true;
  // pose: de tres cuartos a apuntando a la pared; cuando prende, barre de lado a lado
  const aim = smooth((t - 0.6) / 2.0);
  const sweep = t > 4.2 ? 13 * Math.sin((t - 4.2) * 0.85) * smooth((t - 4.2) / 1.2) : 0;
  const yaw = -38 * (1 - aim) + sweep;
  const pitch = 4 * Math.sin(t * 0.7) * smooth((t - 4.2) / 1.2);
  const lift = 0.12 * Math.sin(t * 1.3);
  const D = new THREE.Matrix4().makeTranslation(0, lift, 0)
    .multiply(new THREE.Matrix4().makeRotationY(yaw * D2R))
    .multiply(new THREE.Matrix4().makeRotationX(-pitch * D2R))
    .multiply(new THREE.Matrix4().makeTranslation(-tl.c.x, -tl.c.y, -tl.c.z));
  const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  D.decompose(pos, q, sc);
  const k = smooth((t - 0.4) / 1.3);
  L.work.position.lerpVectors(tl.start.p, pos, k);
  L.work.quaternion.slerpQuaternions(tl.start.q, q, k);
  // interruptor: arranca apagado (arriba) y se hunde con el clic
  raise(L, 1 - smooth((t - 2.55) / 0.2));
  if (t > 2.75 && !tl.clicked) { tl.clicked = true; L.game.audio.detent?.(); }
  // luz
  const on = lightAt(t);
  if (on > 0.5 && !tl.lit) {
    tl.lit = true;
    L.game.audio.seatThunk?.(0.5);
    st.camKick = Math.max(st.camKick || 0, 0.25);
  }
  const root = rec.root;
  root.updateWorldMatrix(true, false);
  const M = root.matrixWorld;
  const lensP = _v.set(0, 0, 3.7).applyMatrix4(M);
  const dir = _d.set(0, 0, 1).transformDirection(M);
  const len = 11;
  _q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  beam.matrix.compose(lensP, _q, new THREE.Vector3(1, 1, len));
  beam.visible = on > 0.01;
  for (const m of beam.children) m.material.opacity = (m === beam.children[0] ? 0.5 : 0.42) * on;
  lens.matrix.compose(_v.set(0, 0, 3.76).applyMatrix4(M), _q, new THREE.Vector3(1.75, 1.75, 1));
  lens.material.opacity = 0.9 * on;
  lens.visible = beam.visible;
  glow.position.copy(_v.set(0, 0, 3.15).applyMatrix4(M));
  glow.material.opacity = on;
  glow.visible = beam.visible;
  // cámara: de tres cuartos a la linterna, al costado para ver el haz completo
  const R = tl.R;
  const s2 = smooth((t - 3.5) / 2.4);
  const cA = new THREE.Vector3(0, 0, 0), cB = new THREE.Vector3(0, 0.4, 3.2);
  const c = cA.lerp(cB, s2);
  const dist = THREE.MathUtils.lerp(L._fitDist(R, 1.05), L._fitDist(R + 3.5, 0.95), s2);
  const camYaw = THREE.MathUtils.lerp(28 + t * 4, 70, s2) + (t > 6 ? (t - 6) * 3 : 0);
  const camPitch = THREE.MathUtils.lerp(14, 18, s2);
  st.cine = { pos: L._orbit(camYaw, camPitch, dist, c), look: c, rate: 1.5, fov: 36 };
  if (st.camMode !== 'cine') st.setCamMode('cine');
  if (t > 9.6 && !tl.panel) { tl.panel = true; L.showResults(); }
}

// ----------------------------------------------------------------- definición del nivel
export const LINTERNA = {
  id: 'elec-linterna',
  workshop: 'electronica',
  order: 1,
  name: 'Linterna',
  subtitle: 'Batería, contactos, reflector y LED adentro de una carcasa hueca. Al final, se enciende.',
  doneTitle: '¡LINTERNA TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Linterna', root: housing, zoom: 1.5,
      steps: [
        { id: 'battery', name: 'Batería', make: battery, host: { part: 'root', socket: 'bat' } },
        { id: 'contacts', name: 'Contactos', make: contacts, host: { part: 'battery', socket: 'neg' } },
        { id: 'cap', name: 'Tapa trasera', make: tailCap, host: { part: 'contacts', socket: 'cap' } },
        { id: 'reflector', name: 'Reflector', make: reflector, host: { part: 'root', socket: 'refl' } },
        { id: 'led', name: 'LED', make: led, host: { part: 'reflector', socket: 'led' } },
        { id: 'bezel', name: 'Bisel con lente', make: bezel, host: { part: 'root', socket: 'bezel' } },
        { id: 'switch', name: 'Interruptor', make: switchButton, host: { part: 'root', socket: 'sw' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'root' }], // ver interior: la carcasa translúcida
  animate,
  crankRate: 120,
  crankPeriod: 360,
  finale,
  exploreMotor: 1,
  exploreSound: { kind: 'tick', every: 360 },
  shots: { center: [0, 0, -0.6] },
  thumb: { yaw: 38, pitch: 18 },
};

export const LINTERNA_GEOM = { BODY, HEAD, WALL, BAT, CON, CAP, REF, LENS, SW, LUG };
