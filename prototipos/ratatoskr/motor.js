/*
 * Ratatoskr y los 9 Reinos — motor del juego (prototipo, solo créditos de juego).
 * Lógica pura, sin DOM: la usan el juego (juego.js) y la simulación (sim/simular.js).
 * Cada giro devuelve una lista de eventos que la interfaz anima en orden.
 *
 * Pagos por cantidad: 8 o más símbolos iguales en cualquier lugar de la grilla pagan.
 * La grilla tiene 6 columnas y crece de 5 a 8 filas cuando el árbol abre sus raíces.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Motor = factory();
})(this, function () {
  'use strict';

  var COLS = 6, COLS_MAX = 7, FILAS_MIN = 5, FILAS_MAX = 8;

  // Símbolos: 0-3 gemas rúnicas (bajos), 4-8 objetos (altos), 9 runa del árbol, 10 manzana de Iðunn
  var RUBI = 0, ZAFIRO = 1, ESMERALDA = 2, AMATISTA = 3, ESCUDO = 4, HACHA = 5, YELMO = 6, CUERNO = 7, ANILLO = 8;
  var RUNA = 9, MANZANA = 10;
  var NOMBRES = ['Rubí', 'Zafiro', 'Esmeralda', 'Amatista', 'Escudo', 'Hacha', 'Yelmo', 'Cuerno', 'Draupnir', 'Runa del árbol', 'Manzana de Iðunn'];
  var IMAGENES = ['rubi', 'zafiro', 'esmeralda', 'amatista', 'escudo', 'hacha', 'yelmo', 'cuerno', 'anillo', 'runa', 'manzana'];

  // ---- Matemática (ver MATEMATICA.md) ----
  var YELMO_MAX = 7; // el chisme solo toca gemas y objetos (no Draupnir, runas ni manzanas)

  var CFG = {
    // Pesos de aparición por casilla (índice = símbolo). La runa solo cae en el llenado inicial.
    pesos: [18, 17, 16, 15, 12, 10, 8, 6, 4, 2.2, 0.25],
    pesosBono: [18, 17, 16, 15, 12, 10, 8, 6, 4, 1.2, 5],
    // Pago por cantidad (× apuesta): [8-9, 10-11, 12 o más]
    tabla: [
      [0.25, 0.75, 2], [0.4, 0.9, 4], [0.5, 1, 5], [0.8, 1.2, 8],
      [1, 1.5, 10], [1.5, 2, 12], [2, 5, 15], [2.5, 10, 25], [10, 25, 50]
    ],
    minimo: 8,
    // Runas: pago y tiradas gratis según cuántas caen
    pagoRunas: { 4: 3, 5: 5, 6: 100 },
    tiradasRunas: { 4: 14, 5: 17, 6: 22 },
    extraBono: 5,             // 3 runas durante el bono dan 5 tiradas más
    // Valor inicial de cada manzana: [valor, peso]
    manzanas: [[2, 40], [3, 25], [4, 12], [5, 9], [8, 6], [10, 4], [15, 2], [20, 1.2], [25, 0.5], [50, 0.25], [100, 0.05]],
    manzanasBono: [[2, 30], [3, 25], [5, 18], [8, 12], [10, 8], [15, 4], [20, 2], [25, 1], [50, 0.5], [100, 0.1]],
    maduraPorCascada: 1,      // cada cascada que sobrevive, la manzana suma +1
    cascadasPorFila: 2,       // juego base: cada 2 cascadas el árbol abre una fila nueva (hasta 8)
    dragonCascadas: 2,        // bono: con 2 cascadas en una tirada el dragón muerde y abre una fila para todo el bono
    aguilaProb: 0.22,
    ramaProb: 0.4,            // juego base: cuando el árbol crece, probabilidad de que sea de costado (Ratatoskr roe una rama)
    chismeProb: 0.10,         // juego base: probabilidad de que Ratatoskr cuente un chisme al arrancar la tirada
    chismeAguila: 0.55,       // de esos chismes, cuántos ofenden al águila (si no, al dragón)         // bono: probabilidad de que el águila chille en una tirada con manzanas (las duplica)
    escalaTotal: 0.774,          // perilla final de RTP: multiplica todos los pagos
    premioMaximo: 5000,
    maxPasos: 200
  };

  function elegir(pesos, rng) {
    var total = 0, i;
    for (i = 0; i < pesos.length; i++) total += pesos[i];
    var x = rng() * total;
    for (i = 0; i < pesos.length; i++) { x -= pesos[i]; if (x < 0) return i; }
    return pesos.length - 1;
  }

  function valorManzana(rng, enBono) {
    var t = enBono ? CFG.manzanasBono : CFG.manzanas;
    return t[elegir(t.map(function (m) { return m[1]; }), rng)][0];
  }

  // Una casilla: { s: símbolo, v: valor si es manzana }
  function nueva(pesos, rng) {
    var s = elegir(pesos, rng);
    return s === MANZANA ? { s: s, v: valorManzana(rng, pesos === CFG.pesosBono || pesos.bono) } : { s: s };
  }

  function copiar(g) { return g.map(function (f) { return f.map(function (c) { return c ? { s: c.s, v: c.v } : null; }); }); }

  function filaNueva(pesos, rng, cols) {
    var f = [];
    for (var c = 0; c < (cols || COLS); c++) f.push(nueva(pesos, rng));
    return f;
  }

  function contar(g) {
    var n = {};
    g.forEach(function (f) { f.forEach(function (c) { if (c) n[c.s] = (n[c.s] || 0) + 1; }); });
    return n;
  }

  // Cuántos iguales hacen falta: 8 con 6x5, y uno más por cada fila o columna que abre el árbol
  function minimoPara(filas, cols) { return CFG.minimo + (filas - FILAS_MIN) + ((cols || COLS) - COLS); }

  // Pago según cuántos hay por encima del mínimo: [mínimo o +1, +2 o +3, +4 o más]
  function pagoDe(s, n, filas, cols) {
    var t = CFG.tabla[s], extra = n - minimoPara(filas || FILAS_MIN, cols);
    return extra >= 4 ? t[2] : extra >= 2 ? t[1] : t[0];
  }

  // Cascada: lo que queda cae, entra lo nuevo desde arriba. desde[r][c] = fila de origen, o negativo si es nuevo.
  function caer(g, pesos, rng) {
    var F = g.length, C = g[0].length, desde = [];
    for (var r = 0; r < F; r++) desde.push(new Array(C).fill(0));
    for (var c = 0; c < C; c++) {
      var w = F - 1;
      for (var r1 = F - 1; r1 >= 0; r1--) {
        if (g[r1][c]) { var x = g[r1][c]; g[r1][c] = null; g[w][c] = x; desde[w][c] = r1; w--; }
      }
      for (var k = 1; w >= 0; w--, k++) { desde[w][c] = -k; g[w][c] = nueva(pesos, rng); }
    }
    return desde;
  }

  function manzanasEn(g) {
    var res = [];
    g.forEach(function (f, r) { f.forEach(function (c, cc) { if (c && c.s === MANZANA) res.push([r, cc, c.v]); }); });
    return res;
  }

  /*
   * Una tirada.
   * bono (opcional): { filas, mult }. En el bono las filas abiertas y el multiplicador de Ratatoskr se guardan.
   * Devuelve { eventos, premio (× apuesta), runas, filas }
   */
  function girar(rng, bono) {
    var enBono = !!bono;
    var pesos = enBono ? CFG.pesosBono : CFG.pesos;
    var filas = enBono ? bono.filas : FILAS_MIN;
    var k = CFG.escalaTotal;

    var g = [];
    for (var r = 0; r < filas; r++) g.push(filaNueva(pesos, rng));
    var pesosCaida = pesos.slice(); pesosCaida[RUNA] = 0; pesosCaida.bono = enBono;

    var ev = [{ t: 'llenar', grilla: copiar(g) }];
    var runas = contar(g)[RUNA] || 0;
    var ganado = 0, cascadas = 0, pasos = 0;

    // El águila (solo en el bono) chilla al arrancar si hay manzanas: las duplica
    if (enBono && manzanasEn(g).length && rng() < CFG.aguilaProb) {
      var celdasA = [];
      g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c.s === MANZANA) { c.v *= 2; celdasA.push([rr, cc, c.v]); } }); });
      ev.push({ t: 'aguila', manzanas: celdasA });
    }

    // Juego base: Ratatoskr cuenta un chisme y el ofendido reacciona
    if (!enBono && rng() < CFG.chismeProb) {
      var cnt = contar(g), presentes = [];
      for (var q = 0; q <= YELMO_MAX; q++) if (cnt[q]) presentes.push(q);
      if (presentes.length >= 2) {
        if (rng() < CFG.chismeAguila) {
          // el águila baja en picada: todos los de un tipo pasan a ser de otro tipo
          var a = presentes[Math.floor(rng() * presentes.length)];
          var otros = presentes.filter(function (x) { return x !== a; });
          var de = otros[Math.floor(rng() * otros.length)], cambian = [];
          g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c.s === de) { c.s = a; cambian.push([rr, cc]); } }); });
          ev.push({ t: 'chisme', quien: 'aguila', de: de, a: a, celdas: cambian, grilla: copiar(g) });
        } else {
          // el dragón roe la raíz: se come todos los de un tipo bajo y caen nuevos
          var bajos = presentes.filter(function (x) { return x <= 3; });
          if (!bajos.length) bajos = presentes;
          var come = bajos[Math.floor(rng() * bajos.length)], comidas = [];
          g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c.s === come) { comidas.push([rr, cc]); g[rr][cc] = null; } }); });
          ev.push({ t: 'chisme', quien: 'dragon', sim: come, celdas: comidas });
          ev.push({ t: 'caer', desde: caer(g, pesosCaida, rng), grilla: copiar(g), maduran: [] });
        }
      }
    }

    while (pasos++ < CFG.maxPasos) {
      var n = contar(g), ganan = [], minimo = minimoPara(g.length, g[0].length);
      for (var s = 0; s <= ANILLO; s++) if ((n[s] || 0) >= minimo) ganan.push(s);
      if (!ganan.length) break;

      var detalle = [], celdas = [], total = 0;
      ganan.forEach(function (s) {
        var v = pagoDe(s, n[s], g.length, g[0].length) * k;
        total += v;
        detalle.push({ sim: s, cuantos: n[s], premio: v });
      });
      g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c && ganan.indexOf(c.s) >= 0) { celdas.push([rr, cc]); g[rr][cc] = null; } }); });
      ganado += total;
      cascadas++;
      ev.push({ t: 'gana', detalle: detalle, celdas: celdas, premio: total, acumulado: ganado });

      // las manzanas que sobreviven maduran
      var maduran = [];
      g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c && c.s === MANZANA) { c.v += CFG.maduraPorCascada; maduran.push([rr, cc, c.v]); } }); });
      ev.push({ t: 'caer', desde: caer(g, pesosCaida, rng), grilla: copiar(g), maduran: maduran });

      // el árbol crece: en el base cada 2 cascadas (para abajo con las raíces o de costado si Ratatoskr roe una rama);
      // en el bono muerde el dragón
      if (enBono) {
        if (g.length < FILAS_MAX && cascadas === CFG.dragonCascadas) {
          var nfB = filaNueva(pesosCaida, rng, g[0].length);
          g.push(nfB); bono.filas = g.length;
          ev.push({ t: 'dragon', fila: nfB.map(function (c) { return { s: c.s, v: c.v }; }), filas: g.length });
        }
      } else if (cascadas % CFG.cascadasPorFila === 0) {
        var puedeAbajo = g.length < FILAS_MAX, puedeCostado = g[0].length < COLS_MAX;
        var costado = puedeCostado && (!puedeAbajo || rng() < CFG.ramaProb);
        if (costado) {
          var izq = rng() < 0.5, col = [];
          g.forEach(function (f) { var c = nueva(pesosCaida, rng); col.push({ s: c.s, v: c.v }); if (izq) f.unshift(c); else f.push(c); });
          ev.push({ t: 'rama', lado: izq ? 'izq' : 'der', col: col, cols: g[0].length });
        } else if (puedeAbajo) {
          var nf = filaNueva(pesosCaida, rng, g[0].length);
          g.push(nf);
          ev.push({ t: 'raices', fila: nf.map(function (c) { return { s: c.s, v: c.v }; }), filas: g.length });
        }
      }
    }

    var pr = runas >= 4 ? (CFG.pagoRunas[Math.min(runas, 6)] || 0) * k : 0;

    // Multiplicadores: las manzanas que quedan al final
    var mz = manzanasEn(g), suma = 0;
    mz.forEach(function (m) { suma += m[2]; });
    var premio = ganado;
    if (enBono && ganado > 0) {
      // Ratatoskr se lleva las manzanas al multiplicador del bono, que no se pierde entre tiradas
      bono.mult += suma;
      if (bono.mult > 0) {
        premio = ganado * bono.mult;
        ev.push({ t: 'ardilla', manzanas: mz, suma: suma, mult: bono.mult, antes: ganado, premio: premio });
      }
    } else if (ganado > 0 && suma > 0) {
      premio = ganado * suma;
      ev.push({ t: 'manzanas', manzanas: mz, suma: suma, antes: ganado, premio: premio });
    }
    if (pr) ev.push({ t: 'runas', cuantas: runas, premio: pr });
    premio += pr;

    return { eventos: ev, premio: premio, runas: runas, filas: g.length };
  }

  function bono(rng, runas, yaGanado) {
    var est = { filas: FILAS_MIN, mult: 0 };
    var inicial = CFG.tiradasRunas[Math.min(runas, 6)];
    var quedan = inicial, tiradas = [], total = 0;
    while (quedan > 0) {
      quedan--;
      var t = girar(rng, est);
      if (t.runas >= 3) { quedan += CFG.extraBono; t.extra = CFG.extraBono; }
      t.multFinal = est.mult;
      tiradas.push(t); total += t.premio;
      if ((yaGanado || 0) + total >= CFG.premioMaximo) break;
    }
    return { tiradas: tiradas, premio: total, inicial: inicial };
  }

  // Una jugada pagada: giro base y, si caen 4 o más runas, las tiradas gratis.
  function jugada(rng) {
    var base = girar(rng, null);
    var res = { base: base, bono: null, premio: base.premio, tope: false };
    if (base.runas >= 4) {
      res.bono = bono(rng, base.runas, base.premio);
      res.premio += res.bono.premio;
    }
    if (res.premio >= CFG.premioMaximo) { res.premio = CFG.premioMaximo; res.tope = true; }
    return res;
  }

  return {
    COLS: COLS, COLS_MAX: COLS_MAX, FILAS_MIN: FILAS_MIN, FILAS_MAX: FILAS_MAX, CFG: CFG, NOMBRES: NOMBRES, IMAGENES: IMAGENES,
    SIM: { RUBI: RUBI, ZAFIRO: ZAFIRO, ESMERALDA: ESMERALDA, AMATISTA: AMATISTA, ESCUDO: ESCUDO, HACHA: HACHA, YELMO: YELMO, CUERNO: CUERNO, ANILLO: ANILLO, RUNA: RUNA, MANZANA: MANZANA },
    girar: girar, bono: bono, jugada: jugada, pagoDe: pagoDe, minimoPara: minimoPara
  };
});
