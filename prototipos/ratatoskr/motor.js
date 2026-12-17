/*
 * Ratatoskr — motor del juego (prototipo, solo créditos de juego).
 * Lógica pura, sin DOM: la usan el juego (index.html) y la simulación (sim/simular.js).
 * Cada giro devuelve una lista de eventos que la interfaz anima en orden.
 *
 * Grilla de 9x9: cada fila es uno de los nueve mundos, de Asgard (arriba) a Helheim (abajo).
 * Arriba de todo vive el águila; abajo de todo, el dragón.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Motor = factory();
})(this, function () {
  'use strict';

  var COLS = 9, ROWS = 9;

  // Símbolos: 0-7 pagan (0-3 bajos, 4-7 altos), 8 ardilla, 9 chisme, 10 runa (dispersor del bono)
  var HOJA = 0, BELLOTA = 1, PINA = 2, HONGO = 3, PLUMA = 4, AMBAR = 5, CRISTAL = 6, HUEVO = 7;
  var ARDILLA = 8, CHISME = 9, RUNA = 10;
  var NOMBRES = ['Hoja', 'Bellota', 'Piña', 'Hongo', 'Pluma', 'Ámbar', 'Cristal', 'Huevo de oro', 'Ratatoskr', 'Chisme', 'Runa del árbol'];
  function paga(s) { return s >= 0 && s <= HUEVO; }

  // Los nueve mundos: la fila de la grilla y la regla propia de su bono
  var MUNDOS = [
    { id: 'asgard', nombre: 'Asgard', regla: 'El multiplicador arranca en x3.', multInicial: 3 },
    { id: 'vanaheim', nombre: 'Vanaheim', regla: 'Los grupos de 4 ya pagan.', minGrupo: 4 },
    { id: 'alfheim', nombre: 'Alfheim', regla: 'Cada chisme cuenta doble.', chismeVale: 2 },
    { id: 'midgard', nombre: 'Midgard', regla: '15 tiradas en vez de 10.', tiradas: 15 },
    { id: 'jotunheim', nombre: 'Jötunheim', regla: 'Ataques gigantes: el doble de casillas.', ataqueDoble: true },
    { id: 'svartalfheim', nombre: 'Svartálfheim', regla: 'Los símbolos altos pagan doble.', altosX2: true },
    { id: 'niflheim', nombre: 'Niflheim', regla: 'Los medidores arrancan en 2.', medidorInicial: 2 },
    { id: 'muspelheim', nombre: 'Muspelheim', regla: 'Cada carrera suma +1 al multiplicador.', multPorCarrera: 1 },
    { id: 'helheim', nombre: 'Helheim', regla: 'Sin hojas ni bellotas: grupos más grandes.', sinBajos: true }
  ];

  // ---- Matemática (ver MATEMATICA.md) ----
  var CFG = {
    // Pesos de aparición por casilla (índice = símbolo)
    pesos: [14, 14, 13, 13, 12, 11, 10, 9, 0.45, 1.6, 0],
    pesosRuna: 0.33,          // la runa solo aparece en el llenado inicial
    pesosBono: [14, 14, 13, 13, 12, 11, 10, 9, 2.2, 2.4, 0],
    // Valor de cada símbolo (× apuesta total)
    valorGrupo: [0.096, 0.128, 0.16, 0.224, 0.4, 0.64, 0.96, 1.6],   // grupo del tamaño mínimo
    escalaGrupo: [1, 1.5, 2, 3, 4, 5, 7, 10, 14, 18, 25, 35, 50], // índice = tamaño - mínimo (tope en el último)
    valorCarrera: [0.032, 0.048, 0.064, 0.08, 0.128, 0.192, 0.288, 0.48], // cada símbolo que pisa la ardilla
    valorAtaque: [0.048, 0.064, 0.08, 0.112, 0.192, 0.288, 0.432, 0.72], // cada símbolo que destruye un ataque
    umbralBase: 3,            // chismes para que ataque un jefe (en el juego base se vacía cada giro)
    umbralBono: 3,            // en el bono el medidor no se vacía entre tiradas
    pelea: 2,                 // en el bono, si los dos jefes atacan juntos, el multiplicador se duplica
    multMax: 100,
    tiradasBono: 10, extraBono: 5,
    // Ajuste por mundo para que cada bono de un mundo valga lo mismo en promedio (sale de sim/mundos.js)
    factorMundo: [1.750, 2.255, 0.846, 1.339, 1.823, 1.584, 1.858, 0.907, 1.366],
    escalaTotal: 0.914,           // perilla final de RTP: multiplica todos los premios
    premioMaximo: 5000,       // tope de premio por jugada (giro + bono), × apuesta
    maxPasos: 300
  };

  function elegir(pesos, rng) {
    var total = 0, i;
    for (i = 0; i < pesos.length; i++) total += pesos[i];
    var x = rng() * total;
    for (i = 0; i < pesos.length; i++) { x -= pesos[i]; if (x < 0) return i; }
    return pesos.length - 1;
  }

  function buscar(g, sim) {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (g[r][c] === sim) return [r, c];
    return null;
  }

  // Un símbolo nuevo; nunca dos ardillas a la vez
  function nuevo(g, pesos, rng) {
    var s = elegir(pesos, rng);
    while (s === ARDILLA && buscar(g, ARDILLA)) s = elegir(pesos, rng);
    return s;
  }

  function vacia() {
    var g = [];
    for (var r = 0; r < ROWS; r++) { g.push([]); for (var c = 0; c < COLS; c++) g[r].push(-1); }
    return g;
  }
  function copiar(g) { return g.map(function (f) { return f.slice(); }); }

  // Reglas combinadas de uno o más mundos (con 4 o 5 runas se juntan mundos)
  function reglas(mundos) {
    if (!mundos) return null;
    var R = { mundos: mundos, minGrupo: 5, multInicial: 1, chismeVale: 1, tiradas: CFG.tiradasBono,
      ataqueDoble: false, altosX2: false, medidorInicial: 0, multPorCarrera: 0, sinBajos: false, factor: 1 };
    mundos.forEach(function (i) {
      var M = MUNDOS[i];
      if (M.minGrupo) R.minGrupo = M.minGrupo;
      if (M.multInicial) R.multInicial = M.multInicial;
      if (M.chismeVale) R.chismeVale = M.chismeVale;
      if (M.tiradas) R.tiradas = M.tiradas;
      if (M.ataqueDoble) R.ataqueDoble = true;
      if (M.altosX2) R.altosX2 = true;
      if (M.medidorInicial) R.medidorInicial = M.medidorInicial;
      if (M.multPorCarrera) R.multPorCarrera = M.multPorCarrera;
      if (M.sinBajos) R.sinBajos = true;
      R.factor *= CFG.factorMundo[i];
    });
    return R;
  }

  function pesosDe(R) {
    if (!R) return CFG.pesos;
    var p = CFG.pesosBono.slice();
    if (R.sinBajos) { p[HOJA] = 0; p[BELLOTA] = 0; }
    return p;
  }

  function llenar(rng, R) {
    var g = vacia();
    var pesos = pesosDe(R).slice();
    pesos[RUNA] = CFG.pesosRuna;
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) g[r][c] = nuevo(g, pesos, rng);
    if (R && !buscar(g, ARDILLA)) { // en el bono la ardilla siempre está
      g[Math.floor(rng() * ROWS)][Math.floor(rng() * COLS)] = ARDILLA;
    }
    return g;
  }

  // Grupos de símbolos iguales que pagan, conectados en horizontal o vertical
  function grupos(g, minimo) {
    var visto = vacia(), res = [];
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var s = g[r][c];
      if (!paga(s) || visto[r][c] === 1) continue;
      var pila = [[r, c]], celdas = [];
      visto[r][c] = 1;
      while (pila.length) {
        var p = pila.pop(); celdas.push(p);
        for (var d = 0; d < 4; d++) {
          var nr = p[0] + [1, -1, 0, 0][d], nc = p[1] + [0, 0, 1, -1][d];
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && visto[nr][nc] !== 1 && g[nr][nc] === s) {
            visto[nr][nc] = 1; pila.push([nr, nc]);
          }
        }
      }
      if (celdas.length >= minimo) res.push({ sim: s, celdas: celdas });
    }
    return res;
  }

  function pagoGrupo(sim, n, minimo) {
    var e = CFG.escalaGrupo;
    return CFG.valorGrupo[sim] * e[Math.min(n - minimo, e.length - 1)];
  }

  // Gravedad: lo que queda cae, lo nuevo entra desde arriba.
  // desde[r][c] = fila de origen, o negativo (-1, -2, …) si es nuevo
  function caer(g, pesos, rng) {
    var desde = vacia();
    for (var c = 0; c < COLS; c++) {
      var w = ROWS - 1;
      for (var r = ROWS - 1; r >= 0; r--) {
        if (g[r][c] >= 0) { var s = g[r][c]; g[r][c] = -1; g[w][c] = s; desde[w][c] = r; w--; }
      }
      for (var k = 1; w >= 0; w--, k++) desde[w][c] = -k;
    }
    for (var r2 = 0; r2 < ROWS; r2++) for (var c2 = 0; c2 < COLS; c2++) {
      if (g[r2][c2] < 0) g[r2][c2] = nuevo(g, pesos, rng);
    }
    return desde;
  }

  function filasCon(g, sim) {
    var res = [];
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (g[r][c] === sim) res.push([r, c]);
    return res;
  }

  /*
   * Resuelve una tirada. En el bono recibe estado: { R (reglas), medidor: {aguila, dragon}, mult }.
   * Devuelve { eventos, premio (× apuesta), runas: [[fila, col], …], estado }
   */
  function girar(rng, estado) {
    var bono = !!estado;
    var R = bono ? estado.R : null;
    var est = estado || { medidor: { aguila: 0, dragon: 0 }, mult: 1 };
    var umbral = bono ? CFG.umbralBono : CFG.umbralBase;
    var minimo = R ? R.minGrupo : 5;
    var factor = CFG.escalaTotal * (R ? R.factor : 1);
    var pesos = pesosDe(R);
    var g = llenar(rng, R);
    var ev = [{ t: 'llenar', grilla: copiar(g) }];
    var premio = 0, pasos = 0;
    var runas = filasCon(g, RUNA);

    function sumar(x, sim) {
      if (R && R.altosX2 && sim >= PLUMA) x *= 2;
      var v = x * est.mult * factor; premio += v; return v;
    }

    while (pasos++ < CFG.maxPasos) {
      // 1) Grupos
      var gs = grupos(g, minimo);
      if (gs.length) {
        var total = 0;
        gs.forEach(function (gr) {
          gr.premio = sumar(pagoGrupo(gr.sim, gr.celdas.length, minimo), gr.sim); total += gr.premio;
          gr.celdas.forEach(function (p) { g[p[0]][p[1]] = -1; });
        });
        ev.push({ t: 'grupos', grupos: gs, premio: total, mult: est.mult });
        ev.push({ t: 'caer', desde: caer(g, pesos, rng), grilla: copiar(g) });
        continue;
      }

      // 2) Carrera de la ardilla: corre por su columna hacia la punta más lejana
      var pos = buscar(g, ARDILLA);
      if (!pos) break;
      var arriba = pos[0], abajo = ROWS - 1 - pos[0];
      var sube = arriba > abajo || (arriba === abajo && rng() < 0.5);
      var dir = sube ? -1 : 1, quien = sube ? 'aguila' : 'dragon';
      var camino = [], chismes = 0, pc = 0;
      for (var rr = pos[0] + dir; rr >= 0 && rr < ROWS; rr += dir) {
        var s = g[rr][pos[1]], v = 0;
        if (paga(s)) { v = sumar(CFG.valorCarrera[s], s); pc += v; }
        if (s === CHISME) chismes++;
        camino.push([rr, pos[1], s, v]);
        if (s !== RUNA) g[rr][pos[1]] = -1;
      }
      g[pos[0]][pos[1]] = -1;
      var entrega = (1 + chismes) * (R ? R.chismeVale : 1);
      est.medidor[quien] += entrega;
      if (R && R.multPorCarrera) est.mult = Math.min(est.mult + R.multPorCarrera, CFG.multMax);
      ev.push({ t: 'carrera', desde: pos, hacia: quien, camino: camino, chismes: entrega, premio: pc,
        medidor: { aguila: est.medidor.aguila, dragon: est.medidor.dragon }, mult: est.mult });

      // 3) Ataques de los jefes
      var ataca = { aguila: est.medidor.aguila >= umbral, dragon: est.medidor.dragon >= umbral };
      if (bono && ataca.aguila && ataca.dragon) {
        est.mult = Math.min(est.mult * CFG.pelea, CFG.multMax);
        ev.push({ t: 'pelea', mult: est.mult });
      }
      ['aguila', 'dragon'].forEach(function (j) {
        if (!ataca[j]) return;
        est.medidor[j] = Math.max(0, est.medidor[j] - umbral);
        if (bono) est.mult = Math.min(est.mult + 1, CFG.multMax);
        var cuantas = (R && R.ataqueDoble) ? 2 : 1, celdas = [];
        if (j === 'aguila') {
          // el águila elige las columnas que más valen
          var valores = [];
          for (var c3 = 0; c3 < COLS; c3++) {
            var tot = 0;
            for (var r4 = 0; r4 < ROWS; r4++) if (paga(g[r4][c3])) tot += CFG.valorAtaque[g[r4][c3]];
            valores.push([tot, c3]);
          }
          valores.sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; });
          for (var q = 0; q < cuantas; q++) for (var r5 = 0; r5 < ROWS; r5++) celdas.push([r5, valores[q][1]]);
        } else {
          // el dragón muerde las raíces: la fila de abajo
          for (var r6 = ROWS - cuantas; r6 < ROWS; r6++) for (var c4 = 0; c4 < COLS; c4++) celdas.push([r6, c4]);
        }
        var det = [], pa = 0;
        celdas.forEach(function (p) {
          var s5 = g[p[0]][p[1]], v5 = 0;
          if (s5 === RUNA || s5 < 0) return;
          if (paga(s5)) { v5 = sumar(CFG.valorAtaque[s5], s5); pa += v5; }
          det.push([p[0], p[1], s5, v5]);
          g[p[0]][p[1]] = -1;
        });
        ev.push({ t: 'ataque', quien: j, celdas: det, premio: pa, mult: est.mult,
          medidor: { aguila: est.medidor.aguila, dragon: est.medidor.dragon } });
      });
      ev.push({ t: 'caer', desde: caer(g, pesos, rng), grilla: copiar(g) });
    }

    return { eventos: ev, premio: premio, runas: runas, estado: est };
  }

  /*
   * Mundos del bono: la ardilla visita los mundos (filas) donde cayeron las runas.
   * 3 runas = 1 mundo, 4 runas = 2 mundos combinados, 5 o más = 3 mundos combinados.
   */
  function mundosDelBono(runas, rng) {
    var filas = [];
    runas.forEach(function (p) { if (filas.indexOf(p[0]) < 0) filas.push(p[0]); });
    // mezcla y elige
    for (var i = filas.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)), t = filas[i]; filas[i] = filas[j]; filas[j] = t; }
    var n = Math.min(runas.length - 2, 3, filas.length);
    return filas.slice(0, n).sort(function (a, b) { return a - b; });
  }

  function bono(rng, mundos, yaGanado) {
    var R = reglas(mundos);
    var est = { R: R, medidor: { aguila: R.medidorInicial, dragon: R.medidorInicial }, mult: R.multInicial };
    var quedan = R.tiradas, tiradas = [], total = 0;
    while (quedan > 0) {
      quedan--;
      var t = girar(rng, est);
      if (t.runas.length >= 3) { quedan += CFG.extraBono; t.extra = CFG.extraBono; }
      tiradas.push(t); total += t.premio;
      if ((yaGanado || 0) + total >= CFG.premioMaximo) break;
    }
    return { mundos: mundos, tiradas: tiradas, premio: total, inicial: R.tiradas };
  }

  // Una jugada pagada: giro base y, si caen 3 o más runas, el bono.
  function jugada(rng) {
    var base = girar(rng, null);
    var res = { base: base, bono: null, premio: base.premio, tope: false };
    if (base.runas.length >= 3) {
      res.bono = bono(rng, mundosDelBono(base.runas, rng), base.premio);
      res.premio += res.bono.premio;
    }
    if (res.premio >= CFG.premioMaximo) { res.premio = CFG.premioMaximo; res.tope = true; }
    return res;
  }

  return {
    COLS: COLS, ROWS: ROWS, CFG: CFG, NOMBRES: NOMBRES, MUNDOS: MUNDOS,
    SIM: { HOJA: HOJA, BELLOTA: BELLOTA, PINA: PINA, HONGO: HONGO, PLUMA: PLUMA, AMBAR: AMBAR, CRISTAL: CRISTAL, HUEVO: HUEVO, ARDILLA: ARDILLA, CHISME: CHISME, RUNA: RUNA },
    girar: girar, bono: bono, jugada: jugada, mundosDelBono: mundosDelBono, pagoGrupo: pagoGrupo
  };
});
