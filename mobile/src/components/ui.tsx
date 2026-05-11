import { PropsWithChildren, ReactNode } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { colors, radius, shadows, spacing, typography } from '../theme/tokens';

type ScreenTone = 'good' | 'bad' | 'neutral';

type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
}>;

type CircleButtonProps = {
  label: string;
  onPress?: () => void;
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
};

type PillProps = {
  tone: ScreenTone;
  label: string;
};

type MonogramProps = {
  label: string;
  accent?: boolean;
};

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
};

export function Card({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function CircleButton({
  label,
  onPress,
  filled = false,
  style,
}: CircleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.circleButton,
        filled && styles.circleButtonFilled,
        pressed && styles.pressed,
        style,
      ]}
    >
      <Text style={[styles.circleButtonLabel, filled && styles.circleButtonFilledLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Monogram({ label, accent = false }: MonogramProps) {
  return (
    <View style={[styles.monogram, accent && styles.monogramAccent]}>
      <Text style={[styles.monogramLabel, accent && styles.monogramLabelAccent]}>
        {label}
      </Text>
    </View>
  );
}

export function Pill({ tone, label }: PillProps) {
  const toneStyle = pillStyles[tone];

  return (
    <View style={[styles.pill, toneStyle.container]}>
      <Text style={[styles.pillIcon, toneStyle.text]}>{toneStyle.icon}</Text>
      <Text style={[styles.pillLabel, toneStyle.text]}>{label}</Text>
    </View>
  );
}

export function PrimaryButton({ label, onPress }: PrimaryButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onActionPress,
}: {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {actionLabel ? (
        <Pressable onPress={onActionPress}>
          <Text style={styles.sectionAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ScreenTitle({
  title,
  subtitle,
  trailing,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.screenTitleRow}>
      <View style={styles.screenTitleCopy}>
        <Text style={styles.screenTitle}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {trailing}
    </View>
  );
}

const pillStyles: Record<
  ScreenTone,
  { container: ViewStyle; text: ViewStyle | { color: string }; icon: string }
> = {
  good: {
    container: { backgroundColor: colors.successSoft, borderColor: colors.success, borderWidth: 2 },
    text: { color: colors.success },
    icon: '↓',
  },
  bad: {
    container: { backgroundColor: colors.dangerSoft, borderColor: colors.danger, borderWidth: 2 },
    text: { color: colors.danger },
    icon: '↑',
  },
  neutral: {
    container: {
      backgroundColor: colors.backgroundAccent,
      borderColor: colors.text,
      borderWidth: 2,
    },
    text: { color: colors.text },
    icon: '—',
  },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.none, // brutalist
    padding: spacing.lg,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  circleButton: {
    width: 48,
    height: 48,
    borderRadius: radius.none, // Brutalist square instead of circle
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.panel,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  circleButtonFilled: {
    backgroundColor: colors.primary,
  },
  circleButtonLabel: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  circleButtonFilledLabel: {
    color: colors.white,
  },
  monogram: {
    width: 48,
    height: 48,
    borderRadius: radius.none, // brutalist
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.backgroundAccent,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  monogramAccent: {
    backgroundColor: colors.primarySoft,
  },
  monogramLabel: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  monogramLabelAccent: {
    color: colors.primary,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.none, // sharp corners
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pillIcon: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
  },
  pillLabel: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.none, // brutalist flat
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  primaryButtonText: {
    fontFamily: typography.mono,
    color: colors.text, // high contrast instead of white
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    paddingBottom: 4,
  },
  sectionTitle: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  sectionAction: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontWeight: 'bold',
    fontSize: 14,
    textTransform: 'uppercase',
  },
  screenTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  screenTitleCopy: {
    flex: 1,
    gap: 8,
  },
  screenTitle: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 36,
    lineHeight: 40,
    letterSpacing: -1,
  },
  subtitle: {
    fontFamily: typography.mono,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  pressed: {
    opacity: 1,
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
});
