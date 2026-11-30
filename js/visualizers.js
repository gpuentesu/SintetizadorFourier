/**
 * ============================================================================
 * visualizers.js — Visualizadores HiDPI en Canvas (Osciloscopio, FFT, Notas)
 * ============================================================================
 */

import { sampleNoteWaveform, computeShannonCapacity, midiToName } from './fourier-math.js';

function prepareCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(10, Math.floor(rect.width));
  const h = Math.max(10, Math.floor(rect.height));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function drawGrid(ctx, w, h, cols = 8, rows = 4) {
  ctx.fillStyle = '#050912';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < cols; i++) {
    const x = (w * i) / cols;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let j = 1; j < rows; j++) {
    const y = (h * j) / rows;
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // Eje central Y = 0
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
}

/**
 * Osciloscopio maestro en tiempo real.
 * Cuando suena una sola nota sostenida, muestra exactamente 1 periodo completo (T = 1/f0).
 * Si suenan varias notas, muestra la superposición polifónica.
 * Si no hay audio sonando, dibuja 1 periodo de la onda teórica de Fourier.
 */
export function drawMasterOscilloscope(
  canvas,
  timeData,
  state,
  animTime = 0,
  options = null
) {
  const { ctx, w, h } = prepareCanvas(canvas);
  drawGrid(ctx, w, h, 10, 4);

  let hasSignal = false;
  let peakAbs = 0;
  if (timeData) {
    for (let i = 0; i < timeData.length; i++) {
      const a = Math.abs(timeData[i]);
      if (a > peakAbs) peakAbs = a;
      if (a > 0.002) hasSignal = true;
    }
  }

  const activeNotes = options?.activeNotes || [];
  const sampleRate = options?.sampleRate || 44100;
  const singleNote = activeNotes.length === 1 ? activeNotes[0] : null;

  if (hasSignal && timeData) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(56, 189, 248, 0.5)';
    ctx.shadowBlur = 8;

    if (singleNote && singleNote.freq > 20) {
      // Exactamente 1 periodo completo de la nota sostenida: T = fs / f0 muestras
      const periodSamples = sampleRate / singleNote.freq;
      const searchEnd = Math.min(
        timeData.length - Math.ceil(periodSamples) - 2,
        Math.ceil(periodSamples * 1.5)
      );

      // Buscar el cruce ascendente por cero con mayor pendiente para un disparo estable
      let bestIdx = 1;
      let bestSlope = -1;
      for (let i = 1; i < Math.max(2, searchEnd); i++) {
        if (timeData[i - 1] <= 0 && timeData[i] > 0) {
          const slope = timeData[i] - timeData[i - 1];
          if (slope > bestSlope) {
            bestSlope = slope;
            bestIdx = i;
          }
        }
      }

      const v0 = timeData[bestIdx - 1];
      const v1 = timeData[bestIdx];
      const frac = v1 !== v0 ? Math.max(0, Math.min(1, -v0 / (v1 - v0))) : 0;
      const startPos = bestIdx - 1 + frac;

      const drawPoints = 240;
      const ampScale = (h * 0.4) / Math.max(0.18, peakAbs);

      ctx.beginPath();
      for (let p = 0; p < drawPoints; p++) {
        const pos = startPos + (p / (drawPoints - 1)) * periodSamples;
        const idx = Math.floor(pos);
        const f = pos - idx;
        const sA = timeData[Math.min(timeData.length - 1, Math.max(0, idx))];
        const sB = timeData[Math.min(timeData.length - 1, Math.max(0, idx + 1))];
        const val = sA + (sB - sA) * f;
        const x = (p / (drawPoints - 1)) * w;
        const y = h / 2 - val * ampScale;
        if (p === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      const periodMs = 1000 / singleNote.freq;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(
        `1 periodo · T = ${periodMs.toFixed(2)} ms · ${singleNote.name} · ${singleNote.freq.toFixed(1)} Hz`,
        10,
        h - 10
      );
      return;
    }

    // Superposición polifónica (2 o más notas)
    let trigger = 0;
    for (let i = 1; i < timeData.length / 2; i++) {
      if (timeData[i - 1] <= 0 && timeData[i] > 0) {
        trigger = i;
        break;
      }
    }
    const viewLen = Math.min(768, timeData.length - trigger);
    ctx.beginPath();
    for (let i = 0; i < viewLen; i++) {
      const x = (i / (viewLen - 1)) * w;
      const y = h / 2 - timeData[trigger + i] * (h * 0.42);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    // Vista previa teórica de 1 periodo de la serie de Fourier actual
    const preview = sampleNoteWaveform(261.63, state, 240, 1.0, 0);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i < preview.length; i++) {
      const x = (i / (preview.length - 1)) * w;
      const y = h / 2 - preview[i] * (h * 0.38);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText('1 periodo de Fourier — toca una tecla', 10, h - 10);
  }
}

/**
 * Espectro FFT maestro en tiempo real (escala hasta 8 kHz para claridad musical).
 */
export function drawMasterSpectrum(canvas, freqData, sampleRate = 44100, harmonics = null) {
  const { ctx, w, h } = prepareCanvas(canvas);
  drawGrid(ctx, w, h, 8, 4);

  const maxFreqDisplay = 8000;
  let hasEnergy = false;
  if (freqData) {
    for (let i = 0; i < freqData.length; i++) {
      if (freqData[i] > 4) {
        hasEnergy = true;
        break;
      }
    }
  }

  if (hasEnergy && freqData) {
    const nyquist = sampleRate / 2;
    const maxBin = Math.min(freqData.length - 1, Math.floor((maxFreqDisplay / nyquist) * freqData.length));
    const grad = ctx.createLinearGradient(0, h, 0, 0);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.55, '#34d399');
    grad.addColorStop(1, '#fbbf24');

    const barW = Math.max(2, w / Math.max(1, maxBin));
    ctx.fillStyle = grad;
    for (let i = 1; i < maxBin; i++) {
      const mag = freqData[i] / 255;
      const barH = mag * (h - 22);
      const x = (i / maxBin) * w;
      ctx.fillRect(x, h - 16 - barH, Math.max(1.5, barW - 0.6), barH);
    }
  } else if (harmonics) {
    // Espectro teórico de los 16 armónicos cuando está en reposo
    const padX = 24;
    const usableW = w - padX * 2;
    const slotW = usableW / harmonics.length;
    for (let i = 0; i < harmonics.length; i++) {
      const hm = harmonics[i];
      const amp = hm.muted ? 0 : hm.amp;
      const barH = amp * (h - 36);
      const x = padX + i * slotW + slotW * 0.18;
      ctx.fillStyle = hm.muted ? 'rgba(100,116,139,0.25)' : 'rgba(52, 211, 153, 0.72)';
      ctx.fillRect(x, h - 18 - barH, slotW * 0.64, barH);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(`k${i + 1}`, x + 1, h - 5);
    }
    return;
  }

  // Etiquetas de frecuencia
  ctx.fillStyle = '#64748b';
  ctx.font = '10px ui-monospace, monospace';
  const marks = [500, 1000, 2000, 4000, 6000, 8000];
  for (const f of marks) {
    const x = (f / maxFreqDisplay) * w;
    ctx.fillText(f >= 1000 ? `${f / 1000}k` : `${f}`, Math.min(w - 22, Math.max(4, x - 10)), h - 4);
  }
}

/**
 * Dibuja la onda INDIVIDUAL y el espectro armónico INDIVIDUAL de una nota específica.
 */
export function drawIndividualNoteWaves(waveCanvas, specCanvas, f0, state, animTime = 0) {
  // 1. Forma de onda en el dominio del tiempo de esta nota
  if (waveCanvas) {
    const { ctx, w, h } = prepareCanvas(waveCanvas);
    drawGrid(ctx, w, h, 6, 2);

    const samples = sampleNoteWaveform(f0, state, 220, 1.0, 0);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.9;
    ctx.shadowColor = 'rgba(52, 211, 153, 0.45)';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const x = (i / (samples.length - 1)) * w;
      const y = h / 2 - samples[i] * (h * 0.4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '9px ui-monospace, monospace';
    ctx.fillText('x(t)', 5, 11);
  }

  // 2. Espectro armónico discreto de esta nota (f0, 2f0, 3f0...)
  if (specCanvas) {
    const { ctx, w, h } = prepareCanvas(specCanvas);
    drawGrid(ctx, w, h, 4, 2);

    const harmonics = state.harmonics;
    const slotW = (w - 12) / harmonics.length;
    for (let i = 0; i < harmonics.length; i++) {
      const hm = harmonics[i];
      const amp = hm.muted ? 0 : hm.amp;
      const barH = amp * (h - 20);
      const x = 6 + i * slotW;
      ctx.fillStyle = i === 0 ? '#38bdf8' : '#a78bfa';
      ctx.fillRect(x + 1, h - 12 - barH, Math.max(2, slotW - 2), barH);
    }

    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '9px ui-monospace, monospace';
    ctx.fillText(`f₀=${Math.round(f0)}Hz`, 5, 11);
    ctx.fillText(`${Math.round(f0 * 16)}Hz`, Math.max(48, w - 42), h - 3);
  }
}

/**
 * Dibuja la curva envolvente ADSR interactiva.
 */
export function drawAdsrEnvelope(canvas, adsr) {
  const { ctx, w, h } = prepareCanvas(canvas);
  drawGrid(ctx, w, h, 8, 4);

  const pad = 16;
  const usableW = w - pad * 2;
  const usableH = h - pad * 2;
  const totalT = Math.max(0.2, adsr.attack + adsr.decay + 0.4 + adsr.release);

  const x0 = pad;
  const xA = x0 + (adsr.attack / totalT) * usableW;
  const xD = xA + (adsr.decay / totalT) * usableW;
  const xS = xD + (0.4 / totalT) * usableW;
  const xR = xS + (adsr.release / totalT) * usableW;

  const yBottom = h - pad;
  const yTop = pad;
  const ySus = yBottom - adsr.sustain * usableH;

  // Relleno translúcido
  ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.beginPath();
  ctx.moveTo(x0, yBottom);
  ctx.lineTo(xA, yTop);
  ctx.lineTo(xD, ySus);
  ctx.lineTo(xS, ySus);
  ctx.lineTo(xR, yBottom);
  ctx.closePath();
  ctx.fill();

  // Línea de contorno
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x0, yBottom);
  ctx.lineTo(xA, yTop);
  ctx.lineTo(xD, ySus);
  ctx.lineTo(xS, ySus);
  ctx.lineTo(xR, yBottom);
  ctx.stroke();

  // Puntos clave
  const pts = [
    [xA, yTop, 'A'],
    [xD, ySus, 'D'],
    [xS, ySus, 'S'],
    [xR, yBottom, 'R'],
  ];
  ctx.font = '11px ui-monospace, monospace';
  for (const [px, py, lbl] of pts) {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(lbl, px - 4, Math.max(12, py - 7));
  }
}

/**
 * Curva de Capacidad de Canal de Shannon-Hartley: C = B log2(1 + SNR)
 */
export function drawShannonCurve(canvas, bandwidthHz, currentSnrDb) {
  const { ctx, w, h } = prepareCanvas(canvas);
  drawGrid(ctx, w, h, 6, 4);

  const padL = 42;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxSnr = 60;
  const maxC = Math.max(1000, computeShannonCapacity(bandwidthHz, maxSnr));

  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let snr = 0; snr <= maxSnr; snr += 1) {
    const c = computeShannonCapacity(bandwidthHz, snr);
    const x = padL + (snr / maxSnr) * plotW;
    const y = padT + plotH - (c / maxC) * plotH;
    if (snr === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Punto actual de operación
  const curC = computeShannonCapacity(bandwidthHz, currentSnrDb);
  const cx = padL + (Math.max(0, Math.min(maxSnr, currentSnrDb)) / maxSnr) * plotW;
  const cy = padT + plotH - (curC / maxC) * plotH;

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(cx, padT + plotH);
  ctx.lineTo(cx, cy);
  ctx.lineTo(padL, cy);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillText(`${(maxC / 1000).toFixed(0)} kbps`, 4, padT + 8);
  ctx.fillText('0 dB', padL, h - 6);
  ctx.fillText('30 dB', padL + plotW * 0.47, h - 6);
  ctx.fillText('60 dB', padL + plotW - 28, h - 6);
}

/**
 * Visualizador de Piano Roll para secuencias MIDI / Partituras.
 */
export function drawPianoRoll(canvas, events, currentTime = 0, totalDuration = 1, activeKeys = new Set()) {
  const { ctx, w, h } = prepareCanvas(canvas);
  drawGrid(ctx, w, h, 12, 6);

  if (!events || events.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '12px ui-monospace, monospace';
    ctx.fillText('Carga un archivo MIDI / partitura o elige un ejemplo para ver el Piano Roll', 14, h / 2);
    return;
  }

  let minMidi = 127;
  let maxMidi = 0;
  for (const ev of events) {
    if (ev.midi < minMidi) minMidi = ev.midi;
    if (ev.midi > maxMidi) maxMidi = ev.midi;
  }
  minMidi = Math.max(0, minMidi - 2);
  maxMidi = Math.min(127, maxMidi + 2);
  const midiSpan = Math.max(12, maxMidi - minMidi + 1);

  const padL = 38;
  const plotW = w - padL - 10;
  const dur = Math.max(0.5, totalDuration);
  const rowH = Math.max(5, (h - 14) / midiSpan);

  // Etiquetas de notas a la izquierda
  ctx.fillStyle = '#64748b';
  ctx.font = '9px ui-monospace, monospace';
  for (let m = minMidi; m <= maxMidi; m += Math.max(1, Math.round(midiSpan / 6))) {
    const y = h - 8 - ((m - minMidi) / midiSpan) * (h - 16);
    ctx.fillText(midiToName(m), 4, y);
  }

  // Barras de notas
  for (const ev of events) {
    const x = padL + (ev.start / dur) * plotW;
    const nw = Math.max(4, (ev.duration / dur) * plotW);
    const y = h - 8 - ((ev.midi - minMidi + 1) / midiSpan) * (h - 16);
    const isPlaying = currentTime >= ev.start && currentTime <= ev.start + ev.duration;

    ctx.fillStyle = isPlaying ? '#34d399' : activeKeys.has(ev.midi) ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(x, y, nw, Math.max(4, rowH - 1.5));
  }

  // Cabezal de reproducción (playhead)
  const px = padL + (Math.min(dur, currentTime) / dur) * plotW;
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, 0);
  ctx.lineTo(px, h);
  ctx.stroke();
}
