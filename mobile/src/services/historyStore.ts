import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ScanHistoryEntry } from "../backend/types";

const HISTORY_STORAGE_KEY = "scan-history:v1";
const HISTORY_LIMIT = 50;

function mergeHistoryEntries(
  ...groups: ScanHistoryEntry[][]
): ScanHistoryEntry[] {
  const merged = new Map<string, ScanHistoryEntry>();

  for (const group of groups) {
    for (const entry of group) {
      merged.set(entry.verdictId || entry.id, entry);
    }
  }

  return [...merged.values()]
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, HISTORY_LIMIT);
}

export async function listStoredHistoryEntries(): Promise<ScanHistoryEntry[]> {
  const rawValue = await AsyncStorage.getItem(HISTORY_STORAGE_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsedValue = JSON.parse(rawValue) as ScanHistoryEntry[];

    if (!Array.isArray(parsedValue)) {
      return [];
    }

    return mergeHistoryEntries(parsedValue);
  } catch {
    return [];
  }
}

export async function saveStoredHistoryEntry(
  entry: ScanHistoryEntry,
): Promise<ScanHistoryEntry[]> {
  const currentEntries = await listStoredHistoryEntries();
  const nextEntries = mergeHistoryEntries(currentEntries, [entry]);

  await AsyncStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(nextEntries));

  return nextEntries;
}
