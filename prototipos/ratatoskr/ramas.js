/* Ratatoskr · fondo vivo: ramas del Yggdrasil que crecen desde todos los bordes de la pantalla.
   Todo dibujado en código (canvas 2D): corteza dorada, venas de savia turquesa que laten, hojas que se mecen.
   API: Ramas.brotar()  -> crecen ramas nuevas (cuando crece el árbol del juego)
        Ramas.latir(f)  -> la savia brilla con fuerza f (0..1), para premios
*/
(function () {
  var api = { brotar: function () {}, latir: function () {} };
  window.Ramas = api;
  var reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cv = document.createElement('canvas');
  cv.className = 'ramas';
  cv.setAttribute('aria-hidden', 'true');
  var mundo = document.querySelector('.mundo');
  if (!mundo) return;
  mundo.insertBefore(cv, mundo.firstChild);
  var g = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1, raices = [], hojas = [], zonas = [], t0 = performance.now(), savia = 0;

  // azar repetible para que el árbol sea siempre el mismo
  var semilla = 7;
  function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }

  function medirZonas() {
    zonas = [];
    ['marco', 'escena'].forEach(function (id) {
      var e = document.getElementById(id); if (!e) return;
      var r = e.getBoundingClientRect();
      var m = id === 'marco' ? Math.max(40, r.width * 0.12) : 0;
      if (id === 'escena') return;
      zonas.push({ x0: r.left - m * 1.6, y0: r.top - m * 1.4, x1: r.right + m * 1.6, y1: r.bottom + m * 1.2 });
    });
    var c = document.querySelector('.controles');
    if (c) { var q = c.getBoundingClientRect(); zonas.push({ x0: q.left - 20, y0: q.top - 20, x1: q.right + 20, y1: H }); }
  }
  function adentro(x, y) {
    for (var i = 0; i < zonas.length; i++) { var z = zonas[i]; if (x > z.x0 && x < z.x1 && y > z.y0 && y < z.y1) return true; }
    return false;
  }

  // una rama: crece desde (x,y) con ángulo a; se divide en hijas
  function rama(x, y, a, ancho, prof, nace, padre) {
    var largo = (60 + azar() * 70) * Math.max(0.45, ancho / 26) * (W > 900 ? 1 : 0.7);
    var b = { a: a, largo: largo, ancho: ancho, prof: prof, nace: nace, dur: 380 + largo * 4, hijas: [], fase: azar() * 6.28, curva: (azar() - 0.5) * 0.5 };
    var x1 = x + Math.cos(a) * largo, y1 = y + Math.sin(a) * largo;
    var fin = nace + b.dur;
    if (prof > 5 || ancho < 2.5 || adentro(x1, y1) || x1 < -80 || x1 > W + 80 || y1 < -80 || y1 > H + 80) {
      b.hoja = azar() < 0.55; return b;
    }
    // sigue derecho con una desviación, y a veces abre una hija
    var n = azar() < 0.4 ? 2 : 1;
    for (var i = 0; i < n; i++) {
      var abre = n === 1 ? (azar() - 0.5) * 0.5 : (i ? 1 : -1) * (0.35 + azar() * 0.45);
      var hacia = Math.atan2(H / 2 - y1, W / 2 - x1);
      var giro = abre + (hacia - a) * 0.08;
      b.hijas.push(rama(x1, y1, a + giro, ancho * (n === 1 ? 0.82 : 0.68 + azar() * 0.1), prof + 1, fin - 60, b));
    }
    if (prof > 2 && azar() < 0.12) b.hoja = true;
    return b;
  }

  function armar() {
    DPR = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    medirZonas();
    semilla = 7; raices = [];
    var porLado = Math.max(2, Math.round((W + H) / 420));
    var lados = [
      function (u) { return [u * W, -10, Math.PI / 2]; },          // arriba, hacia abajo
      function (u) { return [u * W, H + 10, -Math.PI / 2]; },      // abajo, hacia arriba
      function (u) { return [-10, u * H, 0]; },                    // izquierda
      function (u) { return [W + 10, u * H, Math.PI]; }            // derecha
    ];
    lados.forEach(function (lado, k) {
      var n = k < 2 ? porLado : Math.max(2, Math.round(porLado * H / W));
      for (var i = 0; i < n; i++) {
        var u = (i + 0.5 + (azar() - 0.5) * 0.6) / n, p = lado(u);
        var px = Math.min(W - 1, Math.max(1, p[0])), py = Math.min(H - 1, Math.max(1, p[1]));
        if (adentro(px, py) || adentro(px + Math.cos(p[2]) * 150, py + Math.sin(p[2]) * 150)) continue;
        var a = p[2] + (azar() - 0.5) * 0.7;
        raices.push({ x: p[0], y: p[1], r: rama(p[0], p[1], a, 18 + azar() * 16, 0, (k * 0.15 + azar() * 0.6) * 1000, null) });
      }
    });
  }

  // dibujo
  // junta los tramos y los pinta por capas (sombra, corteza, lado oscuro, brillo, savia) para que las uniones no se vean
  var tramos = [];
  function dibujarRama(b, x, y, aPadre, t, viento) {
    var vivo = Math.min(1, Math.max(0, (t - b.nace) / b.dur));
    if (vivo <= 0) return;
    var a = b.a, L = b.largo * vivo;
    var cx = x + Math.cos(a + b.curva) * L * 0.5, cy = y + Math.sin(a + b.curva) * L * 0.5;
    var x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L;
    tramos.push([x, y, cx, cy, x1, y1, b.ancho * (0.55 + 0.45 * vivo), b.prof, b.fase]);
    if (b.hoja && vivo > 0.9) hojas.push([x1, y1, a, b.fase, Math.min(1, (t - b.nace - b.dur * 0.9) / 600), b.ancho]);
    for (var i = 0; i < b.hijas.length; i++) dibujarRama(b.hijas[i], x1, y1, a, t, viento);
  }
  function capa(color, anchoK, mas, dx, dy, t) {
    g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
    for (var i = 0; i < tramos.length; i++) {
      var q = tramos[i], w = q[6] * anchoK + mas;
      if (w < 0.8) continue;
      var ox = (dx || 0) * q[6], oy = (dy || 0) * q[6];
      g.lineWidth = w;
      g.beginPath(); g.moveTo(q[0] + ox, q[1] + oy); g.quadraticCurveTo(q[2] + ox, q[3] + oy, q[4] + ox, q[5] + oy); g.stroke();
    }
  }
  function pintarTramos(t) {
    capa('#120802', 1, 4, 0.08, 0.12);
    capa('#6e4119', 1, 0);
    capa('rgba(38,18,5,.6)', 0.35, 0, 0.22, 0.22);
    capa('rgba(236,176,86,.55)', 0.18, 0, -0.2, -0.2);
    g.shadowColor = '#3ff5d4'; g.shadowBlur = 10;
    g.strokeStyle = 'rgba(63,245,212,.75)';
    for (var i = 0; i < tramos.length; i++) {
      var q = tramos[i]; if (q[6] < 5) continue;
      g.lineWidth = Math.max(1, q[6] * 0.11);
      g.beginPath(); g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2] + q[6] * 0.15, q[3], q[4], q[5]); g.stroke();
    }
    g.shadowBlur = 0;
  }
  function dibujarHoja(h, t) {
    var x = h[0], y = h[1], s = 9 * Math.max(0, h[4]);
    if (s <= 0) return;
    for (var k = 0; k < 5; k++) {
      var a = h[2] + (k - 2) * 0.6 + Math.sin(t / 900 + h[3] + k) * 0.25;
      g.save(); g.translate(x, y); g.rotate(a);
      var gr = g.createLinearGradient(0, 0, s * 1.6, 0);
      gr.addColorStop(0, '#d98f1c'); gr.addColorStop(1, '#ffd65a');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.8, -s * 0.55, s * 1.6, 0); g.quadraticCurveTo(s * 0.8, s * 0.55, 0, 0); g.fill();
      g.strokeStyle = 'rgba(120,60,0,.45)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 1.4, 0); g.stroke();
      g.restore();
    }
  }
  // mientras crece se dibuja todo en vivo; cuando terminó, la corteza queda guardada y solo se mueven hojas y savia
  var cache = document.createElement('canvas'), cg = cache.getContext('2d'), listo = false, hojasFijas = [], finCrece = 0;
  function finDe(b) { var f = b.nace + b.dur; b.hijas.forEach(function (h) { f = Math.max(f, finDe(h)); }); return f; }
  function rehacer() { listo = false; finCrece = 0; raices.forEach(function (r) { finCrece = Math.max(finCrece, finDe(r.r)); }); }
  function cuadro(ts) {
    var t = ts - t0;
    if (!listo) {
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      g.clearRect(0, 0, W, H);
      hojas = [];
      tramos = [];
      for (var i = 0; i < raices.length; i++) dibujarRama(raices[i].r, raices[i].x, raices[i].y, 0, t, 0);
      pintarTramos(t);
      if (t > finCrece + 700) {
        cache.width = cv.width; cache.height = cv.height;
        cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, cache.width, cache.height); cg.drawImage(cv, 0, 0);
        hojasFijas = hojas.slice(); listo = true;
      }
      for (var j = 0; j < hojas.length; j++) dibujarHoja(hojas[j], t);
    } else if (!reducido) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      // el árbol respira apenas y la savia late
      var r = 1 + Math.sin(t / 2600) * 0.004;
      g.setTransform(r, 0, 0, r, cv.width * (1 - r) / 2, cv.height * (1 - r) / 2);
      g.drawImage(cache, 0, 0);
      cv.style.filter = savia > 0.05 ? 'brightness(' + (1 + savia * 0.6).toFixed(2) + ') drop-shadow(0 0 ' + (savia * 14).toFixed(0) + 'px #3ff5d4)' : '';
      g.setTransform(DPR * r, 0, 0, DPR * r, cv.width * (1 - r) / 2, cv.height * (1 - r) / 2);
      for (var k = 0; k < hojasFijas.length; k++) { var h = hojasFijas[k].slice(); h[4] = 1; dibujarHoja(h, t); }
    }
    savia *= 0.97;
    requestAnimationFrame(cuadro);
  }

  api.latir = function (f) { savia = Math.min(1, savia + (f || 0.6)); };
  api.brotar = function () {
    // tres ramas nuevas desde bordes al azar
    var t = performance.now() - t0;
    for (var i = 0; i < 3; i++) {
      var k = Math.floor(Math.random() * 4), u = 0.1 + Math.random() * 0.8, p;
      if (k === 0) p = [u * W, -10, Math.PI / 2]; else if (k === 1) p = [u * W, H + 10, -Math.PI / 2];
      else if (k === 2) p = [-10, u * H, 0]; else p = [W + 10, u * H, Math.PI];
      raices.push({ x: p[0], y: p[1], r: rama(p[0], p[1], p[2] + (Math.random() - 0.5) * 0.6, 14 + Math.random() * 10, 0, t + i * 250, null) });
    }
    rehacer();
    if (raices.length > 80) raices.splice(0, 3);
    api.latir(0.8);
  };

  var espera;
  window.addEventListener('resize', function () { clearTimeout(espera); espera = setTimeout(function () { armar(); t0 = performance.now() - 99999; rehacer(); finCrece = -1e9; }, 200); });
  // esperar a que el juego mida el marco antes de armar
  setTimeout(function () { armar(); t0 = performance.now(); rehacer(); requestAnimationFrame(cuadro); }, 120);
})();
