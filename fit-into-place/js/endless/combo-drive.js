// RACHA — el combo empuja la partida del Infinito.
//
// Cada pocos encastres JUSTOS seguidos se sube un escalón. Cada escalón:
//   · las piezas llegan un poco antes y la máquina pasa más rápido de un zócalo al siguiente;
//   · el cielo de atrás pasa por un ciclo de luz (amanecer → cielo claro → hora dorada →
//     crepúsculo → noche con aurora), con colinas suaves que se deslizan, luces desenfocadas que
//     suben y rayos de sol; con la racha alta todo fluye más rápido. Al subir: un brillo y una
//     corona de chispas;
//   · la cámara se arrima un poco y se mueve más.
// Cuando el combo se corta, el nivel BAJA SUAVE (no hay frenazo).
//
// El cielo no depende del combo: va cambiando solo, siempre, cada tanto (SKY): pasa por los cinco
// tonos y vuelve, con fundidos lentos. Con racha el ciclo corre un poco más rápido.
//
// El fondo es un canvas 2D detrás del WebGL (dentro de #bg): no toca la escena 3D ni suma draw
// calls. Es todo luz suave y desenfocada, así el centro (la máquina) siempre se lee primero.

const TAU = Math.PI * 2;
import { RACHA_TIERS, rachaTier } from '../rules.js';

// combo mínimo de cada escalón (0 = sin racha)
export const DRIVE_TIERS = RACHA_TIERS;
export const TIER_NAMES = ['', 'Amanecer', 'Cielo claro', 'Hora dorada', 'Crepúsculo', 'Aurora'];
export const DRIVE = {
  upTau: 1.4, // s para subir al escalón nuevo (el cielo cambia despacio, en ~3 s)
  downTau: 2.6, // s para bajar cuando se corta (suave)
  approachPerTier: 0.02, // las piezas llegan 2 % antes por escalón (apenas: que se sienta, no que apure)
  approachFloor: 0.9, // s: la racha nunca acorta el vuelo por debajo de esto
  pacePerTier: 0.04, // la máquina va al zócalo siguiente 4 % más rápido por escalón
};
export const tierOf = rachaTier;
// ciclo del cielo: cada tono queda `hold` s y pasa al siguiente en `fade` s (ida y vuelta)
export const SKY = { seq: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1], hold: 14, fade: 4, start: 8, perTier: 0.06 };
const easeSoft = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
/** Tono del cielo (0..5, con decimales) a los T segundos del ciclo. */
export function skyAt(T) {
  const n = SKY.seq.length, per = SKY.hold + SKY.fade;
  const i = Math.floor(T / per) % n, f = T - Math.floor(T / per) * per;
  const a = SKY.seq[i], b = SKY.seq[(i + 1) % n];
  return f < SKY.hold ? a : a + (b - a) * easeSoft((f - SKY.hold) / SKY.fade);
}

// Ciclo de luz. sky: arriba / medio / abajo · glow: dos luces grandes · hill: colinas lejos → cerca
// · orb: color de las luces desenfocadas · a: cuánto tapa el cielo del entorno · sun: rayos · night
const P = [
  { sky: ['#f4f0ff', '#f7f2ff', '#fff6f0'], glow: ['#ffffff', '#ffffff'], hill: ['#e9e2ff', '#ddd2ff', '#cfc0ff'], orb: '#ffffff', a: 0, sun: 0, night: 0 },
  // amanecer: rosa y durazno
  { sky: ['#ffc9de', '#ffe0d2', '#fff1e2'], glow: ['#ffb3c7', '#ffd9a8'], hill: ['#f6c6dc', '#eeaecb', '#e494b9'], orb: '#fff0e0', a: 0.62, sun: 0.7, night: 0 },
  // cielo claro: celeste y menta
  { sky: ['#7fcfff', '#bfeaff', '#e6fff4'], glow: ['#9ef0e0', '#c4dcff'], hill: ['#a9e4e6', '#7fd3cf', '#55bfb5'], orb: '#f2fffb', a: 0.7, sun: 1, night: 0 },
  // hora dorada
  { sky: ['#ff9f7a', '#ffc98a', '#ffe7b8'], glow: ['#ffcf70', '#ff9fa0'], hill: ['#f7b38e', '#ec9278', '#d97466'], orb: '#fff1c4', a: 0.78, sun: 1, night: 0 },
  // crepúsculo: violeta y magenta
  { sky: ['#2c2370', '#7a3f9e', '#f08aa0'], glow: ['#ff7fb6', '#8f6bff'], hill: ['#6a3d8f', '#4c2c78', '#331f5e'], orb: '#ffc4e4', a: 0.94, sun: 0.25, night: 0.55 },
  // noche con aurora
  { sky: ['#050a26', '#0b1d4a', '#123e5c'], glow: ['#3cf0c0', '#7a5cff'], hill: ['#14305a', '#0e2448', '#081936'], orb: '#a9fff0', a: 0.97, sun: 0, night: 1 },
];

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const PH = P.map((p) => ({ sky: p.sky.map(hex), glow: p.glow.map(hex), hill: p.hill.map(hex), orb: hex(p.orb), a: p.a, sun: p.sun, night: p.night }));

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Paleta del nivel suavizado L (0..5, con decimales). */
function paletteAt(L) {
  const i = Math.min(PH.length - 2, Math.floor(L));
  const f = L - i, a = PH[i], b = PH[i + 1];
  const m = (x, y) => x.map((c, j) => mixc(c, y[j], f));
  return { sky: m(a.sky, b.sky), glow: m(a.glow, b.glow), hill: m(a.hill, b.hill), orb: mixc(a.orb, b.orb, f), a: a.a + (b.a - a.a) * f, sun: a.sun + (b.sun - a.sun) * f, night: a.night + (b.night - a.night) * f };
}

export class ComboDrive {
  constructor(game) {
    this.game = game;
    this.level = 0; // escalón suavizado (0..5, con decimales)
    this.target = 0;
    this.tier = 0;
    this.flash = 0;
    this.burst = null;
    this.t = 0;
    this.flow = 0; // cuánto avanzó el paisaje (crece más rápido con la racha)
    this.active = false;
    this.alpha = 0; // visibilidad del canvas (se apaga al salir del Infinito)
    this._build();
  }

  // ------------------------------------------------------------ partida
  reset() {
    this.combo = 0;
    this.level = 0; this.target = 0; this.tier = 0; this.flash = 0; this.burst = null;
    this.bestTier = 0; this.confetti = null; this.glow = 0;
    // arranca en el cielo claro de siempre y el primer cambio llega a los pocos segundos
    this.skyT = SKY.hold - SKY.start; this.vis = 0;
  }

  /** Tras cada encastre (o error): combo actual. */
  setCombo(combo) {
    const t = tierOf(combo);
    if (t > this.tier) this._tierUp(t);
    this.tier = t;
    this.target = t;
    this.combo = combo;
    if (combo > 0) { this.kick = 1; this.glow = 1; } // cada encastre empuja el paisaje y lo ilumina
    this.bestTier = Math.max(this.bestTier || 0, t);
  }

  /** Arranca la sobremarcha: destello grande y corona de chispas. */
  overdriveStart() {
    this.flash = 0.6;
    const r = rng((this.t * 733) | 0);
    this.burst = { t: 0, tier: 5, sparks: Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU + r() * 0.15, v: 0.45 + r() * 0.35, s: 0.6 + r() * 0.7 })) };
  }

  /** Clavada exacta: destello corto y una corona chica de chispas desde el centro. */
  exact() {
    this.glow = 1.2;
    this.flash = Math.max(this.flash, 0.15);
    if (!this.burst) {
      const r = rng((this.t * 997) | 0);
      this.burst = { t: 0.35, tier: this.tier, sparks: Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU + r() * 0.3, v: 0.25 + r() * 0.25, s: 0.4 + r() * 0.5 })) };
    }
  }

  /** Récord superado en plena partida: lluvia de papelitos detrás de la máquina. */
  celebrate() {
    const r = rng((this.t * 1000) | 0);
    const cols = ['#FFD45A', '#FFFFFF', '#FF8FB5', '#7FE0FF', '#B89BFF', '#FFB35A'];
    this.confetti = Array.from({ length: 45 }, () => ({
      x: r(), y: -0.05 - r() * 0.5, vx: (r() - 0.5) * 0.08, vy: 0.22 + r() * 0.22, w: 0.6 + r() * 0.8,
      a: r() * TAU, va: (r() - 0.5) * 9, flip: r() * TAU, vf: 4 + r() * 6, c: cols[(r() * cols.length) | 0],
    }));
    this.confettiT = 0;
    this.flash = Math.max(this.flash, 0.4);
  }

  _tierUp(t) {
    this.flash = 0.55;
    const r = rng(t * 977 + (this.t * 1000 | 0));
    this.burst = { t: 0, tier: t, sparks: Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * TAU + r() * 0.2, v: 0.4 + r() * 0.3, s: 0.5 + r() * 0.7 })) };
    const g = this.game;
    try { (g.audio?.tierUp ? g.audio.tierUp(t) : g.audio?.milestone?.()); } catch (_) { /* sin audio */ }
    try { navigator.vibrate?.([10, 40, 14]); } catch (_) { /* sin vibración */ }
  }

  /** Multiplica el tiempo de vuelo de la pieza que aparece. */
  approach(base) {
    if (!this.active) return base;
    const a = base / (1 + DRIVE.approachPerTier * this.level);
    return Math.max(a, Math.min(base, DRIVE.approachFloor));
  }

  /** >= 1: cuánto más rápido se mueve la máquina entre zócalos. */
  get pace() { return this.active ? 1 + DRIVE.pacePerTier * this.level : 1; }

  // ------------------------------------------------------------ cada fotograma
  update(dt, active) {
    this.active = active;
    const target = active ? this.target : 0;
    const tau = target > this.level ? DRIVE.upTau : DRIVE.downTau;
    this.level += (target - this.level) * (1 - Math.exp(-dt / tau));
    if (Math.abs(target - this.level) < 1e-3) this.level = target;
    this.alpha += ((active ? 1 : 0) - this.alpha) * Math.min(1, dt * 3);
    this.flash *= Math.exp(-dt * 1.6);
    this.kick = (this.kick || 0) * Math.exp(-dt * 2.2);
    this.glow = (this.glow || 0) * Math.exp(-dt * 3.5);
    if (this.confetti) { this.confettiT += dt; if (this.confettiT > 4) this.confetti = null; }
    const env = this.game.stage.env;
    const mot = env ? env.motion : 1;
    this.t += dt;
    // el cielo cambia solo, cada tanto (con racha, un poco más rápido); fuera del Infinito, quieto
    if (active) this.skyT = (this.skyT ?? 0) + dt * (1 + SKY.perTier * this.level);
    this.vis = active ? skyAt(this.skyT ?? 0) : this.vis ?? 0;
    this.odk = 0;
    this.flow += dt * mot * (0.45 + this.vis * 0.1 + this.level * 0.05 + this.kick * 0.25 + this.flash * 0.4); // fluye calmo, aun con racha
    if (this.burst) { this.burst.t += dt; if (this.burst.t > 1.6) this.burst = null; }

    const pal = paletteAt(this.vis);
    this.pal = pal;
    // cámara y niebla
    this.game.stage.comboCam = this.level / (DRIVE_TIERS.length - 1);
    this._fog(pal);
    // el cielo de la racha manda: la escenografía clara del entorno y el brillo central se retiran
    const dim = clamp01(pal.a * 1.1) * this.alpha;
    if (env) env.backdrop = dim;
    const bg = typeof document !== 'undefined' && document.getElementById('bg');
    const dv = dim.toFixed(2);
    if (bg && this._dim !== dv) { this._dim = dv; bg.style.setProperty('--combo-dim', dv); }
    this._draw(pal, mot, dt);
  }

  _fog(pal) {
    const st = this.game.stage;
    if (!st.envFog) return;
    const w = clamp01(pal.a * 0.85) * this.alpha;
    if (w < 0.01 && !this._fogged) return;
    this._fogged = w >= 0.01;
    const c = mixc(pal.sky[1], pal.sky[2], 0.4);
    const col = this._col || (this._col = st.envFog.clone());
    col.setStyle(`rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`);
    st.targetFog.copy(st.envFog).lerp(col, w);
  }

  // ------------------------------------------------------------ paisaje
  _build() {
    const r = rng(9137);
    // luces desenfocadas: suben despacio con un vaivén; tres profundidades
    this.orbs = Array.from({ length: 34 }, () => {
      const z = r();
      return { x: r(), y: r(), z, s: 0.012 + z * 0.05, v: 0.02 + z * 0.05, sw: 0.01 + r() * 0.03, ph: r() * TAU, f: 0.2 + r() * 0.5, tw: r() * TAU };
    });
    // colinas: suma de senos con fases propias por capa (lejos, medio, cerca)
    this.hills = [0, 1, 2].map((i) => ({
      base: [0.2, 0.135, 0.075][i], amp: [0.05, 0.04, 0.03][i], speed: [0.018, 0.04, 0.075][i],
      w: [[1.3, 2.9], [1.7, 3.7], [2.2, 4.9]][i], ph: [r() * TAU, r() * TAU],
    }));
    this.stars = Array.from({ length: 120 }, () => ({ x: r(), y: Math.pow(r(), 1.4) * 0.62, s: 0.5 + r() * 1.2, ph: r() * TAU, f: 0.6 + r() * 1.8 }));
    this.streaks = Array.from({ length: 14 }, () => ({ x: r() < 0.5 ? r() * 0.22 : 0.78 + r() * 0.22, y: r(), v: 0.6 + r() * 0.8, l: 0.05 + r() * 0.08 }));
    this.comets = [];
    this._cometT = 3;
  }

  _canvas() {
    if (this.cv !== undefined) return this.cv;
    const bg = typeof document !== 'undefined' && document.getElementById('bg');
    if (!bg) { this.cv = null; return null; }
    const cv = document.createElement('canvas');
    cv.id = 'combo-sky';
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0';
    bg.appendChild(cv);
    this.cv = cv;
    this.ctx = cv.getContext('2d');
    // luz desenfocada base (blanca): se tiñe con el color de la paleta al dibujar
    const o = document.createElement('canvas');
    o.width = o.height = 128;
    const g = o.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.62, 'rgba(255,255,255,0.4)');
    gr.addColorStop(0.8, 'rgba(255,255,255,0.5)'); // borde apenas marcado, como un bokeh de lente
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    this.orbSprite = o;
    return cv;
  }

  _draw(pal, mot, dt) {
    const cv = this._canvas();
    if (!cv) return;
    if (!cv.isConnected) document.getElementById('bg')?.appendChild(cv);
    const vis = this.alpha * Math.min(1, (this.vis || 0) * 1.5 + this.flash);
    if (vis < 0.004 && !this.burst && !this.confetti) {
      if (cv.style.opacity !== '0') { cv.style.opacity = '0'; this.ctx.clearRect(0, 0, cv.width, cv.height); }
      return;
    }
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    cv.style.opacity = this.alpha.toFixed(3);
    const g = this.ctx;
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, W, H);
    const L = this.vis ?? this.level, A = pal.a, U = Math.min(W, H), t = this.t, fl = this.flow, odk = this.odk || 0;
    const on = clamp01(L * 1.2); // todo entra con el primer escalón

    // 1. cielo: degradé de tres tonos
    let gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, rgba(pal.sky[0], A));
    gr.addColorStop(0.55, rgba(pal.sky[1], A));
    gr.addColorStop(1, rgba(pal.sky[2], A));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);

    // 2. dos luces enormes que derivan despacio (profundidad, como una nebulosa diurna)
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 2; i++) {
      const cx = W * (i ? 0.85 : 0.12) + Math.sin(t * 0.07 + i * 2) * W * 0.12;
      const cy = H * (i ? 0.62 : 0.2) + Math.cos(t * 0.05 + i) * H * 0.06;
      const R = Math.max(W, H) * (0.55 + 0.05 * Math.sin(t * 0.3 + i));
      gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      gr.addColorStop(0, rgba(pal.glow[i], 0.3 * on * (1 + this.flash * 0.6 + this.glow * 0.35)));
      gr.addColorStop(1, rgba(pal.glow[i], 0));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }

    // 3. rayos de sol desde arriba, muy tenues, que se mecen
    const sun = pal.sun * on;
    if (sun > 0.01) {
      const sx = W * 0.72, sy = -H * 0.08;
      for (let i = 0; i < 6; i++) {
        const ang = Math.PI / 2 + 0.5 + (i - 2.5) * 0.17 + Math.sin(t * 0.15 + i * 1.7) * 0.04;
        const len = H * 1.3, wid = 0.045 + (i % 3) * 0.02;
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(ang - wid) * len, sy + Math.sin(ang - wid) * len);
        g.lineTo(sx + Math.cos(ang + wid) * len, sy + Math.sin(ang + wid) * len);
        g.closePath();
        gr = g.createLinearGradient(sx, sy, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        const a = (0.07 + 0.03 * Math.sin(t * 0.4 + i)) * sun;
        gr.addColorStop(0, `rgba(255,250,235,${a.toFixed(3)})`);
        gr.addColorStop(0.7, 'rgba(255,250,235,0)');
        g.fillStyle = gr; g.fill();
      }
    }

    // 4. noche: estrellas, aurora y alguna estrella fugaz
    const night = pal.night * on;
    if (night > 0.01) {
      g.globalCompositeOperation = 'source-over';
      for (const s of this.stars) {
        const tw = 0.5 + 0.5 * Math.sin(t * s.f + s.ph);
        const x = (((s.x - fl * 0.002) % 1) + 1) % 1;
        g.fillStyle = `rgba(255,255,255,${(night * (0.25 + tw * 0.7) * (1 - s.y)).toFixed(3)})`;
        const r = s.s * dpr * 1.5 * (0.7 + tw * 0.3);
        g.fillRect(x * W - r / 2, s.y * H - r / 2, r, r);
      }
      g.globalCompositeOperation = 'lighter';
      const au = clamp01((pal.night - 0.5) * 2) * on;
      if (au > 0.01) {
        for (let j = 0; j < 3; j++) {
          const col = j === 1 ? pal.glow[1] : pal.glow[0];
          const y0 = H * (0.1 + j * 0.07), hh = H * (0.16 + j * 0.03);
          g.beginPath();
          const N = 28;
          const yAt = (k) => y0 + Math.sin(k * 4.2 + t * (0.35 + j * 0.12) + j * 2) * H * 0.04 + Math.sin(k * 9.5 - t * 0.5 + j) * H * 0.015;
          for (let k = 0; k <= N; k++) { const x = (k / N) * W; const y = yAt(k / N); if (!k) g.moveTo(x, y); else g.lineTo(x, y); }
          for (let k = N; k >= 0; k--) { const x = (k / N) * W; g.lineTo(x, yAt(k / N) + hh); }
          g.closePath();
          gr = g.createLinearGradient(0, y0 - H * 0.05, 0, y0 + hh);
          gr.addColorStop(0, rgba(col, 0));
          gr.addColorStop(0.3, rgba(col, 0.2 * au));
          gr.addColorStop(1, rgba(col, 0));
          g.fillStyle = gr; g.fill();
        }
      }
      this._cometT -= dt * (0.5 + L * 0.2) * (mot || 0);
      if (this._cometT <= 0 && mot) { this._cometT = 2.5 + Math.random() * 3; this.comets.push({ x: 0.3 + Math.random() * 0.7, y: 0.03 + Math.random() * 0.2, t: 0 }); }
      this.comets = this.comets.filter((c) => (c.t += dt) < 1.1);
      for (const c of this.comets) {
        const k = c.t / 1.1, e = Math.sin(k * Math.PI);
        const x0 = (c.x - k * 0.3) * W, y0 = (c.y + k * 0.14) * H;
        gr = g.createLinearGradient(x0, y0, x0 + 0.14 * W, y0 - 0.065 * W);
        gr.addColorStop(0, `rgba(255,255,255,${(0.9 * night * e).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.strokeStyle = gr; g.lineWidth = 1.6 * dpr; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + 0.14 * W, y0 - 0.065 * W); g.stroke();
      }
    }

    // 5. luces desenfocadas que suben (más rápido con la racha); suaves en el centro
    const orbA = on * (0.55 - 0.2 * pal.night);
    if (orbA > 0.01 && this.orbSprite) {
      const tint = this._tinted(pal.orb);
      for (const o of this.orbs) {
        const y = 1.1 - ((((o.y + fl * o.v) % 1.2) + 1.2) % 1.2);
        const x = o.x + Math.sin(t * o.f + o.ph) * o.sw;
        const dx = Math.abs(x - 0.5), dy = Math.abs(y - 0.45);
        const center = clamp01(Math.max(dx / 0.3, dy / 0.3)); // 0 en el centro de la pantalla
        const a = orbA * (0.25 + 0.5 * o.z) * (0.35 + 0.65 * center) * (0.75 + 0.25 * Math.sin(t * 1.3 + o.tw));
        if (a < 0.01) continue;
        const R = o.s * U * (1 + this.flash * 0.3);
        g.globalAlpha = a;
        g.drawImage(tint, x * W - R, y * H - R, R * 2, R * 2);
      }
      g.globalAlpha = 1;
    }

    // 6. estelas de velocidad a los costados (desde el escalón 3): la sensación de ir más rápido
    const sp = Math.max(clamp01(L - 3) * 0.35, odk * 0.4);
    if (sp > 0.01) {
      g.lineCap = 'round';
      g.lineWidth = 1.4 * dpr;
      for (const s of this.streaks) {
        const y = 1.15 - ((((s.y + fl * s.v * 0.35) % 1.3) + 1.3) % 1.3);
        const l = s.l * (0.6 + L * 0.15);
        gr = g.createLinearGradient(0, y * H, 0, (y + l) * H);
        gr.addColorStop(0, rgba(pal.orb, 0.45 * sp));
        gr.addColorStop(1, rgba(pal.orb, 0));
        g.strokeStyle = gr;
        g.beginPath(); g.moveTo(s.x * W, y * H); g.lineTo(s.x * W, (y + l) * H); g.stroke();
      }
    }

    // 7. colinas suaves que se deslizan (tres capas con perspectiva de aire)
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const hl = this.hills[i];
      const off = fl * hl.speed;
      const yAt = (u) => H * (1 - hl.base * (0.55 + 0.45 * on) - hl.amp * (Math.sin((u + off) * hl.w[0] * TAU / 2 + hl.ph[0]) * 0.6 + Math.sin((u + off) * hl.w[1] * TAU / 2 + hl.ph[1]) * 0.4));
      g.beginPath();
      g.moveTo(0, H);
      const N = 40;
      for (let k = 0; k <= N; k++) g.lineTo((k / N) * W, yAt(k / N));
      g.lineTo(W, H);
      g.closePath();
      const top = H * (1 - hl.base - hl.amp);
      gr = g.createLinearGradient(0, top, 0, H);
      const c = pal.hill[i];
      const haze = mixc(c, pal.sky[2], 0.35 - i * 0.12);
      gr.addColorStop(0, rgba(haze, A * (0.7 + i * 0.1)));
      gr.addColorStop(1, rgba(c, A * (0.85 + i * 0.05)));
      g.fillStyle = gr; g.fill();
      // borde iluminado
      g.strokeStyle = rgba(mixc(c, [255, 255, 255], 0.45), A * 0.35 * (1 - pal.night * 0.5));
      g.lineWidth = 1.2 * dpr;
      g.beginPath();
      for (let k = 0; k <= N; k++) { const x = (k / N) * W, y = yAt(k / N); if (!k) g.moveTo(x, y); else g.lineTo(x, y); }
      g.stroke();
    }

    // 8a. sobremarcha: bordes que respiran suave en neón
    if (odk > 0.01) {
      g.globalCompositeOperation = 'lighter';
      const beat = Math.pow(0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 0.6), 3); // respira lento
      const a = odk * (0.16 + 0.08 * beat);
      const edge = (x0, y0, x1, y1, c) => {
        gr = g.createLinearGradient(x0, y0, x1, y1);
        gr.addColorStop(0, rgba(c, a)); gr.addColorStop(1, rgba(c, 0));
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      };
      edge(0, 0, W * 0.34, 0, [60, 240, 255]);
      edge(W, 0, W * 0.66, 0, [255, 80, 200]);
      edge(0, H, 0, H * 0.7, [150, 90, 255]);
      edge(0, 0, 0, H * 0.22, [255, 80, 200]);
    }

    // 8. subir de escalón: brillo y corona de chispas desde el centro
    g.globalCompositeOperation = 'lighter';
    if (this.flash > 0.01) {
      const cx = W / 2, cy = H * 0.45;
      gr = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.7);
      gr.addColorStop(0, rgba(mixc(pal.glow[0], [255, 255, 255], 0.5), 0.3 * this.flash));
      gr.addColorStop(1, rgba(pal.glow[0], 0));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    if (this.burst) {
      const b = this.burst, k = b.t / 1.6, e = 1 - Math.pow(1 - k, 3);
      const tint = this.orbSprite; // blanco puro: brilla sobre cualquier cielo
      for (const s of b.sparks) {
        const d = e * s.v * Math.hypot(W, H) * 0.42;
        const x = W / 2 + Math.cos(s.a) * d, y = H * 0.45 + Math.sin(s.a) * d;
        const R = U * 0.018 * s.s * (1 - k * 0.6);
        g.globalAlpha = (1 - k) * 0.9;
        g.drawImage(tint, x - R, y - R, R * 2, R * 2);
      }
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';

    // 9. papelitos del récord: caen girando y se dan vuelta (se ven de canto y de frente)
    if (this.confetti) {
      const fade = clamp01((4 - this.confettiT) / 1);
      for (const p of this.confetti) {
        p.vy += 0.25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.flip += p.vf * dt;
        if (p.y > 1.1) continue;
        const s = U * 0.014 * p.w;
        g.save();
        g.translate(p.x * W + Math.sin(p.flip * 0.5) * U * 0.01, p.y * H);
        g.rotate(p.a);
        g.scale(1, Math.abs(Math.cos(p.flip)) * 0.85 + 0.15);
        g.globalAlpha = fade;
        g.fillStyle = p.c;
        g.fillRect(-s, -s * 0.55, s * 2, s * 1.1);
        g.restore();
      }
      g.globalAlpha = 1;
    }
  }

  /** Sprite de luz teñido (se recalcula solo cuando el color cambia de verdad). */
  _tinted(c) {
    const key = `${(c[0] / 8) | 0},${(c[1] / 8) | 0},${(c[2] / 8) | 0}`;
    if (this._tintKey === key) return this._tint;
    const o = this._tint || document.createElement('canvas');
    o.width = o.height = 128;
    const g = o.getContext('2d');
    g.clearRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(this.orbSprite, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
    g.fillRect(0, 0, 128, 128);
    this._tint = o; this._tintKey = key;
    return o;
  }
}
