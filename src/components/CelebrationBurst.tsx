import React, { useEffect } from 'react';
import { Award, Sparkles, X } from 'lucide-react';

interface CelebrationBannerProps {
  title: string;
  subtitle: string;
  unlockedBadgeTitle?: string | null;
  onViewAchievements: () => void;
  onClose: () => void;
}

/**
 * Lightweight, joyful celebration banner with subtle CSS confetti dots
 * shown when a user completes a task or unlocks a new achievement milestone.
 */
export const CelebrationBanner: React.FC<CelebrationBannerProps> = ({
  title,
  subtitle,
  unlockedBadgeTitle,
  onViewAchievements,
  onClose,
}) => {
  useEffect(() => {
    const id = window.setTimeout(onClose, unlockedBadgeTitle ? 6500 : 4200);
    return () => window.clearTimeout(id);
  }, [title, unlockedBadgeTitle, onClose]);

  const dots = [
    { left: '8%', color: '#047857', delay: '0ms' },
    { left: '22%', color: '#D97706', delay: '80ms' },
    { left: '38%', color: '#C81E1E', delay: '40ms' },
    { left: '56%', color: '#2563EB', delay: '120ms' },
    { left: '74%', color: '#047857', delay: '60ms' },
    { left: '90%', color: '#D97706', delay: '100ms' },
  ];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-24px)] max-w-md pointer-events-auto animate-bubble-pop"
    >
      <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#1E293B] border border-[#A7F3D0] dark:border-[#065F46] shadow-2xl p-4">
        {/* Subtle animated celebration confetti dots */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
          {dots.map((d, i) => (
            <span
              key={i}
              style={{
                left: d.left,
                backgroundColor: d.color,
                animationDelay: d.delay,
              }}
              className="absolute -top-2 w-2 h-2 rounded-full opacity-75 animate-confetti-drop"
            />
          ))}
        </div>

        <div className="relative flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/70 text-[#047857] dark:text-emerald-300 flex items-center justify-center shrink-0">
            {unlockedBadgeTitle ? <Award className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
          </div>
          <div className="flex-1 min-w-0">
            {unlockedBadgeTitle ? (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#047857] dark:text-emerald-400">
                  Mở khóa thành tựu mới
                </p>
                <p className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug mt-0.5 break-words">
                  {unlockedBadgeTitle}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {subtitle}
                </p>
                <div className="mt-2.5 flex justify-end pt-2 border-t border-slate-100 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewAchievements();
                    }}
                    className="text-xs font-semibold text-[#047857] dark:text-emerald-300 hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    Xem thành tựu →
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                  {title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {subtitle}
                </p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chúc mừng"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
