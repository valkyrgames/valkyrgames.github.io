# Ratatoskr y los 9 Reinos: modelo matemático

Prototipo de Valkyr Games. **RTP 96,6% (±1,1%)** medido con 10 millones de jugadas simuladas, volatilidad alta, premio máximo 5.000 veces la apuesta. Toda la matemática está en `CFG`, dentro de [`motor.js`](motor.js); la simulación usa el mismo motor que el juego.

## Resultado de la simulación

`node sim/simular.js 10000000 2026` (semilla 2026):

| Medida | Valor |
| --- | --- |
| RTP total | 96,55% (margen 95%: ±1,07%) |
| RTP del juego base | 42,57% |
| RTP de las tiradas gratis | 53,98% |
| Jugadas con algún premio | 31,7% (1 cada 3,2) |
| Jugadas que pagan 1x o más | 1 cada 10 |
| Tiradas gratis | 1 cada 327 jugadas, pagan 176x en promedio |
| Desvío estándar por jugada | 17,2 (índice de volatilidad 1,96·σ = 33,7) |
| Premios de 100x o más | 1 cada 656 jugadas |
| Premios de 1.000x o más | 1 cada 18.000 jugadas |
| Premio más grande visto | 4.004x |

El margen es amplio porque las tiradas gratis tienen mucha varianza. Para la versión comercial conviene correr 100 millones de jugadas y la certificación de un laboratorio independiente (por ejemplo GLI, BMM o eCOGRA), que verifica el RNG y recalcula el RTP.

## Reglas

1. **Grilla de 6 columnas por 5 filas.**
2. **Pagos por cantidad.** 8 o más símbolos iguales en cualquier lugar pagan. Los ganadores desaparecen, lo que queda cae y entran símbolos nuevos (cascadas). La runa del árbol cae solo en el llenado inicial.
3. **El árbol crece (juego base).** Cada 2 cascadas en un mismo giro se suma una fila abajo, hasta 8. Con cada fila extra hace falta 1 igual más: 5 filas = 8, 6 = 9, 7 = 10, 8 = 11. Así la grilla más grande no regala premios. En el giro siguiente se vuelve a 5 filas.
4. **Manzanas de Iðunn.** Caen con un multiplicador (x2 a x100) y suman +1 por cada cascada que sobreviven. Al final del giro, si hubo premio, se suman todas y multiplican el premio de las cascadas.
5. **Tiradas gratis.** 4 runas dan 14, 5 dan 17 y 6 dan 22; además pagan 3x, 5x o 100x (por la escala final, ver la tabla). Con 3 runas en una tirada gratis se suman 5 más.
6. **Guardianes (solo en las tiradas gratis):**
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
| Draupnir | 3,7% | 3,6% |
| Runa del árbol | 2,0% (solo llenado inicial) | 1,1% |
| Manzana de Iðunn | 0,23% | 4,5% |

Valor de las manzanas: en el juego base, x2 (40%), x3 (25%), x4 (12%), x5 (9%), x8 (6%), x10 (4%), x15, x20, x25, x50 y x100 (cada vez más raras), con promedio x4,2. En las tiradas gratis el promedio sube a x5,6.

## Tabla de pagos con 5 filas (× apuesta, ya con la escala final 0,848)

| Símbolo | 8-9 | 10-11 | 12 o más |
| --- | --- | --- | --- |
| Draupnir | 8,48 | 21,20 | 42,40 |
| Cuerno | 2,12 | 8,48 | 21,20 |
| Yelmo | 1,70 | 4,24 | 12,72 |
| Hacha | 1,27 | 1,70 | 10,18 |
| Escudo | 0,85 | 1,27 | 8,48 |
| Amatista | 0,68 | 1,02 | 6,78 |
| Esmeralda | 0,42 | 0,85 | 4,24 |
| Zafiro | 0,34 | 0,76 | 3,39 |
| Rubí | 0,21 | 0,64 | 1,70 |
| Runas (4 / 5 / 6) | 2,54 | 4,24 | 84,80 |

Con más filas los escalones se corren: con 6 filas son 9-10, 11-12 y 13 o más; y así.

## Perillas para hacer versiones

| Perilla (en `CFG`) | Qué cambia |
| --- | --- |
| `escalaTotal` (hoy 0,848) | El RTP, casi en proporción directa. Para 94%: 0,848 × 94 / 96,55 ≈ 0,826. |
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
