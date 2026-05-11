import { useEffect, useEffectEvent, useState } from 'react';

import { trackTelemetry } from '../lib/telemetry';
import type { AppBootstrapData } from '../services/bootstrap';

type BootstrapState =
  | {
      status: 'loading';
      data: null;
      error: null;
    }
  | {
      status: 'success';
      data: AppBootstrapData;
      error: null;
    }
  | {
      status: 'error';
      data: null;
      error: string;
    };

export function useAppBootstrap(loader: () => Promise<AppBootstrapData>) {
  const [state, setState] = useState<BootstrapState>({
    status: 'loading',
    data: null,
    error: null,
  });

  const runLoad = useEffectEvent(async (reason: 'initial' | 'retry') => {
    trackTelemetry('bootstrap_load_started', { reason });
    setState({
      status: 'loading',
      data: null,
      error: null,
    });

    try {
      const data = await loader();
      setState({
        status: 'success',
        data,
        error: null,
      });
      trackTelemetry('bootstrap_load_succeeded', {
        reason,
        trackedStores: data.trackedStores,
        activeAlerts: data.activeAlerts,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown bootstrap error';
      setState({
        status: 'error',
        data: null,
        error: message,
      });
      trackTelemetry('bootstrap_load_failed', { reason, message });
    }
  });

  useEffect(() => {
    void runLoad('initial');
  }, []);

  function retry() {
    trackTelemetry('bootstrap_retry_pressed', {});
    void runLoad('retry');
  }

  return { state, retry };
}
