/* Ratatoskr · La subida por el Yggdrasil.
   El fondo es el árbol con los 9 mundos. Ratatoskr espera en la rama del último mundo al que llegó;
   la savia que juntan los símbolos con gota sube por el camino hasta el próximo mundo, y con 25 de savia
   la ardilla trepa, salta de un tronco al otro y llega: el mundo se enciende.
   API (window.Subida):
     medir()                      recalcula el tamaño del árbol en pantalla
     poner(estado)                deja todo como está la subida {mundo, savia}, sin animar
     savia(n)                     sube la savia hasta n (0..25) con animación
     viajar()                     la ardilla viaja al mundo siguiente; devuelve una promesa
     encender(i)                  el mundo i se enciende
     reiniciar()                  después de Asgard: todo se apaga y la ardilla baja a las raíces
     ardillaEnPantalla()          [x, y] de la ardilla en la pantalla
     mundoEnPantalla(i)           [x, y] del centro del mundo i
     pose(nombre)                 'sentada' | 'festeja' | 'lanza'
*/
(function () {
  'use strict';
  // Todo se mide en px de la pantalla. Los 9 mundos son medallones colgados en los troncos:
  // los pares en el tronco izquierdo, los impares en el derecho, de abajo hacia arriba, y Asgard arriba en el medio.
  // En el celu van en una tira arriba del slot.
  var IW = innerWidth, IH = innerHeight, ESC = 1;
  var MUNDOS = [
    { id: 'helheim', color: '#b884ff', part: 'pluma' }, { id: 'niflheim', color: '#bff4ff', part: 'agua' },
    { id: 'muspelheim', color: '#ff7a1a', part: 'fuego' }, { id: 'svartalfheim', color: '#ffb14a', part: 'fuego' },
    { id: 'jotunheim', color: '#d8e6ff', part: 'agua' }, { id: 'midgard', color: '#9be36a', part: 'hojas' },
    { id: 'vanaheim', color: '#7dff9a', part: 'hojas' }, { id: 'alfheim', color: '#c9a8ff', part: 'pluma' },
    { id: 'asgard', color: '#ffe27a', part: 'oro' }
  ];
  var INICIO = { x: 0, y: 0 }, PARADAS = [], TAM = 80, TIRA = false, COL = null, RAMA = false, HUECO = false, TRONCO = { i: 100, d: 1200 };
  function geometria() {
    IW = innerWidth; IH = innerHeight;
    // la ardilla corre por la rama de arriba del marco: la savia se llena bajo sus pies y en la punta espera el próximo mundo
    var tr = document.querySelector('.tronco'), rt = tr ? tr.getBoundingClientRect() : { left: IW * 0.1, top: 60, width: IW * 0.8, height: IH * 0.7 };
    var cel = IW <= 700 || IH > IW;
    RAMA = true; TIRA = false; COL = null;
    var xL = rt.left + rt.width * (cel ? 0.16 : 0.27), xR = rt.left + rt.width * (cel ? 0.8 : 0.66);
    var pie = rt.top + rt.height * (cel ? 0.075 : 0.085);
    TAM = cel ? 38 : Math.max(48, Math.min(74, IH * 0.085));
    ESC = cel ? 0.5 : Math.max(0.55, Math.min(1.5, IH / 620));
    INICIO = { x: xL, y: pie };
    var mx = xR, my = pie - TAM * 0.42;
    // en compu el próximo mundo vive en el hueco derecho del marco (el espejo del hueco izquierdo)
    var hz = document.getElementById('mochila'), mr = document.getElementById('marco');
    var rh = hz && hz.getBoundingClientRect(), rm = mr && mr.getBoundingClientRect();
    HUECO = !cel && rh && rh.width > 20;
    if (HUECO) { mx = rm.left + rm.right - (rh.left + rh.width / 2); my = rh.top + rh.height * 0.52; TAM = rh.height * 1.18; xR = rt.left + rt.width * 0.7; }
    PARADAS = MUNDOS.map(function () { return { x: HUECO ? xR : xR - TAM * 0.62, y: pie, mx: mx, my: my, l: 'i' }; });
    velos.forEach(function (v, i) { v.querySelector('img').src = 'img/ui/' + (HUECO ? 'mn-' : 'm-') + MUNDOS[i].id + '.webp'; });
    return;
    TIRA = IH > IW || IW <= 700; COL = null;
    var tI = document.querySelector('.pz.tronco-i'), tD = document.querySelector('.pz.tronco-d');
    if (TIRA) {
      // celu: tira de medallones entre el logo y el slot
      var marco = document.getElementById('marco'), r = marco ? marco.getBoundingClientRect() : { top: 220 };
      TAM = Math.min(40, (IW - 24) / 9.6);
      var y = Math.max(TAM * 0.9, r.top - TAM * 0.85), x0 = (IW - TAM * 9 * 1.06) / 2 + TAM * 0.53;
      PARADAS = MUNDOS.map(function (m, i) { return { x: x0 + i * TAM * 1.06, y: y, mx: x0 + i * TAM * 1.06, my: y, l: 'c' }; });
      INICIO = { x: x0 - TAM * 0.9, y: y };
      ESC = 0.55;
    } else {
      // compu: enredadera vertical chica a la izquierda del slot; la ardilla trepa de mundo en mundo
      var mr = document.getElementById('marco'), rr = mr ? mr.getBoundingClientRect() : { left: 200 };
      var hueco = Math.max(70, rr.left);
      COL = { x: Math.max(70, Math.min(hueco * 0.45, 110)) };
      TAM = Math.max(34, Math.min(46, IH * 0.055));
      var yTop = IH * 0.2, yBot = IH * 0.78;
      PARADAS = MUNDOS.map(function (m, i) {
        var y = yBot - (yBot - yTop) * i / 8;
        return { x: COL.x, y: y + TAM * 0.45, mx: COL.x - TAM * 0.85, my: y, l: 'i' };
      });
      INICIO = { x: COL.x, y: IH * 0.87 };
      ESC = Math.max(0.5, Math.min(0.72, IH / 1300));
    }
    if (false) {
      var ri = tI ? tI.getBoundingClientRect() : { left: -40, width: 400 }, rd = tD ? tD.getBoundingClientRect() : { left: IW - 360, width: 400 };
      TRONCO = { i: ri.left + ri.width * 0.43, d: rd.left + rd.width * 0.57 };
      TAM = Math.max(58, Math.min(92, IH * 0.11));
      PARADAS = MUNDOS.map(function (m, i) {
        if (i === 8) return { x: IW / 2, y: TAM * 0.62 + 6, mx: IW / 2, my: TAM * 0.62 + 6, l: 'c' };
        var izq = i % 2 === 0, k = Math.floor(i / 2), y = IH * ((izq ? 0.755 : 0.68) - k * 0.15);
        var x = izq ? TRONCO.i : TRONCO.d;
        return { x: x, y: y - TAM * 0.42, mx: x, my: y, l: izq ? 'i' : 'd' };
      });
      INICIO = { x: TRONCO.i, y: IH * 0.97 };
      ESC = Math.max(0.75, Math.min(1.2, IH / 800));
    }
  }
  // Camino de una parada a la siguiente: trepa por su tronco hasta la altura del mundo nuevo y salta al otro tronco.
  // Cada tramo: {x, y, tipo} donde tipo dice cómo se llega a ese punto ('corre', 'trepa', 'salta').
  function camino(i) {
    var A = i === 0 ? INICIO : PARADAS[i - 1], B = PARADAS[i];
    if (RAMA) return [{ x: INICIO.x, y: INICIO.y }, { x: B.x, y: B.y, tipo: 'corre' }];
    if (TIRA) return [{ x: A.x, y: A.y }, { x: B.x, y: B.y, tipo: i === 0 ? 'corre' : 'salta' }];
    if (i === 0 || COL) return [{ x: A.x, y: A.y }, { x: B.x, y: B.y, tipo: 'trepa' }];
    var yJ = Math.min(A.y, B.y - TAM * 0.3);
    var pts = [{ x: A.x, y: A.y }];
    if (A.y - yJ > 8) pts.push({ x: A.x, y: yJ, tipo: 'trepa' });
    pts.push({ x: B.x, y: B.y, tipo: 'salta' });
    return pts;
  }

  var api = { medir: nada, poner: nada, savia: nada, viajar: function () { return Promise.resolve(); }, encender: nada, reiniciar: function () { return Promise.resolve(); },
    ardillaEnPantalla: function () { return [innerWidth / 2, 0]; }, mundoEnPantalla: function () { return [innerWidth / 2, 0]; }, pose: nada, rapido: false };
  function nada() {}
  window.Subida = api;
  var fondo = document.getElementById('escenario'), capa = document.getElementById('escenarioArriba');
  if (!fondo || !capa) return;

  // ---------- armado ----------
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + IW + ' ' + IH);
  svg.setAttribute('class', 'camino-savia');
  svg.innerHTML = '<defs><filter id="brilloSavia" filterUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
    '<path class="cs-tallo" d=""/><path class="cs-fondo" d=""/><path class="cs-savia" d="" filter="url(#brilloSavia)"/><circle class="cs-punta" r="9" filter="url(#brilloSavia)"/>';
  capa.appendChild(svg); // arriba del marco: la savia se ve sobre la rama
  var pTallo = svg.querySelector('.cs-tallo'), pFondo = svg.querySelector('.cs-fondo'), pSavia = svg.querySelector('.cs-savia'), punta = svg.querySelector('.cs-punta');
  var velos = MUNDOS.map(function (mu, i) {
    var v = document.createElement('div');
    v.className = 'medallon';
    v.style.setProperty('--c', mu.color);
    v.innerHTML = '<img src="img/ui/m-' + mu.id + '.webp" alt=""><span class="velo-nombre">' + (window.Motor ? Motor.CFG.mundos[i].nombre : mu.id) + '</span>';
    capa.appendChild(v);
    return v;
  });
  var placa = document.createElement('img'); placa.className = 'placa-proximo'; placa.src = 'img/ui/placa-mundo.webp'; placa.alt = ''; capa.insertBefore(placa, velos[0]);
  var ard = document.createElement('div');
  ard.className = 'trepadora sentada';
  // ---------- la ardilla nueva: cuadros reales sacados de video a 24 fps (img/ardilla2) ----------
  // cada hoja es una grilla de 8 columnas de celdas de 384x279; los pies van al 97% de la celda
  var HOJAS = { reposo: { n: 40, filas: 5 }, corre: { n: 19, filas: 3 }, lanza: { n: 65, filas: 9 }, salta: { n: 40, filas: 5 } };
  var html = '<div class="tr-cuerpo">';
  Object.keys(HOJAS).forEach(function (k) { html += '<div class="hoja2 h-' + k + '"><img src="img/ardilla2/' + k + '.webp" alt="" decoding="sync"></div>'; });
  ard.innerHTML = html + '</div>';
  capa.appendChild(ard);
  var cuerpo = ard.querySelector('.tr-cuerpo'), hojaVista = null;
  Object.keys(HOJAS).forEach(function (k) {
    var h = HOJAS[k]; h.el = ard.querySelector('.h-' + k); h.img = h.el.querySelector('img');
    h.img.style.width = '800%'; h.img.style.height = (h.filas * 100) + '%';
  });
  function mostrar(k, n) {
    var h = HOJAS[k]; n = Math.max(0, Math.min(h.n - 1, n | 0));
    if (hojaVista !== k) { if (hojaVista) HOJAS[hojaVista].el.classList.remove('ve'); h.el.classList.add('ve'); hojaVista = k; }
    h.img.style.transform = 'translate(' + (-(n % 8) * 12.5) + '%,' + (-Math.floor(n / 8) * 100 / h.filas).toFixed(4) + '%)';
  }
  // modo: 'reposo' (respira y parpadea solo), 'lanza' (tira la bellota) u 'otro' (lo maneja el recorrido)
  var modo = 'reposo', tic = { t: 0, k: 0, dir: 1, lanzaK: 0, alSoltar: null, alTerminar: null };
  var SOLTAR = 46; // cuadro del lanzamiento en que la bellota deja la mano
  (function ticker(ts) {
    var dt = tic.t ? Math.min(60, ts - tic.t) : 0; tic.t = ts;
    if (modo === 'reposo') {
      tic.acc = (tic.acc || 0) + dt;
      while (tic.acc > 1000 / 24) { tic.acc -= 1000 / 24; tic.k += tic.dir; if (tic.k >= 39) { tic.k = 39; tic.dir = -1; } else if (tic.k <= 0) { tic.k = 0; tic.dir = 1; } }
      mostrar('reposo', tic.k);
    } else if (modo === 'lanza') {
      tic.lanzaK += dt / (1000 / (api.rapido ? 80 : 44));
      if (tic.alSoltar && tic.lanzaK >= SOLTAR) { var f = tic.alSoltar; tic.alSoltar = null; f(); }
      if (tic.lanzaK >= HOJAS.lanza.n - 1) { modo = 'reposo'; tic.k = 0; tic.dir = 1; }
      else mostrar('lanza', tic.lanzaK);
    }
    requestAnimationFrame(ticker);
  })(performance.now());
  // tira la bellota: la promesa se cumple justo cuando la suelta; después vuelve sola al reposo
  api.lanzar = function () {
    if (viajando) return Promise.resolve();
    return new Promise(function (ok) { modo = 'lanza'; tic.lanzaK = 0; tic.alSoltar = ok; cuerpo.style.transform = ''; });
  };
  // equivalencias con los cuadros viejos: 4-7 salto, 8 llega, 9 festeja, 10 chisme, 11 susto
  function cuadroTrepa(n) {
    modo = 'otro';
    if (n === 4) mostrar('salta', 9); else if (n === 5) mostrar('salta', 15); else if (n === 6) mostrar('corre', 4);
    else if (n === 7) mostrar('salta', 17); else if (n === 9) mostrar('lanza', 36); else if (n === 11) mostrar('salta', 8);
    else mostrar('reposo', n === 10 ? 20 : 0);
  }
  var CICLO_TREPA = [0, 12, 1, 13, 2, 14, 3, 15];

  var estado = { mundo: 0, savia: 0 }, pos = { x: 0, y: 0, a: 0, espejo: false }, largo = 1, saviaVista = 0;
  function aPantalla(x, y) { return [x, y]; }
  var reMedir = 0;
  api.medir = function (otra) {
    // el marco se acomoda con animación: se vuelve a medir cuando termina
    if (otra !== true) { clearTimeout(reMedir); reMedir = setTimeout(function () { api.medir(true); }, 700); }
    geometria();
    svg.setAttribute('viewBox', '0 0 ' + IW + ' ' + IH);
    capa.classList.toggle('tira', TIRA); fondo.classList.toggle('tira', TIRA); capa.classList.toggle('columna', !!COL); capa.classList.toggle('rama', RAMA); fondo.classList.toggle('rama', RAMA);
    pTallo.setAttribute('d', COL ? 'M' + COL.x + ' ' + INICIO.y + ' L' + COL.x + ' ' + (PARADAS[8].y - TAM * 0.4) : '');
    velos.forEach(function (v, i) {
      var P = PARADAS[i], t = i === 8 && !TIRA && !COL && !RAMA ? TAM * 1.2 : TAM;
      v.style.width = v.style.height = t + 'px';
      v.style.left = (P.mx - t / 2) + 'px'; v.style.top = (P.my - t / 2) + 'px';
    });
    placa.style.display = 'none';
    if (false) { var pw = TAM * 3.3; placa.style.width = pw + 'px'; placa.style.left = (PARADAS[0].mx - pw / 2) + 'px'; placa.style.top = (PARADAS[0].my - pw * 0.42 * 188 / 585) + 'px'; placa.style.display = ''; } else placa.style.display = 'none';
    ard.style.width = (TIRA ? 54 : 118 * ESC) + 'px';
    if (RAMA) ard.style.width = (cel() ? 100 : 132 * ESC) + 'px';
    if (!viajando) { sentarEn(estado.mundo - 1); dibujarCamino(); }
  };
  function cel() { return IW <= 700 || IH > IW; }
  function xDe() { return INICIO.x + (PARADAS[0].x - INICIO.x) * 0.3; } // descansa en la rama y solo corre cuando el frasco se llena
  var corriendoSavia = Promise.resolve();
  // corre por la rama hasta donde llegó la savia
  async function correA(x) {
    if (Math.abs(x - pos.x) < 3) return;
    var izq = x < pos.x;
    if (pos.espejo !== izq) { pos.espejo = izq; await girarSuave(); }
    await tramo({ x: pos.x, y: pos.y }, { x: x, y: INICIO.y, tipo: 'corre' }, true, true);
    ard.className = 'trepadora sentada'; vis.sqx = vis.sqy = 1; pos.a = 0;
    await asentarse();
    if (pos.espejo) { pos.espejo = false; await girarSuave(); }
  }
  api.__nada = function () {
  };
  api.ardillaEnPantalla = function () { var w = ard.offsetWidth, h = ard.offsetHeight; return [pos.x + w * 0.2 * (pos.espejo ? -1 : 1), pos.y - h * 0.78]; };
  api.mundoEnPantalla = function (i) { var P = PARADAS[i]; return [P.mx, P.my]; };
  var viajando = false;

  // frenada: los últimos cuadros del aterrizaje y queda en reposo
  // se asienta: los cuadros del aterrizaje del video (frena con peso y queda quieta)
  async function asentarse() {
    modo = 'otro'; cuerpo.style.transform = '';
    var t0 = performance.now(), fps = api.rapido ? 70 : 40;
    await new Promise(function (ok) {
      (function p(ts) { var k = 18 + (ts - t0) / (1000 / fps); if (k >= 39) { ok(); return; } mostrar('salta', k); pintar(); requestAnimationFrame(p); })(t0);
    });
    modo = 'reposo'; tic.k = 0; tic.dir = 1;
  }
  function cuadroQuieta(n) { if (n >= 3) { if (modo !== 'lanza') { modo = 'reposo'; } return; } modo = 'otro'; mostrar('salta', 30 + n * 3); }
  var cuadroCorre = 0;
  // corre16: los 8 cuadros dibujados con un intermedio cada uno, hecho por flujo óptico (sin mezcla, no deja imagen doble)
  function cuadroSig() { modo = 'otro'; cuadroCorre = (cuadroCorre + 1) % 19; mostrar('corre', cuadroCorre); }
  // movimiento del cuerpo atado a la fase de la zancada: sube en la estirada y baja al apoyar, se inclina un poco.
  // Va continuo entre cuadro y cuadro, así el ojo no ve el salto de imagen.
  function cuerpoFase(f, trepa) {
    cuerpo.style.transform = ''; return; // los cuadros del video ya traen el movimiento del cuerpo
    var ph = f * Math.PI * 2;
    cuerpo.style.transform = trepa
      ? 'translateX(' + (Math.sin(ph) * 2.5).toFixed(2) + '%) rotate(' + (Math.sin(ph) * 2.2).toFixed(2) + 'deg)'
      : 'translateY(' + (-Math.cos(ph) * 4 - 1).toFixed(2) + '%) rotate(' + (Math.sin(ph) * 2.5).toFixed(2) + 'deg) scale(' + (1 + Math.cos(ph) * 0.025).toFixed(3) + ',' + (1 - Math.cos(ph) * 0.025).toFixed(3) + ')';
  }
  // lo que se ve se acerca suave a lo que pide el recorrido: el giro del cuerpo se amortigua y al cambiar
  // de dirección se da vuelta en 140 ms (se achica de costado y se abre para el otro lado), sin saltos
  var vis = { a: 0, sx: 1, sqx: 1, sqy: 1, t: 0 };
  function pintar(salto) {
    var ahora = performance.now(), dt = vis.t ? Math.min(50, ahora - vis.t) : 1000; vis.t = ahora;
    var objA = pos.a, objS = pos.espejo ? -1 : 1;
    if (salto || dt >= 1000) { vis.a = objA; vis.sx = objS; }
    else {
      vis.a += (objA - vis.a) * Math.min(1, dt / 90);
      var paso = dt / 140 * 2;
      vis.sx = vis.sx < objS ? Math.min(objS, vis.sx + paso) : Math.max(objS, vis.sx - paso);
    }
    var sx = Math.abs(vis.sx) < 0.15 ? (vis.sx < 0 ? -0.15 : 0.15) : vis.sx;
    ard.style.left = pos.x.toFixed(1) + 'px'; ard.style.top = pos.y.toFixed(1) + 'px';
    ard.style.transform = 'translate(-50%,-97%) rotate(' + vis.a.toFixed(2) + 'deg) scale(' + (sx * vis.sqx).toFixed(3) + ',' + vis.sqy.toFixed(3) + ')';
  }
  function pathDe(pts) {
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (var k = 1; k < pts.length; k++) {
      var p = pts[k], q = pts[k - 1];
      if (p.tipo === 'salta') {
        var cx = (p.x + q.x) / 2, cy = Math.min(p.y, q.y) - Math.max(40, Math.abs(p.x - q.x) * 0.18);
        d += ' Q' + cx + ' ' + cy + ' ' + p.x + ' ' + p.y;
      } else d += ' L' + p.x + ' ' + p.y;
    }
    return d;
  }
  function dibujarCamino() {
    var d = pathDe(camino(estado.mundo));
    pFondo.setAttribute('d', d); pSavia.setAttribute('d', d);
    largo = pSavia.getTotalLength() || 1;
    pSavia.style.strokeDasharray = largo + ' ' + largo;
    mostrarSavia(saviaVista);
  }
  var encendido = document.getElementById('arbolEncendido');
  // la savia turquesa sube por el trenzado de los troncos: hasta la rama del último mundo y un poco más según la savia
  function nivel(mundo, f) {
    if (mundo > 8) return 100;
    if (TIRA || COL) return Math.min(100, (mundo + f) / 9 * 100);
    var y0 = mundo === 0 ? IH : PARADAS[mundo - 1].my, y1 = mundo === 8 ? 0 : PARADAS[mundo].my, y = y0 + (y1 - y0) * f;
    return Math.max(0, Math.min(100, (IH - y) / IH * 100 + (mundo === 0 && f === 0 ? 0 : 2)));
  }
  function mostrarSavia(n) {
    var f = Math.max(0, Math.min(1, n / Motor.CFG.saviaPorMundo));
    if (encendido) encendido.style.setProperty('--nivel', nivel(estado.mundo, f).toFixed(2) + '%');
    pSavia.style.strokeDashoffset = (largo * (1 - f)).toFixed(1);
    var p = pSavia.getPointAtLength(largo * f);
    punta.setAttribute('cx', p.x); punta.setAttribute('cy', p.y);
    punta.style.opacity = f > 0.01 ? 1 : 0;
    fondo.classList.toggle('casi', f >= 0.8);
  }
  function sentarEn(i) {
    var P = i < 0 ? INICIO : PARADAS[i];
    if (RAMA) P = { x: xDe(saviaVista / Motor.CFG.saviaPorMundo), y: INICIO.y, l: 'i' };
    // sentada arriba del medallion, mirando hacia el slot
    pos = { x: P.x, y: P.y, a: 0, espejo: P.l === 'd' };
    ard.className = 'trepadora sentada'; cuadroQuieta(3); vis.sqx = vis.sqy = 1; pintar(true);
  }
  api.poner = function (e) {
    estado = { mundo: e.mundo, savia: e.savia };
    velos.forEach(function (v, i) { v.classList.toggle('encendido', i < e.mundo); v.classList.toggle('proximo', i === e.mundo); });
    saviaVista = Math.min(e.savia, Motor.CFG.saviaPorMundo);
    velos.forEach(function (v, i) { v.classList.toggle('actual', i === Math.min(8, e.mundo)); });
    sentarEn(e.mundo - 1);
    dibujarCamino();
  };
  api.savia = function (n) {
    var desde = saviaVista, hasta = Math.min(n, Motor.CFG.saviaPorMundo), t0 = performance.now(), dur = (api.rapido ? 250 : 600);
    saviaVista = hasta;
    var corre = null;
    if (RAMA && !viajando && hasta > desde) { ard.classList.remove('salta-gota'); void ard.offsetWidth; ard.classList.add('salta-gota'); }
    return new Promise(function (ok) {
      (function paso(ts) {
        var u = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - u, 3);
        mostrarSavia(desde + (hasta - desde) * e);
        if (u < 1) requestAnimationFrame(paso); else if (corre) corre.then(ok); else ok();
      })(t0);
    });
  };
  var CUADRO_POSE = { festeja: 9, lanza: 9, chisme: 10, susto: 11, llega: 8 };
  api.pose = function (n) {
    ard.classList.remove('festeja', 'lanza', 'chisme', 'susto', 'llega', 'reacciona');
    if (n !== 'sentada' && CUADRO_POSE[n] !== undefined) {
      cuadroTrepa(CUADRO_POSE[n], false);
      void ard.offsetWidth; ard.classList.add(n, 'reacciona');
    }
  };

  // ---------- el viaje ----------
  // Recorre los tramos con velocidad pareja; las patas avanzan con la distancia, salta en arco y frena al llegar.
  var vieneDeSalto = false;
  function tramo(q, p, primero, ultimo) {
    return new Promise(function (ok) {
      var dx = p.x - q.x, dy = p.y - q.y, dist = Math.hypot(dx, dy), salta = p.tipo === 'salta', trepa = p.tipo === 'trepa';
      var vel = (salta ? 950 : trepa ? 230 : 300) * ESC * (api.rapido ? 1.8 : 1); // px por segundo
      // arranca acelerando y llega frenando: el camino extra por la curva de velocidad se compensa con más tiempo
      var curva = (primero && !salta ? 1 : 0) + (ultimo && !salta ? 1 : 0);
      var dur = Math.max(salta ? 650 : 220, dist / vel * 1000 * (1 + 0.3 * curva)), t0 = performance.now(), recorrido = 0, prev = { x: q.x, y: q.y };
      var izq = dx < -1, alto = salta ? Math.max(90, Math.abs(dx) * 0.22) : 0;
      ard.className = 'trepadora ' + (salta ? 'aire' : trepa ? 'trepando' : 'corriendo') + (vieneDeSalto && !salta ? ' aterriza' : '');
      vieneDeSalto = salta;
      var nTrepa = 0;
      if (salta) { polvo(q); cuerpo.style.transform = ''; }
      // velocidad pareja con rampa de arranque y de frenada (30% del tramo); se integra la velocidad
      var A = 0.3, tabla = [0];
      for (var k = 1; k <= 64; k++) {
        var uu = (k - 0.5) / 64, v = 1;
        if (primero && !salta) v = Math.min(v, 0.15 + 0.85 * uu / A);
        if (ultimo && !salta) v = Math.min(v, 0.1 + 0.9 * (1 - uu) / A);
        tabla.push(tabla[k - 1] + Math.max(0.05, Math.min(1, v)));
      }
      var totalT = tabla[64];
      function avance(u) { var f = u * 64, k = Math.floor(f); if (k >= 64) return 1; return (tabla[k] + (tabla[k + 1] - tabla[k]) * (f - k)) / totalT; }
      (function paso(ts) {
        var u = Math.min(1, (ts - t0) / dur), x, y, a;
        if (salta) {
          // curva cuadrática: sube rápido, flota arriba y cae
          var cx = (p.x + q.x) / 2, cy = Math.min(p.y, q.y) - alto;
          x = (1 - u) * (1 - u) * q.x + 2 * (1 - u) * u * cx + u * u * p.x;
          y = (1 - u) * (1 - u) * q.y + 2 * (1 - u) * u * cy + u * u * p.y;
          var tx = 2 * (1 - u) * (cx - q.x) + 2 * u * (p.x - cx), ty = 2 * (1 - u) * (cy - q.y) + 2 * u * (p.y - cy);
          a = Math.atan2(ty, Math.abs(tx)) * 180 / Math.PI * 0.5;
          // salto en 4 cuadros: impulso, estirada, y al caer junta las patas; el cuerpo se estira en el aire
          modo = 'otro'; if (u < 0.15) mostrar('salta', 9 + u / 0.15 * 6); else if (u < 0.85) mostrar('corre', 3 + (u - 0.15) / 0.7 * 3); else mostrar('salta', 16 + (u - 0.85) / 0.15 * 3);
          var est = Math.sin(Math.PI * u);
          vis.sqx = u < 0.1 ? 1.08 - u * 0.8 : 1 + 0.08 * est;
          vis.sqy = u < 0.1 ? 0.86 + u * 1.4 : 1 - 0.05 * est;
          pos = { x: x, y: y, a: izq ? -a : a, espejo: izq };
        } else {
          var e = avance(u); x = q.x + dx * e; y = q.y + dy * e;
          recorrido += Math.hypot(x - prev.x, y - prev.y);
          var zanc = (trepa ? 12 : 11.5) * ESC;
          while (recorrido > zanc) {
            recorrido -= zanc;
            if (trepa) { nTrepa = (nTrepa + 1) % 8; cuadroTrepa(CICLO_TREPA[nTrepa]); } else cuadroSig();
          }
          cuerpoFase(trepa ? (nTrepa + recorrido / zanc) / 8 : (cuadroCorre + recorrido / zanc) / 16, trepa);
          vis.sqx = vis.sqy = 1;
          // los cuadros de trepar ya están dibujados de espaldas, mirando para arriba
          a = Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI;
          pos = trepa ? { x: x, y: y, a: 0, espejo: pos.espejo } : { x: x, y: y, a: izq ? -a : a, espejo: Math.abs(dx) > 1 ? izq : pos.espejo };
        }
        prev = { x: x, y: y };
        pintar();
        if (u < 1) requestAnimationFrame(paso); else { if (salta) aterriza(p); ok(); }
      })(t0);
    });
  }
  function polvo(p) {
    var s = aPantalla(p.x, p.y);
    if (window.Particulas) Particulas.estallido(s[0], s[1], 'hojas', 8);
  }
  function aterriza(p) {
    polvo(p);
    ard.classList.add('aterriza');
  }
  function girarSuave() {
    return new Promise(function (ok) {
      var t0 = performance.now();
      (function p(ts) { pintar(); if (ts - t0 < 220) requestAnimationFrame(p); else ok(); })(t0);
    });
  }
  function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms * (api.rapido ? 0.4 : 1)); }); }
  api.viajar = async function () {
    var i = estado.mundo, pts = camino(i);
    if (RAMA) {
      fondo.classList.add('viajando'); viajando = true;
      cuadroTrepa(4); ard.className = 'trepadora reacciona preparada'; await esperar(200);
      await tramo({ x: pos.x, y: pos.y }, PARADAS[i], true, false);
      // salta y le pega al medallón
      var P = PARADAS[i];
      await tramo({ x: P.x, y: P.y }, { x: P.x + 2, y: P.y, tipo: 'salta' }, false, false);
      vieneDeSalto = false; cuerpo.style.transform = '';
      ard.className = 'trepadora sentada'; vis.sqx = vis.sqy = 1; pos.a = 0;
      await asentarse();
      fondo.classList.remove('viajando'); viajando = false;
      estado.mundo = i + 1; saviaVista = 0;
      return i;
    }
    fondo.classList.add('viajando'); viajando = true;
    // se agacha para arrancar
    pos.espejo = (i === 0 ? INICIO : PARADAS[i - 1]).x > camino(i)[1].x; await girarSuave();
    cuadroTrepa(4); ard.className = 'trepadora reacciona preparada'; await esperar(260);
    for (var k = 1; k < pts.length; k++) await tramo(pts[k - 1], pts[k], k === 1, k === pts.length - 1);
    // aterriza agachada, frena y queda mirando al mundo
    vieneDeSalto = false; cuerpo.style.transform = '';
    // frena en 4 cuadros (se inclina para atrás, derrapa, se agacha y se sienta) y se da vuelta hacia el mundo
    ard.className = 'trepadora sentada';
    vis.sqx = vis.sqy = 1; pos.a = 0;
    await asentarse();
    pos.espejo = PARADAS[i].l === 'd';
    await girarSuave();
    fondo.classList.remove('viajando'); viajando = false;
    estado.mundo = i + 1; saviaVista = 0;
    return i;
  };
  api.encender = function (i) {
    var v = velos[i]; if (!v) return;
    v.classList.remove('proximo'); v.classList.add('encendido', 'enciende');
    setTimeout(function () { v.classList.remove('enciende'); }, 1800);
    if (velos[i + 1]) velos[i + 1].classList.add('proximo');
    var m = MUNDOS[i], s = aPantalla(m.x, m.y);
    if (window.Particulas) { Particulas.estallido(s[0], s[1], m.part, 40); setTimeout(function () { Particulas.estallido(s[0], s[1], 'oro', 24); }, 250); }
    if (i < 8) dibujarCamino(); else if (encendido) encendido.style.setProperty('--nivel', '100%');
  };
  api.color = function (i) { return (MUNDOS[i] || MUNDOS[8]).color; };
  api.seguir = async function (resto) {
    saviaVista = 0; dibujarCamino();
    velos.forEach(function (v, k) { v.classList.toggle('actual', k === Math.min(8, estado.mundo)); });
    if (RAMA) { viajando = true; await correA(INICIO.x); viajando = false; }
    return api.savia(resto);
  };
  api.reiniciar = async function () {
    ard.classList.add('desvanece');
    await esperar(500);
    velos.forEach(function (v, k) { setTimeout(function () { v.classList.remove('encendido'); }, (8 - k) * 90); });
    await esperar(900);
    api.poner({ mundo: 0, savia: 0 });
    ard.classList.add('aparece');
  };
  addEventListener('resize', api.medir);
  // el marco se agranda con transición: al terminar, se vuelve a medir para que la ardilla y el medallón queden en su lugar
  var mrc = document.getElementById('marco');
  if (mrc) mrc.addEventListener('transitionend', function (e) { if (e.target === mrc) api.medir(true); });
  [300, 1200, 2500].forEach(function (ms) { setTimeout(function () { api.medir(true); }, ms); });
  addEventListener('load', api.medir);
  api.medir();
})();
