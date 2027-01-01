import React, { useState } from 'react';
import {
  Check,
  Plus,
  Play,
  Pencil,
  Trash2,
  GripVertical,
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Flame,
  CalendarClock,
  Users,
  Feather,
} from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  QUADRANT_ORDER,
  type CategoryMeta,
  type EnergyLevel,
  type QuadrantId,
  type TaskItem,
  computePriorityScore,
  formatDueLabel,
  formatDurationLabel,
  formatMinutesCompact,
  getSubLevel5,
  isQuickWin,
} from '../types/matrix';
import { HelpTip } from './HelpTip';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

const QUADRANT_ICONS: Record<QuadrantId, React.ComponentType<{ className?: string }>> = {
  Q1: Flame,
  Q2: CalendarClock,
  Q3: Users,
  Q4: Feather,
};

interface MatrixGridViewProps {
  tasks: TaskItem[];
  categories: CategoryMeta[];
  energyFilter: EnergyLevel | 'all';
  showCompleted: boolean;
  hasActiveFilters?: boolean;
  onAddInQuadrant: (q: QuadrantId) => void;
  onViewTask: (task: TaskItem) => void;
  onEditTask: (task: TaskItem) => void;
  onToggleComplete: (task: TaskItem) => void;
  onToggleSubtask: (task: TaskItem, subtaskId: string) => void;
  onMoveQuadrant: (task: TaskItem, targetQ: QuadrantId) => void;
  onStartFocus: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
}

export const MatrixGridView: React.FC<MatrixGridViewProps> = ({
  tasks,
  categories,
  energyFilter,
  showCompleted,
  hasActiveFilters = false,
  onAddInQuadrant,
  onViewTask,
  onEditTask,
  onToggleComplete,
  onToggleSubtask,
  onMoveQuadrant,
  onStartFocus,
  onDeleteTask,
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverQuadrant, setHoverQuadrant] = useState<QuadrantId | null>(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [moveMenuTaskId, setMoveMenuTaskId] = useState<string | null>(null);
  const wasDraggingRef = React.useRef(false);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    wasDraggingRef.current = true;
    setDraggingId(taskId);
    e.dataTransfer.setData('text/plain', taskId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCardClick = (e: React.MouseEvent, task: TaskItem) => {
    if (wasDraggingRef.current) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [data-no-card-click]')) {
      return;
    }
    onViewTask(task);
  };

  const handleDrop = (e: React.DragEvent, targetQ: QuadrantId) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setHoverQuadrant(null);
    window.setTimeout(() => {
      wasDraggingRef.current = false;
    }, 0);
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.quadrant !== targetQ) {
      onMoveQuadrant(task, targetQ);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {QUADRANT_ORDER.map((qId) => {
          const meta = QUADRANTS[qId];
          const qTasks = tasks
            .filter((t) => t.quadrant === qId && (showCompleted ? t.status !== 'archived' : t.status === 'active'))
            .sort((a, b) => {
              if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
              return (
                computePriorityScore(b.importance, b.urgency, b.impact, b.effort, b.dueDate) -
                computePriorityScore(a.importance, a.urgency, a.impact, a.effort, a.dueDate)
              );
            });

          const totalMinutes = qTasks
            .filter((t) => t.status === 'active')
            .reduce((sum, t) => sum + t.estimatedMinutes, 0);
          const isDropTarget = hoverQuadrant === qId && draggingId !== null;

          const QIcon = QUADRANT_ICONS[qId];

          return (
            <section
              key={qId}
              onDragOver={(e) => {
                e.preventDefault();
                setHoverQuadrant(qId);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setHoverQuadrant(null);
                }
              }}
              onDrop={(e) => handleDrop(e, qId)}
              aria-label={`${qId}: ${meta.fullLabel}`}
              style={{ borderTopColor: meta.hex }}
              className={`rounded-2xl border border-t-[3px] p-4 sm:p-5 flex flex-col min-h-[340px] transition-all duration-150 ${
                meta.bgClass
              } ${
                isDropTarget
                  ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/15 dark:ring-white/25 scale-[1.004]'
                  : meta.borderClass
              }`}
            >
              {/* Quadrant header */}
              <div className="flex items-start justify-between gap-3 pb-3.5 mb-3.5 border-b border-slate-900/10 dark:border-white/10">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                    style={{ backgroundColor: meta.hex }}
                  >
                    <QIcon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className={`font-display text-lg font-semibold leading-tight ${meta.textClass}`}>
                        {qId}. {meta.shortTitle}
                      </h2>
                      <HelpTip
                        title={`${qId} · ${meta.fullLabel}`}
                        body={meta.subtitle}
                        tip={meta.advice}
                        align="left"
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {qTasks.filter((t) => t.status === 'active').length} việc ·{' '}
                      {formatMinutesCompact(totalMinutes)} ước tính
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAddInQuadrant(qId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm vào {qId}
                </button>
              </div>

              {/* Tasks list */}
              {qTasks.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-8 px-4">
                  {hasActiveFilters ? (
                    <>
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Không có công việc nào thỏa điều kiện trong {qId}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
                        Thử đổi từ khóa tìm kiếm hoặc bỏ bớt bộ lọc đang bật.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                        Chưa có công việc trong {qId}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs leading-relaxed">
                        {meta.advice}
                      </p>
                      <button
                        type="button"
                        onClick={() => onAddInQuadrant(qId)}
                        className="mt-4 text-xs font-semibold text-slate-700 dark:text-slate-200 underline underline-offset-4 hover:opacity-75 cursor-pointer"
                      >
                        Tạo công việc đầu tiên
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <ul className="space-y-2.5 flex-1">
                  {qTasks.map((task) => {
                    const score = computePriorityScore(
                      task.importance,
                      task.urgency,
                      task.impact,
                      task.effort,
                      task.dueDate
                    );
                    const due = formatDueLabel(task.dueDate);
                    const completedSub = task.subtasks.filter((s) => s.done).length;
                    const isExpanded = expandedTaskId === task.id;
                    const isDone = task.status === 'completed';
                    const energyDimmed =
                      energyFilter !== 'all' && task.energyLevel !== energyFilter && !isDone;
                    const quick = isQuickWin(task.impact, task.effort, task.estimatedMinutes);
                    const intensity5 = getSubLevel5(
                      Math.round((task.importance + task.urgency) / 2)
                    );

                    return (
                      <li
                        key={task.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, task.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setHoverQuadrant(null);
                          window.setTimeout(() => {
                            wasDraggingRef.current = false;
                          }, 0);
                        }}
                        onClick={(e) => handleCardClick(e, task)}
                        className={`group rounded-xl bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-slate-800 p-3.5 transition-all duration-150 animate-pin-pop cursor-pointer ${
                          draggingId === task.id ? 'opacity-45 scale-[0.98]' : ''
                        } ${energyDimmed ? 'opacity-40' : 'opacity-100 hover:border-slate-300 dark:hover:border-slate-600'}`}
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Checkbox */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleComplete(task);
                            }}
                            aria-label={isDone ? 'Mở lại công việc' : 'Hoàn thành công việc'}
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isDone
                                ? 'bg-[#047857] border-[#047857] text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-slate-600 dark:hover:border-slate-300'
                            }`}
                          >
                            {isDone && <Check className="w-3.5 h-3.5" />}
                          </button>

                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onViewTask(task);
                                }}
                                className={`flex-1 min-w-0 text-left text-sm font-medium leading-snug cursor-pointer hover:underline decoration-slate-300 dark:decoration-slate-600 underline-offset-2 break-words ${
                                  isDone
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {task.title}
                              </button>

                              {/* Intensity 5-pip scale + priority score */}
                              <div className="flex items-center gap-2 shrink-0 pt-0.5">
                                <div
                                  className="hidden sm:flex items-center gap-0.5"
                                  title={`Cường độ ưu tiên mức ${intensity5}/5`}
                                >
                                  {[1, 2, 3, 4, 5].map((pip) => (
                                    <span
                                      key={pip}
                                      className="w-1.5 h-3 rounded-[2px] transition-colors"
                                      style={{
                                        backgroundColor:
                                          pip <= intensity5
                                            ? meta.hex
                                            : 'rgba(148, 163, 184, 0.25)',
                                      }}
                                    />
                                  ))}
                                </div>
                                <span
                                  title="Điểm ưu tiên tổng hợp (0–100)"
                                  className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300"
                                >
                                  {score}
                                </span>
                                <span
                                  className="hidden sm:inline text-slate-300 dark:text-slate-600 cursor-grab active:cursor-grabbing"
                                  title="Kéo sang ô khác"
                                >
                                  <GripVertical className="w-3.5 h-3.5" />
                                </span>
                              </div>
                            </div>

                            {/* Zero-pill unboxed metadata row with colored category icon */}
                            {(() => {
                              const catMeta = getCategoryMeta(categories, task.category);
                              return (
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                                  <span
                                    className="inline-flex items-center gap-1 font-medium"
                                    style={{ color: catMeta.colorHex }}
                                  >
                                    <CategoryIcon iconKey={catMeta.iconKey} className="w-3 h-3 shrink-0" />
                                    {catMeta.label}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{formatDurationLabel(task.estimatedMinutes)}</span>
                                  <span aria-hidden="true">·</span>
                              <span>{ENERGY_OPTIONS[task.energyLevel].shortLabel}</span>
                              {due && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={
                                      due.state === 'overdue'
                                        ? 'font-semibold text-[#C81E1E] dark:text-red-400'
                                        : due.state === 'today' || due.state === 'soon'
                                        ? 'font-medium text-[#B45309] dark:text-amber-400'
                                        : ''
                                    }
                                  >
                                    {due.text}
                                  </span>
                                </>
                              )}
                              {quick && !isDone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-[#047857] dark:text-emerald-400">
                                    Thắng nhanh
                                  </span>
                                </>
                              )}
                              {task.delegateTo && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate max-w-[140px]">
                                    Giao: {task.delegateTo}
                                  </span>
                                </>
                              )}
                              {task.focusedMinutes > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#047857] dark:text-emerald-400 font-medium">
                                    Đã tập trung {formatMinutesCompact(task.focusedMinutes)}
                                  </span>
                                </>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Subtask progress & expand */}
                            {task.subtasks.length > 0 && (
                              <div className="mt-2.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedTaskId(isExpanded ? null : task.id)
                                  }
                                  className="flex items-center gap-2 w-full text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                                >
                                  <div className="flex-1 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden max-w-[140px]">
                                    <div
                                      className="h-full rounded-full transition-all duration-200"
                                      style={{
                                        width: `${(completedSub / task.subtasks.length) * 100}%`,
                                        backgroundColor: meta.hex,
                                      }}
                                    />
                                  </div>
                                  <span className="font-mono tabular-nums">
                                    {completedSub}/{task.subtasks.length} bước
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                {isExpanded && (
                                  <ul className="mt-2 space-y-1 pl-0.5">
                                    {task.subtasks.map((st) => (
                                      <li key={st.id}>
                                        <button
                                          type="button"
                                          onClick={() => onToggleSubtask(task, st.id)}
                                          className="flex items-center gap-2 text-left text-xs w-full py-0.5 cursor-pointer"
                                        >
                                          <span
                                            className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                              st.done
                                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                                : 'border-slate-300 dark:border-slate-600'
                                            }`}
                                          >
                                            {st.done && <Check className="w-2.5 h-2.5" />}
                                          </span>
                                          <span
                                            className={
                                              st.done
                                                ? 'line-through text-slate-400'
                                                : 'text-slate-700 dark:text-slate-300'
                                            }
                                          >
                                            {st.title}
                                          </span>
                                        </button>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}

                            {/* Action row — strictly keeps buttons inside card width */}
                            <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                              <div className="flex items-center gap-1 min-w-0">
                                {!isDone && (
                                  <button
                                    type="button"
                                    onClick={() => onStartFocus(task)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" />
                                    Tập trung
                                  </button>
                                )}

                                <div className="relative">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setMoveMenuTaskId(
                                        moveMenuTaskId === task.id ? null : task.id
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <ArrowRightLeft className="w-3 h-3" />
                                    Chuyển ô
                                  </button>
                                  {moveMenuTaskId === task.id && (
                                    <div className="absolute left-0 bottom-full mb-1 z-20 w-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg p-1">
                                      {QUADRANT_ORDER.filter((id) => id !== qId).map((target) => (
                                        <button
                                          key={target}
                                          type="button"
                                          onClick={() => {
                                            setMoveMenuTaskId(null);
                                            onMoveQuadrant(task, target);
                                          }}
                                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-slate-700 dark:text-slate-200 cursor-pointer"
                                        >
                                          <span>
                                            {target} · {QUADRANTS[target].shortTitle}
                                          </span>
                                          <span
                                            className={`w-2 h-2 rounded-full ${QUADRANTS[target].dotClass}`}
                                          />
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 shrink-0 ml-auto">
                                <button
                                  type="button"
                                  onClick={() => onEditTask(task)}
                                  aria-label={`Sửa ${task.title}`}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTask(task)}
                                  aria-label={`Xóa ${task.title}`}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};
