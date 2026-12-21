// AUDIO LAB — escuchar y comparar los 10 encastres y los sonidos de rotación.
//
// La demo repite SIEMPRE la misma secuencia ROTACIÓN → ALINEACIÓN → INSERCIÓN → CLACK con
// piezas reales, y el reloj de la animación es el del AudioContext: la imagen muestra lo que
// se está oyendo (se descuenta la latencia de salida), así el CLACK de cada archivo cae justo
// en el fotograma en que las caras se tocan. Cambiar de sonido no cambia la animación.

import * as THREE from 'three';
import { CONFIG } from './config.js';
import { createPieceMesh, PLUG_DEPTH } from './pieces.js';
import { SampleBank, RotationSound, loadManifest } from './sfx.js';
import { haptic } from './audio.js';
import { alignment, wrapDeg } from './connectors.js';

const D2R = Math.PI / 180;
const FAV_KEY = 'snappart.audiolab.fav';
const SPAWN_Z = 3.3;
// guion de la demo (segundos)
const T = { appear: 0.25, rotEnd: 1.45, alignEnd: 1.72, ins: 0.27 };
T.contact = T.alignEnd + T.ins;
T.cycle = T.contact + 1.25;

const ease = (k) => k * k * (3 - 2 * k);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function readFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch (_) { return []; }
}
function writeFavs(list) {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch (_) { /* sin storage */ }
}

export class AudioLab {
  constructor(game) {
    this.game = game;
    this.ready = false;
    this.sel = 0; // sonido elegido para la demo
    this.loop = true;
    this.manual = false;
    this.settings = []; // { volume, pitch } por sonido
    this.favs = new Set(readFavs());
    this.rotVariant = 'carraca';
    this.rotVolume = 1;
    this.cycleStart = null;
    this.mesh = null;
  }

  // ---------------------------------------------------------------- ciclo de vida
  async open() {
    const g = this.game;
    g.audio.unlock();
    const ctx = g.audio.ctx;
    if (!ctx) return;
    this.mount();
    // encuadre: la demo ocupa la mitad de arriba; abajo queda la lista
    const st = g.stage;
    this.savedCam = { look: st.lookAt.clone(), cam: st.baseCamPos.clone() };
    st.lookAt.y -= 2.3;
    st.lookAt.x += 0.3;
    st.baseCamPos.multiplyScalar(1.08);
    this.setStatus('Cargando sonidos…');
    try {
      this.man = this.man || await loadManifest();
      if (!this.bank) {
        this.bank = new SampleBank(ctx, g.audio.master);
        const paths = [...this.man.snaps.map((s) => s.file), ...this.man.rotation.flatMap((r) => [...r.ticks, r.rub])];
        await this.bank.load(paths);
        this.settings = this.man.snaps.map(() => ({ volume: 1, pitch: 0 }));
        this.rot = new RotationSound(this.bank, this.rotSet());
      }
    } catch (e) {
      this.setStatus('No se pudieron cargar los sonidos: ' + e.message);
      return;
    }
    this.renderList();
    this.setStatus('');
    this.syncButtons();
    this.ready = true;
    this.resetScene();
    this.cycleStart = this.audioNow() + 0.15;
  }

  close() {
    this.ready = false;
    if (this.rot) this.rot.stopRub();
    this.clearIncoming();
    if (this.root) this.root.classList.remove('show');
    if (this.savedCam) {
      this.game.stage.lookAt.copy(this.savedCam.look);
      this.game.stage.baseCamPos.copy(this.savedCam.cam);
      this.savedCam = null;
    }
  }

  rotSet() {
    return this.man.rotation.find((r) => r.name === this.rotVariant) || null;
  }

  /** Tiempo "visible": el del reloj de audio menos la latencia de salida. */
  audioNow() {
    const ctx = this.game.audio.ctx;
    const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    return ctx.currentTime - lat;
  }

  // ---------------------------------------------------------------- escena
  resetScene() {
    const g = this.game;
    const ch = g.chain;
    ch.clear();
    this.clearIncoming();
    const base = { index: 0, kind: 'base', main: 'white', accent: 'sky', plugPattern: null, collarPattern: 'quad', clearance: 13 };
    ch.attach(createPieceMesh(base), base, 0, { animate: false });
    const hub = { index: 1, kind: 'hub', main: 'violet', accent: 'yellow', plugPattern: 'quad', collarPattern: 'quad', clearance: 13 };
    ch.attach(createPieceMesh(hub), hub, 0, { animate: false });
    ch.roll = 0;
    ch.shift = ch.shiftVel = ch.recoil = ch.recoilVel = ch.frontSquash = ch.squashVel = 0;
    g.updateSocketVisuals(true);
    const spec = { index: 2, kind: 'gear', main: 'teal', accent: 'yellow', plugPattern: 'quad', collarPattern: 'tri', clearance: 13 };
    this.spec = spec;
    this.mesh = createPieceMesh(spec);
    this.mesh.scale.setScalar(0.01);
    ch.group.add(this.mesh);
    this.attached = false;
    this.scheduled = false;
    this.angle = 62;
    this.prevAngle = this.angle;
    this.z = SPAWN_Z;
    this.manualPhase = 'hover';
  }

  clearIncoming() {
    if (this.mesh && !this.attached) {
      this.mesh.removeFromParent();
      this.mesh.geometry.dispose();
    }
    this.mesh = null;
  }

  /** z de la cara trasera durante la inserción (misma curva que el juego). */
  insertZ(k, v0) {
    const D = PLUG_DEPTH;
    const v1 = v0 * CONFIG.feel.endSpeed;
    const m0 = -Math.min(v0 * T.ins, 2.9 * D), m1 = -Math.min(v1 * T.ins, 2.9 * D);
    const k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * D + (k3 - 2 * k2 + k) * m0 + (k3 - k2) * m1;
  }

  /** Programa el sonido elegido para que su CLACK caiga en `contactAt` (tiempo visible). */
  scheduleSnap(contactAt) {
    const s = this.man.snaps[this.sel];
    const st = this.settings[this.sel];
    const rate = Math.pow(2, st.pitch / 12);
    const ctx = this.game.audio.ctx;
    const lat = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    const when = contactAt + lat - s.clackAt / rate;
    // si el sonido arranca antes de "ahora", se salta el comienzo para que el CLACK siga exacto
    const late = Math.max(0, ctx.currentTime - when);
    this.bank.play(s.file, { when: when + late, volume: st.volume, pitch: st.pitch, offset: late * rate });
  }

  contact() {
    const g = this.game;
    g.chain.attach(this.mesh, this.spec, 0);
    this.attached = true;
    g.chain.impact(CONFIG.feel.pushback);
    g.chain.squashVel += CONFIG.feel.squash;
    g.stage.camKick = -0.1;
    haptic(12);
    this.setPhase(3);
  }

  // ---------------------------------------------------------------- bucle
  update(dt) {
    if (!this.ready) return;
    const g = this.game;
    const now = this.audioNow();
    const rotInput = g.input.consumeRotation(dt);
    const tapped = g.input.consumeTap();
    if (this.manual) this.updateManual(now, rotInput, tapped, dt);
    else this.updateScripted(now, dt);
    // rotación: sonido según el giro real de este fotograma
    const dA = wrapDeg(this.angle - this.prevAngle);
    this.prevAngle = this.angle;
    if (this.rot && !this.attached) this.rot.update(dA, Math.max(dt, 1e-3));
    else if (this.rot) this.rot.update(0, Math.max(dt, 1e-3));
    if (this.mesh && !this.attached) {
      this.mesh.position.set(0, 0, this.z + g.chain.shift);
      this.mesh.rotation.set(0, 0, -this.angle * D2R);
    }
    // brillo del borde cuando está alineada
    const al = alignment('quad', this.angle);
    const aligned = !this.attached && this.mesh && al.absError < 3;
    g.rim.position.set(0, 0, g.chain.shift + 0.003);
    g.rim.rotation.set(0, 0, -g.chain.socketAngle() * D2R);
    g.rimMat.opacity += ((aligned ? 0.6 : 0) - g.rimMat.opacity) * Math.min(1, dt * 16);
    g.rim.visible = g.rimMat.opacity > 0.01;
  }

  updateScripted(now, dt) {
    if (this.cycleStart === null) return;
    let t = now - this.cycleStart;
    if (t < 0) return;
    if (t > T.cycle) {
      if (!this.loop) { this.cycleStart = null; return; }
      this.resetScene();
      this.cycleStart = now;
      t = 0;
    }
    if (!this.scheduled) {
      this.scheduleSnap(this.cycleStart + T.contact);
      this.scheduled = true;
    }
    if (this.attached) return;
    // aparición
    const pop = clamp01(t / T.appear);
    this.mesh.scale.setScalar(Math.max(0.01, pop * (1 + Math.sin(pop * Math.PI) * 0.1)));
    if (t < T.rotEnd) {
      this.setPhase(0);
      // dos "deslizadas" como las de un dedo: grande, pausa, ajuste fino
      const a = clamp01((t - 0.2) / 0.62), b = clamp01((t - 0.98) / 0.36);
      this.angle = 62 - 50 * ease(a) - 12 * ease(b);
      this.z = SPAWN_Z - (SPAWN_Z - 1.25) * ease(clamp01(t / T.rotEnd));
    } else if (t < T.alignEnd) {
      this.setPhase(1);
      this.angle = 0;
      const k = (t - T.rotEnd) / (T.alignEnd - T.rotEnd);
      this.z = 1.25 + (PLUG_DEPTH - 1.25) * (k * 0.45 + k * k * 0.55);
    } else if (t < T.contact) {
      this.setPhase(2);
      const v0 = (1.25 - PLUG_DEPTH) * 1.55 / (T.alignEnd - T.rotEnd);
      this.z = this.insertZ((t - T.alignEnd) / T.ins, v0 * 0.55);
    } else {
      this.z = 0;
      this.contact();
    }
  }

  updateManual(now, rot, tapped, dt) {
    if (this.attached) {
      if (now - this.phaseStart > 1.1) { this.resetScene(); this.phaseStart = now; }
      return;
    }
    const pop = clamp01((now - (this.phaseStart ?? now)) / T.appear);
    this.mesh.scale.setScalar(Math.max(0.01, pop));
    if (this.manualPhase === 'hover') {
      this.setPhase(0);
      this.angle += rot;
      this.z = 1.35 + Math.sin(now * 3) * 0.03;
      if (tapped) {
        const al = alignment('quad', this.angle);
        this.alignFrom = this.angle;
        this.alignTo = this.angle - al.error;
        this.manualPhase = 'align';
        this.phaseStart = now;
        this.scheduleSnap(now + 0.3 + T.ins);
      }
    } else if (this.manualPhase === 'align') {
      this.setPhase(1);
      const k = clamp01((now - this.phaseStart) / 0.3);
      this.angle = this.alignFrom + (this.alignTo - this.alignFrom) * ease(k);
      this.z = 1.35 + (PLUG_DEPTH - 1.35) * (k * 0.45 + k * k * 0.55);
      if (k >= 1) { this.manualPhase = 'insert'; this.phaseStart = now; }
    } else if (this.manualPhase === 'insert') {
      this.setPhase(2);
      const k = clamp01((now - this.phaseStart) / T.ins);
      this.z = this.insertZ(k, 2.4);
      if (k >= 1) { this.z = 0; this.contact(); this.phaseStart = now; }
    }
  }

  // ---------------------------------------------------------------- interfaz
  mount() {
    if (this.root) { this.root.classList.add('show'); return; }
    const root = document.createElement('div');
    root.id = 'alab';
    root.innerHTML = `
      <div class="al-top">
        <button class="lab-btn" data-a="exit">‹ Salir</button>
        <span class="al-title">AUDIO LAB</span>
        <button class="lab-btn" data-a="list">Lista</button>
      </div>
      <div class="al-phases"><span>ROTACIÓN</span><i>→</i><span>ALINEACIÓN</span><i>→</i><span>INSERCIÓN</span><i>→</i><span>CLACK</span></div>
      <div class="al-now"></div>
      <div class="al-panel">
        <div class="al-controls">
          <button class="lab-btn" data-a="prev">‹</button>
          <button class="lab-btn" data-a="loop">Demo en loop</button>
          <button class="lab-btn" data-a="next">›</button>
          <button class="lab-btn" data-a="manual">Girar a mano</button>
        </div>
        <div class="al-controls">
          <label>Rotación <select data-a="rot"><option value="fino">fino</option><option value="carraca">carraca</option><option value="suave">suave</option><option value="">sin sonido</option></select></label>
          <label>Vol. rotación <input type="range" min="0" max="1.5" step="0.05" value="1" data-a="rotvol"></label>
        </div>
        <div class="al-status"></div>
        <div class="al-list"></div>
      </div>`;
    document.body.appendChild(root);
    this.root = root;
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove']) {
      root.querySelector('.al-panel').addEventListener(ev, (e) => e.stopPropagation());
      root.querySelector('.al-top').addEventListener(ev, (e) => e.stopPropagation());
    }
    const q = (a) => root.querySelector(`[data-a="${a}"]`);
    q('exit').onclick = () => this.game.exitAudioLab();
    q('list').onclick = () => root.classList.toggle('collapsed');
    q('loop').onclick = () => { this.manual = false; this.loop = true; this.restartDemo(); this.syncButtons(); };
    q('manual').onclick = () => { this.manual = !this.manual; this.resetScene(); this.phaseStart = this.audioNow(); if (!this.manual) this.restartDemo(); this.syncButtons(); };
    q('prev').onclick = () => this.select((this.sel + this.man.snaps.length - 1) % this.man.snaps.length, false);
    q('next').onclick = () => this.select((this.sel + 1) % this.man.snaps.length, false);
    q('rot').value = this.rotVariant;
    q('rot').onchange = (e) => { this.rotVariant = e.target.value; if (this.rot) this.rot.setVariant(this.rotSet()); };
    q('rotvol').oninput = (e) => { this.rotVolume = +e.target.value; if (this.rot) this.rot.volume = this.rotVolume; };
    root.classList.add('show');
    this.syncButtons();
  }

  restartDemo() {
    this.resetScene();
    this.cycleStart = this.audioNow() + 0.1;
  }

  syncButtons() {
    if (!this.root) return;
    this.root.querySelector('[data-a="loop"]').classList.toggle('on', !this.manual);
    this.root.querySelector('[data-a="manual"]').classList.toggle('on', this.manual);
    this.root.classList.toggle('manual', this.manual);
    const s = this.man && this.man.snaps[this.sel];
    const now = this.root.querySelector('.al-now');
    if (s) now.textContent = this.manual ? `${s.id} ${s.name} · deslizá para girar, tocá para encastrar` : `${s.id} ${s.name}`;
  }

  setStatus(t) {
    if (this.root) this.root.querySelector('.al-status').textContent = t;
  }

  setPhase(i) {
    if (this.phase === i || !this.root) return;
    this.phase = i;
    this.root.querySelectorAll('.al-phases span').forEach((el, k) => el.classList.toggle('on', k === i));
  }

  /** Elige el sonido de la demo. restart: reinicia la secuencia para escucharlo ya. */
  select(i, restart = true) {
    this.sel = i;
    this.root.querySelectorAll('.al-card').forEach((el, k) => el.classList.toggle('sel', k === i));
    this.syncButtons();
    if (restart && !this.manual) this.restartDemo();
  }

  renderList() {
    const list = this.root.querySelector('.al-list');
    list.innerHTML = '';
    this.man.snaps.forEach((s, i) => {
      const st = this.settings[i];
      const card = document.createElement('div');
      card.className = 'al-card' + (i === this.sel ? ' sel' : '');
      card.innerHTML = `
        <div class="al-row1">
          <button class="al-play" title="Reproducir">▶</button>
          <div class="al-name"><b>${s.id}</b> ${s.name}<small>${(s.duration).toFixed(2)} s · CLACK a ${(s.clackAt * 1000).toFixed(0)} ms</small></div>
          <button class="al-fav" title="Favorito">★</button>
        </div>
        <div class="al-row2">
          <label>Vol <input type="range" min="0" max="1.6" step="0.05" value="${st.volume}" data-k="volume"></label>
          <label>Pitch <input type="range" min="-6" max="6" step="0.5" value="${st.pitch}" data-k="pitch"><b>${st.pitch > 0 ? '+' : ''}${st.pitch}</b></label>
          <button class="al-test">En encastre</button>
        </div>`;
      const fav = card.querySelector('.al-fav');
      fav.classList.toggle('on', this.favs.has(s.id));
      fav.onclick = () => {
        if (this.favs.has(s.id)) this.favs.delete(s.id); else this.favs.add(s.id);
        fav.classList.toggle('on', this.favs.has(s.id));
        writeFavs([...this.favs]);
      };
      card.querySelector('.al-play').onclick = () => this.bank.play(s.file, { volume: st.volume, pitch: st.pitch });
      card.querySelector('.al-test').onclick = () => { this.manual = false; this.loop = true; this.select(i, true); this.syncButtons(); };
      card.querySelectorAll('input[type=range]').forEach((inp) => {
        inp.oninput = () => {
          st[inp.dataset.k] = +inp.value;
          if (inp.dataset.k === 'pitch') inp.nextElementSibling.textContent = `${st.pitch > 0 ? '+' : ''}${st.pitch}`;
        };
      });
      list.appendChild(card);
    });
  }
}
