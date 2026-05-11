import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";

import { AppFlow } from "../AppFlow";
import { resetTelemetryClient } from "../lib/telemetry";
import type { AppBootstrapData } from "../services/bootstrap";

jest.setTimeout(20_000);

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
    recentHistory: [],
    ...overrides,
  };
}

describe("AppFlow smoke", () => {
  afterEach(() => {
    resetTelemetryClient();
    jest.restoreAllMocks();
  });

  it("completes the manual-search happy path and saves the verdict", async () => {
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

    expect(screen.getByText("Knauf Rotband Plaster 25kg")).toBeTruthy();
  });
});
