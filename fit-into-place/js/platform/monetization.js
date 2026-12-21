// Capa de monetización: el ÚNICO lugar donde el juego habla de anuncios intersticiales,
// consentimiento (UMP) y la compra "Sin anuncios".
//
// En la web todo responde "no hay anuncios" (NoMonetization). En la app Android, js/platform/android.js
// la reemplaza por la de AdMob (js/platform/admob.js). La compra "Sin anuncios" todavía no existe.
// Forma de la implementación:
//
//   init()                      -> consentimiento UMP en cada arranque + inicializar AdMob + compras
//   canShowInterstitial(where)  -> ¿toca intersticial acá? (frecuencia, compra, consentimiento, precarga)
//   showInterstitial(where)     -> pausa el audio, muestra el anuncio y espera a que se cierre. { shown: boolean }
//   hasNoAds()                  -> ¿compró "Sin anuncios"? (validado en Firebase, con caché local)
//   buyNoAds() / restore()      -> flujo de compra única y restauración
//   privacyOptionsRequired()    -> ¿mostrar "Opciones de privacidad" en Ajustes? (UMP)
//   showPrivacyOptions()
//
// Único lugar en uso: 'level-complete' = un intersticial cada LEVELS_PER_INTERSTITIAL niveles
// completados, al tocar SIGUIENTE / OTRA VEZ / MENÚ en el panel del nivel terminado (nunca durante un
// ensamblaje ni una cinemática). El Infinito no tiene intersticiales.
// El REVIVIR recompensado del Infinito sigue en js/ads.js (window.SnapAds) y no pasa por acá.

import { LEVELS_PER_INTERSTITIAL } from './ads-config.js';

/** Lugares donde puede aparecer un intersticial. Ninguno es durante un ensamblaje. */
export const PLACEMENTS = Object.freeze(['level-complete']);

/** Implementación vacía: la de la Fase 1 y la de la versión web. */
export const NoMonetization = Object.freeze({
  id: 'none',
  async init() { return { ads: false, purchases: false }; },
  canShowInterstitial() { return false; },
  async showInterstitial() { return { shown: false }; },
  hasNoAds() { return false; },
  async buyNoAds() { return { ok: false, reason: 'unavailable' }; },
  async restore() { return { ok: false, reason: 'unavailable' }; },
  privacyOptionsRequired() { return false; },
  async showPrivacyOptions() { return false; },
});

let impl = NoMonetization;

/** La implementación activa (en la Fase 2 se reemplaza por la de AdMob + Play Billing en Android). */
export const monetization = () => impl;

/** Solo para la próxima fase y para pruebas. */
export function setMonetization(next) {
  for (const k of Object.keys(NoMonetization)) if (k !== 'id' && typeof next?.[k] !== 'function') throw new Error(`monetización incompleta: falta ${k}()`);
  impl = next;
}

// ---------------------------------------------------------------- un intersticial cada N niveles

export const ADS_KEY = 'fip.ads.v1';
const store = () => { try { return globalThis.localStorage || null; } catch (_) { return null; } };

/** Niveles completados desde el último intersticial que se mostró. */
export function levelsSinceAd() {
  try { const v = JSON.parse(store()?.getItem(ADS_KEY) || '{}'); return Math.max(0, v.levels | 0); } catch (_) { return 0; }
}
function setLevels(n) { try { store()?.setItem(ADS_KEY, JSON.stringify({ levels: n })); } catch (_) { /* sin storage */ } }

/** Se llama al completar un nivel (también al repetirlo). */
export function noteLevelComplete() { setLevels(levelsSinceAd() + 1); }

/** ¿Ya toca intersticial? */
export const levelAdDue = (every = LEVELS_PER_INTERSTITIAL) => levelsSinceAd() >= every;

/**
 * Pausa para anuncio al salir del panel de nivel terminado. Si toca y hay uno cargado, lo muestra
 * (con el audio del juego en pausa) y reinicia la cuenta; si no hay anuncio listo, la cuenta queda y
 * se intenta en el próximo nivel. Resuelve true si se mostró.
 */
export async function levelBreak() {
  if (!levelAdDue()) return false;
  const m = impl;
  let ok = false;
  try { ok = !!m.canShowInterstitial('level-complete'); } catch (_) { ok = false; }
  if (!ok) return false;
  let r = null;
  try { r = await m.showInterstitial('level-complete'); } catch (_) { r = null; }
  if (r && r.shown) { setLevels(0); return true; }
  return false;
}
