import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';

import { useSettings } from '@/stores/settings';

import { categoryColors, palettes, type CategoryColorKey, type Palette, type ThemeName } from './tokens';

export type Theme = {
  name: ThemeName;
  isDark: boolean;
  colors: Palette;
  category: Record<CategoryColorKey, string>;
};

function buildTheme(name: ThemeName): Theme {
  return { name, isDark: name === 'dark', colors: palettes[name], category: categoryColors[name] };
}

const ThemeContext = createContext<Theme>(buildTheme('dark'));

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSettings((s) => s.theme);
  const system = useColorScheme();
  const name: ThemeName = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const theme = useMemo(() => buildTheme(name), [name]);

  // Makes native UI (status bar, alerts, keyboard, date picker) follow the in-app theme choice.
  useEffect(() => {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  }, [preference]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
