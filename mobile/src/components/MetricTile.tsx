import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

export function MetricTile({ label, value }: { label: string; value: string | number }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.panel,
    borderRadius: radius.none, // sharp corners
    borderWidth: 2, // thick border
    borderColor: colors.text, // brutalist contrast
    padding: spacing.md,
    gap: 6,
    minWidth: '47%',
    flexGrow: 1,
    ...shadows.card, // solid shadow
  },
  label: {
    fontFamily: typography.mono,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  value: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 24,
    fontWeight: 'bold',
  },
});
