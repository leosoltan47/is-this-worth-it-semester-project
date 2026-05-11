import React, { ReactNode } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';

import { t, type Locale } from './i18n';
import { colors, radius, shadows, typography, spacing } from './theme/tokens';
import { VerdictLabel } from './types';

type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type PillProps = {
  label: string;
  tone?: 'neutral' | 'primary' | 'success' | 'danger' | 'warning' | 'info';
};

type SectionTitleProps = {
  eyebrow?: string;
  title: string;
  body?: string;
  rightSlot?: ReactNode;
};

export function SurfaceCard({ children, style }: CardProps) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ActionButton({
  label,
  onPress,
  kind = 'primary',
  style,
  testID,
}: ButtonProps) {
  const buttonStyle =
    kind === 'primary'
      ? styles.primaryButton
      : kind === 'secondary'
        ? styles.secondaryButton
        : styles.ghostButton;

  const textStyle =
    kind === 'primary'
      ? styles.primaryButtonText
      : kind === 'secondary'
        ? styles.secondaryButtonText
        : styles.ghostButtonText;

  return (
    <Pressable testID={testID} onPress={onPress} style={({ pressed }) => [buttonStyle, pressed && styles.pressed, style]}>
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}

export function TonePill({ label, tone = 'neutral' }: PillProps) {
  const backgroundMap: Record<NonNullable<PillProps['tone']>, ViewStyle> = {
    neutral: { backgroundColor: colors.backgroundAccent },
    primary: { backgroundColor: colors.primarySoft },
    success: { backgroundColor: colors.successSoft },
    danger: { backgroundColor: colors.dangerSoft },
    warning: { backgroundColor: colors.warningSoft },
    info: { backgroundColor: colors.infoSoft },
  };

  const textMap: Record<NonNullable<PillProps['tone']>, TextStyle> = {
    neutral: { color: colors.textMuted },
    primary: { color: colors.primary },
    success: { color: colors.success },
    danger: { color: colors.danger },
    warning: { color: colors.warning },
    info: { color: colors.info },
  };

  const borderMap: Record<NonNullable<PillProps['tone']>, ViewStyle> = {
    neutral: { borderColor: colors.text },
    primary: { borderColor: colors.primary },
    success: { borderColor: colors.success },
    danger: { borderColor: colors.danger },
    warning: { borderColor: colors.warning },
    info: { borderColor: colors.info },
  };

  return (
    <View style={[styles.pill, backgroundMap[tone], borderMap[tone]]}>
      <Text style={[styles.pillText, textMap[tone]]}>{label}</Text>
    </View>
  );
}

export function SectionTitle({ eyebrow, title, body, rightSlot }: SectionTitleProps) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderText}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
        {body ? <Text style={styles.sectionBody}>{body}</Text> : null}
      </View>
      {rightSlot}
    </View>
  );
}

export function VerdictBadge({ label, locale = 'en' }: { label: VerdictLabel; locale?: Locale }) {
  const tone =
    label === 'good'
      ? 'success'
      : label === 'ripoff'
        ? 'danger'
        : label === 'insufficient'
          ? 'warning'
          : 'neutral';

  const copy =
    label === 'good'
      ? t('status.good', locale)
      : label === 'ripoff'
        ? t('status.ripoff', locale)
        : label === 'insufficient'
          ? t('status.insufficient', locale)
          : t('status.average', locale);

  return <TonePill label={copy.toUpperCase()} tone={tone} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.none, // brutalist
    padding: 18,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: radius.none, // brutalist
    borderWidth: 2,
    borderColor: colors.text,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    ...shadows.card,
  },
  secondaryButton: {
    backgroundColor: colors.panel,
    borderRadius: radius.none,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  ghostButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  primaryButtonText: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  secondaryButtonText: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  ghostButtonText: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  pressed: {
    opacity: 1,
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.none, // brutalist
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 7,
    ...shadows.card,
  },
  pillText: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  sectionHeaderText: {
    flex: 1,
    gap: 4,
  },
  eyebrow: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 28,
    fontWeight: 'bold',
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  sectionBody: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },
});
