// Geometría 2D de engranajes (módulo puro, sin three.js => se testea en Node).
// Perfil trapezoidal suavizado, con juego entre dientes para que dos ruedas engranen sin
// tocarse mientras giran. Un diente centrado en el ángulo 0 (y cada 360/N).

export const GEAR = {
  teeth: 12,
  pitchR: 1.2, // radio primitivo: dos ruedas iguales engranan con centros a 2·pitchR
  rootR: 1.04,
  tipR: 1.31,
  tipHalf: 0.12, // medio ancho de la punta (fracción del paso)
  rootHalf: 0.3, // medio ancho de la base (fracción del paso)
};

/** Contorno antihorario [[x, y], ...] de una rueda dentada. */
export function gearOutline({ teeth = GEAR.teeth, rootR = GEAR.rootR, tipR = GEAR.tipR, tipHalf = GEAR.tipHalf, rootHalf = GEAR.rootHalf } = {}, segPerTooth = 24) {
  const pts = [];
  const n = teeth * segPerTooth;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    let u = (t / (Math.PI * 2)) * teeth;
    u -= Math.round(u); // -0.5..0.5, 0 = centro del diente
    const d = Math.abs(u);
    let k;
    if (d <= tipHalf) k = 1;
    else if (d >= rootHalf) k = 0;
    else {
      k = 1 - (d - tipHalf) / (rootHalf - tipHalf);
      k = k * k * (3 - 2 * k) * 0.35 + k * 0.65; // flanco apenas redondeado
    }
    const r = rootR + (tipR - rootR) * k;
    pts.push([Math.cos(t) * r, Math.sin(t) * r]);
  }
  return pts;
}

export function pointInPolygon(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function transform(P, rotDeg, tx = 0, ty = 0) {
  const a = (rotDeg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return P.map(([x, y]) => [x * c - y * s + tx, x * s + y * c + ty]);
}
