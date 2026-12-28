/* Ratatoskr · fondo vivo: ramas doradas del Yggdrasil que crecen desde los bordes de la pantalla.
   Cada pieza está pegada a su borde; al cargar crece desde afuera hacia adentro y después se mece.
   API: Ramas.brotar()  -> las ramas vuelven a estirarse y brillan (cuando crece el árbol del juego)
        Ramas.latir(f)  -> la savia brilla con fuerza f (0..1), para premios
*/
(function () {
  var mundo = document.querySelector('.mundo');
  var api = { brotar: function () {}, latir: function () {} };
  window.Ramas = api;
  if (!mundo) return;
  var PIEZAS = [
    // nombre, clase de lugar, demora de crecimiento (ms)
    ['lado-abajo', 'abajo', 0], ['esq-bi', 'bi', 150], ['esq-bd', 'bd', 250],
    ['lado-izq', 'izq', 500], ['lado-der', 'der', 600],
    ['esq-ai', 'ai', 800], ['esq-ad', 'ad', 900], ['lado-arriba', 'arriba', 1150]
  ];
  var capa = document.createElement('div');
  capa.className = 'ramas-borde';
  capa.setAttribute('aria-hidden', 'true');
  PIEZAS.forEach(function (p) {
    var d = document.createElement('div');
    d.className = 'rb rb-' + p[1];
    d.style.setProperty('--demora', p[2] + 'ms');
    d.style.setProperty('--fase', (-Math.random() * 6).toFixed(2) + 's');
    d.innerHTML = '<img src="img/fondo/' + p[0] + '.webp" alt="">';
    capa.appendChild(d);
  });
  mundo.appendChild(capa);

  var savia = 0, tSav;
  api.latir = function (f) {
    savia = Math.min(1, savia + (f || 0.6));
    capa.style.setProperty('--savia', savia.toFixed(2));
    capa.classList.add('late');
    clearTimeout(tSav);
    tSav = setTimeout(function () { savia = 0; capa.style.setProperty('--savia', 0); capa.classList.remove('late'); }, 1400);
  };
  api.brotar = function () {
    capa.classList.remove('estira'); void capa.offsetWidth; capa.classList.add('estira');
    api.latir(0.7);
  };
})();
