// Detección de plataforma y acceso a plugins nativos de Capacitor, sin bundler ni imports de npm.
//
// En la app Android, Capacitor inyecta `window.Capacitor` antes de que cargue la página; en el navegador
// no existe y todo lo de esta carpeta queda apagado: la versión web se comporta igual que siempre.

const cap = () => (typeof globalThis !== 'undefined' && globalThis.Capacitor) || null;

/** true solo dentro de la app nativa (Android). */
export function isNative() {
  const c = cap();
  try { return !!(c && c.isNativePlatform && c.isNativePlatform()); } catch (_) { return false; }
}

/** 'android' | 'ios' | 'web' */
export function platform() {
  const c = cap();
  try { return (c && c.getPlatform && c.getPlatform()) || 'web'; } catch (_) { return 'web'; }
}

/** ¿El plugin nativo está incluido en esta compilación? */
export function hasPlugin(name) {
  const c = cap();
  if (!isNative()) return false;
  try { return !!(c.isPluginAvailable && c.isPluginAvailable(name)); } catch (_) { return false; }
}

const cache = new Map();
/** Proxy del plugin nativo (o null si no está). */
export function plugin(name) {
  if (!hasPlugin(name)) return null;
  if (!cache.has(name)) {
    const c = cap();
    cache.set(name, (c.registerPlugin && c.registerPlugin(name)) || (c.Plugins && c.Plugins[name]) || null);
  }
  return cache.get(name);
}
