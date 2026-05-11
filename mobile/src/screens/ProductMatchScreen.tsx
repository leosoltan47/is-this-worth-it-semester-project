import { StyleSheet, Text, TextInput, View } from 'react-native';

import { ActionButton } from '../components';
import { FlowScreenLayout } from '../components/FlowScreenLayout';
import { RouteStepper } from '../components/RouteStepper';
import { SectionCard } from '../components/SectionCard';
import { SelectableCard } from '../components/SelectableCard';
import type { MatchCandidate } from '../types';
import { t, type Locale } from '../i18n';
import { colors, spacing, radius, typography, shadows } from '../theme/tokens';

type ProductMatchScreenProps = {
  locale: Locale;
  mode: 'scan' | 'manual';
  modeLabel: string;
  manualQuery: string;
  hasManualSearchResults: boolean;
  selectedCandidateId: string;
  candidates: MatchCandidate[];
  onManualQueryChange: (value: string) => void;
  onManualSearch: () => void;
  onSelectCandidate: (candidateId: string) => void;
  onContinue: () => void;
  onBack: () => void;
};

export function ProductMatchScreen({
  locale,
  mode,
  modeLabel,
  manualQuery,
  hasManualSearchResults,
  selectedCandidateId,
  candidates,
  onManualQueryChange,
  onManualSearch,
  onSelectCandidate,
  onContinue,
  onBack,
}: ProductMatchScreenProps) {
  const isManualMode = mode === 'manual';
  const hasCandidates = candidates.length > 0;

  return (
    <FlowScreenLayout
      eyebrow={t('match.eyebrow', locale)}
      title={t('match.title', locale)}
      subtitle={t('match.body', locale)}
    >
      <RouteStepper
        currentIndex={isManualMode ? 1 : 3}
        labels={
          isManualMode
            ? [
                t('route.home', locale),
                t('route.match', locale),
                t('route.verdict', locale),
              ]
            : [
                t('route.home', locale),
                t('route.camera', locale),
                t('route.review', locale),
                t('route.match', locale),
                t('route.verdict', locale),
              ]
        }
      />

      <SectionCard title={t('match.modeTitle', locale)}>
        <Text style={styles.modeLabel}>{modeLabel}</Text>
      </SectionCard>

      {isManualMode ? (
        <SectionCard
          title={t('match.manualSearchTitle', locale)}
          description={t('match.manualSearchBody', locale)}
        >
          <View style={styles.searchStack}>
            <TextInput
              accessibilityLabel={t('match.manualSearchPlaceholder', locale)}
              autoCapitalize="words"
              autoCorrect={false}
              onChangeText={onManualQueryChange}
              onSubmitEditing={onManualSearch}
              placeholder={t('match.manualSearchPlaceholder', locale)}
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
              value={manualQuery}
            />
            <ActionButton
              label={t('match.manualSearchAction', locale)}
              onPress={onManualSearch}
            />
          </View>
        </SectionCard>
      ) : null}

      {!hasCandidates ? (
        <SectionCard
          title={
            isManualMode && !hasManualSearchResults
              ? t('match.manualPromptTitle', locale)
              : t('match.noResultsTitle', locale)
          }
          description={
            isManualMode && !hasManualSearchResults
              ? t('match.manualPromptBody', locale)
              : t('match.noResultsBody', locale)
          }
        />
      ) : (
        <View style={styles.cardStack}>
          {candidates.map((candidate) => (
            <SelectableCard
              key={candidate.id}
              title={candidate.title}
              subtitle={candidate.subtitle}
              detail={candidate.detailChips.join(' · ')}
              selected={candidate.id === selectedCandidateId}
              onPress={() => onSelectCandidate(candidate.id)}
            />
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <ActionButton label={t('common.back', locale)} kind="secondary" onPress={onBack} />
        {hasCandidates ? (
          <ActionButton label={t('match.primaryCta', locale)} onPress={onContinue} />
        ) : null}
      </View>
    </FlowScreenLayout>
  );
}

const styles = StyleSheet.create({
  modeLabel: {
    fontFamily: typography.mono,
    color: colors.primary,
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  cardStack: {
    gap: spacing.md,
  },
  searchStack: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  searchInput: {
    fontFamily: typography.mono,
    backgroundColor: colors.panel,
    borderColor: colors.text,
    borderRadius: radius.none,
    borderWidth: 2,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...shadows.card,
  },
  actions: {
    gap: spacing.sm,
  },
});
