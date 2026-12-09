# Informe final del proyecto: Sintetizador de Fourier

| Campo | Detalle |
| :--- | :--- |
| Institución | Universidad Nacional de Colombia |
| Asignatura | Teoría de la Información y Sistemas de Comunicación |
| Proyecto | Sintetizador de Fourier multipágina con modulación, simulación de canal, clonación de timbre y secuenciador MIDI |
| Integrantes | Stephan A. R. García M. y Gabriel Jerónimo Puentes Umbarila |
| Fecha | 8 de diciembre de 2026 |
| Repositorio | [github.com/gpuentesu/SintetizadorFourier](https://github.com/gpuentesu/SintetizadorFourier) |

## Introducción y contexto

En el estudio de las telecomunicaciones y el procesamiento digital de señales hay dos resultados que aparecen todo el tiempo. Por un lado está el análisis de Fourier, que permite construir o descomponer cualquier señal periódica como una suma de senoides múltiplos de una frecuencia fundamental (Oppenheim et al., 1997). Por otro lado está el trabajo de Shannon, que define cómo cuantificar la información de una fuente y fija la velocidad máxima a la que se puede transmitir por un canal con ruido y ancho de banda limitado (Shannon, 1948).

En la práctica estos dos enfoques se combinan a diario en compresores de audio como MP3, en sistemas OFDM como Wi-Fi, 4G y 5G que usan la FFT para asignar subportadoras, y en el diseño de cualquier enlace digital acotado por la capacidad de canal (Proakis y Salehi, 2008).

Con este proyecto quisimos llevar esas ideas a una herramienta que se pudiera escuchar y manipular directamente. Armamos un sintetizador web que genera cada timbre sumando 16 armónicos, le aplica modulaciones y efectos de un canal ruidoso, y muestra al mismo tiempo la forma de onda, el espectro y las métricas de información de cada nota. Todo corre directo en el navegador sin necesidad de instalar software adicional ni librerías externas.

## Planteamiento del problema

Cuando se ven series de Fourier, entropía o capacidad de canal en clase, normalmente uno trabaja las ecuaciones en el tablero o en ejercicios estáticos. Al pensar en cómo aterrizar estos temas, nos encontramos con tres limitaciones claras.

Primero, los sintetizadores o DAWs comerciales suenan bien, pero no muestran ni la entropía espectral, ni la capacidad del canal, ni lo que ocurre al bajar los bits de cuantización; mientras tanto, los scripts en Python o MATLAB sí calculan todo eso, pero no permiten tocar un teclado y oír el cambio al instante. Segundo, en un osciloscopio normal, apenas se toca un acorde solo se ve la suma total y se pierde de vista la onda propia de cada nota. Tercero, muchas aplicaciones web de audio dependen de decenas de paquetes externos, lo que vuelve difícil sustentar y explicar el código línea por línea.

A partir de eso planteamos la pregunta del proyecto: **¿cómo diseñar un laboratorio web sin librerías pesadas que sintetice instrumentos con series de Fourier, deje ver la onda de cada nota por separado y calcule en vivo las métricas de teoría de la información?**

## Objetivos

**Objetivo general.** Desarrollar un sintetizador web basado en series de Fourier con control de armónicos, modulación, simulación de canal, clonación de timbre y reproducción de partituras MIDI, mostrando la onda y las métricas de cada nota en tiempo real.

**Objetivos específicos.** Para poder evaluar el resultado al final del proyecto, fijamos cuatro metas concretas:

| Objetivo específico | Meta medible |
| :--- | :--- |
| Implementar un motor de síntesis aditiva con amplitud y fase por armónico | Al menos 40 timbres construidos con 16 armónicos |
| Calcular y graficar en vivo las métricas de la asignatura | Entropía espectral, capacidad de Shannon-Hartley, SQNR y ancho de banda de Carson |
| Clonar el timbre de una voz o instrumento desde el micrófono | Error de la frecuencia fundamental menor al 1 % |
| Contrastar el simulador frente a las fórmulas teóricas | Diferencia menor a 3 dB entre la cuantización simulada y la teoría |

## Marco teórico

### Series de Fourier y síntesis aditiva

Cualquier señal periódica de frecuencia fundamental $f_0$ se puede aproximar sumando $N$ armónicos con amplitud $A_k$ y fase $\varphi_k$. En nuestro sintetizador trabajamos con $N = 16$:

$$x(t) = \sum_{k=1}^{16} A_k \sin(2\pi k f_0 t + \varphi_k)$$

Como la Web Audio API no recibe amplitud y fase directamente sino coeficientes de coseno y seno (W3C Audio Working Group), aplicamos la identidad de suma de ángulos:

$$A_k \sin(\omega_k t + \varphi_k) = \underbrace{A_k \sin\varphi_k}_{a_k}\cos\omega_k t + \underbrace{A_k \cos\varphi_k}_{b_k}\sin\omega_k t$$

Con eso construimos los arreglos `real` ($a_k$) e `imag` ($b_k$) que se pasan a `PeriodicWave` para generar la onda exacta en cada voz.

![Sumas parciales de la serie de Fourier hacia un diente de sierra](informe/fig_suma_armonicos.png)

*Figura 1. Sumas parciales de un diente de sierra con 1, 2 y 4 armónicos (verde) frente a la aproximación con 16 armónicos (naranja).*

### Afinación de notas MIDI

El teclado sigue el temperamento igual tomando La 4 en 440 Hz (código MIDI 69). Para cualquier nota MIDI $m$:

$$f_0(m) = 440 \cdot 2^{(m-69)/12}\ \text{Hz}$$

Por ejemplo, el Do central ($m = 60$) corresponde a 261,63 Hz y tiene un período de 3,82 ms.

### Entropía espectral

Para cuantificar qué tan concentrada o repartida está la energía de un timbre, normalizamos la potencia de cada armónico ($A_k^2$) como si fuera una distribución de probabilidad y aplicamos la entropía de Shannon:

$$H = -\sum_{k=1}^{16} p_k \log_2 p_k, \qquad p_k = \frac{A_k^2}{\sum_j A_j^2}$$

Una senoide pura tiene toda su energía en $k = 1$, por lo que $H = 0$ bits. En el extremo opuesto, si los 16 armónicos tuvieran la misma potencia, se llegaría al máximo de $\log_2 16 = 4$ bits.

### Modulación y ancho de banda de Carson

Sobre la portadora de Fourier se pueden activar modulaciones en amplitud (AM), frecuencia (FM) y fase (PM). En AM normalizamos la envolvente para evitar sobrepasar la amplitud unitaria, y en FM estimamos el ancho de banda ocupado con la regla de Carson (Haykin, 2001):

$$BW_{FM} = 2(\Delta f + f_m) = 2 f_m (\beta + 1)$$

### Canal con ruido, cuantización y muestreo

En la etapa de canal modelamos tres efectos clásicos del curso: la capacidad de un canal con ruido blanco gaussiano aditivo según Shannon-Hartley (Shannon, 1948), la relación señal a ruido de cuantización uniforme (SQNR) para $n$ bits en una senoide a plena escala, y el criterio de Nyquist determinado por el armónico más alto activo de la nota:

$$C = B\log_2(1 + \mathrm{SNR}) \qquad \mathrm{SQNR} \approx 6{,}02\,n + 1{,}76\ \text{dB} \qquad f_s \ge 2\,k_{\max} f_0$$

### Detección de fundamental y extracción de armónicos

Para copiar una voz o un instrumento real por micrófono usamos el algoritmo YIN, que estima el período buscando el retardo $\tau^*$ que minimiza una función de diferencia media acumulativa normalizada (de Cheveigné y Kawahara, 2002). Con $\hat f_0$ estimada, calculamos la amplitud y fase de los 16 armónicos proyectando la señal con una DFT y ventana de Hann:

$$\hat f_0 = \frac{f_s}{\tau^*} \qquad \hat A_k = \frac{2}{\sum w}\left|\sum_n w[n]\,x[n]\,e^{-j2\pi k \hat f_0 n / f_s}\right|$$

## Metodología y desarrollo

### Herramientas utilizadas

Todo el proyecto está escrito en HTML5, CSS3 y JavaScript con módulos ES sobre la Web Audio API nativa del navegador, sin frameworks ni dependencias externas. El seguimiento de cambios se llevó en Git y GitHub. Para ejecutarlo basta levantar un servidor HTTP local (por ejemplo el módulo `http.server` de Python).

### Arquitectura de la aplicación

Escogimos un diseño multipágina para separar bien cada parte del laboratorio y no recargar una sola vista. Todas las páginas leen y guardan la misma configuración a través de `localStorage`.

| Página | Función principal |
| :--- | :--- |
| `sintetizador.html` | Teclado polifónico, 47 instrumentos, banco de 16 armónicos, osciloscopio, FFT, ondas por nota y clonador por micrófono |
| `pages/modulacion.html` | Envolvente ADSR, filtro, LFO, AM, FM y PM, simulador de canal y curva de capacidad |
| `pages/partituras.html` | Lector de archivos MIDI, texto y ABC, piano roll, 12 piezas incluidas y exportación a WAV |
| `pages/teoria.html` | Resumen de ecuaciones y su correspondencia directa con los archivos de código |

La lógica quedó dividida en 11 módulos JavaScript (alrededor de 6.200 líneas en total): `fourier-math.js` concentra las fórmulas puras, `state.js` maneja el estado y los 47 instrumentos, `audio-engine.js` arma el grafo de audio y el modelado acústico por voz (dinámica de brillo para piano y cuerdas pulsadas, transitorios de ataque, apertura de filtro en metales y resonadores de formantes en voces), `visualizers.js` dibuja las gráficas en canvas, `timbre-cloner.js` ejecuta YIN y la DFT, y `score-parser.js` junto con `builtin-scores.js` decodifican archivos MIDI compatibles con la especificación SMF (MIDI Manufacturers Association), texto y notación ABC.

En el motor de audio, cada nota activa crea su oscilador con `PeriodicWave`, sus moduladores y su envolvente ADSR. Todas las voces se suman en un bus maestro que pasa por el filtro biquad, el cuantizador PCM (`WaveShaperNode`), el submuestreador por retención de orden cero, la mezcla de ruido AWGN, el trémolo de LFO, un compresor suave (`DynamicsCompressorNode`) para evitar saturación en acordes densos, la ganancia maestra y el `AnalyserNode` de 2048 muestras que alimenta el osciloscopio y la FFT.

### Fases de trabajo

Según el historial de commits del repositorio, el proyecto avanzó en cinco etapas:

| Fecha | Avance realizado |
| :--- | :--- |
| 26 de noviembre | Inicialización del repositorio |
| 29 de noviembre | Estado compartido, matemática base y motor de audio con modulación, canal y lectura MIDI |
| 30 de noviembre | Catálogo de 47 instrumentos, clonador de timbre, osciloscopio de un período y 12 piezas largas |
| 6 de diciembre | Grabación por micrófono repetible en el teclado, preinforme y póster |
| 8 de diciembre | Script de validación automática, ajustes acústicos, informe final e integración en `main` |

### Cómo validamos los cálculos

Para no depender de cuentas aparte, escribimos `scripts/validacion.mjs`, que importa directamente los mismos módulos JavaScript que usa el navegador. El script recorre los 47 instrumentos para sacar sus entropías, mide la SQNR real del cuantizador de 1 a 16 bits con una senoide a plena escala, y evalúa el clonador con una señal de 220 Hz de 4 armónicos contaminada con ruido gaussiano en 13 niveles de SNR (20 repeticiones por nivel, contando acierto cuando el error de $f_0$ es menor al 1 %). Todos los datos quedan guardados en `docs/informe/datos_validacion.json`.

## Resultados y demostración

### Prototipo funcionando

Las cuatro vistas cargan sin errores de consola en Chromium. En la consola principal, al sostener una sola tecla, el osciloscopio ajusta automáticamente la ventana para mostrar exactamente un período de la onda junto con su espectro y los 16 armónicos editables.

![Consola del sintetizador con un clarinete en La 3](informe/fig_consola_sintetizador.jpg)

*Figura 2. Consola del sintetizador tocando un clarinete en La 3 (220 Hz); el osciloscopio muestra exactamente un período de 4,55 ms.*

![Página de modulación y canal](informe/fig_modulacion_canal.jpg)

*Figura 3. Vista de modulación y canal con la forma de onda resultante y la curva de capacidad de Shannon-Hartley en tiempo real.*

![Página de partituras con piano roll](informe/fig_partituras.jpg)

*Figura 4. Reproducción en la página de partituras mostrando el piano roll y las ondas individuales por nota.*

### Métricas verificadas

| Métrica | Condición de prueba | Resultado |
| :--- | :--- | :--- |
| Frecuencia del Do central | MIDI 60 | 261,63 Hz |
| Ancho de banda de Carson | La 4, relación 2, $\beta = 1,8$ | 4928 Hz |
| Capacidad de Shannon-Hartley | B = 8,5 kHz, SNR = 22 dB | 62,2 kbit/s |
| Capacidad de Shannon-Hartley | B = 8,5 kHz, SNR = 60 dB | 169,4 kbit/s |
| SQNR teórica | 6 bits | 37,88 dB |

### Entropía espectral del catálogo

Entre los 47 instrumentos la entropía va desde 0 bits en la senoidal pura hasta 3,53 bits en el sitar. Los sonidos que concentran casi toda su potencia en la fundamental y el segundo armónico, como la flauta, quedan por debajo de 1 bit; en cambio, los timbres con varios formantes o muchos armónicos parejos, como la trompeta y la Voz A, se acercan a los 3 bits.

![Entropía espectral de diez instrumentos representativos](informe/fig_entropia.png)

*Figura 5. Entropía espectral calculada para diez instrumentos representativos del catálogo.*

### Cuantización simulada frente a la teoría

Al probar el cuantizador implementado con `WaveShaperNode`, la pendiente sigue muy bien la regla teórica de unos 6 dB por bit. La mayor diferencia apareció en 11 bits y fue de 2,1 dB.

| Bits | SQNR teórica (dB) | SQNR simulada (dB) |
| :---: | :---: | :---: |
| 2 | 13,80 | 14,58 |
| 4 | 25,84 | 26,22 |
| 6 | 37,88 | 38,30 |
| 8 | 49,92 | 50,41 |
| 11 | 67,98 | 70,09 |
| 16 | 98,08 | 98,46 |

![SQNR teórica y simulada](informe/fig_sqnr.png)

*Figura 6. Comparación entre la SQNR teórica y la medida directamente en el cuantizador del código, de 1 a 16 bits.*

### Comportamiento del clonador con ruido

En las pruebas de robustez, el clonador acertó la frecuencia fundamental en el 100 % de los ensayos desde 12 dB de SNR hacia arriba. Al bajar a 10 dB se mantuvo en 95 %, en 5 dB cayó al 35 % y en 0 dB solo acertó el 15 %.

| SNR (dB) | 40 | 20 | 12 | 10 | 8 | 6 | 5 | 0 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Aciertos de $f_0$ | 100 % | 100 % | 100 % | 95 % | 75 % | 65 % | 35 % | 15 % |

![Aciertos del clonador según la SNR](informe/fig_clonador.png)

*Figura 7. Porcentaje de aciertos del clonador (error en $f_0$ menor al 1 %) al variar la SNR del canal.*

### Biblioteca de piezas incluidas

Para probar la polifonía en secuencias largas armamos 12 piezas completas de más de un minuto, cada una con un instrumento recomendado que se aplica automáticamente al cargarla:

| Pieza | Duración | Notas | Instrumento recomendado |
| :--- | :---: | :---: | :--- |
| Beethoven, Para Elisa | 88,5 s | 420 | Piano de cola |
| Satie, Gymnopédie n.º 1 | 85,4 s | 199 | Piano eléctrico |
| Pachelbel, Canon en Re mayor | 78,2 s | 272 | Violín |
| Bach, Preludio n.º 1 en Do mayor | 75,6 s | 517 | Guitarra clásica |
| Dvořák, Sinfonía del Nuevo Mundo | 74,8 s | 100 | Corno francés |
| Mozart, Marcha turca | 70,2 s | 489 | Clavicémbalo |
| Coral polifónico en La menor | 70,0 s | 174 | Coro mixto |
| Beethoven, Oda a la alegría | 69,2 s | 205 | Órgano de tubos |
| Vivaldi, La primavera | 66,6 s | 329 | Flauta traversa |
| Mozart, Sinfonía n.º 40 | 63,1 s | 234 | Violín |
| Bach, Tocata y fuga en Re menor | 63,0 s | 200 | Órgano de tubos |
| Beethoven, Sinfonía n.º 5 | 62,8 s | 215 | Trompeta |

### Recorrido de la demostración en vivo

Durante la sustentación empezamos en el sintetizador pasando de senoidal a guitarra, piano de cola y Voz A para ver cómo cambian la onda de un período y la entropía. Luego pasamos a modulación y canal para probar FM, cuantización de 3 bits y ruido de 10 dB. Después grabamos una vocal corta por micrófono para tocarla en el teclado, y cerramos reproduciendo una de las piezas en la vista de partituras.

## Análisis y discusión

### Qué muestran los resultados

Lo que más se nota al usar la herramienta es el compromiso directo entre la riqueza de un timbre y el ancho de banda necesario para transmitirlo. Un sonido con mayor entropía reparte energía en armónicos más altos, sube la frecuencia máxima a $k_{\max} f_0$ y exige una frecuencia de muestreo mayor para no caer en aliasing. En notas muy agudas ese límite llega rápido: en Do 7 (2093 Hz), el armónico 16 estaría en 33,5 kHz, ya por encima del límite de Nyquist de 22,05 kHz para un muestreo de 44,1 kHz.

En la cuantización PCM la desviación máxima de 2,1 dB a 11 bits tiene una razón bien puntual: la tabla de búsqueda del `WaveShaperNode` usa 4096 puntos (equivalentes a 12 bits), así que al acercarse a esa resolución la interpolación lineal entre puntos de la tabla suaviza los escalones del cuantizador.

Con el clonador de timbre pasa algo parecido a lo que predice Shannon: con buena SNR el período se recupera prácticamente exacto (en el preinforme reportamos 220,00 Hz sin ruido), pero al subir el ruido aparecen mínimos falsos en la función de diferencia de YIN y el estimador salta a períodos erróneos. Por eso el umbral práctico real del módulo está en 12 dB de SNR.

### Problemas encontrados durante el desarrollo

| Dificultad | Cómo se resolvió |
| :--- | :--- |
| La onda en el osciloscopio vibraba y no dejaba ver un período fijo | Disparo en el cruce ascendente por cero de mayor pendiente con interpolación submuestra ajustado a $T = f_s / f_0$ |
| Los instrumentos de cuerda y piano sonaban planos con una sola tabla estática | Se agregó envolvente dinámica de filtro por voz, transitorios cortos de ataque y formantes resonantes para voces |
| Compartir configuración entre páginas sin frameworks | Serialización en `localStorage` con mezcla segura sobre el estado por defecto |
| Leer archivos `.mid` binarios sin librerías | Parser propio usando `DataView` para pistas, longitudes variables y cambios de tempo |
| Bloqueo del micrófono al abrir archivos locales | Ejecución desde `localhost`, que el navegador habilita como contexto seguro |

### Limitaciones actuales

El submuestreo del canal y la captura PCM del micrófono todavía utilizan `ScriptProcessorNode`, que funciona en navegadores actuales pero figura como obsoleto frente a `AudioWorklet`. Además, la verificación completa se hizo sobre Chromium; queda pendiente repetir pruebas extensas en Firefox y Edge y probar archivos MIDI externos con muchas pistas simultáneas.

## Conclusiones y recomendaciones

El prototipo responde a la pregunta inicial integrando síntesis de Fourier, simulación de canal, clonación por micrófono y reproducción MIDI en una aplicación web ligera y fácil de inspeccionar. Frente a las metas planteadas al principio, el balance es el siguiente:

| Objetivo | Meta | Resultado obtenido | Estado |
| :--- | :--- | :--- | :---: |
| Motor de síntesis aditiva | Al menos 40 timbres con 16 armónicos | 47 timbres en 7 familias con modelado acústico | Cumplido |
| Métricas en vivo | Entropía, capacidad, SQNR y Carson | Las cuatro se calculan y grafican en tiempo real | Cumplido |
| Clonador de timbre | Error de $f_0$ menor al 1 % | 100 % de aciertos desde 12 dB de SNR | Cumplido ($\text{SNR} \ge 12\text{ dB}$) |
| Validación frente a la teoría | Diferencia menor a 3 dB | Diferencia máxima de 2,11 dB | Cumplido |

Como trabajo futuro sería útil migrar `ScriptProcessorNode` hacia `AudioWorklet`, agregar soporte para teclados MIDI físicos mediante la Web MIDI API y añadir compresión de las partituras con códigos de Huffman para comparar la tasa real obtenida frente a la entropía de la fuente.

## Cierre

Agradecemos el acompañamiento recibido durante el curso. Todo el código fuente, las gráficas de validación, la presentación, el póster y este informe se encuentran disponibles en el repositorio del proyecto.

Autores: Stephan A. R. García M. y Gabriel Jerónimo Puentes Umbarila.  
Repositorio: [github.com/gpuentesu/SintetizadorFourier](https://github.com/gpuentesu/SintetizadorFourier)

## Bibliografía

de Cheveigné, A. y Kawahara, H. (2002). YIN, a fundamental frequency estimator for speech and music. *Journal of the Acoustical Society of America, 111*(4), 1917–1930.

Haykin, S. (2001). *Communication Systems* (4.ª ed.). John Wiley & Sons.

MIDI Manufacturers Association. *Standard MIDI-File Format Spec. 1.1*.

Oppenheim, A. V., Willsky, A. S. y Nawab, S. H. (1997). *Señales y sistemas* (2.ª ed.). Prentice Hall.

Proakis, J. G. y Salehi, M. (2008). *Digital Communications* (5.ª ed.). McGraw-Hill.

Shannon, C. E. (1948). A mathematical theory of communication. *Bell System Technical Journal, 27*(3), 379–423.

W3C Audio Working Group. *Web Audio API*. https://www.w3.org/TR/webaudio/

## Anexo: ejecución y reproducción de resultados

Como la aplicación usa módulos ES, debe abrirse mediante un servidor local y no con doble clic directo sobre el HTML. Desde la raíz del proyecto:

```bash
py -m http.server 8000          # Windows
python3 -m http.server 8000     # macOS o Linux
```

Luego se abre `http://localhost:8000` en Chrome o Edge. Para regenerar todas las cifras de validación con Node.js 18 o superior:

```bash
node scripts/validacion.mjs
```
