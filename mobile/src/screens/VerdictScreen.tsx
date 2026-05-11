import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ItemTrendSheet } from '../components/ItemTrendSheet';
import type { VerdictSummary, OcrLineItem, HistoryEntry } from '../types';
import { t, type Locale } from '../i18n';
import { colors, radius, spacing, typography, shadows } from '../theme/tokens';
import { parseFormattedNumber } from '../utils/format';

type VerdictScreenProps = {
  locale: Locale;
  selectedItem: OcrLineItem;
  verdictSummary: VerdictSummary;
  activeHistoryEntry: HistoryEntry | null;
  currentVerdictSaved: boolean;
  onOpenChat: () => void;
  onSave: () => void;
  onOpenHistory: () => void;
  onBack: () => void;
};

export function formatDeltaAmount(paid: string, average: string, locale: Locale): string {
  const paidValue = parseFormattedNumber(paid);
  const averageValue = parseFormattedNumber(average);

  if (paidValue === null || averageValue === null) {
    return t('trend.averageBadge', locale);
  }

  const delta = Math.round(paidValue - averageValue);
  if (delta === 0) {
    return t('trend.averageBadge', locale);
  }

  return `${Math.abs(delta)} ₺`;
}

function fallbackItemName(itemId: string): string {
  return itemId
    .replace(/^prod-/, '')
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function VerdictScreen({
  locale,
  selectedItem,
  verdictSummary,
  activeHistoryEntry,
  currentVerdictSaved,
  onOpenChat,
  onOpenHistory,
  onSave,
  onBack,
}: VerdictScreenProps) {
  const isGood = verdictSummary.label === 'good';
  const isRipoff = verdictSummary.label === 'ripoff';
  const totalDelta = Math.abs(Math.round(parseFormattedNumber(verdictSummary.totalDelta) ?? 0));
  const displayStore = activeHistoryEntry?.store ?? selectedItem.storeHint ?? verdictSummary.store;
  const secondaryActionLabel = currentVerdictSaved
    ? t('verdict.historyCta', locale)
    : t('verdict.saveCta', locale);

  const [trendItem, setTrendItem] = useState<{ name: string; avg: string } | null>(null);

  const bannerBg = isGood ? colors.successSoft : isRipoff ? colors.dangerSoft : colors.warningSoft;
  const bannerBorder = isGood ? colors.success : isRipoff ? colors.danger : colors.warning;
  const bannerTextColor = isGood ? colors.success : isRipoff ? colors.danger : colors.text;
  const bannerEmoji = isGood ? '😊' : isRipoff ? '😬' : '😐';
  const bannerHeadline = isGood
    ? t('verdict.bannerGoodTitle', locale)
    : isRipoff
    ? t('verdict.bannerRipoffTitle', locale)
    : t('verdict.bannerAverageTitle', locale);
  const bannerSub = isGood
    ? t('verdict.bannerGoodBody', locale, { percent: totalDelta })
    : isRipoff
    ? t('verdict.bannerRipoffBody', locale, { percent: totalDelta })
    : t('verdict.bannerAverageBody', locale);

  // Build items from breakdown — fall back to selected item if no breakdown
  const items = verdictSummary.breakdown.length > 0
    ? verdictSummary.breakdown
    : [
        {
          itemId: selectedItem.id,
          label: verdictSummary.label,
          paid: verdictSummary.total,
          average: verdictSummary.total,
          best: verdictSummary.cheapestPrice,
          note: verdictSummary.summary,
        },
      ];
  const hasLineLevelTrend = items.length === 1;

  return (
    <SafeAreaView style={styles.safe}>
      {/* App Bar */}
      <View style={styles.appBar}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.btnPressed]}
        >
          <Text style={styles.backArrow}>←</Text>
        </Pressable>
        <Text style={styles.appBarTitle}>{t('verdict.scanResults', locale).toUpperCase()}</Text>
        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Store Header */}
        <View style={styles.storeHeader}>
          <Text style={styles.storeName}>{displayStore}</Text>
          <Text style={styles.storeDate}>{verdictSummary.scannedAt}</Text>
        </View>

        {/* Verdict Banner */}
        <View style={[styles.verdictBanner, { backgroundColor: bannerBg, borderColor: bannerBorder }]}>
          <Text style={styles.verdictEmoji}>{bannerEmoji}</Text>
          <View style={styles.verdictCopy}>
            <Text style={[styles.verdictHeadline, { color: bannerTextColor }]}>{bannerHeadline}</Text>
            <Text style={[styles.verdictSub, { color: bannerBorder }]}>{bannerSub}</Text>
          </View>
        </View>

        {/* Items */}
        <Text style={styles.sectionTitle}>{t('verdict.scannedItems', locale).toUpperCase()}</Text>

        <View style={styles.itemList}>
          {items.map((item, i) => {
            const itemIsGood = item.label === 'good';
            const itemIsRipoff = item.label === 'ripoff';
            const delta = formatDeltaAmount(item.paid, item.average, locale);
            const pillBg = itemIsGood ? colors.success : itemIsRipoff ? colors.danger : colors.backgroundAccent;
            const pillText = itemIsGood ? colors.white : itemIsRipoff ? colors.white : colors.text;
            const arrow = itemIsGood ? '↓' : itemIsRipoff ? '↑' : '—';

            const name = verdictSummary.breakdown.length <= 1
              ? selectedItem.name
              : fallbackItemName(item.itemId);

            const content = (
              <>
                <View style={styles.itemMeta}>
                  <Text style={styles.itemName} numberOfLines={1}>{name}</Text>
                  <Text style={styles.itemCategory}>
                    {verdictSummary.breakdown.length <= 1 ? selectedItem.category : t('verdict.lineItemLabel', locale)}
                  </Text>
                </View>
                <View style={styles.itemRight}>
                  <Text style={styles.itemPrice}>{item.paid}</Text>
                  <View style={[styles.deltaBadge, { backgroundColor: pillBg }]}>
                    <Text style={[styles.deltaBadgeText, { color: pillText }]}>
                      {arrow} {delta}
                    </Text>
                  </View>
                </View>
              </>
            );

            if (!hasLineLevelTrend) {
              return (
                <View key={item.itemId} style={styles.itemCard}>
                  {content}
                </View>
              );
            }

            return (
              <Pressable
                key={item.itemId}
                style={({ pressed }) => [styles.itemCard, pressed && styles.btnPressed]}
                onPress={() => setTrendItem({ name, avg: item.average })}
              >
                {content}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Sticky Bottom */}
      <View style={styles.stickyBottom}>
        <Pressable
          style={({ pressed }) => [styles.doneBtn, pressed && styles.btnPressed]}
          onPress={onOpenChat}
        >
          <Text style={styles.doneBtnText}>
            {t('verdict.primaryCta', locale).toUpperCase()}
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.btnPressed]}
          onPress={currentVerdictSaved ? onOpenHistory : onSave}
        >
          <Text style={styles.secondaryBtnText}>
            {secondaryActionLabel.toUpperCase()}
          </Text>
        </Pressable>
      </View>

      {/* Item Trend Bottom Sheet */}
      <ItemTrendSheet
        locale={locale}
        visible={hasLineLevelTrend && trendItem !== null}
        productName={trendItem?.name ?? ''}
        islandAvg={trendItem?.avg ?? verdictSummary.cheapestPrice}
        recentOffers={verdictSummary.recentOffers}
        onClose={() => setTrendItem(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  btnPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },

  // App bar
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
  },
  backBtn: {
    width: 44,
    height: 44,
    backgroundColor: colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  backBtnPlaceholder: {
    width: 44,
    height: 44,
  },
  backArrow: {
    fontFamily: typography.mono,
    fontSize: 20,
    color: colors.text,
    fontWeight: '700',
  },
  appBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: typography.mono,
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text,
    letterSpacing: 1,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 110,
    paddingTop: spacing.lg,
  },

  // Store header
  storeHeader: {
    marginBottom: spacing.xl,
    gap: 4,
  },
  storeName: {
    fontFamily: typography.serif,
    fontSize: 40,
    color: colors.text,
    lineHeight: 44,
    letterSpacing: -1,
    textTransform: 'uppercase',
  },
  storeDate: {
    fontFamily: typography.mono,
    fontSize: 12,
    color: colors.textMuted,
    textTransform: 'uppercase',
    marginTop: spacing.xs,
  },

  // Verdict banner
  verdictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    marginBottom: spacing.xxl,
    borderWidth: 2,
    ...shadows.card,
  },
  verdictEmoji: { fontSize: 40 },
  verdictCopy: { flex: 1, gap: 4 },
  verdictHeadline: {
    fontFamily: typography.mono,
    fontSize: 24,
    fontWeight: 'bold',
    letterSpacing: -0.5,
  },
  verdictSub: {
    fontFamily: typography.sans,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 2,
  },

  // Items
  sectionTitle: {
    fontFamily: typography.mono,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    letterSpacing: 2,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    paddingBottom: spacing.sm,
    marginBottom: spacing.md,
  },
  itemList: { gap: spacing.md },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.panel,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  itemMeta: { flex: 1, gap: 4, minWidth: 0 },
  itemName: {
    fontFamily: typography.serif,
    fontSize: 18,
    color: colors.text,
  },
  itemCategory: {
    fontFamily: typography.mono,
    fontSize: 10,
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  itemRight: { alignItems: 'flex-end', gap: spacing.xs },
  itemPrice: {
    fontFamily: typography.mono,
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text,
  },
  deltaBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.textMuted,
  },
  deltaBadgeText: {
    fontFamily: typography.mono,
    fontSize: 11,
    fontWeight: 'bold',
    letterSpacing: 1,
  },

  // Sticky bottom
  stickyBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    paddingTop: spacing.lg,
    backgroundColor: colors.background,
    borderTopWidth: 2,
    borderTopColor: colors.text,
    gap: spacing.sm,
  },
  doneBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  doneBtnText: {
    fontFamily: typography.mono,
    color: colors.panel,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  secondaryBtn: {
    backgroundColor: colors.panel,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.text,
    ...shadows.card,
  },
  secondaryBtnText: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
});
