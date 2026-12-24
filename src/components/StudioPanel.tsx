import React, { useRef } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Video,
  Grid2x2,
  UserCheck,
  Film,
  Upload,
  Trash2,
} from 'lucide-react';

export interface CalibrationState {
  pose: string;
  face: string;
  brows: string;
  mouth: string;
  outfit: string;
  hat: string;
  heldProp: string;
  lighting: string;
  cameraYaw: number;
  showSweat: boolean;
  cinemaTest: 'none' | 'whipPan' | 'shadowMove' | 'xray';
}

interface StudioPanelProps {
  films: Array<{ slug: string; title: string; subtitle?: string }>;
  activeSlug: string;
  onSelectFilm: (slug: string) => void;
  calibrationMode: boolean;
  onToggleCalibration: () => void;
  calib: CalibrationState;
  onChangeCalib: (patch: Partial<CalibrationState>) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onStepFrame: (delta: number) => void;
  frameIndex: number;
  totalFrames: number;
  fps: number;
  onSeekFrame: (frame: number) => void;
  shots: Array<{ id: string; beat?: string; t0: number; t1: number; lighting: string; narration?: string }>;
  activeShotId: string;
  onJumpToShot: (shotT0: number) => void;
  showCaptions: boolean;
  onToggleCaptions: (val: boolean) => void;
  cameraDistanceScale: number;
  onChangeCameraDistanceScale: (val: number) => void;
  voiceEnabled: boolean;
  onToggleVoice: (val: boolean) => void;
  sfxEnabled: boolean;
  onToggleSfx: (val: boolean) => void;
  customAudioName: string | null;
  customAudioInfo?: {
    name: string;
    duration: number;
    speechBlockCount: number;
    pauseCount: number;
    firstSpeechSec: number;
    lastSpeechEndSec: number;
  } | null;
  onUploadAudio: (file: File) => void;
  onClearAudio: () => void;
  onExportVideo: () => void;
  onCancelExport: () => void;
  exportProgress: number | null;
  exportedUrl: { url: string; filename: string } | null;
  onExportContactSheet: () => void;
  qaProgress: number | null;
}

const POSES = [
  'hand-on-hip',
  'stand',
  'point',
  'arms-crossed',
  'shrug',
  'wave',
  'facepalm',
  'shout-with-fist-up',
  'aim-musket',
  'march',
  'panic-run',
  'salute',
  'drink',
];

const FACES = ['dot', 'smug', 'wide', 'happy', 'squint', 'side', 'sleep'];
const BROWS = ['one-up', 'flat', 'raised', 'angry', 'worried'];
const MOUTHS = ['smirk', 'line', 'o', 'open-shout', 'grin-teeth', 'grimace'];
const OUTFITS = [
  { id: 'suit-modern', label: 'Traje Mister Stick', hat: 'fedora-crown', color: '#252936' },
  { id: 'austrian-1788', label: 'Soldado 1788', hat: 'shako-1788', color: '#e9e3d5' },
  { id: 'hussar-1788', label: 'Húsar 1788', hat: 'hussar-busby', color: '#2655b8' },
  { id: 'hoodie-white', label: 'Hoodie Blanco', hat: 'fedora-crown', color: '#e2e5ec' },
];
const HATS = [
  'fedora-crown',
  'shako-1788',
  'hussar-busby',
  'bicorne',
  'turban',
  'helmet-modern',
  'roman-crest',
  'crown-gold',
  'cap-visor',
  'santa-hat',
  'none',
];
const HELD_PROPS = [
  'none',
  'musket',
  'lantern',
  'mug',
  'sword',
  'shield',
  'briefcase',
  'clipboard',
  'shovel',
  'binoculars',
];
const LIGHTINGS = [
  'day-interior-window',
  'fire-disaster',
  'night-cell-moon',
  'control-room-blue',
  'exterior-sunny',
  'vault-gold',
];

export const StudioPanel: React.FC<StudioPanelProps> = ({
  films,
  activeSlug,
  onSelectFilm,
  calibrationMode,
  onToggleCalibration,
  calib,
  onChangeCalib,
  isPlaying,
  onTogglePlay,
  onReset,
  onStepFrame,
  frameIndex,
  totalFrames,
  fps,
  onSeekFrame,
  shots,
  activeShotId,
  onJumpToShot,
  showCaptions,
  onToggleCaptions,
  cameraDistanceScale,
  onChangeCameraDistanceScale,
  voiceEnabled,
  onToggleVoice,
  sfxEnabled,
  onToggleSfx,
  customAudioName,
  customAudioInfo,
  onUploadAudio,
  onClearAudio,
  onExportVideo,
  onCancelExport,
  exportProgress,
  exportedUrl,
  onExportContactSheet,
  qaProgress,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentSec = frameIndex / fps;
  const totalSec = totalFrames / fps;

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = (sec % 60).toFixed(1).padStart(4, '0');
    return `${String(mins).padStart(2, '0')}:${rem}`;
  };

  return (
    <aside className="flex h-full flex-col justify-between gap-5 overflow-y-auto rounded-xl border border-[#232836] bg-[#141720] p-6">
      <div className="space-y-6">
        {/* Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#232836] pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#f4f5f7]">Mister Stick Studio</h1>
            <p className="mt-0.5 text-xs text-[#9aa3b5] tabular-nums">
              1080×1920 · 60 FPS · Motor determinista 3D/2D
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleCalibration}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              calibrationMode
                ? 'border-[#ffd84a] bg-[#ffd84a] text-[#11131a]'
                : 'border-[#2c3345] bg-[#1a1e2a] text-[#e5e8ef] hover:border-[#414b66]'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            {calibrationMode ? 'Volver a Película' : 'Modo Calibración de Personaje'}
          </button>
        </div>

        {/* Camera Distance Slider (applies to preview & MP4 export) */}
        <div className="rounded-lg border border-[#232836] bg-[#10131b] px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <label htmlFor="camera-distance-slider" className="font-medium text-[#d4dae6]">
              Distancia Cámara (0.7x a 1.6x)
            </label>
            <span className="font-mono font-semibold text-[#ffd84a] tabular-nums">
              {cameraDistanceScale.toFixed(2)}x
            </span>
          </div>
          <input
            id="camera-distance-slider"
            type="range"
            min={0.7}
            max={1.6}
            step={0.05}
            value={cameraDistanceScale}
            onChange={(e) => onChangeCameraDistanceScale(Number(e.target.value))}
            className="studio-range w-full"
          />
        </div>

        {/* Film Selector or Calibration Controls */}
        {!calibrationMode ? (
          <>
            <div className="space-y-2">
              <label htmlFor="film-selector" className="flex items-center gap-2 text-xs font-medium text-[#b3bac9]">
                <Film className="h-3.5 w-3.5 text-[#ffd84a]" />
                Película activa (film.json)
              </label>
              <select
                id="film-selector"
                value={activeSlug}
                onChange={(e) => onSelectFilm(e.target.value)}
                className="w-full rounded-lg border border-[#2c3345] bg-[#0e1015] px-3.5 py-2.5 text-sm font-medium text-[#f4f5f7] outline-none focus:border-[#ffd84a]"
              >
                {films.map((f) => (
                  <option key={f.slug} value={f.slug}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Playback & Timeline */}
            <div className="space-y-3 rounded-lg border border-[#232836] bg-[#10131b] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#ffd84a] px-4 py-2 text-xs font-bold text-[#11131a] transition-colors hover:bg-[#ffe275] whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {isPlaying ? 'Pausar' : 'Reproducir'}
                  </button>
                  <button
                    type="button"
                    onClick={onReset}
                    aria-label="Reiniciar película"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2c3345] bg-[#171b26] px-3 py-2 text-xs font-medium text-[#d4dae6] hover:bg-[#1f2433] whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reiniciar
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepFrame(-1)}
                    aria-label="Frame anterior"
                    className="rounded-lg border border-[#2c3345] bg-[#171b26] p-2 text-[#d4dae6] hover:bg-[#1f2433]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStepFrame(1)}
                    aria-label="Frame siguiente"
                    className="rounded-lg border border-[#2c3345] bg-[#171b26] p-2 text-[#d4dae6] hover:bg-[#1f2433]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="font-mono text-xs text-[#b3bac9] tabular-nums">
                  {formatTime(currentSec)} / {formatTime(totalSec)} · f{frameIndex}
                </div>
              </div>

              <div>
                <label htmlFor="timeline-scrubber" className="sr-only">
                  Línea de tiempo
                </label>
                <input
                  id="timeline-scrubber"
                  type="range"
                  min={0}
                  max={Math.max(0, totalFrames - 1)}
                  value={frameIndex}
                  onChange={(e) => onSeekFrame(Number(e.target.value))}
                  className="studio-range w-full"
                />
              </div>

              {/* Shot Jumper */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs text-[#9aa3b5]">
                  <span>Salto por toma ({shots.length} planos)</span>
                  <span className="font-mono text-[#ffd84a]">{activeShotId}</span>
                </div>
                <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
                  {shots.map((s) => {
                    const isActive = s.id === activeShotId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onJumpToShot(s.t0)}
                        className={`flex flex-col items-start rounded-md border px-3 py-2 text-left transition-colors ${
                          isActive
                            ? 'border-[#ffd84a] bg-[#222634] text-[#ffffff]'
                            : 'border-[#232836] bg-[#141822] text-[#b3bac9] hover:border-[#394158]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="truncate">{s.id} · {s.beat || 'Plano'}</span>
                          <span className="font-mono text-[#9aa3b5] tabular-nums shrink-0">{(s.t1 - s.t0).toFixed(1)}s</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-[#ffd84a]/85 tabular-nums">
                          {formatTime(s.t0)} → {formatTime(s.t1)}
                        </div>
                        {s.narration && (
                          <span className="mt-0.5 line-clamp-1 text-[11px] text-[#838ca1]">
                            {s.narration}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Subtitles, Voice & Audio Sync */}
            <div className="space-y-3 rounded-lg border border-[#232836] bg-[#10131b] p-4">
              <h2 className="text-xs font-semibold text-[#e5e8ef]">Subtítulos y Audio en Español</h2>
              <div className="flex flex-wrap gap-5">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#d4dae6]">
                  <input
                    type="checkbox"
                    checked={showCaptions}
                    onChange={(e) => onToggleCaptions(e.target.checked)}
                    className="h-4 w-4 accent-[#ffd84a]"
                  />
                  Subtítulos (2-3 palabras)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#d4dae6]">
                  <input
                    type="checkbox"
                    checked={voiceEnabled}
                    onChange={(e) => onToggleVoice(e.target.checked)}
                    className="h-4 w-4 accent-[#ffd84a]"
                  />
                  Voz en español (Web Speech)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#d4dae6]">
                  <input
                    type="checkbox"
                    checked={sfxEnabled}
                    onChange={(e) => onToggleSfx(e.target.checked)}
                    className="h-4 w-4 accent-[#ffd84a]"
                  />
                  SFX procedurales
                </label>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onUploadAudio(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#2c3345] bg-[#171b26] px-3 py-1.5 text-xs font-medium text-[#d4dae6] hover:bg-[#1f2433] whitespace-nowrap shrink-0"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Subir voz.mp3 (o WAV / M4A)
                  </button>
                  {customAudioInfo ? (
                    <div
                      className={`inline-flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1 text-[11px] tabular-nums ${
                        customAudioInfo.pauseCount > 0
                          ? 'border-[#3a4b32] bg-[#152216] text-[#b8e994]'
                          : 'border-[#5a4b1f] bg-[#241f10] text-[#ffd84a]'
                      }`}
                    >
                      <span className="max-w-[140px] truncate font-medium">{customAudioInfo.name}</span>
                      <span className="opacity-70">·</span>
                      <span className="font-mono whitespace-nowrap">
                        {formatTime(customAudioInfo.duration)} · {customAudioInfo.speechBlockCount} bloques · {customAudioInfo.pauseCount} pausas
                      </span>
                      <button
                        type="button"
                        onClick={onClearAudio}
                        aria-label="Quitar audio personalizado"
                        className="rounded p-0.5 text-[#cbd2e0] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    customAudioName && (
                      <div className="flex items-center gap-2 text-xs text-[#ffd84a]">
                        <span className="max-w-[180px] truncate">{customAudioName}</span>
                        <button
                          type="button"
                          onClick={onClearAudio}
                          aria-label="Quitar audio personalizado"
                          className="rounded p-1 text-[#9aa3b5] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )
                  )}
                </div>
                <p className="text-[11px] text-[#9aa3b5]">
                  Detecta la duración real y ajusta los cortes a las pausas.
                </p>
              </div>
            </div>
          </>
        ) : (
          /* Character Calibration Controls */
          <div className="space-y-4 rounded-lg border border-[#232836] bg-[#10131b] p-4">
            <div>
              <h2 className="text-sm font-semibold text-[#f4f5f7]">Calibración de Mister Stick (4.5 H)</h2>
              <p className="mt-0.5 text-xs text-[#9aa3b5]">
                Verifica proporciones 4.4–4.7 H, negro profundo #11131a, ojos 26%, sombreado de ventana y oclusión 3D.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="calib-outfit" className="mb-1 block text-xs text-[#b3bac9]">Atuendo / Época</label>
                <select
                  id="calib-outfit"
                  value={calib.outfit}
                  onChange={(e) => {
                    const found = OUTFITS.find((o) => o.id === e.target.value);
                    if (found) onChangeCalib({ outfit: found.id, hat: found.hat });
                  }}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {OUTFITS.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-pose" className="mb-1 block text-xs text-[#b3bac9]">Pose</label>
                <select
                  id="calib-pose"
                  value={calib.pose}
                  onChange={(e) => onChangeCalib({ pose: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {POSES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-face" className="mb-1 block text-xs text-[#b3bac9]">Ojos</label>
                <select
                  id="calib-face"
                  value={calib.face}
                  onChange={(e) => onChangeCalib({ face: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {FACES.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-brows" className="mb-1 block text-xs text-[#b3bac9]">Cejas</label>
                <select
                  id="calib-brows"
                  value={calib.brows}
                  onChange={(e) => onChangeCalib({ brows: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {BROWS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-mouth" className="mb-1 block text-xs text-[#b3bac9]">Boca</label>
                <select
                  id="calib-mouth"
                  value={calib.mouth}
                  onChange={(e) => onChangeCalib({ mouth: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {MOUTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-light" className="mb-1 block text-xs text-[#b3bac9]">Iluminación</label>
                <select
                  id="calib-light"
                  value={calib.lighting}
                  onChange={(e) => onChangeCalib({ lighting: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {LIGHTINGS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="calib-hat" className="mb-1 block text-xs text-[#b3bac9]">Sombrero / Casco</label>
                <select
                  id="calib-hat"
                  value={calib.hat}
                  onChange={(e) => onChangeCalib({ hat: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {HATS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="calib-prop" className="mb-1 block text-xs text-[#b3bac9]">Accesorio en mano</label>
                <select
                  id="calib-prop"
                  value={calib.heldProp}
                  onChange={(e) => onChangeCalib({ heldProp: e.target.value })}
                  className="w-full rounded-lg border border-[#2c3345] bg-[#141720] px-3 py-2 text-xs text-[#f4f5f7]"
                >
                  {HELD_PROPS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mini cinema verification test selector */}
            <div className="space-y-2 border-t border-[#232836] pt-3">
              <div className="text-xs font-medium text-[#b3bac9]">Test rápido de motor cinemático</div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    { id: 'none', label: 'Normal' },
                    { id: 'whipPan', label: 'whipPan Blur' },
                    { id: 'shadowMove', label: 'Sombras Móv.' },
                    { id: 'xray', label: 'Rayos X + Exp.' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeCalib({ cinemaTest: t.id })}
                    className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                      calib.cinemaTest === t.id
                        ? 'border-[#ffd84a] bg-[#ffd84a] text-[#11131a]'
                        : 'border-[#2c3345] bg-[#141822] text-[#cbd2e0] hover:border-[#414b66]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {calib.cinemaTest !== 'none' && (
                <p className="text-[11px] text-[#ffd84a]">
                  Pulsa «Reproducir» para animar el test en vivo a 60 FPS.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#ffd84a] px-3.5 py-1.5 text-xs font-bold text-[#11131a] hover:bg-[#ffe275]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pausar Vista' : 'Reproducir Test'}
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#d4dae6]">
                <input
                  type="checkbox"
                  checked={calib.showSweat}
                  onChange={(e) => onChangeCalib({ showSweat: e.target.checked })}
                  className="h-4 w-4 accent-[#ffd84a]"
                />
                Gota de sudor
              </label>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-[#b3bac9]">
                <label htmlFor="calib-yaw">Ángulo de cámara (Turnaround)</label>
                <span className="font-mono tabular-nums">{Math.round((calib.cameraYaw * 180) / Math.PI)}°</span>
              </div>
              <input
                id="calib-yaw"
                type="range"
                min={-1.2}
                max={1.2}
                step={0.05}
                value={calib.cameraYaw}
                onChange={(e) => onChangeCalib({ cameraYaw: Number(e.target.value) })}
                className="studio-range w-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Export Footer */}
      <div className="space-y-3 border-t border-[#232836] pt-4">
        {exportProgress !== null && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#ffd84a] tabular-nums">
              <span>Renderizando vídeo 1080×1920 (60 FPS)…</span>
              <span>{Math.round(exportProgress * 100)}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#232836]">
              <div
                className="h-full bg-[#ffd84a] transition-all duration-150"
                style={{ width: `${Math.round(exportProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {qaProgress !== null && (
          <div className="text-xs text-[#9aa3b5] tabular-nums">
            Generando Hoja de Contacto QA… {Math.round(qaProgress * 100)}%
          </div>
        )}

        {exportedUrl && (
          <div className="flex items-center justify-between rounded-lg border border-[#3a4b32] bg-[#152216] px-3.5 py-2 text-xs text-[#b8e994]">
            <span className="truncate">Exportado: {exportedUrl.filename}</span>
            <a
              href={exportedUrl.url}
              download={exportedUrl.filename}
              className="font-semibold text-[#ffd84a] underline whitespace-nowrap shrink-0 ml-3"
            >
              Descargar de nuevo
            </a>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {exportProgress === null ? (
            <button
              type="button"
              onClick={onExportVideo}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#ffd84a] px-4 py-2.5 text-xs font-bold text-[#11131a] transition-colors hover:bg-[#ffe275] whitespace-nowrap shrink-0"
            >
              <Video className="h-4 w-4" />
              Exportar Vídeo 1080×1920
            </button>
          ) : (
            <button
              type="button"
              onClick={onCancelExport}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#d9342b] bg-[#361616] px-4 py-2.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
            >
              Cancelar Exportación
            </button>
          )}

          <button
            type="button"
            onClick={onExportContactSheet}
            disabled={qaProgress !== null}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2c3345] bg-[#1a1e2a] px-4 py-2.5 text-xs font-semibold text-[#e5e8ef] transition-colors hover:border-[#414b66] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Grid2x2 className="h-4 w-4" />
            Exportar Hoja de Contacto QA
          </button>
        </div>
      </div>
    </aside>
  );
};
