import { beforeEach, describe, expect, it } from 'vitest';
import {
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  applyThemeToDom,
  readSavedTheme,
  saveThemePreference,
} from './theme';

describe('theme helpers (4 color layouts)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
  });

  it('cung cấp đúng 4 giao diện để chọn và lưu/nạp từ localStorage', () => {
    expect(THEME_OPTIONS).toHaveLength(4);
    expect(THEME_OPTIONS.map((t) => t.id)).toEqual(['dark', 'light', 'matcha', 'ocean']);

    saveThemePreference('matcha');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('matcha');
    expect(readSavedTheme()).toBe('matcha');
    expect(document.documentElement.getAttribute('data-theme')).toBe('matcha');
    expect(document.documentElement.style.colorScheme).toBe('light');

    applyThemeToDom('ocean');
    expect(document.documentElement.getAttribute('data-theme')).toBe('ocean');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('tự fallback an toàn khi localStorage rỗng hoặc chứa giá trị không hợp lệ', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'unknown-theme');
    expect(['dark', 'light']).toContain(readSavedTheme());
  });
});
