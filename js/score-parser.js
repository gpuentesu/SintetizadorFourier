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
export { BUILTIN_SCORES } from './builtin-scores.js';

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
