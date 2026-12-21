import { TURBINE } from './turbine.js';
import { V8 } from './v8.js';
import { CLOCK } from './clock.js';
import { CARPENTRY } from './carpentry/index.js';
import { METALWORK } from './metal/index.js';
import { ELECTRONICS } from './electronics/index.js';
import { APPLIANCES } from './appliances/index.js';
import { MECHANICS } from './mechanics/index.js';
import { BRAZO } from './robot-arm.js';
import { HUMANOIDE } from './humanoid.js';

// Lista plana de todos los proyectos jugables (menú, CONTINUAR, contadores). La organización en
// talleres vive en js/campaign.js. Turbina, V8 y Reloj conservan sus ids: sus guardados siguen.
export const LEVELS = [TURBINE, V8, CLOCK, ...CARPENTRY, ...METALWORK, ...ELECTRONICS, ...APPLIANCES, ...MECHANICS, BRAZO, HUMANOIDE];
export { TURBINE, V8, CLOCK, CARPENTRY, METALWORK, ELECTRONICS, APPLIANCES, MECHANICS, BRAZO, HUMANOIDE };
