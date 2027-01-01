import React, { useMemo, useState } from 'react';
import { Dices, Play, X } from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  type EnergyLevel,
  type TaskItem,
  computePriorityScore,
  formatMinutesCompact,
} from '../types/matrix';
import { playCompleteChime, playSoftTick } from '../utils/sound';
import { EnergySegmentedControl } from './EnergySegmentedControl';

interface RouletteModalProps {
  isOpen: boolean;
  tasks: TaskItem[];
  soundEnabled: boolean;
  onClose: () => void;
  onStartFocus: (task: TaskItem) => void;
}

export const RouletteModal: React.FC<RouletteModalProps> = ({
  isOpen,
  tasks,
  soundEnabled,
  onClose,
  onStartFocus,
}) => {
  const [maxMinutes, setMaxMinutes] = useState<number>(60);
  const [energy, setEnergy] = useState<EnergyLevel | 'all'>('all');
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<TaskItem | null>(null);
  const [flashTitle, setFlashTitle] = useState('');

  const candidates = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status !== 'active') return false;
      if (t.quadrant === 'Q4') return false; // Skip pure distractions
      if (t.estimatedMinutes > maxMinutes) return false;
      if (energy !== 'all' && t.energyLevel !== energy) return false;
      return true;
    });
  }, [tasks, maxMinutes, energy]);

  if (!isOpen) return null;

  const handleSpin = () => {
    if (candidates.length === 0 || spinning) return;
    setSpinning(true);
    setPicked(null);

    // Weighted pool favoring higher priority scores
    const weighted: TaskItem[] = [];
    candidates.forEach((t) => {
      const score = computePriorityScore(t.importance, t.urgency, t.impact, t.effort, t.dueDate);
      const weight = Math.max(1, Math.round(score / 25));
      for (let i = 0; i < weight; i++) weighted.push(t);
    });

    const winner = weighted[Math.floor(Math.random() * weighted.length)];
    let step = 0;
    const totalSteps = 12;

    const tick = () => {
      step += 1;
      if (step < totalSteps) {
        const randomItem = candidates[Math.floor(Math.random() * candidates.length)];
        setFlashTitle(randomItem.title);
        playSoftTick(soundEnabled);
        window.setTimeout(tick, 55 + step * 18);
      } else {
        setFlashTitle(winner.title);
        setPicked(winner);
        setSpinning(false);
        playCompleteChime(soundEnabled);
      }
    };
    tick();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Chọn việc thông minh"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Chọn việc nhanh khi phân vân
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hệ thống ưu tiên quay trúng việc có điểm cao trong Q1–Q3 phù hợp thời gian và sức lực hiện tại
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="space-y-3 mb-5">
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Bạn đang có bao nhiêu phút?
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: '≤ 30p', val: 30 },
                { label: '≤ 60p', val: 60 },
                { label: '≤ 90p', val: 90 },
                { label: 'Bất kỳ', val: 480 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    setMaxMinutes(opt.val);
                    setPicked(null);
                  }}
                  className={`py-1.5 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
                    maxMinutes === opt.val
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Bây giờ bạn có thể tập trung ở mức nào?
            </span>
            <EnergySegmentedControl
              value={energy}
              includeAll
              onChange={(val) => {
                setEnergy(val);
                setPicked(null);
              }}
              showCaption
            />
          </div>
        </div>

        {/* Display slot */}
        <div
          className={`min-h-[126px] rounded-xl border p-4 flex flex-col items-center justify-center text-center transition-colors mb-5 ${
            picked
              ? `${QUADRANTS[picked.quadrant].bgClass} ${QUADRANTS[picked.quadrant].borderClass}`
              : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
          }`}
        >
          {candidates.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Không có công việc Q1–Q3 phù hợp bộ lọc này. Hãy nới rộng thời gian hoặc năng lượng.
            </p>
          ) : spinning ? (
            <p className="font-display text-base font-semibold text-slate-800 dark:text-slate-100 animate-pulse">
              {flashTitle}
            </p>
          ) : picked ? (
            <div className="space-y-1.5">
              <p className={`text-xs font-semibold ${QUADRANTS[picked.quadrant].textClass}`}>
                {picked.quadrant} · {QUADRANTS[picked.quadrant].shortTitle}
              </p>
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white leading-snug">
                {picked.title}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                {formatMinutesCompact(picked.estimatedMinutes)} · QT {picked.importance} / KC {picked.urgency} · Điểm{' '}
                {computePriorityScore(picked.importance, picked.urgency, picked.impact, picked.effort, picked.dueDate)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Có <strong>{candidates.length}</strong> công việc phù hợp. Bấm quay để chọn ngay 1 nhiệm vụ!
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={candidates.length === 0 || spinning}
            onClick={handleSpin}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-45 cursor-pointer"
          >
            <Dices className="w-4 h-4" />
            {spinning ? 'Đang chọn...' : picked ? 'Quay lại việc khác' : 'Chọn ngẫu nhiên hợp lý'}
          </button>
          {picked && !spinning && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartFocus(picked);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${QUADRANTS[picked.quadrant].buttonBgClass}`}
            >
              <Play className="w-4 h-4" />
              Làm ngay
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
