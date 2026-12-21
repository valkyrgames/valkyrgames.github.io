// Catálogo de módulos de La Máquina Imposible: el CONTRATO común de cada módulo.
//
// Todo en el marco local del módulo (base en el origen, eje de armado +Y, ver geom.js):
//   steps     -> cuántos encastres lleva y en qué orden (pieza, host, largo sobre el eje)
//   boxes     -> volumen sólido (cajas) en reposo
//   swept     -> volumen que barren sus partes móviles (se reserva igual que el sólido)
//   approach  -> volumen por donde llegan las piezas del módulo (tiene que estar libre al generarlo)
//   ports     -> puertos de salida: struct = ahí puede nacer otro módulo; mech = además pasa giro
//   unlockAt  -> desde qué cantidad de encastres puede aparecer; weight -> peso en el sorteo
//
// Fase 2: Engranajes tiene pasos reales (los mismos del Infinito clásico, ahora sobre el eje del
// módulo). Biela y pistón, Ventilador y Mano robótica llevan su volumen y sus puertos para validar
// el generador; sus piezas y animaciones llegan en la fase 5. El "tallo" es el módulo estructural
// de escape: siempre entra y nunca deja la máquina bloqueada.

import { box } from './geom.js';
import { GEAR } from '../gear-geo.js';
import { CLOCK_DIM as CD, MILL_DIM as MD, LIGHT_DIM as LD, PRESS_DIM as PD } from './mechs2.js';
import { CAROUSEL_DIM as KD, RADAR_DIM as RD, GYRO_DIM as GD, BELLS_DIM as BD, ORRERY_DIM as OD, WEATHER_DIM as WD } from './mechs3.js';
import { UFO_DIM as UD, TOP_DIM as TD, CUPS_DIM as CPD, ROCKET_DIM as RKD, JELLY_DIM as JD } from './mechs4.js';

const SPAWN = 3.3 + 1.3; // distancia de aparición de la pieza (CONFIG.flight.spawnZ) + su largo
const ARM = GEAR.pitchR * 2; // ejes laterales de la placa (2.4)
const TIP = GEAR.tipR + 0.06; // radio exterior de las ruedas con aire

// largos de las piezas del eje (los mismos que arman machine-pieces.js)
const LEN = { gearFrame: 0.58, gearWheel: 0.8, coupling: 0.9 };

export const GEARS = {
  id: 'gears', name: 'Engranajes', workshop: 'Mecánica', unlockAt: 0, weight: 1.0,
  // los mismos 5 pasos del Infinito clásico; 'axis' = el eje propio del módulo (antes, la columna)
  steps: [
    { id: 'frame', kind: 'gearFrame', host: 'axis', y: 0, colors: ['frame', 'frameAccent'], slots: ['R', 'L'] },
    { id: 'sun', kind: 'gearWheel', host: 'axis', y: LEN.gearFrame, colors: ['hub', 'ring'], ring: { phase: 0, dir: 1 } },
    { id: 'right', kind: 'gearWheel', host: { step: 'frame', slot: 'R' }, y: LEN.gearFrame, x: ARM, colors: ['hub', 'ring'], closed: true, ring: { phase: 15, dir: -1 } },
    { id: 'left', kind: 'gearWheel', host: { step: 'frame', slot: 'L' }, y: LEN.gearFrame, x: -ARM, colors: ['hub', 'ring'], closed: true, ring: { phase: 15, dir: -1 } },
    { id: 'exit', kind: 'coupling', host: 'axis', y: LEN.gearFrame + LEN.gearWheel, colors: ['coupling', 'couplingAccent'], exit: true },
  ],
  len: LEN.gearFrame + LEN.gearWheel + LEN.coupling, // 2.28
  boxes: [box(-(ARM + TIP), ARM + TIP, 0, 2.28, -TIP, TIP)],
  swept: [],
  approach: [box(-(ARM + TIP), ARM + TIP, 0.5, 2.3 + SPAWN, -TIP, TIP)],
  // la única salida física es el zócalo del acople (las ruedas giran a los costados)
  ports: [{ id: 'top', kind: 'mech', at: [0, 2.28, 0], dir: [0, 1, 0] }],
  spinSpeed: 110,
};

// ---- fase 5: los tres mecanismos con piezas reales (medidas en mechs.js) ----
// Reglas de volumen: todo lo que existe o barre al animarse queda adentro de `boxes` (en el marco
// del módulo, eje +Y). La bancada de la biela es simétrica a 180° (puede encastrarse de las dos
// formas): sus cajas también. La palma y los dedos se orientan solos (nodos aim) y sus cajas son
// exactas. Las tres salidas son un zócalo en el eje (puerto 'top'); para doblar están los Cruces.

const PISTON_PAL = [
  { bed: 'sky', bedAcc: 'white', crank: 'white', crankAcc: 'orange', cyl: 'coral', cylAcc: 'yellow', mast: 'violet', mastAcc: 'yellow' },
  { bed: 'violet', bedAcc: 'white', crank: 'white', crankAcc: 'yellow', cyl: 'teal', cylAcc: 'white', mast: 'orange', mastAcc: 'white' },
  { bed: 'teal', bedAcc: 'white', crank: 'white', crankAcc: 'coral', cyl: 'orange', cylAcc: 'white', mast: 'sky', mastAcc: 'yellow' },
];
export const PISTON = {
  id: 'piston', name: 'Biela y pistón', workshop: 'Mecánica', unlockAt: 0, weight: 1.0,
  palettes: PISTON_PAL, spinSpeed: 150, admire: 0.75,
  steps: [
    { id: 'bed', kind: 'pistonBed', host: 'axis', colors: ['bed', 'bedAcc'], orient: true, slots: ['C1', 'C2'], colorOpts: { cyl: 'cyl', cylAcc: 'cylAcc' } },
    { id: 'crankA', kind: 'crank', host: { step: 'bed', slot: 'C1' }, colors: ['crank', 'crankAcc'], closed: true, ring: { phase: 0, dir: 1 } },
    { id: 'crankB', kind: 'crank', host: { step: 'bed', slot: 'C2' }, colors: ['crank', 'crankAcc'], closed: true, ring: { phase: 180, dir: 1 } },
    { id: 'exit', kind: 'mast', host: 'axis', colors: ['mast', 'mastAcc'], exit: true, opts: { len: 1.7 } },
  ],
  len: 2.28,
  boxes: [box(-3.4, 3.4, 0, 2.28, -4.0, 4.0)],
  swept: [],
  approach: [box(-3.4, 3.4, 0.5, 2.28 + SPAWN, -4.0, 4.0)],
  ports: [{ id: 'top', kind: 'mech', at: [0, 2.28, 0], dir: [0, 1, 0] }],
};

const FAN_PAL = [
  { base: 'teal', baseAcc: 'white', pole: 'white', poleAcc: 'teal', motor: 'teal', motorAcc: 'yellow', rotor: 'white', blade: 'sky', guard: 'white', guardAcc: 'teal', exit: 'yellow', exitAcc: 'teal' },
  { base: 'coral', baseAcc: 'white', pole: 'white', poleAcc: 'coral', motor: 'coral', motorAcc: 'yellow', rotor: 'white', blade: 'yellow', guard: 'white', guardAcc: 'coral', exit: 'sky', exitAcc: 'white' },
  { base: 'sky', baseAcc: 'white', pole: 'white', poleAcc: 'sky', motor: 'sky', motorAcc: 'white', rotor: 'white', blade: 'orange', guard: 'white', guardAcc: 'sky', exit: 'violet', exitAcc: 'yellow' },
];
export const FAN = {
  id: 'fan', name: 'Ventilador', workshop: 'Electrodomésticos', unlockAt: 0, weight: 1.0,
  palettes: FAN_PAL, spinSpeed: 360, admire: 0.6,
  steps: [
    { id: 'base', kind: 'fanBase', host: 'axis', colors: ['base', 'baseAcc'] },
    { id: 'motor', kind: 'fanMotor', host: 'axis', colors: ['motor', 'motorAcc'] },
    { id: 'rotor', kind: 'fanRotor', host: 'axis', colors: ['rotor', 'blade'], ring: { phase: 0, dir: 1 } },
    { id: 'guard', kind: 'fanGuard', host: 'axis', colors: ['guard', 'guardAcc'] },
    { id: 'exit', kind: 'coupling', host: 'axis', colors: ['exit', 'exitAcc'], exit: true },
  ],
  len: 3.74,
  boxes: [box(-2.05, 2.05, 0, 3.74, -2.05, 2.05)],
  swept: [],
  approach: [box(-2.05, 2.05, 0.5, 3.74 + SPAWN, -2.05, 2.05)],
  ports: [{ id: 'top', kind: 'mech', at: [0, 3.74, 0], dir: [0, 1, 0] }],
};

// ---- módulos nuevos (piezas en mechs2.js): Reloj, Molino, Faro y Prensa hidráulica ----
// Todos arman sobre el eje salvo los martillos de la prensa (en las puntas de su bancada, como los
// cilindros de la biela). ring.rate: cuántas vueltas da esa corona por vuelta del módulo.

const CLOCK_PAL = [
  { base: 'coral', baseAcc: 'white', case: 'white', caseAcc: 'coral', dial: 'coral', dialAcc: 'coral', hub: 'white', hour: 'violet', minute: 'coral', bell: 'yellow', bellAcc: 'yellow' },
  { base: 'sky', baseAcc: 'white', case: 'white', caseAcc: 'sky', dial: 'sky', dialAcc: 'orange', hub: 'white', hour: 'violet', minute: 'orange', bell: 'violet', bellAcc: 'yellow' },
  { base: 'teal', baseAcc: 'white', case: 'white', caseAcc: 'teal', dial: 'violet', dialAcc: 'teal', hub: 'white', hour: 'violet', minute: 'teal', bell: 'coral', bellAcc: 'yellow' },
];
const CLOCK_LEN = CD.baseL + CD.dialL + 2 * CD.handL + CD.bellL; // 2.4
const CLOCK_W = CD.dialR + 0.06;
export const CLOCK = {
  id: 'clock', name: 'Reloj', workshop: 'Mecánica', unlockAt: 0, weight: 1.0,
  palettes: CLOCK_PAL, spinSpeed: 300, admire: 0.9,
  steps: [
    { id: 'base', kind: 'clockBase', host: 'axis', colors: ['base', 'baseAcc'] },
    { id: 'dial', kind: 'clockDial', host: 'axis', colors: ['dial', 'dialAcc'] },
    { id: 'hour', kind: 'clockHour', host: 'axis', colors: ['hub', 'hour'], ring: { phase: 300, dir: -1, rate: 1 / 12 } },
    { id: 'minute', kind: 'clockMinute', host: 'axis', colors: ['hub', 'minute'], ring: { phase: 90, dir: -1, rate: 1 } },
    { id: 'exit', kind: 'clockBell', host: 'axis', colors: ['bell', 'bellAcc'], exit: true },
  ],
  len: CLOCK_LEN,
  boxes: [box(-CLOCK_W, CLOCK_W, 0, CLOCK_LEN, -CLOCK_W, CLOCK_W)],
  swept: [],
  approach: [box(-CLOCK_W, CLOCK_W, 0.5, CLOCK_LEN + SPAWN, -CLOCK_W, CLOCK_W)],
  ports: [{ id: 'top', kind: 'mech', at: [0, CLOCK_LEN, 0], dir: [0, 1, 0] }],
};

const MILL_PAL = [
  { base: 'white', baseAcc: 'orange', tower: 'orange', towerAcc: 'white', cap: 'violet', capAcc: 'violet', sails: 'white', sailsAcc: 'violet', exit: 'yellow', exitAcc: 'violet' },
  { base: 'white', baseAcc: 'sky', tower: 'sky', towerAcc: 'white', cap: 'coral', capAcc: 'coral', sails: 'white', sailsAcc: 'coral', exit: 'violet', exitAcc: 'white' },
  { base: 'white', baseAcc: 'teal', tower: 'yellow', towerAcc: 'white', cap: 'teal', capAcc: 'teal', sails: 'white', sailsAcc: 'teal', exit: 'coral', exitAcc: 'white' },
];
const MILL_LEN = MD.baseL + MD.towerL + MD.capL + MD.sailsL + 0.9; // + acople
const MILL_W = Math.hypot(MD.sailR, MD.sailW) + 0.06;
export const MILL = {
  id: 'mill', name: 'Molino', workshop: 'Carpintería', unlockAt: 0, weight: 1.0,
  palettes: MILL_PAL, spinSpeed: 150, admire: 0.9,
  steps: [
    { id: 'base', kind: 'millBase', host: 'axis', colors: ['base', 'baseAcc'] },
    { id: 'tower', kind: 'millTower', host: 'axis', colors: ['tower', 'towerAcc'] },
    { id: 'cap', kind: 'millCap', host: 'axis', colors: ['cap', 'capAcc'] },
    { id: 'sails', kind: 'millSails', host: 'axis', colors: ['sails', 'sailsAcc'], ring: { phase: 0, dir: 1 } },
    { id: 'exit', kind: 'coupling', host: 'axis', colors: ['exit', 'exitAcc'], exit: true },
  ],
  len: MILL_LEN,
  boxes: [box(-MILL_W, MILL_W, 0, MILL_LEN, -MILL_W, MILL_W)],
  swept: [],
  approach: [box(-MILL_W, MILL_W, 0.5, MILL_LEN + SPAWN, -MILL_W, MILL_W)],
  ports: [{ id: 'top', kind: 'mech', at: [0, MILL_LEN, 0], dir: [0, 1, 0] }],
};

const LIGHT_PAL = [
  { base: 'sky', baseAcc: 'white', tower: 'white', towerAcc: 'coral', gal: 'coral', galAcc: 'white', lamp: 'white', lampAcc: 'coral', dome: 'white', domeAcc: 'coral' },
  { base: 'teal', baseAcc: 'white', tower: 'white', towerAcc: 'violet', gal: 'violet', galAcc: 'white', lamp: 'white', lampAcc: 'violet', dome: 'white', domeAcc: 'violet' },
  { base: 'violet', baseAcc: 'white', tower: 'white', towerAcc: 'sky', gal: 'sky', galAcc: 'white', lamp: 'white', lampAcc: 'sky', dome: 'white', domeAcc: 'sky' },
];
const LIGHT_LEN = LD.baseL + LD.towerL + LD.galL + LD.lampL + LD.domeL; // 3.55
const LIGHT_W = LD.galR + 0.06;
export const LIGHT = {
  id: 'lighthouse', name: 'Faro', workshop: 'Electrónica', unlockAt: 0, weight: 1.0,
  palettes: LIGHT_PAL, spinSpeed: 110, admire: 1.0,
  steps: [
    { id: 'base', kind: 'lightBase', host: 'axis', colors: ['base', 'baseAcc'] },
    { id: 'tower', kind: 'lightTower', host: 'axis', colors: ['tower', 'towerAcc'] },
    { id: 'gallery', kind: 'lightGallery', host: 'axis', colors: ['gal', 'galAcc'] },
    { id: 'lamp', kind: 'lightLamp', host: 'axis', colors: ['lamp', 'lampAcc'], ring: { phase: 0, dir: 1 } },
    { id: 'exit', kind: 'lightDome', host: 'axis', colors: ['dome', 'domeAcc'], exit: true },
  ],
  len: LIGHT_LEN,
  boxes: [box(-LIGHT_W, LIGHT_W, 0, LIGHT_LEN, -LIGHT_W, LIGHT_W)],
  swept: [],
  approach: [box(-LIGHT_W, LIGHT_W, 0.5, LIGHT_LEN + SPAWN, -LIGHT_W, LIGHT_W)],
  ports: [{ id: 'top', kind: 'mech', at: [0, LIGHT_LEN, 0], dir: [0, 1, 0] }],
};

const PRESS_PAL = [
  { bed: 'violet', bedAcc: 'white', ram: 'white', ramAcc: 'orange', pump: 'orange', pumpAcc: 'white', tank: 'white', tankAcc: 'orange', mast: 'yellow', mastAcc: 'violet' },
  { bed: 'teal', bedAcc: 'white', ram: 'white', ramAcc: 'coral', pump: 'coral', pumpAcc: 'white', tank: 'white', tankAcc: 'coral', mast: 'sky', mastAcc: 'white' },
  { bed: 'coral', bedAcc: 'white', ram: 'white', ramAcc: 'violet', pump: 'violet', pumpAcc: 'white', tank: 'white', tankAcc: 'violet', mast: 'teal', mastAcc: 'white' },
];
const PRESS_MAST = PD.mastL + PD.tankL; // el mástil alto reemplaza al tanque (los martillos llegan a ~3.0)
const PRESS_LEN = PD.bedL + PD.pumpL + PRESS_MAST; // 3.35
const PRESS_W = PD.sx + PD.endR + 0.06;
export const PRESS = {
  id: 'press', name: 'Prensa hidráulica', workshop: 'Metalurgia', unlockAt: 0, weight: 1.0,
  palettes: PRESS_PAL, spinSpeed: 200, admire: 1.0,
  steps: [
    { id: 'bed', kind: 'pressBed', host: 'axis', colors: ['bed', 'bedAcc'], orient: true, slots: ['R', 'L'] },
    { id: 'ramR', kind: 'pressRam', host: { step: 'bed', slot: 'R' }, colors: ['ram', 'ramAcc'], closed: true },
    { id: 'ramL', kind: 'pressRam', host: { step: 'bed', slot: 'L' }, colors: ['ram', 'ramAcc'], closed: true, opts: { phase: 0.5 } },
    { id: 'pump', kind: 'pressPump', host: 'axis', colors: ['pump', 'pumpAcc'] },
    { id: 'exit', kind: 'mast', host: 'axis', colors: ['mast', 'mastAcc'], exit: true, opts: { len: PRESS_MAST } },
  ],
  len: PRESS_LEN,
  boxes: [box(-PRESS_W, PRESS_W, 0, PRESS_LEN, -PRESS_W, PRESS_W)],
  swept: [],
  approach: [box(-PRESS_W, PRESS_W, 0.5, PRESS_LEN + SPAWN, -PRESS_W, PRESS_W)],
  ports: [{ id: 'top', kind: 'mech', at: [0, PRESS_LEN, 0], dir: [0, 1, 0] }],
};

// ---- módulos chicos (piezas en mechs3.js): 4 o 5 piezas, todo sobre el eje ----
const COUPLING = 0.9;
/** Módulo de eje recto: una columna de pasos, volumen cilíndrico de radio w y salida arriba. */
function axial(def, len, w) {
  return {
    unlockAt: 0, weight: 1.0, ...def, len,
    boxes: [box(-w, w, 0, len, -w, w)],
    swept: [],
    approach: [box(-w, w, 0.5, len + SPAWN, -w, w)],
    ports: [{ id: 'top', kind: 'mech', at: [0, len, 0], dir: [0, 1, 0] }],
  };
}
const ax = (id, kind, colors, more = {}) => ({ id, kind, host: 'axis', colors, ...more });

export const CAROUSEL = axial({
  id: 'carousel', name: 'Carrusel', workshop: 'Juguetería', spinSpeed: 120, admire: 1.0,
  palettes: [
    { base: 'violet', baseAcc: 'yellow', pole: 'white', poleAcc: 'violet', horses: 'white', horsesAcc: 'coral', roof: 'white', roofAcc: 'coral' },
    { base: 'sky', baseAcc: 'white', pole: 'white', poleAcc: 'sky', horses: 'white', horsesAcc: 'violet', roof: 'white', roofAcc: 'violet' },
    { base: 'teal', baseAcc: 'yellow', pole: 'white', poleAcc: 'teal', horses: 'white', horsesAcc: 'orange', roof: 'white', roofAcc: 'orange' },
  ],
  steps: [
    ax('base', 'carBase', ['base', 'baseAcc']),
    ax('pole', 'carPole', ['pole', 'poleAcc']),
    ax('horses', 'carHorses', ['horses', 'horsesAcc'], { ring: { phase: 0, dir: 1 } }),
    ax('exit', 'carCanopy', ['roof', 'roofAcc'], { ring: { phase: 0, dir: 1 }, exit: true }),
  ],
}, KD.baseL + KD.poleL + KD.horsesL + KD.canopyL, KD.roofR + 0.08);

export const RADAR = axial({
  id: 'radar', name: 'Radar', workshop: 'Electrónica', spinSpeed: 90, admire: 0.9,
  palettes: [
    { base: 'sky', baseAcc: 'white', mast: 'white', mastAcc: 'sky', dish: 'sky', dishAcc: 'coral', exit: 'yellow', exitAcc: 'sky' },
    { base: 'teal', baseAcc: 'white', mast: 'white', mastAcc: 'teal', dish: 'teal', dishAcc: 'violet', exit: 'coral', exitAcc: 'white' },
    { base: 'violet', baseAcc: 'white', mast: 'white', mastAcc: 'violet', dish: 'violet', dishAcc: 'orange', exit: 'sky', exitAcc: 'white' },
  ],
  steps: [
    ax('base', 'radarBase', ['base', 'baseAcc']),
    ax('mast', 'radarMast', ['mast', 'mastAcc']),
    ax('dish', 'radarDish', ['dish', 'dishAcc'], { ring: { phase: 0, dir: 1 } }),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, RD.baseL + RD.mastL + RD.turretL + COUPLING, RD.dishX + 0.85);

export const GYRO = axial({
  id: 'gyro', name: 'Giróscopo', workshop: 'Mecánica', spinSpeed: 160, admire: 0.9,
  palettes: [
    { base: 'coral', baseAcc: 'white', stand: 'white', standAcc: 'coral', outer: 'white', outerAcc: 'coral', inner: 'white', innerAcc: 'sky', exit: 'yellow', exitAcc: 'coral' },
    { base: 'teal', baseAcc: 'white', stand: 'white', standAcc: 'teal', outer: 'white', outerAcc: 'teal', inner: 'white', innerAcc: 'yellow', exit: 'violet', exitAcc: 'white' },
    { base: 'violet', baseAcc: 'white', stand: 'white', standAcc: 'violet', outer: 'white', outerAcc: 'violet', inner: 'white', innerAcc: 'orange', exit: 'sky', exitAcc: 'white' },
  ],
  steps: [
    ax('base', 'gyroBase', ['base', 'baseAcc']),
    ax('stand', 'gyroStand', ['stand', 'standAcc']),
    ax('outer', 'gyroOuter', ['outer', 'outerAcc'], { ring: { phase: 0, dir: 1, rate: 1 } }),
    ax('inner', 'gyroInner', ['inner', 'innerAcc'], { ring: { phase: 90, dir: -1, rate: 1.7 } }),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, GD.baseL + GD.standL + 2 * GD.hoopL + COUPLING, GD.outerR + GD.tube + 0.2);

export const BELLS = axial({
  id: 'bells', name: 'Campanario', workshop: 'Carpintería', spinSpeed: 150, admire: 1.1,
  palettes: [
    { base: 'white', baseAcc: 'coral', tower: 'coral', towerAcc: 'white', yoke: 'white', yokeAcc: 'violet', roof: 'white', roofAcc: 'violet' },
    { base: 'white', baseAcc: 'sky', tower: 'sky', towerAcc: 'white', yoke: 'white', yokeAcc: 'coral', roof: 'white', roofAcc: 'coral' },
    { base: 'white', baseAcc: 'teal', tower: 'teal', towerAcc: 'white', yoke: 'white', yokeAcc: 'orange', roof: 'white', roofAcc: 'orange' },
  ],
  steps: [
    ax('base', 'bellBase', ['base', 'baseAcc']),
    ax('tower', 'bellTower', ['tower', 'towerAcc']),
    ax('yoke', 'bellYoke', ['yoke', 'yokeAcc']),
    ax('exit', 'bellRoof', ['roof', 'roofAcc'], { exit: true }),
  ],
}, BD.baseL + BD.towerL + BD.yokeL + BD.roofL, BD.bellX + BD.bellR + 0.2);

export const ORRERY = axial({
  id: 'orrery', name: 'Planetario', workshop: 'Ingeniería Avanzada', spinSpeed: 130, admire: 1.0,
  palettes: [
    { base: 'violet', baseAcc: 'white', sun: 'white', sunAcc: 'violet', a: 'white', aAcc: 'sky', b: 'white', bAcc: 'coral', exit: 'yellow', exitAcc: 'violet' },
    { base: 'sky', baseAcc: 'white', sun: 'white', sunAcc: 'sky', a: 'white', aAcc: 'teal', b: 'white', bAcc: 'orange', exit: 'violet', exitAcc: 'white' },
    { base: 'teal', baseAcc: 'white', sun: 'white', sunAcc: 'teal', a: 'white', aAcc: 'violet', b: 'white', bAcc: 'yellow', exit: 'coral', exitAcc: 'white' },
  ],
  steps: [
    ax('base', 'orrBase', ['base', 'baseAcc']),
    ax('sun', 'orrSun', ['sun', 'sunAcc']),
    ax('planetA', 'orrPlanetA', ['a', 'aAcc'], { ring: { phase: 0, dir: 1, rate: 1 } }),
    ax('planetB', 'orrPlanetB', ['b', 'bAcc'], { ring: { phase: 160, dir: 1, rate: 0.45 } }),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, OD.baseL + OD.sunL + 2 * OD.armL + COUPLING, OD.bR + OD.bSize * 1.6 + 0.1);

export const WEATHER = axial({
  id: 'weather', name: 'Estación del tiempo', workshop: 'Electrónica', spinSpeed: 120, admire: 0.9,
  palettes: [
    { base: 'teal', baseAcc: 'white', pole: 'white', poleAcc: 'teal', cups: 'white', cupsAcc: 'teal', vane: 'white', vaneAcc: 'coral' },
    { base: 'orange', baseAcc: 'white', pole: 'white', poleAcc: 'orange', cups: 'white', cupsAcc: 'orange', vane: 'white', vaneAcc: 'sky' },
    { base: 'sky', baseAcc: 'white', pole: 'white', poleAcc: 'sky', cups: 'white', cupsAcc: 'sky', vane: 'white', vaneAcc: 'violet' },
  ],
  steps: [
    ax('base', 'wxBase', ['base', 'baseAcc']),
    ax('pole', 'wxPole', ['pole', 'poleAcc']),
    ax('cups', 'wxCups', ['cups', 'cupsAcc'], { ring: { phase: 0, dir: 1, rate: 2.5 } }),
    ax('exit', 'wxVane', ['vane', 'vaneAcc'], { ring: { phase: 40, dir: -1, rate: 0.3 }, exit: true }),
  ],
}, WD.baseL + WD.poleL + WD.cupsL + WD.vaneL, WD.cupR + WD.cupSize + 0.12);

// ---- módulos raros (piezas en mechs4.js): 4 piezas, formas de juguete, nada de bandejas ----
export const UFO = axial({
  id: 'ufo', name: 'Platillo', workshop: 'Juguetería', spinSpeed: 140, admire: 1.0,
  palettes: [
    { base: 'violet', baseAcc: 'white', beam: 'white', beamAcc: 'violet', saucer: 'white', saucerAcc: 'teal', exit: 'yellow', exitAcc: 'violet' },
    { base: 'teal', baseAcc: 'white', beam: 'white', beamAcc: 'teal', saucer: 'white', saucerAcc: 'violet', exit: 'coral', exitAcc: 'white' },
    { base: 'sky', baseAcc: 'white', beam: 'white', beamAcc: 'sky', saucer: 'white', saucerAcc: 'coral', exit: 'violet', exitAcc: 'yellow' },
  ],
  steps: [
    ax('base', 'ufoBase', ['base', 'baseAcc']),
    ax('beam', 'ufoBeam', ['beam', 'beamAcc']),
    ax('saucer', 'ufoSaucer', ['saucer', 'saucerAcc'], { ring: { phase: 0, dir: 1, rate: 1 } }),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, UD.baseL + UD.beamL + UD.saucerL + COUPLING, UD.saucerR + 0.1);

export const SPINTOP = axial({
  id: 'spintop', name: 'Trompo', workshop: 'Juguetería', spinSpeed: 120, admire: 0.9,
  palettes: [
    { base: 'sky', baseAcc: 'white', top: 'white', topAcc: 'coral', handle: 'white', handleAcc: 'violet', exit: 'yellow', exitAcc: 'sky' },
    { base: 'coral', baseAcc: 'white', top: 'white', topAcc: 'violet', handle: 'white', handleAcc: 'teal', exit: 'sky', exitAcc: 'white' },
    { base: 'violet', baseAcc: 'white', top: 'white', topAcc: 'orange', handle: 'white', handleAcc: 'sky', exit: 'teal', exitAcc: 'white' },
  ],
  steps: [
    ax('base', 'topBase', ['base', 'baseAcc']),
    ax('body', 'topBody', ['top', 'topAcc'], { ring: { phase: 0, dir: 1, rate: 3 } }),
    ax('handle', 'topHandle', ['handle', 'handleAcc'], { ring: { phase: 0, dir: 1, rate: 3 } }),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, TD.baseL + TD.bodyL + TD.handleL + COUPLING, TD.topR + 0.1);

export const TEACUPS = axial({
  id: 'teacups', name: 'Tazas', workshop: 'Juguetería', spinSpeed: 110, admire: 1.0,
  palettes: [
    { base: 'violet', baseAcc: 'white', pole: 'white', poleAcc: 'violet', ride: 'white', rideAcc: 'teal', umb: 'white', umbAcc: 'coral' },
    { base: 'teal', baseAcc: 'white', pole: 'white', poleAcc: 'teal', ride: 'white', rideAcc: 'violet', umb: 'white', umbAcc: 'sky' },
    { base: 'coral', baseAcc: 'white', pole: 'white', poleAcc: 'coral', ride: 'white', rideAcc: 'sky', umb: 'white', umbAcc: 'violet' },
  ],
  steps: [
    ax('base', 'cupsBase', ['base', 'baseAcc']),
    ax('pole', 'cupsPole', ['pole', 'poleAcc']),
    ax('ride', 'cupsRide', ['ride', 'rideAcc'], { ring: { phase: 0, dir: 1, rate: 1 } }),
    ax('exit', 'cupsUmb', ['umb', 'umbAcc'], { exit: true }),
  ],
}, CPD.baseL + CPD.poleL + CPD.rideL + CPD.umbL, CPD.platR + 0.12);

export const ROCKET = axial({
  id: 'rocket', name: 'Cohete', workshop: 'Ingeniería Avanzada', spinSpeed: 120, admire: 1.0,
  palettes: [
    { base: 'sky', baseAcc: 'white', body: 'white', bodyAcc: 'coral', ring: 'white', ringAcc: 'coral', nose: 'white', noseAcc: 'coral' },
    { base: 'violet', baseAcc: 'white', body: 'white', bodyAcc: 'sky', ring: 'white', ringAcc: 'sky', nose: 'white', noseAcc: 'sky' },
    { base: 'teal', baseAcc: 'white', body: 'white', bodyAcc: 'violet', ring: 'white', ringAcc: 'orange', nose: 'white', noseAcc: 'violet' },
  ],
  steps: [
    ax('base', 'rkBase', ['base', 'baseAcc']),
    ax('body', 'rkBody', ['body', 'bodyAcc'], { ring: { phase: 0, dir: 1, rate: 0.5 } }),
    ax('ring', 'rkRing', ['ring', 'ringAcc'], { ring: { phase: 0, dir: -1, rate: 1.6 } }),
    ax('exit', 'rkNose', ['nose', 'noseAcc'], { exit: true }),
  ],
}, RKD.baseL + RKD.bodyL + RKD.ringL + RKD.noseL, RKD.finR + 0.12);

export const JELLY = axial({
  id: 'jelly', name: 'Medusa', workshop: 'Juguetería', spinSpeed: 120, admire: 1.1,
  palettes: [
    { base: 'teal', baseAcc: 'white', stem: 'white', stemAcc: 'teal', bell: 'white', bellAcc: 'violet', exit: 'coral', exitAcc: 'white' },
    { base: 'sky', baseAcc: 'white', stem: 'white', stemAcc: 'sky', bell: 'white', bellAcc: 'coral', exit: 'violet', exitAcc: 'white' },
    { base: 'violet', baseAcc: 'white', stem: 'white', stemAcc: 'violet', bell: 'white', bellAcc: 'teal', exit: 'yellow', exitAcc: 'violet' },
  ],
  steps: [
    ax('base', 'jfBase', ['base', 'baseAcc']),
    ax('stem', 'jfStem', ['stem', 'stemAcc']),
    ax('bell', 'jfBell', ['bell', 'bellAcc']),
    ax('exit', 'coupling', ['exit', 'exitAcc'], { exit: true }),
  ],
}, JD.baseL + JD.stemL + JD.bellL + COUPLING, JD.bellR + 0.12);

/**
 * Cruce (tallo de unión): 1 encastre. Un bloque con un brazo de salida hacia arriba o a uno de los
 * 4 costados: es lo que le permite a la máquina doblar. El brazo se decide cuando se genera el
 * módulo que va encima (se planifica uno por adelantado), así la pieza ya nace con su zócalo.
 * Volumen: el bloque; el brazo que se usa se reserva cuando se engancha el módulo siguiente
 * (port.arm), así los otros tres lados quedan libres.
 */
// brazo largo (fase 5): el módulo que sale de costado arranca afuera del ancho de los mecanismos
// de abajo (hasta ±4 u), así el Cruce dobla de verdad y no hace falta poner otro
export const JUNCTION_DIM = { half: 1.0, len: 2.0, armR: 0.95, armLen: 3.2 };
const J = JUNCTION_DIM, JA = J.half + J.armLen, JY = J.len / 2;
export const STEM = {
  id: 'stem', name: 'Cruce', workshop: null, unlockAt: 0, weight: 0.55, fallback: true,
  steps: 1, len: J.len,
  boxes: [box(-J.half, J.half, 0, J.len, -J.half, J.half)],
  swept: [],
  approach: [box(-1.1, 1.1, 0.5, J.len + SPAWN, -1.1, 1.1)],
  ports: [
    { id: 'top', kind: 'mech', at: [0, J.len, 0], dir: [0, 1, 0] },
    { id: 'e', kind: 'struct', at: [JA, JY, 0], dir: [1, 0, 0], arm: box(J.half, JA, JY - J.armR, JY + J.armR, -J.armR, J.armR) },
    { id: 'w', kind: 'struct', at: [-JA, JY, 0], dir: [-1, 0, 0], arm: box(-JA, -J.half, JY - J.armR, JY + J.armR, -J.armR, J.armR) },
    { id: 'n', kind: 'struct', at: [0, JY, JA], dir: [0, 0, 1], arm: box(-J.armR, J.armR, JY - J.armR, JY + J.armR, J.half, JA) },
    { id: 's', kind: 'struct', at: [0, JY, -JA], dir: [0, 0, -1], arm: box(-J.armR, J.armR, JY - J.armR, JY + J.armR, -JA, -J.half) },
  ],
};

// orden al azar desde el primer encastre: todos los módulos están disponibles desde el arranque.
// Sin bandejas: Engranajes (placa ovalada), Biela y Prensa (bancadas anchas) quedan fuera del sorteo.
export const RETIRED = [GEARS, PISTON, PRESS];
export const CATALOG = [FAN, CLOCK, MILL, LIGHT, CAROUSEL, RADAR, GYRO, BELLS, ORRERY, WEATHER, UFO, SPINTOP, TEACUPS, ROCKET, JELLY];
export const ALL = { gears: GEARS, fan: FAN, piston: PISTON, clock: CLOCK, mill: MILL, lighthouse: LIGHT, press: PRESS, carousel: CAROUSEL, radar: RADAR, gyro: GYRO, bells: BELLS, orrery: ORRERY, weather: WEATHER, ufo: UFO, spintop: SPINTOP, teacups: TEACUPS, rocket: ROCKET, jelly: JELLY, stem: STEM };
/** Los módulos con piezas propias (todos menos Engranajes, que usa las del Infinito clásico, y el Cruce). */
export const GENERIC_IDS = Object.values(ALL).filter((d) => d !== GEARS && d !== STEM).map((d) => d.id);
/** Encastres de un módulo (steps puede ser la lista real o un número en los pendientes). */
export const stepCount = (def) => (Array.isArray(def.steps) ? def.steps.length : def.steps);
