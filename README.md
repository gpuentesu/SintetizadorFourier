# Sintetizador de Fourier — Teoría de la Información y Sistemas de Comunicación

Aplicación web **multipágina** (HTML, CSS y JavaScript puro con módulos ES y Web Audio API, sin frameworks ni dependencias externas) diseñada para visualizar, modular y analizar señales construidas mediante **Series de Fourier**.

## Páginas del Proyecto

1. **`index.html` — Sintetizador Principal**
   - Banco de **16 armónicos** de Fourier con control independiente de amplitud ($A_k$), fase ($\varphi_k$) y silencio por armónico.
   - Presets matemáticos (Senoidal, Cuadrada, Diente de Sierra, Triangular, Órgano, Clarinete, Campana, Formante) + exportación/importación `.json`.
   - **Osciloscopio Maestro** y **Analizador Espectral FFT** en tiempo real.
   - **Ondas Individuales por Nota**: cada nota que suena (o se fija para comparar) muestra su propia onda $x(t)$, su espectro discreto $(f_0 \dots 16f_0)$, código MIDI, frecuencia fundamental, periodo, entropía espectral $H$ y estado de Nyquist.
   - Teclado polifónico interactivo (ratón, táctil y teclado de PC).

2. **`pages/modulacion.html` — Modulación y Canal de Comunicación**
   - Envolvente temporal **ADSR** con gráfica interactiva.
   - Modulaciones **AM**, **FM** (con Ancho de Banda de Carson) y **PM**.
   - **LFO Global** (Vibrato, Trémolo, Wah) y **Filtro Biquad** (LPF, HPF, BPF, Notch).
   - **Simulador de Canal**: Ruido **AWGN** ($SNR$ en dB), **Cuantización PCM** ($SQNR \approx 6.02n + 1.76\text{ dB}$), **Submuestreo** (Teorema de Nyquist / Aliasing) y curva en vivo de **Capacidad de Canal de Shannon-Hartley** ($C = B\log_2(1 + SNR)$).

3. **`pages/partituras.html` — Partituras y Códigos MIDI**
   - Carga de archivos binarios `.mid / .midi`, códigos MIDI en `.txt / .csv / .json` y partituras en notación `.abc`.
   - Editor directo, **Piano Roll** en tiempo real, **ondas individuales** de las notas activas durante la reproducción, tabla de eventos MIDI y exportación a audio **`.wav`**.
   - Incluye archivos de prueba en la carpeta `examples/`.

4. **`pages/teoria.html` — Guía Teórica y Sustentación**
   - Resumen de todas las fórmulas y su correspondencia exacta con los módulos del código fuente.

## Cómo Ejecutar Localmente

Al usar módulos ES (`type="module"`), abre el proyecto con un servidor HTTP estático local (por ejemplo, Python):

```bash
cd SintetizadorFourier
python3 -m http.server 8000
```

Luego abre en tu navegador: `http://localhost:8000`
