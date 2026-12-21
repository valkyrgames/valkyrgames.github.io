// Arranque de la versión empaquetada (www/, la que usa la app Android).
//
// El index.html del repo carga js/main.js directo, como siempre. El de www/ carga este archivo, que:
//   1. en Android, repone los guardados que falten desde la copia nativa ANTES de que el juego lea
//      localStorage (los módulos del juego leen sus guardados al cargarse);
//   2. carga el juego (el mismo js/main.js de la web, sin cambios);
//   3. en Android, engancha el botón Atrás, la pausa en segundo plano y los ajustes propios de la app.
// En un navegador común solo hace el paso 2.

import { isNative, plugin } from './native.js';
import { Backup, watchWrites } from './storage.js';

const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r('timeout'), ms))]);

async function prepareStorage() {
  const prefs = plugin('Preferences');
  if (!prefs) return null;
  const backup = new Backup(prefs, localStorage);
  try {
    await backup.init();
    // nunca dejar el juego trabado esperando al almacenamiento nativo
    const restored = await withTimeout(backup.restore(), 2500);
    if (Array.isArray(restored) && restored.length) console.info('[guardado] recuperado desde la copia nativa:', restored);
  } catch (e) {
    console.warn('[guardado] no se pudo leer la copia nativa', e);
  }
  watchWrites(localStorage, () => backup.schedule());
  // primera copia: lo que ya estaba guardado (por ejemplo, la primera vez que se abre esta versión)
  backup.flush().catch(() => {});
  return backup;
}

const native = isNative();
const backup = native ? await prepareStorage() : null;
if (backup) window.__fipBackup = backup;

await import('../main.js');

if (native) {
  const { initAndroid } = await import('./android.js');
  initAndroid({ game: window.__snap.game, backup });
}
