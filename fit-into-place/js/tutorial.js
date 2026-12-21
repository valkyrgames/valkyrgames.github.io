// TUTORIAL jugable: se ofrece solo la primera vez que se abre el juego (bienvenida), y queda
// en el menú (botón "Cómo jugar") y en Ajustes.
// Corre sobre la partida normal (mismo encastre, cámara y piezas). Solo agrega carteles,
// sostiene la pieza en el aire mientras hace falta, no cobra vidas y bloquea el toque para
// clavar hasta el paso que lo enseña. Al terminar (o al saltearlo) arranca la partida real.
//
// Se guarda como visto en su propia clave: no toca el récord ni el progreso de niveles.

const KEY = 'snap.tutorial.v1';

export function tutorialSeen() {
  try { return localStorage.getItem(KEY) === '1'; } catch (_) { return false; }
}
export function markTutorialSeen() { markSeen(); }
function markSeen() {
  try { localStorage.setItem(KEY, '1'); } catch (_) { /* sin storage */ }
}

const PRACTICE = 2;

const STEPS = [
  { id: 'rotate', t: 'Girá la pieza', s: 'Deslizá el dedo a izquierda o derecha.', finger: 'drag' },
  { id: 'align', t: 'Alineá los dientes', s: 'Hacé coincidir los dientes con las ranuras del zócalo. Cuando el borde se ilumina, encaja.', finger: 'drag' },
  { id: 'practice', t: 'Ahora vos', s: `Encastrá ${PRACTICE} piezas más. Tranqui: acá no perdés vidas.`, finger: null },
  { id: 'slam', t: 'Clavala', s: 'Alineala y tocá la pantalla: entra al toque y suma +50 %.', finger: 'tap' },
  { id: 'rules', t: '', s: '', finger: null },
];

const $ = (id) => document.getElementById(id);

export class Tutorial {
  constructor(game) {
    this.game = game;
    this.step = 0;
    this.rotated = 0;
    this.done = 0;
    this.build();
    this.show();
  }

  get cur() { return STEPS[this.step].id; }
  /** en la práctica las piezas vienen más lentas (en los otros pasos ya esperan en el aire) */
  get approachMul() { return this.cur === 'practice' ? 1.3 : 1; }
  /** el toque para clavar recién se habilita en su paso */
  get allowSlam() { return this.cur === 'slam'; }
  /** el zócalo late suave para mostrar dónde va */
  get rimHint() { return this.cur === 'rotate' || this.cur === 'align'; }
  get blockSpawn() { return this.cur === 'rules'; }

  /** ¿La pieza se queda flotando antes del zócalo? aligned: está dentro de la tolerancia. */
  holds(aligned) {
    if (this.cur === 'rotate') return true;
    if (this.cur === 'align') return !aligned;
    if (this.cur === 'slam') return true; // espera el toque
    return false;
  }

  onRotate(deg) {
    if (this.cur !== 'rotate') return;
    this.rotated += Math.abs(deg);
    if (this.rotated >= 30) this.go(1);
  }

  onSeat(inc) {
    const g = this.game;
    if (this.cur === 'align') { this.go(2); g.spawnTimer = 0.9; return; }
    if (this.cur === 'practice') {
      this.done++;
      if (this.done >= PRACTICE) { this.go(3); g.spawnTimer = 0.9; } else this.show();
      return;
    }
    if (this.cur === 'slam' && inc.slammed) this.go(4);
  }

  onMiss() {
    const msg = {
      align: 'Casi: quedó torcida. Girala hasta que el borde se ilumine.',
      practice: '¡Chocó! Los dientes no coincidían. Probá con la siguiente.',
      slam: 'Tocaste antes de alinearla. Primero girala, después tocá.',
    }[this.cur];
    if (msg) this.show(msg);
  }

  go(i) {
    this.step = i;
    this.show();
    if (this.cur === 'rules') {
      this.game.input.enabled = false;
      setTimeout(() => { if (this.root) this.end.classList.add('show'); }, 700);
    }
  }

  // ------------------------------------------------------------------ DOM
  build() {
    const root = document.createElement('div');
    root.id = 'tut';
    root.innerHTML = `
      <div class="tut-card">
        <div class="tut-top"><span class="tut-step"></span><button class="tut-skip" type="button">Saltear</button></div>
        <div class="tut-body">
          <div class="tut-demo"><div class="tut-finger"><i></i><u></u></div></div>
          <div class="tut-txt"><b class="tut-t"></b><span class="tut-s"></span></div>
        </div>
        <div class="tut-dots">${STEPS.slice(0, 4).map(() => '<i></i>').join('')}</div>
      </div>`;
    const end = document.createElement('section');
    end.id = 'tut-end';
    end.className = 'screen dim';
    end.innerHTML = `
      <div class="panel">
        <div class="res-badge">¡LISTO!</div>
        <div class="lv-done-t">Así se juega</div>
        <ul class="tut-rules">
          <li><b class="r-perfect">JUSTA</b><span>Bien derecha. En infinito, seguidas suman combo y multiplican los puntos.</span></li>
          <li><b class="r-good">AL LÍMITE</b><span>Entra igual. En infinito, corta el combo.</span></li>
          <li><b class="r-miss">CHOQUE</b><span>Choca y rebota. En niveles vuelve la misma pieza; en infinito perdés 1 de tus 3 vidas.</span></li>
          <li><b class="r-life">♥ +1</b><span>En infinito, cada 10 encastres justos seguidos recuperás una vida.</span></li>
        </ul>
        <div class="row2"><button class="btn small violet tut-menu" type="button">Menú</button><button class="btn small tut-go" type="button"><svg class="ic"><use href="#i-play"/></svg>¡A jugar!</button></div>
      </div>`;
    document.body.append(root, end);
    // los botones no le pasan el toque al juego
    for (const el of [root, end]) {
      for (const ev of ['pointerdown', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => { if (e.target.closest('button')) e.stopPropagation(); });
    }
    root.querySelector('.tut-skip').addEventListener('click', (e) => { e.stopPropagation(); this.finish(); });
    end.querySelector('.tut-go').addEventListener('click', (e) => { e.stopPropagation(); this.finish(); });
    end.querySelector('.tut-menu').addEventListener('click', (e) => { e.stopPropagation(); markSeen(); this.game.audio.ui(); this.game.enterMenu(); });
    this.root = root;
    this.end = end;
    requestAnimationFrame(() => root.classList.add('show'));
  }

  show(override) {
    if (!this.root) return;
    const st = STEPS[this.step];
    const card = this.root.querySelector('.tut-card');
    this.root.classList.toggle('hide-card', st.id === 'rules');
    if (st.id === 'rules') return;
    let s = override || st.s;
    if (st.id === 'practice' && !override) s += ` (${this.done}/${PRACTICE})`;
    this.root.querySelector('.tut-step').textContent = override ? '¡UY!' : `PASO ${this.step + 1} DE 4`;
    this.root.querySelector('.tut-t').textContent = override ? 'Probá de nuevo' : st.t;
    this.root.querySelector('.tut-s').textContent = s;
    const f = this.root.querySelector('.tut-finger');
    f.className = `tut-finger ${st.finger || 'free'}`;
    [...this.root.querySelectorAll('.tut-dots i')].forEach((d, i) => { d.className = i < this.step ? 'ok' : i === this.step ? 'on' : ''; });
    card.classList.remove('bump');
    void card.offsetWidth;
    card.classList.add('bump');
    card.classList.toggle('warn', !!override);
  }

  finish() {
    markSeen();
    this.game.audio.ui();
    this.game.start(); // descarta el tutorial y arranca la partida real
  }

  dispose() {
    if (this.root) this.root.remove();
    if (this.end) this.end.remove();
    this.root = this.end = null;
  }
}
