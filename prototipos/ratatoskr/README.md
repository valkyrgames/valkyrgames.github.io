# Ratatoskr y los 9 Reinos (prototipo)

Prototipo jugable de slot de Valkyr Games para mostrar a casinos y proveedores. Se juega con créditos ficticios: no hay dinero real ni premios.

- Jugar: `valkyrgames.com/prototipos/ratatoskr/` (no está enlazado en el sitio y tiene `noindex`).
- Reglas y matemática: [MATEMATICA.md](MATEMATICA.md).
- Archivos: `motor.js` (reglas y matemática, sin interfaz), `juego.js` (animaciones), `estilo.css` (incluye el Yggdrasil animado), `index.html`, `img/` (ilustraciones en webp).
- Simulación: `node sim/simular.js 10000000` mide el RTP.
- En la ayuda (?), "Ver tiradas gratis" juega un bono de vista previa sin tocar el saldo. Sirve para mostrarlo en una reunión.
