import {
  QUADRANTS,
  QUADRANT_ORDER,
  type CategoryMeta,
  type TaskItem,
  type ThemeMode,
  computePriorityScore,
  formatDueLabel,
  formatMinutesCompact,
  getTodayDateKey,
} from '../types/matrix';
import { DEFAULT_CATEGORIES, getCategoryMeta } from './customCategories';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Fill remaining words onto last line with ellipsis if needed
        const rest = [current, ...words.slice(i + 1)].join(' ');
        let truncated = rest;
        while (ctx.measureText(truncated).width > maxWidth && truncated.length > 3) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        if (truncated !== rest) {
          truncated = `${truncated.slice(0, Math.max(0, truncated.length - 1)).trimEnd()}…`;
        }
        lines.push(truncated);
        return lines;
      }
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a crisp 2x Retina PNG poster of the user's Eisenhower Matrix
 * using HTML5 Canvas and triggers a clean browser download.
 */
export function exportMatrixAsPng(
  tasks: TaskItem[],
  theme: ThemeMode,
  categories: CategoryMeta[] = DEFAULT_CATEGORIES
): void {
  const isDark = theme === 'dark';
  const activeTasks = tasks.filter((t) => t.status === 'active');

  const scale = 2;
  const W = 1280;
  const padX = 48;
  const padTop = 44;
  const padBottom = 40;
  const colGap = 24;
  const rowGap = 24;
  const qW = (W - padX * 2 - colGap) / 2;
  const cardPadX = 16;
  const cardPadY = 12;
  const cardGap = 10;
  const qHeaderH = 68;
  const qPad = 20;

  // Group and sort tasks by priority score per quadrant
  const grouped = QUADRANT_ORDER.reduce((acc, qId) => {
    acc[qId] = activeTasks
      .filter((t) => t.quadrant === qId)
      .sort(
        (a, b) =>
          computePriorityScore(b.importance, b.urgency, b.impact, b.effort, b.dueDate) -
          computePriorityScore(a.importance, a.urgency, a.impact, a.effort, a.dueDate)
      );
    return acc;
  }, {} as Record<typeof QUADRANT_ORDER[number], TaskItem[]>);

  // Measure pass using a temporary canvas
  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  if (!mCtx) return;

  const fontSans = '"Be Vietnam Pro", system-ui, -apple-system, sans-serif';
  const fontDisplay = '"Bricolage Grotesque", "Be Vietnam Pro", system-ui, sans-serif';

  mCtx.font = `600 15px ${fontSans}`;
  const cardHeights: Record<string, number[]> = {};
  QUADRANT_ORDER.forEach((qId) => {
    cardHeights[qId] = grouped[qId].map((task) => {
      const lines = wrapText(mCtx, task.title, qW - qPad * 2 - cardPadX * 2 - 42, 2);
      return cardPadY * 2 + lines.length * 20 + 22;
    });
  });

  const calcQuadrantHeight = (qId: typeof QUADRANT_ORDER[number]) => {
    const heights = cardHeights[qId];
    if (heights.length === 0) return 210;
    const sum = heights.reduce((s, h) => s + h, 0) + cardGap * (heights.length - 1);
    return Math.max(210, qPad + qHeaderH + sum + qPad);
  };

  const topRowH = Math.max(calcQuadrantHeight('Q1'), calcQuadrantHeight('Q2'));
  const bottomRowH = Math.max(calcQuadrantHeight('Q3'), calcQuadrantHeight('Q4'));

  const headerH = 112;
  const barSectionH = 44;
  const footerH = 44;
  const H = padTop + headerH + barSectionH + topRowH + rowGap + bottomRowH + footerH + padBottom;

  // Render canvas
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(scale, scale);

  // Palette
  const bg = isDark ? '#0B0F17' : '#F6F7F9';
  const ink = isDark ? '#F1F5F9' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#64748B';
  const cardBg = isDark ? '#111827' : '#FFFFFF';
  const cardBorder = isDark ? '#1E293B' : '#E2E8F0';
  const divider = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';

  const qTheme = {
    Q1: {
      bg: isDark ? '#2A1013' : '#FEF2F2',
      border: isDark ? '#7F1D1D' : '#FECACA',
      accent: isDark ? '#F87171' : '#C81E1E',
      title: isDark ? '#FCA5A5' : '#991B1B',
    },
    Q2: {
      bg: isDark ? '#0A251D' : '#ECFDF5',
      border: isDark ? '#065F46' : '#A7F3D0',
      accent: isDark ? '#34D399' : '#047857',
      title: isDark ? '#6EE7B7' : '#065F46',
    },
    Q3: {
      bg: isDark ? '#2B1B07' : '#FFFBEB',
      border: isDark ? '#78350F' : '#FDE68A',
      accent: isDark ? '#FBBF24' : '#B45309',
      title: isDark ? '#FCD34D' : '#92400E',
    },
    Q4: {
      bg: isDark ? '#141C2B' : '#F1F5F9',
      border: isDark ? '#334155' : '#CBD5E1',
      accent: isDark ? '#94A3B8' : '#475569',
      title: isDark ? '#CBD5E1' : '#334155',
    },
  };

  // Fill background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.textBaseline = 'top';
  ctx.fillStyle = ink;
  ctx.font = `700 34px ${fontDisplay}`;
  ctx.fillText('Pinpoint — Ma trận Eisenhower', padX, padTop);

  const totalMinutes = activeTasks.reduce((s, t) => s + t.estimatedMinutes, 0);
  const nowStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  ctx.fillStyle = muted;
  ctx.font = `400 15px ${fontSans}`;
  ctx.fillText(
    `Ngày xuất: ${nowStr}   ·   ${activeTasks.length} công việc đang mở   ·   Tổng ước tính: ${formatMinutesCompact(totalMinutes)}`,
    padX,
    padTop + 48
  );

  // Proportional balance bar
  const barY = padTop + headerH - 8;
  const barW = W - padX * 2;
  const barH = 10;
  roundRectPath(ctx, padX, barY, barW, barH, 5);
  ctx.fillStyle = isDark ? '#1E293B' : '#E2E8F0';
  ctx.fill();

  if (totalMinutes > 0) {
    ctx.save();
    roundRectPath(ctx, padX, barY, barW, barH, 5);
    ctx.clip();
    let curX = padX;
    QUADRANT_ORDER.forEach((qId) => {
      const qMin = grouped[qId].reduce((s, t) => s + t.estimatedMinutes, 0);
      if (qMin <= 0) return;
      const segW = (qMin / totalMinutes) * barW;
      ctx.fillStyle = qTheme[qId].accent;
      ctx.fillRect(curX, barY, segW + 0.5, barH);
      curX += segW;
    });
    ctx.restore();
  }

  // Draw 4 quadrants
  const positions: Record<typeof QUADRANT_ORDER[number], { x: number; y: number; h: number }> = {
    Q1: { x: padX, y: padTop + headerH + barSectionH - 12, h: topRowH },
    Q2: { x: padX + qW + colGap, y: padTop + headerH + barSectionH - 12, h: topRowH },
    Q3: { x: padX, y: padTop + headerH + barSectionH - 12 + topRowH + rowGap, h: bottomRowH },
    Q4: { x: padX + qW + colGap, y: padTop + headerH + barSectionH - 12 + topRowH + rowGap, h: bottomRowH },
  };

  QUADRANT_ORDER.forEach((qId) => {
    const pos = positions[qId];
    const qt = qTheme[qId];
    const meta = QUADRANTS[qId];
    const list = grouped[qId];
    const qMin = list.reduce((s, t) => s + t.estimatedMinutes, 0);

    // Quadrant container
    roundRectPath(ctx, pos.x, pos.y, qW, pos.h, 18);
    ctx.fillStyle = qt.bg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = qt.border;
    ctx.stroke();

    // Quadrant header
    ctx.fillStyle = qt.title;
    ctx.font = `700 20px ${fontDisplay}`;
    ctx.fillText(`${qId}. ${meta.shortTitle}`, pos.x + qPad, pos.y + qPad);

    ctx.fillStyle = muted;
    ctx.font = `400 13px ${fontSans}`;
    ctx.fillText(
      `${meta.fullLabel}  ·  ${list.length} việc  ·  ${formatMinutesCompact(qMin)}`,
      pos.x + qPad,
      pos.y + qPad + 28
    );

    // Divider line
    ctx.fillStyle = divider;
    ctx.fillRect(pos.x + qPad, pos.y + qPad + 54, qW - qPad * 2, 1);

    // Task cards or empty note
    let cardY = pos.y + qPad + qHeaderH;
    if (list.length === 0) {
      ctx.fillStyle = muted;
      ctx.font = `400 14px ${fontSans}`;
      ctx.fillText('Chưa có công việc trong ô này.', pos.x + qPad, cardY + 12);
    } else {
      list.forEach((task, idx) => {
        const ch = cardHeights[qId][idx];
        const cx = pos.x + qPad;
        const cw = qW - qPad * 2;

        roundRectPath(ctx, cx, cardY, cw, ch, 12);
        ctx.fillStyle = cardBg;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = cardBorder;
        ctx.stroke();

        // Title wrapped
        ctx.fillStyle = ink;
        ctx.font = `600 15px ${fontSans}`;
        const lines = wrapText(ctx, task.title, cw - cardPadX * 2 - 42, 2);
        lines.forEach((line, li) => {
          ctx.fillText(line, cx + cardPadX, cardY + cardPadY + li * 20);
        });

        // Score on right
        const score = computePriorityScore(
          task.importance,
          task.urgency,
          task.impact,
          task.effort,
          task.dueDate
        );
        ctx.textAlign = 'right';
        ctx.fillStyle = qt.accent;
        ctx.font = `700 15px ${fontSans}`;
        ctx.fillText(String(score), cx + cw - cardPadX, cardY + cardPadY);
        ctx.textAlign = 'left';

        // Metadata line
        const due = formatDueLabel(task.dueDate);
        const parts = [
          getCategoryMeta(categories, task.category).label,
          `QT ${task.importance} / KC ${task.urgency}`,
          formatMinutesCompact(task.estimatedMinutes),
        ];
        if (due) parts.push(due.text);
        if (task.focusedMinutes > 0) parts.push(`Đã tập trung ${formatMinutesCompact(task.focusedMinutes)}`);
        ctx.fillStyle = muted;
        ctx.font = `400 12px ${fontSans}`;
        ctx.fillText(
          parts.join('  ·  '),
          cx + cardPadX,
          cardY + cardPadY + lines.length * 20 + 4
        );

        cardY += ch + cardGap;
      });
    }
  });

  // Footer
  ctx.fillStyle = muted;
  ctx.font = `400 12px ${fontSans}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    'Xuất từ ứng dụng Pinpoint — Ma trận quản lý thời gian Eisenhower',
    W / 2,
    H - padBottom - 10
  );

  // Trigger download
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pinpoint-ma-tran-${getTodayDateKey()}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 'image/png');
}
