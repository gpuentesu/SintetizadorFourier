# Informe de Avance del Proyecto Final — TISC

**Proyecto:** Sintetizador de Fourier Multipagina con Modulacion, Canal de Comunicacion y Partituras MIDI  
**Asignatura:** Teoria de la Informacion y Sistemas de Comunicacion  
**Estudiante(s):** `[Tu Nombre Completo / Grupo]`  
**Docente:** `[Nombre del Profesor]`  
**Fecha:** 30 de noviembre de 2026  
**Estado actual:** **Avance positivo (~75% – 80% completado) — Prototipo operativo, aun sin finalizar.**

---

## 1. Situacion general del proyectto

El desarrollo del sintetizador va por muy buen camino y ya cuenta con una version funcional de los modulos principales en la rama `feat/sintetizador-fourier-mpa` del repositorio en GitHub (`https://github.com/gpuentesu/SintetizadorFourier`). Decidimos trabajarlo como aplicacion **multipagina (MPA)** en HTML5, CSS3 y JavaScript puro con Web Audio API, sin frameworks externos, para que todo el flujo de señal y cada ecuacion del curso sean transparentes y faciles de explicar.

Si bien la base tecnica ya corre, suena y grafica en tiempo real, **el proyecto todavia no esta terminado**: nos queda la fase de pruebas exhaustivas en varios navegadores, control de saturacion en polifonia densa, pruebas con archivos `.mid` multipista complejos, recoleccion de evidencias numericas/visuales y el cierre de la presentacion final.

---

## 2. Procedimiento seguido y avances detallados por modulo

### 2.1 Nucleo matematico y transformacion de formulas (`js/fourier-math.js` y `js/state.js`)
Lo primero que hicimos fue programar aparte toda la matematica pura para poder probarla sin depender del navegador:
- **De amplitud-fase a coeficientes de Fourier:** Partiendo de $A_k\sin(2\pi k f_0 t + \varphi_k)$, aplicamos $\sin(\alpha+\beta)=\sin\alpha\cos\beta+\cos\alpha\sin\beta$ para entregar los arreglos `real[k] = A_k * sin(phi)` e `imag[k] = A_k * cos(phi)` que exige `PeriodicWave`.
- **Conversion MIDI a frecuencia:** Implementamos $f_0(m) = 440\cdot 2^{(m-69)/12}$ y su conversion a nombre musical (`60 -> C4 = 261.63 Hz`, `69 -> A4 = 440.00 Hz`).
- **Metricas de Teoria de la Informacion:**
  - Entropia espectral: $H = -\sum p_k\log_2(p_k)$ con $p_k = A_k^2 / \sum A_j^2$. En las pruebas con Node.js, la onda diente de sierra por defecto (16 armonicos) arrojo **$H = 1.952\text{ bits}$**.
  - Capacidad de Shannon-Hartley: $C = B\log_2(1 + 10^{\text{SNR}_{\text{dB}}/10})$. Con el canal por defecto sin ruido ($B=8500\text{ Hz}$ y referencia $60\text{ dB}$) nos dio **$169.4\text{ kbps}$**, y al bajar a $22\text{ dB}$ cae a **$62.2\text{ kbps}$**.
  - Cuantizacion PCM: $\text{SQNR} = 6.02n + 1.76\text{ dB}$ (para 6 bits da **$37.88\text{ dB}$**).
  - Regla de Carson en FM: $BW_{FM} = 2 f_m(\beta + 1)$ (para A4 con ratio $2.0$ y $\beta = 1.8$ da **$4928\text{ Hz}$**).
- **Estado compartido entre paginas:** En `js/state.js` se configuraron 8 presets de Fourier y guardado automatico en `localStorage` para mantener sincronizadas las 4 paginas HTML.

### 2.2 Motor de audio polifonico y cadena DSP (`js/audio-engine.js`)
Montamos la cadena de nodos de Web Audio API paso a paso:
1. Cada nota disparada crea su oscilador portador con `PeriodicWave`, sus osciladores moduladores de **FM**, **PM** y **AM**, y su envolvente **ADSR** independiente.
2. Todas las voces entran al bus maestro y pasan por: **Filtro Biquad** (LPF, HPF, BPF, Notch) $\rightarrow$ **Cuantizador PCM** (`WaveShaperNode` con curva en escalera de $2^n$ niveles) $\rightarrow$ **Submuestreador** (retencion de orden cero para demostrar *aliasing* cuando $f_s < 2 f_{\max}$) $\rightarrow$ **Inyeccion de ruido AWGN** escalado por SNR $\rightarrow$ **LFO global** $\rightarrow$ **AnalyserNode (FFT de 2048 puntos)**.
3. Adicionalmente implementamos `renderScoreToWav()` con `OfflineAudioContext` para exportar cualquier partitura sintetizada a un archivo `.wav` PCM de 16 bits.

### 2.3 Visualizacion y ondas individuales por nota (`js/visualizers.js` y `js/ui-common.js`)
- Se programo el osciloscopio maestro con deteccion de cruce ascendente por cero (*trigger*) y el analizador FFT en tiempo real.
- Se creo `NoteWaveCardsManager`: cada nota activa (ya sea tocada desde el piano o desde una partitura) despliega su **propia tarjeta** con su forma de onda individual $x(t)$ (reflejando Fourier + AM/FM/PM + cuantizacion + ruido), su espectro discreto ($f_0 \dots 16f_0$), periodo $T$, entropia $H$ y alerta automatica de **Nyquist / ALIASING**. Ademas se agrego boton de *Fijar* para dejar varias notas en pantalla y compararlas.

### 2.4 Secuenciador de partituras, codigos MIDI y sinfonias (`js/score-parser.js`)
Programamos un parser nativo sin librerias externas que detecta y decodifica:
- Archivos binarios **`.mid` / `.midi`** (SMF 0 y 1, cabeceras `MThd`/`MTrk`, deltas de longitud variable y eventos de tempo).
- Listas de **codigos MIDI** en `.txt`, `.csv` y `.json`.
- Partituras en notacion **`.abc`**.

Tambien preparamos archivos de prueba y **4 sinfonias famosas en codigos MIDI** dentro de `examples/` y como botones rapidos en `pages/partituras.html`. Todas pasaron las pruebas de decodificacion en Node.js:

| Archivo / Obra | Formato | Eventos decodificados | Duracion |
| :--- | :---: | :---: | :---: |
| `beethoven_sinfonia_5.txt` (Sinfonia n.º 5) | Códigos MIDI | 30 notas | 7.96 s |
| `mozart_sinfonia_40.txt` (Sinfonia n.º 40) | Códigos MIDI | 39 notas | 10.20 s |
| `dvorak_nuevo_mundo.txt` (Sinfonia n.º 9) | Códigos MIDI | 28 notas | 15.35 s |
| `haydn_sorpresa_94.txt` (Sinfonia n.º 94) | Códigos MIDI | 27 notas | 10.45 s |
| `melodia_ejemplo.mid` | MIDI binario SMF 0 | 7 notas | 2.25 s |
| `canon_pachelbel.abc` | Partitura ABC | 32 notas | 17.06 s |

---

## 3. Que nos falta por terminar (Plan para la recta final)

Aunque el avance es muy solido, aun nos faltan estos puntos para cerrar el proyecto al 100%:

1. **Control de ganancia dinamica (anti-*clipping*):** En acordes de 6 o mas notas con volumen alto y ruido AWGN activado puede presentarse saturacion; falta insertar un `DynamicsCompressorNode` antes de la salida maestra.
2. **Pruebas de compatibilidad entre navegadores:** Validar audio, latencia del teclado y escalado HiDPI de los canvas en Chrome, Firefox y Edge, y pulir el diseño responsivo en pantallas de portatiles pequeños.
3. **Pruebas de estres con archivos `.mid` externos multipista:** Probar partituras MIDI largas con multiples canales y cambios de tempo seguidos para verificar que el secuenciador no pierda sincronia.
4. **Documentacion de experimentos y capturas:** Registrar tablas comparativas con capturas reales del osciloscopio y FFT (ej. antes y despues del *aliasing*, comparacion de entropia entre presets) para anexarlas al informe final y las diapositivas.
5. **Integracion final en GitHub y ensayo:** Hacer `merge` de la rama `feat/sintetizador-fourier-mpa` hacia `main` una vez cerradas las pruebas y ensayar la sustentacion en vivo.

---

## 4. Tabla resumen de porcentaje de avance

| Componente | Avance | Estado actual |
| :--- | :---: | :--- |
| Nucleo matematico (`fourier-math.js`, `state.js`) | 95% | Probado en Node.js, formulas verificadas |
| Motor Web Audio + Modulacion + Canal (`audio-engine.js`) | 85% | Operativo, falta compresor anti-clipping |
| Visualizadores + Ondas individuales por nota | 90% | Funcionando, falta pulido responsivo |
| Parser MIDI/ABC + Sinfonias + Exportar WAV | 85% | Probado con ejemplos, faltan `.mid` largos |
| Pruebas en navegadores, informe final y sustentacion | 45% | En progreso, pendiente de cierre |

**Conclusion del avance:** Vamos muy bien en la parte tecnica y matematica, con un prototipo ya demostrable; nos queda enfocarnos en pruebas de borde, pulido de audio/interfaz y documentacion final para completar el 100%.
