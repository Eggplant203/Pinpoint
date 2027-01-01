import {
  type FocusSessionRecord,
  type TaskItem,
  computePriorityScore,
  isQuickWin,
} from '../types/matrix';

export type AchievementCategory = 'quest' | 'focus' | 'habit' | 'secret';
export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  secretClue?: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  xpReward: number;
  target: number;
  current: number;
  unit: string;
  unlocked: boolean;
  iconKey:
    | 'trophy'
    | 'flame'
    | 'zap'
    | 'shield'
    | 'target'
    | 'compass'
    | 'clock'
    | 'moon'
    | 'sun'
    | 'calendar'
    | 'crown'
    | 'star'
    | 'sparkles'
    | 'sword'
    | 'rocket'
    | 'heart'
    | 'award'
    | 'gem';
}

export const RARITY_META: Record<
  AchievementRarity,
  { label: string; dotClass: string; textClass: string; borderClass: string }
> = {
  common: {
    label: 'Thường',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-500 dark:text-slate-400',
    borderClass: 'border-slate-200 dark:border-slate-800',
  },
  rare: {
    label: 'Hiếm',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-300',
    borderClass: 'border-sky-200 dark:border-sky-900/70',
  },
  epic: {
    label: 'Sử thi',
    dotClass: 'bg-violet-500',
    textClass: 'text-violet-700 dark:text-violet-300',
    borderClass: 'border-violet-200 dark:border-violet-900/70',
  },
  legendary: {
    label: 'Huyền thoại',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-300 dark:border-amber-800/80',
  },
};

export const CATEGORY_LABELS: Record<'all' | AchievementCategory, string> = {
  all: 'Tất cả',
  quest: 'Chiến công',
  focus: 'Tập trung',
  habit: 'Thói quen',
  secret: 'Bí ẩn',
};

const RANK_TITLES: { minLevel: number; title: string }[] = [
  { minLevel: 1, title: 'Người mới khởi hành' },
  { minLevel: 2, title: 'Kẻ săn việc nhanh' },
  { minLevel: 3, title: 'Học việc tập trung' },
  { minLevel: 4, title: 'Chiến binh thời gian' },
  { minLevel: 5, title: 'Kỹ sư ưu tiên' },
  { minLevel: 6, title: 'Bậc thầy ma trận' },
  { minLevel: 7, title: 'Kiến trúc sư sâu lắng' },
  { minLevel: 8, title: 'Nhà du hành năng suất' },
  { minLevel: 9, title: 'Huyền thoại kỷ luật' },
  { minLevel: 10, title: 'Đỉnh cao Pinpoint' },
];

function toLocalDateKey(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCompletedTimestamp(task: TaskItem): number | null {
  if (task.completedAt) {
    const parsed = Date.parse(task.completedAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Number.isFinite(task.updatedAtMs) ? task.updatedAtMs : null;
}

function getActiveDateKeys(tasks: TaskItem[], sessions: FocusSessionRecord[]): string[] {
  const days = new Set<string>();
  tasks
    .filter((t) => t.status === 'completed')
    .forEach((t) => {
      const ts = getCompletedTimestamp(t);
      if (ts !== null) days.add(toLocalDateKey(ts));
    });
  sessions.forEach((s) => {
    if (s.dateKey && /^\d{4}-\d{2}-\d{2}$/.test(s.dateKey)) {
      days.add(s.dateKey);
    }
  });
  return Array.from(days).sort();
}

export function computeStreakDays(tasks: TaskItem[], sessions: FocusSessionRecord[]): number {
  const sorted = getActiveDateKeys(tasks, sessions);
  if (sorted.length === 0) return 0;

  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = Date.parse(`${sorted[i - 1]}T00:00:00`);
    const curr = Date.parse(`${sorted[i]}T00:00:00`);
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  return best;
}

export function computeCurrentStreak(tasks: TaskItem[], sessions: FocusSessionRecord[]): number {
  const set = new Set(getActiveDateKeys(tasks, sessions));
  if (set.size === 0) return 0;

  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const todayKey = toLocalDateKey(cursor.getTime());
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    if (!set.has(toLocalDateKey(cursor.getTime()))) return 0;
  }

  let streak = 0;
  while (set.has(toLocalDateKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function evaluateAchievements(
  tasks: TaskItem[],
  sessions: FocusSessionRecord[]
): AchievementDef[] {
  const completed = tasks.filter((t) => t.status === 'completed');
  const q1Done = completed.filter((t) => t.quadrant === 'Q1').length;
  const q2Done = completed.filter((t) => t.quadrant === 'Q2').length;
  const q3Done = completed.filter((t) => t.quadrant === 'Q3').length;
  const q4Done = completed.filter((t) => t.quadrant === 'Q4').length;

  const highScoreQ1Done = completed.filter(
    (t) =>
      t.quadrant === 'Q1' &&
      computePriorityScore(t.importance, t.urgency, t.impact, t.effort, t.dueDate) >= 80
  ).length;

  const quickWinsDone = completed.filter((t) =>
    isQuickWin(t.impact, t.effort, t.estimatedMinutes)
  ).length;

  const subtasksDone = tasks.reduce(
    (sum, t) => sum + t.subtasks.filter((s) => s.done).length,
    0
  );

  const distinctCategories = new Set(completed.map((t) => t.category)).size;
  const allFourQuadrants = new Set(completed.map((t) => t.quadrant)).size;

  const totalFocusedMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const sessionCount = sessions.length;
  const marathonSessions = sessions.filter((s) => s.durationMinutes >= 45).length;

  // Completion day buckets & secret hour/weekday detections
  const perDayCounts = new Map<string, number>();
  let earlyBirdCount = 0;
  let nightOwlCount = 0;
  let weekendDoneCount = 0;
  let dueClutchCount = 0;
  let heavyTaskDone = 0;

  completed.forEach((t) => {
    const ts = getCompletedTimestamp(t);
    if (ts !== null) {
      const d = new Date(ts);
      const dk = toLocalDateKey(ts);
      perDayCounts.set(dk, (perDayCounts.get(dk) ?? 0) + 1);
      const h = d.getHours();
      if (h < 9) earlyBirdCount += 1;
      if (h >= 21) nightOwlCount += 1;
      const day = d.getDay();
      if (day === 0 || day === 6) weekendDoneCount += 1;

      if (t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) && dk >= t.dueDate) {
        dueClutchCount += 1;
      }
    }
    if (t.energyLevel === 'high' && t.estimatedMinutes >= 60) {
      heavyTaskDone += 1;
    }
  });

  const bestDayCount = Math.max(0, ...Array.from(perDayCounts.values()));
  const bestStreak = computeStreakDays(tasks, sessions);

  const raw: Omit<AchievementDef, 'unlocked'>[] = [
    // --- CHIẾN CÔNG (QUEST) ---
    {
      id: 'first-done',
      title: 'Phát súng đầu tiên',
      description: 'Đưa công việc đầu tiên trên ma trận về đích.',
      category: 'quest',
      rarity: 'common',
      xpReward: 30,
      current: completed.length,
      target: 1,
      unit: 'việc',
      iconKey: 'sparkles',
    },
    {
      id: 'five-done',
      title: 'Khởi động nóng máy',
      description: 'Hoàn thành 5 công việc — bạn đã bắt đầu vào guồng rồi đấy!',
      category: 'quest',
      rarity: 'common',
      xpReward: 45,
      current: completed.length,
      target: 5,
      unit: 'việc',
      iconKey: 'rocket',
    },
    {
      id: 'ten-done',
      title: 'Câu lạc bộ 10',
      description: 'Chạm mốc 10 công việc hoàn tất trọn vẹn.',
      category: 'quest',
      rarity: 'rare',
      xpReward: 70,
      current: completed.length,
      target: 10,
      unit: 'việc',
      iconKey: 'trophy',
    },
    {
      id: 'quarter-century',
      title: 'Sát thủ checklist',
      description: 'Quét sạch 25 mục tiêu ra khỏi danh sách chờ.',
      category: 'quest',
      rarity: 'epic',
      xpReward: 140,
      current: completed.length,
      target: 25,
      unit: 'việc',
      iconKey: 'sword',
    },
    {
      id: 'fifty-legend',
      title: 'Cỗ máy năng suất',
      description: 'Hạ gục tròn 50 công việc — một hành trình đáng nể!',
      category: 'quest',
      rarity: 'legendary',
      xpReward: 260,
      current: completed.length,
      target: 50,
      unit: 'việc',
      iconKey: 'crown',
    },
    {
      id: 'q1-resolver',
      title: 'Đội cứu hỏa Q1',
      description: 'Dập tắt gọn 3 việc gấp & quan trọng ở ô Q1.',
      category: 'quest',
      rarity: 'common',
      xpReward: 40,
      current: q1Done,
      target: 3,
      unit: 'việc Q1',
      iconKey: 'flame',
    },
    {
      id: 'boss-slayer',
      title: 'Thợ săn Boss',
      description: 'Hạ gục 3 nhiệm vụ Q1 cực gắt có điểm ưu tiên từ 80 trở lên.',
      category: 'quest',
      rarity: 'epic',
      xpReward: 130,
      current: highScoreQ1Done,
      target: 3,
      unit: 'boss',
      iconKey: 'sword',
    },
    {
      id: 'q2-builder',
      title: 'Kiến trúc sư tương lai',
      description: 'Hoàn thành 3 việc đầu tư dài hạn ở ô Q2.',
      category: 'quest',
      rarity: 'rare',
      xpReward: 70,
      current: q2Done,
      target: 3,
      unit: 'việc Q2',
      iconKey: 'compass',
    },
    {
      id: 'q2-master',
      title: 'Bậc thầy chiến lược',
      description: 'Chinh phục 10 công việc chất lượng cao tại ô Q2.',
      category: 'quest',
      rarity: 'epic',
      xpReward: 160,
      current: q2Done,
      target: 10,
      unit: 'việc Q2',
      iconKey: 'gem',
    },
    {
      id: 'quick-win',
      title: 'Tốc chiến tốc thắng',
      description: 'Săn gọn 3 việc thắng nhanh (tác động cao, tốn ít sức).',
      category: 'quest',
      rarity: 'rare',
      xpReward: 65,
      current: quickWinsDone,
      target: 3,
      unit: 'việc',
      iconKey: 'zap',
    },
    {
      id: 'delegator',
      title: 'Nhà điều phối tài ba',
      description: 'Xử lý gọn 3 công việc phát sinh ở ô Q3 (Ủy quyền).',
      category: 'quest',
      rarity: 'common',
      xpReward: 35,
      current: q3Done,
      target: 3,
      unit: 'việc Q3',
      iconKey: 'target',
    },
    {
      id: 'minimalist',
      title: 'Người dọn đường',
      description: 'Giải quyết dứt điểm 2 việc nhỏ ít ưu tiên ở ô Q4.',
      category: 'quest',
      rarity: 'common',
      xpReward: 30,
      current: q4Done,
      target: 2,
      unit: 'việc Q4',
      iconKey: 'shield',
    },
    {
      id: 'heavy-lifter',
      title: 'Chinh phục núi lớn',
      description: 'Hoàn thành 2 việc nặng cần tập trung cao từ 60 phút trở lên.',
      category: 'quest',
      rarity: 'rare',
      xpReward: 80,
      current: heavyTaskDone,
      target: 2,
      unit: 'việc lớn',
      iconKey: 'award',
    },

    // --- TẬP TRUNG (FOCUS) ---
    {
      id: 'first-session',
      title: 'Khóa chặt sao nhãng',
      description: 'Hoàn tất phiên hẹn giờ tập trung đầu tiên của bạn.',
      category: 'focus',
      rarity: 'common',
      xpReward: 35,
      current: sessionCount,
      target: 1,
      unit: 'phiên',
      iconKey: 'clock',
    },
    {
      id: 'first-focus-hour',
      title: 'Một giờ tĩnh lặng',
      description: 'Tích lũy tròn 60 phút trong chế độ Tập trung sâu.',
      category: 'focus',
      rarity: 'rare',
      xpReward: 75,
      current: totalFocusedMinutes,
      target: 60,
      unit: 'phút',
      iconKey: 'clock',
    },
    {
      id: 'session-streak',
      title: 'Nhịp đập đều đặn',
      description: 'Cán mốc 5 phiên tập trung hoàn chỉnh.',
      category: 'focus',
      rarity: 'rare',
      xpReward: 75,
      current: sessionCount,
      target: 5,
      unit: 'phiên',
      iconKey: 'star',
    },
    {
      id: 'marathon-focus',
      title: 'Bất khả xâm phạm',
      description: 'Hoàn thành trọn vẹn một phiên tập trung dài từ 45 phút.',
      category: 'focus',
      rarity: 'rare',
      xpReward: 85,
      current: marathonSessions,
      target: 1,
      unit: 'phiên dài',
      iconKey: 'shield',
    },
    {
      id: 'deep-focus-master',
      title: 'Kỷ luật thép',
      description: 'Tích lũy 180 phút (3 giờ) tập trung không rời mắt.',
      category: 'focus',
      rarity: 'epic',
      xpReward: 150,
      current: totalFocusedMinutes,
      target: 180,
      unit: 'phút',
      iconKey: 'gem',
    },
    {
      id: 'time-lord',
      title: 'Chúa tể thời gian',
      description: 'Chạm đỉnh 600 phút (10 giờ) tập trung sâu.',
      category: 'focus',
      rarity: 'legendary',
      xpReward: 300,
      current: totalFocusedMinutes,
      target: 600,
      unit: 'phút',
      iconKey: 'crown',
    },

    // --- THÓI QUEN (HABIT) ---
    {
      id: 'subtask-finisher',
      title: 'Ninja tỉ mỉ',
      description: 'Chẻ nhỏ và tích xong 10 bước con trong checklist.',
      category: 'habit',
      rarity: 'common',
      xpReward: 40,
      current: subtasksDone,
      target: 10,
      unit: 'bước',
      iconKey: 'sparkles',
    },
    {
      id: 'life-balance',
      title: 'Đa tài cân bằng',
      description: 'Hoàn thành việc ở ít nhất 4 lĩnh vực khác nhau.',
      category: 'habit',
      rarity: 'rare',
      xpReward: 80,
      current: distinctCategories,
      target: 4,
      unit: 'lĩnh vực',
      iconKey: 'heart',
    },
    {
      id: 'grand-tour',
      title: 'Bốn góc đều tay',
      description: 'Hoàn thành ít nhất 1 việc ở cả Q1, Q2, Q3 và Q4.',
      category: 'habit',
      rarity: 'rare',
      xpReward: 75,
      current: allFourQuadrants,
      target: 4,
      unit: 'ô ma trận',
      iconKey: 'compass',
    },
    {
      id: 'combo-3',
      title: 'Combo x3 trong ngày',
      description: 'Hoàn thành 3 công việc liên tiếp trong cùng một ngày.',
      category: 'habit',
      rarity: 'rare',
      xpReward: 70,
      current: bestDayCount,
      target: 3,
      unit: 'việc/ngày',
      iconKey: 'zap',
    },
    {
      id: 'streak-3',
      title: 'Chuỗi lửa 3 ngày',
      description: 'Duy trì năng suất liên tục 3 ngày không đứt mạch.',
      category: 'habit',
      rarity: 'rare',
      xpReward: 85,
      current: bestStreak,
      target: 3,
      unit: 'ngày',
      iconKey: 'flame',
    },
    {
      id: 'streak-7',
      title: 'Bất bại 7 ngày',
      description: 'Giữ chuỗi hoàn thành hoặc tập trung suốt 7 ngày liền!',
      category: 'habit',
      rarity: 'legendary',
      xpReward: 250,
      current: bestStreak,
      target: 7,
      unit: 'ngày',
      iconKey: 'crown',
    },

    // --- BÍ ẨN (SECRET / EASTER EGGS) ---
    {
      id: 'early-bird',
      title: 'Chim sớm bắt sâu',
      description: 'Bạn đã hoàn thành một công việc trước 9:00 sáng!',
      secretClue: 'Mở khóa bằng cách hoàn thành việc khi bình minh vừa lên.',
      category: 'secret',
      rarity: 'rare',
      xpReward: 60,
      current: earlyBirdCount,
      target: 1,
      unit: 'việc',
      iconKey: 'sun',
    },
    {
      id: 'night-owl',
      title: 'Cú đêm sáng suốt',
      description: 'Chiến thắng thầm lặng khi hoàn thành việc sau 21:00 tối!',
      secretClue: 'Một dấu mốc bí mật dành cho ai vẫn bền bỉ khi phố đã lên đèn.',
      category: 'secret',
      rarity: 'rare',
      xpReward: 60,
      current: nightOwlCount,
      target: 1,
      unit: 'việc',
      iconKey: 'moon',
    },
    {
      id: 'weekend-warrior',
      title: 'Chiến binh cuối tuần',
      description: 'Hoàn thành 2 việc vào Thứ 7 hoặc Chủ nhật — quá nhiệt huyết!',
      secretClue: 'Ai đó không để ngày nghỉ trôi qua lãng phí…',
      category: 'secret',
      rarity: 'epic',
      xpReward: 110,
      current: weekendDoneCount,
      target: 2,
      unit: 'việc',
      iconKey: 'calendar',
    },
    {
      id: 'clutch-master',
      title: 'Pha lội ngược dòng',
      description: 'Hoàn thành việc đúng ngày hạn hoặc giải cứu việc đã trễ hạn.',
      secretClue: 'Giải quyết một pha sát giờ G để khám phá huy hiệu này.',
      category: 'secret',
      rarity: 'rare',
      xpReward: 65,
      current: dueClutchCount,
      target: 1,
      unit: 'việc',
      iconKey: 'star',
    },
    {
      id: 'penta-day',
      title: 'Ngày vàng rực rỡ',
      description: 'Tạo nên kỳ tích với 5 việc hoàn thành trong đúng một ngày!',
      secretClue: 'Huy hiệu huyền thoại khi bạn bùng nổ năng suất cực đại trong 24h.',
      category: 'secret',
      rarity: 'legendary',
      xpReward: 240,
      current: bestDayCount,
      target: 5,
      unit: 'việc/ngày',
      iconKey: 'crown',
    },
  ];

  return raw.map((item) => ({
    ...item,
    unlocked: item.current >= item.target,
  }));
}

export interface PlayerProgress {
  totalXp: number;
  level: number;
  rankTitle: string;
  currentLevelXp: number;
  xpForNextLevel: number;
  levelPct: number;
  currentStreak: number;
  bestStreak: number;
  bestDayCount: number;
  nextQuests: AchievementDef[];
}

export function computePlayerProgress(
  tasks: TaskItem[],
  sessions: FocusSessionRecord[],
  achievements: AchievementDef[]
): PlayerProgress {
  const completed = tasks.filter((t) => t.status === 'completed');
  const taskXp = completed.reduce((sum, t) => {
    const qBonus = t.quadrant === 'Q1' ? 35 : t.quadrant === 'Q2' ? 30 : t.quadrant === 'Q3' ? 20 : 15;
    return sum + qBonus;
  }, 0);
  const nonArchived = tasks.filter((t) => t.status !== 'archived');
  const subtaskXp =
    nonArchived.reduce((sum, t) => sum + t.subtasks.filter((s) => s.done).length, 0) * 5;
  const focusMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const focusXp = Math.floor(focusMinutes / 5) * 4;
  const badgeXp = achievements.filter((a) => a.unlocked).reduce((s, a) => s + a.xpReward, 0);

  const totalXp = taskXp + subtaskXp + focusXp + badgeXp;

  // Balanced RPG curve matched directly to achievement XP rewards:
  // L1->L2: 50 XP (first task + first badge unlocks Level 2 immediately)
  // L2->L3: 90 XP, L3->L4: 140 XP, ... L9->L10: 650 XP (total 2,730 XP to reach L10)
  const levelCurve = [50, 90, 140, 200, 270, 350, 440, 540, 650];
  const getNeedForLevel = (lv: number) =>
    lv >= 1 && lv <= levelCurve.length
      ? levelCurve[lv - 1]
      : 650 + (lv - levelCurve.length) * 120;

  let level = 1;
  let remaining = totalXp;
  let need = getNeedForLevel(level);
  while (remaining >= need) {
    remaining -= need;
    level += 1;
    need = getNeedForLevel(level);
  }

  const rankObj =
    [...RANK_TITLES].reverse().find((r) => level >= r.minLevel) ?? RANK_TITLES[0];

  const perDayCounts = new Map<string, number>();
  completed.forEach((t) => {
    const ts = getCompletedTimestamp(t);
    if (ts !== null) {
      const dk = toLocalDateKey(ts);
      perDayCounts.set(dk, (perDayCounts.get(dk) ?? 0) + 1);
    }
  });
  const bestDayCount = Math.max(0, ...Array.from(perDayCounts.values()));

  // Pick 2 closest locked non-secret quests to chase next
  const nextQuests = achievements
    .filter((a) => !a.unlocked && a.category !== 'secret')
    .sort((a, b) => b.current / b.target - a.current / a.target)
    .slice(0, 2);

  return {
    totalXp,
    level,
    rankTitle: rankObj.title,
    currentLevelXp: remaining,
    xpForNextLevel: need,
    levelPct: Math.min(100, Math.round((remaining / need) * 100)),
    currentStreak: computeCurrentStreak(tasks, sessions),
    bestStreak: computeStreakDays(tasks, sessions),
    bestDayCount,
    nextQuests,
  };
}
