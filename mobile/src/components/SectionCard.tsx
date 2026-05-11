import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

type SectionCardProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
};

export function SectionCard({
  eyebrow,
  title,
  description,
  children,
}: SectionCardProps) {
  return (
    <View style={styles.card}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.text, // brutalist contrast
    borderRadius: radius.none, // sharp corners
    borderWidth: 2, // thick borders
    gap: spacing.sm,
    padding: spacing.lg,
    ...shadows.card, // solid hard shadow
  },
  eyebrow: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 26,
    fontWeight: 'bold',
    letterSpacing: -0.5,
  },
  description: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
});
