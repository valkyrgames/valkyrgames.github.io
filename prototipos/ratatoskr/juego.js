/*
 * Ratatoskr y los 9 Reinos — interfaz del prototipo.
 * Pide cada jugada al motor (motor.js) y anima la lista de eventos que devuelve.
 */
(function () {
  'use strict';
  var M = window.Motor, CFG = M.CFG, SIM = M.SIM, cols = M.COLS;
  var APUESTAS = [0.2, 0.4, 1, 2, 5, 10, 20];
  var $ = function (id) { return document.getElementById(id); };
  var tablero = $('tablero');

  var est = { saldo: 1000, iApuesta: 2, auto: 0, ocupado: false, rapido: false, neto: 0, inicio: Date.now(), ultimoAviso: Date.now() };
  // La subida de Ratatoskr se guarda aparte para cada apuesta (así no se arrastra de una apuesta chica a una grande)
  var subidas = {};
  try { subidas = JSON.parse(localStorage.getItem('ratatoskr-subidas') || '{}'); } catch (e) { subidas = {}; }
  function subida() { var k = String(est.iApuesta); if (!subidas[k] || subidas[k].mundo === undefined) subidas[k] = M.nuevaSubida(); return subidas[k]; }
  function guardarSubidas() { try { localStorage.setItem('ratatoskr-subidas', JSON.stringify(subidas)); } catch (e) {} }
  // lo que muestra la pantalla (va un paso atrás del motor mientras se anima el giro)
  var vista = null;
  var fichas = [], filas = M.FILAS_MIN, celda = 64, gap = 4;

  // Azar del navegador (la simulación usa una semilla)
  var rng = (function () {
    var buf = new Uint32Array(64), i = 64;
    return function () { if (i >= 64) { crypto.getRandomValues(buf); i = 0; } return buf[i++] / 4294967296; };
  })();

  // ---------- Utilidades ----------
  function dinero(x) { return x.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function esperar(ms) { return new Promise(function (ok) { setTimeout(ok, ms * (est.rapido ? 0.4 : 1)); }); }
  function cuadro() { return new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); }); }
  function apuesta() { return APUESTAS[est.iApuesta]; }
  function xy(r, c) { return [c * (celda + gap), r * (celda + gap)]; }
  function mover(el, r, c) { var p = xy(r, c); el.style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)'; }
  function img(nombre) { return '<img src="img/' + nombre + '.webp" alt="" draggable="false">'; }

  function pintarFicha(el, cas) {
    var legendaria = cas.s === SIM.MANZANA && cas.v >= 10;
    el.className = 'ficha ' + M.IMAGENES[cas.s] + (legendaria ? ' legendaria' : '');
    el.innerHTML = img(legendaria ? 'manzana-legendaria' : M.IMAGENES[cas.s]) + (cas.s === SIM.MANZANA ? '<span class="mult">x' + cas.v + '</span>' : '') +
      (cas.s === SIM.COMODIN && cas.m > 1 ? '<span class="mult bellota-x">x' + cas.m + '</span>' : '') +
      (cas.gota ? '<i class="gota"></i>' : '');
    el.dataset.s = cas.s;
    el.dataset.v = cas.v || '';
  }

  function crearFicha(cas, r, c) {
    var el = document.createElement('div');
    pintarFicha(el, cas);
    mover(el, r, c);
    tablero.appendChild(el);
    return el;
  }

  function monto(texto, x, y, grande) {
    var el = document.createElement('div');
    el.className = 'monto' + (grande ? ' grande' : '');
    el.textContent = texto;
    el.style.left = x + 'px'; el.style.top = y + 'px';
    tablero.appendChild(el);
    setTimeout(function () { el.remove(); }, 1400);
  }

  function quitar(r, c) {
    var el = fichas[r] && fichas[r][c];
    if (!el) return;
    el.classList.add('chau');
    fichas[r][c] = null;
    setTimeout(function () { el.remove(); }, 320);
  }

  function ponerCols(n) {
    var cambia = cols !== n;
    cols = n;
    document.documentElement.style.setProperty('--cols', n);
    ponerFilas(filas);
    if (cambia) medir();
  }

  function ponerFilas(n) {
    var cambia = filas !== n;
    filas = n;
    document.documentElement.style.setProperty('--filas', n);
    if (cambia || !ponerFilas.ya) { ponerFilas.ya = true; medir(); }
    var min = M.minimoPara(n, cols);
    var regla = $('regla');
    var texto = min + ' iguales en cualquier lugar';
    if (regla.textContent !== texto) {
      regla.textContent = texto;
      regla.classList.remove('cambia'); void regla.offsetWidth; regla.classList.add('cambia');
    }
  }

  // ---------- Tamaño: la grilla entra entera con 8 filas en cualquier pantalla ----------
  // El marco es una sola imagen: el hueco mide 665x907 px en el original y los bordes
  // (arriba, derecha, abajo, izquierda) 259, 203, 234 y 200 px. Se escala con la grilla.
  // El marco es una sola imagen (img/marco-arbol.webp, 1491x981) usada como border-image de 9 partes:
  // las esquinas (con los huecos, raíces y ramas) no se estiran; solo se estiran los tramos lisos del medio.
  // Hueco interior de la imagen: x 320..1172, y 135..837. Grosor de la corteza: ~121 px.
  var MARCO = { L: 320, R: 1491 - 1172, T: 135, B: 981 - 837, banda: 121, ladoHueco: 125 };
  var PT = 0.08, PB = 0.45, PS = 0.12;
  function medir() {
    var escena = $('escena').getBoundingClientRect();
    var angosta = window.innerWidth <= 700;
    gap = window.innerWidth <= 560 ? 3 : 4;
    var ancho = window.innerWidth * (angosta ? 1.0 : 0.96);
    // en compu el juego entra en el hueco del medio del árbol, entre los dos troncos

    var alto = escena.height - (angosta ? 68 : 8 + (window.innerHeight <= 520 ? 56 : Math.max(40, window.innerHeight * 0.075))) - (angosta ? 40 : 36); // arriba la ardilla, abajo la barra de savia (se mete un poco bajo las raíces) // arriba queda lugar para la ardilla en la rama // en celu deja lugar arriba para la ardilla
    var KB = angosta ? 0.5 : 0.78;                       // grosor de la corteza en celdas
    var kc = KB / MARCO.banda;                          // px de pantalla por px de la imagen, por celda
    // en compu la grilla se separa de los costados para no quedar debajo de los huecos; en celu, de arriba
    var lados = (MARCO.L + MARCO.R + (angosta ? 0 : 2 * MARCO.ladoHueco)) * kc;
    var arribaAbajo = (MARCO.T + MARCO.B + (angosta ? 1.3 * MARCO.ladoHueco : 0)) * kc;
    // la grilla usa todo el lugar con las filas y columnas que tiene ahora; cuando el árbol crece, se achica con animación
    var porAncho = ancho / (Math.max(cols, M.COLS) + lados) - gap;
    var porAlto = alto / (Math.max(filas, M.FILAS_MIN) + arribaAbajo) - gap;
    celda = Math.max(30, Math.min(132, Math.floor(Math.min(porAncho, porAlto))));
    var k = celda * kc;
    var raiz = document.documentElement.style;
    raiz.setProperty('--cell', celda + 'px');
    raiz.setProperty('--gap', gap + 'px');
    raiz.setProperty('--k', k.toFixed(5) + 'px');
    raiz.setProperty('--px', (angosta ? 0 : MARCO.ladoHueco * k).toFixed(1) + 'px');
    raiz.setProperty('--py', (angosta ? 1.3 * MARCO.ladoHueco * k : 0).toFixed(1) + 'px');
    bordes = [MARCO.T * k, MARCO.R * k, MARCO.B * k, MARCO.L * k];
    raiz.setProperty('--bt', Math.round(bordes[0]) + 'px');
    raiz.setProperty('--br', Math.round(bordes[1]) + 'px');
    raiz.setProperty('--bb', Math.round(bordes[2]) + 'px');
    raiz.setProperty('--bl', Math.round(bordes[3]) + 'px');
    raiz.setProperty('--rs', (celda * 1.4 * 1.5 / 815).toFixed(4));
    fichas.forEach(function (f, r) { f.forEach(function (el, c) { if (el) mover(el, r, c); }); });
    if (window.Subida) requestAnimationFrame(function () { Subida.medir(); });
  }
  var bordes = [60, 50, 55, 50];

  // ---------- Ratatoskr corre por la rama que rodea el marco ----------
  // Recorre la pista en sentido horario con aceleración y frenada, salta las esquinas en arco,
  // a veces usa el túnel del dragón (entra abajo a la derecha y sale arriba, junto al águila).
  var ardilla = (function () {
    var el = $('corredora'), pose = $('pose'), marco = $('marco');
    var pos = 0.08, viaje = null, ultimo = 0, paso = 0, quieta = 0, cuadroCorre = 0, correImg = $('correImg'), quietaImg = $('quietaImg');
    // quieta/frena: 4 cuadros (0 frena, 1 derrapa, 2 se agacha, 3 sentada)
    function cuadroQuieta(n) { quietaImg.style.transform = 'translateX(' + (-n * 25) + '%)'; }
    function pista() {
      var W = marco.clientWidth, H = marco.clientHeight;
      var T = -bordes[0] * PT, B = H + bordes[2] * PB, L = -bordes[3] * PS, R = W + bordes[1] * PS;
      return { T: T, B: B, L: L, R: R, w: R - L, h: B - T, p: 2 * (R - L) + 2 * (B - T) };
    }
    // punto sobre el rectángulo (d en px desde la esquina de arriba a la izquierda)
    function enRect(k, d) {
      d = ((d % k.p) + k.p) % k.p;
      if (d < k.w) return { x: k.L + d, y: k.T, a: 0 };
      d -= k.w;
      if (d < k.h) return { x: k.R, y: k.T + d, a: 90 };
      d -= k.h;
      if (d < k.w) return { x: k.R - d, y: k.B, a: 180 };
      d -= k.w;
      return { x: k.L, y: k.B - d, a: 270 };
    }
    // con salto en las esquinas: cerca de cada esquina va en línea recta por el aire, con un arco hacia afuera
    function punto(t) {
      var k = pista(), d = (((t % 1) + 1) % 1) * k.p;
      var J = Math.min(celda * 0.9, k.w * 0.2, k.h * 0.2);
      var esquinas = [0, k.w, k.w + k.h, 2 * k.w + k.h, k.p];
      for (var i = 0; i < esquinas.length; i++) {
        var e = esquinas[i];
        if (Math.abs(d - e) < J) {
          var u = (d - (e - J)) / (2 * J), p0 = enRect(k, e - J), p1 = enRect(k, e + J), ec = enRect(k, e);
          var x = p0.x + (p1.x - p0.x) * u, y = p0.y + (p1.y - p0.y) * u;
          // arco hacia afuera del marco (desde el centro de la esquina)
          var cx = (k.L + k.R) / 2, cy = (k.T + k.B) / 2, ox = ec.x - cx, oy = ec.y - cy, n = Math.hypot(ox, oy) || 1;
          var alto = Math.sin(Math.PI * u) * J * 0.55;
          x += ox / n * alto; y += oy / n * alto;
          var a0 = p0.a, a1 = p1.a; if (a1 < a0 - 180) a1 += 360; if (a0 === 270 && a1 === 0) a1 = 360;
          return { x: x, y: y, a: a0 + (a1 - a0) * u, salto: true };
        }
      }
      var q = enRect(k, d);
      return q;
    }
    var atras = false, LENTO = 0.55; // LENTO: multiplica todas las velocidades de la ardilla
    function lado(a) { a = ((a % 360) + 360) % 360; return a < 45 || a > 315 ? 'arriba' : a < 135 ? 'derecha' : a < 225 ? 'abajo' : 'izquierda'; }
    function pintar() {
      var q = punto(pos), a = q.a, espejo = false;
      // abajo corre de derecha a izquierda: en vez de ir cabeza abajo se da vuelta
      if (a > 135 && a < 225) { a -= 180; espejo = true; }
      // si va para atrás, mira para el otro lado
      if (atras) espejo = !espejo;
      el.style.transform = 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) translate(-50%,-100%) rotate(' + a.toFixed(1) + 'deg)' + (espejo ? ' scaleX(-1)' : '');
      el.classList.toggle('aire', !!q.salto && !!viaje);
    }
    // arranque y frenada suaves (seno): la velocidad máxima es solo 1,6 veces la media
    function suave(u) { return (1 - Math.cos(Math.PI * u)) / 2; }
    function cuadroAnim(ts) {
      var dt = Math.min(50, ts - (ultimo || ts)); ultimo = ts;
      if (viaje) {
        viaje.t += dt * (est.rapido ? 1.6 : 1);
        var u = Math.min(1, viaje.t / viaje.dur), antes = pos;
        pos = viaje.desde + (viaje.hasta - viaje.desde) * suave(u);
        // las patas avanzan con la distancia recorrida: un cuadro cada tanto de camino, nunca corre en el lugar
        paso += Math.abs(pos - antes) * pista().p;
        var zancada = celda * 0.16;
        while (paso > zancada) { paso -= zancada; cuadroCorre = (cuadroCorre + 1) % 8; correImg.style.transform = 'translateX(' + (-cuadroCorre * 12.5) + '%)'; }
        if (u >= 1) {
          var fin = viaje; viaje = null; pos = ((pos % 1) + 1) % 1; atras = false;
          el.classList.remove('corriendo');
          derrape();
          fin.ok();
        }
      } else if (!est.ocupado && !document.body.classList.contains('bono') && ts - quieta > 9000) {
        quieta = ts;
        var arriba = Math.random() < 0.5;
        irA(lugar('arriba'), 0.15).then(function () {
          // a veces, en vez de sentarse, se cuelga de la rama (arriba) o se asoma (abajo)
          if (Math.random() < 0.45 && !est.ocupado) {
            setTimeout(function () {
              if (viaje || est.ocupado) return;
              ponerPose(arriba ? 'chismea' : 'manzana');
              setTimeout(function () { if (!viaje && !est.ocupado) ponerPose('sentada'); }, 3500);
            }, 600);
          }
        });
      }
      pintar();
      requestAnimationFrame(cuadroAnim);
    }
    // al frenar se inclina y levanta hojitas
    function derrape() {
      el.classList.remove('derrapa'); void el.offsetWidth; el.classList.add('derrapa');
      // frena en 4 cuadros y queda sentada
      [0, 1, 2, 3].forEach(function (n, i) { setTimeout(function () { if (!viaje) cuadroQuieta(n); }, i * 110); });
      if (el.classList.contains('rigon')) {
        ponerPose('derrapa');
        setTimeout(function () { if (!viaje && el.querySelector('.pose').src.indexOf('derrapa') >= 0) ponerPose('sentada'); }, 420);
      }
      var q = punto(pos);
      for (var i = 0; i < 6; i++) {
        var h = document.createElement('i');
        h.className = 'polvo';
        h.style.left = q.x + 'px'; h.style.top = q.y + 'px';
        h.style.setProperty('--dx', (Math.random() * 60 - 30).toFixed(0) + 'px');
        h.style.setProperty('--dy', (-10 - Math.random() * 30).toFixed(0) + 'px');
        marco.appendChild(h);
        setTimeout(function (x) { return function () { x.remove(); }; }(h), 700);
      }
    }
    // Poses: 'sentada' y 'rie' usan el muñeco articulado; el resto son dibujos enteros
    var NUEVAS = { salta: 1, derrapa: 1, colgada: 1, asoma: 1, manzana: 1, roe: 1 };
    var cabeza = $('rigCabeza'), riendo = false;
    // Un solo muñeco articulado para todo: así nunca cambia de tamaño ni de dibujo.
    // Cada pose es una clase (p-nombre) que mueve los huesos (cola, cabeza, brazos, pierna).
    var POSES = ['p-sentada', 'p-rie', 'p-festeja', 'p-chismea', 'p-roe', 'p-manzana', 'p-derrapa', 'p-colgada', 'p-asoma', 'p-salta'];
    // Todas las poses usan los mismos dibujos alineados (corre y frena), así nunca cambia de tamaño.
    function ponerPose(nombre, clase) {
      el.classList.remove('festeja', 'rie', 'chismea', 'roe', 'colgada', 'asoma', 'rigon');
      POSES.forEach(function (p) { el.classList.remove(p); });
      el.classList.add('quieta', 'p-' + nombre);
      if (clase) el.classList.add(clase);
      riendo = nombre === 'rie' || nombre === 'festeja';
      if (nombre !== 'derrapa') cuadroQuieta(3);
    }
    // parpadea cada tanto
    (function parpadeo() {
      setTimeout(function () {
        if (!riendo) {
          cabeza.src = 'img/ardilla/parpadea.webp';
          setTimeout(function () { if (!riendo) cabeza.src = 'img/ardilla/cabeza.webp'; parpadeo(); }, 140);
        } else parpadeo();
      }, 2200 + Math.random() * 3200);
    })();
    // corre hasta t (0..1). rapidez: vueltas por segundo aprox. Devuelve una promesa.
    function irA(t, rapidez, vueltas) {
      // solo corre por la rama de arriba: va directo de un punto a otro, sin dar la vuelta
      pos = ((pos % 1) + 1) % 1;
      var hasta = t, px = Math.abs(hasta - pos) * pista().p;
      if (viaje) { var previo = viaje; viaje = null; previo.ok(); }   // si la mandan a otro lado, el viaje anterior termina
      if (px < celda * 0.5) return Promise.resolve();                 // tan cerca que no vale correr
      atras = hasta < pos;
      quieta = performance.now();
      ponerPose('sentada');
      el.classList.add('corriendo');
      return new Promise(function (ok) {
        // velocidad pareja en px por segundo (más rápida si piden rapidez), con arranque y frenada suaves
        var vel = celda * (3 + 4 * Math.min(1, (rapidez || 0.4)));
        viaje = { desde: pos, hasta: hasta, t: 0, dur: Math.max(450, px / vel * 1000), ok: ok };
      });
    }
    // el túnel: corre hasta el hueco del dragón, se mete y sale disparada arriba
    async function tunel(t, rapidez) {
      if (t !== undefined) await irA(t, rapidez || 1);
    }
    requestAnimationFrame(cuadroAnim);
    return { irA: irA, tunel: tunel, pose: ponerPose, pintar: pintar, lado: function () { return lado(punto(pos).a); } };
  })();

  // Posiciones fijas de la pista (fracción del recorrido)
  // todos los lugares están sobre la rama de arriba (fracción de la pista)
  function lugar(que) {
    var m = $('marco'), W = m.clientWidth + (bordes[1] + bordes[3]) * PS, H = m.clientHeight + (bordes[0] * PT + bordes[2] * PB);
    var p = 2 * W + 2 * H, x;
    if (que === 'aguila') x = 0.5;
    else if (que === 'dragon') x = 0.85;
    else if (que === 'izq' || que === 'hueco') x = 0.1;
    else if (que === 'der') x = 0.9;
    else x = 0.12 + Math.random() * 0.76;
    return (W * x) / p;
  }
  // un viaje distinto en cada tirada
  function viajeDeTirada() {
    var r = Math.random(), destino = lugar(Math.random() < 0.5 ? 'arriba' : 'abajo');
    return ardilla.irA(destino, r < 0.3 ? 0.3 : 0.2);
  }

  // ---------- Vida del árbol: hojas que caen y luciérnagas ----------
  function vida() {
    var v = $('vida'), html = '';
    for (var i = 0; i < 16; i++) {
      html += '<i class="hoja" style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-duration:' + (9 + Math.random() * 10).toFixed(1) +
        's;animation-delay:-' + (Math.random() * 18).toFixed(1) + 's;transform:scale(' + (0.6 + Math.random() * 0.8).toFixed(2) + ')"></i>';
    }
    for (var j = 0; j < 26; j++) {
      html += '<i class="luciernaga" style="left:' + (Math.random() * 100).toFixed(1) + '%;top:' + (20 + Math.random() * 75).toFixed(1) +
        '%;animation-duration:' + (5 + Math.random() * 6).toFixed(1) + 's,' + (1.5 + Math.random() * 2.5).toFixed(1) + 's;animation-delay:-' + (Math.random() * 6).toFixed(1) + 's,-' + (Math.random() * 3).toFixed(1) + 's"></i>';
    }
    v.innerHTML = html;
  }

  // ---------- Panel ----------
  // el frasco de savia: el líquido sube con animación
  var frascoVisto = -1;
  function nivelFrasco(f) {
    var r = $('frascoNivel'); if (!r) return;
    var y = 56 - 52 * Math.max(0, Math.min(1, f)), desde = frascoVisto < 0 ? y : frascoVisto;
    frascoVisto = y;
    var ola = document.querySelector('.frasco-ola');
    var t0 = performance.now();
    (function paso(ts) {
      var u = Math.min(1, (ts - t0) / 600), e = 1 - Math.pow(1 - u, 3), yy = desde + (y - desde) * e;
      r.setAttribute('y', yy.toFixed(2)); if (ola) ola.setAttribute('transform', 'translate(' + (-((ts / 40) % 20)).toFixed(1) + ',' + (yy - 3).toFixed(2) + ')');
      if (u < 1) requestAnimationFrame(paso);
    })(t0);
  }
  // las gotas de los símbolos ganadores vuelan al frasco
  function gotasAlFrasco(celdas) {
    var fr = $('frasco'); if (!fr) return;
    var b = fr.getBoundingClientRect(), hx = b.left + b.width / 2, hy = b.top + b.height * 0.25, k = 0;
    celdas.forEach(function (p) {
      var el = fichas[p[0]] && fichas[p[0]][p[1]]; if (!el || !el.querySelector('.gota')) return;
      var a = el.querySelector('.gota').getBoundingClientRect(), g = document.createElement('i');
      g.className = 'gota-vuela'; document.body.appendChild(g);
      var dx = hx - a.left, dy = hy - a.top, pasos = [];
      for (var s = 0; s <= 12; s++) { var u = s / 12; pasos.push({ transform: 'translate(' + (a.left + dx * u).toFixed(1) + 'px,' + (a.top + dy * u - Math.abs(dx) * 0.25 * 4 * u * (1 - u)).toFixed(1) + 'px) scale(' + (1.3 - 0.6 * u).toFixed(2) + ')' }); }
      var an = g.animate(pasos, { duration: (620 + k * 25) * (est.rapido ? 0.5 : 1), delay: k * 45, easing: 'cubic-bezier(.45,.05,.55,1)', fill: 'both' });
      an.onfinish = function () { g.remove(); fr.classList.remove('recibe'); void fr.offsetWidth; fr.classList.add('recibe'); };
      k++;
    });
  }

  function pintarMochila() {
    var s = vista || subida(), i = s.mundo, mu = CFG.mundos[i], max = CFG.saviaPorMundo, n = Math.min(s.savia, max);
    $('subidaMundo').textContent = mu.nombre;
    $('mochilaBarra').style.width = (100 * n / max) + '%';
    $('slBarra').style.width = (100 * n / max) + '%';
    $('mochilaTxt').textContent = Math.min(9, i + 1);
    document.querySelectorAll('#mundosPuntos i').forEach(function (p, k) { p.className = k < i ? 'hecho' : k === i ? 'actual' : ''; p.style.setProperty('--c', Subida.color(k)); });
    $('bsN').textContent = n;
    $('bsLleno').style.width = (100 * n / max) + '%';
    $('barraSavia').classList.toggle('llena', n >= max * 0.8);
    $('slN').textContent = n + '/' + max;
    $('mochilaTira').textContent = mu.efecto;
    $('subidaPaso').textContent = (i + 1) + '/9';
    $('mochila').style.setProperty('--c', Subida.color(i));
    $('subidaLinea').style.setProperty('--c', Subida.color(i));
    $('subidaLinea').classList.toggle('llena', n >= max * 0.8);
    $('mochila').classList.toggle('llena', n >= max * 0.8);
  }

  function refrescar() {
    pintarMochila();
    $('saldo').textContent = dinero(est.saldo);
    $('apuesta').textContent = dinero(apuesta());
    if (!est.ocupado && (!vista || vista.k !== est.iApuesta)) { var s0 = subida(); vista = { k: est.iApuesta, mundo: s0.mundo, savia: s0.savia }; Subida.poner(vista); pintarMochila(); }
    $('apuestaSel').textContent = dinero(apuesta());
    $('btnApuesta').disabled = est.ocupado || est.auto > 0;
    document.querySelectorAll('#listaApuestas button').forEach(function (b, i) { b.classList.toggle('activa', i === est.iApuesta); b.disabled = est.ocupado; });
    $('btnAuto').setAttribute('aria-pressed', est.auto > 0);
    $('btnAuto').classList.toggle('activo', est.auto > 0);
    $('autoN').hidden = !(est.auto > 0); $('autoN').textContent = est.auto;
    $('menos').disabled = est.ocupado || est.iApuesta === 0;
    $('mas').disabled = est.ocupado || est.iApuesta === APUESTAS.length - 1;
    $('girar').disabled = est.ocupado;
    $('girar').classList.toggle('gira', est.ocupado);
    $('neto').textContent = (est.neto >= 0 ? '+' : '') + dinero(est.neto);
  }
  function premioPantalla(v) { $('premio').textContent = dinero(v * apuesta()); }

  function cartel(html, ms) {
    var c = $('cartel');
    c.innerHTML = html; c.hidden = false;
    return esperar(ms).then(function () { c.hidden = true; });
  }

  function centroDe(celdas) {
    var x = 0, y = 0;
    celdas.forEach(function (p) { var q = xy(p[0], p[1]); x += q[0]; y += q[1]; });
    return [x / celdas.length + celda / 2, y / celdas.length + celda / 2];
  }

  // Vuela una etiqueta desde una ficha hasta un elemento (la ardilla o el premio)
  function volar(texto, desdeEl, hastaEl) {
    var a = desdeEl.getBoundingClientRect(), b = hastaEl.getBoundingClientRect();
    var v = document.createElement('div');
    v.className = 'vuela'; v.textContent = texto;
    v.style.left = (a.left + a.width / 2 - 20) + 'px'; v.style.top = (a.top + a.height / 2 - 12) + 'px';
    v.style.position = 'fixed';
    document.body.appendChild(v);
    requestAnimationFrame(function () {
      v.style.transform = 'translate(' + (b.left + b.width / 2 - a.left - a.width / 2) + 'px,' + (b.top + b.height / 2 - a.top - a.height / 2) + 'px) scale(.6)';
      v.style.opacity = '.2';
    });
    setTimeout(function () { v.remove(); }, 700 * (est.rapido ? 0.4 : 1));
  }

  // ---------- Combo de savia: cada cascada encadenada enciende más el árbol ----------
  var cadena = 0;
  function pulso(el) { var p = el.parentNode; p.classList.remove('pulso'); void p.offsetWidth; p.classList.add('pulso'); }
  function comboReset() {
    cadena = 0;
    document.body.classList.remove('savia1', 'savia2', 'savia3', 'savia4', 'savia5');
    $('combo').classList.remove('ve', 'max');
  }
  function lluviaHojas(n, doradas) {
    var m = $('marco');
    for (var i = 0; i < n; i++) {
      var h = document.createElement('i');
      h.className = 'hoja-cae' + (doradas ? ' dorada' : '');
      h.style.left = (Math.random() * 100).toFixed(1) + '%';
      h.style.animationDelay = (Math.random() * 0.5).toFixed(2) + 's';
      h.style.animationDuration = (1.4 + Math.random() * 1.2).toFixed(2) + 's';
      h.style.setProperty('--giro', (Math.random() * 720 - 360).toFixed(0) + 'deg');
      h.style.setProperty('--dx', (Math.random() * 80 - 40).toFixed(0) + 'px');
      m.appendChild(h);
      setTimeout(function (x) { return function () { x.remove(); }; }(h), 3200);
    }
  }
  async function comboSube() {
    cadena++;
    var nivel = Math.min(cadena, 5);
    document.body.classList.add('savia' + nivel);
    if (cadena < 2) return;
    var c = $('combo');
    $('comboN').textContent = 'x' + cadena;
    c.querySelectorAll('.combo-barra i').forEach(function (b, i) { b.classList.toggle('on', i < nivel); });
    c.classList.remove('pum'); void c.offsetWidth; c.classList.add('ve', 'pum');
    lluviaHojas(4 + nivel * 3, nivel >= 4);
    if (cadena === 5) {
      c.classList.add('max');
      $('marco').classList.remove('sacude'); void $('marco').offsetWidth; $('marco').classList.add('sacude');
      lluviaHojas(30, true);
      monto('¡El árbol despierta!', (celda + gap) * cols / 2, (celda + gap) * filas / 2, true);
    }
  }

  // ---------- Animación de eventos ----------
  // ---------- Caída con gravedad: acelera, aterriza aplastándose un poco y rebota corto ----------
  // Cada ficha cae desde su fila de antes (r0) a la nueva (r). Escalonado por columna y de abajo hacia arriba.
  function caerFicha(el, r0, r, c, demora) {
    var a = xy(r0, c), b = xy(r, c), filasC = Math.max(0.3, r - r0);
    var v = est.rapido ? 0.55 : 1, dur = (230 + 95 * Math.sqrt(filasC)) * v, reb = 190 * v;
    var T = function (y, sx, sy) { return 'translate(' + b[0] + 'px,' + y.toFixed(1) + 'px) scale(' + sx + ',' + sy + ')'; };
    el.style.transition = 'none';
    el.style.transformOrigin = '50% 100%';
    el.style.transform = T(a[1], 1, 1);
    var total = dur + reb, f = dur / total;
    var an = el.animate([
      { transform: T(a[1], 0.97, 1.04), easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: T(b[1], 0.96, 1.06), offset: f, easing: 'ease-out' },
      { transform: T(b[1], 1.08, 0.88), offset: f + (1 - f) * 0.3, easing: 'ease-out' },
      { transform: T(b[1] - celda * 0.06, 0.98, 1.03), offset: f + (1 - f) * 0.65, easing: 'ease-in-out' },
      { transform: T(b[1], 1, 1) }
    ], { duration: total, delay: demora, fill: 'backwards' });
    return new Promise(function (ok) {
      an.onfinish = function () {
        el.style.transform = T(b[1], 1, 1).replace(/ scale\([^)]*\)/, '');
        an.cancel();
        requestAnimationFrame(function () { el.style.transition = ''; el.style.transformOrigin = ''; });
        ok();
      };
    });
  }

  async function llenar(g) {
    tablero.querySelectorAll('.ficha').forEach(function (el) { el.classList.add('chau'); setTimeout(function () { el.remove(); }, 300); });
    cols = g[0].length; document.documentElement.style.setProperty('--cols', cols);
    ponerFilas(g.length);
    await esperar(150);
    fichas = [];
    var promesas = [], v = est.rapido ? 0.45 : 1;
    for (var r = 0; r < g.length; r++) {
      fichas.push([]);
      for (var c = 0; c < cols; c++) {
        var el = crearFicha(g[r][c], r - g.length - 1, c);
        fichas[r].push(el);
        promesas.push(caerFicha(el, r - g.length - 0.6, r, c, (c * 45 + (g.length - 1 - r) * 28) * v));
      }
    }
    await Promise.all(promesas);
  }

  async function gana(ev, acum) {
    ev.celdas.forEach(function (p) { if (fichas[p[0]][p[1]]) fichas[p[0]][p[1]].classList.add('gana'); });
    // un monto por símbolo, en el centro de sus fichas
    var porSim = {};
    ev.celdas.forEach(function (p) {
      var el = fichas[p[0]][p[1]]; if (!el) return;
      var s = el.dataset.s; (porSim[s] = porSim[s] || []).push(p);
    });
    ev.detalle.forEach(function (d) {
      var cs = porSim[d.sim] || [];
      if (!cs.length) return;
      var ctr = centroDe(cs);
      monto(d.cuantos + ' × ' + dinero(d.premio * apuesta()), ctr[0], ctr[1]);
      var tbr = tablero.getBoundingClientRect(); Particulas.estallido(tbr.left + ctr[0], tbr.top + ctr[1], 'oro', 14);
    });
    if (ev.multComodin > 1 && ev.comodines && ev.comodines.length) {
      var cw = centroDe(ev.comodines.map(function (p) { return [p[0], p[1]]; }));
      monto('Bellota x' + ev.multComodin, cw[0], cw[1] - celda * 0.6, true);
    }
    gotasAlFrasco(ev.celdas);
    acum.v += ev.premio; premioPantalla(acum.v);
    comboSube();
    await esperar(700);
    ev.celdas.forEach(function (p) { quitar(p[0], p[1]); });
    await esperar(220);
  }

  async function caer(ev) {
    var F = ev.grilla.length, nuevas = [];
    for (var r = 0; r < F; r++) nuevas.push(new Array(cols).fill(null));
    for (var c = 0; c < cols; c++) {
      var nNuevas = 0;
      for (var r1 = 0; r1 < F; r1++) if (ev.desde[r1][c] < 0) nNuevas++;
      for (var r2 = 0; r2 < F; r2++) {
        var d = ev.desde[r2][c];
        nuevas[r2][c] = d >= 0 ? fichas[d][c] : crearFicha(ev.grilla[r2][c], r2 - nNuevas - 0.3, c);
      }
    }
    var origen = nuevas.map(function (f, r) { return f.map(function (el, c) { var d = ev.desde[r][c]; return d >= 0 ? d : null; }); });
    fichas = nuevas;
    var promesas = [], v = est.rapido ? 0.45 : 1;
    for (var c2 = 0; c2 < cols; c2++) {
      var nN = 0; for (var q = 0; q < F; q++) if (ev.desde[q][c2] < 0) nN++;
      for (var r3 = F - 1; r3 >= 0; r3--) {
        var d0 = origen[r3][c2], el2 = fichas[r3][c2];
        if (d0 === r3) continue;
        var desdeFila = d0 !== null ? d0 : r3 - nN - 0.6;
        promesas.push(caerFicha(el2, desdeFila, r3, c2, (c2 * 35 + (F - 1 - r3) * 22) * v));
      }
    }
    await Promise.all(promesas);
    // las manzanas que sobrevivieron maduran
    var maduro = false;
    fichas.forEach(function (f, r) {
      f.forEach(function (el, c) {
        var cas = ev.grilla[r][c];
        if (cas.s === SIM.MANZANA && String(cas.v) !== el.dataset.v) {
          pintarFicha(el, cas); el.classList.add('madura'); maduro = true;
        }
      });
    });
    if (maduro) await esperar(450);
  }

  async function crecer(ev, conDragon) {
    if (window.Ramas) Ramas.brotar();
    if (conDragon) {
      var d = $('dragon');
      d.classList.remove('muerde'); void d.offsetWidth; d.classList.add('muerde');
      await esperar(450);
      setTimeout(function () { d.classList.remove('muerde'); }, 600);
    }
    var mc = $('marco');
    mc.classList.remove('abre'); void mc.offsetWidth; mc.classList.add('abre');
    var r = ev.filas - 1;
    ponerFilas(ev.filas);
    var fila = [];
    for (var c = 0; c < cols; c++) fila.push(crearFicha(ev.fila[c], r + 1.2, c));
    fichas.push(fila);
    await cuadro();
    fila.forEach(function (el, c) { mover(el, r, c); });
    await esperar(650);
  }

  async function aguila(ev) {
    var a = $('aguila');
    a.classList.remove('chilla'); void a.offsetWidth; a.classList.add('chilla');
    await esperar(400);
    ev.manzanas.forEach(function (m) {
      var el = fichas[m[0]][m[1]];
      if (el) { pintarFicha(el, { s: SIM.MANZANA, v: m[2] }); el.classList.add('madura'); }
    });
    await esperar(700);
    a.classList.remove('chilla');
  }

  async function multiplicar(ev, acum, enBono) {
    var destino = enBono ? $('ardilla') : $('premio');
    if (!enBono) ardilla.pose('manzana', 'festeja');
    ev.manzanas.forEach(function (m) {
      var el = fichas[m[0]][m[1]];
      if (el) { el.classList.add('gana'); volar('x' + m[2], el, destino); }
    });
    if (ev.manzanas.length) await esperar(700);
    if (enBono) {
      var ar = $('ardilla');
      ar.classList.remove('junta'); void ar.offsetWidth; ar.classList.add('junta');
      $('multArdilla').textContent = 'x' + ev.mult;
      $('multN').textContent = 'x' + ev.mult;
      setTimeout(function () { ar.classList.remove('junta'); }, 900);
    }
    var mult = enBono ? ev.mult : ev.suma;
    $('multN').textContent = 'x' + mult; pulso($('multN'));
    monto(dinero(ev.antes * apuesta()) + ' × ' + mult + ' = ' + dinero(ev.premio * apuesta()),
      (celda + gap) * cols / 2, (celda + gap) * filas / 2, true);
    acum.v += ev.premio - ev.antes; premioPantalla(acum.v);
    await esperar(1100);
    ev.manzanas.forEach(function (m) { var el = fichas[m[0]][m[1]]; if (el) el.classList.remove('gana'); });
  }

  async function runas(ev, acum) {
    fichas.forEach(function (f) { f.forEach(function (el) { if (el && +el.dataset.s === SIM.RUNA) el.classList.add('gana'); }); });
    monto(ev.cuantas + ' runas: ' + dinero(ev.premio * apuesta()), (celda + gap) * cols / 2, (celda + gap) * filas / 2, true);
    acum.v += ev.premio; premioPantalla(acum.v);
    await esperar(900);
  }

  // ---------- Ratatoskr roe una rama: el árbol crece de costado ----------
  function astillas(x, y, n) {
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'pluma astilla';
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.setProperty('--dx', (Math.random() * 160 - 80).toFixed(0) + 'px');
      p.style.setProperty('--dy', (Math.random() * 120 - 60).toFixed(0) + 'px');
      p.style.setProperty('--giro', (Math.random() * 720 - 360).toFixed(0) + 'deg');
      $('marco').appendChild(p);
      setTimeout(function (q) { return function () { q.remove(); }; }(p), 1200);
    }
  }
  async function rama(ev) {
    if (window.Ramas) Ramas.brotar();
    var izq = ev.lado === 'izq', m = $('marco');
    await ardilla.irA(lugar(ev.lado), 0.65);
    ardilla.pose('roe', 'roe');
    for (var i = 0; i < 3; i++) {
      astillas(izq ? 0 : m.clientWidth, m.clientHeight / 2, 6);
      await esperar(230);
    }
    // la rama del costado brota con hojas
    var rr = $('marco').getBoundingClientRect(); Particulas.estallido(izq ? rr.left - bordes[3] * 0.6 : rr.right + bordes[1] * 0.6, rr.bottom - bordes[2], 'hojas', 26);
    m.classList.remove('abre'); void m.offsetWidth; m.classList.add('abre');
    ardilla.pose('festeja', 'festeja');
    ponerCols(ev.cols);
    var c0 = izq ? -1.3 : ev.cols - 1 + 1.3;
    fichas.forEach(function (f, r) {
      var nueva = crearFicha(ev.col[r], r, c0);
      if (izq) f.unshift(nueva); else f.push(nueva);
    });
    await cuadro();
    fichas.forEach(function (f, r) {
      f.forEach(function (el, c) { if (el) { el.style.transitionDelay = (izq ? 0 : 0) + (r * 40) + 'ms'; mover(el, r, c); } });
    });
    await esperar(700);
    tablero.querySelectorAll('.ficha').forEach(function (el) { el.style.transitionDelay = ''; });
    ardilla.pose('sentada');
  }

  async function subeNivel(n) {
    var mo = $('mochila'); mo.classList.remove('sube'); void mo.offsetWidth; mo.classList.add('sube');
    var nv = CFG.mochila[n], d = document.createElement('div');
    d.className = 'sube-nivel';
    d.innerHTML = '<b>¡Mochila nivel ' + n + '!</b><small>' + (n >= 5 ? '¡Mochila llena por ' + CFG.tiradasNivel5 + ' giros!' : 'Ahora tira ' + nv.bellotas + (nv.bellotas > 1 ? ' bellotas' : ' bellota') + ' · hasta x' + Math.max.apply(null, nv.mult.map(function (x) { return x[0]; }))) + '</small>';
    $('marco').appendChild(d);
    var rm = mo.getBoundingClientRect(); Particulas.estallido(rm.left + rm.width / 2, rm.top + rm.height / 2, 'oro', 30);
    ardilla.pose('festeja', 'festeja');
    await esperar(1500);
    d.remove(); ardilla.pose('sentada');
  }

  // ---------- Jörmungandr se muerde la cola y escupe bellotas ----------
  async function abrazoSerpiente(ev) {
    var d = document.createElement('div');
    d.className = 'sube-nivel serp';
    d.innerHTML = '<b>¡Jörmungandr!</b><small>Se muerde la cola y escupe bellotas</small>';
    $('marco').appendChild(d);
    sacudir();
    await esperar(700);
    for (var i = 0; i < ev.items.length; i++) {
      var it = ev.items[i], el = fichas[it.r][it.c];
      var p = enPantalla(it.r, it.c);
      Particulas.estallido(p[0], p[1], 'agua', 26);
      if (el) { pintarFicha(el, it.cas); el.classList.add('cae-bellota'); }
      await esperar(350);
    }
    await esperar(500);
    d.remove();
  }

  // ---------- Algo vuela desde el árbol (la ardilla o un mundo) hasta una casilla ----------
  function volarA(src, desde, r, c, ms, giro) {
    var hasta = enPantalla(r, c), el = document.createElement('img');
    el.src = src; el.className = 'vuela-arbol'; el.alt = '';
    el.style.width = celda * 0.9 + 'px';
    document.body.appendChild(el);
    var dx = hasta[0] - desde[0], dy = hasta[1] - desde[1], alto = Math.min(-60, -Math.abs(dx) * 0.25 - 40);
    var pasos = [];
    for (var k = 0; k <= 10; k++) {
      var u = k / 10, x = desde[0] + dx * u, y = desde[1] + dy * u + alto * 4 * u * (1 - u);
      pasos.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) rotate(' + ((giro || 540) * u).toFixed(0) + 'deg) scale(' + (0.6 + 0.4 * u).toFixed(2) + ')' });
    }
    ms = ms * (est.rapido ? 0.5 : 1);
    var an = el.animate(pasos, { duration: ms, easing: 'cubic-bezier(.35,.1,.6,1)' });
    return new Promise(function (ok) { an.onfinish = function () { el.remove(); ok(); }; });
  }
  async function caeItem(it) {
    var el = fichas[it.r][it.c];
    if (!el) return;
    pintarFicha(el, it.cas);
    el.classList.remove('cae-bellota'); void el.offsetWidth; el.classList.add('cae-bellota');
    var pb = enPantalla(it.r, it.c); Particulas.estallido(pb[0], pb[1], 'oro', 16);
  }

  // ---------- La bellota: Ratatoskr la tira desde su rama del árbol ----------
  async function tirarMochila(ev) {
    for (var i = 0; i < ev.items.length; i++) {
      var it = ev.items[i];
      if (Subida.lanzar) await Subida.lanzar(); else { Subida.pose('lanza'); await esperar(180); }
      await volarA('img/' + (it.cas.s === SIM.COMODIN ? 'bellota' : 'manzana') + '.webp', Subida.ardillaEnPantalla(), it.r, it.c, 620);
      caeItem(it);
      await esperar(200);
    }
    Subida.pose('sentada');
  }

  // ---------- La savia sube por el árbol ----------
  async function savia(ev) {
    if (!vista) return;
    vista.savia = ev.savia;
    pintarMochila();
    ['mochila', 'subidaLinea'].forEach(function (id) { var mo = $(id); mo.classList.remove('late'); void mo.offsetWidth; mo.classList.add('late'); });
    await Subida.savia(ev.savia);
  }

  // ---------- Ratatoskr llega a un mundo ----------
  async function mundo(ev) {
    var i = ev.mundo, col = Subida.color(i), v = est.rapido ? 0.5 : 1;
    Ramas.latir(1);
    await Subida.viajar();
    Subida.encender(i);
    Subida.pose('festeja');
    // cartel grande con el nombre del mundo
    var d = document.createElement('div');
    d.className = 'llega-mundo m-' + ev.id;
    d.style.setProperty('--c', col);
    d.innerHTML = '<small>Ratatoskr llegó a</small><b>' + ev.nombre + '</b><em>' + ev.efecto + '</em>';
    $('marco').appendChild(d);
    document.body.classList.add('mundo-' + ev.id);
    if (window.Ambiente) Ambiente.mundo(ev.id);
    await esperar(1300);
    var desde = Subida.mundoEnPantalla(i);
    if (ev.celdas.length) {
      // el poder del mundo viaja hasta la grilla y toca cada casilla
      var orden = ev.celdas.slice().sort(function (p, q) { return (p[0] + p[1]) - (q[0] + q[1]); });
      orden.forEach(function (p, k) {
        setTimeout(function () {
          var el = fichas[p[0]][p[1]]; if (!el) return;
          el.style.setProperty('--c', col);
          el.classList.remove('toque-mundo'); void el.offsetWidth; el.classList.add('toque-mundo');
          var pp = enPantalla(p[0], p[1]);
          Particulas.estallido(pp[0], pp[1], i === 2 ? 'fuego' : i === 1 || i === 4 ? 'agua' : i === 5 ? 'pluma' : 'oro', 12);
          if (i === 0 || i === 2) { quitar(p[0], p[1]); }
          else pintarFicha(el, ev.grilla[p[0]][p[1]]);
        }, (k * 70 + 120) * v);
      });
      await esperar((orden.length * 70 + 600) * v);
    }
    if (ev.items) {
      for (var k = 0; k < ev.items.length; k++) {
        var it = ev.items[k];
        await volarA('img/' + (it.cas.s === SIM.COMODIN ? 'bellota' : 'manzana') + '.webp', desde, it.r, it.c, 700, 720);
        caeItem(it);
      }
      await esperar(300);
    }
    if (i === 8) await esperar(600);
    d.classList.add('sale');
    setTimeout(function () { d.remove(); document.body.classList.remove('mundo-' + ev.id); }, 450);
    Subida.pose('sentada');
    if (vista) {
      vista.mundo = i === 8 ? 8 : i + 1; vista.savia = i === 8 ? CFG.saviaPorMundo : ev.resto;
      pintarMochila();
      if (i < 8) await Subida.seguir(Math.min(ev.resto, CFG.saviaPorMundo));
    }
  }

  // ---------- El chisme de Ratatoskr ----------
  var CHISMES = {
    // lo que la ardilla le cuenta al águila (el águila se ofende)
    aguila: [
      'El dragón dice que volás como gallina mojada.',
      'Dice el dragón que tu nido huele a pescado de ayer.',
      'El dragón jura que tus plumas son una peluca.',
      'Dice el dragón que el halcón te usa de almohada.',
      'El dragón anda diciendo que te mareás en las alturas.',
      'Dice el dragón que chillás como bisagra oxidada.',
      'El dragón dice que sos una paloma con ínfulas.',
      'Dice el dragón que tus huevos son de supermercado.'
    ],
    // lo que la ardilla le cuenta al dragón (el dragón se ofende)
    dragon: [
      'El águila dice que tenés aliento de raíz podrida.',
      'Dice el águila que roncás y no dejás dormir a los nueve reinos.',
      'El águila dice que tus escamas son de lata.',
      'Dice el águila que le tenés miedo a las ardillas.',
      'El águila anda diciendo que sos una lombriz con dientes.',
      'Dice el águila que mordés raíces porque no te alcanza para otra cosa.',
      'El águila dice que tu cueva tiene humedad.',
      'Dice el águila que el fuego te sale de cumpleaños.'
    ]
  };
  function plumas(x, y, n) {
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'pluma';
      p.style.left = x + 'px'; p.style.top = y + 'px';
      p.style.setProperty('--dx', (Math.random() * 240 - 120).toFixed(0) + 'px');
      p.style.setProperty('--dy', (Math.random() * 160 + 20).toFixed(0) + 'px');
      p.style.setProperty('--giro', (Math.random() * 540 - 270).toFixed(0) + 'deg');
      $('marco').appendChild(p);
      setTimeout(function (q) { return function () { q.remove(); }; }(p), 1200);
    }
  }
  // efectos de los guardianes: imágenes sueltas sobre el marco
  ['dragon-cuerpo', 'fuego', 'explosion', 'dragon-sonrie', 'aguila-picada', 'aguila-alas', 'plumas', 'pluma-runa', 'cartel-dragon', 'cartel-aguila', 'cartel-arbol', 'bellota'].forEach(function (n) { var i = new Image(); i.src = 'img/' + n + '.webp'; });
  function fx(src, cls) {
    var e = document.createElement('img');
    e.src = 'img/' + src + '.webp'; e.alt = ''; e.className = 'fx ' + cls;
    $('marco').appendChild(e); return e;
  }
  // centro de una casilla en coordenadas de pantalla (para las partículas)
  function enPantalla(r, c) { var tb = tablero.getBoundingClientRect(), p = xy(r, c); return [tb.left + p[0] + celda / 2, tb.top + p[1] + celda / 2]; }
  function enMarco(r, c) {
    var tb = tablero.getBoundingClientRect(), mb = $('marco').getBoundingClientRect(), p = xy(r, c);
    return [tb.left - mb.left + p[0] + celda / 2, tb.top - mb.top + p[1] + celda / 2];
  }
  function banner(quien, texto) {
    var d = document.createElement('div');
    d.className = 'banner banner-' + quien;
    d.innerHTML = '<img src="img/cartel-' + quien + '.webp" alt=""><span>' + texto + '</span>';
    $('marco').appendChild(d);
    return d;
  }
  function quitarLuego(el, ms) { el.classList.add('sale'); setTimeout(function () { el.remove(); }, ms || 450); }

  async function chisme(ev) {
    var quien = ev.quien, m = $('marco'), v = est.rapido ? 0.5 : 1;
    // Ratatoskr corre a despertar al guardián
    await ardilla.irA(lugar(quien), 0.55);
    ardilla.pose('chismea', 'chismea');
    await esperar(700 * v);
    ardilla.pose('rie', 'rie');
    var tb = tablero.getBoundingClientRect(), mb = m.getBoundingClientRect();
    var gx = tb.left - mb.left, gy = tb.top - mb.top, gw = tb.width, gh = tb.height;
    if (quien === 'dragon') {
      var cartelD = banner('dragon', '¡Aliento de fuego!');
      // el dragón asoma por la izquierda, a la altura de la fila con más víctimas
      var filas = {}; ev.celdas.forEach(function (p) { filas[p[0]] = (filas[p[0]] || 0) + 1; });
      var fila = +Object.keys(filas).sort(function (x, y) { return filas[y] - filas[x]; })[0];
      var yF = gy + fila * (celda + gap) + celda / 2;
      var tam = Math.max(celda * 3.4, 120);
      var dr = fx('dragon-cuerpo', 'dragon-fx');
      dr.style.width = tam + 'px'; dr.style.left = (gx - tam * 0.78) + 'px'; dr.style.top = (yF - tam * 0.36) + 'px';
      await esperar(550 * v);
      sacudir();
      var fu = fx('fuego', 'fuego-fx');
      fu.style.left = (gx - tam * 0.2) + 'px'; fu.style.top = (yF - celda * 0.75) + 'px';
      fu.style.width = (gw + tam * 0.25) + 'px'; fu.style.height = celda * 1.5 + 'px';
      Particulas.fuego(mb.left + gx, mb.top + yF, mb.left + gx + gw, celda * 0.9, (120 + cols * 70 + 300) * v);
      // el fuego barre de izquierda a derecha y prende fuego a las gemas
      var orden = ev.celdas.slice().sort(function (p, q) { return p[1] - q[1]; });
      orden.forEach(function (p) {
        setTimeout(function () {
          var el = fichas[p[0]][p[1]]; if (el) el.classList.add('quema');
          var pp = enPantalla(p[0], p[1]); Particulas.estallido(pp[0], pp[1], 'fuego', 18);
          var c = enMarco(p[0], p[1]), ex = fx('explosion', 'explosion-fx');
          ex.style.width = celda * 1.5 + 'px'; ex.style.left = c[0] + 'px'; ex.style.top = c[1] + 'px';
          setTimeout(function () { ex.remove(); }, 650);
        }, (120 + p[1] * 70) * v);
      });
      await esperar((120 + cols * 70 + 500) * v);
      quitarLuego(fu, 350);
      ev.celdas.forEach(function (p) { quitar(p[0], p[1]); });
      dr.src = 'img/dragon-sonrie.webp'; dr.classList.add('humo');
      await esperar(650 * v);
      quitarLuego(dr, 450); quitarLuego(cartelD, 450);
      await esperar(200 * v);
    } else {
      var cartelA = banner('aguila', '¡Picada dorada!');
      // el águila baja en picada desde arriba a la derecha hasta el centro de la grilla
      var tamA = Math.max(celda * 3, 110);
      var ag = fx('aguila-picada', 'aguila-fx');
      ag.style.width = tamA + 'px'; ag.style.left = (gx + gw / 2) + 'px'; ag.style.top = (gy + gh / 2) + 'px';
      ag.style.setProperty('--desde-x', (gw * 0.75) + 'px'); ag.style.setProperty('--desde-y', (-gh * 0.9) + 'px');
      await esperar(520 * v);
      sacudir();
      var pl = fx('plumas', 'plumas-fx');
      pl.style.width = Math.min(gw, celda * 4) + 'px'; pl.style.left = (gx + gw / 2) + 'px'; pl.style.top = (gy + gh / 2) + 'px';
      setTimeout(function () { pl.remove(); }, 900);
      ag.src = 'img/aguila-alas.webp'; ag.className = 'fx aguila-fx alas';
      plumas(gx + gw / 2, gy + gh / 2, 10);
      Particulas.estallido(mb.left + gx + gw / 2, mb.top + gy + gh / 2, 'pluma', 22);
      // cada ficha tocada se convierte con un destello de pluma
      ev.celdas.forEach(function (p, i) {
        setTimeout(function () {
          var el = fichas[p[0]][p[1]]; if (!el) return;
          var c = enMarco(p[0], p[1]), pr = fx('pluma-runa', 'pluma-fx');
          pr.style.width = celda * 0.9 + 'px'; pr.style.left = c[0] + 'px'; pr.style.top = c[1] + 'px';
          setTimeout(function () { pr.remove(); }, 600);
          pintarFicha(el, ev.grilla[p[0]][p[1]]);
          el.classList.add('picada');
          var pq = enPantalla(p[0], p[1]); Particulas.estallido(pq[0], pq[1], 'oro', 10);
        }, (250 + i * 70) * v);
      });
      await esperar((250 + ev.celdas.length * 70 + 600) * v);
      quitarLuego(ag, 500); quitarLuego(cartelA, 450);
      await esperar(250 * v);
    }
    ardilla.pose('sentada');
  }

  async function animar(tirada, acum, enBono) {
    for (var i = 0; i < tirada.eventos.length; i++) {
      var ev = tirada.eventos[i];
      if (ev.t === 'llenar') { comboReset(); if (!enBono) $('multN').textContent = '–'; sacudir(); await llenar(ev.grilla); }
      else if (ev.t === 'gana') await gana(ev, acum);
      else if (ev.t === 'caer') await caer(ev);
      else if (ev.t === 'raices') await crecer(ev, false);
      else if (ev.t === 'dragon') await crecer(ev, true);
      else if (ev.t === 'aguila') await aguila(ev);
      else if (ev.t === 'manzanas') await multiplicar(ev, acum, false);
      else if (ev.t === 'ardilla') await multiplicar(ev, acum, true);
      else if (ev.t === 'runas') await runas(ev, acum);
      else if (ev.t === 'chisme') await chisme(ev);
      else if (ev.t === 'rama') await rama(ev);
      else if (ev.t === 'mochila') await tirarMochila(ev);
      else if (ev.t === 'savia') await savia(ev);
      else if (ev.t === 'mundo') await mundo(ev);
      else if (ev.t === 'serpiente') await abrazoSerpiente(ev);
    }
  }

  // ---------- Tiradas gratis: despiertan los guardianes ----------
  async function jugarBono(bono, base, vistaPrevia) {
    await cartel('<div class="personajes">' + img('aguila') + img('ardilla') + img('dragon') + '</div>' +
      (bono.asgard ? '<h2>¡Ratatoskr llegó a Asgard!</h2>' : '<h2>¡Despiertan los guardianes!</h2>') + '<p>' + bono.inicial + ' tiradas gratis</p>' +
      (bono.multInicial ? '<p>Ratatoskr arranca con <b>x' + bono.multInicial + '</b></p>' : '') +
      (vistaPrevia ? '<p class="chico">Vista previa: no suma al saldo.</p>' : ''), 2800);
    document.body.classList.add('bono');
    $('multArdilla').textContent = 'x' + (bono.multInicial || 0);
    $('multN').textContent = bono.multInicial ? 'x' + bono.multInicial : '–';
    $('estadoBono').hidden = false;
    $('bonoTotal').textContent = dinero(0);
    var total = 0, quedan = bono.inicial;
    await esperar(600);
    for (var t = 0; t < bono.tiradas.length; t++) {
      quedan--;
      $('bonoTiradas').textContent = quedan;
      var tirada = bono.tiradas[t], acum = { v: 0 };
      premioPantalla(base + total);
      acum.v = base + total;
      await animar(tirada, acum, true);
      total += tirada.premio;
      $('bonoTotal').textContent = dinero(total * apuesta());
      premioPantalla(base + total);
      if (tirada.extra) {
        quedan += tirada.extra;
        $('bonoTiradas').textContent = quedan;
        await cartel('<h2>+' + tirada.extra + ' tiradas</h2><p>Cayeron 3 runas más.</p>', 1400);
      }
      await esperar(350);
    }
    await cartel('<div class="personajes">' + img('ardilla-chisme') + '</div><p>Tiradas gratis</p><h2>' + dinero(bono.premio * apuesta()) + '</h2><p>' +
      bono.premio.toFixed(1).replace('.', ',') + ' veces la apuesta</p>', 2800);
    document.body.classList.remove('bono');
    $('estadoBono').hidden = true;
    $('multN').textContent = '–';
  }

  // ---------- Sacudir el árbol: tocar el tablero también gira ----------
  function sacudir() {
    var m = $('marco');
    m.classList.remove('sacude'); void m.offsetWidth; m.classList.add('sacude');
    lluviaHojas(5, false);
  }

  // ---------- Premio grande en el medio ----------
  // Solo se festeja (brillo, rebote) si el premio supera la apuesta; si no, se muestra sobrio.
  function premioGrande(x) {
    var el = $('premioCentro'), n = $('premioCentroN'), festeja = x > 1;
    el.className = 'premio-centro' + (festeja ? ' festeja' : '') + (x >= 10 ? ' enorme' : '');
    el.hidden = false;
    var fin = x * apuesta(), t0 = performance.now(), dur = (festeja ? Math.min(2200, 700 + x * 60) : 400) * (est.rapido ? 0.5 : 1);
    return new Promise(function (ok) {
      (function cuenta(ts) {
        var u = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - u, 3);
        n.textContent = dinero(fin * e);
        if (u < 1) return requestAnimationFrame(cuenta);
        el.classList.add('listo');
        if (festeja) {
          if (window.Ramas) Ramas.latir(Math.min(1, 0.3 + x / 20));
          lluviaHojas(18, true);
          var rc = el.getBoundingClientRect();
          if (x >= 5) Particulas.fuente(rc.left + rc.width / 2, rc.top + rc.height * 0.3, x >= 20 ? 2200 : 1200);
          else { Particulas.estallido(rc.left + rc.width * 0.12, rc.top + rc.height * 0.55, 'hojas', 14); Particulas.estallido(rc.right - rc.width * 0.12, rc.top + rc.height * 0.55, 'hojas', 14); }
        }
        setTimeout(function () { el.hidden = true; ok(); }, (festeja ? 1100 : 700) * (est.rapido ? 0.5 : 1));
      })(t0);
    });
  }

  // ---------- Jugar ----------
  async function girar(desdeAuto) {
    if (desdeAuto !== true && est.auto > 0) { est.auto = 0; refrescar(); return; }
    if (est.ocupado) return;
    if (est.saldo < apuesta() - 1e-9) {
      est.auto = 0;
      $('cartel').hidden = false;
      $('cartel').innerHTML = '<h2>Sin créditos</h2><p>Es una demo: podés recargar créditos de juego gratis.</p><p><button class="btn-ok" id="recargar">Recargar 1.000</button></p>';
      $('recargar').onclick = function () { est.saldo = 1000; $('cartel').hidden = true; refrescar(); };
      return;
    }
    est.ocupado = true;
    est.saldo -= apuesta(); est.neto -= apuesta();
    refrescar(); premioPantalla(0);
    var j = M.jugada(rng, subida()), acum = { v: 0 };
    guardarSubidas();
    await animar(j.base, acum, false);
    var base = Math.min(j.base.premio, CFG.premioMaximo);
    est.saldo += base * apuesta(); est.neto += base * apuesta();
    premioPantalla(base); refrescar();
    if (j.bono) {
      fichas.forEach(function (f) { f.forEach(function (el) { if (el && +el.dataset.s === SIM.RUNA) el.classList.add('gana'); }); });
      await esperar(900);
      await jugarBono(j.bono, base, false);
      var resto = j.premio - base;
      est.saldo += resto * apuesta(); est.neto += resto * apuesta();
    }
    if (j.bono && j.bono.asgard) {
      // después de Asgard, la ardilla vuelve a las raíces y la subida empieza de nuevo
      await Subida.reiniciar();
    }
    var sf = subida(); vista = { k: est.iApuesta, mundo: sf.mundo, savia: sf.savia }; pintarMochila();
    premioPantalla(j.premio);
    if (j.premio > 0) await premioGrande(j.premio);
    if (j.premio > 1) {
      ardilla.pose('festeja', 'festeja');
      setTimeout(function () { if (!est.ocupado) ardilla.pose('sentada'); }, 1800);
    }
    if (j.premio >= 20) {
      await cartel('<h2>' + (j.tope ? '¡Premio máximo!' : j.premio >= 100 ? '¡Épico!' : '¡Gran premio!') + '</h2><p>' + dinero(j.premio * apuesta()) + '</p>', 2200);
    }
    // giro automático: se corta con las tiradas gratis o con un premio grande
    if (est.auto > 0 && (j.bono || j.premio >= 100)) est.auto = 0;
    est.ocupado = false; refrescar();
    setTimeout(function () { if (!est.ocupado) comboReset(); }, 1500);
    avisoTiempo();
    if (est.auto > 0 && !document.querySelector('dialog[open]')) {
      setTimeout(function () { if (est.auto > 0 && !est.ocupado) { est.auto--; refrescar(); girar(true); } }, est.rapido ? 250 : 500);
    }
  }

  async function verBono() {
    if (est.ocupado) return;
    $('modalInfo').close();
    est.ocupado = true; refrescar();
    await jugarBono(M.bono(rng, 4, 0), 0, true);
    premioPantalla(0);
    est.ocupado = false; refrescar();
  }

  // ---------- Juego responsable ----------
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

  // ---------- Armado ----------
  function armar() {
    var tp = $('tablaPagos'), k = CFG.escalaTotal, html = '';
    for (var s = SIM.ANILLO; s >= 0; s--) {
      var t = CFG.tabla[s];
      html += '<div class="pago">' + img(M.IMAGENES[s]) + '<span>8-9: ' + dinero(t[0] * k) + '<br>10-11: ' + dinero(t[1] * k) + '<br>12+: ' + dinero(t[2] * k) + '</span></div>';
    }
    html += '<div class="pago">' + img('runa') + '<span>4: ' + dinero(CFG.pagoRunas[4] * k) + '<br>5: ' + dinero(CFG.pagoRunas[5] * k) + '<br>6: ' + dinero(CFG.pagoRunas[6] * k) + '</span></div>';
    tp.innerHTML = html;
    $('notaMat').textContent = 'Retorno teórico al jugador (RTP): 96% medido en 10 millones de jugadas simuladas. Volatilidad alta. Premio máximo: ' +
      CFG.premioMaximo.toLocaleString('es-AR') + ' veces la apuesta. Con más filas los pagos son los mismos pero hacen falta más iguales.';
    vida();
    medir();
    $('listaMundos').innerHTML = CFG.mundos.map(function (m) { return '<li><b>' + m.nombre + ':</b> ' + m.efecto + '.</li>'; }).join('');
    // grilla de arranque sin premio
    var g = [], orden = [0, 4, 1, 5, 2, 6, 3, 7, 8, 0, 1, 2];
    for (var r = 0; r < M.FILAS_MIN; r++) { g.push([]); for (var c = 0; c < M.COLS; c++) g[r].push({ s: orden[(r * 5 + c * 7) % orden.length] }); }
    g[2][3] = { s: SIM.MANZANA, v: 5 };
    ponerFilas(M.FILAS_MIN);
    fichas = g.map(function (f, r) { return f.map(function (cas, c) { return crearFicha(cas, r, c); }); });
    refrescar();
  }

  $('girar').addEventListener('click', girar);
  // Tocar o deslizar hacia abajo sobre el árbol: lo sacude y gira
  (function () {
    var m = $('marco'), y0 = null;
    m.addEventListener('pointerdown', function (e) { y0 = e.clientY; });
    m.addEventListener('pointerup', function (e) {
      if (y0 === null) return;
      var dy = e.clientY - y0; y0 = null;
      if (Math.abs(dy) < 12 || dy > 30) girar();
    });
    m.addEventListener('pointercancel', function () { y0 = null; });
  })();
  $('menos').addEventListener('click', function () { if (est.iApuesta > 0) { est.iApuesta--; refrescar(); } });
  $('mas').addEventListener('click', function () { if (est.iApuesta < APUESTAS.length - 1) { est.iApuesta++; refrescar(); } });
  $('rapido').addEventListener('click', function () {
    est.rapido = !est.rapido;
    this.setAttribute('aria-pressed', est.rapido);
    document.documentElement.style.setProperty('--vel', est.rapido ? 0.45 : 1);
  });
  $('btnInfo').addEventListener('click', function () { $('modalInfo').showModal(); });
  $('btnInfo2').addEventListener('click', function () { $('modalInfo').showModal(); });
  // selectores de la barra (apuesta y giro automático): se abren arriba del botón y se cierran tocando afuera
  function abrir(id, si) {
    ['selectorApuesta', 'selectorAuto'].forEach(function (s) { $(s).hidden = s === id ? !si : true; });
    $('btnApuesta').setAttribute('aria-expanded', !$('selectorApuesta').hidden);
  }
  $('listaApuestas').innerHTML = APUESTAS.map(function (a, i) { return '<button type="button" data-i="' + i + '">' + dinero(a) + '</button>'; }).join('');
  $('listaApuestas').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || est.ocupado) return;
    est.iApuesta = +b.dataset.i; refrescar(); abrir(null);
  });
  $('btnApuesta').addEventListener('click', function (e) { e.stopPropagation(); abrir('selectorApuesta', $('selectorApuesta').hidden); });
  $('btnAuto').addEventListener('click', function (e) {
    e.stopPropagation();
    if (est.auto > 0) { est.auto = 0; refrescar(); return; }
    abrir('selectorAuto', $('selectorAuto').hidden);
  });
  $('selectorAuto').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-n]'); if (!b) return;
    e.stopPropagation(); abrir(null);
    est.auto = +b.dataset.n - 1; refrescar();
    girar(true);
  });
  document.querySelectorAll('.selector').forEach(function (s) { s.addEventListener('click', function (e) { e.stopPropagation(); }); });
  document.addEventListener('click', function () { abrir(null); });
  $('btnDemoBono').addEventListener('click', verBono);
  $('lnkResp').addEventListener('click', function (e) { e.preventDefault(); $('modalResp').showModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && !document.querySelector('dialog[open]')) { e.preventDefault(); girar(); }
  });
  window.addEventListener('resize', function () { medir(); ardilla.pintar(); });
  window.__subida = function (m, s) { subidas[String(est.iApuesta)] = { mundo: m, savia: s }; vista = null; refrescar(); };
  setInterval(reloj, 1000);

  armar();
  requestAnimationFrame(function () { ardilla.pintar(); });
  window.__ratatoskr = { est: est, girar: girar, verBono: verBono };
})();
