/**
 * Procedural Web Audio API SFX Synthesizer + Underscore Music +
 * Spanish Web Speech API preview + Custom Audio Upload playback & export routing.
 * Zero external audio files required.
 */
export class StudioAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.exportDest = null;
    this.keepAliveSource = null;
    this.customAudioBuffer = null;
    this.customAudioAnalysis = null;
    this.customSource = null;
    this.speechEnabled = true;
    this.sfxEnabled = true;
    this.lastTriggeredSfxKeys = new Set();
    this.lastSpokenShotId = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  createExportAudioStream() {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.exportDest = ctx.createMediaStreamDestination();
    this.masterGain.connect(this.exportDest);

    // Continuous silent audio stream keeps MediaRecorder audio/video muxer active for full duration
    try {
      const osc = ctx.createOscillator();
      const zeroGain = ctx.createGain();
      zeroGain.gain.value = 0.00001;
      osc.frequency.value = 40;
      osc.connect(zeroGain).connect(this.exportDest);
      osc.start();
      this.keepAliveSource = osc;
    } catch {
      this.keepAliveSource = null;
    }

    return this.exportDest.stream;
  }

  disconnectExportStream() {
    if (this.keepAliveSource) {
      try {
        this.keepAliveSource.stop();
        this.keepAliveSource.disconnect();
      } catch {
        // ignore
      }
      this.keepAliveSource = null;
    }
    if (this.masterGain && this.exportDest) {
      try {
        this.masterGain.disconnect(this.exportDest);
      } catch {
        // ignore
      }
    }
    this.exportDest = null;
  }

  /**
   * Deterministic energy-based speech & pause detector over PCM channel 0.
   * Scans 10ms RMS windows, trims leading/trailing silence, detects pauses >= 0.14s,
   * and builds a lightweight 60 FPS normalized energy profile for lip-sync silence gating.
   * @param {AudioBuffer} audioBuffer
   */
  analyzeAudioSpeechLayout(audioBuffer) {
    const duration = Number((audioBuffer?.duration || 0).toFixed(4));
    const sampleRate = audioBuffer?.sampleRate || 48000;
    const pcm =
      audioBuffer && audioBuffer.numberOfChannels > 0
        ? audioBuffer.getChannelData(0)
        : new Float32Array(0);

    if (!pcm.length || duration <= 0) {
      return {
        duration,
        firstSpeechSec: 0,
        lastSpeechEndSec: duration,
        speechIntervals: [],
        energyProfile: [],
      };
    }

    const windowSec = 0.01; // 10 ms deterministic window
    const windowSize = Math.max(1, Math.floor(sampleRate * windowSec));
    const windowCount = Math.ceil(pcm.length / windowSize);
    const rmsValues = new Float32Array(windowCount);

    for (let w = 0; w < windowCount; w++) {
      const start = w * windowSize;
      const end = Math.min(pcm.length, start + windowSize);
      let sumSq = 0;
      for (let i = start; i < end; i++) {
        const s = pcm[i];
        sumSq += s * s;
      }
      const len = end - start;
      rmsValues[w] = len > 0 ? Math.sqrt(sumSq / len) : 0;
    }

    // Adaptive noise threshold from sorted RMS percentiles
    const sorted = Array.from(rmsValues).sort((a, b) => a - b);
    const p15 = sorted[Math.floor((sorted.length - 1) * 0.15)] || 0;
    const p95 = sorted[Math.floor((sorted.length - 1) * 0.95)] || 0;
    const maxRms = sorted[sorted.length - 1] || 0;
    const refLevel = Math.max(p95, maxRms * 0.75, 1e-4);

    // Build lightweight 60 FPS energy profile (normalized 0..1)
    const energyFps = 60;
    const profileLen = Math.max(1, Math.ceil(duration * energyFps));
    const energyProfile = new Array(profileLen);
    for (let f = 0; f < profileLen; f++) {
      const t = f / energyFps;
      const wIdx = Math.min(windowCount - 1, Math.max(0, Math.floor(t / windowSec)));
      const norm = Math.min(1, rmsValues[wIdx] / refLevel);
      energyProfile[f] = Number(norm.toFixed(3));
    }

    // Pure silence guard
    if (maxRms < 0.0005) {
      return {
        duration,
        firstSpeechSec: 0,
        lastSpeechEndSec: duration,
        speechIntervals: [],
        energyProfile,
      };
    }

    const noiseFloor = Math.min(p15, p95 * 0.25);
    const threshold = Math.max(0.006, noiseFloor * 2.0, p95 * 0.11);

    // Identify raw active windows (1 = voice, 0 = silence)
    const activeFlags = new Uint8Array(windowCount);
    for (let w = 0; w < windowCount; w++) {
      activeFlags[w] = rmsValues[w] >= threshold ? 1 : 0;
    }

    // Bridge gaps shorter than 0.14s (only real pauses >= 0.14s split speech intervals)
    const minPauseWindows = Math.round(0.14 / windowSec); // 14 windows = 140 ms
    let w = 0;
    while (w < windowCount) {
      if (activeFlags[w] === 0) {
        let gapEnd = w;
        while (gapEnd < windowCount && activeFlags[gapEnd] === 0) gapEnd++;
        const gapLen = gapEnd - w;
        const hasSpeechBefore = w > 0 && activeFlags[w - 1] === 1;
        const hasSpeechAfter = gapEnd < windowCount && activeFlags[gapEnd] === 1;
        if (hasSpeechBefore && hasSpeechAfter && gapLen < minPauseWindows) {
          for (let k = w; k < gapEnd; k++) activeFlags[k] = 1;
        }
        w = gapEnd;
      } else {
        w++;
      }
    }

    // Extract continuous speech intervals
    const rawIntervals = [];
    w = 0;
    while (w < windowCount) {
      if (activeFlags[w] === 1) {
        const startW = w;
        let sumRms = 0;
        while (w < windowCount && activeFlags[w] === 1) {
          sumRms += rmsValues[w];
          w++;
        }
        const endW = w;
        const count = endW - startW;
        const t0 = Math.min(duration, startW * windowSec);
        const t1 = Math.min(duration, endW * windowSec);
        const meanRms = count > 0 ? sumRms / count : 0;
        rawIntervals.push({
          t0: Number(t0.toFixed(3)),
          t1: Number(t1.toFixed(3)),
          energy: Number(Math.min(1, meanRms / refLevel).toFixed(3)),
        });
      } else {
        w++;
      }
    }

    // Remove ultra-short isolated clicks (< 50 ms) unless nothing else exists
    const filtered = rawIntervals.filter((iv) => iv.t1 - iv.t0 >= 0.05);
    const speechIntervals = filtered.length > 0 ? filtered : rawIntervals;

    if (speechIntervals.length === 0) {
      return {
        duration,
        firstSpeechSec: 0,
        lastSpeechEndSec: duration,
        speechIntervals: [],
        energyProfile,
      };
    }

    const firstSpeechSec = speechIntervals[0].t0;
    const lastSpeechEndSec = speechIntervals[speechIntervals.length - 1].t1;

    return {
      duration,
      firstSpeechSec,
      lastSpeechEndSec,
      speechIntervals,
      energyProfile,
    };
  }

  async loadCustomAudioFile(file) {
    const ctx = this.ensureContext();
    if (!ctx) throw new Error('Web Audio API no disponible');
    const arrayBuffer = await file.arrayBuffer();
    this.customAudioBuffer = await ctx.decodeAudioData(arrayBuffer);
    this.customAudioAnalysis = this.analyzeAudioSpeechLayout(this.customAudioBuffer);
    return this.customAudioAnalysis;
  }

  clearCustomAudio() {
    this.stopCustomAudio();
    this.customAudioBuffer = null;
    this.customAudioAnalysis = null;
  }

  startCustomAudio(offsetSec = 0) {
    this.stopCustomAudio();
    if (!this.customAudioBuffer) return;
    const safeOffset = Math.max(0, offsetSec);
    if (safeOffset >= this.customAudioBuffer.duration) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = this.customAudioBuffer;
    src.connect(this.masterGain);
    src.start(0, safeOffset);
    this.customSource = src;
  }

  stopCustomAudio() {
    if (this.customSource) {
      try {
        this.customSource.stop();
      } catch {
        // ignore
      }
      this.customSource = null;
    }
  }

  stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.lastSpokenShotId = null;
  }

  resetTriggers() {
    this.lastTriggeredSfxKeys.clear();
    this.lastSpokenShotId = null;
  }

  maybeSpeakShot(shot) {
    if (!this.speechEnabled || this.customAudioBuffer || !shot || !shot.narration) return;
    if (this.lastSpokenShotId === shot.id) return;
    this.lastSpokenShotId = shot.id;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(shot.narration);
      utter.lang = 'es-ES';
      utter.rate = 1.0;
      utter.pitch = 0.96;
      const voices = window.speechSynthesis.getVoices();
      const esVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('es'));
      if (esVoice) utter.voice = esVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis optional
    }
  }

  triggerShotSfx(shot, localTime) {
    if (!this.sfxEnabled || this.customAudioBuffer || !shot || !shot.sfx) return;
    for (let i = 0; i < shot.sfx.length; i++) {
      const sx = shot.sfx[i];
      const key = `${shot.id}_${i}_${sx.type}`;
      if (!this.lastTriggeredSfxKeys.has(key) && localTime >= (sx.at || 0) && localTime < (sx.at || 0) + 0.25) {
        this.lastTriggeredSfxKeys.add(key);
        this.playSfx(sx.type);
      }
    }
  }

  playSfx(type = 'whoosh') {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleSfxAtTime(ctx, this.masterGain, type, ctx.currentTime);
  }

  /**
   * Renders the deterministic soundtrack offline at 48kHz stereo for clean WebCodecs MP4 export.
   * Automatic procedural tones are silenced whenever a custom MP3/WAV is loaded or includeSfx is false.
   */
  async renderOfflineAudioBuffer(timeline, { includeSfx = false } = {}) {
    if (typeof OfflineAudioContext === 'undefined') return null;
    const shouldRenderSfx = Boolean(includeSfx && this.sfxEnabled && !this.customAudioBuffer);
    if (!shouldRenderSfx && !this.customAudioBuffer) return null;

    const sampleRate = 48000;
    const totalSamples = Math.max(sampleRate, Math.ceil(timeline.duration * sampleRate));
    const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
    const master = offline.createGain();
    master.gain.value = 0.92;
    master.connect(offline.destination);

    if (this.customAudioBuffer) {
      const src = offline.createBufferSource();
      src.buffer = this.customAudioBuffer;
      src.connect(master);
      src.start(0);
    }

    if (shouldRenderSfx) {
      for (const shot of timeline.shots || []) {
        for (const sx of shot.sfx || []) {
          const atSec = Math.max(0, (shot.t0 || 0) + (sx.at || 0));
          if (atSec < timeline.duration) {
            this.scheduleSfxAtTime(offline, master, sx.type, atSec);
          }
        }
      }
    }

    return offline.startRendering();
  }

  scheduleSfxAtTime(ctx, dest, type = 'whoosh', now = 0) {
    if (type === 'whoosh') {
      const bufferSize = Math.floor(ctx.sampleRate * 0.22);
      const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (((i * 7919) % 100) / 50 - 1) * Math.sin((i / bufferSize) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(filter).connect(g).connect(dest);
      src.start(now);
    } else if (type === 'pop') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.06);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'thud' || type === 'cannon') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(type === 'cannon' ? 110 : 140, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + (type === 'cannon' ? 0.42 : 0.18));
      g.gain.setValueAtTime(type === 'cannon' ? 0.36 : 0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (type === 'cannon' ? 0.45 : 0.2));
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.46);
    } else if (type === 'musket') {
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (((i * 3571) % 97) / 48 - 1) * Math.exp(-i / (len * 0.22));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(g).connect(dest);
      src.start(now);
    } else if (type === 'alarm') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(680, now + 0.12);
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(dest);
      osc.start(now);
      osc.stop(now + 0.3);
    } else if (type === 'sparkle') {
      [880, 1175, 1568].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);
        g.gain.setValueAtTime(0.08, now + idx * 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.2);
        osc.connect(g).connect(dest);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.22);
      });
    }
  }
}
