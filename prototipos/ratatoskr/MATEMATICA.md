# Ratatoskr y los 9 Reinos: modelo matemático

Prototipo de Valkyr Games. **RTP 96,5% (±0,7%)** medido con 10 millones de jugadas simuladas, volatilidad media-alta, premio máximo 5.000 veces la apuesta. Toda la matemática está en `CFG`, dentro de [`motor.js`](motor.js); la simulación usa el mismo motor que el juego.

## Resultado de la simulación

`node sim/simular.js 10000000 2026` (semilla 2026):

| Medida | Valor |
| --- | --- |
| RTP total | 96,52% (margen 95%: ±0,68%) |
| RTP del juego base | 47,39% (incluye la bellota y los efectos de los mundos) |
| RTP de las tiradas gratis | 49,13% (30,5% por runas y 18,6% por Asgard) |
| Jugadas con algún premio | 55,3% (1 cada 1,8) |
| Jugadas que pagan 1x o más | 1 cada 11 |
| Tiradas gratis (runas o Asgard) | 1 cada 82 jugadas, pagan 40x en promedio |
| Llegada a un mundo nuevo | 1 cada 12 jugadas |
| Asgard (subida completa) | 1 cada 108 jugadas, sus tiradas gratis pagan 20x en promedio |
| Desvío estándar por jugada | 11,0 (índice de volatilidad 1,96·σ = 21,6) |
| Premios de 100x o más | 1 cada 740 jugadas |
| Premios de 1.000x o más | 1 cada 87.000 jugadas |
| Premio más grande visto | 2.053x |

El margen es amplio porque las tiradas gratis tienen mucha varianza. Para la versión comercial conviene correr 100 millones de jugadas y la certificación de un laboratorio independiente (por ejemplo GLI, BMM o eCOGRA), que verifica el RNG y recalcula el RTP.

## Reglas

1. **Grilla de 6 columnas por 5 filas.**
2. **Pagos por cantidad.** 8 o más símbolos iguales en cualquier lugar pagan. Los ganadores desaparecen, lo que queda cae y entran símbolos nuevos (cascadas). La runa del árbol cae solo en el llenado inicial.
3. **El árbol crece (juego base).** Cada 2 cascadas en un mismo giro el árbol crece: con 40% de probabilidad Ratatoskr roe una rama y se abre una columna a la izquierda o a la derecha (hasta 7 columnas, una vez por giro); si no, las raíces abren una fila abajo (hasta 8). Con cada fila o columna extra hace falta 1 igual más (6x5 = 8, 6x6 = 9, 7x6 = 10...). Así la grilla más grande no regala premios. En el giro siguiente se vuelve a 6x5.
4. **Manzanas de Iðunn.** Caen con un multiplicador (x2 a x100) y suman +1 por cada cascada que sobreviven. Al final del giro, si hubo premio, se suman todas y multiplican el premio de las cascadas.
5. **La bellota de Ratatoskr (juego base).** En cada giro la ardilla tira una bellota comodín en una casilla al azar (nunca sobre runas ni manzanas). La bellota ayuda a un solo símbolo por cascada: el de mayor índice que todavía no gana solo, tiene al menos 7 (`minimoConBellota`) y llega al mínimo con la bellota. Se consume solo si se usa.
6. **La subida de Ratatoskr (juego base).** Cada símbolo del juego base trae con 25% de probabilidad (`probGota`) una gota de savia. Cada gota que forma parte de un premio suma 1 de savia; con 25 (`saviaPorMundo`) la ardilla llega al mundo siguiente y el efecto pasa en ese mismo giro, entre cascadas (lo que sobra de savia pasa al mundo siguiente). El orden es de abajo hacia arriba:

   | # | Mundo | Efecto |
   | --- | --- | --- |
   | 1 | Helheim | Saca todas las gemas del color que más hay; caen nuevas |
   | 2 | Niflheim | Copia el símbolo que más hay en 6 casillas |
   | 3 | Muspelheim | Quema la fila de abajo y todas las gemas del color que más hay |
   | 4 | Svartalfheim | 3 bellotas x2 |
   | 5 | Jötunheim | Llena una columna con el símbolo que más hay |
   | 6 | Midgard | Convierte todos los de un símbolo en el que más hay |
   | 7 | Vanaheim | 2 manzanas de Iðunn |
   | 8 | Alfheim | 3 bellotas x3 |
   | 9 | Asgard | 6 tiradas gratis (`asgardTiradas`) al terminar el giro; la subida vuelve a Helheim |

   Las bellotas con multiplicador se suman (x2 + x2 + x2 = x4, es decir 1 + la suma de cada multiplicador − 1). Hay una subida por apuesta, guardada en el navegador, así el avance no pasa de una apuesta chica a una grande. En las tiradas gratis no hay gotas. Los pagos del juego base se escalan por `escalaBase` (0,702).
7. **Tiradas gratis.** 4 runas dan 14, 5 dan 17 y 6 dan 22; además pagan 3x, 5x o 100x (por la escala final, ver la tabla). Con 3 runas en una tirada gratis se suman 5 más.
8. **Guardianes (solo en las tiradas gratis):**
   - **Ratatoskr:** en cada tirada con premio se lleva las manzanas a un multiplicador total que arranca en 0 y no se pierde. El premio de la tirada se multiplica por ese total.
   - **El dragón:** con 2 cascadas en una tirada muerde las raíces y abre una fila que queda para todo el bono (hasta 8).
   - **El águila:** con 22% de probabilidad, al empezar una tirada con manzanas, chilla y las duplica.

## Probabilidad de cada símbolo por casilla

| Símbolo | Juego base | Tiradas gratis |
| --- | --- | --- |
| Rubí | 16,6% | 16,0% |
| Zafiro | 15,7% | 15,2% |
| Esmeralda | 14,8% | 14,3% |
| Amatista | 13,8% | 13,4% |
| Escudo | 11,1% | 10,7% |
| Hacha | 9,2% | 8,9% |
| Yelmo | 7,4% | 7,1% |
| Cuerno | 5,5% | 5,3% |
| Draupnir | 7,74 | 19,35 | 38,70 |
| Cuerno | 1,94 | 7,74 | 19,35 |
| Yelmo | 1,55 | 3,87 | 11,61 |
| Hacha | 1,16 | 1,55 | 9,29 |
| Escudo | 0,77 | 1,16 | 7,74 |
| Amatista | 0,62 | 0,93 | 6,19 |
| Esmeralda | 0,39 | 0,77 | 3,87 |
| Zafiro | 0,31 | 0,70 | 3,10 |
| Rubí | 0,19 | 0,58 | 1,55 |
| Runas (4 / 5 / 6) | 2,32 | 3,87 | 77,40 |

Con más filas los escalones se corren: con 6 filas son 9-10, 11-12 y 13 o más; y así.

## Perillas para hacer versiones

| Perilla (en `CFG`) | Qué cambia |
| --- | --- |
| `escalaTotal` (hoy 0,484) | El RTP, casi en proporción directa. Para 94%: 0,484 × 94 / 96,52 ≈ 0,471. |
| `escalaBase` (hoy 0,702) | Cuánto paga el juego base frente al bono. |
| `probGota`, `saviaPorMundo` | Qué tan seguido se llega a cada mundo (hoy 1 cada 12 jugadas) y a Asgard (1 cada 108). |
| `asgardTiradas`, `asgardMult` | Cuánto paga Asgard (hoy 6 tiradas, multiplicador inicial 0). |
| `ramaProb` | Qué tan seguido el árbol crece de costado en vez de para abajo. |
| `pesos[9]` (runa) | Frecuencia de las tiradas gratis. |
| `tiradasRunas` | Largo del bono: es la perilla principal de cuánto paga (más tiradas = el multiplicador de Ratatoskr crece más). |
| `pesos[10]` y `manzanas` | Cuánto pesan las manzanas en el juego base. |
| `cascadasPorFila`, `dragonCascadas` | Qué tan seguido crece el árbol. |
| `aguilaProb` | Qué tan seguido chilla el águila. |
| `premioMaximo` | Tope por jugada (hoy 5.000x). |

Después de tocar cualquier perilla, verificar con `node sim/simular.js 10000000`.

## Azar

El juego usa `crypto.getRandomValues` del navegador. La simulación usa un generador con semilla (mulberry32) para que los resultados se puedan repetir. El resultado de cada jugada se decide entero al apretar girar; la animación solo lo muestra.

## Pendiente para una versión comercial

- Los 9 reinos del fondo todavía no tienen mecánica propia: se pueden sumar como variantes de las tiradas gratis.
- Comprar el bono no está incluido. Si se agrega, tiene que poder apagarse por mercado.
- Certificación del RNG y del RTP por un laboratorio, y versiones de RTP (por ejemplo 94% y 96%).
