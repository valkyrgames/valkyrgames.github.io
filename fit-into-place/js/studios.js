// FONDOS ESTUDIO: un fondo por taller para los niveles de campaña (el Infinito usa los ocho entornos
// de envs.js). Estudio infinito hecho solo con CSS dentro de #bg: pared arriba, piso abajo y una curva
// difusa entre los dos; sin objetos, 0 draw calls. Cada taller cambia color, temperatura, dirección y
// dureza de la luz y atmósfera. Todos son claros en la zona de juego (las piezas son en su mayoría oscuras
// o de color medio) y el tono profundo de cada paleta cae arriba, detrás del HUD.

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/**
 * p: {
 *   wall: [arriba, medio], horizon, floor: [arriba, abajo], split (altura de la curva, %),
 *   key: { c, a, x, y, w, h }        luz principal sobre la pared (posición/tamaño en %)
 *   bounce: { c, a, x, y, w, h }     segunda luz de color (temperatura opuesta o rebote)
 *   floorKey: { c, a, w, h }         reflejo de la luz en el piso
 *   haze: { c, a }                   atmósfera en la curva pared/piso
 *   side: { c, a }                   caída de luz hacia los costados
 *   vig: { c, a }                    viñeta
 *   perfect: color de la luz que se aclara con cada encastre
 * }
 */
function css(p) {
  const s = p.split ?? 64;
  const L = [];
  // haz cenital (solo Metalurgia): luz dura que cae desde arriba, sin bordes
  if (p.shaft) L.push(`radial-gradient(${p.shaft.w}% 75% at ${p.shaft.x}% 0%, ${rgba(p.shaft.c, p.shaft.a)} 0%, ${rgba(p.shaft.c, p.shaft.a * 0.35)} 55%, ${rgba(p.shaft.c, 0)} 100%)`);
  if (p.bounce) L.push(`radial-gradient(${p.bounce.w}% ${p.bounce.h}% at ${p.bounce.x}% ${p.bounce.y}%, ${rgba(p.bounce.c, p.bounce.a)} 0%, ${rgba(p.bounce.c, 0)} 100%)`);
  L.push(`radial-gradient(${p.key.w}% ${p.key.h}% at ${p.key.x}% ${p.key.y}%, ${rgba(p.key.c, p.key.a)} 0%, ${rgba(p.key.c, p.key.a * 0.45)} 42%, ${rgba(p.key.c, 0)} 100%)`);
  const fk = p.floorKey;
  if (fk) L.push(`radial-gradient(${fk.w}% ${fk.h}% at ${p.key.x}% ${s + 15}%, ${rgba(fk.c, fk.a)} 0%, ${rgba(fk.c, 0)} 100%)`);
  L.push(`radial-gradient(140% 13% at 50% ${s}%, ${rgba(p.haze.c, p.haze.a)} 0%, ${rgba(p.haze.c, 0)} 100%)`);
  L.push(`linear-gradient(90deg, ${rgba(p.side.c, p.side.a)} 0%, ${rgba(p.side.c, 0)} 26%, ${rgba(p.side.c, 0)} 74%, ${rgba(p.side.c, p.side.a)} 100%)`);
  L.push(`linear-gradient(180deg, ${p.top || p.wall[0]} 0%, ${p.wall[0]} ${p.topEnd ?? 18}%, ${p.wall[1]} ${s - 22}%, ${p.horizon} ${s - 4}%, ${p.horizon} ${s + 2}%, ${p.floor[0]} ${s + 12}%, ${p.floor[1]} 100%)`);
  return L.join(',');
}

// ids de WORKSHOPS (campaign.js)
export const STUDIOS = {
  // 1 · Carpintería — miel, crema y durazno. Sol cálido y suave desde arriba a la izquierda, rebote durazno.
  carpinteria: {
    top: '#E6BA80', topEnd: 14, wall: ['#F7DFBC', '#FBEAD3'], horizon: '#FDF0E0', floor: ['#FAE5CE', '#F5D5B8'], split: 64,
    key: { c: '#FFF1DA', a: 0.42, x: 34, y: 30, w: 80, h: 48 },
    bounce: { c: '#FFC09A', a: 0.26, x: 92, y: 86, w: 64, h: 36 },
    floorKey: { c: '#FFF3E4', a: 0.26, w: 64, h: 12 },
    haze: { c: '#FFF2E2', a: 0.34 }, side: { c: '#E3A060', a: 0.06 }, vig: { c: '#B0682C', a: 0.07 },
    perfect: '#FFF4E2',
  },
  // 2 · Metalurgia — azul acero y gris frío. Luz cenital fría y más dura (pileta más chica), piso gris pulido.
  metal: {
    top: '#A3B2C4', topEnd: 12, wall: ['#E1E7EE', '#ECF0F5'], horizon: '#F2F5F8', floor: ['#EAEDF2', '#DCE2E9'], split: 61,
    key: { c: '#F8FBFE', a: 0.5, x: 52, y: 22, w: 46, h: 36 },
    shaft: { c: '#FFFFFF', a: 0.38, x: 52, w: 34 },
    bounce: { c: '#8FA8C6', a: 0.24, x: 4, y: 66, w: 46, h: 50 },
    floorKey: { c: '#F6F9FC', a: 0.42, w: 38, h: 7 },
    haze: { c: '#F2F5F9', a: 0.4 }, side: { c: '#6F87A3', a: 0.08 }, vig: { c: '#34465E', a: 0.08 },
    perfect: '#F6FAFF',
  },
  // 3 · Electrónica — verde profundo y turquesa. Verde profundo arriba; laboratorio menta con un resplandor
  // turquesa que sube desde el piso (la luz viene de abajo, como una pantalla).
  electronica: {
    top: '#2F6E5E', topEnd: 10, wall: ['#D4ECE5', '#E1F3EE'], horizon: '#E8F7F3', floor: ['#D8F2EB', '#BEE9DF'], split: 66,
    key: { c: '#F0FBF8', a: 0.4, x: 50, y: 40, w: 74, h: 44 },
    bounce: { c: '#3FD8C2', a: 0.26, x: 50, y: 100, w: 96, h: 30 },
    floorKey: { c: '#9CF2E2', a: 0.22, w: 70, h: 11 },
    haze: { c: '#C6F5EC', a: 0.38 }, side: { c: '#2E7D6C', a: 0.07 }, vig: { c: '#0F3F35', a: 0.08 },
    perfect: '#D8FFF6',
  },
  // 4 · Electrodomésticos — coral y rosa pastel. Luz de día difusa, clave alta, casi sin sombras.
  electrodomesticos: {
    top: '#F0A89A', topEnd: 12, wall: ['#FBE1DB', '#FDEDE9'], horizon: '#FEF2EF', floor: ['#FCE8E3', '#F9DAD3'], split: 63,
    key: { c: '#FFF6F3', a: 0.36, x: 62, y: 30, w: 90, h: 56 },
    bounce: { c: '#FF907C', a: 0.16, x: 4, y: 24, w: 50, h: 44 },
    floorKey: { c: '#FFF2EE', a: 0.24, w: 76, h: 13 },
    haze: { c: '#FFF1ED', a: 0.36 }, side: { c: '#E58272', a: 0.06 }, vig: { c: '#A9524A', a: 0.06 },
    perfect: '#FFF8F6',
  },
  // 5 · Mecánica — grafito y naranja cálido. Grafito arriba; estudio de gris cálido con una luz naranja
  // rasante que entra desde la izquierda.
  mecanica: {
    top: '#6E7178', topEnd: 8, wall: ['#E8E6E3', '#EFECE9'], horizon: '#F3EFEA', floor: ['#ECE8E3', '#DFDAD4'], split: 65,
    key: { c: '#FFF4E8', a: 0.36, x: 54, y: 40, w: 70, h: 42 },
    bounce: { c: '#FF9A48', a: 0.26, x: -4, y: 46, w: 58, h: 64 },
    floorKey: { c: '#FFD9B4', a: 0.22, w: 70, h: 10 },
    haze: { c: '#F2E6DA', a: 0.32 }, side: { c: '#4A4D55', a: 0.08 }, vig: { c: '#1C1E22', a: 0.09 },
    perfect: '#FFD2A8',
  },
  // 6 · Ingeniería Avanzada — azul profundo y violeta. Azul profundo arriba; luz fría de frente y un
  // contraluz violeta desde la derecha.
  avanzada: {
    top: '#2B3373', topEnd: 10, wall: ['#E0E2F4', '#EAECF9'], horizon: '#EFF0FA', floor: ['#E6E8F7', '#D6D9F1'], split: 64,
    key: { c: '#F6F7FF', a: 0.4, x: 46, y: 38, w: 72, h: 44 },
    bounce: { c: '#A07CFF', a: 0.26, x: 104, y: 34, w: 56, h: 66 },
    floorKey: { c: '#C9CFFF', a: 0.24, w: 66, h: 10 },
    haze: { c: '#E6E2FF', a: 0.34 }, side: { c: '#3A3F8A', a: 0.08 }, vig: { c: '#11143A', a: 0.09 },
    perfect: '#D2C4FF',
  },
};

/** Estudio de un taller (o null si el id no es de un taller). */
export const studioOf = (wsId) => STUDIOS[wsId] || null;
/** CSS de fondo (#bg) del estudio. */
export const studioCss = (st) => css(st);
/** Viñeta muy sutil (capa sobre el fondo). */
export const studioVignette = (st) => `radial-gradient(135% 100% at 50% 46%, ${rgba(st.vig.c, 0)} 60%, ${rgba(st.vig.c, st.vig.a)} 100%)`;
/** Luz del encastre: la luz principal se aclara un instante (se anima solo su opacidad). */
export const studioGlow = (st) => `radial-gradient(${st.key.w * 0.9}% ${st.key.h * 0.9}% at ${st.key.x}% ${st.key.y}%, ${rgba(st.perfect, 0.5)} 0%, ${rgba(st.perfect, 0)} 72%)`;
/** Color del horizonte del estudio de un taller (niebla de la escena). */
export const studioHorizon = (wsId) => (STUDIOS[wsId] || STUDIOS.avanzada).horizon;
