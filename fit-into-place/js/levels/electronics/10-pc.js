// ELECTRÓNICA 10 — PC DE ESCRITORIO (setup blanco: gabinete con vidrio y luces, monitor fino,
// teclado y mouse claros, sobre un escritorio de madera)
//
// La obra final del taller, en cinco conjuntos: A el gabinete (placa madre, procesador, disipador y
// su ventilador, dos memorias, placa de video, SSD, fuente, disco, tres ventiladores, panel frontal,
// panel lateral de vidrio y botón de encendido), B el monitor, C el teclado y D el mouse. Después el escritorio
// con su alfombrilla, y en el ensamblaje final se apoyan los cuatro aparatos.
// Lo nuevo: varios aparatos completos que se unen sobre una base común, y la cinemática más grande:
// ventiladores que giran, componentes que se iluminan y un monitor que arranca.
//
// Marco U (todo diseñado en el lugar del escritorio, B = U): la superficie del escritorio en y = 0,
// el usuario del lado +z. Gabinete x 4.6..7.4, z -2.6..2.4 (la placa madre contra x = 7, se arma por
// el lado abierto -x) · monitor centrado en x -1.5, z -2 · teclado z 1.1..3.3 · mouse en (3, 2.5).

import * as THREE from 'three';
import { frameMatrix } from '../../parts.js';
import { ELEC, elecRoot, part, box3, cyl, plateZ, plateY, rect, disc, roundRect, X, Y, Z, NX, NY, NZ, deviceFinale, lights, move, notes, screen, cablePart, decalY, localFrame, drawLogo, gameLogo } from './kit.js';

const CASE = 0x2b303d, CASEL = 0x434a5c, IN = 0x1d2029, INL = 0x353b4b, SILV = 0xcfd5e2, BEZ = 0x1c1f29, KEY = 0x30343f, WOOD = 0xc7a581, WOODL = 0xd9bf9f, RGB = [0x8b4dff, 0x2f9bff, 0x17c3a5, 0xff5fa2];
const T = { x0: 4.6, x1: 7.4, z0: -2.6, z1: 2.4, y1: 6.6 };
const FANF = [[5.8, 2.2], [5.8, 4.3]];
const MOUNT = { tower: [6.0, -0.3], mon: [-1.5, -2.0], kb: [-1.5, 2.2], pad: [4.0, 1.5], mouse: [3.0, 2.5] };
// puertos de atrás del gabinete (x, y en la cara z = T.z0) y carriles de los cables sobre el escritorio
const IO = { x0: 6.35, x1: 6.9 };
const PORT = { kb: [6.5, 4.65], ms: [6.75, 4.95], mon: [5.6, 2.75] };

// ventilador cuadrado con su marco, cubo y aspas, en el plano de un marco F (Z = hacia afuera)
function fan(b, F, size, depth, color = ELEC.dark) {
  const h = size / 2, r = h * 0.88;
  b.holedPlateIn(roundRect(size, size, 0.12), [disc(r, 0, 0, 40)], 0, depth, F, color, 0.03);
  b.latheIn([[0, 0.02], [r * 0.32, 0.02], [r * 0.32, depth - 0.02], [0, depth - 0.02]], F, CASE, 24);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const R = new THREE.Matrix4().makeRotationZ(a);
    const pts = [[r * 0.3, -0.07], [r * 0.97, -0.13], [r * 0.97, 0.13], [r * 0.3, 0.07]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(R)).map((v) => [v.x, v.y]);
    b.prismIn(pts, depth * 0.3, depth * 0.7, F, CASEL, 0.01);
  }
}

// ----------------------------------------------------------------- A · gabinete
function chassis() {
  return elecRoot((b) => {
    box3(b, [5.1, T.x1], [0, 0.5], [T.z0, 2.0], CASE, { r: 0.08 });
    box3(b, [T.x0, 5.1], [0, 0.5], [T.z0, 2.0], CASE, { r: 0.08, sockets: [{ id: 'side', face: '-x', at: [T.x0, 0.25, -0.3], pattern: 'mono', s: 0.25 }] });
    box3(b, [T.x0, T.x1], [0, 0.5], [2.0, T.z1], CASE, { r: 0.08, axis: 'y' });
    box3(b, [T.x0 + 0.05, 6.9], [0.5, 0.52], [T.z0 + 0.5, 2.0], IN, { r: 0.04, bevel: 0.01 }); // bandeja oscura
    for (const [x, z] of [[4.85, -2.35], [7.15, -2.35], [4.85, 2.15], [7.15, 2.15]]) cyl(b, 'y', 0.16, -0.0, 0.06, SILV, [x, 0, z], 16); // patitas
    box3(b, [7.36, T.x1 + 0.02], [0.5, 6.1], [T.z0, T.z1], CASE, { r: 0.06, axis: 'x' });
    // la fuente y el disco entran por el lado abierto y se atornillan contra la bandeja (así se ve el destornillador)
    box3(b, [6.9, 7.36], [0.5, 6.1], [T.z0, T.z1], IN, {
      r: 0.04,
      sockets: [
        { id: 'mobo', face: '-x', at: [6.9, 3.9, -0.3], pattern: 'key3', s: 0.45 },
        { id: 'psu', face: '-x', at: [6.9, 1.15, -1.25], pattern: 'quad', s: 0.4 },
        { id: 'hdd', face: '-x', at: [6.9, 0.9, 1.15], pattern: 'key2', s: 0.35 },
      ],
    });
    box3(b, [T.x0, T.x1], [6.1, T.y1], [T.z0, T.z1], CASE, { r: 0.12, sockets: [{ id: 'power', face: '+y', at: [5.3, T.y1, 1.6], pattern: 'tri', s: 0.3 }] });
    box3(b, [T.x0, 6.92], [0.5, 6.1], [T.z0 - 0.02, T.z0 + 0.03], CASE, { r: 0.04, axis: 'z' }); // la espalda del gabinete, blanca por fuera
    for (let i = 0; i < 6; i++) box3(b, [5.0, 6.25], [4.35 + i * 0.22, 4.43 + i * 0.22], [T.z0 - 0.03, T.z0 - 0.02], CASEL, { r: 0.03, bevel: 0.005, axis: 'z' }); // rejilla del ventilador
    box3(b, [T.x0, 6.9], [0.5, 6.1], [T.z0, -2.1], IN, { r: 0.06, sockets: [{ id: 'rear', face: '+z', at: [5.62, 5.0, -2.1], pattern: 'mono', s: 0.3 }] });
    // atrás: el panel de puertos de la placa madre y la chapa de la placa de video (ahí se enchufan los cables)
    box3(b, [IO.x0, IO.x1], [4.15, 5.95], [T.z0 - 0.06, T.z0 - 0.02], BEZ, { r: 0.04, bevel: 0.01, axis: 'z' });
    const ioS = (id, [x, y]) => ({ sockets: [{ id, face: '-z', at: [x, y, T.z0 - 0.075], pattern: 'mono', s: 0.2 }] });
    for (const [x, y, id] of [[...PORT.kb, 'ioKb'], [...PORT.ms, 'ioMs'], [6.62, 5.35], [6.62, 5.65], [6.62, 4.35]]) box3(b, [x - 0.11, x + 0.11], [y - 0.06, y + 0.06], [T.z0 - 0.075, T.z0 - 0.06], ELEC.steel, { r: 0.02, bevel: 0.004, axis: 'z', ...(id ? ioS(id, [x, y]) : {}) });
    box3(b, [4.95, 6.3], [2.35, 3.15], [T.z0 - 0.06, T.z0 - 0.02], SILV, { r: 0.04, bevel: 0.01, axis: 'z' });
    for (const x of [5.1, 5.35, PORT.mon[0], 5.85, 6.1]) box3(b, [x - 0.09, x + 0.09], [PORT.mon[1] - 0.08, PORT.mon[1] + 0.08], [T.z0 - 0.075, T.z0 - 0.06], BEZ, { r: 0.02, bevel: 0.004, axis: 'z', ...(x === PORT.mon[0] ? ioS('ioMon', PORT.mon) : {}) });
    // frente: marco con las bocas de los ventiladores y tacos de sus zócalos
    const tabs = [[6.55, FANF[0][1] - 0.75, 'f0', 'mono'], [6.55, FANF[1][1] - 0.75, 'f1', 'mono'], [5.8, 5.7, 'front', 'duo']];
    plateZ(b, rect(T.x0, 6.9, 0.5, 6.1), [...FANF.map(([x, y]) => disc(0.82, x, y, 40)), ...tabs.map(([x, y]) => disc(0.22, x, y, 14))], 2.0, 2.5, CASE, 0.03);
    for (const [x, y, id, pattern] of tabs) box3(b, [x - 0.26, x + 0.26], [y - 0.26, y + 0.26], [2.0, 2.5], CASE, { r: 0.05, sockets: [{ id, face: '+z', at: [x, y, 2.5], pattern, s: 0.25 }] });
  }, { name: 'Chasis', sym: 0 }, [{ id: 'mount', at: [MOUNT.tower[0], 0, MOUNT.tower[1]], n: [0, 1, 0], ref: X, pattern: 'quad', s: 0.5, color: CASE }]);
}

const mobo = part([6.9, 3.9, -0.3], NX, 'key3', 0.45, ELEC.pcbD, (b) => {
  box3(b, [6.4, 6.9], [1.9, 5.9], [-1.6, 1.8], ELEC.pcbD, {
    r: 0.08,
    sockets: [
      { id: 'cpu', face: '-x', at: [6.4, 4.8, 0.2], pattern: 'quad', s: 0.35 },
      { id: 'ram1', face: '-x', at: [6.4, 4.8, 1.15], pattern: 'mono', s: 0.18 },
      { id: 'ram2', face: '-x', at: [6.4, 4.8, 1.56], pattern: 'mono', s: 0.18 },
      { id: 'gpu', face: '-x', at: [6.4, 2.75, -0.6], pattern: 'key2', s: 0.35 },
      { id: 'ssd', face: '-x', at: [6.4, 3.7, 1.2], pattern: 'duo', s: 0.18 },
    ],
  });
  for (const z of [-1.3, -0.95]) box3(b, [6.32, 6.4], [5.2, 5.65], [z - 0.12, z + 0.12], ELEC.steel, { r: 0.03, bevel: 0.01, axis: 'x' });
}, 'Placa madre');
const cpu = part([6.4, 4.8, 0.2], NX, 'quad', 0.35, ELEC.steel, (b) => {
  box3(b, [5.9, 6.4], [4.45, 5.15], [-0.15, 0.55], ELEC.steel, { r: 0.06, sockets: [{ id: 'cool', face: '-x', at: [5.9, 4.8, 0.2], pattern: 'tri', s: 0.35 }] });
}, 'Procesador', { sym: 90 });
const cooler = part([5.9, 4.8, 0.2], NX, 'tri', 0.35, ELEC.steel, (b) => {
  box3(b, [5, 5.9], [4.2, 5.4], [-0.35, 0.75], ELEC.steel, { r: 0.06, sockets: [{ id: 'fan', face: '-x', at: [5, 4.8, 0.2], pattern: 'quad', s: 0.3 }] });
  for (let i = 0; i < 3; i++) cyl(b, 'z', 0.07, -0.3, 0.7, ELEC.copper, [5.2 + i * 0.25, 5.45, 0], 10); // caños de calor
  // soporte: dos patas a los costados del procesador y sus pies apoyados en la placa madre (ahí van los tornillos)
  for (const [y0, y1, f0, f1] of [[4.05, 4.2, 3.68, 4.2], [5.4, 5.55, 5.4, 5.9]]) {
    box3(b, [5.75, 6.3], [y0, y1], [-0.1, 0.5], INL, { r: 0.03, bevel: 0.01 });
    box3(b, [6.3, 6.4], [f0, f1], [-0.12, 0.52], INL, { r: 0.04, bevel: 0.01, axis: 'x' });
  }
}, 'Disipador');
const cpuFan = part([5, 4.8, 0.2], NX, 'quad', 0.3, ELEC.dark, (b) => {
  fan(b, frameMatrix([5, 4.8, 0.2], NX, Y), 1.1, 0.4);
}, 'Ventilador del procesador', { sym: 90 });
const ram = (z, id, name) => part([6.4, 4.8, z], NX, 'mono', 0.18, ELEC.dark, (b) => {
  box3(b, [5.8, 6.4], [4.0, 5.6], [z - 0.16, z + 0.16], ELEC.dark, { r: 0.04, axis: 'x' });
  box3(b, [5.72, 5.8], [4.05, 5.45], [z - 0.12, z + 0.12], 0xb48cff, { r: 0.03, bevel: 0.01, axis: 'x' });
}, name);
const gpu = part([6.4, 2.75, -0.6], NX, 'key2', 0.35, INL, (b) => {
  box3(b, [4.9, 6.4], [2.3, 3.2], [-1.9, 1.5], INL, { r: 0.1, axis: 'x' });
  for (const z of [-0.95, 0.55]) b.tube('y', 0.15, 0.62, 2.25, 2.3, ELEC.dark, { center: [5.65, 0, z], seg: 32 });
  box3(b, [4.87, 4.9], [2.55, 2.95], [-1.7, 1.3], 0x2f9bff, { r: 0.03, bevel: 0.01, axis: 'x' });
}, 'Placa de video');
const ssd = part([6.4, 3.7, 1.2], NX, 'duo', 0.18, ELEC.black, (b) => {
  box3(b, [6.25, 6.4], [3.5, 3.9], [0.6, 1.8], ELEC.black, { r: 0.03, axis: 'x' });
  box3(b, [6.23, 6.25], [3.55, 3.85], [0.75, 1.3], ELEC.white, { r: 0.01, bevel: 0.005, axis: 'x' });
}, 'SSD');
const psu = part([6.9, 1.15, -1.25], NX, 'quad', 0.4, ELEC.black, (b) => {
  box3(b, [4.9, 6.9], [0.5, 1.8], [-2.05, -0.45], ELEC.black, { r: 0.08, axis: 'y' });
  b.tube('y', 0.3, 0.62, 1.8, 1.84, INL, { center: [5.9, 0, -1.25], seg: 32 });
}, 'Fuente', { sym: 90 });
const hdd = part([6.9, 0.9, 1.15], NX, 'key2', 0.35, ELEC.steel, (b) => {
  box3(b, [5.0, 6.9], [0.5, 1.3], [0.4, 1.9], ELEC.steel, { r: 0.06, axis: 'y' });
  cyl(b, 'y', 0.5, 1.3, 1.33, 0xdfe4ee, [5.8, 0, 1.15], 28);
}, 'Disco');
const rearFan = part([5.62, 5.0, -2.1], Z, 'mono', 0.3, ELEC.dark, (b) => {
  fan(b, frameMatrix([5.62, 5.0, -2.1], Z, X), 1.65, 0.4);
  box3(b, [5.62 - 0.3, 5.62 + 0.3], [5.0 - 0.3, 5.0 + 0.3], [-2.1, -2.06], ELEC.dark, { r: 0.05, bevel: 0.01, axis: 'z' });
}, 'Ventilador trasero');
const frontFan = (i) => part([6.55, FANF[i][1] - 0.75, 2.5], Z, 'mono', 0.25, ELEC.dark, (b) => {
  fan(b, frameMatrix([FANF[i][0], FANF[i][1], 2.5], Z, X), 1.9, 0.4);
}, 'Ventilador frontal');
const front = part([5.8, 5.7, 2.5], Z, 'duo', 0.25, CASE, (b) => {
  cyl(b, 'z', 0.25, 2.5, 2.92, CASE, [5.8, 5.7, 0], 16);
  plateZ(b, rect(T.x0, T.x1, 0, T.y1), FANF.map(([x, y]) => disc(0.9, x, y, 40)), 2.9, 3.15, CASE, 0.04);
  for (const [x, y] of FANF) b.tube('z', 0.9, 1.0, 3.15, 3.2, RGB[0], { center: [x, y, 0], seg: 48 });
  box3(b, [6.9, 7.0], [0.6, 6.0], [3.15, 3.2], RGB[1], { r: 0.04, bevel: 0.01, axis: 'z' });
  box3(b, [5.3, 6.3], [5.55, 5.85], [3.15, 3.19], CASEL, { r: 0.1, bevel: 0.01, axis: 'z' }); // puertos USB
  for (const x of [5.55, 5.8, 6.05]) box3(b, [x - 0.08, x + 0.08], [5.64, 5.76], [3.19, 3.2], IN, { r: 0.02, bevel: 0.005, axis: 'z' });
}, 'Panel frontal', { sym: 0 });
const side = part([T.x0, 0.25, -0.3], NX, 'mono', 0.25, CASE, (b) => {
  box3(b, [4.32, T.x0 - 0.02], [0, 0.5], [T.z0, T.z1], CASE, { r: 0.08, axis: 'x' });
  box3(b, [4.32, T.x0 - 0.02], [6.1, T.y1], [T.z0, T.z1], CASE, { r: 0.08, axis: 'x' });
  box3(b, [4.32, T.x0 - 0.02], [0.5, 6.1], [T.z0, T.z0 + 0.3], CASE, { r: 0.06, axis: 'x' });
  box3(b, [4.32, T.x0 - 0.02], [0.5, 6.1], [T.z1 - 0.3, T.z1], CASE, { r: 0.06, axis: 'x' });
  // el vidrio entra en el marco (sus bordes quedan adentro de los perfiles: nada coplanar que tiemble)
  box3(b, [4.36, 4.48], [0.42, 6.18], [T.z0 + 0.22, T.z1 - 0.22], 'glass', { r: 0.03, bevel: 0.01, axis: 'x' });
  for (const [y, z] of [[0.75, T.z0 + 0.15], [0.75, T.z1 - 0.15], [5.85, T.z0 + 0.15], [5.85, T.z1 - 0.15]]) cyl(b, 'x', 0.09, 4.26, 4.34, SILV, [0, y, z], 14); // tornillos de mano
}, 'Panel lateral');
const power = part([5.3, T.y1, 1.6], Y, 'tri', 0.3, ELEC.steel, (b) => {
  b.lathe('y', [[0, T.y1], [0.4, T.y1], [0.4, T.y1 + 0.1], [0.3, T.y1 + 0.16], [0, T.y1 + 0.17]], ELEC.steel, { seg: 28, center: [5.3, 0, 1.6] });
  b.tube('y', 0.12, 0.18, T.y1 + 0.16, T.y1 + 0.18, 0x7fc4ff, { center: [5.3, 0, 1.6], seg: 20 });
}, 'Botón de encendido', { sym: 120 });

// ----------------------------------------------------------------- B · monitor
const SCR = { x0: -4.85, x1: 1.85, y0: 2.2, y1: 5.95 };
function monBase() {
  return elecRoot((b) => {
    box3(b, [-2.8, -0.2], [0, 0.22], [-2.9, -1.1], SILV, { r: 0.6, sockets: [{ id: 'stand', face: '+y', at: [-1.5, 0.22, -2.2], pattern: 'quad', s: 0.4 }] });
  }, { name: 'Base del monitor', sym: 0 }, [{ id: 'mount', at: [MOUNT.mon[0], 0, MOUNT.mon[1]], n: [0, 1, 0], ref: X, pattern: 'key3', s: 0.5, color: CASE }]);
}
const stand = part([-1.5, 0.22, -2.2], Y, 'quad', 0.4, SILV, (b) => {
  cyl(b, 'y', 0.68, 0.22, 0.32, SILV, [-1.5, 0, -2.2], 40); // brida del pie: se atornilla a la base, a los costados del brazo
  box3(b, [-1.8, -1.2], [0.3, 3.8], [-2.45, -1.85], SILV, { r: 0.22, sockets: [{ id: 'panel', face: '+z', at: [-1.5, 3.4, -1.85], pattern: 'key3', s: 0.35 }] });
}, 'Brazo');
const backPanel = part([-1.5, 3.4, -1.85], Z, 'key3', 0.35, CASE, (b) => {
  box3(b, [-3.0, 0.0], [2.6, 5.0], [-2.05, -1.85], CASE, { r: 0.5, axis: 'z' }); // joroba de atrás
  box3(b, [-5, 2], [1.8, 6.2], [-1.85, -1.4], CASE, {
    r: 0.2,
    sockets: [
      { id: 'board', face: '+z', at: [-1.5, 3.8, -1.4], pattern: 'key2', s: 0.4 },
      { id: 'bezel', face: '+z', at: [1.75, 2.0, -1.4], pattern: 'mono', s: 0.2 },
      { id: 'btns', face: '-z', at: [1.2, 2.4, -1.85], pattern: 'duo', s: 0.2 },
      { id: 'cover', face: '-z', at: [0.1, 2.5, -1.85], pattern: 'mono', s: 0.25 },
    ],
  });
}, 'Panel trasero');
const board = part([-1.5, 3.8, -1.4], Z, 'key2', 0.4, ELEC.pcb, (b) => {
  box3(b, [-2.6, -0.4], [3.1, 4.5], [-1.4, -0.9], ELEC.pcb, { r: 0.06, sockets: [{ id: 'lcd', face: '+z', at: [-1.5, 3.8, -0.9], pattern: 'key2', s: 0.35 }] });
}, 'Placa controladora');
const lcd = part([-1.5, 3.8, -0.9], Z, 'key2', 0.35, ELEC.black, (b) => {
  box3(b, [SCR.x0, SCR.x1], [SCR.y0, SCR.y1], [-0.9, -0.7], 0x15182a, { r: 0.04, axis: 'z' });
}, 'Pantalla');
const bezel = part([1.75, 2.0, -1.4], Z, 'mono', 0.2, BEZ, (b) => {
  cyl(b, 'z', 0.18, -1.4, -0.98, BEZ, [1.75, 2.0, 0], 14);
  box3(b, [-5, 2], [1.8, SCR.y0 - 0.02], [-1.0, -0.5], CASE, { r: 0.1, sockets: [{ id: 'led', face: '+z', at: [0.9, 2.0, -0.5], pattern: 'mono', s: 0.18 }] });
  box3(b, [-5, 2], [SCR.y1 + 0.02, 6.2], [-1.0, -0.5], BEZ, { r: 0.1, axis: 'z' });
  box3(b, [-5, SCR.x0 - 0.02], [SCR.y0 - 0.02, SCR.y1 + 0.02], [-1.0, -0.5], BEZ, { r: 0.06, axis: 'z' });
  box3(b, [SCR.x1 + 0.02, 2], [SCR.y0 - 0.02, SCR.y1 + 0.02], [-1.0, -0.5], BEZ, { r: 0.06, axis: 'z' });
}, 'Marco');
const monLed = part([0.9, 2.0, -0.5], Z, 'mono', 0.18, ELEC.white, (b) => {
  b.lathe('z', [[0, -0.5], [0.12, -0.5], [0.12, -0.44], [0, -0.42]], 0x7fc4ff, { seg: 14, center: [0.9, 2.0, 0] });
}, 'LED del monitor');
const monBtns = part([1.2, 2.4, -1.85], NZ, 'duo', 0.2, CASEL, (b) => {
  box3(b, [0.95, 1.45], [2.0, 2.9], [-2.02, -1.87], CASEL, { r: 0.08, axis: 'z' });
  for (const y of [2.15, 2.45, 2.75]) cyl(b, 'z', 0.08, -2.08, -2.02, SILV, [1.2, y, 0], 12);
}, 'Botones del monitor');
const monCover = part([0.1, 2.5, -1.85], NZ, 'mono', 0.25, CASE, (b) => {
  // sobresale de la joroba (z -2.05): sin caras coplanares con el panel trasero
  box3(b, [-0.6, 0.8], [2.05, 3.0], [-2.11, -1.87], CASE, { r: 0.1, axis: 'z' });
  for (let i = 0; i < 4; i++) box3(b, [-0.45 + i * 0.32, -0.3 + i * 0.32], [2.3, 2.75], [-2.14, -2.11], ELEC.black, { r: 0.03, bevel: 0.01, axis: 'z' });
}, 'Tapa de conectores');

// ----------------------------------------------------------------- C · teclado
// teclado 60% en inglés (QWERTY de EE. UU.): cinco filas de 15 unidades, con las letras pintadas
const ROWS = [1.48, 1.87, 2.26, 2.65, 3.04];
const KB = { y0: 0.16, y1: 0.22, yp: 0.25, yk: 0.38 }; // bandeja, placa, chapa y teclas: finito como uno de verdad
const KX0 = -4.35, KU = 5.7 / 15; // borde izquierdo y ancho de una unidad de tecla
const LAYOUT = [
  [['esc'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['-'], ['='], ['⌫', 2]],
  [['tab', 1.5], ['Q'], ['W'], ['E'], ['R'], ['T'], ['Y'], ['U'], ['I'], ['O'], ['P'], ['['], [']'], ['\\', 1.5]],
  [['caps', 1.75], ['A'], ['S'], ['D'], ['F'], ['G'], ['H'], ['J'], ['K'], ['L'], [';'], ["'"], ['enter', 2.25]],
  [['shift', 2.25], ['Z'], ['X'], ['C'], ['V'], ['B'], ['N'], ['M'], [','], ['.'], ['/'], ['shift', 2.75]],
  [['ctrl', 1.25], ['win', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25], ['menu', 1.25], ['ctrl', 1.25]],
];
// teclas de cada fila: [x0, x1, letra, unidades]
const KEYS = LAYOUT.map((row) => { let u = 0; return row.map(([t, w = 1]) => { const k = [KX0 + u * KU + 0.02, KX0 + (u + w) * KU - 0.02, t, w]; u += w; return k; }); });
function kbTray() {
  return elecRoot((b) => {
    box3(b, [-4.6, 1.6], [0.02, KB.y0], [1.1, 3.38], SILV, { r: 0.14, sockets: [{ id: 'pcb', face: '+y', at: [-1.5, KB.y0, 2.25], pattern: 'key3', s: 0.4 }] });
    box3(b, [-4.6, 1.6], [KB.y0, KB.y0 + 0.2], [1.1, 1.24], SILV, { r: 0.07, axis: 'x' }); // borde de atrás (lejos del usuario), más alto
    box3(b, [-1.62, -1.38], [0.05, 0.13], [1.08, 1.1], ELEC.black, { r: 0.02, bevel: 0.004, axis: 'z' }); // boca USB
    for (const [x, z] of [[-4.3, 1.3], [1.3, 1.3], [-4.3, 3.15], [1.3, 3.15]]) cyl(b, 'y', 0.1, 0, 0.02, ELEC.black, [x, 0, z], 12); // patitas de goma
  }, { name: 'Base del teclado', sym: 0 }, [{ id: 'mount', at: [MOUNT.kb[0], 0, MOUNT.kb[1]], n: [0, 1, 0], ref: X, pattern: 'key2', s: 0.4, color: CASE }]);
}
const kbPcb = part([-1.5, KB.y0, 2.25], Y, 'key3', 0.4, ELEC.pcbD, (b) => {
  box3(b, [-4.45, 1.45], [KB.y0, KB.y1], [1.27, 3.25], ELEC.pcbD, { r: 0.08, bevel: 0.02, sockets: ROWS.map((z, i) => ({ id: `r${i}`, face: '+y', at: [-1.5, KB.y1, z], pattern: 'mono', s: 0.2 })) });
}, 'Placa del teclado');
const ACC = { esc: ELEC.red, enter: RGB[0] };
const kbRow = (i) => {
  const z = ROWS[i], P = [-1.5, KB.y1, z];
  const make = part(P, Y, 'mono', 0.2, KEY, (b) => {
    box3(b, [KX0, KX0 + 15 * KU], [KB.y1, KB.yp], [z - 0.19, z + 0.19], CASEL, { r: 0.04, bevel: 0.01, axis: 'y' });
    // tecla con la cara de arriba más chica (perfil de tecla de verdad)
    for (const [x0, x1, t] of KEYS[i]) b.prismIn([[x0, z - 0.165], [x1, z - 0.165], [x1, z + 0.165], [x0, z + 0.165]].map(([x, zz]) => [x, -zz]), KB.yp, KB.yk, frameMatrix([0, 0, 0], Y, X), ACC[t] ?? KEY, 0.04);
  }, `Fila de teclas ${i + 1}`);
  return () => {
    const m = make();
    // las letras, blancas, en la cara de arriba de cada tecla
    const w = 5.7, d = 0.36, x0 = KX0;
    decalY(m, localFrame(P, Y), [x0 + w / 2, KB.yk + 0.002, z], w, d, (c, W, H) => {
      const s = W / w;
      c.fillStyle = '#eef1f8'; c.textBaseline = 'middle';
      for (const [a, b2, t, u] of KEYS[i]) {
        if (!t) continue;
        const word = t.length > 1 && t !== '⌫';
        c.font = `${word ? 600 : 700} ${Math.round(H * (word ? 0.3 : 0.46))}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
        // las palabras van arriba a la izquierda (como en los teclados de verdad); las letras, centradas
        if (word && u > 1.2) { c.textAlign = 'left'; c.fillText(t, (a - x0) * s + 0.09 * s, H * 0.4); } else { c.textAlign = 'center'; c.fillText(t, ((a + b2) / 2 - x0) * s, H * 0.52); }
      }
    }, { px: 360 });
    return m;
  };
};

// ----------------------------------------------------------------- D · mouse
const MS = MOUNT.mouse;
const MY = 0.18; // cara de arriba de la base del mouse
function mouseBase() {
  return elecRoot((b) => {
    box3(b, [MS[0] - 0.42, MS[0] + 0.42], [0.03, MY], [MS[1] - 0.8, MS[1] + 0.8], CASEL, {
      r: 0.4,
      axis: 'y',
      sockets: [
        { id: 'pcb', face: '+y', at: [MS[0], MY, MS[1] + 0.15], pattern: 'mono', s: 0.2 },
        { id: 'wheel', face: '+y', at: [MS[0], MY, MS[1] - 0.42], pattern: 'duo', s: 0.14 },
        { id: 'lid', face: '+y', at: [MS[0], MY, MS[1] + 0.55], pattern: 'key2', s: 0.18 },
      ],
    });
    for (const [x, z] of [[0, -0.62], [-0.25, 0.55], [0.25, 0.55]]) cyl(b, 'y', 0.08, 0, 0.03, ELEC.black, [MS[0] + x, 0, MS[1] + z], 12); // patines
  }, { name: 'Base del mouse', sym: 0 }, [{ id: 'mount', at: [MS[0], 0, MS[1]], n: [0, 1, 0], ref: X, pattern: 'tri', s: 0.3, color: CASE }]);
}
const mousePcb = part([MS[0], MY, MS[1] + 0.15], Y, 'mono', 0.2, ELEC.pcb, (b) => {
  box3(b, [MS[0] - 0.28, MS[0] + 0.28], [MY, MY + 0.05], [MS[1] - 0.25, MS[1] + 0.45], ELEC.pcb, { r: 0.04, bevel: 0.015, axis: 'y' });
  box3(b, [MS[0] - 0.1, MS[0] + 0.1], [MY + 0.05, MY + 0.1], [MS[1] + 0.05, MS[1] + 0.25], ELEC.black, { r: 0.02, bevel: 0.01, axis: 'y' }); // sensor
  for (const sx of [-1, 1]) box3(b, [MS[0] + sx * 0.17 - 0.06, MS[0] + sx * 0.17 + 0.06], [MY + 0.05, MY + 0.11], [MS[1] - 0.22, MS[1] - 0.1], ELEC.dark, { r: 0.02, bevel: 0.008, axis: 'y' }); // microswitches de los botones
}, 'Placa del mouse');
const wheel = part([MS[0], MY, MS[1] - 0.42], Y, 'duo', 0.14, ELEC.dark, (b) => {
  for (const sx of [-1, 1]) box3(b, [MS[0] + sx * 0.09 - 0.02, MS[0] + sx * 0.09 + 0.02], [MY, 0.46], [MS[1] - 0.48, MS[1] - 0.36], SILV, { r: 0.015, bevel: 0.005 });
  cyl(b, 'x', 0.02, MS[0] - 0.11, MS[0] + 0.11, SILV, [0, 0.42, MS[1] - 0.42], 8); // eje
  cyl(b, 'x', 0.12, MS[0] - 0.06, MS[0] + 0.06, INL, [0, 0.42, MS[1] - 0.42], 22);
}, 'Rueda', { sym: 180 });
// carcasa: un domo bajo y alargado (torno escalado), con la ranura de la rueda y la raya entre los dos botones
const LID = new THREE.Matrix4().multiplyMatrices(frameMatrix([MS[0], MY, MS[1]], Y, X), new THREE.Matrix4().makeScale(0.42, 0.8, 0.34));
const lidY = (dz) => MY + 0.34 * Math.sqrt(Math.max(0, 1 - (dz / 0.8) ** 2)) * 0.98;
const mouseLid = part([MS[0], MY, MS[1] + 0.55], Y, 'key2', 0.18, CASE, (b) => {
  b.latheIn([[1, 0], [1, 0.08], [0.97, 0.35], [0.88, 0.6], [0.72, 0.8], [0.48, 0.94], [0.2, 0.99], [0, 1]], LID, CASE, 40);
  // ranura de la rueda y raya de los botones, apenas hundidas en la superficie
  box3(b, [MS[0] - 0.08, MS[0] + 0.08], [lidY(-0.42) - 0.03, lidY(-0.42) + 0.006], [MS[1] - 0.58, MS[1] - 0.26], BEZ, { r: 0.05, bevel: 0.01, axis: 'y' });
  for (const dz of [-0.75, -0.65, -0.2, -0.1]) { if (dz > -0.6 && dz < -0.24) continue; const y = lidY(dz); box3(b, [MS[0] - 0.012, MS[0] + 0.012], [y - 0.03, y + 0.004], [MS[1] + dz - 0.05, MS[1] + dz + 0.05], CASEL, { r: 0.008, bevel: 0.003 }); }
}, 'Carcasa del mouse');

// ----------------------------------------------------------------- cables (al final, desde atrás)
// cada cable es la ficha que se enchufa en un puerto de atrás del gabinete; al enchufarla, el cable
// se tiende solo por el escritorio (bajada, carril de atrás) hasta el aparato (cablePart + 'cable').
const CAB = 0x1f222b, ZP = T.z0 - 0.075;
const plug = ([x, y]) => (b) => box3(b, [x - 0.1, x + 0.1], [y - 0.07, y + 0.07], [ZP - 0.22, ZP], ELEC.dark, { r: 0.03, bevel: 0.01, axis: 'z' });
const drop = ([x, y], lane) => [[x, y, ZP - 0.2], [x, y, ZP - 0.34], [x, y - 0.35, lane + 0.04], [x, 0.7, lane], [x - 0.08, 0.07, lane], [x - 0.35, 0.05, lane]];
const cableKb = cablePart([...PORT.kb, ZP], NZ, 'mono', 0.2, CAB, [
  ...drop(PORT.kb, -3.15), [-2.9, 0.05, -3.15], [-3.25, 0.05, -2.8], [-3.3, 0.05, 0.2], [-2.9, 0.05, 0.6], [-1.8, 0.05, 0.62], [-1.5, 0.07, 0.72], [-1.5, 0.08, 0.86],
], plug(PORT.kb), 'Cable del teclado');
const cableMon = cablePart([...PORT.mon, ZP], NZ, 'mono', 0.2, CAB, [
  ...drop(PORT.mon, -3.02), [0.6, 0.05, -3.02], [0.15, 0.06, -2.95], [0, 0.5, -2.75], [-0.055, 1.6, -2.55], [-0.055, 2.42, -2.4], [-0.055, 2.52, -2.3],
], plug(PORT.mon), 'Cable del monitor', { head: [0.2, 0.16, 0.22] });
const cableMs = cablePart([...PORT.ms, ZP], NZ, 'mono', 0.2, CAB, [
  ...drop(PORT.ms, -3.27), [4.25, 0.05, -3.27], [4.05, 0.17, -3.15], [3.95, 0.17, -3.0], [3.9, 0.05, -2.8], [3.75, 0.05, -1.0], [3.5, 0.05, 0.6], [3.15, 0.11, 1.25], [3, 0.12, 1.55], [3, 0.12, 1.74],
], plug(PORT.ms), 'Cable del mouse', { head: null });

// ----------------------------------------------------------------- E · escritorio
function desk() {
  return elecRoot((b) => {
    for (let i = 0; i < 9; i++) { const z = -3.0 + i * 0.8 + (i % 3) * 0.13, x0 = -6.6 + ((i * 2.3) % 4), x1 = x0 + 5 + ((i * 1.7) % 5); box3(b, [x0, Math.min(x1, 7.8)], [0, 0.006], [z - 0.025, z + 0.025], WOODL, { r: 0.02, bevel: 0.002 }); }
    box3(b, [-6.9, 8.1], [-0.62, -0.5], [-3.3, 3.7], 0xa8865f, { r: 0.35, bevel: 0.02 });
    box3(b, [-7, 8.2], [-0.5, 0], [-3.4, 3.8], WOOD, {
      r: 0.4,
      sockets: [
        { id: 'tower', face: '+y', at: [MOUNT.tower[0], 0, MOUNT.tower[1]], pattern: 'quad', s: 0.5 },
        { id: 'mon', face: '+y', at: [MOUNT.mon[0], 0, MOUNT.mon[1]], pattern: 'key3', s: 0.5 },
        { id: 'kb', face: '+y', at: [MOUNT.kb[0], 0, MOUNT.kb[1]], pattern: 'key2', s: 0.4 },
        { id: 'pad', face: '+y', at: [MOUNT.pad[0], 0, MOUNT.pad[1]], pattern: 'mono', s: 0.25 },
        { id: 'mouse', face: '+y', at: [MS[0], 0, MS[1]], pattern: 'tri', s: 0.3 },
      ],
    });
  }, { name: 'Escritorio', sym: 0 });
}
const pad = part([MOUNT.pad[0], 0, MOUNT.pad[1]], Y, 'mono', 0.25, 0x6a4fd8, (b) => {
  plateY(b, roundRect(2.5, 2.6, 0.3, MS[0], 2.45), [disc(0.4, MS[0], MS[1], 24)], 0, 0.06, 0x6a4fd8, 0.03);
}, 'Alfombrilla');

// ----------------------------------------------------------------- cinemática: arranca la PC
function blades(c, W, H, u, col) {
  c.clearRect(0, 0, W, H);
  const r = W / 2;
  c.save(); c.translate(r, r);
  c.fillStyle = '#20232e'; c.beginPath(); c.arc(0, 0, r * 0.98, 0, Math.PI * 2); c.fill();
  c.rotate(u * u * 3 + u * 18);
  for (let i = 0; i < 7; i++) {
    c.rotate((Math.PI * 2) / 7);
    c.fillStyle = 'rgba(90,96,120,0.85)';
    c.beginPath(); c.moveTo(r * 0.3, -3); c.lineTo(r * 0.95, -10); c.lineTo(r * 0.95, 10); c.lineTo(r * 0.3, 3); c.fill();
  }
  c.fillStyle = '#3a4052'; c.beginPath(); c.arc(0, 0, r * 0.3, 0, Math.PI * 2); c.fill();
  c.restore();
  if (col) { c.strokeStyle = col; c.lineWidth = 6; c.beginPath(); c.arc(r, r, r * 0.92, 0, Math.PI * 2); c.stroke(); }
}
gameLogo(); // que ya esté cargado cuando prenda el monitor
function desktop(c, W, H, u) {
  if (u < 2.0) {
    c.fillStyle = '#0d1020'; c.fillRect(0, 0, W, H);
    if (u > 0.3) {
      if (!drawLogo(c, W / 2, H * 0.42, W * 0.36, Math.min(1, (u - 0.3) / 0.3))) {
        c.fillStyle = '#fff'; c.font = `bold ${Math.round(H * 0.12)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('FIT INTO PLACE', W / 2, H * 0.42);
      }
      c.fillStyle = '#8b4dff'; c.fillRect(W * 0.3, H * 0.78, W * 0.4 * Math.min(1, (u - 0.3) / 0.8), 4);
    }
    return;
  }
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2f72ff'); g.addColorStop(1, '#8b4dff');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const k = Math.min(1, (u - 2.0) / 0.5);
  c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillRect(W * 0.12, H * 0.18, W * 0.42 * k, H * 0.5 * k);
  c.fillStyle = '#ffc93a'; c.fillRect(W * 0.12, H * 0.18, W * 0.42 * k, H * 0.07);
  if (k >= 1) drawLogo(c, W * 0.33, H * 0.46, W * 0.24); // el juego abierto en la ventana grande
  c.fillStyle = 'rgba(255,255,255,0.92)'; c.fillRect(W * 0.58, H * 0.3, W * 0.3 * k, H * 0.42 * k);
  c.fillStyle = '#27c46e'; c.fillRect(W * 0.58, H * 0.3, W * 0.3 * k, H * 0.07);
  c.fillStyle = 'rgba(13,16,32,0.6)'; c.fillRect(0, H * 0.9, W, H * 0.1);
  for (let i = 0; i < 5; i++) { c.fillStyle = ['#ff4f6b', '#ffc93a', '#27c46e', '#2f9bff', '#fff'][i]; c.fillRect(W * 0.35 + i * W * 0.065, H * 0.92, W * 0.04, H * 0.06); }
}
const KEYGLOW = [];
ROWS.forEach((z, i) => { for (let k = 0; k < 6; k++) KEYGLOW.push({ at: [-4.0 + k * 1.0, 0.5, z], size: 0.8, i, k }); });
const finale = deviceFinale({
  demo: 7,
  look: [0.6, 2.4, 0],
  spin: 0,
  front: { yaw: 0, sway: 5 }, // de frente: se ve la pantalla del monitor (antes giraba y quedaba de espaldas)
  orbit: 3,
  camMargin: 0.8,
  camElev: 18,
  show(L, tl, { u, done }) {
    const fanScr = [
      screen(L, 'pc-f0', { at: [FANF[0][0], FANF[0][1], 2.92], w: 1.62, h: 1.62, res: 64 }),
      screen(L, 'pc-f1', { at: [FANF[1][0], FANF[1][1], 2.92], w: 1.62, h: 1.62, res: 64 }),
      screen(L, 'pc-fr', { at: [5.62, 5.0, -1.68], w: 1.4, h: 1.4, res: 64 }),
      screen(L, 'pc-fc', { at: [4.58, 4.8, 0.2], n: NX, ref: Z, w: 0.92, h: 0.92, res: 48 }),
    ];
    const mon = screen(L, 'pc-mon', { at: [(SCR.x0 + SCR.x1) / 2, (SCR.y0 + SCR.y1) / 2, -0.68], w: SCR.x1 - SCR.x0 - 0.1, h: SCR.y1 - SCR.y0 - 0.1, res: 192 });
    const rgb = lights(L, 'pc-rgb', [
      { at: [4.75, 3.3, 3.3], size: 3.4 }, { at: [7.25, 3.3, 3.3], size: 3.4 },
      { at: [5.75, 4.8, 1.15], size: 1.6 }, { at: [5.75, 4.8, 1.56], size: 1.6 },
      { at: [4.85, 2.75, -0.2], size: 2.4 }, { at: [5.3, T.y1 + 0.2, 1.6], size: 0.9, color: 0x7fc4ff },
      { at: [0.9, 2.0, -0.35], size: 0.7, color: 0x7fc4ff },
    ].map((it) => ({ color: 0xb48cff, ...it })));
    const keys = lights(L, 'pc-keys', KEYGLOW.map((k) => ({ ...k, color: RGB[(k.k + k.i) % 4] })));
    if (done) { move(L, 'A', 'power', [0, 0, 0], Y, 0, 0); for (const f of fanScr) f(() => {}, 0, 0); mon(() => {}, 0, 0); rgb(0); keys(0); return; }
    const pk = u >= 0 && u < 0.3 ? Math.sin((u / 0.3) * Math.PI) : 0;
    move(L, 'A', 'power', [0, 0, 0], Y, 0, -0.08 * pk);
    const on = u < 0.15 ? 0 : Math.min(1, (u - 0.15) / 0.6);
    const hue = (i, sh = 0) => RGB[Math.floor(u * 2 + i + sh) % 4];
    fanScr.forEach((f, i) => f((c, W, H, uu) => blades(c, W, H, Math.max(0, uu - 0.2), on > 0.5 ? '#' + hue(i).toString(16).padStart(6, '0') : null), u, u >= 0.1 ? 1 : 0));
    mon(desktop, u - 0.8, u >= 0.8 ? 1 : 0);
    const sprites = L.props['pc-rgb'].children;
    sprites.forEach((s, i) => { if (i < 5) s.material.color.setHex(hue(i)); });
    rgb((i) => (i === 6 ? (u > 0.8 ? 1 : 0) : on * (0.6 + 0.4 * Math.sin(u * 3 + i))));
    const wave = (it) => on * Math.max(0, Math.sin(u * 4 - it.k * 0.7 + it.i * 0.5));
    keys((i, it) => 0.25 * on + 0.55 * wave(it));
    if (u < 0) { tl.boot = false; tl.ch = false; }
    if (u >= 0.1 && !tl.boot) {
      tl.boot = true;
      const a = L.game.audio;
      if (a?.ok) a._noise(a.ctx.currentTime + 0.01, 1.6, 'lowpass', 600, 0.7, 0.05 * (a.volume ?? 1), 1.4);
    }
    if (u >= 2.0 && !tl.ch) { tl.ch = true; notes(L, [[0, 523, 0.08, 0.6], [0.15, 659, 0.08, 0.6], [0.3, 784, 0.08, 0.6], [0.45, 1046, 0.1, 1.0]]); }
  },
});

export const PC = {
  id: 'elec-pc',
  workshop: 'electronica',
  order: 10,
  name: 'PC de escritorio',
  subtitle: 'Un setup blanco: gabinete con vidrio y luces, monitor fino, teclado y mouse, que se unen en el escritorio.',
  doneTitle: '¡PC TERMINADA!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Gabinete', root: chassis, zoom: 1.7, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'psu', name: 'Fuente', make: psu, host: { part: 'root', socket: 'psu' } },
        { id: 'hdd', name: 'Disco', make: hdd, host: { part: 'root', socket: 'hdd' } },
        { id: 'rearFan', name: 'Ventilador trasero', make: rearFan, host: { part: 'root', socket: 'rear' } },
        { id: 'mobo', name: 'Placa madre', make: mobo, host: { part: 'root', socket: 'mobo' }, face: 0.85 },
        { id: 'cpu', name: 'Procesador', make: cpu, host: { part: 'mobo', socket: 'cpu' }, face: 0.85 },
        { id: 'cooler', name: 'Disipador', make: cooler, host: { part: 'cpu', socket: 'cool' }, face: 0.45 },
        { id: 'cpuFan', name: 'Ventilador del procesador', make: cpuFan, host: { part: 'cooler', socket: 'fan' }, face: 0.45 },
        { id: 'ram1', name: 'Memoria RAM', make: ram(1.15, 'ram1', 'Memoria RAM'), host: { part: 'mobo', socket: 'ram1' }, face: 0.45 },
        { id: 'ram2', name: 'Memoria RAM', make: ram(1.56, 'ram2', 'Memoria RAM'), host: { part: 'mobo', socket: 'ram2' }, face: 0.45 },
        { id: 'gpu', name: 'Placa de video', make: gpu, host: { part: 'mobo', socket: 'gpu' }, face: 0.45 },
        { id: 'ssd', name: 'SSD', make: ssd, host: { part: 'mobo', socket: 'ssd' }, face: 0.45 },
        { id: 'fan0', name: 'Ventilador frontal', make: frontFan(0), host: { part: 'root', socket: 'f0' } },
        { id: 'fan1', name: 'Ventilador frontal', make: frontFan(1), host: { part: 'root', socket: 'f1' } },
        { id: 'front', name: 'Panel frontal', make: front, host: { part: 'root', socket: 'front' } },
        { id: 'side', name: 'Panel lateral', make: side, host: { part: 'root', socket: 'side' } },
        { id: 'power', name: 'Botón de encendido', make: power, host: { part: 'root', socket: 'power' } },
      ],
    },
    {
      id: 'B', tag: 'B', name: 'Monitor', root: monBase, zoom: 1.6, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'stand', name: 'Brazo', make: stand, host: { part: 'root', socket: 'stand' } },
        { id: 'back', name: 'Panel trasero', make: backPanel, host: { part: 'stand', socket: 'panel' } },
        { id: 'board', name: 'Placa controladora', make: board, host: { part: 'back', socket: 'board' } },
        { id: 'lcd', name: 'Pantalla', make: lcd, host: { part: 'board', socket: 'lcd' } },
        { id: 'bezel', name: 'Marco', make: bezel, host: { part: 'back', socket: 'bezel' } },
        { id: 'led', name: 'LED del monitor', make: monLed, host: { part: 'bezel', socket: 'led' } },
        { id: 'btns', name: 'Botones del monitor', make: monBtns, host: { part: 'back', socket: 'btns' } },
        { id: 'cover', name: 'Tapa de conectores', make: monCover, host: { part: 'back', socket: 'cover' } },
      ],
    },
    {
      id: 'C', tag: 'C', name: 'Teclado', root: kbTray, zoom: 1.5, mount: { part: 'root', plug: 'mount' },
      steps: [
        { id: 'pcb', name: 'Placa del teclado', make: kbPcb, host: { part: 'root', socket: 'pcb' } },
        ...ROWS.map((_, i) => ({ id: `r${i}`, name: `Fila de teclas ${i + 1}`, make: kbRow(i), host: { part: 'pcb', socket: `r${i}` } })),
      ],
    },
    {
      id: 'D', tag: 'D', name: 'Mouse', root: mouseBase, zoom: 1.2, introSpin: 0, introMinR: 1.4, mount: { part: 'root', plug: 'mount' }, // chiquito: se muestra quieto y de cerca
      steps: [
        { id: 'pcb', name: 'Placa del mouse', make: mousePcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'wheel', name: 'Rueda', make: wheel, host: { part: 'root', socket: 'wheel' } },
        { id: 'lid', name: 'Carcasa del mouse', make: mouseLid, host: { part: 'root', socket: 'lid' } },
      ],
    },
    {
      id: 'P', tag: 'E', name: 'Escritorio', root: desk, zoom: 2.4,
      steps: [
        { id: 'pad', name: 'Alfombrilla', make: pad, host: { part: 'root', socket: 'pad' } },
      ],
    },
    {
      id: 'E', tag: 'F', name: 'Ensamblaje final', target: 'P', zoom: 2.4,
      steps: [
        { id: 'joinA', name: 'Gabinete', assembly: 'A', host: { asm: 'P', part: 'root', socket: 'tower' } },
        { id: 'joinB', name: 'Monitor', assembly: 'B', host: { asm: 'P', part: 'root', socket: 'mon' } },
        { id: 'joinC', name: 'Teclado', assembly: 'C', host: { asm: 'P', part: 'root', socket: 'kb' } },
        { id: 'joinD', name: 'Mouse', assembly: 'D', host: { asm: 'P', part: 'root', socket: 'mouse' } },
        { id: 'cMon', name: 'Cable del monitor', make: cableMon, host: { asm: 'A', part: 'root', socket: 'ioMon' }, zoomMin: 0.9 },
        { id: 'cKb', name: 'Cable del teclado', make: cableKb, host: { asm: 'A', part: 'root', socket: 'ioKb' } },
        { id: 'cMs', name: 'Cable del mouse', make: cableMs, host: { asm: 'A', part: 'root', socket: 'ioMs' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'side' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0.6, 2.5, 0] },
  thumb: { yaw: 18, pitch: 18 },
  // los cables: la cámara sigue la punta, de atrás del gabinete hasta el aparato
  toolOpts: { cMon: { cable: { yaw: [150, 210] } }, cKb: { cable: { yaw: [155, 295], el: 72 } }, cMs: { cable: { yaw: [175, 335], el: 58 } } },
  screwAt: { hdd: [[0.15, 0.6], [-0.15, 0.15]], fan0: [[0.03, 1.53], [-1.53, -0.03]], fan1: [[0.03, 1.53], [-1.53, -0.03]], cooler: [[-0.97, 0.2], [-0.97, -0.2], [0.97, 0.2], [0.97, -0.2]], stand: [[-0.5, 0], [0.5, 0]], cover: [[-0.58, -0.38], [0.58, 0.33]] }, // disipador: los pies del soporte (local = (y - 4.8, 0.2 - z)) // en la cara que mira al lado abierto, hacia atrás (el frente del gabinete tapa la otra punta)
};
