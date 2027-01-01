import React, { useRef, useState } from 'react';
import { Lock, Move } from 'lucide-react';
import {
  QUADRANTS,
  type TaskItem,
  deriveQuadrant,
} from '../types/matrix';

interface LiveMiniMatrixProps {
  importance: number;
  urgency: number;
  existingTasks: TaskItem[];
  editingTaskId?: string | null;
  draftTitle?: string;
  onChangeCoords: (importance: number, urgency: number) => void;
}

/**
 * Interactive 10x10 compact coordinate matrix preview with drag lock toggle
 * so users scrolling on mobile/touchscreens won't accidentally move the pin.
 */
export const LiveMiniMatrix: React.FC<LiveMiniMatrixProps> = ({
  importance,
  urgency,
  existingTasks,
  editingTaskId,
  draftTitle,
  onChangeCoords,
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragEnabled, setDragEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const quadrant = deriveQuadrant(importance, urgency);
  const qMeta = QUADRANTS[quadrant];

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = boardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const nextUrgency = Math.max(1, Math.min(10, Math.ceil(relX * 10) || 1));
    const nextImportance = Math.max(1, Math.min(10, Math.ceil(relY * 10) || 1));
    if (nextUrgency !== urgency || nextImportance !== importance) {
      onChangeCoords(nextImportance, nextUrgency);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragEnabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragEnabled || !isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const toPercent = (val: number) => ((val - 0.5) / 10) * 100;

  const peerTasks = existingTasks.filter(
    (t) => t.status === 'active' && t.id !== editingTaskId
  );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <button
          type="button"
          aria-pressed={dragEnabled}
          onClick={() => {
            setIsDragging(false);
            setDragEnabled((v) => !v);
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            dragEnabled
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-[#065F46] dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80 hover:bg-emerald-100/70'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
          }`}
        >
          {dragEnabled ? <Move className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          {dragEnabled ? 'Mở kéo' : 'Khóa kéo'}
        </button>
        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
          KC {urgency}/10 · QT {importance}/10
        </span>
      </div>

      <div className="relative pl-6 pb-6">
        {/* Y-axis label */}
        <div
          aria-hidden="true"
          className="absolute left-0 top-1/2 -translate-y-1/2 -rotate-90 text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap origin-center select-none pointer-events-none"
          style={{ width: 20 }}
        >
          <span className="inline-block -translate-x-1/2">Quan trọng ↑</span>
        </div>

        {/* Interactive 2x2 / 10x10 field */}
        <div
          ref={boardRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="application"
          aria-label="Bản đồ tọa độ ưu tiên thu nhỏ"
          className={`relative aspect-square w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 select-none bg-white dark:bg-[#0F172A] ${
            dragEnabled ? 'touch-none cursor-crosshair' : 'touch-auto cursor-default'
          }`}
        >
          {/* Four quadrant subtle backgrounds (Note: X = Urgency left->right, Y = Importance bottom->top) */}
          <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
            {/* Top-left: Q2 */}
            <div
              className={`p-2 flex flex-col justify-start items-start transition-colors duration-150 ${
                quadrant === 'Q2'
                  ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45'
                  : 'bg-[#ECFDF5]/35 dark:bg-[#064E3B]/15'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                Q2 · Lên lịch
              </span>
            </div>

            {/* Top-right: Q1 */}
            <div
              className={`p-2 flex flex-col justify-start items-end transition-colors duration-150 ${
                quadrant === 'Q1'
                  ? 'bg-[#FEF2F2] dark:bg-[#7F1D1D]/45'
                  : 'bg-[#FEF2F2]/35 dark:bg-[#7F1D1D]/15'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                Q1 · Làm ngay
              </span>
            </div>

            {/* Bottom-left: Q4 */}
            <div
              className={`p-2 flex flex-col justify-end items-start transition-colors duration-150 ${
                quadrant === 'Q4'
                  ? 'bg-[#E2E8F0]/75 dark:bg-[#334155]/60'
                  : 'bg-[#F1F5F9]/45 dark:bg-[#1E293B]/35'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8]">
                Q4 · Để sau
              </span>
            </div>

            {/* Bottom-right: Q3 */}
            <div
              className={`p-2 flex flex-col justify-end items-end transition-colors duration-150 ${
                quadrant === 'Q3'
                  ? 'bg-[#FFFBEB] dark:bg-[#78350F]/45'
                  : 'bg-[#FFFBEB]/35 dark:bg-[#78350F]/15'
              }`}
            >
              <span className="text-[11px] font-semibold text-[#92400E] dark:text-[#FCD34D]">
                Q3 · Ủy quyền
              </span>
            </div>
          </div>

          {/* Fine 10x10 coordinate lines */}
          <div className="absolute inset-0 matrix-grid-pattern pointer-events-none" />

          {/* Main threshold axes at 5.5 */}
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 dark:bg-slate-600 pointer-events-none" />
          <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-300 dark:bg-slate-600 pointer-events-none" />

          {/* Peer tasks rendered dimly */}
          {peerTasks.slice(0, 40).map((t) => (
            <div
              key={t.id}
              title={`${t.title} (KC ${t.urgency} · QT ${t.importance})`}
              className={`absolute w-2.5 h-2.5 -translate-x-1/2 translate-y-1/2 rounded-full opacity-35 pointer-events-none ${QUADRANTS[t.quadrant].dotClass}`}
              style={{
                left: `${toPercent(t.urgency)}%`,
                bottom: `${toPercent(t.importance)}%`,
              }}
            />
          ))}

          {/* Crosshair guide lines */}
          <div
            className="absolute top-0 bottom-0 w-px pointer-events-none transition-[left] duration-150 ease-out"
            style={{
              left: `${toPercent(urgency)}%`,
              backgroundColor: qMeta.hex,
              opacity: 0.35,
            }}
          />
          <div
            className="absolute left-0 right-0 h-px pointer-events-none transition-[bottom] duration-150 ease-out"
            style={{
              bottom: `${toPercent(importance)}%`,
              backgroundColor: qMeta.hex,
              opacity: 0.35,
            }}
          />

          {/* Active draft live pin */}
          <div
            className="absolute -translate-x-1/2 translate-y-1/2 pointer-events-none transition-[left,bottom] duration-150 ease-out z-10"
            style={{
              left: `${toPercent(urgency)}%`,
              bottom: `${toPercent(importance)}%`,
            }}
          >
            <span
              className="absolute inset-0 -m-2 rounded-full animate-pin-ring"
              style={{ backgroundColor: qMeta.hex }}
            />
            <div
              className="relative w-5 h-5 rounded-full border-[3px] border-white dark:border-slate-950 shadow-md flex items-center justify-center"
              style={{ backgroundColor: qMeta.hex }}
            />
            {draftTitle && draftTitle.trim().length > 0 && (
              <div
                className={`absolute whitespace-nowrap max-w-[140px] truncate px-2 py-0.5 rounded bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 text-[11px] font-medium shadow-sm -top-7 ${
                  urgency >= 7 ? 'right-0' : urgency <= 3 ? 'left-0' : 'left-1/2 -translate-x-1/2'
                }`}
              >
                {draftTitle.trim()}
              </div>
            )}
          </div>
        </div>

        {/* X-axis label */}
        <div className="absolute bottom-0 left-6 right-0 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 select-none">
          <span className="tabular-nums">1</span>
          <span className="font-medium">Khẩn cấp →</span>
          <span className="tabular-nums">10</span>
        </div>
      </div>
    </div>
  );
};
