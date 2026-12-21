// Respaldo de los guardados en la app Android.
//
// El juego sigue leyendo y escribiendo localStorage exactamente como siempre (mismas claves, mismos
// formatos). En la app, además, cada guardado se copia a Capacitor Preferences (almacenamiento nativo
// de Android, fuera del WebView). Si algún día el WebView pierde sus datos, al abrir la app se
// recuperan desde esa copia ANTES de que arranque el juego.
//
// Reglas (para no pisar nunca un progreso):
//   - localStorage manda. La copia solo restaura claves que NO existen en localStorage.
//   - Nunca se borra nada: el juego no borra guardados y este módulo tampoco.
//   - Solo se copian las claves del juego (prefijos de abajo); nada de Firebase ni de terceros.
//
// En el navegador no hace nada.

/** Prefijos de las claves del juego (ver README: snap.*, snappart.*, fip.*). */
export const KEY_PREFIXES = ['snap.', 'snappart.', 'fip.'];
/** Grupo de Preferences donde vive la copia. */
export const PREFS_GROUP = 'FitIntoPlaceBackup';

export const isGameKey = (k) => typeof k === 'string' && KEY_PREFIXES.some((p) => k.startsWith(p));

/** Claves y valores del juego presentes en un Storage. */
export function snapshot(storage) {
  const out = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (isGameKey(k)) out[k] = storage.getItem(k);
  }
  return out;
}

/**
 * Repone en `storage` las claves del respaldo que falten. Nunca sobrescribe.
 * Devuelve la lista de claves restauradas.
 */
export function restoreMissing(storage, backup) {
  const restored = [];
  for (const [k, v] of Object.entries(backup || {})) {
    if (!isGameKey(k) || typeof v !== 'string') continue;
    if (storage.getItem(k) !== null) continue;
    try { storage.setItem(k, v); restored.push(k); } catch (_) { /* sin espacio */ }
  }
  return restored;
}

/** Diferencias a escribir en el respaldo: claves nuevas o con otro valor. */
export function changedEntries(current, lastSaved) {
  const out = {};
  for (const [k, v] of Object.entries(current)) if (lastSaved[k] !== v) out[k] = v;
  return out;
}

/**
 * Respaldo contra una API tipo Capacitor Preferences ({ configure, keys, get, set }).
 * Separado del arranque para poder probarlo en Node con un doble.
 */
export class Backup {
  constructor(prefs, storage) {
    this.prefs = prefs;
    this.storage = storage;
    this.saved = {};
    this.timer = null;
    this.writing = null;
  }

  async init() {
    try { await this.prefs.configure({ group: PREFS_GROUP }); } catch (_) { /* versión sin grupos */ }
  }

  /** Lee el respaldo completo. */
  async read() {
    const { keys = [] } = (await this.prefs.keys()) || {};
    const out = {};
    for (const k of keys) {
      if (!isGameKey(k)) continue;
      const { value } = (await this.prefs.get({ key: k })) || {};
      if (typeof value === 'string') out[k] = value;
    }
    return out;
  }

  /** Repone lo que falte en localStorage. Devuelve las claves restauradas. */
  async restore() {
    const backup = await this.read();
    this.saved = { ...backup };
    return restoreMissing(this.storage, backup);
  }

  /** Copia al respaldo lo que cambió desde la última vez. */
  async flush() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.writing) await this.writing;
    const now = snapshot(this.storage);
    const diff = changedEntries(now, this.saved);
    const keys = Object.keys(diff);
    if (!keys.length) return 0;
    this.writing = (async () => {
      for (const k of keys) {
        await this.prefs.set({ key: k, value: diff[k] });
        this.saved[k] = diff[k];
      }
    })().finally(() => { this.writing = null; });
    await this.writing;
    return keys.length;
  }

  /** Programa una copia (agrupa varios guardados seguidos). */
  schedule(ms = 400) {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.flush().catch(() => {}); }, ms);
  }
}

/**
 * Engancha las escrituras de localStorage para programar la copia. Se envuelve
 * Storage.prototype.setItem una sola vez y solo reacciona a localStorage y a claves del juego.
 */
export function watchWrites(storage, onWrite) {
  const proto = Object.getPrototypeOf(storage);
  if (!proto || proto.__fipWatched) return;
  const orig = proto.setItem;
  proto.setItem = function setItem(k, v) {
    const r = orig.call(this, k, v);
    if (this === storage && isGameKey(String(k))) { try { onWrite(String(k)); } catch (_) { /* nunca romper el guardado */ } }
    return r;
  };
  Object.defineProperty(proto, '__fipWatched', { value: true });
}
