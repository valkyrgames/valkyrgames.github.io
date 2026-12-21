// Anuncios RECOMPENSADOS (opcionales: el jugador elige mirarlos a cambio de algo). Nada más:
// no hay intersticiales obligatorios ni banners.
//
// Cómo enchufar un proveedor real (AdMob vía Capacitor, AppLovin, etc.): antes de cargar el juego,
// definir `window.SnapAds` con esta forma y listo, el juego lo usa solo:
//
//   window.SnapAds = {
//     isReady(placement) { return true; },            // ¿hay un anuncio cargado para este lugar?
//     showRewarded(placement) { return Promise.resolve({ rewarded: true }); }, // false si lo cerró antes
//   };
//
// Lugares (placement) usados hoy: 'revive' (modo infinito, una vez por partida).
//
// Sin proveedor: en producción la función queda APAGADA (el botón ni aparece). Solo en desarrollo
// (localhost, ?adtest o un build de prueba con window.__SNAP_ADS_TEST = true) se puede usar un
// MODO PRUEBA que dice claramente que no es un anuncio real.

import { isNative } from './platform/native.js';

const provider = () => globalThis.SnapAds || null;

export function adsTestMode() {
  if (globalThis.__SNAP_ADS_TEST === true) return true;
  try {
    // La app Android sirve el juego desde https://localhost: ahí localhost NO es desarrollo, así que
    // el modo prueba queda apagado (solo se prende con window.__SNAP_ADS_TEST = true).
    if (isNative()) return false;
    if (/[?&]adtest\b/.test(location.search)) return true;
    return ['localhost', '127.0.0.1'].includes(location.hostname);
  } catch (_) { return false; }
}

/** 'provider' (anuncio real) | 'test' (modo prueba, sin anuncio) | 'off' (apagado). */
export function adsMode() {
  if (provider()) return 'provider';
  return adsTestMode() ? 'test' : 'off';
}

export function rewardedAvailable(placement) {
  const p = provider();
  if (p) { try { return !!p.isReady(placement); } catch (_) { return false; } }
  return adsMode() === 'test';
}

/** Muestra el anuncio recompensado. Resuelve { rewarded: boolean, test?: true }. */
export async function showRewarded(placement) {
  const p = provider();
  if (p) {
    try { const r = await p.showRewarded(placement); return { rewarded: !!(r && r.rewarded) }; } catch (_) { return { rewarded: false }; }
  }
  if (adsMode() !== 'test') return { rewarded: false };
  return testPanel(placement);
}

// Panel del modo prueba: deja bien claro que no hay anuncio real.
function testPanel(placement) {
  return new Promise((resolve) => {
    const el = document.createElement('section');
    el.className = 'screen dim show ad-test';
    el.innerHTML = `<div class="panel">
      <div class="ad-test-tag">MODO PRUEBA</div>
      <div class="panel-t">Anuncio recompensado</div>
      <p class="c-text">Acá iría un anuncio real (<b>${placement}</b>). No hay ningún proveedor configurado, así que no se muestra nada: esto solo prueba el flujo. En producción este botón está apagado.</p>
      <div class="row2"><button class="btn small ghost" data-r="0">Cancelar</button><button class="btn small" data-r="1">Dar recompensa</button></div>
    </div>`;
    const done = (ok) => { el.remove(); resolve({ rewarded: ok, test: true }); };
    for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation());
    el.addEventListener('click', (e) => { e.stopPropagation(); const b = e.target.closest('button'); if (b) done(b.dataset.r === '1'); });
    document.body.appendChild(el);
  });
}
