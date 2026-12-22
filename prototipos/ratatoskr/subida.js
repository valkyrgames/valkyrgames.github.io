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
  var IW = 1536, IH = 1024;
  // Centro y tamaño de cada mundo en la imagen (px de la imagen). Orden de la subida: de abajo hacia arriba.
  var MUNDOS = [
    { id: 'helheim', x: 240, y: 800, rx: 190, ry: 100, color: '#b884ff', part: 'pluma' },
    { id: 'niflheim', x: 1330, y: 795, rx: 215, ry: 106, color: '#bff4ff', part: 'agua' },
    { id: 'muspelheim', x: 175, y: 580, rx: 175, ry: 95, color: '#ff7a1a', part: 'fuego' },
    { id: 'svartalfheim', x: 1365, y: 590, rx: 180, ry: 95, color: '#ffb14a', part: 'fuego' },
    { id: 'jotunheim', x: 190, y: 385, rx: 195, ry: 92, color: '#d8e6ff', part: 'agua' },
    { id: 'midgard', x: 1340, y: 380, rx: 205, ry: 90, color: '#9be36a', part: 'hojas' },
    { id: 'vanaheim', x: 195, y: 180, rx: 205, ry: 105, color: '#7dff9a', part: 'hojas' },
    { id: 'alfheim', x: 1345, y: 180, rx: 200, ry: 100, color: '#c9a8ff', part: 'pluma' },
    { id: 'asgard', x: 775, y: 90, rx: 240, ry: 95, color: '#ffe27a', part: 'oro' }
  ];
  // Dónde se sienta Ratatoskr en cada mundo (sobre la rama de abajo del mundo) y el punto de partida en las raíces
  var INICIO = { x: 425, y: 905 };
  var PARADAS = [
    { x: 300, y: 893, l: 'i' }, { x: 1290, y: 900, l: 'd' }, { x: 200, y: 676, l: 'i' }, { x: 1330, y: 688, l: 'd' },
    { x: 210, y: 478, l: 'i' }, { x: 1320, y: 470, l: 'd' }, { x: 190, y: 284, l: 'i' }, { x: 1330, y: 280, l: 'd' },
    { x: 775, y: 186, l: 'c' }
  ];
  function tronco(l, y) {
    if (l === 'i') return y > 780 ? 470 : y > 600 ? 430 : y > 400 ? 390 : 410;
    return y > 780 ? 1040 : y > 600 ? 1060 : y > 400 ? 1110 : 1070;
  }
  // Camino de una parada a la siguiente: corre hasta el tronco, trepa, salta al otro tronco y corre hasta la rama.
  // Cada tramo: {x, y, tipo} donde tipo dice cómo se llega a ese punto ('corre', 'trepa', 'salta').
  function camino(i) {
    var A = i === 0 ? INICIO : PARADAS[i - 1], B = PARADAS[i];
    if (i === 0) return [{ x: A.x, y: A.y }, { x: B.x, y: B.y, tipo: 'corre' }];
    if (i === 8) {
      return [{ x: A.x, y: A.y }, { x: 1075, y: 280, tipo: 'corre' }, { x: 1060, y: 190, tipo: 'trepa' },
        { x: 980, y: 190, tipo: 'corre' }, { x: B.x, y: B.y, tipo: 'salta' }];
    }
    var tA = tronco(A.l, A.y), yJ = A.y - 55, tB = tronco(B.l, B.y - 15);
    return [{ x: A.x, y: A.y }, { x: tA, y: A.y, tipo: 'corre' }, { x: tA, y: yJ, tipo: 'trepa' },
      { x: tB, y: B.y - 15, tipo: 'salta' }, { x: B.x, y: B.y, tipo: 'corre' }];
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
  svg.innerHTML = '<defs><filter id="brilloSavia" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>' +
    '<path class="cs-fondo" d=""/><path class="cs-savia" d="" filter="url(#brilloSavia)"/><circle class="cs-punta" r="9" filter="url(#brilloSavia)"/>';
  fondo.appendChild(svg);
  var pFondo = svg.querySelector('.cs-fondo'), pSavia = svg.querySelector('.cs-savia'), punta = svg.querySelector('.cs-punta');
  var velos = MUNDOS.map(function (m, i) {
    var v = document.createElement('div');
    v.className = 'velo-mundo';
    v.style.left = ((m.x - m.rx) / IW * 100) + '%'; v.style.top = ((m.y - m.ry) / IH * 100) + '%';
    v.style.width = (2 * m.rx / IW * 100) + '%'; v.style.height = (2 * m.ry / IH * 100) + '%';
    v.style.setProperty('--c', m.color);
    v.innerHTML = '<span class="velo-nombre">' + (window.Motor ? Motor.CFG.mundos[i].nombre : m.id) + '</span>';
    fondo.appendChild(v);
    return v;
  });
  var ard = document.createElement('div');
  ard.className = 'trepadora sentada';
  ard.innerHTML = '<div class="tr-cuerpo"><div class="tr-corre"><img src="img/ardilla/corre16.webp" alt=""></div><div class="tr-quieta"><img src="img/ardilla/frena4.webp" alt=""></div><div class="tr-trepa"><img src="img/ardilla/trepa16.webp" alt=""></div></div>';
  capa.appendChild(ard);
  var imgCorre = ard.querySelector('.tr-corre img'), imgQuieta = ard.querySelector('.tr-quieta img'), cuerpo = ard.querySelector('.tr-cuerpo'), imgTrepa = ard.querySelector('.tr-trepa img');
  // trepa16: 0-3 trepar (de espaldas), 4-7 salto (agacha, impulso, estirada, cae), 8 llega, 9 festeja, 10 chisme, 11 susto, 12-15 intermedios de trepar
  function cuadroTrepa(n) { imgTrepa.style.transform = 'translateX(' + (-n * 100 / 16).toFixed(3) + '%)'; }
  var CICLO_TREPA = [0, 12, 1, 13, 2, 14, 3, 15];

  var caja = { x: 0, y: 0, s: 1 }, estado = { mundo: 0, savia: 0 }, pos = { x: INICIO.x, y: INICIO.y, a: 0, espejo: false }, largo = 1, saviaVista = 0;
  function aPantalla(x, y) { return [caja.x + x * caja.s, caja.y + y * caja.s]; }
  api.medir = function () {
    // en compu el árbol se ve de cerca: el slot ocupa el centro y del árbol quedan los troncos y los bordes
    var W = innerWidth, H = innerHeight, Z = W > H && W > 700 ? 1.28 : 1, s = Math.max(W / IW, H / IH) * Z;
    caja = { s: s, x: (W - IW * s) / 2, y: (H - IH * s) * 0.42 };
    [fondo, capa].forEach(function (el) {
      el.style.width = IW * s + 'px'; el.style.height = IH * s + 'px';
      el.style.left = caja.x + 'px'; el.style.top = caja.y + 'px';
    });
    pintar();
  };
  api.ardillaEnPantalla = function () { var p = aPantalla(pos.x, pos.y - 40); return p; };
  api.mundoEnPantalla = function (i) { var m = MUNDOS[i]; return aPantalla(m.x, m.y); };

  function cuadroQuieta(n) { imgQuieta.style.transform = 'translateX(' + (-n * 25) + '%)'; }
  var cuadroCorre = 0;
  // corre16: los 8 cuadros dibujados con un intermedio cada uno, hecho por flujo óptico (sin mezcla, no deja imagen doble)
  function cuadroSig() { cuadroCorre = (cuadroCorre + 1) % 16; imgCorre.style.transform = 'translateX(' + (-cuadroCorre * 6.25) + '%)'; }
  // movimiento del cuerpo atado a la fase de la zancada: sube en la estirada y baja al apoyar, se inclina un poco.
  // Va continuo entre cuadro y cuadro, así el ojo no ve el salto de imagen.
  function cuerpoFase(f, trepa) {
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
    ard.style.left = (pos.x / IW * 100) + '%'; ard.style.top = (pos.y / IH * 100) + '%';
    ard.style.transform = 'translate(-50%,-91%) rotate(' + vis.a.toFixed(2) + 'deg) scale(' + (sx * vis.sqx).toFixed(3) + ',' + vis.sqy.toFixed(3) + ')';
  }
  function pathDe(pts) {
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (var k = 1; k < pts.length; k++) {
      var p = pts[k], q = pts[k - 1];
      if (p.tipo === 'salta') {
        var cx = (p.x + q.x) / 2, cy = Math.min(p.y, q.y) - Math.max(90, Math.abs(p.x - q.x) * 0.22);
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
    var y0 = mundo === 0 ? IH : PARADAS[mundo - 1].y, y1 = PARADAS[mundo].y, y = y0 + (y1 - y0) * f;
    return Math.max(0, Math.min(100, (IH - y) / IH * 100 + (mundo === 0 && f === 0 ? 0 : 3)));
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
    pos = { x: P.x, y: P.y, a: 0, espejo: P.l === 'd' || (P.l === 'c') };
    ard.className = 'trepadora sentada'; cuadroQuieta(3); vis.sqx = vis.sqy = 1; pintar(true);
  }
  api.poner = function (e) {
    estado = { mundo: e.mundo, savia: e.savia };
    velos.forEach(function (v, i) { v.classList.toggle('encendido', i < e.mundo); v.classList.toggle('proximo', i === e.mundo); });
    saviaVista = Math.min(e.savia, Motor.CFG.saviaPorMundo);
    sentarEn(e.mundo - 1);
    dibujarCamino();
  };
  api.savia = function (n) {
    var desde = saviaVista, hasta = Math.min(n, Motor.CFG.saviaPorMundo), t0 = performance.now(), dur = (api.rapido ? 250 : 600);
    saviaVista = hasta;
    return new Promise(function (ok) {
      (function paso(ts) {
        var u = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - u, 3);
        mostrarSavia(desde + (hasta - desde) * e);
        if (u < 1) requestAnimationFrame(paso); else ok();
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
      var vel = (salta ? 900 : trepa ? 240 : 400) * (api.rapido ? 1.8 : 1); // px de la imagen por segundo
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
          cuadroTrepa(u < 0.12 ? 4 : u < 0.3 ? 5 : u < 0.8 ? 6 : 7);
          var est = Math.sin(Math.PI * u);
          vis.sqx = u < 0.1 ? 1.08 - u * 0.8 : 1 + 0.08 * est;
          vis.sqy = u < 0.1 ? 0.86 + u * 1.4 : 1 - 0.05 * est;
          pos = { x: x, y: y, a: izq ? -a : a, espejo: izq };
        } else {
          var e = avance(u); x = q.x + dx * e; y = q.y + dy * e;
          recorrido += Math.hypot(x - prev.x, y - prev.y);
          var zanc = trepa ? 12 : 10.5;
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
    fondo.classList.add('viajando');
    // se agacha para arrancar
    pos.espejo = (i === 0 ? INICIO : PARADAS[i - 1]).x > camino(i)[1].x; await girarSuave();
    cuadroTrepa(4); ard.className = 'trepadora reacciona preparada'; await esperar(260);
    for (var k = 1; k < pts.length; k++) await tramo(pts[k - 1], pts[k], k === 1, k === pts.length - 1);
    // aterriza agachada, frena y queda mirando al mundo
    vieneDeSalto = false; cuerpo.style.transform = '';
    // frena en 4 cuadros (se inclina para atrás, derrapa, se agacha y se sienta) y se da vuelta hacia el mundo
    ard.className = 'trepadora sentada';
    vis.sqx = vis.sqy = 1; pos.a = 0;
    for (var n = 0; n < 4; n++) { cuadroQuieta(n); pintar(); await esperar(85); }
    pos.espejo = PARADAS[i].l !== 'i';
    await girarSuave();
    fondo.classList.remove('viajando');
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
  api.seguir = function (resto) { saviaVista = 0; dibujarCamino(); return api.savia(resto); };
  api.reiniciar = async function () {
    ard.classList.add('desvanece');
    await esperar(500);
    velos.forEach(function (v, k) { setTimeout(function () { v.classList.remove('encendido'); }, (8 - k) * 90); });
    await esperar(900);
    api.poner({ mundo: 0, savia: 0 });
    ard.classList.add('aparece');
  };
  addEventListener('resize', api.medir);
  api.medir();
})();
