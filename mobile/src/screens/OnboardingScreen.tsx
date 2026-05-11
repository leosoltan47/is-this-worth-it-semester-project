import { StyleSheet, Text, View } from 'react-native';

import { ActionButton } from '../components';
import { FlowScreenLayout } from '../components/FlowScreenLayout';
import { MetricTile } from '../components/MetricTile';
import { RouteStepper } from '../components/RouteStepper';
import { SectionCard } from '../components/SectionCard';
import { t, type Locale } from '../i18n';
import type { AppBootstrapData } from '../services/bootstrap';
import { formatHistoryCountLabel } from '../utils/format';
import { colors, spacing, typography } from '../theme/tokens';

type OnboardingScreenProps = {
  locale: Locale;
  snapshot: AppBootstrapData;
  localHistoryCount: number;
  onContinue: () => void;
};

export function OnboardingScreen({
  locale,
  snapshot,
  localHistoryCount,
  onContinue,
}: OnboardingScreenProps) {
  const heroMetrics = [
    { label: t('snapshot.trackedStores', locale), value: String(snapshot.trackedStores) },
    { label: t('snapshot.activeAlerts', locale), value: String(snapshot.activeAlerts) },
    {
      label: t('snapshot.averageFreshness', locale),
      value: t('snapshot.averageMinutes', locale, { minutes: snapshot.averageFreshnessMinutes }),
    },
    {
      label: t('snapshot.lastSync', locale),
      value: t('snapshot.minutesAgo', locale, { minutes: snapshot.lastSyncMinutesAgo }),
    },
    {
      label: t('snapshot.goalLabel', locale),
      value: t('snapshot.goalValue', locale, { seconds: snapshot.verdictLatencyGoalSeconds }),
    },
    {
      label: t('onboarding.metricHistory', locale),
      value:
        localHistoryCount > 0
          ? formatHistoryCountLabel(localHistoryCount, locale)
          : t('onboarding.metricHistoryValue', locale),
    },
  ];
  const onboardingNotes = [
    {
      title: t('onboarding.noteCaptureTitle', locale),
      body: t('onboarding.noteCaptureBody', locale),
    },
    {
      title: t('onboarding.noteReviewTitle', locale),
      body: t('onboarding.noteReviewBody', locale),
    },
    {
      title: t('onboarding.noteExplainTitle', locale),
      body: t('onboarding.noteExplainBody', locale),
    },
  ];

  return (
    <FlowScreenLayout
      eyebrow={t('onboarding.eyebrow', locale)}
      title={t('onboarding.title', locale)}
      subtitle={t('onboarding.body', locale)}
    >
      <SectionCard title={t('onboarding.metricsTitle', locale)}>
        <View style={styles.metricRow}>
          {heroMetrics.map((metric) => (
            <MetricTile key={metric.label} label={metric.label} value={metric.value} />
          ))}
        </View>
      </SectionCard>

      <SectionCard title={t('onboarding.stepsTitle', locale)}>
        <RouteStepper
          currentIndex={0}
          labels={[
            t('route.onboarding', locale),
            t('route.home', locale),
            t('route.camera', locale),
            t('route.review', locale),
            t('route.match', locale),
            t('route.verdict', locale),
            t('route.chat', locale),
            t('route.history', locale),
          ]}
        />
        <View style={styles.noteStack}>
          {onboardingNotes.map((note) => (
            <View key={note.title} style={styles.noteRow}>
              <Text style={styles.noteTitle}>{note.title}</Text>
              <Text style={styles.noteBody}>{note.body}</Text>
            </View>
          ))}
        </View>
      </SectionCard>

      <ActionButton label={t('onboarding.primaryCta', locale).toUpperCase()} onPress={onContinue} />
    </FlowScreenLayout>
  );
}

const styles = StyleSheet.create({
  metricRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  noteStack: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  noteRow: {
    gap: 4,
  },
  noteTitle: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  noteBody: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
  },
});
