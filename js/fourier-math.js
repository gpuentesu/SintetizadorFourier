/**
 * ============================================================================
 * fourier-math.js — Núcleo Matemático (Fourier y Teoría de la Información)
 * ============================================================================
 * Todas las funciones aquí son puras (sin dependencias externas) para que
 * sean fáciles de estudiar, verificar y explicar en la sustentación.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/**
 * Convierte un código MIDI (0..127) a frecuencia fundamental en Hz.
 * Fórmula estándar (A4 = MIDI 69 = 440 Hz):
 *   f(m) = 440 * 2^((m - 69) / 12)
 */
export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Convierte un código MIDI a nombre musical legible (ej. 60 -> "C4").
 */
export function midiToName(midi) {
  const m = Math.max(0, Math.min(127, Math.round(midi)));
  const octave = Math.floor(m / 12) - 1;
  return `${NOTE_NAMES[m % 12]}${octave}`;
}

/**
 * Convierte un nombre de nota (ej. "C4", "F#5", "Bb3") a código MIDI.
 */
export function nameToMidi(name) {
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(name).trim());
  if (!match) return null;
  const baseMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let semitone = baseMap[match[1].toUpperCase()];
  if (match[2] === '#') semitone += 1;
  if (match[2] === 'b') semitone -= 1;
  const octave = parseInt(match[3], 10);
  const midi = (octave + 1) * 12 + semitone;
  return midi >= 0 && midi <= 127 ? midi : null;
}

/**
 * Calcula los coeficientes de Fourier (a_k para cos, b_k para sin)
 * que utiliza Web Audio API `PeriodicWave`:
 *   x(t) = Σ [ a_k cos(2π k f0 t) + b_k sin(2π k f0 t) ]
 * A partir de la forma amplitud-fase:
 *   A_k sin(2π k f0 t + φ_k) = A_k sin(φ_k) cos(2π k f0 t) + A_k cos(φ_k) sin(2π k f0 t)
 */
export function buildFourierCoefficients(harmonics) {
  const n = harmonics.length;
  const real = new Float32Array(n + 1);
  const imag = new Float32Array(n + 1);
  real[0] = 0; // Sin componente DC
  imag[0] = 0;

  let totalAmp = 0;
  for (let i = 0; i < n; i++) {
    const h = harmonics[i];
    if (h.muted || h.amp <= 0) continue;
    totalAmp += h.amp;
  }
  const norm = totalAmp > 0 ? 1 / totalAmp : 1;

  for (let i = 0; i < n; i++) {
    const k = i + 1;
    const h = harmonics[i];
    if (h.muted || h.amp <= 0) continue;
    const amp = h.amp * norm;
    const phi = (h.phase * Math.PI) / 180;
    real[k] = amp * Math.sin(phi);
    imag[k] = amp * Math.cos(phi);
  }

  return { real, imag };
}

/**
 * Evalúa una forma de onda moduladora elemental en fase rad.
 */
export function evalModWave(type, rad) {
  const norm = ((rad % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const u = norm / (2 * Math.PI);
  switch (type) {
    case 'square':
      return u < 0.5 ? 1 : -1;
    case 'sawtooth':
      return 2 * u - 1;
    case 'triangle':
      return 1 - 4 * Math.abs(u - 0.5);
    case 'sine':
    default:
      return Math.sin(rad);
  }
}

/**
 * Genera muestras discretas de la onda INDIVIDUAL de una nota dada (f0 Hz),
 * aplicando la serie de Fourier configurada, AM, FM, PM, cuantización PCM,
 * submuestreo (Nyquist/Aliasing) y ruido AWGN.
 *
 * Esto permite que CADA nota muestre su propia onda exacta en tiempo real.
 */
export function sampleNoteWaveform(f0, state, sampleCount = 320, cycles = 2.5, timeOffset = 0) {
  const samples = new Float32Array(sampleCount);
  const duration = cycles / Math.max(20, f0);
  const harmonics = state.harmonics;

  // Normalización de amplitud de armónicos activos
  let ampSum = 0;
  for (let i = 0; i < harmonics.length; i++) {
    if (!harmonics[i].muted && harmonics[i].amp > 0) ampSum += harmonics[i].amp;
  }
  const norm = ampSum > 0 ? 1 / ampSum : 1;

  const { am, fm, pm, channel } = state;
  const fmFreq = fm.useRatio ? f0 * fm.ratio : fm.freq;
  const amFreq = am.useRatio ? f0 * am.ratio : am.freq;
  const pmFreq = pm.useRatio ? f0 * pm.ratio : pm.freq;

  // Paso de retención para simular reducción de frecuencia de muestreo (Nyquist)
  const fsNominal = 44100;
  const holdStep = channel.sampleRateEnabled
    ? Math.max(1, Math.round(fsNominal / Math.max(500, channel.sampleRate)))
    : 1;
  const samplesPerHold = Math.max(1, Math.round((holdStep / fsNominal) * (sampleCount / duration)));

  // Niveles de cuantización PCM (2^bits)
  const qLevels = channel.quantizeEnabled ? Math.pow(2, channel.bits) : 0;

  // Desviación estándar del ruido AWGN a partir del SNR en dB
  const noiseSigma = channel.awgnEnabled
    ? Math.sqrt(0.5 / Math.pow(10, channel.snrDb / 10))
    : 0;

  let heldValue = 0;

  for (let i = 0; i < sampleCount; i++) {
    const t = timeOffset + (i / (sampleCount - 1)) * duration;

    // 1. Fase instantánea con modulación FM y PM
    let phaseMod = 0;
    if (fm.enabled && fm.index > 0) {
      phaseMod += fm.index * evalModWave(fm.wave, 2 * Math.PI * fmFreq * t);
    }
    if (pm.enabled && pm.deviation > 0) {
      phaseMod += pm.deviation * evalModWave(pm.wave, 2 * Math.PI * pmFreq * t);
    }

    // 2. Suma de Fourier: Σ A_k sin(2π k f0 t + φ_k + k * phaseMod)
    let y = 0;
    for (let hIdx = 0; hIdx < harmonics.length; hIdx++) {
      const h = harmonics[hIdx];
      if (h.muted || h.amp <= 0) continue;
      const k = hIdx + 1;
      const phi = (h.phase * Math.PI) / 180;
      y += (h.amp * norm) * Math.sin(2 * Math.PI * k * f0 * t + phi + k * phaseMod);
    }

    // 3. Modulación en Amplitud (AM): y(t) * [1 + m * m(t)] / (1 + m)
    if (am.enabled && am.depth > 0) {
      const modSignal = evalModWave(am.wave, 2 * Math.PI * amFreq * t);
      y = (y * (1 + am.depth * modSignal)) / (1 + am.depth);
    }

    // 4. Retención de orden cero (submuestreo / aliasing)
    if (channel.sampleRateEnabled && i % samplesPerHold !== 0) {
      y = heldValue;
    } else {
      heldValue = y;
    }

    // 5. Cuantización PCM uniforme en [-1, 1]
    if (qLevels > 0) {
      const step = 2 / qLevels;
      y = Math.round(y / step) * step;
    }

    // 6. Ruido Blanco Aditivo Gaussiano (AWGN) aproximado con suma uniforme
    if (noiseSigma > 0) {
      const g = (Math.random() + Math.random() + Math.random() - 1.5) * 1.1547;
      y += g * noiseSigma;
    }

    samples[i] = Math.max(-1.25, Math.min(1.25, y));
  }

  return samples;
}

/**
 * Calcula la Entropía Espectral de Shannon (en bits) de la distribución
 * de potencia de los armónicos de Fourier:
 *   H = - Σ p_k log2(p_k),  donde p_k = A_k^2 / Σ A_j^2
 * Una senoide pura tiene H = 0 bits (mínima incertidumbre espectral).
 * Un espectro plano de N armónicos tiene H = log2(N) bits (máxima entropía).
 */
export function computeSpectralEntropy(harmonics) {
  let totalPower = 0;
  const powers = [];
  for (let i = 0; i < harmonics.length; i++) {
    const h = harmonics[i];
    const p = !h.muted && h.amp > 0 ? h.amp * h.amp : 0;
    powers.push(p);
    totalPower += p;
  }
  if (totalPower <= 0) return { bits: 0, normalized: 0, activeCount: 0 };

  let entropy = 0;
  let activeCount = 0;
  for (let i = 0; i < powers.length; i++) {
    if (powers[i] > 0) {
      activeCount++;
      const pk = powers[i] / totalPower;
      entropy -= pk * Math.log2(pk);
    }
  }

  const maxEntropy = Math.log2(harmonics.length);
  return {
    bits: entropy,
    normalized: maxEntropy > 0 ? entropy / maxEntropy : 0,
    activeCount,
  };
}

/**
 * Capacidad de Canal de Shannon-Hartley (bits/s):
 *   C = B * log2(1 + SNR_lineal)
 */
export function computeShannonCapacity(bandwidthHz, snrDb) {
  const snrLinear = Math.pow(10, snrDb / 10);
  return bandwidthHz * Math.log2(1 + snrLinear);
}

/**
 * Relación Señal a Ruido de Cuantización PCM (SQNR en dB):
 *   SQNR ≈ 6.02 * n + 1.76 dB
 */
export function computeSQNR(bits) {
  return 6.02 * bits + 1.76;
}

/**
 * Regla de Carson para el ancho de banda de una señal FM:
 *   BW_FM = 2 * (Δf + fm) = 2 * fm * (β + 1)
 */
export function computeCarsonBandwidth(fmFreqHz, modIndexBeta) {
  return 2 * fmFreqHz * (modIndexBeta + 1);
}

/**
 * Calcula métricas completas de Teoría de la Información para una nota f0 Hz
 * con la configuración actual del sintetizador y canal.
 */
export function computeNoteInfoMetrics(f0, state) {
  const entropy = computeSpectralEntropy(state.harmonics);

  // Armónico más alto activo
  let maxHarmonic = 1;
  for (let i = state.harmonics.length - 1; i >= 0; i--) {
    if (!state.harmonics[i].muted && state.harmonics[i].amp > 0.01) {
      maxHarmonic = i + 1;
      break;
    }
  }

  const highestFreq = f0 * maxHarmonic;
  const nyquistRequired = 2 * highestFreq;
  const currentFs = state.channel.sampleRateEnabled ? state.channel.sampleRate : 44100;
  const aliasingRisk = currentFs < nyquistRequired;

  const channelBw = state.filter.enabled
    ? Math.min(state.filter.cutoff, currentFs / 2)
    : currentFs / 2;
  const effectiveSnr = state.channel.awgnEnabled ? state.channel.snrDb : 60;
  const shannonC = computeShannonCapacity(channelBw, effectiveSnr);
  const sqnr = state.channel.quantizeEnabled ? computeSQNR(state.channel.bits) : computeSQNR(16);

  const fmFreq = state.fm.useRatio ? f0 * state.fm.ratio : state.fm.freq;
  const carsonBw = state.fm.enabled ? computeCarsonBandwidth(fmFreq, state.fm.index) : 0;

  return {
    f0,
    periodMs: 1000 / Math.max(1, f0),
    maxHarmonic,
    highestFreq,
    nyquistRequired,
    currentFs,
    aliasingRisk,
    entropyBits: entropy.bits,
    entropyNorm: entropy.normalized,
    activeHarmonics: entropy.activeCount,
    channelBw,
    shannonCapacityBps: shannonC,
    sqnrDb: sqnr,
    carsonBw,
  };
}
