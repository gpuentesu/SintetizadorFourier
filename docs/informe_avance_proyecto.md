# Preinforme de Avance del Proyecto Final

| Campo | Detalle |
| :--- | :--- |
| Proyecto | Sintetizador de Fourier multipagina con modulacion, simulacion de canal y secuenciador MIDI |
| Asignatura | Teoria de la Informacion y Sistemas de Comunicacion |
| Integrantes | Stephan A.R.Garcia M. y Gabriel Jeronimo Puentes Umbarila |
| Fecha | 2 de diciembre de 2026 |
| Repositorio | `https://github.com/gpuentesu/SintetizadorFourier` |
| Rama activa | `feat/sintetizador-fourier-mpa` |
| Avance estimado | 85% |

## 1. Objetivo del preinforme

Presentar el estado actual del desarrollo del sintetizador de Fourier, detallando la estrucutra implementada por modulo, los resultados de las pruebas tecnicas realziadas hasta la fecha y las tareas pendientes para la entrega definitiva del proyectto.

## 2. Alcance y arquitectura implementada

El sistema se implemento como una aplicacon web multipagina en HTML5, CSS3 y JavaScript modular usando la Web Audio API, sin librerias externas. La separacion en paginas independintes permite dividir la sintesis, la modulacon de canal, la reproducion de partitruas y la documentacion teorica, compartiendo la configuracon mediante `localStorage`.

Estructura actual de modulos principales:

- `sintetizador.html` y `js/page-synth.js`: consola del teclado sintetizdor, selector de 47 instrumentos, mezclador de 16 armonicos, clonador de timbre y guia de utilizacon.
- `index.html`: redireccion directa hacia `sintetizador.html`.
- `pages/modulacion.html` y `js/page-modulation.js`: controles de envolvente ADSR, filtro, LFO, AM, FM, PM y simulador de canal.
- `pages/partituras.html` y `js/page-score.js`: secuenciador MIDI/ABC, biblioteca de 12 piezas completas y exportacon de audio WAV.
- `pages/teoria.html`: referencia de ecuaciones y correspondencia con el codigo fuente.
- `js/fourier-math.js`, `js/state.js`, `js/audio-engine.js`, `js/visualizers.js`, `js/timbre-cloner.js`, `js/score-parser.js` y `js/builtin-scores.js`: nucleo matematico, motor de audio y utilidades DSP.

## 3. Desarrollo tecnico por modulo

### 3.1 Nucleo matematico y metricas de informacion (`js/fourier-math.js`)

Se implementaron las funciones matematicas puras para sintesis y analisis de señal:

- Transformacion de forma amplitud-fase $A_k \sin(2\pi k f_0 t + \varphi_k)$ a coeficientes $a_k = A_k \sin(\varphi_k)$ y $b_k = A_k \cos(\varphi_k)$ requeridos por `PeriodicWave`.
- Conversion de codigo MIDI a frecuencia fundamental mediante $f_0(m) = 440 \cdot 2^{(m-69)/12}$ y mapeo bidirecional a notacion musical.
- Calculo de entropia espectral de Shannon $H = -\sum p_k \log_2(p_k)$ a partir de la potencia normalizada de cada armonico activo.
- Calculo de capacidad de canal de Shannon-Hartley $C = B \log_2(1 + \text{SNR})$, relacion señal a ruido de cuantiazcion PCM $\text{SQNR} = 6.02n + 1.76\text{ dB}$ y ancho de banda de Carson $BW_{FM} = 2 f_m(\beta + 1)$.

### 3.2 Libreria de instrumentos y gestion de estado (`js/state.js`)

Se construyo un catalogo de 47 instrumentos orgnaizados en 7 familias: cuerdas y guitarras, teclas, vientos madera, metales, voces y coros, percusion melodica, y sintetizador y ondas base. Cada instrumneto define sus 16 amplitudes y fases de Fourier, envolvente ADSR, frecuenica de corte del filtro, resonancia, unisono y vibrato. Las voces humanas (`Voz A`, `Voz E`, `Voz I`, `Voz O`, `Voz U` y `Coro mixto`) se modelaron ubicando picos de amplitud en los armoncios correspondientes a sus regiones formantes.

### 3.3 Motor de audio polifonico y cadena DSP (`js/audio-engine.js`)

Cada nota activa instancia un oscilador portador con `PeriodicWave`, un segundo oscilador de Fourier desafinado cuando el paramtero de unisono esta activo, moduladores opcionales de FM, PM y AM, y su envolvente ADSR individula. Se incorporaron modo polifonico y monofonico, deslizamiento de frecuenica por portamento y pedal de sustain restringido a notas del teclado en vivo para no interferir con la reproduccion de partitruas.

La suma de voces recorre la cadena maestra: filtro biquad, cuantizador PCM por escalera en `WaveShaperNode`, submuestreador por retencion de orden cero para demostrar aliasing, inyeccion de ruido AWGN segun SNR, LFO global y nodo `AnalyserNode` de 2048 muestras. Se mantiene la funcion `renderScoreToWav()` sobre `OfflineAudioContext` para exportar secuencias a formato WAV PCM de 16 bits.

### 3.4 Teclado sintetizador y visualizacion (`sintetizador.html`, `js/page-synth.js`, `js/visualizers.js`)

Se rediseño la interfaz principal eliminando bloques de portada y dejando la consola del sintetizador de acceso directo. El teclado soporta raton, pantalla tactil y teclado fisico de PC, con cambio de octava, generador de acordes automaticos, arpegiador con control de BPM y atajos de teclado para sustain y octava. Tambien se incluyo una seccion de guia de utilizacion que describe la funcion de cada slider y control.

En la parte de visualizacon, el osciloscopio maestro detecta cuando suena una sola nota sostenida y ajusta la ventana a exactamente un periodo completo $T = f_s / f_0$ usando cruce ascendente por cero de mayor pendiente e interpolacon submuestra. Cuando suenan dos o mas notas cambia a vista de superposicion polifonica. Las tarjetas individuales por nota muestran un periodo estable, espectro discreto, periodo en milisegundos, entropia y estado de Nyquist.

### 3.5 Clonacion de timbre por analisis de Fourier (`js/timbre-cloner.js`)

Se implementdo un modulo para escuchar un instrumento real y replicarlo en el sintetizdor mediante dos vias: entrada de microfono en tiempo real y carga de archivos de audio (`.wav`, `.mp3`, `.ogg`, `.m4a`). El procedimineto sigue tres etapas:

1. Deteccion de frecuencia fundamental $f_0$ entre 65 Hz y 1200 Hz aplicando funcion de diferencia media acumulativa normalizada tipo YIN con interpolacon parabolica.
2. Proyeccion DFT con ventana de Hann sobre los multiplos $k \cdot f_0$ ($k = 1 \dots 16$) para obtener amplitud normalizada $A_k$ y fase $\varphi_k$.
3. Estimacion de la envolvente ADSR a partir de la energia RMS por ventanas de 10 ms en archivos cargados.

El sistema permite reproducir el audio original y la replica de Fourier en la misma nota para comparacon directa.

### 3.6 Secuenciador y biblioteca de piezas (`js/score-parser.js`, `js/builtin-scores.js`, `js/page-score.js`)

El parser nativo decodifica archivos binarios `.mid`/`.midi`, listas de codigos MIDI en `.txt`/`.csv`/`.json` y notacion `.abc`. Se amplio la biblioteca interna a 12 piezas polifonicas completas con duracon superior a un minuto, cada una asociada a un instrumneto recomendado de Fourier que se aplica de forma automatica al seleccionarla, con opcion de cambiar a cualquiera de los 47 instrumentos desde la misma pagina.

## 4. Resultados de verificacion tecnica

Todas las verificaciones de sintaxis de modulos JavaScript y correspondencia de identificadores DOM entre archivos HTML y scripts se ejecutaron sin errores.

### 4.1 Verificacion numerica de metricas y clonador DSP

- Prueba sintetica del clonador sobre una suma conocida de senoides a $f_0 = 220\text{ Hz}$ con amplitudes $[1.00, 0.50, 0.33, 0.00, 0.25]$: frecuencia estimada $220.00\text{ Hz}$ y amplitudes recuperadas $[1.00, 0.50, 0.33, 0.00, 0.25]$.
- Entropia espectral de onda diente de sierra con 16 armoncios: $1.952\text{ bits}$.
- Capacidad de Shannon-Hartley con $B = 8500\text{ Hz}$: $169.4\text{ kbps}$ a $60\text{ dB}$ y $62.2\text{ kbps}$ a $22\text{ dB}$.
- SQNR teorico en cuantiazcion de 6 bits: $37.88\text{ dB}$.

### 4.2 Verificacion de la biblioteca de piezas completas

| Pieza | Duracion | Notas | Instrumento recomendado |
| :--- | :---: | :---: | :--- |
| Beethoven - Para Elisa | 88.5 s | 420 | Piano de cola |
| Satie - Gymnopedie n. 1 | 85.4 s | 199 | Piano electrico |
| Pachelbel - Canon en Re mayor | 78.2 s | 272 | Violin |
| Bach - Preludio n. 1 en Do mayor | 75.6 s | 517 | Guitarra clasica |
| Dvorak - Sinfonia del Nuevo Mundo | 74.8 s | 100 | Corno frances |
| Mozart - Marcha Turca | 70.2 s | 489 | Clavicembalo |
| Coral Polifonico en La menor | 70.0 s | 174 | Coro mixto |
| Beethoven - Oda a la Alegria | 69.2 s | 205 | Organo de tubos |
| Vivaldi - La Primavera | 66.6 s | 329 | Flauta traversa |
| Mozart - Sinfonia n. 40 | 63.1 s | 234 | Violin |
| Bach - Toccata y Fuga en Re menor | 63.0 s | 200 | Organo de tubos |
| Beethoven - Sinfonia n. 5 | 62.8 s | 215 | Trompeta |

## 5. Pendientes para entrega final

1. Insertar un nodo `DynamicsCompressorNode` antes de la salida maestra para evitar saturacon cuando se tocan acordes densos con ruido AWGN activo.
2. Completar pruebas de latencia de teclado, permisos de microfono y escalado de canvas en Chrome, Firefox y Edge.
3. Probar archivos `.mid` externos multipista con multiples cambios de tempo para validar sincronia prolongada del secuencidor.
4. Recopilar capturas reales de osciloscopio, FFT, aliasing y clonacion de instrumneto para el documento final y la presentacon.
5. Integrar la rama `feat/sintetizador-fourier-mpa` en `main` tras finalizar las pruebas de campo.

## 6. Resumen de avance por componente

| Componente | Avance | Estado |
| :--- | :---: | :--- |
| Nucleo matematico y metricas (`fourier-math.js`) | 95% | Verificado en pruebas unitarias |
| Libreria de 47 instrumentos y estado (`state.js`) | 95% | Completo y sincronizado |
| Motor Web Audio, modulacion y canal (`audio-engine.js`) | 90% | Operativo, pendiente compresor maestro |
| Clonador de timbre por Fourier (`timbre-cloner.js`) | 90% | Validado en señal sintetica, faltan pruebas con varios microfonos |
| Teclado sintetizador y visualizacion (`sintetizador.html`, `visualizers.js`) | 90% | Operativo con vista de un periodo y guia de uso |
| Secuenciador y 12 piezas de mas de 1 min (`builtin-scores.js`, `page-score.js`) | 90% | Verificado, faltan pruebas con MIDI externos largos |
| Pruebas en navegadores, informe final y sustentacion | 55% | En ejecucon |

## 7. Observaciones finales

El prototipo cuenta con todos los modulos funcionales integrados en la rama de desarrollo y cubre sintesis aditiva de Fourier, modulacion analogica, simulacion de canal, clonacion de timbre y reproducion de partituras largas. El trabajo restante se concentra en control de saturacion en salida maestra, pruebas cruzadas en navegadores y cierre documental para la sustentacon.
