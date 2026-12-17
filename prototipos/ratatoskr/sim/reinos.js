// Mide cuánto paga en promedio el bono de cada reino por separado (con factorMundo = 1)
// y propone el factor de cada reino para que todos valgan lo mismo.
// Uso: node sim/reinos.js [bonos por reino] [semilla]
'use strict';
var Motor = require('../motor.js');
var N = +(process.argv[2] || 3000), semilla = +(process.argv[3] || 99);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var rng = mulberry32(semilla);
var guardado = Motor.CFG.factorMundo.slice();
Motor.CFG.factorMundo = guardado.map(function () { return 1; });
var prom = [];
Motor.MUNDOS.forEach(function (m, i) {
  var t = 0;
  for (var k = 0; k < N; k++) t += Math.min(Motor.bono(rng, [i], 0).premio, Motor.CFG.premioMaximo);
  prom.push(t / N);
});
var media = prom.reduce(function (a, b) { return a + b; }, 0) / prom.length;
Motor.MUNDOS.forEach(function (m, i) { console.log(m.nombre.padEnd(14), 'promedio', prom[i].toFixed(1) + 'x', '· factor sugerido', (media / prom[i]).toFixed(3)); });
console.log('Media:', media.toFixed(1) + 'x');
console.log('factorMundo: [' + prom.map(function (p) { return (media / p).toFixed(3); }).join(', ') + ']');
