import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { AppFlow } from "../AppFlow";
import { backendClient } from "../backend/client";
import {
  resetTelemetryClient,
  setTelemetryClient,
  type TelemetryEvent,
} from "../lib/telemetry";
import type { AppBootstrapData } from "../services/bootstrap";
import * as receiptUploadService from "../services/receiptUpload";

jest.mock("../services/receiptUpload", () => ({
  captureReceiptImage: jest.fn(async () => null),
  pickReceiptImage: jest.fn(async () => null),
  uploadAndProcessReceipt: jest.fn(),
}));

jest.setTimeout(20000);

function createTelemetrySpy() {
  const events: TelemetryEvent[] = [];

  setTelemetryClient({
    track(event) {
      events.push(event);
    },
  });

  return events;
}

function createBootstrapData(
  overrides: Partial<AppBootstrapData> = {},
): AppBootstrapData {
  return {
    trackedStores: 12,
    activeAlerts: 3,
    averageFreshnessMinutes: 47,
    lastSyncMinutesAgo: 24,
    verdictLatencyGoalSeconds: 8,
    backendSource: "mock",
    backendBaseUrl: null,
    backendWarning: null,
    recentHistory: [
      {
        id: "scan-1",
        deviceId: "demo-device-ncy",
        productId: "prod-rotband-25kg",
        verdictId: "verdict-prod-rotband-25kg",
        productName: "Knauf Rotband Plaster 25kg",
        storeName: "Sah Yapi Market",
        totalTRY: 190,
        totalUSD: 190 / 36.4,
        verdictLabel: "average",
        priceDeltaPct: -0.049,
        createdAt: Date.parse("2026-03-18T16:18:00.000Z"),
      },
    ],
    ...overrides,
  };
}

describe("AppFlow", () => {
  afterEach(() => {
    resetTelemetryClient();
    jest.restoreAllMocks();
  });

  it("shows loading first and then reaches onboarding", async () => {
    const events = createTelemetrySpy();
    let resolveLoader: ((data: AppBootstrapData) => void) | null = null;
    const loader = jest.fn(
      () =>
        new Promise<AppBootstrapData>((resolve) => {
          resolveLoader = resolve;
        }),
    );

    render(<AppFlow bootstrapLoader={loader} />);

    expect(screen.getByTestId("loading-state")).toBeTruthy();
    expect(loader).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLoader?.(createBootstrapData());
      await Promise.resolve();
    });

    expect(screen.getByText(/enter app shell/i)).toBeTruthy();

    expect(events.some((event) => event.name === "screen_view")).toBe(true);
    expect(
      events.some((event) => event.name === "bootstrap_load_succeeded"),
    ).toBe(true);
  });

  it("shows an error state and retries successfully", async () => {
    const events = createTelemetrySpy();
    const loader = jest
      .fn(async () => createBootstrapData())
      .mockRejectedValueOnce(new Error("Backend unreachable"))
      .mockResolvedValueOnce(createBootstrapData({ trackedStores: 14 }));

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByTestId("error-state")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/try again/i));

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/start receipt flow/i)).toBeTruthy();
    });

    expect(loader).toHaveBeenCalledTimes(2);
    expect(events.some((event) => event.name === "bootstrap_load_failed")).toBe(
      true,
    );
    expect(
      events.some((event) => event.name === "bootstrap_retry_pressed"),
    ).toBe(true);
  });

  it("emits telemetry for the main route CTAs", async () => {
    const events = createTelemetrySpy();
    const loader = jest.fn(async () => createBootstrapData());

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/start receipt flow/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/start receipt flow/i));
    await waitFor(() => {
      expect(screen.getByText(/align receipt within the frame/i)).toBeTruthy();
    });
    fireEvent.press(screen.getByText(/cancel/i));

    await waitFor(() => {
      expect(screen.getByText(/start receipt flow/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/manual search/i));
    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });
    fireEvent.press(screen.getByText(/^back$/i));

    await waitFor(() => {
      expect(screen.getByText(/start receipt flow/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/view all/i));

    await waitFor(() => {
      expect(screen.getByText(/browse recent verdicts/i)).toBeTruthy();
    });

    expect(events.some((event) => event.name === "scan_receipt_pressed")).toBe(
      true,
    );
    expect(
      events.some((event) => event.name === "search_manually_pressed"),
    ).toBe(true);
    expect(events.some((event) => event.name === "open_history_pressed")).toBe(
      true,
    );
  });

  it("uses the typed manual query before showing product candidates", async () => {
    const loader = jest.fn(async () => createBootstrapData());

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/manual search/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/manual search/i));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });

    fireEvent.changeText(
      screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      "Knauf Rotband",
    );
    fireEvent.press(screen.getByText(/search catalog/i));

    await waitFor(() => {
      expect(screen.getByText("Knauf Rotband Plaster 25kg")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/continue to verdict/i));

    await waitFor(() => {
      expect(screen.getByText(/scan results/i)).toBeTruthy();
    });

    await waitFor(() => {
      expect(screen.getByText(/save to history/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/save to history/i));

    await waitFor(() => {
      expect(screen.getByText(/view history/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/view history/i));

    await waitFor(() => {
      expect(screen.getByText(/browse recent verdicts/i)).toBeTruthy();
    });
  });

  it("allows saving a distinct verdict even when the same product already exists in history", async () => {
    const loader = jest.fn(async () =>
      createBootstrapData({
        recentHistory: [
          {
            id: "history-rotband",
            deviceId: "demo-device-ncy",
            productId: "prod-rotband-25kg",
            verdictId: "verdict-prod-rotband-25kg",
            productName: "Knauf Rotband Plaster 25kg",
            storeName: "Sah Yapi Market",
            totalTRY: 190,
            totalUSD: 190 / 36.4,
            verdictLabel: "average",
            priceDeltaPct: -0.049,
            createdAt: Date.parse("2026-03-18T16:18:00.000Z"),
          },
        ],
      }),
    );

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/manual search/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/manual search/i));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });

    fireEvent.changeText(
      screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      "Knauf Rotband",
    );
    fireEvent.press(screen.getByText(/search catalog/i));

    await waitFor(() => {
      expect(screen.getByText("Knauf Rotband Plaster 25kg")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/continue to verdict/i));

    await waitFor(() => {
      expect(screen.getByText(/scan results/i)).toBeTruthy();
    });

    await waitFor(() => {
      expect(screen.getByText(/save to history/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/save to history/i));

    await waitFor(() => {
      expect(screen.getByText(/view history/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/view history/i));

    await waitFor(() => {
      expect(screen.getByText(/browse recent verdicts/i)).toBeTruthy();
    });

    expect(screen.getAllByText("Knauf Rotband Plaster 25kg")).toHaveLength(2);
  });

  it("returns to history when opening a saved history entry verdict and pressing back", async () => {
    const loader = jest.fn(async () => createBootstrapData());

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/view all/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/view all/i));

    await waitFor(() => {
      expect(screen.getByText(/browse recent verdicts/i)).toBeTruthy();
    });

    fireEvent.press(screen.getAllByText(/knauf rotband plaster 25kg/i)[0]);

    await waitFor(() => {
      expect(screen.getByText(/scan results/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/←/i));

    await waitFor(() => {
      expect(screen.getByText(/browse recent verdicts/i)).toBeTruthy();
    });
  });

  it("renders localized onboarding and home copy when a non-English locale is selected", async () => {
    const loader = jest.fn(async () => createBootstrapData());

    render(<AppFlow bootstrapLoader={loader} locale="tr" />);

    await waitFor(() => {
      expect(screen.getByText(/uygulamaya gir/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/uygulamaya gir/i));

    await waitFor(() => {
      expect(screen.getByText(/son taramalar/i)).toBeTruthy();
    });

    expect(screen.getByText(/son taramalar/i)).toBeTruthy();
  });

  it("clears stale manual-search candidates when a repeated search fails", async () => {
    const loader = jest.fn(async () => createBootstrapData());
    const searchSpy = jest.spyOn(backendClient, "searchProducts");

    searchSpy.mockResolvedValueOnce({
      data: [
        {
          id: "prod-rotband-25kg",
          canonicalName: "Knauf Rotband Plaster 25kg",
          brand: "Knauf",
          category: "construction",
          unitLabel: "25kg",
          confidence: 0.93,
        },
      ],
      source: "mock",
    });
    searchSpy.mockRejectedValueOnce(new Error("Search backend unavailable"));

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/manual search/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/manual search/i));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });

    fireEvent.changeText(
      screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      "Knauf Rotband",
    );
    fireEvent.press(screen.getByText(/search catalog/i));

    await waitFor(() => {
      expect(screen.getByText("Knauf Rotband Plaster 25kg")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/search catalog/i));

    await waitFor(() => {
      expect(screen.getByTestId("error-state")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/^dismiss$/i));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });

    expect(screen.queryByText("Knauf Rotband Plaster 25kg")).toBeNull();
  });

  it("uploads a receipt, supports OCR edits, and confirms the review before matching", async () => {
    const loader = jest.fn(async () => createBootstrapData());

    jest.spyOn(receiptUploadService, "captureReceiptImage").mockResolvedValue({
      uri: "file:///receipt.jpg",
      fileName: "receipt.jpg",
      fileSize: 1024,
      mimeType: "image/jpeg",
    });
    jest
      .spyOn(receiptUploadService, "uploadAndProcessReceipt")
      .mockResolvedValue({
        fileId: "receipt-1",
        locale: "en",
        storeName: "Sah Yapi Market",
        purchasedAt: Date.parse("2026-03-18T16:18:00.000Z"),
        status: "needs_review",
        redactionsApplied: ["phone"],
        ocrTextPreview: "TEL [REDACTED_PHONE]",
        lineItems: [
          {
            id: "line-1",
            name: "Knauf Rotband Plaster 25kg",
            price: 190,
            currency: "TRY",
            quantity: 1,
          },
        ],
      });

    const confirmSpy = jest
      .spyOn(backendClient, "confirmReceiptReview")
      .mockResolvedValue({
        source: "mock",
        data: {
          fileId: "receipt-1",
          locale: "en",
          storeName: "Lemar Home",
          purchasedAt: Date.parse("2026-03-18T16:18:00.000Z"),
          status: "success",
          redactionsApplied: ["phone"],
          ocrTextPreview: "TEL [REDACTED_PHONE]",
          lineItems: [
            {
              id: "line-1",
              name: "Weber Flex Tile Adhesive 25kg",
              price: 312,
              currency: "TRY",
              quantity: 1,
            },
          ],
        },
      });

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/start receipt flow/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/start receipt flow/i));

    await waitFor(() => {
      expect(screen.getByText(/align receipt within the frame/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId("camera-capture-button"));

    await waitFor(() => {
      expect(screen.getByText(/edit extracted fields/i)).toBeTruthy();
    });

    fireEvent.changeText(
      screen.getByTestId("ocr-review-store-input"),
      "Lemar Home",
    );
    fireEvent.changeText(
      screen.getByTestId("ocr-review-name-input"),
      "Weber Flex Tile Adhesive 25kg",
    );
    fireEvent.changeText(screen.getByTestId("ocr-review-price-input"), "312");
    fireEvent.press(screen.getByText(/continue to match/i));

    await waitFor(() => {
      expect(
        screen.getAllByText("Weber Flex Tile Adhesive 25kg").length,
      ).toBeGreaterThan(0);
    });

    expect(confirmSpy).toHaveBeenCalledWith({
      fileId: "receipt-1",
      storeName: "Lemar Home",
      lineItems: [
        {
          id: "line-1",
          name: "Weber Flex Tile Adhesive 25kg",
          price: 312,
          currency: "TRY",
          quantity: 1,
        },
      ],
    });
  });

  it("passes the selected match confidence into verdict evaluation", async () => {
    const loader = jest.fn(async () => createBootstrapData());
    const searchSpy = jest.spyOn(backendClient, "searchProducts");
    const evaluateSpy = jest.spyOn(backendClient, "evaluatePrice");

    searchSpy.mockResolvedValueOnce({
      data: [
        {
          id: "prod-rotband-25kg",
          canonicalName: "Knauf Rotband Plaster 25kg",
          brand: "Knauf",
          category: "construction",
          unitLabel: "25kg",
          confidence: 0.61,
        },
      ],
      source: "mock",
    });

    render(<AppFlow bootstrapLoader={loader} />);

    await waitFor(() => {
      expect(screen.getByText(/enter app shell/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/enter app shell/i));

    await waitFor(() => {
      expect(screen.getByText(/manual search/i)).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/manual search/i));

    await waitFor(() => {
      expect(
        screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      ).toBeTruthy();
    });

    fireEvent.changeText(
      screen.getByPlaceholderText("Try: Knauf Rotband 25kg"),
      "Knauf Rotband",
    );
    fireEvent.press(screen.getByText(/search catalog/i));

    await waitFor(() => {
      expect(screen.getByText("Knauf Rotband Plaster 25kg")).toBeTruthy();
    });

    fireEvent.press(screen.getByText(/continue to verdict/i));

    await waitFor(() => {
      expect(evaluateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: "prod-rotband-25kg",
          matchConfidence: 0.61,
        }),
      );
    });
  });
});
