import { RUEDA } from './01-rueda.js';
import { MANIVELA } from './02-manivela.js';
import { ENGRANAJES } from './03-engranajes.js';
import { TALADRO } from './04-taladro.js';
import { PATINETA } from './05-patineta.js';
import { BICICLETA } from './06-bicicleta.js';
import { AUTO_RC } from './07-auto-rc.js';
import { MAQUINA_COSER } from './08-maquina-coser.js';
import { CABRESTANTE } from './09-cabrestante.js';
import { CORTADORA } from './10-cortadora.js';
import { outfit } from '../carpentry/tools.js';
import '../appliances/tools.js'; // remachadora y pistola de silicona
import './tools.js'; // llave Allen, inflador y llave de mandril

const each = (ids, tool) => Object.fromEntries(ids.map((id) => [id, tool]));
// la máquina queda parada (su arriba, arriba en pantalla) y se mira la boca de costado; si la boca
// mira hacia arriba, el frente de la máquina queda abajo en pantalla (más cerca)
const NONE = { fallback: 'none', view: { fit: 1.8, axis: [0.08, -0.08, 0.99], axisSide: [0.08, -0.08, 0.99], axisTop: [0.08, 0.62, 0.78], front: [0, 1, 0], yaw: 90, up: [0, 0, 1], yawUp: 270 } };

outfit(RUEDA, { supL: 'allen', bearL: 'mallet', axle: 'oil', tyre: 'pump', bolt: 'wrench' }, NONE);
outfit(MANIVELA, { pillar: 'allen', bush: 'mallet', axle: 'oil', crank: 'allen', rail: 'allen', stop: 'mallet', slider: 'oil', pinA: 'mallet', pinB: 'mallet' }, NONE); // el volante calza en el eje; la biela entra en el muñón
outfit(ENGRANAJES, { ...each(['p0', 'p1', 'p2'], 'screws'), ...each(['a0', 'a1', 'a2'], 'oil'), ...each(['n0', 'n1', 'n2'], 'wrench'), arm: 'allen' }, NONE); // los engranajes calzan en su eje (chaveta); la perilla entra a presión
outfit(TALADRO, { right: 'screws', bit: 'chuckKey' }, NONE); // módulo, gatillo, selector, luz, goma, ventilador, escobillas, motor, anillo y mandril calzan; la batería entra deslizando
outfit(PATINETA, { grip: 'sand', ...each(['b0', 'b1'], 'allen'), ...each(['k0R', 'k0L', 'k1R', 'k1L'], 'wrench') }, NONE); // el logo se pega; tacos, bujes, ejes y ruedas calzan
outfit(BICICLETA, { ...each(['wR', 'wF'], 'pump'), ...each(['brF', 'brR', 'ring', 'crR', 'crL', 'bar'], 'allen'), chain: 'oil', cage: 'screws' }, NONE); // horquilla, piñón, tija, asiento, potencia, puños, manetas, timbre, faro y pata calzan; los pedales se enroscan a mano
outfit(AUTO_RC, { ...each(['w0L', 'w0R', 'w1L', 'w1R'], 'wrench'), ...each(['servo', 'bF', 'bR'], 'screws') }, NONE); // brazos, amortiguadores, motor, piñón, batería, electrónica, barra, carrocería, alerón, antena y el control calzan
outfit(MAQUINA_COSER, { ...each(['bed', 'plate', 'face', 'cover'], 'screws'), badge: 'rivet' }, NONE); // cajón, dientes, bobina, garfio, estructura, excéntrica, barras, aguja, pie, tapa corrediza, tensor, tirahilo, lámpara, volante, perilla, manija, palanca, selector, portacarretes, carrete, guía y bobinador calzan

outfit(CABRESTANTE, { ...each(['nutR0', 'nutR1', 'nutR2', 'nutL0', 'nutL1', 'nutL2', 'snut', 'anut', 'bolt0', 'bolt1', 'bolt2', 'bolt3'], 'wrench'), shaft: 'oil', guard: 'allen', label: 'rivet' }, NONE); // tambor, tirantes, placa, trinquete, uña, resorte, eje, piñón, manivela, empuñadura, guía, cable, gancho y escuadras calzan
outfit(CORTADORA, { rear: 'screws', roller: 'oil', ...each(['axcap', 'cL', 'cR', 'capL', 'capR'], 'mallet'), ...each(['bL0', 'bL1', 'bR0', 'bR1', 'kbL', 'kbR'], 'wrench') }, NONE); // placas, cilindro, contracuchilla, protector, soporte, ruedas, perillas, etiqueta, soportes, manillar, puños y recolector calzan

export const MECHANICS = [RUEDA, MANIVELA, ENGRANAJES, TALADRO, PATINETA, BICICLETA, AUTO_RC, MAQUINA_COSER, CABRESTANTE, CORTADORA];
