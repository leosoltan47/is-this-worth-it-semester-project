import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { t, type Locale } from '../i18n';
import { Monogram } from '../components/ui';
import type { AppBootstrapData } from '../services/bootstrap';
import type { ScanHistoryEntry } from '../backend/types';
import { colors, spacing, radius, typography, shadows } from '../theme/tokens';
import { formatDateTime, formatMoney } from '../utils/format';
import type { VerdictLabel } from '../types';

type HomeScreenProps = {
  marketSnapshot: AppBootstrapData;
  onScanPress: () => void;
  onSearchPress: () => void;
  onHistoryPress: () => void;
  onOpenRecentScan: (entryId: string) => void;
  locale?: Locale;
};

export function getSavedAmountTRY(history: ScanHistoryEntry[]): number {
  return history
    .filter((entry) => entry.verdictLabel === 'good' && entry.priceDeltaPct < 0)
    .reduce((sum, entry) => {
      const denominator = 1 + entry.priceDeltaPct;

      if (denominator <= 0) {
        return sum;
      }

      return sum + Math.abs((entry.totalTRY * entry.priceDeltaPct) / denominator);
    }, 0);
}

function greetingFor(locale: Locale): string {
  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  const greetMap: Record<string, Record<Locale, string>> = {
    morning:   { en: 'Good morning', tr: 'Günaydın', ru: 'Доброе утро' },
    afternoon: { en: 'Good\nafternoon', tr: 'İyi\ngünler', ru: 'Добрый\nдень' },
    evening:   { en: 'Good\nevening', tr: 'İyi\nakşamlar', ru: 'Добрый\nвечер' },
  };
  return greetMap[timeOfDay][locale] ?? greetMap[timeOfDay].en;
}

export function getDeltaLabel(entry: ScanHistoryEntry, locale: Locale): string {
  const pct = entry.priceDeltaPct;
  if (pct === undefined || pct === null) {
    return t('status.average', locale);
  }

  if (pct === 0) {
    return t('status.average', locale);
  }

  return `${Math.abs(Math.round(pct * 100))}%`;
}

export function HomeScreen({
  marketSnapshot,
  onScanPress,
  onHistoryPress,
  onSearchPress,
  onOpenRecentScan,
  locale = 'en',
}: HomeScreenProps) {
  const history = marketSnapshot.recentHistory.slice(0, 3);
  const savedAmount = getSavedAmountTRY(marketSnapshot.recentHistory);

  const greeting = greetingFor(locale);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.greeting} numberOfLines={2}>{greeting}</Text>
        <Monogram label="A" accent />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroLayout}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>
              {savedAmount > 0
                ? `${Math.round(savedAmount)}₺`
                : '-- ₺'}
            </Text>
            <Text style={styles.summarySubtitle}>
              {savedAmount > 0
                ? `${t('home.savedPrefix', locale)} ${Math.round(savedAmount)} ${t('home.savedSuffix', locale)}`
                : t('home.noSavingsYet', locale)}
            </Text>
          </View>

          <Pressable 
            style={({ pressed }) => [styles.searchModule, pressed && styles.searchModulePressed]} 
            onPress={onSearchPress}
          >
            <Text style={styles.searchModuleText}>{`${t('home.secondaryCta', locale)} ↘`}</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t('home.recentScans', locale).toUpperCase()}</Text>
            <Pressable onPress={onHistoryPress}>
              <Text style={styles.viewAll}>{t('common.viewAll', locale).toUpperCase()}</Text>
            </Pressable>
          </View>

          {history.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{t('home.noScansYet', locale)}</Text>
            </View>
          ) : (
            <View style={styles.scanList}>
              {history.map((entry) => {
                const deltaLabel = getDeltaLabel(entry, locale);
                const deltaPositive = (entry.priceDeltaPct ?? 0) > 0;
                const deltaNeutral = entry.priceDeltaPct === 0 || entry.priceDeltaPct === undefined || entry.priceDeltaPct === null;
                const deltaArrow = deltaNeutral ? '—' : deltaPositive ? '↑' : '↓';
                const deltaTone: VerdictLabel = deltaNeutral ? 'average' : deltaPositive ? 'ripoff' : 'good';

                return (
                  <Pressable
                    key={entry.id}
                    style={({ pressed }) => [styles.scanCard, pressed && styles.scanCardPressed]}
                    onPress={() => onOpenRecentScan(entry.id)}
                  >
                    <View style={styles.scanMeta}>
                      <Text style={styles.storeName} numberOfLines={1}>{entry.storeName}</Text>
                      <Text style={styles.scanDate}>{formatDateTime(entry.createdAt, locale)}</Text>
                      <Text style={styles.scanItemName} numberOfLines={1}>{entry.productName}</Text>
                    </View>
                    <View style={styles.scanRight}>
                      <Text style={styles.scanPrice}>
                        {formatMoney(entry.totalTRY, 'TRY', locale)}
                      </Text>
                      <View style={[
                        styles.brutalBadge,
                        deltaTone === 'good' && styles.badgeGood,
                        deltaTone === 'ripoff' && styles.badgeRipoff,
                      ]}>
                        <Text style={[
                          styles.brutalBadgeText,
                          deltaTone === 'good' && styles.badgeTextGood,
                          deltaTone === 'ripoff' && styles.badgeTextRipoff,
                        ]}>
                          {deltaArrow} {deltaLabel}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Floating Action Button - Brutalist Sharp Square */}
      <View style={[styles.fabContainer, styles.pointerEventsBoxNone]}>
        <Pressable
          style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
          onPress={onScanPress}
        >
          <Text style={styles.fabText}>{t('home.primaryCta', locale).toUpperCase()}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  greeting: {
    fontFamily: typography.serif,
    fontSize: 44,
    lineHeight: 48,
    color: colors.text,
    letterSpacing: -1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 140,
  },

  heroLayout: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },

  // Savings Card - Minimal asymmetric
  summaryCard: {
    flex: 2,
    backgroundColor: colors.panel,
    padding: spacing.xl,
    borderWidth: 2,
    borderColor: colors.text,
    borderRadius: radius.none, // sharp corners
    ...shadows.card,
  },
  summaryTitle: {
    fontFamily: typography.serif,
    fontSize: 36,
    color: colors.text,
    letterSpacing: -2,
  },
  summarySubtitle: {
    fontFamily: typography.mono,
    fontSize: 12,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginTop: spacing.xs,
  },

  searchModule: {
    flex: 1,
    backgroundColor: colors.backgroundAccent,
    borderWidth: 2,
    borderColor: colors.text,
    padding: spacing.md,
    justifyContent: 'flex-end',
    ...shadows.card,
  },
  searchModulePressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  searchModuleText: {
    fontFamily: typography.mono,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
  },

  // Section
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    paddingBottom: spacing.sm,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontFamily: typography.mono,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
  },
  viewAll: {
    fontFamily: typography.mono,
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.primary,
  },

  // Scan Cards
  scanList: {
    gap: spacing.md,
  },
  scanCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.panel,
    padding: spacing.md,
    borderWidth: 2,
    borderColor: colors.text,
    borderLeftWidth: 8,
    ...shadows.card,
  },
  scanCardPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },
  scanMeta: {
    flex: 1,
  },
  storeName: {
    fontFamily: typography.sans,
    fontSize: 18,
    fontWeight: '900',
    color: colors.text,
    textTransform: 'uppercase',
  },
  scanDate: {
    fontFamily: typography.mono,
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: 6,
  },
  scanItemName: {
    fontFamily: typography.serif,
    fontSize: 16,
    color: colors.text,
  },
  scanRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  scanPrice: {
    fontFamily: typography.mono,
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: spacing.sm,
  },

  brutalBadge: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: colors.backgroundAccent,
    borderWidth: 1,
    borderColor: colors.textMuted,
  },
  badgeGood: {
    backgroundColor: colors.success,
    borderColor: colors.text,
  },
  badgeRipoff: {
    backgroundColor: colors.danger,
    borderColor: colors.text,
  },
  brutalBadgeText: {
    fontFamily: typography.mono,
    fontSize: 10,
    fontWeight: 'bold',
    color: colors.text,
  },
  badgeTextGood: { color: colors.white },
  badgeTextRipoff: { color: colors.white },

  // Empty state
  emptyCard: {
    backgroundColor: colors.backgroundAccent,
    padding: spacing.xxl,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  emptyText: {
    fontFamily: typography.mono,
    fontSize: 14,
    color: colors.textMuted,
  },

  // FAB
  fabContainer: {
    position: 'absolute',
    bottom: spacing.xxl,
    left: spacing.lg,
    right: spacing.lg,
  },
  pointerEventsBoxNone: {
    pointerEvents: 'box-none',
  },
  fab: {
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.text,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    ...shadows.card,
    ...(Platform.OS === 'web'
      ? { boxShadow: '4px 4px 0px 0px rgba(28, 25, 23, 0.1)' }
      : {
          shadowOffset: { width: 4, height: 4 },
          shadowOpacity: 1,
        }),
  },
  fabPressed: {
    transform: [{ translateX: 4 }, { translateY: 4 }],
    ...(Platform.OS === 'web'
      ? { boxShadow: '0px 0px 0px 0px rgba(28, 25, 23, 0.1)' }
      : { shadowOffset: { width: 0, height: 0 } }),
  },
  fabText: {
    fontFamily: typography.mono,
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.white,
    letterSpacing: 2,
  },
});
