import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { THEME_MAP, THEME_OPTIONS, readSavedTheme, saveThemePreference, type ThemeId } from '../lib/theme';

export function ThemeSwitcher() {
  const ctx = useTheme();
  const [standaloneTheme, setStandaloneTheme] = useState<ThemeId>(() => readSavedTheme());
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeThemeId = ctx.hasProvider ? ctx.theme : standaloneTheme;
  const activeOption = THEME_MAP[activeThemeId] ?? THEME_OPTIONS[0];

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelectTheme = (nextId: ThemeId) => {
    if (ctx.hasProvider) {
      ctx.setTheme(nextId);
    } else {
      setStandaloneTheme(saveThemePreference(nextId));
    }
    setOpen(false);
  };

  return (
    <div className="theme-switcher" ref={containerRef}>
      <button
        type="button"
        className={`secondary-btn compact theme-trigger-btn ${open ? 'open' : ''}`}
        aria-label="Đổi giao diện màu"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((prev) => !prev)}
        title="Chọn 1 trong 4 giao diện (Tối, Sáng, Matcha, Biển Đêm)"
      >
        <span aria-hidden="true">{activeOption.icon}</span>
        <span>{activeOption.shortLabel}</span>
      </button>

      {open && (
        <div
          className="theme-popover"
          role="dialog"
          aria-label="Chọn giao diện màu"
        >
          <div className="theme-popover-title">Chọn giao diện (4 màu)</div>
          <div
            className="theme-options-grid"
            role="radiogroup"
            aria-label="Danh sách 4 giao diện màu"
          >
            {THEME_OPTIONS.map((option) => {
              const selected = option.id === activeThemeId;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`theme-option-btn ${selected ? 'active' : ''}`}
                  onClick={() => handleSelectTheme(option.id)}
                >
                  <div className="theme-option-top">
                    <span className="theme-swatches" aria-hidden="true">
                      {option.previewColors.map((hex, index) => (
                        <span
                          key={`${option.id}-swatch-${index}`}
                          className="theme-swatch-dot"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>
                    {selected && (
                      <span className="theme-selected-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="theme-option-label">
                    <span aria-hidden="true">{option.icon}</span> {option.label}
                  </div>
                  <div className="theme-option-desc">{option.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
