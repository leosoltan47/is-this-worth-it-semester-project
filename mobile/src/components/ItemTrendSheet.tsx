import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { t, type Locale } from '../i18n';
import { colors, radius, spacing, typography, shadows } from '../theme/tokens';
import { shadowStyle } from '../theme/shadow';
import type { OfferRow } from '../types';
import { formatMoney, parseFormattedNumber } from '../utils/format';

type ItemTrendSheetProps = {
  locale: Locale;
  visible: boolean;
  productName: string;
  islandAvg: string;
  recentOffers: OfferRow[];
  onClose: () => void;
};

function getDelta(price: string, avg: string): number | null {
  const p = parseFormattedNumber(price);
  const a = parseFormattedNumber(avg);
  if (p === null || a === null || !Number.isFinite(p) || !Number.isFinite(a)) return null;
  return Math.round(p - a);
}

/**
 * Renders a simplified sparkline chart using absolutely-positioned View lines
 * connecting normalized data points — no SVG dependency needed.
 */
function SparklineChart({ points }: { points: number[] }) {
  const CHART_W = 260;
  const CHART_H = 120;
  const chartPoints = points.length > 0 ? points : [0.5];
  const segmentWidth = chartPoints.length > 1 ? CHART_W / (chartPoints.length - 1) : 0;

  return (
    <View style={{ width: CHART_W, height: CHART_H, position: 'relative' }}>
      {chartPoints.slice(0, -1).map((y1, i) => {
        const y2 = chartPoints[i + 1];
        const x1 = i * segmentWidth;
        const x2 = (i + 1) * segmentWidth;
        const py1 = y1 * (CHART_H - 16) + 8;
        const py2 = y2 * (CHART_H - 16) + 8;

        const dx = x2 - x1;
        const dy = py2 - py1;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);

        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x1,
              top: py1,
              width: length,
              height: 4, // Thicker line
              backgroundColor: colors.text, // Brutalist black line instead of primary color
              transformOrigin: 'left center',
              transform: [{ rotate: `${angle}deg` }],
            }}
          />
        );
      })}
      {/* Current price dot (last point) */}
      <View
        style={{
          position: 'absolute',
          left: (chartPoints.length > 1 ? (chartPoints.length - 1) * segmentWidth : CHART_W / 2) - 8,
          top: chartPoints[chartPoints.length - 1] * (CHART_H - 16) + 8 - 8,
          width: 16,
          height: 16,
          backgroundColor: colors.primary, // Sharp square indicator
          borderWidth: 2,
          borderColor: colors.text,
        }}
      />
    </View>
  );
}

export function ItemTrendSheet({
  locale,
  visible,
  productName,
  islandAvg,
  recentOffers,
  onClose,
}: ItemTrendSheetProps) {
  const slideAnim = useRef(new Animated.Value(500)).current;
  const useNativeDriver = Platform.OS !== 'web';
  const chronologicalOffers = [...recentOffers].reverse();
  const chartData = chronologicalOffers
    .map((offer) => ({
      label: offer.capturedAt,
      value: parseFormattedNumber(offer.price),
    }))
    .filter((offer): offer is { label: string; value: number } => offer.value !== null);
  const chartValues = chartData.map((offer) => offer.value);
  const hasChartData = chartValues.length > 0;
  const chartMin = hasChartData ? Math.min(...chartValues) : null;
  const chartMax = hasChartData ? Math.max(...chartValues) : null;
  const chartRange =
    hasChartData && chartMin !== null && chartMax !== null ? chartMax - chartMin || 1 : 1;
  const normalizedPoints =
    hasChartData && chartMin !== null && chartMax !== null
      ? chartValues.map((value) => 0.15 + ((chartMax - value) / chartRange) * 0.7)
      : [];
  const chartLabels = hasChartData ? chartData.map((offer) => offer.label) : [];
  const chartSection =
    hasChartData && chartMin !== null && chartMax !== null ? (
      <>
        <View style={styles.chartOuter}>
          <View style={styles.yAxis}>
            <Text style={styles.axisLabel}>{formatMoney(chartMax, 'TRY', locale)}</Text>
            <Text style={styles.axisLabel}>{formatMoney(chartMin, 'TRY', locale)}</Text>
          </View>
          <View style={styles.chartArea}>
            <SparklineChart points={normalizedPoints} />
          </View>
        </View>
        <View style={styles.xAxis}>
          {chartLabels.map((label) => (
            <Text key={label} style={styles.axisLabel}>{label}</Text>
          ))}
        </View>
      </>
    ) : (
      <View style={styles.emptyChartState}>
        <Text style={styles.emptyChartTitle}>{t('trend.emptyTitle', locale)}</Text>
        <Text style={styles.emptyChartBody}>{t('trend.emptyBody', locale)}</Text>
      </View>
    );
  const recentOffersSection =
    recentOffers.length === 0 ? (
      <Text style={styles.emptyRecentText}>{t('verdict.noTrackedOffers', locale)}</Text>
    ) : (
      recentOffers.map((offer, i) => {
        const delta = getDelta(offer.price, islandAvg);
        const isBelow = delta !== null && delta < 0;
        const isAbove = delta !== null && delta > 0;
        const pillBg = isBelow ? colors.success : isAbove ? colors.danger : colors.backgroundAccent;
        const pillText = isBelow ? colors.white : isAbove ? colors.white : colors.text;
        const arrow = isBelow ? '↓' : isAbove ? '↑' : '—';
        const pillLabel =
          delta === null
            ? t('trend.averageBadge', locale)
            : isBelow
              ? `${Math.abs(delta)} ₺`
              : isAbove
                ? `+${delta} ₺`
                : t('trend.averageBadge', locale);

        return (
          <Pressable key={offer.store + i} style={({ pressed }) => [styles.offerRow, pressed && styles.btnPressed]}>
            <View style={styles.offerMeta}>
              <Text style={styles.offerStore}>{offer.store}</Text>
              <Text style={styles.offerDate}>{offer.capturedAt}</Text>
            </View>
            <View style={styles.offerRight}>
              <Text style={styles.offerPrice}>{offer.price}</Text>
              <View style={[styles.deltaBadge, { backgroundColor: pillBg }]}>
                <Text style={[styles.deltaBadgeText, { color: pillText }]}>{arrow} {pillLabel}</Text>
              </View>
            </View>
          </Pressable>
        );
      })
    );

  useEffect(() => {
    if (visible) {
      const slideIn = Animated.timing(slideAnim, {
        toValue: 0,
        duration: 320,
        easing: Easing.out(Easing.cubic),
        useNativeDriver,
      });
      slideIn.start();

      return () => {
        slideIn.stop();
      };
    } else {
      slideAnim.setValue(500);
    }
  }, [visible, slideAnim, useNativeDriver]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      {/* Scrim */}
      <Pressable style={styles.scrim} onPress={onClose} />

      {/* Bottom Sheet */}
      <Animated.View style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}>
        <View style={styles.dragRow}>
          <View style={styles.dragHandle} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} numberOfLines={2}>{productName}</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.btnPressed]}
              onPress={onClose}
            >
              <Text style={styles.closeIcon}>✕</Text>
            </Pressable>
          </View>

          {/* Island Average */}
          <View style={styles.avgSection}>
            <Text style={styles.avgLabel}>{t('trend.averageLabel', locale)}</Text>
            <View style={styles.avgRow}>
              <Text style={styles.avgValue}>{islandAvg}</Text>
            </View>
          </View>

          {/* Chart */}
          {chartSection}

          {/* Recent Prices */}
          <View style={styles.recentSection}>
            <Text style={styles.recentTitle}>{t('trend.recentTitle', locale)}</Text>
            <View style={styles.offerList}>
              {recentOffersSection}
            </View>
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(28, 25, 23, 0.6)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
    borderTopWidth: 4,
    borderTopColor: colors.text,
    borderTopLeftRadius: radius.none, // sharp corners
    borderTopRightRadius: radius.none,
    maxHeight: '92%',
    ...shadowStyle({
      color: colors.text,
      offsetX: 0,
      offsetY: -12,
      blur: 0,
      opacity: 0.1,
      elevation: 20,
    }),
  },
  dragRow: { alignItems: 'center', paddingTop: 14, paddingBottom: 6 },
  dragHandle: {
    width: 44,
    height: 4,
    backgroundColor: colors.text,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: 60,
  },
  btnPressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
  },

  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  sheetTitle: {
    flex: 1,
    fontFamily: typography.serif,
    fontSize: 28,
    lineHeight: 32,
    color: colors.text,
    letterSpacing: -1,
    paddingRight: spacing.md,
  },
  closeBtn: {
    width: 44,
    height: 44,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  closeIcon: { 
    fontFamily: typography.mono,
    fontSize: 18, 
    color: colors.white, 
    fontWeight: 'bold' 
  },

  avgSection: { marginBottom: spacing.xl },
  avgLabel: { 
    fontFamily: typography.mono,
    fontSize: 12, 
    fontWeight: 'bold', 
    color: colors.text, 
    marginBottom: 4,
    letterSpacing: 2,
  },
  avgRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  avgValue: { 
    fontFamily: typography.serif,
    fontSize: 56, 
    color: colors.text, 
    letterSpacing: -3,
  },

  chartOuter: {
    flexDirection: 'row',
    height: 130,
    marginBottom: spacing.xs,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.text,
    paddingBottom: 8,
    paddingLeft: 8,
    backgroundColor: colors.panel,
  },
  yAxis: {
    width: 40,
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  chartArea: {
    flex: 1,
    justifyContent: 'center',
  },
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 48,
    marginBottom: spacing.xxl,
  },
  emptyChartState: {
    marginBottom: spacing.xxl,
    padding: spacing.lg,
    gap: spacing.xs,
    borderWidth: 2,
    borderColor: colors.text,
    backgroundColor: colors.panel,
    ...shadows.card,
  },
  emptyChartTitle: {
    fontFamily: typography.mono,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  emptyChartBody: {
    fontFamily: typography.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  axisLabel: { 
    fontFamily: typography.mono,
    fontSize: 10, 
    fontWeight: 'bold', 
    color: colors.textMuted,
    textTransform: 'uppercase',
  },

  recentSection: { gap: spacing.md },
  recentTitle: {
    fontFamily: typography.mono,
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.text,
    letterSpacing: 2,
    borderBottomWidth: 2,
    borderBottomColor: colors.text,
    paddingBottom: spacing.sm,
  },
  offerList: { gap: spacing.md },
  emptyRecentText: {
    fontFamily: typography.sans,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.panel,
    borderWidth: 2,
    borderColor: colors.text,
    borderLeftWidth: 8,
    ...shadows.card,
  },
  offerMeta: { flex: 1, gap: 4 },
  offerStore: { 
    fontFamily: typography.sans,
    fontSize: 18, 
    fontWeight: '900', 
    color: colors.text,
    textTransform: 'uppercase',
  },
  offerDate: { 
    fontFamily: typography.mono,
    fontSize: 10, 
    color: colors.textMuted,
    textTransform: 'uppercase', 
  },
  offerRight: { alignItems: 'flex-end', gap: spacing.xs },
  offerPrice: { 
    fontFamily: typography.mono,
    fontSize: 18, 
    fontWeight: 'bold', 
    color: colors.text 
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
});
