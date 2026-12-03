'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AI_MODELS } from '../lib/aiTools';
import type {
  AiModelKey,
  AiTensorFeed,
  AiTensorOutput,
  AiToolState,
} from '../lib/onnx/types';
import {
  getAiToolClient,
  prewarmAiRuntime,
  type AiRunOptions,
  type AiToolClient,
} from '../services/aiToolService';

const initial = (model: AiModelKey): AiToolState => ({
  model,
  engine: null,
  webgpuAvailable: false,
  phase: 'idle',
  progress: 0,
  loadedBytes: 0,
  totalBytes: AI_MODELS[model].sizeBytes,
  error: null,
  fallbackReason: null,
});

/**
 * Connects a component to the persistent shared-worker client for `model`.
 *
 * Pre-warms the lightweight ORT runtime + WebGPU probe on mount (without
 * downloading 100+ MB weights) and keeps compiled sessions alive across route
 * changes so subsequent visits start immediately.
 */
export function useAiTool(model: AiModelKey) {
  const [state, setState] = useState<AiToolState>(() => initial(model));
  const clientRef = useRef<AiToolClient | null>(null);

  useEffect(() => {
    prewarmAiRuntime();
    const client = getAiToolClient(model);
    clientRef.current = client;
    const unsubscribe = client.subscribe(setState);

    return () => {
      unsubscribe();
      if (clientRef.current === client) clientRef.current = null;
    };
  }, [model]);

  const init = useCallback(async () => {
    const client = clientRef.current ?? getAiToolClient(model);
    await client.init({ priority: 'user' });
  }, [model]);

  const prewarm = useCallback(() => {
    const client = clientRef.current ?? getAiToolClient(model);
    void client.init({ priority: 'background' }).catch(() => undefined);
  }, [model]);

  const run = useCallback(
    async (
      feeds: AiTensorFeed[],
      outputNames: string[],
      options?: AiRunOptions
    ): Promise<Record<string, AiTensorOutput>> => {
      const client = clientRef.current ?? getAiToolClient(model);
      return client.run(feeds, outputNames, options);
    },
    [model]
  );

  return {
    state,
    init,
    prewarm,
    run,
    isReady: state.phase === 'ready',
    isWorking:
      state.phase === 'detecting' ||
      state.phase === 'downloading' ||
      state.phase === 'preparing',
  };
}
