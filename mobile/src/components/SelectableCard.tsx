import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

type SelectableCardProps = {
  title: string;
  subtitle?: string;
  detail?: string;
  selected?: boolean;
  onPress?: () => void;
};

export function SelectableCard({
  title,
  subtitle,
  detail,
  selected = false,
  onPress,
}: SelectableCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.copy}>
        <Text style={[styles.title, selected && styles.titleSelected]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, selected && styles.subtitleSelected]}>{subtitle}</Text> : null}
      </View>
      {detail ? <Text style={[styles.detail, selected && styles.detailSelected]}>{detail}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderRadius: radius.none, // brutalist sharp edges
    borderWidth: 2, // thick border
    borderColor: colors.text, // stark contrast
    padding: spacing.lg,
    gap: spacing.xs,
    ...shadows.card, // hard shadow
  },
  cardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  cardPressed: {
    opacity: 1,
    transform: [{ translateX: 2 }, { translateY: 2 }], // physically pressed down feeling
  },
  copy: {
    gap: 4,
  },
  title: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  titleSelected: {
    color: colors.primary,
  },
  subtitle: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
  subtitleSelected: {
    color: colors.primary,
  },
  detail: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 14,
    fontWeight: 'bold',
  },
  detailSelected: {
    color: colors.primary,
  },
});
