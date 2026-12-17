# Ratatoskr y los 9 Reinos: modelo matemático

Prototipo de Valkyr Games. **RTP 96,3% (±0,8%)** medido con 10 millones de jugadas simuladas, volatilidad alta, premio máximo 5.000 veces la apuesta. Toda la matemática está en `CFG`, dentro de [`motor.js`](motor.js); la simulación usa el mismo motor que el juego.

## Resultado de la simulación

`node sim/simular.js 10000000 2026` (semilla 2026):

| Medida | Valor |
| --- | --- |
| RTP total | 96,27% (margen 95%: ±0,79%) |
| RTP del juego base | 42,37% |
| RTP del bono | 53,90% |
| Jugadas con algún premio | 53,1% (1 cada 1,9) |
| Jugadas que pagan 1x o más | 1 cada 6 |
| Bono | 1 cada 375 jugadas, paga 202x en promedio |
| Desvío estándar por jugada | 12,7 (índice de volatilidad 1,96·σ = 24,9) |
| Premios de 100x o más | 1 cada 395 jugadas |
| Premios de 1.000x o más | 1 cada 85.000 jugadas |
| Premio más grande visto | 3.189x |

Es un número de prototipo: para un casino real hace falta la certificación de un laboratorio independiente (por ejemplo GLI, BMM o eCOGRA), que verifica el RNG y recalcula el RTP.

## Reglas

1. **Grilla de 9x9.** Cada fila es un reino, de Asgard (arriba) a Helheim (abajo).
2. **Grupos.** 5 o más símbolos iguales conectados en horizontal o vertical pagan y desaparecen. Lo que queda cae y entran símbolos nuevos desde arriba.
3. **Ratatoskr.** Si la ardilla está en la grilla y no hay grupos, corre por su columna hacia la punta más lejana (si está justo en el medio, se sortea). Cobra cada símbolo que pisa, junta los chismes del camino y entrega 1 + chismes al jefe de esa punta: el águila arriba, el dragón abajo. Nunca hay más de una ardilla a la vez.
4. **Jefes.** Con 3 chismes el jefe ataca. El águila se lleva la columna que más vale; el dragón, la fila de abajo. Cada símbolo destruido paga. En el juego base los medidores se vacían al terminar cada giro.
5. **Bono de los 9 Reinos.** 3 o más runas del árbol en el giro inicial abren el bono. La ardilla viaja a un reino de una fila donde cayó una runa: 3 runas = 1 reino, 4 = 2 reinos combinados, 5 o más = 3 reinos combinados. Cada fila tiene la misma probabilidad, así que los 9 reinos salen igual de seguido.
6. **En el bono:** 10 tiradas, la ardilla está siempre, los medidores se guardan entre tiradas, cada ataque suma +1 al multiplicador (que se aplica a todo premio) y si atacan los dos jefes juntos pelean y el multiplicador se duplica (tope x100). 3 runas en una tirada dan 5 tiradas más.

## Los 9 reinos

| Fila | Reino | Regla en el bono | Factor de pago |
| --- | --- | --- | --- |
| 1 | Asgard | El multiplicador arranca en x3 | 1,750 |
| 2 | Vanaheim | Los grupos de 4 ya pagan | 2,255 |
| 3 | Alfheim | Cada chisme cuenta doble | 0,846 |
| 4 | Midgard | 15 tiradas en vez de 10 | 1,339 |
| 5 | Jötunheim | Ataques gigantes: 2 columnas o 2 filas | 1,823 |
| 6 | Svartálfheim | Los símbolos altos pagan doble | 1,584 |
| 7 | Niflheim | Los medidores arrancan en 2 | 1,858 |
| 8 | Muspelheim | Cada carrera suma +1 al multiplicador | 0,907 |
| 9 | Helheim | Sin hojas ni bellotas: grupos más grandes | 1,366 |

Cada regla cambia mucho cuánto paga un reino (sin ajuste, Alfheim paga 232x de promedio y Vanaheim 87x). El **factor de pago** iguala a todos en el mismo promedio, así ningún reino es "el malo" y la diferencia entre reinos es de ritmo y de forma de ganar, no de valor esperado. Los factores salen de `node sim/reinos.js 20000`. Cuando se combinan reinos, los factores se multiplican; esos bonos son más raros y pagan más.

## Símbolos y probabilidades

Probabilidad de que cada casilla del giro inicial tenga cada símbolo (las caídas usan lo mismo, sin runas). En el bono la ardilla pesa 2,2 en vez de 0,45 y el chisme 2,4 en vez de 1,6.

| Símbolo | Peso | Probabilidad |
| --- | --- | --- |
| Hoja, Bellota | 14 c/u | 14,2% |
| Piña, Hongo | 13 c/u | 13,2% |
| Pluma | 12 | 12,2% |
| Ámbar | 11 | 11,2% |
| Cristal | 10 | 10,2% |
| Huevo de oro | 9 | 9,1% |
| Ratatoskr | 0,45 | 0,46% |
| Chisme | 1,6 | 1,63% |
| Runa del árbol | 0,33 | 0,34% (solo giro inicial) |

## Tabla de pagos (× apuesta, ya con la escala final)

| Símbolo | Grupo de 5 | Grupo de 10 | Grupo de 17+ | Pisado por la ardilla | Destruido por un jefe |
| --- | --- | --- | --- | --- | --- |
| Huevo de oro | 1,46 | 7,31 | 73,1 | 0,44 | 0,66 |
| Cristal | 0,88 | 4,39 | 43,9 | 0,26 | 0,39 |
| Ámbar | 0,58 | 2,92 | 29,2 | 0,18 | 0,26 |
| Pluma | 0,37 | 1,83 | 18,3 | 0,12 | 0,18 |
| Hongo | 0,20 | 1,02 | 10,2 | 0,07 | 0,10 |
| Piña | 0,15 | 0,73 | 7,3 | 0,06 | 0,07 |
| Bellota | 0,12 | 0,58 | 5,8 | 0,04 | 0,06 |
| Hoja | 0,09 | 0,44 | 4,4 | 0,03 | 0,04 |

Escala de grupos según tamaño: 5 = x1, 6 = x1,5, 7 = x2, 8 = x3, 9 = x4, 10 = x5, 11 = x7, 12 = x10, 13 = x14, 14 = x18, 15 = x25, 16 = x35, 17 o más = x50. En Vanaheim el mínimo es 4, así que la escala arranca en 4.

## Perillas para hacer versiones

| Perilla (en `CFG`) | Qué cambia |
| --- | --- |
| `escalaTotal` (hoy 0,914) | El RTP, casi en proporción directa. Para 94%: 0,914 × 94 / 96,27 ≈ 0,892. |
| `pesosRuna` | Frecuencia del bono. Más alto = bonos más seguidos y más chicos (bajar `factorMundo` para compensar). |
| `pesosBono[8]` (ardilla en el bono) | Cuánto se mueve el multiplicador en el bono: es la perilla principal de volatilidad. |
| `pelea`, `multMax` | Cola de premios grandes: con pelea x3 suben mucho los premios de más de 1.000x. |
| `factorMundo` | Equilibrio entre reinos. Recalcular con `sim/reinos.js` si se toca cualquier regla. |
| `premioMaximo` | Tope por jugada (hoy 5.000x). |

Después de tocar cualquier perilla, correr `node sim/reinos.js 20000`, ajustar `factorMundo`, y verificar con `node sim/simular.js 10000000`.

## Azar

El juego usa `crypto.getRandomValues` del navegador. La simulación usa un generador con semilla (mulberry32) para que los resultados se puedan repetir. El resultado de cada jugada se decide entero al apretar girar; la animación solo lo muestra.

## Pendiente para una versión comercial

- El juego base paga poco por giro: casi todos los premios de 10x o más salen del bono. Se puede sumar una pelea en el juego base o un símbolo raro de ardilla dorada para dar más picos.
- Comprar el bono no está incluido. Si se agrega, tiene que poder apagarse por mercado.
- Certificación del RNG y del RTP por un laboratorio, y versiones de RTP (por ejemplo 94% y 96%).
