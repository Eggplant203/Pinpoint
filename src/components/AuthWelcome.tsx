import React, { useState } from 'react';
import { ArrowRight, Sun, Moon } from 'lucide-react';
import type { ThemeMode } from '../types/matrix';

interface AuthWelcomeProps {
  theme: ThemeMode;
  authError: string;
  signingIn: boolean;
  onToggleTheme: () => void;
  onSignInGoogle: () => void;
  onEnterPreview: () => void;
}

export const AuthWelcome: React.FC<AuthWelcomeProps> = ({
  theme,
  authError,
  signingIn,
  onToggleTheme,
  onSignInGoogle,
  onEnterPreview,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen app-ambient-bg flex flex-col">
      {/* Minimal clean top bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
            <rect x="2" y="2" width="11" height="11" rx="3" fill="#047857" />
            <rect x="15" y="2" width="11" height="11" rx="3" fill="#C81E1E" />
            <rect x="2" y="15" width="11" height="11" rx="3" fill="#64748B" />
            <rect x="15" y="15" width="11" height="11" rx="3" fill="#D97706" />
          </svg>
          Pinpoint
        </span>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Đổi giao diện sáng tối"
          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </header>

      {/* Main 2-column balanced architectural split */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-6 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-balance">
            Nhìn rõ việc nào thật sự đáng làm trước.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed mt-5 max-w-lg">
            Sắp xếp công việc theo ma trận Eisenhower đa cấp độ. Khi thêm việc mới, kéo thả trực tiếp trên bản đồ tọa độ 10×10 để cảm nhận rõ mức độ quan trọng, khẩn cấp, năng lượng cần dùng và thời lượng đầu tư.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-8">
            <button
              type="button"
              disabled={signingIn}
              onClick={onSignInGoogle}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#047857] to-[#0D9488] hover:from-[#065F46] hover:to-[#0F766E] text-white text-sm font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {signingIn ? 'Đang kết nối...' : 'Đăng nhập bằng Google để lưu dữ liệu'}
            </button>
            <button
              type="button"
              onClick={onEnterPreview}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Trải nghiệm ngay
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {authError && (
            <p className="mt-3 text-xs text-[#C81E1E] dark:text-red-400">
              {authError}
            </p>
          )}

          {/* Subtle clean 4-quadrant legend text */}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 mt-10 pt-8 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <dt className="font-semibold text-[#991B1B] dark:text-[#FCA5A5]">Q1 · Làm ngay</dt>
              <dd className="text-slate-500 dark:text-slate-400 mt-0.5">Quan trọng & khẩn cấp</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#065F46] dark:text-[#6EE7B7]">Q2 · Lên lịch</dt>
              <dd className="text-slate-500 dark:text-slate-400 mt-0.5">Quan trọng & dài hạn</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#92400E] dark:text-[#FCD34D]">Q3 · Ủy quyền</dt>
              <dd className="text-slate-500 dark:text-slate-400 mt-0.5">Ít quan trọng & gấp</dd>
            </div>
            <div>
              <dt className="font-semibold text-[#475569] dark:text-[#94A3B8]">Q4 · Để sau</dt>
              <dd className="text-slate-500 dark:text-slate-400 mt-0.5">Tinh giản & loại bỏ</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-6 flex items-stretch">
          <div className="relative w-full min-h-[280px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {!imgFailed ? (
              <img
                src="/src/assets/images/eisenhower_hero_sculpture_1798815695519.jpg"
                alt="Mô hình 4 khối ma trận Eisenhower"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full grid grid-cols-2 grid-rows-2 p-6 gap-3 bg-slate-100 dark:bg-slate-900">
                <div className="rounded-xl bg-[#FEF2F2] dark:bg-[#7F1D1D]/40 p-4 font-display font-semibold text-[#991B1B] dark:text-red-300">Q1</div>
                <div className="rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/40 p-4 font-display font-semibold text-[#065F46] dark:text-emerald-300">Q2</div>
                <div className="rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/40 p-4 font-display font-semibold text-[#92400E] dark:text-amber-300">Q3</div>
                <div className="rounded-xl bg-[#E2E8F0] dark:bg-slate-800 p-4 font-display font-semibold text-slate-700 dark:text-slate-300">Q4</div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
