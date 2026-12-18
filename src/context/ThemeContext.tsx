import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { TextStyle } from 'react-native';
import { getDb } from '../db/database';

export type AppTheme = 'dark' | 'light';

export const FONTS = {
  body: 'Inter_400Regular',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  mono: 'SpaceGrotesk_600SemiBold',
  monoBold: 'SpaceGrotesk_700Bold',
} as const;

export const MONEY_TEXT_STYLE: TextStyle = {
  fontFamily: FONTS.monoBold,
  fontVariant: ['tabular-nums'],
};

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  danger: string;
  warning: string;
  info: string;
  // Aliases compatibles con tokens existentes
  card: string;
  cardBorder: string;
  headerBg: string;
  inputBg: string;
  chipBg: string;
  primaryLight: string;
  accentLime: string;
  accentLimeText: string;
  tileBg: string;
  tileBorder: string;
  success: string;
}

export const DARK_THEME: ThemeColors = {
  background: '#07130F',
  surface: '#0E1F19',
  surfaceAlt: '#142A22',
  border: '#1F3A30',
  text: '#ECF5F0',
  textSecondary: '#9FB8AD',
  textMuted: '#7E998D',
  primary: '#4ADE9B',
  onPrimary: '#04140D',
  danger: '#FF8A7A',
  warning: '#F5C35B',
  info: '#8AB4FF',
  // Aliases
  card: '#0E1F19',
  cardBorder: '#1F3A30',
  headerBg: '#0E1F19',
  inputBg: '#142A22',
  chipBg: '#142A22',
  primaryLight: '#142A22',
  accentLime: '#4ADE9B',
  accentLimeText: '#04140D',
  tileBg: '#142A22',
  tileBorder: '#1F3A30',
  success: '#4ADE9B',
};

export const LIGHT_THEME: ThemeColors = {
  background: '#F4F7F5',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF4F0',
  border: '#DCE7E1',
  text: '#0B1F18',
  textSecondary: '#4B6359',
  textMuted: '#5E7469',
  primary: '#0C7A4E',
  onPrimary: '#FFFFFF',
  danger: '#C93C3C',
  warning: '#95600F',
  info: '#2F6FDB',
  // Aliases
  card: '#FFFFFF',
  cardBorder: '#DCE7E1',
  headerBg: '#FFFFFF',
  inputBg: '#EEF4F0',
  chipBg: '#EEF4F0',
  primaryLight: '#EEF4F0',
  accentLime: '#0C7A4E',
  accentLimeText: '#FFFFFF',
  tileBg: '#EEF4F0',
  tileBorder: '#DCE7E1',
  success: '#0C7A4E',
};

interface ThemeContextType {
  theme: AppTheme;
  isDark: boolean;
  colors: ThemeColors;
  toggleTheme: () => Promise<void>;
  setTheme: (newTheme: AppTheme) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>('dark');

  // Cargar tema guardado en SQLite
  useEffect(() => {
    (async () => {
      try {
        const db = await getDb();
        const row = await db.getFirstAsync<{ value: string }>(
          "SELECT value FROM app_settings WHERE key = 'app_theme'"
        );
        if (row && (row.value === 'light' || row.value === 'dark')) {
          setThemeState(row.value as AppTheme);
        }
      } catch {}
    })();
  }, []);

  const setTheme = useCallback(async (newTheme: AppTheme) => {
    setThemeState(newTheme);
    try {
      const db = await getDb();
      await db.runAsync(
        "INSERT OR REPLACE INTO app_settings (key, value) VALUES ('app_theme', ?)",
        [newTheme]
      );
    } catch {}
  }, []);

  const toggleTheme = useCallback(async () => {
    const nextTheme: AppTheme = theme === 'dark' ? 'light' : 'dark';
    await setTheme(nextTheme);
  }, [theme, setTheme]);

  const isDark = theme === 'dark';
  const colors = isDark ? DARK_THEME : LIGHT_THEME;

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isDark,
        colors,
        toggleTheme,
        setTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme debe usarse dentro de un ThemeProvider');
  }
  return ctx;
};
