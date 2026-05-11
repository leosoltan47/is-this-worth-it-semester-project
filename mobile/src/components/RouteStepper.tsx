import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

export function RouteStepper({
  labels,
  currentIndex,
}: {
  labels: string[];
  currentIndex: number;
}) {
  return (
    <View style={styles.row}>
      {labels.map((label, index) => {
        const isCompleted = index < currentIndex;
        const isCurrent = index === currentIndex;
        const dotStyle = isCurrent
          ? styles.dotCurrent
          : isCompleted
            ? styles.dotCompleted
            : styles.dotUpcoming;
        const dotTextStyle = isCurrent
          ? styles.dotTextCurrent
          : isCompleted
            ? styles.dotTextCompleted
            : styles.dotTextUpcoming;
        const labelStyle = isCurrent
          ? styles.labelCurrent
          : isCompleted
            ? styles.labelCompleted
            : styles.labelUpcoming;

        return (
          <View key={label} style={styles.item}>
            <View style={[styles.dot, dotStyle]}>
              <Text style={[styles.dotText, dotTextStyle]}>
                {index + 1}
              </Text>
            </View>
            <Text style={[styles.label, labelStyle]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  item: {
    alignItems: 'center',
    gap: 6,
    minWidth: 62,
  },
  dot: {
    width: 36,
    height: 36,
    borderRadius: radius.none, // brutalist sq
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    ...shadows.card,
  },
  dotCurrent: {
    backgroundColor: colors.primary,
    borderColor: colors.text,
  },
  dotCompleted: {
    backgroundColor: colors.backgroundAccent,
    borderColor: colors.text,
  },
  dotUpcoming: {
    backgroundColor: colors.panel,
    borderColor: colors.text,
  },
  dotText: {
    fontFamily: typography.mono,
    fontSize: 16,
    fontWeight: 'bold',
  },
  dotTextCurrent: {
    color: colors.text,
  },
  dotTextCompleted: {
    color: colors.text,
  },
  dotTextUpcoming: {
    color: colors.textMuted,
  },
  label: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  labelCurrent: {
    color: colors.text,
  },
  labelCompleted: {
    color: colors.textMuted,
  },
  labelUpcoming: {
    color: colors.textMuted,
  },
});
