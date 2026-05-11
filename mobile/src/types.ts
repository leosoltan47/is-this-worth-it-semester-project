export type FlowScreen =
  | 'onboarding'
  | 'home'
  | 'camera'
  | 'ocrReview'
  | 'productMatch'
  | 'verdict'
  | 'chat'
  | 'history';

export type FlowMode = 'scan' | 'manual';

export type VerdictLabel = 'good' | 'average' | 'ripoff' | 'insufficient';

export const MatchStatusValues = ['matched', 'unmatched', 'pending'] as const;
export type MatchStatus = (typeof MatchStatusValues)[number];

export type ScannedItem = {
  id: string;
  storeId: string;
  matchStatus: MatchStatus;
  productId?: string;
  rawText: string;
  name: string;
  brand: string;
  price: number;
  currency: string;
  quantity?: number;
  verdictLabel?: VerdictLabel;
  createdAt: number;
};

export type OcrLineItem = {
  id: string;
  name: string;
  category: string;
  price: string;
  quantity: string;
  storeHint: string;
};

export type MatchCandidate = {
  id: string;
  title: string;
  subtitle: string;
  detailChips: string[];
  storeCount?: number;
};

export type VerdictBreakdown = {
  itemId: string;
  label: VerdictLabel;
  paid: string;
  average: string;
  best: string;
  note: string;
};

export type OfferRow = {
  store: string;
  price: string;
  capturedAt: string;
};

export type VerdictSummary = {
  id: string;
  store: string;
  scannedAt: string;
  total: string;
  totalDelta: string;
  label: VerdictLabel;
  confidence: string;
  headline: string;
  summary: string;
  cheapestStore: string;
  cheapestPrice: string;
  freshness: string;
  reasons: string[];
  breakdown: VerdictBreakdown[];
  recentOffers: OfferRow[];
};

export type HistoryEntry = {
  id: string;
  title: string;
  store: string;
  total: string;
  scannedAt: string;
  label: VerdictLabel;
  delta: string;
  itemCount: number;
};

export type ChatMessage = {
  id: string;
  role: 'assistant' | 'user';
  text: string;
};

export type FlowControllerState = {
  routeStack: FlowScreen[];
  onboardingCompleted: boolean;
  mode: FlowMode;
  selectedOcrItemId: string;
  selectedCandidateId: string;
  manualQuery: string;
  history: HistoryEntry[];
  chatMessages: ChatMessage[];
  currentHistoryEntryId: string | null;
};
