'use client';

import { useEffect, useRef, useState } from 'react';

export interface OnlineStatus {
  isOnline: boolean;
  justReconnected: boolean;
}

/**
 * Tracks browser network connectivity and raises a short-lived `justReconnected`
 * flag when transitioning from offline back to online.
 */
export function useOnlineStatus(reconnectedDurationMs = 3500): OnlineStatus {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [justReconnected, setJustReconnected] = useState<boolean>(false);
  const wasOfflineRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      wasOfflineRef.current = true;
    }

    let timer: ReturnType<typeof setTimeout> | undefined;

    const handleOffline = () => {
      if (timer) clearTimeout(timer);
      wasOfflineRef.current = true;
      setIsOnline(false);
      setJustReconnected(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setJustReconnected(true);
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          setJustReconnected(false);
        }, reconnectedDurationMs);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [reconnectedDurationMs]);

  return { isOnline, justReconnected };
}
