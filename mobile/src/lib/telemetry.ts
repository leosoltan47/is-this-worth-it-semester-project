import { useEffect } from 'react';

export type TelemetryValue = string | number | boolean;
export type TelemetryProperties = Record<string, TelemetryValue>;

export type TelemetryEvent = {
  name: string;
  properties: TelemetryProperties;
  timestamp: string;
};

export interface TelemetryClient {
  track(event: TelemetryEvent): void;
}

const consoleTelemetryClient: TelemetryClient = {
  track(event) {
    if (__DEV__ && process.env.NODE_ENV !== 'test') {
      console.info('[telemetry]', JSON.stringify(event));
    }
  },
};

let activeTelemetryClient: TelemetryClient = consoleTelemetryClient;

export function setTelemetryClient(client: TelemetryClient) {
  activeTelemetryClient = client;
}

export function resetTelemetryClient() {
  activeTelemetryClient = consoleTelemetryClient;
}

export function trackTelemetry(name: string, properties: TelemetryProperties = {}) {
  activeTelemetryClient.track({
    name,
    properties,
    timestamp: new Date().toISOString(),
  });
}

export function useScreenTelemetry(screen: string, properties: TelemetryProperties = {}) {
  const serializedProperties = JSON.stringify(properties);

  useEffect(() => {
    trackTelemetry('screen_view', { screen, ...properties });
  }, [screen, serializedProperties]);
}
