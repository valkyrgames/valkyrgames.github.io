// Punto de entrada: arma el escenario y corre el bucle.
// Idioma primero: traduce la pantalla antes de que el resto de los módulos la dibuje (js/i18n.js).
import { locale } from './i18n.js';
import { startHudCombo } from './hud-combo.js';
import { Stage } from './stage.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Music } from './music.js';
import { Game } from './game.js';
import { CONFIG } from './config.js';
import { alignment } from './connectors.js';
import { FLAGS } from './flags.js';
import { Diag } from './diag.js';

const q = new URLSearchParams(location.search);
const params = {
  bot: q.get('bot'),
  seed: q.has('seed') ? parseInt(q.get('seed'), 10) : undefined,
};

const canvas = document.getElementById('c');
const stage = new Stage(canvas);
const ui = new UI();
const input = new Input(canvas);
const audio = new Audio();
if (q.has('cam')) {
  const v = q.get('cam').split(',').map(Number);
  stage.baseCamPos.set(v[0], v[1], v[2]);
  if (v.length >= 6) stage.lookAt.set(v[3], v[4], v[5]);
}
if (q.has('axis')) stage.setAxis(new (stage.axis.constructor)(...q.get('axis').split(',').map(Number)));
if (q.has('fov')) { CONFIG.camera.fov = parseFloat(q.get('fov')); }
const game = new Game({ stage, ui, input, audio, params });
// música de fondo: módulo aparte; el juego solo le avisa (ver js/music.js)
const music = new Music(audio);
game.music = music;
// la música crece con la racha del Infinito (y del todo en la sobremarcha); sin racha, como siempre
music.intensity = () => (game.drive?.level ?? 0) / 5; // la música crece con la racha (el cielo cambia solo)
ui.bindMusic(music);
// diagnóstico de rendimiento: siempre disponible para las pruebas, en pantalla solo con ?diag=1
const diag = new Diag(game, stage);
if (FLAGS.diag) diag.show();
// resolución adaptativa (ver Stage.adapt); apagada en las verificaciones automáticas
const adaptive = !navigator.webdriver && !q.has('fixedres');
// los datos de idioma del puntaje se cargan ahora y no en el primer encastre (tirón de ~10 ms)
(0).toLocaleString(locale());
startHudCombo(); // Infinito: el combo a la derecha del puntaje
// shaders compilados antes de jugar: el primer PERFECT no frena
requestAnimationFrame(() => stage.prewarm());

let last = performance.now();
let paused = false;
let manual = false; // verificación: el test avanza la simulación a mano
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (!paused && !manual) {
    const t0 = performance.now();
    game.update(dt);
    music.update(dt);
    const t1 = performance.now();
    stage.render();
    diag.frame(dt, t1 - t0, performance.now() - t1);
    if (adaptive) stage.adapt(dt);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

document.addEventListener('visibilitychange', () => {
  paused = document.hidden;
  if (paused) audio.suspend();
  else {
    last = performance.now();
    if (game.state === 'playing') audio.unlock();
  }
});

// Gancho de verificación automática (tests con navegador headless).
window.__snap = {
  game,
  diag,
  flags: FLAGS,
  state: () => game.debugState(),
  start: () => game.start(),
  retry: () => game.retry(),
  setBot: (b) => { game.bot = b; },
  lab: () => game.startLab(),
  level: (n = 1) => game.startLevel(game.levels[n - 1]),
  alignment,
  /** Detiene el bucle y avanza la simulación a mano (fotogramas exactos para capturas). */
  manual: (on = true) => { manual = on; last = performance.now(); },
  step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) game.update(dt); stage.render(); return game.debugState(); },
  /** Avanza hasta que cond(estado) se cumpla (máx. n pasos). */
  stepUntil: (src, dt = 1 / 120, n = 2000) => { const f = new Function('s', 'g', 'return ' + src); for (let i = 0; i < n; i++) { game.update(dt); if (f(game.debugState(), game)) break; } stage.render(); return game.debugState(); },
};
if (q.has('ts')) game.timeScale = parseFloat(q.get('ts'));
if (q.has('lab')) game.startLab();
if (q.has('audiolab')) game.startAudioLab();
if (q.has('level')) game.startLevel(game.levels[(parseInt(q.get('level'), 10) || 1) - 1] || game.levels[0]);
document.body.classList.add('ready');
