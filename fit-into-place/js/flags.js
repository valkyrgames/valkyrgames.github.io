// Banderas del juego.
//   inf2     -> el Infinito es siempre "La Máquina Imposible" (récord snap.best.v2). El Infinito clásico
//               se sacó del juego (pedido de Andy, dic. 2026): ya no se elige por URL ni en Ajustes.
//   ?diag=1  -> panel de diagnóstico de rendimiento (js/diag.js)
const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const on = (k) => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
// las vistas previas viejas (dist/snap.html) traían __SNAP_BETA_INF2; ya no cambia nada
const beta = typeof window !== 'undefined' && !!window.__SNAP_BETA_INF2;
export const FLAGS = { inf2: true, diag: on('diag'), beta };
/** Clave del récord del Infinito: el del clásico (snap.best.v1) queda guardado pero ya no se usa. */
export const bestKey = (inf2 = FLAGS.inf2) => (inf2 ? 'snap.best.v2' : 'snap.best.v1');
