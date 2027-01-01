import {
  CATEGORIES,
  type CategoryIconKey,
  type CategoryMeta,
  type TaskCategory,
} from '../types/matrix';

const STORAGE_KEY = 'tamdiem_custom_categories_v1';

export const CATEGORY_COLOR_SWATCHES: { hex: string; name: string }[] = [
  { hex: '#DC2626', name: 'Đỏ' },
  { hex: '#E11D48', name: 'Hồng đỏ' },
  { hex: '#DB2777', name: 'Hồng cánh sen' },
  { hex: '#C026D3', name: 'Tím hồng' },
  { hex: '#9333EA', name: 'Tím đậm' },
  { hex: '#7C3AED', name: 'Tím oải hương' },
  { hex: '#4F46E5', name: 'Chàm' },
  { hex: '#2563EB', name: 'Xanh dương' },
  { hex: '#0284C7', name: 'Xanh trời' },
  { hex: '#0891B2', name: 'Xanh ngọc' },
  { hex: '#0D9488', name: 'Xanh biển' },
  { hex: '#059669', name: 'Xanh lục bảo' },
  { hex: '#16A34A', name: 'Xanh lá' },
  { hex: '#65A30D', name: 'Xanh cốm' },
  { hex: '#CA8A04', name: 'Vàng mù tạt' },
  { hex: '#D97706', name: 'Hổ phách' },
  { hex: '#EA580C', name: 'Cam' },
  { hex: '#9A3412', name: 'Cam đất' },
  { hex: '#78716C', name: 'Nâu xám' },
  { hex: '#64748B', name: 'Xám đá' },
  { hex: '#475569', name: 'Xám đậm' },
  { hex: '#1E293B', name: 'Than chì' },
];

export const DEFAULT_CATEGORIES: CategoryMeta[] = [
  { id: 'work', label: 'Công việc', colorHex: '#2563EB', iconKey: 'briefcase', isDefault: true },
  { id: 'project', label: 'Dự án', colorHex: '#7C3AED', iconKey: 'folder', isDefault: true },
  { id: 'study', label: 'Học tập', colorHex: '#0891B2', iconKey: 'book', isDefault: true },
  { id: 'health', label: 'Sức khỏe', colorHex: '#059669', iconKey: 'heart', isDefault: true },
  { id: 'finance', label: 'Tài chính', colorHex: '#D97706', iconKey: 'wallet', isDefault: true },
  { id: 'personal', label: 'Cá nhân', colorHex: '#64748B', iconKey: 'user', isDefault: true },
];

export function loadCategories(): CategoryMeta[] {
  if (typeof window === 'undefined') return DEFAULT_CATEGORIES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CATEGORIES;
    const valid = parsed
      .filter((item): item is CategoryMeta => {
        if (!item || typeof item !== 'object') return false;
        const o = item as Record<string, unknown>;
        return (
          typeof o.id === 'string' &&
          /^[a-zA-Z0-9_-]{1,40}$/.test(o.id) &&
          typeof o.label === 'string' &&
          o.label.trim().length > 0 &&
          typeof o.colorHex === 'string' &&
          /^#[0-9A-Fa-f]{6}$/.test(o.colorHex) &&
          typeof o.iconKey === 'string'
        );
      })
      .map((c) => ({
        ...c,
        label: c.label.trim().slice(0, 28),
      }));
    return valid.length > 0 ? valid : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function saveCategories(list: CategoryMeta[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function createCategoryId(label: string, existing: CategoryMeta[]): string {
  const ascii = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  const base = ascii ? `cat_${ascii}` : `cat_${Date.now().toString(36)}`;
  const existingIds = new Set(existing.map((c) => c.id));
  if (!existingIds.has(base)) return base;
  let i = 2;
  while (existingIds.has(`${base}_${i}`)) i += 1;
  return `${base}_${i}`.slice(0, 40);
}

export function getCategoryMeta(
  categories: CategoryMeta[],
  categoryId: TaskCategory
): CategoryMeta {
  const found = categories.find((c) => c.id === categoryId);
  if (found) return found;
  const fallback = CATEGORIES[categoryId];
  if (fallback) {
    return {
      id: categoryId,
      label: fallback.label,
      colorHex: fallback.colorHex,
      iconKey: (fallback.iconKey as CategoryIconKey) || 'briefcase',
    };
  }
  return {
    id: categoryId,
    label: 'Khác',
    colorHex: '#64748B',
    iconKey: 'star',
  };
}
