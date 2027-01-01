import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pencil, Lock, Move } from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  type CategoryMeta,
  type EnergyLevel,
  type TaskItem,
  computePriorityScore,
  deriveQuadrant,
  formatDueLabel,
  formatDurationLabel,
  getImportanceInfo,
  getUrgencyInfo,
} from '../types/matrix';
import { HelpTip } from './HelpTip';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

interface CoordinatePlaneViewProps {
  tasks: TaskItem[];
  categories: CategoryMeta[];
  energyFilter: EnergyLevel | 'all';
  onUpdateCoords: (task: TaskItem, importance: number, urgency: number) => void;
  onViewTask: (task: TaskItem) => void;
  onEditTask: (task: TaskItem) => void;
  onStartFocus: (task: TaskItem) => void;
}

/**
 * Interactive 10x10 continuous Eisenhower Coordinate Plane.
 * Tasks render as tactile bubbles sized by estimated duration.
 * Drag any bubble directly to re-score its Importance (1-10) & Urgency (1-10) live.
 */
export const CoordinatePlaneView: React.FC<CoordinatePlaneViewProps> = ({
  tasks,
  categories,
  energyFilter,
  onUpdateCoords,
  onViewTask,
  onEditTask,
  onStartFocus,
}) => {
  const planeRef = useRef<HTMLDivElement>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bubbleTaskId, setBubbleTaskId] = useState<string | null>(null);
  const [dragEnabled, setDragEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [dragState, setDragState] = useState<{
    taskId: string;
    importance: number;
    urgency: number;
  } | null>(null);

  const hideBubble = () => {
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    setBubbleTaskId(null);
  };

  const showTempBubble = (taskId: string) => {
    setBubbleTaskId(taskId);
    if (bubbleTimerRef.current) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleTaskId(null);
      bubbleTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current) {
        window.clearTimeout(bubbleTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!bubbleTaskId || dragState) return;
    const onOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-map-node="true"], [data-map-bubble="true"]')) return;
      hideBubble();
    };
    document.addEventListener('pointerdown', onOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown);
  }, [bubbleTaskId, dragState]);

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status === 'active'),
    [tasks]
  );

  // Small deterministic jitter offsets when multiple tasks share the exact same (urgency, importance)
  const offsets = useMemo(() => {
    const groups = new Map<string, string[]>();
    activeTasks.forEach((t) => {
      const key = `${t.urgency}_${t.importance}`;
      const list = groups.get(key) || [];
      list.push(t.id);
      groups.set(key, list);
    });
    const map = new Map<string, { dx: number; dy: number }>();
    groups.forEach((ids) => {
      if (ids.length <= 1) {
        map.set(ids[0], { dx: 0, dy: 0 });
        return;
      }
      ids.forEach((id, i) => {
        const angle = (i / ids.length) * Math.PI * 2;
        map.set(id, { dx: Math.cos(angle) * 14, dy: Math.sin(angle) * 14 });
      });
    });
    return map;
  }, [activeTasks]);

  const toPercent = (val: number) => ((val - 0.5) / 10) * 100;

  const coordsFromPointer = (clientX: number, clientY: number) => {
    const el = planeRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const urgency = Math.max(1, Math.min(10, Math.ceil(relX * 10) || 1));
    const importance = Math.max(1, Math.min(10, Math.ceil(relY * 10) || 1));
    return { urgency, importance };
  };

  const handleNodePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    task: TaskItem
  ) => {
    e.stopPropagation();
    setSelectedId(task.id);
    showTempBubble(task.id);
    if (!dragEnabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragState({
      taskId: task.id,
      importance: task.importance,
      urgency: task.urgency,
    });
  };

  const handleNodePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragEnabled || !dragState) return;
    const next = coordsFromPointer(e.clientX, e.clientY);
    if (!next) return;
    if (next.importance !== dragState.importance || next.urgency !== dragState.urgency) {
      setDragState({
        taskId: dragState.taskId,
        importance: next.importance,
        urgency: next.urgency,
      });
    }
  };

  const handleNodePointerUp = (task: TaskItem) => {
    if (!dragEnabled || !dragState || dragState.taskId !== task.id) return;
    const finalImp = dragState.importance;
    const finalUrg = dragState.urgency;
    setDragState(null);
    showTempBubble(task.id);
    if (finalImp !== task.importance || finalUrg !== task.urgency) {
      onUpdateCoords(task, finalImp, finalUrg);
    }
  };

  const inspectedTask =
    activeTasks.find((t) => t.id === (dragState?.taskId || selectedId)) ||
    activeTasks[0] ||
    null;

  const liveImp = dragState && inspectedTask?.id === dragState.taskId
    ? dragState.importance
    : inspectedTask?.importance ?? 5;
  const liveUrg = dragState && inspectedTask?.id === dragState.taskId
    ? dragState.urgency
    : inspectedTask?.urgency ?? 5;
  const liveQ = deriveQuadrant(liveImp, liveUrg);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Main 10x10 Coordinate Radar */}
      <div className="xl:col-span-8 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-600 dark:text-slate-300">Lưới 10×10</span>
            <HelpTip
              title="Đọc nhanh bản đồ"
              body="Cỡ vòng tròn = thời lượng. Số bên trong = điểm ưu tiên."
              align="left"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dragState && (
              <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                KC {dragState.urgency}/10 · QT {dragState.importance}/10 → {deriveQuadrant(dragState.importance, dragState.urgency)}
              </span>
            )}
            <button
              type="button"
              aria-pressed={dragEnabled}
              onClick={() => {
                setDragState(null);
                setDragEnabled((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                dragEnabled
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              {dragEnabled ? <Move className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {dragEnabled ? 'Kéo thả: Đang bật' : 'Kéo thả: Đang khóa'}
            </button>
          </div>
        </div>

        <div className="relative pl-9 pb-9">
          {/* Y-axis ticks */}
          <div className="absolute left-0 top-0 bottom-9 w-7 flex flex-col justify-between items-end pr-1 text-[11px] font-mono tabular-nums text-slate-400 select-none">
            <span>10</span>
            <span>8</span>
            <span>6</span>
            <span>4</span>
            <span>2</span>
            <span>1</span>
          </div>

          {/* Plane field */}
          <div
            ref={planeRef}
            onPointerDown={() => {
              if (bubbleTaskId) hideBubble();
            }}
            className={`relative aspect-[4/3] min-h-[380px] w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 select-none ${
              dragEnabled ? 'touch-none' : 'touch-auto'
            }`}
          >
            {/* 4 quadrants tint */}
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
              {/* Top-left Q2 */}
              <div className="bg-[#ECFDF5]/55 dark:bg-[#064E3B]/25 p-3 sm:p-4 flex flex-col justify-start items-start">
                <span className="font-display text-sm font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                  Q2 · Lên lịch
                </span>
                <span className="text-[11px] text-[#047857]/75 dark:text-[#6EE7B7]/70">
                  Quan trọng · Không khẩn cấp
                </span>
              </div>
              {/* Top-right Q1 */}
              <div className="bg-[#FEF2F2]/60 dark:bg-[#7F1D1D]/25 p-3 sm:p-4 flex flex-col justify-start items-end text-right">
                <span className="font-display text-sm font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
                  Q1 · Làm ngay
                </span>
                <span className="text-[11px] text-[#B91C1C]/75 dark:text-[#FCA5A5]/70">
                  Quan trọng · Khẩn cấp
                </span>
              </div>
              {/* Bottom-left Q4 */}
              <div className="bg-[#F1F5F9]/75 dark:bg-[#1E293B]/40 p-3 sm:p-4 flex flex-col justify-end items-start">
                <span className="font-display text-sm font-semibold text-[#475569] dark:text-[#94A3B8]">
                  Q4 · Để sau
                </span>
                <span className="text-[11px] text-slate-500/80 dark:text-slate-400/75">
                  Ít quan trọng · Không gấp
                </span>
              </div>
              {/* Bottom-right Q3 */}
              <div className="bg-[#FFFBEB]/65 dark:bg-[#78350F]/25 p-3 sm:p-4 flex flex-col justify-end items-end text-right">
                <span className="font-display text-sm font-semibold text-[#92400E] dark:text-[#FCD34D]">
                  Q3 · Ủy quyền
                </span>
                <span className="text-[11px] text-[#B45309]/75 dark:text-[#FCD34D]/70">
                  Ít quan trọng · Khẩn cấp
                </span>
              </div>
            </div>

            {/* Grid overlay */}
            <div className="absolute inset-0 matrix-grid-pattern pointer-events-none" />

            {/* Threshold axes */}
            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-slate-300 dark:bg-slate-600 pointer-events-none" />
            <div className="absolute top-1/2 left-0 right-0 h-px bg-slate-300 dark:bg-slate-600 pointer-events-none" />

            {/* Empty plane message */}
            {activeTasks.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
                <p className="text-sm text-slate-500 dark:text-slate-400 bg-white/85 dark:bg-slate-900/85 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                  Thêm công việc để hiển thị trực tiếp các điểm tọa độ trên bản đồ
                </p>
              </div>
            )}

            {/* Task bubbles */}
            {activeTasks.map((task) => {
              const isBeingDragged = dragState?.taskId === task.id;
              const curImp = isBeingDragged ? dragState.importance : task.importance;
              const curUrg = isBeingDragged ? dragState.urgency : task.urgency;
              const curQ = deriveQuadrant(curImp, curUrg);
              const meta = QUADRANTS[curQ];
              const isSelected = inspectedTask?.id === task.id;
              const dimmed = energyFilter !== 'all' && task.energyLevel !== energyFilter;
              const off = isBeingDragged ? { dx: 0, dy: 0 } : offsets.get(task.id) || { dx: 0, dy: 0 };

              // Bubble diameter scaled from 24px (<=15m) to 48px (>=120m)
              const diameter = Math.round(
                24 + Math.min(1, task.estimatedMinutes / 120) * 22
              );

              return (
                <button
                  key={task.id}
                  type="button"
                  data-map-node="true"
                  onPointerDown={(e) => handleNodePointerDown(e, task)}
                  onPointerMove={handleNodePointerMove}
                  onPointerUp={() => handleNodePointerUp(task)}
                  onPointerCancel={() => setDragState(null)}
                  onClick={() => {
                    setSelectedId(task.id);
                    showTempBubble(task.id);
                  }}
                  onDoubleClick={() => onEditTask(task)}
                  title={`${task.title} (KC ${curUrg} · QT ${curImp} · ${formatDurationLabel(task.estimatedMinutes)})`}
                  className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full flex items-center justify-center text-[11px] font-mono font-bold text-white shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white ${
                    dragEnabled ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                  } ${
                    isBeingDragged ? 'z-30 scale-115 shadow-xl' : isSelected ? 'z-20' : 'z-10 hover:z-20 hover:scale-110'
                  } ${dimmed ? 'opacity-25' : 'opacity-95'} transition-[left,bottom,transform,opacity] ${
                    isBeingDragged ? 'duration-0' : 'duration-200 ease-out'
                  }`}
                  style={{
                    width: diameter,
                    height: diameter,
                    left: `calc(${toPercent(curUrg)}% + ${off.dx}px)`,
                    bottom: `calc(${toPercent(curImp)}% + ${off.dy}px)`,
                    backgroundColor: meta.hex,
                    border: isSelected ? '3px solid #ffffff' : '2px solid rgba(255,255,255,0.85)',
                    boxShadow: isSelected
                      ? `0 0 0 2px ${meta.hex}, 0 8px 20px rgba(15,23,42,0.22)`
                      : undefined,
                  }}
                >
                  {computePriorityScore(curImp, curUrg, task.impact, task.effort, task.dueDate)}
                </button>
              );
            })}

            {/* Short-lived floating name bubble kept strictly inside the 10×10 frame */}
            {(() => {
              const targetId = dragState?.taskId || bubbleTaskId;
              const bubbleTask = targetId ? activeTasks.find((t) => t.id === targetId) : null;
              if (!bubbleTask) return null;
              const isDraggingThis = dragState?.taskId === bubbleTask.id;
              const bImp = isDraggingThis ? dragState.importance : bubbleTask.importance;
              const bUrg = isDraggingThis ? dragState.urgency : bubbleTask.urgency;
              const bQ = deriveQuadrant(bImp, bUrg);
              const bMeta = QUADRANTS[bQ];
              const bOff = isDraggingThis
                ? { dx: 0, dy: 0 }
                : offsets.get(bubbleTask.id) || { dx: 0, dy: 0 };
              const bDiameter = Math.round(
                24 + Math.min(1, bubbleTask.estimatedMinutes / 120) * 22
              );
              const showBelow = bImp >= 8;
              const alignRight = bUrg >= 7;
              const alignLeft = bUrg <= 3;

              const positionStyle: React.CSSProperties = {
                ...(alignRight
                  ? { right: `max(8px, calc(${100 - toPercent(bUrg)}% - ${bOff.dx}px - ${bDiameter / 2}px))` }
                  : alignLeft
                  ? { left: `max(8px, calc(${toPercent(bUrg)}% + ${bOff.dx}px - ${bDiameter / 2}px))` }
                  : {
                      left: `calc(${toPercent(bUrg)}% + ${bOff.dx}px)`,
                      transform: 'translateX(-50%)',
                    }),
                ...(showBelow
                  ? { top: `calc(${100 - toPercent(bImp)}% - ${bOff.dy}px + ${bDiameter / 2 + 10}px)` }
                  : { bottom: `calc(${toPercent(bImp)}% + ${bOff.dy}px + ${bDiameter / 2 + 10}px)` }),
              };

              return (
                <button
                  key={`bubble-${bubbleTask.id}`}
                  type="button"
                  data-map-bubble="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    hideBubble();
                    onViewTask(bubbleTask);
                  }}
                  style={positionStyle}
                  className="absolute z-40 max-w-[min(220px,calc(100%-16px))] rounded-xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 px-3 py-2 shadow-xl border border-white/10 dark:border-slate-200 text-left animate-bubble-pop cursor-pointer"
                >
                  <p className="text-xs font-semibold leading-snug line-clamp-2 break-words">
                    {bubbleTask.title}
                  </p>
                  <p className="text-[11px] mt-0.5 tabular-nums flex items-center gap-1.5 text-slate-300 dark:text-slate-600">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: bMeta.hexDark }}
                    />
                    <span className="font-mono font-semibold">{bQ}</span>
                    <span>·</span>
                    <span>
                      {computePriorityScore(bImp, bUrg, bubbleTask.impact, bubbleTask.effort, bubbleTask.dueDate)} điểm
                    </span>
                  </p>
                </button>
              );
            })()}
          </div>

          {/* X-axis ticks */}
          <div className="absolute bottom-4 left-9 right-0 flex justify-between text-[11px] font-mono tabular-nums text-slate-400 select-none px-1">
            <span>1</span>
            <span>2</span>
            <span>4</span>
            <span>6</span>
            <span>8</span>
            <span>10</span>
          </div>
          <div className="absolute bottom-0 left-9 right-0 text-center text-xs font-medium text-slate-500 dark:text-slate-400 select-none">
            Mức độ Khẩn cấp →
          </div>
        </div>
      </div>

      {/* Right inspector panel */}
      <aside className="xl:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-5">
        {inspectedTask ? (
          <>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Chi tiết điểm tọa độ
                </span>
                <span
                  className={`text-xs font-semibold ${QUADRANTS[liveQ].textClass}`}
                >
                  {liveQ} · {QUADRANTS[liveQ].shortTitle}
                </span>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => onViewTask(inspectedTask)}
                  className="text-left font-display text-lg font-semibold text-slate-900 dark:text-slate-100 leading-snug hover:underline decoration-slate-300 dark:decoration-slate-600 underline-offset-2 cursor-pointer"
                >
                  {inspectedTask.title}
                </button>
                {inspectedTask.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                    {inspectedTask.description}
                  </p>
                )}
              </div>

              {/* Exact coordinates visual bars */}
              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Quan trọng · {getImportanceInfo(liveImp).label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#047857] dark:text-emerald-400">
                      {liveImp}/10
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#047857] dark:bg-emerald-500 transition-all duration-150"
                      style={{ width: `${liveImp * 10}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Khẩn cấp · {getUrgencyInfo(liveUrg).label}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#C81E1E] dark:text-red-400">
                      {liveUrg}/10
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#C81E1E] dark:bg-red-500 transition-all duration-150"
                      style={{ width: `${liveUrg * 10}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Metadata grid */}
              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <dt className="text-slate-400">Lĩnh vực</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                    {(() => {
                      const catMeta = getCategoryMeta(categories, inspectedTask.category);
                      return (
                        <span
                          className="inline-flex items-center gap-1.5 font-medium"
                          style={{ color: catMeta.colorHex }}
                        >
                          <CategoryIcon iconKey={catMeta.iconKey} className="w-3.5 h-3.5 shrink-0" />
                          {catMeta.label}
                        </span>
                      );
                    })()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Thời lượng</dt>
                  <dd className="font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200 mt-0.5">
                    {formatDurationLabel(inspectedTask.estimatedMinutes)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Năng lượng</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                    {ENERGY_OPTIONS[inspectedTask.energyLevel].label}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Hạn chót</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                    {formatDueLabel(inspectedTask.dueDate)?.text || 'Chưa đặt'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 inline-flex items-center gap-1">
                    Ảnh hưởng / Nỗ lực
                    <HelpTip
                      title="Ảnh hưởng & Nỗ lực"
                      body="Ảnh hưởng (1–5) là giá trị kết quả mang lại. Nỗ lực (1–5) là độ khó/tốn sức. Việc ảnh hưởng cao mà nỗ lực thấp là Thắng nhanh."
                      position="top"
                    />
                  </dt>
                  <dd className="font-mono font-medium tabular-nums text-slate-800 dark:text-slate-200 mt-0.5">
                    {inspectedTask.impact}/5 · {inspectedTask.effort}/5
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400 inline-flex items-center gap-1">
                    Điểm ưu tiên
                    <HelpTip
                      title="Điểm ưu tiên (0–100)"
                      body="Điểm tổng hợp tính từ độ Quan trọng (42%), Khẩn cấp (30%), Ảnh hưởng (18%), Độ dễ làm (10%) và cộng thưởng nếu gần hạn chót."
                      position="top"
                      align="right"
                    />
                  </dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {computePriorityScore(
                      liveImp,
                      liveUrg,
                      inspectedTask.impact,
                      inspectedTask.effort,
                      inspectedTask.dueDate
                    )}
                    /100
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
                {QUADRANTS[liveQ].advice}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onStartFocus(inspectedTask)}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-opacity cursor-pointer whitespace-nowrap ${QUADRANTS[liveQ].buttonBgClass}`}
              >
                <Play className="w-4 h-4" />
                Bắt đầu tập trung
              </button>
              <button
                type="button"
                onClick={() => onEditTask(inspectedTask)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="w-4 h-4" />
                Sửa
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Chưa có dữ liệu tọa độ
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Thêm công việc đầu tiên để khám phá bản đồ ưu tiên 10×10.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};
