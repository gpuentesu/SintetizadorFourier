import {
  FOURIER_PRESETS,
  loadState,
  saveState,
  resetState,
  applyPreset,
  exportStateJson,
} from './state.js';
import { computeSpectralEntropy } from './fourier-math.js';
import { FourierAudioEngine } from './audio-engine.js';
import { drawMasterOscilloscope, drawMasterSpectrum } from './visualizers.js';
import { NoteWaveCardsManager, mountPianoKeyboard } from './ui-common.js';

let state = loadState();
const engine = new FourierAudioEngine(state);

const els = {
  masterOscCanvas: document.getElementById('masterOscCanvas'),
  masterFftCanvas: document.getElementById('masterFftCanvas'),
  noteWavesGrid: document.getElementById('noteWavesGrid'),
  harmonicsGrid: document.getElementById('harmonicsGrid'),
  presetButtons: document.getElementById('presetButtons'),
  pianoContainer: document.getElementById('pianoContainer'),

  metricEntropy: document.getElementById('metricEntropy'),
  metricEntropyHint: document.getElementById('metricEntropyHint'),
  metricFormula: document.getElementById('metricFormula'),
  metricPresetLabel: document.getElementById('metricPresetLabel'),
  metricMods: document.getElementById('metricMods'),
  metricChannel: document.getElementById('metricChannel'),
  badgeAudioState: document.getElementById('badgeAudioState'),
  badgeSampleRate: document.getElementById('badgeSampleRate'),
  badgeActiveCount: document.getElementById('badgeActiveCount'),

  selectOctave: document.getElementById('selectOctave'),
  rangeMasterGain: document.getElementById('rangeMasterGain'),
  valMasterGain: document.getElementById('valMasterGain'),
  rangeDetune: document.getElementById('rangeDetune'),
  valDetune: document.getElementById('valDetune'),

  btnStopAll: document.getElementById('btnStopAll'),
  btnPlayChord: document.getElementById('btnPlayChord'),
  btnClearPinned: document.getElementById('btnClearPinned'),
  btnExportPreset: document.getElementById('btnExportPreset'),
  inputImportPreset: document.getElementById('inputImportPreset'),
  btnResetState: document.getElementById('btnResetState'),
};

const noteCards = new NoteWaveCardsManager(els.noteWavesGrid, () => state);

function renderPresets() {
  els.presetButtons.innerHTML = '';
  for (const [key, preset] of Object.entries(FOURIER_PRESETS)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-sm ${state.preset === key ? 'btn-primary' : ''}`;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      state = applyPreset(state, key);
      engine.state = state;
      engine.rebuildPeriodicWave();
      renderPresets();
      renderHarmonics();
      updateSummaryMetrics();
    });
    els.presetButtons.appendChild(btn);
  }
}

function renderHarmonics() {
  els.harmonicsGrid.innerHTML = '';
  state.harmonics.forEach((h, idx) => {
    const col = document.createElement('div');
    col.className = `harmonic-col ${h.amp > 0 && !h.muted ? 'active' : ''} ${h.muted ? 'muted' : ''}`;
    col.innerHTML = `
      <span class="harmonic-index" title="Clic para silenciar/activar k=${h.k}">k=${h.k}</span>
      <div class="harmonic-slider-wrap">
        <input class="harmonic-amp" type="range" min="0" max="1" step="0.01" value="${h.amp}" aria-label="Amplitud armónico ${h.k}" />
      </div>
      <span class="harmonic-amp-val">${h.amp.toFixed(2)}</span>
      <input class="harmonic-phase" type="range" min="-180" max="180" step="5" value="${h.phase}" aria-label="Fase armónico ${h.k}" />
      <span class="harmonic-phase-val">${h.phase}°</span>
    `;

    const idxBtn = col.querySelector('.harmonic-index');
    const ampInput = col.querySelector('.harmonic-amp');
    const ampVal = col.querySelector('.harmonic-amp-val');
    const phaseInput = col.querySelector('.harmonic-phase');
    const phaseVal = col.querySelector('.harmonic-phase-val');

    idxBtn.addEventListener('click', () => {
      state.harmonics[idx].muted = !state.harmonics[idx].muted;
      saveState(state);
      engine.rebuildPeriodicWave();
      renderHarmonics();
      updateSummaryMetrics();
    });

    ampInput.addEventListener('input', () => {
      state.harmonics[idx].amp = Number(ampInput.value);
      state.preset = 'custom';
      ampVal.textContent = state.harmonics[idx].amp.toFixed(2);
      col.classList.toggle('active', state.harmonics[idx].amp > 0 && !state.harmonics[idx].muted);
      saveState(state);
      engine.rebuildPeriodicWave();
      updateSummaryMetrics();
    });

    phaseInput.addEventListener('input', () => {
      state.harmonics[idx].phase = Number(phaseInput.value);
      state.preset = 'custom';
      phaseVal.textContent = `${state.harmonics[idx].phase}°`;
      saveState(state);
      engine.rebuildPeriodicWave();
      updateSummaryMetrics();
    });

    els.harmonicsGrid.appendChild(col);
  });
}

function updateSummaryMetrics() {
  const ent = computeSpectralEntropy(state.harmonics);
  els.metricEntropy.textContent = `${ent.bits.toFixed(2)} bits`;
  els.metricEntropyHint.textContent = `${ent.activeCount} armónicos activos (${(ent.normalized * 100).toFixed(0)}% del máximo)`;

  const preset = FOURIER_PRESETS[state.preset];
  els.metricPresetLabel.textContent = preset ? preset.label : 'Personalizado (Fourier Libre)';
  els.metricFormula.textContent = preset ? preset.formula : 'x(t) = Σ Aₖ sin(2πk f₀ t + φₖ)';

  const mods = [];
  if (state.am.enabled) mods.push(`AM (${(state.am.depth * 100).toFixed(0)}%)`);
  if (state.fm.enabled) mods.push(`FM (β=${state.fm.index})`);
  if (state.pm.enabled) mods.push(`PM (Δφ=${state.pm.deviation})`);
  if (state.lfo.enabled) mods.push(`LFO→${state.lfo.target}`);
  if (state.filter.enabled) mods.push(`${state.filter.type.toUpperCase()} ${state.filter.cutoff}Hz`);
  els.metricMods.textContent = mods.length > 0 ? mods.join(' · ') : 'Ninguna activa';

  const ch = [];
  if (state.channel.awgnEnabled) ch.push(`AWGN ${state.channel.snrDb}dB`);
  if (state.channel.quantizeEnabled) ch.push(`PCM ${state.channel.bits}b`);
  if (state.channel.sampleRateEnabled) ch.push(`fs=${state.channel.sampleRate}Hz`);
  els.metricChannel.textContent = ch.length > 0 ? ch.join(' · ') : 'Canal Ideal (Sin ruido)';

  els.selectOctave.value = String(state.octaveShift);
  els.rangeMasterGain.value = String(state.masterGain);
  els.valMasterGain.textContent = `${Math.round(state.masterGain * 100)}%`;
  els.rangeDetune.value = String(state.detuneCents);
  els.valDetune.textContent = `${state.detuneCents}`;
}

function bindControls() {
  els.selectOctave.addEventListener('change', () => {
    state.octaveShift = Number(els.selectOctave.value);
    saveState(state);
  });

  els.rangeMasterGain.addEventListener('input', () => {
    state.masterGain = Number(els.rangeMasterGain.value);
    els.valMasterGain.textContent = `${Math.round(state.masterGain * 100)}%`;
    saveState(state);
    engine.syncMasterParams();
  });

  els.rangeDetune.addEventListener('input', () => {
    state.detuneCents = Number(els.rangeDetune.value);
    els.valDetune.textContent = `${state.detuneCents}`;
    saveState(state);
    engine.syncMasterParams();
  });

  els.btnStopAll.addEventListener('click', () => {
    engine.stopAll();
  });

  els.btnClearPinned.addEventListener('click', () => {
    noteCards.clearPinned();
  });

  // Acorde Cmaj7 (C4=60, E4=64, G4=67, B4=71) para ver 4 ondas individuales al mismo tiempo
  els.btnPlayChord.addEventListener('click', () => {
    const chord = [60, 64, 67, 71];
    chord.forEach((m) => engine.noteOn(m, 0.72, `chord_${m}`));
    setTimeout(() => {
      chord.forEach((m) => engine.noteOff(m, `chord_${m}`));
    }, 1800);
  });

  els.btnExportPreset.addEventListener('click', () => exportStateJson(state));

  els.inputImportPreset.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.harmonics)) throw new Error('Formato de preset inválido');
      state = { ...state, ...parsed };
      saveState(state);
      engine.state = state;
      engine.rebuildPeriodicWave();
      engine.syncMasterParams();
      renderPresets();
      renderHarmonics();
      updateSummaryMetrics();
    } catch (err) {
      alert(`No se pudo importar el preset: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  });

  els.btnResetState.addEventListener('click', () => {
    state = resetState();
    engine.state = state;
    engine.rebuildPeriodicWave();
    engine.syncMasterParams();
    renderPresets();
    renderHarmonics();
    updateSummaryMetrics();
  });
}

// Montar teclado polifónico
mountPianoKeyboard(
  els.pianoContainer,
  () => state.octaveShift,
  (midi) => engine.noteOn(midi, 0.85),
  (midi) => engine.noteOff(midi)
);

// Bucle de renderizado en tiempo real (60 fps)
function animate(now) {
  const active = engine.getActiveNotes();
  els.badgeActiveCount.textContent = `${active.length} activas`;
  els.badgeAudioState.textContent = active.length > 0 ? 'Transmitiendo' : 'Listo';
  els.badgeAudioState.className = `badge ${active.length > 0 ? 'emerald' : ''}`;

  const fs = engine.getSampleRate();
  const effectiveFs = state.channel.sampleRateEnabled ? state.channel.sampleRate : fs;
  els.badgeSampleRate.textContent = `fs = ${(effectiveFs / 1000).toFixed(1)} kHz`;

  drawMasterOscilloscope(els.masterOscCanvas, engine.getTimeDomainData(), state, now);
  drawMasterSpectrum(els.masterFftCanvas, engine.getFrequencyData(), fs, state.harmonics);
  noteCards.sync(active, now);

  requestAnimationFrame(animate);
}

renderPresets();
renderHarmonics();
updateSummaryMetrics();
bindControls();
requestAnimationFrame(animate);
