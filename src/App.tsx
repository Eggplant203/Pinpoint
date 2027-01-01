import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Plus,
  Search,
  Sun,
  Moon,
  Volume2,
  VolumeX,
  Dices,
  Download,
  LogOut,
  LogIn,
  ArrowUpRight,
  RotateCcw,
  SlidersHorizontal,
  MoreHorizontal,
  X,
  HelpCircle,
  ImageDown,
  LayoutGrid,
  Crosshair,
  ListChecks,
  BarChart3,
  Trophy,
  Settings2,
  Maximize2,
  Minimize2,
  Trash2,
} from 'lucide-react';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  loadOrCreateUserPreferences,
  updateUserPreferences,
  subscribeUserTasks,
  createTaskDoc,
  updateTaskFullDoc,
  moveTaskCoordsDoc,
  setTaskStatusDoc,
  updateTaskSubtasksDoc,
  deleteTaskDoc,
  deleteTasksBatch,
  seedSampleTasksBatch,
  logFocusSessionBatch,
  loadFocusSessions,
} from './firebase';
import {
  ENERGY_OPTIONS,
  QUADRANTS,
  QUADRANT_ORDER,
  type CategoryMeta,
  type EnergyLevel,
  type FocusSessionRecord,
  type MatrixViewMode,
  type QuadrantId,
  type TaskCategory,
  type TaskDraft,
  type TaskItem,
  type ThemeMode,
  type UserPreferences,
  deriveQuadrant,
  formatMinutesCompact,
  getDaysUntilDue,
  getTodayDateKey,
} from './types/matrix';
import { buildGuestPreviewTasks, buildSampleTaskDrafts } from './utils/sampleTasks';
import { playAchievementFanfare, playCompleteChime, playMoveChime, playSoftTick } from './utils/sound';
import { exportMatrixAsPng } from './utils/exportMatrixImage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthWelcome } from './components/AuthWelcome';
import { MatrixGridView } from './components/MatrixGridView';
import { CoordinatePlaneView } from './components/CoordinatePlaneView';
import { TaskListView } from './components/TaskListView';
import { AnalyticsView } from './components/AnalyticsView';
import { TaskComposerModal } from './components/TaskComposerModal';
import { FocusModeModal } from './components/FocusModeModal';
import { RouletteModal } from './components/RouletteModal';
import { HelpTip } from './components/HelpTip';
import { EnergySegmentedControl } from './components/EnergySegmentedControl';
import { AchievementsView } from './components/AchievementsView';
import { CelebrationBanner } from './components/CelebrationBurst';
import { evaluateAchievements } from './utils/achievements';
import { CategoryManagerModal } from './components/CategoryManagerModal';
import { TaskDetailModal } from './components/TaskDetailModal';
import { TrashModal } from './components/TrashModal';
import { loadCategories, saveCategories } from './utils/customCategories';

const NAV_TABS: {
  id: MatrixViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  badgeBgClass: string;
}[] = [
  {
    id: 'grid',
    label: 'Ma trận',
    icon: LayoutGrid,
    accentClass: 'text-[#047857] dark:text-emerald-400',
    badgeBgClass: 'bg-emerald-100/90 dark:bg-emerald-950/80 text-[#047857] dark:text-emerald-300',
  },
  {
    id: 'plane',
    label: 'Tọa độ',
    icon: Crosshair,
    accentClass: 'text-blue-600 dark:text-blue-400',
    badgeBgClass: 'bg-blue-100/90 dark:bg-blue-950/80 text-blue-600 dark:text-blue-300',
  },
  {
    id: 'list',
    label: 'Danh sách',
    icon: ListChecks,
    accentClass: 'text-indigo-600 dark:text-indigo-400',
    badgeBgClass: 'bg-indigo-100/90 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300',
  },
  {
    id: 'analytics',
    label: 'Phân tích',
    icon: BarChart3,
    accentClass: 'text-amber-600 dark:text-amber-400',
    badgeBgClass: 'bg-amber-100/90 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'achievements',
    label: 'Thành tựu',
    icon: Trophy,
    accentClass: 'text-violet-600 dark:text-violet-400',
    badgeBgClass: 'bg-violet-100/90 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300',
  },
];

const VIEW_HEADERS: Record<
  MatrixViewMode,
  {
    title: string;
    subtitle: string;
    helpTitle: string;
    helpBody: string;
    helpTip: string;
  }
> = {
  grid: {
    title: 'Ma trận 4 góc',
    subtitle: 'Phân loại công việc theo mức độ quan trọng và khẩn cấp để biết làm gì trước.',
    helpTitle: 'Ma trận Eisenhower hoạt động thế nào?',
    helpBody:
      'Mọi việc được chia vào 4 ô: Q1 (Làm ngay), Q2 (Lên lịch dài hạn), Q3 (Ủy quyền / xử lý nhanh) và Q4 (Để sau). Bạn có thể kéo thả thẻ giữa các ô bất kỳ lúc nào.',
    helpTip: 'Dành nhiều thời gian cho Q2 sẽ giúp bạn ít bị "chữa cháy" ở Q1 hơn.',
  },
  plane: {
    title: 'Bản đồ tọa độ 10×10',
    subtitle: 'Mỗi vòng tròn là một công việc. Kéo thả trực tiếp trên lưới để chấm lại mức độ.',
    helpTitle: 'Cách đọc bản đồ tọa độ',
    helpBody:
      'Trục ngang là Khẩn cấp (từ trái 1 → phải 10). Trục dọc là Quan trọng (từ dưới 1 → trên 10). Vòng tròn càng to nghĩa là thời lượng ước tính càng dài; con số bên trong là Điểm ưu tiên.',
    helpTip: 'Bấm vào một vòng tròn để xem chi tiết bên phải, hoặc nhấp đúp để chỉnh sửa.',
  },
  list: {
    title: 'Danh sách ưu tiên',
    subtitle: 'Xem toàn bộ công việc dưới dạng bảng để dễ so sánh điểm và hạn chót.',
    helpTitle: 'Cách sắp xếp bảng công việc',
    helpBody:
      'Bấm vào tiêu đề cột (QT, KC, Điểm, Thời lượng, Hạn chót) để đổi thứ tự tăng/giảm dần. Điểm ưu tiên (0–100) tự tính từ độ quan trọng, khẩn cấp, ảnh hưởng, độ khó và hạn chót.',
    helpTip: 'Dùng nút Bộ lọc để chỉ hiện những việc phù hợp với sức lực hiện tại.',
  },
  analytics: {
    title: 'Phân tích thời gian',
    subtitle: 'Kiểm tra tỷ lệ phân bổ thời gian thực tế so với mức cân bằng khuyến nghị.',
    helpTitle: 'Hiểu các chỉ số phân tích',
    helpBody:
      'Mô hình Eisenhower khuyến nghị dành khoảng 20% thời gian cho Q1, 60% cho Q2, 15% cho Q3 và dưới 5% cho Q4. Biểu đồ này giúp bạn nhận ra khi nào mình đang bị cuốn vào việc gấp.',
    helpTip: 'Hoàn thành các phiên Pomodoro trong chế độ Tập trung để cập nhật tiến độ ngày.',
  },
  achievements: {
    title: 'Thành tựu',
    subtitle: 'Nhìn lại các cột mốc bạn đã mở khóa và toàn bộ công việc bạn đã đưa về đích.',
    helpTitle: 'Mục Thành tựu ghi nhận gì?',
    helpBody:
      'Mỗi lần bạn hoàn thành công việc, bước con hoặc phiên tập trung, các cột mốc sẽ tự động cập nhật. Đây là nơi để bạn nhìn lại sự tiến bộ của mình.',
    helpTip: 'Bấm "Mở lại việc" nếu bạn cần khôi phục một mục đã hoàn thành.',
  },
};

interface ToastState {
  message: string;
  undo?: () => void;
}

const GUIDE_DISMISSED_KEY = 'tamdiem_dismissed_guides_v2';

const TAB_GUIDES: Record<
  MatrixViewMode,
  { heading: string; steps: { title: string; body: string }[] }
> = {
  grid: {
    heading: 'Hướng dẫn nhanh — Ma trận 4 góc',
    steps: [
      {
        title: '1. Thêm & ghim việc',
        body: 'Bấm Thêm việc, chọn mức Quan trọng & Khẩn cấp để xem trước vị trí trên ma trận.',
      },
      {
        title: '2. Bấm xem chi tiết',
        body: 'Chạm vào tên công việc để xem đầy đủ ghi chú, các bước con hoặc bắt đầu Tập trung.',
      },
      {
        title: '3. Kéo thả linh hoạt',
        body: 'Kéo thả thẻ giữa 4 ô Q1–Q4 bất kỳ lúc nào để đổi mức ưu tiên nhanh chóng.',
      },
    ],
  },
  plane: {
    heading: 'Hướng dẫn nhanh — Bản đồ tọa độ',
    steps: [
      {
        title: '1. Đọc 2 trục tọa độ',
        body: 'Trục ngang là Khẩn cấp (trái → phải), trục dọc là Quan trọng (dưới → trên).',
      },
      {
        title: '2. Bật / khóa kéo thả',
        body: 'Dùng nút Kéo thả trên đầu bản đồ để tránh chạm nhầm khi đang cuộn trang trên điện thoại.',
      },
      {
        title: '3. Xem & chấm lại điểm',
        body: 'Chạm vào vòng tròn để xem chi tiết bên cạnh, hoặc kéo trực tiếp để đổi vị trí chính xác.',
      },
    ],
  },
  list: {
    heading: 'Hướng dẫn nhanh — Danh sách ưu tiên',
    steps: [
      {
        title: '1. Sắp xếp theo cột',
        body: 'Bấm vào tiêu đề cột (QT, KC, Điểm, Thời lượng, Hạn chót) để đổi thứ tự tăng/giảm.',
      },
      {
        title: '2. Xem chi tiết hoặc sửa nhanh',
        body: 'Bấm vào tên việc để xem toàn bộ thông tin, hoặc bấm biểu tượng cây viết để sửa trực tiếp.',
      },
      {
        title: '3. Lọc theo sức lực',
        body: 'Dùng nút Bộ lọc để chỉ hiện những việc vừa với năng lượng hiện tại hoặc lĩnh vực bạn cần.',
      },
    ],
  },
  analytics: {
    heading: 'Hướng dẫn nhanh — Phân tích thời gian',
    steps: [
      {
        title: '1. So sánh tỷ lệ 4 góc',
        body: 'Đối chiếu thời gian thực tế của bạn với mức cân bằng lý tưởng 20 / 60 / 15 / 5.',
      },
      {
        title: '2. Theo dõi năng lượng & lĩnh vực',
        body: 'Xem nhóm việc nào đang chiếm nhiều thời lượng nhất để điều phối lịch ngày hợp lý.',
      },
      {
        title: '3. Tích lũy từ Tập trung',
        body: 'Hoàn thành các phiên trong chế độ Tập trung để cập nhật tiến độ mục tiêu ngày.',
      },
    ],
  },
  achievements: {
    heading: 'Hướng dẫn nhanh — Thành tựu',
    steps: [
      {
        title: '1. Tích XP & thăng cấp',
        body: 'Mỗi việc hoàn thành, bước con và phiên tập trung thật đều cộng XP giúp tăng danh hiệu.',
      },
      {
        title: '2. Săn huy hiệu bí ẩn',
        body: 'Có nhiều huy hiệu đặc biệt đang ẩn — hãy tiếp tục hoàn thành việc để mở khóa dần.',
      },
      {
        title: '3. Xem Nhật ký chiến thắng',
        body: 'Chuyển sang tab Nhật ký chiến thắng ngay phía trên để nhìn lại toàn bộ việc đã làm xong.',
      },
    ],
  },
};

function loadDismissedGuides(): Partial<Record<MatrixViewMode, boolean>> {
  try {
    const raw = localStorage.getItem(GUIDE_DISMISSED_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Partial<Record<MatrixViewMode, boolean>>) : {};
  } catch {
    return {};
  }
}

function EisenhowerApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [prefs, setPrefs] = useState<UserPreferences>({
    ownerId: '',
    displayName: '',
    theme: 'light',
    soundEnabled: true,
    dailyFocusGoalMinutes: 120,
    defaultPomodoroMinutes: 25,
    sampleSeeded: false,
  });

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [sessions, setSessions] = useState<FocusSessionRecord[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [dataError, setDataError] = useState('');
  const [seeding, setSeeding] = useState(false);

  // UI view state
  const [viewMode, setViewMode] = useState<MatrixViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [energyFilter, setEnergyFilter] = useState<EnergyLevel | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | 'all'>('all');
  const [showCompleted, setShowCompleted] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isAppFullscreen, setIsAppFullscreen] = useState(false);
  const [dismissedGuides, setDismissedGuides] = useState<Partial<Record<MatrixViewMode, boolean>>>(
    () => loadDismissedGuides()
  );

  // Modals
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [composerInitialQ, setComposerInitialQ] = useState<QuadrantId | undefined>(undefined);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [rouletteOpen, setRouletteOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryMeta[]>(() => loadCategories());
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);

  const handleChangeCategories = useCallback((next: CategoryMeta[]) => {
    setCategories(next);
    saveCategories(next);
    setCategoryFilter((curr) => (curr === 'all' || next.some((c) => c.id === curr) ? curr : 'all'));
  }, []);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const [headerVisible, setHeaderVisible] = useState(true);
  const [guestBannerDismissed, setGuestBannerDismissed] = useState(false);
  const [driftDismissed, setDriftDismissed] = useState(false);
  const [driftConfirmOpen, setDriftConfirmOpen] = useState(false);
  const [celebration, setCelebration] = useState<{
    title: string;
    subtitle: string;
    unlockedBadgeTitle?: string | null;
  } | null>(null);
  const lastScrollYRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const menuDropdownRef = useRef<HTMLDivElement>(null);
  const [menuCoords, setMenuCoords] = useState<{ top: number; left: number; width: number } | null>(null);

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ message, undo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const switchView = useCallback(
    (next: MatrixViewMode) => {
      playSoftTick(prefs.soundEnabled);
      setViewMode(next);
      setMenuOpen(false);
      setFiltersOpen(false);
      setHeaderVisible(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [prefs.soundEnabled]
  );

  // Auto-hide sticky header when scrolling down, show immediately when scrolling up
  useEffect(() => {
    lastScrollYRef.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;
      if (y <= 48 || menuOpen) {
        setHeaderVisible(true);
      } else if (delta > 6 && y > 80) {
        setHeaderVisible(false);
      } else if (delta < -6) {
        setHeaderVisible(true);
      }
      lastScrollYRef.current = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [menuOpen]);

  const dismissGuide = (tab: MatrixViewMode) => {
    playSoftTick(prefs.soundEnabled);
    setDismissedGuides((prev) => {
      const next = { ...prev, [tab]: true };
      try {
        localStorage.setItem(GUIDE_DISMISSED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage failures
      }
      return next;
    });
  };

  // Sync fullscreen state across Escape / F11 / FocusMode
  useEffect(() => {
    const onFsChange = () => {
      setIsAppFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleAppFullscreen = async () => {
    setMenuOpen(false);
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      showToast('Trình duyệt không cho phép toàn màn hình trong cửa sổ này.');
    }
  };

  const reopenGuide = () => {
    playSoftTick(prefs.soundEnabled);
    setDismissedGuides({});
    setMenuOpen(false);
    try {
      localStorage.removeItem(GUIDE_DISMISSED_KEY);
    } catch {
      // Ignore storage failures
    }
    showToast('Đã bật lại hướng dẫn người mới cho tất cả các tab.');
  };

  const recomputeMenuPosition = useCallback(() => {
    const btn = menuBtnRef.current;
    if (!btn) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = btn.getBoundingClientRect();
    const width = Math.min(248, Math.max(200, vw - 24));
    const estHeight = menuDropdownRef.current?.offsetHeight || 260;

    // Align right edge of menu with right edge of button, then strictly clamp inside viewport [12, vw - width - 12]
    const rawLeft = rect.right - width;
    const left = Math.max(12, Math.min(vw - width - 12, rawLeft));

    // Flip upward if not enough room below
    const spaceBelow = vh - rect.bottom - 12 - 8;
    const rawTop = spaceBelow < estHeight && rect.top - 12 - 8 > spaceBelow
      ? rect.top - 8 - estHeight
      : rect.bottom + 8;
    const top = Math.max(12, Math.min(vh - estHeight - 12, rawTop));

    setMenuCoords({ top, left, width });
  }, []);

  useLayoutEffect(() => {
    if (!menuOpen) return;
    recomputeMenuPosition();
    const raf = window.requestAnimationFrame(recomputeMenuPosition);
    return () => window.cancelAnimationFrame(raf);
  }, [menuOpen, recomputeMenuPosition]);

  // Close utility menu on outside click / Esc and reposition on resize/scroll
  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (menuBtnRef.current?.contains(target)) return;
      if (menuDropdownRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    document.addEventListener('keydown', onEsc);
    window.addEventListener('resize', recomputeMenuPosition);
    window.addEventListener('scroll', recomputeMenuPosition, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      document.removeEventListener('keydown', onEsc);
      window.removeEventListener('resize', recomputeMenuPosition);
      window.removeEventListener('scroll', recomputeMenuPosition, true);
    };
  }, [menuOpen, recomputeMenuPosition]);

  // Apply Tailwind v4 class-based dark mode cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [prefs.theme]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setGuestMode(false);
        setAuthError('');
      }
    });
    return unsub;
  }, []);

  // Load user preferences & subscribe to Firestore tasks when authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    let unsubTasks: (() => void) | null = null;
    let cancelled = false;

    setLoadingTasks(true);
    setDataError('');

    loadOrCreateUserPreferences(user)
      .then((loaded) => {
        if (!cancelled) setPrefs(loaded);
      })
      .catch(() => {
        if (!cancelled) {
          setDataError('Không thể tải cài đặt tài khoản. Vui lòng thử tải lại trang.');
        }
      });

    loadFocusSessions(user.uid)
      .then((loaded) => {
        if (!cancelled) setSessions(loaded);
      })
      .catch(() => {
        // Non-blocking for initial matrix render
      });

    unsubTasks = subscribeUserTasks(
      user.uid,
      (nextTasks) => {
        if (cancelled) return;
        setTasks(nextTasks);
        setLoadingTasks(false);
      },
      () => {
        if (cancelled) return;
        setDataError('Không thể đồng bộ danh sách công việc. Vui lòng kiểm tra quyền truy cập.');
        setLoadingTasks(false);
      }
    );

    return () => {
      cancelled = true;
      if (unsubTasks) unsubTasks();
    };
  }, [authReady, user]);

  // Keyboard shortcuts
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!user && !guestMode) return;
      if (composerOpen || detailTaskId || focusTaskId || rouletteOpen || trashOpen) return;
      if (isTypingTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        setEditingTask(null);
        setComposerInitialQ(undefined);
        setComposerOpen(true);
      } else if (key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (key === '1') {
        switchView('grid');
      } else if (key === '2') {
        switchView('plane');
      } else if (key === '3') {
        switchView('list');
      } else if (key === '4') {
        switchView('analytics');
      } else if (key === '5') {
        switchView('achievements');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, guestMode, composerOpen, detailTaskId, focusTaskId, rouletteOpen, trashOpen, switchView]);

  const handleSignInGoogle = async () => {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthError('Đăng nhập Google chưa hoàn tất. Vui lòng thử lại.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleEnterPreview = () => {
    setGuestMode(true);
    setGuestBannerDismissed(false);
    setDriftDismissed(false);
    setTasks(buildGuestPreviewTasks());
    // Start with zero focus sessions so focus achievements are only unlocked honestly by the user
    setSessions([]);
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    if (guestMode && !user) {
      setGuestMode(false);
      setTasks([]);
      setSessions([]);
      return;
    }
    await signOutUser();
    setTasks([]);
    setSessions([]);
    setGuestMode(false);
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = prefs.theme === 'dark' ? 'light' : 'dark';
    setPrefs((p) => ({ ...p, theme: nextTheme }));
    if (user) {
      void updateUserPreferences(user.uid, { theme: nextTheme });
    }
  };

  const handleToggleSound = () => {
    const nextSound = !prefs.soundEnabled;
    setPrefs((p) => ({ ...p, soundEnabled: nextSound }));
    if (nextSound) {
      playMoveChime(true);
      showToast('Đã bật âm thanh hiệu ứng.');
    } else {
      showToast('Đã tắt âm thanh hiệu ứng.');
    }
    if (user) {
      void updateUserPreferences(user.uid, { soundEnabled: nextSound });
    }
  };

  const handleSeedSamples = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      await seedSampleTasksBatch(user.uid, buildSampleTaskDrafts());
      setPrefs((p) => ({ ...p, sampleSeeded: true }));
      playCompleteChime(prefs.soundEnabled);
      showToast('Đã nạp 8 công việc mẫu vào ma trận.');
    } catch {
      showToast('Không thể nạp dữ liệu mẫu. Vui lòng thử lại.');
    } finally {
      setSeeding(false);
    }
  };

  // CRUD handlers
  const handleSaveTask = async (draft: TaskDraft, editingId: string | null) => {
    if (user) {
      if (editingId) {
        await updateTaskFullDoc(editingId, draft);
        showToast('Đã cập nhật công việc trên ma trận.');
      } else {
        await createTaskDoc(user.uid, draft);
        const q = deriveQuadrant(draft.importance, draft.urgency);
        showToast(`Đã ghim vào ${q} · ${QUADRANTS[q].shortTitle}.`);
      }
      playMoveChime(prefs.soundEnabled);
      return;
    }

    const now = Date.now();
    const quadrant = deriveQuadrant(draft.importance, draft.urgency);
    if (editingId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === editingId ? { ...t, ...draft, quadrant, updatedAtMs: now } : t
        )
      );
      showToast('Đã cập nhật (bản trải nghiệm).');
    } else {
      const next: TaskItem = {
        ...draft,
        id: `preview-${now}`,
        ownerId: 'guest',
        quadrant,
        focusedMinutes: 0,
        status: 'active',
        completedAt: '',
        createdAtMs: now,
        updatedAtMs: now,
      };
      setTasks((prev) => [next, ...prev]);
      showToast(`Đã ghim vào ${quadrant} · ${QUADRANTS[quadrant].shortTitle} (bản trải nghiệm).`);
    }
    playMoveChime(prefs.soundEnabled);
  };

  const handleUpdateCoords = async (task: TaskItem, importance: number, urgency: number) => {
    const prevImp = task.importance;
    const prevUrg = task.urgency;
    const nextQ = deriveQuadrant(importance, urgency);
    playMoveChime(prefs.soundEnabled);

    if (user) {
      await moveTaskCoordsDoc(task.id, importance, urgency);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, importance, urgency, quadrant: nextQ, updatedAtMs: Date.now() }
            : t
        )
      );
    }
    showToast(`Đã chuyển sang ${nextQ} · Quan trọng ${importance} / Khẩn cấp ${urgency}.`, () => {
      if (user) void moveTaskCoordsDoc(task.id, prevImp, prevUrg);
      else {
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  importance: prevImp,
                  urgency: prevUrg,
                  quadrant: deriveQuadrant(prevImp, prevUrg),
                }
              : t
          )
        );
      }
    });
  };

  const handleMoveQuadrant = async (task: TaskItem, targetQ: QuadrantId) => {
    const coords = QUADRANTS[targetQ].defaultCoords;
    await handleUpdateCoords(task, coords.importance, coords.urgency);
  };

  const handleToggleComplete = async (task: TaskItem, actualMinutes?: number) => {
    const nextStatus = task.status === 'completed' ? 'active' : 'completed';
    if (nextStatus === 'completed') playCompleteChime(prefs.soundEnabled);
    else playSoftTick(prefs.soundEnabled);

    const shouldSyncActual =
      nextStatus === 'completed' &&
      actualMinutes !== undefined &&
      Number.isFinite(actualMinutes) &&
      actualMinutes >= 1;
    const syncedEst = shouldSyncActual ? Math.min(480, Math.round(actualMinutes)) : task.estimatedMinutes;

    // Check newly unlocked achievement before updating
    const prevUnlockedIds = new Set(
      evaluateAchievements(tasks, sessions)
        .filter((a) => a.unlocked)
        .map((a) => a.id)
    );
    const optimisticTasks = tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status: nextStatus,
            estimatedMinutes: syncedEst,
            completedAt: nextStatus === 'completed' ? new Date().toISOString() : '',
          }
        : t
    ) as TaskItem[];

    if (user) {
      await setTaskStatusDoc(task.id, nextStatus, shouldSyncActual ? syncedEst : undefined);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status: nextStatus,
                estimatedMinutes: syncedEst,
                completedAt: nextStatus === 'completed' ? new Date().toISOString() : '',
              }
            : t
        )
      );
    }

    if (nextStatus === 'completed') {
      const newlyUnlocked = evaluateAchievements(optimisticTasks, sessions).find(
        (a) => a.unlocked && !prevUnlockedIds.has(a.id)
      );
      if (newlyUnlocked) {
        playAchievementFanfare(prefs.soundEnabled);
      }
      setCelebration({
        title: newlyUnlocked
          ? 'Tuyệt vời! Bạn vừa đạt cột mốc mới'
          : 'Làm tốt lắm! Đã hoàn thành 1 việc',
        subtitle: shouldSyncActual
          ? `“${task.title}” hoàn thành trong ${formatMinutesCompact(syncedEst)} thực tế.`
          : `“${task.title}” đã được ghi vào mục Thành tựu.`,
        unlockedBadgeTitle: newlyUnlocked ? newlyUnlocked.title : null,
      });
      showToast(
        shouldSyncActual
          ? `Đã hoàn thành "${task.title}" (thực tế: ${formatMinutesCompact(syncedEst)})`
          : `Đã hoàn thành: "${task.title}"`,
        () => {
          if (user) void setTaskStatusDoc(task.id, 'active');
          else {
            setTasks((prev) =>
              prev.map((t) => (t.id === task.id ? { ...t, status: 'active', completedAt: '' } : t))
            );
          }
        }
      );
    }
  };

  const handleToggleSubtask = async (task: TaskItem, subtaskId: string) => {
    const nextSubs = task.subtasks.map((s) =>
      s.id === subtaskId ? { ...s, done: !s.done } : s
    );
    playSoftTick(prefs.soundEnabled);
    if (user) {
      await updateTaskSubtasksDoc(task.id, nextSubs);
    } else {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, subtasks: nextSubs } : t))
      );
    }
  };

  const handleRestoreFromTrash = async (task: TaskItem, restoreStatus: 'active' | 'completed' = 'active') => {
    playMoveChime(prefs.soundEnabled);
    if (user) {
      await setTaskStatusDoc(task.id, restoreStatus);
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? {
                ...t,
                status: restoreStatus,
                completedAt: restoreStatus === 'completed' ? t.completedAt || new Date().toISOString() : '',
                updatedAtMs: Date.now(),
              }
            : t
        )
      );
    }
    showToast(`Đã khôi phục "${task.title}".`);
  };

  const handleDeleteTask = async (task: TaskItem) => {
    const prevStatus: 'active' | 'completed' =
      task.status === 'completed' ? 'completed' : 'active';
    playSoftTick(prefs.soundEnabled);
    if (user) {
      await setTaskStatusDoc(task.id, 'archived');
    } else {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id ? { ...t, status: 'archived', updatedAtMs: Date.now() } : t
        )
      );
    }
    showToast(`Đã chuyển "${task.title}" vào thùng rác.`, () => {
      void handleRestoreFromTrash(task, prevStatus);
    });
  };

  const handleDeleteForever = async (task: TaskItem) => {
    playSoftTick(prefs.soundEnabled);
    if (user) {
      await deleteTaskDoc(task.id);
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
    }
    showToast(`Đã xóa vĩnh viễn "${task.title}".`);
  };

  const handleEmptyTrash = async () => {
    const ids = tasks.filter((t) => t.status === 'archived').map((t) => t.id);
    if (ids.length === 0) return;
    playSoftTick(prefs.soundEnabled);
    if (user) {
      await deleteTasksBatch(ids);
    } else {
      const idSet = new Set(ids);
      setTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
    }
    showToast(`Đã dọn sạch ${ids.length} công việc trong thùng rác.`);
  };

  const handleLogFocus = useCallback(
    async (task: TaskItem, minutes: number) => {
      if (minutes < 1) return;
      const newSession: FocusSessionRecord = {
        id: `${user ? 'local' : 'preview'}_${Date.now()}`,
        ownerId: user ? user.uid : 'guest',
        taskId: task.id,
        taskTitle: task.title,
        quadrant: task.quadrant,
        durationMinutes: minutes,
        dateKey: getTodayDateKey(),
        completedAtMs: Date.now(),
      };
      const prevUnlockedIds = new Set(
        evaluateAchievements(tasks, sessions)
          .filter((a) => a.unlocked)
          .map((a) => a.id)
      );
      const nextSessions = [newSession, ...sessions];
      const nextTasks = tasks.map((t) =>
        t.id === task.id ? { ...t, focusedMinutes: t.focusedMinutes + minutes } : t
      );

      if (user) {
        await logFocusSessionBatch(user.uid, task, minutes);
        setSessions(nextSessions);
      } else {
        setTasks(nextTasks);
        setSessions(nextSessions);
      }

      const newlyUnlocked = evaluateAchievements(nextTasks, nextSessions).find(
        (a) => a.unlocked && !prevUnlockedIds.has(a.id)
      );
      if (newlyUnlocked) {
        playAchievementFanfare(prefs.soundEnabled);
        setCelebration({
          title: 'Tuyệt vời! Bạn vừa đạt cột mốc tập trung mới',
          subtitle: `Đã ghi nhận +${minutes} phút tập trung cho “${task.title}”.`,
          unlockedBadgeTitle: newlyUnlocked.title,
        });
      }
      showToast(`Đã ghi nhận +${minutes} phút tập trung cho "${task.title}".`);
    },
    [user, tasks, sessions, showToast]
  );

  const handleExportJson = () => {
    setMenuOpen(false);
    const exportList = tasks.filter((t) => t.status !== 'archived');
    const payload = {
      exportedAt: new Date().toISOString(),
      totalTasks: exportList.length,
      tasks: exportList.map((t) => ({
        title: t.title,
        quadrant: t.quadrant,
        importance: t.importance,
        urgency: t.urgency,
        impact: t.impact,
        effort: t.effort,
        energyLevel: t.energyLevel,
        category: t.category,
        estimatedMinutes: t.estimatedMinutes,
        focusedMinutes: t.focusedMinutes,
        dueDate: t.dueDate,
        delegateTo: t.delegateTo,
        status: t.status,
        subtasks: t.subtasks,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pinpoint-eisenhower-${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất tệp sao lưu JSON.');
  };

  const handleExportImage = () => {
    setMenuOpen(false);
    exportMatrixAsPng(tasks, prefs.theme, categories);
    showToast('Đang tải ảnh ma trận Eisenhower (PNG)...');
  };

  const liveTasks = useMemo(() => tasks.filter((t) => t.status !== 'archived'), [tasks]);
  const trashedTasks = useMemo(() => tasks.filter((t) => t.status === 'archived'), [tasks]);

  // Filtered tasks
  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveTasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (viewMode === 'list' && energyFilter !== 'all' && t.energyLevel !== energyFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.description} ${t.delegateTo} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [liveTasks, categoryFilter, energyFilter, searchQuery, viewMode]);

  const activeFilterCount =
    (energyFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (showCompleted ? 1 : 0);

  // Deadline drift radar: non-urgent tasks (Q2/Q4) due within 2 days
  const driftingTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status !== 'active') return false;
      if (t.quadrant !== 'Q2' && t.quadrant !== 'Q4') return false;
      const days = getDaysUntilDue(t.dueDate);
      return days !== null && days <= 2;
    });
  }, [tasks]);

  // Balance meter counts
  const balanceStats = useMemo(() => {
    const active = tasks.filter((t) => t.status === 'active');
    const totalMinutes = active.reduce((s, t) => s + t.estimatedMinutes, 0);
    return {
      totalActive: active.length,
      totalMinutes,
      quadrants: QUADRANT_ORDER.map((qId) => {
        const list = active.filter((t) => t.quadrant === qId);
        const minutes = list.reduce((s, t) => s + t.estimatedMinutes, 0);
        const share = totalMinutes > 0 ? (minutes / totalMinutes) * 100 : 25;
        return { id: qId, count: list.length, minutes, share };
      }),
    };
  }, [tasks]);

  const activeFocusTask = tasks.find((t) => t.id === focusTaskId) || null;
  const activeDetailTask = tasks.find((t) => t.id === detailTaskId) || null;
  const headerInfo = VIEW_HEADERS[viewMode];

  // Boot loading
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] dark:bg-[#0B0F17]">
        <div className="text-sm text-slate-500 dark:text-slate-400">Đang khởi động Pinpoint...</div>
      </div>
    );
  }

  // Welcome screen before sign-in or preview
  if (!user && !guestMode) {
    return (
      <AuthWelcome
        theme={prefs.theme}
        authError={authError}
        signingIn={signingIn}
        onToggleTheme={handleToggleTheme}
        onSignInGoogle={handleSignInGoogle}
        onEnterPreview={handleEnterPreview}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col app-ambient-bg">
      {/* Clean 3-Zone Top Bar with smooth auto-hide on scroll */}
      <header
        className={`sticky top-0 z-30 bg-white/90 dark:bg-[#0D1320]/90 backdrop-blur-lg border-b border-slate-200/80 dark:border-slate-800/80 transition-transform duration-200 ease-out will-change-transform ${
          headerVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand mark + wordmark */}
          <button
            type="button"
            onClick={() => switchView('grid')}
            className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
              <rect x="2" y="2" width="11" height="11" rx="3" fill="#047857" />
              <rect x="15" y="2" width="11" height="11" rx="3" fill="#C81E1E" />
              <rect x="2" y="15" width="11" height="11" rx="3" fill="#64748B" />
              <rect x="15" y="15" width="11" height="11" rx="3" fill="#D97706" />
            </svg>
            Pinpoint
          </button>

          {/* Zone 2: 5 navigation tabs with distinct colored icons */}
          <nav
            aria-label="Chế độ xem"
            className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-800/75 text-sm"
          >
            {NAV_TABS.map((tab) => {
              const active = viewMode === tab.id;
              const TabIcon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => switchView(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium'
                  }`}
                >
                  <TabIcon className={`w-4 h-4 shrink-0 ${active ? tab.accentClass : 'opacity-70'}`} />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Primary CTA + Utility Menu (⋯) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setComposerInitialQ(undefined);
                setComposerOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-lg bg-gradient-to-r from-[#047857] to-[#0D9488] hover:from-[#065F46] hover:to-[#0F766E] text-white text-sm font-semibold shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm việc</span>
            </button>

            <div ref={menuRef} className="relative">
              <button
                ref={menuBtnRef}
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Mở menu tiện ích"
                aria-expanded={menuOpen}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen &&
                typeof document !== 'undefined' &&
                createPortal(
                  <div
                    ref={menuDropdownRef}
                    style={{
                      position: 'fixed',
                      top: menuCoords ? `${menuCoords.top}px` : '-9999px',
                      left: menuCoords ? `${menuCoords.left}px` : '-9999px',
                      width: menuCoords ? `${menuCoords.width}px` : '240px',
                      zIndex: 70,
                    }}
                    className="rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 text-sm animate-bubble-pop"
                  >
                    <button
                      type="button"
                      onClick={handleToggleAppFullscreen}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      {isAppFullscreen ? (
                        <Minimize2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      ) : (
                        <Maximize2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      )}
                      {isAppFullscreen ? 'Tắt toàn màn hình' : 'Mở toàn màn hình'}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleTheme}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {prefs.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        {prefs.theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleSound}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        {prefs.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                        {prefs.soundEnabled ? 'Tắt âm thanh hiệu ứng' : 'Bật âm thanh hiệu ứng'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setCategoryManagerOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <Settings2 className="w-4 h-4 text-[#047857] dark:text-emerald-400" />
                      Quản lý lĩnh vực
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setTrashOpen(true);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Trash2 className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
                        Thùng rác
                      </span>
                      {trashedTasks.length > 0 && (
                        <span className="font-mono text-xs font-semibold tabular-nums text-[#C81E1E] dark:text-red-400">
                          {trashedTasks.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={reopenGuide}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                    >
                      <HelpCircle className="w-4 h-4" />
                      Hiện hướng dẫn người mới
                    </button>
                    {liveTasks.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={handleExportImage}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                        >
                          <ImageDown className="w-4 h-4" />
                          Xuất ảnh ma trận (PNG)
                        </button>
                        <button
                          type="button"
                          onClick={handleExportJson}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          Xuất tệp sao lưu JSON
                        </button>
                      </>
                    )}

                    <div className="my-1.5 border-t border-slate-100 dark:border-slate-700" />

                    {guestMode && !user && (
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => {
                          setMenuOpen(false);
                          void handleSignInGoogle();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-[#047857] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                      >
                        <LogIn className="w-4 h-4" />
                        Đăng nhập Google lưu dữ liệu
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#C81E1E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      {user ? 'Đăng xuất' : 'Thoát bản trải nghiệm'}
                    </button>
                  </div>,
                  document.body
                )}
            </div>
          </div>
        </div>

        {/* Mobile nav row with crisp icons */}
        <div className="md:hidden flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800/80 px-2 h-11 overflow-x-auto">
          {NAV_TABS.map((tab) => {
            const active = viewMode === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => switchView(tab.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                <TabIcon className={`w-3.5 h-3.5 shrink-0 ${active ? '' : tab.accentClass}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content — EVERY tab opens cleanly with its OWN distinct page header at the very top */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        <div key={viewMode} className="space-y-5 animate-tab-enter">
          {/* Distinct Per-Tab Page Header Band with colored icon badge */}
          <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-slate-800/80">
            <div className="flex items-start gap-3.5 min-w-0">
              {(() => {
                const activeTabMeta = NAV_TABS.find((t) => t.id === viewMode) ?? NAV_TABS[0];
                const HeaderIcon = activeTabMeta.icon;
                return (
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${activeTabMeta.badgeBgClass}`}
                  >
                    <HeaderIcon className="w-5 h-5" />
                  </div>
                );
              })()}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {headerInfo.title}
                  </h1>
                  <HelpTip
                    title={headerInfo.helpTitle}
                    body={headerInfo.helpBody}
                    tip={headerInfo.helpTip}
                    align="left"
                    size="md"
                  />
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
                  {headerInfo.subtitle}
                </p>
              </div>
            </div>

            {/* Compact, context-aware right-hand controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {(viewMode === 'grid' || viewMode === 'list') && liveTasks.length > 0 && (
                <>
                  <div className="relative w-48 sm:w-56">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm việc..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setFiltersOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      filtersOpen || activeFilterCount > 0
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    Bộ lọc{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                  </button>
                </>
              )}

              {viewMode === 'plane' && liveTasks.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Lọc theo mức năng lượng"
                    value={energyFilter}
                    onChange={(e) => setEnergyFilter(e.target.value as EnergyLevel | 'all')}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="all">Mọi mức năng lượng</option>
                    {(Object.keys(ENERGY_OPTIONS) as EnergyLevel[]).map((level) => (
                      <option key={level} value={level}>
                        Năng lượng: {ENERGY_OPTIONS[level].shortLabel}
                      </option>
                    ))}
                  </select>
                  <HelpTip
                    title="Lọc theo năng lượng"
                    body="Những công việc không khớp mức năng lượng bạn chọn sẽ mờ đi để bạn dễ nhìn ra việc phù hợp nhất ngay lúc này."
                    align="right"
                  />
                </div>
              )}

              {viewMode === 'grid' && liveTasks.length > 0 && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRouletteOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Dices className="w-4 h-4 text-[#047857] dark:text-emerald-400" />
                    Chọn việc nhanh
                  </button>
                  <HelpTip
                    title="Chọn việc nhanh (quay ngẫu nhiên)"
                    body="Khi nhìn nhiều việc quá không biết làm gì trước, công cụ này sẽ quay chọn 1 việc ưu tiên cao phù hợp với số phút và năng lượng bạn đang có."
                    align="right"
                  />
                </div>
              )}

            </div>
          </section>

          {/* Collapsible Filter Drawer (progressive disclosure!) */}
          {(viewMode === 'grid' || viewMode === 'list') && filtersOpen && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 text-sm">
              <div className="space-y-2 max-w-lg">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <span>Lọc theo sức tập trung cần dùng</span>
                  <HelpTip
                    title="Chức năng này dùng để làm gì?"
                    body="Giúp bạn chọn nhanh việc phù hợp với trạng thái cơ thể lúc này: đang mệt thì lọc 'Việc nhẹ', đang tỉnh táo thì lọc 'Tập trung cao'."
                    align="left"
                  />
                </div>
                <EnergySegmentedControl
                  value={energyFilter}
                  includeAll
                  onChange={setEnergyFilter}
                  showCaption
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Lĩnh vực</span>
                  <select
                    aria-label="Lọc theo lĩnh vực"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as TaskCategory | 'all')}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="all">Mọi lĩnh vực</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setCategoryManagerOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#047857] dark:text-emerald-400 hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <Settings2 className="w-3.5 h-3.5" />
                    Tùy chỉnh
                  </button>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showCompleted}
                    onChange={(e) => setShowCompleted(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 accent-slate-900 dark:accent-white"
                  />
                  Hiện cả công việc đã xong
                </label>

                {activeFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEnergyFilter('all');
                      setCategoryFilter('all');
                      setShowCompleted(false);
                    }}
                    className="ml-auto text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 cursor-pointer"
                  >
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Tailored Per-Tab Beginner Quick-Start Strip (reappears across ALL tabs when reset!) */}
          {!dismissedGuides[viewMode] && (
            <div className="bg-white dark:bg-[#111827] border border-emerald-200/70 dark:border-emerald-900/60 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1 space-y-2.5">
                <p className="text-xs font-semibold text-[#047857] dark:text-emerald-400">
                  {TAB_GUIDES[viewMode].heading}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {TAB_GUIDES[viewMode].steps.map((step) => (
                    <div key={step.title}>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {step.title}
                      </span>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                        {step.body}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissGuide(viewMode)}
                className="inline-flex items-center gap-1 self-start lg:self-center px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Đã hiểu
              </button>
            </div>
          )}

          {/* Grid-only symmetrical balance panel + Drift alert */}
          {viewMode === 'grid' && liveTasks.length > 0 && (
            <div className="space-y-3">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
                {/* Clean single-row header with concise title left and total right */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      Phân bổ 4 góc
                    </span>
                    <HelpTip
                      title="Thanh phân bổ 4 góc"
                      body="Cho bạn biết tổng số việc và thời lượng đang tập trung ở mỗi góc phần tư. Lý tưởng nhất là phần màu xanh lá (Q2) chiếm tỷ trọng lớn nhất."
                      align="left"
                    />
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    Tổng: {balanceStats.totalActive} việc · {formatMinutesCompact(balanceStats.totalMinutes)}
                  </span>
                </div>

                {/* Proportional 4-segment bar */}
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-slate-800">
                  {balanceStats.totalMinutes > 0 &&
                    balanceStats.quadrants.map((q) =>
                      q.share > 0 ? (
                        <div
                          key={q.id}
                          style={{
                            width: `${q.share}%`,
                            backgroundColor:
                              prefs.theme === 'dark' ? QUADRANTS[q.id].hexDark : QUADRANTS[q.id].hex,
                          }}
                          className="h-full transition-all duration-300"
                          title={`${q.id}: ${Math.round(q.share)}%`}
                        />
                      ) : null
                    )}
                </div>

                {/* Symmetrical 2x2 (mobile) / 4-column (desktop) summary grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {balanceStats.quadrants.map((q) => (
                    <div
                      key={q.id}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800/80 min-w-0"
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className={`w-2 h-2 rounded-xs shrink-0 ${QUADRANTS[q.id].dotClass}`} />
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {q.id}
                        </span>
                      </span>
                      <span className="text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {q.count} việc · <span className="font-mono">{formatMinutesCompact(q.minutes)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {driftingTasks.length > 0 && !driftDismissed && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#2B1B07]/70 border border-[#FDE68A] dark:border-[#78350F] text-xs">
                  <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#92400E] dark:text-[#FCD34D]">
                      Sắp đến hạn ({driftingTasks.length} việc):
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">
                      <em>“{driftingTasks[0].title}”</em> đang ở {driftingTasks[0].quadrant} nhưng hạn trong 48 giờ.
                    </span>
                    <HelpTip
                      title="Cảnh báo trôi hạn chót"
                      body="Khi một công việc ở nhóm Không khẩn cấp (Q2 hoặc Q4) còn dưới 2 ngày là đến hạn, hệ thống nhắc bạn đẩy nó lên mức Khẩn cấp để kịp xử lý."
                      align="left"
                    />
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const target = driftingTasks[0];
                        void handleUpdateCoords(target, target.importance, Math.max(8, target.urgency));
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-[#92400E] dark:text-[#FCD34D] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Đẩy lên Khẩn cấp
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDriftConfirmOpen(true)}
                      aria-label="Ẩn cảnh báo sắp đến hạn"
                      className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline underline-offset-2 whitespace-nowrap cursor-pointer"
                    >
                      Ẩn
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error notice */}
          {dataError && (
            <div className="px-4 py-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-[#991B1B] dark:text-red-300">
              {dataError}
            </div>
          )}

          {/* Loading skeleton */}
          {loadingTasks ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-[#111827]/60 animate-pulse"
                />
              ))}
            </div>
          ) : liveTasks.length === 0 && user ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center max-w-2xl mx-auto my-8">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
                Bắt đầu với ma trận trống của bạn
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Hãy thêm công việc đầu tiên và chọn mức độ quan trọng, khẩn cấp để ghim trực tiếp lên ma trận. Hoặc nạp 8 công việc mẫu để dùng thử ngay.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTask(null);
                    setComposerInitialQ('Q1');
                    setComposerOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Thêm công việc đầu tiên
                </button>
                {!prefs.sampleSeeded && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedSamples}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    {seeding ? 'Đang nạp...' : 'Nạp 8 công việc mẫu'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {viewMode === 'grid' && (
                <MatrixGridView
                  tasks={filteredTasks}
                  categories={categories}
                  energyFilter={energyFilter}
                  showCompleted={showCompleted}
                  hasActiveFilters={activeFilterCount > 0 || searchQuery.trim().length > 0}
                  onAddInQuadrant={(q) => {
                    setEditingTask(null);
                    setComposerInitialQ(q);
                    setComposerOpen(true);
                  }}
                  onViewTask={(t) => setDetailTaskId(t.id)}
                  onEditTask={(t) => {
                    setEditingTask(t);
                    setComposerOpen(true);
                  }}
                  onToggleComplete={handleToggleComplete}
                  onToggleSubtask={handleToggleSubtask}
                  onMoveQuadrant={handleMoveQuadrant}
                  onStartFocus={(t) => setFocusTaskId(t.id)}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {viewMode === 'plane' && (
                <CoordinatePlaneView
                  tasks={filteredTasks}
                  categories={categories}
                  energyFilter={energyFilter}
                  onUpdateCoords={handleUpdateCoords}
                  onViewTask={(t) => setDetailTaskId(t.id)}
                  onEditTask={(t) => {
                    setEditingTask(t);
                    setComposerOpen(true);
                  }}
                  onStartFocus={(t) => setFocusTaskId(t.id)}
                />
              )}

              {viewMode === 'list' && (
                <TaskListView
                  tasks={filteredTasks}
                  categories={categories}
                  showCompleted={showCompleted}
                  onToggleComplete={handleToggleComplete}
                  onViewTask={(t) => setDetailTaskId(t.id)}
                  onEditTask={(t) => {
                    setEditingTask(t);
                    setComposerOpen(true);
                  }}
                  onStartFocus={(t) => setFocusTaskId(t.id)}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {viewMode === 'analytics' && (
                <AnalyticsView
                  tasks={tasks}
                  categories={categories}
                  sessions={sessions}
                  dailyGoalMinutes={prefs.dailyFocusGoalMinutes}
                  isDark={prefs.theme === 'dark'}
                />
              )}

              {viewMode === 'achievements' && (
                <AchievementsView
                  tasks={tasks}
                  categories={categories}
                  sessions={sessions}
                  onRestoreTask={handleToggleComplete}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Modals */}
      <TaskComposerModal
        isOpen={composerOpen}
        editingTask={editingTask}
        initialQuadrant={composerInitialQ}
        existingTasks={tasks}
        categories={categories}
        soundEnabled={prefs.soundEnabled}
        onOpenCategoryManager={() => setCategoryManagerOpen(true)}
        onClose={() => {
          setComposerOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <CategoryManagerModal
        isOpen={categoryManagerOpen}
        categories={categories}
        onClose={() => setCategoryManagerOpen(false)}
        onChangeCategories={handleChangeCategories}
      />

      <TrashModal
        isOpen={trashOpen}
        trashedTasks={trashedTasks}
        categories={categories}
        onClose={() => setTrashOpen(false)}
        onRestoreTask={(t) => void handleRestoreFromTrash(t, 'active')}
        onDeleteForever={(t) => void handleDeleteForever(t)}
        onEmptyTrash={() => void handleEmptyTrash()}
      />

      <TaskDetailModal
        task={activeDetailTask}
        categories={categories}
        onClose={() => setDetailTaskId(null)}
        onEdit={(t) => {
          setEditingTask(t);
          setComposerOpen(true);
        }}
        onStartFocus={(t) => setFocusTaskId(t.id)}
        onToggleComplete={handleToggleComplete}
        onToggleSubtask={handleToggleSubtask}
        onDelete={handleDeleteTask}
      />

      <FocusModeModal
        task={activeFocusTask}
        defaultMinutes={prefs.defaultPomodoroMinutes}
        soundEnabled={prefs.soundEnabled}
        onClose={() => setFocusTaskId(null)}
        onToggleSubtask={handleToggleSubtask}
        onLogFocus={handleLogFocus}
        onCompleteTask={handleToggleComplete}
      />

      <RouletteModal
        isOpen={rouletteOpen}
        tasks={tasks}
        soundEnabled={prefs.soundEnabled}
        onClose={() => setRouletteOpen(false)}
        onStartFocus={(t) => setFocusTaskId(t.id)}
      />

      {/* In-app confirmation dialog for hiding Deadline Drift Alert */}
      {driftConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drift-confirm-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDriftConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div>
              <h2
                id="drift-confirm-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-white"
              >
                Ẩn cảnh báo sắp đến hạn?
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                Bạn đang có <strong>{driftingTasks.length} công việc</strong> ở nhóm Q2/Q4 sẽ đến hạn trong 48 giờ. Ẩn thông báo chỉ giúp gọn màn hình tạm thời, công việc vẫn giữ nguyên trên ma trận và sẽ nhắc lại khi bạn tải lại ứng dụng.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDriftConfirmOpen(false)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Giữ lại
              </button>
              <button
                type="button"
                onClick={() => {
                  setDriftDismissed(true);
                  setDriftConfirmOpen(false);
                  showToast('Đã ẩn cảnh báo sắp đến hạn trong phiên này.');
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 cursor-pointer"
              >
                Xác nhận ẩn
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Celebratory completion / achievement banner */}
      {celebration && (
        <CelebrationBanner
          title={celebration.title}
          subtitle={celebration.subtitle}
          unlockedBadgeTitle={celebration.unlockedBadgeTitle}
          onViewAchievements={() => switchView('achievements')}
          onClose={() => setCelebration(null)}
        />
      )}

      {/* Compact dismissible guest mode badge (reappears next session) */}
      {guestMode && !user && !guestBannerDismissed && !toast && (
        <div className="fixed bottom-4 right-4 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/95 dark:bg-[#1E293B]/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-lg text-xs">
          <span className="text-slate-600 dark:text-slate-300">Chế độ xem thử</span>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleSignInGoogle}
            className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white underline underline-offset-2 hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            Đăng nhập để lưu
          </button>
          <button
            type="button"
            onClick={() => setGuestBannerDismissed(true)}
            aria-label="Đóng thông báo chế độ xem thử"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 -mr-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Undo / Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xl text-sm max-w-[92vw]"
        >
          <span className="truncate">{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="inline-flex items-center gap-1 font-semibold text-emerald-300 dark:text-[#047857] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Hoàn tác
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EisenhowerApp />
    </ErrorBoundary>
  );
}
