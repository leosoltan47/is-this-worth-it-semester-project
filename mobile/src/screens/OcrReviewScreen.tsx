import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { ActionButton, TonePill } from "../components";
import { FlowScreenLayout } from "../components/FlowScreenLayout";
import { RouteStepper } from "../components/RouteStepper";
import { SectionCard } from "../components/SectionCard";
import { SelectableCard } from "../components/SelectableCard";
import type { ReceiptExtractionResult } from "../backend/types";
import { t, type Locale } from "../i18n";
import { colors, radius, spacing, typography, shadows } from "../theme/tokens";
import { formatDateTime } from "../utils/format";

type ReceiptReviewDraft = {
  storeName: string;
  item: {
    id: string;
    name: string;
    price: number;
    quantity?: number;
  };
};

type OcrReviewScreenProps = {
  locale: Locale;
  receipt: ReceiptExtractionResult;
  selectedItemId: string;
  onSelectItem: (itemId: string) => void;
  onApplyDraft: (draft: ReceiptReviewDraft) => void;
  onContinue: (draft: ReceiptReviewDraft) => void;
  onBack: () => void;
};

export function OcrReviewScreen({
  locale,
  receipt,
  selectedItemId,
  onSelectItem,
  onApplyDraft,
  onContinue,
  onBack,
}: OcrReviewScreenProps) {
  const selectedItem =
    receipt.lineItems.find((item) => item.id === selectedItemId) ??
    receipt.lineItems[0] ??
    null;
  const hasItems = receipt.lineItems.length > 0;
  const [draftStoreName, setDraftStoreName] = useState(receipt.storeName);
  const [draftName, setDraftName] = useState(selectedItem?.name ?? "");
  const [draftPrice, setDraftPrice] = useState(
    selectedItem ? String(selectedItem.price) : "",
  );
  const [draftQuantity, setDraftQuantity] = useState(
    selectedItem?.quantity ? String(selectedItem.quantity) : "1",
  );

  useEffect(() => {
    setDraftStoreName(receipt.storeName);
  }, [receipt.storeName]);

  useEffect(() => {
    setDraftName(selectedItem?.name ?? "");
    setDraftPrice(selectedItem ? String(selectedItem.price) : "");
    setDraftQuantity(
      selectedItem?.quantity ? String(selectedItem.quantity) : "1",
    );
  }, [
    selectedItem?.id,
    selectedItem?.name,
    selectedItem?.price,
    selectedItem?.quantity,
  ]);

  function buildDraft(): ReceiptReviewDraft | null {
    if (!selectedItem) {
      return null;
    }

    const parsedPrice = Number.parseFloat(draftPrice.replace(",", "."));
    const parsedQuantity = Number.parseFloat(draftQuantity.replace(",", "."));

    return {
      storeName: draftStoreName.trim() || receipt.storeName,
      item: {
        id: selectedItem.id,
        name: draftName.trim() || selectedItem.name,
        price:
          Number.isFinite(parsedPrice) && parsedPrice > 0
            ? parsedPrice
            : selectedItem.price,
        quantity:
          Number.isFinite(parsedQuantity) && parsedQuantity > 0
            ? parsedQuantity
            : (selectedItem.quantity ?? 1),
      },
    };
  }

  function commitDraft() {
    const draft = buildDraft();

    if (draft) {
      onApplyDraft(draft);
    }

    return draft;
  }

  return (
    <FlowScreenLayout
      eyebrow={t("review.eyebrow", locale)}
      title={t("review.title", locale)}
      subtitle={t("review.body", locale)}
    >
      <RouteStepper
        currentIndex={2}
        labels={[
          t("route.home", locale),
          t("route.camera", locale),
          t("route.review", locale),
          t("route.match", locale),
          t("route.verdict", locale),
        ]}
      />

      <SectionCard title={t("review.selectionTitle", locale)}>
        <View style={styles.metadataStack}>
          <Text style={styles.selectionCopy}>
            {draftStoreName || receipt.storeName}
          </Text>
          <Text style={styles.metadataCopy}>
            {formatDateTime(receipt.purchasedAt, locale)}
          </Text>
          <View style={styles.pillRow}>
            <TonePill
              label={
                receipt.status === "needs_review"
                  ? t("review.statusNeedsReview", locale)
                  : t("review.statusReady", locale)
              }
              tone={receipt.status === "needs_review" ? "warning" : "success"}
            />
          </View>
        </View>
      </SectionCard>

      {hasItems ? (
        <>
          <View style={styles.cardStack}>
            {receipt.lineItems.map((item) => (
              <SelectableCard
                key={item.id}
                title={item.name}
                subtitle={`${item.quantity ?? 1}x · ${item.currency}`}
                detail={`${item.price.toFixed(2)} ${item.currency}`}
                selected={item.id === selectedItemId}
                onPress={() => {
                  commitDraft();
                  onSelectItem(item.id);
                }}
              />
            ))}
          </View>

          {selectedItem ? (
            <SectionCard title={t("review.editTitle", locale)}>
              <View style={styles.formStack}>
                <FieldLabel label={t("review.storeLabel", locale)} />
                <TextInput
                  onChangeText={setDraftStoreName}
                  style={styles.input}
                  testID="ocr-review-store-input"
                  value={draftStoreName}
                />

                <FieldLabel label={t("review.nameLabel", locale)} />
                <TextInput
                  onChangeText={setDraftName}
                  style={styles.input}
                  testID="ocr-review-name-input"
                  value={draftName}
                />

                <View style={styles.inlineRow}>
                  <View style={styles.inlineField}>
                    <FieldLabel label={t("review.priceLabel", locale)} />
                    <TextInput
                      keyboardType="decimal-pad"
                      onChangeText={setDraftPrice}
                      style={styles.input}
                      testID="ocr-review-price-input"
                      value={draftPrice}
                    />
                  </View>
                  <View style={styles.inlineField}>
                    <FieldLabel label={t("review.quantityLabel", locale)} />
                    <TextInput
                      keyboardType="decimal-pad"
                      onChangeText={setDraftQuantity}
                      style={styles.input}
                      testID="ocr-review-quantity-input"
                      value={draftQuantity}
                    />
                  </View>
                </View>

                <ActionButton
                  kind="secondary"
                  label={t("review.applyEdits", locale)}
                  onPress={() => {
                    commitDraft();
                  }}
                  testID="ocr-review-apply-button"
                />
              </View>
            </SectionCard>
          ) : null}

          {receipt.redactionsApplied.length > 0 ? (
            <SectionCard
              title={t("review.privacyTitle", locale)}
              description={t("review.privacyBody", locale)}
            >
              <View style={styles.pillRow}>
                {receipt.redactionsApplied
                  .filter((value) => value !== "demo_fallback")
                  .map((value) => (
                    <TonePill
                      key={value}
                      label={getRedactionLabel(value, locale)}
                      tone="info"
                    />
                  ))}
              </View>
              {receipt.ocrTextPreview ? (
                <Text style={styles.previewCopy}>{receipt.ocrTextPreview}</Text>
              ) : null}
            </SectionCard>
          ) : null}
        </>
      ) : (
        <SectionCard
          title={t("review.emptyTitle", locale)}
          description={t("review.emptyBody", locale)}
        />
      )}

      <View style={styles.actions}>
        <ActionButton
          label={t("common.back", locale)}
          kind="secondary"
          onPress={onBack}
        />
        {hasItems ? (
          <ActionButton
            label={t("review.primaryCta", locale)}
            onPress={() => {
              const draft = commitDraft();

              if (draft) {
                onContinue(draft);
              }
            }}
          />
        ) : null}
      </View>
    </FlowScreenLayout>
  );
}

function FieldLabel({ label }: { label: string }) {
  return <Text style={styles.fieldLabel}>{label}</Text>;
}

function getRedactionLabel(value: string, locale: Locale) {
  if (value === "phone") {
    return t("review.redactionPhone", locale);
  }

  if (value === "card_fragment") {
    return t("review.redactionCardFragment", locale);
  }

  if (value === "customer_id") {
    return t("review.redactionCustomerId", locale);
  }

  if (value === "email") {
    return t("review.redactionEmail", locale);
  }

  return value.replace(/_/g, " ").toUpperCase();
}

const styles = StyleSheet.create({
  metadataStack: {
    gap: spacing.xs,
  },
  selectionCopy: {
    fontFamily: typography.mono,
    color: colors.text,
    fontSize: 16,
    fontWeight: "bold",
  },
  metadataCopy: {
    fontFamily: typography.sans,
    color: colors.textMuted,
    fontSize: 14,
  },
  cardStack: {
    gap: spacing.md,
  },
  formStack: {
    gap: spacing.sm,
  },
  fieldLabel: {
    fontFamily: typography.mono,
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  input: {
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
  inlineRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  inlineField: {
    flex: 1,
    gap: spacing.sm,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  previewCopy: {
    marginTop: spacing.md,
    fontFamily: typography.mono,
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  actions: {
    gap: spacing.sm,
  },
});
