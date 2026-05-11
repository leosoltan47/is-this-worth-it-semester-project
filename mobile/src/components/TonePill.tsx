import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

type Tone = 'good' | 'average' | 'ripoff' | 'insufficient';

type TonePillProps = {
  label: string;
  tone: Tone;
};

const toneStyles: Record<Tone, { backgroundColor: string; borderColor: string; textColor: string }> = {
  good: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
    textColor: colors.success,
  },
  average: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
    textColor: colors.warning,
  },
  ripoff: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    textColor: colors.danger,
  },
  insufficient: {
    backgroundColor: colors.backgroundAccent,
    borderColor: colors.text,
    textColor: colors.text,
  },
};

export function TonePill({ label, tone }: TonePillProps) {
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: toneStyles[tone].backgroundColor,
          borderColor: toneStyles[tone].borderColor,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          {
            color: toneStyles[tone].textColor,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // structured thick outline
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    ...shadows.card,
  },
  label: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
