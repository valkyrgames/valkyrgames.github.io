// IDs de AdMob de Fit Into Place. Es el ÚNICO lugar donde van los bloques de anuncios.
//
// Mientras un ID sea null, la app pide el anuncio de PRUEBA de Google para ese formato (dice "Test Ad"):
// nunca se cobra ni se arriesga la cuenta. Para salir con anuncios reales:
//   1. AdMob > Apps > Agregar app (Android, vinculada a Google Play) y crear dos bloques:
//      "Intersticial" y "Recompensado" (premio: 1 vida).
//   2. Pegar sus IDs abajo (ca-app-pub-XXXXXXXXXXXXXXXX/NNNNNNNNNN).
//   3. Pegar el ID de la APP (el que tiene "~") en android/app/src/main/res/values/strings.xml
//      (admob_app_id). Ese no es secreto y es obligatorio: sin él la app se cierra al abrir.
// Ver docs/anuncios.md.

export const ADMOB_UNITS = {
  interstitial: null,
  rewarded: null,
};

/** Bloques de prueba oficiales de Google (developers.google.com/admob/android/test-ads). */
export const TEST_UNITS = Object.freeze({
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
});

/** Un intersticial cada tantos niveles completados (pedido de Andy: cada 3). */
export const LEVELS_PER_INTERSTITIAL = 3;

/** Nunca dos intersticiales con menos de este tiempo entre sí, aunque se completen niveles muy rápido. */
export const MIN_SECONDS_BETWEEN_INTERSTITIALS = 90;

/** Clasificación máxima de los anuncios (el juego es PEGI 3 / Everyone). */
export const MAX_AD_CONTENT_RATING = 'ParentalGuidance';
