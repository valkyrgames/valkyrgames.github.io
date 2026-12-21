// AdMob en la app Android (plugin @capacitor-community/admob). Solo se usa dentro de la app nativa:
// js/platform/android.js lo crea con el plugin y lo enchufa en dos lugares:
//   · setMonetization(ads)     -> intersticial cada 3 niveles completados (monetization.js)
//   · window.SnapAds = ads.rewardedProvider -> REVIVIR del Infinito con video recompensado (js/ads.js)
//
// Consentimiento (UMP): en cada arranque se pide la info de consentimiento. Si hace falta (EEE, Reino
// Unido, Suiza) se muestra el formulario de Google; en los estados de EE.UU. con ley de privacidad
// (California y otros) Google no pide nada al arrancar, pero exige un acceso a "Opciones de privacidad"
// en Ajustes: privacyOptionsRequired() dice si hay que mostrarlo. Los mensajes se configuran en
// AdMob > Privacidad y mensajes.
//
// Todo falla en silencio: sin internet, sin anuncio cargado o con el plugin roto, el juego sigue igual
// (no hay intersticial y REVIVIR no aparece).

import { ADMOB_UNITS, TEST_UNITS, MIN_SECONDS_BETWEEN_INTERSTITIALS, MAX_AD_CONTENT_RATING } from './ads-config.js';

const EV = {
  interstitialClosed: ['interstitialAdDismissed', 'interstitialAdFailedToShow'],
  rewardedClosed: ['onRewardedVideoAdDismissed', 'onRewardedVideoAdFailedToShow'],
};

/**
 * @param AdMob   proxy del plugin nativo
 * @param opts.units  { interstitial, rewarded } (null = bloque de prueba de Google)
 * @param opts.onOpen / opts.onClose  pausar y reanudar el audio del juego mientras se ve el anuncio
 */
export function createAdMob(AdMob, {
  units = ADMOB_UNITS,
  onOpen = () => {},
  onClose = () => {},
  now = () => Date.now(),
  retryMs = 30000,
  closeTimeoutMs = 180000,
  minGapMs = MIN_SECONDS_BETWEEN_INTERSTITIALS * 1000,
  setTimer = (fn, ms) => setTimeout(fn, ms),
} = {}) {
  const unit = (k) => units?.[k] || TEST_UNITS[k];
  const isTesting = (k) => !units?.[k];
  const state = {
    started: false, canRequest: false, privacyRequired: false,
    ready: { interstitial: false, rewarded: false },
    loading: { interstitial: false, rewarded: false },
    showing: false, lastInterstitial: -Infinity,
  };

  // Espera el primero de varios eventos del plugin (o el tiempo límite). Resuelve el nombre del evento.
  function waitAny(names, ms) {
    return new Promise((resolve) => {
      const handles = [];
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        for (const h of handles) Promise.resolve(h).then((x) => x?.remove?.()).catch(() => {});
        resolve(v);
      };
      for (const n of names) {
        try { handles.push(AdMob.addListener(n, () => finish(n))); } catch (_) { /* plugin viejo */ }
      }
      setTimer(() => finish('timeout'), ms);
    });
  }

  async function load(kind) {
    if (!state.canRequest || state.ready[kind] || state.loading[kind]) return;
    state.loading[kind] = true;
    const opts = { adId: unit(kind), isTesting: isTesting(kind), immersiveMode: true };
    try {
      if (kind === 'interstitial') await AdMob.prepareInterstitial(opts);
      else await AdMob.prepareRewardVideoAd(opts);
      state.ready[kind] = true;
    } catch (_) {
      state.ready[kind] = false;
      setTimer(() => load(kind), retryMs); // sin anuncio disponible o sin internet: reintentar después
    } finally {
      state.loading[kind] = false;
    }
  }

  async function updateConsent() {
    let info = await AdMob.requestConsentInfo();
    if (info && info.status === 'REQUIRED' && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
    state.canRequest = !!info && info.canRequestAds !== false;
    state.privacyRequired = !!info && info.privacyOptionsRequirementStatus === 'REQUIRED';
    return info;
  }

  const ads = {
    id: 'admob',
    _state: state,

    async init() {
      if (state.started) return { ads: state.canRequest, purchases: false };
      state.started = true;
      try {
        await updateConsent();
      } catch (_) {
        // sin internet al arrancar: no se piden anuncios hasta poder consultar el consentimiento
        state.canRequest = false;
        state.started = false;
        setTimer(() => ads.init(), retryMs);
        return { ads: false, purchases: false };
      }
      if (!state.canRequest) return { ads: false, purchases: false };
      try {
        await AdMob.initialize({ maxAdContentRating: MAX_AD_CONTENT_RATING });
      } catch (_) {
        state.canRequest = false;
        return { ads: false, purchases: false };
      }
      load('interstitial');
      load('rewarded');
      return { ads: true, purchases: false };
    },

    canShowInterstitial(where) {
      return where === 'level-complete' && state.canRequest && state.ready.interstitial && !state.showing
        && now() - state.lastInterstitial >= minGapMs;
    },

    async showInterstitial(where) {
      if (!ads.canShowInterstitial(where)) return { shown: false };
      state.ready.interstitial = false;
      state.showing = true;
      const closed = waitAny(EV.interstitialClosed, closeTimeoutMs);
      onOpen();
      let shown = true;
      try {
        await AdMob.showInterstitial();
        shown = (await closed) !== 'interstitialAdFailedToShow';
      } catch (_) {
        shown = false;
      }
      state.showing = false;
      if (shown) state.lastInterstitial = now();
      onClose();
      load('interstitial');
      return { shown };
    },

    hasNoAds() { return false; },
    async buyNoAds() { return { ok: false, reason: 'unavailable' }; },
    async restore() { return { ok: false, reason: 'unavailable' }; },

    privacyOptionsRequired() { return state.privacyRequired; },
    async showPrivacyOptions() {
      try {
        await AdMob.showPrivacyOptionsForm();
        await updateConsent();
        if (state.canRequest) { load('interstitial'); load('rewarded'); }
        return true;
      } catch (_) { return false; }
    },

    // REVIVIR del Infinito (forma de window.SnapAds, ver js/ads.js)
    rewardedProvider: {
      isReady(placement) {
        return placement === 'revive' && state.canRequest && state.ready.rewarded && !state.showing;
      },
      async showRewarded(placement) {
        if (!ads.rewardedProvider.isReady(placement)) return { rewarded: false };
        state.ready.rewarded = false;
        state.showing = true;
        const closed = waitAny(EV.rewardedClosed, closeTimeoutMs);
        onOpen();
        let rewarded = false;
        try {
          // el plugin resuelve cuando se gana el premio, con el anuncio todavía abierto: esperar a que se cierre
          await AdMob.showRewardVideoAd();
          rewarded = true;
          await closed;
        } catch (_) {
          rewarded = false; // lo cerró antes de tiempo o no se pudo mostrar
        }
        state.showing = false;
        onClose();
        load('rewarded');
        return { rewarded };
      },
    },
  };
  return ads;
}
