import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';

interface HelpTipProps {
  title: string;
  body: string;
  tip?: string;
  align?: 'left' | 'center' | 'right';
  position?: 'top' | 'bottom';
  label?: string;
  size?: 'sm' | 'md';
}

const VIEWPORT_MARGIN = 12;
const GAP = 10;
const DEFAULT_MAX_WIDTH = 296;

interface BubbleCoords {
  top: number;
  left: number;
  width: number;
  arrowLeft: number;
  placement: 'top' | 'bottom';
}

/**
 * Portal-rendered contextual speech-bubble tooltip (`?`) that ALWAYS stays
 * strictly clamped inside the viewport on mobile and desktop screens.
 */
export const HelpTip: React.FC<HelpTipProps> = ({
  title,
  body,
  tip,
  position = 'bottom',
  label,
  size = 'sm',
}) => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<BubbleCoords | null>(null);

  const recomputePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tRect = trigger.getBoundingClientRect();
    const width = Math.min(DEFAULT_MAX_WIDTH, Math.max(200, vw - VIEWPORT_MARGIN * 2));

    // Measure actual height if rendered, otherwise estimate safely
    const measuredHeight = bubbleRef.current?.offsetHeight || (tip ? 156 : 112);

    // Choose placement with enough room (respect preferred position when possible)
    const spaceBelow = vh - tRect.bottom - VIEWPORT_MARGIN - GAP;
    const spaceAbove = tRect.top - VIEWPORT_MARGIN - GAP;
    let placement: 'top' | 'bottom' = position;
    if (position === 'bottom' && spaceBelow < measuredHeight && spaceAbove > spaceBelow) {
      placement = 'top';
    } else if (position === 'top' && spaceAbove < measuredHeight && spaceBelow > spaceAbove) {
      placement = 'bottom';
    }

    // Center horizontally over the trigger, then strictly clamp inside viewport margins
    const triggerCenterX = tRect.left + tRect.width / 2;
    const rawLeft = triggerCenterX - width / 2;
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vw - width - VIEWPORT_MARGIN, rawLeft)
    );

    // Vertical placement strictly clamped inside viewport margins
    const rawTop =
      placement === 'bottom'
        ? tRect.bottom + GAP
        : tRect.top - GAP - measuredHeight;
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(vh - measuredHeight - VIEWPORT_MARGIN, rawTop)
    );

    // Keep speech-bubble pointer arrow lined up with trigger center, clamped away from corners
    const arrowLeft = Math.max(18, Math.min(width - 18, triggerCenterX - left));

    setCoords({ top, left, width, arrowLeft, placement });
  }, [position, tip]);

  useLayoutEffect(() => {
    if (!open) return;
    recomputePosition();
    // Run a second pass next frame once exact bubble height is painted
    const raf = window.requestAnimationFrame(recomputePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, recomputePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (bubbleRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleViewportChange = () => {
      recomputePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, recomputePosition]);

  return (
    <span className="inline-flex items-center align-middle">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen((v) => !v);
        }}
        aria-label={label || `Giải thích: ${title}`}
        aria-expanded={open}
        className={`inline-flex items-center justify-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 dark:focus-visible:ring-white/30 ${
          open
            ? 'text-slate-900 dark:text-white bg-slate-200/80 dark:bg-slate-700'
            : 'text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800'
        } ${size === 'md' ? 'w-6 h-6' : 'w-[18px] h-[18px]'}`}
      >
        <HelpCircle className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={bubbleRef}
            role="tooltip"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              width: coords ? `${coords.width}px` : `${DEFAULT_MAX_WIDTH}px`,
              zIndex: 80,
            }}
            className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-600 shadow-2xl p-3.5 text-left animate-bubble-pop"
          >
            {/* Pointer arrow dynamically aligned with trigger button */}
            {coords && (
              <span
                aria-hidden="true"
                style={{ left: `${coords.arrowLeft}px` }}
                className={`absolute -translate-x-1/2 w-3 h-3 rotate-45 bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-600 ${
                  coords.placement === 'top'
                    ? '-bottom-1.5 border-b border-r'
                    : '-top-1.5 border-t border-l'
                }`}
              />
            )}

            <div className="relative flex items-start justify-between gap-2 mb-1">
              <h4 className="font-display text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                {title}
              </h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng giải thích"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 -mr-1 -mt-0.5 p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="relative text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              {body}
            </p>
            {tip && (
              <p className="relative text-[11px] text-[#047857] dark:text-emerald-300 mt-2 pt-2 border-t border-slate-100 dark:border-slate-700 leading-relaxed font-normal">
                <strong>Mẹo:</strong> {tip}
              </p>
            )}
          </div>,
          document.body
        )}
    </span>
  );
};
