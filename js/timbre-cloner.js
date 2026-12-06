/**
 * timbre-cloner.js — Grabación por micrófono y análisis de Fourier para copiar voz o instrumentos
 *
 * Implementa:
 *  - Construcción de AudioBuffer limpio desde chunks PCM del micrófono
 *  - Recorte automático de silencio inicial/final, normalización y fades anti-clic
 *  - Detección de frecuencia fundamental f0 con algoritmo YIN + interpolación parabólica
 *  - Extracción exacta de 16 armónicos de Fourier (amplitud A_k y fase φ_k)
 *  - Estimación de envolvente ADSR y puntos de bucle para sostener la nota
 */

import { NUM_HARMONICS } from './state.js';
import { midiToName } from './fourier-math.js';

export function freqToMidi(freq) {
  if (!freq || freq <= 0) return 60;
  return Math.max(24, Math.min(108, Math.round(69 + 12 * Math.log2(freq / 440))));
}

export function computeRms(samples, start = 0, length = samples.length) {
  const end = Math.min(samples.length, start + length);
  if (end <= start) return 0;
  let sum = 0;
  for (let i = start; i < end; i++) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / (end - start));
}

/**
 * Recorta silencios al inicio y final, normaliza amplitud pico a ~0.92 y aplica
 * pequeños fades suaves para que la muestra responda al instante sin clics al tocar teclas.
 */
export function trimAndNormalizeSamples(rawSamples, sampleRate) {
  if (!rawSamples || rawSamples.length === 0) {
    return new Float32Array(0);
  }

  let peak = 0;
  for (let i = 0; i < rawSamples.length; i++) {
    const a = Math.abs(rawSamples[i]);
    if (a > peak) peak = a;
  }

  if (peak < 0.004) {
    return new Float32Array(0);
  }

  const startThresh = peak * 0.06;
  const endThresh = peak * 0.03;

  let startIdx = 0;
  for (let i = 0; i < rawSamples.length; i++) {
    if (Math.abs(rawSamples[i]) >= startThresh) {
      startIdx = Math.max(0, i - Math.floor(sampleRate * 0.008));
      break;
    }
  }

  let endIdx = rawSamples.length - 1;
  for (let i = rawSamples.length - 1; i > startIdx; i--) {
    if (Math.abs(rawSamples[i]) >= endThresh) {
      endIdx = Math.min(rawSamples.length - 1, i + Math.floor(sampleRate * 0.025));
      break;
    }
  }

  const len = Math.max(1, endIdx - startIdx + 1);
  const out = new Float32Array(len);
  const gain = 0.92 / peak;
  for (let i = 0; i < len; i++) {
    out[i] = rawSamples[startIdx + i] * gain;
  }

  // Fades cortos anti-clic (4 ms inicio, 12 ms final)
  const fadeIn = Math.min(Math.floor(sampleRate * 0.004), Math.floor(len / 4));
  for (let i = 0; i < fadeIn; i++) {
    out[i] *= i / fadeIn;
  }
  const fadeOut = Math.min(Math.floor(sampleRate * 0.012), Math.floor(len / 3));
  for (let i = 0; i < fadeOut; i++) {
    out[len - 1 - i] *= i / fadeOut;
  }

  return out;
}

/**
 * Construye un AudioBuffer mono limpio y recortado a partir de chunks Float32 grabados del micrófono.
 */
export function buildCleanAudioBufferFromChunks(ctx, chunks, sampleRate) {
  let total = 0;
  for (const ch of chunks) total += ch.length;
  if (total === 0) return null;

  const merged = new Float32Array(total);
  let offset = 0;
  for (const ch of chunks) {
    merged.set(ch, offset);
    offset += ch.length;
  }

  const cleaned = trimAndNormalizeSamples(merged, sampleRate);
  if (cleaned.length < Math.floor(sampleRate * 0.04)) return null;

  const buffer = ctx.createBuffer(1, cleaned.length, sampleRate);
  buffer.getChannelData(0).set(cleaned);
  return buffer;
}

/**
 * Construye un AudioBuffer limpio a partir de un AudioBuffer cargado desde archivo.
 */
export function normalizeAudioBuffer(ctx, audioBuffer) {
  const sr = audioBuffer.sampleRate;
  const raw = audioBuffer.getChannelData(0);
  const cleaned = trimAndNormalizeSamples(raw, sr);
  if (cleaned.length < Math.floor(sr * 0.04)) return audioBuffer;

  const buffer = ctx.createBuffer(1, cleaned.length, sr);
  buffer.getChannelData(0).set(cleaned);
  return buffer;
}

/**
 * Detecta la frecuencia fundamental f0 (Hz) usando el algoritmo YIN simplificado
 * (Cumulative Mean Normalized Difference Function + interpolación parabólica).
 */
export function detectFundamentalFreq(samples, sampleRate, minFreq = 65, maxFreq = 1200) {
  const rms = computeRms(samples);
  if (rms < 0.008) return null;

  const maxLag = Math.min(Math.floor(sampleRate / minFreq), Math.floor(samples.length / 2) - 1);
  const minLag = Math.max(8, Math.floor(sampleRate / maxFreq));
  if (maxLag <= minLag) return null;

  const winSize = Math.min(samples.length - maxLag, 2048);
  if (winSize < 256) return null;

  let mean = 0;
  for (let i = 0; i < winSize + maxLag; i++) mean += samples[i];
  mean /= winSize + maxLag;

  const buf = new Float32Array(winSize + maxLag);
  for (let i = 0; i < buf.length; i++) buf[i] = samples[i] - mean;

  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let j = 0; j < winSize; j++) {
      const d = buf[j] - buf[j + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  const cmndf = new Float32Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  const threshold = 0.22;
  let bestTau = -1;
  for (let tau = minLag; tau < maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 < maxLag && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  if (bestTau === -1) {
    let minVal = Infinity;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (cmndf[tau] < minVal) {
        minVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (minVal > 0.58) return null;
  }

  let betterTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmndf[bestTau - 1];
    const s1 = cmndf[bestTau];
    const s2 = cmndf[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      betterTau = bestTau + (s2 - s0) / denom;
    }
  }

  const freq = sampleRate / betterTau;
  if (freq < minFreq || freq > maxFreq || !Number.isFinite(freq)) return null;
  return freq;
}

/**
 * Extrae los 16 armónicos de Fourier (amplitud normalizada A_k y fase φ_k en grados)
 * mediante proyección DFT con ventana de Hann sobre la frecuencia fundamental f0.
 */
export function extractFourierHarmonics(samples, sampleRate, f0, numHarmonics = NUM_HARMONICS) {
  const n = Math.min(samples.length, 4096);
  const start = Math.max(0, Math.floor((samples.length - n) / 2));

  const windowed = new Float32Array(n);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += samples[start + i];
  mean /= n;

  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    windowed[i] = (samples[start + i] - mean) * w;
  }

  const rawAmps = new Float32Array(numHarmonics);
  const rawPhases = new Int16Array(numHarmonics);
  const nyquist = sampleRate * 0.48;

  for (let i = 0; i < numHarmonics; i++) {
    const k = i + 1;
    const baseFreq = k * f0;
    if (baseFreq >= nyquist) {
      rawAmps[i] = 0;
      rawPhases[i] = 0;
      continue;
    }

    let bestMag = 0;
    let bestRe = 0;
    let bestIm = 0;
    const offsets = [-0.008, 0, 0.008];

    for (const delta of offsets) {
      const f = baseFreq * (1 + delta);
      const omega = (2 * Math.PI * f) / sampleRate;
      let re = 0;
      let im = 0;
      for (let t = 0; t < n; t++) {
        const angle = omega * t;
        re += windowed[t] * Math.cos(angle);
        im += windowed[t] * Math.sin(angle);
      }
      const mag = Math.hypot(re, im);
      if (mag > bestMag) {
        bestMag = mag;
        bestRe = re;
        bestIm = im;
      }
    }

    rawAmps[i] = bestMag;
    rawPhases[i] = Math.round((Math.atan2(bestRe, bestIm) * 180) / Math.PI);
  }

  let maxAmp = 0;
  for (let i = 0; i < numHarmonics; i++) {
    if (rawAmps[i] > maxAmp) maxAmp = rawAmps[i];
  }
  if (maxAmp <= 0) {
    return Array.from({ length: numHarmonics }, (_, i) => ({
      k: i + 1,
      amp: i === 0 ? 1 : 0,
      phase: 0,
      muted: false,
    }));
  }

  const harmonics = [];
  for (let i = 0; i < numHarmonics; i++) {
    const norm = rawAmps[i] / maxAmp;
    const cleanAmp = norm < 0.025 && i > 0 ? 0 : Number(norm.toFixed(3));
    harmonics.push({
      k: i + 1,
      amp: cleanAmp,
      phase: cleanAmp > 0 ? rawPhases[i] : 0,
      muted: false,
    });
  }

  return harmonics;
}

/**
 * Estima una envolvente ADSR realista a partir de un audio completo grabado o cargado.
 */
export function estimateEnvelopeADSR(samples, sampleRate) {
  const frameSize = Math.max(128, Math.floor(sampleRate * 0.01));
  const numFrames = Math.floor(samples.length / frameSize);
  if (numFrames < 5) {
    return { attack: 0.012, decay: 0.22, sustain: 0.78, release: 0.28 };
  }

  const env = new Float32Array(numFrames);
  let peakVal = 0;
  let peakIdx = 0;
  for (let i = 0; i < numFrames; i++) {
    const rms = computeRms(samples, i * frameSize, frameSize);
    env[i] = rms;
    if (rms > peakVal) {
      peakVal = rms;
      peakIdx = i;
    }
  }

  if (peakVal <= 0.005) {
    return { attack: 0.012, decay: 0.22, sustain: 0.78, release: 0.28 };
  }

  let onsetIdx = 0;
  for (let i = 0; i <= peakIdx; i++) {
    if (env[i] >= peakVal * 0.1) {
      onsetIdx = i;
      break;
    }
  }

  let endIdx = numFrames - 1;
  for (let i = numFrames - 1; i >= peakIdx; i--) {
    if (env[i] >= peakVal * 0.08) {
      endIdx = i;
      break;
    }
  }

  const attackSec = Math.max(0.005, Math.min(0.45, (peakIdx - onsetIdx) * 0.01));
  const afterPeakFrames = Math.max(1, endIdx - peakIdx);

  const midStart = peakIdx + Math.floor(afterPeakFrames * 0.3);
  const midEnd = Math.min(endIdx, peakIdx + Math.floor(afterPeakFrames * 0.7));
  let midSum = 0;
  let midCount = 0;
  for (let i = midStart; i <= midEnd; i++) {
    midSum += env[i];
    midCount++;
  }
  const sustainRatio =
    midCount > 0 ? Math.max(0.15, Math.min(0.95, midSum / midCount / peakVal)) : 0.65;
  const decaySec = Math.max(0.06, Math.min(1.0, afterPeakFrames * 0.01 * 0.4));
  const releaseSec = Math.max(0.1, Math.min(1.2, afterPeakFrames * 0.01 * 0.3));

  return {
    attack: Number(attackSec.toFixed(3)),
    decay: Number(decaySec.toFixed(3)),
    sustain: Number(sustainRatio.toFixed(2)),
    release: Number(releaseSec.toFixed(3)),
  };
}

/**
 * Encuentra puntos de bucle (loopStart, loopEnd) sobre cruces ascendentes por cero
 * en la zona central estable de la muestra para sostener notas suavemente.
 */
export function computeZeroCrossLoopPoints(samples, sampleRate) {
  const dur = samples.length / sampleRate;
  if (dur < 0.22) {
    return { loopStart: 0, loopEnd: dur };
  }

  const findZeroCross = (targetIdx, radius = 800) => {
    const lo = Math.max(1, targetIdx - radius);
    const hi = Math.min(samples.length - 1, targetIdx + radius);
    let best = targetIdx;
    let bestDist = Infinity;
    for (let i = lo; i < hi; i++) {
      if (samples[i - 1] <= 0 && samples[i] > 0) {
        const d = Math.abs(i - targetIdx);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      }
    }
    return best / sampleRate;
  };

  const loopStart = findZeroCross(Math.floor(samples.length * 0.25));
  const loopEnd = findZeroCross(Math.floor(samples.length * 0.78));
  if (loopEnd <= loopStart + 0.08) {
    return { loopStart: dur * 0.2, loopEnd: dur * 0.8 };
  }
  return { loopStart, loopEnd };
}

/**
 * Analiza un AudioBuffer completo (grabado del micrófono o cargado de archivo):
 * detecta f0 (con respaldo en C4 = 261.63 Hz si es voz hablada/percusiva),
 * extrae los 16 armónicos de Fourier, estima ADSR y calcula puntos de bucle.
 */
export function analyzeAudioBufferToFourier(audioBuffer) {
  const sampleRate = audioBuffer.sampleRate;
  const channelData = audioBuffer.getChannelData(0);

  const winLen = Math.min(4096, channelData.length);
  const hop = 512;
  let bestStart = 0;
  let bestRms = 0;

  for (let start = 0; start + winLen <= channelData.length; start += hop) {
    const rms = computeRms(channelData, start, winLen);
    if (rms > bestRms) {
      bestRms = rms;
      bestStart = start;
    }
  }

  if (bestRms < 0.006) {
    throw new Error('El audio es demasiado silencioso para copiar.');
  }

  const steadyStart = Math.min(
    Math.max(0, channelData.length - winLen),
    bestStart + Math.floor(sampleRate * 0.025)
  );
  const segment = channelData.subarray(steadyStart, steadyStart + winLen);

  let f0 = detectFundamentalFreq(segment, sampleRate);
  let pitchDetected = true;
  if (!f0) {
    // Respaldo a C4 para voz hablada o sonidos percusivos, permitiendo tocarlos igual en el teclado
    f0 = 261.63;
    pitchDetected = false;
  }

  const harmonics = extractFourierHarmonics(segment, sampleRate, f0, NUM_HARMONICS);
  const adsr = estimateEnvelopeADSR(channelData, sampleRate);
  const midi = freqToMidi(f0);
  const loopPoints = computeZeroCrossLoopPoints(channelData, sampleRate);

  return {
    f0,
    pitchDetected,
    midi,
    noteName: midiToName(midi),
    harmonics,
    adsr,
    sampleRate,
    duration: audioBuffer.duration,
    loopStart: loopPoints.loopStart,
    loopEnd: loopPoints.loopEnd,
  };
}

/**
 * Analiza un fragmento de muestras en vivo del micrófono.
 */
export function analyzeLiveFrameToFourier(samples, sampleRate) {
  const f0 = detectFundamentalFreq(samples, sampleRate);
  if (!f0) return null;
  const harmonics = extractFourierHarmonics(samples, sampleRate, f0, NUM_HARMONICS);
  const midi = freqToMidi(f0);
  return {
    f0,
    pitchDetected: true,
    midi,
    noteName: midiToName(midi),
    harmonics,
  };
}
