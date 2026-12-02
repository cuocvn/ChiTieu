import type { ExpenseCategory } from './parser';

export interface CategoryDisplayMeta {
  label: ExpenseCategory;
  color: string;
  icon: string;
}

export const CATEGORY_META: Record<ExpenseCategory, CategoryDisplayMeta> = {
  'Ăn uống': { label: 'Ăn uống', color: '#f97316', icon: '🍽️' },
  'Đi lại': { label: 'Đi lại', color: '#38bdf8', icon: '🛵' },
  'Mua sắm': { label: 'Mua sắm', color: '#a855f7', icon: '🛍️' },
  'Hoá đơn': { label: 'Hoá đơn', color: '#eab308', icon: '🧾' },
  Khác: { label: 'Khác', color: '#94a3b8', icon: '📦' },
};

export function getCategoryMeta(category: ExpenseCategory): CategoryDisplayMeta {
  return CATEGORY_META[category] ?? CATEGORY_META['Ăn uống'];
}
