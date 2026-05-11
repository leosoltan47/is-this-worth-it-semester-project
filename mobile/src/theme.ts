import { shadowStyle } from './theme/shadow';

export const palette = {
  background: '#f7f1e8',
  surface: '#fffaf3',
  surfaceStrong: '#ffffff',
  ink: '#3d2f24',
  muted: '#7f7063',
  border: '#e8dccd',
  primary: '#ef6c3e',
  primarySoft: '#f9d3c2',
  success: '#8fae67',
  successSoft: '#edf4e5',
  danger: '#d9756e',
  dangerSoft: '#f9e6e3',
  warning: '#d59d4b',
  warningSoft: '#f8ecda',
  info: '#4f7da8',
  infoSoft: '#e5eef6',
  canvas: '#ead9c8',
  shadow: 'rgba(61, 47, 36, 0.12)',
};

export const radii = {
  sm: 14,
  md: 20,
  lg: 28,
  xl: 36,
  pill: 999,
};

export const elevations = {
  card: shadowStyle({
    color: palette.shadow,
    offsetX: 0,
    offsetY: 12,
    blur: 24,
    opacity: 1,
    elevation: 8,
  }),
};
