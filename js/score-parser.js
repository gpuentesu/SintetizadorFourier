/**
 * ============================================================================
 * score-parser.js — Parser de Archivos MIDI (.mid), Códigos MIDI (.txt/.csv/.json)
 *                     y Partituras en Notación ABC (.abc)
 * ============================================================================
 * Devuelve siempre una estructura normalizada:
 *   {
 *     title: string,
 *     format: 'midi' | 'json' | 'text' | 'abc',
 *     bpm: number,
 *     duration: number, // segundos
 *     events: [{ midi, name, start, duration, velocity, channel }]
 *   }
 */

import { midiToName, nameToMidi } from './fourier-math.js';

export function parseScoreFile(fileName, arrayBufferOrText) {
  const lower = (fileName || '').toLowerCase();

  if (arrayBufferOrText instanceof ArrayBuffer) {
    const bytes = new Uint8Array(arrayBufferOrText);
    // Cabecera MThd = 0x4D 0x54 0x68 0x64
    if (
      lower.endsWith('.mid') ||
      lower.endsWith('.midi') ||
      (bytes.length >= 4 && bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64)
    ) {
      return parseMidiBinary(bytes, fileName);
    }
    const text = new TextDecoder('utf-8').decode(bytes);
    return parseScoreText(text, fileName);
  }

  return parseScoreText(String(arrayBufferOrText), fileName);
}

/**
 * Parser de archivos Standard MIDI File (.mid / .midi) binario (SMF 0 y 1).
 */
export function parseMidiBinary(bytes, fileName = 'archivo.mid') {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  const readStr = (len) => {
    let s = '';
    for (let i = 0; i < len && pos < bytes.length; i++) {
      s += String.fromCharCode(bytes[pos++]);
    }
    return s;
  };
  const readU32 = () => {
    const v = view.getUint32(pos, false);
    pos += 4;
    return v;
  };
  const readU16 = () => {
    const v = view.getUint16(pos, false);
    pos += 2;
    return v;
  };
  const readVarLen = () => {
    let val = 0;
    while (pos < bytes.length) {
      const b = bytes[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  };

  const headerId = readStr(4);
  if (headerId !== 'MThd') {
    throw new Error('El archivo no tiene una cabecera MIDI válida (MThd).');
  }
  const headerLen = readU32();
  const format = readU16();
  const numTracks = readU16();
  const division = readU16();
  if (headerLen > 6) pos += headerLen - 6;

  if (division & 0x8000) {
    throw new Error('División SMPTE no soportada; usa MIDI basado en PPQN.');
  }
  const ppqn = division || 480;

  const rawNotes = []; // { tickStart, tickEnd, midi, velocity, channel }
  const tempoChanges = [{ tick: 0, usPerBeat: 500000 }]; // 120 BPM por defecto

  for (let t = 0; t < numTracks && pos < bytes.length; t++) {
    const trackId = readStr(4);
    const trackLen = readU32();
    const trackEnd = Math.min(bytes.length, pos + trackLen);

    if (trackId !== 'MTrk') {
      pos = trackEnd;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;
    const openNotes = new Map(); // `${channel}_${midi}` -> stack of { tickStart, velocity }

    while (pos < trackEnd) {
      const delta = readVarLen();
      tick += delta;
      if (pos >= trackEnd) break;

      let status = bytes[pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        // Meta evento
        const metaType = bytes[pos++];
        const len = readVarLen();
        if (metaType === 0x51 && len === 3 && pos + 3 <= trackEnd) {
          const usPerBeat = (bytes[pos] << 16) | (bytes[pos + 1] << 8) | bytes[pos + 2];
          tempoChanges.push({ tick, usPerBeat });
        }
        pos += len;
      } else if (status === 0xf0 || status === 0xf7) {
        // SysEx
        const len = readVarLen();
        pos += len;
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;

        if (type === 0xc0 || type === 0xd0) {
          pos += 1; // 1 byte de datos
        } else {
          const data1 = bytes[pos++];
          const data2 = bytes[pos++];

          if (type === 0x90 && data2 > 0) {
            const key = `${channel}_${data1}`;
            if (!openNotes.has(key)) openNotes.set(key, []);
            openNotes.get(key).push({ tickStart: tick, velocity: data2 / 127 });
          } else if (type === 0x80 || (type === 0x90 && data2 === 0)) {
            const key = `${channel}_${data1}`;
            const stack = openNotes.get(key);
            if (stack && stack.length > 0) {
              const started = stack.pop();
              rawNotes.push({
                tickStart: started.tickStart,
                tickEnd: Math.max(started.tickStart + 1, tick),
                midi: data1,
                velocity: started.velocity,
                channel,
              });
            }
          }
        }
      }
    }
    pos = trackEnd;
  }

  // Ordenar cambios de tempo y convertir ticks a segundos
  tempoChanges.sort((a, b) => a.tick - b.tick);
  const tickToSeconds = (targetTick) => {
    let sec = 0;
    let lastTick = 0;
    let usPerBeat = 500000;
    for (const tc of tempoChanges) {
      if (tc.tick >= targetTick) break;
      sec += ((tc.tick - lastTick) / ppqn) * (usPerBeat / 1e6);
      lastTick = tc.tick;
      usPerBeat = tc.usPerBeat;
    }
    sec += ((targetTick - lastTick) / ppqn) * (usPerBeat / 1e6);
    return sec;
  };

  const events = rawNotes
    .map((n) => {
      const start = tickToSeconds(n.tickStart);
      const end = tickToSeconds(n.tickEnd);
      return {
        midi: n.midi,
        name: midiToName(n.midi),
        start: Number(start.toFixed(4)),
        duration: Number(Math.max(0.05, end - start).toFixed(4)),
        velocity: Number(n.velocity.toFixed(3)),
        channel: n.channel,
      };
    })
    .sort((a, b) => a.start - b.start || a.midi - b.midi);

  const initialBpm = Math.round(60e6 / (tempoChanges[0]?.usPerBeat || 500000));
  const duration = events.reduce((acc, ev) => Math.max(acc, ev.start + ev.duration), 0);

  return {
    title: fileName,
    format: `midi (SMF ${format})`,
    bpm: initialBpm,
    duration,
    events,
  };
}

/**
 * Detecta automáticamente JSON, partitura ABC o lista de códigos MIDI / notas en texto plano.
 */
export function parseScoreText(text, fileName = 'partitura.txt') {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error('El contenido de la partitura está vacío.');
  }

  // 1. JSON
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return parseJsonScore(trimmed, fileName);
  }

  // 2. Notación ABC (si contiene cabeceras típicas X:, T:, K:, M:, L:)
  if (/^(X:|T:|K:|M:|L:|Q:)/m.test(trimmed)) {
    return parseAbcScore(trimmed, fileName);
  }

  // 3. Texto plano / CSV / Códigos MIDI
  return parsePlainMidiText(trimmed, fileName);
}

function parseJsonScore(text, fileName) {
  const parsed = JSON.parse(text);
  const arr = Array.isArray(parsed) ? parsed : parsed.notes || parsed.events || [];
  if (!Array.isArray(arr) || arr.length === 0) {
    throw new Error('El JSON debe ser un arreglo de notas o contener `notes` / `events`.');
  }

  let cursor = 0;
  const events = [];
  for (const item of arr) {
    let midi = null;
    if (typeof item === 'number') {
      midi = Math.round(item);
      events.push({
        midi,
        name: midiToName(midi),
        start: Number(cursor.toFixed(4)),
        duration: 0.45,
        velocity: 0.85,
        channel: 0,
      });
      cursor += 0.5;
      continue;
    }

    if (typeof item.midi === 'number') midi = Math.round(item.midi);
    else if (typeof item.note === 'string') midi = nameToMidi(item.note);

    if (midi === null || midi < 0 || midi > 127) continue;
    const start = typeof item.start === 'number' ? item.start : cursor;
    const duration = typeof item.duration === 'number' ? Math.max(0.05, item.duration) : 0.45;
    const velocity = typeof item.velocity === 'number' ? Math.max(0.05, Math.min(1, item.velocity)) : 0.85;
    events.push({
      midi,
      name: midiToName(midi),
      start: Number(start.toFixed(4)),
      duration: Number(duration.toFixed(4)),
      velocity,
      channel: item.channel || 0,
    });
    cursor = Math.max(cursor, start + duration);
  }

  events.sort((a, b) => a.start - b.start || a.midi - b.midi);
  const duration = events.reduce((acc, ev) => Math.max(acc, ev.start + ev.duration), 0);
  return {
    title: parsed.title || fileName,
    format: 'json',
    bpm: parsed.bpm || 120,
    duration,
    events,
  };
}

/**
 * Parser de texto/CSV con códigos MIDI o nombres de nota:
 * Formatos soportados:
 *   - Una línea por evento: `60, 0.0, 0.5, 0.8` o `C4 0.0 0.5`
 *   - Secuencia de códigos separados por espacio o coma: `60 64 67 72` o `C4 E4 G4 C5`
 *   - Duración implícita con `:`: `60:0.5 64:0.5 67:1.0` o `-` / `R` para silencio
 */
function parsePlainMidiText(text, fileName) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*$/, '').replace(/\/\/.*$/, '').trim())
    .filter(Boolean);

  const events = [];
  let cursor = 0;

  // Detectar si es formato tabular (múltiples columnas numéricas por línea: nota, inicio, duración[, vel])
  const looksTabular = lines.some((l) => {
    const parts = l.split(/[\s,;]+/).filter(Boolean);
    return parts.length >= 3 && !Number.isNaN(Number(parts[1])) && !Number.isNaN(Number(parts[2]));
  });

  if (looksTabular) {
    for (const line of lines) {
      const parts = line.split(/[\s,;]+/).filter(Boolean);
      if (parts.length < 2) continue;
      const midi = parseNoteToken(parts[0]);
      if (midi === null) continue;
      const start = Number(parts[1]);
      const dur = parts.length >= 3 ? Number(parts[2]) : 0.45;
      const vel = parts.length >= 4 ? Number(parts[3]) : 0.85;
      if (Number.isNaN(start) || Number.isNaN(dur)) continue;
      events.push({
        midi,
        name: midiToName(midi),
        start: Math.max(0, start),
        duration: Math.max(0.05, dur),
        velocity: Number.isNaN(vel) ? 0.85 : Math.max(0.05, Math.min(1, vel > 1 ? vel / 127 : vel)),
        channel: 0,
      });
    }
  } else {
    // Secuencia lineal de tokens: `60`, `C4`, `60:0.5`, `C4:1.0`, `R:0.5`
    for (const line of lines) {
      const tokens = line.split(/[\s,;]+/).filter(Boolean);
      for (const tok of tokens) {
        const [rawNote, rawDur] = tok.split(':');
        const dur = rawDur ? Math.max(0.05, Number(rawDur) || 0.45) : 0.45;
        if (rawNote === '-' || rawNote.toUpperCase() === 'R' || rawNote.toUpperCase() === 'REST') {
          cursor += dur;
          continue;
        }
        const midi = parseNoteToken(rawNote);
        if (midi === null) continue;
        events.push({
          midi,
          name: midiToName(midi),
          start: Number(cursor.toFixed(4)),
          duration: Number((dur * 0.92).toFixed(4)),
          velocity: 0.85,
          channel: 0,
        });
        cursor += dur;
      }
    }
  }

  if (events.length === 0) {
    throw new Error('No se encontraron códigos MIDI (0-127) ni notas válidas (ej. C4, F#5).');
  }

  events.sort((a, b) => a.start - b.start || a.midi - b.midi);
  const duration = events.reduce((acc, ev) => Math.max(acc, ev.start + ev.duration), 0);
  return {
    title: fileName,
    format: 'text/midi-codes',
    bpm: 120,
    duration,
    events,
  };
}

function parseNoteToken(tok) {
  const t = String(tok).trim();
  if (/^\d+$/.test(t)) {
    const n = parseInt(t, 10);
    return n >= 0 && n <= 127 ? n : null;
  }
  return nameToMidi(t);
}

/**
 * Parser ligero de partituras en notación ABC (.abc).
 */
export function parseAbcScore(text, fileName = 'partitura.abc') {
  const lines = text.split(/\r?\n/);
  let title = fileName;
  let bpm = 120;
  let defaultLen = 0.125; // L:1/8 por defecto
  const bodyLines = [];

  for (const rawLine of lines) {
    const line = rawLine.replace(/%.*$/, '').trim();
    if (!line) continue;
    if (/^T:/i.test(line)) {
      title = line.slice(2).trim() || title;
    } else if (/^L:/i.test(line)) {
      const m = /(\d+)\s*\/\s*(\d+)/.exec(line.slice(2));
      if (m) defaultLen = Number(m[1]) / Number(m[2]);
    } else if (/^Q:/i.test(line)) {
      const m = /(\d+)\s*$/.exec(line.slice(2));
      if (m) bpm = Math.max(30, Math.min(300, parseInt(m[1], 10)));
    } else if (/^[A-Za-z]:/.test(line)) {
      // Otras cabeceras (X:, M:, K:, etc.)
      continue;
    } else {
      bodyLines.push(line);
    }
  }

  const body = bodyLines.join(' ');
  const quarterSec = 60 / bpm;
  const unitSec = defaultLen * 4 * quarterSec; // duración de una unidad L:

  const baseSemitones = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const events = [];
  let cursor = 0;
  let i = 0;

  const parseDurationFactor = () => {
    let num = '';
    while (i < body.length && /\d/.test(body[i])) num += body[i++];
    let den = '';
    if (i < body.length && body[i] === '/') {
      i++;
      while (i < body.length && /\d/.test(body[i])) den += body[i++];
      const n = num ? parseInt(num, 10) : 1;
      const d = den ? parseInt(den, 10) : 2;
      return n / d;
    }
    return num ? parseInt(num, 10) : 1;
  };

  while (i < body.length) {
    const ch = body[i];
    if (/[\s|:\[\]]/.test(ch)) {
      if (ch === '[') {
        // Acorde [CEG]
        i++;
        const chordNotes = [];
        while (i < body.length && body[i] !== ']') {
          const parsed = readSingleAbcNote();
          if (parsed) chordNotes.push(parsed);
          else i++;
        }
        if (i < body.length && body[i] === ']') i++;
        const chordFactor = parseDurationFactor();
        const dur = unitSec * chordFactor;
        for (const n of chordNotes) {
          events.push({
            midi: n.midi,
            name: midiToName(n.midi),
            start: Number(cursor.toFixed(4)),
            duration: Number((dur * 0.92).toFixed(4)),
            velocity: 0.85,
            channel: 0,
          });
        }
        cursor += dur;
        continue;
      }
      i++;
      continue;
    }

    if (ch === 'z' || ch === 'Z' || ch === 'x') {
      i++;
      const factor = parseDurationFactor();
      cursor += unitSec * factor;
      continue;
    }

    const note = readSingleAbcNote();
    if (note) {
      const dur = unitSec * note.factor;
      events.push({
        midi: note.midi,
        name: midiToName(note.midi),
        start: Number(cursor.toFixed(4)),
        duration: Number((dur * 0.92).toFixed(4)),
        velocity: 0.85,
        channel: 0,
      });
      cursor += dur;
    } else {
      i++;
    }
  }

  function readSingleAbcNote() {
    let accidental = 0;
    while (i < body.length && (body[i] === '^' || body[i] === '_' || body[i] === '=')) {
      if (body[i] === '^') accidental += 1;
      else if (body[i] === '_') accidental -= 1;
      i++;
    }
    if (i >= body.length || !/[A-Ga-g]/.test(body[i])) return null;
    const letter = body[i++];
    const isLower = letter === letter.toLowerCase();
    let octave = isLower ? 5 : 4;
    while (i < body.length && (body[i] === "'" || body[i] === ',')) {
      if (body[i] === "'") octave++;
      else octave--;
      i++;
    }
    const factor = parseDurationFactor();
    const midi = (octave + 1) * 12 + baseSemitones[letter.toUpperCase()] + accidental;
    return { midi: Math.max(0, Math.min(127, midi)), factor };
  }

  if (events.length === 0) {
    throw new Error('No se encontraron notas válidas en la partitura ABC.');
  }

  const duration = events.reduce((acc, ev) => Math.max(acc, ev.start + ev.duration), 0);
  return {
    title,
    format: 'abc',
    bpm,
    duration,
    events,
  };
}

/**
 * Ejemplos integrados listos para probar sin necesidad de subir archivo.
 */
export const BUILTIN_SCORES = {
  oda_alegria: {
    label: 'Oda a la Alegría (Partitura ABC)',
    fileName: 'oda_alegria.abc',
    content: `X:1
T:Oda a la Alegría - Beethoven
M:4/4
L:1/4
Q:120
K:C
E E F G | G F E D | C C D E | E3/2 D/ D2 |
E E F G | G F E D | C C D E | D3/2 C/ C2 |`,
  },
  acordes_fourier: {
    label: 'Progresión Armónica Polifónica (JSON MIDI)',
    fileName: 'progresion_fourier.json',
    content: JSON.stringify(
      {
        title: 'Progresión Cmaj7 - Am7 - Fmaj7 - G7',
        bpm: 110,
        notes: [
          { midi: 60, start: 0.0, duration: 1.4, velocity: 0.85 },
          { midi: 64, start: 0.0, duration: 1.4, velocity: 0.8 },
          { midi: 67, start: 0.0, duration: 1.4, velocity: 0.78 },
          { midi: 71, start: 0.0, duration: 1.4, velocity: 0.75 },

          { midi: 57, start: 1.5, duration: 1.4, velocity: 0.85 },
          { midi: 60, start: 1.5, duration: 1.4, velocity: 0.8 },
          { midi: 64, start: 1.5, duration: 1.4, velocity: 0.78 },
          { midi: 67, start: 1.5, duration: 1.4, velocity: 0.75 },

          { midi: 53, start: 3.0, duration: 1.4, velocity: 0.85 },
          { midi: 57, start: 3.0, duration: 1.4, velocity: 0.8 },
          { midi: 60, start: 3.0, duration: 1.4, velocity: 0.78 },
          { midi: 64, start: 3.0, duration: 1.4, velocity: 0.75 },

          { midi: 55, start: 4.5, duration: 1.5, velocity: 0.85 },
          { midi: 59, start: 4.5, duration: 1.5, velocity: 0.8 },
          { midi: 62, start: 4.5, duration: 1.5, velocity: 0.78 },
          { midi: 65, start: 4.5, duration: 1.5, velocity: 0.75 },
        ],
      },
      null,
      2
    ),
  },
  escala_midi_codes: {
    label: 'Arpegio en Códigos MIDI (TXT)',
    fileName: 'arpegio_midi.txt',
    content: `# Códigos MIDI con duración en segundos (midi:duración)
60:0.25 64:0.25 67:0.25 72:0.25 76:0.25 72:0.25 67:0.25 64:0.25
62:0.25 65:0.25 69:0.25 74:0.25 77:0.25 74:0.25 69:0.25 65:0.25
60:0.8 64:0.8 67:0.8`,
  },
  beethoven_5: {
    label: 'Beethoven - Sinfonía n.º 5 (MIDI)',
    fileName: 'beethoven_sinfonia_5.txt',
    content: `# Beethoven - Sinfonía n.º 5 en Do menor, Op. 67 (codigo_midi inicio duracion velocidad)
67 0.00 0.18 0.90
55 0.00 0.18 0.75
67 0.22 0.18 0.90
55 0.22 0.18 0.75
67 0.44 0.18 0.90
55 0.44 0.18 0.75
63 0.66 1.10 0.95
51 0.66 1.10 0.80

65 1.95 0.18 0.88
53 1.95 0.18 0.74
65 2.17 0.18 0.88
53 2.17 0.18 0.74
65 2.39 0.18 0.88
53 2.39 0.18 0.74
62 2.61 1.25 0.95
50 2.61 1.25 0.80

67 4.05 0.18 0.85
67 4.27 0.18 0.85
67 4.49 0.18 0.85
63 4.71 0.45 0.88

68 5.20 0.18 0.90
68 5.42 0.18 0.90
68 5.64 0.18 0.90
67 5.86 0.45 0.90

72 6.35 0.18 0.95
72 6.57 0.18 0.95
72 6.79 0.18 0.95
67 7.01 0.95 0.95
48 7.01 0.95 0.82
55 7.01 0.95 0.78`,
  },
  mozart_40: {
    label: 'Mozart - Sinfonía n.º 40 (MIDI)',
    fileName: 'mozart_sinfonia_40.txt',
    content: `# Mozart - Sinfonía n.º 40 en Sol menor, K. 550 (codigo_midi inicio duracion velocidad)
43 0.00 1.60 0.65
55 0.00 1.60 0.60
75 0.00 0.18 0.85
74 0.20 0.18 0.80
74 0.40 0.35 0.82
75 0.80 0.18 0.85
74 1.00 0.18 0.80
74 1.20 0.35 0.82
75 1.60 0.18 0.88
74 1.80 0.18 0.82
74 2.00 0.35 0.84
82 2.40 0.55 0.92
55 2.40 0.55 0.72
82 3.00 0.18 0.86
81 3.20 0.25 0.84
79 3.50 0.25 0.84
79 3.80 0.18 0.80
77 4.00 0.25 0.82
75 4.30 0.25 0.82
75 4.60 0.18 0.78
74 4.80 0.25 0.80
72 5.10 0.75 0.88
48 5.10 0.75 0.72
55 5.10 0.75 0.70
74 6.00 0.18 0.85
72 6.20 0.18 0.80
72 6.40 0.35 0.82
74 6.80 0.18 0.85
72 7.00 0.18 0.80
72 7.20 0.35 0.82
74 7.60 0.18 0.88
72 7.80 0.18 0.82
72 8.00 0.35 0.84
81 8.40 0.55 0.92
50 8.40 0.55 0.72
79 9.00 1.20 0.90
62 9.00 1.20 0.75
58 9.00 1.20 0.75
43 9.00 1.20 0.75`,
  },
  dvorak_9: {
    label: 'Dvořák - Sinfonía n.º 9 Nuevo Mundo (MIDI)',
    fileName: 'dvorak_nuevo_mundo.txt',
    content: `# Dvořák - Sinfonía n.º 9 "Del Nuevo Mundo", Largo (codigo_midi inicio duracion velocidad)
65 0.00 0.70 0.82
49 0.00 1.40 0.62
68 0.75 0.35 0.84
68 1.15 0.85 0.86
65 2.10 0.65 0.82
49 2.10 1.35 0.62
63 2.80 0.35 0.80
61 3.20 1.00 0.84
63 4.30 0.45 0.80
65 4.80 0.45 0.84
68 5.30 0.45 0.86
65 5.80 0.45 0.82
63 6.30 1.15 0.80
44 6.30 1.15 0.62
65 7.60 0.70 0.84
49 7.60 1.40 0.64
68 8.35 0.35 0.86
68 8.75 0.85 0.88
65 9.70 0.65 0.84
63 10.40 0.35 0.80
61 10.80 1.00 0.84
63 11.90 0.45 0.80
65 12.40 0.45 0.82
63 12.90 0.45 0.78
61 13.40 0.55 0.82
61 14.00 1.35 0.85
56 14.00 1.35 0.70
49 14.00 1.35 0.68`,
  },
  haydn_94: {
    label: 'Haydn - Sinfonía n.º 94 La Sorpresa (MIDI)',
    fileName: 'haydn_sorpresa_94.txt',
    content: `# Haydn - Sinfonía n.º 94 "La Sorpresa", Andante (codigo_midi inicio duracion velocidad)
60 0.00 0.35 0.48
60 0.40 0.35 0.48
64 0.80 0.35 0.50
64 1.20 0.35 0.50
67 1.60 0.35 0.52
67 2.00 0.35 0.52
64 2.40 0.65 0.50
65 3.20 0.35 0.48
65 3.60 0.35 0.48
62 4.00 0.35 0.48
62 4.40 0.35 0.48
59 4.80 0.35 0.45
59 5.20 0.35 0.45
55 5.60 0.65 0.45
60 6.40 0.35 0.45
60 6.80 0.35 0.45
64 7.20 0.35 0.45
64 7.60 0.35 0.45
67 8.00 0.35 0.45
67 8.40 0.35 0.45
64 8.80 0.65 0.45
79 9.60 0.85 1.00
71 9.60 0.85 1.00
67 9.60 0.85 1.00
62 9.60 0.85 1.00
55 9.60 0.85 1.00
43 9.60 0.85 1.00`,
  },
};
