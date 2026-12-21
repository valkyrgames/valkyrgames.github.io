// IDIOMAS — inglés por defecto, español como segundo idioma.
//
// El juego se escribió en español y los textos siguen viviendo así en el código (index.html, la
// interfaz y las definiciones de niveles). Este módulo los traduce al mostrarse:
//   · t(texto) devuelve la traducción del texto en español (o el mismo texto en español);
//   · al arrancar traduce el DOM entero y, con un MutationObserver, cada texto o atributo visible
//     (title, aria-label, alt, placeholder) que la interfaz escriba después. Así no hay que tocar
//     cada pantalla ni los 55 niveles, y los guardados (que usan ids, no nombres) no cambian.
//
// El diccionario (js/i18n/en.js) es { 'texto en español': 'English text' }. Admite:
//   · marcadores {0}, {1}…: 'Armada {0} veces' → 'Built {0} times' (lo capturado también se traduce);
//     {0#} solo acepta números: '{0#} de {1#}' no se come 'Lámpara de escritorio';
//   · mayúsculas: 'SIGUIENTE' usa la entrada 'Siguiente' y sale en mayúsculas;
//   · rótulos compuestos con ' · ': 'A · Base y estructura' se traduce por partes;
//   · cantidades al final: 'TRAVESAÑO ×2' traduce el nombre y deja el ×2.
// Para que un elemento no se traduzca nunca (el nombre de un jugador, por ejemplo): translate="no".
// Si una palabra cambia según dónde aparece, el elemento lleva data-t="otra clave" del diccionario.
//
// Idioma guardado en fip.lang.v1 ('en' | 'es'). ?lang=es / ?lang=en lo fuerzan sin guardarlo.
// tests/i18n.test.mjs avisa si un texto nuevo en español queda sin traducir.

import { EN } from './i18n/en.js';

export const LANG_KEY = 'fip.lang.v1';
export const LANGS = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
];
export const DEFAULT_LANG = 'en';

function pickLang() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '').get('lang');
    if (q === 'en' || q === 'es') return q;
  } catch (_) { /* sin location (Node) */ }
  try {
    const v = globalThis.localStorage?.getItem(LANG_KEY);
    if (v === 'en' || v === 'es') return v;
  } catch (_) { /* sin storage */ }
  return DEFAULT_LANG;
}

export let LANG = pickLang();
/** Locale para números y fechas (1,234 en inglés; 1.234 en español). */
export const locale = () => (LANG === 'es' ? 'es-AR' : 'en-US');
/** Formato de números de la interfaz. */
export const fmtNum = (n) => Math.floor(n || 0).toLocaleString(locale());

/** Cambia el idioma y recarga: todo el juego vuelve a dibujarse en el idioma nuevo. */
export function setLang(id) {
  if (id !== 'en' && id !== 'es') return;
  try { localStorage.setItem(LANG_KEY, id); } catch (_) { /* sin storage */ }
  if (id === LANG) return;
  try {
    const u = new URL(location.href);
    u.searchParams.delete('lang');
    location.replace(u.toString());
  } catch (_) { location.reload(); }
}

/** Solo para pruebas: fija el idioma sin guardar ni recargar. */
export function _setLangForTests(id) { LANG = id; cache.clear(); }

// ------------------------------------------------------------------ motor de traducción
const LOWER = new Map(); // 'siguiente' → entrada (para MAYÚSCULAS y minúsculas)
const PATTERNS = []; // [{ re, out }] de las claves con {n}
for (const [k, v] of Object.entries(EN)) {
  if (/\{\d+#?\}/.test(k)) {
    const order = [];
    const src = k.split(/(\{\d+#?\})/).map((p) => {
      const m = /^\{(\d+)(#?)\}$/.exec(p);
      if (m) { order.push(+m[1]); return m[2] ? '([\\d.,]+)' : '(.+?)'; }
      return p.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/[{}]/g, '\\$&');
    }).join('');
    PATTERNS.push({ re: new RegExp(`^${src}$`, 'i'), order, out: v, lit: k.replace(/\{\d+#?\}/g, '').length });
  } else if (!LOWER.has(k.toLowerCase())) LOWER.set(k.toLowerCase(), v);
}
// las claves más largas primero: 'Falange del {0}' antes que '{0} del {1}'
PATTERNS.sort((a, b) => b.lit - a.lit);

const cache = new Map();
const LETTERS = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/;
const isUpper = (s) => /[A-ZÁÉÍÓÚÑ]/.test(s) && s === s.toUpperCase() && s !== s.toLowerCase();
/** Textos en español que no encontraron traducción (para las pruebas y ?dev). */
export const MISSING = new Set();

function lookup(core, depth) {
  if (Object.prototype.hasOwnProperty.call(EN, core)) return EN[core];
  const low = LOWER.get(core.toLowerCase());
  if (low !== undefined) return isUpper(core) ? low.toUpperCase() : low;
  if (depth > 3) return null;
  for (const p of PATTERNS) {
    const m = p.re.exec(core);
    if (!m) continue;
    let out = p.out;
    p.order.forEach((n, i) => { out = out.split(`{${n}}`).join(translateCore(m[i + 1], depth + 1)); });
    return isUpper(core) && !isUpper(out) ? out.toUpperCase() : out;
  }
  // rótulos compuestos: 'A · Base y estructura', 'Nombre · 3/40'
  if (core.includes(' · ')) {
    const parts = core.split(' · ');
    const tr = parts.map((p) => translateCore(p, depth + 1));
    if (tr.some((x, i) => x !== parts[i])) return tr.join(' · ');
  }
  // rótulo de conjunto pegado al nombre: 'A Mesa pequeña', 'E1 Escape izquierdo'
  const g = /^([A-Z]\d?) (.+)$/.exec(core);
  if (g) { const a = translateCore(g[2], depth + 1); if (a !== g[2]) return `${g[1]} ${a}`; }
  // cantidad al final: 'TRAVESAÑO ×2'
  const q = /^(.+?)(\s*×\d+)$/.exec(core);
  if (q) { const a = translateCore(q[1], depth + 1); if (a !== q[1]) return a + q[2]; }
  return null;
}

function translateCore(core, depth = 0) {
  if (!LETTERS.test(core)) return core;
  const hit = lookup(core, depth);
  if (hit === null) {
    if (depth === 0 && /[áéíóúñ¿¡]/i.test(core)) MISSING.add(core);
    return core;
  }
  return hit;
}

/** Traduce un texto en español al idioma del juego. */
export function t(s) {
  if (LANG === 'es' || s == null) return s;
  s = String(s);
  if (!LETTERS.test(s)) return s;
  let r = cache.get(s);
  if (r !== undefined) return r;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  r = m[1] + translateCore(m[2]) + m[3];
  if (cache.size > 4000) cache.clear();
  cache.set(s, r);
  return r;
}

// ------------------------------------------------------------------ DOM
const ATTRS = ['title', 'aria-label', 'alt', 'placeholder'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE']);
const written = new WeakMap(); // nodo de texto → lo último que escribimos (no re-traducir)

function skip(el) {
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName) || e.getAttribute('translate') === 'no' || e.isContentEditable) return true;
  }
  return false;
}

function doText(n) {
  const v = n.nodeValue;
  if (!v || written.get(n) === v || !LETTERS.test(v)) return;
  const el = n.parentElement;
  if (skip(el)) return;
  // data-t="clave": el texto depende del contexto ('Fondo' de pantalla no es el 'Fondo' de una caja)
  const r = el?.dataset?.t && Object.prototype.hasOwnProperty.call(EN, el.dataset.t) ? EN[el.dataset.t] : t(v);
  written.set(n, r);
  if (r !== v) n.nodeValue = r;
}

function doAttrs(el) {
  if (el.nodeType !== 1) return;
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v || !LETTERS.test(v)) continue;
    const key = `__i18n_${a}`;
    if (el[key] === v) continue;
    if (skip(el)) return;
    const r = t(v);
    el[key] = r;
    if (r !== v) el.setAttribute(a, r);
  }
}

function doTree(root) {
  if (root.nodeType === 3) { doText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) doAttrs(root);
  const w = document.createTreeWalker(root, 5 /* ELEMENT | TEXT */);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) doText(n);
    else doAttrs(n);
  }
}

let observer = null;
/** Traduce lo que ya está en pantalla y todo lo que se escriba después. */
export function startDom(doc = document) {
  doc.documentElement.lang = LANG;
  if (LANG === 'es' || observer) return;
  doc.title = t(doc.title);
  const meta = doc.querySelector('meta[name="description"]');
  if (meta) meta.content = t(meta.content);
  doTree(doc.body);
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
      else for (const n of m.addedNodes) doTree(n);
    }
  });
  observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

// para las verificaciones del navegador (tools/i18n-check.mjs)
globalThis.__i18n = { t, MISSING, get lang() { return LANG; } };
if (typeof document !== 'undefined' && document.body) startDom(document);
