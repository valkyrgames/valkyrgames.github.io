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
  var RUNA = 9, MANZANA = 10, COMODIN = 11;
  var NOMBRES = ['Rubí', 'Zafiro', 'Esmeralda', 'Amatista', 'Escudo', 'Hacha', 'Yelmo', 'Cuerno', 'Draupnir', 'Runa del árbol', 'Manzana de Iðunn', 'Bellota comodín'];
  var IMAGENES = ['rubi', 'zafiro', 'esmeralda', 'amatista', 'escudo', 'hacha', 'yelmo', 'cuerno', 'anillo', 'runa', 'manzana', 'bellota'];

  // ---- Matemática (ver MATEMATICA.md) ----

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
    escalaBase: 0.702,               // perilla solo del juego base (para equilibrar la subida)
    escalaTotal: 0.484,          // perilla final de RTP: multiplica todos los pagos
    // Ratatoskr tira una bellota comodín (x1) en cada giro del juego base
    bellotasPorGiro: 1,
    minimoConBellota: 7,      // la bellota solo ayuda a un símbolo que ya tiene al menos 7 en la grilla
    // La subida de Ratatoskr: cada símbolo que gana le da savia al árbol. Con 25 de savia la ardilla
    // sube al mundo siguiente y pasa lo de ese mundo, en ese mismo giro. Son 9 mundos; Asgard da tiradas gratis.
    saviaPorMundo: 25,
    probGota: 0.25,           // chance de que un símbolo del juego base traiga gota de savia
    mundos: [
      { id: 'helheim', nombre: 'Helheim', efecto: 'Hel se lleva todas las gemas de un color' },
      { id: 'niflheim', nombre: 'Niflheim', efecto: 'La escarcha copia el símbolo que más hay en 6 casillas' },
      { id: 'muspelheim', nombre: 'Muspelheim', efecto: 'El dragón quema la fila de abajo y una gema' },
      { id: 'svartalfheim', nombre: 'Svartalfheim', efecto: 'Los enanos forjan 3 bellotas x2' },
      { id: 'jotunheim', nombre: 'Jötunheim', efecto: 'El gigante llena una columna con un mismo símbolo' },
      { id: 'midgard', nombre: 'Midgard', efecto: 'El águila convierte un símbolo en otro' },
      { id: 'vanaheim', nombre: 'Vanaheim', efecto: 'Iðunn deja caer 2 manzanas' },
      { id: 'alfheim', nombre: 'Alfheim', efecto: 'Los elfos tiran 3 bellotas x3' },
      { id: 'asgard', nombre: 'Asgard', efecto: '6 tiradas gratis con el multiplicador que no se pierde' }
    ],
    asgardTiradas: 6,
    asgardMult: 0,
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
    if (s === MANZANA) return { s: s, v: valorManzana(rng, pesos === CFG.pesosBono || pesos.bono) };
    // en el juego base algunos símbolos traen una gota de savia: si ganan, la savia sube al árbol
    if (s <= ANILLO && pesos !== CFG.pesosBono && !pesos.bono && rng() < CFG.probGota) return { s: s, gota: 1 };
    return { s: s };
  }

  function copiar(g) { return g.map(function (f) { return f.map(function (c) { return c ? { s: c.s, v: c.v, m: c.m, gota: c.gota } : null; }); }); }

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
  function girar(rng, bono, subida) {
    var enBono = !!bono;
    var pesos = enBono ? CFG.pesosBono : CFG.pesos;
    var filas = enBono ? bono.filas : FILAS_MIN;
    var k = CFG.escalaTotal * (enBono ? 1 : CFG.escalaBase);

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

    // Juego base: Ratatoskr tira su bellota
    var savia = 0, mundos = [], asgard = false;
    function libres() {
      var l = [];
      g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c && c.s !== RUNA && c.s !== MANZANA && c.s !== COMODIN) l.push([rr, cc]); }); });
      return l;
    }
    function poner(cuantas, mult) {
      var l = libres(), items = [];
      for (var b = 0; b < cuantas && l.length; b++) {
        var p = l.splice(Math.floor(rng() * l.length), 1)[0], cas = mult === 'manzana' ? { s: MANZANA, v: valorManzana(rng, false) } : { s: COMODIN, m: mult };
        g[p[0]][p[1]] = cas; items.push({ r: p[0], c: p[1], cas: { s: cas.s, v: cas.v, m: cas.m } });
      }
      return items;
    }
    if (!enBono && subida) {
      ev.push({ t: 'mochila', nivel: 1, items: poner(CFG.bellotasPorGiro, 1), grilla: copiar(g) });
    }
    // lo que pasa al llegar a cada mundo (devuelve true si sacó casillas y hay que hacer caer)
    function llegar(i) {
      var cnt = contar(g), presentes = [], ev0 = { t: 'mundo', mundo: i, id: CFG.mundos[i].id, nombre: CFG.mundos[i].nombre, efecto: CFG.mundos[i].efecto, celdas: [] };
      for (var q = 0; q <= ANILLO; q++) if (cnt[q]) presentes.push(q);
      var masComun = presentes.slice().sort(function (x, y) { return cnt[y] - cnt[x] || y - x; })[0];
      var gemas = presentes.filter(function (x) { return x <= AMATISTA; });
      var quita = false;
      if (i === 0 || i === 2) {
        var gema = gemas.length ? gemas.sort(function (x, y) { return cnt[y] - cnt[x]; })[0] : masComun;
        g.forEach(function (f, rr) { f.forEach(function (c, cc) {
          if (!c) return;
          var fondo = i === 2 && rr === g.length - 1 && c.s !== RUNA;
          if (c.s === gema || fondo) { ev0.celdas.push([rr, cc]); g[rr][cc] = null; }
        }); });
        ev0.sim = gema; quita = true;
      } else if (i === 1) {
        var l = libres().filter(function (p) { return g[p[0]][p[1]].s !== masComun; });
        for (var e = 0; e < 6 && l.length; e++) { var p = l.splice(Math.floor(rng() * l.length), 1)[0]; g[p[0]][p[1]] = { s: masComun }; ev0.celdas.push(p); }
        ev0.sim = masComun;
      } else if (i === 3) {
        ev0.items = poner(3, 2);
      } else if (i === 4) {
        var col = Math.floor(rng() * g[0].length);
        g.forEach(function (f, rr) { if (f[col].s !== RUNA && f[col].s !== MANZANA) { f[col] = { s: masComun }; ev0.celdas.push([rr, col]); } });
        ev0.sim = masComun;
      } else if (i === 5) {
        var otros = presentes.filter(function (x) { return x !== masComun; });
        if (otros.length) {
          var de = otros[Math.floor(rng() * otros.length)];
          g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c.s === de) { c.s = masComun; ev0.celdas.push([rr, cc]); } }); });
          ev0.de = de; ev0.sim = masComun;
        }
      } else if (i === 6) {
        ev0.items = poner(2, 'manzana');
      } else if (i === 7) {
        ev0.items = poner(3, 3);
      } else if (i === 8) {
        asgard = true;
      }
      ev0.grilla = copiar(g);
      ev.push(ev0);
      if (quita) ev.push({ t: 'caer', desde: caer(g, pesosCaida, rng), grilla: copiar(g), maduran: [] });
      return ev0;
    }
    function sumarSavia(n) {
      if (enBono || !subida) return;
      subida.savia += n;
      ev.push({ t: 'savia', savia: Math.min(subida.savia, CFG.saviaPorMundo), mundo: subida.mundo });
      while (subida.savia >= CFG.saviaPorMundo && !asgard) {
        subida.savia -= CFG.saviaPorMundo;
        var i = subida.mundo;
        mundos.push(i);
        var evM = llegar(i);
        subida.mundo = i + 1;
        if (i === 8) { subida.mundo = 0; subida.savia = 0; }
        evM.resto = subida.savia;
      }
    }

    while (pasos++ < CFG.maxPasos) {
      var n = contar(g), ganan = [], minimo = minimoPara(g.length, g[0].length), w = n[COMODIN] || 0;
      for (var s = 0; s <= ANILLO; s++) if ((n[s] || 0) >= minimo) ganan.push(s);
      // las bellotas se suman a UN solo símbolo: el que más paga entre los que completan con ellas
      var ayuda = -1;
      if (w) {
        for (var s2 = ANILLO; s2 >= 0; s2--) if (ganan.indexOf(s2) < 0 && (n[s2] || 0) >= CFG.minimoConBellota && (n[s2] || 0) + w >= minimo) { ayuda = s2; break; }
        if (ayuda >= 0) ganan.push(ayuda);
      }
      if (!ganan.length) break;

      var detalle = [], celdas = [], total = 0, comodines = [], multC = 1;
      ganan.forEach(function (s) {
        var cuantos = (n[s] || 0) + (s === ayuda ? w : 0);
        var v = pagoDe(s, cuantos, g.length, g[0].length) * k;
        if (s === ayuda) {
          g.forEach(function (f) { f.forEach(function (c) { if (c && c.s === COMODIN) multC += (c.m || 1) - 1; }); });
          v *= multC;
        }
        total += v;
        detalle.push({ sim: s, cuantos: cuantos, premio: v, bellota: s === ayuda });
      });
      var gotas = 0;
      g.forEach(function (f, rr) { f.forEach(function (c, cc) {
        if (!c) return;
        if (c.gota && ganan.indexOf(c.s) >= 0) gotas++;
        if (c.s === COMODIN && ayuda >= 0) { comodines.push([rr, cc, c.m || 1]); celdas.push([rr, cc]); g[rr][cc] = null; }
        else if (ganan.indexOf(c.s) >= 0) { celdas.push([rr, cc]); g[rr][cc] = null; }
      }); });
      ganado += total;
      cascadas++;
      ev.push({ t: 'gana', detalle: detalle, celdas: celdas, premio: total, acumulado: ganado, comodines: comodines, multComodin: multC });

      // las manzanas que sobreviven maduran
      var maduran = [];
      g.forEach(function (f, rr) { f.forEach(function (c, cc) { if (c && c.s === MANZANA) { c.v += CFG.maduraPorCascada; maduran.push([rr, cc, c.v]); } }); });
      ev.push({ t: 'caer', desde: caer(g, pesosCaida, rng), grilla: copiar(g), maduran: maduran });
      // cada símbolo ganador con gota le da savia al árbol
      sumarSavia(gotas);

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

    return { eventos: ev, premio: premio, runas: runas, filas: g.length, cascadas: cascadas, mundos: mundos, asgard: asgard };
  }

  function bono(rng, runas, yaGanado, multInicial, tiradasFijas) {
    var est = { filas: FILAS_MIN, mult: multInicial || 0 };
    var inicial = tiradasFijas || CFG.tiradasRunas[Math.min(runas, 6)];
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

  // Una jugada pagada: giro base y, si caen 4 o más runas o se llega a Asgard, las tiradas gratis.
  // subida: { mundo (0-8), savia } — se guarda aparte para cada apuesta; la jugada la actualiza.
  function nuevaSubida() { return { mundo: 0, savia: 0 }; }
  function jugada(rng, subida) {
    subida = subida || nuevaSubida();
    var antes = { mundo: subida.mundo, savia: subida.savia };
    var base = girar(rng, null, subida);
    var res = { base: base, bono: null, premio: base.premio, tope: false, subida: { antes: antes, mundo: subida.mundo, savia: subida.savia, mundos: base.mundos } };
    if (base.runas >= 4 || base.asgard) {
      var porAsgard = base.runas < 4;
      res.bono = bono(rng, porAsgard ? 0 : base.runas, base.premio, CFG.asgardMult * (base.asgard ? 1 : 0), porAsgard ? CFG.asgardTiradas : 0);
      res.bono.multInicial = base.asgard ? CFG.asgardMult : 0;
      res.bono.asgard = base.asgard;
      res.premio += res.bono.premio;
    }
    if (res.premio >= CFG.premioMaximo) { res.premio = CFG.premioMaximo; res.tope = true; }
    return res;
  }

  return {
    COLS: COLS, COLS_MAX: COLS_MAX, FILAS_MIN: FILAS_MIN, FILAS_MAX: FILAS_MAX, CFG: CFG, NOMBRES: NOMBRES, IMAGENES: IMAGENES,
    SIM: { RUBI: RUBI, ZAFIRO: ZAFIRO, ESMERALDA: ESMERALDA, AMATISTA: AMATISTA, ESCUDO: ESCUDO, HACHA: HACHA, YELMO: YELMO, CUERNO: CUERNO, ANILLO: ANILLO, RUNA: RUNA, MANZANA: MANZANA, COMODIN: COMODIN },
    girar: girar, bono: bono, jugada: jugada, nuevaSubida: nuevaSubida, nuevaMochila: nuevaSubida, pagoDe: pagoDe, minimoPara: minimoPara
  };
});
