# Informe final del proyecto · Sintetizador de Fourier

| Campo | Detalle |
| :--- | :--- |
| Proyecto | Sintetizador de Fourier multipágina con modulación, simulación de canal, clonación de timbre y secuenciador MIDI |
| Asignatura | Teoría de la Información y Sistemas de Comunicación |
| Integrantes | Stephan A. R. García M. y Gabriel Jerónimo Puentes Umbarila |
| Fecha | 8 de diciembre de 2026 |
| Repositorio | [github.com/gpuentesu/SintetizadorFourier](https://github.com/gpuentesu/SintetizadorFourier) |

## Introducción y contexto

Dos ideas sostienen buena parte de las telecomunicaciones y del procesamiento de señales. La primera es de Fourier: toda señal periódica puede escribirse como una suma de senoides cuyas frecuencias son múltiplos enteros de una fundamental (Oppenheim et al., 1997). La segunda es de Shannon: la información que transporta una señal puede medirse, y un canal con ancho de banda finito y ruido tiene una capacidad máxima que ningún sistema puede superar (Shannon, 1948).

Estas ideas no se quedan en el aula. Los códecs de audio como MP3 analizan y comprimen el sonido por bandas de frecuencia, Wi-Fi, 4G y 5G transmiten datos sobre subportadoras OFDM generadas con la FFT, y todo enlace digital se dimensiona tomando como techo la capacidad de Shannon (Proakis y Salehi, 2008).

Este proyecto reúne ambas ideas en un instrumento musical. Construimos un sintetizador que genera cada sonido como una suma de 16 armónicos, lo hace pasar por modulaciones y por un canal ruidoso simulado, y muestra en tiempo real la forma de onda, el espectro y las métricas de información de cada nota. Todo funciona en el navegador, sin instalar programas ni librerías.

## Planteamiento del problema

En la asignatura, las series de Fourier, la entropía y la capacidad de canal se estudian sobre todo en el tablero. Identificamos tres fallas que impiden conectar esa teoría con una señal real.

**Brecha pedagógica.** Los programas de música comerciales generan sonido pero no muestran entropía, capacidad ni efectos de cuantización. Los scripts de MATLAB o Python calculan esas métricas pero no se pueden tocar ni escuchar en vivo.

**Un solo osciloscopio.** Un osciloscopio convencional muestra la suma de todas las notas de un acorde y oculta la onda individual de cada una.

**Exceso de dependencias.** Muchas aplicaciones web de audio dependen de decenas de librerías, lo que dificulta explicar su funcionamiento línea por línea en una sustentación académica.

De ahí surge la pregunta que guía el proyecto: **¿cómo diseñar un laboratorio web, sin librerías pesadas, que sintetice audio con series de Fourier, muestre la onda de cada nota y calcule en vivo las métricas de la teoría de la información?**

## Objetivos

**Objetivo general.** Construir un sintetizador web basado en series de Fourier, con control de armónicos, modulación, simulación de canal y partituras MIDI, que muestre la onda y las métricas de cada nota en tiempo real.

**Objetivos específicos.** Cada uno tiene una meta medible que se contrasta en la sección de conclusiones.

| Objetivo específico | Meta medible |
| :--- | :--- |
| Implementar un motor de síntesis aditiva con amplitud y fase por armónico | Al menos 40 timbres con 16 armónicos |
| Calcular y graficar en vivo las métricas de la asignatura | Entropía espectral, capacidad de Shannon-Hartley, SQNR y ancho de banda de Carson |
| Clonar el timbre de una voz o instrumento por micrófono | Error de la frecuencia fundamental menor al 1 % |
| Validar el simulador frente a la teoría | Diferencia menor a 3 dB entre la cuantización simulada y la fórmula teórica |

## Marco teórico

### Series de Fourier y síntesis aditiva

Una señal periódica de frecuencia fundamental $f_0$ se aproxima con $N$ armónicos de amplitud $A_k$ y fase $\varphi_k$. El sintetizador usa $N = 16$:

$$x(t) = \sum_{k=1}^{16} A_k \sin(2\pi k f_0 t + \varphi_k)$$

La Web Audio API no recibe amplitud y fase sino coeficientes de coseno y seno (W3C Audio Working Group). Por eso se aplica la identidad de suma de ángulos:

$$A_k \sin(\omega_k t + \varphi_k) = \underbrace{A_k \sin\varphi_k}_{a_k}\cos\omega_k t + \underbrace{A_k \cos\varphi_k}_{b_k}\sin\omega_k t$$

Los coeficientes $a_k$ se entregan como parte real y los $b_k$ como parte imaginaria de un `PeriodicWave`, que genera la onda exacta.

![Sumas parciales de la serie de Fourier hacia un diente de sierra](informe/fig_suma_armonicos.png)

*Figura 1. Sumas parciales de un diente de sierra con 1, 2 y 4 armónicos (verde) y con 16 armónicos (naranja).*

### Frecuencia de las notas

El teclado usa el temperamento igual, con La 4 en 440 Hz como referencia. Para el número de nota MIDI $m$:

$$f_0(m) = 440 \cdot 2^{(m-69)/12}\ \text{Hz}$$

El Do central ($m = 60$) resulta en 261,63 Hz, con período de 3,82 ms.

### Entropía espectral

Para medir cuánta información describe un timbre, la potencia normalizada de cada armónico se trata como una distribución de probabilidad y se calcula la entropía de Shannon:

$$H = -\sum_{k=1}^{16} p_k \log_2 p_k, \qquad p_k = \frac{A_k^2}{\sum_j A_j^2}$$

Una senoide pura concentra toda la energía en un armónico y tiene $H = 0$ bits. Con 16 armónicos de igual potencia se alcanza el máximo de $\log_2 16 = 4$ bits.

### Modulación y regla de Carson

La señal sintetizada puede modularse en amplitud, frecuencia y fase. La modulación AM se normaliza para que la amplitud no supere la unidad, y el ancho de banda de FM se estima con la regla de Carson (Haykin, 2001):

$$BW_{FM} = 2(\Delta f + f_m) = 2 f_m (\beta + 1)$$

### Canal ruidoso, cuantización y muestreo

El simulador de canal reproduce tres resultados clásicos. La capacidad de un canal con ruido blanco gaussiano aditivo está dada por la ley de Shannon-Hartley (Shannon, 1948). La cuantización uniforme de $n$ bits introduce un ruido cuya relación señal a ruido, para una senoide a plena escala, es la SQNR. El muestreo debe superar el doble de la frecuencia máxima para evitar aliasing, y en una nota esa frecuencia la fija su armónico más alto.

$$C = B\log_2(1 + \mathrm{SNR}) \qquad \mathrm{SQNR} \approx 6{,}02\,n + 1{,}76\ \text{dB} \qquad f_s \ge 2\,k_{\max} f_0$$

### Estimación de la fundamental y de los armónicos

El clonador de timbre estima la frecuencia fundamental con el algoritmo YIN, que busca el retardo $\tau^*$ que minimiza una función de diferencia normalizada (de Cheveigné y Kawahara, 2002). Luego proyecta la señal sobre cada armónico con una DFT con ventana de Hann:

$$\hat f_0 = \frac{f_s}{\tau^*} \qquad \hat A_k = \frac{2}{\sum w}\left|\sum_n w[n]\,x[n]\,e^{-j2\pi k \hat f_0 n / f_s}\right|$$

## Metodología y desarrollo

### Herramientas

La aplicación se escribió en HTML5, CSS3 y JavaScript con módulos ES, sobre la Web Audio API del navegador y sin librerías externas. El control de versiones se llevó en Git con el repositorio público en GitHub. Para ejecutarla basta un servidor HTTP estático, por ejemplo el que trae Python.

### Arquitectura

El sistema es una aplicación multipágina. Cada página tiene un propósito y todas comparten la configuración mediante `localStorage`.

| Página | Función |
| :--- | :--- |
| `sintetizador.html` | Teclado polifónico, 47 instrumentos, banco de 16 armónicos, osciloscopio, FFT, ondas por nota y clonador de timbre |
| `pages/modulacion.html` | Envolvente ADSR, filtro, LFO, AM, FM y PM, simulador de canal y curva de capacidad |
| `pages/partituras.html` | Lectura de MIDI, texto y ABC, piano roll, 12 piezas incluidas y exportación a WAV |
| `pages/teoria.html` | Fórmulas y su correspondencia con el código |

La lógica se reparte en módulos con una sola responsabilidad. `fourier-math.js` contiene las fórmulas como funciones puras, `state.js` el estado y el catálogo de instrumentos, `audio-engine.js` el grafo de audio, `visualizers.js` las gráficas, `timbre-cloner.js` el análisis YIN y DFT, y `score-parser.js` junto con `builtin-scores.js` el secuenciador. En total son 11 módulos y unas 6.200 líneas de JavaScript.

Cada nota activa crea un oscilador con su `PeriodicWave`, sus moduladores y su envolvente. La suma de voces recorre la cadena maestra en este orden: filtro biquad, cuantizador PCM implementado con un `WaveShaperNode`, submuestreador por retención de orden cero, inyección de ruido AWGN, LFO y ganancia, y un `AnalyserNode` de 2048 muestras que alimenta el osciloscopio y la FFT antes de la salida a los parlantes.

### Fases de desarrollo

El historial del repositorio registra el avance por fases.

| Fecha | Hito |
| :--- | :--- |
| 26 de noviembre | Creación del repositorio |
| 29 de noviembre | Estado, matemática y motor de audio con modulación, canal y partituras MIDI |
| 30 de noviembre | Catálogo de 47 instrumentos, clonador de timbre, vista de un período por nota y 12 piezas completas |
| 6 de diciembre | Grabación por micrófono reutilizable en el teclado, preinforme y póster |
| 8 de diciembre | Script de validación, informe final e integración en la rama principal |

### Método de validación

Para contrastar el simulador con la teoría escribimos `scripts/validacion.mjs`, que importa los mismos módulos que ejecuta la aplicación y no modelos aparte. El script calcula la entropía de los 47 instrumentos y mide la SQNR del cuantizador tal como está implementado en el código, con una senoide de plena escala de 1 a 16 bits. También prueba el clonador con una señal de 220 Hz de 4 armónicos a la que se suma ruido gaussiano en 13 niveles de SNR, con 20 ensayos por nivel. Un ensayo cuenta como acierto cuando el error de la fundamental es menor al 1 %. Los resultados quedan en `docs/informe/datos_validacion.json`.

## Resultados y demostración

### Prototipo funcional

Las cuatro páginas cargan sin errores de JavaScript en Chromium. La consola del sintetizador muestra exactamente un período de cada nota sostenida, su espectro y los 16 armónicos editables.

![Consola del sintetizador con un clarinete en La 3](informe/fig_consola_sintetizador.jpg)

*Figura 2. Consola del sintetizador con un clarinete en La 3 (220 Hz). El osciloscopio muestra un período de 4,55 ms.*

![Página de modulación y canal](informe/fig_modulacion_canal.jpg)

*Figura 3. Página de modulación y canal, con la forma de onda resultante y la curva de capacidad de Shannon-Hartley.*

![Página de partituras con piano roll](informe/fig_partituras.jpg)

*Figura 4. Reproducción de una pieza con piano roll y ondas individuales por nota.*

### Métricas calculadas

| Métrica | Condición | Resultado |
| :--- | :--- | :--- |
| Frecuencia del Do central | MIDI 60 | 261,63 Hz |
| Ancho de banda de Carson | La 4, relación 2, β = 1,8 | 4928 Hz |
| Capacidad de Shannon-Hartley | B = 8,5 kHz, SNR = 22 dB | 62,2 kbit/s |
| Capacidad de Shannon-Hartley | B = 8,5 kHz, SNR = 60 dB | 169,4 kbit/s |
| SQNR teórica | 6 bits | 37,88 dB |

### Entropía de los timbres

La entropía espectral de los 47 instrumentos va de 0 bits en la senoidal a 3,53 bits en el sitar. Los timbres con energía concentrada en los primeros armónicos, como la flauta, quedan por debajo de 1 bit. Los timbres con formantes o muchos armónicos activos, como la trompeta y la Voz A, rondan los 3 bits.

![Entropía espectral de diez instrumentos representativos](informe/fig_entropia.png)

*Figura 5. Entropía espectral de diez instrumentos representativos del catálogo.*

### Cuantización simulada frente a la teoría

El cuantizador del simulador sigue la ley de unos 6 dB por bit. La diferencia máxima con la fórmula teórica es de 2,1 dB y aparece en 11 bits.

| Bits | SQNR teórica (dB) | SQNR simulada (dB) |
| :---: | :---: | :---: |
| 2 | 13,80 | 14,58 |
| 4 | 25,84 | 26,22 |
| 6 | 37,88 | 38,30 |
| 8 | 49,92 | 50,41 |
| 11 | 67,98 | 70,09 |
| 16 | 98,08 | 98,46 |

![SQNR teórica y simulada](informe/fig_sqnr.png)

*Figura 6. SQNR teórica y medida con el cuantizador del código, de 1 a 16 bits.*

### Robustez del clonador frente al ruido

El clonador acierta la fundamental en el 100 % de los ensayos desde 12 dB de SNR. Con 10 dB baja al 95 %, con 5 dB al 35 % y sin margen de SNR (0 dB) al 15 %.

| SNR (dB) | 40 | 20 | 12 | 10 | 8 | 6 | 5 | 0 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Aciertos de $f_0$ | 100 % | 100 % | 100 % | 95 % | 75 % | 65 % | 35 % | 15 % |

![Aciertos del clonador según la SNR](informe/fig_clonador.png)

*Figura 7. Porcentaje de ensayos con error de la fundamental menor al 1 %, según la SNR del canal.*

### Biblioteca de piezas

La página de partituras incluye 12 piezas polifónicas de más de un minuto, cada una asociada a un instrumento recomendado.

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

### Demostración

En la sustentación la demostración recorre el sintetizador, cambiando de senoidal a diente de sierra para ver cómo cambian la onda y la entropía, y la página de modulación y canal, con FM, cuantización de 3 bits y ruido de 10 dB. Después se graba una vocal con el clonador y se toca en varias teclas, y si queda tiempo se reproduce una pieza con el piano roll.

## Análisis y discusión

### Interpretación de los resultados

Los resultados muestran un compromiso típico de los sistemas de comunicación. Un timbre con más entropía reparte su energía en más armónicos, eso eleva su frecuencia máxima a $k_{\max} f_0$ y exige una frecuencia de muestreo mayor para no producir aliasing. En notas agudas el límite se alcanza pronto. En Do 7 (2093 Hz) el armónico 16 estaría en 33,5 kHz, por encima de los 22,05 kHz que permite un muestreo de 44,1 kHz.

La cuantización simulada confirma la ley de 6 dB por bit. La mayor desviación, de 2,1 dB en 11 bits, se explica por la implementación. La curva del `WaveShaperNode` tiene 4096 puntos, equivalentes a unos 12 bits, y cerca de ese límite la interpolación lineal entre puntos altera los escalones del cuantizador.

El clonador ilustra el teorema de Shannon desde otro ángulo. Con SNR alta el período de la señal se recupera sin error. A medida que el ruido crece, la función de diferencia de YIN presenta mínimos falsos y el algoritmo elige períodos equivocados, porque la información sobre el período se pierde en el canal. El preinforme reportaba una recuperación exacta de 220,00 Hz, que corresponde a una señal sin ruido. Con ruido controlado, el dato representativo es el umbral de 12 dB.

### Dificultades y cómo se superaron

| Dificultad | Solución |
| :--- | :--- |
| El osciloscopio no mostraba una onda estable | Disparo en el cruce ascendente por cero de mayor pendiente, con interpolación entre muestras, para dibujar exactamente un período |
| Compartir el estado entre páginas sin un framework | Estado serializado en `localStorage` con fusión segura de valores por defecto |
| Leer archivos MIDI sin librerías | Lector binario propio con `DataView`, que interpreta pistas y cambios de tempo |
| Acceso al micrófono | La aplicación se sirve desde `localhost`, que el navegador trata como contexto seguro |

### Limitaciones

El grafo de audio todavía no incluye un `DynamicsCompressorNode` antes de la salida, por lo que acordes densos con ruido AWGN pueden saturar. El procesamiento del canal y de la grabación usa `ScriptProcessorNode`, que funciona en los navegadores actuales pero está marcado como obsoleto. Las pruebas de carga se hicieron en Chromium. La verificación en Firefox y Edge y con archivos MIDI externos de muchas pistas queda pendiente.

## Conclusiones y recomendaciones

El proyecto responde a la pregunta planteada con un laboratorio web que sintetiza, transmite por un canal simulado y mide cada nota sin librerías externas. Frente a cada objetivo específico se obtuvo lo siguiente.

| Objetivo | Meta | Resultado | Estado |
| :--- | :--- | :--- | :---: |
| Motor de síntesis aditiva | Al menos 40 timbres con 16 armónicos | 47 timbres en 7 familias | Cumplido |
| Métricas en vivo | Entropía, capacidad, SQNR y Carson | Las cuatro se calculan y grafican en vivo | Cumplido |
| Clonador de timbre | Error de $f_0$ menor al 1 % | 100 % de aciertos desde 12 dB de SNR | Cumplido con SNR ≥ 12 dB |
| Validación frente a la teoría | Diferencia menor a 3 dB | Diferencia máxima de 2,1 dB | Cumplido |

Además, el prototipo hace visible el compromiso entre la riqueza espectral de una señal y los recursos que exige su transmisión, que es una de las ideas centrales de la asignatura.

Como trabajo futuro recomendamos añadir un compresor dinámico a la salida maestra, migrar el procesamiento de `ScriptProcessorNode` a `AudioWorklet`, conectar teclados MIDI físicos mediante la Web MIDI API y comprimir las partituras con códigos de Huffman para medir su tasa de compresión frente a la entropía de la fuente.

## Cierre

Agradecemos al docente de la asignatura por la orientación durante el curso. El código completo, la presentación, el póster y este informe están disponibles en el repositorio del proyecto.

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

La aplicación usa módulos ES, así que debe abrirse desde un servidor local y no con doble clic sobre el archivo. Desde la carpeta del proyecto:

```bash
py -m http.server 8000          # Windows
python3 -m http.server 8000     # macOS o Linux
```

Luego se abre `http://localhost:8000` en Chrome o Edge.

Las cifras de este informe se regeneran con Node.js 18 o superior:

```bash
node scripts/validacion.mjs
```
