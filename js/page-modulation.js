import { loadState, saveState } from './state.js';
import {
  computeShannonCapacity,
  computeSQNR,
  computeCarsonBandwidth,
} from './fourier-math.js';
import { FourierAudioEngine } from './audio-engine.js';
import {
  drawAdsrEnvelope,
  drawShannonCurve,
  drawIndividualNoteWaves,
} from './visualizers.js';

const state = loadState();
const engine = new FourierAudioEngine(state);

const $ = (id) => document.getElementById(id);

const els = {
  btnTestNote: $('btnTestNote'),
  btnStopTest: $('btnStopTest'),
  modPreviewCanvas: $('modPreviewCanvas'),
  shannonCanvas: $('shannonCanvas'),
  adsrCanvas: $('adsrCanvas'),
  badgeShannonCap: $('badgeShannonCap'),

  // ADSR
  rangeAttack: $('rangeAttack'),
  valAttack: $('valAttack'),
  rangeDecay: $('rangeDecay'),
  valDecay: $('valDecay'),
  rangeSustain: $('rangeSustain'),
  valSustain: $('valSustain'),
  rangeRelease: $('rangeRelease'),
  valRelease: $('valRelease'),

  // Filtro y LFO
  chkFilterEnabled: $('chkFilterEnabled'),
  selectFilterType: $('selectFilterType'),
  rangeFilterCutoff: $('rangeFilterCutoff'),
  valFilterCutoff: $('valFilterCutoff'),
  rangeFilterQ: $('rangeFilterQ'),
  valFilterQ: $('valFilterQ'),

  chkLfoEnabled: $('chkLfoEnabled'),
  selectLfoTarget: $('selectLfoTarget'),
  selectLfoWave: $('selectLfoWave'),
  rangeLfoRate: $('rangeLfoRate'),
  valLfoRate: $('valLfoRate'),
  rangeLfoDepth: $('rangeLfoDepth'),
  valLfoDepth: $('valLfoDepth'),

  // AM
  chkAmEnabled: $('chkAmEnabled'),
  selectAmWave: $('selectAmWave'),
  chkAmRatio: $('chkAmRatio'),
  rowAmFreq: $('rowAmFreq'),
  rowAmRatio: $('rowAmRatio'),
  rangeAmFreq: $('rangeAmFreq'),
  valAmFreq: $('valAmFreq'),
  rangeAmRatio: $('rangeAmRatio'),
  valAmRatio: $('valAmRatio'),
  rangeAmDepth: $('rangeAmDepth'),
  valAmDepth: $('valAmDepth'),

  // FM
  chkFmEnabled: $('chkFmEnabled'),
  selectFmWave: $('selectFmWave'),
  chkFmRatio: $('chkFmRatio'),
  rowFmFreq: $('rowFmFreq'),
  rowFmRatio: $('rowFmRatio'),
  rangeFmFreq: $('rangeFmFreq'),
  valFmFreq: $('valFmFreq'),
  rangeFmRatio: $('rangeFmRatio'),
  valFmRatio: $('valFmRatio'),
  rangeFmIndex: $('rangeFmIndex'),
  valFmIndex: $('valFmIndex'),
  hintCarsonBw: $('hintCarsonBw'),

  // PM
  chkPmEnabled: $('chkPmEnabled'),
  selectPmWave: $('selectPmWave'),
  chkPmRatio: $('chkPmRatio'),
  rowPmFreq: $('rowPmFreq'),
  rowPmRatio: $('rowPmRatio'),
  rangePmFreq: $('rangePmFreq'),
  valPmFreq: $('valPmFreq'),
  rangePmRatio: $('rangePmRatio'),
  valPmRatio: $('valPmRatio'),
  rangePmDev: $('rangePmDev'),
  valPmDev: $('valPmDev'),

  // Canal
  chkAwgnEnabled: $('chkAwgnEnabled'),
  rangeSnrDb: $('rangeSnrDb'),
  valSnrDb: $('valSnrDb'),
  hintAwgn: $('hintAwgn'),
  chkQuantizeEnabled: $('chkQuantizeEnabled'),
  rangeBits: $('rangeBits'),
  valBits: $('valBits'),
  hintSqnr: $('hintSqnr'),
  chkSampleRateEnabled: $('chkSampleRateEnabled'),
  rangeSampleRate: $('rangeSampleRate'),
  valSampleRate: $('valSampleRate'),
  hintNyquist: $('hintNyquist'),
};

function syncUiFromState() {
  // ADSR
  els.rangeAttack.value = state.adsr.attack;
  els.valAttack.textContent = `${state.adsr.attack.toFixed(2)}s`;
  els.rangeDecay.value = state.adsr.decay;
  els.valDecay.textContent = `${state.adsr.decay.toFixed(2)}s`;
  els.rangeSustain.value = state.adsr.sustain;
  els.valSustain.textContent = `${Math.round(state.adsr.sustain * 100)}%`;
  els.rangeRelease.value = state.adsr.release;
  els.valRelease.textContent = `${state.adsr.release.toFixed(2)}s`;

  // Filtro
  els.chkFilterEnabled.checked = state.filter.enabled;
  els.selectFilterType.value = state.filter.type;
  els.rangeFilterCutoff.value = state.filter.cutoff;
  els.valFilterCutoff.textContent = `${state.filter.cutoff} Hz`;
  els.rangeFilterQ.value = state.filter.q;
  els.valFilterQ.textContent = state.filter.q.toFixed(1);

  // LFO
  els.chkLfoEnabled.checked = state.lfo.enabled;
  els.selectLfoTarget.value = state.lfo.target;
  els.selectLfoWave.value = state.lfo.wave;
  els.rangeLfoRate.value = state.lfo.rate;
  els.valLfoRate.textContent = `${state.lfo.rate.toFixed(1)} Hz`;
  els.rangeLfoDepth.value = state.lfo.depth;
  els.valLfoDepth.textContent = `${state.lfo.depth}`;

  // AM
  els.chkAmEnabled.checked = state.am.enabled;
  els.selectAmWave.value = state.am.wave;
  els.chkAmRatio.checked = state.am.useRatio;
  els.rowAmFreq.style.display = state.am.useRatio ? 'none' : 'flex';
  els.rowAmRatio.style.display = state.am.useRatio ? 'flex' : 'none';
  els.rangeAmFreq.value = state.am.freq;
  els.valAmFreq.textContent = `${state.am.freq} Hz`;
  els.rangeAmRatio.value = state.am.ratio;
  els.valAmRatio.textContent = state.am.ratio.toFixed(2);
  els.rangeAmDepth.value = state.am.depth;
  els.valAmDepth.textContent = state.am.depth.toFixed(2);

  // FM
  els.chkFmEnabled.checked = state.fm.enabled;
  els.selectFmWave.value = state.fm.wave;
  els.chkFmRatio.checked = state.fm.useRatio;
  els.rowFmFreq.style.display = state.fm.useRatio ? 'none' : 'flex';
  els.rowFmRatio.style.display = state.fm.useRatio ? 'flex' : 'none';
  els.rangeFmFreq.value = state.fm.freq;
  els.valFmFreq.textContent = `${state.fm.freq} Hz`;
  els.rangeFmRatio.value = state.fm.ratio;
  els.valFmRatio.textContent = state.fm.ratio.toFixed(2);
  els.rangeFmIndex.value = state.fm.index;
  els.valFmIndex.textContent = state.fm.index.toFixed(1);

  const fmFreqA4 = state.fm.useRatio ? 440 * state.fm.ratio : state.fm.freq;
  const carson = computeCarsonBandwidth(fmFreqA4, state.fm.index);
  els.hintCarsonBw.textContent = `Ancho de banda Carson (A4): ${Math.round(carson)} Hz`;

  // PM
  els.chkPmEnabled.checked = state.pm.enabled;
  els.selectPmWave.value = state.pm.wave;
  els.chkPmRatio.checked = state.pm.useRatio;
  els.rowPmFreq.style.display = state.pm.useRatio ? 'none' : 'flex';
  els.rowPmRatio.style.display = state.pm.useRatio ? 'flex' : 'none';
  els.rangePmFreq.value = state.pm.freq;
  els.valPmFreq.textContent = `${state.pm.freq} Hz`;
  els.rangePmRatio.value = state.pm.ratio;
  els.valPmRatio.textContent = state.pm.ratio.toFixed(2);
  els.rangePmDev.value = state.pm.deviation;
  els.valPmDev.textContent = state.pm.deviation.toFixed(1);

  // Canal
  els.chkAwgnEnabled.checked = state.channel.awgnEnabled;
  els.rangeSnrDb.value = state.channel.snrDb;
  els.valSnrDb.textContent = `${state.channel.snrDb} dB`;

  els.chkQuantizeEnabled.checked = state.channel.quantizeEnabled;
  els.rangeBits.value = state.channel.bits;
  els.valBits.textContent = `${state.channel.bits} bits (${Math.pow(2, state.channel.bits)} niveles)`;
  els.hintSqnr.textContent = `SQNR = 6.02n + 1.76 = ${computeSQNR(state.channel.bits).toFixed(2)} dB`;

  els.chkSampleRateEnabled.checked = state.channel.sampleRateEnabled;
  els.rangeSampleRate.value = state.channel.sampleRate;
  els.valSampleRate.textContent = `${state.channel.sampleRate} Hz`;
  els.hintNyquist.textContent = `Frecuencia de Nyquist (fₛ/2): ${(state.channel.sampleRate / 2).toFixed(0)} Hz`;

  const effFs = state.channel.sampleRateEnabled ? state.channel.sampleRate : 44100;
  const bw = state.filter.enabled ? Math.min(state.filter.cutoff, effFs / 2) : effFs / 2;
  const snr = state.channel.awgnEnabled ? state.channel.snrDb : 50;
  const capKbps = computeShannonCapacity(bw, snr) / 1000;
  els.badgeShannonCap.textContent = `C = ${capKbps.toFixed(1)} kbps (B=${Math.round(bw)} Hz)`;
  els.hintAwgn.textContent = `Capacidad Shannon: ${capKbps.toFixed(1)} kbps`;

  drawAdsrEnvelope(els.adsrCanvas, state.adsr);
  drawShannonCurve(els.shannonCanvas, bw, snr);
}

function onParamChange() {
  saveState(state);
  engine.syncMasterParams();
  syncUiFromState();
}

function bindEvents() {
  const bindRange = (el, obj, key, parseFn = Number) => {
    el.addEventListener('input', () => {
      obj[key] = parseFn(el.value);
      onParamChange();
    });
  };
  const bindCheck = (el, obj, key) => {
    el.addEventListener('change', () => {
      obj[key] = el.checked;
      onParamChange();
    });
  };
  const bindSelect = (el, obj, key) => {
    el.addEventListener('change', () => {
      obj[key] = el.value;
      onParamChange();
    });
  };

  bindRange(els.rangeAttack, state.adsr, 'attack');
  bindRange(els.rangeDecay, state.adsr, 'decay');
  bindRange(els.rangeSustain, state.adsr, 'sustain');
  bindRange(els.rangeRelease, state.adsr, 'release');

  bindCheck(els.chkFilterEnabled, state.filter, 'enabled');
  bindSelect(els.selectFilterType, state.filter, 'type');
  bindRange(els.rangeFilterCutoff, state.filter, 'cutoff');
  bindRange(els.rangeFilterQ, state.filter, 'q');

  bindCheck(els.chkLfoEnabled, state.lfo, 'enabled');
  bindSelect(els.selectLfoTarget, state.lfo, 'target');
  bindSelect(els.selectLfoWave, state.lfo, 'wave');
  bindRange(els.rangeLfoRate, state.lfo, 'rate');
  bindRange(els.rangeLfoDepth, state.lfo, 'depth');

  bindCheck(els.chkAmEnabled, state.am, 'enabled');
  bindSelect(els.selectAmWave, state.am, 'wave');
  bindCheck(els.chkAmRatio, state.am, 'useRatio');
  bindRange(els.rangeAmFreq, state.am, 'freq');
  bindRange(els.rangeAmRatio, state.am, 'ratio');
  bindRange(els.rangeAmDepth, state.am, 'depth');

  bindCheck(els.chkFmEnabled, state.fm, 'enabled');
  bindSelect(els.selectFmWave, state.fm, 'wave');
  bindCheck(els.chkFmRatio, state.fm, 'useRatio');
  bindRange(els.rangeFmFreq, state.fm, 'freq');
  bindRange(els.rangeFmRatio, state.fm, 'ratio');
  bindRange(els.rangeFmIndex, state.fm, 'index');

  bindCheck(els.chkPmEnabled, state.pm, 'enabled');
  bindSelect(els.selectPmWave, state.pm, 'wave');
  bindCheck(els.chkPmRatio, state.pm, 'useRatio');
  bindRange(els.rangePmFreq, state.pm, 'freq');
  bindRange(els.rangePmRatio, state.pm, 'ratio');
  bindRange(els.rangePmDev, state.pm, 'deviation');

  bindCheck(els.chkAwgnEnabled, state.channel, 'awgnEnabled');
  bindRange(els.rangeSnrDb, state.channel, 'snrDb');
  bindCheck(els.chkQuantizeEnabled, state.channel, 'quantizeEnabled');
  bindRange(els.rangeBits, state.channel, 'bits', (v) => parseInt(v, 10));
  bindCheck(els.chkSampleRateEnabled, state.channel, 'sampleRateEnabled');
  bindRange(els.rangeSampleRate, state.channel, 'sampleRate');

  els.btnTestNote.addEventListener('click', () => {
    engine.stopAll();
    engine.noteOn(69, 0.85, 'test_a4'); // A4 = 440 Hz
  });
  els.btnStopTest.addEventListener('click', () => engine.stopAll());
}

function animate(now) {
  drawIndividualNoteWaves(els.modPreviewCanvas, null, 440, state, now);
  requestAnimationFrame(animate);
}

syncUiFromState();
bindEvents();
requestAnimationFrame(animate);
