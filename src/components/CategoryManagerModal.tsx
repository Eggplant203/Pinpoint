import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import type { CategoryIconKey, CategoryMeta } from '../types/matrix';
import { CATEGORY_ICON_KEYS, CategoryIcon } from './CategoryIcon';
import {
  CATEGORY_COLOR_SWATCHES,
  DEFAULT_CATEGORIES,
  createCategoryId,
} from '../utils/customCategories';

interface CategoryManagerModalProps {
  isOpen: boolean;
  categories: CategoryMeta[];
  onClose: () => void;
  onChangeCategories: (next: CategoryMeta[]) => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  categories,
  onClose,
  onChangeCategories,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [colorHex, setColorHex] = useState(CATEGORY_COLOR_SWATCHES[0].hex);
  const [iconKey, setIconKey] = useState<CategoryIconKey>('star');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setEditingId(null);
    setLabel('');
    setColorHex(CATEGORY_COLOR_SWATCHES[0].hex);
    setIconKey('star');
    setError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const startEdit = (cat: CategoryMeta) => {
    setEditingId(cat.id);
    setLabel(cat.label);
    setColorHex(cat.colorHex);
    setIconKey(cat.iconKey);
    setError('');
  };

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setColorHex(CATEGORY_COLOR_SWATCHES[0].hex);
    setIconKey('star');
    setError('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = label.trim().slice(0, 28);
    if (!clean) {
      setError('Hãy nhập tên lĩnh vực.');
      return;
    }

    const dup = categories.some(
      (c) => c.label.toLowerCase() === clean.toLowerCase() && c.id !== editingId
    );
    if (dup) {
      setError('Tên lĩnh vực này đã tồn tại.');
      return;
    }

    if (editingId) {
      const next = categories.map((c) =>
        c.id === editingId ? { ...c, label: clean, colorHex, iconKey } : c
      );
      onChangeCategories(next);
    } else {
      const id = createCategoryId(clean, categories);
      onChangeCategories([...categories, { id, label: clean, colorHex, iconKey }]);
    }
    resetForm();
  };

  const handleDelete = (catId: string) => {
    if (categories.length <= 1) {
      setError('Cần giữ lại ít nhất 1 lĩnh vực.');
      return;
    }
    const next = categories.filter((c) => c.id !== catId);
    onChangeCategories(next);
    if (editingId === catId) resetForm();
  };

  const handleResetDefaults = () => {
    onChangeCategories(DEFAULT_CATEGORIES);
    resetForm();
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cat-manager-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="cat-manager-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              Quản lý lĩnh vực
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tự thêm, đổi tên, chọn màu và biểu tượng cho các lĩnh vực của bạn.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng quản lý lĩnh vực"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Add / Edit form */}
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/50 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {editingId ? 'Đang sửa lĩnh vực' : 'Tạo lĩnh vực mới'}
              </span>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  Hủy sửa
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                style={{ backgroundColor: colorHex }}
              >
                <CategoryIcon iconKey={iconKey} className="w-5 h-5" />
              </div>
              <input
                type="text"
                maxLength={28}
                value={label}
                onChange={(e) => {
                  setLabel(e.target.value);
                  if (error) setError('');
                }}
                placeholder="VD: Gia đình, Khởi nghiệp, Ngoại ngữ..."
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
              />
            </div>

            {/* Color picker */}
            <div>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Màu đại diện ({CATEGORY_COLOR_SWATCHES.length})
              </span>
              <div className="grid grid-cols-11 gap-1.5">
                {CATEGORY_COLOR_SWATCHES.map((sw) => {
                  const active = colorHex.toLowerCase() === sw.hex.toLowerCase();
                  return (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setColorHex(sw.hex)}
                      title={sw.name}
                      aria-label={sw.name}
                      style={{ backgroundColor: sw.hex }}
                      className={`w-full aspect-square max-w-[30px] rounded-lg flex items-center justify-center cursor-pointer transition-transform ${
                        active ? 'scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900' : 'hover:scale-105'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Icon picker */}
            <div>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Biểu tượng ({CATEGORY_ICON_KEYS.length})
              </span>
              <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                {CATEGORY_ICON_KEYS.map((item) => {
                  const active = iconKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setIconKey(item.key)}
                      title={item.label}
                      aria-label={item.label}
                      className={`h-9 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 dark:border-white bg-white dark:bg-slate-800 shadow-sm'
                          : 'border-transparent bg-white/70 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <CategoryIcon
                        iconKey={item.key}
                        className="w-4 h-4"
                        color={active ? colorHex : undefined}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <p className="text-xs text-[#C81E1E] dark:text-red-400">{error}</p>}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-r from-[#047857] to-[#0D9488] hover:from-[#065F46] hover:to-[#0F766E] text-white text-sm font-semibold transition-all cursor-pointer"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Lưu thay đổi lĩnh vực' : 'Thêm lĩnh vực'}
            </button>
          </form>

          {/* Existing categories list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Danh sách hiện có ({categories.length})
              </span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Khôi phục mặc định
              </button>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {categories.map((cat) => (
                <li
                  key={cat.id}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                    editingId === cat.id
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'bg-white dark:bg-[#111827]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${cat.colorHex}1F`,
                      }}
                    >
                      <CategoryIcon iconKey={cat.iconKey} className="w-4 h-4" color={cat.colorHex} />
                    </div>
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {cat.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(cat)}
                      aria-label={`Sửa ${cat.label}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cat.id)}
                      disabled={categories.length <= 1}
                      aria-label={`Xóa ${cat.label}`}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#C81E1E] hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>
  );
};
