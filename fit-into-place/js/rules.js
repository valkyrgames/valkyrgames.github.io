// Reglas de partida: puntuación, combo, vidas, impulso y modos. Módulo puro.

import { CONFIG } from './config.js';
import { ENDLESS_CURVE } from './difficulty.js';

export const MODES = {
  endless: {
    id: 'endless',
    curve: ENDLESS_CURVE,
    lives: CONFIG.lives.max,
    goal: null, // sin objetivo: se juega hasta perder
  },
  // Arquitectura lista para niveles: misma partida con curva y meta propias.
  // Ejemplo (no expuesto en la UI todavía):
  // level01: { id: 'level01', curve: {...ENDLESS_CURVE, unlocks:{quad:0,tri:5}}, lives: 3,
  //            goal: { pieces: 20, minPerfectRatio: 0.5 } },
};

export function createRunState(mode = MODES.endless) {
  return {
    mode,
    score: 0,
    pieces: 0,
    combo: 0,
    bestCombo: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    lives: mode.lives,
    momentum: 0, // 0..CONFIG.momentum.max
    perfectsSinceLife: 0,
    revived: false, // infinito: se puede revivir una sola vez por partida
  };
}

// Racha del Infinito: combo mínimo de cada escalón (lo usa también el fondo, combo-drive.js).
export const RACHA_TIERS = [0, 4, 8, 13, 19, 26];
export const rachaTier = (combo) => { let t = 0; for (let i = 1; i < RACHA_TIERS.length; i++) if (combo >= RACHA_TIERS[i]) t = i; return t; };
/**
 * Escudo de racha: con combo de 8 o más, un AL LÍMITE no corta el combo, lo baja un escalón
 * (al mínimo del escalón anterior). Un error lo corta siempre.
 */
export function comboAfterGood(combo) {
  const t = rachaTier(combo);
  return t >= 2 ? RACHA_TIERS[t - 1] : 0;
}

export function multiplier(combo) {
  return Math.max(1, Math.min(combo, CONFIG.scoring.maxMultiplier));
}

/**
 * Aplica el resultado de un encastre y devuelve lo que pasó (para el feedback).
 * result: 'perfect' | 'good' | 'miss'
 */
export function applyResult(run, result, { slammed = false, exact = false, mult = 1 } = {}) {
  const out = { result, points: 0, lifeGained: false, gameOver: false };
  const S = CONFIG.scoring;
  if (result === 'perfect') {
    run.combo += 1;
    run.perfects += 1;
    run.pieces += 1;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    let pts = S.perfectBase * multiplier(run.combo);
    if (slammed) pts = Math.round(pts * (1 + S.slamBonus));
    if (exact) { pts = Math.round(pts * (1 + S.exactBonus)); run.exacts = (run.exacts || 0) + 1; }
    out.exact = exact;
    if (mult !== 1) pts = Math.round(pts * mult); // sobremarcha del Infinito
    out.points = pts;
    run.momentum = Math.min(CONFIG.momentum.max, run.momentum + CONFIG.momentum.perPerfect);
    run.perfectsSinceLife += 1;
    if (run.perfectsSinceLife >= CONFIG.lives.regenEveryPerfects) {
      run.perfectsSinceLife = 0;
      if (run.lives < run.mode.lives) {
        run.lives += 1;
        out.lifeGained = true;
      }
    }
  } else if (result === 'good') {
    run.combo = run.mode.id === 'endless' ? comboAfterGood(run.combo) : 0;
    run.goods += 1;
    run.pieces += 1;
    out.points = S.goodPoints;
    run.momentum *= CONFIG.momentum.goodKeep;
    run.perfectsSinceLife = 0;
  } else {
    run.combo = 0;
    run.misses += 1;
    run.momentum = 0;
    run.perfectsSinceLife = 0;
    run.lives -= 1;
    out.gameOver = run.lives <= 0;
  }
  run.score += out.points;
  out.combo = run.combo;
  return out;
}

/** ¿Se puede revivir? Solo en el infinito, con 0 vidas y una vez por partida. */
export function canRevive(run) {
  return !!run && run.mode.id === 'endless' && run.lives <= 0 && !run.revived;
}

/** Revivir: vuelve con 1 vida. El combo ya se cortó con el error; puntos y piezas siguen. */
export function revive(run) {
  if (!canRevive(run)) return false;
  run.revived = true;
  run.lives = 1;
  return true;
}

export function isGoalReached(run) {
  const g = run.mode.goal;
  if (!g) return false;
  return run.pieces >= (g.pieces ?? Infinity);
}
