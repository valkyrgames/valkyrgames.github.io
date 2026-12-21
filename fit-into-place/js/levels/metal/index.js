// Taller de METALURGIA Y TORNO: proyectos en orden. Los que todavía no existen figuran en
// campaign.js (upcoming) y se muestran como PRÓXIMAMENTE.
//
// Como la Carpintería, todos se arman en el banco (vista de banco + lupa del encastre) y cada pieza
// recibe su trabajo de taller (../carpentry/tools.js), con herramientas de metal:
//   hammer (martillo de bola: remaches, pernos, bujes, piezas que asientan a golpe), wrench (llave:
//   tuercas y bulones), screws (placas atornilladas), driver (destornillador que gira la pieza:
//   tornillos sueltos, collares con prisionero), oil (aceitera: ejes, husillos, roldanas,
//   engranajes, carros) y file (lima: chapas y mordazas). Sin herramienta ('none' o sin nombrar): las
//   piezas que se ponen a mano (palancas, perillas, mangos, arandelas).
import { TORNILLO } from './01-tornillo.js';
import { PRENSA } from './02-prensa.js';
import { CANDADO } from './03-candado.js';
import { CALIBRE, CALIBRE_OIL } from './04-calibre.js';
import { GATO, GATO_OIL, GATO_BOLT_DIRS } from './05-gato.js';
import { ENGRANAJE } from './06-engranaje.js';
import { POLEA } from './07-polea.js';
import { TALADRO } from './08-taladro.js';
import { TORNO } from './09-torno.js';
import { PRENSA_MECANICA } from './10-prensa-mecanica.js';
import { outfit, oil, wrench } from '../carpentry/tools.js';

const each = (ids, tool) => Object.fromEntries(ids.map((id) => [id, tool]));
const NONE = { fallback: 'none' };
// Aceite solo donde algo gira o corre sobre un eje (husillos, ejes, roldanas, el gusano, la cremallera).
// Nada de aceite en un arco de candado, en la tapa de un carro o en una rueda que ya va con su tornillo.

outfit(TORNILLO, {
  ...each(['boltL', 'boltR'], 'wrench'), body: 'hammer', jaw: 'hammer',
  ...each(['plateF', 'plateM'], ['screws', 'file']), // husillo y traba: sin herramienta (el husillo entra hasta adentro y la traba es una palanca)
}, NONE);
// prensa en C: el aceite cae en la rosca justo donde entra en el buje de bronce
PRENSA.live = { screw: oil({ at: [0.42, 0.03, 0], up: [0, 1, 0] }) };
outfit(PRENSA, { anvil: 'hammer', bush: 'hammer', ...each(['capA', 'capB'], 'hammer') }, NONE);
outfit(CANDADO, { ...each(['L1', 'L2', 'L3'], ['hammer', 'file']), ...each(['r1', 'r2', 'r3', 'r4'], 'hammer') }, NONE);
// calibre: el aceite cae en la regla justo delante de la corredera (para que corra suave)
CALIBRE.live = { cursor: oil({ at: CALIBRE_OIL }) };
outfit(CALIBRE, { plate: 'screws', lock: 'driver', cap: 'screws' }, NONE);
// gato: aceite en la rosca del husillo (arriba de la tuerca) y la llave justa para los bulones de la brida
GATO.live = { screw: oil({ at: GATO_OIL, up: [0, 1, 0] }), ...Object.fromEntries(Object.entries(GATO_BOLT_DIRS).map(([id, dir]) => [id, wrench({ r: 0.24, dir })])) };
outfit(GATO, { body: 'hammer', nut: 'hammer', cap: 'hammer' }, NONE);
// collares: el destornillador aprieta el prisionero de costado (arriba del collar), no el frente
ENGRANAJE.toolOpts = { ...ENGRANAJE.toolOpts, ...each(['col1', 'col2'], { driver: { at: [0, 0.35, 0.065], axis: [0, 1, 0] } }) };
outfit(ENGRANAJE, {
  ...each(['gusL', 'gusR'], 'hammer'), ...each(['boltL', 'boltR'], 'wrench'), ...each(['bush1', 'bush2'], 'hammer'),
  ...each(['shaft1', 'shaft2'], 'oil'), ...each(['col1', 'col2'], 'driver'),
}, NONE);
// ejes: cabeza hexagonal de 0.3 y se enroscan en la quijada de atrás; tuercas de los separadores de 0.2
POLEA.live = { ...each(['axsvU', 'axsvL'], wrench({ r: 0.3 })), ...each(['nutspA', 'nutspB'], wrench({ r: 0.2 })) };
outfit(POLEA, { ...each(['svU', 'svL'], 'oil'), ...each(['bsvU', 'bsvL', 'front'], 'hammer') }, NONE);
TALADRO.live = each(['topn', 'siden'], wrench({ r: 0.2 })); // tuercas ciegas de 0.2
outfit(TALADRO, { spindle: 'oil', ...each(['screw', 'kscrew'], 'driver') }, NONE);
TORNO.live = each(['cnut', 'xnut', 'tnut'], wrench({ r: 0.11 })); // tuercas de los volantes
outfit(TORNO, {
  bed: 'hammer', ...each(['head', 'cover'], 'screws'), spindle: 'oil', clamp: 'driver',
}, NONE);
// bulones: la llave de su tamaño, con el mango hacia afuera (lejos de la columna y del yunque)
PRENSA_MECANICA.live = { b0: wrench({ r: 0.33, dir: [-1, 0, -0.4] }), b1: wrench({ r: 0.33, dir: [-1, 0, 0.4] }), b2: wrench({ r: 0.33, dir: [1, 0, -0.4] }), b3: wrench({ r: 0.33, dir: [1, 0, 0.4] }) };
outfit(PRENSA_MECANICA, { frame: 'hammer', ...each(['ram', 'shaft'], 'oil') }, NONE);

export const METALWORK = [CALIBRE, PRENSA, TORNILLO, CANDADO, GATO, PRENSA_MECANICA, POLEA, TALADRO, ENGRANAJE, TORNO]; // de menos a más piezas
