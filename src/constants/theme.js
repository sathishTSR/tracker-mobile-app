import { createContext, useContext, useMemo, useState } from 'react';
import { Platform, StatusBar, useColorScheme } from 'react-native';

export const FULL_SCREEN_TOP_PADDING =
  Platform.OS === 'android'
    ? Math.max(StatusBar.currentHeight || 0, 34) + 22
    : 58;

export const FULL_SCREEN_BOTTOM_PADDING =
  Platform.OS === 'android' ? 24 : 28;

export const CHART_PALETTE = [
  '#EBD66E',
  '#A7D3C2',
  '#EBA69B',
  '#C8C496',
  '#D4CCEE',
  '#BCE0E5',
];

export const DARK_CHART_PALETTE = [
  '#D8BE4F',
  '#36B597',
  '#DC7A6E',
  '#A39E6A',
  '#9685C9',
  '#4FAAB8',
];

const DARK_PASTEL_MAP = {
  '#a7d3c2': '#36B597',
  '#e7b98a': '#D49253',
  '#ebd66e': '#D8BE4F',
  '#eba69b': '#DC7A6E',
  '#9ec3df': '#5A9FD0',
  '#c3b8df': '#9685C9',
  '#d8a29c': '#C7756E',
  '#c8c496': '#A39E6A',
  '#97c9a6': '#4DA872',
  '#d6d3c6': '#8E948C',
  '#d4ccee': '#9685C9',
  '#bce0e5': '#4FAAB8',
};

export function adaptChartColor(color, isDark) {
  if (!isDark || typeof color !== 'string') {
    return color;
  }
  const clean = color.trim();
  const mapped = DARK_PASTEL_MAP[clean.toLowerCase()];
  if (mapped) {
    return mapped;
  }
  const match = /^#([0-9a-f]{6})$/i.exec(clean);
  if (!match) {
    return clean;
  }
  const num = parseInt(match[1], 16);
  const r = Math.round(((num >> 16) & 255) * 0.8);
  const g = Math.round(((num >> 8) & 255) * 0.8);
  const b = Math.round((num & 255) * 0.8);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

export const LIGHT_THEME = {
  isDark: false,
  bg: '#F6F4EC',
  surface: '#FFFFFF',
  surfaceAlt: '#EFECE1',
  surfaceMuted: '#E6E2D5',
  border: '#E4DFD0',
  borderStrong: '#CFC9B8',

  ink: '#1A1B1E',
  inkSoft: '#2B2D31',
  onInk: '#FFFFFF',
  onPastel: '#18191C',
  textPrimary: '#18191C',
  textSecondary: '#5F615C',
  textMuted: '#8D8E88',

  brandTitle: '#132238',
  brandAccent: '#36B597',

  heroBg: '#A7D3C2',
  heroText: '#1A1B1E',
  heroTextMuted: '#2B2D31',
  heroCountBg: 'rgba(255, 255, 255, 0.55)',
  heroBarTrack: 'rgba(26, 27, 30, 0.12)',

  dockBg: '#1A1B1E',
  dockTabBg: '#2B2D31',
  dockTextMuted: 'rgba(246, 244, 236, 0.72)',
  dockIcon: '#F6F4EC',

  mint: '#A7D3C2',
  mintDeep: '#2C6E58',
  onMintDeep: '#FFFFFF',
  mintSoft: '#E2F1EB',

  butter: '#EBD66E',
  butterSoft: '#FBF4D2',
  butterInk: '#5E4E0B',

  olive: '#C8C496',
  oliveSoft: '#EEECDA',

  coral: '#EBA69B',
  coralSoft: '#FCEAE7',
  danger: '#C94A3F',
  dangerBg: '#FCEBE9',
  dangerBorder: '#F2C0BB',

  skySoft: '#E5EFF7',
  skyInk: '#2D597B',

  chartHighlight: '#1A1B1E',
  chartBar: '#EBD66E',
  chartEmpty: '#EFECE1',
  chartPalette: CHART_PALETTE,

  overlay: 'rgba(24, 25, 28, 0.45)',
};

export const DARK_THEME = {
  isDark: true,
  bg: '#0C1210',
  surface: '#151E1B',
  surfaceAlt: '#1D2824',
  surfaceMuted: '#25332E',
  border: '#2A3733',
  borderStrong: '#3B4D47',

  ink: '#EAF1ED',
  inkSoft: '#C3CFC9',
  onInk: '#0C1210',
  onPastel: '#18191C',
  textPrimary: '#F0F5F2',
  textSecondary: '#A8B5AE',
  textMuted: '#7B8A82',

  brandTitle: '#F0F5F2',
  brandAccent: '#4DD0AE',

  heroBg: '#15382E',
  heroText: '#ECF5F1',
  heroTextMuted: '#A7C7BA',
  heroCountBg: 'rgba(255, 255, 255, 0.12)',
  heroBarTrack: 'rgba(255, 255, 255, 0.14)',

  dockBg: '#17221E',
  dockTabBg: '#23312C',
  dockTextMuted: 'rgba(240, 245, 242, 0.65)',
  dockIcon: '#F0F5F2',

  mint: '#36B597',
  mintDeep: '#6EE7B7',
  onMintDeep: '#0C1210',
  mintSoft: '#16332A',

  butter: '#D8BE4F',
  butterSoft: '#2E2914',
  butterInk: '#F3DF82',

  olive: '#A9A576',
  oliveSoft: '#29291E',

  coral: '#D88378',
  coralSoft: '#341D1B',
  danger: '#F87171',
  dangerBg: '#331919',
  dangerBorder: '#5C2929',

  skySoft: '#172936',
  skyInk: '#93C5FD',

  chartHighlight: '#6EE7B7',
  chartBar: '#D8BE4F',
  chartEmpty: '#25332E',
  chartPalette: DARK_CHART_PALETTE,

  overlay: 'rgba(0, 0, 0, 0.68)',
};

export const PASTEL_THEME = LIGHT_THEME;

export const FONT_FAMILY = Platform.select({
  android: {
    regular: 'sans-serif',
    medium: 'sans-serif-medium',
    bold: 'sans-serif',
    mono: 'monospace',
  },
  default: {
    regular: 'System',
    medium: 'System',
    bold: 'System',
    mono: 'monospace',
  },
});

const ThemeContext = createContext({
  theme: LIGHT_THEME,
  isDark: false,
  mode: 'system',
  setMode: () => {},
});

export function ThemeProvider({
  children,
  initialMode = 'system',
  onModeChange,
}) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState(() =>
    initialMode === 'light' || initialMode === 'dark' ? initialMode : 'system'
  );

  const setMode = (nextMode) => {
    const clean =
      nextMode === 'light' || nextMode === 'dark' ? nextMode : 'system';
    setModeState(clean);
    onModeChange?.(clean);
  };

  const resolvedScheme = mode === 'system' ? systemScheme : mode;
  const isDark = resolvedScheme === 'dark';
  const theme = isDark ? DARK_THEME : LIGHT_THEME;

  const value = useMemo(
    () => ({ theme, isDark, mode, setMode }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, isDark, mode]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

export function useThemedStyles(createStylesFn) {
  const { theme } = useAppTheme();
  return useMemo(() => createStylesFn(theme), [createStylesFn, theme]);
}
