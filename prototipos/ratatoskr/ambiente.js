// Ambiente vivo del fondo y efecto breve al llegar a cada mundo. Solo presentación: no toca la matemática ni los resultados.
(function () {
  var capa = document.querySelector('.fondo-nuevo');
  if (!capa) return;
  var reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- faroles: un brillo cálido sobre cada farol pintado del fondo, que titila suave ----------
  // posiciones de los faroles dentro de cada imagen (en px de la imagen original)
  var FONDOS = { compu: { w: 1672, h: 941, faroles: [[250, 245], [1432, 258]] }, celu: { w: 941, h: 1672, faroles: [[148, 272], [822, 318]] } };
  var luces = [0, 1].map(function () { var d = document.createElement('div'); d.className = 'farol-luz'; capa.appendChild(d); return d; });
  var niebla = document.createElement('div'); niebla.className = 'niebla-baja'; capa.appendChild(niebla);
  function ubicar() {
    var W = innerWidth, H = innerHeight, f = W / H < 1 ? FONDOS.celu : FONDOS.compu;
    // el fondo es cover y está agrandado un 2% por lado (inset -2%)
    var bw = W * 1.04, bh = H * 1.04, s = Math.max(bw / f.w, bh / f.h), ox = (bw - f.w * s) / 2 - W * 0.02, oy = (bh - f.h * s) / 2 - H * 0.02;
    luces.forEach(function (d, i) {
      var p = f.faroles[i], t = Math.max(60, 90 * s * (f === FONDOS.celu ? 1.3 : 1));
      d.style.width = d.style.height = t + 'px';
      d.style.left = (ox + p[0] * s - t / 2) + 'px'; d.style.top = (oy + p[1] * s - t / 2) + 'px';
      d.style.animationDelay = (i * -1.7) + 's';
    });
  }
  ubicar(); addEventListener('resize', ubicar);
  var activo = document.body.dataset.fondo === 'arte';
  luces.forEach(function (d) { d.hidden = !activo; });
  niebla.hidden = !activo;

  // ---------- efecto al llegar a un mundo: breve, en los bordes, sin tapar la grilla ----------
  var EFECTOS = {
    helheim: { tinte: '#7a3cff', part: 'niebla', n: 10 },
    niflheim: { tinte: '#9fe8ff', part: 'hielo', n: 34 },
    muspelheim: { tinte: '#ff5a1a', part: 'brasa', n: 34 },
    svartalfheim: { tinte: '#ffa13a', part: 'chispa', n: 26 },
    jotunheim: { tinte: '#d8e6ff', part: 'nieve', n: 40 },
    midgard: { tinte: '#7fcf6a', part: 'hoja', n: 18 },
    vanaheim: { tinte: '#5dff8a', part: 'hoja', n: 26 },
    alfheim: { tinte: '#c9a8ff', part: 'luz', n: 24 },
    asgard: { tinte: '#ffd45c', part: 'oro', n: 30 }
  };
  var pila = []; // reutiliza los elementos de partícula
  function particula() { var p = pila.pop() || document.createElement('i'); return p; }
  window.Ambiente = {
    mundo: function (id) {
      var e = EFECTOS[id]; if (!e) return;
      var t = document.createElement('div');
      t.className = 'ambiente-mundo am-' + e.part; t.style.setProperty('--t', e.tinte);
      document.body.appendChild(t);
      var W = innerWidth, H = innerHeight, n = reducido ? 0 : (W < 700 ? Math.round(e.n * 0.6) : e.n);
      for (var k = 0; k < n; k++) {
        var p = particula(); p.className = 'am-p';
        // nacen en los bordes izquierdo y derecho, lejos del centro de la grilla
        var lado = k % 2, x = lado ? W * (0.82 + Math.random() * 0.18) : W * Math.random() * 0.18;
        p.style.left = x + 'px'; p.style.top = (Math.random() * H) + 'px';
        p.style.setProperty('--dx', ((lado ? -1 : 1) * (10 + Math.random() * 40)) + 'px');
        p.style.setProperty('--dy', (e.part === 'brasa' || e.part === 'chispa' || e.part === 'luz' || e.part === 'oro' ? -1 : 1) * (60 + Math.random() * 140) + 'px');
        p.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2));
        p.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
        t.appendChild(p);
      }
      setTimeout(function () {
        t.classList.add('sale');
        setTimeout(function () { t.querySelectorAll('.am-p').forEach(function (p) { if (pila.length < 80) pila.push(p); }); t.remove(); }, 700);
      }, 2600);
    }
  };
})();
