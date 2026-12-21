// SOBREMARCHA — el pico de adrenalina del Infinito.
//
// Cada encastre llena una barra (JUSTA +10 %, clavada exacta +15 %, AL LÍMITE +3 %; un error la baja a
// la mitad). Al llenarse, la sobremarcha arranca sola (el toque ya se usa para clavar piezas):
//   · 8 s (cada encastre JUSTO suma 0,6 s, hasta 14 s en total);
//   · las piezas llegan un poco antes y la máquina pasa algo más rápido al zócalo siguiente;
//   · todo vale ×3;
//   · el cielo se va a la noche con estelas y los bordes laten en neón.
// Un error la corta en el acto. Al terminar, la barra vuelve a cero y todo baja suave.

// Apagada: el Infinito ya no tiene puntos extra ni barra. La sensación de subir la dan la racha
// (música y cámara) y el cielo, que cambia solo cada tanto (combo-drive.js).
export const OVERDRIVE = {
  enabled: false,
  perPerfect: 0.1,
  perExact: 0.15,
  perGood: 0.03,
  missKeep: 0.5,
  duration: 8,
  extendPerPerfect: 0.6,
  maxDuration: 14,
  approachMul: 0.92,
  approachFloor: 0.7, // s: aun en sobremarcha, ninguna pieza vuela menos que esto
  points: 3,
  pace: 1.12,
};

export class Overdrive {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.meter = 0; // 0..1
    this.on = false;
    this.left = 0; // s que quedan
    this.total = 0; // s que lleva (para el tope)
    this.k = 0; // 0..1 suavizado (efectos)
    this.count = 0; // sobremarchas en esta partida
    this.game.ui?.overdrive?.(0, false);
  }

  /** Multiplicador de puntos del encastre que está por sumarse. */
  get points() { return this.on ? OVERDRIVE.points : 1; }

  /** Tiempo de vuelo de la pieza que aparece. */
  approach(a) {
    if (!this.on) return a;
    return Math.max(Math.min(a, OVERDRIVE.approachFloor), a * OVERDRIVE.approachMul);
  }

  get pace() { return this.on ? OVERDRIVE.pace : 1; }

  /** Tras cada encastre o error (solo Infinito). */
  seat(result, exact = false) {
    const O = OVERDRIVE;
    if (!O.enabled) return;
    if (this.on) {
      if (result === 'miss') return this.stop(true);
      if (result === 'perfect' && this.total + O.extendPerPerfect <= O.maxDuration) this.left += O.extendPerPerfect;
      return;
    }
    if (result === 'miss') this.meter *= O.missKeep;
    else this.meter = Math.min(1, this.meter + (exact ? O.perExact : result === 'perfect' ? O.perPerfect : O.perGood));
    this.game.ui?.overdrive?.(this.meter, false);
    if (this.meter >= 1) this.start();
  }

  start() {
    const g = this.game;
    this.on = true;
    this.left = OVERDRIVE.duration;
    this.total = 0;
    this.count++;
    g.audio?.overdrive?.(true);
    g.drive?.overdriveStart?.();
    g.ui?.overdrive?.(1, true);
    g.ui?.rachaName?.('¡Sobremarcha!', { sub: 'todo vale ×3', overdrive: true });
    try { navigator.vibrate?.([16, 50, 24]); } catch (_) { /* sin vibración */ }
  }

  stop(broken = false) {
    if (!this.on) return;
    this.on = false;
    this.left = 0;
    this.meter = 0;
    this.game.audio?.overdrive?.(false, broken);
    this.game.ui?.overdrive?.(0, false);
  }

  /** active: hay partida de Infinito en juego (si no, se corta y se apaga). */
  update(dt, active) {
    if (!active && this.on) this.stop();
    if (this.on) {
      this.left -= dt;
      this.total += dt;
      this.game.ui?.overdrive?.(Math.max(0, this.left / OVERDRIVE.duration), true);
      if (this.left <= 0) this.stop();
    }
    this.k += ((this.on ? 1 : 0) - this.k) * Math.min(1, dt * (this.on ? 4 : 1.2));
  }
}
