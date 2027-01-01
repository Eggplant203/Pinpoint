import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Flame,
  Gem,
  Heart,
  Lock,
  Moon,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Sun,
  Sword,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  QUADRANTS,
  type CategoryMeta,
  type FocusSessionRecord,
  type TaskItem,
  formatMinutesCompact,
} from '../types/matrix';
import {
  CATEGORY_LABELS,
  RARITY_META,
  computePlayerProgress,
  evaluateAchievements,
  type AchievementCategory,
  type AchievementDef,
} from '../utils/achievements';
import { HelpTip } from './HelpTip';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

interface AchievementsViewProps {
  tasks: TaskItem[];
  categories: CategoryMeta[];
  sessions: FocusSessionRecord[];
  onRestoreTask: (task: TaskItem) => void;
}

const ICON_MAP: Record<AchievementDef['iconKey'], React.ComponentType<{ className?: string }>> = {
  trophy: Trophy,
  flame: Flame,
  zap: Zap,
  shield: Shield,
  target: Target,
  compass: Compass,
  clock: Clock,
  moon: Moon,
  sun: Sun,
  calendar: Calendar,
  crown: Crown,
  star: Star,
  sparkles: Sparkles,
  sword: Sword,
  rocket: Rocket,
  heart: Heart,
  award: Award,
  gem: Gem,
};

const CATEGORY_ORDER: ('all' | AchievementCategory)[] = [
  'all',
  'quest',
  'focus',
  'habit',
  'secret',
];

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  tasks,
  categories,
  sessions,
  onRestoreTask,
}) => {
  const [activeTab, setActiveTab] = useState<'badges' | 'history'>('badges');
  const [selectedCategory, setSelectedCategory] = useState<'all' | AchievementCategory>('all');
  const [onlyUnlocked, setOnlyUnlocked] = useState(false);

  const achievements = useMemo(
    () => evaluateAchievements(tasks, sessions),
    [tasks, sessions]
  );

  const progress = useMemo(
    () => computePlayerProgress(tasks, sessions, achievements),
    [tasks, sessions, achievements]
  );

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const overallPct = Math.round((unlockedCount / Math.max(1, achievements.length)) * 100);

  const filteredAchievements = useMemo(() => {
    return achievements
      .filter((item) => {
        if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
        if (onlyUnlocked && !item.unlocked) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
        return b.current / b.target - a.current / a.target;
      });
  }, [achievements, selectedCategory, onlyUnlocked]);

  const completedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'completed')
        .sort((a, b) => {
          const at = a.completedAt ? Date.parse(a.completedAt) : a.updatedAtMs;
          const bt = b.completedAt ? Date.parse(b.completedAt) : b.updatedAtMs;
          return bt - at;
        }),
    [tasks]
  );

  const totalFocusedMinutes = useMemo(
    () => sessions.reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions]
  );

  const formatCompletedDate = (task: TaskItem) => {
    const raw = task.completedAt ? Date.parse(task.completedAt) : task.updatedAtMs;
    if (!Number.isFinite(raw)) return 'Gần đây';
    return new Date(raw).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      {/* Game-inspired Rank & XP Hero Band */}
      <section className="rounded-2xl border border-[#A7F3D0] dark:border-[#065F46]/80 bg-gradient-to-br from-[#ECFDF5] via-white to-[#FFFBEB]/70 dark:from-[#0A251D] dark:via-[#111827] dark:to-[#1E1B0E] p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-xl">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 flex flex-col items-center justify-center shrink-0">
                <span className="text-[9px] font-bold leading-none opacity-85">LV</span>
                <span className="font-mono text-lg font-bold leading-tight tabular-nums">
                  {progress.level}
                </span>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#065F46] dark:text-[#6EE7B7]">
                  Danh hiệu hiện tại
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white leading-tight">
                  {progress.rankTitle}
                </h2>
              </div>
            </div>

            {/* XP Bar */}
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {progress.totalXp.toLocaleString('vi-VN')} XP tích lũy
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {progress.currentLevelXp}/{progress.xpForNextLevel} XP lên LV {progress.level + 1}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-900/10 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#D97706] dark:from-emerald-400 dark:to-amber-400 transition-all duration-500"
                  style={{ width: `${progress.levelPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5 shrink-0">
            <div>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] dark:text-emerald-400" />
                Đã xong
              </span>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {completedTasks.length}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5 text-[#B45309] dark:text-amber-400" />
                Tập trung
              </span>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatMinutesCompact(totalFocusedMinutes)}
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Flame className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400" />
                Chuỗi lửa
              </span>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {progress.currentStreak} ngày
              </p>
            </div>
            <div>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Trophy className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                Huy hiệu
              </span>
              <p className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                {unlockedCount}/{achievements.length}
              </p>
            </div>
          </div>
        </div>

        {/* Next closest quests teaser */}
        {progress.nextQuests.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
              Nhiệm vụ gần chạm đích nhất
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {progress.nextQuests.map((q) => {
                const QIcon = ICON_MAP[q.iconKey];
                const pct = Math.min(100, Math.round((q.current / q.target) * 100));
                return (
                  <div
                    key={q.id}
                    className="flex items-center gap-3 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 px-3.5 py-2.5"
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-[#B45309] dark:text-amber-300 flex items-center justify-center shrink-0">
                      <QIcon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {q.title}
                        </span>
                        <span className="font-mono text-[#047857] dark:text-emerald-400 font-semibold shrink-0">
                          +{q.xpReward} XP
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#D97706] dark:bg-amber-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                        Còn {Math.max(0, q.target - q.current)} {q.unit} · {pct}%
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Clean 2-tab switcher so Victory Log is right at the top and never buried below 30 badges */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('badges')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'badges'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Trophy className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          Huy hiệu ({unlockedCount}/{achievements.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-[#047857] dark:text-emerald-400" />
          Nhật ký chiến thắng ({completedTasks.length})
        </button>
      </div>

      {/* Filterable Achievements Grid */}
      {activeTab === 'badges' && (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Bộ sưu tập huy hiệu ({unlockedCount}/{achievements.length} · {overallPct}%)
            </h3>
            <HelpTip
              title="Cách kiếm điểm XP & huy hiệu"
              body="Hoàn thành việc (Q1 thưởng cao nhất), tích bước con, tập trung sâu và khám phá các huy hiệu bí ẩn sẽ giúp bạn tăng cấp danh hiệu. Mọi số liệu đều tính thật từ dữ liệu của bạn."
              align="left"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyUnlocked}
              onChange={(e) => setOnlyUnlocked(e.target.checked)}
              className="rounded accent-[#047857]"
            />
            Chỉ hiện huy hiệu đã mở
          </label>
        </div>

        {/* Clean single-line scrollable category switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORY_ORDER.map((cat) => {
            const active = selectedCategory === cat;
            const count =
              cat === 'all'
                ? achievements.length
                : achievements.filter((a) => a.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {CATEGORY_LABELS[cat]}{' '}
                <span className={`font-mono ml-1 ${active ? 'opacity-75' : 'text-slate-400'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center space-y-1">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Chưa mở khóa huy hiệu nào trong nhóm này
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tắt bộ lọc &ldquo;Chỉ hiện huy hiệu đã mở&rdquo; để xem các nhiệm vụ đang chờ bạn chinh phục.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredAchievements.map((item) => {
              const IconComp = item.category === 'secret' && !item.unlocked ? Lock : ICON_MAP[item.iconKey];
              const rarity = RARITY_META[item.rarity];
              const pct = Math.min(100, Math.round((item.current / item.target) * 100));
              const isHiddenSecret = item.category === 'secret' && !item.unlocked;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col justify-between ${
                    item.unlocked
                      ? `bg-white dark:bg-[#111827] ${
                          item.rarity === 'legendary'
                            ? 'border-amber-300 dark:border-amber-700/80'
                            : item.rarity === 'epic'
                            ? 'border-violet-300 dark:border-violet-800/80'
                            : 'border-[#A7F3D0] dark:border-[#065F46]'
                        }`
                      : 'bg-white/65 dark:bg-[#111827]/65 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          item.unlocked
                            ? item.rarity === 'legendary'
                              ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300'
                              : item.rarity === 'epic'
                              ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-300'
                              : 'bg-[#ECFDF5] dark:bg-[#064E3B]/70 text-[#047857] dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        <IconComp className="w-5 h-5" />
                      </div>
                      <div className="text-right space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${rarity.textClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${rarity.dotClass}`} />
                          {rarity.label}
                        </span>
                        <p className="font-mono text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          +{item.xpReward} XP
                        </p>
                      </div>
                    </div>

                    <h4 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-3">
                      {isHiddenSecret ? 'Huy hiệu bí ẩn' : item.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {isHiddenSecret
                        ? item.secretClue || 'Hãy tiếp tục khám phá để mở khóa bất ngờ này.'
                        : item.description}
                    </p>
                  </div>

                  <div className="mt-4">
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.unlocked
                            ? item.rarity === 'legendary'
                              ? 'bg-amber-500'
                              : item.rarity === 'epic'
                              ? 'bg-violet-500'
                              : 'bg-[#047857] dark:bg-emerald-500'
                            : 'bg-slate-400 dark:bg-slate-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mt-1.5">
                      <span className="text-slate-400">
                        {isHiddenSecret ? 'Đang ẩn' : `${Math.min(item.current, item.target)} / ${item.target} ${item.unit}`}
                      </span>
                      <span
                        className={`font-semibold ${
                          item.unlocked
                            ? 'text-[#047857] dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.unlocked ? 'Đã mở khóa' : isHiddenSecret ? '???' : `${pct}%`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* Completed Tasks Hall of Pride */}
      {activeTab === 'history' && (
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Nhật ký chiến thắng
            </h3>
            <HelpTip
              title="Nhìn lại thành quả"
              body="Nơi lưu giữ toàn bộ công việc bạn đã chinh phục để tự thưởng và thấy rõ hành trình nỗ lực của mình."
              align="left"
            />
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {completedTasks.length} việc · Kỷ lục {progress.bestDayCount} việc/ngày
          </span>
        </div>

        {completedTasks.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Chưa có chiến thắng nào được ghi dấu
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tích hoàn thành một công việc đầu tiên để nhận XP và mở khóa huy hiệu &ldquo;Phát súng đầu tiên&rdquo;!
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {completedTasks.map((task) => {
              const qMeta = QUADRANTS[task.quadrant];
              return (
                <li
                  key={task.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#047857] dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {task.title}
                        </p>
                        {(() => {
                          const catMeta = getCategoryMeta(categories, task.category);
                          return (
                            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                              <span className={`font-semibold ${qMeta.textClass}`}>
                                {task.quadrant} · {qMeta.shortTitle}
                              </span>
                              <span>·</span>
                              <span
                                className="inline-flex items-center gap-1 font-medium"
                                style={{ color: catMeta.colorHex }}
                              >
                                <CategoryIcon iconKey={catMeta.iconKey} className="w-3 h-3 shrink-0" />
                                {catMeta.label}
                              </span>
                              {task.focusedMinutes > 0 && (
                                <span>· Đã tập trung {formatMinutesCompact(task.focusedMinutes)}</span>
                              )}
                              <span>· Hoàn thành {formatCompletedDate(task)}</span>
                            </p>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreTask(task)}
                    className="self-start sm:self-center text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 whitespace-nowrap cursor-pointer ml-6 sm:ml-0"
                  >
                    Mở lại việc
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      )}
    </div>
  );
};
