import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  applyThemeToDom,
  readSavedTheme,
  saveThemePreference,
  type ThemeId,
} from '../lib/theme';

export interface ThemeContextValue {
  theme: ThemeId;
  setTheme: (nextTheme: ThemeId) => void;
  hasProvider: boolean;
}

const DEFAULT_THEME_CONTEXT: ThemeContextValue = {
  theme: 'dark',
  setTheme: (nextTheme) => {
    saveThemePreference(nextTheme);
  },
  hasProvider: false,
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_THEME_CONTEXT);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readSavedTheme());

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeId) => {
    const applied = saveThemePreference(nextTheme);
    setThemeState(applied);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, hasProvider: true }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
