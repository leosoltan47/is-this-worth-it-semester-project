import { backendClient } from '../backend/client';
import type { BackendSource, ScanHistoryEntry } from '../backend/types';
import { listStoredHistoryEntries } from './historyStore';

export type AppBootstrapData = {
  trackedStores: number;
  activeAlerts: number;
  averageFreshnessMinutes: number;
  lastSyncMinutesAgo: number;
  verdictLatencyGoalSeconds: number;
  backendSource: BackendSource;
  backendBaseUrl: string | null;
  backendWarning: string | null;
  recentHistory: ScanHistoryEntry[];
};

export async function loadAppBootstrap(): Promise<AppBootstrapData> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  const recentHistory = await listStoredHistoryEntries();
  const activeAlerts = recentHistory.filter((entry) => entry.verdictLabel === 'ripoff').length;
  const backendSource: BackendSource = backendClient.config.hasLiveBackend ? 'live' : 'mock';

  return {
    trackedStores: 12,
    activeAlerts,
    averageFreshnessMinutes: 47,
    lastSyncMinutesAgo: 24,
    verdictLatencyGoalSeconds: 8,
    backendSource,
    backendBaseUrl: backendClient.config.baseUrl || null,
    backendWarning: null,
    recentHistory,
  };
}
