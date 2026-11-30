/**
 * ============================================================================
 * ui-common.js — Componentes de UI compartidos entre páginas
 * ============================================================================
 */

import { computeNoteInfoMetrics } from './fourier-math.js';
import { drawIndividualNoteWaves } from './visualizers.js';

/**
 * Administra la grilla de tarjetas de "Ondas Individuales por Nota".
 * Cada nota activa (por ejemplo C4, E4, G4) tiene su propia tarjeta con:
 *  - Código MIDI, frecuencia fundamental f0 y periodo T
 *  - Canvas de su forma de onda individual x(t)
 *  - Canvas de su espectro armónico individual (f0, 2f0, ..., 16f0)
 *  - Entropía espectral H y alerta de Aliasing (Nyquist)
 */
export class NoteWaveCardsManager {
  constructor(containerEl, getStateFn) {
    this.containerEl = containerEl;
    this.getState = getStateFn;
    this.cards = new Map(); // key -> { root, waveCanvas, specCanvas, metrics }
    this.pinnedNotes = new Map(); // notas fijadas manualmente para inspección
  }

  pinNote(noteInfo) {
    const key = `pin_${noteInfo.midi}`;
    if (!this.pinnedNotes.has(key)) {
      this.pinnedNotes.set(key, { ...noteInfo, key, pinned: true });
    }
  }

  unpinNote(midi) {
    this.pinnedNotes.delete(`pin_${midi}`);
  }

  clearPinned() {
    this.pinnedNotes.clear();
  }

  sync(activeNotes, animTime = 0) {
    if (!this.containerEl) return;
    const state = this.getState();

    // Combinar notas sonando + notas fijadas (evitando duplicar el mismo MIDI)
    const combined = new Map();
    for (const n of activeNotes) {
      combined.set(n.midi, { ...n, sounding: true });
    }
    for (const n of this.pinnedNotes.values()) {
      if (!combined.has(n.midi)) {
        combined.set(n.midi, { ...n, sounding: false });
      }
    }

    if (combined.size === 0) {
      if (this.cards.size > 0 || !this.containerEl.querySelector('.empty-state')) {
        this.cards.clear();
        this.containerEl.innerHTML = `
          <div class="empty-state">
            Toca una o varias teclas para ver aquí la onda individual y el espectro armónico de cada nota.
          </div>
        `;
      }
      return;
    }

    const empty = this.containerEl.querySelector('.empty-state');
    if (empty) empty.remove();

    // Eliminar tarjetas que ya no están activas ni fijadas
    for (const [midi, cardObj] of this.cards.entries()) {
      if (!combined.has(midi)) {
        cardObj.root.remove();
        this.cards.delete(midi);
      }
    }

    // Crear o actualizar tarjetas
    for (const [midi, note] of combined.entries()) {
      let cardObj = this.cards.get(midi);
      const info = computeNoteInfoMetrics(note.freq, state);

      if (!cardObj) {
        const root = document.createElement('div');
        root.className = 'note-wave-card';
        root.innerHTML = `
          <div class="note-wave-header">
            <div class="note-wave-title">
              <span class="note-pill">${note.name}</span>
              <span class="note-meta">MIDI ${midi} · ${note.freq.toFixed(2)} Hz</span>
            </div>
            <div class="btn-group">
              <span class="badge ${info.aliasingRisk ? 'rose' : 'emerald'}" data-role="nyquist">
                ${info.aliasingRisk ? 'ALIASING' : 'Nyquist OK'}
              </span>
              <button type="button" class="btn btn-sm" data-role="pin" title="Fijar / Soltar tarjeta">
                ${this.pinnedNotes.has(`pin_${midi}`) ? 'Fijada' : 'Fijar'}
              </button>
            </div>
          </div>
          <div class="note-wave-canvases">
            <div class="note-wave-canvas-box"><canvas data-role="wave"></canvas></div>
            <div class="note-wave-canvas-box"><canvas data-role="spec"></canvas></div>
          </div>
          <div class="note-wave-footer">
            <span data-role="period">T=${info.periodMs.toFixed(2)}ms</span>
            <span data-role="entropy">H=${info.entropyBits.toFixed(2)} bits</span>
            <span data-role="fmax">f_max=${Math.round(info.highestFreq)}Hz</span>
          </div>
        `;

        const pinBtn = root.querySelector('[data-role="pin"]');
        pinBtn.addEventListener('click', () => {
          if (this.pinnedNotes.has(`pin_${midi}`)) {
            this.unpinNote(midi);
            pinBtn.textContent = 'Fijar';
          } else {
            this.pinNote(note);
            pinBtn.textContent = 'Fijada';
          }
        });

        this.containerEl.appendChild(root);
        cardObj = {
          root,
          waveCanvas: root.querySelector('[data-role="wave"]'),
          specCanvas: root.querySelector('[data-role="spec"]'),
          nyquistBadge: root.querySelector('[data-role="nyquist"]'),
          periodEl: root.querySelector('[data-role="period"]'),
          entropyEl: root.querySelector('[data-role="entropy"]'),
          fmaxEl: root.querySelector('[data-role="fmax"]'),
          pinBtn,
        };
        this.cards.set(midi, cardObj);
      }

      cardObj.root.classList.toggle('sounding', Boolean(note.sounding));
      cardObj.nyquistBadge.className = `badge ${info.aliasingRisk ? 'rose' : 'emerald'}`;
      cardObj.nyquistBadge.textContent = info.aliasingRisk ? 'ALIASING' : 'Nyquist OK';
      cardObj.periodEl.textContent = `T=${info.periodMs.toFixed(2)}ms`;
      cardObj.entropyEl.textContent = `H=${info.entropyBits.toFixed(2)} bits`;
      cardObj.fmaxEl.textContent = `f_max=${Math.round(info.highestFreq)}Hz`;
      cardObj.pinBtn.textContent = this.pinnedNotes.has(`pin_${midi}`) ? 'Fijada' : 'Fijar';

      drawIndividualNoteWaves(cardObj.waveCanvas, cardObj.specCanvas, note.freq, state, animTime);
    }
  }
}

/**
 * Construye el teclado de piano interactivo (2 octavas) con soporte para ratón,
 * pantalla táctil y teclado físico de PC.
 */
export function mountPianoKeyboard(containerEl, getOctaveShift, onNoteOn, onNoteOff) {
  const layout = [
    { semitone: 0, name: 'C', black: false, kbd: 'Z' },
    { semitone: 1, name: 'C#', black: true, kbd: 'S', leftPct: 5.59 },
    { semitone: 2, name: 'D', black: false, kbd: 'X' },
    { semitone: 3, name: 'D#', black: true, kbd: 'D', leftPct: 12.74 },
    { semitone: 4, name: 'E', black: false, kbd: 'C' },
    { semitone: 5, name: 'F', black: false, kbd: 'V' },
    { semitone: 6, name: 'F#', black: true, kbd: 'G', leftPct: 27.02 },
    { semitone: 7, name: 'G', black: false, kbd: 'B' },
    { semitone: 8, name: 'G#', black: true, kbd: 'H', leftPct: 34.16 },
    { semitone: 9, name: 'A', black: false, kbd: 'N' },
    { semitone: 10, name: 'A#', black: true, kbd: 'J', leftPct: 41.31 },
    { semitone: 11, name: 'B', black: false, kbd: 'M' },

    { semitone: 12, name: 'C', black: false, kbd: 'Q' },
    { semitone: 13, name: 'C#', black: true, kbd: '2', leftPct: 55.59 },
    { semitone: 14, name: 'D', black: false, kbd: 'W' },
    { semitone: 15, name: 'D#', black: true, kbd: '3', leftPct: 62.74 },
    { semitone: 16, name: 'E', black: false, kbd: 'E' },
    { semitone: 17, name: 'F', black: false, kbd: 'R' },
    { semitone: 18, name: 'F#', black: true, kbd: '5', leftPct: 77.02 },
    { semitone: 19, name: 'G', black: false, kbd: 'T' },
    { semitone: 20, name: 'G#', black: true, kbd: '6', leftPct: 84.16 },
    { semitone: 21, name: 'A', black: false, kbd: 'Y' },
    { semitone: 22, name: 'A#', black: true, kbd: '7', leftPct: 91.31 },
    { semitone: 23, name: 'B', black: false, kbd: 'U' },
  ];

  containerEl.innerHTML = '';
  const keyboard = document.createElement('div');
  keyboard.className = 'piano-keyboard';

  const keyElements = new Map(); // semitone -> el
  const kbdMap = new Map(); // keyChar -> semitone
  const activeMidiBySemitone = new Map();

  const pressSemitone = (semitone) => {
    if (activeMidiBySemitone.has(semitone)) return;
    const baseMidi = 48 + getOctaveShift() * 12; // C3 base por defecto (C4 con shift=+1)
    const midi = Math.max(24, Math.min(108, baseMidi + semitone));
    activeMidiBySemitone.set(semitone, midi);
    keyElements.get(semitone)?.classList.add('active');
    onNoteOn(midi);
  };

  const releaseSemitone = (semitone) => {
    const midi = activeMidiBySemitone.get(semitone);
    if (midi === undefined) return;
    activeMidiBySemitone.delete(semitone);
    keyElements.get(semitone)?.classList.remove('active');
    onNoteOff(midi);
  };

  for (const item of layout) {
    const el = document.createElement('div');
    el.className = item.black ? 'piano-key-black' : 'piano-key-white';
    if (item.black) {
      el.style.left = `${item.leftPct}%`;
    }
    el.innerHTML = `
      <span class="key-note-label">${item.name}</span>
      <span class="key-kbd-hint">${item.kbd}</span>
    `;

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pressSemitone(item.semitone);
    });
    const upHandler = (e) => {
      e.preventDefault();
      releaseSemitone(item.semitone);
    };
    el.addEventListener('pointerup', upHandler);
    el.addEventListener('pointercancel', upHandler);

    keyboard.appendChild(el);
    keyElements.set(item.semitone, el);
    kbdMap.set(item.kbd.toLowerCase(), item.semitone);
  }

  containerEl.appendChild(keyboard);

  // Soporte teclado físico
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const semi = kbdMap.get(e.key.toLowerCase());
    if (semi !== undefined) pressSemitone(semi);
  });

  window.addEventListener('keyup', (e) => {
    const semi = kbdMap.get(e.key.toLowerCase());
    if (semi !== undefined) releaseSemitone(semi);
  });

  // Liberar todas las teclas si la ventana pierde el foco para evitar notas pegadas
  window.addEventListener('blur', () => {
    for (const semi of Array.from(activeMidiBySemitone.keys())) {
      releaseSemitone(semi);
    }
  });
}
