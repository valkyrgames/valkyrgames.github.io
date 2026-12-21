// ELECTRÓNICA 3 — CONTROL REMOTO
//
// Un control acostado: la carcasa inferior es una bandeja con su compartimiento de pilas atrás.
// Primero la plaqueta (chip y LED infrarrojo), después los contactos y las dos pilas; arriba de la
// plaqueta van el teclado de goma, la botonera de colores y el botón de encendido. La carcasa de
// arriba baja con los agujeros justos para que asomen las teclas, y la tapa cierra las pilas.
//
// Marco U (se arma acostado, B = U): el piso en y = 0, la punta (LED infrarrojo) mira a +z.
//   bandeja  x ±1.6, z ±4.5, piso y 0..0.5, paredes hasta y 1.25
//   plaqueta y 0.5..1.0, z -0.8..3.6 · pilas z -3.45..-1.8 (eje z) · tapas y 1.25..1.7

import * as THREE from 'three';
import { ELEC, elecRoot, part, box3, cyl, plateY, rect, disc, roundRect, X, Y, Z, deviceFinale, lights, move, notes, screen } from './kit.js';

const BODY = 0x2d3240, TOP = 0x3a4052;
const W = { x: 1.6, z: 4.5, fl: 0.5, top: 1.25, t: 0.25 };
const PCB = { x: 1.0, z0: -1.0, z1: 3.6, y1: 1.0 };
const CHIP = { z: -0.5 }; // centro del chip (8 patas, 4 por lado)
const PIN = (i) => CHIP.z - 0.27 + i * 0.18; // z de cada pata
const IRL = 0.41; // patas del LED infrarrojo (x ±IRL)
const PCB_SCR = [[-0.76, -0.62], [0.76, -0.62]]; // tornillos: atrás, a los lados del chip
const KEYS = [];
for (const z of [0.22, 0.85, 1.48]) for (const x of [-0.64, 0, 0.64]) KEYS.push([x, z]);
const COLORS = [[-0.72, ELEC.red], [-0.24, ELEC.green], [0.24, ELEC.yellow], [0.72, ELEC.blue]];
const STRIP = { z: 2.1, hz: 0.2 };
const PWR = { z: 2.85, r: 0.3 };
const IR = { z: 3.35 };
const BAT = { x: 0.45, r: 0.33, y: 0.84, z0: -3.45, z1: -1.8 };
const POST = { x: 1.1, zf: 3.95, zb: -3.95, s: 0.28 };

function tray() {
  return elecRoot((b) => {
    box3(b, [-W.x, W.x], [0, W.fl], [-W.z, W.z], BODY, {
      r: 0.5,
      sockets: [
        { id: 'pcb', face: '+y', at: [0, W.fl, 1.3], pattern: 'key2', s: 0.5 },
        { id: 'conB', face: '+y', at: [0, W.fl, -4.0], pattern: 'mono', s: 0.3 },
        { id: 'conF', face: '+y', at: [0, W.fl, -1.5], pattern: 'key2', s: 0.3 },
        { id: 'bat1', face: '+y', at: [-BAT.x, W.fl, -2.62], pattern: 'duo', s: 0.3 },
        { id: 'bat2', face: '+y', at: [BAT.x, W.fl, -2.62], pattern: 'duo', s: 0.3 },
      ],
    });
    for (const sx of [-1, 1]) box3(b, sx < 0 ? [-W.x, -W.x + W.t] : [W.x - W.t, W.x], [W.fl - 0.02, W.top], [-W.z + 0.1, W.z - 0.1], BODY, { r: 0.1, axis: 'y' });
    for (const sz of [-1, 1]) box3(b, [-W.x + 0.1, W.x - 0.1], [W.fl - 0.02, W.top], sz < 0 ? [-W.z, -W.z + W.t] : [W.z - W.t, W.z], BODY, { r: 0.1, axis: 'y' });
    // postes de las tapas
    box3(b, [POST.x - 0.27, POST.x + 0.27], [W.fl - 0.02, W.top], [POST.zf - 0.27, POST.zf + 0.27], BODY, { r: 0.06, sockets: [{ id: 'shell', face: '+y', at: [POST.x, W.top, POST.zf], pattern: 'mono', s: POST.s }] });
    box3(b, [POST.x - 0.27, POST.x + 0.27], [W.fl - 0.02, W.top], [POST.zb - 0.27, POST.zb + 0.27], BODY, { r: 0.06, sockets: [{ id: 'lid', face: '+y', at: [POST.x, W.top, POST.zb], pattern: 'key3', s: POST.s }] });
    // ventana del infrarrojo
    box3(b, [-0.5, 0.5], [0.6, 1.1], [W.z - 0.02, W.z + 0.04], 0x7a1f3a, { r: 0.08, bevel: 0.02, axis: 'z' });
  }, { name: 'Carcasa inferior', sym: 0 });
}

const pcb = part([0, W.fl, 1.3], Y, 'key2', 0.5, ELEC.pcb, (b) => {
  const Yc = PCB.y1, cu = 0xe9a23b, carbon = 0x2f333d, silk = 0xf3f6ec;
  box3(b, [-PCB.x, PCB.x], [W.fl, Yc], [PCB.z0, PCB.z1], ELEC.pcb, {
    r: 0.1,
    sockets: [
      { id: 'chip', face: '+y', at: [0, Yc, CHIP.z], pattern: 'quad', s: 0.3 },
      { id: 'keys', face: '+y', at: [0, Yc, 0.85], pattern: 'key3', s: 0.4 },
      { id: 'colors', face: '+y', at: [0, Yc, STRIP.z], pattern: 'duo', s: 0.24 },
      { id: 'pwr', face: '+y', at: [0, Yc, PWR.z], pattern: 'tri', s: 0.3 },
      { id: 'ir', face: '+y', at: [0, Yc, IR.z], pattern: 'mono', s: 0.25 },
    ],
  });
  // todo lo de arriba de la placa es plano (cobre, carbón, serigrafía): nada asoma ni se cruza
  const tr = (ax, az, bx, bz, w = 0.06) => box3(b, [Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2], [Yc, Yc + 0.006], [Math.min(az, bz) - w / 2, Math.max(az, bz) + w / 2], cu, { r: w / 2 - 0.005, bevel: 0.002 });
  const pad = (x, z, r, c = cu, h = 0.01) => cyl(b, 'y', r, Yc, Yc + h, c, [x, 0, z], 20, 0.003);
  // chip: un pad por pata, y su contorno
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) box3(b, [sx * 0.42 - 0.09, sx * 0.42 + 0.09], [Yc, Yc + 0.01], [PIN(i) - 0.05, PIN(i) + 0.05], cu, { r: 0.02, bevel: 0.003 });
  // teclado de goma: un pad de carbón con anillo de cobre debajo de cada tecla
  for (const [x, z] of KEYS) { b.tube('y', 0.17, 0.21, Yc, Yc + 0.01, cu, { center: [x, 0, z], seg: 28 }); pad(x, z, 0.15, carbon, 0.012); }
  // botonera: un pad por color, y el del encendido
  for (const [x] of COLORS) pad(x, STRIP.z, 0.11, carbon, 0.012);
  b.tube('y', 0.2, 0.26, Yc, Yc + 0.01, cu, { center: [0, 0, PWR.z], seg: 28 });
  pad(0, PWR.z, 0.17, carbon, 0.012);
  // LED infrarrojo
  for (const sx of [-1, 1]) pad(sx * IRL, IR.z, 0.12);
  // pistas: dos buses por afuera que bajan del chip; el del medio para la columna central
  const XB = 0.9;
  for (const sx of [-1, 1]) {
    tr(sx * 0.51, PIN(3), sx * XB, PIN(3)); tr(sx * XB, PIN(3), sx * XB, IR.z);
    for (const z of [0.22, 0.85, 1.48]) tr(sx * XB, z, sx * 0.85, z); // a las teclas de afuera (por su anillo)
    tr(sx * XB, IR.z, sx * (IRL + 0.1), IR.z);
  }
  tr(-XB, PWR.z, -0.26, PWR.z);
  tr(-XB, STRIP.z, XB, STRIP.z);
  tr(0, CHIP.z + 0.36, 0, 1.27); // columna del medio (pasa por sus anillos)
  // serigrafía
  for (const [x0, x1, z0, z1] of [[-0.4, 0.4, CHIP.z - 0.42, CHIP.z - 0.39], [-0.4, 0.4, CHIP.z + 0.39, CHIP.z + 0.42]]) box3(b, [x0, x1], [Yc, Yc + 0.004], [z0, z1], silk, { r: 0.012, bevel: 0.001 });
  b.tube('y', 0.3, 0.33, Yc, Yc + 0.004, silk, { center: [0, 0, PWR.z], seg: 32 });
  for (const [x0, x1, z0, z1] of [[-0.3, 0.3, IR.z - 0.2, IR.z - 0.17], [-0.3, -0.27, IR.z - 0.2, PCB.z1 - 0.06], [0.27, 0.3, IR.z - 0.2, PCB.z1 - 0.06]]) box3(b, [x0, x1], [Yc, Yc + 0.004], [z0, z1], silk, { r: 0.012, bevel: 0.001 });
}, 'Plaqueta');

const chip = part([0, PCB.y1, CHIP.z], Y, 'quad', 0.3, ELEC.black, (b) => {
  box3(b, [-0.34, 0.34], [PCB.y1 + 0.03, PCB.y1 + 0.2], [CHIP.z - 0.36, CHIP.z + 0.36], ELEC.black, { r: 0.04, bevel: 0.02 });
  cyl(b, 'y', 0.05, PCB.y1 + 0.2, PCB.y1 + 0.206, 0x4a4f5c, [-0.2, 0, CHIP.z - 0.22], 12, 0.002); // marca de la pata 1
  // patas en ala de gaviota: salen del costado y apoyan en su pad
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    box3(b, sx < 0 ? [-0.4, -0.34] : [0.34, 0.4], [PCB.y1 + 0.02, PCB.y1 + 0.1], [PIN(i) - 0.035, PIN(i) + 0.035], ELEC.steel, { r: 0.01, bevel: 0.004 });
    box3(b, sx < 0 ? [-0.47, -0.38] : [0.38, 0.47], [PCB.y1 + 0.01, PCB.y1 + 0.04], [PIN(i) - 0.035, PIN(i) + 0.035], ELEC.steel, { r: 0.01, bevel: 0.004 });
  }
}, 'Chip', { sym: 180 });

const irLed = part([0, PCB.y1, IR.z], Y, 'mono', 0.25, ELEC.black, (b) => {
  box3(b, [-0.25, 0.25], [PCB.y1, 1.24], [3.2, 3.5], ELEC.black, { r: 0.04, bevel: 0.02 });
  b.lathe('z', [[0, 3.48], [0.11, 3.48], [0.11, 3.6], [0.09, 3.68], [0, 3.7]], 0x9b2d5a, { seg: 20, center: [0, 1.12, 0] });
}, 'LED infrarrojo');

// contacto trasero con un resorte por pila; el delantero es una chapa plana
const contactB = part([0, W.fl, -4.0], Y, 'mono', 0.3, ELEC.brass, (b) => {
  box3(b, [-0.8, 0.8], [W.fl, 1.15], [-4.23, -3.75], ELEC.brass, { r: 0.06, axis: 'y' });
  for (const x of [-BAT.x, BAT.x]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const t = (i / 40) * 2.5 * Math.PI * 2; pts.push([x + Math.cos(t) * 0.2, BAT.y + Math.sin(t) * 0.2, -3.74 + (0.27 * i) / 40]); }
    b.pipe(pts, 0.04, ELEC.steel, { seg: 80, radial: 8 });
  }
}, 'Contacto trasero');
const contactF = part([0, W.fl, -1.5], Y, 'key2', 0.3, ELEC.brass, (b) => {
  box3(b, [-0.8, 0.8], [W.fl, 1.15], [-1.75, -1.25], ELEC.brass, { r: 0.06, axis: 'y' });
}, 'Contacto delantero');

const battery = (i) => part([i ? BAT.x : -BAT.x, W.fl, -2.62], Y, 'duo', 0.3, ELEC.black, (b) => {
  const x = i ? BAT.x : -BAT.x;
  cyl(b, 'z', BAT.r, BAT.z0 + 0.02, BAT.z1 - 0.12, ELEC.black, [x, BAT.y, 0], 28);
  cyl(b, 'z', BAT.r + 0.006, BAT.z1 - 0.5, BAT.z1 - 0.114, ELEC.copper, [x, BAT.y, 0], 28);
  cyl(b, 'z', 0.12, BAT.z1 - 0.13, BAT.z1 - 0.02, ELEC.steel, [x, BAT.y, 0], 16);
  // apoyo plano debajo (donde va el enchufe)
  box3(b, [x - 0.25, x + 0.25], [W.fl, BAT.y - 0.2], [-2.87, -2.37], ELEC.black, { r: 0.05, bevel: 0.02, axis: 'y' });
}, i ? 'Pila 2' : 'Pila 1');

const keypad = part([0, PCB.y1, 0.85], Y, 'key3', 0.4, ELEC.darkL, (b) => {
  box3(b, [-0.95, 0.95], [PCB.y1 + 0.015, PCB.y1 + 0.1], [-0.06, 1.78], ELEC.darkL, { r: 0.12, bevel: 0.03, axis: 'y' });
  for (const [x, z] of KEYS) cyl(b, 'y', 0.24, PCB.y1 + 0.08, 1.85, 0x5b6276, [x, 0, z], 20);
}, 'Teclado');

const colors = part([0, PCB.y1, STRIP.z], Y, 'duo', 0.24, ELEC.darkL, (b) => {
  box3(b, [-0.95, 0.95], [PCB.y1 + 0.015, 1.2], [STRIP.z - STRIP.hz, STRIP.z + STRIP.hz], ELEC.darkL, { r: 0.08, bevel: 0.03, axis: 'y' });
  for (const [x, c] of COLORS) box3(b, [x - 0.19, x + 0.19], [1.18, 1.85], [STRIP.z - 0.14, STRIP.z + 0.14], c, { r: 0.07, bevel: 0.04, axis: 'y' });
}, 'Botonera de colores');

const power = part([0, PCB.y1, PWR.z], Y, 'tri', 0.3, ELEC.red, (b) => {
  b.lathe('y', [[0, PCB.y1 + 0.015], [PWR.r, PCB.y1 + 0.015], [PWR.r, 1.78], [PWR.r - 0.06, 1.86], [0, 1.88]], ELEC.red, { seg: 28, center: [0, 0, PWR.z] });
  box3(b, [-0.03, 0.03], [1.86, 1.9], [PWR.z - 0.02, PWR.z + 0.16], ELEC.white, { r: 0.01, bevel: 0.005, axis: 'y' });
}, 'Botón de encendido', { sym: 0 });

const shell = part([POST.x, W.top, POST.zf], Y, 'mono', POST.s, TOP, (b) => {
  const holes = [...KEYS.map(([x, z]) => disc(0.3, x, z, 20)), rect(-0.98, 0.98, STRIP.z - 0.23, STRIP.z + 0.23), disc(PWR.r + 0.05, 0, PWR.z, 20)];
  box3(b, [POST.x - 0.27, POST.x + 0.27], [W.top, W.top + 0.1], [POST.zf - 0.27, POST.zf + 0.27], TOP, { r: 0.05, bevel: 0.02, axis: 'y' });
  plateY(b, roundRect(2 * W.x, W.z + 1.15, 0.45, 0, (W.z - 1.15) / 2), holes, W.top + 0.02, 1.7, TOP, 0.03);
}, 'Carcasa superior');

const lid = part([POST.x, W.top, POST.zb], Y, 'key3', POST.s, TOP, (b) => {
  box3(b, [-W.x, W.x], [W.top + 0.02, 1.66], [-W.z, -1.17], TOP, { r: 0.45, axis: 'y' });
  box3(b, [POST.x - 0.27, POST.x + 0.27], [W.top, W.top + 0.1], [POST.zb - 0.27, POST.zb + 0.27], TOP, { r: 0.05, bevel: 0.02, axis: 'y' });
  for (let i = 0; i < 4; i++) { const z = -4.1 + i * 0.22; box3(b, [-0.6, 0.6], [1.66, 1.72], [z, z + 0.1], ELEC.dark, { r: 0.04, bevel: 0.02, axis: 'y' }); }
}, 'Tapa de pilas');

// ----------------------------------------------------------------- cinemática: prende una tele
const TV = { z: 11, w: 6.4, h: 4.2 };
function tvProp(L) {
  let g = L.props?.tv;
  if (!g) {
    g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x2b2f3d, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(TV.w + 0.5, TV.h + 0.5, 0.5), mat);
    body.position.set(0, (TV.h + 0.5) / 2 + 0.9, TV.z + 0.25);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.6), mat);
    foot.position.set(0, 0.45, TV.z + 0.3);
    g.add(body, foot);
    g.matrixAutoUpdate = false;
    L.prop('tv', g);
  }
  return g;
}
const finale = deviceFinale({
  demo: 4.8,
  look: [0, 1.4, 5.5],
  camMargin: 1.45,
  camElev: 22,
  spin: 150,
  show(L, tl, { u, done }) {
    const tv = tvProp(L);
    const root = L.rec.root;
    root.updateWorldMatrix(true, false);
    tv.matrix.copy(root.matrixWorld);
    tv.matrixWorldNeedsUpdate = true;
    tv.visible = true;
    const scr = screen(L, 'tv-scr', { at: [0, 0.9 + (TV.h + 0.5) / 2, TV.z - 0.01], n: [0, 0, -1], ref: [-1, 0, 0], w: TV.w, h: TV.h, res: 128 });
    const pulses = lights(L, 'ir', [0, 1, 2, 3, 4].map((i) => ({ at: [0, 0.9 + i * 0.5, 3.8 + i * 1.6], color: 0xff6b8a, size: 0.9 })).concat([{ at: [0, 1.1, 3.75], color: 0xff6b8a, size: 1.4 }]));
    if (done) { move(L, 'A', 'power', [0, 0, PWR.z], Y, 0, 0); pulses(0); scr(() => {}, 0, 0); return; }
    const pk = u >= 0 && u < 0.35 ? Math.sin((u / 0.35) * Math.PI) : 0;
    move(L, 'A', 'power', [0, 0, PWR.z], Y, 0, -0.14 * pk);
    pulses((i) => (i === 5 ? (u > 0.1 && u < 1.3 ? 0.6 + 0.4 * Math.sin(u * 40) : 0) : u > 0.1 + i * 0.12 && u < 0.5 + i * 0.12 ? 1 : 0));
    if (u >= 0.8 && !tl.tvOn) { tl.tvOn = true; notes(L, [[0, 880, 0.08, 0.2], [0.08, 1318, 0.08, 0.35]]); }
    if (u < 0) tl.tvOn = false;
    const k = u < 0.8 ? 0 : Math.min(1, (u - 0.8) / 0.35);
    scr((c, Wd, H) => {
      // de negro a una línea blanca, y se abre una imagen de colores (barras + sol + logo)
      c.fillStyle = '#0d1020'; c.fillRect(0, 0, Wd, H);
      if (k <= 0) return;
      const open = Math.min(1, k * 1.4);
      const h = Math.max(2, H * open);
      const y0 = (H - h) / 2;
      const cols = ['#ff4f6b', '#ffc93a', '#27c46e', '#2f9bff', '#8250ff', '#ff8a3d'];
      cols.forEach((col, i) => { c.fillStyle = col; c.fillRect((i * Wd) / 6, y0, Wd / 6 + 1, h); });
      if (open >= 1) {
        const t = u - 1.2;
        c.fillStyle = 'rgba(13,16,32,0.55)'; c.fillRect(0, H * 0.32, Wd, H * 0.36);
        c.fillStyle = '#fff'; c.font = `bold ${Math.round(H * 0.2)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(Math.sin(t * 6) > -0.3 ? 'ON' : '', Wd / 2, H / 2);
      }
    }, u, 1);
  },
});

export const CONTROL = {
  id: 'elec-control',
  workshop: 'electronica',
  order: 3,
  name: 'Control remoto',
  subtitle: 'Plaqueta, pilas y teclas en una bandeja; la carcasa baja con los agujeros justos.',
  doneTitle: '¡CONTROL TERMINADO!',
  assemblies: [
    {
      id: 'A', tag: 'A', name: 'Control remoto', root: tray, zoom: 1.45,
      steps: [
        { id: 'pcb', name: 'Plaqueta', make: pcb, host: { part: 'root', socket: 'pcb' } },
        { id: 'chip', name: 'Chip', make: chip, host: { part: 'pcb', socket: 'chip' } },
        { id: 'ir', name: 'LED infrarrojo', make: irLed, host: { part: 'pcb', socket: 'ir' } },
        { id: 'conB', name: 'Contacto trasero', make: contactB, host: { part: 'root', socket: 'conB' } },
        { id: 'conF', name: 'Contacto delantero', make: contactF, host: { part: 'root', socket: 'conF' } },
        { id: 'bat1', name: 'Pila 1', make: battery(0), host: { part: 'root', socket: 'bat1' } },
        { id: 'bat2', name: 'Pila 2', make: battery(1), host: { part: 'root', socket: 'bat2' } },
        { id: 'keys', name: 'Teclado', make: keypad, host: { part: 'pcb', socket: 'keys' } },
        { id: 'colors', name: 'Botonera de colores', make: colors, host: { part: 'pcb', socket: 'colors' } },
        { id: 'power', name: 'Botón de encendido', make: power, host: { part: 'pcb', socket: 'pwr' } },
        { id: 'shell', name: 'Carcasa superior', make: shell, host: { part: 'root', socket: 'shell' } },
        { id: 'lid', name: 'Tapa de pilas', make: lid, host: { part: 'root', socket: 'lid' } },
      ],
    },
  ],
  xray: [{ asm: 'A', part: 'shell' }, { asm: 'A', part: 'lid' }],
  finale,
  exploreMotor: 0,
  shots: { center: [0, 0.8, 0] },
  screwAt: { pcb: PCB_SCR.map(([x, z]) => [x, -(z - 1.3)]) }, // marco de la plaqueta (enchufe en z = 1.3; y local = -z)
  solderAt: { chip: [[-0.43, 0.27], [0.43, 0.27], [-0.43, -0.27], [0.43, -0.27]] }, // estaño en las 4 patas de las puntas
  solderPads: false, // la plaqueta ya trae sus pads
  thumb: { yaw: 30, pitch: 34 },
};
