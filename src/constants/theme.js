import { Platform } from 'react-native';

export const PASTEL_THEME = {
  bg: '#F6F4EC',
  surface: '#FFFFFF',
  surfaceAlt: '#EFECE1',
  surfaceMuted: '#E6E2D5',
  border: '#E4DFD0',
  borderStrong: '#CFC9B8',

  ink: '#1A1B1E',
  inkSoft: '#2B2D31',
  textPrimary: '#18191C',
  textSecondary: '#5F615C',
  textMuted: '#8D8E88',

  mint: '#A7D3C2',
  mintDeep: '#2C6E58',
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

  overlay: 'rgba(24, 25, 28, 0.45)',
};

// Keep DARK_THEME alias pointing to active palette tokens where imported
export const DARK_THEME = PASTEL_THEME;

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

export const CHART_PALETTE = [
  '#EBD66E', // butter yellow
  '#A7D3C2', // pastel mint
  '#1A1B1E', // deep ink
  '#C8C496', // muted olive
  '#EBA69B', // pastel coral
  '#9EC3DF', // pastel sky
  '#C3B8DF', // pastel lavender
  '#97C9A6', // soft sage
  '#E7B98A', // warm peach
  '#B6B8B3', // warm stone
];
