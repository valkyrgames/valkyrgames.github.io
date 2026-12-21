// Taller de CARPINTERÍA: proyectos en orden. Los que todavía no existen figuran en
// campaign.js (upcoming) y se muestran como PRÓXIMAMENTE.
//
// Todos se arman en el banco (vista de banco + lupa del encastre) y cada pieza recibe su trabajo de
// taller (tools.js): el mazo por defecto en la madera, destornillador en los herrajes, llave en la
// tuerca y lija en los estantes y tableros. 'none' = sin herramienta (regatones, almohadones,
// conjuntos que entran enteros; lo redondo da su vuelta).
import { BANQUITO } from './01-banquito.js';
import { REPISA } from './02-repisa.js';
import { CAJA } from './03-caja.js';
import { MESA } from './04-mesa.js';
import { SILLA } from './05-silla.js';
import { TABURETE } from './06-taburete.js';
import { ESTANTERIA } from './07-estanteria.js';
import { PERCHERO } from './08-perchero.js';
import { ESCRITORIO } from './09-escritorio.js';
import { MECEDORA } from './10-mecedora.js';
import { outfit, surfaceAt } from './tools.js';
import { attachLocal, looseScrews } from './screws.js';

const each = (ids, tool) => Object.fromEntries(ids.map((id) => [id, tool]));
const none = (...ids) => each(ids, 'none');
const MS = ['mallet', 'sand'];

// Banquito: momentos propios (mazo, travesaños atornillados) y vista de banco ya puestos.
// ganchos: los dos tornillos a los costados de la roseta (arriba quedaban detrás del gancho, sin verse)
REPISA.livePrep = { ...(REPISA.livePrep || {}) };
for (const id of ['hkL', 'hkR']) {
  REPISA.livePrep[id] = (mesh) => {
    attachLocal(mesh, [-0.38, 0.38].map((y) => ({ p: [0.12, y, surfaceAt(mesh, 0.12, y, 0.5) ?? 0.2], d: [0, 0, 1], r: 0.12 })));
    looseScrews(mesh);
  };
}
outfit(REPISA, { ...each(['hkL', 'hkR'], 'screws'), shelf: MS });
outfit(CAJA, {}, { fallback: 'none' }); // momentos propios (paredes a mazo, herrajes atornillados, tapa)
outfit(MESA, { ...none('cap1', 'cap2', 'cap3', 'cap4', 'frame') });
outfit(SILLA, { ...none('cushion'), crest: MS });
outfit(TABURETE, {
  ...none('cap1', 'cap2', 'cap3', 'cap4', 'bearing', 'spindle', 'seat', 'cushion', 'button'),
  nut: 'wrench', plate: 'screws',
});
outfit(ESTANTERIA, {
  ...none('ft1', 'ft2', 'ft3', 'ft4'),
  ...each(['bL1', 'bR1', 'bL2', 'bR2', 'bL3', 'bR3'], 'screws'),
  ...each(['sh1', 'sh2', 'sh3', 'top'], MS),
});
outfit(PERCHERO, {
  ...each(['pl1', 'pl2', 'pl3', 'pl4', 'pl5', 'pl6', 'crdL', 'crdR', 'hang'], 'screws'),
  ...none('hk1', 'hk2', 'hk3', 'hk4', 'hk5', 'hk6', 'rod'),
  shelf: MS,
});
outfit(ESCRITORIO, {
  ...none('lc1', 'lc2', 'lc3', 'lc4', 'll1', 'll2', 'org', 'label', 'd1', 'd2', 'grom', 'pen'),
  ...each(['runL', 'runR', 'handle'], 'screws'),
  top: MS,
});
outfit(MECEDORA, { ...none('knob', 'medal', 'joinB', 'joinC', 'joinD', 'cushion', 'pillow'), arm: MS, crest: MS });

export const CARPENTRY = [BANQUITO, REPISA, CAJA, MESA, SILLA, TABURETE, ESTANTERIA, PERCHERO, ESCRITORIO, MECEDORA];
