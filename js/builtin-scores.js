/**
 * builtin-scores.js — Biblioteca de 12 piezas completas (>= 60 s cada una)
 * con instrumento y ajuste recomendado de Series de Fourier.
 */

import { nameToMidi } from './fourier-math.js';

/**
 * Convierte una lista de notas [nombreNota, beatInicio, duracionBeats, velocidad]
 * a texto tabular `midi inicio duracion velocidad` en segundos.
 */
function buildTabularScore(title, bpm, noteTuples) {
  const secPerBeat = 60 / bpm;
  const lines = [`# ${title} | BPM: ${bpm}`];
  const sorted = [...noteTuples].sort((a, b) => a[1] - b[1]);
  for (const [note, beatStart, beatDur, vel = 0.82] of sorted) {
    const midi = typeof note === 'number' ? note : nameToMidi(note);
    if (midi === null) continue;
    const startSec = (beatStart * secPerBeat).toFixed(3);
    const durSec = Math.max(0.06, beatDur * secPerBeat).toFixed(3);
    lines.push(`${midi} ${startSec} ${durSec} ${vel.toFixed(2)}`);
  }
  return lines.join('\n');
}

function addSeq(out, seq, startBeat, defaultVel = 0.82) {
  let cursor = startBeat;
  for (const item of seq) {
    const [note, dur, vel = defaultVel] = item;
    if (note && note !== 'R') {
      if (Array.isArray(note)) {
        for (const n of note) out.push([n, cursor, dur * 0.94, vel]);
      } else {
        out.push([note, cursor, dur * 0.92, vel]);
      }
    }
    cursor += dur;
  }
  return cursor;
}

function addChordArp(out, chordNotes, startBeat, stepDur, repeats = 1, vel = 0.68) {
  let c = startBeat;
  for (let r = 0; r < repeats; r++) {
    for (const n of chordNotes) {
      out.push([n, c, stepDur * 1.4, vel]);
      c += stepDur;
    }
  }
  return c;
}

// 1. Beethoven — Para Elisa (~72s)
function makeFurElise() {
  const bpm = 124;
  const n = [];
  const themeA = (offset) => {
    let b = offset;
    const mel = [
      ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['A4', 1.0], ['R', 0.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
      ['B4', 1.0], ['R', 0.5], ['E4', 0.5], ['G#4', 0.5], ['B4', 0.5],
      ['C5', 1.0], ['R', 0.5], ['E4', 0.5],
      ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['B4', 0.5], ['D5', 0.5], ['C5', 0.5],
      ['A4', 1.0], ['R', 0.5], ['C4', 0.5], ['E4', 0.5], ['A4', 0.5],
      ['B4', 1.0], ['R', 0.5], ['E4', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['A4', 1.5], ['R', 0.5],
    ];
    addSeq(n, mel, b, 0.86);
    // Acompañamiento arpegiado mano izquierda
    addChordArp(n, ['A2', 'E3', 'A3'], b + 4.0, 0.5, 1, 0.62);
    addChordArp(n, ['E2', 'E3', 'G#3'], b + 7.0, 0.5, 1, 0.62);
    addChordArp(n, ['A2', 'E3', 'A3'], b + 10.0, 0.5, 1, 0.62);
    addChordArp(n, ['A2', 'E3', 'A3'], b + 16.0, 0.5, 1, 0.62);
    addChordArp(n, ['E2', 'E3', 'G#3'], b + 19.0, 0.5, 1, 0.62);
    addChordArp(n, ['A2', 'E3', 'A3'], b + 22.0, 0.5, 1, 0.62);
    return b + 24.0;
  };

  const sectionB = (offset) => {
    let b = offset;
    const mel = [
      ['B4', 0.5], ['C5', 0.5], ['D5', 0.5], ['E5', 1.5],
      ['G4', 0.5], ['F5', 0.5], ['E5', 0.5], ['D5', 1.5],
      ['F4', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 1.5],
      ['E4', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1.5],
      ['E4', 0.5], ['E5', 0.5], ['E4', 0.5], ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5],
      ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5], ['D#5', 0.5], ['E5', 0.5],
    ];
    addSeq(n, mel, b, 0.85);
    addChordArp(n, ['C3', 'G3', 'C4'], b + 1.5, 0.5, 1, 0.62);
    addChordArp(n, ['G2', 'G3', 'B3'], b + 4.5, 0.5, 1, 0.62);
    addChordArp(n, ['A2', 'E3', 'A3'], b + 7.5, 0.5, 1, 0.62);
    addChordArp(n, ['E2', 'E3', 'G#3'], b + 10.5, 0.5, 1, 0.62);
    return b + 18.0;
  };

  const sectionC = (offset) => {
    let b = offset;
    const chords = [
      ['F3', 'A3', 'C4'], ['F3', 'A3', 'C4'], ['C3', 'G3', 'C4'], ['G2', 'D3', 'G3'],
      ['A2', 'E3', 'A3'], ['F3', 'A3', 'C4'], ['D3', 'F3', 'A3'], ['E2', 'B2', 'E3'],
    ];
    const mel = [
      ['C5', 1.5], ['A4', 0.5], ['C5', 0.5], ['F5', 0.5],
      ['E5', 1.5], ['D5', 0.5], ['C5', 0.5], ['B4', 0.5],
      ['C5', 1.0], ['E5', 1.0], ['G5', 1.0],
      ['F5', 1.5], ['E5', 0.5], ['D5', 1.0],
      ['E5', 1.0], ['C5', 1.0], ['A4', 1.0],
      ['F5', 1.0], ['D5', 1.0], ['A4', 1.0],
      ['B4', 1.5], ['C5', 0.5], ['D5', 1.0],
      ['E5', 2.0], ['R', 1.0],
    ];
    addSeq(n, mel, b, 0.86);
    chords.forEach((ch, idx) => addChordArp(n, ch, b + idx * 3.0, 0.5, 2, 0.58));
    return b + 24.0;
  };

  let cur = 0;
  cur = themeA(cur);
  cur = themeA(cur);
  cur = sectionB(cur);
  cur = themeA(cur);
  cur = sectionC(cur);
  cur = themeA(cur);
  cur = sectionB(cur);
  cur = themeA(cur);
  n.push(['A2', cur, 3.0, 0.72], ['E3', cur, 3.0, 0.72], ['A4', cur, 3.0, 0.85]);

  return buildTabularScore('Beethoven - Para Elisa', bpm, n);
}

// 2. Pachelbel — Canon en Re mayor (~75s)
function makePachelbelCanon() {
  const bpm = 76;
  const n = [];
  const bassProg = ['D3', 'A2', 'B2', 'F#2', 'G2', 'D2', 'G2', 'A2'];
  const chordProg = [
    ['D4', 'F#4', 'A4'], ['A3', 'C#4', 'E4'], ['B3', 'D4', 'F#4'], ['F#3', 'A3', 'C#4'],
    ['G3', 'B3', 'D4'], ['D3', 'F#3', 'A3'], ['G3', 'B3', 'D4'], ['A3', 'C#4', 'E4'],
  ];

  // 6 vueltas de 16 beats = 96 beats (~75.8s)
  for (let cycle = 0; cycle < 6; cycle++) {
    const base = cycle * 16;
    bassProg.forEach((bn, idx) => {
      n.push([bn, base + idx * 2, 1.9, 0.72]);
      if (cycle >= 1) {
        for (const cn of chordProg[idx]) {
          n.push([cn, base + idx * 2, 1.8, 0.52]);
        }
      }
    });

    if (cycle === 1) {
      const m = [['F#5', 2], ['E5', 2], ['D5', 2], ['C#5', 2], ['B4', 2], ['A4', 2], ['B4', 2], ['C#5', 2]];
      addSeq(n, m, base, 0.84);
    } else if (cycle === 2) {
      const m = [
        ['D5', 1], ['F#5', 1], ['A5', 1], ['G5', 1], ['F#5', 1], ['D5', 1], ['F#5', 1], ['E5', 1],
        ['D5', 1], ['B4', 1], ['D5', 1], ['A5', 1], ['G5', 1], ['B5', 1], ['A5', 1], ['G5', 1],
      ];
      addSeq(n, m, base, 0.86);
    } else if (cycle === 3 || cycle === 4) {
      const m = [
        ['F#5', 0.5], ['D5', 0.5], ['E5', 0.5], ['F#5', 0.5], ['E5', 0.5], ['A4', 0.5], ['C#5', 0.5], ['E5', 0.5],
        ['D5', 0.5], ['B4', 0.5], ['D5', 0.5], ['F#5', 0.5], ['A4', 0.5], ['C#5', 0.5], ['F#5', 0.5], ['E5', 0.5],
        ['D5', 0.5], ['G4', 0.5], ['B4', 0.5], ['D5', 0.5], ['A4', 0.5], ['D5', 0.5], ['F#5', 0.5], ['D5', 0.5],
        ['B4', 0.5], ['D5', 0.5], ['G5', 0.5], ['F#5', 0.5], ['E5', 0.5], ['A5', 0.5], ['G5', 0.5], ['E5', 0.5],
      ];
      addSeq(n, m, base, 0.88);
    } else if (cycle === 5) {
      const m = [
        ['A5', 2], ['A5', 1], ['G5', 1], ['F#5', 2], ['F#5', 1], ['E5', 1],
        ['D5', 2], ['D5', 1], ['E5', 1], ['D5', 2], ['C#5', 2],
      ];
      addSeq(n, m, base, 0.9);
    }
  }
  n.push(['D3', 96, 3.0, 0.78], ['D4', 96, 3.0, 0.78], ['F#4', 96, 3.0, 0.82], ['A4', 96, 3.0, 0.82], ['D5', 96, 3.0, 0.88]);
  return buildTabularScore('Pachelbel - Canon en Re mayor', bpm, n);
}

// 3. Bach — Preludio n.º 1 en Do mayor BWV 846 (~74s)
function makeBachPrelude() {
  const bpm = 104;
  const n = [];
  const chords = [
    ['C3', 'E3', 'G3', 'C4', 'E4'],
    ['C3', 'D3', 'A3', 'D4', 'F4'],
    ['B2', 'D3', 'G3', 'D4', 'F4'],
    ['C3', 'E3', 'G3', 'C4', 'E4'],
    ['C3', 'E3', 'A3', 'E4', 'A4'],
    ['C3', 'D3', 'F#3', 'A3', 'D4'],
    ['B2', 'D3', 'G3', 'D4', 'G4'],
    ['B2', 'C3', 'E3', 'G3', 'C4'],
    ['A2', 'C3', 'E3', 'G3', 'C4'],
    ['D2', 'A2', 'D3', 'F#3', 'C4'],
    ['G2', 'B2', 'D3', 'G3', 'B3'],
    ['G2', 'Bb2', 'E3', 'G3', 'C#4'],
    ['F2', 'A2', 'D3', 'A3', 'D4'],
    ['F2', 'Ab2', 'D3', 'F3', 'B3'],
    ['E2', 'G2', 'C3', 'G3', 'C4'],
    ['E2', 'F2', 'A2', 'C3', 'F3'],
    ['D2', 'F2', 'A2', 'C3', 'F3'],
    ['G1', 'D2', 'G2', 'B2', 'F3'],
    ['C2', 'E2', 'G2', 'C3', 'E3'],
    ['C2', 'G2', 'Bb2', 'C3', 'E3'],
    ['F2', 'F3', 'A3', 'C4', 'E4'],
    ['F#2', 'C3', 'A3', 'C4', 'Eb4'],
    ['G2', 'B2', 'G3', 'D4', 'F4'],
    ['G2', 'C3', 'E3', 'G3', 'C4'],
    ['G2', 'D3', 'G3', 'B3', 'F4'],
    ['C3', 'E3', 'G3', 'C4', 'E4'],
    ['C3', 'F3', 'A3', 'C4', 'F4'],
    ['G2', 'D3', 'G3', 'B3', 'F4'],
    ['C3', 'E3', 'G3', 'C4', 'E4'],
    ['C3', 'G3', 'C4', 'E4', 'G4'],
    ['G2', 'D3', 'G3', 'B3', 'F4'],
    ['C3', 'E3', 'G3', 'C4', 'E4'],
  ];

  // Cada acorde dura 4 beats (2 patrones de 8 semicorcheas) -> 32 * 4 = 128 beats (~73.8s)
  chords.forEach((ch, idx) => {
    const base = idx * 4;
    for (let rep = 0; rep < 2; rep++) {
      const r = base + rep * 2;
      const pattern = [ch[0], ch[1], ch[2], ch[3], ch[4], ch[2], ch[3], ch[4]];
      pattern.forEach((note, step) => {
        const dur = step === 0 ? 1.85 : step === 1 ? 1.6 : 0.42;
        n.push([note, r + step * 0.25, dur, step === 0 ? 0.76 : 0.82]);
      });
    }
  });
  n.push(['C3', 128, 3.0, 0.8], ['E3', 128, 3.0, 0.78], ['G3', 128, 3.0, 0.78], ['C4', 128, 3.0, 0.84], ['E4', 128, 3.0, 0.84]);
  return buildTabularScore('Bach - Preludio n. 1 en Do mayor', bpm, n);
}

// 4. Mozart — Marcha Turca (~68s)
function makeTurkishMarch() {
  const bpm = 132;
  const n = [];
  const partA = (offset) => {
    const mel = [
      ['B4', 0.25], ['A4', 0.25], ['G#4', 0.25], ['A4', 0.25], ['C5', 1.0],
      ['D5', 0.25], ['C5', 0.25], ['B4', 0.25], ['C5', 0.25], ['E5', 1.0],
      ['F5', 0.25], ['E5', 0.25], ['D#5', 0.25], ['E5', 0.25],
      ['B5', 0.25], ['A5', 0.25], ['G#5', 0.25], ['A5', 0.25], ['B5', 0.25], ['A5', 0.25], ['G#5', 0.25], ['A5', 0.25],
      ['C6', 1.0], ['A5', 0.5], ['C6', 0.5],
      ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['A5', 0.5],
      ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['A5', 0.5],
      ['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F#5', 0.5], ['E5', 1.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.88);
    const bass = [
      ['A2', 1], [['E3', 'A3'], 1], ['A2', 1], [['E3', 'A3'], 1],
      ['A2', 1], [['E3', 'A3'], 1], ['A2', 1], [['E3', 'A3'], 1],
      ['E2', 1], [['B2', 'E3'], 1], ['E2', 1], [['B2', 'E3'], 1],
      ['E2', 1], [['B2', 'E3'], 1], ['E2', 2],
    ];
    addSeq(n, bass, offset + 1.0, 0.65);
    return offset + 18.0;
  };

  const partB = (offset) => {
    const mel = [
      ['E5', 0.5], ['F5', 0.5], ['G5', 0.5], ['G5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['E5', 0.5],
      ['D5', 1.0], ['D5', 0.5], ['E5', 0.5], ['F5', 0.5], ['F5', 0.5], ['G5', 0.5], ['F5', 0.5],
      ['E5', 0.5], ['D5', 0.5], ['C5', 1.0], ['C5', 0.5], ['D5', 0.5], ['E5', 0.5], ['E5', 0.5],
      ['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['B4', 1.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.86);
    const bass = [
      ['C3', 1], [['G3', 'C4'], 1], ['G2', 1], [['D3', 'G3'], 1],
      ['G2', 1], [['D3', 'G3'], 1], ['C3', 1], [['G3', 'C4'], 1],
      ['A2', 1], [['E3', 'A3'], 1], ['D3', 1], [['F3', 'A3'], 1],
      ['E2', 1], [['B2', 'E3'], 1], ['E2', 1.5],
    ];
    addSeq(n, bass, offset, 0.64);
    return offset + 16.0;
  };

  const partC = (offset) => {
    const mel = [
      [['A4', 'C#5', 'A5'], 1.0], [['B4', 'D5', 'B5'], 1.0], [['C#5', 'E5', 'C#6'], 1.0], [['C#5', 'E5', 'C#6'], 1.0],
      ['D6', 0.5], ['C#6', 0.5], ['B5', 0.5], ['A5', 0.5], ['G#5', 1.0], ['E5', 1.0],
      [['A4', 'C#5', 'A5'], 1.0], [['B4', 'D5', 'B5'], 1.0], [['C#5', 'E5', 'C#6'], 1.0], ['B5', 0.5], ['A5', 0.5],
      ['G#5', 0.5], ['A5', 0.5], ['B5', 0.5], ['G#5', 0.5], ['A5', 1.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.9);
    const bass = [
      ['A2', 1], ['E3', 1], ['A2', 1], ['E3', 1],
      ['D2', 1], ['A2', 1], ['E2', 1], ['B2', 1],
      ['A2', 1], ['E3', 1], ['A2', 1], ['D3', 1],
      ['E2', 1], ['E3', 1], ['A2', 1.5],
    ];
    addSeq(n, bass, offset, 0.7);
    return offset + 16.0;
  };

  let cur = 0;
  cur = partA(cur);
  cur = partA(cur);
  cur = partB(cur);
  cur = partB(cur);
  cur = partC(cur);
  cur = partC(cur);
  cur = partA(cur);
  cur = partC(cur);
  cur = partA(cur);
  n.push(['A2', cur, 2.5, 0.85], ['A3', cur, 2.5, 0.85], ['C#5', cur, 2.5, 0.85], ['A5', cur, 2.5, 0.92]);

  return buildTabularScore('Mozart - Marcha Turca', bpm, n);
}

// 5. Beethoven — Oda a la Alegría completa (~68s)
function makeOdeToJoy() {
  const bpm = 114;
  const n = [];
  const verse = (offset, octaveUp = false) => {
    const o = octaveUp ? 12 : 0;
    const tr = (name) => nameToMidi(name) + o;
    const mel = [
      [tr('E4'), 1], [tr('E4'), 1], [tr('F4'), 1], [tr('G4'), 1],
      [tr('G4'), 1], [tr('F4'), 1], [tr('E4'), 1], [tr('D4'), 1],
      [tr('C4'), 1], [tr('C4'), 1], [tr('D4'), 1], [tr('E4'), 1],
      [tr('E4'), 1.5], [tr('D4'), 0.5], [tr('D4'), 2],
      [tr('E4'), 1], [tr('E4'), 1], [tr('F4'), 1], [tr('G4'), 1],
      [tr('G4'), 1], [tr('F4'), 1], [tr('E4'), 1], [tr('D4'), 1],
      [tr('C4'), 1], [tr('C4'), 1], [tr('D4'), 1], [tr('E4'), 1],
      [tr('D4'), 1.5], [tr('C4'), 0.5], [tr('C4'), 2],
    ];
    addSeq(n, mel, offset, 0.88);
    const bass = [
      [['C3', 'G3'], 4], [['G2', 'D3'], 4], [['C3', 'G3'], 4], [['G2', 'D3'], 4],
      [['C3', 'G3'], 4], [['G2', 'D3'], 4], [['F2', 'C3'], 2], [['G2', 'D3'], 2], [['C3', 'G3'], 4],
    ];
    addSeq(n, bass, offset, 0.65);
    return offset + 32;
  };

  const bridge = (offset) => {
    const mel = [
      ['D4', 1], ['D4', 1], ['E4', 1], ['C4', 1],
      ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['C4', 1],
      ['D4', 1], ['E4', 0.5], ['F4', 0.5], ['E4', 1], ['D4', 1],
      ['C4', 1], ['D4', 1], ['G3', 2],
      ['E4', 1], ['E4', 1], ['F4', 1], ['G4', 1],
      ['G4', 1], ['F4', 1], ['E4', 1], ['D4', 1],
      ['C4', 1], ['C4', 1], ['D4', 1], ['E4', 1],
      ['D4', 1.5], ['C4', 0.5], ['C4', 2],
    ];
    addSeq(n, mel, offset, 0.86);
    const bass = [
      [['G2', 'B2'], 4], [['G2', 'C3'], 4], [['G2', 'B2'], 4], [['A2', 'D3'], 2], [['G2', 'B2'], 2],
      [['C3', 'G3'], 4], [['G2', 'D3'], 4], [['F2', 'C3'], 2], [['G2', 'D3'], 2], [['C3', 'G3'], 4],
    ];
    addSeq(n, bass, offset, 0.66);
    return offset + 32;
  };

  let cur = 0;
  cur = verse(cur, false);
  cur = bridge(cur);
  cur = verse(cur, true);
  cur = bridge(cur);
  n.push(['C2', cur, 3.5, 0.84], ['C3', cur, 3.5, 0.84], ['E4', cur, 3.5, 0.86], ['G4', cur, 3.5, 0.86], ['C5', cur, 3.5, 0.92]);
  return buildTabularScore('Beethoven - Oda a la Alegría', bpm, n);
}

// 6. Beethoven — Sinfonía n.º 5 en Do menor (~68s)
function makeBeethoven5() {
  const bpm = 124;
  const n = [];
  const motif = (offset, hi, lo, bass) => {
    const seq = [
      [[hi, hi - 12], 0.5, 0.92], [[hi, hi - 12], 0.5, 0.92], [[hi, hi - 12], 0.5, 0.92], [[lo, lo - 12, bass], 2.5, 0.96],
    ];
    return addSeq(n, seq, offset);
  };

  let cur = 0;
  // Exposición dramática
  cur = motif(cur, 67, 63, 39);
  cur += 0.5;
  cur = motif(cur, 65, 62, 38);
  cur += 1.0;

  // Desarrollo del motivo
  for (let rep = 0; rep < 2; rep++) {
    const dev = [
      ['G4', 0.5], ['G4', 0.5], ['G4', 0.5], ['Eb4', 1.5],
      ['Ab4', 0.5], ['Ab4', 0.5], ['Ab4', 0.5], ['G4', 1.5],
      ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['G4', 1.5],
      ['F4', 0.5], ['F4', 0.5], ['F4', 0.5], ['D4', 1.5],
      ['G4', 0.5], ['G4', 0.5], ['G4', 0.5], ['Eb4', 1.5],
      ['D5', 0.5], ['D5', 0.5], ['D5', 0.5], ['C5', 2.5],
    ];
    addSeq(n, dev, cur, 0.88);
    const bass = [
      ['C3', 3], ['F2', 3], ['C3', 3], ['G2', 3], ['C3', 3], ['G2', 1.5], ['C3', 2.5],
    ];
    addSeq(n, bass, cur, 0.7);
    cur += 19.0;
  }

  // Segundo tema lírico en Mib mayor
  for (let rep = 0; rep < 2; rep++) {
    const lyric = [
      ['Bb4', 1.0], ['G4', 1.0], ['Eb5', 1.5], ['D5', 0.5],
      ['C5', 1.0], ['Bb4', 1.0], ['Ab4', 2.0],
      ['Ab4', 1.0], ['F4', 1.0], ['D5', 1.5], ['C5', 0.5],
      ['Bb4', 1.0], ['Ab4', 1.0], ['G4', 2.0],
      ['Eb5', 1.0], ['F5', 1.0], ['G5', 2.0],
      ['F5', 1.0], ['D5', 1.0], ['Eb5', 2.0],
    ];
    addSeq(n, lyric, cur, 0.82);
    const chords = [
      [['Eb3', 'G3', 'Bb3'], 4], [['Ab2', 'C3', 'Eb3'], 4],
      [['Bb2', 'D3', 'F3'], 4], [['Eb3', 'G3', 'Bb3'], 4],
      [['Ab2', 'C3', 'Eb3'], 4], [['Bb2', 'D3', 'F3'], 2], [['Eb3', 'G3', 'Bb3'], 2],
    ];
    addSeq(n, chords, cur, 0.6);
    cur += 24.0;
  }

  // Reexposición y coda
  cur = motif(cur, 67, 63, 39);
  cur += 0.5;
  cur = motif(cur, 65, 62, 38);
  cur += 0.5;
  const bridgeDramatic = [
    ['G4', 0.5], ['G4', 0.5], ['G4', 0.5], ['Eb4', 1.5],
    ['Ab4', 0.5], ['Ab4', 0.5], ['Ab4', 0.5], ['G4', 1.5],
    ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['G4', 1.5],
    ['D5', 0.5], ['D5', 0.5], ['D5', 0.5], ['C5', 2.0],
  ];
  addSeq(n, bridgeDramatic, cur, 0.9);
  addSeq(n, [['C3', 3], ['F2', 3], ['C3', 3], ['G2', 1.5], ['C3', 2.0]], cur, 0.74);
  cur += 13.0;
  cur = motif(cur, 72, 67, 36);
  cur += 0.5;
  const coda = [
    [['C3', 'G3', 'C4', 'Eb4', 'G4'], 1.0], [['G2', 'D3', 'G3', 'B3', 'F4'], 1.0],
    [['C3', 'G3', 'C4', 'Eb4', 'G4'], 1.0], [['G2', 'D3', 'G3', 'B3', 'F4'], 1.0],
    [['C2', 'C3', 'G3', 'C4', 'Eb4', 'C5'], 4.0],
  ];
  cur = addSeq(n, coda, cur, 0.94);

  return buildTabularScore('Beethoven - Sinfonía n. 5 en Do menor', bpm, n);
}

// 7. Mozart — Sinfonía n.º 40 en Sol menor (~66s)
function makeMozart40() {
  const bpm = 136;
  const n = [];
  const theme = (offset, transpose = 0) => {
    const tr = (name) => nameToMidi(name) + transpose;
    const mel = [
      [tr('Eb5'), 0.5], [tr('D5'), 0.5], [tr('D5'), 1.0],
      [tr('Eb5'), 0.5], [tr('D5'), 0.5], [tr('D5'), 1.0],
      [tr('Eb5'), 0.5], [tr('D5'), 0.5], [tr('D5'), 1.0],
      [tr('Bb5'), 1.5], [tr('R') ? 'R' : 'R', 0.5],
      [tr('Bb5'), 0.5], [tr('A5'), 0.5], [tr('G5'), 1.0],
      [tr('G5'), 0.5], [tr('F5'), 0.5], [tr('Eb5'), 1.0],
      [tr('Eb5'), 0.5], [tr('D5'), 0.5], [tr('C5'), 2.0],
      [tr('D5'), 0.5], [tr('C5'), 0.5], [tr('C5'), 1.0],
      [tr('D5'), 0.5], [tr('C5'), 0.5], [tr('C5'), 1.0],
      [tr('D5'), 0.5], [tr('C5'), 0.5], [tr('C5'), 1.0],
      [tr('A5'), 1.5], ['R', 0.5],
      [tr('A5'), 0.5], [tr('G5'), 0.5], [tr('F#5'), 1.0],
      [tr('G5'), 2.0], ['R', 1.0],
    ];
    addSeq(n, mel, offset, 0.86);
    const bass = [
      ['G2', 2], ['G3', 2], ['G2', 2], ['G3', 2],
      ['C3', 2], ['C4', 2], ['D3', 2], ['D3', 2],
      ['D2', 2], ['D3', 2], ['G2', 2], ['D3', 2], ['G2', 3],
    ];
    addSeq(n, bass, offset, 0.62);
    return offset + 28.0;
  };

  let cur = 0;
  cur = theme(cur, 0);
  cur = theme(cur, 3);  // Sib mayor
  cur = theme(cur, 5);  // Do menor
  cur = theme(cur, 0);
  cur = theme(cur, 0);
  n.push(['G2', cur, 3.0, 0.82], ['D3', cur, 3.0, 0.8], ['Bb3', cur, 3.0, 0.8], ['G4', cur, 3.0, 0.88]);

  return buildTabularScore('Mozart - Sinfonía n. 40 en Sol menor', bpm, n);
}

// 8. Dvořák — Sinfonía n.º 9 Del Nuevo Mundo Largo (~72s)
function makeDvorak9() {
  const bpm = 64;
  const n = [];
  const mainTheme = (offset) => {
    const mel = [
      ['F4', 1.5], ['Ab4', 0.5], ['Ab4', 2.0],
      ['F4', 1.5], ['Eb4', 0.5], ['Db4', 2.0],
      ['Eb4', 1.0], ['F4', 1.0], ['Ab4', 1.0], ['F4', 1.0],
      ['Eb4', 3.5], ['R', 0.5],
      ['F4', 1.5], ['Ab4', 0.5], ['Ab4', 2.0],
      ['F4', 1.5], ['Eb4', 0.5], ['Db4', 2.0],
      ['Eb4', 1.0], ['F4', 1.0], ['Eb4', 1.0], ['Db4', 1.0],
      ['Db4', 3.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.86);
    const chords = [
      [['Db3', 'Ab3'], 4], [['Db3', 'Ab3'], 4], [['Gb2', 'Db3'], 4], [['Ab2', 'Eb3'], 4],
      [['Db3', 'Ab3'], 4], [['Bb2', 'F3'], 4], [['Gb2', 'Db3'], 2], [['Ab2', 'Eb3'], 2], [['Db3', 'Ab3'], 4],
    ];
    addSeq(n, chords, offset, 0.6);
    return offset + 32.0;
  };

  const middleTheme = (offset) => {
    const mel = [
      ['Bb4', 1.5], ['Db5', 0.5], ['C5', 1.0], ['Bb4', 1.0],
      ['Ab4', 2.0], ['F4', 2.0],
      ['Gb4', 1.5], ['Ab4', 0.5], ['Bb4', 1.0], ['Ab4', 1.0],
      ['F4', 3.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.84);
    const chords = [
      [['Gb2', 'Db3', 'Bb3'], 4], [['Db3', 'Ab3'], 4],
      [['Eb3', 'Bb3'], 4], [['Ab2', 'Eb3'], 4],
    ];
    addSeq(n, chords, offset, 0.58);
    return offset + 16.0;
  };

  let cur = 0;
  cur = mainTheme(cur);
  cur = middleTheme(cur);
  cur = mainTheme(cur);
  return buildTabularScore('Dvořák - Sinfonía n. 9 Del Nuevo Mundo', bpm, n);
}

// 9. Satie — Gymnopédie n.º 1 (~74s)
function makeGymnopedie() {
  const bpm = 76;
  const n = [];
  // Compás de 3/4: bajo en beat 1, acorde suave en beat 2
  const addBar = (barIdx, bass, chord, melList = []) => {
    const b = barIdx * 3;
    n.push([bass, b, 2.7, 0.66]);
    for (const c of chord) n.push([c, b + 1, 1.85, 0.54]);
    for (const [mNote, rel, dur, vel = 0.84] of melList) {
      n.push([mNote, b + rel, dur, vel]);
    }
  };

  const Gmaj7 = ['B3', 'D4', 'F#4'];
  const Dmaj7 = ['A3', 'C#4', 'F#4'];
  const Bm7 = ['A3', 'D4', 'F#4'];
  const Em7 = ['G3', 'B3', 'D4'];
  const A7 = ['G3', 'C#4', 'E4'];

  let bar = 0;
  // Intro 4 compases
  for (let i = 0; i < 2; i++) {
    addBar(bar++, 'G2', Gmaj7);
    addBar(bar++, 'D2', Dmaj7);
  }

  // 3 secciones desarrolladas (~30 compases = 90 beats ≈ 71s + final)
  for (let sec = 0; sec < 2; sec++) {
    addBar(bar++, 'G2', Gmaj7, [['F#5', 1, 1.0], ['A5', 2, 1.0]]);
    addBar(bar++, 'D2', Dmaj7, [['G5', 0, 1.0], ['F#5', 1, 1.0], ['C#5', 2, 1.0]]);
    addBar(bar++, 'G2', Gmaj7, [['B4', 0, 1.0], ['C#5', 1, 1.0], ['D5', 2, 1.0]]);
    addBar(bar++, 'D2', Dmaj7, [['A4', 0, 2.8]]);
    addBar(bar++, 'G2', Gmaj7, [['F#4', 0, 2.8]]);
    addBar(bar++, 'D2', Dmaj7, [['F#4', 0, 2.8]]);
    addBar(bar++, 'G2', Gmaj7, [['F#4', 0, 2.8]]);
    addBar(bar++, 'D2', Dmaj7, [['F#4', 0, 2.8]]);
    addBar(bar++, 'B2', Bm7, [['F#5', 1, 1.0], ['A5', 2, 1.0]]);
    addBar(bar++, 'E2', Em7, [['G5', 0, 1.0], ['F#5', 1, 1.0], ['E5', 2, 1.0]]);
    addBar(bar++, 'A2', A7, [['D5', 0, 1.0], ['E5', 1, 1.0], ['F#5', 2, 1.0]]);
    addBar(bar++, 'D2', Dmaj7, [['C#5', 0, 2.8]]);
    addBar(bar++, 'G2', Gmaj7, [['B4', 0, 2.8]]);
    addBar(bar++, 'A2', A7, [['E5', 0, 1.5], ['D5', 1.5, 1.4]]);
    addBar(bar++, 'D2', Dmaj7, [['D5', 0, 2.8]]);
  }
  addBar(bar++, 'G2', Gmaj7);
  addBar(bar++, 'D2', Dmaj7, [['F#4', 0, 3.2], ['A4', 0, 3.2], ['D5', 0, 3.2]]);

  return buildTabularScore('Satie - Gymnopédie n. 1', bpm, n);
}

// 10. Bach — Toccata y Fuga en Re menor (~68s)
function makeToccata() {
  const bpm = 112;
  const n = [];
  let cur = 0;

  // Apertura icónica con mordentes
  const opening = [
    ['A5', 0.25], ['G5', 0.25], ['A5', 2.0], ['G5', 0.35], ['F5', 0.35], ['E5', 0.35], ['D5', 0.35],
    ['C#5', 1.0], ['D5', 2.5], ['R', 0.5],
    ['A4', 0.25], ['G4', 0.25], ['A4', 2.0], ['G4', 0.35], ['F4', 0.35], ['E4', 0.35], ['D4', 0.35],
    ['C#4', 1.0], ['D4', 2.5], ['R', 0.5],
    ['A3', 0.25], ['G3', 0.25], ['A3', 2.0], ['E3', 0.4], ['F3', 0.4], ['C#3', 0.8], ['D3', 2.5],
  ];
  cur = addSeq(n, opening, cur, 0.92);

  // Acorde disminuido ascendente sobre pedal de Re
  n.push(['D2', cur, 8.0, 0.85]);
  cur = addChordArp(n, ['C#3', 'E3', 'G3', 'Bb3', 'C#4', 'E4', 'G4', 'Bb4'], cur, 0.5, 2, 0.84);
  n.push(['D2', cur, 4.0, 0.88], ['D3', cur, 4.0, 0.85], ['F3', cur, 4.0, 0.82], ['A3', cur, 4.0, 0.82], ['D4', cur, 4.0, 0.86]);
  cur += 4.5;

  // Sujeto de fuga repetido y desarrollado en 3 voces
  const subject = (offset, tr = 0) => {
    const t = (name) => nameToMidi(name) + tr;
    const seq = [
      [t('A4'), 0.5], [t('G4'), 0.5], [t('A4'), 0.5], [t('F4'), 0.5],
      [t('A4'), 0.5], [t('E4'), 0.5], [t('A4'), 0.5], [t('D4'), 0.5],
      [t('A4'), 0.5], [t('C#4'), 0.5], [t('A4'), 0.5], [t('D4'), 0.5],
      [t('A4'), 0.5], [t('E4'), 0.5], [t('A4'), 0.5], [t('F4'), 0.5],
      [t('G4'), 0.5], [t('F4'), 0.5], [t('E4'), 0.5], [t('D4'), 0.5],
      [t('C#4'), 1.0], [t('E4'), 1.0], [t('A4'), 1.0], [t('G4'), 1.0],
      [t('F4'), 1.0], [t('E4'), 1.0], [t('D4'), 2.0],
    ];
    return addSeq(n, seq, offset, 0.86);
  };

  for (let i = 0; i < 4; i++) {
    const start = cur;
    const tr = i === 1 ? 7 : i === 2 ? -5 : 0;
    cur = subject(start, tr);
    const ped = [
      ['D2', 4], ['A1', 4], ['Bb1', 4], ['G1', 2], ['A1', 2], ['D2', 2],
    ];
    addSeq(n, ped, start, 0.76);
  }

  // Cadencia final de órgano
  const finale = [
    [['D2', 'D3', 'F3', 'A3', 'D4'], 2.0],
    [['G2', 'Bb2', 'D3', 'G3', 'Bb3'], 2.0],
    [['A1', 'A2', 'C#3', 'E3', 'A3'], 2.0],
    [['D2', 'D3', 'F#3', 'A3', 'D4', 'F#4'], 5.0],
  ];
  addSeq(n, finale, cur, 0.94);

  return buildTabularScore('Bach - Toccata y Fuga en Re menor', bpm, n);
}

// 11. Vivaldi — La Primavera Allegro (~66s)
function makeVivaldiSpring() {
  const bpm = 126;
  const n = [];
  const ritornello = (offset) => {
    const mel = [
      ['E5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['F#5', 0.25], ['E5', 0.25], ['B5', 1.5],
      ['B5', 0.25], ['A5', 0.25], ['G#5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['F#5', 0.25], ['E5', 0.25], ['B5', 1.5],
      ['B5', 0.25], ['A5', 0.25], ['G#5', 0.5], ['A5', 0.25], ['B5', 0.25], ['A5', 0.5], ['G#5', 0.5], ['F#5', 1.0], ['B4', 1.0],
      ['E5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['G#5', 0.5], ['F#5', 0.25], ['E5', 0.25], ['B5', 1.5],
      ['B5', 0.25], ['A5', 0.25], ['G#5', 0.5], ['A5', 0.25], ['B5', 0.25], ['A5', 0.5], ['G#5', 0.5], ['F#5', 1.0], ['E5', 1.5], ['R', 0.5],
    ];
    addSeq(n, mel, offset, 0.86);
    const bass = [
      ['E3', 2], ['E3', 2], ['B2', 2], ['E3', 2],
      ['E3', 2], ['A2', 2], ['B2', 2], ['B2', 2],
      ['E3', 2], ['E3', 2], ['A2', 2], ['B2', 2], ['E3', 2],
    ];
    addSeq(n, bass, offset, 0.62);
    return offset + 22.0;
  };

  const birds = (offset) => {
    const mel = [
      ['B5', 0.25], ['C#6', 0.25], ['B5', 0.25], ['C#6', 0.25], ['B5', 0.5], ['G#5', 0.5],
      ['E5', 0.5], ['B5', 0.5], ['B5', 0.5], ['B5', 0.5],
      ['A5', 0.25], ['B5', 0.25], ['A5', 0.25], ['B5', 0.25], ['A5', 0.5], ['F#5', 0.5],
      ['G#5', 0.5], ['E5', 0.5], ['G#5', 0.5], ['B5', 0.5],
      ['E5', 0.5], ['F#5', 0.5], ['G#5', 0.5], ['A5', 0.5],
      ['B5', 0.5], ['A5', 0.5], ['G#5', 0.5], ['F#5', 0.5],
      ['G#5', 1.0], ['F#5', 1.0], ['E5', 2.0],
    ];
    addSeq(n, mel, offset, 0.85);
    const bass = [
      ['E3', 4], ['E3', 4], ['B2', 4], ['E3', 4], ['A2', 2], ['B2', 2], ['E3', 4],
    ];
    addSeq(n, bass, offset, 0.58);
    return offset + 16.0;
  };

  let cur = 0;
  cur = ritornello(cur);
  cur = birds(cur);
  cur = ritornello(cur);
  cur = birds(cur);
  cur = ritornello(cur);
  cur = birds(cur);
  cur = ritornello(cur);
  n.push(['E3', cur, 2.5, 0.78], ['B3', cur, 2.5, 0.78], ['E5', cur, 2.5, 0.88]);
  return buildTabularScore('Vivaldi - La Primavera', bpm, n);
}

// 12. Coral Polifónico en La menor — Especial para Voces y Formantes (~68s)
function makeChoralFormant() {
  const bpm = 72;
  const n = [];
  const progression = [
    ['A2', 'E3', 'A3', 'C4', 'E4'],
    ['F2', 'C3', 'F3', 'A3', 'C4'],
    ['C3', 'G3', 'C4', 'E4', 'G4'],
    ['G2', 'D3', 'G3', 'B3', 'D4'],
    ['A2', 'E3', 'A3', 'C4', 'E4'],
    ['D2', 'A2', 'D3', 'F3', 'A3'],
    ['E2', 'B2', 'E3', 'G#3', 'B3'],
    ['A2', 'E3', 'A3', 'C4', 'E4'],
    ['F2', 'C3', 'F3', 'A3', 'F4'],
    ['G2', 'D3', 'G3', 'B3', 'D4'],
    ['E2', 'B2', 'E3', 'G3', 'E4'],
    ['A2', 'E3', 'A3', 'C4', 'E4'],
    ['D2', 'A2', 'D3', 'F3', 'D4'],
    ['B2', 'F3', 'A3', 'D4', 'F4'],
    ['E2', 'B2', 'E3', 'G#3', 'E4'],
    ['A2', 'E3', 'A3', 'C#4', 'E4'],
  ];

  // 2 vueltas con voz soprano expresiva (~2 * 16 * 2.5 = 80 beats ≈ 66.7s)
  let cur = 0;
  for (let rep = 0; rep < 2; rep++) {
    progression.forEach((chord, idx) => {
      const dur = 2.5;
      chord.forEach((note, vIdx) => {
        const vel = vIdx === chord.length - 1 ? 0.86 : 0.68;
        n.push([note, cur, dur * 0.96, vel]);
      });
      if (rep === 1 && idx % 2 === 0) {
        n.push([nameToMidi(chord[chord.length - 1]) + 12, cur + 0.5, 1.9, 0.78]);
      }
      cur += dur;
    });
  }
  ['A2', 'E3', 'A3', 'C#4', 'E4', 'A4'].forEach((note) => n.push([note, cur, 4.0, 0.82]));

  return buildTabularScore('Coral Polifónico en La menor', bpm, n);
}

export const BUILTIN_SCORES = {
  para_elisa: {
    label: 'Beethoven - Para Elisa',
    fileName: 'beethoven_para_elisa.txt',
    recommendedPreset: 'piano',
    recommendedLabel: 'Piano de cola',
    recommendedNote: 'Piano de cola con ataque rápido y resonancia suave',
    content: makeFurElise(),
  },
  canon_pachelbel: {
    label: 'Pachelbel - Canon en Re mayor',
    fileName: 'pachelbel_canon.txt',
    recommendedPreset: 'violin',
    recommendedLabel: 'Violín',
    recommendedNote: 'Violín con vibrato suave y ataque de arco',
    content: makePachelbelCanon(),
  },
  bach_preludio: {
    label: 'Bach - Preludio n. 1 en Do mayor',
    fileName: 'bach_preludio_1.txt',
    recommendedPreset: 'classical_guitar',
    recommendedLabel: 'Guitarra clásica',
    recommendedNote: 'Guitarra clásica de cuerdas cálidas para arpegios',
    content: makeBachPrelude(),
  },
  mozart_marcha_turca: {
    label: 'Mozart - Marcha Turca',
    fileName: 'mozart_marcha_turca.txt',
    recommendedPreset: 'harpsichord',
    recommendedLabel: 'Clavicémbalo',
    recommendedNote: 'Clavicémbalo brillante rico en armónicos altos',
    content: makeTurkishMarch(),
  },
  oda_alegria: {
    label: 'Beethoven - Oda a la Alegría',
    fileName: 'beethoven_oda_alegria.txt',
    recommendedPreset: 'pipe_organ',
    recommendedLabel: 'Órgano de tubos',
    recommendedNote: 'Órgano de tubos con octavas y quintas completas',
    content: makeOdeToJoy(),
  },
  beethoven_5: {
    label: 'Beethoven - Sinfonía n. 5',
    fileName: 'beethoven_sinfonia_5.txt',
    recommendedPreset: 'trumpet',
    recommendedLabel: 'Trompeta',
    recommendedNote: 'Trompeta brillante para acentos sinfónicos',
    content: makeBeethoven5(),
  },
  mozart_40: {
    label: 'Mozart - Sinfonía n. 40',
    fileName: 'mozart_sinfonia_40.txt',
    recommendedPreset: 'violin',
    recommendedLabel: 'Violín',
    recommendedNote: 'Violín ágil para el motivo rápido en Sol menor',
    content: makeMozart40(),
  },
  dvorak_9: {
    label: 'Dvořák - Sinfonía del Nuevo Mundo',
    fileName: 'dvorak_nuevo_mundo.txt',
    recommendedPreset: 'french_horn',
    recommendedLabel: 'Corno francés',
    recommendedNote: 'Corno francés cálido y sostenido para el Largo',
    content: makeDvorak9(),
  },
  satie_gymnopedie: {
    label: 'Satie - Gymnopédie n. 1',
    fileName: 'satie_gymnopedie_1.txt',
    recommendedPreset: 'electric_piano',
    recommendedLabel: 'Piano eléctrico',
    recommendedNote: 'Piano eléctrico cálido con caída larga',
    content: makeGymnopedie(),
  },
  bach_toccata: {
    label: 'Bach - Toccata y Fuga en Re menor',
    fileName: 'bach_toccata_fuga.txt',
    recommendedPreset: 'pipe_organ',
    recommendedLabel: 'Órgano de tubos',
    recommendedNote: 'Órgano de tubos majestuoso con bajo profundo',
    content: makeToccata(),
  },
  vivaldi_primavera: {
    label: 'Vivaldi - La Primavera',
    fileName: 'vivaldi_primavera.txt',
    recommendedPreset: 'flute',
    recommendedLabel: 'Flauta traversa',
    recommendedNote: 'Flauta traversa ligera y brillante para el Allegro',
    content: makeVivaldiSpring(),
  },
  coral_formantes: {
    label: 'Coral Polifónico en La menor',
    fileName: 'coral_formantes.txt',
    recommendedPreset: 'choir',
    recommendedLabel: 'Coro mixto',
    recommendedNote: 'Coro mixto por formantes vocales de Fourier',
    content: makeChoralFormant(),
  },
};
