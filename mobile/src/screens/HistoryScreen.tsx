import { StyleSheet, Text, View } from 'react-native';

import { ActionButton, VerdictBadge } from '../components';
import { FlowScreenLayout } from '../components/FlowScreenLayout';
import { RouteStepper } from '../components/RouteStepper';
import { SectionCard } from '../components/SectionCard';
import { SelectableCard } from '../components/SelectableCard';
import type { HistoryEntry } from '../types';
import { t, type Locale } from '../i18n';
import { colors, spacing, typography } from '../theme/tokens';

type HistoryScreenProps = {
  locale: Locale;
  entries: HistoryEntry[];
  onOpenEntry: (entryId: string) => void;
  onStartScan: () => void;
  onBack: () => void;
};

export function HistoryScreen({
  locale,
  entries,
  onOpenEntry,
  onStartScan,
  onBack,
}: HistoryScreenProps) {
  return (
    <FlowScreenLayout
      eyebrow={t('history.eyebrow', locale)}
      title={t('history.title', locale)}
      subtitle={t('history.body', locale)}
    >
      <RouteStepper
        currentIndex={1}
        labels={[
          t('route.home', locale),
          t('route.history', locale),
          t('route.verdict', locale),
        ]}
      />

      <View style={styles.entryStack}>
        {entries.map((entry) => (
          <View key={entry.id} style={styles.entryWrap}>
            <SelectableCard
              title={entry.title}
              subtitle={`${entry.store} · ${entry.scannedAt} · ${t('history.itemsCount', locale, { count: entry.itemCount })}`}
              detail={`${entry.total} · ${entry.delta}`}
              onPress={() => onOpenEntry(entry.id)}
            />
            <View style={styles.badgeWrap}>
              <VerdictBadge label={entry.label} locale={locale} />
            </View>
          </View>
        ))}
      </View>

      {entries.length === 0 ? (
        <SectionCard title={t('history.emptyTitle', locale)}>
          <Text style={styles.emptyText}>{t('history.emptyBody', locale)}</Text>
        </SectionCard>
      ) : null}

      <View style={styles.actions}>
        <ActionButton label={t('history.primaryCta', locale)} onPress={onStartScan} />
        <ActionButton label={t('common.back', locale)} kind="secondary" onPress={onBack} />
      </View>
    </FlowScreenLayout>
  );
}

const styles = StyleSheet.create({
  entryStack: {
    gap: spacing.md,
  },
  entryWrap: {
    gap: spacing.xs,
  },
  badgeWrap: {
    paddingLeft: spacing.xs,
  },
  emptyText: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: '500',
  },
  actions: {
    gap: spacing.sm,
  },
});
