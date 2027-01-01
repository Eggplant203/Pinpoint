import React, { useEffect } from 'react';
import {
  X,
  Play,
  Pencil,
  Trash2,
  Check,
  CheckCircle2,
  Clock,
  Calendar,
  Zap,
  Target,
  UserCheck,
  Repeat,
  Tag,
  Timer,
  Flame,
  CalendarClock,
  Users,
  Feather,
} from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  RECURRENCE_LABELS,
  type CategoryMeta,
  type QuadrantId,
  type TaskItem,
  computePriorityScore,
  formatDueLabel,
  formatDurationLabel,
  formatMinutesCompact,
  getImportanceInfo,
  getUrgencyInfo,
  isQuickWin,
} from '../types/matrix';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

const QUADRANT_ICONS: Record<QuadrantId, React.ComponentType<{ className?: string }>> = {
  Q1: Flame,
  Q2: CalendarClock,
  Q3: Users,
  Q4: Feather,
};

interface TaskDetailModalProps {
  task: TaskItem | null;
  categories: CategoryMeta[];
  onClose: () => void;
  onEdit: (task: TaskItem) => void;
  onStartFocus: (task: TaskItem) => void;
  onToggleComplete: (task: TaskItem) => void;
  onToggleSubtask: (task: TaskItem, subtaskId: string) => void;
  onDelete: (task: TaskItem) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  categories,
  onClose,
  onEdit,
  onStartFocus,
  onToggleComplete,
  onToggleSubtask,
  onDelete,
}) => {
  useEffect(() => {
    if (!task) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [task, onClose]);

  if (!task) return null;

  const qMeta = QUADRANTS[task.quadrant] ?? QUADRANTS.Q2;
  const QIcon = QUADRANT_ICONS[task.quadrant] ?? CalendarClock;
  const catMeta = getCategoryMeta(categories, task.category);
  const due = formatDueLabel(task.dueDate || '');
  const score = computePriorityScore(
    task.importance,
    task.urgency,
    task.impact,
    task.effort,
    task.dueDate || ''
  );
  const isDone = task.status === 'completed';
  const quick = isQuickWin(task.impact, task.effort, task.estimatedMinutes);
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const tags = Array.isArray(task.tags) ? task.tags : [];
  const doneSub = subtasks.filter((s) => s.done).length;
  const energyMeta = ENERGY_OPTIONS[task.energyLevel] ?? ENERGY_OPTIONS.medium;
  const recurrenceLabel = RECURRENCE_LABELS[task.recurrence] ?? RECURRENCE_LABELS.none;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-detail-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-bubble-pop">
        {/* Colored top accent bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: qMeta.hex }}
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm mt-0.5"
              style={{ backgroundColor: qMeta.hex }}
            >
              <QIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className={`font-semibold ${qMeta.textClass}`}>
                  {task.quadrant} · {qMeta.shortTitle}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                <span
                  className="inline-flex items-center gap-1 font-medium"
                  style={{ color: catMeta.colorHex }}
                >
                  <CategoryIcon iconKey={catMeta.iconKey} className="w-3 h-3 shrink-0" />
                  {catMeta.label}
                </span>
                {quick && !isDone && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <span className="font-semibold text-[#047857] dark:text-emerald-400">
                      Thắng nhanh
                    </span>
                  </>
                )}
              </div>
              <h2
                id="task-detail-title"
                className={`font-display text-lg sm:text-xl font-semibold leading-snug mt-1 break-words ${
                  isDone
                    ? 'line-through text-slate-400 dark:text-slate-500'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {task.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* Description */}
          {task.description ? (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                Ghi chú chi tiết
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {task.description}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500 italic">
              Chưa có ghi chú mô tả cho công việc này.
            </p>
          )}

          {/* Visual priority bars */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-200/70 dark:border-slate-800">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Điểm ưu tiên tổng hợp
              </span>
              <span className="font-mono text-base font-bold tabular-nums text-slate-900 dark:text-white">
                {score}/100
              </span>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300">
                  Quan trọng · {getImportanceInfo(task.importance).label}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#047857] dark:text-emerald-400">
                  {task.importance}/10
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#047857] dark:bg-emerald-500"
                  style={{ width: `${task.importance * 10}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300">
                  Khẩn cấp · {getUrgencyInfo(task.urgency).label}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#C81E1E] dark:text-red-400">
                  {task.urgency}/10
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#C81E1E] dark:bg-red-500"
                  style={{ width: `${task.urgency * 10}%` }}
                />
              </div>
            </div>
          </div>

          {/* Metadata grid */}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3.5 text-xs">
            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Clock className="w-3.5 h-3.5" />
                Thời lượng dự kiến
              </dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 text-sm">
                {formatDurationLabel(task.estimatedMinutes)}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Calendar className="w-3.5 h-3.5" />
                Hạn chót
              </dt>
              <dd
                className={`font-semibold mt-0.5 text-sm ${
                  due?.state === 'overdue'
                    ? 'text-[#C81E1E] dark:text-red-400'
                    : due?.state === 'today' || due?.state === 'soon'
                    ? 'text-[#B45309] dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {due ? due.text : 'Chưa đặt'}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Zap className="w-3.5 h-3.5" />
                Sức tập trung
              </dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 text-sm">
                {energyMeta.shortLabel}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Target className="w-3.5 h-3.5" />
                Ảnh hưởng / Nỗ lực
              </dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 text-sm">
                {task.impact}/5 · {task.effort}/5
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Timer className="w-3.5 h-3.5" />
                Đã tập trung
              </dt>
              <dd className="font-mono font-medium tabular-nums text-[#047857] dark:text-emerald-400 mt-0.5 text-sm">
                {formatMinutesCompact(task.focusedMinutes)}
              </dd>
            </div>

            <div>
              <dt className="inline-flex items-center gap-1 text-slate-400">
                <Repeat className="w-3.5 h-3.5" />
                Chu kỳ lặp
              </dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 text-sm">
                {recurrenceLabel}
              </dd>
            </div>

            {task.delegateTo && (
              <div className="col-span-2 sm:col-span-3">
                <dt className="inline-flex items-center gap-1 text-slate-400">
                  <UserCheck className="w-3.5 h-3.5" />
                  Người phụ trách / Ủy quyền
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5 text-sm">
                  {task.delegateTo}
                </dd>
              </div>
            )}
          </dl>

          {/* Subtasks checklist (interactive right in detail view!) */}
          {subtasks.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Các bước con
                </span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {doneSub}/{subtasks.length} hoàn thành
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${(doneSub / subtasks.length) * 100}%`,
                    backgroundColor: qMeta.hex,
                  }}
                />
              </div>
              <ul className="space-y-1.5">
                {subtasks.map((st) => (
                  <li key={st.id}>
                    <button
                      type="button"
                      onClick={() => onToggleSubtask(task, st.id)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/80 text-left text-sm transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          st.done
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {st.done && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={
                          st.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }
                      >
                        {st.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-slate-500 dark:text-slate-400">
              <Tag className="w-3.5 h-3.5 shrink-0" />
              {tags.map((tag) => (
                <span key={tag} className="font-medium text-slate-600 dark:text-slate-300">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
            {qMeta.advice}
          </p>
        </div>

        {/* Footer actions — sleek single horizontal row */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(task);
              }}
              aria-label="Chỉnh sửa công việc"
              title="Chỉnh sửa"
              className="w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(task);
              }}
              aria-label="Xóa công việc"
              title="Xóa"
              className="w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center rounded-lg border border-red-200/80 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-[#C81E1E] dark:text-red-400 hover:bg-red-100/80 dark:hover:bg-red-950/60 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <div className="flex-1 flex items-center justify-end gap-1.5 sm:gap-2 min-w-0 ml-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onToggleComplete(task);
                }}
                className={`flex-1 sm:flex-none h-9 sm:h-10 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-lg border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isDone
                    ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-[#065F46] dark:text-emerald-300 hover:bg-emerald-100/80'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isDone ? 'Mở lại' : 'Hoàn tất'}</span>
              </button>
              {!isDone && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartFocus(task);
                  }}
                  className={`flex-1 sm:flex-none h-9 sm:h-10 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold transition-opacity cursor-pointer whitespace-nowrap ${qMeta.buttonBgClass}`}
                >
                  <Play className="w-4 h-4 shrink-0" />
                  <span>Tập trung</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
