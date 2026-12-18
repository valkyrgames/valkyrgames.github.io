// Simulación Monte Carlo de Ratatoskr: mide RTP, frecuencia y volatilidad.
// Uso: node sim/simular.js [giros] [semilla]
'use strict';
var Motor = require('../motor.js');
var N = +(process.argv[2] || 1000000), semilla = +(process.argv[3] || 12345);

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var rng = mulberry32(semilla);

var total = 0, total2 = 0, conPremio = 0, bonos = 0, totalBono = 0, totalBase = 0, maximo = 0, topes = 0;
var cortes = [1, 10, 100, 1000], sobre = [0, 0, 0, 0];
var mochila = Motor.nuevaMochila(), niveles = [0, 0, 0, 0, 0, 0], abrazos = 0, premioAbrazo = 0;
for (var i = 0; i < N; i++) {
  niveles[mochila.nivel]++;
  var j = Motor.jugada(rng, mochila);
  if (j.serpiente.abrazo) { abrazos++; premioAbrazo += j.base.premio; }
  var w = j.premio;
  total += w; total2 += w * w;
  if (w > 0) conPremio++;
  if (j.bono) { bonos++; totalBono += j.bono.premio; }
  totalBase += j.base.premio;
  if (w > maximo) maximo = w;
  if (j.tope) topes++;
  for (var k = 0; k < cortes.length; k++) if (w >= cortes[k]) sobre[k]++;
}
var rtp = total / N, desvio = Math.sqrt(total2 / N - rtp * rtp);
function pct(x) { return (100 * x).toFixed(2) + '%'; }
console.log('Giros:', N, '· semilla', semilla);
console.log('RTP:', pct(rtp), '(base', pct(totalBase / N) + ', bono', pct(totalBono / N) + ')');
console.log('Giros con premio:', pct(conPremio / N), '(1 cada', (N / conPremio).toFixed(2) + ')');
console.log('Bono: 1 cada', (N / bonos).toFixed(0), 'giros · paga en promedio', (totalBono / bonos).toFixed(1) + 'x');
console.log('Desvío estándar por giro:', desvio.toFixed(2), '· índice de volatilidad (1,96·σ):', (1.96 * desvio).toFixed(1));
console.log('Premio máximo visto:', maximo.toFixed(1) + 'x · llegaron al tope de', Motor.CFG.premioMaximo + 'x:', topes);
cortes.forEach(function (c, k) { console.log('  Premios ≥', c + 'x: 1 cada', sobre[k] ? (N / sobre[k]).toFixed(0) : '—', 'giros'); });
console.log('Nivel de la mochila al girar:', niveles.slice(1).map(function (x, i) { return 'N' + (i + 1) + ' ' + pct(x / N); }).join(' · '));
var se = desvio / Math.sqrt(N);
console.log('Margen del RTP (95%): ±' + pct(1.96 * se));

console.log('Abrazo de Jörmungandr: 1 cada ' + (N / Math.max(1, abrazos)).toFixed(1) + ' giros · el giro paga en promedio ' + (premioAbrazo / Math.max(1, abrazos)).toFixed(2) + 'x');
