export type JourneyTone = 'good' | 'average' | 'ripoff' | 'insufficient';

export type OnboardingStep = {
  id: string;
  title: string;
  detail: string;
};

export type HistoryPreview = {
  id: string;
  title: string;
  store: string;
  scannedAt: string;
  total: string;
  delta: string;
  tone: 'good' | 'bad' | 'neutral';
  verdict: JourneyTone;
  monogram: string;
  itemCount: number;
};

export type OcrDraftItem = {
  id: string;
  name: string;
  category: string;
  quantity: string;
  price: string;
};

export type MatchCandidate = {
  id: string;
  title: string;
  detail: string;
  medianPrice: string;
  bestPrice: string;
  confidence: string;
  storeCount: number;
};

export type MatchGroup = {
  id: string;
  label: string;
  category: string;
  receiptPrice: string;
  monogram: string;
  candidates: MatchCandidate[];
};

export type VerdictLine = {
  id: string;
  label: string;
  paid: string;
  median: string;
  best: string;
  tone: JourneyTone;
  detail: string;
};

export type VerdictSummary = {
  headline: string;
  detail: string;
  tone: JourneyTone;
  totalPaid: string;
  medianDelta: string;
  confidence: string;
  cheapestStore: string;
  cheapestPrice: string;
  freshness: string;
  reasons: string[];
  lines: VerdictLine[];
};

export type ChatMessage = {
  id: string;
  role: 'assistant' | 'user';
  text: string;
};

export const onboardingSteps: OnboardingStep[] = [
  {
    id: 'capture',
    title: 'Capture or search',
    detail: 'Start from a receipt photo or a typed product when you only need one item checked.',
  },
  {
    id: 'review',
    title: 'Confirm the OCR',
    detail: 'Review extracted lines before product matching so the UI stays explicit and fixable.',
  },
  {
    id: 'explain',
    title: 'Get the why',
    detail: 'Open the explanation chat after verdict generation to inspect price reasons and store comparisons.',
  },
];

export const historySeed: HistoryPreview[] = [
  {
    id: 'bathroom-fix',
    title: 'Bathroom fix-up',
    store: 'Sah Build',
    scannedAt: '16 Mar 2026',
    total: '1,240 TRY',
    delta: '-4.8%',
    tone: 'good',
    verdict: 'good',
    monogram: 'SB',
    itemCount: 6,
  },
  {
    id: 'kitchen-repaint',
    title: 'Kitchen repaint',
    store: 'Ileli Market',
    scannedAt: '11 Mar 2026',
    total: '842 TRY',
    delta: '+1.1%',
    tone: 'neutral',
    verdict: 'average',
    monogram: 'IM',
    itemCount: 4,
  },
  {
    id: 'garden-cleanup',
    title: 'Garden cleanup',
    store: 'Lemar',
    scannedAt: '07 Mar 2026',
    total: '379 TRY',
    delta: 'Need more offers',
    tone: 'neutral',
    verdict: 'insufficient',
    monogram: 'LE',
    itemCount: 3,
  },
];

export const receiptDraftSeed: OcrDraftItem[] = [
  { id: 'cement', name: 'Cement 25kg', category: 'Building materials', quantity: '1 bag', price: '245' },
  { id: 'primer', name: 'Primer 5L', category: 'Paint prep', quantity: '1 can', price: '189' },
  { id: 'silicone', name: 'Silicone sealant', category: 'Finishing', quantity: '2 tubes', price: '74' },
];

export const matchGroups: MatchGroup[] = [
  {
    id: 'cement',
    label: 'Cement 25kg',
    category: 'Building materials',
    receiptPrice: '245 TRY',
    monogram: 'CM',
    candidates: [
      { id: 'cement-1', title: 'CypMix Portland Cement 25kg', detail: 'Closest pack size and material match', medianPrice: '232 TRY', bestPrice: '219 TRY', confidence: '0.91', storeCount: 8 },
      { id: 'cement-2', title: 'Kocbeton Cement 25kg', detail: 'Same category with weaker brand confidence', medianPrice: '239 TRY', bestPrice: '225 TRY', confidence: '0.76', storeCount: 5 },
    ],
  },
  {
    id: 'primer',
    label: 'Primer 5L',
    category: 'Paint prep',
    receiptPrice: '189 TRY',
    monogram: 'PR',
    candidates: [
      { id: 'primer-1', title: 'Astar Acrylic Primer 5L', detail: 'Exact volume match across six stores', medianPrice: '171 TRY', bestPrice: '164 TRY', confidence: '0.88', storeCount: 6 },
      { id: 'primer-2', title: 'Astar Deep Prime 4.5L', detail: 'Nearby size alternative with lower certainty', medianPrice: '163 TRY', bestPrice: '158 TRY', confidence: '0.63', storeCount: 4 },
    ],
  },
  {
    id: 'silicone',
    label: 'Silicone sealant',
    category: 'Finishing',
    receiptPrice: '74 TRY',
    monogram: 'SI',
    candidates: [
      { id: 'silicone-1', title: 'BauFlex Neutral Silicone 280ml', detail: 'Best material and size alignment', medianPrice: '72 TRY', bestPrice: '62 TRY', confidence: '0.93', storeCount: 10 },
      { id: 'silicone-2', title: 'BauFlex White Silicone 300ml', detail: 'Color differs from receipt wording', medianPrice: '78 TRY', bestPrice: '66 TRY', confidence: '0.68', storeCount: 7 },
    ],
  },
];

export const manualSearchCandidates: MatchCandidate[] = [
  { id: 'manual-1', title: 'Paint roller premium line', detail: 'Closest normalized match for typed search', medianPrice: '128 TRY', bestPrice: '119 TRY', confidence: '0.82', storeCount: 7 },
  { id: 'manual-2', title: 'Paint roller value line', detail: 'Lower-cost alternative family', medianPrice: '111 TRY', bestPrice: '102 TRY', confidence: '0.67', storeCount: 5 },
];

export const verdictSummary: VerdictSummary = {
  headline: 'This basket landed above the local median.',
  detail: 'The primer and sealant pushed the receipt above normal, even though the cement was still close to the island midpoint.',
  tone: 'ripoff',
  totalPaid: '508 TRY',
  medianDelta: '+6.4%',
  confidence: '0.84',
  cheapestStore: 'Metin Trading',
  cheapestPrice: '468 TRY',
  freshness: 'Offer set refreshed 3h ago',
  reasons: [
    'Primer is 10.5% above the tracked median.',
    'Sealant pricing is grounded by 10 active store offers.',
    'All three receipt lines resolved to strong product candidates.',
  ],
  lines: [
    { id: 'cement', label: 'Cement 25kg', paid: '245 TRY', median: '232 TRY', best: '219 TRY', tone: 'average', detail: 'Close enough to normal for heavy-material pricing.' },
    { id: 'primer', label: 'Primer 5L', paid: '189 TRY', median: '171 TRY', best: '164 TRY', tone: 'ripoff', detail: 'High relative to six tracked stores.' },
    { id: 'silicone', label: 'Silicone sealant', paid: '74 TRY', median: '72 TRY', best: '62 TRY', tone: 'ripoff', detail: 'Receipt quantity pushes the total above the best offers.' },
  ],
};

export const chatSeed: ChatMessage[] = [
  { id: 'chat-1', role: 'assistant', text: 'Ask about the verdict and I will stay grounded in tracked offers only.' },
  { id: 'chat-2', role: 'assistant', text: 'For this scan, Metin Trading is the cheapest recent basket at 468 TRY.' },
];

export const chatPrompts = [
  'Why is the primer marked expensive?',
  'Which store looks cheapest today?',
  'How confident is this verdict?',
];

export const currentReceiptHistoryEntry: HistoryPreview = {
  id: 'lemar-home-materials',
  title: 'Lemar Home materials run',
  store: 'Lemar Home',
  scannedAt: 'Today',
  total: '508 TRY',
  delta: '+6.4%',
  tone: 'bad',
  verdict: 'ripoff',
  monogram: 'LH',
  itemCount: 3,
};
