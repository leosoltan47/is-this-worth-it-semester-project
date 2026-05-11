import { useEffect, useRef, useState } from "react";

import { AsyncStateScreen } from "./components/AsyncStateScreen";
import { backendClient } from "./backend/client";
import {
  toHistoryEntry,
  toMatchCandidate,
  toOcrLineItem,
  toVerdictSummary,
} from "./backend/viewModels";
import type {
  ExplanationResponse,
  Offer,
  PriceVerdict,
  ProductCandidate,
  ReceiptExtractionResult,
  ScanHistoryEntry,
} from "./backend/types";
import type { ChatMessage, MatchCandidate } from "./types";
import { useAppBootstrap } from "./hooks/useAppBootstrap";
import { defaultLocale, t, type Locale } from "./i18n";
import { trackTelemetry, useScreenTelemetry } from "./lib/telemetry";
import { loadAppBootstrap, type AppBootstrapData } from "./services/bootstrap";
import {
  listStoredHistoryEntries,
  saveStoredHistoryEntry,
} from "./services/historyStore";
import {
  captureReceiptImage,
  pickReceiptImage,
  uploadAndProcessReceipt,
  type ReceiptAsset,
} from "./services/receiptUpload";
import { CameraScreen } from "./screens/CameraScreen";
import { ExplanationChatScreen } from "./screens/ExplanationChatScreen";
import { HistoryScreen } from "./screens/HistoryScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { OcrReviewScreen } from "./screens/OcrReviewScreen";
import { ProcessingScreen } from "./screens/ProcessingScreen";
import { ProductMatchScreen } from "./screens/ProductMatchScreen";
import { VerdictScreen } from "./screens/VerdictScreen";
import { formatMoney } from "./utils/format";

type AppFlowProps = {
  bootstrapLoader?: () => Promise<AppBootstrapData>;
  locale?: Locale;
};

type Route =
  | "onboarding"
  | "home"
  | "camera"
  | "ocrReview"
  | "productMatch"
  | "verdict"
  | "chat"
  | "history";

type FlowMode = "scan" | "manual";
type HistoryEntrySource = "home" | "history" | null;
type ReceiptReviewDraft = {
  storeName: string;
  item: {
    id: string;
    name: string;
    price: number;
    quantity?: number;
  };
};

function createInitialChatMessages(
  explanation: ExplanationResponse | null,
): ChatMessage[] {
  if (!explanation) {
    return [];
  }

  return [
    {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      text: explanation.answer,
    },
  ];
}

function mergeHistoryRecords(
  ...groups: ScanHistoryEntry[][]
): ScanHistoryEntry[] {
  const merged = new Map<string, ScanHistoryEntry>();

  for (const group of groups) {
    for (const entry of group) {
      merged.set(entry.verdictId || entry.id, entry);
    }
  }

  return [...merged.values()].sort(
    (left, right) => right.createdAt - left.createdAt,
  );
}

export function AppFlow({
  bootstrapLoader = loadAppBootstrap,
  locale = defaultLocale,
}: AppFlowProps) {
  const [currentLocale, setCurrentLocale] = useState<Locale>(locale);
  const [route, setRoute] = useState<Route>("onboarding");
  const [mode, setMode] = useState<FlowMode>("scan");
  const [manualSearchQuery, setManualSearchQuery] = useState("");
  const [selectedOcrItemId, setSelectedOcrItemId] = useState("");
  const [selectedCandidateId, setSelectedCandidateId] = useState("");
  const [historyRecords, setHistoryRecords] = useState<ScanHistoryEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState("");
  const [currentHistoryEntryId, setCurrentHistoryEntryId] = useState<
    string | null
  >(null);
  const [currentHistoryEntrySource, setCurrentHistoryEntrySource] =
    useState<HistoryEntrySource>(null);
  const [receiptExtraction, setReceiptExtraction] =
    useState<ReceiptExtractionResult | null>(null);
  const [candidateResults, setCandidateResults] = useState<ProductCandidate[]>(
    [],
  );
  const [currentVerdict, setCurrentVerdict] = useState<PriceVerdict | null>(
    null,
  );
  const [currentOffers, setCurrentOffers] = useState<Offer[]>([]);
  const [isProcessingFlow, setIsProcessingFlow] = useState(false);
  const [isSendingChatMessage, setIsSendingChatMessage] = useState(false);
  const [hasManualSearchResults, setHasManualSearchResults] = useState(false);
  const [flowErrorMessage, setFlowErrorMessage] = useState<string | null>(null);
  const isSendingChatMessageRef = useRef(false);
  const chatSessionIdRef = useRef(0);

  useEffect(() => {
    setCurrentLocale(locale);
  }, [locale]);

  useScreenTelemetry(route, { locale: currentLocale });

  const { state, retry } = useAppBootstrap(bootstrapLoader);

  function resolveFlowErrorMessage(error: unknown): string {
    if (error instanceof Error && error.message) {
      return error.message;
    }

    return t("flowError.detailDefault", currentLocale);
  }

  async function runFlowOperation(operation: () => Promise<void>) {
    setIsProcessingFlow(true);
    setFlowErrorMessage(null);

    try {
      await operation();
    } catch (error) {
      setFlowErrorMessage(resolveFlowErrorMessage(error));
    } finally {
      setIsProcessingFlow(false);
    }
  }

  function resetChatConversation() {
    chatSessionIdRef.current += 1;
    isSendingChatMessageRef.current = false;
    setChatMessages([]);
    setChatDraft("");
    setIsSendingChatMessage(false);
  }

  function openScanFlow() {
    setMode("scan");
    setCurrentHistoryEntrySource(null);
    setCurrentHistoryEntryId(null);
    resetChatConversation();
    setRoute("camera");
  }

  function applyReceiptReviewDraft(
    currentReceipt: ReceiptExtractionResult | null,
    draft: ReceiptReviewDraft,
  ) {
    if (!currentReceipt) {
      return null;
    }

    return {
      ...currentReceipt,
      storeName: draft.storeName,
      lineItems: currentReceipt.lineItems.map((item) =>
        item.id === draft.item.id
          ? {
              ...item,
              name: draft.item.name,
              price: draft.item.price,
              quantity: draft.item.quantity,
            }
          : item,
      ),
    } satisfies ReceiptExtractionResult;
  }

  async function captureAndProcess(asset: ReceiptAsset) {
    await runFlowOperation(async () => {
      const receiptResult = await uploadAndProcessReceipt({
        asset,
        locale: currentLocale,
      });
      const firstItem = receiptResult.lineItems[0];

      setReceiptExtraction(receiptResult);
      setSelectedOcrItemId(firstItem?.id ?? "");
      setSelectedCandidateId("");
      setCandidateResults([]);
      setRoute("ocrReview");
    });
  }

  async function startReceiptCapture(source: "camera" | "library") {
    try {
      const asset =
        source === "camera"
          ? await captureReceiptImage()
          : await pickReceiptImage();

      if (!asset) {
        return;
      }

      await captureAndProcess(asset);
    } catch (error) {
      setFlowErrorMessage(resolveFlowErrorMessage(error));
    }
  }

  async function openManualSearch() {
    setMode("manual");
    setCurrentHistoryEntrySource(null);
    setCurrentHistoryEntryId(null);
    setManualSearchQuery("");
    setReceiptExtraction(null);
    setCandidateResults([]);
    setSelectedCandidateId("");
    setHasManualSearchResults(false);
    resetChatConversation();
    setRoute("productMatch");
  }

  async function runManualSearch() {
    const trimmedQuery = manualSearchQuery.trim();

    if (!trimmedQuery) {
      setCandidateResults([]);
      setSelectedCandidateId("");
      setHasManualSearchResults(false);
      return;
    }

    setCandidateResults([]);
    setSelectedCandidateId("");

    await runFlowOperation(async () => {
      const searchResult = await backendClient.searchProducts({
        text: trimmedQuery,
        language: currentLocale,
        category: "construction",
      });

      setCandidateResults(searchResult.data);
      setSelectedCandidateId(searchResult.data[0]?.id ?? "");
      setHasManualSearchResults(true);
    });
  }

  function updateReceiptReviewDraft(draft: ReceiptReviewDraft) {
    setReceiptExtraction((current) => applyReceiptReviewDraft(current, draft));
  }

  async function continueFromReceiptReview(draft: ReceiptReviewDraft) {
    const nextReceiptExtraction = applyReceiptReviewDraft(
      receiptExtraction,
      draft,
    );
    const selectedReceiptLine =
      nextReceiptExtraction?.lineItems.find(
        (item) => item.id === selectedOcrItemId,
      ) ?? nextReceiptExtraction?.lineItems[0];

    if (!selectedReceiptLine) {
      return;
    }

    await runFlowOperation(async () => {
      if (nextReceiptExtraction) {
        setReceiptExtraction(nextReceiptExtraction);

        await backendClient.confirmReceiptReview({
          fileId: nextReceiptExtraction.fileId,
          storeName: nextReceiptExtraction.storeName,
          lineItems: nextReceiptExtraction.lineItems,
        });
      }

      const searchResult = await backendClient.searchProducts({
        text: selectedReceiptLine.name,
        language: currentLocale,
        category: "construction",
      });

      setCandidateResults(searchResult.data);
      setSelectedCandidateId(searchResult.data[0]?.id ?? "");
      setHasManualSearchResults(false);
      setRoute("productMatch");
    });
  }

  async function continueToVerdict() {
    if (!selectedCandidateId) {
      return;
    }

    const selectedReceiptItem =
      receiptExtraction?.lineItems.find(
        (item) => item.id === selectedOcrItemId,
      ) ??
      receiptExtraction?.lineItems[0] ??
      null;
    const selectedCandidate =
      candidateResults.find(
        (candidate) => candidate.id === selectedCandidateId,
      ) ?? null;

    await runFlowOperation(async () => {
      const verdictResult = await backendClient.evaluatePrice({
        productId: selectedCandidateId,
        userCurrency: "TRY",
        userPrice: mode === "scan" ? selectedReceiptItem?.price : undefined,
        matchConfidence: selectedCandidate?.confidence,
      });
      const offersResult = await backendClient.getCheapestOffers({
        productId: selectedCandidateId,
        region: "NCY",
      });

      setCurrentVerdict(verdictResult.data);
      setCurrentOffers(offersResult.data);
      setCurrentHistoryEntryId(null);
      setCurrentHistoryEntrySource(null);
      resetChatConversation();
      setRoute("verdict");
    });
  }

  async function openHistory() {
    await runFlowOperation(async () => {
      const historyEntries = await listStoredHistoryEntries();
      setHistoryRecords((current) =>
        mergeHistoryRecords(historyEntries, current),
      );
      setRoute("history");
    });
  }

  async function openHistoryEntry(
    entryId: string,
    source: Exclude<HistoryEntrySource, null>,
  ) {
    const bootstrapHistoryRecords =
      state.status === "success" ? state.data.recentHistory : [];
    const selectedHistoryRecord =
      historyRecords.find((entry) => entry.id === entryId) ??
      bootstrapHistoryRecords.find((entry) => entry.id === entryId);

    if (!selectedHistoryRecord) {
      return;
    }

    setMode("manual");
    setCurrentHistoryEntryId(entryId);
    setCurrentHistoryEntrySource(source);
    resetChatConversation();

    await runFlowOperation(async () => {
      const verdictResult = await backendClient.evaluatePrice({
        productId: selectedHistoryRecord.productId,
        userCurrency: "TRY",
        userPrice: selectedHistoryRecord.totalTRY,
      });
      const offersResult = await backendClient.getCheapestOffers({
        productId: selectedHistoryRecord.productId,
        region: "NCY",
      });

      setCurrentVerdict(verdictResult.data);
      setCurrentOffers(offersResult.data);
      setRoute("verdict");
    });
  }

  async function openExplanationChat() {
    if (!currentVerdict) {
      return;
    }

    if (chatMessages.length > 0) {
      setRoute("chat");
      return;
    }

    await runFlowOperation(async () => {
      const activeSessionId = chatSessionIdRef.current;
      try {
        const explanationResult = await backendClient.explainVerdict({
          verdictId: currentVerdict.id,
          language: currentLocale,
        });

        if (chatSessionIdRef.current !== activeSessionId) {
          return;
        }

        setChatMessages(createInitialChatMessages(explanationResult.data));
        setRoute("chat");
      } catch (error) {
        if (chatSessionIdRef.current === activeSessionId) {
          throw error;
        }
      }
    });
  }

  async function sendChatMessage(message: string) {
    const trimmed = message.trim();

    if (!trimmed || !currentVerdict || isSendingChatMessageRef.current) {
      return;
    }

    const activeSessionId = chatSessionIdRef.current;
    const verdictId = currentVerdict.id;

    isSendingChatMessageRef.current = true;
    setChatMessages((current) => [
      ...current,
      { id: `user-${Date.now()}`, role: "user", text: trimmed },
    ]);
    setChatDraft("");
    setIsSendingChatMessage(true);

    try {
      const explanationResult = await backendClient.explainVerdict({
        verdictId,
        question: trimmed,
        language: currentLocale,
      });

      if (chatSessionIdRef.current !== activeSessionId) {
        return;
      }

      setChatMessages((current) => [
        ...current,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          text: explanationResult.data.answer,
        },
      ]);
    } catch (error) {
      if (chatSessionIdRef.current === activeSessionId) {
        setFlowErrorMessage(resolveFlowErrorMessage(error));
      }
    } finally {
      if (chatSessionIdRef.current === activeSessionId) {
        isSendingChatMessageRef.current = false;
        setIsSendingChatMessage(false);
      }
    }
  }

  function closeFlowError() {
    setFlowErrorMessage(null);
  }

  function closeVerdict() {
    if (currentHistoryEntrySource === "history") {
      setRoute("history");
      return;
    }

    if (currentHistoryEntrySource === "home") {
      setCurrentHistoryEntryId(null);
      setCurrentHistoryEntrySource(null);
      setRoute("home");
      return;
    }

    setRoute("productMatch");
  }

  async function handleSaveVerdict() {
    if (!currentVerdict || currentVerdictSaved) {
      return;
    }

    const nextRawEntry: ScanHistoryEntry = {
      id: currentVerdict.id,
      deviceId: "demo-device-ncy",
      productId: currentVerdict.productId,
      verdictId: currentVerdict.id,
      productName: currentVerdict.productName,
      storeName:
        currentOffers[0]?.storeName ??
        (mode === "manual"
          ? t("verdict.manualSourceLabel", currentLocale)
          : t("verdict.noTrackedOffer", currentLocale)),
      totalTRY: currentVerdict.userPriceTRY,
      totalUSD: currentVerdict.userPriceUSD,
      verdictLabel: currentVerdict.verdictLabel,
      priceDeltaPct: currentVerdict.deltaPct,
      createdAt: Date.now(),
    };

    try {
      const savedEntries = await saveStoredHistoryEntry(nextRawEntry);
      setHistoryRecords(savedEntries);
    } catch (error) {
      setFlowErrorMessage(resolveFlowErrorMessage(error));
    }
  }

  if (state.status === "loading") {
    return <AsyncStateScreen locale={currentLocale} mode="loading" />;
  }

  if (state.status === "error") {
    return (
      <AsyncStateScreen
        locale={currentLocale}
        mode="error"
        message={state.error}
        onRetry={retry}
      />
    );
  }

  if (flowErrorMessage) {
    return (
      <AsyncStateScreen
        locale={currentLocale}
        mode="error"
        title={t("flowError.title", currentLocale)}
        body={t("flowError.body", currentLocale)}
        message={flowErrorMessage}
        actionLabel={t("common.dismiss", currentLocale)}
        onRetry={closeFlowError}
      />
    );
  }

  if (isProcessingFlow) {
    return <ProcessingScreen locale={currentLocale} />;
  }

  const receiptItems = receiptExtraction
    ? receiptExtraction.lineItems.map((item) =>
        toOcrLineItem(item, receiptExtraction.storeName, currentLocale),
      )
    : [];
  const selectedItem = receiptItems.find(
    (item) => item.id === selectedOcrItemId,
  ) ??
    receiptItems[0] ?? {
      id: currentVerdict?.productId ?? "manual-selection",
      name: currentVerdict?.productName ?? manualSearchQuery,
      category: t("home.secondaryCta", currentLocale),
      price: currentVerdict
        ? formatMoney(currentVerdict.userPriceTRY, "TRY", currentLocale)
        : "",
      quantity: "1x",
      storeHint:
        mode === "manual"
          ? t("verdict.manualSourceLabel", currentLocale)
          : (currentOffers[0]?.storeName ??
            t("verdict.noTrackedOffer", currentLocale)),
    };
  const activeCandidates: MatchCandidate[] = candidateResults.map((candidate) =>
    toMatchCandidate(candidate, currentLocale),
  );
  const bootstrapHistoryRecords =
    state.status === "success" ? state.data.recentHistory : [];
  const activeHistoryRecords = mergeHistoryRecords(
    bootstrapHistoryRecords,
    historyRecords,
  );
  const homeMarketSnapshot = {
    ...state.data,
    recentHistory: activeHistoryRecords,
  };
  const historyEntries = activeHistoryRecords.map((entry) =>
    toHistoryEntry(entry, currentLocale),
  );
  const activeHistoryEntry =
    historyEntries.find((entry) => entry.id === currentHistoryEntryId) ?? null;
  const currentVerdictSaved = currentVerdict
    ? currentHistoryEntryId !== null ||
      activeHistoryRecords.some(
        (entry) => entry.verdictId === currentVerdict.id,
      )
    : false;
  const verdictSummary = currentVerdict
    ? toVerdictSummary(currentVerdict, currentOffers, currentLocale)
    : null;

  switch (route) {
    case "onboarding":
      return (
        <OnboardingScreen
          locale={currentLocale}
          snapshot={state.data}
          localHistoryCount={activeHistoryRecords.length}
          onContinue={() => {
            trackTelemetry("onboarding_completed", {});
            setRoute("home");
          }}
        />
      );
    case "home":
      return (
        <HomeScreen
          locale={currentLocale}
          marketSnapshot={homeMarketSnapshot}
          onHistoryPress={() => {
            trackTelemetry("open_history_pressed", { surface: "home" });
            void openHistory();
          }}
          onScanPress={() => {
            trackTelemetry("scan_receipt_pressed", { surface: "home" });
            openScanFlow();
          }}
          onSearchPress={() => {
            trackTelemetry("search_manually_pressed", { surface: "home" });
            void openManualSearch();
          }}
          onOpenRecentScan={(entryId) => {
            trackTelemetry("open_recent_scan_pressed", {
              surface: "home",
              entryId,
            });
            void openHistoryEntry(entryId, "home");
          }}
        />
      );
    case "camera":
      return (
        <CameraScreen
          locale={currentLocale}
          onCancel={() => setRoute("home")}
          onPickFromLibrary={() => {
            trackTelemetry("upload_receipt_pressed", { surface: "camera" });
            void startReceiptCapture("library");
          }}
          onCapture={() => {
            trackTelemetry("capture_pressed", { surface: "camera" });
            void startReceiptCapture("camera");
          }}
        />
      );
    case "ocrReview":
      if (!receiptExtraction) {
        return <ProcessingScreen locale={currentLocale} />;
      }

      return (
        <OcrReviewScreen
          locale={currentLocale}
          receipt={receiptExtraction}
          selectedItemId={selectedOcrItemId}
          onBack={() => setRoute("home")}
          onApplyDraft={updateReceiptReviewDraft}
          onContinue={(draft) => {
            void continueFromReceiptReview(draft);
          }}
          onSelectItem={setSelectedOcrItemId}
        />
      );
    case "productMatch":
      return (
        <ProductMatchScreen
          locale={currentLocale}
          mode={mode}
          modeLabel={
            mode === "manual"
              ? manualSearchQuery.trim() ||
                t("home.secondaryCta", currentLocale)
              : (selectedItem?.name ??
                t("review.selectionTitle", currentLocale))
          }
          manualQuery={manualSearchQuery}
          hasManualSearchResults={hasManualSearchResults}
          selectedCandidateId={selectedCandidateId}
          candidates={activeCandidates}
          onBack={() => setRoute(mode === "manual" ? "home" : "ocrReview")}
          onManualQueryChange={(value) => {
            setManualSearchQuery(value);
            setHasManualSearchResults(false);
            setSelectedCandidateId("");
            setCandidateResults([]);
          }}
          onManualSearch={() => {
            void runManualSearch();
          }}
          onContinue={() => {
            void continueToVerdict();
          }}
          onSelectCandidate={setSelectedCandidateId}
        />
      );
    case "verdict":
      if (!selectedItem || !verdictSummary) {
        return <ProcessingScreen locale={currentLocale} />;
      }

      return (
        <VerdictScreen
          locale={currentLocale}
          selectedItem={selectedItem}
          verdictSummary={verdictSummary}
          activeHistoryEntry={activeHistoryEntry}
          currentVerdictSaved={currentVerdictSaved}
          onBack={closeVerdict}
          onOpenChat={() => {
            void openExplanationChat();
          }}
          onOpenHistory={() => {
            void openHistory();
          }}
          onSave={() => {
            void handleSaveVerdict();
          }}
        />
      );
    case "chat":
      return (
        <ExplanationChatScreen
          locale={currentLocale}
          draft={chatDraft}
          isSending={isSendingChatMessage}
          messages={chatMessages}
          onBack={() => setRoute("verdict")}
          onChangeDraft={setChatDraft}
          onSend={(message) => {
            void sendChatMessage(message);
          }}
        />
      );
    case "history":
      return (
        <HistoryScreen
          locale={currentLocale}
          entries={historyEntries}
          onBack={() => setRoute("home")}
          onOpenEntry={(entryId) => {
            void openHistoryEntry(entryId, "history");
          }}
          onStartScan={() => {
            void openScanFlow();
          }}
        />
      );
    default:
      return null;
  }
}
