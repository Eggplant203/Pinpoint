import React, { useEffect, useState } from 'react';
import { Trash2, RotateCcw, X, AlertTriangle } from 'lucide-react';
import {
  QUADRANTS,
  type CategoryMeta,
  type TaskItem,
  formatDurationLabel,
} from '../types/matrix';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

interface TrashModalProps {
  isOpen: boolean;
  trashedTasks: TaskItem[];
  categories: CategoryMeta[];
  onClose: () => void;
  onRestoreTask: (task: TaskItem) => void;
  onDeleteForever: (task: TaskItem) => void;
  onEmptyTrash: () => void;
}

export const TrashModal: React.FC<TrashModalProps> = ({
  isOpen,
  trashedTasks,
  categories,
  onClose,
  onRestoreTask,
  onDeleteForever,
  onEmptyTrash,
}) => {
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmEmpty(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmEmpty) setConfirmEmpty(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, confirmEmpty, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trash-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[85vh] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-bubble-pop">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-950/40 text-[#C81E1E] dark:text-red-400 flex items-center justify-center shrink-0">
              <Trash2 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2
                id="trash-modal-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-white leading-tight"
              >
                Thùng rác
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                {trashedTasks.length > 0
                  ? `${trashedTasks.length} công việc đã xóa`
                  : 'Chưa có công việc nào trong thùng rác'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thùng rác"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          {trashedTasks.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 flex items-center justify-center mx-auto">
                <Trash2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Thùng rác đang trống
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                Các công việc bạn xóa sẽ được tạm giữ ở đây để có thể khôi phục bất cứ lúc nào.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {trashedTasks.map((task) => {
                const qMeta = QUADRANTS[task.quadrant] ?? QUADRANTS.Q2;
                const catMeta = getCategoryMeta(categories, task.category);
                return (
                  <li
                    key={task.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {task.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                        <span className={`font-semibold ${qMeta.textClass}`}>
                          {task.quadrant}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: catMeta.colorHex }}
                        >
                          <CategoryIcon iconKey={catMeta.iconKey} className="w-3 h-3 shrink-0" />
                          {catMeta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDurationLabel(task.estimatedMinutes)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRestoreTask(task)}
                        title="Khôi phục công việc"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 text-[#065F46] dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100/80 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Khôi phục
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteForever(task)}
                        aria-label={`Xóa vĩnh viễn ${task.title}`}
                        title="Xóa vĩnh viễn"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81E1E] hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        {trashedTasks.length > 0 && (
          <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 shrink-0">
            {confirmEmpty ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C81E1E] dark:text-red-400">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Xóa vĩnh viễn {trashedTasks.length} công việc? Không thể hoàn tác.
                </p>
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmEmpty(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmEmpty(false);
                      onEmptyTrash();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Xác nhận dọn dẹp
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Dọn dẹp sẽ xóa vĩnh viễn mọi mục trong thùng rác.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/35 text-[#C81E1E] dark:text-red-400 text-xs font-semibold hover:bg-red-100/80 dark:hover:bg-red-950/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Dọn dẹp
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
