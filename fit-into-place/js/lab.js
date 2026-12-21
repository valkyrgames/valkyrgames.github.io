// Banco de pruebas del encastre ("Taller"). Sin puntos, sin vidas, sin progresión:
// dos o tres piezas que se encastran una y otra vez, con todos los números del game feel
// en un panel para probarlos en vivo (velocidad, captura, curva, frenado, asentamiento,
// sonido, cámara, cámara lenta y congelar el último fotograma).

import { CONFIG } from './config.js';

const BODIES = ['gear', 'nut', 'hub'];
const COLORS = [['teal', 'yellow'], ['coral', 'yellow'], ['violet', 'white'], ['yellow', 'violet'], ['sky', 'yellow'], ['orange', 'sky']];

// Encuadres para comparar. 'juego' es el de la partida.
export const CAMS = {
  juego: { cam: CONFIG.camera.offset, look: CONFIG.camera.lookAt, axis: CONFIG.camera.axis, fov: CONFIG.camera.fov },
  cerca: { cam: [1.6, -1.0, 13], look: [0.1, -0.4, 0], axis: CONFIG.camera.axis, fov: 36 },
  lateral: { cam: [0.4, 0.2, 15], look: [0.3, -0.6, 0], axis: [0.62, -0.76, 0.18], fov: 36 },
  frente: { cam: [2.2, -3.2, 17], look: [0.2, -0.2, 0], axis: [0.35, -0.72, 0.6], fov: 38 },
};

const PATTERN_SETS = {
  'cruz / trébol / doble': ['quad', 'tri', 'duo'],
  'solo cruz': ['quad'],
  hex: ['hex', 'quad'],
  llaves: ['mono', 'key2', 'key3'],
};

export class Lab {
  constructor(game) {
    this.game = game;
    this.i = 0;
    this.approach = 2.0;
    this.gap = 0.35;
    this.tol = 13;
    this.freezeOnSeat = false;
    this.patterns = PATTERN_SETS['cruz / trébol / doble'];
    this.count = 0;
    this.saved = { feel: { ...CONFIG.feel } };
    this.panel = null;
  }

  nextPattern(prev) {
    const list = this.patterns;
    const k = list.indexOf(prev);
    return list[(k + 1) % list.length];
  }

  makeSpec(index, plugPattern, collarPattern) {
    const kind = BODIES[this.i % BODIES.length];
    const [main, accent] = COLORS[this.i % COLORS.length];
    this.i++;
    return { index, kind, main, accent, plugPattern, collarPattern, clearance: this.tol };
  }

  onSeat() {
    this.count++;
    this.updateCount();
    // la estructura se mantiene corta: solo se ven las 3 del frente
    const ch = this.game.chain;
    while (ch.pieces.length > 6) {
      const p = ch.pieces.pop();
      p.mesh.removeFromParent();
      p.mesh.geometry.dispose();
    }
    if (this.freezeOnSeat) this.game.labHold = true;
  }

  onMiss() {
    this.updateCount();
  }

  updateCount() {
    if (this.countEl) this.countEl.textContent = `${this.count} ${this.count === 1 ? 'encastre' : 'encastres'}`;
  }

  // ---------------------------------------------------------------- panel
  mount() {
    if (this.panel) { this.panel.root.classList.add('show'); return; }
    const root = document.createElement('div');
    root.id = 'lab';
    root.innerHTML = `
      <div class="lab-top">
        <button class="lab-btn" data-a="exit">‹ Salir</button>
        <span class="lab-title">TALLER DE ENCASTRE <small></small></span>
        <button class="lab-btn" data-a="toggle">Ajustes</button>
      </div>
      <div class="lab-hold">Último fotograma. <button class="lab-btn" data-a="resume">Seguir</button></div>
      <div class="lab-panel"></div>`;
    document.body.appendChild(root);
    const panel = root.querySelector('.lab-panel');
    this.countEl = root.querySelector('.lab-title small');
    const fe = CONFIG.feel;
    const g = this.game;
    const rows = [
      ['sec', 'Llegada'],
      ['range', 'Tiempo de llegada (s)', 0.6, 3.5, 0.05, () => this.approach, (v) => { this.approach = v; }],
      ['range', 'Distancia de captura', 0.1, 0.7, 0.02, () => fe.captureDist, (v) => { fe.captureDist = v; }],
      ['range', 'Tolerancia (°)', 3, 20, 0.5, () => this.tol, (v) => { this.tol = v; for (const p of g.chain.pieces) p.spec.clearance = v; }],
      ['select', 'Conectores', Object.keys(PATTERN_SETS), () => Object.keys(PATTERN_SETS).find((k) => PATTERN_SETS[k] === this.patterns), (v) => { this.patterns = PATTERN_SETS[v]; }],
      ['sec', 'Inserción'],
      ['select', 'Curva', ['hermite', 'easeOut', 'linear'], () => fe.insertCurve, (v) => { fe.insertCurve = v; }],
      ['range', 'Frenado antes del tope', 0.05, 1, 0.05, () => fe.endSpeed, (v) => { fe.endSpeed = v; }],
      ['range', 'Lentitud de la inserción', 0.5, 3, 0.05, () => fe.insertStretch, (v) => { fe.insertStretch = v; }],
      ['range', 'Duración mínima (s)', 0.05, 0.5, 0.01, () => fe.insertMin, (v) => { fe.insertMin = v; }],
      ['sec', 'Asentamiento'],
      ['range', 'Empuje del golpe', 0, 3, 0.05, () => fe.pushback, (v) => { fe.pushback = v; }],
      ['range', 'Compresión', 0, 2, 0.05, () => fe.squash, (v) => { fe.squash = v; }],
      ['range', 'Rigidez', 150, 1400, 10, () => fe.settleStiffness, (v) => { fe.settleStiffness = v; }],
      ['range', 'Amortiguación', 6, 50, 1, () => fe.settleDamping, (v) => { fe.settleDamping = v; }],
      ['range', 'Pausa de impacto (s)', 0, 0.1, 0.005, () => fe.hitstopPerfect, (v) => { fe.hitstopPerfect = v; }],
      ['sec', 'Sonido'],
      ['select', 'Timbre', ['A', 'B', 'C'], () => g.audio.preset, (v) => { g.audio.preset = v; }],
      ['range', 'Volumen', 0, 1.5, 0.05, () => g.audio.volume, (v) => { g.audio.volume = v; }],
      ['sec', 'Vista'],
      ['select', 'Cámara', Object.keys(CAMS), () => this.camName || 'juego', (v) => this.setCam(v)],
      ['select', 'Cámara lenta', ['1', '0.5', '0.25', '0.1'], () => String(g.timeScale || 1), (v) => { g.timeScale = parseFloat(v); }],
      ['check', 'Congelar al encastrar', () => this.freezeOnSeat, (v) => { this.freezeOnSeat = v; if (!v) g.labHold = false; }],
      ['check', 'Brillo del borde', () => fe.rimGlow, (v) => { fe.rimGlow = v; }],
      ['check', 'Que juegue solo', () => g.bot === 'perfect', (v) => { g.bot = v ? 'perfect' : null; }],
      ['button', 'Restaurar valores', () => { Object.assign(fe, this.saved.feel); this.approach = 2.0; this.tol = 13; g.audio.preset = 'A'; g.audio.volume = 1; g.timeScale = 1; this.setCam('juego'); this.refresh(); }],
    ];
    this.refreshers = [];
    for (const r of rows) {
      const [type, label] = r;
      const row = document.createElement('label');
      row.className = `lab-row lab-${type}`;
      if (type === 'sec') { row.textContent = label; panel.appendChild(row); continue; }
      if (type === 'button') {
        const b = document.createElement('button'); b.className = 'lab-btn wide'; b.textContent = label; b.onclick = r[2];
        panel.appendChild(b); continue;
      }
      const name = document.createElement('span'); name.textContent = label; row.appendChild(name);
      let input, out;
      if (type === 'range') {
        const [, , min, max, step, get, set] = r;
        input = document.createElement('input'); input.type = 'range'; input.min = min; input.max = max; input.step = step;
        out = document.createElement('b');
        const show = () => { out.textContent = (+input.value).toFixed(step < 0.01 ? 3 : step < 1 ? 2 : 0); };
        input.oninput = () => { set(+input.value); show(); };
        this.refreshers.push(() => { input.value = get(); show(); });
        row.append(input, out);
      } else if (type === 'select') {
        const [, , opts, get, set] = r;
        input = document.createElement('select');
        for (const o of opts) { const op = document.createElement('option'); op.value = o; op.textContent = o; input.appendChild(op); }
        input.onchange = () => set(input.value);
        this.refreshers.push(() => { input.value = get(); });
        row.appendChild(input);
      } else if (type === 'check') {
        const [, , get, set] = r;
        input = document.createElement('input'); input.type = 'checkbox';
        input.onchange = () => set(input.checked);
        this.refreshers.push(() => { input.checked = get(); });
        row.appendChild(input);
      }
      panel.appendChild(row);
    }
    // que tocar el panel no gire la pieza
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove']) root.addEventListener(ev, (e) => e.stopPropagation());
    root.querySelector('[data-a="toggle"]').onclick = () => root.classList.toggle('open');
    root.querySelector('[data-a="exit"]').onclick = () => g.exitLab();
    root.querySelector('[data-a="resume"]').onclick = () => { g.labHold = false; };
    this.panel = { root };
    this.refresh();
    this.updateCount();
    root.classList.add('show');
  }

  refresh() {
    for (const f of this.refreshers || []) f();
  }

  setCam(name) {
    const c = CAMS[name];
    if (!c) return;
    this.camName = name;
    const st = this.game.stage;
    st.baseCamPos.set(...c.cam);
    st.lookAt.set(...c.look);
    st.setAxis(new st.axis.constructor(...c.axis));
    CONFIG.camera.fov = c.fov;
  }

  unmount() {
    if (this.panel) this.panel.root.classList.remove('show', 'open');
    if (this.camName && this.camName !== 'juego') this.setCam('juego');
    Object.assign(CONFIG.feel, this.saved.feel);
    this.game.timeScale = 1;
  }
}
