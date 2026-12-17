# Ratatoskr y los 9 Reinos (prototipo)

Prototipo jugable de slot de Valkyr Games para mostrar a casinos y proveedores. Se juega con créditos ficticios: no hay dinero real ni premios.

- Jugar: `valkyrgames.com/prototipos/ratatoskr/` (no está enlazado en el sitio y tiene `noindex`).
- Reglas y matemática: [MATEMATICA.md](MATEMATICA.md).
- Archivos: `motor.js` (reglas y matemática, sin interfaz), `juego.js` (animaciones), `arte.js` (dibujos provisorios en SVG), `estilo.css`, `index.html`.
- Simulación: `node sim/simular.js 10000000` mide el RTP; `node sim/reinos.js 20000` iguala los reinos.
- En el 📖 Libro de los 9 Reinos, "Probar este reino" juega un bono de ese reino como vista previa, sin tocar el saldo. Sirve para mostrar los 9 reinos en una reunión.
