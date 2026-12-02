export type ThemeId = 'dark' | 'light' | 'matcha' | 'ocean';

export interface ThemeOption {
  id: ThemeId;
  shortLabel: string;
  label: string;
  description: string;
  icon: string;
  isDark: boolean;
  metaThemeColor: string;
  previewColors: readonly [string, string, string];
}

export const THEME_STORAGE_KEY = 'appchitieu:theme';

export const THEME_OPTIONS: ReadonlyArray<ThemeOption> = [
  {
    id: 'dark',
    shortLabel: 'Tối',
    label: 'Tối · Cam Đêm',
    description: 'Nền tối dịu mắt, điểm nhấn cam ấm',
    icon: '🌙',
    isDark: true,
    metaThemeColor: '#0f172a',
    previewColors: ['#0f172a', '#1e293b', '#f97316'],
  },
  {
    id: 'light',
    shortLabel: 'Sáng',
    label: 'Sáng · Trắng Cam',
    description: 'Nền sáng rõ nét, ban ngày dễ đọc',
    icon: '☀️',
    isDark: false,
    metaThemeColor: '#f8fafc',
    previewColors: ['#f8fafc', '#ffffff', '#ea580c'],
  },
  {
    id: 'matcha',
    shortLabel: 'Matcha',
    label: 'Matcha · Xanh Bơ',
    description: 'Tông xanh trà mát mắt, nhẹ nhàng',
    icon: '🍵',
    isDark: false,
    metaThemeColor: '#f3f7f1',
    previewColors: ['#f3f7f1', '#ffffff', '#16a34a'],
  },
  {
    id: 'ocean',
    shortLabel: 'Biển Đêm',
    label: 'Biển Đêm · Xanh Lam',
    description: 'Nền xanh hải quân sâu, nổi bật neon',
    icon: '🌊',
    isDark: true,
    metaThemeColor: '#071426',
    previewColors: ['#071426', '#0f223d', '#38bdf8'],
  },
];

export const THEME_MAP: Record<ThemeId, ThemeOption> = {
  dark: THEME_OPTIONS[0],
  light: THEME_OPTIONS[1],
  matcha: THEME_OPTIONS[2],
  ocean: THEME_OPTIONS[3],
};

export function isValidThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && value in THEME_MAP;
}

export function readSavedTheme(): ThemeId {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isValidThemeId(saved)) {
        return saved;
      }
    } catch {
      // Bỏ qua nếu private storage bị chặn
    }
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'light';
  }

  return 'dark';
}

export function applyThemeToDom(themeId: ThemeId): void {
  if (typeof document === 'undefined') return;
  const option = THEME_MAP[themeId] ?? THEME_MAP.dark;
  const root = document.documentElement;
  root.setAttribute('data-theme', option.id);
  root.style.colorScheme = option.isDark ? 'dark' : 'light';

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', option.metaThemeColor);
  }
}

export function saveThemePreference(themeId: ThemeId): ThemeId {
  const safeId: ThemeId = isValidThemeId(themeId) ? themeId : 'dark';
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, safeId);
    } catch {
      // Bỏ qua nếu storage đầy
    }
  }
  applyThemeToDom(safeId);
  return safeId;
}
