// Audio 100% procedural (WebAudio). Sin archivos externos.
//
// El encastre suena en capas, cada una disparada en el fotograma exacto del evento físico:
//   engage(T): CLIC seco cuando los dientes entran en las ranuras + ROCE suave mientras el
//              enchufe se desliza (dura exactamente lo que dura la inserción, T segundos).
//   clack():   en el instante en que las caras se tocan: transitorio + cuerpo plástico modal
//              (parciales inarmónicos que decaen rápido, como una pieza inyectada) + golpe grave
//              + una resonancia muy corta. Sin reverb. En perfectos seguidos suma una nota
//              de marimba suave que sube por la escala pentatónica.
// Tres timbres para comparar en el banco de pruebas: A (equilibrado), B (liviano), C (pesado).

const PENTA = [0, 2, 4, 7, 9];
const PRESETS = {
  A: { body: 1, thump: 1, click: 1, bright: 1 },
  B: { body: 1.32, thump: 0.55, click: 1.2, bright: 1.25 },
  C: { body: 0.8, thump: 1.45, click: 0.85, bright: 0.85 },
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastTick = 0;
    this.preset = 'A';
    this.volume = 1;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 6;
      comp.ratio.value = 4;
      comp.attack.value = 0.002;
      comp.release.value = 0.08;
      this.master.connect(comp).connect(this.ctx.destination);
      // buffer de ruido reutilizable
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  get ok() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  _env(node, t, a, peak, dec, end = 0.0001) {
    node.gain.setValueAtTime(0.0001, t);
    node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    node.gain.exponentialRampToValueAtTime(end, t + a + dec);
  }

  _noise(t, dur, type, freq, q, peak, decay) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    this._env(g, t, 0.001, peak, decay);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.3, dur);
    return f;
  }

  _tone(t, type, f0, f1, peak, decay, attack = 0.002) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + decay);
    const g = c.createGain();
    this._env(g, t, attack, peak, decay);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + attack + decay + 0.02);
  }

  /** Seno amortiguado: un modo de vibración del plástico. */
  _mode(t, f, peak, decay) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + decay + 0.02);
  }

  get _p() {
    return PRESETS[this.preset] || PRESETS.A;
  }

  // ---------------- encastre ----------------
  /** Clic de los dientes entrando + roce de la inserción. T = duración de la inserción. */
  engage(T, { good = false, power = 1 } = {}) {
    if (!this.ok) return;
    const c = this.ctx;
    const t = c.currentTime + 0.001;
    const P = this._p;
    const v = this.volume * (good ? 0.7 : 1) * Math.min(1.3, power);
    // 1) clic preciso: dos pings tonales (sin el chasquido de ruido agudo, que es el "tic" del giro
    //    y hacía que encastrar sonara igual que girar)
    this._noise(t, 0.01, 'bandpass', 1900 * P.bright, 1.4, 0.1 * v * P.click, 0.006);
    this._mode(t, 3150 * P.bright, 0.09 * v * P.click, 0.018);
    this._mode(t, 5230 * P.bright, 0.035 * v * P.click, 0.01);
    // 2) roce: ruido filtrado que se oscurece a medida que entra (el enchufe tapa la cavidad)
    const dur = Math.max(0.05, T);
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = good ? 3.5 : 1.1;
    bp.frequency.setValueAtTime((good ? 2400 : 2100) * P.bright, t);
    bp.frequency.exponentialRampToValueAtTime((good ? 1500 : 900) * P.bright, t + dur);
    const g = c.createGain();
    const lvl = (good ? 0.16 : 0.075) * v;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(lvl, t + Math.min(0.02, dur * 0.2));
    g.gain.setValueAtTime(lvl, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t, Math.random() * 0.2, dur + 0.02);
  }

  /** Las caras se tocan. combo >= 2 suma la capa musical. power > 1 si fue clavada con toque. */
  clack(combo = 0, power = 1, perfect = true) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.001;
    const P = this._p;
    const v = this.volume * Math.min(1.3, 0.8 + power * 0.2) * (perfect ? 1 : 0.7);
    const det = 1 + (Math.random() - 0.5) * 0.03; // cada pieza suena apenas distinta
    // 1) transitorio de contacto
    this._noise(t, 0.008, 'bandpass', 2600 * P.bright, 0.8, 0.5 * v, 0.004);
    // 2) cuerpo plástico: modos inarmónicos cortos
    const modes = [[318, 0.3, 0.085], [744, 0.2, 0.06], [1191, 0.12, 0.042], [1737, 0.07, 0.03], [2463, 0.04, 0.02]];
    for (const [f, a, d] of modes) this._mode(t, f * P.body * det, a * v, d);
    // 3) golpe grave (peso)
    this._tone(t, 'sine', 150 * (0.9 + 0.1 * P.thump), 52, 0.55 * v * P.thump, 0.075, 0.001);
    this._tone(t, 'triangle', 95, 70, 0.12 * v * P.thump, 0.05, 0.001);
    // 4) resonancia muy breve de la estructura (sin reverb)
    this._noise(t + 0.004, 0.14, 'bandpass', 880 * P.body, 22, 0.16 * v, 0.11);
    // 5) capa musical en perfectos seguidos: marimba suave que sube por la pentatónica
    if (perfect && combo >= 2) {
      const step = combo - 2;
      const semis = PENTA[step % 5] + 12 * Math.floor(step / 5);
      const fn = 415.3 * Math.pow(2, Math.min(semis, 24) / 12); // Ab4: pentatónica de Ab = en Db mayor, la tonalidad de la música
      const lvl = this.volume * (0.08 + Math.min(combo, 20) * 0.003);
      this._mode(t + 0.006, fn, lvl, 0.32);
      this._mode(t + 0.006, fn * 4, lvl * 0.18, 0.06);
      this._mode(t + 0.006, fn * 2.01, lvl * 0.12, 0.12);
    }
  }

  /** Raspado del GOOD: el diente roza el chaflán y se corrige. */
  scrape(dur = 0.18) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const f = this._noise(t, dur + 0.03, 'bandpass', 1100, 5, 0.22 * this.volume, dur);
    f.frequency.exponentialRampToValueAtTime(2600, t + dur);
    // granulado de trinquete
    for (let i = 0; i < 6; i++) this._noise(t + (i * dur) / 6, 0.008, 'highpass', 3000, 0.7, 0.08 * this.volume, 0.005);
  }

  /**
   * La pieza queda tomada y se alinea (niveles e infinito). Antes era el raspado con trinquete, que
   * suena como los tics del giro: ahora es un deslizamiento suave y grave, sin chasquidos.
   */
  glide(dur = 0.16) {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const f = this._noise(t, dur + 0.05, 'bandpass', 700, 2.2, 0.07 * this.volume, dur);
    f.frequency.exponentialRampToValueAtTime(420, t + dur);
    this._tone(t, 'sine', 311.13, 369.99, 0.035 * this.volume, dur, 0.02); // Eb4 -> Gb4
  }

  miss() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    // plástico contra plástico, sin entrar: golpe sordo y hueco
    this._noise(t, 0.05, 'lowpass', 1400, 0.8, 0.45, 0.04);
    this._mode(t, 210, 0.28, 0.12);
    this._mode(t, 537, 0.12, 0.07);
    this._tone(t + 0.04, 'sine', 300, 150, 0.1, 0.22);
  }

  tick() {
    if (!this.ok) return;
    const now = this.ctx.currentTime;
    if (now - this.lastTick < 0.035) return;
    this.lastTick = now;
    this._noise(now, 0.012, 'highpass', 4200, 0.8, 0.05, 0.006);
  }

  // ---------------- niveles: capas extra del encastre (el infinito no las usa) ----------------
  /** Imán: la pieza cae en la alineación exacta. Un "tic" de retén suave y redondo. */
  detent() {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.001;
    const v = this.volume;
    this._mode(t, 1650, 0.05 * v, 0.035);
    this._noise(t, 0.02, 'highpass', 4500, 0.8, 0.035 * v, 0.012);
  }

  /** Aire que sale mientras el enchufe entra a presión: soplido que baja de tono y se apaga. */
  air(T) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.001;
    const f = this._noise(t, Math.min(0.5, T + 0.05), 'bandpass', 2600, 0.9, 0.05 * this.volume, Math.max(0.08, T * 0.9));
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(520, t + Math.max(0.08, T));
  }

  /** Asiento: golpe grave de cuerpo + "toc" de madera + doble clic de traba, justo al tocar fondo. */
  seatThunk(power = 1) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.001;
    const v = this.volume * Math.min(1.3, power);
    this._tone(t, 'sine', 120, 44, 0.32 * v, 0.2, 0.001); // cuerpo grave que cae
    this._noise(t, 0.05, 'bandpass', 760, 2.2, 0.16 * v, 0.045); // toc
    this._mode(t + 0.004, 310, 0.09 * v, 0.09); // resonancia corta de la pieza
    // traba: un "toc" tonal y redondo (antes eran dos chasquidos de ruido agudo, iguales al tic del giro)
    this._mode(t + 0.045, 1180, 0.06 * v, 0.05);
    this._mode(t + 0.045, 2350, 0.025 * v, 0.03);
  }

  whoosh() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    const f = this._noise(t, 0.14, 'bandpass', 500, 1.2, 0.12, 0.1);
    f.frequency.exponentialRampToValueAtTime(2000, t + 0.1);
  }

  /** Conjunto guardado: un "tuc" suave y redondo. */
  stored() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this._mode(t, 415.3, 0.12, 0.16); // Ab4
    this._mode(t + 0.07, 622.25, 0.08, 0.22); // Eb5
  }

  milestone() {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.12;
    [0, 4, 7, 12].forEach((s, i) => this._mode(t + i * 0.06, 554.37 * Math.pow(2, s / 12), 0.09, 0.3)); // Db mayor
  }

  /**
   * Subir un escalón de racha: acorde que se abre hacia arriba; la nota base sube con el escalón,
   * así cada escalón suena un poco más alto que el anterior (y dan ganas de escuchar el próximo).
   */
  tierUp(tier = 1) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.08;
    // pentatónica de Db (Db Eb F Ab Bb): todo en la tonalidad de la música; arranca más alto en cada escalón
    const DB = [61, 63, 65, 68, 70];
    const note = (k) => DB[k % 5] + 12 * Math.floor(k / 5);
    const v = this.volume;
    [0, 2, 4, 5, 7].forEach((d, i) => {
      const f = 440 * Math.pow(2, (note(Math.min(5, tier) + d) - 69) / 12);
      this._mode(t + i * 0.045, f, 0.075 * v, 0.55 - i * 0.05);
      this._mode(t + i * 0.045, f * 2.01, 0.018 * v, 0.2);
    });
    // brillo: ruido muy fino que sube, como una cortina de luz
    const f = this._noise(t, 0.5, 'bandpass', 3000, 3, 0.03 * v, 0.45);
    f.frequency.exponentialRampToValueAtTime(8000, t + 0.45);
  }

  /** Sobremarcha: arranca (barrido que sube + acorde abierto en Db) o termina (bajada suave). */
  overdrive(on, broken = false) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.02;
    const v = this.volume;
    if (on) {
      const f = this._noise(t, 0.7, 'bandpass', 400, 2, 0.12 * v, 0.65);
      f.frequency.exponentialRampToValueAtTime(6000, t + 0.6);
      [49, 56, 61, 65, 68, 73, 77].forEach((m, i) => {
        const fr = 440 * Math.pow(2, (m - 69) / 12);
        this._mode(t + 0.45 + i * 0.03, fr, 0.08 * v, 1.2);
        this._mode(t + 0.45 + i * 0.03, fr * 2.01, 0.015 * v, 0.4);
      });
      this._tone(t + 0.45, 'sine', 69.3, 69.3, 0.3 * v, 0.9, 0.005); // Db2: golpe grave
    } else {
      const f = this._noise(t, 0.6, 'bandpass', 3000, 2, (broken ? 0.08 : 0.06) * v, 0.55);
      f.frequency.exponentialRampToValueAtTime(300, t + 0.55);
      if (!broken) [73, 68, 65, 61].forEach((m, i) => this._mode(t + i * 0.08, 440 * Math.pow(2, (m - 69) / 12), 0.05 * v, 0.5));
    }
  }

  /** Clavada exacta: campanita de vidrio, una quinta arriba de la nota del combo. */
  exact(combo = 0) {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.03;
    const step = Math.max(0, combo - 2);
    const semis = PENTA[step % 5] + 12 * Math.floor(step / 5);
    const f = 415.3 * Math.pow(2, (Math.min(semis, 24) + 12) / 12);
    const v = this.volume;
    this._mode(t, f, 0.06 * v, 0.7);
    this._mode(t, f * 2.76, 0.015 * v, 0.35);
    this._mode(t + 0.07, f * 1.5, 0.035 * v, 0.6);
  }

  /** Récord superado en plena partida: fanfarria corta y luminosa. */
  record() {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.05;
    const v = this.volume;
    [[0, 0], [4, 0.09], [7, 0.18], [12, 0.27], [16, 0.42], [19, 0.42], [24, 0.42]].forEach(([s, d]) => {
      const f = 554.37 * Math.pow(2, s / 12); // Db5: la tónica de la música
      this._mode(t + d, f, (d > 0.4 ? 0.07 : 0.09) * v, d > 0.4 ? 0.9 : 0.25);
      this._mode(t + d, f * 3.01, 0.012 * v, 0.15);
    });
    this._tone(t + 0.42, 'sine', 138.6, 138.6, 0.12 * v, 0.6, 0.01);
  }

  life() {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.1;
    this._tone(t, 'sine', 830.6, 1244.5, 0.1, 0.2); // Ab5 -> Eb6
  }

  gameOver() {
    if (!this.ok) return;
    const t = this.ctx.currentTime + 0.15;
    [7, 4, 0, -5].forEach((s, i) => this._mode(t + i * 0.12, 415.3 * Math.pow(2, s / 12), 0.1, 0.35));
  }

  ui() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this._mode(t, 1180, 0.1, 0.05);
    this._mode(t, 2950, 0.03, 0.02);
  }
}

export function haptic(ms) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (_) {
    /* sin vibración disponible */
  }
}
