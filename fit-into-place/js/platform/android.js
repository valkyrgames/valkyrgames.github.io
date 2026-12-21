// Comportamiento propio de la app Android (no se carga en el navegador).
//
//   - Botón Atrás: cierra el panel que esté arriba, pausa la partida o, en el menú, pregunta si salir.
//   - Segundo plano: pausa la partida (menú de pausa al volver), guarda la copia de seguridad y
//     reanuda el audio al volver.
//   - Ajustes: interruptor para elegir el Infinito clásico o el V2 (sin barra de direcciones).
//   - Anuncios (AdMob): consentimiento UMP al arrancar, intersticial cada 3 niveles, REVIVIR del
//     Infinito con video recompensado y "Opciones de privacidad" en Ajustes cuando Google lo exige.
//
// Usa solo lo que el juego ya expone (botones del DOM y window.__snap.game): no cambia reglas,
// dificultad ni mecánicas.

import { plugin } from './native.js';
import { FLAGS, INF2_PREF_KEY } from '../flags.js';
import { backAction, shown } from '../back.js';
import { createAdMob } from './admob.js';
import { setMonetization } from './monetization.js';

export { backAction }; // vive en js/back.js: el Esc de la PC usa la misma lógica

const $ = (id) => document.getElementById(id);

/** Fila de Ajustes para elegir el Infinito (V2 en beta). Cambia la elección y recarga el juego. */
function addInf2Setting(game) {
  const panel = document.querySelector('#settings .set-panel');
  const motion = $('set-motion');
  if (!panel || !motion || $('set-inf2')) return;
  const row = document.createElement('button');
  row.className = 'set-row';
  row.id = 'set-inf2';
  row.setAttribute('role', 'switch');
  row.innerHTML = '<span class="si"><svg class="ic" viewBox="0 0 30 24"><use href="#i-inf"/></svg></span><span class="sl">Infinito V2 (beta)</span><span class="tog"></span>';
  motion.insertAdjacentElement('afterend', row);
  const sync = () => {
    row.setAttribute('aria-checked', FLAGS.inf2 ? 'true' : 'false');
    // en medio de una partida no se cambia (la recarga la perdería)
    row.disabled = !!game.paused;
    row.style.opacity = game.paused ? '0.5' : '';
  };
  new MutationObserver(() => { if (shown($('settings'))) sync(); }).observe($('settings'), { attributes: true, attributeFilter: ['class'] });
  sync();
  row.addEventListener('click', (e) => {
    e.stopPropagation();
    if (game.paused) return;
    const next = !FLAGS.inf2;
    game.ui.confirm({
      title: next ? '¿Usar Infinito V2?' : '¿Volver al Infinito clásico?',
      text: 'El juego se vuelve a abrir. Cada Infinito guarda su propio récord; no se pierde nada.',
      yes: 'Cambiar',
      onYes: async () => {
        try { localStorage.setItem(INF2_PREF_KEY, next ? '1' : '0'); } catch (_) { /* sin storage */ }
        await window.__fipBackup?.flush().catch(() => {});
        location.reload();
      },
    });
  });
}

/** AdMob: enchufa intersticiales y el REVIVIR recompensado. Sin el plugin, el juego queda sin anuncios. */
function initAds(game) {
  const AdMob = plugin('AdMob');
  if (!AdMob) return null;
  const ads = createAdMob(AdMob, {
    onOpen: () => { try { game.audio?.suspend?.(); } catch (_) { /* sin audio */ } },
    onClose: () => { try { game.audio?.unlock?.(); } catch (_) { /* sin audio */ } },
  });
  setMonetization(ads);
  globalThis.SnapAds = ads.rewardedProvider;
  const sync = addPrivacySetting(ads);
  ads.init().catch(() => {}).then(() => sync?.());
  return ads;
}

/** Fila "Opciones de privacidad" en Ajustes: solo aparece si Google la exige (UMP: EEE, estados de EE.UU.…). */
function addPrivacySetting(ads) {
  const settings = $('settings');
  const lang = $('set-lang');
  if (!settings || !lang || $('set-privacy')) return null;
  const row = document.createElement('button');
  row.className = 'set-row';
  row.id = 'set-privacy';
  row.hidden = true;
  row.innerHTML = '<span class="si"><svg class="ic"><use href="#i-lock"/></svg></span><span class="sl">Opciones de privacidad</span>';
  lang.insertAdjacentElement('afterend', row);
  const sync = () => { row.hidden = !ads.privacyOptionsRequired(); };
  new MutationObserver(() => { if (shown(settings)) sync(); }).observe(settings, { attributes: true, attributeFilter: ['class'] });
  sync();
  row.addEventListener('click', (e) => { e.stopPropagation(); ads.showPrivacyOptions().then(sync); });
  return sync;
}

export function initAndroid({ game, backup }) {
  const App = plugin('App');
  const flush = () => backup?.flush().catch(() => {});

  // ---- botón Atrás
  let lastBack = 0;
  App?.addListener('backButton', () => {
    const now = performance.now();
    if (now - lastBack < 250) return; // dos toques seguidos no cierran dos paneles
    lastBack = now;
    const act = backAction(game);
    if (act === 'salir-app') {
      game.ui.confirm({
        title: '¿Salir del juego?',
        text: 'Tu avance está guardado.',
        yes: 'Salir',
        onYes: async () => { await flush(); App.exitApp(); },
      });
    }
  });

  // ---- segundo plano / primer plano
  const toBackground = () => {
    flush();
    // si estaba en la cuenta 3-2-1 de "seguir", se corta y queda el menú de pausa (si no, la cuenta
    // terminaba con la app en segundo plano y la partida seguía sola)
    if (game.state === 'playing' && (!game.paused || game._cd) && !game.lab) game.setPaused(true);
  };
  const toForeground = () => {
    // main.js reanuda el bucle; acá se reanuda el audio también fuera de la partida (menú, paneles)
    if (game.audio?.ctx) game.audio.unlock();
  };
  App?.addListener('pause', toBackground);
  App?.addListener('resume', toForeground);
  document.addEventListener('visibilitychange', () => { if (document.hidden) toBackground(); });
  addEventListener('pagehide', flush);

  addInf2Setting(game);
  initAds(game);
  document.documentElement.classList.add('native-android');
}
