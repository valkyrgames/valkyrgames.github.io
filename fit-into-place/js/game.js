// Orquestador: máquina de estados de la partida y ciclo de una pieza.
//
//   aparece -> vuela (el jugador la gira; un toque la clava)
//   -> CAPTURA (a 0.3 de la boca del zócalo se decide el veredicto y se bloquea el giro)
//     PERFECT: el chaflán la termina de alinear, CLIC, entra deslizando y frena justo antes
//              de que las caras se toquen; CLACK, asienta a presión y la estructura la traga
//     GOOD:    se alinea a los tirones raspando, entra con menos energía
//     MISS:    la punta del enchufe pega contra la cara del zócalo, rebota y cae
//   -> la siguiente ya está en camino

import * as THREE from 'three';
import { CONFIG, COLOR_PAIRS, PALETTE } from './config.js';
import { PATTERNS, alignment, classify, clearanceFor, wrapDeg, CONNECTOR, socketOutline } from './connectors.js';
import { incomingCover } from './ghost.js';
import { paramsAt, pickPattern, pickOffset, mulberry32, unlockedBodies, introducedBody, ENDLESS_MIN_APPROACH, ENDLESS_MAX_MOMENTUM, ENDLESS_TURN_EXTRA } from './difficulty.js';
import { MODES, createRunState, applyResult, multiplier, canRevive, revive, rachaTier } from './rules.js';
import { adsMode, rewardedAvailable, showRewarded } from './ads.js';
import { levelBreak } from './platform/monetization.js';
import { createPieceMesh, buildSocketRimGeometry, PLUG_DEPTH } from './pieces.js';
import { Chain } from './chain.js';
import { Effects } from './effects.js';
import { haptic } from './audio.js';
import { Lab } from './lab.js';
import { AudioLab } from './audiolab.js';
import { Machine } from './machine.js';
import { Level, LEVEL_CURVE, loadProgress } from './level.js';
import { LEVELS } from './levels/index.js';
import { disposeTree } from './parts.js';
import { Tutorial, tutorialSeen, markTutorialSeen } from './tutorial.js';
import { MuseumUI } from './museum-ui.js';
import { CampaignUI } from './campaign-ui.js';
import { backAction } from './back.js';
import { ProfileUI } from './profile-ui.js';
import { MenuShow } from './menu-show.js';
import { WORKSHOPS, workshopOpen, projectSlots, locate } from './campaign.js';
import { SocketCam } from './socketcam.js';
import { planPages, groupsOf } from './plan.js';
import { planFor, planForPart, planForMesh } from './thumbs.js';

// modo nivel: sin vidas, game over ni estrellas; la pieza espera en el zócalo hasta que el jugador toca
const LEVEL_MODE = { id: 'level', curve: LEVEL_CURVE, lives: 99, goal: null };

const D2R = Math.PI / 180;
import { bestKey, FLAGS } from './flags.js';
import { Inf2 } from './endless/inf2.js';
import { ComboDrive, TIER_NAMES } from './endless/combo-drive.js';
import { Overdrive } from './endless/overdrive.js';
const BEST_KEY = bestKey(); // snap.best.v1 (clásico) o snap.best.v2 (?inf2=1)
// Sensación del encastre (anticipación, cámara lenta, impacto y rebote): la misma en niveles e
// infinito. Solo el banco de pruebas (lab) conserva sus parámetros propios.
const FEEL_LV = {
  // versión tranquila: todo suave, sin onda expansiva ni golpes bruscos
  windup: 0.12, // s que la pieza retrocede antes de entrar
  windupLift: 0.12, // cuánto retrocede (unidades del vuelo, a escala del zócalo)
  push: 0.2, // s del empujón hasta la boca al tocar
  hitstop: 0.035, // pausa de impacto al asentar (s)
  squash: 0.06, // aplastamiento de la pieza al asentar
  squashDur: 0.42,
  slowFrom: 0.55, // desde qué parte de la inserción entra la cámara lenta
  slowmo: 0.4, // velocidad mínima justo antes de que las caras se toquen
  fovPunch: 1.0, // grados de zoom de cámara al asentar (vuelve solo)
  glow: 0.3, // brillo de sellado de la pieza
  glowRise: 0.07, // s que tarda el brillo en encenderse (sube suave, no de golpe)
  glowDur: 0.6,
  // ENCASTRE EXQUISITO (lento y fluido, sin cartel de PERFECT)
  insertK: 2.5, // cuánto más lenta es la inserción que en el banco de pruebas (antes 1.7)
  settleTwist: 3, // grados que la pieza se pasa al alinearse y después desanda al entrar (se "acomoda")
  settleUntil: 0.45, // hasta qué parte de la inserción termina de acomodarse en la ranura
  seamLight: 0.75, // opacidad del aro de luz que se cierra sobre la unión al asentar (0 = sin aro)
  seamLightDur: 0.55,
  seamColor: 0x2fe0b4, // menta: se ve sobre fondos claros y oscuros
};
// NIVELES: alineada, la pieza se arrima apenas a la boca (sin imán de giro: gira libre)
const F_MAG = { approach: 0.1 };
const RIM_FORCED = 0xffc21a; // borde amarillo: entra, pero a la fuerza
const CONNECTOR_TIP_R = 0.78; // radio de la boca del zócalo estándar (connectors.js)
const TAP_KEY = 'snappart.lvtap.v1'; // cuántas piezas encastró tocando en los niveles (para la ayuda)

function loadBest() {
  try { return parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0; } catch (_) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch (_) { /* sin storage */ }
}

const HOLE_GEO = new Map();
/** Silueta llena de la boca de un zócalo (escala 1), para el agujero dibujado. */
function holeGeometry(pattern) {
  let g = HOLE_GEO.get(pattern);
  if (!g) {
    let P = socketOutline(PATTERNS[pattern].slots);
    let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; }
    if (a < 0) P = P.slice().reverse();
    g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))), 1);
    HOLE_GEO.set(pattern, g);
  }
  return g.clone();
}

export class Game {
  constructor({ stage, ui, input, audio, params = {} }) {
    this.stage = stage;
    this.ui = ui;
    this.input = input;
    this.audio = audio;
    this.scene = stage.scene;
    this.seed = params.seed ?? (Math.random() * 1e9) | 0;
    this.rng = mulberry32(this.seed);
    // "rig": todo el ensamblaje vive en un marco cuyo +Z apunta hacia donde llegan las piezas.
    // Inclinándolo, la estructura cruza la pantalla vertical en diagonal (como en la referencia).
    this.rig = stage.rig;
    this.chain = new Chain(this.rig);
    this.fx = new Effects(this.rig);
    this.best = loadBest();
    this.state = 'menu';
    this.incoming = null;
    this.falling = []; // piezas rebotadas que caen
    this.glows = []; // brillo de sellado de las piezas recién encastradas (niveles)
    this.squashes = []; // rebote elástico de las piezas recién encastradas (niveles)
    this.freeze = 0;
    this.time = 0;
    this.bot = params.bot || null; // 'perfect' | 'human' | 'sloppy' (verificación automática)
    this.colorCursor = 0;
    this.prevPatterns = [];
    this.lastBody = null;
    this.stats = { frames: 0, fpsAvg: 60 };

    // Única ayuda en juego: el borde del zócalo se enciende suave cuando la pieza está alineada.
    // mezcla normal y menta saturada: el aditivo casi blanco no se veía sobre caras blancas o amarillas
    this.rimMat = new THREE.MeshBasicMaterial({ color: 0x1ee8b6, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide });
    this.rim = new THREE.Mesh(new THREE.BufferGeometry(), this.rimMat);
    this.rim.renderOrder = 4;
    this.chain.group.add(this.rim);
    this.rimKey = null;
    // niveles: agujero oscuro dibujado cuando la boca quedó tapada por una cara al ras (ver
    // level.socketCovered): sin esto el borde verde flotaba sobre una cara lisa, sin agujero
    this.holeMat = new THREE.MeshBasicMaterial({ color: 0x1b1638, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.hole = new THREE.Mesh(new THREE.BufferGeometry(), this.holeMat);
    this.hole.renderOrder = 3;
    this.hole.visible = false;
    this.chain.group.add(this.hole);
    // lupa del encastre (niveles con cámara de costado): se dibuja después de la escena
    this.socketCam = new SocketCam(this);
    stage.overlay = this.socketCam;
    this.lab = null; // banco de pruebas (ver lab.js)
    // modo infinito: la estructura es una máquina que se arma módulo por módulo (machine.js)
    this.machine = new Machine();
    this.machineOn = false;
    this.stopInf2();
    // La Máquina Imposible (?inf2=1): reemplaza al Infinito clásico solo con la bandera
    this.inf2 = new Inf2(this);
    // racha: el combo acelera la partida del Infinito y cambia el cielo de atrás (combo-drive.js)
    this.drive = new ComboDrive(this);
    // sobremarcha: barra que se llena encastrando; al llenarse, unos segundos de todo ×3 (overdrive.js)
    this.od = new Overdrive(this);
    this.inf2on = false;
    this._sock = { host: null, angle: 0, pos: new THREE.Vector3(), pattern: 'quad', clearance: 10 };
    this._v = new THREE.Vector3();

    this.ui.el.play.addEventListener('click', () => (!this.bot && !tutorialSeen() ? this.startTutorial() : this.start()));
    const labBtn = document.getElementById('lab-open');
    if (labBtn) labBtn.addEventListener('click', () => this.startLab());
    const alBtn = document.getElementById('audiolab-open');
    if (alBtn) alBtn.addEventListener('click', () => this.startAudioLab());
    this.ui.el.retry.addEventListener('click', () => this.retry());
    this.level = null;
    this.levels = LEVELS;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); };
    this.ui.bindAudio(this.audio);
    // CAMPAÑA: talleres → proyectos (js/campaign.js, js/campaign-ui.js)
    this.campaign = new CampaignUI({ pick: (def, resume) => this.startLevel(def, resume), explore: (def) => this.exploreLevel(def), confirm: (o) => this.ui.confirm(o) });
    const openLevels = () => { this.audio.unlock(); this.audio.ui(); this.campaign.open(loadProgress()); };
    on('levels-open', openLevels);
    on('levels-hero', openLevels);
    // CONTINUAR: retoma la partida guardada real (punto de guardado del nivel)
    on('continue', () => { const def = this.ui.continueTarget(); if (def) this.startLevel(def, true); });
    on('levels-back', () => { if (this.campaign.back(loadProgress())) return; this.ui.hideLevels(); this.ui.showStart(this.best); });
    // PAUSA: la misma para niveles e infinito, con confirmación antes de perder avance
    on('lv-pause', () => this.setPaused(true));
    on('p-resume', () => this.resume());
    on('p-restart', () => this.ui.confirm({
      title: '¿Reiniciar?',
      text: this.level ? 'Volvés al principio del nivel.' : 'Empezás una partida nueva desde cero.',
      yes: 'Reiniciar',
      onYes: () => { this.setPaused(false); if (this.level) this.startLevel(this.level.def); else this.start(); },
    }));
    on('p-settings', () => this.ui.showSettings(this.stage.env, true));
    on('p-exit', () => this.ui.confirm(this.level
      ? { title: '¿Guardar y salir?', text: 'Tu avance queda guardado en el último encastre. Lo retomás con CONTINUAR.', yes: 'Salir', onYes: () => { this.setPaused(false); this.enterMenu(); } }
      : { title: '¿Salir?', text: 'El modo infinito no se guarda: vas a perder esta partida.', yes: 'Salir', onYes: () => { this.setPaused(false); this.enterMenu(); } }));
    on('d-replay', () => { if (this.level) this.level.replayFinal(); });
    // EXPLORAR MÁQUINA: vista libre de la máquina terminada (todos los niveles)
    on('ld-explore', () => this.enterExplore());
    on('ex-xray', () => { if (this.level) this.ui.exploreXray(this.level.toggleXray()); });
    on('ex-replay', () => { if (this.level) { this.museumUI.detach(); this.ui.explore(false); this.level.replayFinal(); } });
    on('ex-exit', () => this.enterMenu());
    this.museumUI = new MuseumUI(this);
    // PERFIL: estadísticas, récords, desafíos del día y logros (js/profile.js, js/profile-ui.js)
    this.profile = new ProfileUI(this);
    this.bindExplore();
    on('d-again', () => this.afterLevelAd(() => { if (this.level) this.startLevel(this.level.def); }));
    on('d-next', () => this.afterLevelAd(() => { const n = this.level && this.nextLevel(this.level.def); if (n) this.startLevel(n.def, n.resume); }));
    on('d-menu', () => this.afterLevelAd(() => this.enterMenu()));
    // achicar / agrandar el panel de resultados (la cámara de la final sube la máquina a la zona libre)
    on('d-min', (e) => { e?.stopPropagation?.(); document.getElementById('lvdone').classList.toggle('min'); });
    document.querySelector('#lvdone .panel')?.addEventListener('click', (e) => {
      const el = document.getElementById('lvdone');
      if (el.classList.contains('min') && !e.target.closest('#d-min')) el.classList.remove('min');
    });
    on('o-menu', () => this.enterMenu());
    on('o-revive', () => this.tryRevive());
    // AJUSTES: sonido, vibración, fondo animado y fondo (vista previa en vivo detrás del panel)
    on('settings-open', () => this.ui.showSettings(this.stage.env));
    // Más juegos de Valkyr Games (modal): los links abren fuera del juego
    on('more-open', () => { this.audio.ui?.(); document.getElementById('more')?.classList.add('show'); });
    on('more-x', () => document.getElementById('more')?.classList.remove('show'));
    const closeSettings = () => { this.ui.hideSettings(); if (!this.paused) this.ui.showStart(this.best); };
    on('settings-close', closeSettings);
    on('settings-x', closeSettings);
    on('tut-replay', () => { this.ui.hideSettings(); this.startTutorial(); });
    // CÓMO JUGAR: el tutorial jugable desde el menú; la primera vez se ofrece solo al abrir el juego
    on('howto', () => this.startTutorial());
    on('w-start', () => { this.ui.welcome(false); this.startTutorial(); });
    on('w-skip', () => { this.ui.welcome(false); markTutorialSeen(); this.audio.unlock(); this.audio.ui(); });
    // teclado (PC): Esc es "volver", igual que el Atrás de Android (cierra Explorar, ajustes, la pausa...
    // y en plena partida pausa); P solo pausa y reanuda la partida
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.key === 'Escape') backAction(this, document, { desktop: true });
      else if ((e.key === 'p' || e.key === 'P') && !e.target.closest?.('input, textarea')) (this.paused ? this.resume() : this.setPaused(true));
    });
    for (const id of ['lvhud', 'lvdone', 'levels', 'pause', 'stagedone', 'plan', 'plan-pieces', 'settings', 'welcome', 'explore']) {
      const el = document.getElementById(id);
      if (el) for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => { if (e.target.closest('button')) e.stopPropagation(); });
    }
    this.enterMenu();
    if (!this.bot && !tutorialSeen() && !/[?&](lab|audiolab|level|bot|cam)\b/.test(location.search)) this.ui.welcome(true);
  }

  // ------------------------------------------------------------------ specs
  nextColors() {
    // recorre la paleta con pequeños saltos para que la cadena se vea variada pero armónica
    this.colorCursor = (this.colorCursor + 1 + (this.rng() < 0.35 ? 1 : 0)) % COLOR_PAIRS.length;
    return COLOR_PAIRS[this.colorCursor];
  }

  makeSpec(index, plugPattern, collarPattern, clearance) {
    const curve = this.run?.mode.curve;
    const n = Math.max(0, index - 1);
    let kind = introducedBody(n, curve);
    if (!kind) {
      const pool = unlockedBodies(this.state === 'menu' ? 99 : n, curve).filter((k) => k !== this.lastBody);
      kind = pool[Math.floor(this.rng() * pool.length)];
    }
    this.lastBody = kind;
    let main, teeth;
    do [main, teeth] = this.nextColors();
    while (main === this.lastMain);
    this.lastMain = main;
    return { index, kind, main, accent: teeth, plugPattern, collarPattern, clearance };
  }

  /** Crea la pieza base (sin enchufe) con el primer zócalo. */
  stopInf2() {
    if (this.inf2on || this.inf2?.on) this.inf2.dispose();
    this.inf2on = false;
  }

  /** Distancia para que una esfera de radio R entre de ancho y de alto en pantalla. */
  _fitDist(R, margin = 1.08) {
    const cam = this.stage.camera;
    const v = (cam.fov * D2R) / 2;
    const h = Math.atan(Math.tan(v) * cam.aspect);
    return (R * margin) / Math.sin(Math.min(v, h));
  }

  /** Holgura del zócalo de la base (la misma regla que buildBase). */
  baseClearance() {
    return clearanceFor('duo', paramsAt(0, this.run?.mode.curve).perfectTol);
  }

  buildBase() {
    // en la máquina la base es el motor y su zócalo es doble: la primera placa queda a lo ancho
    const pattern = this.machineOn ? 'duo' : 'quad';
    const clearance = clearanceFor(pattern, paramsAt(0, this.run?.mode.curve).perfectTol);
    const spec = { index: 0, kind: 'base', main: 'white', accent: 'sky', plugPattern: null, collarPattern: pattern, clearance };
    const mesh = createPieceMesh(spec);
    this.chain.attach(mesh, spec, 0, { animate: false });
    this.prevPatterns = [pattern];
  }

  // ------------------------------------------------------------------ estados
  /**
   * Al salir del panel de nivel terminado: si tocan los anuncios (cada 3 niveles, solo en la app),
   * primero el intersticial y después sigue. Sin anuncio listo (o en la web), sigue enseguida.
   */
  afterLevelAd(go) {
    if (this._adBreak) return;
    this._adBreak = true;
    levelBreak().catch(() => false).then(() => { this._adBreak = false; go(); });
  }

  enterMenu() {
    this.exitLevel();
    if (this.paused) this.setPaused(false);
    this.ui.hideOver();
    this.ui.hideLevels();
    this.stage.env.setMode('menu');
    this.stage.env.setCombo(0); this.drive.setCombo(0);
    this.state = 'menu';
    this.machineOn = false;
    this.stopInf2();
    this.stage.focusOffset.set(0, 0, 0);
    this.stage.reveal = null;
    this.chain.clear();
    this.clearIncoming();
    // portada: máquinas reales de los niveles armándose solas (js/menu-show.js)
    this.stage.setSky(0, true);
    this.ui.showStart(this.best);
    if (!this.menuShow) this.menuShow = new MenuShow(this);
    this.menuShow.start();
    this.input.enabled = false;
    this.updateSocketVisuals(true);
  }

  /** Banco de pruebas: 2-3 piezas que se encastran una y otra vez, con ajustes en vivo. */
  startLab() {
    this.audio.unlock();
    this.audio.ui();
    if (!this.lab) this.lab = new Lab(this);
    this.labHold = false;
    this.exitLevel();
    this.machineOn = false;
    this.stopInf2();
    this.stage.focusOffset.set(0, 0, 0);
    this.run = createRunState(MODES.endless);
    this.rng = mulberry32(this.seed++);
    this.chain.clear();
    this.clearIncoming();
    this.chain.maxVisible = 5;
    const pats = this.lab.patterns;
    const base = { index: 0, kind: 'base', main: 'white', accent: 'sky', plugPattern: null, collarPattern: pats[0], clearance: this.lab.tol };
    this.chain.attach(createPieceMesh(base), base, 0, { animate: false });
    let pat = pats[0];
    for (let i = 1; i <= 2; i++) {
      const next = this.lab.nextPattern(pat);
      const spec = this.lab.makeSpec(i, pat, next);
      this.chain.attach(createPieceMesh(spec), spec, this.chain.socketAngle(), { animate: false });
      pat = next;
    }
    this.prevPatterns = [pat];
    this.state = 'playing';
    this.input.reset();
    this.input.enabled = true;
    this.usedSlam = true;
    this.hintStage = 3;
    this.ui.hint(null);
    this.ui.el.start.classList.remove('show');
    this.ui.el.over.classList.remove('show');
    this.ui.el.hud.classList.remove('show');
    this.stage.setCamMode('play');
    this.stage.setSky(0);
    this.scene.fog.near = 22;
    this.scene.fog.far = 62;
    this.breather = false;
    this.spawnTimer = 0.4;
    this.lab.mount();
    this.updateSocketVisuals(true);
  }

  /** AUDIO LAB: los 10 encastres y la rotación sobre la misma animación. */
  startAudioLab() {
    if (this.lab) { this.lab.unmount(); this.lab = null; }
    this.clearIncoming();
    this.exitLevel();
    this.machineOn = false;
    this.stopInf2();
    this.stage.focusOffset.set(0, 0, 0);
    this.stage.reveal = null;
    this.state = 'audiolab';
    this.input.reset();
    this.input.enabled = true;
    this.ui.hint(null);
    this.ui.el.start.classList.remove('show');
    this.ui.el.over.classList.remove('show');
    this.ui.el.hud.classList.remove('show');
    this.stage.setCamMode('play');
    this.stage.setSky(0);
    this.scene.fog.near = 22;
    this.scene.fog.far = 62;
    if (!this.audioLab) this.audioLab = new AudioLab(this);
    this.audioLab.open();
  }

  exitAudioLab() {
    if (this.audioLab) this.audioLab.close();
    this.enterMenu();
  }

  exitLab() {
    if (!this.lab) return;
    this.lab.unmount();
    this.lab = null;
    this.labHold = false;
    this.chain.maxVisible = 48;
    this.enterMenu();
  }

  start() {
    if (this.lab) { this.lab.unmount(); this.lab = null; this.chain.maxVisible = 48; }
    this.labHold = false;
    this.exitLevel();
    this.audio.unlock();
    this.audio.ui();
    this.run = createRunState(MODES.endless);
    this.rng = mulberry32(this.seed++);
    this.chain.clear();
    this.clearIncoming();
    this.colorCursor = 0;
    this.lastBody = null;
    this.machineOn = true;
    this.stage.env.setMode('endless');
    this.stage.env.setCombo(0); this.drive.reset(); this.od.reset();
    this.machine.reset();
    this.machine.spread = this.screenSpreadAngle();
    this.chain.maxVisible = 36;
    this.stage.focusOffset.set(0, 0, 0);
    this.stage.reveal = null;
    if (FLAGS.inf2) {
      // máquina 3D: la columna queda vacía; el núcleo y los módulos los arma Inf2
      this.machineOn = false;
      this.inf2on = true;
      this.prevPatterns = ['duo'];
      this.inf2.reset(this.seed);
    } else this.buildBase();
    this.state = 'playing';
    this.input.reset();
    this.input.enabled = true;
    this.input.anyInput = false;
    this.usedSlam = false;
    this.ui.showHud();
    this.ui.setScore(0, true);
    this.ui.el.score.textContent = '0';
    this.ui.setPieces(0);
    this.ui.setLives(this.run.lives, this.run.mode.lives);
    this.ui.setCombo(0);
    // persecución del récord: el de antes de empezar (se festeja una sola vez al superarlo)
    this.runBest = this.best;
    this.recordHit = false;
    this.ui.chase(0, this.best);
    this.stage.setCamMode('play');
    this.stage.setSky(0);
    this.scene.fog.near = 22;
    this.scene.fog.far = 62;
    this.breather = true;
    this.spawnTimer = 0.45;
    this.ui.hint('Deslizá para girar la pieza');
    this.hintStage = 0;
  }

  /** TUTORIAL: una partida normal con carteles y ayudas (ver tutorial.js). */
  startTutorial() {
    this.ui.welcome(false);
    this.ui.hideSettings();
    this.start();
    this.hintStage = 3;
    this.usedSlam = true;
    this.ui.hint(null);
    this.tut = new Tutorial(this);
  }

  /** Gestos de la vista Explorar: arrastrar gira, pellizco o rueda acerca y aleja. */
  bindExplore() {
    const el = document.getElementById('explore');
    if (!el) return;
    const pts = new Map();
    let pinch = 0, mid = null;
    const L = () => (this.level && this.level.phase === 'explore' ? this.level : null);
    let tap = null; // toque sin arrastre: elige la pieza que está debajo
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      el.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tap = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
    });
    el.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      const lv = L();
      if (!p || !lv) return;
      if (pts.size === 1) lv.exploreInput(e.clientX - p.x, e.clientY - p.y, 1);
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        // pellizco: zoom hacia el punto entre los dedos · los dos dedos juntos: mueve la vista
        if (mid) lv.explorePan(m.x - mid.x, m.y - mid.y);
        if (pinch > 0 && d > 0) lv.exploreInput(0, 0, pinch / d, m);
        pinch = d; mid = m;
      }
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; mid = null; };
    el.addEventListener('pointerup', (e) => {
      const t = tap;
      tap = null;
      up(e);
      if (t && L() && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 9 && performance.now() - t.t < 450) this.museumUI.tap(e.clientX, e.clientY);
    });
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { const lv = L(); if (lv) { e.preventDefault(); lv.exploreInput(0, 0, Math.exp(e.deltaY * 0.0012), { x: e.clientX, y: e.clientY }); } }, { passive: false });
  }

  /** Abre la vista Explorar sobre la máquina del nivel actual (después de la final). */
  enterExplore() {
    const L = this.level;
    if (!L) return;
    L.enterExplore();
    if (L.phase !== 'explore') return;
    this.input.reset();
    this.input.enabled = false;
    this.ui.hud(false);
    this.ui.explore(true, L.def.name);
    this.museumUI.attach(L.museum);
  }

  /** Desde la selección de niveles: arma al instante una máquina ya completada y la explora. */
  exploreLevel(def) {
    this.startLevel(def, false, true);
  }

  /** MODO NIVELES: arranca (o reinicia) un nivel. explore: arma todo al instante para explorarlo. */
  startLevel(def, resume = false, explore = false) {
    const cp = resume ? loadProgress()[def.id]?.checkpoint : null;
    this.ui.rememberLevel(def.id);
    if (this.lab) { this.lab.unmount(); this.lab = null; this.chain.maxVisible = 48; }
    if (this.audioLab && this.state === 'audiolab') this.audioLab.close();
    this.labHold = false;
    this.exitLevel();
    this.audio.unlock();
    this.run = createRunState(LEVEL_MODE);
    this.rng = mulberry32(this.seed++);
    this.chain.clear();
    this.clearIncoming();
    this.machineOn = false;
    this.stopInf2();
    this.stage.focusOffset.set(0, 0, 0);
    this.stage.reveal = null;
    this.ui.hideLevels();
    this.ui.levelDone(null);
    this.ui.el.start.classList.remove('show');
    this.ui.el.over.classList.remove('show');
    document.body.classList.add('level');
    this.ui.hud(true);
    this.ui.setScore(0, true);
    this.ui.el.score.textContent = '0';
    this.ui.setCombo(0);
    this.ui.hint(null);
    this.state = 'playing';
    this.input.reset();
    this.input.enabled = true;
    this.input.anyInput = false;
    this.usedSlam = true;
    this.hintStage = 3;
    this.stage.setCamMode('play');
    this.stage.setSky(0);
    this.scene.fog.near = 30;
    this.scene.fog.far = 95;
    this.stage.levelShadows(true);
    this.stage.env.setMode('level');
    this.stage.env.setStudio(def.id); // fondo Estudio del taller de este nivel
    this.stage.env.setCombo(0); this.drive.setCombo(0);
    this.level = new Level(this, def, { play: true });
    if (explore) {
      const p = loadProgress()[def.id] || {};
      this.level.buildAll();
      this.level.phase = 'built';
      this.level.result = p.last || null;
      this.level.saved = p;
      this.enterExplore();
      return;
    }
    if (cp) Object.assign(this.run, cp.run);
    this.level.start(cp || 0);
    // el plano: qué se arma y con qué piezas; la primera pieza sale recién al tocar Empezar
    // (los bots de prueba no lo ven)
    this.planOpen = !this.bot;
    if (this.planOpen) {
      let pages = planPages(def).map((p) => ({ ...p, img: (cb) => (p.kind === 'part' ? planForPart(def, p.asm, cb) : planFor(def, cb)) }));
      // al continuar: una sola lámina, la de la parte que se está armando, con el avance y Continuar
      let resume = null;
      if (cp) {
        const L = this.level, a = L.assembly;
        const pg = pages.find((p) => p.asm && (p.asm === a || p.asm.id === a.id)) || pages[0];
        pages = [pg];
        resume = { k: 'Seguís armando', n: pg.kind === 'all' ? def.name : pg.label.replace(/^[A-Z0-9]+ · /, ''), prog: `${L.placed}/${L.total}` };
        // y en una esquina, la pieza que sigue
        const st = L.step;
        if (st) resume.next = { label: st.name || '', step: st, asm: st.assembly ? def.assemblies.find((x) => x.id === st.assembly) : null };
      }
      this.input.enabled = false;
      const ws = locate(def.id)?.ws.id || null;
      // dibujito de cada pieza (o del conjunto, si entra entero)
      const draw = (it, cb) => {
        const st = it.step;
        const a = it.asm || st?.sub || (st?.assembly && def.assemblies.find((x) => x.id === st.assembly));
        if (a) planForPart(def, a, cb); else if (st && st.make) planForMesh(`${def.id}:${st.id}`, st.make, cb); else cb(null);
      };
      this.ui.plan(def, pages, draw,
        () => { this.planOpen = false; this.input.reset(); this.input.enabled = true; this.audio.unlock(); this._pieceKey = null; this.updateLevelHud(); },
        // Volver: mirar el plano y salir está bien; vuelve a la lista de proyectos del taller
        () => { this.planOpen = false; this.enterMenu(); this.campaign.open(loadProgress(), ws); }, resume);
    }
    this.stage.prewarm(); // rendimiento: shaders del nivel listos antes de la primera pieza
    this.breather = true;
    this.spawnTimer = 0.9;
    this.updateLevelHud();
  }

  exitLevel() {
    if (this.menuShow) this.menuShow.stop();
    if (this.tut) { this.tut.dispose(); this.tut = null; }
    if (!this.level) return;
    this.clearIncoming();
    this.level.dispose();
    this.level = null;
    this.run = null;
    document.body.classList.remove('level');
    this.ui.hud(false);
    this.ui.levelDone(null);
    this.ui.stageDone(null);
    this.ui.plan(null);
    this.ui.pieceHint(null);
    this.planOpen = false;
    this._pieceKey = null;
    this.museumUI.detach();
    this.ui.explore(false);
    this.ui.hint(null);
    this.setPaused(false);
    this.stage.zoomTarget = 1;
    this.stage.cine = null;
    this.stage.levelShadows(false);
    if (this.stage.camMode === 'cine') this.stage.setCamMode('play');
  }

  /** Pausa (niveles e infinito): congela la partida y muestra el menú de pausa. */
  setPaused(on) {
    // en Explorar y en los resultados no hay partida que congelar: la pausa no se abre ahí;
    // tampoco con el plano abierto (antes de Empezar todavía no arrancó nada)
    const watching = this.planOpen || (this.level && (this.level.phase === 'explore' || this.level.phase === 'done'));
    const can = this.state === 'playing' && !this.lab && (!!this.level || this.machineOn || this.inf2on);
    on = !!on && !watching && (!!this.level || can);
    this._cdStop();
    if (!on && !this.paused) { this.ui.pause(false); return; }
    this.paused = on;
    this.input.reset();
    this.input.enabled = !on && this.state === 'playing';
    this.ui.pause(on, this.level ? this.level.def.name : 'Modo infinito', this.level ? 'level' : 'endless');
    if (on) this.audio.suspend();
    else { this.ui.hideSettings(); this.audio.unlock(); }
  }

  /**
   * Volver de la pausa con una cuenta regresiva de 3 segundos (3, 2, 1): el menú se cierra, la partida
   * sigue congelada mientras se ve la cuenta y recién después arranca, así no se pierde una pieza
   * por apurado. Salir, reiniciar o volver a pausar cortan la cuenta (ver setPaused).
   */
  resume() {
    if (!this.paused) return;
    if (this._cd) return;
    this.ui.pause(false);
    this.ui.hideSettings();
    let n = 3;
    this.ui.countdown(n);
    const tick = () => {
      n--;
      if (n > 0) { this.ui.countdown(n); this._cd = setTimeout(tick, 1000); return; }
      this._cd = null;
      this.ui.countdown(0);
      this.setPaused(false);
    };
    this._cd = setTimeout(tick, 1000);
  }

  _cdStop() {
    if (!this._cd) return;
    clearTimeout(this._cd);
    this._cd = null;
    this.ui.countdown(0);
  }

  updateLevelHud() {
    const L = this.level;
    if (!L) return;
    const a = L.assembly;
    const top = L.def.assemblies[L.ai];
    const tag = a ? `${top?.tag || String.fromCharCode(65 + L.ai)} · ${a.name}` : L.def.name;
    this.ui.levelHud(tag.toUpperCase(), L.placed, L.total);
    // la pieza que toca: al cambiar de tipo, la barra la anuncia un ratito ("TRAVESAÑO ×2")
    if (a && a.steps && !this.planOpen) {
      const si = L.si ?? 0;
      const g = groupsOf(a, L.def).find((x) => x.idx.includes(si));
      const key = g ? `${a.id}:${g.label}` : null;
      if (g && key !== this._pieceKey) {
        this._pieceKey = key;
        const left = g.idx.filter((i) => i >= si).length;
        if (!g.whole) this.ui.pieceHint(`${g.label.toUpperCase()}${left > 1 ? ` ×${left}` : ''}`);
      }
    }
  }

  retry() {
    if (this.state !== 'over') return;
    this.audio.unlock();
    this.audio.whoosh();
    this.state = 'collapse';
    this.collapseT = 0;
    this.ui.el.over.classList.remove('show');
    for (const p of this.chain.pieces) {
      p.mesh.userData.v = new THREE.Vector3((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6);
      p.mesh.userData.w = new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0);
    }
  }

  gameOver() {
    this.state = 'over';
    this.input.enabled = false;
    this.clearIncoming(false);
    this.ui.hint(null);
    // vista final: la parte de la torre que se liberó vuelve como siluetas livianas
    if (!this.level && !this.lab && !this.inf2on && this.chain.trimmed) this.chain.showTail();
    this.overAt = this.time;
    const prevBest = this.runBest ?? this.best;
    const isRecord = this.run.score > this.best;
    if (isRecord) {
      this.best = this.run.score;
      saveBest(this.best);
    }
    if (this.tracking()) this.profile.runEnd(this.run);
    this.audio.gameOver();
    this.stage.setCamMode('showcase');
    this.scene.fog.near = 60;
    this.scene.fog.far = 220;
    setTimeout(() => {
      if (this.state === 'over') {
        const revivable = !this.tut && canRevive(this.run) && rewardedAvailable('revive');
        this.ui.showOver({ score: this.run.score, pieces: this.run.pieces, bestCombo: this.run.bestCombo, best: this.best, isRecord, revive: revivable ? adsMode() : null, prevBest, tier: this.drive.bestTier || 0, tierName: TIER_NAMES[this.drive.bestTier || 0] });
      }
    }, 650);
  }

  /** INFINITO: puntos ganados al lado del puntaje y persecución del récord (con festejo al pasarlo). */
  rachaFeedback(out) {
    const run = this.run;
    this.ui.scoreGain(out.points, rachaTier(run.combo), { exact: out.exact });
    if (out.exact) { this.audio.exact?.(run.combo); this.drive.exact(); haptic([6, 20, 10]); }
    const best = this.runBest || 0;
    const hit = best > 0 && !this.recordHit && run.score > best;
    this.ui.chase(run.score, best, { hit });
    if (!hit) return;
    this.recordHit = true;
    this.audio.record?.();
    this.drive.celebrate();
    this.ui.rachaName('¡Nuevo récord!', { record: true, sub: 'superaste tu marca' });
    haptic([12, 50, 12, 50, 20]);
  }

  /** INFINITO: revivir una vez por partida mirando un anuncio recompensado (o en modo prueba). */
  async tryRevive() {
    if (this.state !== 'over' || this._reviving || !canRevive(this.run)) return;
    this._reviving = true;
    const run = this.run;
    const r = await showRewarded('revive');
    this._reviving = false;
    // el jugador pudo haber salido al menú mientras tanto
    if (!r.rewarded || this.state !== 'over' || this.run !== run || !revive(run)) return;
    this.audio.unlock();
    this.audio.life();
    this.ui.showHud();
    this.ui.setLives(run.lives, run.mode.lives);
    this.ui.bumpLives();
    this.ui.setCombo(run.combo);
    this.stage.env.setCombo(run.combo); this.drive.setCombo(run.combo);
    if (this.inf2on) this.inf2.resume(); // la Máquina Imposible vuelve de la vista final al zócalo
    this.stage.setCamMode('play');
    this.scene.fog.near = 22;
    this.scene.fog.far = 62;
    this.state = 'playing';
    this.input.reset();
    this.input.enabled = true;
    this.breather = true; // la primera pieza al volver es amable
    this.spawnTimer = 0.6;
    this.ui.pop('¡DE NUEVO!', 'perfect');
  }

  clearIncoming(removeFalling = true) {
    if (this.incoming) {
      this.incoming.mesh.removeFromParent();
      if (!this.incoming.keep) disposeTree(this.incoming.mesh);
      this.incoming = null;
    }
    if (removeFalling) {
      for (const f of this.falling) {
        f.mesh.removeFromParent();
        if (!f.keep) disposeTree(f.mesh);
      }
      this.falling = [];
    }
  }

  // ------------------------------------------------------------------ zócalo activo
  get useMachine() {
    return this.machineOn && !this.lab && !!this.run;
  }

  /**
   * El zócalo donde va la pieza actual, en coordenadas del grupo de la estructura.
   * Columna: el frente de siempre. Máquina: puede ser un eje lateral de una pieza ya puesta.
   */
  /**
   * Proyecto que sigue a `def`: el próximo jugable de su taller; si era el último, el primero jugable
   * del próximo taller abierto. { def, resume } (resume si tiene una partida guardada) o null.
   */
  nextLevel(def) {
    if (!def) return null;
    const at = locate(def.id);
    if (!at) return null;
    const progress = loadProgress();
    const pick = (ws, from) => {
      const slots = projectSlots(ws, progress);
      for (let i = from; i < slots.length; i++) {
        const sl = slots[i];
        if (sl.def && sl.state !== 'locked' && sl.state !== 'soon') return { def: sl.def, resume: sl.state === 'prog' };
      }
      return null;
    };
    const same = pick(at.ws, at.i + 1);
    if (same) return same;
    for (let k = WORKSHOPS.indexOf(at.ws) + 1; k < WORKSHOPS.length; k++) {
      const ws = WORKSHOPS[k];
      if (!workshopOpen(ws, progress)) continue;
      const n = pick(ws, 0);
      if (n) return n;
    }
    return null;
  }

  socketInfo(host = undefined) {
    const out = this._sock;
    if (this.level) return this.level.socketInfo(out);
    out.s = 1; out.virtual = false; out.rimPts = null; out.key = null;
    if (this.inf2on) return this.inf2.socketInfo(out);
    if (host === undefined) host = this.incoming ? this.incoming.host : this.useMachine ? this.machine.host() : null;
    out.host = host || null;
    if (host) {
      const pc = host.part.piece;
      const m = host.part.mesh;
      m.updateMatrix();
      out.pos.set(host.slot.x, host.slot.y, host.slot.z).applyMatrix4(m.matrix);
      out.angle = this.chain.roll + pc.roll; // los ejes laterales tienen la misma orientación que su placa
      out.pattern = host.slot.pattern;
      out.clearance = host.slot.clearance;
    } else {
      const f = this.chain.front;
      out.pos.set(0, 0, this.chain.shift);
      out.angle = this.chain.socketAngle();
      out.pattern = f ? f.spec.collarPattern : 'quad';
      out.clearance = f ? f.spec.clearance : 10;
    }
    return out;
  }

  /** Punto del grupo de la estructura -> coordenadas del rig (donde viven los efectos). */
  groupToRig(v, out = new THREE.Vector3()) {
    const g = this.chain.group;
    g.updateMatrix();
    return out.copy(v).applyMatrix4(g.matrix);
  }

  /** Dirección del plano del zócalo que más ancho se ve en pantalla (grados, marco del grupo). */
  screenSpreadAngle() {
    const st = this.stage;
    const view = st.lookAt.clone().sub(st.baseCamPos).normalize();
    let best = 0, bestLen = -1;
    const v = new THREE.Vector3();
    for (let a = 0; a < 180; a += 1) {
      v.set(Math.cos(a * D2R), Math.sin(a * D2R), 0).applyQuaternion(st.rig.quaternion);
      const len = v.clone().addScaledVector(view, -v.dot(view)).length();
      if (len > bestLen) { bestLen = len; best = a; }
    }
    return best;
  }

  // ------------------------------------------------------------------ pieza entrante
  spawn() {
    const run = this.run;
    const n = this.lab ? 0 : run.pieces; // índice de la pieza que se va a encastrar
    const curve = run.mode.curve;
    const p = paramsAt(n, curve);
    const sock = this.socketInfo();
    const host = sock.host;
    const plugPattern = sock.pattern;
    let spec, lv = null;
    if (this.level) {
      lv = this.level.makeIncoming();
      spec = lv.spec;
      // un conjunto que rebotó puede seguir cayendo: vuelve a ser la pieza que llega
      const fi = this.falling.findIndex((f) => f.mesh === lv.mesh);
      if (fi >= 0) this.falling.splice(fi, 1);
    } else if (this.useMachine || this.inf2on) {
      // la máquina decide qué pieza es y dónde va; los zócalos nuevos salen de la curva de siempre
      const pick = (k, ok) => {
        let pat = null;
        for (let i = 0; i < 10 && !pat; i++) {
          const c = pickPattern(n + k, this.prevPatterns, this.rng, curve);
          if (!ok || ok(c)) pat = c;
        }
        pat = pat || 'duo';
        this.prevPatterns.push(pat);
        if (this.prevPatterns.length > 4) this.prevPatterns.shift();
        return pat;
      };
      const clearanceAt = (pat, k) => clearanceFor(pat, paramsAt(n + k, curve).perfectTol);
      spec = this.inf2on ? this.inf2.makeSpec(n + 1, plugPattern, sock.angle, pick, clearanceAt) : this.machine.makeSpec(n + 1, plugPattern, sock.angle, pick, clearanceAt);
    } else {
      const nextPattern = this.lab ? this.lab.nextPattern(plugPattern) : pickPattern(n + 1, this.prevPatterns, this.rng, curve);
      const nextClear = clearanceFor(nextPattern, paramsAt(n + 1, curve).perfectTol);
      spec = this.lab ? this.lab.makeSpec(n + 1, plugPattern, nextPattern, nextClear) : this.makeSpec(n + 1, plugPattern, nextPattern, nextClear);
    }
    const mesh = lv ? lv.mesh : createPieceMesh(spec);
    if (this.useMachine) this.machine.prepareMesh(mesh);
    if (this.inf2on) this.inf2.prepareMesh(mesh, spec);
    const milestoneBreather = (n + 1) % 10 === 0;
    const offset = pickOffset(n, plugPattern, this.rng, { breather: this.breather || milestoneBreather, curve });
    const angle = sock.angle + offset;
    const endless = !this.lab && !lv && !this.tut;
    const mom = endless ? Math.min(run.momentum, ENDLESS_MAX_MOMENTUM) : run.momentum;
    let approach = this.lab ? this.lab.approach : p.approach / (1 + mom) * (this.breather ? 1.12 : 1);
    if (endless) {
      approach = this.od.approach(Math.max(Math.min(p.approach, ENDLESS_MIN_APPROACH), this.drive.approach(approach)));
      // la máquina acaba de girar hacia otro lado: más tiempo para ubicarse
      if (this.inf2on) approach += ENDLESS_TURN_EXTRA * (this.inf2.turnK || 0);
    }
    if (lv) approach *= lv.approachMul;
    if (this.tut) approach *= this.tut.approachMul;
    const spawnZ = lv ? lv.spawnZ : CONFIG.flight.spawnZ;
    this.incoming = {
      mesh, spec, angle, offset, approach, host,
      depth: lv ? lv.depth : PLUG_DEPTH, spawnZ, keep: lv ? lv.keep : false, flightK: lv ? lv.flightK : 1,
      z: spawnZ, t: 0, phase: 'fly', judged: false, slammed: false, vel: 0,
      perfectTol: sock.clearance,
      goodTol: sock.clearance + (p.goodTol - p.perfectTol),
      // en un eje lateral la estructura no gira sola: el zócalo daría vueltas alrededor de la columna
      structureSpin: this.lab || host || lv ? 0 : p.structureSpin * (n % 2 ? 1 : -1),
    };
    this.breather = false;
    // la pieza vive en el mismo grupo que la estructura: retroceso, sacudón y vaivén la
    // afectan igual, así al encastrar no hay ningún salto de marco de referencia
    mesh.position.copy(sock.pos);
    mesh.position.z += spawnZ;
    // niveles: el enchufe nace adentro de la pantalla (si no, se acorta el vuelo hasta que entre)
    if (lv) {
      const cam = this.stage.camera;
      cam.updateMatrixWorld();
      this.chain.group.updateWorldMatrix(true, false);
      const w = new THREE.Vector3();
      for (let k = 0; k < 10; k++) {
        w.copy(mesh.position);
        this.chain.group.localToWorld(w).project(cam);
        if (Math.abs(w.x) < 0.78 && Math.abs(w.y) < 0.78 && w.z < 1) break;
        this.incoming.spawnZ = this.incoming.z = Math.max(lv.depth * 3, this.incoming.spawnZ * 0.85);
        mesh.position.z = sock.pos.z + this.incoming.spawnZ;
      }
    }
    mesh.quaternion.identity();
    mesh.rotation.set(0, 0, -angle * D2R);
    mesh.scale.setScalar(0.01);
    this.chain.group.add(mesh);
    if (this.inf2on) this.inf2.refreshGhosts();
    this.lastTickAngle = angle;
    this.updateSocketVisuals(true);
  }

  /** Altura (plano del zócalo = 0) de la cara trasera de la pieza, según el vuelo. */
  flightZ(inc) {
    const contactZ = inc.depth;
    if (inc.phase === 'slam') {
      if (inc.windup) {
        const lift = FEEL_LV.windupLift * (inc.flightK ?? 1);
        if (inc.slamT < inc.windup) {
          const u = inc.slamT / inc.windup;
          return { z: inc.slamFrom + lift * Math.sin(u * Math.PI / 2), done: false };
        }
        const from = inc.slamFrom + lift;
        const k = Math.min(1, (inc.slamT - inc.windup) / FEEL_LV.push);
        return { z: from + (contactZ - from) * Math.pow(k, 1.6), done: k >= 1 };
      }
      const k = Math.min(1, inc.slamT / CONFIG.flight.slamTime);
      return { z: inc.slamFrom + (contactZ - inc.slamFrom) * k * k, done: k >= 1 };
    }
    const u = Math.min(1, inc.t / inc.approach);
    const e = u * 0.55 + u * u * 0.45; // arranca firme y acelera hacia el zócalo
    return { z: inc.spawnZ + (contactZ - inc.spawnZ) * e, done: u >= 1 };
  }

  updateIncoming(dt) {
    const inc = this.incoming;
    if (!inc) return;
    const sock = this.socketInfo(inc.host);
    const socket = sock.angle;
    const contactZ = inc.depth; // la punta del enchufe llega a la boca del zócalo
    const captureZ = contactZ + CONFIG.feel.captureDist * (inc.flightK ?? 1);

    const rot = this.input.consumeRotation(dt);
    const tapped = this.input.consumeTap();
    // giro del jugador: libre hasta la captura
    if (!inc.judged && (inc.phase === 'fly' || inc.phase === 'slam')) {
      inc.angle += rot + this.botRotation(inc, dt, socket);
      this.music?.rotate(rot, dt);
      if (this.tut) this.tut.onRotate(rot);
      if (Math.abs(inc.angle - this.lastTickAngle) >= 15) {
        this.lastTickAngle = inc.angle;
        this.audio.tick();
      }
      if (Math.abs(rot) > 0.01 && this.hintStage === 0) {
        this.hintStage = 1;
        this.ui.hint(null);
      }
    }
    if ((tapped || this.botTap(inc, socket)) && (!this.tut || this.tut.allowSlam) && inc.phase === 'fly' && !inc.judged && inc.t > 0.12) {
      inc.phase = 'slam';
      inc.slammed = true;
      inc.slamFrom = inc.z;
      inc.slamT = 0;
      // NIVELES: un instante de carga antes del empujón (retrocede apenas y entra con todo)
      inc.windup = this.lab ? 0 : FEEL_LV.windup; // niveles e infinito: mismo encastre
      if (this.level && this.level.live && this.level.step) this.level.live.onSlam(inc, this.level.step.id); // el toque es el golpe
      this.usedSlam = true;
      if (this.level && inc.wait) { if (inc.hintOn) this.ui.hint(null); inc.hintOn = false; if (inc.ready) this.levelTapLearned(); }
      inc.ready = false; inc.readyK = 0;
      this.audio.whoosh();
      if (this.hintStage === 2) { this.hintStage = 3; this.ui.hint(null); }
    }

    // aparición con pequeño "pop"
    const popK = Math.min(1, inc.t / CONFIG.flight.spawnPop);
    const pop = 1 + Math.sin(popK * Math.PI) * 0.12;
    let beat = inc.readyK ? 1 + inc.readyK * 0.03 * (0.5 + 0.5 * Math.sin(this.time * 9)) : 1;
    if (inc.windup && inc.phase === 'slam' && inc.slamT < inc.windup) beat = 1 + 0.05 * Math.sin((inc.slamT / inc.windup) * Math.PI / 2);
    inc.mesh.scale.setScalar(popK < 1 ? Math.max(0.01, popK) * pop : beat);
    inc.t += dt;

    if (inc.phase === 'fly' || inc.phase === 'slam') {
      if (inc.phase === 'slam') inc.slamT += dt;
      // tutorial: la pieza espera en el aire lo que pida el paso actual
      if (this.tut && inc.phase === 'fly' && !inc.judged && inc.t > 0.55 * inc.approach) {
        const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
        if (this.tut.holds(al.absError <= inc.perfectTol)) {
          inc.t = 0.55 * inc.approach;
          inc.hover = (inc.hover || 0) + dt;
        }
      }
      // sin tutorial: la primera pieza espera en el aire hasta que el jugador la gire bien
      if (inc.phase === 'fly' && !inc.judged && this.run.pieces === 0 && this.run.misses === 0 && !this.bot && !this.lab && !this.level && !this.tut) {
        const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
        if (al.absError > inc.perfectTol && inc.t > 0.55 * inc.approach) {
          inc.t = 0.55 * inc.approach;
          inc.hover = (inc.hover || 0) + dt;
        }
      }
      const prevZ = inc.z;
      const f = this.flightZ(inc);
      inc.z = f.z;
      if (inc.hover && !inc.judged) inc.z += Math.sin(inc.hover * 5) * 0.05;
      // NIVELES: la pieza llega a la boca del zócalo y espera ahí sin límite de tiempo. Nunca entra
      // sola: el jugador la alinea y TOCA para encastrarla (sale como un clavado, con la inserción
      // de siempre). El infinito no pasa por acá.
      // la pieza que llega nunca tapa la boca del zócalo: si se cruza, su cuerpo pasa a vidrio
      // (el enchufe queda sólido). Solo se enciende, nunca se apaga en el mismo vuelo: sin parpadeo.
      if (inc.phase === 'fly' && !inc.judged && !inc.coverGhost && !this.lab) {
        inc._coverT = (inc._coverT || 0) - dt;
        if (inc._coverT <= 0 && inc.mesh.scale.x > 0.5) {
          inc._coverT = 0.08;
          const s = sock.s || 1;
          if (incomingCover(this.stage.camera, this.chain.group, sock.pos, CONNECTOR.tipR * s, inc.mesh, s, inc.depth / s) >= 0.2) {
            inc.coverGhost = true;
            if (this.level) this.level.setGhost(inc.mesh, true, sock.pattern, s, !!sock.virtual, true, 0.22);
            else if (this.inf2on) this.inf2.ghostIncoming(inc.mesh, sock.pattern, true);
          }
        }
      }
      if (this.level && inc.phase === 'fly' && !inc.judged) {
        const k = inc.flightK ?? 1;
        const holdZ = captureZ + 0.26 * k;
        if (inc.z <= holdZ) {
          inc.t -= dt; // el vuelo no avanza mientras espera
          if (this.level.live && this.level.step) this.level.live.prepSlam(inc, this.level.step.id); // el mazo se prepara
          inc.wait = (inc.wait || 0) + dt;
          const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
          const was = !!inc.ready;
          inc.ready = al.absError <= inc.perfectTol;
          // Sin imán: la pieza gira libre (no se acomoda sola en el verde). Al entrar en la
          // tolerancia solo suena un tic de retén y se arrima un poco a la boca; entra con el toque.
          if (inc.ready && !was) { this.audio.detent(); haptic(6); }
          // flota apenas; alineada se queda quieta y "late" (señal sutil, junto con el borde verde)
          inc.readyK = Math.min(1, Math.max(0, (inc.readyK || 0) + (inc.ready ? dt : -dt) * 7));
          inc.z = holdZ - F_MAG.approach * k * inc.readyK + Math.sin(inc.wait * 2.6) * 0.035 * k * (1 - inc.readyK);
          const hint = inc.ready && this.levelTapHint();
          if (hint !== !!inc.hintOn) { inc.hintOn = hint; this.ui.hint(hint ? 'Tocá para encastrar' : null, 'tap'); }
        }
      }
      if (dt > 0) inc.vel = Math.max(0, (prevZ - inc.z) / dt);
      if (!inc.judged && inc.z <= captureZ) this.capture(inc, socket);
      if (inc.judged) {
        // el chaflán termina de alinear la pieza ANTES de que la punta entre: así nunca se
        // atraviesa con la pared, entra exactamente en el eje
        const k = Math.min(1, Math.max(0, (inc.captureFrom - inc.z) / Math.max(1e-4, inc.captureFrom - contactZ)));
        if (inc.result !== 'miss') {
          const e = k * k * (3 - 2 * k);
          if (this.lab) {
            const jitter = inc.result === 'good' ? Math.sin(inc.t * 95) * 2.2 * (1 - k) : 0;
            inc.angle = inc.fromAngle + wrapDeg(inc.targetAngle - inc.fromAngle) * e + jitter;
          } else {
            // fluido: gira parejo hasta la ranura y se pasa apenas (lo desanda al entrar)
            inc.angle = inc.fromAngle + (wrapDeg(inc.targetAngle - inc.fromAngle) + inc.settle) * e;
          }
        }
        if (f.done || inc.z <= contactZ) {
          inc.z = contactZ;
          if (inc.result === 'miss') this.miss(inc);
          else this.beginInsert(inc);
        }
      }
    } else if (inc.phase === 'insert') {
      inc.it += dt * (this.lab ? 1 : this.contactSlowmo(inc.it / inc.insertTime));
      const k = Math.min(1, inc.it / inc.insertTime);
      inc.z = this.insertCurve(inc, k);
      // se acomoda: desanda el pasito de más mientras los dientes entran en las ranuras
      const u = Math.min(1, k / FEEL_LV.settleUntil);
      inc.angle = inc.targetAngle + (inc.settle || 0) * (1 - u * u * (3 - 2 * u));
      if (k >= 1) this.seat(inc);
    }

    // la estructura puede girar sola (objetivo móvil) mientras la pieza vuela
    if (this.incoming && !inc.judged) this.chain.roll += inc.structureSpin * dt;

    if (this.incoming) {
      const sp = this.socketInfo(inc.host).pos;
      inc.mesh.position.set(sp.x, sp.y, sp.z + inc.z);
      inc.mesh.rotation.set(0, 0, -inc.angle * D2R);
    }
  }

  /** Veredicto en el punto de captura (a captureDist de la boca del zócalo). */
  capture(inc, socket) {
    const delta = inc.angle - socket;
    const al = alignment(inc.spec.plugPattern, delta, inc.spec.fitStep, inc.spec.free);
    const result = classify(al.absError, inc.perfectTol, inc.goodTol);
    inc.judged = true;
    inc.result = result;
    inc.error = al.error;
    inc.targetAngle = socket + al.sym;
    inc.fromAngle = inc.angle;
    inc.captureFrom = inc.z;
    // el pasito de más va en el sentido en que venía girando (si venía quieta, en el del ajuste)
    const dir = Math.sign(wrapDeg(inc.targetAngle - inc.angle)) || 1;
    inc.settle = this.lab || result === 'miss' ? 0 : dir * FEEL_LV.settleTwist;
    this.lastContact = { result, error: al.error, perfectTol: inc.perfectTol, goodTol: inc.goodTol, pattern: inc.spec.plugPattern };
    // UN SOLO ENCASTRE: toda pieza que entra (PERFECT o GOOD) se acomoda raspando y entra lenta,
    // como el GOOD de antes, que era el más satisfactorio. Cambian solo el texto, el combo y las
    // chispas (marcan el GOOD). El banco de pruebas conserva la diferencia.
    const unified = !this.lab && result !== 'miss';
    if (unified) { this.audio.glide(0.16); haptic(14); }
    if (result === 'good' && this.lab) {
      this.audio.scrape(0.16);
      haptic(14);
      const { slots } = PATTERNS[inc.spec.plugPattern];
      const at = this.groupToRig(this.socketInfo(inc.host).pos).add(this._v.set(0, 0, 0.04));
      this.fx.sparks(at, slots.map((s) => s - inc.angle), 0.8);
    }
  }

  /** z de la cara trasera durante la inserción. k: 0..1. Desde PLUG_DEPTH (boca) hasta 0 (caras juntas). */
  insertCurve(inc, k) {
    const D = inc.depth;
    const curve = CONFIG.feel.insertCurve;
    if (curve === 'linear') return D * (1 - k);
    if (curve === 'easeOut') return D * Math.pow(1 - k, 3);
    // Hermite: entra con la velocidad que traía (sin saltos) y frena hasta endSpeed justo al tocar
    const k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * D + (k3 - 2 * k2 + k) * inc.m0 + (k3 - k2) * inc.m1;
  }

  beginInsert(inc) {
    const D = inc.depth;
    const fe = CONFIG.feel;
    // un solo encastre: siempre la misma velocidad de entrada (la lenta del GOOD), toque o no
    const v0 = this.lab ? Math.max(1.2, inc.vel) * (inc.result === 'good' ? 0.45 : 1) : 1.2 * 0.45;
    const v1 = v0 * fe.endSpeed;
    let T = (2 * D) / (v0 + v1) * fe.insertStretch;
    // la pieza entra más despacio, para que se vea cómo encaja (niveles e infinito; el banco de
    // pruebas conserva sus valores de siempre)
    const lvK = this.lab ? 1 : FEEL_LV.insertK;
    T = Math.min(fe.insertMax * lvK, Math.max(fe.insertMin * lvK * (inc.slammed && this.lab ? 0.75 : 1), T * lvK));
    inc.insertTime = T;
    // tangentes de Hermite acotadas (Fritsch–Carlson) => monótona: nunca se pasa del fondo
    inc.m0 = -Math.min(v0 * T, 2.9 * D);
    inc.m1 = -Math.min(v1 * T, 2.9 * D);
    inc.v1 = -inc.m1 / T;
    inc.phase = 'insert';
    inc.it = 0;
    inc.angle = inc.targetAngle;
    // el final de la inserción pasa en cámara lenta; el sonido dura lo que dura en realidad
    let Treal = T;
    if (!this.lab) {
      let acc = 0;
      for (let i = 0; i < 40; i++) acc += 1 / this.contactSlowmo((i + 0.5) / 40);
      Treal = T * acc / 40;
      this.audio.air(Treal);
    }
    this.music?.snapAt(Treal);
    this.audio.engage(Treal, this.lab ? { good: inc.result === 'good', power: inc.slammed ? 1.3 : 1 } : { good: true, power: 1 });
  }

  /** Velocidad de la inserción según el avance k (0..1): 1, y frena hasta FEEL_LV.slowmo al final. */
  contactSlowmo(k) {
    const F = FEEL_LV;
    if (k <= F.slowFrom) return 1;
    const u = Math.min(1, (k - F.slowFrom) / (1 - F.slowFrom));
    const e = u * u * (3 - 2 * u);
    return 1 + (F.slowmo - 1) * e;
  }

  seat(inc) {
    const run = this.run;
    // los niveles no tienen puntos ni combos (son para armar tranquilo): el combo solo cuenta en el Infinito
    const lv = !!this.level;
    // clavada exacta (solo infinito): entró casi sin error -> nota especial, destello y +50 %
    const exact = !this.lab && !lv && !this.tut && inc.result === 'perfect' && Math.abs(inc.error ?? 99) <= CONFIG.scoring.exactDeg;
    const out = applyResult(run, inc.result, { slammed: inc.slammed, exact, mult: this.lab || lv || this.tut ? 1 : this.od.points });
    if (!this.lab && !lv && !this.tut) this.od.seat(inc.result, exact);
    if (this.tracking()) this.profile.seat(inc.result, !!inc.slammed, lv ? 0 : run.combo, !lv);
    let piece = null;
    // lugar de la unión ANTES de que la estructura pase al zócalo siguiente
    const sk = this.socketInfo(inc.host);
    const seam = this.groupToRig(sk.pos).add(this._v.set(0, 0, 0.02)).clone();
    // el aro abraza el borde de la pieza (no la boca, que la pieza tapa)
    const tipR = CONNECTOR_TIP_R * (sk.s || 1);
    const partR = (inc.mesh.userData.part?.radius || 0) * inc.mesh.scale.x;
    const seamR = Math.min(tipR * 3, Math.max(tipR * 1.25, partR));
    if (this.level) {
      this.incoming = null;
      this.level.seat(inc);
      this.seatFlourish(inc, seam, seamR);
    } else if (this.inf2on) {
      // máquina 3D: la pieza pasa a ser parte de la máquina (y la máquina va al zócalo siguiente)
      this.inf2.seated(inc);
    } else if (inc.host) {
      // eje lateral: la pieza pasa a ser hija de su placa (queda rígida con ella para siempre)
      inc.mesh.position.copy(this.socketInfo(inc.host).pos);
      inc.mesh.rotation.set(0, 0, -inc.targetAngle * D2R);
      inc.mesh.scale.setScalar(1);
      inc.host.part.mesh.attach(inc.mesh);
    } else piece = this.chain.attach(inc.mesh, inc.spec, inc.targetAngle);
    // infinito: el mismo remate que en los niveles (la columna ya tiene su propio aplastamiento)
    if (!this.level && !this.lab) this.seatFlourish(inc, seam, seamR, { squash: false });
    if (!this.useMachine && !this.level && !this.inf2on) {
      this.prevPatterns.push(inc.spec.collarPattern);
      if (this.prevPatterns.length > 4) this.prevPatterns.shift();
    }
    this.incoming = null;
    const built = this.useMachine ? this.machine.seated(inc.mesh, inc.spec, piece) : null;
    const fe = CONFIG.feel;
    const perfect = inc.result === 'perfect';
    // asentamiento a presión: el conjunto entero cede un poco con la energía del golpe y vuelve
    this.chain.impact(fe.pushback * (0.5 + Math.min(2.5, inc.v1 || 1) * 0.5) * (perfect ? 1 : 0.6) * (this.level ? Math.min(1, this.stage.zoom) : 1));
    this.chain.squashVel += fe.squash * (perfect ? 1 : 0.5) * (inc.slammed ? 1.3 : 1);
    if (this.lab) this.freeze = perfect ? fe.hitstopPerfect * (inc.slammed ? 1.4 : 1) : 0.015; // si no: seatFlourish
    const c = lv ? 0 : run.combo;
    if (this.lab) this.audio.clack(perfect ? c : 0, inc.slammed ? 1.3 : 1, perfect);
    else this.audio.clack(perfect ? c : 0, 1, true); // mismo golpe siempre (la nota de combo premia solo en el Infinito)
    if (this.lab) haptic(perfect ? (inc.slammed ? 16 : 10) : 6);
    this.stage.camKick = this.lab ? (perfect ? -0.12 - (inc.slammed ? 0.06 : 0) : -0.05) : -0.08;
    // sin cartel: el encastre se celebra con la animación (seatFlourish); el fondo late igual en todos
    if (!this.lab) this.stage.env.pulse(perfect && c >= 10 ? 1.4 : 1);
    if (!this.lab) { if (perfect && c >= 10 && c % 5 === 0) this.ui.flash('combo'); }
    else if (perfect) {
      const label = inc.slammed ? 'SNAP!' : 'PERFECT';
      if (!this.lab) this.ui.pop(c >= 2 ? `${label} ×${multiplier(c)}` : label, inc.slammed ? 'snap' : 'perfect');
      if (!this.lab && c >= 10 && c % 5 === 0) this.ui.flash('combo');
    }
    if (this.lab) this.lab.onSeat(inc);
    if (out.lifeGained) {
      this.audio.life();
      this.ui.setLives(run.lives, run.mode.lives);
      this.ui.bumpLives();
    }
    if (!lv) {
      this.ui.setScore(run.score);
      this.ui.setPieces(run.pieces);
      this.ui.setCombo(run.combo);
      this.stage.env.setCombo(run.combo); this.drive.setCombo(run.combo);
    }
    if (!this.lab && !lv && !this.tut) this.rachaFeedback(out);

    if (!this.lab && !this.level && run.pieces % 10 === 0) {
      this.audio.milestone();
      this.stage.setSky(Math.floor(run.pieces / 10));
    }
    // enseñar el toque cuando ya domina el giro
    if (!this.lab && !this.level && this.hintStage === 1 && run.pieces >= 3 && !this.usedSlam) {
      this.hintStage = 2;
      this.ui.hint('Tocá para clavarla ya ⚡');
      setTimeout(() => { if (this.hintStage === 2) { this.hintStage = 3; this.ui.hint(null); } }, 4200);
    }
    this.spawnTimer = this.lab ? this.lab.gap : 0.06; // la siguiente ya viene: continuidad
    if (this.level) { this.spawnTimer = 0.12; this.updateLevelHud(); }
    if (this.tut) this.tut.onSeat(inc);
    if (built) {
      if (built.completed) this.moduleCompleted(built.module);
      // si la próxima va en otro lugar, la cámara llega antes que la pieza
      else if ((this.machine.host() || null) !== null || inc.host) this.spawnTimer = 0.34;
    }
    this.updateSocketVisuals(true);
  }

  /**
   * Remate del encastre (niveles e infinito), tranquilo. Una pausa mínima, la pieza se asienta con un rebote
   * suave, golpe grave bajito, mini zoom y un brillo de sellado. Sin anillos ni partículas.
   * (seam/r quedan por si se quiere volver a un efecto en la unión.)
   */
  seatFlourish(inc, seam, r, { squash = true } = {}) {
    const perfect = true; // un solo encastre: el remate es igual para PERFECT y GOOD
    const F = FEEL_LV;
    this.freeze = perfect ? F.hitstop : F.hitstop * 0.5;
    if (squash) this.squashes.push({ mesh: inc.mesh, base: inc.mesh.scale.clone(), t: 0, dur: F.squashDur, amt: perfect ? F.squash : F.squash * 0.5 });
    haptic(perfect ? [8, 30, 5] : [6]);
    this.audio.seatThunk(perfect ? 0.75 : 0.5);
    this.stage.camFovKick -= perfect ? F.fovPunch : F.fovPunch * 0.4; // mini zoom hacia la unión
    if (!perfect) return;
    this.sealGlow(inc.mesh);
    // un aro fino de luz que se cierra sobre la unión (hacia adentro, no una onda que se expande)
    if (seam && r > 0 && F.seamLight > 0) {
      this.fx.ring(seam, { color: FEEL_LV.seamColor, from: r * 1.32, to: r * 1.02, dur: F.seamLightDur, opacity: F.seamLight, solid: true, soft: true });
    }
  }

  /** La pieza recién sellada brilla un instante (materiales propios, después vuelven los de siempre). */
  sealGlow(root) {
    const list = [];
    root.traverse((o) => {
      if (!o.isMesh || !o.material || Array.isArray(o.material) || !('emissive' in o.material)) return;
      const orig = o.material;
      const m = orig.clone();
      m.emissive = new THREE.Color(0xffffff);
      m.emissiveIntensity = 0;
      o.material = m;
      list.push({ o, orig, m, base: orig.emissiveIntensity || 0 });
    });
    if (list.length) this.glows.push({ list, t: 0, dur: FEEL_LV.glowDur });
  }

  updateGlows(dt) {
    for (let i = this.glows.length - 1; i >= 0; i--) {
      const g = this.glows[i];
      g.t += dt;
      const u = Math.min(1, g.t / g.dur);
      const rise = Math.min(1, g.t / FEEL_LV.glowRise);
      const a = rise * rise * (3 - 2 * rise) * Math.pow(1 - u, 2) * FEEL_LV.glow;
      for (const x of g.list) x.m.emissiveIntensity = a;
      if (u >= 1) {
        for (const x of g.list) {
          if (x.o.material === x.m) x.o.material = x.orig;
          // (Infinito V2) si justo estaba translúcida por oclusión, el original que guarda es el del brillo
          else if (x.o.userData.ghostBase === x.m) x.o.userData.ghostBase = x.orig;
          x.m.dispose();
        }
        this.glows.splice(i, 1);
      }
    }
  }

  updateSquashes(dt) {
    for (let i = this.squashes.length - 1; i >= 0; i--) {
      const q = this.squashes[i];
      q.t += dt;
      const u = Math.min(1, q.t / q.dur);
      // golpe seco y vuelta elástica: aplasta en el eje de montaje y ensancha apenas
      const e = Math.sin(u * Math.PI * 1.5) * Math.pow(1 - u, 1.6) * q.amt; // un solo rebote suave
      q.mesh.scale.set(q.base.x * (1 + e * 0.5), q.base.y * (1 + e * 0.5), q.base.z * (1 - e));
      if (u >= 1) { q.mesh.scale.copy(q.base); this.squashes.splice(i, 1); }
    }
  }

  /** Módulo terminado: arranca su mecanismo y la cámara lo muestra entero un momento. */
  moduleCompleted(mod) {
    const frame = mod.parts.frame.mesh;
    const c = new THREE.Vector3();
    const local = new THREE.Vector3(0, 0, 0.9);
    this.stage.startReveal(() => frame.localToWorld(c.copy(local)), { dur: 1.7, zoom: 1.32, orbit: 0.2 });
    // cierre del módulo (como el pasaje entre conjuntos de los niveles): "tuc" de guardado (salvo
    // que ya suene el de cada 10 piezas) y la pieza siguiente sale cuando la cámara ya volvió
    if (this.run.pieces % 10 !== 0) this.audio.stored?.();
    this.spawnTimer = 1.9;
    this.lastModuleAt = this.time;
  }

  miss(inc) {
    const run = this.run;
    const out = this.lab || this.tut ? { gameOver: false } : applyResult(run, 'miss'); // en el tutorial no se pierden vidas
    if (!this.lab && !this.level && !this.tut) this.od.seat('miss');
    if (this.tracking()) this.profile.miss();
    this.incoming = null;
    // rebote físico: la punta del enchufe pega contra la cara del zócalo, sale despedida y cae
    this.rig.attach(inc.mesh);
    const side = Math.sign(inc.error) || 1;
    const f = {
      mesh: inc.mesh,
      keep: !!inc.keep,
      v: new THREE.Vector3(side * (1.2 + Math.random()), 0, 3.2).addScaledVector(this.stage.localGravity, -(2.4 + Math.random())),
      w: new THREE.Vector3(-2.5 - Math.random() * 2, side * 2, side * -3),
      t: 0,
    };
    // en coordenadas del rig: el eje es +Z del rig
    this.falling.push(f);
    this.freeze = CONFIG.feel.hitstopMiss;
    this.chain.shake(1);
    this.chain.impact(0.5);
    this.audio.miss();
    haptic([30, 30, 30]);
    this.fx.burst('miss', this.groupToRig(this.socketInfo(inc.host).pos).add(this._v.set(0, 0, 0.1)), []);
    if (!this.lab) {
      this.ui.pop('MISS', 'miss');
      this.ui.flash('miss');
      this.ui.setLives(run.lives, run.mode.lives);
      this.ui.setCombo(0);
      this.stage.env.setCombo(0); this.drive.setCombo(0);
    } else this.lab.onMiss(inc);
    this.lastMissAt = this.time;
    if (this.tut) this.tut.onMiss(inc);
    if (out.gameOver) {
      this.state = 'dying';
      this.dyingT = 0;
    } else {
      this.breather = true; // la siguiente es más amable: perder no encadena errores
      this.spawnTimer = this.lab ? this.lab.gap + 0.3 : 0.42;
      if (this.level) this.spawnTimer = inc.keep ? 0.9 : 0.5;
    }
    this.updateSocketVisuals(true);
  }

  updateFalling(dt) {
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      f.v.addScaledVector(this.stage.localGravity, 16 * dt);
      f.mesh.position.addScaledVector(f.v, dt);
      f.mesh.rotation.x += f.w.x * dt;
      f.mesh.rotation.y += f.w.y * dt;
      f.mesh.rotation.z += f.w.z * dt;
      if (f.t > 1.6) {
        f.mesh.removeFromParent();
        if (!f.keep) disposeTree(f.mesh);
        this.falling.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------------ brillo del zócalo
  updateSocketVisuals(rebuild = false) {
    if (!this.chain.front && !this.level && !this.inf2on) return;
    const sk = this.socketInfo();
    const key = this.level ? sk.key : sk.pattern;
    if (rebuild && key !== this.rimKey) {
      this.rim.geometry.dispose();
      this.rim.geometry = this.level ? this.level.rimGeometry(sk) : buildSocketRimGeometry(key);
      this.rimKey = key;
      this.hole.geometry.dispose();
      this.hole.geometry = this.level && !sk.virtual && PATTERNS[sk.pattern] ? holeGeometry(sk.pattern) : new THREE.BufferGeometry();
    }
  }

  animateGuides(dt) {
    if (this.state === 'audiolab') return; // el Audio Lab maneja su propio brillo
    const inc = this.incoming;
    if (!this.chain.front && !this.level && !this.inf2on) return;
    const sk = this.socketInfo();
    const socket = sk.angle;
    // apoyado sobre la cara del zócalo activo (mismo grupo que la estructura)
    this.rim.position.set(sk.pos.x, sk.pos.y, sk.pos.z + 0.003);
    this.rim.rotation.set(0, 0, -socket * D2R);
    this.rim.scale.setScalar(this.level && !sk.virtual ? sk.s : 1);
    // en los niveles el brillo de la boca se dibuja siempre encima: nunca queda escondido
    this.rimMat.depthTest = !this.level;
    this.rim.renderOrder = this.level ? 20 : 4;
    let target = 0, color = 0x1ee8b6, snap = false;
    if (inc && this.state === 'playing' && CONFIG.feel.rimGlow) {
      if (!inc.judged) {
        const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
        // El borde está ROJO mientras la pieza NO entra, AMARILLO si entra a la fuerza y VERDE (menta) si calza justo.
        // Girando rápido la ventana de alineación dura 1 o 2 fotogramas: si el error cambió de
        // signo sin dar la vuelta, la pieza PASÓ por la alineación entre dos fotogramas. En los
        // dos casos el verde se enciende de golpe y se sostiene un instante para que se lea.
        const prev = inc._prevErr;
        inc._prevErr = al.error;
        const crossed = prev !== undefined && prev * al.error < 0 && Math.abs(prev - al.error) < 45;
        if (al.absError <= inc.perfectTol || crossed) inc._alignHold = 0.12;
        if (inc._alignHold > 0) { inc._alignHold -= dt; target = 0.95; snap = true; }
        // AMARILLO: todavía no calza justo pero entra a la fuerza (encastre "bien", no perfecto)
        else if (al.absError <= inc.goodTol) { target = 0.92; color = RIM_FORCED; snap = true; }
        else { target = 0.9; color = 0xff3b55; }
      } else if (inc.result === 'perfect' && inc.phase !== 'insert') target = 0.95;
      else if (inc.result === 'good' && inc.phase !== 'insert') { target = 0.92; color = RIM_FORCED; }
    }
    // tutorial: el zócalo late suave para mostrar adónde va la pieza
    if (this.tut && this.tut.rimHint && inc && !inc.judged && target === 0 && this.state === 'playing') { target = 0.14 + 0.1 * Math.sin(this.time * 5); snap = false; }
    // el color cambia en el mismo fotograma que el estado (rojo <-> verde sin pasar por apagado)
    if (target > 0 && this.rimColor !== color) { this.rimColor = color; this.rimMat.color.setHex(color); }
    // cambios instantáneos (antes subía en ~0.1 s y girando nunca llegaba a verse); el resto, suave
    if (snap) this.rimMat.opacity = target;
    else if (target >= 0.85 && target > this.rimMat.opacity) this.rimMat.opacity = target;
    else this.rimMat.opacity += (target - this.rimMat.opacity) * Math.min(1, dt * (target > this.rimMat.opacity ? 16 : 14));
    this.rim.visible = this.rimMat.opacity > 0.01;
    // agujero dibujado (boca tapada): mientras la pieza vuela; al entrar lo tapa el enchufe
    // (también antes de que salga la pieza: el zócalo se ve desde que la cámara llega a él)
    const showHole = !!this.level && !sk.virtual && (!inc || !inc.judged) && this.state === 'playing' && this.level.phase === 'build' && this.level.socketCovered();
    this.hole.visible = showHole;
    if (showHole) {
      let z = sk.pos.z;
      const at = this.level._covAt;
      if (at) { this.chain.group.updateWorldMatrix(true, false); z = Math.max(z, this.chain.group.worldToLocal(at.clone()).z); }
      this.hole.position.set(sk.pos.x, sk.pos.y, z + 0.012);
      this.hole.rotation.copy(this.rim.rotation);
      this.hole.scale.setScalar(sk.s || 1);
    }
  }

  // ------------------------------------------------------------------ ayuda "tocá para encastrar"
  /** Se muestra mientras el jugador no haya encastrado unas cuantas piezas tocando en los niveles. */
  levelTapHint() {
    if (this.bot) return false;
    if (this._tapLearned === undefined) {
      try { this._tapLearned = parseInt(localStorage.getItem(TAP_KEY) || '0', 10) || 0; } catch (_) { this._tapLearned = 0; }
    }
    return this._tapLearned < 3;
  }

  levelTapLearned() {
    if (this.bot || this._tapLearned === undefined || this._tapLearned >= 3) return;
    this._tapLearned++;
    try { localStorage.setItem(TAP_KEY, String(this._tapLearned)); } catch (_) { /* sin storage */ }
  }

  // ------------------------------------------------------------------ bot de verificación
  botRotation(inc, dt, socket) {
    if (!this.bot || inc.phase !== 'fly' || inc.judged) return 0;
    const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
    if (inc.t < (this.bot === 'perfect' ? 0.12 : 0.3)) return 0;
    if (inc.botAim === undefined) {
      const tol = inc.perfectTol;
      inc.botAim = this.bot === 'miss' ? inc.goodTol + 6 : this.bot === 'perfect' ? 0 : this.bot === 'human' ? (this.rng() - 0.5) * 2 * tol * 1.25 : (this.rng() - 0.5) * 2 * (inc.goodTol + 8);
    }
    const err = al.error - inc.botAim;
    const maxStep = 420 * dt;
    return -Math.sign(err) * Math.min(Math.abs(err), maxStep);
  }

  botTap(inc, socket) {
    if (this.bot && this.level && inc.wait && inc.phase === 'fly' && !inc.judged && inc.botAim !== undefined) {
      const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
      return (inc.ready || Math.abs(al.error - inc.botAim) < 0.5) && inc.wait > 0.15; // alineada para tocar
    }
    if (!this.bot || this.bot === 'sloppy' || this.bot === 'miss' || inc.phase !== 'fly' || inc.judged || inc.botAim === undefined) return false;
    const al = alignment(inc.spec.plugPattern, inc.angle - socket, inc.spec.fitStep, inc.spec.free);
    return Math.abs(al.error - inc.botAim) < 0.5 && inc.t > inc.approach * 0.35 && this.rng() < 0.08;
  }

  // ------------------------------------------------------------------ bucle
  /** ¿Lo que pasa ahora cuenta para el perfil? (no el banco de pruebas, el tutorial ni el Audio Lab) */
  tracking() {
    return !!this.profile && !!this.run && !this.lab && !this.tut && this.state !== 'audiolab';
  }

  update(rawDt) {
    if (this.paused) return;
    const ts = this.timeScale || 1;
    const dt = Math.min(rawDt, 1 / 30) * ts;
    this.time += dt;
    this.stats.frames++;
    this.stats.fpsAvg += ((1 / Math.max(rawDt, 1e-3)) - this.stats.fpsAvg) * 0.02;

    let gdt = dt;
    if (this.lab) {
      // banco de pruebas: último fotograma congelado hasta tocar
      if (this.labHold && this.input.consumeTap()) this.labHold = false;
      if (this.lab.panel && this._holdShown !== !!this.labHold) { this._holdShown = !!this.labHold; this.lab.panel.root.classList.toggle('hold', this._holdShown); }
    }
    if (this.labHold) gdt = 0;
    if (this.freeze > 0) {
      this.freeze -= dt;
      gdt = 0;
    }

    if (this.state === 'audiolab') {
      this.audioLab.update(dt);
    } else if (this.state === 'menu') {
      if (this.menuShow) this.menuShow.update(rawDt);
    } else if (this.state === 'playing') {
      if (this.tracking()) this.profile.tick(Math.min(rawDt, 0.25));
      if (!this.incoming && !this.planOpen && (!this.level || this.level.canSpawn()) && !(this.tut && this.tut.blockSpawn) && (!this.inf2on || this.inf2.canSpawn())) {
        this.spawnTimer -= gdt;
        if (this.spawnTimer <= 0) this.spawn();
      }
      this.updateIncoming(gdt);
    } else if (this.state === 'dying') {
      this.dyingT += dt;
      if (this.dyingT > 0.7) this.gameOver();
    } else if (this.state === 'collapse') {
      this.collapseT += dt;
      for (const p of this.chain.pieces) {
        const m = p.mesh;
        m.userData.v.addScaledVector(this.stage.localGravity, 18 * dt);
        m.position.addScaledVector(m.userData.v, dt);
        m.rotation.x += m.userData.w.x * dt;
        m.rotation.y += m.userData.w.y * dt;
      }
      if (this.collapseT > 0.55) this.start();
    }

    this.updateFalling(gdt);
    const ch = this.chain;
    if (this.state !== 'collapse') ch.update(gdt, { cullTail: this.state !== 'over' });
    if (this.level) {
      // niebla según la distancia de cámara (las máquinas grandes alejan la cámara)
      const fog = this.scene.fog, cine = this.stage.camMode === 'cine';
      const z = this.stage.zoom;
      fog.near += ((cine ? 140 : 26 * z) - fog.near) * Math.min(1, dt * 3);
      fog.far += ((cine ? 320 : 80 * z) - fog.far) * Math.min(1, dt * 3);
      const was = this.level.phase;
      this.level.update(gdt);
      if (was !== this.level.phase) { this.updateLevelHud(); this.updateSocketVisuals(true); }
    }
    if (this.machineOn) {
      // Infinito: la cola que ya no se dibuja se libera (geometrías y módulos viejos) en vez de
      // quedar oculta para siempre en la escena
      if (!this.level && !this.lab && this.state === 'playing' && ch.trimTail(ch.maxVisible + 6)) this.machine.prune();
      this.machine.update(gdt);
      // la cámara de encastre se corre hasta el zócalo activo (en la columna no se mueve)
      const fo = this.stage.focusOffset;
      const sk = this.state === 'playing' ? this.socketInfo() : null;
      if (sk && sk.host) {
        const a = this.groupToRig(sk.pos).applyQuaternion(this.stage.rig.quaternion);
        const b = this.groupToRig(this._v.set(0, 0, ch.shift)).applyQuaternion(this.stage.rig.quaternion);
        fo.copy(a).sub(b);
      } else fo.set(0, 0, 0);
    }
    if (this.inf2on) {
      this.inf2.update(gdt, this.state === 'playing' ? this.incoming : null);
      if (this.state === 'over') this.inf2.finalView(this.time - (this.overAt || 0));
    }
    // racha: activa en el Infinito (también mientras se muestra el final, para que baje suave)
    this.od.update(gdt, !!this.run && !this.level && !this.lab && !this.tut && this.state === 'playing');
    this.drive.update(gdt, !!this.run && !this.level && !this.lab && !this.tut && ['playing', 'dying', 'over'].includes(this.state) && (this.state === 'playing' || this.drive.level > 0.02));
    this.fx.update(gdt);
    this.updateSquashes(gdt);
    this.updateGlows(gdt);
    this.animateGuides(dt);
    this.socketCam.update(dt);

    const speed = this.run && this.state === 'playing' ? Math.min(1, this.run.momentum / CONFIG.momentum.max * 0.8 + Math.min(this.run.pieces, 120) / 300) : 0.1;
    const inc = this.incoming;
    const focus = inc && this.state === 'playing' ? 1 - Math.min(1, Math.max(0, (inc.z - inc.depth) / (inc.spawnZ - inc.depth))) : 0;
    this.stage.focus += (focus - this.stage.focus) * Math.min(1, dt * 6);
    this.stage.update(dt, this.time, speed, { length: ch.length + ch.recoil * 0 });
    this.ui.update(dt);
  }

  /** Estado legible para verificación automática. */
  debugState() {
    return {
      state: this.state,
      seed: this.seed,
      pieces: this.chain.pieces.length,
      run: this.run ? { ...this.run, mode: this.run.mode.id } : null,
      incoming: this.incoming ? { t: this.incoming.t, phase: this.incoming.phase, judged: this.incoming.judged, result: this.incoming.result, z: this.incoming.z, angle: this.incoming.angle, pattern: this.incoming.spec.plugPattern, wait: this.incoming.wait || 0, ready: !!this.incoming.ready } : null,
      lastContact: this.lastContact || null,
      fps: Math.round(this.stats.fpsAvg),
      machine: this.machineOn ? this.machine.debug() : null,
      inf2: this.inf2on ? this.inf2.debug() : null,
      level: this.level ? this.level.debug() : null,
      drawCalls: this.stage.renderer.info.render.calls,
      triangles: this.stage.renderer.info.render.triangles,
    };
  }
}
