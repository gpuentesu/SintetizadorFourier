/**
 * ============================================================================
 * audio-engine.js — Motor de Síntesis de Fourier Polifónico (Web Audio API)
 * ============================================================================
 * Implementa:
 *  - Síntesis aditiva exacta de Fourier mediante `PeriodicWave`
 *  - Polifonía con envolvente ADSR por voz
 *  - Modulación FM, PM, AM y LFO en tiempo real
 *  - Filtro Biquad (LPF, HPF, BPF, Notch)
 *  - Canal de comunicación: Cuantización PCM, Ruido AWGN (SNR) y Submuestreo (Aliasing)
 *  - Exportación de partituras a archivo de audio `.wav` con `OfflineAudioContext`
 */

import { buildFourierCoefficients, midiToFreq, midiToName } from './fourier-math.js';

export class FourierAudioEngine {
  constructor(state) {
    this.state = state;
    this.ctx = null;
    this.periodicWave = null;

    // Nodos maestros
    this.voiceBus = null;
    this.filterNode = null;
    this.quantizerNode = null;
    this.channelProcessor = null;
    this.awgnGain = null;
    this.awgnSource = null;
    this.lfoOsc = null;
    this.lfoGain = null;
    this.tremoloGain = null;
    this.masterGain = null;
    this.analyser = null;

    // Voces activas: Map<voiceKey, VoiceObject>
    this.activeVoices = new Map();
    this.sustainedKeys = new Set();
    this.lastFreq = null;
    this.listeners = new Set();

    // Modo de fuente de voz: síntesis aditiva de Fourier o muestra grabada afinada en teclado
    this.playbackSource = 'fourier'; // 'fourier' | 'sampler'
    this.sampleBuffer = null;
    this.sampleBaseFreq = 261.63;
    this.sampleLoop = false;
    this.sampleLoopStart = 0;
    this.sampleLoopEnd = 0;

    // Estado interno para submuestreo (retención de orden cero)
    this._holdCounter = 0;
    this._holdSampleL = 0;
    this._holdSampleR = 0;
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emitChange() {
    for (const fn of this.listeners) fn(this.getActiveNotes());
  }

  /**
   * Inicializa el AudioContext tras la primera interacción del usuario.
   */
  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this._buildMasterGraph();
      this.rebuildPeriodicWave();
      this.syncMasterParams();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  _buildMasterGraph() {
    const ctx = this.ctx;

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = 1.0;

    // Filtro maestro
    this.filterNode = ctx.createBiquadFilter();

    // Cuantizador PCM (WaveShaper con escalera uniforme)
    this.quantizerNode = ctx.createWaveShaper();
    this.quantizerNode.oversample = 'none';

    // Procesador ligero para submuestreo / aliasing (Nyquist)
    this.channelProcessor = ctx.createScriptProcessor(1024, 1, 1);
    this.channelProcessor.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      const output = ev.outputBuffer.getChannelData(0);
      const ch = this.state.channel;

      if (!ch.sampleRateEnabled) {
        output.set(input);
        return;
      }

      const step = Math.max(1, Math.round(ctx.sampleRate / Math.max(500, ch.sampleRate)));
      for (let i = 0; i < input.length; i++) {
        if (this._holdCounter === 0) {
          this._holdSampleL = input[i];
        }
        output[i] = this._holdSampleL;
        this._holdCounter = (this._holdCounter + 1) % step;
      }
    };

    // Generador de ruido AWGN (buffer circular gaussiano)
    const noiseLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      // Transformación de Box-Muller aproximada (media 0, varianza ~1)
      const g = (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 0.866;
      data[i] = Math.max(-1, Math.min(1, g));
    }
    this.awgnSource = ctx.createBufferSource();
    this.awgnSource.buffer = noiseBuf;
    this.awgnSource.loop = true;

    this.awgnGain = ctx.createGain();
    this.awgnGain.gain.value = 0;
    this.awgnSource.connect(this.awgnGain);
    this.awgnSource.start();

    // Nodo para trémolo (LFO -> Amplitud)
    this.tremoloGain = ctx.createGain();
    this.tremoloGain.gain.value = 1.0;

    // LFO global
    this.lfoOsc = ctx.createOscillator();
    this.lfoGain = ctx.createGain();
    this.lfoOsc.connect(this.lfoGain);
    this.lfoOsc.start();

    // Buffer reutilizable de ruido corto para transitorios acústicos (martillo de piano, púa, soplo)
    const transLen = Math.floor(ctx.sampleRate * 0.25);
    this.transientNoiseBuf = ctx.createBuffer(1, transLen, ctx.sampleRate);
    const tData = this.transientNoiseBuf.getChannelData(0);
    for (let i = 0; i < transLen; i++) {
      tData[i] = Math.random() * 2 - 1;
    }

    // Compresor suave anti-saturación + Ganancia maestra + Analizador FFT / Osciloscopio
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -10;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.005;
    this.compressor.release.value = 0.12;

    this.masterGain = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.78;

    // Conexión de la cadena de señal:
    // voiceBus -> filterNode -> quantizerNode -> channelProcessor -> tremoloGain -> compressor -> masterGain -> analyser -> destination
    this.voiceBus.connect(this.filterNode);
    this.filterNode.connect(this.quantizerNode);
    this.quantizerNode.connect(this.channelProcessor);
    this.channelProcessor.connect(this.tremoloGain);
    this.awgnGain.connect(this.tremoloGain);
    this.tremoloGain.connect(this.compressor);
    this.compressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);
  }

  setSampleBuffer(audioBuffer, baseFreq = 261.63, opts = {}) {
    this.sampleBuffer = audioBuffer || null;
    this.sampleBaseFreq = Math.max(40, baseFreq || 261.63);
    if (opts.loop !== undefined) this.sampleLoop = Boolean(opts.loop);
    if (opts.loopStart !== undefined) this.sampleLoopStart = Math.max(0, opts.loopStart);
    if (opts.loopEnd !== undefined) this.sampleLoopEnd = Math.max(0, opts.loopEnd);
  }

  setPlaybackSource(mode) {
    this.playbackSource = mode === 'sampler' && this.sampleBuffer ? 'sampler' : 'fourier';
  }

  setSampleLoop(enabled) {
    this.sampleLoop = Boolean(enabled);
  }

  /**
   * Reconstruye la tabla `PeriodicWave` de Fourier a partir de los armónicos actuales
   * y actualiza inmediatamente todas las voces activas.
   */
  rebuildPeriodicWave() {
    if (!this.ctx) return;
    const { real, imag } = buildFourierCoefficients(this.state.harmonics);
    this.periodicWave = this.ctx.createPeriodicWave(real, imag, {
      disableNormalization: false,
    });
    for (const voice of this.activeVoices.values()) {
      if (!voice.isOscillator) continue;
      try {
        voice.carrier.setPeriodicWave(this.periodicWave);
        if (voice.unisonOsc) {
          voice.unisonOsc.setPeriodicWave(this.periodicWave);
        }
      } catch {
        // Ignorar si la voz ya finalizó
      }
    }
  }

  _buildQuantizerCurve(enabled, bits) {
    if (!enabled) return null;
    const samples = 4096;
    const curve = new Float32Array(samples);
    const levels = Math.pow(2, bits);
    const step = 2 / levels;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.round(x / step) * step;
    }
    return curve;
  }

  /**
   * Sincroniza parámetros maestros (ganancia, filtro, canal AWGN, cuantización y LFO).
   */
  syncMasterParams() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = this.state;

    this.masterGain.gain.setTargetAtTime(s.masterGain, now, 0.015);

    // Filtro
    if (s.filter.enabled) {
      this.filterNode.type = s.filter.type;
      this.filterNode.frequency.setTargetAtTime(s.filter.cutoff, now, 0.02);
      this.filterNode.Q.setTargetAtTime(s.filter.q, now, 0.02);
    } else {
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.setTargetAtTime(22000, now, 0.02);
      this.filterNode.Q.setTargetAtTime(0.7, now, 0.02);
    }

    // Cuantizador PCM
    this.quantizerNode.curve = this._buildQuantizerCurve(
      s.channel.quantizeEnabled,
      s.channel.bits
    );

    // Ruido AWGN (solo se inyecta proporcional al SNR cuando está activado y hay señal o en modo prueba)
    this._updateAwgnGain();

    // LFO global
    try {
      this.lfoGain.disconnect();
    } catch {
      // Sin conexiones previas
    }
    this.lfoOsc.type = s.lfo.wave;
    this.lfoOsc.frequency.setTargetAtTime(s.lfo.rate, now, 0.02);

    if (s.lfo.enabled && s.lfo.depth > 0) {
      if (s.lfo.target === 'filter') {
        this.lfoGain.gain.setTargetAtTime(s.lfo.depth * 35, now, 0.02);
        this.lfoGain.connect(this.filterNode.frequency);
      } else if (s.lfo.target === 'amp') {
        this.lfoGain.gain.setTargetAtTime(Math.min(0.45, s.lfo.depth / 100), now, 0.02);
        this.lfoGain.connect(this.tremoloGain.gain);
      } else if (s.lfo.target === 'pitch') {
        this.lfoGain.gain.setTargetAtTime(s.lfo.depth * 2.5, now, 0.02);
        for (const voice of this.activeVoices.values()) {
          try {
            this.lfoGain.connect(voice.carrier.detune);
            if (voice.unisonOsc) {
              this.lfoGain.connect(voice.unisonOsc.detune);
            }
          } catch {
            // Voz finalizada
          }
        }
      }
    } else {
      this.lfoGain.gain.setTargetAtTime(0, now, 0.02);
    }

    // Actualizar detune de voces activas
    for (const voice of this.activeVoices.values()) {
      const spread = (s.synth?.unison || 0) * 18;
      voice.carrier.detune.setTargetAtTime(s.detuneCents - spread * 0.5, now, 0.02);
      if (voice.unisonOsc) {
        voice.unisonOsc.detune.setTargetAtTime(s.detuneCents + spread * 0.5, now, 0.02);
      }
    }
  }

  setSustain(enabled) {
    if (this.state.synth) {
      this.state.synth.sustainPedal = Boolean(enabled);
    }
    if (!enabled && this.sustainedKeys.size > 0) {
      const keysToRelease = Array.from(this.sustainedKeys);
      this.sustainedKeys.clear();
      for (const key of keysToRelease) {
        const voice = this.activeVoices.get(key);
        if (voice) {
          this.noteOff(voice.midi, key, false, true);
        }
      }
    }
  }

  _updateAwgnGain() {
    if (!this.ctx || !this.awgnGain) return;
    const now = this.ctx.currentTime;
    const ch = this.state.channel;
    if (ch.awgnEnabled && this.activeVoices.size > 0) {
      const sigma = Math.sqrt(0.18 / Math.pow(10, ch.snrDb / 10));
      this.awgnGain.gain.setTargetAtTime(Math.min(0.85, sigma), now, 0.02);
    } else {
      this.awgnGain.gain.setTargetAtTime(0, now, 0.03);
    }
  }

  /**
   * Inicia una nota polifónica (por código MIDI).
   * @param {number} midi - Código MIDI (0..127)
   * @param {number} velocity - Velocidad 0..1
   * @param {string} [voiceId] - Identificador único opcional
   */
  noteOn(midi, velocity = 0.85, voiceId = null) {
    const ctx = this.ensureContext();
    const key = voiceId || `midi_${midi}`;
    const s = this.state;
    const synthCfg = s.synth || {};

    this.sustainedKeys.delete(key);

    if (synthCfg.playMode === 'mono' && !voiceId) {
      for (const existing of Array.from(this.activeVoices.values())) {
        if (existing.key !== key) {
          this.noteOff(existing.midi, existing.key, true, true);
        }
      }
    }

    if (this.activeVoices.has(key)) {
      this.noteOff(midi, key, true, true);
    }

    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const glide = Math.max(0, synthCfg.glide || 0);
    const startFreq = glide > 0.002 && this.lastFreq ? this.lastFreq : freq;
    this.lastFreq = freq;

    const unisonAmount = Math.max(0, Math.min(1, synthCfg.unison || 0));
    const spreadCents = unisonAmount * 18;
    const useSampler = this.playbackSource === 'sampler' && Boolean(this.sampleBuffer);

    let carrier;
    const extraOscs = [];
    let unisonOsc = null;

    // Modulación de amplitud (AM)
    const amNode = ctx.createGain();
    amNode.gain.setValueAtTime(1.0, now);

    // Envolvente ADSR
    const envGain = ctx.createGain();
    const peakGain = Math.max(0.02, Math.min(1, velocity)) * (useSampler ? 0.82 : 0.45);
    const attack = useSampler ? Math.max(0.004, Math.min(0.12, s.adsr.attack)) : Math.max(0.004, s.adsr.attack);
    const decay = Math.max(0.005, s.adsr.decay);
    const sustainLevel = Math.max(0.0001, peakGain * (useSampler ? Math.max(0.65, s.adsr.sustain) : s.adsr.sustain));

    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(peakGain, now + attack);
    envGain.gain.exponentialRampToValueAtTime(sustainLevel, now + attack + decay);

    if (useSampler) {
      const targetRate = Math.max(0.125, Math.min(8, freq / this.sampleBaseFreq));
      const startRate = Math.max(0.125, Math.min(8, startFreq / this.sampleBaseFreq));

      const createSampleNode = (detuneVal) => {
        const src = ctx.createBufferSource();
        src.buffer = this.sampleBuffer;
        src.playbackRate.setValueAtTime(startRate, now);
        if (glide > 0.002 && startRate !== targetRate) {
          src.playbackRate.exponentialRampToValueAtTime(targetRate, now + glide);
        }
        src.detune.setValueAtTime(detuneVal, now);
        if (this.sampleLoop && this.sampleBuffer.duration > 0.12) {
          src.loop = true;
          src.loopStart = Math.min(this.sampleLoopStart, this.sampleBuffer.duration * 0.6);
          src.loopEnd =
            this.sampleLoopEnd > src.loopStart + 0.05
              ? Math.min(this.sampleLoopEnd, this.sampleBuffer.duration)
              : this.sampleBuffer.duration;
        }
        return src;
      };

      carrier = createSampleNode(s.detuneCents - spreadCents * 0.5);
      if (unisonAmount > 0.01) {
        const mainMix = ctx.createGain();
        mainMix.gain.value = 0.68;
        const uniMix = ctx.createGain();
        uniMix.gain.value = 0.5;
        unisonOsc = createSampleNode(s.detuneCents + spreadCents * 0.5);
        carrier.connect(mainMix);
        unisonOsc.connect(uniMix);
        mainMix.connect(amNode);
        uniMix.connect(amNode);
        unisonOsc.start(now);
        extraOscs.push(unisonOsc);
      } else {
        carrier.connect(amNode);
      }
    } else {
      // Oscilador portador con la Serie de Fourier exacta
      carrier = ctx.createOscillator();
      carrier.setPeriodicWave(this.periodicWave);
      carrier.frequency.setValueAtTime(startFreq, now);
      if (glide > 0.002 && startFreq !== freq) {
        carrier.frequency.exponentialRampToValueAtTime(freq, now + glide);
      }
      carrier.detune.setValueAtTime(s.detuneCents - spreadCents * 0.5, now);

      if (unisonAmount > 0.01) {
        const mainMix = ctx.createGain();
        mainMix.gain.value = 0.65;
        const uniMix = ctx.createGain();
        uniMix.gain.value = 0.52;

        unisonOsc = ctx.createOscillator();
        unisonOsc.setPeriodicWave(this.periodicWave);
        unisonOsc.frequency.setValueAtTime(startFreq, now);
        if (glide > 0.002 && startFreq !== freq) {
          unisonOsc.frequency.exponentialRampToValueAtTime(freq, now + glide);
        }
        unisonOsc.detune.setValueAtTime(s.detuneCents + spreadCents * 0.5, now);

        carrier.connect(mainMix);
        unisonOsc.connect(uniMix);
        mainMix.connect(amNode);
        uniMix.connect(amNode);
        unisonOsc.start(now);
        extraOscs.push(unisonOsc);
      } else {
        carrier.connect(amNode);
      }
    }

    const ac = !useSampler ? s.acoustic : null;

    if (ac && ac.family === 'voice' && Array.isArray(ac.formants) && ac.formants.length >= 2) {
      // Resonadores de formantes del tracto vocal (F1 y F2) + cuerpo fundamental
      const dryBody = ctx.createGain();
      dryBody.gain.value = 0.28;
      amNode.connect(dryBody);
      dryBody.connect(envGain);

      ac.formants.forEach((fHz, idx) => {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(fHz, now);
        bp.Q.setValueAtTime(ac.formantQ || 5.5, now);
        const fGain = ctx.createGain();
        fGain.gain.value = idx === 0 ? 1.15 : 0.85;
        amNode.connect(bp);
        bp.connect(fGain);
        fGain.connect(envGain);
      });
    } else if (ac && (ac.family === 'piano' || ac.family === 'plucked' || ac.family === 'mallet')) {
      // Envolvente de brillo por voz: ataque brillante -> decaimiento cálido natural de cuerda/tecla
      const vFilter = ctx.createBiquadFilter();
      vFilter.type = 'lowpass';
      vFilter.Q.setValueAtTime(ac.family === 'piano' ? 0.7 : 0.9, now);
      const peakCut = Math.min(15000, Math.max(freq * 5.0, ac.envCutoffPeak || 6000));
      const baseCut = Math.min(peakCut, Math.max(freq * 1.4, ac.envCutoffBase || 800));
      const decayT = Math.max(0.08, ac.envDecay || 0.5);
      vFilter.frequency.setValueAtTime(peakCut, now);
      vFilter.frequency.exponentialRampToValueAtTime(baseCut, now + decayT);

      amNode.connect(vFilter);
      vFilter.connect(envGain);
    } else if (ac && (ac.family === 'brass' || ac.family === 'bowed' || ac.family === 'woodwind')) {
      // Apertura dinámica de filtro en el ataque (soplo de metal o entrada de arco)
      const vFilter = ctx.createBiquadFilter();
      vFilter.type = 'lowpass';
      vFilter.Q.setValueAtTime(ac.family === 'brass' ? 1.4 : 0.9, now);
      const startCut = Math.max(250, ac.envCutoffStart || 800);
      const peakCut = Math.min(14000, Math.max(startCut * 1.4, ac.envCutoffPeak || 4800));
      const attT = Math.max(0.02, ac.envAttack || 0.06);
      vFilter.frequency.setValueAtTime(startCut, now);
      vFilter.frequency.exponentialRampToValueAtTime(peakCut, now + attT);

      amNode.connect(vFilter);
      vFilter.connect(envGain);
    } else {
      amNode.connect(envGain);
    }

    // Cuerpo cálido de resonancia en la fundamental (tabla armónica / caja acústica)
    if (ac && ac.subWarmth && ac.subWarmth > 0) {
      const bodyOsc = ctx.createOscillator();
      bodyOsc.type = 'sine';
      bodyOsc.frequency.setValueAtTime(freq, now);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(ac.subWarmth, now);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(envGain);
      bodyOsc.start(now);
      extraOscs.push(bodyOsc);
    }

    // Transitorio acústico corto (martillo de fieltro en piano, púa en guitarra, golpe en marimba/campana)
    if (ac && ac.transient && this.transientNoiseBuf) {
      const trSrc = ctx.createBufferSource();
      trSrc.buffer = this.transientNoiseBuf;
      const trFilter = ctx.createBiquadFilter();
      trFilter.type = 'bandpass';
      const trFreq =
        ac.transient === 'hammer'
          ? Math.min(2600, Math.max(550, freq * 2.4))
          : ac.transient === 'tine'
            ? Math.min(6200, Math.max(1800, freq * 6.5))
            : Math.min(4400, Math.max(1200, freq * 4.0));
      trFilter.frequency.setValueAtTime(trFreq, now);
      trFilter.Q.setValueAtTime(ac.transient === 'hammer' ? 1.2 : 2.0, now);

      const trEnv = ctx.createGain();
      const trDur = ac.transient === 'hammer' ? 0.026 : 0.018;
      const trAmp = Math.max(0.02, (ac.transientGain || 0.18) * peakGain);
      trEnv.gain.setValueAtTime(trAmp, now);
      trEnv.gain.exponentialRampToValueAtTime(0.0001, now + trDur);

      trSrc.connect(trFilter);
      trFilter.connect(trEnv);
      trEnv.connect(this.voiceBus);
      trSrc.start(now);
      trSrc.stop(now + trDur + 0.01);
    }

    // Soplo sutil de aire / arco para flautas, violines y voces
    if (ac && ac.breathGain && ac.breathGain > 0 && this.transientNoiseBuf) {
      const brSrc = ctx.createBufferSource();
      brSrc.buffer = this.transientNoiseBuf;
      brSrc.loop = true;
      const brFilter = ctx.createBiquadFilter();
      brFilter.type = 'bandpass';
      brFilter.frequency.setValueAtTime(Math.min(4200, Math.max(900, freq * 2.6)), now);
      brFilter.Q.setValueAtTime(3.2, now);
      const brGain = ctx.createGain();
      brGain.gain.setValueAtTime(ac.breathGain, now);
      brSrc.connect(brFilter);
      brFilter.connect(brGain);
      brGain.connect(envGain);
      brSrc.start(now);
      extraOscs.push(brSrc);
    }

    envGain.connect(this.voiceBus);

    // FM: Δf = β * f_m (en modo oscilador Fourier)
    if (!useSampler && s.fm.enabled && s.fm.index > 0) {
      const fmOsc = ctx.createOscillator();
      const fmGain = ctx.createGain();
      const fmFreq = s.fm.useRatio ? freq * s.fm.ratio : s.fm.freq;
      fmOsc.type = s.fm.wave;
      fmOsc.frequency.setValueAtTime(fmFreq, now);
      fmGain.gain.setValueAtTime(s.fm.index * fmFreq, now);
      fmOsc.connect(fmGain);
      fmGain.connect(carrier.frequency);
      if (unisonOsc) fmGain.connect(unisonOsc.frequency);
      fmOsc.start(now);
      extraOscs.push(fmOsc);
    }

    // PM: equivalente en frecuencia instantánea a Δf = Δφ * f_pm
    if (!useSampler && s.pm.enabled && s.pm.deviation > 0) {
      const pmOsc = ctx.createOscillator();
      const pmGain = ctx.createGain();
      const pmFreq = s.pm.useRatio ? freq * s.pm.ratio : s.pm.freq;
      pmOsc.type = s.pm.wave;
      pmOsc.frequency.setValueAtTime(pmFreq, now);
      pmGain.gain.setValueAtTime(s.pm.deviation * pmFreq, now);
      pmOsc.connect(pmGain);
      pmGain.connect(carrier.frequency);
      if (unisonOsc) pmGain.connect(unisonOsc.frequency);
      pmOsc.start(now);
      extraOscs.push(pmOsc);
    }

    // AM: y(t) = [1 + m * mod(t)] / (1 + m)
    if (s.am.enabled && s.am.depth > 0) {
      const amOsc = ctx.createOscillator();
      const amDepthGain = ctx.createGain();
      const amFreq = s.am.useRatio ? freq * s.am.ratio : s.am.freq;
      const normBase = 1 / (1 + s.am.depth);
      amNode.gain.setValueAtTime(normBase, now);
      amOsc.type = s.am.wave;
      amOsc.frequency.setValueAtTime(amFreq, now);
      amDepthGain.gain.setValueAtTime(s.am.depth * normBase, now);
      amOsc.connect(amDepthGain);
      amDepthGain.connect(amNode.gain);
      amOsc.start(now);
      extraOscs.push(amOsc);
    }

    // Conectar LFO a pitch si corresponde
    if (s.lfo.enabled && s.lfo.target === 'pitch') {
      this.lfoGain.connect(carrier.detune);
      if (unisonOsc) this.lfoGain.connect(unisonOsc.detune);
    }

    carrier.start(now);

    const voice = {
      key,
      midi,
      name: midiToName(midi),
      freq,
      velocity,
      startedAt: performance.now(),
      isOscillator: !useSampler,
      carrier,
      unisonOsc,
      envGain,
      extraOscs,
    };

    if (useSampler && !this.sampleLoop) {
      carrier.onended = () => {
        if (this.activeVoices.get(key) === voice) {
          this.activeVoices.delete(key);
          this.sustainedKeys.delete(key);
          for (const osc of extraOscs) {
            try {
              osc.stop();
            } catch {
              // Ignorar
            }
          }
          this._updateAwgnGain();
          this._emitChange();
        }
      };
    }

    this.activeVoices.set(key, voice);
    this._updateAwgnGain();
    this._emitChange();
    return voice;
  }

  /**
   * Libera una nota aplicando la fase Release del ADSR.
   */
  noteOff(midi, voiceId = null, immediate = false, bypassSustain = false) {
    if (!this.ctx) return;
    const key = voiceId || `midi_${midi}`;
    const voice = this.activeVoices.get(key);
    if (!voice) return;

    const isLiveKeyboardVoice = !voiceId || String(voiceId).startsWith('kbd_');
    if (!immediate && !bypassSustain && isLiveKeyboardVoice && this.state.synth?.sustainPedal) {
      this.sustainedKeys.add(key);
      return;
    }

    this.sustainedKeys.delete(key);
    this.activeVoices.delete(key);
    const now = this.ctx.currentTime;
    const rel = immediate ? 0.015 : Math.max(0.015, this.state.adsr.release);

    try {
      voice.envGain.gain.cancelScheduledValues(now);
      voice.envGain.gain.setValueAtTime(Math.max(0.0001, voice.envGain.gain.value), now);
      voice.envGain.gain.exponentialRampToValueAtTime(0.0001, now + rel);

      const stopTime = now + rel + 0.03;
      voice.carrier.stop(stopTime);
      for (const osc of voice.extraOscs) osc.stop(stopTime);
    } catch {
      // Voz ya detenida
    }

    this._updateAwgnGain();
    this._emitChange();
  }

  /**
   * Detiene todas las voces activas inmediatamente.
   */
  stopAll() {
    this.sustainedKeys.clear();
    for (const voice of Array.from(this.activeVoices.values())) {
      this.noteOff(voice.midi, voice.key, true, true);
    }
  }

  getActiveNotes() {
    return Array.from(this.activeVoices.values()).map((v) => ({
      key: v.key,
      midi: v.midi,
      name: v.name,
      freq: v.freq,
      velocity: v.velocity,
      startedAt: v.startedAt,
    }));
  }

  getTimeDomainData() {
    if (!this.analyser) return null;
    const buf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buf);
    return buf;
  }

  getFrequencyData() {
    if (!this.analyser) return null;
    const buf = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(buf);
    return buf;
  }

  getSampleRate() {
    return this.ctx ? this.ctx.sampleRate : 44100;
  }
}

/**
 * Renderiza una secuencia de eventos MIDI con el motor de Fourier actual
 * en un OfflineAudioContext y devuelve un Blob `.wav` listo para descargar.
 */
export async function renderScoreToWav(events, state, tempoScale = 1.0) {
  if (!events || events.length === 0) {
    throw new Error('No hay notas para exportar.');
  }
  const sampleRate = 44100;
  let maxEnd = 0;
  for (const ev of events) {
    const end = (ev.start + ev.duration) / tempoScale;
    if (end > maxEnd) maxEnd = end;
  }
  const totalSeconds = Math.min(180, maxEnd + state.adsr.release + 0.4);
  const offline = new OfflineAudioContext(1, Math.ceil(totalSeconds * sampleRate), sampleRate);

  const { real, imag } = buildFourierCoefficients(state.harmonics);
  const wave = offline.createPeriodicWave(real, imag, { disableNormalization: false });

  const master = offline.createGain();
  master.gain.value = state.masterGain;

  const filter = offline.createBiquadFilter();
  if (state.filter.enabled) {
    filter.type = state.filter.type;
    filter.frequency.value = state.filter.cutoff;
    filter.Q.value = state.filter.q;
  } else {
    filter.type = 'lowpass';
    filter.frequency.value = 22000;
  }

  filter.connect(master);
  master.connect(offline.destination);

  for (const ev of events) {
    const start = ev.start / tempoScale;
    const dur = Math.max(0.04, ev.duration / tempoScale);
    const freq = midiToFreq(ev.midi);
    const vel = ev.velocity ?? 0.8;

    const osc = offline.createOscillator();
    osc.setPeriodicWave(wave);
    osc.frequency.setValueAtTime(freq, start);
    osc.detune.setValueAtTime(state.detuneCents, start);

    const env = offline.createGain();
    const peak = vel * 0.42;
    const att = Math.min(dur * 0.4, Math.max(0.005, state.adsr.attack));
    const dec = Math.min(dur * 0.4, Math.max(0.005, state.adsr.decay));
    const sus = Math.max(0.0001, peak * state.adsr.sustain);
    const rel = Math.max(0.02, state.adsr.release);

    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + att);
    env.gain.exponentialRampToValueAtTime(sus, start + att + dec);
    env.gain.setValueAtTime(sus, start + dur);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur + rel);

    if (state.fm.enabled && state.fm.index > 0) {
      const fmOsc = offline.createOscillator();
      const fmGain = offline.createGain();
      const fmFreq = state.fm.useRatio ? freq * state.fm.ratio : state.fm.freq;
      fmOsc.type = state.fm.wave;
      fmOsc.frequency.setValueAtTime(fmFreq, start);
      fmGain.gain.setValueAtTime(state.fm.index * fmFreq, start);
      fmOsc.connect(fmGain);
      fmGain.connect(osc.frequency);
      fmOsc.start(start);
      fmOsc.stop(start + dur + rel + 0.05);
    }

    osc.connect(env);
    env.connect(filter);
    osc.start(start);
    osc.stop(start + dur + rel + 0.05);
  }

  const rendered = await offline.startRendering();
  return audioBufferToWavBlob(rendered);
}

function audioBufferToWavBlob(buffer) {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length, true);

  const chData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < chData.length; i++) {
    const s = Math.max(-1, Math.min(1, chData[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}
