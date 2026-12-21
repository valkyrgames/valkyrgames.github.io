// Taller de ELECTRÓNICA: proyectos en orden (de menos a más piezas). Los que todavía no existen
// figuran en campaign.js (upcoming) y se muestran como PRÓXIMAMENTE.
//
// Como Carpintería y Metalurgia, todos se arman en el banco (vista de banco + lupa del encastre) y cada
// pieza recibe su trabajo de taller (../carpentry/tools.js), con herramientas de electrónica:
//   solder (soldador: componentes que van a la plaqueta, LEDs, contactos, puertos), screws (plaquetas y
//   tapas atornilladas), driver (destornillador que gira la pieza: tornillos sueltos, tapas a rosca,
//   perillas con prisionero). Sin herramienta: lo que entra a presión (botones, pilas, rejillas, patas).
import { LINTERNA } from './01-linterna.js';
import { TIMBRE } from './02-timbre.js';
import { CONTROL } from './03-control.js';
import { LAMPARA } from './04-lampara.js';
import { PARLANTE } from './05-parlante.js';
import { RADIO } from './06-radio.js';
import { JOYSTICK } from './07-joystick.js';
import { CAMARA } from './08-camara.js';
import { CONSOLA } from './09-consola.js';
import { PC } from './10-pc.js';
import { outfit } from '../carpentry/tools.js';

const each = (ids, tool) => Object.fromEntries(ids.map((id) => [id, tool]));
const NONE = { fallback: 'none' };

outfit(LINTERNA, { cap: 'driver' }, NONE); // el bisel entra derecho (no gira); contactos y LED a presión (adentro del tubo no hay dónde soldar)
outfit(TIMBRE, { pcb: 'screws', ...each(['speaker', 'contacts', 'led'], 'solder'), ...each(['screwL', 'screwR'], 'driver') }, NONE);
outfit(CONTROL, { pcb: 'screws', ...each(['chip', 'ir'], 'solder'), shell: 'screws' }, NONE); // los contactos de las pilas van a presión en la bandeja: no se sueldan
outfit(LAMPARA, { switch: 'screws', ...each(['knobE', 'knobH'], 'wrench') }, NONE); // interruptor atornillado a la base; las perillas son tuercas: llave
outfit(PARLANTE, { ...each(['pcb', 'front'], 'screws'), ...each(['amp', 'btm', 'usb'], 'solder') }, NONE);
outfit(RADIO, { ...each(['pcb', 'tr', 'spk', 'back'], 'screws'), cap: 'solder', antenna: 'wrench' }, NONE); // válvulas enchufadas; transformador y altavoz atornillados (sus cables ya vienen soldados)
outfit(JOYSTICK, { ...each(['pcb', 'gate', 'usb'], 'screws'), ...each(['sw0', 'sw1', 'sw2', 'sw3'], 'solder') }, NONE); // la bola se enrosca a mano; el USB va atornillado al frente
outfit(CAMARA, {
  // el sensor se atornilla al chasis (no hay placa abajo donde soldar); el capacitor se calza; la montura y la rosca entran a mano
  ...each(['cpu', 'mem'], 'solder'), ...each(['sensor', 'pcb', 'top', 'shoe'], 'screws'),
}, NONE);
outfit(CONSOLA, { pcb: 'screws', ...each(['cpu', 'ram', 'slot', 'spk', 'motor'], 'solder'), ...each(['sc0', 'sc1', 'sc2', 'sc3'], 'driver') }, NONE); // el LED y el auricular se calzan en la carcasa (nada soldado en el aire)
outfit(PC, {
  ...each(['psu', 'hdd', 'gpu', 'fan0', 'fan1', 'stand', 'cover', 'cooler'], 'screws'), ...each(['cMon', 'cKb', 'cMs'], 'cable'), // el LED del monitor se calza en el marco; la placa del monitor se atornilla por atrás (la tapa), nunca al frente; los cables se tienden solos
}, NONE);

export const ELECTRONICS = [LINTERNA, TIMBRE, CONTROL, LAMPARA, PARLANTE, RADIO, JOYSTICK, CAMARA, CONSOLA, PC];
