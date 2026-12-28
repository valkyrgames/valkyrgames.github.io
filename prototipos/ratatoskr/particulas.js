/* Ratatoskr · capa de partículas en WebGL (PixiJS).
   Un lienzo transparente encima de todo, sin tocar los clics. Si no hay WebGL, todo queda en silencio.
   API (coordenadas de pantalla, en px):
     Particulas.fuego(x0, y, x1, alto, ms)   brasas y llamitas que salen a lo largo de una franja
     Particulas.estallido(x, y, tipo, n)     tipo: 'fuego' | 'oro' | 'pluma' | 'hojas' | 'agua'
     Particulas.fuente(x, y, ms)             lluvia de oro hacia arriba (premios grandes)
*/
(function () {
  var api = { fuego: nada, estallido: nada, fuente: nada, listo: false };
  window.Particulas = api;
  function nada() {}
  if (!window.PIXI) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var app;
  try {
    app = new PIXI.Application({ backgroundAlpha: 0, resizeTo: window, antialias: false, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
  } catch (e) { return; }
  var cv = app.view;
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
  document.body.appendChild(cv);

  // texturas dibujadas a mano (sin archivos): brillo redondo, chispa alargada, hoja
  function tex(w, h, dibujar) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    dibujar(c.getContext('2d'), w, h);
    return PIXI.Texture.from(c);
  }
  var T = {
    brillo: tex(64, 64, function (g, w) {
      var r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, w);
    }),
    chispa: tex(48, 12, function (g, w, h) {
      var r = g.createLinearGradient(0, 0, w, 0);
      r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.7, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,1)');
      g.fillStyle = r; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2, h / 2.6, 0, 0, Math.PI * 2); g.fill();
    }),
    hoja: tex(32, 20, function (g, w, h) {
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(1, h / 2);
      g.quadraticCurveTo(w / 2, -h * 0.25, w - 1, h / 2); g.quadraticCurveTo(w / 2, h * 1.25, 1, h / 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(3, h / 2); g.lineTo(w - 4, h / 2); g.stroke();
    })
  };
  var PALETAS = {
    fuego: [0xfff2a8, 0xffc23a, 0xff7a1a, 0xff4a12],
    oro: [0xfff6c8, 0xffe27a, 0xffc93a, 0xffb300],
    pluma: [0xfff0c0, 0xffd36a, 0xe8a94a],
    hojas: [0xffd54a, 0xf0b42a, 0xc8e05a, 0xffe58a],
    agua: [0xb8fff4, 0x3ff5d4, 0x18c8d8, 0xffffff]
  };
  function color(p) { return p[(Math.random() * p.length) | 0]; }

  var capaAdd = new PIXI.Container(), capaNormal = new PIXI.Container();
  app.stage.addChild(capaNormal, capaAdd);
  var vivas = [], LIMITE = 700;

  function crear(o) {
    if (vivas.length > LIMITE) return;
    var s = new PIXI.Sprite(o.tex || T.brillo);
    s.anchor.set(0.5);
    s.tint = o.tint; s.x = o.x; s.y = o.y;
    s.blendMode = o.normal ? PIXI.BLEND_MODES.NORMAL : PIXI.BLEND_MODES.ADD;
    (o.normal ? capaNormal : capaAdd).addChild(s);
    vivas.push({ s: s, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, roce: o.roce || 0.985, vida: o.vida, t: 0,
      e0: o.e0, e1: o.e1 === undefined ? o.e0 * 0.2 : o.e1, giro: o.giro || 0, alinear: !!o.alinear, ondea: o.ondea || 0, fase: Math.random() * 6 });
  }

  app.ticker.add(function () {
    var dt = Math.min(50, app.ticker.deltaMS);
    for (var i = vivas.length - 1; i >= 0; i--) {
      var p = vivas[i]; p.t += dt;
      var u = p.t / p.vida;
      if (u >= 1) { p.s.destroy(); vivas.splice(i, 1); continue; }
      var k = dt / 16.67;
      p.vy += p.g * k; p.vx *= Math.pow(p.roce, k); p.vy *= Math.pow(p.roce, k);
      p.s.x += (p.vx + (p.ondea ? Math.sin(p.t / 260 + p.fase) * p.ondea : 0)) * k;
      p.s.y += p.vy * k;
      p.s.scale.set(p.e0 + (p.e1 - p.e0) * u);
      p.s.alpha = u < 0.15 ? u / 0.15 : 1 - Math.pow((u - 0.15) / 0.85, 1.6);
      if (p.alinear) p.s.rotation = Math.atan2(p.vy, p.vx);
      else p.s.rotation += p.giro * k;
    }
  });

  api.listo = true;

  api.estallido = function (x, y, tipo, n) {
    var pal = PALETAS[tipo] || PALETAS.oro; n = n || 24;
    // destello central
    crear({ x: x, y: y, tint: pal[0], vida: 320, e0: 0.7, e1: 1.6 });
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 6;
      if (tipo === 'hojas' || tipo === 'pluma') {
        crear({ x: x, y: y, tex: T.hoja, normal: true, tint: color(pal), vx: Math.cos(a) * v * 0.8, vy: Math.sin(a) * v * 0.8 - 2,
          g: 0.12, roce: 0.96, vida: 1100 + Math.random() * 700, e0: 0.6 + Math.random() * 0.5, e1: 0.5, giro: (Math.random() - 0.5) * 0.25, ondea: 0.8 });
      } else {
        crear({ x: x, y: y, tex: T.chispa, tint: color(pal), vx: Math.cos(a) * v, vy: Math.sin(a) * v - (tipo === 'fuego' ? 1.5 : 0),
          g: tipo === 'agua' ? 0.25 : 0.08, roce: 0.95, vida: 500 + Math.random() * 500, e0: 0.5 + Math.random() * 0.6, e1: 0.1, alinear: true });
      }
    }
    for (var j = 0; j < n / 3; j++) {
      crear({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 20, tint: color(pal), vx: (Math.random() - 0.5) * 2, vy: -0.5 - Math.random() * 1.5,
        vida: 700 + Math.random() * 600, e0: 0.25 + Math.random() * 0.3, e1: 0.05 });
    }
  };

  api.fuego = function (x0, y, x1, alto, ms) {
    var fin = performance.now() + (ms || 900), pal = PALETAS.fuego;
    (function emitir() {
      if (performance.now() > fin) return;
      for (var i = 0; i < 9; i++) {
        var x = x0 + Math.random() * (x1 - x0);
        crear({ x: x, y: y + (Math.random() - 0.5) * alto, tint: color(pal), vx: 2 + Math.random() * 3, vy: -1 - Math.random() * 2.5,
          vida: 450 + Math.random() * 450, e0: 0.5 + Math.random() * 0.7, e1: 0.1, roce: 0.97 });
      }
      for (var k = 0; k < 3; k++) {
        crear({ x: x0 + Math.random() * (x1 - x0), y: y + (Math.random() - 0.5) * alto, tex: T.chispa, tint: color(pal), vx: 3 + Math.random() * 4, vy: -2 - Math.random() * 3,
          g: -0.02, vida: 600 + Math.random() * 400, e0: 0.4, e1: 0.1, alinear: true });
      }
      requestAnimationFrame(emitir);
    })();
  };

  api.fuente = function (x, y, ms) {
    var fin = performance.now() + (ms || 1400), pal = PALETAS.oro;
    (function emitir() {
      if (performance.now() > fin) return;
      for (var i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.3, v = 7 + Math.random() * 7;
        crear({ x: x + (Math.random() - 0.5) * 60, y: y, tex: Math.random() < 0.5 ? T.chispa : T.brillo, tint: color(pal),
          vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0.28, roce: 0.99, vida: 1300 + Math.random() * 600, e0: 0.35 + Math.random() * 0.4, e1: 0.2, alinear: true });
      }
      if (Math.random() < 0.6) crear({ x: x + (Math.random() - 0.5) * 200, y: y - 40, tex: T.hoja, normal: true, tint: color(PALETAS.hojas),
        vx: (Math.random() - 0.5) * 4, vy: -6 - Math.random() * 4, g: 0.16, roce: 0.97, vida: 1800, e0: 0.8, e1: 0.6, giro: (Math.random() - 0.5) * 0.2, ondea: 1 });
      requestAnimationFrame(emitir);
    })();
  };
})();
