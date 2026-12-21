// Banderas de la beta (por URL). Sin bandera, el juego se comporta exactamente como siempre.
//   ?inf2=1  -> Infinito nuevo "La Máquina Imposible" (en construcción; récord propio snap.best.v2)
//   ?diag=1  -> panel de diagnóstico de rendimiento (js/diag.js)
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const on = (k) => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
const off = (k) => q.get(k) === '0' || q.get(k) === 'false';
// las vistas previas (dist/snap.html de prueba) traen __SNAP_BETA_INF2: V2 salvo ?inf2=0
const beta = typeof window !== 'undefined' && !!window.__SNAP_BETA_INF2;
/**
 * Elección guardada del Infinito (la app Android no tiene barra de direcciones: se elige en Ajustes).
 * '1' = V2, '0' = clásico, null = sin elegir (manda la URL o el build, como siempre).
 */
export const INF2_PREF_KEY = 'fip.inf2.v1';
export function storedInf2() {
  try { const v = localStorage.getItem(INF2_PREF_KEY); return v === '1' ? true : v === '0' ? false : null; } catch (_) { return null; }
}
export function resolveInf2({ urlOn = on('inf2'), urlOff = off('inf2'), isBeta = beta, stored = storedInf2() } = {}) {
  if (urlOn) return true; // la URL siempre manda
  if (urlOff) return false;
  if (stored !== null) return stored;
  return isBeta;
}
export const FLAGS = { inf2: resolveInf2(), diag: on('diag'), beta };
/** Clave del récord del Infinito: el clásico queda intacto; el nuevo usa la suya. */
export const bestKey = (inf2 = FLAGS.inf2) => (inf2 ? 'snap.best.v2' : 'snap.best.v1');
