import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t, type Locale } from '../i18n';
import { colors, radius, spacing, typography, shadows } from '../theme/tokens';

type AsyncStateScreenProps = {
  locale?: Locale;
  mode: 'loading' | 'error';
  title?: string;
  body?: string;
  message?: string;
  onRetry?: () => void;
  actionLabel?: string;
};

export function AsyncStateScreen({
  locale = 'en',
  mode,
  title,
  body,
  message,
  onRetry,
  actionLabel,
}: AsyncStateScreenProps) {
  return (
    <View style={styles.safeArea}>
      <View
        accessibilityRole="alert"
        style={styles.card}
        testID={mode === 'loading' ? 'loading-state' : 'error-state'}
      >
        <View style={mode === 'loading' ? styles.badgeLoading : styles.badgeError}>
          <Text style={styles.badgeText}>
            {mode === 'loading' ? t('loading.badge', locale) : t('error.badge', locale)}
          </Text>
        </View>
        <Text style={styles.title}>
          {(title ?? (mode === 'loading' ? t('loading.title', locale) : t('error.title', locale))).toUpperCase()}
        </Text>
        <Text style={styles.body}>
          {body ?? (mode === 'loading' ? t('loading.body', locale) : t('error.body', locale))}
        </Text>
        {mode === 'error' && message ? <Text style={styles.detail}>{message}</Text> : null}
        {mode === 'error' && onRetry ? (
          <Pressable accessibilityRole="button" onPress={onRetry} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
            <Text style={styles.buttonText}>{(actionLabel ?? t('error.retry', locale)).toUpperCase()}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.panel,
    borderColor: colors.text,
    borderRadius: radius.none, // brutalist
    borderWidth: 2, // thick border
    gap: spacing.lg,
    padding: spacing.xl,
    ...shadows.card,
  },
  badgeLoading: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.text, // high contrast
    borderRadius: radius.none,
    borderWidth: 2,
    borderColor: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    ...shadows.card,
  },
  badgeError: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: colors.danger, // high contrast error
    borderRadius: radius.none,
    borderWidth: 2,
    borderColor: colors.text,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    ...shadows.card,
  },
  badgeText: {
    fontFamily: typography.mono,
    color: colors.panel,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  title: {
    fontFamily: typography.serif,
    color: colors.text,
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  body: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  detail: {
    fontFamily: typography.mono,
    color: colors.danger,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderColor: colors.text,
    borderWidth: 2,
    borderRadius: radius.none,
    marginTop: spacing.sm,
    paddingVertical: spacing.md,
    ...shadows.card,
  },
  buttonPressed: {
    opacity: 1,
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  buttonText: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
