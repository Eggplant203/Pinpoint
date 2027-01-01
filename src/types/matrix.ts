export type QuadrantId = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type EnergyLevel = 'low' | 'medium' | 'high';
export type TaskCategory = string;
export type CategoryIconKey =
  | 'briefcase'
  | 'folder'
  | 'book'
  | 'heart'
  | 'wallet'
  | 'user'
  | 'home'
  | 'dumbbell'
  | 'code'
  | 'palette'
  | 'shopping'
  | 'plane'
  | 'music'
  | 'star'
  | 'coffee'
  | 'utensils'
  | 'car'
  | 'graduation'
  | 'laptop'
  | 'camera'
  | 'gamepad'
  | 'paw'
  | 'leaf'
  | 'sun'
  | 'flame'
  | 'zap'
  | 'target'
  | 'trophy'
  | 'shield'
  | 'lightbulb'
  | 'globe'
  | 'gift'
  | 'mail'
  | 'phone'
  | 'calendar'
  | 'wrench';

export interface CategoryMeta {
  id: string;
  label: string;
  colorHex: string;
  iconKey: CategoryIconKey;
  isDefault?: boolean;
}
export type TaskStatus = 'active' | 'completed' | 'archived';
export type RecurrenceType = 'none' | 'daily' | 'weekly' | 'monthly';
export type MatrixViewMode = 'grid' | 'plane' | 'list' | 'analytics' | 'achievements';
export type ThemeMode = 'light' | 'dark';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  importance: number; // 1-10
  urgency: number; // 1-10
  quadrant: QuadrantId;
  impact: number; // 1-5
  effort: number; // 1-5
  energyLevel: EnergyLevel;
  category: TaskCategory;
  estimatedMinutes: number; // 0 = chưa biết, 5-480 phút
  focusedMinutes: number; // 0-10000
  dueDate: string; // YYYY-MM-DD or ''
  delegateTo: string;
  recurrence: RecurrenceType;
  tags: string[];
  subtasks: SubtaskItem[];
  status: TaskStatus;
  completedAt: string; // ISO string or ''
  createdAtMs: number;
  updatedAtMs: number;
}

export interface TaskDraft {
  title: string;
  description: string;
  importance: number;
  urgency: number;
  impact: number;
  effort: number;
  energyLevel: EnergyLevel;
  category: TaskCategory;
  estimatedMinutes: number;
  dueDate: string;
  delegateTo: string;
  recurrence: RecurrenceType;
  tags: string[];
  subtasks: SubtaskItem[];
}

export interface FocusSessionRecord {
  id: string;
  ownerId: string;
  taskId: string;
  taskTitle: string;
  quadrant: QuadrantId;
  durationMinutes: number;
  dateKey: string;
  completedAtMs: number;
}

export interface UserPreferences {
  ownerId: string;
  displayName: string;
  theme: ThemeMode;
  soundEnabled: boolean;
  dailyFocusGoalMinutes: number;
  defaultPomodoroMinutes: number;
  sampleSeeded: boolean;
}

// Validation bounds synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BOUNDS = {
  TITLE_MAX: 140,
  DESC_MAX: 1500,
  DELEGATE_MAX: 80,
  DUE_DATE_MAX: 32,
  TAG_MAX_LEN: 32,
  TAGS_MAX_COUNT: 8,
  SUBTASK_TITLE_MAX: 160,
  SUBTASKS_MAX_COUNT: 20,
  EST_MIN: 0,
  EST_MAX: 480,
  FOCUSED_MAX: 10000,
  SESSION_MIN: 1,
  SESSION_MAX: 240,
  GOAL_MIN: 15,
  GOAL_MAX: 600,
  POMO_MIN: 5,
  POMO_MAX: 120,
} as const;

export function deriveQuadrant(importance: number, urgency: number): QuadrantId {
  if (importance >= 6 && urgency >= 6) return 'Q1';
  if (importance >= 6 && urgency < 6) return 'Q2';
  if (importance < 6 && urgency >= 6) return 'Q3';
  return 'Q4';
}

export interface QuadrantMeta {
  id: QuadrantId;
  shortTitle: string;
  actionLabel: string;
  fullLabel: string;
  subtitle: string;
  advice: string;
  idealShare: number; // % target for balanced life
  hex: string;
  hexDark: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  softTextClass: string;
  buttonBgClass: string;
  dotClass: string;
  defaultCoords: { importance: number; urgency: number };
}

export const QUADRANTS: Record<QuadrantId, QuadrantMeta> = {
  Q1: {
    id: 'Q1',
    shortTitle: 'Làm ngay',
    actionLabel: 'Giải quyết ngay',
    fullLabel: 'Quan trọng & Khẩn cấp',
    subtitle: 'Ưu tiên số 1 · Tác động lớn, hạn gấp',
    advice: 'Tập trung dứt điểm ngay hôm nay để giải tỏa áp lực và tránh khủng hoảng dây chuyền.',
    idealShare: 20,
    hex: '#C81E1E',
    hexDark: '#F87171',
    bgClass: 'bg-[#FEF2F2]/75 dark:bg-[#2A1013]/65',
    borderClass: 'border-[#FECACA] dark:border-[#7F1D1D]/70',
    textClass: 'text-[#991B1B] dark:text-[#FCA5A5]',
    softTextClass: 'text-[#B91C1C]/80 dark:text-[#FCA5A5]/80',
    buttonBgClass: 'bg-[#C81E1E] hover:bg-[#991B1B] text-white',
    dotClass: 'bg-[#C81E1E] dark:bg-[#F87171]',
    defaultCoords: { importance: 9, urgency: 9 },
  },
  Q2: {
    id: 'Q2',
    shortTitle: 'Lên lịch',
    actionLabel: 'Đầu tư sâu',
    fullLabel: 'Quan trọng & Không khẩn cấp',
    subtitle: 'Vùng tăng trưởng · Tạo giá trị dài hạn',
    advice: 'Đặt lịch khung giờ cố định trong tuần. Làm tốt ô này giúp giảm hẳn việc rơi vào Q1.',
    idealShare: 60,
    hex: '#047857',
    hexDark: '#34D399',
    bgClass: 'bg-[#ECFDF5]/75 dark:bg-[#0A251D]/65',
    borderClass: 'border-[#A7F3D0] dark:border-[#065F46]/70',
    textClass: 'text-[#065F46] dark:text-[#6EE7B7]',
    softTextClass: 'text-[#047857]/80 dark:text-[#6EE7B7]/80',
    buttonBgClass: 'bg-[#047857] hover:bg-[#065F46] text-white',
    dotClass: 'bg-[#047857] dark:bg-[#34D399]',
    defaultCoords: { importance: 8, urgency: 3 },
  },
  Q3: {
    id: 'Q3',
    shortTitle: 'Ủy quyền',
    actionLabel: 'Giao / Xử lý nhanh',
    fullLabel: 'Không quan trọng & Khẩn cấp',
    subtitle: 'Việc phát sinh · Có thể nhờ hoặc gom nhóm',
    advice: 'Ủy quyền cho người phù hợp, tự động hóa, hoặc gom xử lý nhanh trong một khung giờ cuối ngày.',
    idealShare: 15,
    hex: '#B45309',
    hexDark: '#FBBF24',
    bgClass: 'bg-[#FFFBEB]/80 dark:bg-[#2B1B07]/65',
    borderClass: 'border-[#FDE68A] dark:border-[#78350F]/70',
    textClass: 'text-[#92400E] dark:text-[#FCD34D]',
    softTextClass: 'text-[#B45309]/80 dark:text-[#FCD34D]/80',
    buttonBgClass: 'bg-[#B45309] hover:bg-[#92400E] text-white',
    dotClass: 'bg-[#B45309] dark:bg-[#FBBF24]',
    defaultCoords: { importance: 3, urgency: 8 },
  },
  Q4: {
    id: 'Q4',
    shortTitle: 'Để sau',
    actionLabel: 'Tinh giản / Loại bỏ',
    fullLabel: 'Không quan trọng & Không khẩn cấp',
    subtitle: 'Ít đòn bẩy · Cân nhắc cắt giảm',
    advice: 'Nếu không thực sự mang lại niềm vui nghỉ ngơi hay lợi ích thiết thực, hãy mạnh dạn loại bỏ.',
    idealShare: 5,
    hex: '#475569',
    hexDark: '#94A3B8',
    bgClass: 'bg-[#F1F5F9]/85 dark:bg-[#141C2B]/75',
    borderClass: 'border-[#CBD5E1] dark:border-[#334155]/80',
    textClass: 'text-[#334155] dark:text-[#CBD5E1]',
    softTextClass: 'text-[#475569]/80 dark:text-[#94A3B8]',
    buttonBgClass: 'bg-[#334155] hover:bg-[#1E293B] text-white',
    dotClass: 'bg-[#475569] dark:bg-[#94A3B8]',
    defaultCoords: { importance: 2, urgency: 2 },
  },
};

export const QUADRANT_ORDER: QuadrantId[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export interface LevelInfo {
  level: number; // 1..5
  label: string;
  range: [number, number];
  description: string;
}

export const IMPORTANCE_LEVELS: LevelInfo[] = [
  { level: 1, label: 'Rất thấp', range: [1, 2], description: 'Hầu như không ảnh hưởng mục tiêu' },
  { level: 2, label: 'Nhẹ', range: [3, 4], description: 'Có lợi ích nhỏ, tùy chọn làm thêm' },
  { level: 3, label: 'Trung bình', range: [5, 6], description: 'Đáng chú ý nhưng cân nhắc nguồn lực' },
  { level: 4, label: 'Cao', range: [7, 8], description: 'Góp phần trực tiếp vào kết quả chính' },
  { level: 5, label: 'Tối quan trọng', range: [9, 10], description: 'Quyết định thành bại hoặc giá trị cốt lõi' },
];

export const URGENCY_LEVELS: LevelInfo[] = [
  { level: 1, label: 'Thong thả', range: [1, 2], description: 'Không có áp lực thời gian cụ thể' },
  { level: 2, label: 'Dài hạn', range: [3, 4], description: 'Có thể lên lịch trong vài tuần tới' },
  { level: 3, label: 'Sắp tới', range: [5, 6], description: 'Cần chuẩn bị trong vài ngày tới' },
  { level: 4, label: 'Gấp', range: [7, 8], description: 'Cần xử lý trong hôm nay hoặc ngày mai' },
  { level: 5, label: 'Tức thời', range: [9, 10], description: 'Cần hành động ngay lập tức để kịp hạn' },
];

export function getImportanceInfo(value: number): LevelInfo {
  const clamped = Math.max(1, Math.min(10, Math.round(value)));
  return IMPORTANCE_LEVELS[Math.floor((clamped - 1) / 2)];
}

export function getUrgencyInfo(value: number): LevelInfo {
  const clamped = Math.max(1, Math.min(10, Math.round(value)));
  return URGENCY_LEVELS[Math.floor((clamped - 1) / 2)];
}

export function getSubLevel5(value: number): number {
  const clamped = Math.max(1, Math.min(10, Math.round(value)));
  return Math.floor((clamped - 1) / 2) + 1;
}

export const CATEGORIES: Record<string, { label: string; colorHex: string; iconKey: CategoryIconKey }> = {
  work: { label: 'Công việc', colorHex: '#2563EB', iconKey: 'briefcase' },
  project: { label: 'Dự án', colorHex: '#7C3AED', iconKey: 'folder' },
  study: { label: 'Học tập', colorHex: '#0891B2', iconKey: 'book' },
  health: { label: 'Sức khỏe', colorHex: '#059669', iconKey: 'heart' },
  finance: { label: 'Tài chính', colorHex: '#D97706', iconKey: 'wallet' },
  personal: { label: 'Cá nhân', colorHex: '#64748B', iconKey: 'user' },
};

export const ENERGY_OPTIONS: Record<
  EnergyLevel,
  { label: string; shortLabel: string; compactLabel: string; hint: string }
> = {
  low: {
    label: 'Việc nhẹ (ít tốn sức)',
    shortLabel: 'Việc nhẹ',
    compactLabel: 'Nhẹ',
    hint: 'Làm nhanh được ngay cả khi mệt, không cần suy nghĩ nhiều (VD: trả lời tin nhắn, gửi giấy tờ).',
  },
  medium: {
    label: 'Vừa sức',
    shortLabel: 'Vừa sức',
    compactLabel: 'Vừa',
    hint: 'Cần tỉnh táo bình thường và làm theo từng bước (VD: tổng hợp báo cáo, họp nhóm).',
  },
  high: {
    label: 'Tập trung cao',
    shortLabel: 'Tập trung cao',
    compactLabel: 'Cao',
    hint: 'Cần không gian yên tĩnh và đầu óc sắc bén để làm sâu (VD: lập kế hoạch, giải quyết việc khó).',
  },
};

export const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  none: 'Không lặp lại',
  daily: 'Hàng ngày',
  weekly: 'Hàng tuần',
  monthly: 'Hàng tháng',
};

export function computePriorityScore(
  importance: number,
  urgency: number,
  impact: number,
  effort: number,
  dueDate: string
): number {
  // Weighted multi-criteria score on 0..100 scale
  const impNorm = importance / 10; // 42%
  const urgNorm = urgency / 10; // 30%
  const impactNorm = impact / 5; // 18%
  const easeNorm = (6 - effort) / 5; // 10% (lower effort = higher quick-win leverage)

  let deadlineBonus = 0;
  const days = getDaysUntilDue(dueDate);
  if (days !== null) {
    if (days < 0) deadlineBonus = 10;
    else if (days === 0) deadlineBonus = 8;
    else if (days === 1) deadlineBonus = 5;
    else if (days <= 3) deadlineBonus = 2;
  }

  const raw = (impNorm * 42 + urgNorm * 30 + impactNorm * 18 + easeNorm * 10) + deadlineBonus;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function isQuickWin(impact: number, effort: number, estimatedMinutes: number): boolean {
  return estimatedMinutes > 0 && impact >= 4 && effort <= 2 && estimatedMinutes <= 60;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntilDue(dueDate: string): number | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86400000);
}

export function formatDueLabel(dueDate: string): { text: string; state: 'overdue' | 'today' | 'soon' | 'normal' } | null {
  const days = getDaysUntilDue(dueDate);
  if (days === null) return null;
  if (days < 0) return { text: `Trễ ${Math.abs(days)} ngày`, state: 'overdue' };
  if (days === 0) return { text: 'Hôm nay', state: 'today' };
  if (days === 1) return { text: 'Ngày mai', state: 'soon' };
  if (days <= 3) return { text: `Còn ${days} ngày`, state: 'soon' };
  const [, m, d] = dueDate.split('-');
  return { text: `${d}/${m}`, state: 'normal' };
}

export function formatMinutesCompact(minutes: number): string {
  if (minutes < 60) return `${minutes}p`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}g` : `${h}g ${m}p`;
}

export function formatDurationLabel(minutes: number): string {
  if (minutes <= 0) return 'Chưa rõ';
  return formatMinutesCompact(minutes);
}

export function suggestUrgencyFromDueDate(dueDate: string): number | null {
  const days = getDaysUntilDue(dueDate);
  if (days === null) return null;
  if (days <= 0) return 10;
  if (days === 1) return 9;
  if (days <= 2) return 8;
  if (days <= 4) return 6;
  if (days <= 7) return 5;
  if (days <= 14) return 3;
  return 2;
}

export function getSuggestedDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
