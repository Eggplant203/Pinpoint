import React from 'react';
import { ENERGY_OPTIONS, type EnergyLevel } from '../types/matrix';

interface EnergySegmentedControlProps {
  value: EnergyLevel | 'all';
  includeAll?: boolean;
  onChange: (next: EnergyLevel | 'all') => void;
  showCaption?: boolean;
  size?: 'sm' | 'md';
}

const LEVELS: EnergyLevel[] = ['low', 'medium', 'high'];

/**
 * Adaptive segmented control for mental effort / focus energy level.
 * On narrow mobile screens, the ACTIVE tab expands to show its full plain-Vietnamese
 * label while inactive tabs compact cleanly to 1-word labels — zero ellipsis truncation.
 */
export const EnergySegmentedControl: React.FC<EnergySegmentedControlProps> = ({
  value,
  includeAll = false,
  onChange,
  showCaption = true,
  size = 'sm',
}) => {
  const options: {
    id: EnergyLevel | 'all';
    fullLabel: string;
    compactLabel: string;
    hint: string;
    dotColor?: string;
  }[] = [
    ...(includeAll
      ? [
          {
            id: 'all' as const,
            fullLabel: 'Tất cả',
            compactLabel: 'Hết',
            hint: 'Hiển thị mọi công việc bất kể mức độ tập trung cần dùng.',
          },
        ]
      : []),
    ...LEVELS.map((lv) => ({
      id: lv,
      fullLabel: ENERGY_OPTIONS[lv].shortLabel,
      compactLabel: ENERGY_OPTIONS[lv].compactLabel,
      hint: ENERGY_OPTIONS[lv].hint,
      dotColor:
        lv === 'low'
          ? 'bg-emerald-500'
          : lv === 'medium'
          ? 'bg-amber-500'
          : 'bg-[#C81E1E] dark:bg-red-400',
    })),
  ];

  const activeOption = options.find((o) => o.id === value) || options[0];

  return (
    <div className="space-y-1.5 w-full">
      <div
        role="tablist"
        aria-label="Mức tập trung cần dùng"
        className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/90 w-full"
      >
        {options.map((opt) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(opt.id)}
              title={opt.hint}
              className={`rounded-lg font-medium whitespace-nowrap transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 min-w-0 ${
                size === 'md' ? 'py-2 text-xs' : 'py-1.5 text-xs'
              } ${
                isActive
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm px-3 shrink-0 flex-none sm:flex-1'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white px-2 flex-1'
              }`}
            >
              {opt.dotColor && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${opt.dotColor} ${
                    isActive ? 'opacity-100' : 'opacity-65'
                  }`}
                />
              )}
              {/* Mobile: active shows FULL label, inactive shows COMPACT 1-word label (no "...") */}
              <span className="sm:hidden">
                {isActive ? opt.fullLabel : opt.compactLabel}
              </span>
              {/* Desktop: always full readable label */}
              <span className="hidden sm:inline">{opt.fullLabel}</span>
            </button>
          );
        })}
      </div>

      {showCaption && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          <strong className="font-medium text-slate-700 dark:text-slate-200">
            {activeOption.fullLabel}:
          </strong>{' '}
          {activeOption.hint}
        </p>
      )}
    </div>
  );
};
