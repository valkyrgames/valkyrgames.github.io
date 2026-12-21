// Taller de ELECTRODOMÉSTICOS: proyectos en orden. Los que todavía no existen figuran en
// campaign.js (upcoming) y se muestran como PRÓXIMAMENTE.
import { TOSTADORA } from './01-tostadora.js';
import { PAVA } from './02-pava.js';
import { LICUADORA } from './03-licuadora.js';
import { VENTILADOR } from './04-ventilador.js';
import { CAFETERA } from './05-cafetera.js';
import { ASPIRADORA } from './06-aspiradora.js';
import { MICROONDAS } from './07-microondas.js';
import { BATIDORA } from './08-batidora.js';
import { LAVARROPAS } from './09-lavarropas.js';
import { HELADERA } from './10-heladera.js';
import { outfit, wrench } from '../carpentry/tools.js';
import './tools.js'; // remachadora y pistola de silicona

const each = (ids, tool) => Object.fromEntries(ids.map((id) => [id, tool]));
const NONE = { fallback: 'none', view: { fit: 1.8, upright: true } }; // piezas grandes con bocas chicas: la cámara se aleja un poco más (no tanto: la boca nunca queda chiquita; la pieza que no entra vuela translúcida)

outfit(TOSTADORA, { frame: 'rivet', lifter: 'oil', cord: 'cable' }, NONE); // las resistencias y la carcasa calzan en sus guías; el selector entra a presión; la bandeja entra a mano
outfit(PAVA, { coil: 'screws', gauge: 'seal', spout: 'rivet', cord: 'cable' }, NONE); // el asa, la tapa y los botones calzan a presión
outfit(LICUADORA, { ...each(['motor', 'panel'], 'screws'), jar: 'seal', cord: 'cable' }, NONE); // la carcasa, el aro, el acople, las cuchillas (ya traen su tuerca), el asa y la tapa calzan a presión
outfit(VENTILADOR, { ...each(['col', 'front'], 'screws'), ...each(['yoke', 'shaft'], 'oil'), cord: 'cable' }, NONE); // teclas, motor, hélice, tapa, emblema y clips calzan a presión
// la lanza: la llave del tamaño de su tuerca (r 0.25, boca a media tuerca); medida sola tomaba el caño doblado
CAFETERA.live = { ...CAFETERA.live, wand: wrench({ r: 0.25, h: 0.1 }) };
outfit(CAFETERA, { ...each(['boiler', 'group'], 'screws'), casing: 'rivet', wand: 'wrench', cord: 'cable' }, NONE); // bomba, depósito, bandeja, botones y perillas calzan; el portafiltro se traba a mano
outfit(ASPIRADORA, { ...each(['cover', 'grille'], 'screws'), ...each(['wL', 'wR'], 'wrench'), cord: 'cable' }, NONE); // motor, filtros, depósito y la cadena manguera → boquilla calzan a presión
outfit(MICROONDAS, { ...each(['mag', 'tr', 'fan', 'pcb', 'cover', 'hB', 'hT', 'handle'], 'screws'), ceil: 'rivet', cord: 'cable' }, NONE); // el motor y el panel quedan tapados (sin lugar para tornillos); plato, aro, teclas y patas calzan
outfit(BATIDORA, { ...each(['col', 'plat', 'motor', 'hood'], 'screws'), pin: 'mallet', gear: 'oil', cord: 'cable' }, NONE); // tapa del pasador, traba, interruptor, bol (a bayoneta), asa, eje, batidor, tapas, palanca, logo, rejilla y patas calzan
outfit(LAVARROPAS, { ...each(['motor', 'pump', 'valve', 'hB', 'hT', 'handle', 'lid'], 'screws'), cord: 'cable' }, NONE); // amortiguadores, poleas y correa, cuba, resortes (de gancho), tambor, paletas, fuelle, laterales, frente, puerta, tapas, panel y cajón calzan
outfit(HELADERA, { ...each(['comp', 'kick', 'hB', 'hM', 'hT', 'cond', 'ffan', 'roof', 'handle', 'zhandle'], 'screws'), cord: 'cable' }, NONE); // patas y rueditas, ventilador del condensador, pared, cajones, estantes, divisor, luz, termostato, laterales, rejilla, estantes de puerta, imán, pantalla y logo calzan

export const APPLIANCES = [TOSTADORA, PAVA, LICUADORA, VENTILADOR, CAFETERA, ASPIRADORA, MICROONDAS, BATIDORA, LAVARROPAS, HELADERA];
