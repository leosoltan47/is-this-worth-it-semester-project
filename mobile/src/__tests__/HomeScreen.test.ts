import { getDeltaLabel, getSavedAmountTRY } from '../screens/HomeScreen';
import type { ScanHistoryEntry } from '../backend/types';

describe('getSavedAmountTRY', () => {
  it('derives savings from a delta percent that is relative to the market median', () => {
    const history: ScanHistoryEntry[] = [
      {
        id: 'history-1',
        deviceId: 'demo-device-ncy',
        productId: 'prod-1',
        verdictId: 'verdict-1',
        productName: 'Primer 5L',
        storeName: 'Lemar Home',
        totalTRY: 150,
        totalUSD: 4.1,
        verdictLabel: 'good',
        priceDeltaPct: -0.25,
        createdAt: Date.parse('2026-03-18T16:18:00.000Z'),
      },
    ];

    expect(getSavedAmountTRY(history)).toBeCloseTo(50, 5);
  });

  it('ignores non-good and invalid entries', () => {
    const history: ScanHistoryEntry[] = [
      {
        id: 'history-1',
        deviceId: 'demo-device-ncy',
        productId: 'prod-1',
        verdictId: 'verdict-1',
        productName: 'Primer 5L',
        storeName: 'Lemar Home',
        totalTRY: 150,
        totalUSD: 4.1,
        verdictLabel: 'average',
        priceDeltaPct: -0.25,
        createdAt: Date.parse('2026-03-18T16:18:00.000Z'),
      },
      {
        id: 'history-2',
        deviceId: 'demo-device-ncy',
        productId: 'prod-2',
        verdictId: 'verdict-2',
        productName: 'Tile Glue',
        storeName: 'Sah Yapi Market',
        totalTRY: 100,
        totalUSD: 2.7,
        verdictLabel: 'good',
        priceDeltaPct: -1,
        createdAt: Date.parse('2026-03-18T16:18:00.000Z'),
      },
    ];

    expect(getSavedAmountTRY(history)).toBe(0);
  });

  it('formats badge percentages without duplicating the direction sign', () => {
    const goodEntry: ScanHistoryEntry = {
      id: 'history-1',
      deviceId: 'demo-device-ncy',
      productId: 'prod-1',
      verdictId: 'verdict-1',
      productName: 'Primer 5L',
      storeName: 'Lemar Home',
      totalTRY: 150,
      totalUSD: 4.1,
      verdictLabel: 'good',
      priceDeltaPct: -0.25,
      createdAt: Date.parse('2026-03-18T16:18:00.000Z'),
    };

    const ripoffEntry: ScanHistoryEntry = {
      ...goodEntry,
      id: 'history-2',
      verdictId: 'verdict-2',
      verdictLabel: 'ripoff',
      priceDeltaPct: 0.19,
    };

    expect(getDeltaLabel(goodEntry, 'en')).toBe('25%');
    expect(getDeltaLabel(ripoffEntry, 'en')).toBe('19%');
  });

  it('uses the neutral status label when the saved price exactly matches the market', () => {
    const averageEntry: ScanHistoryEntry = {
      id: 'history-3',
      deviceId: 'demo-device-ncy',
      productId: 'prod-3',
      verdictId: 'verdict-3',
      productName: 'Tile Glue',
      storeName: 'Sah Yapi Market',
      totalTRY: 100,
      totalUSD: 2.7,
      verdictLabel: 'average',
      priceDeltaPct: 0,
      createdAt: Date.parse('2026-03-18T16:18:00.000Z'),
    };

    expect(getDeltaLabel(averageEntry, 'en')).toBe('Average');
  });
});
