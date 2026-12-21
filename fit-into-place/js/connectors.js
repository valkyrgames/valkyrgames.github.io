// Sistema de conectores estándar. Módulo puro (sin three.js) => testeable en Node.
//
// UNA sola interfaz para toda la familia (cambia el patrón de dientes, no las medidas):
//   ENCHUFE (macho): buje r = coreR con N dientes de lados paralelos hasta tipR, largo plugDepth.
//   ZÓCALO (hembra): hueco CERRADO con la misma silueta + holgura `clear`, hondo socketDepth.
// Todo el conector vive adentro del cuerpo de cada pieza (r < 0.83, el cuerpo más angosto mide
// 0.99 en su punto más flaco), así que al encastrar el enchufe desaparece entero y las caras
// exteriores quedan apoyadas una contra otra: no hay dientes a la vista ni huecos.
//
// La tolerancia de juego (PERFECT/GOOD) no es la holgura física: es el rango en el que el chaflán
// de entrada "captura" la pieza y la termina de alinear antes de que entre. Una vez capturada,
// la pieza entra exactamente alineada (holgura física 0.02 por lado, sin intersecciones).

export const PATTERNS = {
  quad: { slots: [0, 90, 180, 270], label: 'Cruz' },
  tri: { slots: [0, 120, 240], label: 'Trébol' },
  duo: { slots: [0, 180], label: 'Doble' },
  hex: { slots: [0, 60, 120, 180, 240, 300], label: 'Hex' },
  mono: { slots: [0], label: 'Llave' },
  key2: { slots: [0, 140], label: 'Llave doble' },
  key3: { slots: [0, 100, 215], label: 'Llave triple' },
};

export const CONNECTOR = {
  coreR: 0.5, // radio del buje del enchufe
  tipR: 0.78, // radio de la punta de los dientes
  hw: 0.13, // medio ancho del diente
  clear: 0.02, // holgura física por lado entre enchufe y zócalo
  plugDepth: 0.42, // largo del enchufe = recorrido de inserción
  socketDepth: 0.44, // profundidad del zócalo (2 centésimas de aire en el fondo, invisible)
  mouth: 0.025, // chaflán de entrada del zócalo
};

/**
 * Silueta 2D (antihoraria) de un conector: círculo r con dientes de medio ancho hw hasta tip.
 * Devuelve [[x, y], ...]. Ángulos en grados, 0 = +X, antihorario.
 */
export function connectorOutline(angles, r, tip, hw, seg = 96) {
  const D = Math.PI / 180;
  const half = Math.asin(Math.min(1, hw / r));
  const baseU = Math.sqrt(Math.max(0, r * r - hw * hw));
  const pts = [];
  const blocked = (t) => angles.some((a) => {
    let d = Math.abs(t - a * D) % (Math.PI * 2);
    d = Math.min(d, Math.PI * 2 - d);
    return d < half + 1e-3;
  });
  for (let i = 0; i < seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    if (!blocked(t)) pts.push({ t, x: Math.cos(t) * r, y: Math.sin(t) * r });
  }
  for (const a of angles) {
    const ux = Math.cos(a * D), uy = Math.sin(a * D), vx = -uy, vy = ux;
    [[baseU, -hw], [tip, -hw], [tip, hw], [baseU, hw]].forEach(([u, v], i) => {
      const x = ux * u + vx * v, y = uy * u + vy * v;
      let t = Math.atan2(y, x);
      if (t < 0) t += Math.PI * 2;
      // las esquinas de la base van al ángulo del borde del círculo para no cruzar la punta
      pts.push({ t: t + i * 1e-7, x, y });
    });
  }
  pts.sort((p, q) => p.t - q.t);
  return pts.map((p) => [p.x, p.y]);
}

export const plugOutline = (angles) => connectorOutline(angles, CONNECTOR.coreR, CONNECTOR.tipR, CONNECTOR.hw);
export const socketOutline = (angles) => connectorOutline(angles, CONNECTOR.coreR + CONNECTOR.clear, CONNECTOR.tipR + CONNECTOR.clear, CONNECTOR.hw + CONNECTOR.clear);

/** Tolerancia de captura (grados) que se usa para un patrón: nunca más de medio período. */
export function clearanceFor(name, perfectTol) {
  return Math.max(1, Math.min(perfectTol, period(name) / 2 - 3));
}

export function wrapDeg(a) {
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

const symCache = new Map();
/** Rotaciones (en grados, [0,360)) que dejan el patrón invariante. Siempre incluye 0. */
export function symmetries(name) {
  if (symCache.has(name)) return symCache.get(name);
  const slots = PATTERNS[name].slots;
  const out = [];
  for (const s of slots) {
    const c = (((s - slots[0]) % 360) + 360) % 360;
    const ok = slots.every((a) => slots.some((b) => Math.abs(wrapDeg(a + c - b)) < 0.01));
    if (ok) out.push(c);
  }
  symCache.set(name, out);
  return out;
}

/** Período angular del patrón (360 / orden de simetría). */
export function period(name) {
  return 360 / symmetries(name).length;
}

/**
 * delta = ánguloEnchufe - ánguloZócalo (grados).
 * Devuelve el error angular mínimo y la rotación de simetría que mejor encaja.
 */
export function alignment(name, delta, step = 0, free = false) {
  // free: pieza redonda (o de 6 caras) sobre un asiento liso: entra en cualquier posición y se
  // queda como la soltaste (no hay dientes que la obliguen a girar), nunca es un error
  if (free) {
    // se queda como la soltaste, redondeado al giro más cercano en que la pieza se ve igual (step):
    // al asentarse no salta. step 1: redonda de verdad; 360: asimétrica, se endereza al entrar.
    const s = step > 1 && step < 360 ? Math.round(delta / step) * step : step >= 360 ? 0 : delta;
    return { error: 0, absError: 0, sym: s };
  }
  let best = Infinity;
  let bestSym = 0;
  for (const c of symmetries(name)) {
    // step: la pieza solo se ve igual cada `step` grados (una pieza asimétrica: 360). Un giro de
    // simetría del conector que no lo es de la pieza NO encaja: la pieza quedaría torcida.
    if (step && step < 360 ? Math.abs(wrapDeg(c - Math.round(c / step) * step)) > 0.5 : step >= 360 && Math.abs(wrapDeg(c)) > 0.5) continue;
    const e = wrapDeg(delta - c);
    if (Math.abs(e) < Math.abs(best)) {
      best = e;
      bestSym = c;
    }
  }
  return { error: best, absError: Math.abs(best), sym: bestSym };
}

export function classify(absError, perfectTol, goodTol) {
  if (absError <= perfectTol) return 'perfect';
  if (absError <= goodTol) return 'good';
  return 'miss';
}
