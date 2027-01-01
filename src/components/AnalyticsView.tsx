import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  CheckCircle2,
  Flame,
  Layers,
  Timer,
} from 'lucide-react';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  QUADRANT_ORDER,
  type CategoryMeta,
  type EnergyLevel,
  type FocusSessionRecord,
  type TaskItem,
  formatMinutesCompact,
} from '../types/matrix';
import { HelpTip } from './HelpTip';
import { CategoryIcon } from './CategoryIcon';
import { getCategoryMeta } from '../utils/customCategories';

interface AnalyticsViewProps {
  tasks: TaskItem[];
  categories: CategoryMeta[];
  sessions: FocusSessionRecord[];
  dailyGoalMinutes: number;
  isDark: boolean;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  tasks,
  categories,
  sessions,
  dailyGoalMinutes,
  isDark,
}) => {
  const activeTasks = useMemo(() => tasks.filter((t) => t.status === 'active'), [tasks]);
  const completedTasks = useMemo(() => tasks.filter((t) => t.status === 'completed'), [tasks]);

  const totalEstMinutes = useMemo(
    () => activeTasks.reduce((s, t) => s + t.estimatedMinutes, 0),
    [activeTasks]
  );

  const totalFocusedMinutes = useMemo(
    () => sessions.reduce((s, item) => s + item.durationMinutes, 0),
    [sessions]
  );

  const quadrantBalanceData = useMemo(() => {
    return QUADRANT_ORDER.map((qId) => {
      const qMin = activeTasks
        .filter((t) => t.quadrant === qId)
        .reduce((s, t) => s + t.estimatedMinutes, 0);
      const actualPct = totalEstMinutes > 0 ? Math.round((qMin / totalEstMinutes) * 100) : 0;
      return {
        name: `${qId} · ${QUADRANTS[qId].shortTitle}`,
        qId,
        actual: actualPct,
        ideal: QUADRANTS[qId].idealShare,
        minutes: qMin,
        color: isDark ? QUADRANTS[qId].hexDark : QUADRANTS[qId].hex,
      };
    });
  }, [activeTasks, totalEstMinutes, isDark]);

  const categoryData = useMemo(() => {
    const ids = new Set<string>(categories.map((c) => c.id));
    activeTasks.forEach((t) => ids.add(t.category));
    return Array.from(ids)
      .map((id) => {
        const meta = getCategoryMeta(categories, id);
        const list = activeTasks.filter((t) => t.category === id);
        const minutes = list.reduce((s, t) => s + t.estimatedMinutes, 0);
        return {
          id,
          name: meta.label,
          iconKey: meta.iconKey,
          count: list.length,
          minutes,
          color: meta.colorHex,
        };
      })
      .filter((d) => d.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes);
  }, [activeTasks, categories]);

  const energyData = useMemo(() => {
    const palette: Record<EnergyLevel, string> = {
      high: isDark ? '#F87171' : '#C81E1E',
      medium: isDark ? '#FBBF24' : '#B45309',
      low: isDark ? '#34D399' : '#047857',
    };
    return (Object.keys(ENERGY_OPTIONS) as EnergyLevel[]).map((level) => {
      const list = activeTasks.filter((t) => t.energyLevel === level);
      return {
        name: ENERGY_OPTIONS[level].shortLabel,
        count: list.length,
        minutes: list.reduce((s, t) => s + t.estimatedMinutes, 0),
        color: palette[level],
      };
    });
  }, [activeTasks, isDark]);

  // Rule-based honest insights computed directly from user's task distribution
  const insights = useMemo(() => {
    const notes: string[] = [];
    if (activeTasks.length === 0) {
      return ['Hãy thêm công việc vào ma trận để hệ thống phân tích sự cân bằng thời gian của bạn.'];
    }
    const q1Pct = quadrantBalanceData.find((d) => d.qId === 'Q1')?.actual ?? 0;
    const q2Pct = quadrantBalanceData.find((d) => d.qId === 'Q2')?.actual ?? 0;
    const q3Pct = quadrantBalanceData.find((d) => d.qId === 'Q3')?.actual ?? 0;
    const q4Pct = quadrantBalanceData.find((d) => d.qId === 'Q4')?.actual ?? 0;

    if (q1Pct > 35) {
      notes.push(
        `Khối lượng Q1 (Khẩn cấp & Quan trọng) đang chiếm ${q1Pct}% thời gian — cao hơn mức khuyến nghị 20%. Hãy lên lịch sớm hơn cho các việc Q2 để giảm áp lực chữa cháy.`
      );
    }
    if (q2Pct >= 45) {
      notes.push(
        `Tỷ trọng Q2 (Lên lịch dài hạn) đạt ${q2Pct}% — bạn đang đầu tư rất đúng hướng cho các mục tiêu tạo giá trị bền vững.`
      );
    } else {
      notes.push(
        `Q2 mới chiếm ${q2Pct}% thời lượng (mục tiêu lý tưởng ~60%). Cân nhắc dành ít nhất 1 khung giờ cố định mỗi ngày cho nhóm việc này.`
      );
    }
    if (q3Pct > 25) {
      notes.push(
        `Nhóm Q3 đang chiếm ${q3Pct}%. Hãy thử ủy quyền, gom nhóm trả lời tin nhắn 2 lần/ngày hoặc tự động hóa bớt.`
      );
    }
    if (q4Pct > 15) {
      notes.push(
        `Q4 chiếm ${q4Pct}% tổng thời lượng. Bạn có thể giải phóng thêm ${formatMinutesCompact(
          quadrantBalanceData.find((d) => d.qId === 'Q4')?.minutes ?? 0
        )} bằng cách cắt giảm các việc ít đòn bẩy.`
      );
    }
    return notes;
  }, [activeTasks.length, quadrantBalanceData]);

  const axisText = isDark ? '#94A3B8' : '#64748B';
  const gridLine = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipBg = isDark ? '#0F172A' : '#FFFFFF';
  const tooltipBorder = isDark ? '#334155' : '#E2E8F0';

  const goalPct = Math.min(100, Math.round((totalFocusedMinutes / Math.max(15, dailyGoalMinutes)) * 100));

  return (
    <div className="space-y-5">
      {/* KPI summary row with rich colored icon emblems */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Công việc đang mở
            </p>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
            {activeTasks.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Tổng ước tính {formatMinutesCompact(totalEstMinutes)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Đã hoàn thành
            </p>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#047857] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold tabular-nums text-[#047857] dark:text-emerald-400 mt-2">
            {completedTasks.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Trên tổng {activeTasks.length + completedTasks.length} mục
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tổng thời gian tập trung
            </p>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-[#B45309] dark:text-amber-400 flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
            {formatMinutesCompact(totalFocusedMinutes)}
          </p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#047857] to-[#D97706] dark:from-emerald-400 dark:to-amber-400 transition-all duration-300"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Phiên Pomodoro đã lưu
            </p>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <p className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-2">
            {sessions.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            Mục tiêu ngày: {formatMinutesCompact(dailyGoalMinutes)}
          </p>
        </div>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Actual vs Ideal Balance */}
        <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="mb-5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Cân bằng 4 góc phần tư (%)
              </h2>
              <HelpTip
                title="Tỷ lệ khuyến nghị 20 / 60 / 15 / 5"
                body="Cột xám là mục tiêu lý tưởng theo phương pháp Eisenhower; cột màu là tỷ lệ thời lượng thực tế trong danh sách của bạn."
                tip="Nếu cột Q1 quá cao, hãy rà soát và lên lịch sớm hơn cho các việc Q2."
                align="left"
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              So sánh thời lượng thực tế với mức cân bằng khuyến nghị
            </p>
          </div>
          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quadrantBalanceData} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridLine} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisText, fontSize: 12 }}
                  axisLine={{ stroke: gridLine }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 100]}
                  tick={{ fill: axisText, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: `1px solid ${tooltipBorder}`,
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="ideal" name="Khuyến nghị (%)" fill={isDark ? '#334155' : '#CBD5E1'} radius={[6, 6, 0, 0]} />
                <Bar dataKey="actual" name="Thực tế (%)" radius={[6, 6, 0, 0]}>
                  {quadrantBalanceData.map((entry) => (
                    <Cell key={entry.qId} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Energy distribution */}
        <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="mb-4">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Phân bổ theo năng lượng
              </h2>
              <HelpTip
                title="Sức tập trung giúp chọn việc hợp lúc"
                body="Nhóm 'Tập trung cao' nên xếp vào giờ bạn tỉnh táo nhất trong ngày; nhóm 'Việc nhẹ' phù hợp lúc mệt hoặc cuối buổi."
                align="right"
              />
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Thời lượng công việc theo mức độ tập trung yêu cầu
            </p>
          </div>
          {totalEstMinutes === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-400">
              Chưa có dữ liệu thời lượng
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={energyData.filter((d) => d.minutes > 0)}
                      dataKey="minutes"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {energyData
                        .filter((d) => d.minutes > 0)
                        .map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatMinutesCompact(Number(val))}
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        border: `1px solid ${tooltipBorder}`,
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-3 text-xs">
                {energyData.map((entry) => (
                  <li key={entry.name} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {entry.count} việc · {formatMinutesCompact(entry.minutes)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Category & Coaching Observations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Thời lượng theo lĩnh vực
          </h2>
          {categoryData.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">Chưa có dữ liệu</p>
          ) : (
            <div className="space-y-3.5">
              {categoryData.map((cat) => {
                const pct = totalEstMinutes > 0 ? Math.round((cat.minutes / totalEstMinutes) * 100) : 0;
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span
                        className="inline-flex items-center gap-1.5 font-semibold"
                        style={{ color: cat.color }}
                      >
                        <CategoryIcon iconKey={cat.iconKey} className="w-3.5 h-3.5 shrink-0" />
                        {cat.name}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {cat.count} việc · {formatMinutesCompact(cat.minutes)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Nhận xét điều phối thời gian
          </h2>
          <ul className="space-y-3">
            {insights.map((note, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pb-3 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 last:pb-0"
              >
                {note}
              </li>
            ))}
          </ul>

          {sessions.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                Phiên tập trung gần đây
              </p>
              <ul className="space-y-1.5 text-xs">
                {sessions.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                    <span className="truncate">
                      <strong className={QUADRANTS[s.quadrant].textClass}>{s.quadrant}</strong> · {s.taskTitle}
                    </span>
                    <span className="font-mono tabular-nums shrink-0 text-slate-400">
                      +{s.durationMinutes}p
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
