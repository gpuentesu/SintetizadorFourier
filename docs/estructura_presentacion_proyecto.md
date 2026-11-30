# Estructura Completa de Presentacion e Informe Final — Sintetizador de Fourier

Desarrollo detallado diapositiva por diapositiva siguiendo los 11 puntos de `ESTRUTURA PRESENTACION PROYECTO.pdf`, incluyendo las transformaciones matematicas exactas que usa el sintetizador, ejemplos numericos resueltos y la guia de demostracion en vivo.

---

## 1. Portada
- **Titulo del proyectto:** Sintetizador de Fourier Interactivo con Modulacion Integral, Simulador de Canal de Comunicacion y Secuenciador de Partituras MIDI
- **Estudiante(s):** `[Tu Nombre Completo / Integrantes]`
- **Docente / Tutor:** `[Nombre del Profesor]`
- **Asignatura:** Teoria de la Informacion y Sistemas de Comunicacion (TISC)
- **Institucion educativa:** `[Universidad / Facultad]`
- **Fecha:** `[Fecha de presentacion]`

*(Sugerencia visual: poner una captura del osciloscopio oscuro de `index.html` con el acorde Cmaj7 activo mostrando sus 4 ondas individuales.)*

---

## 2. Introduccion y contexto
En telecomunicaciones y procesamiento digital de señales (DSP), casi todo arranca desde dos ideas que se complementan: **Fourier** (como cualquier señal periodica se arma sumando senoides armonicas) y **Shannon** (cuanta informacion carga esa señal y cual es el limite real para mandarla por un canal con ruido y ancho de banda finito).

En clase uno trabaja estas ecuaciones en el tablero, pero muchas veces falta ver y escuchar en tiempo real que le pasa fisicamente a una nota musical cuando le quitas armonicos, le metes modulacion FM o la pasas por un canal con cuantizacion PCM de pocos bits. Por eso construimos una aplicacion web multipagina donde el usuario puede modificar absolutamente todos los parametros del sintetizador y ver al mismo tiempo el efecto matematico y sonoro **nota por nota**.

---

## 3. Planteamiento del problema
- **Brecha pedagogica:** Las herramientas existentes o son DAWs comerciales cerrados (donde no se puede ver ni la entropia espectral ni la capacidad de Shannon ni el criterio de Nyquist), o son scripts estaticos en Python/MATLAB que no permiten tocar un teclado polifonico ni escuchar cambios de modulacion en vivo.
- **Limitacion del osciloscopio tradicional:** Al tocar un acorde o reproducir una partitura, un osciloscopio unico solo dibuja la superposicion total, escondiendo la forma de onda y el espectro propio de cada nota.
- **Complejidad innecesaria:** Muchas apps modernas se arman como SPAs gigantes con docenas de dependencias, lo cual hace dificil explicar el codigo linea por linea en una sustentacion academica.

**Pregunta problema:** *¿Como diseñar un laboratorio web multipagina, sin frameworks pesados y facil de explicar, que sintetice audio mediante Series de Fourier, permita modular todos sus parametros, muestre la onda individual de cada nota y calcule en vivo las metricas de Teoria de la Informacion?*

---

## 4. Objetivos

### Objetivo general
Construir un sintetizador web multipagina basado en Series de Fourier con control total de armonicos, modulacion (AM/FM/PM/LFO/ADSR), simulacion de canal de comunicacion y reproduccion de archivos MIDI/partituras, desplegando la onda individual y las metricas de informacion de cada nota en tiempo real.

### Objetivos especificos
1. Implementar un motor de sintesis aditiva de **16 armonicos** con control de amplitud ($A_k$), fase ($\varphi_k$) y presets matematicos mediante Web Audio API (`PeriodicWave`).
2. Desarrollar un estudio de **modulacion y canal** (AM, FM, PM, LFO, ADSR, Filtro Biquad, ruido AWGN, cuantizacion PCM y submuestreo Nyquist) que calcule y grafique $H(X)$, $C$, $\text{SQNR}$ y $BW_{\text{Carson}}$.
3. Crear un **visualizador por nota** y un **secuenciador de partituras** capaz de decodificar archivos binarios `.mid`/`.midi`, codigos MIDI en `.txt`/`.csv`/`.json` y notacion `.abc`, con Piano Roll y exportacion a `.wav`.
4. Validar el sistema con acordes polifonicos y **4 sinfonias clasicas en codigos MIDI**, verificando la correspondencia entre las ecuaciones teoricas y las mediciones del simulador.

---

## 5. Marco teorico y transformaciones matematicas usadas en el codigo

Aqui se muestra exactamente como pasa cada formula teorica del curso al algoritmo implementado en `js/fourier-math.js`:

### 5.1 Serie de Fourier: de forma amplitud-fase a coeficientes de `PeriodicWave`
En la interfaz el usuario mueve amplitud $A_k$ y fase $\varphi_k$ (en grados) para cada armonico $k = 1 \dots 16$:
$$x(t) = \sum_{k=1}^{16} A_k \sin(2\pi k f_0 t + \varphi_k)$$

Web Audio API (`createPeriodicWave(real, imag)`) no recibe amplitud y fase directo, sino coeficientes $a_k$ (coseno) y $b_k$ (seno). Aplicamos la identidad trigonometrica de suma de angulos $\sin(\alpha + \beta) = \sin\alpha\cos\beta + \cos\alpha\sin\beta$:
$$A_k \sin(2\pi k f_0 t + \varphi_k) = \underbrace{\big(A_k\sin\varphi_k\big)}_{a_k\ (\text{real}[k])}\cos(2\pi k f_0 t) + \underbrace{\big(A_k\cos\varphi_k\big)}_{b_k\ (\text{imag}[k])}\sin(2\pi k f_0 t)$$
Primero convertimos grados a radianes ($\varphi_{\text{rad}} = \varphi_{\text{deg}}\cdot \pi/180$) y normalizamos por $\sum A_k$ para no saturar.

### 5.2 Conversion de codigo MIDI a frecuenica fundamental $f_0$
Tomando $A4 = 440\text{ Hz}$ (MIDI $69$) y 12 semitonos por octava:
$$f_0(m) = 440 \cdot 2^{\frac{m - 69}{12}}$$
*Ejemplo resuelto para Do central (C4, $m = 60$):*
$$f_0(60) = 440 \cdot 2^{\frac{60 - 69}{12}} = 440 \cdot 2^{-9/12} = 440 \cdot 2^{-0.75} = 440 \times 0.5946035 \approx \mathbf{261.63\text{ Hz}}$$
Y su periodo fundamental es $T = \frac{1}{261.63} \approx 3.82\text{ ms}$.

### 5.3 Entropia espectral de Shannon $H(X)$
Cada armonico aporta una potencia proporcional a $A_k^2$. Definimos la distribucion de probabilidad espectral $p_k = \frac{A_k^2}{\sum_{j=1}^{16} A_j^2}$ y aplicamos Shannon:
$$H = -\sum_{k=1}^{16} p_k \log_2(p_k)\text{ [bits]}$$
- **Caso extremo 1 (Senoide pura, solo $A_1=1$):** $p_1 = 1 \implies H = -1\cdot\log_2(1) = \mathbf{0\text{ bits}}$.
- **Caso extremo 2 (Diente de sierra de 16 armonicos, $A_k = 1/k$):** el simulador calcula **$H \approx 1.952\text{ bits}$** (48.8% del maximo $\log_2(16)=4$ bits).

### 5.4 Modulaciones y Regla de Carson (FM)
- **AM:** $y(t) = \dfrac{x(t)\cdot [1 + m\cdot \text{mod}(t)]}{1 + m}$ (normalizado para mantener la amplitud controlada).
- **FM y PM:** La fase instantanea se modula sumando $\beta \cdot \text{mod}(t)$ en FM y $\Delta\varphi \cdot \text{mod}(t)$ en PM. El ancho de banda aproximado de FM sigue la **Regla de Carson**:
  $$BW_{FM} = 2(\Delta f + f_m) = 2\cdot f_m\cdot (\beta + 1)$$
  *Ejemplo con A4 ($440\text{ Hz}$), ratio $2.0$ ($f_m = 880\text{ Hz}$) e indice $\beta = 1.8$:*
  $$BW_{FM} = 2 \times 880 \times (1.8 + 1) = 1760 \times 2.8 = \mathbf{4928\text{ Hz}}$$

### 5.5 Canal de comunicacion: Shannon-Hartley, PCM y Nyquist
- **Capacidad de canal:** $C = B\log_2(1 + 10^{\text{SNR}_{\text{dB}}/10})$.
  *Ejemplo con filtro a $B = 8500\text{ Hz}$ y $\text{SNR} = 22\text{ dB}$:*
  $$\text{SNR}_{\text{lin}} = 10^{22/10} = 10^{2.2} \approx 158.489 \implies C = 8500 \cdot \log_2(159.489) \approx \mathbf{62.20\text{ kbps}}$$
- **Cuantizacion PCM ($n$ bits, $2^n$ niveles):**
  $$\text{SQNR} \approx 6.02\cdot n + 1.76\text{ dB}$$
  *Ejemplo con $n = 6$ bits ($64$ niveles):* $\text{SQNR} = 6.02(6) + 1.76 = 36.12 + 1.76 = \mathbf{37.88\text{ dB}}$.
- **Teorema de muestreo de Nyquist:** $f_s \ge 2\cdot f_{\max}$, donde $f_{\max} = k_{\max}\cdot f_0$. Si $f_s < 2 f_{\max}$, aparece **aliasing** y la tarjeta de la nota cambia su insignia a rojo (`ALIASING`).

---

## 6. Metodologia y Desarrollo (arquitectura paso a paso)

Se decidio usar una arquitectura **Multipagina (MPA)** con cero librerias externas para que cada archivo tenga una responsabilidad unica y clara:

```text
[Oscilador Fourier (PeriodicWave)]
        |---> Modulacion FM / PM (sobre frecuencia)
        v
[Modulador AM] ---> [Envolvente ADSR] ---> [Bus Polifonico]
        v
[Filtro Biquad] ---> [Cuantizador PCM (WaveShaper)] ---> [Submuestreo (Nyquist)]
        v                                                        |
[Mezcla Ruido AWGN] <--------------------------------------------+
        v
[LFO Tremolo] ---> [Ganancia Maestra] ---> [AnalyserNode (Osciloscopio + FFT)] ---> Parlantes
```

**Fases de construccion:**
1. **Fase 1 (Estado y Matematica):** `js/state.js` guarda todo en `localStorage` para sincronizar entre paginas; `js/fourier-math.js` contiene las funciones puras.
2. **Fase 2 (Audio y Visualizacion):** `js/audio-engine.js` implementa el grafo de arriba y el renderizador `OfflineAudioContext` para bajar `.wav`; `js/visualizers.js` y `js/ui-common.js` dibujan todos los canvas en HiDPI y administran las tarjetas de ondas por nota.
3. **Fase 3 (Partituras y MIDI):** `js/score-parser.js` decodifica binarios `.mid` (`MThd`/`MTrk`, *variable-length quantities*, *running status*), `.txt`/`.csv`/`.json` y `.abc`.
4. **Fase 4 (Vistas HTML):** `index.html`, `pages/modulacion.html`, `pages/partituras.html` y `pages/teoria.html`.

---

## 7. Resultados y guion de demostracion en vivo
Durante la sustentacion se ejecuta `python3 -m http.server 8000` y se muestran 4 pruebas concretas:

1. **Sintesis de Fourier y Entropia (`index.html`):** Comparar Senoidal ($H=0$ bits) vs. Cuadrada vs. Diente de Sierra ($H=1.95$ bits). Pulsar **Probar Acorde Cmaj7** para mostrar 4 tarjetas simultaneas con las ondas propias de C4, E4, G4 y B4.
2. **Modulacion y Carson (`pages/modulacion.html`):** Encender FM en nota de prueba A4 ($440\text{ Hz}$), subir $\beta$ de $0$ a $5$ y observar como se deforma la onda y crece $BW_{\text{Carson}}$.
3. **Canal real (`pages/modulacion.html#canal`):** Activar Cuantizacion PCM en 3 bits (8 niveles: se ven los escalones en la onda), activar ruido AWGN a $10\text{ dB}$ viendo bajar el punto amarillo en la curva de Shannon, y bajar $f_s$ para provocar aliasing audible.
4. **Sinfonias en codigos MIDI (`pages/partituras.html`):** Cargar **Beethoven — Sinfonia n.º 5** (30 eventos, 7.96 s) o **Mozart — Sinfonia n.º 40** (39 eventos, 10.20 s), reproducir viendo el Piano Roll + las ondas individuales de cada nota, y exportar a `.wav`.

---

## 8. Analisis y discusion
- **Validacion conceptual:** El prototipo confirma visualmente el compromiso fundamental de las comunicaciones: timbres con mayor entropia espectral $H$ ocupan un ancho de banda mas grande ($f_{\max} = k_{\max} f_0$) y exigen mayor frecuencia de muestreo $f_s$ para no sufrir *aliasing*.
- **Problemas tecnicos resueltos:**
  - *Inestabilidad del osciloscopio:* Se soluciono buscando el primer cruce ascendente por cero (*trigger*) antes de trazar los puntos.
  - *Sincronizacion entre paginas sin SPA:* Se resolvio con persistencia automatica en `localStorage` y fusion segura de configuraciones (`deepMerge`).
  - *Lectura de `.mid` sin npm:* Se implemento un lector binario propio con `DataView` y tabla de cambios de tempo (`0xFF 0x51`).

---

## 9. Conclusiones y recomendaciones
### Conclusiones
- Es totalmente viable implementar un laboratorio de sintesis de Fourier y Teoria de la Informacion de alto nivel usando solo estandares web nativos, logrando un sistema facil de entender y defender.
- Separar la visualizacion por nota permite observar fenomenos que normalmente quedan ocultos en un osciloscopio unico, como que una nota aguda entre en *aliasing* mientras una grave sigue cumpliendo Nyquist.

### Recomendaciones / Mejoras futuras
- Agregar soporte para controladores MIDI fisicos por USB (Web MIDI API).
- Incluir un boton de **Compresion Huffman** en la pagina de partituras que calcule en vivo la tabla de codigos y tasa de compresion de los codigos MIDI de la sinfonia cargada.
- Reemplazar `ScriptProcessorNode` por `AudioWorklet` para procesamiento de submuestreo en hilo dedicado.

---

## 10. Cierre y preguntas
- **Mensaje final:** *Fourier nos da el lenguaje para construir cualquier onda; Shannon nos da las reglas para medir su informacion y transmitirla sin perderla.*
- **Gracias por su atencion — Ronda de preguntas.**
- **Repositorio:** `https://github.com/gpuentesu/SintetizadorFourier`
- **Contacto:** `[tu-correo@institucion.edu.co]`

---

## 11. Bibliografia
1. Shannon, C. E. (1948). *A Mathematical Theory of Communication*. Bell System Technical Journal, 27(3), 379–423.
2. Oppenheim, A. V., Willsky, A. S., & Nawab, S. H. (1997). *Señales y Sistemas* (2.ª ed.). Prentice Hall.
3. Proakis, J. G., & Salehi, M. (2008). *Digital Communications* (5.ª ed.). McGraw-Hill.
4. Haykin, S. (2001). *Communication Systems* (4.ª ed.). John Wiley & Sons.
5. Lathi, B. P., & Ding, Z. (2009). *Modern Digital and Analog Communication Systems* (4.ª ed.). Oxford University Press.
6. W3C Audio Working Group. *Web Audio API Specification*. https://www.w3.org/TR/webaudio/
7. MIDI Manufacturers Association. *Standard MIDI-File Format Spec. 1.1*.
