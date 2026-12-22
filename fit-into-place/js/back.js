// "Volver" del juego: qué cierra el botón Atrás de Android o la tecla Esc de la PC según lo que haya
// en pantalla. Primero lo que está más arriba (fotos, confirmación, ajustes, pausa, plano...) y recién
// al final pausa la partida. Así Esc nunca abre la pausa encima del plano, de Explorar ni de los resultados.

export const shown = (el) => !!(el && el.classList.contains('show'));
const click = (el) => { if (el) { el.click(); return true; } return false; };

/**
 * Hace la acción de "volver" y devuelve una etiqueta (para pruebas) o null si no hizo nada.
 * desktop: la tecla Esc en la PC. No sale de los resultados ni de la partida perdida (se tocaría
 * sin querer), no sale de los bancos de prueba y en el menú no pregunta si salir de la app.
 */
export function backAction(game, doc = document, { desktop = false } = {}) {
  const g = (id) => doc.getElementById(id);
  const pick = g('pf-pick');
  if (shown(pick)) return click(pick.querySelector('[data-close]')) && 'cerrar-fotos';
  if (shown(g('confirm'))) return click(g('c-no')) && 'cancelar';
  if (shown(g('settings'))) return click(g('settings-close')) && 'cerrar-ajustes';
  if (shown(g('more'))) return click(g('more-x')) && 'cerrar-mas-juegos';
  if (shown(g('pause'))) return click(g('p-resume')) && 'reanudar';
  const tutEnd = g('tut-end');
  if (shown(tutEnd)) return click(tutEnd.querySelector('.tut-menu')) && 'tutorial-menu';
  if (shown(g('profile'))) return click(g('pf-back')) && 'cerrar-perfil';
  if (shown(g('plan-pieces'))) return click(g('pieces-back')) && 'cerrar-piezas';
  if (shown(g('plan'))) return click(g('plan-back')) && 'salir-plano';
  if (shown(g('welcome'))) return click(g('w-skip')) && 'saltear-bienvenida';
  if (shown(g('explore'))) return click(g('ex-exit')) && 'salir-explorar';
  if (shown(g('lvdone'))) return desktop ? null : click(g('d-menu')) && 'menu';
  if (shown(g('over'))) return desktop ? null : click(g('o-menu')) && 'menu';
  if (shown(g('levels'))) return click(g('levels-back')) && 'volver-niveles';
  if (desktop && (game.state === 'audiolab' || game.lab)) return null;
  if (game.state === 'audiolab') { game.exitAudioLab(); return 'salir-audiolab'; }
  if (game.lab) { game.exitLab(); return 'salir-banco'; }
  // también durante la cuenta 3-2-1 de "seguir" (la partida sigue congelada): vuelve a la pausa
  if (game.state === 'playing' && (!game.paused || game._cd)) {
    game.setPaused(true);
    return game.paused ? 'pausa' : null;
  }
  if (shown(g('start'))) return desktop ? null : 'salir-app';
  return null;
}
