import { Platform } from 'react-native';

export const Colors = {
  bg: '#0d1117',
  surface: '#161b22',
  card: '#1e2530',
  cardHover: '#242d39',
  accent: '#00d4aa',
  accentDim: 'rgba(0,212,170,0.12)',
  accentBorder: 'rgba(0,212,170,0.3)',
  blue: '#0090ff',
  blueDim: 'rgba(0,144,255,0.12)',
  purple: '#a371f7',
  purpleDim: 'rgba(163,113,247,0.12)',
  danger: '#f85149',
  dangerDim: 'rgba(248,81,73,0.12)',
  warning: '#e3b341',
  warningDim: 'rgba(227,179,65,0.12)',
  success: '#3fb950',
  successDim: 'rgba(63,185,80,0.12)',
  text: '#e6edf3',
  textSecondary: '#8b949e',
  textMuted: '#484f58',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.15)',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
};

export const FontSize = {
  xs: 10,
  sm: 11,
  md: 13,
  base: 14,
  lg: 16,
  xl: 18,
  xxl: 22,
  xxxl: 28,
};

export const FontWeight = {
  regular: '400' as const,
  semibold: '600' as const,
  bold: '700' as const,
  extrabold: '800' as const,
};

export const Shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 8,
    },
    android: {
      elevation: 4,
    },
  }),
  accent: Platform.select({
    ios: {
      shadowColor: '#00d4aa',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 16,
    },
    android: {
      elevation: 8,
    },
  }),
};

export const CATEGORY_ICONS: Record<string, string> = {
  photo: '🖼️',
  video: '🎬',
  document: '📄',
  audio: '🎵',
  other: '📦',
};

export const CATEGORY_COLORS: Record<string, string> = {
  photo: Colors.accent,
  video: Colors.blue,
  document: Colors.purple,
  audio: Colors.warning,
  other: Colors.textSecondary,
};

export const CATEGORY_DIM: Record<string, string> = {
  photo: Colors.accentDim,
  video: Colors.blueDim,
  document: Colors.purpleDim,
  audio: Colors.warningDim,
  other: 'rgba(139,148,158,0.12)',
};

// Shorthand aliases used in hooks and screens
export const blueDim = Colors.blueDim;
export const purpleDim = Colors.purpleDim;
export const dangerDim = Colors.dangerDim;
export const warningDim = Colors.warningDim;
export const accentBorder = Colors.accentBorder;
export const accentDim = Colors.accentDim;
