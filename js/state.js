/**
 * ============================================================================
 * state.js — Estado Compartido Multipágina y Presets de Fourier
 * ============================================================================
 * Como la aplicación NO es un SPA (son páginas HTML independientes),
 * guardamos la configuración del sintetizador en `localStorage` para que
 * cualquier cambio en Modulación o Canal se refleje inmediatamente al
 * navegar al Sintetizador Principal o al Secuenciador de Partituras.
 */

const STORAGE_KEY = 'sintetizador_fourier_state_v1';
export const NUM_HARMONICS = 16;

export function createHarmonicsArray(generatorFn) {
  const arr = [];
  for (let i = 0; i < NUM_HARMONICS; i++) {
    const k = i + 1;
    const { amp = 0, phase = 0, muted = false } = generatorFn(k) || {};
    arr.push({
      k,
      amp: Number(Math.max(0, Math.min(1, amp)).toFixed(3)),
      phase: Math.round(phase),
      muted: Boolean(muted),
    });
  }
  return arr;
}

export const FOURIER_PRESETS = {
  sine: {
    label: 'Senoidal Pura',
    formula: 'x(t) = sin(2π f₀ t)',
    harmonics: () => createHarmonicsArray((k) => ({ amp: k === 1 ? 1 : 0, phase: 0 })),
  },
  square: {
    label: 'Onda Cuadrada',
    formula: 'x(t) = (4/π) Σ_{k impar} (1/k) sin(2π k f₀ t)',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: k % 2 === 1 ? 1 / k : 0,
        phase: 0,
      })),
  },
  sawtooth: {
    label: 'Diente de Sierra',
    formula: 'x(t) = (2/π) Σ_{k=1..N} ((-1)^{k+1}/k) sin(2π k f₀ t)',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: 1 / k,
        phase: k % 2 === 0 ? 180 : 0,
      })),
  },
  triangle: {
    label: 'Onda Triangular',
    formula: 'x(t) = (8/π²) Σ_{k impar} ((-1)^{(k-1)/2}/k²) sin(2π k f₀ t)',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: k % 2 === 1 ? 1 / (k * k) : 0,
        phase: k % 4 === 3 ? 180 : 0,
      })),
  },
  organ: {
    label: 'Órgano Hammond',
    formula: 'Armónicos de barra: k = 1, 2, 3, 4, 6, 8',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.78, 3: 0.55, 4: 0.65, 6: 0.38, 8: 0.45, 12: 0.2 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
  },
  clarinet: {
    label: 'Clarinete (Impares)',
    formula: 'Predominio de armónicos impares con caída suave',
    harmonics: () => {
      const map = { 1: 1.0, 3: 0.75, 5: 0.52, 7: 0.34, 9: 0.22, 11: 0.14, 13: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 4 === 3 ? 35 : 0 }));
    },
  },
  bell: {
    label: 'Campana Metálica',
    formula: 'Armónicos altos realzados con desfases',
    harmonics: () => {
      const map = { 1: 0.9, 2: 0.42, 3: 0.65, 5: 0.48, 7: 0.55, 11: 0.36, 13: 0.28, 15: 0.2 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: (k * 47) % 360 - 180 }));
    },
  },
  formant: {
    label: 'Voz / Formante',
    formula: 'Picos espectrales en k = 1, 4, 5, 9, 10',
    harmonics: () => {
      const map = { 1: 0.85, 2: 0.35, 4: 0.72, 5: 0.82, 6: 0.45, 9: 0.48, 10: 0.52, 11: 0.25 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
  },
};

export function createDefaultState() {
  return {
    preset: 'sawtooth',
    masterGain: 0.38,
    detuneCents: 0,
    octaveShift: 0,
    harmonics: FOURIER_PRESETS.sawtooth.harmonics(),

    adsr: {
      attack: 0.025,
      decay: 0.16,
      sustain: 0.72,
      release: 0.28,
    },

    am: {
      enabled: false,
      wave: 'sine',
      useRatio: false,
      freq: 8,
      ratio: 0.5,
      depth: 0.55,
    },

    fm: {
      enabled: false,
      wave: 'sine',
      useRatio: true,
      freq: 220,
      ratio: 2.0,
      index: 1.8,
    },

    pm: {
      enabled: false,
      wave: 'sine',
      useRatio: true,
      freq: 110,
      ratio: 1.5,
      deviation: 1.2,
    },

    lfo: {
      enabled: false,
      wave: 'sine',
      rate: 5.0,
      depth: 18,
      target: 'pitch', // 'pitch' | 'amp' | 'filter'
    },

    filter: {
      enabled: true,
      type: 'lowpass', // 'lowpass' | 'highpass' | 'bandpass' | 'notch'
      cutoff: 8500,
      q: 1.2,
    },

    channel: {
      awgnEnabled: false,
      snrDb: 22,
      quantizeEnabled: false,
      bits: 6,
      sampleRateEnabled: false,
      sampleRate: 8000,
    },
  };
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object') return target;
  const out = Array.isArray(target) ? [...target] : { ...target };
  for (const key of Object.keys(source)) {
    const srcVal = source[key];
    const tgtVal = target[key];
    if (Array.isArray(srcVal)) {
      out[key] = srcVal.map((item) => (typeof item === 'object' ? { ...item } : item));
    } else if (srcVal && typeof srcVal === 'object' && tgtVal && typeof tgtVal === 'object') {
      out[key] = deepMerge(tgtVal, srcVal);
    } else if (srcVal !== undefined) {
      out[key] = srcVal;
    }
  }
  return out;
}

export function loadState() {
  const fallback = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const merged = deepMerge(fallback, parsed);
    if (!Array.isArray(merged.harmonics) || merged.harmonics.length !== NUM_HARMONICS) {
      merged.harmonics = fallback.harmonics;
    }
    return merged;
  } catch {
    return fallback;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignorar si el almacenamiento está restringido
  }
}

export function resetState() {
  const fresh = createDefaultState();
  saveState(fresh);
  return fresh;
}

export function applyPreset(state, presetKey) {
  const preset = FOURIER_PRESETS[presetKey];
  if (!preset) return state;
  state.preset = presetKey;
  state.harmonics = preset.harmonics();
  saveState(state);
  return state;
}

export function exportStateJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fourier_preset_${state.preset || 'custom'}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
