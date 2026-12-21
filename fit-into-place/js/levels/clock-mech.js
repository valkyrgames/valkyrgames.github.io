// RELOJ MECÁNICO — mecánica pura (sin three.js => se verifica en Node con tools/clock-mech-check.mjs).
//
// Arquitectura: reloj de mesa a cuerda, tren de 3 móviles (central, tercera, escape), escape de
// áncora (Graham) y péndulo que bate segundos. Entre el eje central (minutos) y el de escape
// (segundos) hay dos engranes: los dos giran en el mismo sentido, horario visto de frente. Una sola variable de tiempo τ (segundos) mueve todo:
//   péndulo  θ(τ) = A · sen(π τ)            (período 2 s: una batida por segundo)
//   escape   avanza medio diente (6°) en cada batida, cuando el péndulo pasa por el centro
//   el resto sale del ángulo del escape por las relaciones de dientes (nada gira "porque sí").
//
// Sentidos (vista de frente, + = antihorario): cada engrane invierte el sentido. Las agujas giran
// en sentido horario visto de frente (ángulo negativo).

export const TRAIN = {
  // pares que engranan: rueda (dientes) -> piñón (dientes) del móvil siguiente, módulo
  barrel: { wheel: 48, m: 0.12 }, // barrilete -> piñón central
  center: { pinion: 8, wheel: 64, m: 0.12 }, // central -> piñón de la tercera
  third: { pinion: 8, wheel: 60, m: 0.12 }, // tercera -> piñón de escape
  escape: { pinion: 8, wheel: 30 }, // rueda de escape de 30 dientes (Graham)
};
export const DEDENDUM = 1.2; // fondo del diente = r primitivo - 1.2 m (addendum = 1 m)

export const MOTION = {
  // minutería: dos pares a la misma distancia entre ejes (como en un reloj real)
  cannon: { pinion: 12, m: 0.1 }, // piñón de cañón (en el eje central) -> rueda de minutos
  minute: { wheel: 36, pinion: 10, m2: 0.096 }, // rueda de minutos 36 / piñón de minutos 10
  hour: { wheel: 40 }, // rueda de horas (concéntrica con el cañón)
};

export const PEND = {
  period: 2, // s (una batida por segundo)
  amp: 4.5, // ° de amplitud (un Graham real anda en 2–4°; algo más para que se lea)
  impulse: 0.14, // s que dura el avance del escape alrededor del paso por el centro
};

export const STOPWORK = { slots: 5 }; // cruz de Malta de 5 ranuras -> 4 vueltas de cuerda (24 h)

const pitchR = (z, m) => (z * m) / 2;
export const RATIO = {
  barrelToCenter: TRAIN.barrel.wheel / TRAIN.center.pinion, // 6
  centerToThird: TRAIN.center.wheel / TRAIN.third.pinion, // 8
  thirdToEscape: TRAIN.third.wheel / TRAIN.escape.pinion, // 7.5
  cannonToMinute: MOTION.minute.wheel / MOTION.cannon.pinion, // 3
  minuteToHour: MOTION.hour.wheel / MOTION.minute.pinion, // 4
};
RATIO.centerToEscape = RATIO.centerToThird * RATIO.thirdToEscape; // 60
RATIO.minuteToHourHand = RATIO.cannonToMinute * RATIO.minuteToHour; // 12

/** Distancias entre ejes (iguales a la suma de radios primitivos). */
export const DIST = {
  barrelCenter: pitchR(TRAIN.barrel.wheel, TRAIN.barrel.m) + pitchR(TRAIN.center.pinion, TRAIN.barrel.m),
  centerThird: pitchR(TRAIN.center.wheel, TRAIN.center.m) + pitchR(TRAIN.third.pinion, TRAIN.center.m),
  thirdEscape: pitchR(TRAIN.third.wheel, TRAIN.third.m) + pitchR(TRAIN.escape.pinion, TRAIN.third.m),
  cannonMinute: pitchR(MOTION.cannon.pinion, MOTION.cannon.m) + pitchR(MOTION.minute.wheel, MOTION.cannon.m),
  minuteHour: pitchR(MOTION.minute.pinion, MOTION.minute.m2) + pitchR(MOTION.hour.wheel, MOTION.minute.m2),
};

const D = Math.PI / 180;
const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

/** Ángulo del péndulo (°): en τ = 0 está en un extremo (reposo con el escape trabado). */
export function pendulum(tau, amp = 1) {
  return -PEND.amp * amp * Math.cos((Math.PI * 2 * tau) / PEND.period);
}

/**
 * Batidas acumuladas. El péndulo cruza el centro en τ = k + 0.5: ahí una paleta suelta un diente
 * y el escape avanza medio diente durante el impulso; el resto del tiempo queda trabado.
 */
export function beats(tau) {
  const k = Math.floor(tau);
  const local = tau - k - 0.5; // 0 = cruce por el centro
  return k + smooth((local + PEND.impulse / 2) / PEND.impulse);
}

/**
 * Estado completo del reloj a tiempo τ (s). amp: amplitud del péndulo (0..1 de la nominal).
 * Ángulos en grados, en el marco de cada eje visto de frente (+ = antihorario).
 */
export function clockState(tau, { amp = 1, setMin = 0 } = {}) {
  const pend = pendulum(tau, amp);
  const b = beats(tau);
  const toothDeg = 360 / TRAIN.escape.wheel;
  // la rueda de escape gira en sentido horario (la aguja de segundos va en su eje)
  const escape = -(toothDeg / 2) * b;
  const third = -escape / RATIO.thirdToEscape;
  const center = -third / RATIO.centerToThird;
  const barrel = -center / RATIO.barrelToCenter;
  // minutería: el cañón va con el eje central salvo el ajuste (patina sobre su muelle de fricción)
  const cannon = center + setMin;
  const minuteWheel = -cannon / RATIO.cannonToMinute;
  const hour = -minuteWheel / RATIO.minuteToHour;
  return {
    pend, anchor: pend, escape, third, center, barrel, cannon, minuteWheel, hour,
    hands: { second: escape, minute: cannon, hour },
  };
}

export { pitchR };
