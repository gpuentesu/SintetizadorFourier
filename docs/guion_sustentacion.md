# Guion de Sustentación — Sintetizador Aditivo de Fourier

**Duración objetivo:** 12 a 13 minutos (margen seguro dentro de 10 a 15 minutos)  
**Expositores:** Stephan A.R.Garcia M. (E1) y Gabriel Jeronimo Puentes Umbarila (E2)  
**Apoyo visual:** Póster A1 (`docs/poster_tisc_a1.pdf`) y demostración en vivo (`sintetizador.html`, `pages/modulacion.html`, `pages/partituras.html`)

---

## Preparación previa (antes de empezar)

1. Abrir el servidor local (`python3 -m http.server 8000`) y tener abiertas 3 pestañas listas:
   - Pestaña 1: `sintetizador.html` (con el instrumento **Piano de cola** o **Guitarra acústica** seleccionado).
   - Pestaña 2: `pages/modulacion.html`.
   - Pestaña 3: `pages/partituras.html`.
2. Verificar volumen del computador y permiso de micrófono concedido en `localhost`.

---

## Bloque 1 — Apertura, problema y objetivo (0:00 – 1:30 | 1 min 30 s)
**Expositor:** Stephan (E1) · *Señalando el encabezado y la sección 01 del póster*

> "Buenos días a todos. Nosotros somos Stephan García y Gabriel Puentes, y hoy les vamos a presentar nuestro proyecto final para Teoría de la Información y Sistemas de Comunicación: un **Sintetizador Aditivo de Fourier con Modulación, Simulación de Canal y Clonación de Timbre**.
>
> ¿De dónde nace este proyecto? En la materia vemos conceptos muy potentes —como las series de Fourier, la entropía espectral, el teorema de Nyquist, la cuantización PCM y la capacidad de canal de Shannon-Hartley—, pero casi siempre los trabajamos solo en ecuaciones sobre el papel.
>
> Nuestro objetivo fue construir un laboratorio web completo, programado desde cero en HTML, CSS y JavaScript puro sobre la Web Audio API, sin librerías externas, donde cualquier persona pueda **escuchar y ver en tiempo real** cómo esas ecuaciones crean instrumentos musicales reales, cómo se degrada una señal al pasar por un canal con ruido y cómo podemos incluso copiar nuestra propia voz o un instrumento real usando el micrófono."

---

## Bloque 2 — Modelo del sistema y marco matemático (1:30 – 4:00 | 2 min 30 s)
**Expositor:** Stephan (E1) · *Señalando la sección 02 del póster (diagrama de bloques y ecuaciones)*

> "En la sección 02 del póster tenemos la arquitectura completa del sistema como una cadena de comunicación de seis etapas:
>
> 1. **Fuente de señal:** podemos excitar el sistema desde un teclado interactivo, desde archivos MIDI o partituras ABC, o capturando audio real por micrófono.
> 2. **Síntesis de Fourier:** cada nota se construye sumando hasta **16 armónicos** con amplitud $A_k$ y fase $\varphi_k$ independientes. Aplicando la identidad trigonométrica del seno de una suma, convertimos esa forma amplitud-fase en los coeficientes $a_k = A_k \sin(\varphi_k)$ y $b_k = A_k \cos(\varphi_k)$ que alimentan directamente el nodo `PeriodicWave` de Web Audio API. La frecuencia fundamental de cada tecla sale de la escala temperada MIDI: $f_0(m) = 440 \cdot 2^{(m-69)/12}$.
> 3. **Modulación:** la señal portadora de Fourier puede modularse en amplitud (AM), frecuencia (FM), fase (PM) o con un oscilador de baja frecuencia (LFO).
> 4. **Canal de comunicación:** aquí simulamos un canal real pasando el audio por un filtro Biquad, un cuantizador PCM de $n$ bits, un submuestreador para provocar *aliasing* y una inyección de ruido blanco gaussiano AWGN controlado por SNR.
> 5. **Análisis DSP y Salida:** medimos en vivo la **entropía espectral** $H = -\sum p_k \log_2(p_k)$ usando la potencia normalizada de cada armónico, calculamos la **capacidad de Shannon-Hartley** $C = B\log_2(1+\text{SNR})$, la relación señal a ruido de cuantización $\text{SQNR} \approx 6.02n + 1.76\text{ dB}$, y graficamos tanto el espectro FFT como un periodo exacto de la onda en tiempo real."

---

## Bloque 3 — Demo en vivo 1: Teclado, 47 instrumentos y clonador por micrófono (4:00 – 7:00 | 3 min)
**Expositor:** Gabriel (E2) · *Pasar a la Pestaña 1 (`sintetizador.html`)*

### 3.1 Teclado sintetizador y 1 periodo exacto (~1 min 15 s)
*Acción: Seleccionar **Senoidal**, sostener una sola tecla (ej. C4), luego cambiar a **Guitarra acústica**, luego a **Voz A**.*

> "Vamos a verlo funcionando en vivo. Aquí tenemos la consola principal del sintetizador. Lo primero que diseñamos es un selector con **47 instrumentos en 7 familias** —cuerdas, teclas, vientos madera, metales, voces humanas, percusión melódica y ondas base—, todos generados únicamente sumando armónicos de Fourier junto con su envolvente ADSR y filtro.
>
> Miren el osciloscopio cuando sostengo una sola nota: el sistema detecta la frecuencia fundamental y bloquea la ventana a **exactamente un periodo completo** $T = f_s / f_0$.
> - Con una **senoidal pura**, tenemos un solo armónico activo y una entropía espectral de **0.00 bits**: mínima incertidumbre espectral.
> - Si paso a **Guitarra acústica**, aparecen los 16 armónicos con caída suave y la entropía sube a **1.83 bits**.
> - Y si selecciono **Voz A**, observen en los 16 sliders cómo la energía se concentra en picos resonantes llamados **formantes** (en $k=3,4,5$ y $k=9,10$). Al repartirse mejor la energía, la entropía sube hasta **3.00 bits**, que es casi el 75% del máximo posible con 16 armónicos.
>
> Además funciona como un teclado sintetizador completo: tenemos acordes automáticos, arpegiador con BPM, sustain con la barra espaciadora, portamento, unísono y modificación manual de cada armónico en vivo."

### 3.2 Demo estrella: copiar voz o instrumento con el micrófono (~1 min 45 s)
*Acción: Pulsar **Grabar micrófono**, cantar una vocal sostenida (ej. "Aaaaah") o tocar una nota de instrumento durante ~2 segundos, pulsar **Detener y copiar**. Dejar sonar el arpegio automático y tocar un par de teclas en el piano. Luego cambiar el selector a **Síntesis de Fourier** y tocar las mismas teclas.*

> "Ahora, una de las funciones más interesantes del proyecto: **copiar nuestra propia voz o un instrumento real desde el micrófono** y repetirlo en todo el teclado.
>
> Pulso **Grabar micrófono**, hago un sonido sostenido... y pulso **Detener y copiar**.
>
> ¿Qué acaba de hacer el sistema internamente en menos de un segundo?
> 1. Capturó el audio PCM crudo, recortó los silencios y normalizó la amplitud.
> 2. Ejecutó el algoritmo **YIN** para detectar la frecuencia fundamental $f_0$ de mi voz.
> 3. Aplicó una **Transformada Discreta de Fourier con ventana de Hann** sobre los 16 múltiplos de $f_0$ para extraer la amplitud y fase de cada armónico, y estimó la envolvente ADSR.
>
> Como ven, en el modo **Repetir grabación en teclado**, puedo tocar acordes y melodías completas usando mi propia voz afinada en cada tecla. Y si cambio a **Síntesis de Fourier**, escuchamos la reconstrucción pura generada únicamente con los 16 armónicos de Fourier que se extrajeron de mi grabación."

---

## Bloque 4 — Demo en vivo 2: Modulación y simulación de canal (7:00 – 9:30 | 2 min 30 s)
**Expositor:** Stephan (E1) · *Pasar a la Pestaña 2 (`pages/modulacion.html`)*

*Acción: Pulsar **Probar Nota (A4 = 440 Hz)** y activar brevemente:*
1. *FM (mostrar el ancho de banda de Carson `4928 Hz`).*
2. *Cuantización PCM (bajar a 3–4 bits y mostrar la onda escalonada).*
3. *Submuestreo / Nyquist (bajar `fs` por debajo de `2 f_max` para escuchar y ver el aliasing).*
4. *Ruido AWGN (bajar SNR a 15–22 dB y señalar cómo baja la capacidad en la curva de Shannon-Hartley).*

> "En la segunda página conectamos directamente el sintetizador con los temas de **modulación y teoría de canales**.
>
> Si activo **modulación FM** sobre A4 (440 Hz) con relación 2.0 e índice $\beta = 1.8$, el sonido adquiere bandas laterales metálicas y el sistema calcula en vivo el ancho de banda por la **regla de Carson**: $4928\text{ Hz}$.
>
> Ahora pasemos al **simulador de canal**:
> - Al activar la **cuantización PCM** y bajar la resolución a 4 o 3 bits, se observa de inmediato la forma de onda escalonada en el osciloscopio y se escucha el ruido de cuantización. Con 6 bits obtenemos un $\text{SQNR}$ teórico de $37.88\text{ dB}$, mientras que nuestra exportación WAV de 16 bits alcanza $98.08\text{ dB}$.
> - Si activamos el **submuestreo** y bajamos la frecuencia de muestreo por debajo del doble del armónico más alto ($f_s < 2 f_{\max}$), se viola el **teorema de Nyquist** y aparecen frecuencias espurias audibles por *aliasing*.
> - Finalmente, al inyectar **ruido blanco gaussiano AWGN** y bajar la SNR a $22\text{ dB}$, vemos en la gráfica de **Shannon-Hartley** cómo la capacidad del canal cae de $169.4\text{ kbps}$ (a $60\text{ dB}$) a $62.2\text{ kbps}$."

---

## Bloque 5 — Demo en vivo 3: Secuenciador MIDI, 12 piezas y ondas por nota (9:30 – 11:30 | 2 min)
**Expositor:** Gabriel (E2) · *Pasar a la Pestaña 3 (`pages/partituras.html`)*

*Acción: Seleccionar una pieza de la biblioteca (ej. **Bach - Preludio n. 1** con Guitarra clásica o **Beethoven - Para Elisa** con Piano de cola), pulsar **Reproducir** durante ~20 segundos mientras se ve el Piano Roll, el osciloscopio y las tarjetas de ondas individuales por nota. Luego pausar.*

> "Por último, desarrollamos un **secuenciador de partituras y códigos MIDI** sin librerías externas, capaz de leer archivos binarios `.mid`, listas de códigos MIDI en texto o JSON y partituras en notación `.abc`.
>
> Incluimos una biblioteca de **12 piezas polifónicas completas**, todas de más de un minuto de duración —desde *Para Elisa* y *Canon de Pachelbel* hasta un *Coral Polifónico* diseñado para probar voces por formantes—. Al elegir cada pieza, el sistema carga automáticamente su **instrumento recomendado de Fourier**, aunque también se puede cambiar en vivo por cualquiera de los 47 instrumentos.
>
> Mientras reproduce, vemos el **Piano Roll**, el osciloscopio maestro y abajo las **ondas individuales por nota**, donde cada nota activa muestra su propia onda, su espectro discreto, su entropía y una alerta automática si entra en riesgo de *aliasing*. Además, cualquier partitura se puede exportar a un archivo `.wav` PCM de 16 bits usando `OfflineAudioContext`."

---

## Bloque 6 — Resultados del póster, conclusiones y cierre (11:30 – 13:00 | 1 min 30 s)
**Expositor:** Ambos (Stephan inicia, Gabriel cierra) · *Señalando las secciones 04, 05 y 06 del póster*

**Stephan:**
> "En la columna derecha del póster resumimos nuestros resultados medidos:
> - En la **Figura 1** y la tabla comparativa se confirma cómo la entropía espectral diferencia matemáticamente timbres simples de timbres complejos: desde $0.00\text{ bits}$ en una senoidal hasta $3.00\text{ bits}$ en la Voz A por formantes.
> - En la **Figura 2** se validan las curvas de capacidad de Shannon-Hartley y la ganancia lineal de $+6.02\text{ dB/bit}$ en PCM.
> - Y en la **Figura 3** validamos nuestro clonador YIN + DFT sobre una señal conocida de $220\text{ Hz}$, logrando un error de frecuencia de $0.00\text{ Hz}$ y recuperación exacta de los coeficientes armónicos."

**Gabriel:**
> "En conclusión, logramos integrar en una sola plataforma práctica la síntesis aditiva de Fourier, la modulación analógica, la simulación de canales ruidosos y la clonación de instrumentos reales, cumpliendo el objetivo de hacer audibles y medibles los fundamentos del curso.
>
> En la esquina inferior derecha del póster dejamos el **código QR** que enlaza directamente al repositorio en GitHub con todo el código fuente. Muchas gracias por su atención, quedamos atentos a sus preguntas."

---

## Banco rápido de respuestas para preguntas del jurado

- **¿Por qué usaron 16 armónicos y no más?**  
  Porque 16 armónicos cubren hasta $16 f_0$ (en A4 = 440 Hz llega a 7040 Hz, cubriendo la zona principal de formantes vocales y timbre musical), mantiene una interfaz manipulable en tiempo real y da una entropía máxima limpia de $\log_2(16) = 4.00\text{ bits}$.
- **¿Por qué Voz A tiene más entropía espectral que Diente de sierra si la sierra usa los 16 armónicos?**  
  Porque la entropía de Shannon depende de qué tan *uniforme* sea la distribución de potencia $p_k = A_k^2 / \sum A_j^2$. En la sierra la potencia cae como $1/k^2$ (casi toda la energía queda en $k=1$ y $k=2$), mientras que en Voz A la energía se reparte entre varios picos formantes ($k=3,4,5,9,10$), aumentando la incertidumbre espectral a $3.00\text{ bits}$.
- **¿Cómo funciona el algoritmo YIN en el clonador de micrófono?**  
  Calcula la función de diferencia media acumulativa normalizada sobre retardos $\tau$ para evitar errores de octava típicos de la autocorrelación simple, y aplica interpolación parabólica alrededor del mínimo para estimar $f_0$ con precisión submuestra.
- **¿Qué diferencia hay entre "Repetir grabación en teclado" y "Síntesis de Fourier" al grabar con micrófono?**  
  El primer modo reproduce el buffer PCM grabado variando `playbackRate = f_tecla / f0` (conservando consonantes y transitorios exactos de la voz), mientras que el segundo reconstruye el sonido exclusivamente con los 16 senos y cosenos extraídos por DFT.
