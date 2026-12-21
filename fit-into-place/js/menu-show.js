// VITRINA DEL MENÚ PRINCIPAL: en vez de la estructura de piezas sueltas girando, la portada muestra
// máquinas reales de los niveles, armándose solas sobre el fondo "Estudio" de su taller.
//
//   · Primero la que te importa: la que tenés a medio armar (CONTINUAR) o, si no, la próxima que
//     te toca. Después una vuelta por los talleres (una máquina de cada uno) y las que ya armaste.
//   · Cada máquina entra desarmada por conjuntos y se encastra sola (el desarmado del museo, con
//     las direcciones reales de cada unión), después gira despacio con sus mecanismos andando.
//   · El fondo es el estudio del taller de esa máquina (solo CSS, 0 draw calls) y cruza suave.
//
// No escribe nada en localStorage: solo lee el avance para elegir qué mostrar y qué decir.

import * as THREE from 'three';
import { Level, loadProgress } from './level.js';
import { WORKSHOPS, locate, projectSlots } from './campaign.js';
import { studioOf, studioCss, studioHorizon } from './studios.js';

const $ = (id) => document.getElementById(id);
// una máquina vistosa de cada taller (ids de nivel). Si algún id no existe se saltea.
const FEATURED = {
  carpinteria: ['carp-mecedora', 'carp-silla'],
  metal: ['metal-prensa-mecanica', 'metal-mini-torno'],
  electronica: ['elec-radio', 'elec-pc'],
  electrodomesticos: ['apl-lavarropas', 'apl-licuadora'],
  mecanica: ['mec-bicicleta', 'mec-auto-rc'],
  avanzada: ['v8', 'turbine'],
};
const SHOW = 9.5; // segundos que queda cada máquina
const ASSEMBLE_AT = 0.45; // cuándo arranca a encastrarse sola
const FADE = 0.45;

export class MenuShow {
  constructor(game) {
    this.game = game;
    this.L = null;
    this.list = [];
    this.i = 0;
    this.t = 0;
    this.on = false;
    this.phase = 'idle';
    this.yaw = -28;
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  // ------------------------------------------------------------ lista
  /** Qué mostrar y en qué orden (solo lectura del avance). */
  playlist() {
    const progress = loadProgress();
    const out = [];
    const seen = new Set();
    const add = (def, kind) => { if (!def || seen.has(def.id)) return; seen.add(def.id); out.push({ def, kind }); };
    const cont = this.game.ui.continueTarget(progress);
    if (cont) add(cont, 'cont');
    else {
      // la próxima que te toca: el primer proyecto sin terminar de un taller abierto
      for (const ws of WORKSHOPS) {
        const s = projectSlots(ws, progress).find((x) => x.def && (x.state === 'new' || x.state === 'prog'));
        if (s) { add(s.def, 'next'); break; }
      }
    }
    // una de cada taller (alternando entre dos candidatas según el día, para que no sea siempre igual)
    const day = Math.floor(Date.now() / 864e5);
    for (const ws of WORKSHOPS) {
      const ids = FEATURED[ws.id] || [];
      const pick = ids.map((id) => ws.projects.find((d) => d.id === id)).filter(Boolean);
      const def = pick.length ? pick[day % pick.length] : ws.projects[ws.projects.length - 1];
      add(def, progress[def?.id]?.completed ? 'done' : 'feat');
    }
    // las que ya armaste, al final
    for (const ws of WORKSHOPS) for (const d of ws.projects) if (progress[d.id]?.completed) add(d, 'done');
    return out;
  }

  // ------------------------------------------------------------ ciclo
  start() {
    const g = this.game;
    this.on = true;
    // sin "Fondo animado" (Ajustes) o con movimiento reducido: la máquina aparece armada, sin volar
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || g.stage.env?.motion === 0;
    this.list = this.playlist();
    this.i = 0;
    this._saveFog = { near: g.scene.fog.near, far: g.scene.fog.far };
    g.scene.fog.near = 400;
    g.scene.fog.far = 900;
    const env = g.stage.env;
    if (env) { env.root.visible = false; env.near.visible = false; }
    document.body.classList.add('menu-show');
    this._load(0, true);
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this._unload();
    const g = this.game;
    if (this._saveFog) { g.scene.fog.near = this._saveFog.near; g.scene.fog.far = this._saveFog.far; }
    const env = g.stage.env;
    if (env) {
      env.root.visible = true; env.near.visible = true;
      g.stage.envFog = new THREE.Color(env.env.fog);
      g.stage.targetFog = g.stage.envFog.clone();
    }
    document.body.classList.remove('menu-show');
    $('ms-studio').classList.remove('show');
    $('c').style.opacity = '';
  }

  go(d) {
    if (!this.on || !this.list.length) return;
    this._want = (this.i + d + this.list.length) % this.list.length;
    if (this.phase !== 'out') { this.phase = 'out'; this.t = 0; this._explode(); }
  }

  _unload() {
    if (!this.L) return;
    const L = this.L;
    this.L = null;
    try { L.dispose(); } catch (_) { /* ya liberada */ }
    L.work.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
  }

  _load(i, first = false) {
    const g = this.game;
    this._unload();
    this.i = i;
    const item = this.list[i];
    if (!item) return;
    const L = new Level(g, item.def);
    try {
      this._silent(() => { L.buildAll(); L.phase = 'built'; L.enterExplore(); });
    } catch (e) {
      console.warn('vitrina: no se pudo armar', item.def.id, e);
      try { L.dispose(); } catch (_) { /* nada */ }
      this.list.splice(i, 1);
      if (this.list.length) this._load(i % this.list.length, first);
      return;
    }
    this.L = L;
    const mu = L.museum;
    if (mu) {
      mu._audio = () => {}; // en el menú la máquina no zumba
      mu._snap = () => {}; // ni suenan los encastres mientras se arma sola
      mu.measure = () => this._freeZone();
    }
    L.ex.idle = 99;
    L.ex.yaw = this.yaw;
    L.ex.pitch = 14;
    L.ex.zoomMul = window.innerWidth > window.innerHeight ? 1.1 : 0.9; // aire alrededor de la máquina
    L.motorTarget = 0;
    L.motor = 0;
    this.assembled = false;
    if (mu) {
      // encuadre fijo en la máquina armada: las piezas sueltas entran volando desde afuera del cuadro
      // (si el encuadre siguiera a las piezas desarmadas, la cámara se alejaría y volvería)
      const e = L.ex;
      mu.updateCam(e, 1);
      if (e.tc) { e.c.copy(e.tc); e.R = e.tR; if (e.tCyl) e.cyl = { ...e.tCyl }; }
      mu.updateCam = () => {};
      // las máquinas grandes se encastran más rápido (≈3 s en total, sin importar cuántas piezas tengan)
      const n = mu.units ? mu.units.size : 10;
      const sp = Math.max(1, n / 20);
      const after = mu.afterMech.bind(mu);
      mu.afterMech = (dt) => after(this.phase !== 'out' && !this.together ? dt * sp : dt);
    }
    this.together = false;
    // entra desarmada y se encastra sola
    this.explodes = !!mu && mu.tree && mu.tree.children.length > 0 && !this.reduced;
    if (this.explodes) {
      if (item.def.animate) mu._posedOk = true; // recién armada: ya está en su pose de reposo
      mu.setMode(mu.single ? 'asm' : 'groups');
      mu.setAmount(1, true);
    }
    this.phase = 'prep';
    this.shown = 0;
    this.t = 0;
    this._studio(item.def, first);
    $('c').style.opacity = '0';
  }

  _explode() {
    const mu = this.L?.museum;
    if (mu && this.explodes) mu.setAmount(1);
  }

  /** Zona libre entre el logo y los botones (fracciones del alto de la pantalla). */
  _freeZone() {
    const H = window.innerHeight || 1;
    const top = $('ms-top-guard')?.getBoundingClientRect();
    const bot = $('ms-bottom-guard')?.getBoundingClientRect();
    const land = window.innerWidth > window.innerHeight;
    if (land) {
      const dock = document.querySelector('#start .m-dock')?.getBoundingClientRect();
      const W = window.innerWidth || 1;
      return { top: top ? Math.max(0, Math.min(0.5, top.bottom / H * 0.85)) : 0.3, bottom: 0.03, right: dock ? Math.min(0.6, (W - dock.left + 12) / W) : 0.4 };
    }
    return { top: top ? Math.max(0, Math.min(0.6, top.bottom / H)) : 0.25, bottom: bot ? Math.max(0, Math.min(0.6, (H - bot.top) / H)) : 0.4, right: 0 };
  }

  update(dt) {
    if (!this.on || !this.L) return;
    dt = Math.min(dt, 0.05);
    const L = this.L, mu = L.museum;
    this.t += dt;
    const c = $('c');
    if (this.phase === 'prep') {
      // el desarmado se calcula de a poco (sin trabar): la máquina aparece cuando ya está separada
      const ready = !this.explodes || (mu.amount === 1 && mu.kG === mu.kGT && mu.kA === mu.kAT);
      if (ready || this.t > 2.5) {
        if (!ready) { mu.setAmount(0, true); this.explodes = false; }
        this.phase = 'in'; this.t = 0;
      }
    } else if (this.phase === 'in') {
      c.style.opacity = Math.min(1, this.t / FADE).toFixed(3);
      if (this.explodes && this.t >= ASSEMBLE_AT && !this.assembled) { mu.setAmount(0); this.assembled = true; }
      if (this.t > FADE) { this.phase = 'show'; }
    } else if (this.phase === 'show') {
      const together = !this.explodes || (mu.kG === 0 && mu.kA === 0);
      this.together = together;
      if (together && L.motorTarget === 0) { L.motorTarget = L.def.exploreMotor ?? 1; L.motorRate = 0.8; }
      if (together) this.shown += dt;
      if ((this.shown > SHOW || this.t > SHOW + 12) && !this.hold) this.go(1);
    } else if (this.phase === 'out') {
      c.style.opacity = Math.max(0, 1 - this.t / FADE).toFixed(3);
      if (this.t >= FADE) { this.yaw = L.ex.yaw; this._load(this._want ?? (this.i + 1) % this.list.length); return; }
    }
    L.ex.idle = 99;
    L.ex.yaw += dt * 11; // gira sola, despacio
    this._silent(() => L.update(dt));
    this._shadow();
  }

  // ------------------------------------------------------------ fondo y cartel
  _studio(def, instant) {
    const at = locate(def.id);
    const wsId = at?.ws.id || 'avanzada';
    const box = $('ms-studio');
    const a = box.children[0], b = box.children[1];
    const front = box.dataset.front === 'b' ? b : a;
    const back = front === a ? b : a;
    if (box.dataset.ws === wsId && !instant) return;
    box.dataset.ws = wsId;
    back.style.background = studioCss(studioOf(wsId) || studioOf('avanzada'));
    back.style.transition = instant ? 'none' : '';
    front.style.transition = instant ? 'none' : '';
    back.style.opacity = '1';
    front.style.opacity = '0';
    box.dataset.front = front === a ? 'b' : 'a';
    box.classList.add('show');
    document.body.dataset.ws = wsId;
    const g = this.game;
    g.stage.envFog = new THREE.Color(studioHorizon(wsId));
    g.stage.targetFog = g.stage.envFog.clone();
  }

  /** En el menú las máquinas no hacen ningún ruido (encastres, clics de mecanismos, zumbidos). */
  _silent(fn) {
    const g = this.game, real = g.audio;
    if (!real) return fn();
    const mute = this._mute || (this._mute = new Proxy(real, { get: (t, k) => (typeof t[k] === 'function' ? () => {} : t[k]) }));
    g.audio = mute;
    try { return fn(); } finally { g.audio = real; }
  }

    /** Sombra de contacto en el piso del estudio, debajo de la máquina. */
  _shadow() {
    const sh = $('ms-shadow');
    const L = this.L;
    if (!sh || !L?.ex) return;
    const cam = this.game.stage.camera;
    const e = L.ex;
    const r = e.cyl ? e.cyl.r : e.R * 0.6, h = e.cyl ? e.cyl.h : e.R * 0.5;
    const p = new THREE.Vector3(e.c.x, e.c.y - h, e.c.z).project(cam);
    const q = new THREE.Vector3(e.c.x + r, e.c.y - h, e.c.z).project(cam);
    const W = window.innerWidth, H = window.innerHeight;
    const x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
    const w = Math.max(60, Math.min(W * 0.95, Math.abs(q.x - p.x) * W * 1.25));
    sh.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - w * 0.09).toFixed(1)}px)`;
    sh.style.width = `${w.toFixed(0)}px`;
    sh.style.height = `${(w * 0.18).toFixed(0)}px`;
    sh.style.opacity = $('c').style.opacity || '1';
  }
}
