import { Platform } from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';

type ShadowSpec = {
  color: string;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread?: number;
  opacity: number;
  elevation?: number;
};

function toCssShadowColor(color: string, opacity: number): string {
  const value = color.trim();

  if (value.startsWith('#')) {
    const hex = value.slice(1);
    const normalized = hex.length === 3
      ? hex.split('').map((char) => char + char).join('')
      : hex;

    if (normalized.length === 6 || normalized.length === 8) {
      const red = parseInt(normalized.slice(0, 2), 16);
      const green = parseInt(normalized.slice(2, 4), 16);
      const blue = parseInt(normalized.slice(4, 6), 16);
      const alpha = normalized.length === 8 ? parseInt(normalized.slice(6, 8), 16) / 255 : 1;
      return `rgba(${red}, ${green}, ${blue}, ${alpha * opacity})`;
    }
  }

  const rgbaMatch = value.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbaMatch) {
    const parts = rgbaMatch[1].split(',').map((part) => part.trim());
    const [red, green, blue, alpha = '1'] = parts;
    return `rgba(${red}, ${green}, ${blue}, ${Number(alpha) * opacity})`;
  }

  return color;
}

export function shadowStyle(spec: ShadowSpec): ViewStyle {
  if (Platform.OS === 'web') {
    return {
      boxShadow: `${spec.offsetX}px ${spec.offsetY}px ${spec.blur}px ${spec.spread ?? 0}px ${toCssShadowColor(spec.color, spec.opacity)}`,
    } as ViewStyle;
  }

  return {
    shadowColor: spec.color,
    shadowOffset: { width: spec.offsetX, height: spec.offsetY },
    shadowOpacity: spec.opacity,
    shadowRadius: spec.blur,
    elevation: spec.elevation ?? 0,
  };
}

export function textShadowStyle(spec: Omit<ShadowSpec, 'spread' | 'elevation'>): TextStyle {
  if (Platform.OS === 'web') {
    return {
      textShadow: `${spec.offsetX}px ${spec.offsetY}px ${spec.blur}px ${toCssShadowColor(spec.color, spec.opacity)}`,
    } as TextStyle;
  }

  return {
    textShadowColor: spec.color,
    textShadowOffset: { width: spec.offsetX, height: spec.offsetY },
    textShadowRadius: spec.blur,
  };
}
