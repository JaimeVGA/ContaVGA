import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import type { AccentKey, ThemeMode } from '../types/models';

export interface AccentPalette {
  key: AccentKey;
  label: string;
  swatch: string;
  lightPrimary: string;
  lightOnPrimary: string;
  lightSoft: string;
  darkPrimary: string;
  darkOnPrimary: string;
  darkSoft: string;
}

export const ACCENT_PALETTES: Record<AccentKey, AccentPalette> = {
  emerald: {
    key: 'emerald',
    label: 'Esmeralda',
    swatch: '#10B981',
    lightPrimary: '#059669',
    lightOnPrimary: '#FFFFFF',
    lightSoft: '#D1FAE5',
    darkPrimary: '#34D399',
    darkOnPrimary: '#052E22',
    darkSoft: '#064E3B',
  },
  slateBlue: {
    key: 'slateBlue',
    label: 'Azul pizarra',
    swatch: '#3B82F6',
    lightPrimary: '#2563EB',
    lightOnPrimary: '#FFFFFF',
    lightSoft: '#DBEAFE',
    darkPrimary: '#60A5FA',
    darkOnPrimary: '#0B1D3A',
    darkSoft: '#1E3A8A',
  },
  terracotta: {
    key: 'terracotta',
    label: 'Terracota',
    swatch: '#E05D44',
    lightPrimary: '#D94F36',
    lightOnPrimary: '#FFFFFF',
    lightSoft: '#FDE8E4',
    darkPrimary: '#F27A63',
    darkOnPrimary: '#310E08',
    darkSoft: '#5C1D13',
  },
  lavender: {
    key: 'lavender',
    label: 'Lavanda',
    swatch: '#8B5CF6',
    lightPrimary: '#6D28D9',
    lightOnPrimary: '#FFFFFF',
    lightSoft: '#EDE9FE',
    darkPrimary: '#A78BFA',
    darkOnPrimary: '#1E0B4B',
    darkSoft: '#4C1D95',
  },
  monochrome: {
    key: 'monochrome',
    label: 'Monocromo',
    swatch: '#3F3F46',
    lightPrimary: '#18181B',
    lightOnPrimary: '#FFFFFF',
    lightSoft: '#E4E4E7',
    darkPrimary: '#F4F4F5',
    darkOnPrimary: '#18181B',
    darkSoft: '#27272A',
  },
};

export interface ThemeTokens {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  track: string;
  shadowColor: string;
}

export function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildThemeTokens(isDark: boolean, accentKey: AccentKey): ThemeTokens {
  const palette = ACCENT_PALETTES[accentKey] ?? ACCENT_PALETTES.emerald;

  if (isDark) {
    return {
      isDark: true,
      bg: '#0F1115',
      surface: '#181B22',
      surfaceMuted: '#222630',
      border: '#272B36',
      text: '#F3F4F6',
      textSecondary: '#A1A8B3',
      textMuted: '#6B7280',
      accent: palette.darkPrimary,
      onAccent: palette.darkOnPrimary,
      accentSoft: palette.darkSoft,
      danger: '#F87171',
      dangerSoft: '#3B181A',
      warning: '#FBBF24',
      warningSoft: '#3A2A0A',
      track: '#262B36',
      shadowColor: '#000000',
    };
  }

  return {
    isDark: false,
    bg: '#F7F8FA',
    surface: '#FFFFFF',
    surfaceMuted: '#EEF1F5',
    border: '#E5E7EB',
    text: '#111827',
    textSecondary: '#4B5563',
    textMuted: '#9CA3AF',
    accent: palette.lightPrimary,
    onAccent: palette.lightOnPrimary,
    accentSoft: palette.lightSoft,
    danger: '#DC2626',
    dangerSoft: '#FEE2E2',
    warning: '#D97706',
    warningSoft: '#FEF3C7',
    track: '#E5E7EB',
    shadowColor: '#0F172A',
  };
}

interface ThemeContextValue {
  theme: ThemeTokens;
  mode: ThemeMode;
  accent: AccentKey;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentKey) => void;
  syncFromSettings: (mode: ThemeMode, accent: AccentKey) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

interface ThemeProviderProps {
  initialMode?: ThemeMode;
  initialAccent?: AccentKey;
  onPersist?: (partial: { themeMode?: ThemeMode; accentKey?: AccentKey }) => void;
  children: React.ReactNode;
}

export function ThemeProvider({
  initialMode = 'system',
  initialAccent = 'emerald',
  onPersist,
  children,
}: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [overrideMode, setOverrideMode] = useState<ThemeMode | null>(null);
  const [overrideAccent, setOverrideAccent] = useState<AccentKey | null>(null);

  const mode = overrideMode ?? initialMode;
  const accent = overrideAccent ?? initialAccent;

  const isDark =
    mode === 'dark' ? true : mode === 'light' ? false : systemScheme === 'dark';

  const theme = useMemo(() => buildThemeTokens(isDark, accent), [isDark, accent]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      setOverrideMode(nextMode);
      onPersist?.({ themeMode: nextMode });
    },
    [onPersist]
  );

  const setAccent = useCallback(
    (nextAccent: AccentKey) => {
      setOverrideAccent(nextAccent);
      onPersist?.({ accentKey: nextAccent });
    },
    [onPersist]
  );

  const syncFromSettings = useCallback(
    (nextMode: ThemeMode, nextAccent: AccentKey) => {
      setOverrideMode(nextMode);
      setOverrideAccent(nextAccent);
    },
    []
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      mode,
      accent,
      isDark,
      setThemeMode,
      setAccent,
      syncFromSettings,
    }),
    [theme, mode, accent, isDark, setThemeMode, setAccent, syncFromSettings]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme debe usarse dentro de ThemeProvider.');
  }
  return ctx;
}
