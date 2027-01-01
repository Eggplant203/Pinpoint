import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Play,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  type CategoryMeta,
  type TaskItem,
  computePriorityScore,
  formatDueLabel,
  formatDurationLabel,
  formatMinutesCompact,
} from '../types/matrix';
import { HelpTip } from './HelpTip';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

interface TaskListViewProps {
  tasks: TaskItem[];
  categories: CategoryMeta[];
  showCompleted: boolean;
  onToggleComplete: (task: TaskItem) => void;
  onViewTask: (task: TaskItem) => void;
  onEditTask: (task: TaskItem) => void;
  onStartFocus: (task: TaskItem) => void;
  onDeleteTask: (task: TaskItem) => void;
}

type SortKey = 'score' | 'importance' | 'urgency' | 'estimatedMinutes' | 'dueDate';

export const TaskListView: React.FC<TaskListViewProps> = ({
  tasks,
  categories,
  showCompleted,
  onToggleComplete,
  onViewTask,
  onEditTask,
  onStartFocus,
  onDeleteTask,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortAsc, setSortAsc] = useState(false);

  const visibleTasks = useMemo(() => {
    const filtered = tasks.filter((t) =>
      showCompleted ? t.status !== 'archived' : t.status === 'active'
    );
    return filtered.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      let diff = 0;
      if (sortKey === 'score') {
        diff =
          computePriorityScore(a.importance, a.urgency, a.impact, a.effort, a.dueDate) -
          computePriorityScore(b.importance, b.urgency, b.impact, b.effort, b.dueDate);
      } else if (sortKey === 'dueDate') {
        const av = a.dueDate || '9999-99-99';
        const bv = b.dueDate || '9999-99-99';
        diff = av.localeCompare(bv);
      } else {
        diff = a[sortKey] - b[sortKey];
      }
      return sortAsc ? diff : -diff;
    });
  }, [tasks, showCompleted, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'dueDate');
    }
  };

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/60 text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="py-3 pl-4 pr-2 w-10">
                <span className="sr-only">Trạng thái</span>
              </th>
              <th className="py-3 px-3 min-w-[300px] sm:min-w-[380px] w-[42%]">Công việc</th>
              <th className="py-3 px-2.5 whitespace-nowrap">Ô ma trận</th>
              <th className="py-3 px-2 text-right whitespace-nowrap">
                <span className="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => toggleSort('importance')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    QT
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                  <HelpTip
                    title="Quan trọng (QT)"
                    body="Thang điểm 1–10 thể hiện mức độ đóng góp của việc này vào mục tiêu lớn của bạn."
                    align="right"
                  />
                </span>
              </th>
              <th className="py-3 px-3 text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => toggleSort('urgency')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    KC
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                  <HelpTip
                    title="Khẩn cấp (KC)"
                    body="Thang điểm 1–10 thể hiện áp lực về thời hạn. Điểm từ 6 trở lên là mức Khẩn cấp."
                    align="right"
                  />
                </span>
              </th>
              <th className="py-3 px-3 text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => toggleSort('score')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Điểm
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                  <HelpTip
                    title="Điểm ưu tiên (0–100)"
                    body="Tính tự động từ độ Quan trọng, Khẩn cấp, Ảnh hưởng, Độ khó và độ gấp của hạn chót."
                    align="right"
                  />
                </span>
              </th>
              <th className="py-3 px-3 text-right">
                <button
                  type="button"
                  onClick={() => toggleSort('estimatedMinutes')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Thời lượng
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 px-3">
                <button
                  type="button"
                  onClick={() => toggleSort('dueDate')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Hạn chót
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="py-3 pl-2 pr-4 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
            {visibleTasks.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                  Không có công việc nào khớp bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              visibleTasks.map((task) => {
                const isDone = task.status === 'completed';
                const qMeta = QUADRANTS[task.quadrant];
                const score = computePriorityScore(
                  task.importance,
                  task.urgency,
                  task.impact,
                  task.effort,
                  task.dueDate
                );
                const due = formatDueLabel(task.dueDate);
                const doneSub = task.subtasks.filter((s) => s.done).length;

                return (
                  <tr
                    key={task.id}
                    onClick={(e) => {
                      const target = e.target as HTMLElement | null;
                      if (target?.closest('button, a, input, select, textarea')) return;
                      onViewTask(task);
                    }}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3 pl-4 pr-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleComplete(task);
                        }}
                        aria-label={isDone ? 'Mở lại công việc' : 'Hoàn thành công việc'}
                        className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          isDone
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-slate-600'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                    <td className="py-3.5 px-3 min-w-[300px] sm:min-w-[380px]">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewTask(task);
                        }}
                        className={`w-full text-left font-medium leading-snug hover:underline cursor-pointer ${
                          isDone
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </button>
                      {(() => {
                        const catMeta = getCategoryMeta(categories, task.category);
                        return (
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            <span
                              className="inline-flex items-center gap-1 font-medium"
                              style={{ color: catMeta.colorHex }}
                            >
                              <CategoryIcon iconKey={catMeta.iconKey} className="w-3 h-3 shrink-0" />
                              {catMeta.label}
                            </span>
                            <span>·</span>
                            <span>{ENERGY_OPTIONS[task.energyLevel].shortLabel}</span>
                            {task.subtasks.length > 0 && <span>· {doneSub}/{task.subtasks.length} bước</span>}
                            {task.focusedMinutes > 0 && <span>· Đã làm {formatMinutesCompact(task.focusedMinutes)}</span>}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`text-xs font-semibold ${qMeta.textClass}`}>
                        {task.quadrant} · {qMeta.shortTitle}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {task.importance}/10
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {task.urgency}/10
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {score}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatDurationLabel(task.estimatedMinutes)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-xs tabular-nums">
                      {due ? (
                        <span
                          className={
                            due.state === 'overdue'
                              ? 'font-semibold text-[#C81E1E] dark:text-red-400'
                              : due.state === 'today' || due.state === 'soon'
                              ? 'font-medium text-[#B45309] dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }
                        >
                          {due.text}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-0.5">
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => onStartFocus(task)}
                            aria-label={`Tập trung ${task.title}`}
                            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`Sửa ${task.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task)}
                          aria-label={`Xóa ${task.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-[#C81E1E] hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
