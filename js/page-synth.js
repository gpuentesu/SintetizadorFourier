import {
  INSTRUMENT_CATEGORIES,
  FOURIER_PRESETS,
  loadState,
  saveState,
  resetState,
  applyPreset,
  exportStateJson,
} from './state.js';
import { computeSpectralEntropy, midiToName } from './fourier-math.js';
import { FourierAudioEngine } from './audio-engine.js';
import { drawMasterOscilloscope, drawMasterSpectrum } from './visualizers.js';
import { NoteWaveCardsManager, mountPianoKeyboard } from './ui-common.js';
import {
  analyzeAudioBufferToFourier,
  analyzeLiveFrameToFourier,
  computeRms,
  detectFundamentalFreq,
  freqToMidi,
} from './timbre-cloner.js';

let state = loadState();
const engine = new FourierAudioEngine(state);

const initialPresetObj = FOURIER_PRESETS[state.preset];
let activeCategory = initialPresetObj ? initialPresetObj.category : 'teclas';
const ALL_PRESET_KEYS = Object.keys(FOURIER_PRESETS);

const CHORD_INTERVALS = {
  none: [0],
  major: [0, 4, 7],
  minor: [0, 3, 7],
  seventh: [0, 4, 7, 10],
  fifth: [0, 7, 12],
};

const els = {
  selectInstrument: document.getElementById('selectInstrument'),
  btnPrevInstrument: document.getElementById('btnPrevInstrument'),
  btnNextInstrument: document.getElementById('btnNextInstrument'),
  categoryTabs: document.getElementById('categoryTabs'),
  presetButtons: document.getElementById('presetButtons'),
  activeInstrumentLabel: document.getElementById('activeInstrumentLabel'),
  metricEntropy: document.getElementById('metricEntropy'),
  badgeSampleRate: document.getElementById('badgeSampleRate'),
  badgeAudioState: document.getElementById('badgeAudioState'),
  badgeActiveCount: document.getElementById('badgeActiveCount'),

  btnOctDown: document.getElementById('btnOctDown'),
  btnOctUp: document.getElementById('btnOctUp'),
  valOctaveRange: document.getElementById('valOctaveRange'),
  selectPlayMode: document.getElementById('selectPlayMode'),
  selectChordMode: document.getElementById('selectChordMode'),
  selectArpMode: document.getElementById('selectArpMode'),
  rangeArpBpm: document.getElementById('rangeArpBpm'),
  valArpBpm: document.getElementById('valArpBpm'),
  btnSustain: document.getElementById('btnSustain'),
  rangeMasterGain: document.getElementById('rangeMasterGain'),
  valMasterGain: document.getElementById('valMasterGain'),

  pianoContainer: document.getElementById('pianoContainer'),
  masterOscCanvas: document.getElementById('masterOscCanvas'),
  masterFftCanvas: document.getElementById('masterFftCanvas'),

  rangeAttack: document.getElementById('rangeAttack'),
  valAttack: document.getElementById('valAttack'),
  rangeDecay: document.getElementById('rangeDecay'),
  valDecay: document.getElementById('valDecay'),
  rangeSustain: document.getElementById('rangeSustain'),
  valSustain: document.getElementById('valSustain'),
  rangeRelease: document.getElementById('rangeRelease'),
  valRelease: document.getElementById('valRelease'),

  rangeCutoff: document.getElementById('rangeCutoff'),
  valCutoff: document.getElementById('valCutoff'),
  rangeQ: document.getElementById('rangeQ'),
  valQ: document.getElementById('valQ'),
  rangeUnison: document.getElementById('rangeUnison'),
  valUnison: document.getElementById('valUnison'),
  rangeVibrato: document.getElementById('rangeVibrato'),
  valVibrato: document.getElementById('valVibrato'),
  rangeGlide: document.getElementById('rangeGlide'),
  valGlide: document.getElementById('valGlide'),
  rangeDetune: document.getElementById('rangeDetune'),
  valDetune: document.getElementById('valDetune'),

  harmonicsGrid: document.getElementById('harmonicsGrid'),
  btnOddOnly: document.getElementById('btnOddOnly'),
  btnEvenOnly: document.getElementById('btnEvenOnly'),
  btnSmoothHarmonics: document.getElementById('btnSmoothHarmonics'),
  btnRandomHarmonics: document.getElementById('btnRandomHarmonics'),
  btnClearHarmonics: document.getElementById('btnClearHarmonics'),

  noteWavesGrid: document.getElementById('noteWavesGrid'),
  btnPlayChord: document.getElementById('btnPlayChord'),
  btnClearPinned: document.getElementById('btnClearPinned'),

  btnStopAll: document.getElementById('btnStopAll'),
  btnExportPreset: document.getElementById('btnExportPreset'),
  inputImportPreset: document.getElementById('inputImportPreset'),
  btnResetState: document.getElementById('btnResetState'),

  btnMicListen: document.getElementById('btnMicListen'),
  btnMicCapture: document.getElementById('btnMicCapture'),
  inputCloneAudio: document.getElementById('inputCloneAudio'),
  btnPlayOriginal: document.getElementById('btnPlayOriginal'),
  btnPlayReplica: document.getElementById('btnPlayReplica'),
  micLevelFill: document.getElementById('micLevelFill'),
  clonerDetectedNote: document.getElementById('clonerDetectedNote'),
  clonerStatus: document.getElementById('clonerStatus'),
};

const noteCards = new NoteWaveCardsManager(els.noteWavesGrid, () => state);

// ---------------- Clonador de timbre por Fourier ----------------
let micStream = null;
let micSource = null;
let micAnalyser = null;
let micTimeBuf = null;
let lastLiveCapture = null;
let lastOriginalBuffer = null;
let lastClonedMidi = 60;
let lastClonedLabel = '';
let lastPitchCheckMs = 0;

function stopMicListening() {
  if (micSource) {
    try {
      micSource.disconnect();
    } catch {
      // Ignorar
    }
    micSource = null;
  }
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }
  micAnalyser = null;
  micTimeBuf = null;
  els.micLevelFill.style.width = '0%';
  els.btnMicListen.textContent = 'Escuchar micrófono';
  els.btnMicListen.classList.add('btn-primary');
  els.btnMicListen.classList.remove('btn-danger');
  els.btnMicCapture.disabled = true;
}

async function toggleMicListening() {
  if (micStream) {
    stopMicListening();
    els.clonerStatus.textContent = 'Micrófono detenido';
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    els.clonerStatus.textContent = 'Tu navegador no permite acceso al micrófono en este contexto';
    return;
  }
  try {
    const ctx = engine.ensureContext();
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    micSource = ctx.createMediaStreamSource(micStream);
    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 8192;
    micSource.connect(micAnalyser);
    micTimeBuf = new Float32Array(micAnalyser.fftSize);
    lastLiveCapture = null;

    els.btnMicListen.textContent = 'Detener micrófono';
    els.btnMicListen.classList.remove('btn-primary');
    els.btnMicListen.classList.add('btn-danger');
    els.btnMicCapture.disabled = false;
    els.clonerStatus.textContent = 'Escuchando — toca una nota sostenida y pulsa Capturar y replicar';
  } catch (err) {
    stopMicListening();
    els.clonerStatus.textContent = `No se pudo abrir el micrófono: ${err.message}`;
  }
}

function applyClonedTimbre(result, labelText) {
  state.preset = 'custom';
  state.harmonics = result.harmonics;
  if (result.adsr) {
    state.adsr = { ...state.adsr, ...result.adsr };
  }
  state.filter.enabled = true;
  state.filter.cutoff = 9000;
  state.filter.q = 1.0;

  lastClonedMidi = result.midi || 60;
  lastClonedLabel = labelText;

  saveState(state);
  engine.state = state;
  engine.rebuildPeriodicWave();
  engine.syncMasterParams();
  renderPresets();
  renderHarmonics();
  syncControlsFromState();

  els.activeInstrumentLabel.textContent = labelText;
  els.clonerDetectedNote.textContent = `${result.noteName} · ${result.f0.toFixed(1)} Hz`;
  els.clonerStatus.textContent = `Replicado con 16 armónicos de Fourier desde ${result.noteName}`;
  els.btnPlayReplica.disabled = false;

  // Reproducir brevemente la nota replicada para escuchar el resultado inmediato
  const previewId = `clone_preview_${Date.now()}`;
  engine.noteOn(lastClonedMidi, 0.85, previewId);
  setTimeout(() => engine.noteOff(lastClonedMidi, previewId, false, true), 950);
}

function captureFromLiveMic() {
  if (!micAnalyser || !micTimeBuf) return;
  const ctx = engine.ensureContext();
  micAnalyser.getFloatTimeDomainData(micTimeBuf);

  let result = analyzeLiveFrameToFourier(micTimeBuf, ctx.sampleRate);
  if (!result && lastLiveCapture) {
    result = lastLiveCapture;
  }
  if (!result) {
    els.clonerStatus.textContent = 'No se detectó una nota clara todavía — toca más cerca del micrófono';
    return;
  }
  applyClonedTimbre(result, `Clonado por micrófono · ${result.noteName}`);
}

function pollMicLive(now) {
  if (!micAnalyser || !micTimeBuf) return;
  micAnalyser.getFloatTimeDomainData(micTimeBuf);
  const rms = computeRms(micTimeBuf);
  const pct = Math.min(100, Math.round(rms * 420));
  els.micLevelFill.style.width = `${pct}%`;

  if (now - lastPitchCheckMs > 120 && rms > 0.012) {
    lastPitchCheckMs = now;
    const fs = engine.getSampleRate();
    const f0 = detectFundamentalFreq(micTimeBuf, fs);
    if (f0) {
      const midi = freqToMidi(f0);
      const name = midiToName(midi);
      els.clonerDetectedNote.textContent = `${name} · ${f0.toFixed(1)} Hz`;
      const liveRes = analyzeLiveFrameToFourier(micTimeBuf, fs);
      if (liveRes) lastLiveCapture = liveRes;
    }
  }
}

// ---------------- Arpegiador y gestión de teclas ----------------
const heldBaseNotes = new Set();
const activeChordNotesByBase = new Map();
let arpTimer = null;
let arpStepIndex = 0;
let arpDirection = 1;
let lastArpMidi = null;

function expandWithChord(baseMidi) {
  const mode = state.synth?.chordMode || 'none';
  const intervals = CHORD_INTERVALS[mode] || [0];
  return intervals
    .map((offset) => baseMidi + offset)
    .filter((m) => m >= 24 && m <= 108);
}

function getArpPool() {
  const set = new Set();
  for (const base of heldBaseNotes) {
    for (const m of expandWithChord(base)) set.add(m);
  }
  return Array.from(set).sort((a, b) => a - b);
}

function stopArpLoop() {
  if (arpTimer) {
    clearInterval(arpTimer);
    arpTimer = null;
  }
  if (lastArpMidi !== null) {
    engine.noteOff(lastArpMidi, `arp_${lastArpMidi}`, false, true);
    lastArpMidi = null;
  }
  arpStepIndex = 0;
  arpDirection = 1;
}

function tickArpeggiator() {
  const pool = getArpPool();
  if (pool.length === 0) {
    stopArpLoop();
    return;
  }

  if (lastArpMidi !== null) {
    engine.noteOff(lastArpMidi, `arp_${lastArpMidi}`, false, true);
  }

  const mode = state.synth.arpMode;
  let midi;
  if (mode === 'random') {
    midi = pool[Math.floor(Math.random() * pool.length)];
  } else if (mode === 'down') {
    const idx = ((pool.length - 1) - (arpStepIndex % pool.length) + pool.length) % pool.length;
    midi = pool[idx];
    arpStepIndex++;
  } else if (mode === 'updown') {
    if (pool.length === 1) {
      midi = pool[0];
    } else {
      if (arpStepIndex >= pool.length) {
        arpStepIndex = pool.length - 2;
        arpDirection = -1;
      } else if (arpStepIndex < 0) {
        arpStepIndex = 1;
        arpDirection = 1;
      }
      midi = pool[arpStepIndex];
      arpStepIndex += arpDirection;
    }
  } else {
    midi = pool[arpStepIndex % pool.length];
    arpStepIndex++;
  }

  lastArpMidi = midi;
  engine.noteOn(midi, 0.82, `arp_${midi}`);
}

function restartArpLoopIfNeeded() {
  if (state.synth.arpMode === 'off') {
    stopArpLoop();
    return;
  }
  if (heldBaseNotes.size === 0) {
    stopArpLoop();
    return;
  }
  if (arpTimer) clearInterval(arpTimer);
  const stepMs = Math.max(70, Math.round((60000 / Math.max(60, state.synth.arpBpm)) / 2));
  tickArpeggiator();
  arpTimer = setInterval(tickArpeggiator, stepMs);
}

function handleKeyDown(baseMidi) {
  heldBaseNotes.add(baseMidi);
  if (state.synth.arpMode !== 'off') {
    if (!arpTimer) restartArpLoopIfNeeded();
    return;
  }
  const notes = expandWithChord(baseMidi);
  activeChordNotesByBase.set(baseMidi, notes);
  notes.forEach((m, i) => {
    const vel = i === 0 ? 0.85 : 0.7;
    engine.noteOn(m, vel, notes.length > 1 ? `kbd_${baseMidi}_${m}` : null);
  });
}

function handleKeyUp(baseMidi) {
  heldBaseNotes.delete(baseMidi);
  if (state.synth.arpMode !== 'off') {
    if (heldBaseNotes.size === 0) stopArpLoop();
    return;
  }
  const notes = activeChordNotesByBase.get(baseMidi) || [baseMidi];
  activeChordNotesByBase.delete(baseMidi);
  notes.forEach((m) => {
    engine.noteOff(m, notes.length > 1 ? `kbd_${baseMidi}_${m}` : null);
  });
}

// ---------------- Renderizado de selector, categorías e instrumentos ----------------
function populateInstrumentSelect() {
  els.selectInstrument.innerHTML = '';
  for (const cat of INSTRUMENT_CATEGORIES) {
    const group = document.createElement('optgroup');
    group.label = cat.label;
    for (const [key, preset] of Object.entries(FOURIER_PRESETS)) {
      if (preset.category !== cat.id) continue;
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = preset.label;
      group.appendChild(opt);
    }
    els.selectInstrument.appendChild(group);
  }
  const customOpt = document.createElement('option');
  customOpt.value = 'custom';
  customOpt.textContent = 'Timbre personalizado';
  els.selectInstrument.appendChild(customOpt);
}

function selectInstrumentByKey(key) {
  if (!FOURIER_PRESETS[key]) return;
  state = applyPreset(state, key);
  activeCategory = FOURIER_PRESETS[key].category;
  engine.state = state;
  engine.rebuildPeriodicWave();
  engine.syncMasterParams();
  renderCategories();
  renderPresets();
  renderHarmonics();
  syncControlsFromState();
}

function renderCategories() {
  els.categoryTabs.innerHTML = '';
  for (const cat of INSTRUMENT_CATEGORIES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `category-tab ${activeCategory === cat.id ? 'active' : ''}`;
    btn.textContent = cat.label;
    btn.addEventListener('click', () => {
      activeCategory = cat.id;
      renderCategories();
      renderPresets();
    });
    els.categoryTabs.appendChild(btn);
  }
}

function renderPresets() {
  els.presetButtons.innerHTML = '';
  for (const [key, preset] of Object.entries(FOURIER_PRESETS)) {
    if (preset.category !== activeCategory) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn-sm ${state.preset === key ? 'btn-primary' : ''}`;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => selectInstrumentByKey(key));
    els.presetButtons.appendChild(btn);
  }
}

// ---------------- Banco de Armónicos de Fourier ----------------
function renderHarmonics() {
  els.harmonicsGrid.innerHTML = '';
  state.harmonics.forEach((h, idx) => {
    const col = document.createElement('div');
    col.className = `harmonic-col ${h.amp > 0 && !h.muted ? 'active' : ''} ${h.muted ? 'muted' : ''}`;
    col.innerHTML = `
      <span class="harmonic-index" title="Silenciar o activar armónico ${h.k}">k=${h.k}</span>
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
      updateHeaderReadout();
    });

    ampInput.addEventListener('input', () => {
      state.harmonics[idx].amp = Number(ampInput.value);
      state.preset = 'custom';
      ampVal.textContent = state.harmonics[idx].amp.toFixed(2);
      col.classList.toggle('active', state.harmonics[idx].amp > 0 && !state.harmonics[idx].muted);
      saveState(state);
      engine.rebuildPeriodicWave();
      renderPresets();
      updateHeaderReadout();
    });

    phaseInput.addEventListener('input', () => {
      state.harmonics[idx].phase = Number(phaseInput.value);
      state.preset = 'custom';
      phaseVal.textContent = `${state.harmonics[idx].phase}°`;
      saveState(state);
      engine.rebuildPeriodicWave();
      renderPresets();
      updateHeaderReadout();
    });

    els.harmonicsGrid.appendChild(col);
  });
}

function updateHeaderReadout() {
  const ent = computeSpectralEntropy(state.harmonics);
  els.metricEntropy.textContent = `${ent.bits.toFixed(2)} bits`;
  const preset = FOURIER_PRESETS[state.preset];
  els.activeInstrumentLabel.textContent = preset ? preset.label : 'Timbre personalizado';
  els.selectInstrument.value = preset ? state.preset : 'custom';
}

function updateOctaveDisplay() {
  const lowMidi = Math.max(24, Math.min(84, 48 + state.octaveShift * 12));
  const highMidi = Math.min(108, lowMidi + 23);
  els.valOctaveRange.textContent = `${midiToName(lowMidi)} – ${midiToName(highMidi)}`;
}

function syncControlsFromState() {
  updateHeaderReadout();
  updateOctaveDisplay();

  els.selectPlayMode.value = state.synth.playMode;
  els.selectChordMode.value = state.synth.chordMode;
  els.selectArpMode.value = state.synth.arpMode;
  els.rangeArpBpm.value = String(state.synth.arpBpm);
  els.valArpBpm.textContent = `${state.synth.arpBpm} BPM`;

  els.btnSustain.classList.toggle('btn-primary', Boolean(state.synth.sustainPedal));

  els.rangeMasterGain.value = String(state.masterGain);
  els.valMasterGain.textContent = `${Math.round(state.masterGain * 100)}%`;

  els.rangeAttack.value = String(state.adsr.attack);
  els.valAttack.textContent = `${Math.round(state.adsr.attack * 1000)} ms`;
  els.rangeDecay.value = String(state.adsr.decay);
  els.valDecay.textContent = `${Math.round(state.adsr.decay * 1000)} ms`;
  els.rangeSustain.value = String(state.adsr.sustain);
  els.valSustain.textContent = `${Math.round(state.adsr.sustain * 100)}%`;
  els.rangeRelease.value = String(state.adsr.release);
  els.valRelease.textContent = `${Math.round(state.adsr.release * 1000)} ms`;

  els.rangeCutoff.value = String(state.filter.cutoff);
  els.valCutoff.textContent = `${Math.round(state.filter.cutoff)} Hz`;
  els.rangeQ.value = String(state.filter.q);
  els.valQ.textContent = Number(state.filter.q).toFixed(1);

  els.rangeUnison.value = String(state.synth.unison || 0);
  els.valUnison.textContent = `${Math.round((state.synth.unison || 0) * 100)}%`;

  const vibDepth = state.lfo.enabled && state.lfo.target === 'pitch' ? state.lfo.depth : 0;
  els.rangeVibrato.value = String(vibDepth);
  els.valVibrato.textContent = `${Math.round(vibDepth)}%`;

  els.rangeGlide.value = String(state.synth.glide || 0);
  els.valGlide.textContent = `${Math.round((state.synth.glide || 0) * 1000)} ms`;

  els.rangeDetune.value = String(state.detuneCents);
  els.valDetune.textContent = `${state.detuneCents}`;
}

function applyHarmonicTransform(transformFn) {
  state.harmonics = state.harmonics.map((h, i) => transformFn(h, i + 1));
  state.preset = 'custom';
  saveState(state);
  engine.rebuildPeriodicWave();
  renderPresets();
  renderHarmonics();
  updateHeaderReadout();
}

function bindControls() {
  els.selectInstrument.addEventListener('change', () => {
    const val = els.selectInstrument.value;
    if (FOURIER_PRESETS[val]) {
      selectInstrumentByKey(val);
    }
    els.selectInstrument.blur();
  });

  els.btnPrevInstrument.addEventListener('click', () => {
    const idx = ALL_PRESET_KEYS.indexOf(state.preset);
    const nextIdx = idx <= 0 ? ALL_PRESET_KEYS.length - 1 : idx - 1;
    selectInstrumentByKey(ALL_PRESET_KEYS[nextIdx]);
  });

  els.btnNextInstrument.addEventListener('click', () => {
    const idx = ALL_PRESET_KEYS.indexOf(state.preset);
    const nextIdx = idx < 0 || idx >= ALL_PRESET_KEYS.length - 1 ? 0 : idx + 1;
    selectInstrumentByKey(ALL_PRESET_KEYS[nextIdx]);
  });

  els.btnOctDown.addEventListener('click', () => {
    state.octaveShift = Math.max(-2, state.octaveShift - 1);
    saveState(state);
    updateOctaveDisplay();
  });

  els.btnOctUp.addEventListener('click', () => {
    state.octaveShift = Math.min(2, state.octaveShift + 1);
    saveState(state);
    updateOctaveDisplay();
  });

  els.selectPlayMode.addEventListener('change', () => {
    state.synth.playMode = els.selectPlayMode.value;
    saveState(state);
  });

  els.selectChordMode.addEventListener('change', () => {
    state.synth.chordMode = els.selectChordMode.value;
    saveState(state);
  });

  els.selectArpMode.addEventListener('change', () => {
    state.synth.arpMode = els.selectArpMode.value;
    saveState(state);
    if (state.synth.arpMode === 'off') {
      stopArpLoop();
    } else if (heldBaseNotes.size > 0) {
      restartArpLoopIfNeeded();
    }
  });

  els.rangeArpBpm.addEventListener('input', () => {
    state.synth.arpBpm = Number(els.rangeArpBpm.value);
    els.valArpBpm.textContent = `${state.synth.arpBpm} BPM`;
    saveState(state);
    if (arpTimer) restartArpLoopIfNeeded();
  });

let sustainLatched = false;

  els.btnSustain.addEventListener('click', () => {
    sustainLatched = !sustainLatched;
    engine.setSustain(sustainLatched);
    els.btnSustain.classList.toggle('btn-primary', sustainLatched);
    els.btnSustain.blur();
  });

  els.rangeMasterGain.addEventListener('input', () => {
    state.masterGain = Number(els.rangeMasterGain.value);
    els.valMasterGain.textContent = `${Math.round(state.masterGain * 100)}%`;
    saveState(state);
    engine.syncMasterParams();
  });

  // ADSR
  els.rangeAttack.addEventListener('input', () => {
    state.adsr.attack = Number(els.rangeAttack.value);
    els.valAttack.textContent = `${Math.round(state.adsr.attack * 1000)} ms`;
    saveState(state);
  });
  els.rangeDecay.addEventListener('input', () => {
    state.adsr.decay = Number(els.rangeDecay.value);
    els.valDecay.textContent = `${Math.round(state.adsr.decay * 1000)} ms`;
    saveState(state);
  });
  els.rangeSustain.addEventListener('input', () => {
    state.adsr.sustain = Number(els.rangeSustain.value);
    els.valSustain.textContent = `${Math.round(state.adsr.sustain * 100)}%`;
    saveState(state);
  });
  els.rangeRelease.addEventListener('input', () => {
    state.adsr.release = Number(els.rangeRelease.value);
    els.valRelease.textContent = `${Math.round(state.adsr.release * 1000)} ms`;
    saveState(state);
  });

  // Filtro y expresión
  els.rangeCutoff.addEventListener('input', () => {
    state.filter.enabled = true;
    state.filter.cutoff = Number(els.rangeCutoff.value);
    els.valCutoff.textContent = `${Math.round(state.filter.cutoff)} Hz`;
    saveState(state);
    engine.syncMasterParams();
  });

  els.rangeQ.addEventListener('input', () => {
    state.filter.enabled = true;
    state.filter.q = Number(els.rangeQ.value);
    els.valQ.textContent = Number(state.filter.q).toFixed(1);
    saveState(state);
    engine.syncMasterParams();
  });

  els.rangeUnison.addEventListener('input', () => {
    state.synth.unison = Number(els.rangeUnison.value);
    els.valUnison.textContent = `${Math.round(state.synth.unison * 100)}%`;
    saveState(state);
    engine.syncMasterParams();
  });

  els.rangeVibrato.addEventListener('input', () => {
    const val = Number(els.rangeVibrato.value);
    state.lfo.enabled = val > 0;
    state.lfo.target = 'pitch';
    state.lfo.rate = state.lfo.rate || 5.2;
    state.lfo.depth = val;
    els.valVibrato.textContent = `${Math.round(val)}%`;
    saveState(state);
    engine.syncMasterParams();
  });

  els.rangeGlide.addEventListener('input', () => {
    state.synth.glide = Number(els.rangeGlide.value);
    els.valGlide.textContent = `${Math.round(state.synth.glide * 1000)} ms`;
    saveState(state);
  });

  els.rangeDetune.addEventListener('input', () => {
    state.detuneCents = Number(els.rangeDetune.value);
    els.valDetune.textContent = `${state.detuneCents}`;
    saveState(state);
    engine.syncMasterParams();
  });

  // Herramientas rápidas de armónicos
  els.btnOddOnly.addEventListener('click', () => {
    applyHarmonicTransform((h, k) => ({ ...h, amp: k % 2 === 1 ? h.amp : 0, muted: false }));
  });

  els.btnEvenOnly.addEventListener('click', () => {
    applyHarmonicTransform((h, k) => ({ ...h, amp: k === 1 ? Math.max(0.5, h.amp) : k % 2 === 0 ? h.amp : 0, muted: false }));
  });

  els.btnSmoothHarmonics.addEventListener('click', () => {
    applyHarmonicTransform((h, k) => ({
      ...h,
      amp: Number((h.amp / Math.pow(k, 0.35)).toFixed(3)),
      muted: false,
    }));
  });

  els.btnRandomHarmonics.addEventListener('click', () => {
    applyHarmonicTransform((h, k) => ({
      ...h,
      amp: Number((Math.random() / Math.pow(k, 0.45)).toFixed(2)),
      phase: Math.round((Math.random() * 360 - 180) / 15) * 15,
      muted: false,
    }));
  });

  els.btnClearHarmonics.addEventListener('click', () => {
    applyHarmonicTransform((h, k) => ({ ...h, amp: k === 1 ? 1 : 0, phase: 0, muted: false }));
  });

  els.btnStopAll.addEventListener('click', () => {
    heldBaseNotes.clear();
    activeChordNotesByBase.clear();
    stopArpLoop();
    sustainLatched = false;
    engine.setSustain(false);
    els.btnSustain.classList.remove('btn-primary');
    engine.stopAll();
  });

  els.btnClearPinned.addEventListener('click', () => {
    noteCards.clearPinned();
  });

  els.btnPlayChord.addEventListener('click', () => {
    const chord = [60, 64, 67, 71];
    chord.forEach((m, idx) => {
      setTimeout(() => engine.noteOn(m, 0.72, `chord_${m}`), idx * 45);
    });
    setTimeout(() => {
      chord.forEach((m) => engine.noteOff(m, `chord_${m}`, false, true));
    }, 1800);
  });

  els.btnExportPreset.addEventListener('click', () => exportStateJson(state));

  els.inputImportPreset.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.harmonics)) throw new Error('Archivo inválido');
      state = {
        ...state,
        ...parsed,
        synth: { ...state.synth, ...(parsed.synth || {}), sustainPedal: false },
        adsr: { ...state.adsr, ...(parsed.adsr || {}) },
        filter: { ...state.filter, ...(parsed.filter || {}) },
        lfo: { ...state.lfo, ...(parsed.lfo || {}) },
      };
      saveState(state);
      engine.state = state;
      engine.rebuildPeriodicWave();
      engine.syncMasterParams();
      renderCategories();
      renderPresets();
      renderHarmonics();
      syncControlsFromState();
    } catch (err) {
      alert(`No se pudo importar: ${err.message}`);
    } finally {
      e.target.value = '';
    }
  });

  els.btnResetState.addEventListener('click', () => {
    stopArpLoop();
    heldBaseNotes.clear();
    state = resetState();
    activeCategory = FOURIER_PRESETS[state.preset]?.category || 'teclas';
    engine.state = state;
    engine.rebuildPeriodicWave();
    engine.syncMasterParams();
    renderCategories();
    renderPresets();
    renderHarmonics();
    syncControlsFromState();
  });

  // Clonador de timbre por Fourier
  els.btnMicListen.addEventListener('click', toggleMicListening);
  els.btnMicCapture.addEventListener('click', captureFromLiveMic);

  els.inputCloneAudio.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    els.clonerStatus.textContent = `Analizando ${file.name}...`;
    try {
      const ctx = engine.ensureContext();
      const arrayBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      lastOriginalBuffer = decoded;
      els.btnPlayOriginal.disabled = false;

      const result = analyzeAudioBufferToFourier(decoded);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      applyClonedTimbre(result, `Clonado · ${cleanName}`);
    } catch (err) {
      els.clonerStatus.textContent = `No se pudo replicar el audio: ${err.message}`;
    } finally {
      e.target.value = '';
    }
  });

  els.btnPlayOriginal.addEventListener('click', () => {
    if (!lastOriginalBuffer) return;
    const ctx = engine.ensureContext();
    const src = ctx.createBufferSource();
    src.buffer = lastOriginalBuffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(0.85, Math.max(0.25, state.masterGain * 1.4));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  });

  els.btnPlayReplica.addEventListener('click', () => {
    const id = `replica_demo_${Date.now()}`;
    engine.noteOn(lastClonedMidi, 0.85, id);
    setTimeout(() => engine.noteOff(lastClonedMidi, id, false, true), 1100);
  });

  // Atajos de teclado: Barra espaciadora para Sustain, [ y ] para octava
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && !sustainLatched) {
        engine.setSustain(true);
        els.btnSustain.classList.add('btn-primary');
      }
    } else if (e.key === '[' || e.key === '-') {
      state.octaveShift = Math.max(-2, state.octaveShift - 1);
      saveState(state);
      updateOctaveDisplay();
    } else if (e.key === ']' || e.key === '+') {
      state.octaveShift = Math.min(2, state.octaveShift + 1);
      saveState(state);
      updateOctaveDisplay();
    }
  });

  window.addEventListener('keyup', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!sustainLatched) {
        engine.setSustain(false);
        els.btnSustain.classList.remove('btn-primary');
      }
    }
  });

  window.addEventListener('blur', () => {
    heldBaseNotes.clear();
    activeChordNotesByBase.clear();
    stopArpLoop();
    if (!sustainLatched) {
      engine.setSustain(false);
      els.btnSustain.classList.remove('btn-primary');
    }
  });
}

// Montar teclado polifónico
mountPianoKeyboard(
  els.pianoContainer,
  () => state.octaveShift,
  (midi) => handleKeyDown(midi),
  (midi) => handleKeyUp(midi)
);

// Bucle de renderizado en tiempo real
function animate(now) {
  pollMicLive(now);

  const active = engine.getActiveNotes();
  els.badgeActiveCount.textContent = `${active.length} activas`;
  els.badgeAudioState.textContent = active.length > 0 ? 'Sonando' : 'Listo';

  const fs = engine.getSampleRate();
  const effectiveFs = state.channel.sampleRateEnabled ? state.channel.sampleRate : fs;
  els.badgeSampleRate.textContent = `${(effectiveFs / 1000).toFixed(1)} kHz`;

  drawMasterOscilloscope(els.masterOscCanvas, engine.getTimeDomainData(), state, now, {
    activeNotes: active,
    sampleRate: fs,
  });
  drawMasterSpectrum(els.masterFftCanvas, engine.getFrequencyData(), fs, state.harmonics);
  noteCards.sync(active, now);

  requestAnimationFrame(animate);
}

populateInstrumentSelect();
renderCategories();
renderPresets();
renderHarmonics();
syncControlsFromState();
bindControls();
requestAnimationFrame(animate);
