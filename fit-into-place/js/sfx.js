// Banco de muestras (archivos WAV reales generados por tools/audio/synth.py).
// Reproducción por AudioBufferSourceNode: baja latencia y programable al instante exacto
// (por eso cada sonido de encastre trae en el manifiesto el momento de su CLACK).
//
// En desarrollo se cargan con fetch desde audio/. En el build autocontenido vienen embebidos
// en window.__SNAP_AUDIO (base64) — ver tools/make-artifact.py.

const cache = new Map();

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

export async function loadManifest() {
  const emb = typeof window !== 'undefined' && window.__SNAP_AUDIO;
  if (emb && emb['manifest.json']) return JSON.parse(atob(emb['manifest.json']));
  const r = await fetch('audio/manifest.json');
  return r.json();
}

export class SampleBank {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.dest = dest;
    this.buffers = new Map();
  }

  async load(paths) {
    await Promise.all(paths.map(async (p) => {
      if (this.buffers.has(p)) return;
      if (!cache.has(p)) cache.set(p, loadBytes(p));
      const bytes = (await cache.get(p)).slice(0);
      const buf = await this.ctx.decodeAudioData(bytes);
      this.buffers.set(p, buf);
    }));
  }

  /**
   * Reproduce una muestra. when = tiempo del AudioContext (por defecto: ya).
   * pitch en semitonos (cambia también la duración, como una cinta). Devuelve el nodo.
   */
  play(path, { when = 0, volume = 1, pitch = 0, offset = 0 } = {}) {
    const buf = this.buffers.get(path);
    if (!buf) return null;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.pow(2, pitch / 12);
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g).connect(this.dest);
    src.start(Math.max(this.ctx.currentTime, when), offset);
    return src;
  }
}

/**
 * Sonido de rotación mecánica: un diente de carraca cada `toothDeg` grados de giro REAL
 * (round robin entre varias tomas, con variación de volumen y afinación) + un roce en loop
 * cuyo volumen sigue la velocidad angular. Pieza quieta = silencio.
 */
export class RotationSound {
  constructor(bank, set) {
    this.bank = bank;
    this.set = set; // { name, ticks[], rub, toothDeg }
    this.acc = 0;
    this.k = 0;
    this.speed = 0;
    this.volume = 1;
    this.rub = null;
    this.rubGain = null;
  }

  setVariant(set) {
    this.stopRub();
    this.set = set;
    this.acc = 0;
  }

  /** dDeg = grados girados en este fotograma, dt en segundos. */
  update(dDeg, dt) {
    if (!this.set || dt <= 0) return;
    const ctx = this.bank.ctx;
    const inst = Math.abs(dDeg) / dt; // °/s
    this.speed += (inst - this.speed) * Math.min(1, dt * 14);
    this.acc += Math.abs(dDeg);
    const step = this.set.toothDeg || 11;
    let n = 0;
    while (this.acc >= step && n < 4) {
      this.acc -= step;
      n++;
      const take = this.set.ticks[(this.k++ + ((Math.random() * 2) | 0)) % this.set.ticks.length];
      const vel = Math.min(1, 0.35 + this.speed / 520);
      this.bank.play(take, { volume: this.volume * vel * (0.85 + Math.random() * 0.25), pitch: (Math.random() - 0.5) * 0.6 + Math.min(1.2, this.speed / 900) });
    }
    if (this.acc > step * 4) this.acc = 0;
    // roce: solo mientras gira de verdad
    const target = this.speed > 25 ? Math.min(0.32, (this.speed - 25) / 1400) * this.volume : 0;
    if (target > 0 && !this.rub) this.startRub();
    if (this.rubGain) {
      this.rubGain.gain.setTargetAtTime(target, ctx.currentTime, target > this.rubGain.gain.value ? 0.02 : 0.05);
      this.rub.playbackRate.setTargetAtTime(0.85 + Math.min(0.4, this.speed / 1500), ctx.currentTime, 0.05);
    }
  }

  startRub() {
    const buf = this.bank.buffers.get(this.set.rub);
    if (!buf) return;
    const ctx = this.bank.ctx;
    this.rub = ctx.createBufferSource();
    this.rub.buffer = buf;
    this.rub.loop = true;
    this.rubGain = ctx.createGain();
    this.rubGain.gain.value = 0;
    this.rub.connect(this.rubGain).connect(this.bank.dest);
    this.rub.start(ctx.currentTime, Math.random() * buf.duration);
  }

  stopRub() {
    if (this.rub) {
      try { this.rub.stop(); } catch (_) { /* ya parado */ }
      this.rub.disconnect();
      this.rub = null;
      this.rubGain = null;
    }
  }
}
