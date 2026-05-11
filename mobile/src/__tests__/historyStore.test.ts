import {
  listStoredHistoryEntries,
  saveStoredHistoryEntry,
} from "../services/historyStore";

describe("historyStore", () => {
  it("keeps the latest saved entry when verdict keys collide", async () => {
    await saveStoredHistoryEntry({
      id: "scan-1",
      deviceId: "demo-device-ncy",
      productId: "prod-rotband-25kg",
      verdictId: "verdict:prod-rotband-25kg:19000:950:1",
      productName: "Knauf Rotband Plaster 25kg",
      storeName: "Budget Build",
      totalTRY: 190,
      totalUSD: 190 / 36.4,
      verdictLabel: "average",
      priceDeltaPct: -0.05,
      createdAt: Date.parse("2026-03-17T10:00:00.000Z"),
    });

    await saveStoredHistoryEntry({
      id: "scan-2",
      deviceId: "demo-device-ncy",
      productId: "prod-rotband-25kg",
      verdictId: "verdict:prod-rotband-25kg:19000:950:1",
      productName: "Knauf Rotband Plaster 25kg",
      storeName: "Trusted Tools",
      totalTRY: 205,
      totalUSD: 205 / 36.4,
      verdictLabel: "ripoff",
      priceDeltaPct: 0.03,
      createdAt: Date.parse("2026-03-17T11:00:00.000Z"),
    });

    const storedEntries = await listStoredHistoryEntries();

    expect(storedEntries).toHaveLength(1);
    expect(storedEntries[0]?.storeName).toBe("Trusted Tools");
    expect(storedEntries[0]?.totalTRY).toBe(205);
    expect(storedEntries[0]?.verdictLabel).toBe("ripoff");
  });
});
