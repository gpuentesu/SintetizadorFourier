// Validación numérica del Sintetizador de Fourier.
// Reproduce las cifras del informe final usando los mismos módulos que ejecuta la aplicación.
// Uso (desde la raíz del repositorio):  node scripts/validacion.mjs
// Resultado: imprime un resumen y escribe docs/informe/datos_validacion.json

import fs from 'fs';
import {
  computeSpectralEntropy, computeShannonCapacity, computeSQNR, computeCarsonBandwidth, midiToFreq,
} from '../js/fourier-math.js';
import { FOURIER_PRESETS, INSTRUMENT_CATEGORIES } from '../js/state.js';
import { detectFundamentalFreq, extractFourierHarmonics } from '../js/timbre-cloner.js';

const out = {};

// Entropía espectral de los instrumentos
out.instrumentos = Object.keys(FOURIER_PRESETS).length;
out.familias = INSTRUMENT_CATEGORIES.map((c) => ({
  id: c.id, nombre: c.label, cantidad: Object.values(FOURIER_PRESETS).filter((p) => p.category === c.id).length,
}));
out.entropia = Object.entries(FOURIER_PRESETS)
  .map(([key, p]) => {
    const e = computeSpectralEntropy(p.harmonics());
    return { key, nombre: p.label, familia: p.category, bits: +e.bits.toFixed(3), armonicosActivos: e.activeCount };
  })
  .sort((a, b) => a.bits - b.bits);

// Capacidad de Shannon-Hartley
out.capacidad = {
  B8500_SNR22_kbps: +(computeShannonCapacity(8500, 22) / 1000).toFixed(2),
  B8500_SNR60_kbps: +(computeShannonCapacity(8500, 60) / 1000).toFixed(2),
};

// Regla de Carson: A4, relación moduladora/portadora 2, beta 1,8
out.carsonHz = computeCarsonBandwidth(440 * 2, 1.8);

// SQNR teórico frente al cuantizador del código (curva WaveShaper de 4096 puntos, igual que audio-engine.js)
function curvaCuantizador(bits) {
  const S = 4096, c = new Float32Array(S), paso = 2 / Math.pow(2, bits);
  for (let i = 0; i < S; i++) { const x = (i * 2) / (S - 1) - 1; c[i] = Math.round(x / paso) * paso; }
  return c;
}
function waveShaper(c, x) { // interpolación lineal como la especifica la Web Audio API
  const N = c.length, v = ((N - 1) / 2) * (x + 1), k = Math.floor(v);
  if (k <= 0) return c[0];
  if (k >= N - 1) return c[N - 1];
  const f = v - k; return (1 - f) * c[k] + f * c[k + 1];
}
out.sqnr = [];
for (let n = 1; n <= 16; n++) {
  const c = curvaCuantizador(n); let ps = 0, pe = 0;
  for (let i = 0; i < 200000; i++) {
    const x = 0.999 * Math.sin(2 * Math.PI * i * 0.0123457), q = waveShaper(c, x);
    ps += x * x; pe += (q - x) ** 2;
  }
  out.sqnr.push({ bits: n, teoria: +computeSQNR(n).toFixed(2), simulado: +(10 * Math.log10(ps / pe)).toFixed(2) });
}

// Robustez del clonador frente a ruido AWGN
function lcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
const fs_ = 44100, f0 = 220, A = [1, 0.5, 0.33, 0, 0.25], ENSAYOS = 20;
out.clonador = [];
for (const snr of [40, 30, 25, 20, 15, 12, 10, 8, 7, 6, 5, 3, 0]) {
  let aciertos = 0, errores = [];
  for (let t = 0; t < ENSAYOS; t++) {
    const r = lcg(1000 * snr + t + 7), L = 8192, x = new Float32Array(L), fase = r() * 6.28;
    let p = 0;
    for (let i = 0; i < L; i++) {
      let s = 0; A.forEach((a, j) => { s += a * Math.sin(2 * Math.PI * (j + 1) * f0 * i / fs_ + fase * (j + 1)); });
      x[i] = s * 0.4; p += x[i] * x[i];
    }
    const sigma = Math.sqrt(p / L / Math.pow(10, snr / 10));
    for (let i = 0; i < L; i++) x[i] += sigma * gauss(r);
    const f = detectFundamentalFreq(x, fs_);
    if (!f) continue;
    errores.push(Math.abs(f - f0));
    if (Math.abs(f - f0) / f0 < 0.01) aciertos++;
    extractFourierHarmonics(x, fs_, f);
  }
  const media = errores.length ? errores.reduce((a, b) => a + b, 0) / errores.length : null;
  out.clonador.push({ snrDb: snr, aciertosPct: Math.round((100 * aciertos) / ENSAYOS), errorMedioHz: media === null ? null : +media.toFixed(3) });
}

// Frecuencias de referencia
out.do4Hz = +midiToFreq(60).toFixed(2);

const destino = new URL('../docs/informe/datos_validacion.json', import.meta.url);
fs.mkdirSync(new URL('.', destino), { recursive: true });
fs.writeFileSync(destino, JSON.stringify(out, null, 1));

const dif = Math.max(...out.sqnr.map((q) => q.simulado - q.teoria));
console.log(`Instrumentos: ${out.instrumentos}`);
console.log(`Entropía mínima ${out.entropia[0].nombre} ${out.entropia[0].bits} bits, máxima ${out.entropia.at(-1).nombre} ${out.entropia.at(-1).bits} bits`);
console.log(`Capacidad 8,5 kHz a 22 dB: ${out.capacidad.B8500_SNR22_kbps} kbit/s`);
console.log(`Carson A4, beta 1,8: ${out.carsonHz} Hz`);
console.log(`SQNR, diferencia máxima simulación frente a teoría: ${dif.toFixed(2)} dB`);
console.log('Clonador (SNR dB -> % aciertos): ' + out.clonador.map((c) => `${c.snrDb}:${c.aciertosPct}`).join(' '));
