// Música de fondo: el colchón (un loop continuo de 60 s) y sus reacciones a lo que hace el jugador.
//
// Desacoplada a propósito: el juego solo AVISA (rotate / snapAt / resolve) y la música nunca le
// devuelve nada. Si está apagada, si el archivo no cargó o si el navegador no puede decodificarlo,
// cada aviso es un no-op y el juego (encastre, animaciones, CLACK) queda exactamente igual.
//
// La música va por su propio canal, directo a la salida: NO pasa por el compresor de los efectos,
// así el CLACK conserva su nivel y su compresión de siempre.
//
// Reacciones (todas suaves, calculadas una vez por fotograma):
//   girar     → baja hasta MUSIC.rotateDb según la velocidad del giro (entra en ~0,3 s, vuelve en ~1 s)
//   encastrar → baja MUSIC.snapDb justo con el CLACK y se recupera en ~1,5 s
//   resolver  → (último encastre de un conjunto o del nivel) después de la bajada vuelve con una ola
//               apenas más llena
//   racha     → en el Infinito, con una racha larga la música CRECE: más presente, más brillo y más
//               cuerpo (intensity() 0..1, que el juego le pasa desde main.js). En 0 suena igual que siempre.
// La música nunca se reinicia: arranca una vez (con el primer toque) y sigue en loop, también en
// los menús. La pausa y el segundo plano la congelan junto con el resto del audio.

export const MUSIC = {
  file: 'music/colchon-a.ogg',
  loopEnd: 60,        // s: el loop es exactamente un ciclo de la progresión (18 compases a 72 BPM)
  level: 0.42,        // volumen del canal de música respecto de los efectos
  fadeIn: 3,          // s: solo la primera vez que arranca
  rotateDb: -4,       // dB de bajada con el giro a velocidad plena
  rotateFull: 120,    // °/s a partir de los cuales la bajada del giro es completa
  rotateIn: 0.3,      // s (constante de tiempo al bajar)
  rotateOut: 1.0,     // s (constante de tiempo al volver)
  snapDb: -5,         // dB de bajada con cada encastre
  snapLead: 0.04,     // s: empieza a bajar apenas antes del contacto, así el CLACK ya suena limpio
  resolveDb: 1.5,     // dB de la ola del último encastre
  driveDb: 3,         // dB de volumen con la racha al máximo
  driveAirDb: 6,      // dB de brillo (agudos, desde driveAirHz) con la racha al máximo
  driveAirHz: 2500,
  driveLowDb: 3,      // dB de cuerpo (graves, hasta driveLowHz) con la racha al máximo
  driveLowHz: 140,
  driveUp: 1.2,       // s para crecer
  driveDown: 2.5,     // s para volver
};

const PREF_KEY = 'snappart.music.v1';
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Sube suave, se sostiene y baja suave (0..1). u = segundos desde el inicio. */
function envelope(u, att, hold, rel) {
  if (u < 0) return 0;
  if (u < att) return smooth(u / att);
  if (u < att + hold) return 1;
  return 1 - smooth((u - att - hold) / rel);
}

async function loadBytes(path) {
  const emb = typeof window !== 'undefined' && window.__SNAP_AUDIO;
  if (emb && emb[path]) {
    const bin = atob(emb[path]);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }
  const r = await fetch(`audio/${path}`);
  if (!r.ok) throw new Error(`no se pudo cargar audio/${path}`);
  return r.arrayBuffer();
}

export function loadMusicPref() {
  try { return localStorage.getItem(PREF_KEY) !== 'off'; } catch (_) { return true; }
}

export class Music {
  /** audio = el Audio del juego (comparte su AudioContext, que se crea con el primer toque). */
  constructor(audio) {
    this.audio = audio;
    this.enabled = loadMusicPref();
    this.state = 'idle'; // idle → loading → playing | failed
    this.speed = 0;      // °/s del giro (suavizado)
    this.rot = 0;        // 0..1: cuánto está bajando por el giro
    this.snaps = [];     // instantes (tiempo del AudioContext) de los contactos recientes
    this.resolves = [];
    this.intensity = () => 0; // 0..1: racha del Infinito (main.js)
    this.k = 0;               // intensidad suavizada
  }

  get ctx() { return this.audio.ctx; }

  setEnabled(on) {
    this.enabled = !!on;
    try { localStorage.setItem(PREF_KEY, on ? 'on' : 'off'); } catch (_) { /* sin storage */ }
  }

  async _start() {
    this.state = 'loading';
    try {
      const ctx = this.ctx;
      const buf = await ctx.decodeAudioData(await loadBytes(MUSIC.file));
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = Math.min(MUSIC.loopEnd, buf.duration);
      this.react = ctx.createGain();   // reacciones al juego
      this.bus = ctx.createGain();     // volumen del canal (y silencio si la música está apagada)
      this.bus.gain.value = 0;
      this.air = ctx.createBiquadFilter();  // brillo con la racha (en 0 dB no cambia nada)
      this.air.type = 'highshelf';
      this.air.frequency.value = MUSIC.driveAirHz;
      this.air.gain.value = 0;
      this.low = ctx.createBiquadFilter();  // cuerpo con la racha
      this.low.type = 'lowshelf';
      this.low.frequency.value = MUSIC.driveLowHz;
      this.low.gain.value = 0;
      src.connect(this.react).connect(this.low).connect(this.air).connect(this.bus).connect(ctx.destination);
      src.start();
      this.src = src;
      this.state = 'playing';
      this.firstAt = ctx.currentTime;
    } catch (e) {
      this.state = 'failed'; // sin música: el juego sigue igual
      console.warn('música: no se pudo iniciar', e);
    }
  }

  // ------------------------------------------------------------ avisos del juego
  /** Giro del jugador en este fotograma (grados, puede ser negativo). */
  rotate(dDeg, dt) {
    if (dt > 0) this._rotInst = Math.max(this._rotInst || 0, Math.abs(dDeg) / dt);
  }

  /** La pieza empezó a entrar: el contacto (y el CLACK) llegan en T segundos. */
  snapAt(T) {
    if (this.state !== 'playing') return;
    this.snaps.push(this.ctx.currentTime + Math.max(0, T));
  }

  /** Último encastre de un conjunto o del nivel. */
  resolve() {
    if (this.state !== 'playing') return;
    const last = this.snaps.length ? this.snaps[this.snaps.length - 1] : this.ctx.currentTime;
    this.resolves.push(Math.max(last, this.ctx.currentTime - 0.3));
  }

  // ------------------------------------------------------------ cada fotograma
  update(dt) {
    const ctx = this.ctx;
    if (!ctx) return;
    if (this.state === 'idle' && ctx.state === 'running' && this.enabled) this._start();
    if (this.state !== 'playing' || ctx.state !== 'running') { this._rotInst = 0; return; }
    const now = ctx.currentTime;

    // volumen del canal: apagado si no hay música o si el sonido está apagado; fundido al arrancar
    const on = this.enabled && !this.audio.muted;
    const fade = smooth((now - this.firstAt) / MUSIC.fadeIn);
    this.bus.gain.setTargetAtTime(on ? MUSIC.level * fade : 0, now, on ? 0.08 : 0.15);

    // giro: velocidad suavizada → cuánto baja
    const inst = this._rotInst || 0;
    this._rotInst = 0;
    this.speed += (inst - this.speed) * Math.min(1, dt * 14);
    const target = Math.min(1, this.speed / MUSIC.rotateFull);
    const tau = target > this.rot ? MUSIC.rotateIn : MUSIC.rotateOut;
    this.rot += (target - this.rot) * (1 - Math.exp(-dt / tau));
    let dB = MUSIC.rotateDb * this.rot;

    // encastres: bajada breve con el CLACK y vuelta lenta
    this.snaps = this.snaps.filter((t) => now - t < 4);
    for (const t of this.snaps) {
      const u = now - (t - MUSIC.snapLead);
      if (u < 0) continue;
      const k = u < 0.06 ? smooth(u / 0.06) : Math.exp(-Math.max(0, u - 0.25) / 0.5);
      dB = Math.min(dB, MUSIC.snapDb * k);
    }
    // último encastre: la ola después de la bajada
    this.resolves = this.resolves.filter((t) => now - t < 9);
    for (const t of this.resolves) dB += MUSIC.resolveDb * envelope(now - t - 0.4, 1.5, 2.5, 3.5);

    // racha: crece de a poco y vuelve suave cuando se corta
    let want = 0;
    try { want = Math.max(0, Math.min(1, +this.intensity() || 0)); } catch (_) { /* sin dato: como siempre */ }
    this.k += (want - this.k) * (1 - Math.exp(-dt / (want > this.k ? MUSIC.driveUp : MUSIC.driveDown)));
    const kk = smooth(this.k);
    dB += MUSIC.driveDb * kk;
    this.air.gain.setTargetAtTime(MUSIC.driveAirDb * kk, now, 0.1);
    this.low.gain.setTargetAtTime(MUSIC.driveLowDb * kk, now, 0.1);

    this.react.gain.setTargetAtTime(Math.pow(10, dB / 20), now, 0.03);
  }
}
