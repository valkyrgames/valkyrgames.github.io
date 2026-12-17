# Ratatoskr y los 9 Reinos: modelo matemático

Prototipo de Valkyr Games. **RTP 96,5% (±1,0%)** medido con 10 millones de jugadas simuladas, volatilidad alta, premio máximo 5.000 veces la apuesta. Toda la matemática está en `CFG`, dentro de [`motor.js`](motor.js); la simulación usa el mismo motor que el juego.

## Resultado de la simulación

`node sim/simular.js 10000000 2026` (semilla 2026):

| Medida | Valor |
| --- | --- |
| RTP total | 96,49% (margen 95%: ±0,95%) |
| RTP del juego base | 47,45% (incluye chisme y mochila) |
| RTP de las tiradas gratis | 49,03% |
| Jugadas con algún premio | 55,2% (1 cada 1,8) |
| Jugadas que pagan 1x o más | 1 cada 10 |
| Tiradas gratis | 1 cada 326 jugadas, pagan 160x en promedio |
| Desvío estándar por jugada | 15,3 (índice de volatilidad 1,96·σ = 30,0) |
| Premios de 100x o más | 1 cada 702 jugadas |
| Premios de 1.000x o más | 1 cada 26.700 jugadas |
| Nivel de la mochila al girar | N1 18,6% · N2 21,8% · N3 24,1% · N4 28,1% · N5 7,5% |
| Premio más grande visto | 3.526x |

El margen es amplio porque las tiradas gratis tienen mucha varianza. Para la versión comercial conviene correr 100 millones de jugadas y la certificación de un laboratorio independiente (por ejemplo GLI, BMM o eCOGRA), que verifica el RNG y recalcula el RTP.

## Reglas

1. **Grilla de 6 columnas por 5 filas.**
2. **Pagos por cantidad.** 8 o más símbolos iguales en cualquier lugar pagan. Los ganadores desaparecen, lo que queda cae y entran símbolos nuevos (cascadas). La runa del árbol cae solo en el llenado inicial.
3. **El árbol crece (juego base).** Cada 2 cascadas en un mismo giro el árbol crece: con 40% de probabilidad Ratatoskr roe una rama y se abre una columna a la izquierda o a la derecha (hasta 7 columnas, una vez por giro); si no, las raíces abren una fila abajo (hasta 8). Con cada fila o columna extra hace falta 1 igual más (6x5 = 8, 6x6 = 9, 7x6 = 10...). Así la grilla más grande no regala premios. En el giro siguiente se vuelve a 6x5.
4. **Manzanas de Iðunn.** Caen con un multiplicador (x2 a x100) y suman +1 por cada cascada que sobreviven. Al final del giro, si hubo premio, se suman todas y multiplican el premio de las cascadas.
5. **El chisme de Ratatoskr (juego base).** Con 10% de probabilidad, al llenarse la grilla, la ardilla cuenta un chisme. En 55% de los casos se ofende el águila: elige al azar un tipo de gema u objeto que esté en la grilla y convierte todos los de otro tipo (también al azar) en ese. Si no, se ofende el dragón: se come todos los de un tipo de gema presente y caen nuevos. Draupnir, runas y manzanas no se tocan. El resultado lo decide el motor; la animación solo lo muestra.
6. **La mochila de Ratatoskr (juego base).** En cada giro, después del chisme, la ardilla tira bellotas comodín en casillas al azar (nunca sobre runas ni manzanas). Lo que tira depende del nivel de la mochila:

   | Nivel | Bellotas | Multiplicador de cada bellota |
   | --- | --- | --- |
   | 1 | 1 | x1 |
   | 2 | 1 | x1 (55%) o x2 (45%) |
   | 3 | 1 | x2 (60%) o x3 (40%) |
   | 4 | 2 | x1 (50%), x2 (35%) o x3 (15%) |
   | 5 | 2 | x2 (50%), x3 (35%) o x5 (15%) |

   Las bellotas ayudan a un solo símbolo por cascada: el de mayor índice que todavía no gana solo y tiene al menos 7 (`minimoConBellota`) y llega al mínimo con las bellotas. Ese premio se multiplica por 1 + la suma de (multiplicador − 1) de las bellotas usadas (se suman, no se multiplican). Las bellotas se consumen solo si se usan. Cada cascada en la que se usan bellotas suma un pergamino; con 8, 10, 12 y 14 pergaminos se sube a los niveles 2 a 5. El nivel 5 dura 10 giros y vuelve al 1. Si entran las tiradas gratis, la mochila se vacía y le da a Ratatoskr un multiplicador inicial (nivel 2: x1, 3: x2, 4: x3, 5: x5). Hay una mochila por apuesta, así el nivel no pasa de una apuesta chica a una grande. Los pagos del juego base se escalan por `escalaBase` (0,448) para compensar las bellotas.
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
| `escalaTotal` (hoy 0,743) | El RTP, casi en proporción directa. Para 94%: 0,743 × 94 / 96,49 ≈ 0,724. |
| `escalaBase` (hoy 0,448) | Cuánto paga el juego base frente al bono. |
| `mochila`, `pergaminosNivel`, `tiradasNivel5`, `mochilaBono` | Qué tira la ardilla, qué tan rápido sube la mochila y cuánto le pasa al bono. |
| `ramaProb` | Qué tan seguido el árbol crece de costado en vez de para abajo. |
| `chismeProb`, `chismeAguila` | Qué tan seguido hay chisme y quién se ofende. Cada 1% de `chismeProb` mueve el RTP cerca de 1 punto. |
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
