import { shadowStyle } from './shadow';

export const colors = {
  background: '#FDFBF7',
  backgroundAccent: '#F6F0E8',
  panel: '#FFFFFF',
  panelSoft: '#F9F4EE',
  border: '#D8CFC4',
  text: '#1C1917',
  textMuted: '#78716C',
  primary: '#E14B15',
  primarySoft: '#FCE2D6',
  success: '#2E7D32',
  successSoft: '#F2F7ED',
  warning: '#F57F17',
  warningSoft: '#FFF3DF',
  danger: '#C62828',
  dangerSoft: '#FDECEB',
  info: '#1565C0',
  infoSoft: '#E3F2FD',
  white: '#FFFFFF',
  scrim: '#1C1917',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  mega: 64,
};

export const radius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const shadows = {
  card: shadowStyle({
    color: '#1C1917',
    offsetX: 4,
    offsetY: 4,
    blur: 0,
    opacity: 0.1,
    elevation: 2,
  }),
};

export const typography = {
  sans: 'System',
  serif: 'serif',
  mono: 'monospace',
};
