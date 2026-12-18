import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { darkPalette, lightPalette, type Palette } from '@/theme/tokens';

type Mode = 'light' | 'dark';
interface ThemeContextValue {
  mode: Mode;
  colors: Palette;
  isDark: boolean;
  toggleTheme: () => void;
}

const KEY = 'cpm.theme';
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [override, setOverride] = useState<Mode | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (v === 'light' || v === 'dark') setOverride(v);
      })
      .catch(() => undefined);
  }, []);

  const mode: Mode = override ?? (system === 'dark' ? 'dark' : 'light');

  const toggleTheme = useCallback(() => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    setOverride(next);
    AsyncStorage.setItem(KEY, next).catch(() => undefined);
  }, [mode]);

  const value = useMemo<ThemeContextValue>(
    () => ({ mode, isDark: mode === 'dark', colors: mode === 'dark' ? darkPalette : lightPalette, toggleTheme }),
    [mode, toggleTheme],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
