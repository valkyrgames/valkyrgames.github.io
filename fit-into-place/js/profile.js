// PERFIL DEL JUGADOR: estadísticas de por vida, récords, desafíos del día y logros.
//
// Módulo de datos (sin DOM): se prueba en tests/profile.test.mjs. La pantalla vive en profile-ui.js.
//
// Guardado: una sola clave nueva, fip.profile.v1. No escribe ni cambia ninguna clave vieja
// (snap.best.v1/v2, snappart.levels.v1, snappart.ui.v1...): de esas solo LEE para armar el perfil,
// así que un guardado anterior sigue intacto y el perfil arranca con lo que ya se jugó
// (récord del Infinito, proyectos terminados y mejores marcas de cada proyecto).
//
// Sin recompensas: cumplir un desafío o un logro no da moneda ni desbloquea nada (todavía no hay tienda).
//
// Online (pendiente): toProfileSnapshot() arma el resumen que se subiría a un ranking
// (nombre, país, récord del Infinito, totales) cuando haya login y servidor.
import { locale } from './i18n.js';

export const PROFILE_KEY = 'fip.profile.v1';

/** Fotos de perfil (img/avatars/<id>.webp, 192×192). Agregar al final: el id es lo que se guarda. */
export const AVATARS = [
  'caballero', 'loro-pirata', 'cactus', 'chef', 'dragon-violeta', 'buzo', 'samurai', 'golem', 'muneco-nieve', 'alien',
  'enano', 'compu', 'tiburon', 'pato', 'oruga', 'panda', 'camaleon', 'yunque', 'iman', 'robot-cuerda',
  'buho-metal', 'dino', 'pulpo-robot', 'perro', 'foco', 'bateria', 'motor', 'dron', 'cangrejo', 'zorro',
  'astronauta', 'soldador', 'pinguino', 'oso', 'mapache', 'rana', 'abeja', 'buho-sabio', 'pulpo', 'dragon-rojo',
];

const DAY_MS = 86400000;

/** Día local como 'AAAA-MM-DD' (los desafíos cambian a la medianoche del jugador). */
export function dayKey(date = new Date()) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
  return `${y}-${m < 10 ? '0' : ''}${m}-${d < 10 ? '0' : ''}${d}`;
}
function prevDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(new Date(y, m - 1, d, 12).getTime() - DAY_MS));
}

export function emptyProfile(now = Date.now()) {
  return {
    v: 1,
    name: '',
    country: '', // código ISO de 2 letras (opcional; para el ranking por país)
    avatar: '', // id de img/avatars (AVATARS), 'google' = foto de la cuenta, '' = inicial del nombre
    created: now,
    totals: { pieces: 0, perfects: 0, goods: 0, misses: 0, snaps: 0, playTime: 0, projects: 0, flawless: 0 },
    endless: { runs: 0, bestScore: 0, bestPieces: 0, bestCombo: 0, totalScore: 0 },
    bestCombo: 0, // mejor combo del Infinito (los niveles no tienen combo)
    comboFix: 1, // ya sin combos de niveles (ver normalize)
    daily: { day: '', ids: [], prog: {}, done: [] },
    streak: { last: '', n: 0, best: 0 },
    dailyTotal: 0,
    ach: {}, // id de logro (con nivel) -> fecha en que se cumplió
    unseen: [], // cumplidos que el jugador todavía no vio en el perfil (punto en el botón)
  };
}

/** Une lo guardado con la forma actual (campos nuevos con su valor inicial; nunca tira). */
export function normalize(raw) {
  const base = emptyProfile();
  if (!raw || typeof raw !== 'object') return base;
  const out = { ...base, ...raw };
  for (const k of ['totals', 'endless', 'daily', 'streak']) out[k] = { ...base[k], ...(raw[k] && typeof raw[k] === 'object' ? raw[k] : {}) };
  out.ach = raw.ach && typeof raw.ach === 'object' ? { ...raw.ach } : {};
  out.unseen = Array.isArray(raw.unseen) ? raw.unseen.slice(0, 50) : [];
  if (!Array.isArray(out.daily.ids)) out.daily.ids = [];
  if (!Array.isArray(out.daily.done)) out.daily.done = [];
  if (!out.daily.prog || typeof out.daily.prog !== 'object') out.daily.prog = {};
  out.name = typeof out.name === 'string' ? out.name.slice(0, 16) : '';
  out.country = typeof out.country === 'string' ? out.country.slice(0, 2).toUpperCase() : '';
  out.ccPicked = raw.ccPicked ? 1 : 0; // el país lo eligió la persona (no se adivina más)
  out.ccFix = raw.ccFix ? 1 : 0;
  out.avatar = typeof out.avatar === 'string' && /^[a-z0-9-]{0,20}$/.test(out.avatar) ? out.avatar : '';
  // Los niveles ya no tienen combo: un perfil de antes traía en bestCombo combos de niveles
  // (×47 en una turbina, por ejemplo) y con eso el logro Imparable salía regalado. Una sola vez,
  // el mejor combo pasa a ser el de las partidas de Infinito y se sacan los niveles de Imparable
  // que no alcanza (un perfil nuevo ya nace con comboFix).
  if (!raw.comboFix) {
    out.bestCombo = out.endless.bestCombo || 0;
    const combo = ACHIEVEMENTS.find((a) => a.id === 'combo');
    combo.tiers.forEach((g, i) => { if (out.bestCombo < g) delete out.ach[`combo:${i + 1}`]; });
    out.unseen = out.unseen.filter((k) => !/^combo:/.test(k) || out.ach[k]);
  }
  out.comboFix = 1;
  return out;
}

// ------------------------------------------------------------ desafíos del día
// Tres por día, elegidos con el día como semilla (iguales para todos los jugadores ese día:
// sirve para un ranking diario más adelante). kind:
//   'sum'  suma lo que pasa en el día      'max'  mejor marca del día (en una sola partida o encastre)
export const DAILY_POOL = [
  { id: 'd-pieces', kind: 'sum', stat: 'pieces', goal: 40, text: (g) => `Encastrá ${g} piezas` },
  { id: 'd-perfects', kind: 'sum', stat: 'perfects', goal: 25, text: (g) => `Hacé ${g} encastres precisos` },
  // en los niveles cada pieza entra con un toque (sería lo mismo que "Encastrá N piezas"): este cuenta solo el Infinito
  { id: 'd-snaps', kind: 'sum', stat: 'snaps', goal: 12, text: (g) => `Clavá ${g} piezas de un toque en Infinito` },
  { id: 'd-combo', kind: 'max', stat: 'combo', goal: 8, text: (g) => `Llegá a un combo ×${g} en Infinito` },
  { id: 'd-runscore', kind: 'max', stat: 'runScore', goal: 2500, text: (g) => `Hacé ${g.toLocaleString(locale())} puntos en una partida de Infinito` },
  { id: 'd-runpieces', kind: 'max', stat: 'runPieces', goal: 20, text: (g) => `Encastrá ${g} piezas en una partida de Infinito` },
  { id: 'd-runs', kind: 'sum', stat: 'runs', goal: 3, text: (g) => `Jugá ${g} partidas de Infinito` },
  { id: 'd-project', kind: 'sum', stat: 'projects', goal: 1, text: () => 'Terminá un proyecto de los talleres' },
  { id: 'd-flawless', kind: 'sum', stat: 'flawless', goal: 1, text: () => 'Terminá un proyecto sin errar ninguna pieza' },
];

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Los 3 desafíos de un día (siempre distintos entre sí y nunca dos de proyecto el mismo día). */
export function dailyFor(day) {
  let s = hashStr('fip-daily-' + day) || 1;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const pool = DAILY_POOL.slice();
  const out = [];
  while (out.length < 3 && pool.length) {
    const c = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
    if (c.stat === 'flawless' && out.some((x) => x.stat === 'projects')) continue;
    if (c.stat === 'projects' && out.some((x) => x.stat === 'flawless')) continue;
    out.push(c);
  }
  return out.map((c) => c.id);
}

export const dailyDef = (id) => DAILY_POOL.find((d) => d.id === id) || null;

/** Pasa el perfil al día de hoy (desafíos nuevos; la racha se corta si se saltó un día entero). */
export function rollDaily(p, today = dayKey()) {
  if (p.daily.day === today) return false;
  p.daily = { day: today, ids: dailyFor(today), prog: {}, done: [] };
  if (p.streak.last && p.streak.last !== today && p.streak.last !== prevDayKey(today)) p.streak.n = 0;
  return true;
}

// ------------------------------------------------------------ logros
// Cada logro tiene niveles (bronce, plata, oro). value(p, ctx) da el valor actual;
// ctx trae datos que no viven en el perfil (progreso de los talleres, récord guardado).
export const ACHIEVEMENTS = [
  { id: 'pieces', name: 'Encastrador', icon: 'box', tiers: [100, 1000, 10000], text: (g) => `Encastrá ${fmtN(g)} piezas`, value: (p) => p.totals.pieces },
  { id: 'perfects', name: 'Perfeccionista', icon: 'star', tiers: [50, 500, 5000], text: (g) => `Hacé ${fmtN(g)} encastres precisos`, value: (p) => p.totals.perfects },
  { id: 'combo', name: 'Imparable', icon: 'spark', tiers: [10, 20, 30], text: (g) => `Llegá a un combo ×${g} en Infinito`, value: (p) => p.bestCombo },
  { id: 'snaps', name: 'Martillazo', icon: 'hand', tiers: [25, 250, 2500], text: (g) => `Clavá ${fmtN(g)} piezas de un toque`, value: (p) => p.totals.snaps },
  { id: 'endless', name: 'Sin límites', icon: 'inf', tiers: [2000, 7500, 20000], text: (g) => `Hacé ${fmtN(g)} puntos en una partida de Infinito`, value: (p, c) => Math.max(p.endless.bestScore, c.best || 0) },
  { id: 'tower', name: 'Torre infinita', icon: 'layers', tiers: [25, 60, 120], text: (g) => `Encastrá ${g} piezas en una partida de Infinito`, value: (p) => p.endless.bestPieces },
  { id: 'projects', name: 'Constructor', icon: 'cup', tiers: [1, 10, 30], text: (g) => (g === 1 ? 'Terminá tu primer proyecto' : `Terminá ${g} proyectos distintos`), value: (p, c) => c.projectsDone || 0 },
  { id: 'workshops', name: 'Maestro de taller', icon: 'gear', tiers: [1, 3, 6], text: (g) => (g === 1 ? 'Completá un taller entero' : `Completá ${g} talleres`), value: (p, c) => c.workshopsDone || 0 },
  { id: 'flawless', name: 'Pulso firme', icon: 'check', tiers: [1, 5, 20], text: (g) => (g === 1 ? 'Terminá un proyecto sin errar' : `Terminá ${g} proyectos sin errar`), value: (p) => p.totals.flawless },
  { id: 'streak', name: 'Constancia', icon: 'redo', tiers: [3, 7, 30], text: (g) => `Cumplí los desafíos ${g} días seguidos`, value: (p) => p.streak.best },
  { id: 'time', name: 'Horas de taller', icon: 'film', tiers: [3600, 5 * 3600, 20 * 3600], text: (g) => `Jugá ${g / 3600} ${g === 3600 ? 'hora' : 'horas'}`, value: (p) => p.totals.playTime },
];
export const TIER_NAMES = ['Bronce', 'Plata', 'Oro'];

function fmtN(n) { return (n || 0).toLocaleString(locale()); }

/** Estado de un logro: nivel alcanzado (0..3), próximo objetivo y avance hacia él. */
export function achState(a, p, ctx = {}) {
  const v = a.value(p, ctx) || 0;
  let tier = 0;
  while (tier < a.tiers.length && v >= a.tiers[tier]) tier++;
  const goal = a.tiers[Math.min(tier, a.tiers.length - 1)];
  const from = tier > 0 && tier < a.tiers.length ? a.tiers[tier - 1] : 0;
  const k = tier >= a.tiers.length ? 1 : Math.max(0, Math.min(1, (v - from) / Math.max(1, goal - from)));
  return { tier, max: a.tiers.length, value: v, goal, k, done: tier >= a.tiers.length };
}

/** Revisa logros y desafíos; devuelve lo recién cumplido [{ type, id, name, text }]. */
export function evaluate(p, ctx = {}, now = Date.now()) {
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    const st = achState(a, p, ctx);
    for (let t = 0; t < st.tier; t++) {
      const key = `${a.id}:${t + 1}`;
      if (p.ach[key]) continue;
      p.ach[key] = now;
      // al migrar un guardado viejo no se festejan de golpe los logros "heredados"
      if (!ctx.silent) { fresh.push({ type: 'ach', id: key, name: `${a.name} · ${TIER_NAMES[t]}`, text: a.text(a.tiers[t]) }); p.unseen.push(key); }
    }
  }
  for (const id of p.daily.ids) {
    const d = dailyDef(id);
    if (!d || p.daily.done.includes(id)) continue;
    if ((p.daily.prog[id] || 0) >= d.goal) {
      p.daily.done.push(id);
      p.dailyTotal += 1;
      fresh.push({ type: 'daily', id, name: 'Desafío del día', text: d.text(d.goal) });
      p.unseen.push('daily:' + id);
      if (p.daily.done.length === p.daily.ids.length && p.streak.last !== p.daily.day) {
        p.streak.n = p.streak.last === prevDayKey(p.daily.day) ? p.streak.n + 1 : 1;
        p.streak.last = p.daily.day;
        p.streak.best = Math.max(p.streak.best, p.streak.n);
      }
    }
  }
  if (p.unseen.length > 50) p.unseen.splice(0, p.unseen.length - 50);
  // la racha recién extendida puede cumplir un logro de Constancia en la misma pasada
  if (fresh.some((f) => f.type === 'daily') && p.streak.last === p.daily.day) {
    const more = evaluate(p, ctx, now);
    fresh.push(...more);
  }
  return fresh;
}

/** Suma un evento a los desafíos del día. */
function bumpDaily(p, stat, amount, kind = 'sum') {
  for (const id of p.daily.ids) {
    const d = dailyDef(id);
    if (!d || d.stat !== stat || d.kind !== kind) continue;
    p.daily.prog[id] = kind === 'max' ? Math.max(p.daily.prog[id] || 0, amount) : (p.daily.prog[id] || 0) + amount;
  }
}

// ------------------------------------------------------------ eventos de la partida (puros)
/**
 * Un encastre (perfect / good) o un MISS. combo: combo tras el encastre.
 * endless: la pieza es del Infinito (combo y "de un toque" solo cuentan ahí: en los niveles no hay
 * combo y toda pieza entra con un toque).
 */
export function recordSeat(p, { result, slammed = false, combo = 0, endless = true }) {
  if (result === 'miss') { p.totals.misses += 1; return; }
  p.totals.pieces += 1;
  bumpDaily(p, 'pieces', 1);
  if (result === 'perfect') { p.totals.perfects += 1; bumpDaily(p, 'perfects', 1); } else p.totals.goods += 1;
  if (slammed) { p.totals.snaps += 1; if (endless) bumpDaily(p, 'snaps', 1); }
  if (!endless) return;
  p.bestCombo = Math.max(p.bestCombo, combo);
  bumpDaily(p, 'combo', combo, 'max');
}

/** Fin de una partida de Infinito. */
export function recordRun(p, { score = 0, pieces = 0, bestCombo = 0 }, prevScore = null) {
  // prevScore: la misma partida ya se contó (revivió y volvió a perder): suma solo la diferencia
  const e = p.endless;
  const again = prevScore != null;
  if (!again) { e.runs += 1; bumpDaily(p, 'runs', 1); }
  e.totalScore += again ? Math.max(0, score - prevScore) : score;
  e.bestScore = Math.max(e.bestScore, score);
  e.bestPieces = Math.max(e.bestPieces, pieces);
  e.bestCombo = Math.max(e.bestCombo, bestCombo);
  bumpDaily(p, 'runScore', score, 'max');
  bumpDaily(p, 'runPieces', pieces, 'max');
}

/** Proyecto terminado (también cuenta las repeticiones). */
export function recordProject(p, { misses = 0 }) {
  p.totals.projects += 1;
  bumpDaily(p, 'projects', 1);
  if (!misses) { p.totals.flawless += 1; bumpDaily(p, 'flawless', 1); }
}

/** Segundos jugados (solo con una partida en curso, sin pausa). */
export function recordTime(p, sec) { p.totals.playTime += sec; }

/**
 * Primera vez con perfil: arranca con lo que ya había en el guardado (sin tocarlo).
 * levels: snappart.levels.v1 ya leído. best: récord del Infinito (clave del modo actual).
 */
export function migrateFrom(p, { levels = {}, best = 0, bestOther = 0 } = {}) {
  // piezas y encastres precisos se cuentan desde ahora (el guardado viejo no tiene totales, solo mejores marcas);
  // el bestCombo viejo de los niveles no se trae: los niveles ya no tienen combo
  let projects = 0;
  for (const r of Object.values(levels)) {
    if (!r || typeof r !== 'object') continue;
    if (r.completed) projects += r.plays || 1;
  }
  p.totals.projects = Math.max(p.totals.projects, projects);
  p.endless.bestScore = Math.max(p.endless.bestScore, best, bestOther);
  p.migrated = true;
}

/** Contexto que sale del guardado de los talleres (no se duplica en el perfil). */
export function campaignContext(levels, workshops) {
  const done = (id) => !!levels[id]?.completed;
  let projectsDone = 0, projectsTotal = 0, workshopsDone = 0;
  const per = [];
  for (const ws of workshops) {
    const n = ws.projects.filter((d) => done(d.id)).length;
    const total = Math.max(ws.slots || 0, ws.projects.length);
    projectsDone += n;
    projectsTotal += ws.projects.length;
    if (ws.projects.length && n >= total) workshopsDone += 1;
    per.push({ id: ws.id, name: ws.name, hue: ws.hue, icon: ws.icon, done: n, total, playable: ws.projects.length });
  }
  return { projectsDone, projectsTotal, workshopsDone, workshops: per };
}

/** Precisión: encastres precisos (PERFECT interno) sobre encastres intentados (incluye MISS). */
export function accuracy(p) {
  const t = p.totals.perfects + p.totals.goods + p.totals.misses;
  return t ? p.totals.perfects / t : 0;
}

/** Resumen para un ranking online (cuando exista): solo datos de juego, nada personal más que el nombre elegido. */
export function toProfileSnapshot(p, ctx = {}) {
  return {
    name: p.name || 'Jugador',
    avatar: AVATARS.includes(p.avatar) ? p.avatar : '',
    country: p.country || null,
    endlessBest: Math.max(p.endless.bestScore, ctx.best || 0),
    endlessBestPieces: p.endless.bestPieces,
    bestCombo: p.bestCombo,
    pieces: p.totals.pieces,
    perfects: p.totals.perfects,
    projectsDone: ctx.projectsDone || 0,
    achievements: Object.keys(p.ach).length,
  };
}

// ------------------------------------------------------------ guardado (navegador)
export function loadProfile() {
  try { return normalize(JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null')); } catch (_) { return normalize(null); }
}
export function saveProfile(p) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (_) { /* sin storage */ }
}

/** Une dos perfiles (este dispositivo + la nube): se queda con lo mejor de cada uno, nunca resta. */
/** Foto inicial de un perfil nuevo: una de las 40 al azar (fija: no cambia con el nombre ni al iniciar sesión). */
export function randomAvatar(rnd = Math.random) {
  return AVATARS[Math.floor(rnd() * AVATARS.length) % AVATARS.length];
}

export function mergeProfiles(a, b) {
  const A = normalize(a), B = normalize(b);
  const out = normalize(A);
  const max = (x, y) => Math.max(x || 0, y || 0);
  for (const k of Object.keys(out.totals)) out.totals[k] = max(A.totals[k], B.totals[k]);
  for (const k of Object.keys(out.endless)) out.endless[k] = max(A.endless[k], B.endless[k]);
  out.bestCombo = max(A.bestCombo, B.bestCombo);
  out.dailyTotal = max(A.dailyTotal, B.dailyTotal);
  out.streak = A.streak.last >= B.streak.last ? { ...A.streak } : { ...B.streak };
  out.streak.best = max(A.streak.best, B.streak.best);
  out.ach = { ...B.ach, ...A.ach };
  // nombre y foto: gana el que se cambió último (en cualquier dispositivo); sin fecha, el de este equipo
  // (una foto puesta al azar por el juego pierde contra cualquiera elegida a mano)
  const rank = (x, k) => (!x[k] ? -2 : x[k + 'Auto'] ? -1 : x[k + 'At'] || 0);
  const pick = (k) => (rank(B, k) > rank(A, k) ? B : A);
  const n = pick('name'), v = pick('avatar');
  out.name = n.name; out.nameAt = n.nameAt || 0;
  out.avatar = v.avatar; out.avatarAt = v.avatarAt || 0; out.avatarAuto = v.avatarAuto ? 1 : 0;
  out.country = A.country || B.country;
  out.created = Math.min(A.created || Date.now(), B.created || Date.now());
  if (B.daily.day > A.daily.day) out.daily = { ...B.daily };
  out.migrated = A.migrated || B.migrated;
  return out;
}
