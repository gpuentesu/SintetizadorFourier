# Sintetizador de Fourier — Teoría de la Información y Sistemas de Comunicación

Aplicación web **multipágina** (HTML, CSS y JavaScript puro con módulos ES y Web Audio API, sin frameworks ni dependencias externas) diseñada para visualizar, modular y analizar señales construidas mediante **Series de Fourier**.

## Páginas del Proyecto

1. **`sintetizador.html` — Sintetizador Principal**
   - Teclado sintetizador polifónico y monofónico con octavas, sustain, acordes automáticos, arpegiador, portamento, unísono, filtro, vibrato y envolvente ADSR.
   - Librería de instrumentos generados como sumas de armónicos de Fourier: guitarras, bajo, violín, arpa, piano, piano eléctrico, órgano, campana, marimba, flauta, clarinete, trompeta, saxofón, voces humanas por formantes, coro y ondas base.
   - Banco de **16 armónicos** de Fourier con control independiente de amplitud ($A_k$), fase ($\varphi_k$), silencio y herramientas rápidas.
   - **Osciloscopio**, **Analizador Espectral FFT** y **Ondas por Nota** en tiempo real.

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
py -m http.server 8000          # Windows
python3 -m http.server 8000     # macOS o Linux
```

Luego abre en tu navegador: `http://localhost:8000/sintetizador.html`

## Validación numérica

Las cifras del informe final se reproducen con los mismos módulos de la aplicación (requiere Node.js 18 o superior):

```bash
node scripts/validacion.mjs
```

El resultado se guarda en `docs/informe/datos_validacion.json`.

## Documentación

- [`docs/informe_final.md`](docs/informe_final.md) y [`docs/informe_final.pdf`](docs/informe_final.pdf): informe final del proyecto.
- [`docs/presentacion/`](docs/presentacion/): diapositivas de la sustentación y notas para exponer.
- [`docs/poster_tisc_a1.pdf`](docs/poster_tisc_a1.pdf): póster académico A1.
- [`docs/informe_avance_proyecto.md`](docs/informe_avance_proyecto.md): preinforme de avance.
- [`docs/estructura_presentacion_proyecto.md`](docs/estructura_presentacion_proyecto.md) y [`docs/taller_tisc_resuelto.md`](docs/taller_tisc_resuelto.md): material de apoyo.
