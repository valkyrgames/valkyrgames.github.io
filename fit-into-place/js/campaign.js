// CAMPAÑA → TALLERES → PROYECTOS.
//
// Registro de talleres y reglas de desbloqueo (funciones puras: se prueban en tests/campaign.test.mjs).
// Cada proyecto es una definición de nivel (js/levels/...) con id estable; el progreso se guarda
// por id en snappart.levels.v1 (level.js), así que mover un nivel de lugar no pierde su avance.
//
// Reglas de la versión final (UNLOCK_ALL = false):
//   · se empieza con el proyecto 1 de Carpintería;
//   · completar un proyecto desbloquea el siguiente del mismo taller;
//   · completar todos los proyectos de un taller desbloquea el taller siguiente;
//   · un taller "soon" (o un lugar sin proyecto) se muestra PRÓXIMAMENTE;
//   · un proyecto con avance guardado (empezado o terminado) nunca se bloquea, ni su taller.
// Para probar (revisión de niveles, testers): ?unlock en la URL abre todo, sin tocar el guardado.

import { TURBINE, V8, CLOCK, CARPENTRY, METALWORK, ELECTRONICS, APPLIANCES, MECHANICS, BRAZO, HUMANOIDE } from './levels/index.js';

export const UNLOCK_ALL = (() => {
  try { return /[?&]unlock\b/.test(globalThis.location?.search || ''); } catch (_) { return false; }
})();

export const WORKSHOPS = [
  {
    id: 'carpinteria', order: 1, name: 'Carpintería', icon: 'saw', hue: 'wood',
    blurb: 'Muebles de madera con uniones reales',
    slots: 10,
    projects: CARPENTRY,
    upcoming: ['Banquito', 'Repisa de pared', 'Caja de madera', 'Mesa pequeña', 'Silla', 'Taburete giratorio', 'Estantería', 'Perchero', 'Escritorio', 'Mecedora'],
  },
  {
    id: 'metal', order: 2, name: 'Metalurgia', icon: 'lathe', hue: 'steel',
    blurb: 'Piezas torneadas, roscas y herrajes',
    slots: 10,
    projects: METALWORK,
    upcoming: ['Calibre', 'Prensa en C', 'Tornillo de banco', 'Candado', 'Gato mecánico', 'Prensa mecánica', 'Polea doble', 'Taladro manual', 'Engranaje con manivela', 'Mini torno'],
  },
  {
    id: 'electronica', order: 3, name: 'Electrónica', icon: 'chip', hue: 'teal',
    blurb: 'Circuitos, plaquetas y aparatos',
    slots: 10,
    projects: ELECTRONICS,
    upcoming: ['Linterna', 'Timbre', 'Control remoto', 'Lámpara de escritorio', 'Parlante portátil', 'Radio retro', 'Joystick', 'Cámara digital', 'Consola portátil', 'PC de escritorio'],
  },
  {
    id: 'electrodomesticos', order: 4, name: 'Electrodomésticos', icon: 'plug', hue: 'red',
    blurb: 'Aparatos de la casa con mecanismos reales',
    slots: 10,
    projects: APPLIANCES,
    upcoming: ['Tostadora', 'Pava eléctrica', 'Licuadora', 'Ventilador', 'Cafetera', 'Aspiradora', 'Microondas', 'Batidora planetaria', 'Lavarropas', 'Heladera'],
  },
  {
    id: 'mecanica', order: 5, name: 'Mecánica', icon: 'wrench', hue: 'orange',
    blurb: 'Engranajes, poleas y transmisiones',
    slots: 10,
    projects: MECHANICS,
    upcoming: ['Rueda con eje', 'Manivela con biela', 'Sistema de engranajes', 'Taladro eléctrico', 'Patineta', 'Bicicleta', 'Auto a control remoto', 'Máquina de coser', 'Cabrestante manual', 'Cortadora de césped'],
  },
  {
    id: 'avanzada', order: 6, name: 'Ingeniería Avanzada', icon: 'turbine', hue: 'violet',
    blurb: 'Máquinas completas de alta precisión',
    slots: 5,
    // orden definitivo: Turbina, Reloj, V8, Brazo robótico, Robot humanoide (ids de guardado intactos)
    projects: [TURBINE, CLOCK, V8, BRAZO, HUMANOIDE],
    upcoming: ['Turbina de aire', 'Reloj mecánico', 'Motor V8', 'Brazo robótico industrial', 'Robot humanoide'],
  },
];

const touched = (p) => !!p && !!(p.checkpoint || p.completed || p.plays);
const doneAll = (ws, progress) => ws.projects.length > 0 && ws.projects.length >= (ws.slots || ws.projects.length) && ws.projects.every((d) => progress[d.id]?.completed);

/** ¿Se puede entrar al taller? */
export function workshopOpen(ws, progress = {}, unlockAll = UNLOCK_ALL, list = WORKSHOPS) {
  if (ws.soon || !ws.projects.length) return false;
  if (unlockAll) return true;
  if (ws.projects.some((d) => touched(progress[d.id]))) return true;
  const i = list.indexOf(ws);
  if (i <= 0) return true;
  // el anterior que exista (los "soon" no cuentan como requisito mientras no tengan proyectos)
  for (let k = i - 1; k >= 0; k--) {
    const prev = list[k];
    if (prev.soon || !prev.projects.length) continue;
    return doneAll(prev, progress);
  }
  return true;
}

/**
 * Estado de cada lugar del taller: { def, n, name, state } con state =
 * 'locked' | 'new' | 'prog' (partida guardada) | 'done' | 'soon' (sin implementar).
 */
export function projectSlots(ws, progress = {}, unlockAll = UNLOCK_ALL, list = WORKSHOPS) {
  const open = workshopOpen(ws, progress, unlockAll, list);
  const n = Math.max(ws.slots || 0, ws.projects.length);
  const out = [];
  for (let i = 0; i < n; i++) {
    const def = ws.projects[i] || null;
    const name = def ? def.name : ws.upcoming?.[i] || 'Próximamente';
    if (!def) { out.push({ def: null, n: i + 1, name, state: 'soon' }); continue; }
    const p = progress[def.id];
    let state;
    if (p?.checkpoint) state = 'prog';
    else if (p?.completed) state = 'done';
    else {
      const prevDone = i === 0 || !!progress[ws.projects[i - 1].id]?.completed;
      state = (open && (unlockAll || prevDone)) || touched(p) ? 'new' : 'locked';
    }
    out.push({ def, n: i + 1, name, state });
  }
  return out;
}

/** Avance del taller: proyectos terminados / proyectos del taller (contando los próximos). */
export function workshopProgress(ws, progress = {}) {
  const done = ws.projects.filter((d) => progress[d.id]?.completed).length;
  return { done, total: Math.max(ws.slots || 0, ws.projects.length), playable: ws.projects.length };
}

/** Taller y posición de un proyecto. */
export function locate(id, list = WORKSHOPS) {
  for (const ws of list) { const i = ws.projects.findIndex((d) => d.id === id); if (i >= 0) return { ws, i }; }
  return null;
}

/** Proyecto siguiente dentro del mismo taller (o null). */
export function nextProject(id, list = WORKSHOPS) {
  const at = locate(id, list);
  return at ? at.ws.projects[at.i + 1] || null : null;
}
