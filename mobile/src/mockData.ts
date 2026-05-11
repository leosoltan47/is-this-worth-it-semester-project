import {
  ChatMessage,
  HistoryEntry,
  MatchCandidate,
  OcrLineItem,
  VerdictSummary,
} from './types';

export const onboardingNotes = [
  {
    title: 'Scan the receipt',
    body: 'Capture a shop receipt or start from a typed product search when you only need one item checked.',
  },
  {
    title: 'Confirm the OCR',
    body: 'Review extracted line items before matching so backend OCR can stay conservative later.',
  },
  {
    title: 'Get a verdict',
    body: 'Compare against tracked North Cyprus offers, then ask the explanation chat where the numbers came from.',
  },
];

export const heroMetrics = [
  { label: 'Tracked stores', value: '15' },
  { label: 'Freshness window', value: '24h' },
  { label: 'Local history', value: 'Offline' },
];

export const initialOcrItems: OcrLineItem[] = [
  {
    id: 'cement',
    name: 'Cement 25kg',
    category: 'Building materials',
    price: '245',
    quantity: '1 bag',
    storeHint: 'Lemar Home',
  },
  {
    id: 'primer',
    name: 'Primer 5L',
    category: 'Paint prep',
    price: '189',
    quantity: '1 can',
    storeHint: 'Lemar Home',
  },
  {
    id: 'silicone',
    name: 'Silicone sealant',
    category: 'Finishing',
    price: '74',
    quantity: '2 tubes',
    storeHint: 'Lemar Home',
  },
];

export const matchCandidates: Record<string, MatchCandidate[]> = {
  cement: [
    {
      id: 'cement-1',
      title: 'CypMix Portland Cement 25kg',
      subtitle: 'Closest pack size match',
      detailChips: ['232 TRY median', '219 TRY best', '91% match'],
      storeCount: 8,
    },
    {
      id: 'cement-2',
      title: 'Kocbeton Cement 25kg',
      subtitle: 'Same type, weaker brand certainty',
      detailChips: ['239 TRY median', '225 TRY best', '76% match'],
      storeCount: 5,
    },
  ],
  primer: [
    {
      id: 'primer-1',
      title: 'Astar Acrylic Primer 5L',
      subtitle: 'Exact volume match',
      detailChips: ['171 TRY median', '164 TRY best', '88% match'],
      storeCount: 6,
    },
    {
      id: 'primer-2',
      title: 'Astar Deep Prime 4.5L',
      subtitle: 'Nearby size alternative',
      detailChips: ['163 TRY median', '158 TRY best', '63% match'],
      storeCount: 4,
    },
  ],
  silicone: [
    {
      id: 'silicone-1',
      title: 'BauFlex Neutral Silicone 280ml',
      subtitle: 'Matched by material and size',
      detailChips: ['36 TRY median', '31 TRY best', '93% match'],
      storeCount: 10,
    },
    {
      id: 'silicone-2',
      title: 'BauFlex White Silicone 300ml',
      subtitle: 'Color differs from receipt text',
      detailChips: ['39 TRY median', '34 TRY best', '68% match'],
      storeCount: 7,
    },
  ],
};

export const verdictSummary: VerdictSummary = {
  id: 'scan-lemar-home-0318',
  store: 'Lemar Home',
  scannedAt: '18 Mar 2026, 16:18',
  total: '508 TRY',
  totalDelta: '+6.4%',
  label: 'ripoff',
  confidence: '0.84',
  headline: 'This basket landed above the local median.',
  summary: 'Two items were priced near normal, but the primer and sealant pushed the whole receipt above the island median.',
  cheapestStore: 'Metin Trading',
  cheapestPrice: '468 TRY',
  freshness: 'Offer set refreshed 3h ago',
  reasons: [
    'Primer is 10.5% above the current median',
    'Sealant has strong source coverage across 10 stores',
    'Basket confidence stays high because all three lines resolved cleanly',
  ],
  breakdown: [
    {
      itemId: 'cement',
      label: 'average',
      paid: '245 TRY',
      average: '232 TRY',
      best: '219 TRY',
      note: 'Close enough to normal for heavy-material pricing.',
    },
    {
      itemId: 'primer',
      label: 'ripoff',
      paid: '189 TRY',
      average: '171 TRY',
      best: '164 TRY',
      note: 'Higher than median across six tracked stores.',
    },
    {
      itemId: 'silicone',
      label: 'ripoff',
      paid: '74 TRY',
      average: '72 TRY',
      best: '62 TRY',
      note: 'Receipt implies two tubes, so total slips above the best alternatives.',
    },
  ],
  recentOffers: [
    { store: 'Metin Trading', price: '468 TRY', capturedAt: 'Today, 13:02' },
    { store: 'Sah Build', price: '482 TRY', capturedAt: 'Today, 09:30' },
    { store: 'Ileli Market', price: '501 TRY', capturedAt: 'Yesterday, 17:44' },
  ],
};

export const historySeed: HistoryEntry[] = [
  {
    id: 'hist-1',
    title: 'Bathroom fix-up',
    store: 'Sah Build',
    total: '1,240 TRY',
    scannedAt: '16 Mar 2026',
    label: 'good',
    delta: '-4.8%',
    itemCount: 6,
  },
  {
    id: 'hist-2',
    title: 'Kitchen repaint',
    store: 'Ileli Market',
    total: '842 TRY',
    scannedAt: '11 Mar 2026',
    label: 'average',
    delta: '+1.1%',
    itemCount: 4,
  },
  {
    id: 'hist-3',
    title: 'Garden cleanup',
    store: 'Lemar',
    total: '379 TRY',
    scannedAt: '07 Mar 2026',
    label: 'insufficient',
    delta: 'Need more offers',
    itemCount: 3,
  },
];

export const starterChat: ChatMessage[] = [
  {
    id: 'chat-1',
    role: 'assistant',
    text: 'Ask about the verdict and I will stay grounded in tracked store offers only.',
  },
  {
    id: 'chat-2',
    role: 'assistant',
    text: 'For this scan, Metin Trading was the cheapest recent basket at 468 TRY and Sah Build followed at 482 TRY.',
  },
];

export const promptSuggestions = [
  'Why is the primer marked expensive?',
  'Which store looks cheapest today?',
  'How confident is this verdict?',
];

export function buildManualCandidates(query: string): MatchCandidate[] {
  const trimmed = query.trim();
  const title = trimmed.length > 0 ? trimmed : 'Paint roller';

  return [
    {
      id: 'manual-1',
      title: `${title} premium match`,
      subtitle: 'Closest normalized product key',
      detailChips: ['128 TRY median', '119 TRY best', '82% match'],
      storeCount: 7,
    },
    {
      id: 'manual-2',
      title: `${title} value line`,
      subtitle: 'Lower-cost alternative family',
      detailChips: ['111 TRY median', '102 TRY best', '67% match'],
      storeCount: 5,
    },
  ];
}
