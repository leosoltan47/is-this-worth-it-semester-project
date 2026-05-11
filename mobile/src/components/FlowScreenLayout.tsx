import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing, typography } from '../theme/tokens';

type FlowScreenLayoutProps = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  children: ReactNode;
};

export function FlowScreenLayout({
  title,
  subtitle,
  eyebrow,
  children,
}: FlowScreenLayoutProps) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: spacing.sm,
    borderBottomWidth: 4, // thick brutalist underline
    borderBottomColor: colors.text,
    paddingBottom: spacing.md,
    marginBottom: spacing.md,
  },
  eyebrow: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 36,
    fontWeight: 'bold',
    letterSpacing: -1,
    lineHeight: 40,
  },
  subtitle: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  },
});
