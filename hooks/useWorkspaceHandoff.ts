'use client';

import { useEffect } from 'react';
import {
  clearHandoffParam,
  handoffTokenFromLocation,
  takeHandoff,
} from '@/lib/workspaceHandoff';

/**
 * Picks up an image another workspace handed over and adds it to this tool.
 * The URL token is consumed exactly once, whether it decodes or not.
 */
export function useWorkspaceHandoff(
  onFile: ((file: File) => void | Promise<void>) | undefined
) {
  useEffect(() => {
    if (!onFile) return;
    const token = handoffTokenFromLocation();
    if (!token) return;

    let cancelled = false;
    void (async () => {
      const received = await takeHandoff(token);
      if (cancelled) return;
      clearHandoffParam();
      if (!received) return;
      const file = new File([received.blob], received.name, {
        type: received.type || received.blob.type || 'image/png',
      });
      await onFile(file);
    })();

    return () => {
      cancelled = true;
    };
    // The intake runs once per mount; the callback identity from the parent
    // changes on every render and must not re-trigger a one-shot handoff.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
