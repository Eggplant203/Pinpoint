import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Check,
  X,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Volume2,
  SlidersHorizontal,
  Plus,
  Link2,
  Radio,
  Square,
  AlertCircle,
} from 'lucide-react';
import { QUADRANTS, type TaskItem, formatMinutesCompact } from '../types/matrix';
import { playCompleteChime, playFocusBell, playSoftTick } from '../utils/sound';
import {
  AMBIENT_SOUND_OPTIONS,
  ambientEngine,
  parseCustomAudioLink,
  type AmbientSoundId,
  type ParsedCustomAudio,
} from '../utils/ambientSound';

interface FocusModeModalProps {
  task: TaskItem | null;
  defaultMinutes: number;
  soundEnabled: boolean;
  onClose: () => void;
  onToggleSubtask: (task: TaskItem, subtaskId: string) => void;
  onLogFocus: (task: TaskItem, minutes: number) => Promise<void>;
  onCompleteTask: (task: TaskItem, actualMinutes?: number) => void;
}

const ADD_PRESETS = [1, 10, 15];
const CUSTOM_URL_STORAGE_KEY = 'tamdiem_focus_custom_audio_url';
const COUNTUP_LAP_COLORS = [
  '#10B981', // 1: Emerald green
  '#F43F5E', // 2: Vivid rose red (complementary to green)
  '#3B82F6', // 3: Cobalt blue
  '#FACC15', // 4: Bright yellow (complementary to blue)
  '#A855F7', // 5: Electric violet
  '#FB923C', // 6: Vivid orange (complementary to violet)
  '#22D3EE', // 7: Bright cyan
  '#EC4899', // 8: Hot pink
];

export const FocusModeModal: React.FC<FocusModeModalProps> = ({
  task,
  defaultMinutes,
  soundEnabled,
  onClose,
  onToggleSubtask,
  onLogFocus,
  onCompleteTask,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const directAudioRef = useRef<HTMLAudioElement>(null);
  const enteredFullscreenInFocusRef = useRef(false);

  const [timerMode, setTimerMode] = useState<'countdown' | 'countup'>('countdown');
  const [selectedMinutes, setSelectedMinutes] = useState(defaultMinutes);
  const [addCustomInput, setAddCustomInput] = useState('5');
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(defaultMinutes * 60);
  const [elapsedCountupSeconds, setElapsedCountupSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Fullscreen & floating options panel
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [ambientId, setAmbientId] = useState<AmbientSoundId>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.5);
  const [autoComplete, setAutoComplete] = useState(false);

  // Custom Lofi / audio stream link
  const [customUrlInput, setCustomUrlInput] = useState<string>(() => {
    try {
      return localStorage.getItem(CUSTOM_URL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [customAudio, setCustomAudio] = useState<ParsedCustomAudio | null>(null);
  const [customAudioError, setCustomAudioError] = useState<string | null>(null);
  const [showVideoPreview, setShowVideoPreview] = useState(true);

  // Exit confirmation state to prevent accidental loss of progress
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  useEffect(() => {
    if (!task) {
      ambientEngine.stop();
      setCustomAudio(null);
      setShowExitConfirm(false);
      enteredFullscreenInFocusRef.current = false;
      return;
    }
    enteredFullscreenInFocusRef.current = false;
    setIsFullscreen(Boolean(document.fullscreenElement));
    setIsRunning(false);
    setSessionDone(false);
    setShowAddCustom(false);
    setAddCustomInput('5');
    setOptionsOpen(false);
    setShowExitConfirm(false);
    setCustomAudioError(null);

    if (task.estimatedMinutes <= 0) {
      // Unknown task duration -> start in count-up (stopwatch) mode from 00:00
      setTimerMode('countup');
      setElapsedCountupSeconds(0);
      const fallback = Math.max(1, Math.min(480, defaultMinutes || 25));
      setSelectedMinutes(fallback);
      setRemainingSeconds(fallback * 60);
    } else {
      // Sync timer directly to the task's configured duration
      const taskMin = Math.max(1, Math.min(480, Math.round(task.estimatedMinutes)));
      setTimerMode('countdown');
      setSelectedMinutes(taskMin);
      setRemainingSeconds(taskMin * 60);
      setElapsedCountupSeconds(0);
    }
  }, [task?.id, task?.estimatedMinutes, defaultMinutes]);

  // Sync direct audio element volume & play state
  useEffect(() => {
    if (directAudioRef.current) {
      directAudioRef.current.volume = ambientVolume;
    }
  }, [ambientVolume, customAudio]);

  // Fullscreen & unmount cleanup
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(fsEl));
      if (!fsEl) {
        enteredFullscreenInFocusRef.current = false;
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      ambientEngine.stop();
    };
  }, []);

  // Timer tick (supports both countdown and count-up stopwatch modes)
  useEffect(() => {
    if (!task || !isRunning) return;
    const id = window.setInterval(() => {
      if (timerMode === 'countup') {
        setElapsedCountupSeconds((prev) => prev + 1);
      } else {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            window.clearInterval(id);
            setIsRunning(false);
            setSessionDone(true);
            ambientEngine.stop();
            playFocusBell(soundEnabled);
            void onLogFocus(task, selectedMinutes);
            if (autoComplete) {
              const actualTotal = Math.min(480, Math.max(1, task.focusedMinutes + selectedMinutes));
              onCompleteTask(task, actualTotal);
            }
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [task, isRunning, timerMode, selectedMinutes, soundEnabled, autoComplete, onLogFocus, onCompleteTask]);

  const totalSeconds = Math.max(60, selectedMinutes * 60);
  const elapsedSeconds =
    timerMode === 'countup'
      ? elapsedCountupSeconds
      : Math.max(0, totalSeconds - remainingSeconds);
  const hasProgressToProtect = Boolean(task && !sessionDone && (isRunning || elapsedSeconds > 0));

  // Escape key respects exit confirmation so users never accidentally exit
  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (optionsOpen) {
        setOptionsOpen(false);
      } else if (showExitConfirm) {
        setShowExitConfirm(false);
      } else if (hasProgressToProtect) {
        e.preventDefault();
        setShowExitConfirm(true);
      } else {
        ambientEngine.stop();
        setCustomAudio(null);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, optionsOpen, showExitConfirm, hasProgressToProtect, onClose]);

  if (!task) return null;

  const progress =
    timerMode === 'countup'
      ? (elapsedCountupSeconds % 60) / 60
      : Math.max(0, Math.min(1, elapsedSeconds / totalSeconds));
  const displaySeconds = timerMode === 'countup' ? elapsedCountupSeconds : remainingSeconds;
  const hrs = Math.floor(displaySeconds / 3600);
  const mins = String(Math.floor((displaySeconds % 3600) / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');
  const clockDisplay = hrs > 0 ? `${hrs}:${mins}:${secs}` : `${mins}:${secs}`;
  const elapsedMinutes = Math.floor(elapsedSeconds / 60);
  const elapsedMinsFmt = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const elapsedSecsFmt = String(elapsedSeconds % 60).padStart(2, '0');
  const qMeta = QUADRANTS[task.quadrant];

  const handleAddMinutes = (extraMinutes: number) => {
    const clean = Math.max(1, Math.min(240, Math.round(extraMinutes)));
    if (timerMode === 'countup') return;
    playSoftTick(soundEnabled);
    setSelectedMinutes((m) => Math.min(480, m + clean));
    setRemainingSeconds((s) => Math.min(480 * 60, s + clean * 60));
    setSessionDone(false);
    setShowAddCustom(false);
  };

  const handleApplyAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(addCustomInput);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    handleAddMinutes(parsed);
  };

  const handleToggleAmbient = (id: AmbientSoundId) => {
    setAmbientId(id);
    if (id === 'off') {
      ambientEngine.stop();
    } else {
      ambientEngine.start(id, ambientVolume);
    }
  };

  const handleVolumeChange = (val: number) => {
    setAmbientVolume(val);
    ambientEngine.setVolume(val);
    if (directAudioRef.current) {
      directAudioRef.current.volume = val;
    }
  };

  const handleApplyCustomAudio = (e: React.FormEvent) => {
    e.preventDefault();
    const result = parseCustomAudioLink(customUrlInput);
    if (!result.ok) {
      setCustomAudioError(result.error);
      return;
    }
    setCustomAudioError(null);
    setCustomAudio(result.data);
    setShowVideoPreview(true);
    try {
      localStorage.setItem(CUSTOM_URL_STORAGE_KEY, customUrlInput.trim());
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleStopCustomAudio = () => {
    setCustomAudio(null);
    setCustomAudioError(null);
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
        enteredFullscreenInFocusRef.current = true;
      } else if (document.fullscreenElement && document.exitFullscreen) {
        enteredFullscreenInFocusRef.current = false;
        await document.exitFullscreen();
      }
    } catch {
      // Gracefully ignore if browser blocks fullscreen in embedded iframe
    }
  };

  const exitFocusFullscreenOnly = () => {
    if (
      enteredFullscreenInFocusRef.current &&
      document.fullscreenElement === containerRef.current &&
      document.exitFullscreen
    ) {
      enteredFullscreenInFocusRef.current = false;
      document.exitFullscreen().catch(() => {});
    }
  };

  const finishAndClose = async (saveProgress: boolean) => {
    setShowExitConfirm(false);
    setIsRunning(false);
    ambientEngine.stop();
    setCustomAudio(null);
    exitFocusFullscreenOnly();
    if (saveProgress && !sessionDone && elapsedMinutes >= 1) {
      await onLogFocus(task, elapsedMinutes);
    }
    onClose();
  };

  const handleRequestExit = () => {
    if (hasProgressToProtect) {
      setOptionsOpen(false);
      setShowExitConfirm(true);
    } else {
      void finishAndClose(false);
    }
  };

  const ringRadius = 112;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeOffset = circumference * (1 - progress);
  const activeAmbientOpt = AMBIENT_SOUND_OPTIONS.find((o) => o.id === ambientId);
  const hasAnyAudioActive = ambientId !== 'off' || customAudio !== null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 h-[100dvh] w-screen overflow-hidden flex flex-col justify-between bg-slate-900 text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Chế độ tập trung sâu"
    >
      {/* Serene generated architectural backdrop with contrast scrim */}
      {!imgFailed && (
        <img
          src="/src/assets/images/focus_zen_atmosphere_1798815695707.jpg"
          alt="Không gian tập trung yên tĩnh"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/65 to-slate-950/88 pointer-events-none" />

      {/* Direct audio stream element (persists even when options popover closes) */}
      {customAudio?.kind === 'audio' && (
        <audio
          ref={directAudioRef}
          src={customAudio.src}
          autoPlay
          loop
          onError={() => {
            setCustomAudioError('Không phát được luồng âm thanh này. Hãy kiểm tra lại đường link.');
            setCustomAudio(null);
          }}
        />
      )}

      {/* Calm top bar — left corner keeps strictly quadrant ID (e.g. Q1) */}
      <div className="relative z-20 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-3.5">
        <div className="flex items-center gap-2 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: qMeta.hexDark }}
          />
          <span className="font-mono text-sm font-bold tracking-tight text-white">
            {task.quadrant}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setOptionsOpen((v) => !v)}
            aria-expanded={optionsOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap ${
              optionsOpen || hasAnyAudioActive
                ? 'bg-white text-slate-900'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Âm thanh & Tùy chọn</span>
            <span className="sm:hidden">Âm thanh</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Thu nhỏ màn hình' : 'Mở toàn màn hình'}
            title={isFullscreen ? 'Thu nhỏ màn hình' : 'Mở toàn màn hình'}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white backdrop-blur-sm transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={handleRequestExit}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-medium text-white backdrop-blur-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Floating Audio & Options popover (never pushes the layout or causes scrolling) */}
      {optionsOpen && (
        <>
          <button
            type="button"
            aria-label="Đóng bảng tùy chọn"
            onClick={() => setOptionsOpen(false)}
            className="absolute inset-0 z-20 cursor-default"
          />
          <div className="absolute top-14 right-3 sm:right-6 z-30 w-[calc(100%-24px)] max-w-md max-h-[calc(100dvh-76px)] overflow-y-auto rounded-2xl bg-slate-950/92 backdrop-blur-xl border border-white/15 shadow-2xl p-4 space-y-4 animate-bubble-pop select-text">
            {/* Built-in ambient soundscapes */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  Âm thanh thiên nhiên & thư giãn
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  {Math.round(ambientVolume * 100)}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {AMBIENT_SOUND_OPTIONS.map((opt) => {
                  const isOff = opt.id === 'off';
                  const isSelected = ambientId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleAmbient(opt.id)}
                      title={opt.hint}
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer truncate ${
                        isOff
                          ? isSelected
                            ? 'bg-red-600 text-white font-semibold ring-1 ring-red-400'
                            : 'bg-red-500/20 text-red-200 border border-red-500/40 hover:bg-red-600/40'
                          : isSelected
                          ? 'bg-white text-slate-900 font-semibold'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {activeAmbientOpt && ambientId !== 'off' && (
                <p className="text-[11px] text-emerald-300/90">
                  Đang phát: {activeAmbientOpt.label} — {activeAmbientOpt.hint}
                </p>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <span className="text-[11px] text-slate-400 shrink-0">Âm lượng</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={ambientVolume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Âm lượng âm thanh nền"
                  className="w-full accent-emerald-400 cursor-pointer"
                />
              </div>
            </div>

            {/* Custom Lofi live / YouTube / MP3 link */}
            <div className="pt-3.5 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Link2 className="w-3.5 h-3.5 text-amber-300" />
                  Link nhạc riêng (Lofi live / YouTube / MP3)
                </span>
                {customAudio && (
                  <button
                    type="button"
                    onClick={handleStopCustomAudio}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200 font-medium cursor-pointer"
                  >
                    <Square className="w-3 h-3" />
                    Dừng
                  </button>
                )}
              </div>

              <form onSubmit={handleApplyCustomAudio} className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => {
                    setCustomUrlInput(e.target.value);
                    if (customAudioError) setCustomAudioError(null);
                  }}
                  placeholder="https://youtube.com/live/... hoặc link .mp3"
                  aria-label="Đường link nhạc Lofi hoặc luồng âm thanh"
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
                >
                  Phát
                </button>
              </form>

              {customAudioError && (
                <p className="flex items-start gap-1.5 text-[11px] text-rose-300 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{customAudioError}</span>
                </p>
              )}

              {customAudio && (
                <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Radio className="w-3 h-3 shrink-0" />
                    Đang kết nối: {customAudio.displayLabel}
                  </span>
                  {customAudio.kind === 'youtube' && (
                    <button
                      type="button"
                      onClick={() => setShowVideoPreview((v) => !v)}
                      className="text-slate-300 hover:text-white underline underline-offset-2 shrink-0 cursor-pointer"
                    >
                      {showVideoPreview ? 'Ẩn khung nhỏ' : 'Hiện khung nhỏ'}
                    </button>
                  )}
                </div>
              )}

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Bạn có thể bật song song âm thanh thiên nhiên (như Mưa nhẹ) cùng link nhạc Lofi riêng để tạo không gian tập trung theo ý thích.
              </p>
            </div>

            {/* Session preferences */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-white/10 text-xs">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoComplete}
                  onChange={(e) => setAutoComplete(e.target.checked)}
                  className="rounded accent-emerald-400"
                />
                Tự hoàn thành khi hết giờ
              </label>
            </div>
          </div>
        </>
      )}

      {/* Persistent compact YouTube Lofi player anchored bottom-left so music keeps playing seamlessly */}
      {customAudio?.kind === 'youtube' && (
        <div
          className={`fixed bottom-12 left-3 sm:left-5 z-20 rounded-xl overflow-hidden border border-white/20 bg-slate-950/90 shadow-2xl transition-all ${
            showVideoPreview ? 'w-56 sm:w-64 opacity-100' : 'w-1 h-1 opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-900/90 text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1.5 truncate font-medium">
              <Radio className="w-3 h-3 text-emerald-400 shrink-0" />
              Nhạc tùy chỉnh
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowVideoPreview(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                title="Thu gọn khung video (vẫn phát nhạc)"
              >
                Ẩn
              </button>
              <button
                type="button"
                onClick={handleStopCustomAudio}
                className="text-rose-300 hover:text-rose-200 cursor-pointer"
                title="Dừng nhạc"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="aspect-video w-full bg-black">
            <iframe
              src={customAudio.src}
              title="Trình phát nhạc tập trung tùy chỉnh"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen={false}
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* Center focus stage — strictly fits 1 viewport with zero scrolling */}
      <div className="relative z-10 flex-1 min-h-0 overflow-hidden flex flex-col items-center justify-center px-4 sm:px-6 text-center max-w-2xl mx-auto w-full gap-3.5 sm:gap-5">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-display text-xl sm:text-2xl md:text-3xl font-semibold text-white leading-snug line-clamp-2 text-balance">
            {task.title}
          </h2>
          {task.description && (
            <p className="hidden [@media(min-height:690px)]:block text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed line-clamp-2">
              {task.description}
            </p>
          )}
        </div>

        {/* Quick add-time controls (only shown in countdown mode) */}
        {timerMode === 'countdown' && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {ADD_PRESETS.map((add) => (
              <button
                key={add}
                type="button"
                onClick={() => handleAddMinutes(add)}
                className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums bg-white/10 text-slate-100 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                {add}p
              </button>
            ))}
            {!showAddCustom ? (
              <button
                type="button"
                onClick={() => setShowAddCustom(true)}
                className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 text-slate-100 hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                X phút
              </button>
            ) : (
              <form onSubmit={handleApplyAddCustom} className="inline-flex items-center gap-1.5">
                <input
                  type="number"
                  autoFocus
                  min={1}
                  max={240}
                  value={addCustomInput}
                  onChange={(e) => setAddCustomInput(e.target.value)}
                  aria-label="Nhập số phút cần cộng thêm"
                  className="w-16 px-2 py-1 rounded-lg bg-white/15 border border-white/30 text-xs font-mono text-white text-center focus:outline-none focus:border-white"
                />
                <span className="text-xs text-slate-300">phút</span>
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-white text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  Cộng
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddCustom(false)}
                  aria-label="Hủy cộng thêm phút"
                  className="p-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        )}

        {/* Responsive SVG countdown ring scaled larger with clear running vs paused color states */}
        {(() => {
          const isPaused = !sessionDone && !isRunning && elapsedSeconds > 0;
          const completedLaps = Math.floor(elapsedCountupSeconds / 60);
          const activeLapColor = COUNTUP_LAP_COLORS[completedLaps % COUNTUP_LAP_COLORS.length];
          const prevLapColor =
            completedLaps >= 1
              ? COUNTUP_LAP_COLORS[(completedLaps - 1) % COUNTUP_LAP_COLORS.length]
              : null;
          const ringStrokeColor = sessionDone
            ? '#34D399'
            : isPaused && timerMode === 'countdown'
            ? '#F59E0B'
            : timerMode === 'countup'
            ? activeLapColor
            : isRunning
            ? '#10B981'
            : qMeta.hexDark;
          const digitColorClass = sessionDone
            ? 'text-emerald-300'
            : isPaused
            ? 'text-amber-300'
            : isRunning
            ? 'text-emerald-50 drop-shadow-[0_0_18px_rgba(16,185,129,0.45)]'
            : 'text-white';
          const buttonColorClass = isRunning
            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            : isPaused
            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
            : 'bg-white hover:bg-slate-100 text-slate-900';

          return (
            <>
              <div
                className="relative flex items-center justify-center shrink-0 my-2 sm:my-4"
                style={{
                  width: 'clamp(204px, 39vh, 316px)',
                  height: 'clamp(204px, 39vh, 316px)',
                }}
              >
                <svg className="w-full h-full -rotate-90" viewBox="0 0 256 256">
                  <circle
                    cx="128"
                    cy="128"
                    r={ringRadius}
                    fill="none"
                    stroke={isPaused ? 'rgba(245,158,11,0.22)' : 'rgba(255,255,255,0.14)'}
                    strokeWidth="6.5"
                  />
                  {isPaused && (
                    <circle
                      cx="128"
                      cy="128"
                      r={ringRadius + 9}
                      fill="none"
                      stroke="rgba(245,158,11,0.55)"
                      strokeWidth="2"
                      strokeDasharray="6 6"
                    />
                  )}
                  {timerMode === 'countup' && prevLapColor && (
                    <circle
                      cx="128"
                      cy="128"
                      r={ringRadius}
                      fill="none"
                      stroke={prevLapColor}
                      strokeWidth="6.5"
                      opacity={isPaused ? 0.5 : 0.92}
                    />
                  )}
                  <circle
                    cx="128"
                    cy="128"
                    r={ringRadius}
                    fill="none"
                    stroke={ringStrokeColor}
                    strokeWidth={timerMode === 'countup' ? '8' : '7'}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    opacity={isPaused && timerMode === 'countup' ? 0.85 : 1}
                    style={{
                      transition:
                        timerMode === 'countup' && elapsedCountupSeconds % 60 === 0
                          ? 'none'
                          : 'stroke-dashoffset 0.5s linear, stroke 0.25s ease',
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    className={`font-mono font-semibold tracking-tight tabular-nums leading-none transition-colors duration-200 ${digitColorClass}`}
                    style={{
                      fontSize:
                        hrs > 0
                          ? 'clamp(2.2rem, 6.2vh, 3.6rem)'
                          : 'clamp(2.85rem, 8.2vh, 4.65rem)',
                    }}
                  >
                    {clockDisplay}
                  </span>
                  {sessionDone && (
                    <span className="text-xs sm:text-sm font-medium text-emerald-300 mt-2">
                      Hoàn thành phiên!
                    </span>
                  )}
                </div>
              </div>

              {/* Main Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playSoftTick(soundEnabled);
                    setIsRunning(false);
                    setSessionDone(false);
                    if (timerMode === 'countup') {
                      setElapsedCountupSeconds(0);
                    } else {
                      setRemainingSeconds(selectedMinutes * 60);
                    }
                  }}
                  aria-label="Đặt lại đồng hồ"
                  className="p-2.5 sm:p-3 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSoftTick(soundEnabled);
                    if (sessionDone) {
                      setSessionDone(false);
                      if (timerMode === 'countup') {
                        setElapsedCountupSeconds(0);
                      } else {
                        setRemainingSeconds(selectedMinutes * 60);
                      }
                    }
                    setIsRunning(!isRunning);
                  }}
                  className={`inline-flex items-center gap-2 px-6 sm:px-7 py-2.5 sm:py-3 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${buttonColorClass}`}
                >
                  {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isRunning
                    ? 'Tạm dừng'
                    : sessionDone
                    ? 'Bắt đầu phiên mới'
                    : isPaused
                    ? 'Tiếp tục'
                    : 'Bắt đầu'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    ambientEngine.stop();
                    setCustomAudio(null);
                    exitFocusFullscreenOnly();
                    const sessionMinutes = sessionDone ? 0 : elapsedMinutes;
                    if (sessionMinutes >= 1) {
                      await onLogFocus(task, sessionMinutes);
                    }
                    const computedActual =
                      task.focusedMinutes + (sessionDone ? 0 : elapsedSeconds >= 30 ? Math.max(1, Math.round(elapsedSeconds / 60)) : 0);
                    const actualToSave = computedActual >= 1 ? Math.min(480, computedActual) : undefined;
                    playCompleteChime(soundEnabled);
                    onCompleteTask(task, actualToSave);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 sm:py-3 rounded-xl bg-[#047857] hover:bg-[#059669] text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Hoàn tất việc
                </button>
              </div>
            </>
          );
        })()}

        {/* Subtasks checklist kept internally bounded so full page never scrolls */}
        {task.subtasks.length > 0 && (
          <div className="w-full max-w-md text-left bg-white/8 backdrop-blur-md border border-white/10 rounded-xl px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-slate-300 mb-1.5">
              Các bước con ({task.subtasks.filter((s) => s.done).length}/{task.subtasks.length})
            </p>
            <ul
              className="space-y-1.5 overflow-y-auto pr-1"
              style={{ maxHeight: 'clamp(56px, 12vh, 112px)' }}
            >
              {task.subtasks.map((st) => (
                <li key={st.id}>
                  <button
                    type="button"
                    onClick={() => onToggleSubtask(task, st.id)}
                    className="flex items-center gap-2 text-xs sm:text-sm w-full text-left cursor-pointer"
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                        st.done
                          ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                          : 'border-white/40'
                      }`}
                    >
                      {st.done && <Check className="w-2.5 h-2.5" />}
                    </span>
                    <span className={`truncate ${st.done ? 'line-through text-slate-400' : 'text-white'}`}>
                      {st.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Subtle footer info */}
      <div className="relative z-10 shrink-0 text-center pb-3 sm:pb-4 px-4 text-[11px] sm:text-xs text-slate-400 tabular-nums truncate">
        Đã tích lũy {formatMinutesCompact(task.focusedMinutes)} tập trung
        {activeAmbientOpt && ambientId !== 'off' && ` · ${activeAmbientOpt.label}`}
        {customAudio && ` · ${customAudio.displayLabel}`}
        {customAudio?.kind === 'youtube' && !showVideoPreview && (
          <button
            type="button"
            onClick={() => setShowVideoPreview(true)}
            className="ml-2 text-emerald-300 underline underline-offset-2 cursor-pointer"
          >
            Hiện khung nhạc
          </button>
        )}
      </div>

      {/* In-app Exit Confirmation Dialog (never window.confirm) */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="focus-exit-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-white/15 shadow-2xl p-6 text-center space-y-4 animate-bubble-pop">
            <div className="space-y-1.5">
              <h3 id="focus-exit-title" className="font-display text-lg font-semibold text-white">
                Bạn muốn rời phiên tập trung?
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed tabular-nums">
                {elapsedSeconds > 0 ? (
                  <>
                    Bạn đang có <span className="font-semibold text-white">{elapsedMinsFmt}:{elapsedSecsFmt}</span> tiến độ tập trung chưa kết thúc. Nếu thoát bây giờ, đồng hồ sẽ dừng lại.
                  </>
                ) : (
                  'Đồng hồ tập trung đang chạy. Bạn có chắc muốn thoát ngay không?'
                )}
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 text-sm font-semibold hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Tiếp tục tập trung
              </button>

              {elapsedMinutes >= 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => void finishAndClose(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    Lưu {elapsedMinutes} phút & Thoát
                  </button>
                  <button
                    type="button"
                    onClick={() => void finishAndClose(false)}
                    className="w-full py-2 px-4 rounded-xl text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                  >
                    Thoát không lưu tiến độ
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void finishAndClose(false)}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white text-sm font-medium transition-colors cursor-pointer"
                >
                  Vẫn thoát
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
