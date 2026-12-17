/*
 * Ratatoskr y los 9 Reinos — interfaz del prototipo.
 * Pide cada jugada al motor (motor.js) y anima la lista de eventos que devuelve.
 */
(function () {
  'use strict';
  var M = window.Motor, A = window.Arte, CFG = M.CFG, SIM = M.SIM;
  var N = M.ROWS;
  var COLORES = ['#f5c431', '#5fbf6a', '#b9a6ff', '#4f9bd9', '#9aa1ab', '#d9853a', '#9fe3f5', '#ff5a36', '#9a6fd0'];
  var APUESTAS = [0.2, 0.4, 1, 2, 5, 10, 20];

  var $ = function (id) { return document.getElementById(id); };
  var tablero = $('tablero');
  var est = {
    saldo: 1000, iApuesta: 2, ocupado: false, rapido: false, neto: 0,
    inicio: Date.now(), ultimoAviso: Date.now()
  };
  var fichas = [], celda = 44, gap = 3;

  // ---------- Azar: el navegador usa crypto, la simulación usa una semilla ----------
  var rng = (function () {
    var buf = new Uint32Array(64), i = 64;
    return function () {
      if (i >= 64) { crypto.getRandomValues(buf); i = 0; }
      return buf[i++] / 4294967296;
    };
  })();

  // ---------- Utilidades ----------
  function dinero(x) { return x.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms * (est.rapido ? 0.4 : 1)); }); }
  function cuadro() { return new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); }); }
  function apuesta() { return APUESTAS[est.iApuesta]; }
  function xy(r, c) { return [c * (celda + gap), r * (celda + gap)]; }
  function mover(el, r, c) { var p = xy(r, c); el.style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)'; }

  function crearFicha(sim, r, c) {
    var el = document.createElement('div');
    el.className = 'ficha ' + A.nombre(sim);
    el.innerHTML = A.simbolo(sim);
    el.dataset.sim = sim;
    mover(el, r, c);
    tablero.appendChild(el);
    return el;
  }

  function monto(v, r, c) {
    if (!(v > 0)) return;
    var el = document.createElement('div');
    var p = xy(r, c);
    el.className = 'monto';
    el.textContent = dinero(v * apuesta());
    el.style.left = (p[0] + celda / 2 + 6) + 'px';
    el.style.top = (p[1] + celda / 2 + 6) + 'px';
    tablero.appendChild(el);
    setTimeout(function () { el.remove(); }, 1200);
  }

  function quitar(r, c) {
    var el = fichas[r][c];
    if (!el) return;
    el.classList.add('chau');
    fichas[r][c] = null;
    setTimeout(function () { el.remove(); }, 320);
  }

  // ---------- Tamaño ----------
  function medir() {
    var ancho = Math.min(window.innerWidth, 760) - 20 - 18 - 12;
    var alto = window.innerHeight - (window.innerWidth <= 520 ? 330 : 420);
    gap = window.innerWidth <= 520 ? 2 : 3;
    var porAncho = (ancho - 8 * gap) / 9, porAlto = (alto - 8 * gap) / 9;
    celda = Math.max(30, Math.min(64, Math.floor(Math.min(porAncho, porAlto))));
    document.documentElement.style.setProperty('--cell', celda + 'px');
    document.documentElement.style.setProperty('--gap', gap + 'px');
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (fichas[r] && fichas[r][c]) mover(fichas[r][c], r, c);
    document.querySelectorAll('.fila').forEach(function (f, r) { f.style.top = (6 + r * (celda + gap)) + 'px'; });
  }

  // ---------- Armado inicial ----------
  function armar() {
    var reinos = $('reinos');
    M.MUNDOS.forEach(function (m, r) {
      var s = document.createElement('span');
      s.innerHTML = '<em class="largo">' + m.nombre + '</em><em class="corto">' + m.nombre.slice(0, 3) + '</em>';
      s.style.background = COLORES[r];
      s.title = m.nombre + ': ' + m.regla;
      reinos.appendChild(s);
      var f = document.createElement('div');
      f.className = 'fila';
      f.style.background = 'linear-gradient(90deg,' + COLORES[r] + ',transparent 30%,transparent 70%,' + COLORES[r] + ')';
      tablero.appendChild(f);
    });
    $('arteAguila').innerHTML = A.aguila();
    $('arteDragon').innerHTML = A.dragon();
    for (var r = 0; r < N; r++) { fichas.push([]); for (var c = 0; c < N; c++) fichas[r].push(null); }

    // Reglas y pagos
    var lista = $('listaReinos');
    M.MUNDOS.forEach(function (m, i) {
      var li = document.createElement('li');
      li.innerHTML = '<i style="background:' + COLORES[i] + '"></i><b>' + m.nombre + ':</b> ' + m.regla;
      lista.appendChild(li);
    });
    var tp = $('tablaPagos'), e = CFG.escalaGrupo, k = CFG.escalaTotal;
    for (var s = SIM.HUEVO; s >= 0; s--) {
      var d = document.createElement('div');
      d.className = 'pago';
      d.innerHTML = A.simbolo(s) + '<span>5: ' + (CFG.valorGrupo[s] * e[0] * k).toFixed(2) + '<br>10: ' + (CFG.valorGrupo[s] * e[5] * k).toFixed(2) +
        '<br>17+: ' + (CFG.valorGrupo[s] * e[e.length - 1] * k).toFixed(1) + '</span>';
      tp.appendChild(d);
    }
    $('notaMat').textContent = 'Retorno teórico al jugador (RTP): 96% medido en 10 millones de jugadas simuladas. Volatilidad alta. Premio máximo: ' +
      CFG.premioMaximo.toLocaleString('es-AR') + ' veces la apuesta. Los pagos de la ardilla y de los ataques valen menos por símbolo; ver MATEMATICA.md.';

    // Grilla de arranque (sin premio)
    var g = [];
    for (var r2 = 0; r2 < N; r2++) { g.push([]); for (var c2 = 0; c2 < N; c2++) g[r2].push((r2 * 3 + c2 * 5 + (r2 * c2) % 4) % 8); }
    g[4][4] = SIM.ARDILLA;
    medir();
    for (var r3 = 0; r3 < N; r3++) for (var c3 = 0; c3 < N; c3++) fichas[r3][c3] = crearFicha(g[r3][c3], r3, c3);
    pintarLibro();
    refrescar();
  }

  // ---------- Panel ----------
  function refrescar() {
    $('saldo').textContent = dinero(est.saldo);
    $('apuesta').textContent = dinero(apuesta());
    $('menos').disabled = est.ocupado || est.iApuesta === 0;
    $('mas').disabled = est.ocupado || est.iApuesta === APUESTAS.length - 1;
    $('girar').disabled = est.ocupado;
    $('girar').classList.toggle('gira', est.ocupado);
    $('neto').textContent = (est.neto >= 0 ? '+' : '') + dinero(est.neto);
  }

  function medidor(id, v, umbral) {
    var el = $(id), pips = el.querySelectorAll('i');
    pips.forEach(function (p, i) { p.classList.toggle('on', i < Math.min(v, umbral)); });
    el.classList.toggle('extra', v > umbral);
    el.dataset.extra = '+' + (v - umbral);
  }

  function premioPantalla(v) { $('premio').textContent = dinero(v * apuesta()); }

  function cartel(html, ms) {
    var c = $('cartel');
    c.innerHTML = html; c.hidden = false;
    return esperar(ms).then(function () { c.hidden = true; });
  }

  // ---------- Animación de eventos ----------
  async function llenar(g) {
    tablero.querySelectorAll('.ficha').forEach(function (el) { el.classList.add('chau'); setTimeout(function () { el.remove(); }, 300); });
    await esperar(140);
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var el = crearFicha(g[r][c], r - N - 1, c);
      el.style.transitionDelay = (c * 25 + (N - r) * 12) * (est.rapido ? 0.4 : 1) + 'ms';
      fichas[r][c] = el;
    }
    await cuadro();
    for (var r2 = 0; r2 < N; r2++) for (var c2 = 0; c2 < N; c2++) mover(fichas[r2][c2], r2, c2);
    await esperar(520);
    tablero.querySelectorAll('.ficha').forEach(function (el) { el.style.transitionDelay = ''; });
  }

  async function grupos(ev, acum) {
    ev.grupos.forEach(function (gr) {
      gr.celdas.forEach(function (p) { if (fichas[p[0]][p[1]]) fichas[p[0]][p[1]].classList.add('gana'); });
      var rr = 0, cc = 0;
      gr.celdas.forEach(function (p) { rr += p[0]; cc += p[1]; });
      monto(gr.premio, rr / gr.celdas.length, cc / gr.celdas.length);
    });
    acum.v += ev.premio; premioPantalla(acum.v);
    await esperar(620);
    ev.grupos.forEach(function (gr) { gr.celdas.forEach(function (p) { quitar(p[0], p[1]); }); });
    await esperar(200);
  }

  async function caer(ev) {
    var nuevas = [];
    for (var r = 0; r < N; r++) nuevas.push(new Array(N).fill(null));
    for (var c = 0; c < N; c++) {
      var nNuevas = 0;
      for (var r1 = 0; r1 < N; r1++) if (ev.desde[r1][c] < 0) nNuevas++;
      for (var r2 = 0; r2 < N; r2++) {
        var d = ev.desde[r2][c];
        if (d >= 0) nuevas[r2][c] = fichas[d][c];
        else nuevas[r2][c] = crearFicha(ev.grilla[r2][c], r2 - nNuevas - 0.3, c);
      }
    }
    fichas = nuevas;
    await cuadro();
    for (var r3 = 0; r3 < N; r3++) for (var c3 = 0; c3 < N; c3++) if (fichas[r3][c3]) mover(fichas[r3][c3], r3, c3);
    await esperar(330);
  }

  async function carrera(ev, acum, umbral) {
    var r0 = ev.desde[0], c0 = ev.desde[1];
    var ardilla = fichas[r0][c0];
    fichas[r0][c0] = null;
    ardilla.classList.add('gana');
    await esperar(260);
    ardilla.classList.remove('gana');
    ardilla.classList.add('ardilla', 'corre');
    for (var i = 0; i < ev.camino.length; i++) {
      var p = ev.camino[i];
      mover(ardilla, p[0], p[1]);
      await esperar(95);
      if (p[2] !== SIM.RUNA) {
        monto(p[3], p[0], p[1]);
        quitar(p[0], p[1]);
      }
      if (p[3] > 0) { acum.v += p[3]; premioPantalla(acum.v); }
    }
    // sale de la grilla hacia el jefe
    var fuera = ev.hacia === 'aguila' ? -1.4 : N + 0.4;
    mover(ardilla, fuera, c0);
    ardilla.classList.add('chau');
    setTimeout(function () { ardilla.remove(); }, 400);
    await esperar(200);
    medidor('medAguila', ev.medidor.aguila, umbral);
    medidor('medDragon', ev.medidor.dragon, umbral);
    var jefe = document.querySelector(ev.hacia === 'aguila' ? '.jefe-aguila' : '.jefe-dragon');
    var sus = document.createElement('div');
    sus.className = 'susurro'; sus.innerHTML = A.chisme();
    jefe.querySelector('.jefe-arte').appendChild(sus);
    setTimeout(function () { sus.remove(); }, 1100);
    if (ev.medidor[ev.hacia] >= umbral) jefe.classList.add('enojado');
    await esperar(260);
    if (ev.mult > 1) $('bonoMult').textContent = 'x' + ev.mult;
  }

  async function ataque(ev, acum, umbral) {
    var jefe = document.querySelector(ev.quien === 'aguila' ? '.jefe-aguila' : '.jefe-dragon');
    jefe.classList.remove('enojado');
    jefe.classList.remove('ataca'); void jefe.offsetWidth; jefe.classList.add('ataca');
    setTimeout(function () { jefe.classList.remove('ataca'); }, 700);
    await esperar(260);
    // destello sobre las casillas atacadas
    var filas = {}, cols = {};
    ev.celdas.forEach(function (p) { filas[p[0]] = 1; cols[p[1]] = 1; });
    var rayos = [];
    if (ev.quien === 'aguila') {
      Object.keys(cols).forEach(function (c) {
        var d = document.createElement('div'), p = xy(0, +c);
        d.className = 'rayo aguila';
        d.style.left = (p[0] + 6) + 'px'; d.style.top = '0'; d.style.width = celda + 'px'; d.style.height = '100%';
        tablero.appendChild(d); rayos.push(d);
      });
    } else {
      Object.keys(filas).forEach(function (r) {
        var d = document.createElement('div'), p = xy(+r, 0);
        d.className = 'rayo dragon';
        d.style.left = '0'; d.style.top = (p[1] + 6) + 'px'; d.style.width = '100%'; d.style.height = celda + 'px';
        tablero.appendChild(d); rayos.push(d);
      });
    }
    ev.celdas.forEach(function (p) { if (fichas[p[0]][p[1]]) fichas[p[0]][p[1]].classList.add('gana'); });
    await esperar(300);
    ev.celdas.forEach(function (p) { monto(p[3], p[0], p[1]); quitar(p[0], p[1]); });
    acum.v += ev.premio; premioPantalla(acum.v);
    medidor('medAguila', ev.medidor.aguila, umbral);
    medidor('medDragon', ev.medidor.dragon, umbral);
    if (ev.mult > 1) $('bonoMult').textContent = 'x' + ev.mult;
    await esperar(420);
    rayos.forEach(function (d) { d.remove(); });
  }

  async function animar(tirada, acum, umbral) {
    for (var i = 0; i < tirada.eventos.length; i++) {
      var ev = tirada.eventos[i];
      if (ev.t === 'llenar') await llenar(ev.grilla);
      else if (ev.t === 'grupos') await grupos(ev, acum);
      else if (ev.t === 'caer') await caer(ev);
      else if (ev.t === 'carrera') await carrera(ev, acum, umbral);
      else if (ev.t === 'ataque') await ataque(ev, acum, umbral);
      else if (ev.t === 'pelea') {
        $('bonoMult').textContent = 'x' + ev.mult;
        await cartel('<h2>¡PELEA!</h2><p>El águila y el dragón se agarran a picotazos.</p><p class="reino-nombre">Multiplicador x' + ev.mult + '</p>', 1500);
      }
    }
  }

  // ---------- Bono de los 9 Reinos ----------
  function nombresReinos(mundos) { return mundos.map(function (i) { return M.MUNDOS[i].nombre; }).join(' + '); }

  async function jugarBono(bono, total, vistaPrevia) {
    var mundos = bono.mundos, cfgUmbral = CFG.umbralBono;
    var spans = $('reinos').querySelectorAll('span'), filas = tablero.querySelectorAll('.fila');
    // la ardilla "elige" un reino: recorre las filas y se frena en las elegidas
    for (var k = 0; k < 12; k++) {
      var r = k % N;
      spans.forEach(function (s, i) { s.classList.toggle('activo', i === r); });
      await esperar(70 + k * 8);
    }
    spans.forEach(function (s, i) { s.classList.toggle('activo', mundos.indexOf(i) >= 0); });
    filas.forEach(function (f, i) { f.classList.toggle('activa', mundos.indexOf(i) >= 0); });
    document.body.className = 'reino-' + M.MUNDOS[mundos[0]].id;
    var marca = document.createElement('div');
    marca.className = 'marca-reino'; marca.textContent = M.MUNDOS[mundos[0]].nombre;
    tablero.insertBefore(marca, tablero.firstChild);
    var reglas = mundos.map(function (i) { return '<p class="chico"><b>' + M.MUNDOS[i].nombre + ':</b> ' + M.MUNDOS[i].regla + '</p>'; }).join('');
    await cartel(A.chisme().replace('<img', '<img class="personaje"') + '<p>La ardilla viaja a</p><h2>' + nombresReinos(mundos) + '</h2>' + reglas +
      '<p>' + bono.inicial + ' tiradas</p>' + (vistaPrevia ? '<p class="chico">Vista previa: no suma al saldo.</p>' : ''), 3200);

    $('estadoBono').hidden = false;
    $('bonoReino').textContent = nombresReinos(mundos);
    var multIni = 1, medIni = 0;
    mundos.forEach(function (i) { if (M.MUNDOS[i].multInicial) multIni = M.MUNDOS[i].multInicial; if (M.MUNDOS[i].medidorInicial) medIni = M.MUNDOS[i].medidorInicial; });
    $('bonoMult').textContent = 'x' + multIni;
    medidor('medAguila', medIni, cfgUmbral); medidor('medDragon', medIni, cfgUmbral);
    var acumBono = { v: 0 }, quedan = bono.inicial;
    for (var t = 0; t < bono.tiradas.length; t++) {
      quedan--;
      $('bonoTiradas').textContent = quedan;
      var tirada = bono.tiradas[t];
      var antes = acumBono.v;
      await animar(tirada, acumBono, cfgUmbral);
      acumBono.v = antes + tirada.premio;
      $('bonoTotal').textContent = dinero(acumBono.v * apuesta());
      premioPantalla(total + acumBono.v);
      if (tirada.extra) {
        quedan += tirada.extra;
        $('bonoTiradas').textContent = quedan;
        await cartel('<h2>+' + tirada.extra + ' tiradas</h2><p>Cayeron 3 runas más.</p>', 1400);
      }
      await esperar(300);
    }
    await cartel('<p>' + nombresReinos(mundos) + '</p><h2>' + dinero(bono.premio * apuesta()) + '</h2><p>' +
      (bono.premio / 1).toFixed(1).replace('.', ',') + ' veces la apuesta</p>', 2600);
    // vuelta al juego base
    $('estadoBono').hidden = true;
    spans.forEach(function (s) { s.classList.remove('activo'); });
    filas.forEach(function (f) { f.classList.remove('activa'); });
    document.body.className = 'reino-base';
    tablero.querySelectorAll('.marca-reino').forEach(function (m) { m.remove(); });
    medidor('medAguila', 0, CFG.umbralBase); medidor('medDragon', 0, CFG.umbralBase);
    marcarLibro(mundos);
  }

  // ---------- Libro de los 9 Reinos (solo recuerdo, no cambia nada del juego) ----------
  function leerLibro() { try { return JSON.parse(localStorage.getItem('ratatoskr-libro') || '{}'); } catch (e) { return {}; } }
  function marcarLibro(mundos) {
    var l = leerLibro();
    mundos.forEach(function (i) { l[M.MUNDOS[i].id] = (l[M.MUNDOS[i].id] || 0) + 1; });
    try { localStorage.setItem('ratatoskr-libro', JSON.stringify(l)); } catch (e) { /* sin almacenamiento */ }
    pintarLibro();
  }
  function pintarLibro() {
    var l = leerLibro(), cont = $('libro');
    cont.innerHTML = '';
    M.MUNDOS.forEach(function (m, i) {
      var d = document.createElement('div');
      var visto = l[m.id] > 0;
      d.className = visto ? 'visto' : '';
      if (visto) d.style.background = COLORES[i];
      d.innerHTML = m.nombre + '<small>' + (visto ? 'Visitado ' + l[m.id] + (l[m.id] === 1 ? ' vez' : ' veces') : 'Sin descubrir') + '</small>' +
        '<small><a href="#" data-reino="' + i + '">Probar este reino</a></small>';
      cont.appendChild(d);
    });
  }

  // ---------- Jugar ----------
  async function girar() {
    if (est.ocupado) return;
    if (est.saldo < apuesta() - 1e-9) {
      $('cartel').hidden = false;
      $('cartel').innerHTML = '<h2>Sin créditos</h2><p>Esto es una demo: podés recargar créditos de juego gratis.</p><p><button class="btn-ok" id="recargar">Recargar 1.000</button></p>';
      $('recargar').onclick = function () { est.saldo = 1000; $('cartel').hidden = true; refrescar(); };
      return;
    }
    est.ocupado = true;
    est.saldo -= apuesta(); est.neto -= apuesta();
    refrescar();
    premioPantalla(0);
    var j = M.jugada(rng);
    var acum = { v: 0 };
    medidor('medAguila', 0, CFG.umbralBase); medidor('medDragon', 0, CFG.umbralBase);
    await animar(j.base, acum, CFG.umbralBase);
    var base = Math.min(j.base.premio, CFG.premioMaximo);
    est.saldo += base * apuesta(); est.neto += base * apuesta();
    premioPantalla(base);
    refrescar();
    if (j.bono) {
      fichas.forEach(function (fila) { fila.forEach(function (el) { if (el && +el.dataset.sim === SIM.RUNA) el.classList.add('gana'); }); });
      await cartel(A.ardilla().replace('<img', '<img class="personaje"') + '<h2>¡' + j.base.runas.length + ' runas!</h2><p>Ratatoskr se va de viaje por el árbol.</p>', 1800);
      await jugarBono(j.bono, base, false);
      var resto = j.premio - base;
      est.saldo += resto * apuesta(); est.neto += resto * apuesta();
    }
    premioPantalla(j.premio);
    if (j.premio >= 20) {
      await cartel('<h2>' + (j.tope ? '¡PREMIO MÁXIMO!' : j.premio >= 100 ? '¡ÉPICO!' : '¡GRAN PREMIO!') + '</h2><p class="reino-nombre">' + dinero(j.premio * apuesta()) + '</p>', 2200);
    }
    est.ocupado = false;
    refrescar();
    avisoTiempo();
  }

  async function probarReino(i) {
    if (est.ocupado) return;
    $('modalLibro').close();
    est.ocupado = true; refrescar();
    var b = M.bono(rng, [i], 0);
    await jugarBono(b, 0, true);
    premioPantalla(0);
    est.ocupado = false; refrescar();
  }

  // ---------- Juego responsable: tiempo de sesión y aviso cada 20 minutos ----------
  function reloj() {
    var s = Math.floor((Date.now() - est.inicio) / 1000);
    $('tiempo').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function avisoTiempo() {
    if (Date.now() - est.ultimoAviso < 20 * 60 * 1000) return;
    est.ultimoAviso = Date.now();
    var min = Math.round((Date.now() - est.inicio) / 60000);
    $('pausaTexto').textContent = 'Llevás ' + min + ' minutos jugando. Resultado de la sesión: ' + (est.neto >= 0 ? '+' : '') + dinero(est.neto) + ' créditos de juego.';
    $('modalPausa').showModal();
  }

  // ---------- Eventos ----------
  $('girar').addEventListener('click', girar);
  $('menos').addEventListener('click', function () { if (est.iApuesta > 0) { est.iApuesta--; refrescar(); } });
  $('mas').addEventListener('click', function () { if (est.iApuesta < APUESTAS.length - 1) { est.iApuesta++; refrescar(); } });
  $('rapido').addEventListener('click', function () {
    est.rapido = !est.rapido;
    this.setAttribute('aria-pressed', est.rapido);
    document.documentElement.style.setProperty('--vel', est.rapido ? 0.45 : 1);
  });
  $('btnInfo').addEventListener('click', function () { $('modalInfo').showModal(); });
  $('btnLibro').addEventListener('click', function () { pintarLibro(); $('modalLibro').showModal(); });
  $('lnkResp').addEventListener('click', function (e) { e.preventDefault(); $('modalResp').showModal(); });
  $('libro').addEventListener('click', function (e) {
    var a = e.target.closest('[data-reino]');
    if (a) { e.preventDefault(); probarReino(+a.dataset.reino); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !document.querySelector('dialog[open]')) { e.preventDefault(); girar(); }
  });
  window.addEventListener('resize', medir);
  setInterval(reloj, 1000);

  armar();
  window.__ratatoskr = { est: est, girar: girar, probarReino: probarReino };
})();
