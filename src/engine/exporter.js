import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { FilmEngine } from './FilmEngine.js';
import { parseFilmTimeline } from './timeline.js';

/**
 * Generates a timestamped QA Contact Sheet PNG grid by deterministically
 * rendering sampled frames from the film.
 * @param {any} filmData
 * @param {{ showCaptions?: boolean, cameraDistanceScale?: number, maxFrames?: number, onProgress?: (p: number) => void }} [opts]
 */
export async function generateQAContactSheet(
  filmData,
  { showCaptions = true, cameraDistanceScale = 1.0, maxFrames = 16, onProgress = undefined } = {}
) {
  const timeline = parseFilmTimeline(filmData);
  const offCanvas = document.createElement('canvas');
  offCanvas.width = 360;
  offCanvas.height = 640;

  const engine = new FilmEngine(offCanvas, {
    width: 360,
    height: 640,
    preserveDrawingBuffer: true,
  });
  engine.showCaptions = showCaptions;
  engine.cameraDistanceScale = cameraDistanceScale;
  engine.loadFilm(filmData);

  const shots = timeline.shots;
  const sampleFrames = [];
  if (shots.length <= maxFrames) {
    for (const s of shots) {
      const midSec = s.t0 + (s.t1 - s.t0) * 0.48;
      sampleFrames.push({
        frameIndex: Math.min(timeline.totalFrames - 1, Math.round(midSec * timeline.fps)),
        shot: s,
      });
    }
  } else {
    for (let i = 0; i < maxFrames; i++) {
      const f = Math.min(timeline.totalFrames - 1, Math.round((i / (maxFrames - 1)) * (timeline.totalFrames - 1)));
      sampleFrames.push({ frameIndex: f, shot: null });
    }
  }

  const cols = 4;
  const rows = Math.ceil(sampleFrames.length / cols);
  const cellW = 360;
  const cellH = 640;
  const labelH = 56;
  const pad = 18;

  const sheet = document.createElement('canvas');
  sheet.width = pad + cols * (cellW + pad);
  sheet.height = 92 + rows * (cellH + labelH + pad);
  const ctx = sheet.getContext('2d');

  ctx.fillStyle = '#0e1015';
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  ctx.fillStyle = '#f4f5f7';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`QA Contact Sheet · ${filmData.title || filmData.slug}`, pad, 44);
  ctx.fillStyle = '#9aa3b5';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(`${filmData.width}x${filmData.height} · ${timeline.fps} FPS · ${timeline.totalFrames} frames (${timeline.duration.toFixed(1)}s)`, pad, 72);

  for (let i = 0; i < sampleFrames.length; i++) {
    const { frameIndex } = sampleFrames[i];
    const state = engine.renderFrame(frameIndex);

    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (cellW + pad);
    const y = 92 + row * (cellH + labelH + pad);

    ctx.drawImage(offCanvas, x, y, cellW, cellH);
    ctx.strokeStyle = '#2c3345';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, cellW, cellH);

    ctx.fillStyle = '#161a24';
    ctx.fillRect(x, y + cellH, cellW, labelH);

    const sec = (frameIndex / timeline.fps).toFixed(2);
    const shotId = state?.shot?.id || '';
    const lighting = state?.shot?.lighting || '';
    const word = state?.activeWord?.w || '';

    ctx.fillStyle = '#ffd84a';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(`${sec}s · f${frameIndex} · ${shotId}`, x + 10, y + cellH + 22);

    ctx.fillStyle = '#cbd2e0';
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${lighting} · "${word}"`, x + 10, y + cellH + 44, cellW - 20);

    if (onProgress) onProgress((i + 1) / sampleFrames.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  engine.dispose();
  return {
    dataUrl: sheet.toDataURL('image/png'),
    frameCount: sampleFrames.length,
    totalFrames: timeline.totalFrames,
    duration: timeline.duration,
  };
}

/**
 * Picks a supported WebCodecs H.264 encoder config for 1080x1920 @ 60fps.
 */
async function findSupportedH264Config(width, height, fps) {
  if (typeof VideoEncoder !== 'function') return null;
  const codecs = ['avc1.4d002a', 'avc1.64002a', 'avc1.42002a', 'avc1.4d0032', 'avc1.640032'];
  for (const codec of codecs) {
    try {
      const cfg = {
        codec,
        width,
        height,
        bitrate: 12_000_000,
        framerate: fps,
        avc: { format: 'avc' },
      };
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support && support.supported) return cfg;
    } catch {
      // try next codec
    }
  }
  return null;
}

/**
 * Picks a supported WebCodecs AAC audio encoder config if audio is needed.
 */
async function findSupportedAacConfig(sampleRate = 48000, numberOfChannels = 2) {
  if (typeof AudioEncoder !== 'function') return null;
  try {
    const cfg = {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels,
      bitrate: 128_000,
    };
    const support = await AudioEncoder.isConfigSupported(cfg);
    if (support && support.supported) return cfg;
  } catch {
    // fallback without audio track if unsupported
  }
  return null;
}

/**
 * Encodes an AudioBuffer (interleaved/planar f32) into AAC chunks via WebCodecs AudioEncoder.
 */
async function encodeAudioBufferToAac(audioBuffer, audioEncoder) {
  const sampleRate = audioBuffer.sampleRate;
  const numberOfChannels = audioBuffer.numberOfChannels;
  const totalFrames = audioBuffer.length;
  const chunkFrames = 1024 * 16;

  for (let offset = 0; offset < totalFrames; offset += chunkFrames) {
    const count = Math.min(chunkFrames, totalFrames - offset);
    const planar = new Float32Array(count * numberOfChannels);
    for (let ch = 0; ch < numberOfChannels; ch++) {
      const channelData = audioBuffer.getChannelData(ch);
      planar.set(channelData.subarray(offset, offset + count), ch * count);
    }

    const audioData = new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: count,
      numberOfChannels,
      timestamp: Math.round((offset / sampleRate) * 1_000_000),
      data: planar,
    });

    while (audioEncoder.encodeQueueSize > 16) {
      await new Promise((r) => setTimeout(r, 4));
    }
    audioEncoder.encode(audioData);
    audioData.close();
  }
}

/**
 * Deterministic 1080x1920 @ 60fps MP4 exporter.
 * Uses WebCodecs + mp4-muxer for exact frame-by-frame timestamps across 100% of the film,
 * with a repaired MediaRecorder fallback if H.264 WebCodecs isn't available.
 * @param {any} filmData
 * @param {{ showCaptions?: boolean, cameraDistanceScale?: number, audioEngine?: any, onProgress?: (p: number, f?: number, total?: number) => void, abortSignal?: AbortSignal }} [opts]
 */
export async function exportDeterministicVideo(
  filmData,
  { showCaptions = true, cameraDistanceScale = 1.0, audioEngine = null, onProgress = undefined, abortSignal = undefined } = {}
) {
  const timeline = parseFilmTimeline(filmData);
  const width = filmData.width || 1080;
  const height = filmData.height || 1920;
  const fps = timeline.fps || 60;

  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = width;
  exportCanvas.height = height;

  const engine = new FilmEngine(exportCanvas, {
    width,
    height,
    preserveDrawingBuffer: true,
  });
  engine.showCaptions = showCaptions;
  engine.cameraDistanceScale = cameraDistanceScale;
  engine.loadFilm(filmData);

  const videoCfg = await findSupportedH264Config(width, height, fps);

  if (videoCfg && typeof VideoFrame === 'function') {
    // --- PRIMARY PATH: Deterministic WebCodecs H.264 + AAC -> MP4 (100% duration, 0 dropped frames) ---
    let offlineAudioBuffer = null;
    let aacCfg = null;
    if (audioEngine && audioEngine.customAudioBuffer) {
      offlineAudioBuffer = await audioEngine.renderOfflineAudioBuffer(timeline, { includeSfx: false });
      if (offlineAudioBuffer) {
        aacCfg = await findSupportedAacConfig(offlineAudioBuffer.sampleRate, offlineAudioBuffer.numberOfChannels);
      }
    }

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height,
      },
      ...(aacCfg
        ? {
            audio: {
              codec: 'aac',
              sampleRate: aacCfg.sampleRate,
              numberOfChannels: aacCfg.numberOfChannels,
            },
          }
        : {}),
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });

    let encoderError = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => {
        encoderError = err;
      },
    });
    videoEncoder.configure(videoCfg);

    let audioEncoder = null;
    if (aacCfg && offlineAudioBuffer) {
      audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => {
          encoderError = err;
        },
      });
      audioEncoder.configure(aacCfg);
    }

    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyInterval = Math.max(30, fps * 2);

    try {
      if (audioEncoder && offlineAudioBuffer) {
        await encodeAudioBufferToAac(offlineAudioBuffer, audioEncoder);
      }

      for (let f = 0; f < timeline.totalFrames; f++) {
        if (abortSignal?.aborted || encoderError) break;

        engine.renderFrame(f);

        const vf = new VideoFrame(exportCanvas, {
          timestamp: Math.round((f / fps) * 1_000_000),
          duration: frameDurationUs,
        });
        while (videoEncoder.encodeQueueSize > 8 && !abortSignal?.aborted && !encoderError) {
          await new Promise((r) => setTimeout(r, 4));
        }
        videoEncoder.encode(vf, { keyFrame: f % keyInterval === 0 });
        vf.close();

        if (onProgress) onProgress((f + 1) / timeline.totalFrames, f + 1, timeline.totalFrames);

        if (f % 4 === 0) {
          await new Promise((r) => setTimeout(r, 0));
        }
      }

      if (!abortSignal?.aborted && !encoderError) {
        await videoEncoder.flush();
        if (audioEncoder) await audioEncoder.flush();
        muxer.finalize();
      }
    } finally {
      try {
        if (videoEncoder.state !== 'closed') videoEncoder.close();
      } catch {
        // ignore
      }
      try {
        if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
      } catch {
        // ignore
      }
      engine.dispose();
    }

    if (encoderError) throw encoderError;
    if (abortSignal?.aborted) return null;

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    const filename = `${filmData.slug || 'mister-stick'}_${width}x${height}_${fps}fps.mp4`;
    return { blob, url, filename, mimeType: 'video/mp4' };
  }

  // --- FALLBACK PATH: Repaired MediaRecorder with continuous audio keepalive ---
  const supportsManualFrame = typeof exportCanvas.captureStream === 'function';
  if (!supportsManualFrame || typeof MediaRecorder === 'undefined') {
    engine.dispose();
    throw new Error('Ni WebCodecs ni MediaRecorder están soportados en este navegador.');
  }

  const stream = exportCanvas.captureStream(0);
  const videoTrack = stream.getVideoTracks()[0];

  let hasAudioTrack = false;
  if (audioEngine && audioEngine.customAudioBuffer) {
    const audioStream = audioEngine.createExportAudioStream();
    if (audioStream) {
      for (const t of audioStream.getAudioTracks()) {
        stream.addTrack(t);
        hasAudioTrack = true;
      }
      audioEngine.startCustomAudio(0);
    }
  }

  const mimeCandidates = hasAudioTrack
    ? [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ]
    : ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 12_000_000,
  });

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise((resolve) => {
    recorder.onstop = () => resolve();
  });

  recorder.start(1000);
  const frameIntervalMs = 1000 / fps;
  let nextFrameTargetMs = performance.now();

  try {
    for (let f = 0; f < timeline.totalFrames; f++) {
      if (abortSignal?.aborted) break;

      engine.renderFrame(f);

      if (videoTrack && typeof videoTrack.requestFrame === 'function') {
        videoTrack.requestFrame();
      }

      if (onProgress) onProgress((f + 1) / timeline.totalFrames, f + 1, timeline.totalFrames);

      nextFrameTargetMs += frameIntervalMs;
      const waitMs = Math.max(4, nextFrameTargetMs - performance.now());
      await new Promise((r) => setTimeout(r, waitMs));
    }
  } finally {
    if (audioEngine) {
      audioEngine.stopCustomAudio();
      audioEngine.disconnectExportStream();
    }
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await stopPromise;
    engine.dispose();
  }

  if (abortSignal?.aborted) return null;

  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
  const url = URL.createObjectURL(blob);
  const filename = `${filmData.slug || 'mister-stick'}_${width}x${height}_${fps}fps.${ext}`;

  return { blob, url, filename, mimeType };
}
