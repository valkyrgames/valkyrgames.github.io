// Perfiles de los engranes del reloj (2D, sin three.js: se verifican en Node con tools/clock-gear-check.mjs).
import { DEDENDUM } from './clock-mech.js';

/**
 * Rueda o piñón de z dientes y módulo m. Diente centrado en el ángulo 0. Los piñones (pocos
 * dientes) llevan la punta más fina para entrar y salir del hueco sin pisar a la rueda.
 */
export function gearSpec(z, m) {
  const pitchR = (z * m) / 2;
  const small = z <= 12;
  const outline = {
    teeth: z,
    rootR: pitchR - DEDENDUM * m,
    tipR: pitchR + (small ? 0.85 : 0.9) * m,
    tipHalf: small ? 0.1 : 0.12,
    rootHalf: small ? 0.27 : 0.28,
  };
  return {
    teeth: z, m, pitchR, outline,
    /** fase (°) para que, con la rueda que lo mueve en 0°, un hueco quede frente a su diente */
    phaseFor() { return 180 + (z % 2 ? 0 : 180 / z); },
  };
}
