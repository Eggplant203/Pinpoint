import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Calendar,
  Clock,
  Zap,
  Target,
  UserCheck,
  Repeat,
  Tag,
  Check,
  ArrowUpRight,
  Settings2,
} from 'lucide-react';
import {
  BOUNDS,
  ENERGY_OPTIONS,
  IMPORTANCE_LEVELS,
  QUADRANTS,
  RECURRENCE_LABELS,
  URGENCY_LEVELS,
  type CategoryMeta,
  type EnergyLevel,
  type QuadrantId,
  type RecurrenceType,
  type SubtaskItem,
  type TaskCategory,
  type TaskDraft,
  type TaskItem,
  computePriorityScore,
  deriveQuadrant,
  getImportanceInfo,
  getSuggestedDate,
  getUrgencyInfo,
  isQuickWin,
  suggestUrgencyFromDueDate,
} from '../types/matrix';
import { LiveMiniMatrix } from './LiveMiniMatrix';
import { playSoftTick } from '../utils/sound';
import { HelpTip } from './HelpTip';
import { EnergySegmentedControl } from './EnergySegmentedControl';
import { CategoryIcon } from './CategoryIcon';

interface TaskComposerModalProps {
  isOpen: boolean;
  editingTask: TaskItem | null;
  initialQuadrant?: QuadrantId;
  existingTasks: TaskItem[];
  categories: CategoryMeta[];
  soundEnabled: boolean;
  onOpenCategoryManager: () => void;
  onClose: () => void;
  onSave: (draft: TaskDraft, editingId: string | null) => Promise<void>;
}

const DURATION_PRESETS = [15, 30, 60];

export const TaskComposerModal: React.FC<TaskComposerModalProps> = ({
  isOpen,
  editingTask,
  initialQuadrant,
  existingTasks,
  categories,
  soundEnabled,
  onOpenCategoryManager,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [importance, setImportance] = useState(8);
  const [urgency, setUrgency] = useState(8);
  const [impact, setImpact] = useState(4);
  const [effort, setEffort] = useState(2);
  const [energyLevel, setEnergyLevel] = useState<EnergyLevel>('medium');
  const [category, setCategory] = useState<TaskCategory>('work');
  const [estimatedMinutes, setEstimatedMinutes] = useState(30);
  const [dueDate, setDueDate] = useState('');
  const [delegateTo, setDelegateTo] = useState('');
  const [recurrence, setRecurrence] = useState<RecurrenceType>('none');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [subtaskInput, setSubtaskInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setValidationError('');
    setTagInput('');
    setSubtaskInput('');
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setImportance(editingTask.importance);
      setUrgency(editingTask.urgency);
      setImpact(editingTask.impact);
      setEffort(editingTask.effort);
      setEnergyLevel(editingTask.energyLevel);
      setCategory(editingTask.category);
      setEstimatedMinutes(editingTask.estimatedMinutes);
      setDueDate(editingTask.dueDate);
      setDelegateTo(editingTask.delegateTo);
      setRecurrence(editingTask.recurrence);
      setTags(editingTask.tags);
      setSubtasks(editingTask.subtasks);
    } else {
      const coords = initialQuadrant
        ? QUADRANTS[initialQuadrant].defaultCoords
        : { importance: 8, urgency: 7 };
      setTitle('');
      setDescription('');
      setImportance(coords.importance);
      setUrgency(coords.urgency);
      setImpact(initialQuadrant === 'Q1' || initialQuadrant === 'Q2' ? 4 : 2);
      setEffort(2);
      setEnergyLevel(initialQuadrant === 'Q1' || initialQuadrant === 'Q2' ? 'high' : 'low');
      setCategory(categories[0]?.id || 'work');
      setEstimatedMinutes(30);
      setDueDate(initialQuadrant === 'Q1' ? getSuggestedDate(0) : '');
      setDelegateTo('');
      setRecurrence('none');
      setTags([]);
      setSubtasks([]);
    }
  }, [isOpen, editingTask, initialQuadrant]);

  useEffect(() => {
    if (!categories.some((c) => c.id === category) && categories[0]) {
      setCategory(categories[0].id);
    }
  }, [categories, category]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const quadrant = deriveQuadrant(importance, urgency);
  const qMeta = QUADRANTS[quadrant];
  const impInfo = getImportanceInfo(importance);
  const urgInfo = getUrgencyInfo(urgency);
  const priorityScore = computePriorityScore(importance, urgency, impact, effort, dueDate);
  const quickWin = isQuickWin(impact, effort, estimatedMinutes);
  const suggestedUrgency = suggestUrgencyFromDueDate(dueDate);

  const handleAddTag = () => {
    const clean = tagInput.trim().slice(0, BOUNDS.TAG_MAX_LEN);
    if (!clean) return;
    if (tags.length >= BOUNDS.TAGS_MAX_COUNT || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags([...tags, clean]);
    setTagInput('');
    playSoftTick(soundEnabled);
  };

  const handleAddSubtask = () => {
    const clean = subtaskInput.trim().slice(0, BOUNDS.SUBTASK_TITLE_MAX);
    if (!clean || subtasks.length >= BOUNDS.SUBTASKS_MAX_COUNT) return;
    setSubtasks([
      ...subtasks,
      { id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, title: clean, done: false },
    ]);
    setSubtaskInput('');
    playSoftTick(soundEnabled);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError('Hãy nhập tên công việc trước khi lưu.');
      return;
    }
    setSaving(true);
    setValidationError('');
    try {
      await onSave(
        {
          title: trimmed,
          description,
          importance,
          urgency,
          impact,
          effort,
          energyLevel,
          category,
          estimatedMinutes,
          dueDate,
          delegateTo,
          recurrence,
          tags,
          subtasks,
        },
        editingTask ? editingTask.id : null
      );
      onClose();
    } catch {
      setValidationError('Không thể lưu công việc. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-composer-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="task-composer-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingTask ? 'Chỉnh sửa công việc' : 'Thêm công việc mới vào ma trận'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Điều chỉnh mức độ quan trọng và khẩn cấp để xem vị trí ghim trực tiếp bên phải
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two-column body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left column: Detailed fields */}
          <div className="lg:col-span-7 p-6 space-y-6 lg:border-r border-slate-200 dark:border-slate-800">
            {/* Title */}
            <div>
              <label
                htmlFor="task-title-input"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Tên công việc <span className="text-[#C81E1E]">*</span>
              </label>
              <input
                id="task-title-input"
                type="text"
                maxLength={BOUNDS.TITLE_MAX}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (validationError) setValidationError('');
                }}
                placeholder="Ví dụ: Hoàn thiện kế hoạch ra mắt sản phẩm..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-white/20 focus:border-slate-400 dark:focus:border-slate-500 text-sm"
              />
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs text-[#C81E1E]">{validationError}</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {title.length}/{BOUNDS.TITLE_MAX}
                </span>
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="task-desc-input"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Ghi chú chi tiết
              </label>
              <textarea
                id="task-desc-input"
                rows={2}
                maxLength={BOUNDS.DESC_MAX}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mục tiêu cần đạt, bối cảnh hoặc tài liệu liên quan..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-white/20 text-sm resize-y"
              />
            </div>

            {/* Quick Category & Energy */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Lĩnh vực
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCategoryManager}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    Tùy chỉnh
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {categories.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-all whitespace-nowrap truncate cursor-pointer ${
                          active
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                        }`}
                        style={
                          active
                            ? { backgroundColor: cat.colorHex }
                            : undefined
                        }
                      >
                        <CategoryIcon
                          iconKey={cat.iconKey}
                          className="w-3.5 h-3.5 shrink-0"
                          color={active ? '#FFFFFF' : cat.colorHex}
                        />
                        <span className="truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 mb-2">
                  <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Sức tập trung cần dùng
                  <HelpTip
                    title="Chức năng này dùng để làm gì?"
                    body="Giúp bạn phân loại việc nào làm nhanh lúc mệt (Việc nhẹ), việc nào làm bình thường (Vừa sức) hay việc nào cần yên tĩnh cao độ (Tập trung cao)."
                    align="right"
                  />
                </span>
                <EnergySegmentedControl
                  value={energyLevel}
                  onChange={(val) => {
                    if (val !== 'all') setEnergyLevel(val);
                  }}
                  showCaption
                  size="md"
                />
              </div>
            </div>

            {/* Duration & Deadline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="task-duration-input"
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                  Ước lượng thời gian
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {DURATION_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setEstimatedMinutes(m)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-mono tabular-nums border transition-colors cursor-pointer ${
                        estimatedMinutes === m
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {m >= 60 ? `${m / 60}g` : `${m}p`}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setEstimatedMinutes(0)}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      estimatedMinutes <= 0
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                    }`}
                  >
                    Chưa biết
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="task-duration-input"
                    type="number"
                    min={5}
                    max={BOUNDS.EST_MAX}
                    value={estimatedMinutes > 0 ? estimatedMinutes : ''}
                    placeholder="Tự nhập"
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setEstimatedMinutes(0);
                        return;
                      }
                      const num = Math.round(Number(raw));
                      setEstimatedMinutes(Number.isFinite(num) && num > 0 ? Math.min(BOUNDS.EST_MAX, num) : 0);
                    }}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:font-sans placeholder:text-xs placeholder:text-slate-400"
                  />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {estimatedMinutes <= 0 ? 'Chưa xác định thời gian' : 'phút (5–480)'}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="task-duedate-input"
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 mb-2"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  Hạn chót
                </label>
                <div className="flex items-center gap-1.5 mb-2">
                  {[
                    { label: 'Hôm nay', days: 0 },
                    { label: 'Ngày mai', days: 1 },
                    { label: '+7 ngày', days: 7 },
                  ].map((preset) => {
                    const target = getSuggestedDate(preset.days);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setDueDate(target)}
                        className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                          dueDate === target
                            ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  {dueDate && (
                    <button
                      type="button"
                      onClick={() => setDueDate('')}
                      className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-1.5 cursor-pointer"
                    >
                      Xóa
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  <div className="relative">
                    {!dueDate && (
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        Chọn ngày cụ thể...
                      </span>
                    )}
                    <input
                      id="task-duedate-input"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      aria-label="Chọn ngày hạn chót cụ thể"
                      className={`w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-mono cursor-pointer hover:border-slate-400 dark:hover:border-slate-500 transition-colors ${
                        dueDate ? 'text-slate-900 dark:text-slate-100' : 'text-transparent focus:text-slate-900 dark:focus:text-slate-100'
                      }`}
                    />
                  </div>
                </div>
                {suggestedUrgency !== null && Math.abs(suggestedUrgency - urgency) >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrgency(suggestedUrgency);
                      playSoftTick(soundEnabled);
                    }}
                    className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#B45309] dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    Đồng bộ mức khẩn cấp theo hạn chót: {suggestedUrgency}/10
                  </button>
                )}
              </div>
            </div>

            {/* Impact & Effort evaluation */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                    <Target className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Mức độ ảnh hưởng
                    <HelpTip
                      title="Mức độ ảnh hưởng (1–5)"
                      body="Nếu làm xong việc này, kết quả hoặc lợi ích mang lại lớn đến đâu? Điểm 5 là tác động rất lớn."
                      align="left"
                    />
                  </span>
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {impact}/5
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setImpact(v)}
                      className={`py-2 rounded-md text-xs font-mono font-medium border transition-colors cursor-pointer ${
                        v <= impact
                          ? 'bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 border-[#047857] dark:border-emerald-500'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                    Độ phức tạp / Nỗ lực
                    <HelpTip
                      title="Độ phức tạp / Nỗ lực (1–5)"
                      body="1 là việc rất đơn giản, làm nhanh. 5 là việc khó, tốn nhiều công sức. Nếu Ảnh hưởng ≥ 4 và Nỗ lực ≤ 2 sẽ thành Thắng nhanh."
                      align="right"
                    />
                  </span>
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {effort}/5
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setEffort(v)}
                      className={`py-2 rounded-md text-xs font-mono font-medium border transition-colors cursor-pointer ${
                        v <= effort
                          ? 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Delegate & Recurrence */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  htmlFor="task-delegate-input"
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                  Người phụ trách / Ủy quyền
                </label>
                <input
                  id="task-delegate-input"
                  type="text"
                  maxLength={BOUNDS.DELEGATE_MAX}
                  value={delegateTo}
                  onChange={(e) => setDelegateTo(e.target.value)}
                  placeholder={quadrant === 'Q3' ? 'Gợi ý điền tên người nhận bàn giao' : 'Tùy chọn'}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div>
                <label
                  htmlFor="task-recurrence-select"
                  className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  <Repeat className="w-3.5 h-3.5 text-slate-500" />
                  Chu kỳ lặp lại
                </label>
                <select
                  id="task-recurrence-select"
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as RecurrenceType)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(RECURRENCE_LABELS) as RecurrenceType[]).map((key) => (
                    <option key={key} value={key}>
                      {RECURRENCE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Subtasks checklist */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Các bước nhỏ cần làm
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {subtasks.length}/{BOUNDS.SUBTASKS_MAX_COUNT}
                </span>
              </div>
              <div className="flex gap-2 mb-2.5">
                <input
                  type="text"
                  maxLength={BOUNDS.SUBTASK_TITLE_MAX}
                  value={subtaskInput}
                  onChange={(e) => setSubtaskInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="Thêm bước con rồi nhấn Enter..."
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddSubtask}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  Thêm
                </button>
              </div>
              {subtasks.length > 0 && (
                <ul className="space-y-1.5">
                  {subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSubtasks(
                            subtasks.map((item) =>
                              item.id === st.id ? { ...item, done: !item.done } : item
                            )
                          )
                        }
                        aria-label={`Đánh dấu ${st.title}`}
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          st.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {st.done && <Check className="w-3 h-3" />}
                      </button>
                      <span
                        className={`flex-1 text-sm ${
                          st.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {st.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSubtasks(subtasks.filter((item) => item.id !== st.id))}
                        aria-label={`Xóa bước ${st.title}`}
                        className="text-slate-400 hover:text-[#C81E1E] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Tags */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200">
                  <Tag className="w-3.5 h-3.5 text-slate-500" />
                  Nhãn từ khóa
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {tags.length}/{BOUNDS.TAGS_MAX_COUNT}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={BOUNDS.TAG_MAX_LEN}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="Ví dụ: khách hàng, họp sáng..."
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                >
                  Thêm nhãn
                </button>
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2">
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTags(tags.filter((t) => t !== tag))}
                      className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-[#C81E1E] cursor-pointer"
                      title="Bấm để bỏ nhãn"
                    >
                      <span>#{tag}</span>
                      <X className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column: LIVE Eisenhower Matrix Placement Studio */}
          <div className="lg:col-span-5 p-6 bg-slate-50/75 dark:bg-[#0D1320] flex flex-col gap-5">
            {/* Live destination summary */}
            <div className={`rounded-xl p-4 border transition-colors ${qMeta.bgClass} ${qMeta.borderClass}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={`text-xs font-medium ${qMeta.softTextClass}`}>
                    Vị trí trên ma trận
                  </p>
                  <h3 className={`font-display text-lg font-semibold mt-0.5 ${qMeta.textClass}`}>
                    {quadrant} · {qMeta.shortTitle}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {qMeta.fullLabel}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Điểm ưu tiên
                    <HelpTip
                      title="Điểm ưu tiên (0–100)"
                      body="Tự động tổng hợp từ Quan trọng, Khẩn cấp, Ảnh hưởng, Nỗ lực và Hạn chót để giúp bạn xếp thứ tự làm việc."
                      align="right"
                    />
                  </span>
                  <span className={`block font-display text-2xl font-bold tabular-nums ${qMeta.textClass}`}>
                    {priorityScore}
                  </span>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 leading-relaxed">
                {qMeta.advice}
              </p>
              {quickWin && (
                <p className="text-xs font-semibold text-[#047857] dark:text-emerald-400 mt-2">
                  Gợi ý: Thắng nhanh (tác động cao, tốn ít sức dưới 60 phút)
                </p>
              )}
            </div>

            {/* Importance 1-10 slider + 5 level buttons */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="slider-importance"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Mức độ Quan trọng
                </label>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {impInfo.label} · <strong className="font-mono">{importance}/10</strong>
                </span>
              </div>
              <input
                id="slider-importance"
                type="range"
                min={1}
                max={10}
                step={1}
                value={importance}
                onChange={(e) => setImportance(Number(e.target.value))}
                className="matrix-slider w-full text-[#047857] dark:text-emerald-400 bg-slate-200 dark:bg-slate-700"
              />
              <div className="grid grid-cols-5 gap-1">
                {IMPORTANCE_LEVELS.map((lv) => {
                  const isActive = impInfo.level === lv.level;
                  return (
                    <button
                      key={lv.level}
                      type="button"
                      onClick={() => {
                        setImportance(lv.range[1] - 1 === lv.range[0] ? lv.range[1] : lv.range[0]);
                        playSoftTick(soundEnabled);
                      }}
                      title={lv.description}
                      className={`px-1 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                        isActive
                          ? 'bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950'
                          : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      Mức {lv.level}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {impInfo.description}
              </p>
            </div>

            {/* Urgency 1-10 slider + 5 level buttons */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <label
                  htmlFor="slider-urgency"
                  className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  Mức độ Khẩn cấp
                </label>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                  {urgInfo.label} · <strong className="font-mono">{urgency}/10</strong>
                </span>
              </div>
              <input
                id="slider-urgency"
                type="range"
                min={1}
                max={10}
                step={1}
                value={urgency}
                onChange={(e) => setUrgency(Number(e.target.value))}
                className="matrix-slider w-full text-[#C81E1E] dark:text-red-400 bg-slate-200 dark:bg-slate-700"
              />
              <div className="grid grid-cols-5 gap-1">
                {URGENCY_LEVELS.map((lv) => {
                  const isActive = urgInfo.level === lv.level;
                  return (
                    <button
                      key={lv.level}
                      type="button"
                      onClick={() => {
                        setUrgency(lv.range[1]);
                        playSoftTick(soundEnabled);
                      }}
                      title={lv.description}
                      className={`px-1 py-1.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                        isActive
                          ? 'bg-[#C81E1E] dark:bg-red-500 text-white dark:text-slate-950'
                          : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-red-400'
                      }`}
                    >
                      Mức {lv.level}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {urgInfo.description}
              </p>
            </div>

            {/* Interactive Live Mini-Matrix */}
            <LiveMiniMatrix
              importance={importance}
              urgency={urgency}
              existingTasks={existingTasks}
              editingTaskId={editingTask?.id}
              draftTitle={title}
              onChangeCoords={(nextImp, nextUrg) => {
                setImportance(nextImp);
                setUrgency(nextUrg);
              }}
            />
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Nhấn <kbd className="font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">Esc</kbd> để đóng
          </span>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-opacity cursor-pointer whitespace-nowrap disabled:opacity-60 ${qMeta.buttonBgClass}`}
            >
              {saving
                ? 'Đang lưu...'
                : editingTask
                ? 'Cập nhật trên ma trận'
                : `Ghim vào ${quadrant} · ${qMeta.shortTitle}`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
