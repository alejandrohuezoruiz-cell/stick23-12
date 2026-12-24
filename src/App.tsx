import React, { useEffect, useRef, useState, useCallback } from 'react';
import { FilmEngine } from './engine/FilmEngine.js';
import { afterDraw } from './engine/renderer.js';
import { parseFilmTimeline, alignFilmToAudioBuffer } from './engine/timeline.js';
import { StudioAudioEngine } from './engine/audio.js';
import { exportDeterministicVideo, generateQAContactSheet } from './engine/exporter.js';
import { StudioPanel, type CalibrationState } from './components/StudioPanel';
import { ContactSheetModal } from './components/ContactSheetModal';
import filmSacudida from './films/caida-al-dormir-sacudida.json';
import filmErizo from './films/erizo-acero-1938.json';
import filmTanques from './films/ejercito-tanques-inflables.json';
import film1788 from './films/ejercito-1788.json';
import filmDemo from './films/demo-tecnica.json';

const BASE_FILMS = [filmSacudida, filmErizo, filmTanques, film1788, filmDemo];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FilmEngine | null>(null);
  const audioRef = useRef<StudioAudioEngine | null>(null);
  const loopHandleRef = useRef<number>(0);

  const [films, setFilms] = useState(() => BASE_FILMS);
  const [activeSlug, setActiveSlug] = useState<string>(filmSacudida.slug);
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);

  const [showCaptions, setShowCaptions] = useState(true);
  const [cameraDistanceScale, setCameraDistanceScale] = useState(1.0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [customAudioInfo, setCustomAudioInfo] = useState<{
    name: string;
    duration: number;
    speechBlockCount: number;
    pauseCount: number;
    firstSpeechSec: number;
    lastSpeechEndSec: number;
  } | null>(null);

  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [exportedUrl, setExportedUrl] = useState<{ url: string; filename: string } | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);

  const [qaProgress, setQaProgress] = useState<number | null>(null);
  const [qaModalOpen, setQaModalOpen] = useState(false);
  const [qaSheetData, setQaSheetData] = useState<{
    dataUrl: string;
    frameCount: number;
    totalFrames: number;
    duration: number;
  } | null>(null);

  const [calib, setCalib] = useState<CalibrationState>({
    pose: 'hand-on-hip',
    face: 'smug',
    brows: 'one-up',
    mouth: 'smirk',
    outfit: 'suit-modern',
    hat: 'fedora-crown',
    heldProp: 'none',
    lighting: 'day-interior-window',
    cameraYaw: 0,
    showSweat: false,
    cinemaTest: 'none',
  });

  const activeFilm = films.find((f) => f.slug === activeSlug) || films[0];
  const timeline = parseFilmTimeline(activeFilm);

  // Refs so render loop reads fresh state without tearing down WebGL
  const stateRef = useRef({
    calibrationMode,
    isPlaying,
    frameIndex,
    showCaptions,
    cameraDistanceScale,
    calib,
    timeline,
  });
  stateRef.current = { calibrationMode, isPlaying, frameIndex, showCaptions, cameraDistanceScale, calib, timeline };

  // Mount Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-testid', 'stage-canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    mount.appendChild(canvas);

    const engine = new FilmEngine(canvas, { width: 540, height: 960, preserveDrawingBuffer: true });
    const audio = new StudioAudioEngine();
    engineRef.current = engine;
    audioRef.current = audio;

    engine.loadFilm(activeFilm);
    engine.renderFrame(0);

    return () => {
      cancelAnimationFrame(loopHandleRef.current);
      clearTimeout(loopHandleRef.current);
      audio.stopSpeech();
      audio.stopCustomAudio();
      engine.dispose();
      if (canvas.parentNode === mount) mount.removeChild(canvas);
    };
  }, []);

  // Reload film when activeSlug or film timing changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.loadFilm(activeFilm);
    if (!stateRef.current.calibrationMode) {
      engine.renderFrame(stateRef.current.frameIndex);
    }
  }, [activeFilm]);

  // Render on-demand when paused or when calibration / scrubber / captions / zoom change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.showCaptions = showCaptions;
    engine.cameraDistanceScale = cameraDistanceScale;

    if (calibrationMode) {
      const outfitMap: Record<string, string> = {
        'suit-modern': '#252936',
        'austrian-1788': '#e9e3d5',
        'hussar-1788': '#2655b8',
        'hoodie-white': '#e2e5ec',
      };
      engine.renderCalibrationFrame({
        frameIndex,
        pose: calib.pose,
        face: calib.face,
        brows: calib.brows,
        mouth: calib.mouth,
        extras: calib.showSweat ? ['sweat-drop'] : [],
        outfit: calib.outfit,
        hat: calib.hat,
        heldProp: calib.heldProp === 'none' ? null : calib.heldProp,
        outfitColor: outfitMap[calib.outfit] || '#252936',
        lighting: calib.lighting,
        cameraYaw: calib.cameraYaw,
        cinemaTest: calib.cinemaTest,
      });
    } else {
      engine.renderFrame(frameIndex);
    }
  }, [calibrationMode, frameIndex, showCaptions, cameraDistanceScale, calib]);

  // Deterministic playback loop (paced by afterDraw on software WebGL, rAF on GPU)
  useEffect(() => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !isPlaying) return;

    let cancelled = false;
    let lastTickMs = performance.now();
    let currentF = stateRef.current.frameIndex;

    if (audio && !stateRef.current.calibrationMode) {
      audio.ensureContext();
      audio.speechEnabled = voiceEnabled;
      audio.sfxEnabled = sfxEnabled;
      audio.resetTriggers();
      if (audio.customAudioBuffer) {
        audio.startCustomAudio(currentF / stateRef.current.timeline.fps);
      }
    }

    const step = () => {
      if (cancelled) return;
      const now = performance.now();
      const dt = (now - lastTickMs) / 1000;
      const fps = stateRef.current.timeline.fps;
      const frameAdvance = Math.max(1, Math.round(dt * fps));
      lastTickMs = now;

      if (stateRef.current.calibrationMode) {
        currentF = (currentF + frameAdvance) % 600;
        engine.cameraDistanceScale = stateRef.current.cameraDistanceScale;
        const outfitMap: Record<string, string> = {
          'suit-modern': '#252936',
          'austrian-1788': '#e9e3d5',
          'hussar-1788': '#2655b8',
          'hoodie-white': '#e2e5ec',
        };
        engine.renderCalibrationFrame({
          frameIndex: currentF,
          pose: stateRef.current.calib.pose,
          face: stateRef.current.calib.face,
          brows: stateRef.current.calib.brows,
          mouth: stateRef.current.calib.mouth,
          extras: stateRef.current.calib.showSweat ? ['sweat-drop'] : [],
          outfit: stateRef.current.calib.outfit,
          hat: stateRef.current.calib.hat,
          heldProp: stateRef.current.calib.heldProp === 'none' ? null : stateRef.current.calib.heldProp,
          outfitColor: outfitMap[stateRef.current.calib.outfit] || '#252936',
          lighting: stateRef.current.calib.lighting,
          cameraYaw: stateRef.current.calib.cameraYaw,
          cinemaTest: stateRef.current.calib.cinemaTest,
        });
      } else {
        const total = stateRef.current.timeline.totalFrames;
        currentF += frameAdvance;
        if (currentF >= total) {
          currentF = 0;
          setFrameIndex(0);
          setIsPlaying(false);
          audio?.stopSpeech();
          audio?.stopCustomAudio();
          return;
        }
        const st = engine.renderFrame(currentF);
        if (audio && st?.shot) {
          audio.speechEnabled = voiceEnabled;
          audio.sfxEnabled = sfxEnabled;
          audio.maybeSpeakShot(st.shot);
          audio.triggerShotSfx(st.shot, st.localTime);
        }
      }

      setFrameIndex(currentF);

      if (engine.isSoftwareGl) {
        loopHandleRef.current = afterDraw(engine.renderer, step, 45);
      } else {
        loopHandleRef.current = requestAnimationFrame(step);
      }
    };

    if (engine.isSoftwareGl) {
      loopHandleRef.current = afterDraw(engine.renderer, step, 33);
    } else {
      loopHandleRef.current = requestAnimationFrame(step);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(loopHandleRef.current);
      clearTimeout(loopHandleRef.current);
      audio?.stopSpeech();
      audio?.stopCustomAudio();
    };
  }, [isPlaying, voiceEnabled, sfxEnabled]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setFrameIndex(0);
    audioRef.current?.stopSpeech();
    audioRef.current?.stopCustomAudio();
    audioRef.current?.resetTriggers();
  }, []);

  const handleSeekFrame = useCallback((f: number) => {
    setIsPlaying(false);
    audioRef.current?.stopSpeech();
    audioRef.current?.stopCustomAudio();
    setFrameIndex(Math.max(0, Math.min(timeline.totalFrames - 1, f)));
  }, [timeline.totalFrames]);

  const handleJumpToShot = useCallback((t0: number) => {
    const f = Math.round(t0 * timeline.fps);
    handleSeekFrame(f);
  }, [timeline.fps, handleSeekFrame]);

  const handleStepFrame = useCallback((delta: number) => {
    setIsPlaying(false);
    setFrameIndex((prev) => Math.max(0, Math.min(timeline.totalFrames - 1, prev + delta)));
  }, [timeline.totalFrames]);

  const handleSelectFilm = useCallback((slug: string) => {
    setIsPlaying(false);
    setFrameIndex(0);
    setActiveSlug(slug);
    setCalibrationMode(false);
    audioRef.current?.stopSpeech();
    if (slug !== activeSlug) {
      audioRef.current?.clearCustomAudio();
      setCustomAudioName(null);
      setCustomAudioInfo(null);
      setFilms(BASE_FILMS);
    } else {
      audioRef.current?.stopCustomAudio();
    }
  }, [activeSlug]);

  const handleUploadAudio = useCallback(async (file: File) => {
    if (!audioRef.current) return;
    try {
      setIsPlaying(false);
      audioRef.current.stopSpeech();
      audioRef.current.stopCustomAudio();
      audioRef.current.resetTriggers();

      const analysis = await audioRef.current.loadCustomAudioFile(file);
      audioRef.current.sfxEnabled = false;
      audioRef.current.speechEnabled = false;
      setSfxEnabled(false);
      setVoiceEnabled(false);

      const durationSec = analysis.duration;
      const speechBlockCount = Array.isArray(analysis.speechIntervals) ? analysis.speechIntervals.length : 0;
      const pauseCount = Math.max(0, speechBlockCount - 1);

      setCustomAudioName(`${file.name} (${durationSec.toFixed(1)}s)`);
      setCustomAudioInfo({
        name: file.name,
        duration: durationSec,
        speechBlockCount,
        pauseCount,
        firstSpeechSec: analysis.firstSpeechSec,
        lastSpeechEndSec: analysis.lastSpeechEndSec,
      });

      const baseFilm = BASE_FILMS.find((b) => b.slug === activeSlug);
      setFilms((prev) =>
        prev.map((f) => (f.slug === activeSlug ? alignFilmToAudioBuffer(baseFilm || f, analysis) : f))
      );
      setFrameIndex(0);
    } catch (err) {
      console.error('Error cargando audio:', err);
    }
  }, [activeSlug]);

  const handleClearAudio = useCallback(() => {
    audioRef.current?.clearCustomAudio();
    setCustomAudioName(null);
    setCustomAudioInfo(null);
    setFilms(BASE_FILMS);
    setFrameIndex(0);
  }, []);

  const handleExportVideo = useCallback(async () => {
    setIsPlaying(false);
    setExportedUrl(null);
    setExportProgress(0);
    const controller = new AbortController();
    exportAbortRef.current = controller;

    try {
      const result = await exportDeterministicVideo(activeFilm, {
        showCaptions,
        cameraDistanceScale,
        audioEngine: audioRef.current,
        onProgress: (p: number) => setExportProgress(p),
        abortSignal: controller.signal,
      });
      if (result) {
        setExportedUrl({ url: result.url, filename: result.filename });
        const a = document.createElement('a');
        a.href = result.url;
        a.download = result.filename;
        a.click();
      }
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setExportProgress(null);
      exportAbortRef.current = null;
    }
  }, [activeFilm, showCaptions, cameraDistanceScale]);

  const handleCancelExport = useCallback(() => {
    exportAbortRef.current?.abort();
  }, []);

  const handleExportContactSheet = useCallback(async () => {
    setIsPlaying(false);
    setQaProgress(0);
    try {
      const data = await generateQAContactSheet(activeFilm, {
        showCaptions,
        cameraDistanceScale,
        onProgress: (p: number) => setQaProgress(p),
      });
      setQaSheetData(data);
      setQaModalOpen(true);
    } catch (err) {
      console.error('QA sheet error:', err);
    } finally {
      setQaProgress(null);
    }
  }, [activeFilm, showCaptions, cameraDistanceScale]);

  // Determine active shot ID for UI highlight
  const currentTime = frameIndex / timeline.fps;
  const activeShot =
    timeline.shots.find((s: { t0: number; t1: number }, idx: number) => currentTime >= s.t0 && (currentTime < s.t1 || idx === timeline.shots.length - 1)) ||
    timeline.shots[0];

  return (
    <div
      className="min-h-screen w-full bg-[#0e1015] p-4 text-[#f4f5f7] lg:h-screen lg:overflow-hidden lg:p-6"
      data-mode={calibrationMode ? 'calibration' : 'film'}
      data-playing={isPlaying ? 'true' : 'false'}
      data-frame={frameIndex}
    >
      <main className="mx-auto grid h-full max-w-[1400px] grid-cols-1 gap-6 lg:grid-cols-[auto_1fr]">
        {/* Left: 9:16 Stage Viewport */}
        <section className="flex items-center justify-center">
          <div
            className="relative aspect-[9/16] h-[72vh] max-h-[860px] w-auto overflow-hidden rounded-xl border border-[#282e3e] bg-[#07080c] shadow-2xl lg:h-[calc(100vh-48px)]"
          >
            <div ref={canvasMountRef} className="h-full w-full" />
          </div>
        </section>

        {/* Right: Clean Studio Panel */}
        <StudioPanel
          films={films}
          activeSlug={activeSlug}
          onSelectFilm={handleSelectFilm}
          calibrationMode={calibrationMode}
          onToggleCalibration={() => {
            setIsPlaying(false);
            setCalibrationMode((m) => !m);
          }}
          calib={calib}
          onChangeCalib={(patch) => setCalib((prev) => ({ ...prev, ...patch }))}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onReset={handleReset}
          onStepFrame={handleStepFrame}
          frameIndex={frameIndex}
          totalFrames={timeline.totalFrames}
          fps={timeline.fps}
          onSeekFrame={handleSeekFrame}
          shots={timeline.shots}
          activeShotId={activeShot?.id || ''}
          onJumpToShot={handleJumpToShot}
          showCaptions={showCaptions}
          onToggleCaptions={setShowCaptions}
          cameraDistanceScale={cameraDistanceScale}
          onChangeCameraDistanceScale={setCameraDistanceScale}
          voiceEnabled={voiceEnabled}
          onToggleVoice={setVoiceEnabled}
          sfxEnabled={sfxEnabled}
          onToggleSfx={setSfxEnabled}
          customAudioName={customAudioName}
          customAudioInfo={customAudioInfo}
          onUploadAudio={handleUploadAudio}
          onClearAudio={handleClearAudio}
          onExportVideo={handleExportVideo}
          onCancelExport={handleCancelExport}
          exportProgress={exportProgress}
          exportedUrl={exportedUrl}
          onExportContactSheet={handleExportContactSheet}
          qaProgress={qaProgress}
        />
      </main>

      <ContactSheetModal
        isOpen={qaModalOpen}
        onClose={() => setQaModalOpen(false)}
        sheetData={qaSheetData}
        filmTitle={activeFilm.title || activeFilm.slug}
      />
    </div>
  );
}
