import { loadState } from './state.js';
import { midiToFreq } from './fourier-math.js';
import { FourierAudioEngine, renderScoreToWav } from './audio-engine.js';
import { parseScoreFile, parseScoreText, BUILTIN_SCORES } from './score-parser.js';
import { drawPianoRoll, drawMasterOscilloscope } from './visualizers.js';
import { NoteWaveCardsManager } from './ui-common.js';

const state = loadState();
const engine = new FourierAudioEngine(state);

const $ = (id) => document.getElementById(id);

const els = {
  exampleButtons: $('exampleButtons'),
  dropZone: $('dropZone'),
  fileInput: $('fileInput'),
  scoreEditor: $('scoreEditor'),
  btnParseEditor: $('btnParseEditor'),
  parseStatus: $('parseStatus'),

  badgeScoreFormat: $('badgeScoreFormat'),
  scoreTitle: $('scoreTitle'),
  badgePlayTime: $('badgePlayTime'),
  btnPlay: $('btnPlay'),
  btnPause: $('btnPause'),
  btnStop: $('btnStop'),
  chkLoop: $('chkLoop'),
  rangeTempoScale: $('rangeTempoScale'),
  valTempoScale: $('valTempoScale'),
  btnExportWav: $('btnExportWav'),

  metricTotalNotes: $('metricTotalNotes'),
  metricMidiRange: $('metricMidiRange'),
  metricDuration: $('metricDuration'),
  metricBpm: $('metricBpm'),

  pianoRollCanvas: $('pianoRollCanvas'),
  scoreOscCanvas: $('scoreOscCanvas'),
  scoreNoteWavesGrid: $('scoreNoteWavesGrid'),
  badgeScoreActive: $('badgeScoreActive'),
  eventsTableBody: $('eventsTableBody'),
};

const noteCards = new NoteWaveCardsManager(els.scoreNoteWavesGrid, () => state);

let currentScore = null;
let isPlaying = false;
let isPaused = false;
let playCursor = 0; // segundos dentro de la partitura
let lastTickMs = 0;
let tempoScale = 1.0;
const scheduledVoices = new Map(); // eventIndex -> voiceId

function loadParsedScore(score, rawTextIfAny = null) {
  stopPlayback();
  currentScore = score;
  if (rawTextIfAny !== null) {
    els.scoreEditor.value = rawTextIfAny;
  }

  els.badgeScoreFormat.textContent = score.format.toUpperCase();
  els.scoreTitle.textContent = score.title;
  els.metricTotalNotes.textContent = String(score.events.length);
  els.metricDuration.textContent = `${score.duration.toFixed(2)}s`;
  els.metricBpm.textContent = `${score.bpm} BPM`;

  if (score.events.length > 0) {
    let minM = 127;
    let maxM = 0;
    for (const ev of score.events) {
      if (ev.midi < minM) minM = ev.midi;
      if (ev.midi > maxM) maxM = ev.midi;
    }
    els.metricMidiRange.textContent = `${minM} – ${maxM}`;
  } else {
    els.metricMidiRange.textContent = '—';
  }

  renderEventsTable();
  els.parseStatus.textContent = `Cargado correctamente: ${score.events.length} eventos en formato ${score.format}.`;
  els.parseStatus.style.color = '#34d399';
}

function renderEventsTable() {
  els.eventsTableBody.innerHTML = '';
  if (!currentScore) return;

  const maxRows = 300;
  const list = currentScore.events.slice(0, maxRows);
  list.forEach((ev, idx) => {
    const tr = document.createElement('tr');
    tr.dataset.idx = String(idx);
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>${ev.midi}</td>
      <td><strong>${ev.name}</strong></td>
      <td>${midiToFreq(ev.midi).toFixed(2)} Hz</td>
      <td>${ev.start.toFixed(3)}</td>
      <td>${ev.duration.toFixed(3)}</td>
      <td>${Math.round((ev.velocity ?? 0.85) * 100)}%</td>
    `;
    tr.addEventListener('click', () => {
      const id = `preview_${idx}_${Date.now()}`;
      engine.noteOn(ev.midi, ev.velocity ?? 0.85, id);
      setTimeout(() => engine.noteOff(ev.midi, id), Math.min(1200, Math.max(180, ev.duration * 1000)));
    });
    els.eventsTableBody.appendChild(tr);
  });
}

function renderExampleButtons() {
  els.exampleButtons.innerHTML = '';
  for (const [key, ex] of Object.entries(BUILTIN_SCORES)) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm';
    btn.textContent = ex.label;
    btn.addEventListener('click', () => {
      const parsed = parseScoreText(ex.content, ex.fileName);
      loadParsedScore(parsed, ex.content);
    });
    els.exampleButtons.appendChild(btn);
  }
}

function startPlayback() {
  if (!currentScore || currentScore.events.length === 0) return;
  engine.ensureContext();
  if (!isPaused && playCursor >= currentScore.duration) {
    playCursor = 0;
  }
  isPlaying = true;
  isPaused = false;
  lastTickMs = performance.now();
}

function pausePlayback() {
  if (!isPlaying) return;
  isPlaying = false;
  isPaused = true;
  releaseAllScheduledVoices();
}

function stopPlayback() {
  isPlaying = false;
  isPaused = false;
  playCursor = 0;
  releaseAllScheduledVoices();
}

function releaseAllScheduledVoices() {
  if (!currentScore) return;
  for (const [idx, voiceId] of scheduledVoices.entries()) {
    const ev = currentScore.events[idx];
    if (ev) engine.noteOff(ev.midi, voiceId);
  }
  scheduledVoices.clear();
}

function stepSequencer(nowMs) {
  if (!isPlaying || !currentScore) return;

  const dt = Math.min(0.1, (nowMs - lastTickMs) / 1000) * tempoScale;
  lastTickMs = nowMs;
  playCursor += dt;

  // Activar y desactivar notas según playCursor
  currentScore.events.forEach((ev, idx) => {
    const end = ev.start + ev.duration;
    const isNowActive = playCursor >= ev.start && playCursor < end;
    const wasActive = scheduledVoices.has(idx);

    if (isNowActive && !wasActive) {
      const voiceId = `seq_${idx}_${ev.midi}`;
      scheduledVoices.set(idx, voiceId);
      engine.noteOn(ev.midi, ev.velocity ?? 0.85, voiceId);
    } else if (!isNowActive && wasActive) {
      const voiceId = scheduledVoices.get(idx);
      scheduledVoices.delete(idx);
      engine.noteOff(ev.midi, voiceId);
    }
  });

  if (playCursor >= currentScore.duration + 0.15) {
    releaseAllScheduledVoices();
    if (els.chkLoop.checked) {
      playCursor = 0;
    } else {
      isPlaying = false;
      playCursor = 0;
    }
  }
}

async function handleFile(file) {
  if (!file) return;
  try {
    const buf = await file.arrayBuffer();
    const parsed = parseScoreFile(file.name, buf);
    const isBinary = file.name.toLowerCase().endsWith('.mid') || file.name.toLowerCase().endsWith('.midi');
    const previewText = isBinary
      ? `# Archivo MIDI binario decodificado: ${file.name}\n` +
        parsed.events.slice(0, 60).map((e) => `${e.midi} ${e.start} ${e.duration} ${e.velocity}`).join('\n')
      : new TextDecoder('utf-8').decode(buf);
    loadParsedScore(parsed, previewText);
  } catch (err) {
    els.parseStatus.textContent = `Error al leer "${file.name}": ${err.message}`;
    els.parseStatus.style.color = '#fb7185';
  }
}

function bindEvents() {
  els.dropZone.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', (e) => {
    handleFile(e.target.files?.[0]);
    e.target.value = '';
  });

  els.dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.dropZone.classList.add('drag-over');
  });
  els.dropZone.addEventListener('dragleave', () => {
    els.dropZone.classList.remove('drag-over');
  });
  els.dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.dropZone.classList.remove('drag-over');
    handleFile(e.dataTransfer.files?.[0]);
  });

  els.btnParseEditor.addEventListener('click', () => {
    try {
      const parsed = parseScoreText(els.scoreEditor.value, 'editor_manual.txt');
      loadParsedScore(parsed, null);
    } catch (err) {
      els.parseStatus.textContent = `Error de sintaxis: ${err.message}`;
      els.parseStatus.style.color = '#fb7185';
    }
  });

  els.btnPlay.addEventListener('click', startPlayback);
  els.btnPause.addEventListener('click', pausePlayback);
  els.btnStop.addEventListener('click', stopPlayback);

  els.rangeTempoScale.addEventListener('input', () => {
    tempoScale = Number(els.rangeTempoScale.value);
    els.valTempoScale.textContent = `${Math.round(tempoScale * 100)}%`;
  });

  els.btnExportWav.addEventListener('click', async () => {
    if (!currentScore || currentScore.events.length === 0) {
      alert('Carga primero una partitura para exportar.');
      return;
    }
    els.btnExportWav.disabled = true;
    els.btnExportWav.textContent = 'Renderizando WAV...';
    try {
      const blob = await renderScoreToWav(currentScore.events, state, tempoScale);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(currentScore.title || 'fourier_score').replace(/[^\w.-]+/g, '_')}.wav`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`Error al exportar WAV: ${err.message}`);
    } finally {
      els.btnExportWav.disabled = false;
      els.btnExportWav.textContent = 'Exportar Audio (.wav)';
    }
  });
}

function animate(nowMs) {
  stepSequencer(nowMs);

  const dur = currentScore ? currentScore.duration : 0;
  els.badgePlayTime.textContent = `${playCursor.toFixed(2)}s / ${dur.toFixed(2)}s`;

  const active = engine.getActiveNotes();
  els.badgeScoreActive.textContent = `${active.length} activas`;

  const activeMidiSet = new Set(active.map((n) => n.midi));
  drawPianoRoll(
    els.pianoRollCanvas,
    currentScore ? currentScore.events : [],
    playCursor,
    dur,
    activeMidiSet
  );
  drawMasterOscilloscope(els.scoreOscCanvas, engine.getTimeDomainData(), state, nowMs, {
    activeNotes: active,
    sampleRate: engine.getSampleRate(),
  });
  noteCards.sync(active, nowMs);

  requestAnimationFrame(animate);
}

renderExampleButtons();
bindEvents();

// Cargar ejemplo inicial por defecto para que el usuario vea el sistema en acción al instante
const initial = BUILTIN_SCORES.oda_alegria;
loadParsedScore(parseScoreText(initial.content, initial.fileName), initial.content);
requestAnimationFrame(animate);
