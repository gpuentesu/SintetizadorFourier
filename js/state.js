/**
 * state.js — Estado compartido entre páginas y librería de instrumentos por Series de Fourier
 */

const STORAGE_KEY = 'sintetizador_fourier_state_v3';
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

export const INSTRUMENT_CATEGORIES = [
  { id: 'cuerdas', label: 'Cuerdas y guitarras' },
  { id: 'teclas', label: 'Teclas' },
  { id: 'maderas', label: 'Vientos madera' },
  { id: 'metales', label: 'Metales' },
  { id: 'voces', label: 'Voces y coros' },
  { id: 'percusion', label: 'Percusión melódica' },
  { id: 'ondas', label: 'Sintetizador y ondas' },
];

export const FOURIER_PRESETS = {
  // ---------------- Cuerdas y guitarras ----------------
  acoustic_guitar: {
    label: 'Guitarra acústica',
    category: 'cuerdas',
    formula: 'Cuerda pulsada con caída armónica natural',
    harmonics: () => {
      const p = 0.22;
      return createHarmonicsArray((k) => {
        const raw = Math.abs(Math.sin(k * Math.PI * p)) / Math.pow(k, 1.05);
        const amp = k === 1 ? 1.0 : k === 2 ? 0.78 : Math.min(1, raw * 1.45);
        return { amp, phase: k % 3 === 0 ? 25 : 0 };
      });
    },
    adsr: { attack: 0.006, decay: 0.42, sustain: 0.16, release: 0.45 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5200, q: 0.9 },
    synth: { unison: 0.12, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  classical_guitar: {
    label: 'Guitarra clásica',
    category: 'cuerdas',
    formula: 'Cuerda de nylon con armónicos suaves y cálidos',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.72, 3: 0.48, 4: 0.28, 5: 0.16, 6: 0.09, 7: 0.05 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.008, decay: 0.46, sustain: 0.14, release: 0.52 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3400, q: 0.8 },
    synth: { unison: 0.08, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  electric_guitar_clean: {
    label: 'Guitarra eléctrica limpia',
    category: 'cuerdas',
    formula: 'Armónicos medios balanceados con ataque definido',
    harmonics: () => {
      const map = { 1: 0.95, 2: 0.78, 3: 0.62, 4: 0.44, 5: 0.34, 6: 0.22, 7: 0.16, 8: 0.1, 9: 0.07 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 90 : 0 }));
    },
    adsr: { attack: 0.005, decay: 0.38, sustain: 0.28, release: 0.36 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4200, q: 1.2 },
    synth: { unison: 0.18, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  electric_guitar_bright: {
    label: 'Guitarra eléctrica brillante',
    category: 'cuerdas',
    formula: 'Armónicos altos realzados con presencia metálica',
    harmonics: () => {
      const map = {
        1: 0.92, 2: 0.84, 3: 0.76, 4: 0.58, 5: 0.64, 6: 0.42,
        7: 0.46, 8: 0.32, 9: 0.34, 10: 0.22, 11: 0.24, 12: 0.16, 13: 0.14,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 180 : 0 }));
    },
    adsr: { attack: 0.004, decay: 0.34, sustain: 0.36, release: 0.32 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5800, q: 2.0 },
    synth: { unison: 0.26, glide: 0 },
    lfo: { enabled: false, rate: 5.5, depth: 0, target: 'pitch' },
  },

  bass_guitar: {
    label: 'Bajo eléctrico',
    category: 'cuerdas',
    formula: 'Predominio de fundamentales y primeros armónicos graves',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.74, 3: 0.42, 4: 0.24, 5: 0.14, 6: 0.08, 7: 0.04 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.008, decay: 0.28, sustain: 0.38, release: 0.22 },
    filter: { enabled: true, type: 'lowpass', cutoff: 1800, q: 1.1 },
    synth: { unison: 0.08, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  acoustic_bass: {
    label: 'Bajo acústico',
    category: 'cuerdas',
    formula: 'Fundamental profunda con decaimiento corto de caja',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.56, 3: 0.24, 4: 0.1, 5: 0.04 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.012, decay: 0.34, sustain: 0.16, release: 0.28 },
    filter: { enabled: true, type: 'lowpass', cutoff: 1200, q: 0.9 },
    synth: { unison: 0.04, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  ukulele: {
    label: 'Ukelele',
    category: 'cuerdas',
    formula: 'Cuerda corta con fundamental clara y ataque ligero',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.62, 3: 0.46, 4: 0.22, 5: 0.18, 6: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.24, sustain: 0.08, release: 0.26 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4800, q: 1.0 },
    synth: { unison: 0.06, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  banjo: {
    label: 'Banjo',
    category: 'cuerdas',
    formula: 'Cuerda tensa con gran brillo en armónicos medios y altos',
    harmonics: () => {
      const map = { 1: 0.72, 2: 0.95, 3: 0.86, 4: 0.74, 5: 0.62, 6: 0.48, 7: 0.38, 8: 0.28, 9: 0.2, 10: 0.14 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 120 : 0 }));
    },
    adsr: { attack: 0.004, decay: 0.22, sustain: 0.06, release: 0.24 },
    filter: { enabled: true, type: 'lowpass', cutoff: 6400, q: 2.2 },
    synth: { unison: 0.05, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  violin: {
    label: 'Violín',
    category: 'cuerdas',
    formula: 'Cuerda frotada con espectro continuo y resonancia de caja',
    harmonics: () => {
      const map = {
        1: 0.82, 2: 0.95, 3: 0.78, 4: 0.68, 5: 0.56, 6: 0.44,
        7: 0.38, 8: 0.32, 9: 0.26, 10: 0.22, 11: 0.16, 12: 0.12, 13: 0.09, 14: 0.06,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 180 : 0 }));
    },
    adsr: { attack: 0.14, decay: 0.18, sustain: 0.86, release: 0.38 },
    filter: { enabled: true, type: 'lowpass', cutoff: 6400, q: 1.3 },
    synth: { unison: 0.18, glide: 0.03 },
    lfo: { enabled: true, rate: 5.4, depth: 10, target: 'pitch' },
  },

  cello: {
    label: 'Violonchelo',
    category: 'cuerdas',
    formula: 'Cuerda frotada grave con armónicos cálidos y sostenidos',
    harmonics: () => {
      const map = {
        1: 1.0, 2: 0.88, 3: 0.68, 4: 0.52, 5: 0.38, 6: 0.28,
        7: 0.2, 8: 0.14, 9: 0.1, 10: 0.06,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 180 : 0 }));
    },
    adsr: { attack: 0.16, decay: 0.2, sustain: 0.88, release: 0.45 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3200, q: 1.2 },
    synth: { unison: 0.2, glide: 0.035 },
    lfo: { enabled: true, rate: 4.8, depth: 9, target: 'pitch' },
  },

  harp: {
    label: 'Arpa',
    category: 'cuerdas',
    formula: 'Fundamental limpia con sobretonos suaves y caída prolongada',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.46, 3: 0.24, 4: 0.14, 5: 0.07, 6: 0.04 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.006, decay: 0.65, sustain: 0.08, release: 0.95 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5800, q: 0.7 },
    synth: { unison: 0.1, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  sitar: {
    label: 'Sitar',
    category: 'cuerdas',
    formula: 'Armónicos altos densos con desfases resonantes',
    harmonics: () => {
      const map = {
        1: 0.7, 2: 0.65, 3: 0.82, 4: 0.74, 5: 0.88, 6: 0.68,
        7: 0.72, 8: 0.56, 9: 0.6, 10: 0.46, 11: 0.42, 12: 0.34, 13: 0.28, 14: 0.22,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: ((k * 65) % 360) - 180 }));
    },
    adsr: { attack: 0.008, decay: 0.52, sustain: 0.2, release: 0.65 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5400, q: 3.4 },
    synth: { unison: 0.3, glide: 0.045 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  // ---------------- Teclas ----------------
  piano: {
    label: 'Piano de cola',
    category: 'teclas',
    formula: 'Cuerda percutida con caída rápida de armónicos agudos y cuerpo cálido',
    harmonics: () => {
      const map = {
        1: 1.0, 2: 0.72, 3: 0.48, 4: 0.34, 5: 0.25, 6: 0.18,
        7: 0.13, 8: 0.09, 9: 0.06, 10: 0.045, 11: 0.03, 12: 0.02,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 15 : 0 }));
    },
    adsr: { attack: 0.004, decay: 1.15, sustain: 0.06, release: 0.65 },
    filter: { enabled: true, type: 'lowpass', cutoff: 7800, q: 0.7 },
    synth: { unison: 0.24, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
    acoustic: {
      family: 'piano',
      envCutoffPeak: 6800,
      envCutoffBase: 850,
      envDecay: 0.62,
      transient: 'hammer',
      transientGain: 0.24,
      subWarmth: 0.12,
    },
  },

  electric_piano: {
    label: 'Piano eléctrico',
    category: 'teclas',
    formula: 'Fundamental cálida con armónicos acampanados en k = 2, 3 y 7',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.42, 3: 0.28, 4: 0.12, 7: 0.22, 9: 0.09 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k === 7 ? 90 : 0 }));
    },
    adsr: { attack: 0.005, decay: 0.92, sustain: 0.14, release: 0.62 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5200, q: 0.8 },
    synth: { unison: 0.18, glide: 0 },
    lfo: { enabled: true, rate: 4.2, depth: 14, target: 'amp' },
    acoustic: {
      family: 'piano',
      envCutoffPeak: 5400,
      envCutoffBase: 720,
      envDecay: 0.48,
      transient: 'tine',
      transientGain: 0.18,
    },
  },

  harpsichord: {
    label: 'Clavicémbalo',
    category: 'teclas',
    formula: 'Cuerda punteada muy brillante rica en armónicos altos',
    harmonics: () => {
      const map = {
        1: 0.68, 2: 0.85, 3: 0.92, 4: 0.78, 5: 0.66, 6: 0.58,
        7: 0.48, 8: 0.4, 9: 0.32, 10: 0.26, 11: 0.2, 12: 0.15,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 180 : 0 }));
    },
    adsr: { attack: 0.004, decay: 0.34, sustain: 0.14, release: 0.22 },
    filter: { enabled: true, type: 'lowpass', cutoff: 8200, q: 1.4 },
    synth: { unison: 0.12, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  organ: {
    label: 'Órgano Hammond',
    category: 'teclas',
    formula: 'Barras armónicas en k = 1, 2, 3, 4, 6, 8 y 12',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.78, 3: 0.55, 4: 0.65, 6: 0.38, 8: 0.45, 12: 0.2 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.008, decay: 0.06, sustain: 0.96, release: 0.12 },
    filter: { enabled: true, type: 'lowpass', cutoff: 7600, q: 0.8 },
    synth: { unison: 0.14, glide: 0 },
    lfo: { enabled: false, rate: 6, depth: 0, target: 'amp' },
  },

  pipe_organ: {
    label: 'Órgano de tubos',
    category: 'teclas',
    formula: 'Suma majestuosa de octavas y quintas armónicas',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.92, 3: 0.64, 4: 0.82, 5: 0.32, 6: 0.46, 8: 0.56, 10: 0.24, 12: 0.3, 16: 0.22 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.035, decay: 0.08, sustain: 0.95, release: 0.48 },
    filter: { enabled: true, type: 'lowpass', cutoff: 8800, q: 0.8 },
    synth: { unison: 0.28, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  accordion: {
    label: 'Acordeón',
    category: 'teclas',
    formula: 'Lengüetas metálicas con armónicos completos y batido coral',
    harmonics: () => {
      const map = { 1: 0.9, 2: 0.82, 3: 0.76, 4: 0.62, 5: 0.54, 6: 0.42, 7: 0.34, 8: 0.24, 9: 0.18, 10: 0.12 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 3 === 0 ? 40 : 0 }));
    },
    adsr: { attack: 0.035, decay: 0.1, sustain: 0.92, release: 0.2 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5400, q: 1.3 },
    synth: { unison: 0.34, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  celesta: {
    label: 'Celesta',
    category: 'teclas',
    formula: 'Fundamental cristalina con armónicos superiores delicados',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.24, 4: 0.18, 8: 0.12, 11: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.55, sustain: 0.06, release: 0.85 },
    filter: { enabled: true, type: 'lowpass', cutoff: 9000, q: 0.8 },
    synth: { unison: 0.08, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  // ---------------- Vientos madera ----------------
  flute: {
    label: 'Flauta traversa',
    category: 'maderas',
    formula: 'Fundamental pura con segundo y tercer armónico suaves',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.32, 3: 0.14, 4: 0.06, 5: 0.03 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.085, decay: 0.12, sustain: 0.88, release: 0.24 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5400, q: 0.8 },
    synth: { unison: 0.06, glide: 0.02 },
    lfo: { enabled: true, rate: 5.0, depth: 8, target: 'pitch' },
  },

  pan_flute: {
    label: 'Flauta de pan',
    category: 'maderas',
    formula: 'Tubo abierto soplado con predominio de k = 1 y k = 3',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.16, 3: 0.28, 5: 0.09, 7: 0.04 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.095, decay: 0.14, sustain: 0.86, release: 0.32 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3800, q: 0.9 },
    synth: { unison: 0.1, glide: 0.025 },
    lfo: { enabled: true, rate: 4.6, depth: 9, target: 'pitch' },
  },

  clarinet: {
    label: 'Clarinete',
    category: 'maderas',
    formula: 'Predominio de armónicos impares por tubo cilíndrico cerrado',
    harmonics: () => {
      const map = { 1: 1.0, 3: 0.75, 5: 0.52, 7: 0.34, 9: 0.22, 11: 0.14, 13: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 4 === 3 ? 35 : 0 }));
    },
    adsr: { attack: 0.045, decay: 0.14, sustain: 0.84, release: 0.22 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4600, q: 1.0 },
    synth: { unison: 0.06, glide: 0.015 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  oboe: {
    label: 'Oboe',
    category: 'maderas',
    formula: 'Doble lengüeta nasal con pico fuerte entre k = 3 y k = 6',
    harmonics: () => {
      const map = { 1: 0.42, 2: 0.68, 3: 0.96, 4: 1.0, 5: 0.78, 6: 0.54, 7: 0.36, 8: 0.22, 9: 0.14 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.055, decay: 0.14, sustain: 0.86, release: 0.2 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4800, q: 1.8 },
    synth: { unison: 0.06, glide: 0.015 },
    lfo: { enabled: true, rate: 5.5, depth: 8, target: 'pitch' },
  },

  bassoon: {
    label: 'Fagot',
    category: 'maderas',
    formula: 'Registro grave con realce en k = 2, 3 y 4',
    harmonics: () => {
      const map = { 1: 0.62, 2: 1.0, 3: 0.88, 4: 0.72, 5: 0.44, 6: 0.24, 7: 0.14, 8: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.06, decay: 0.16, sustain: 0.82, release: 0.24 },
    filter: { enabled: true, type: 'lowpass', cutoff: 2600, q: 1.4 },
    synth: { unison: 0.06, glide: 0.015 },
    lfo: { enabled: false, rate: 4.8, depth: 0, target: 'pitch' },
  },

  saxophone: {
    label: 'Saxofón alto',
    category: 'maderas',
    formula: 'Armónicos pares e impares cálidos con énfasis medio',
    harmonics: () => {
      const map = {
        1: 0.92, 2: 0.86, 3: 0.72, 4: 0.6, 5: 0.48, 6: 0.34,
        7: 0.26, 8: 0.18, 9: 0.12, 10: 0.08,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 45 : 0 }));
    },
    adsr: { attack: 0.04, decay: 0.16, sustain: 0.82, release: 0.22 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3800, q: 1.4 },
    synth: { unison: 0.1, glide: 0.02 },
    lfo: { enabled: true, rate: 5.2, depth: 11, target: 'pitch' },
  },

  harmonica: {
    label: 'Armónica',
    category: 'maderas',
    formula: 'Lengüeta libre brillante con armónicos medios marcados',
    harmonics: () => {
      const map = { 1: 0.88, 2: 0.72, 3: 0.92, 4: 0.56, 5: 0.68, 6: 0.36, 7: 0.42, 8: 0.22, 9: 0.24 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.03, decay: 0.12, sustain: 0.88, release: 0.18 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5200, q: 1.9 },
    synth: { unison: 0.16, glide: 0.02 },
    lfo: { enabled: true, rate: 5.8, depth: 12, target: 'pitch' },
  },

  // ---------------- Metales ----------------
  trumpet: {
    label: 'Trompeta',
    category: 'metales',
    formula: 'Espectro brillante de metal con pico entre k = 2 y k = 6',
    harmonics: () => {
      const map = {
        1: 0.65, 2: 0.92, 3: 1.0, 4: 0.86, 5: 0.74, 6: 0.62,
        7: 0.48, 8: 0.38, 9: 0.28, 10: 0.2, 11: 0.14, 12: 0.09,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.032, decay: 0.16, sustain: 0.82, release: 0.18 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5200, q: 1.5 },
    synth: { unison: 0.1, glide: 0.01 },
    lfo: { enabled: true, rate: 5.6, depth: 7, target: 'pitch' },
  },

  trombone: {
    label: 'Trombón',
    category: 'metales',
    formula: 'Metal grave lleno con armónicos 1 a 8 equilibrados',
    harmonics: () => {
      const map = { 1: 0.82, 2: 1.0, 3: 0.88, 4: 0.72, 5: 0.56, 6: 0.42, 7: 0.28, 8: 0.18, 9: 0.1 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.048, decay: 0.18, sustain: 0.84, release: 0.24 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3400, q: 1.4 },
    synth: { unison: 0.12, glide: 0.04 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  french_horn: {
    label: 'Corno francés',
    category: 'metales',
    formula: 'Metal redondeado y cálido con caída suave en agudos',
    harmonics: () => {
      const map = { 1: 0.95, 2: 0.88, 3: 0.66, 4: 0.46, 5: 0.28, 6: 0.16, 7: 0.09 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.075, decay: 0.2, sustain: 0.86, release: 0.34 },
    filter: { enabled: true, type: 'lowpass', cutoff: 2600, q: 1.2 },
    synth: { unison: 0.18, glide: 0.02 },
    lfo: { enabled: false, rate: 4.5, depth: 0, target: 'pitch' },
  },

  tuba: {
    label: 'Tuba',
    category: 'metales',
    formula: 'Metal muy grave centrado en k = 1, 2 y 3',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.84, 3: 0.54, 4: 0.3, 5: 0.16, 6: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.065, decay: 0.2, sustain: 0.84, release: 0.3 },
    filter: { enabled: true, type: 'lowpass', cutoff: 1600, q: 1.1 },
    synth: { unison: 0.12, glide: 0.02 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  // ---------------- Voces y coros ----------------
  voice_a: {
    label: 'Voz A',
    category: 'voces',
    formula: 'Formantes vocales abiertos en regiones medias y agudas',
    harmonics: () => {
      const map = {
        1: 0.75, 2: 0.48, 3: 0.88, 4: 1.0, 5: 0.76, 6: 0.36,
        7: 0.2, 8: 0.24, 9: 0.48, 10: 0.54, 11: 0.32, 12: 0.16,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.09, decay: 0.18, sustain: 0.86, release: 0.36 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4200, q: 1.8 },
    synth: { unison: 0.24, glide: 0.03 },
    lfo: { enabled: true, rate: 5.5, depth: 9, target: 'pitch' },
  },

  voice_e: {
    label: 'Voz E',
    category: 'voces',
    formula: 'Formantes vocales en k = 2 y banda alta k = 7 a 9',
    harmonics: () => {
      const map = {
        1: 0.78, 2: 0.94, 3: 0.46, 4: 0.22, 5: 0.18, 6: 0.34,
        7: 0.72, 8: 0.84, 9: 0.56, 10: 0.26, 11: 0.14,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.08, decay: 0.16, sustain: 0.86, release: 0.35 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4600, q: 1.9 },
    synth: { unison: 0.22, glide: 0.03 },
    lfo: { enabled: true, rate: 5.4, depth: 8, target: 'pitch' },
  },

  voice_i: {
    label: 'Voz I',
    category: 'voces',
    formula: 'Fundamental marcada con formante agudo en k = 9 a 12',
    harmonics: () => {
      const map = {
        1: 1.0, 2: 0.32, 3: 0.12, 4: 0.08, 8: 0.28,
        9: 0.62, 10: 0.76, 11: 0.64, 12: 0.38, 13: 0.18,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.08, decay: 0.16, sustain: 0.85, release: 0.35 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5200, q: 1.8 },
    synth: { unison: 0.22, glide: 0.03 },
    lfo: { enabled: true, rate: 5.6, depth: 8, target: 'pitch' },
  },

  voice_o: {
    label: 'Voz O',
    category: 'voces',
    formula: 'Formantes graves concentrados entre k = 1 y k = 4',
    harmonics: () => {
      const map = {
        1: 0.88, 2: 1.0, 3: 0.84, 4: 0.58, 5: 0.26, 6: 0.12,
        7: 0.08, 9: 0.16, 10: 0.14,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.1, decay: 0.18, sustain: 0.88, release: 0.4 },
    filter: { enabled: true, type: 'lowpass', cutoff: 2800, q: 1.7 },
    synth: { unison: 0.24, glide: 0.03 },
    lfo: { enabled: true, rate: 5.2, depth: 9, target: 'pitch' },
  },

  voice_u: {
    label: 'Voz U',
    category: 'voces',
    formula: 'Energía concentrada en k = 1, 2 y 3 con caída rápida',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.62, 3: 0.36, 4: 0.14, 5: 0.06, 8: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.11, decay: 0.18, sustain: 0.88, release: 0.42 },
    filter: { enabled: true, type: 'lowpass', cutoff: 2100, q: 1.4 },
    synth: { unison: 0.22, glide: 0.03 },
    lfo: { enabled: true, rate: 5.0, depth: 8, target: 'pitch' },
  },

  choir: {
    label: 'Coro mixto',
    category: 'voces',
    formula: 'Mezcla coral de formantes con ataque lento y coro amplio',
    harmonics: () => {
      const map = {
        1: 0.9, 2: 0.72, 3: 0.78, 4: 0.66, 5: 0.54, 6: 0.34,
        7: 0.22, 8: 0.3, 9: 0.36, 10: 0.28, 11: 0.16,
      };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: k % 2 === 0 ? 30 : 0 }));
    },
    adsr: { attack: 0.26, decay: 0.24, sustain: 0.88, release: 0.78 },
    filter: { enabled: true, type: 'lowpass', cutoff: 3400, q: 1.3 },
    synth: { unison: 0.45, glide: 0.04 },
    lfo: { enabled: true, rate: 4.8, depth: 11, target: 'pitch' },
  },

  // ---------------- Percusión melódica ----------------
  bell: {
    label: 'Campana tubular',
    category: 'percusion',
    formula: 'Armónicos altos realzados con desfases metálicos',
    harmonics: () => {
      const map = { 1: 0.88, 2: 0.42, 3: 0.68, 5: 0.52, 7: 0.58, 11: 0.38, 13: 0.3, 15: 0.22 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: ((k * 47) % 360) - 180 }));
    },
    adsr: { attack: 0.004, decay: 0.85, sustain: 0.08, release: 1.25 },
    filter: { enabled: true, type: 'lowpass', cutoff: 9500, q: 1.0 },
    synth: { unison: 0.2, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  marimba: {
    label: 'Marimba',
    category: 'percusion',
    formula: 'Fundamental dominante con cuarto armónico percusivo',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.12, 4: 0.46, 9: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.22, sustain: 0.02, release: 0.26 },
    filter: { enabled: true, type: 'lowpass', cutoff: 4200, q: 0.7 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  xylophone: {
    label: 'Xilófono',
    category: 'percusion',
    formula: 'Golpe seco de madera con énfasis en k = 1 y k = 3',
    harmonics: () => {
      const map = { 1: 1.0, 3: 0.62, 6: 0.28, 10: 0.14 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.14, sustain: 0.02, release: 0.16 },
    filter: { enabled: true, type: 'lowpass', cutoff: 6500, q: 1.0 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  vibraphone: {
    label: 'Vibráfono',
    category: 'percusion',
    formula: 'Barra metálica limpia con trémolo suave y caída larga',
    harmonics: () => {
      const map = { 1: 1.0, 4: 0.34, 10: 0.12 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.78, sustain: 0.14, release: 1.1 },
    filter: { enabled: true, type: 'lowpass', cutoff: 6200, q: 0.8 },
    synth: { unison: 0.08, glide: 0 },
    lfo: { enabled: true, rate: 4.8, depth: 18, target: 'amp' },
  },

  kalimba: {
    label: 'Kalimba',
    category: 'percusion',
    formula: 'Lámina pulsada con fundamental limpia y armónicos 2 y 6',
    harmonics: () => {
      const map = { 1: 1.0, 2: 0.36, 5: 0.14, 6: 0.24, 9: 0.08 };
      return createHarmonicsArray((k) => ({ amp: map[k] || 0, phase: 0 }));
    },
    adsr: { attack: 0.004, decay: 0.32, sustain: 0.04, release: 0.42 },
    filter: { enabled: true, type: 'lowpass', cutoff: 5000, q: 1.1 },
    synth: { unison: 0.05, glide: 0 },
    lfo: { enabled: false, rate: 4, depth: 0, target: 'pitch' },
  },

  // ---------------- Sintetizador y ondas base ----------------
  sine: {
    label: 'Senoidal',
    category: 'ondas',
    formula: 'x(t) = sin(2π f₀ t)',
    harmonics: () => createHarmonicsArray((k) => ({ amp: k === 1 ? 1 : 0, phase: 0 })),
    adsr: { attack: 0.015, decay: 0.12, sustain: 0.85, release: 0.25 },
    filter: { enabled: false, type: 'lowpass', cutoff: 12000, q: 0.7 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  square: {
    label: 'Cuadrada',
    category: 'ondas',
    formula: 'Solo armónicos impares con amplitud 1/k',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: k % 2 === 1 ? 1 / k : 0,
        phase: 0,
      })),
    adsr: { attack: 0.012, decay: 0.14, sustain: 0.78, release: 0.24 },
    filter: { enabled: true, type: 'lowpass', cutoff: 8500, q: 1.0 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  sawtooth: {
    label: 'Diente de sierra',
    category: 'ondas',
    formula: 'Todos los armónicos con amplitud 1/k y fase alternada',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: 1 / k,
        phase: k % 2 === 0 ? 180 : 0,
      })),
    adsr: { attack: 0.015, decay: 0.16, sustain: 0.75, release: 0.28 },
    filter: { enabled: true, type: 'lowpass', cutoff: 8500, q: 1.1 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  triangle: {
    label: 'Triangular',
    category: 'ondas',
    formula: 'Solo armónicos impares con amplitud 1/k²',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: k % 2 === 1 ? 1 / (k * k) : 0,
        phase: k % 4 === 3 ? 180 : 0,
      })),
    adsr: { attack: 0.015, decay: 0.14, sustain: 0.82, release: 0.26 },
    filter: { enabled: true, type: 'lowpass', cutoff: 9000, q: 0.8 },
    synth: { unison: 0, glide: 0 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },

  synth_pad: {
    label: 'Pad atmosférico',
    category: 'ondas',
    formula: 'Armónicos suaves con unísono amplio y entrada lenta',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: Number((1 / Math.pow(k, 1.25)).toFixed(3)),
        phase: k % 2 === 0 ? 60 : 0,
      })),
    adsr: { attack: 0.42, decay: 0.35, sustain: 0.86, release: 1.1 },
    filter: { enabled: true, type: 'lowpass', cutoff: 2800, q: 1.6 },
    synth: { unison: 0.62, glide: 0.05 },
    lfo: { enabled: true, rate: 3.5, depth: 8, target: 'pitch' },
  },

  synth_bass: {
    label: 'Bajo sintetizado',
    category: 'ondas',
    formula: 'Diente de sierra filtrado con resonancia potente',
    harmonics: () =>
      createHarmonicsArray((k) => ({
        amp: Number((1 / Math.pow(k, 0.85)).toFixed(3)),
        phase: k % 2 === 0 ? 180 : 0,
      })),
    adsr: { attack: 0.006, decay: 0.24, sustain: 0.52, release: 0.18 },
    filter: { enabled: true, type: 'lowpass', cutoff: 1400, q: 3.2 },
    synth: { unison: 0.32, glide: 0.02 },
    lfo: { enabled: false, rate: 5, depth: 0, target: 'pitch' },
  },
};

export function createDefaultState() {
  const initial = FOURIER_PRESETS.piano;
  return {
    preset: 'piano',
    masterGain: 0.42,
    detuneCents: 0,
    octaveShift: 0,
    harmonics: initial.harmonics(),

    synth: {
      playMode: 'poly',
      glide: 0,
      unison: initial.synth.unison,
      sustainPedal: false,
      chordMode: 'none',
      arpMode: 'off',
      arpBpm: 140,
    },

    adsr: { ...initial.adsr },
    acoustic: initial.acoustic ? { ...initial.acoustic } : null,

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
      depth: 12,
      target: 'pitch',
    },

    filter: { ...initial.filter },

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
    if (merged.synth) {
      merged.synth.sustainPedal = false;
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
  if (preset.adsr) {
    state.adsr = { ...state.adsr, ...preset.adsr };
  }
  if (preset.filter) {
    state.filter = { ...state.filter, ...preset.filter };
  }
  if (preset.synth) {
    state.synth = { ...state.synth, ...preset.synth };
  }
  if (preset.lfo) {
    state.lfo = { ...state.lfo, ...preset.lfo };
  }
  state.acoustic = preset.acoustic ? { ...preset.acoustic } : getDefaultAcousticProfile(presetKey, preset.category);
  saveState(state);
  return state;
}

/**
 * Devuelve un perfil acústico realista según el instrumento y su familia
 * (dinámica de filtro por voz, transitorio de ataque, formantes vocales o soplo de viento),
 * manteniendo las ondas base 100% puras sin coloreo adicional.
 */
export function getDefaultAcousticProfile(presetKey, category) {
  if (category === 'ondas') return null;

  // Voces humanas: formantes reales del tracto vocal (F1, F2 en Hz)
  const vowelFormants = {
    voice_a: [730, 1090],
    voice_e: [530, 1840],
    voice_i: [270, 2290],
    voice_o: [570, 840],
    voice_u: [300, 870],
    choir: [620, 1180],
  };
  if (vowelFormants[presetKey]) {
    return {
      family: 'voice',
      formants: vowelFormants[presetKey],
      formantQ: presetKey === 'choir' ? 4.2 : 6.0,
      breathGain: 0.035,
    };
  }

  // Cuerdas frotadas (violín, violonchelo)
  if (presetKey === 'violin' || presetKey === 'cello') {
    return {
      family: 'bowed',
      envCutoffStart: presetKey === 'cello' ? 900 : 1400,
      envCutoffPeak: presetKey === 'cello' ? 3200 : 5800,
      envAttack: 0.14,
      breathGain: 0.025,
      subWarmth: presetKey === 'cello' ? 0.18 : 0.12,
    };
  }

  // Cuerdas pulsadas (guitarras, bajo, ukelele, banjo, arpa, sitar)
  if (category === 'cuerdas') {
    const isBass = presetKey.includes('bass');
    return {
      family: 'plucked',
      envCutoffPeak: isBass ? 2400 : 6200,
      envCutoffBase: isBass ? 340 : 760,
      envDecay: isBass ? 0.34 : 0.48,
      transient: 'pluck',
      transientGain: isBass ? 0.16 : 0.2,
      subWarmth: isBass ? 0.24 : 0.14,
    };
  }

  // Metales (trompeta, trombón, corno, tuba): apertura brillante del labio en el ataque
  if (category === 'metales') {
    const isLow = presetKey === 'tuba' || presetKey === 'trombone';
    return {
      family: 'brass',
      envCutoffStart: isLow ? 420 : 680,
      envCutoffPeak: isLow ? 2600 : 5400,
      envAttack: isLow ? 0.08 : 0.055,
      subWarmth: isLow ? 0.2 : 0.12,
    };
  }

  // Vientos madera (flautas con soplo suave, lengüetas cálidas)
  if (category === 'maderas') {
    const isFlute = presetKey === 'flute' || presetKey === 'pan_flute';
    return {
      family: 'woodwind',
      envCutoffStart: isFlute ? 1600 : 1100,
      envCutoffPeak: isFlute ? 4600 : 4200,
      envAttack: 0.07,
      breathGain: isFlute ? 0.055 : 0.02,
      subWarmth: isFlute ? 0.14 : 0.16,
    };
  }

  // Percusión melódica (campana, marimba, xilófono, vibráfono, kalimba)
  if (category === 'percusion') {
    const isMetal = presetKey === 'bell' || presetKey === 'vibraphone';
    return {
      family: 'mallet',
      envCutoffPeak: isMetal ? 9000 : 5200,
      envCutoffBase: isMetal ? 1400 : 680,
      envDecay: isMetal ? 0.75 : 0.22,
      transient: isMetal ? 'tine' : 'hammer',
      transientGain: 0.22,
      subWarmth: presetKey === 'bell' ? 0 : 0.14,
    };
  }

  // Otras teclas (clavicémbalo, celesta)
  if (presetKey === 'harpsichord' || presetKey === 'celesta') {
    return {
      family: 'piano',
      envCutoffPeak: 8200,
      envCutoffBase: 1100,
      envDecay: 0.42,
      transient: 'pluck',
      transientGain: 0.18,
    };
  }

  return null;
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
