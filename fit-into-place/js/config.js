// Fit Into Place — parámetros ajustables. Todo lo "tuneable" vive acá.

// Paleta de la familia de piezas aprobada.
export const PALETTE = {
  yellow: '#FFC21A',
  orange: '#FF7A1F',
  coral: '#FF5A6E',
  violet: '#8B4DFF',
  teal: '#17C3A5',
  sky: '#3FB2FF',
  white: '#F6F3FF',
  cream: '#F6F3FF',
  gold: '#FFD25A',
  socket: '#3B2A7A',
};

// Color de cuerpo -> color de dientes (contraste, como en las referencias).
// [cuerpo, acento/enchufe]
export const COLOR_PAIRS = [
  ['violet', 'yellow'],
  ['yellow', 'violet'],
  ['teal', 'coral'],
  ['coral', 'yellow'],
  ['orange', 'sky'],
  ['sky', 'yellow'],
  ['yellow', 'coral'],
  ['violet', 'white'],
  ['teal', 'yellow'],
];

export const CONFIG = {
  input: {
    degPerScreenWidth: 300, // cruzar la pantalla de lado a lado = 300°
    tapMaxMovePx: 9,
    tapMaxMs: 240,
    keyboardDegPerSec: 260,
  },
  flight: {
    spawnZ: 3.3, // distancia desde el zócalo donde nace la pieza
    slamTime: 0.11, // segundos hasta el contacto tras un toque
    spawnPop: 0.16,
  },
  feel: {
    // --- encastre (todo esto se puede tocar en vivo en el banco de pruebas) ---
    captureDist: 0.3, // a qué distancia de la boca se decide el veredicto y el chaflán alinea
    insertCurve: 'hermite', // 'hermite' (entra con su velocidad y frena) | 'easeOut' | 'linear'
    endSpeed: 0.3, // velocidad al tocar las caras, relativa a la de entrada (frenado previo)
    insertStretch: 1.0, // >1 = inserción más lenta y visible
    insertMin: 0.14, // duración mínima de la inserción (s)
    insertMax: 0.3,
    pushback: 1.1, // velocidad con la que el conjunto cede al recibir la pieza (u/s)
    squash: 0.7, // compresión de la pieza al asentar
    settleStiffness: 520, // resorte del asentamiento (más alto = más seco)
    settleDamping: 17,
    chainSlideTime: 0.32,
    hitstopPerfect: 0.03, // micro pausa en el instante del CLACK (segundos)
    hitstopMiss: 0.06,
    rimGlow: true, // brillo sutil del borde del zócalo cuando está alineada
  },
  momentum: {
    perPerfect: 0.03, // +3% de velocidad por perfecto encadenado
    max: 0.36,
    goodKeep: 0.5, // un GOOD conserva la mitad del impulso
  },
  lives: { max: 3, regenEveryPerfects: 10 },
  scoring: {
    perfectBase: 10,
    goodPoints: 5,
    maxMultiplier: 30,
    slamBonus: 0.5, // +50% si el jugador "clavó" la pieza con un toque
    exactBonus: 0.5, // infinito: +50% si entró casi perfecta (clavada exacta)
    exactDeg: 2, // grados de error máximos para la clavada exacta
  },
  camera: {
    fov: 36,
    // El eje de ensamblaje cruza la pantalla vertical casi en el plano de la imagen (~70° de la
    // línea de visión): se ve la boca del zócalo de frente-costado y el enchufe de perfil, y la
    // estructura se aleja hacia arriba sin tapar el punto de unión.
    axis: [0.4, -0.85, 0.35], // hacia donde llegan las piezas (abajo-derecha)
    offset: [1.8, -1.2, 22],
    lookAt: [0.2, -0.3, 0], // el zócalo queda un poco arriba del centro; abajo, el recorrido de la pieza
  },
  chain: {
    sway: 1, // vaivén lento de TODO el conjunto (nunca entre piezas)
  },
};
