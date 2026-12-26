import { useEffect, useRef, useState } from 'react';
import type { FormatSizes } from '../lib/downloadSizes';

/**
 * Lazily measures exact download-format sizes while a download menu is
 * open. Results are cached per `cacheKey` (compared with Object.is, so a
 * canvas element itself works as a key); a new key re-measures. While a
 * measurement is in flight `measuring` is true and `sizes` is empty so
 * rows can show a placeholder instead of a stale figure.
 */
export function useFormatSizes(
  enabled: boolean,
  cacheKey: unknown,
  measure: () => Promise<FormatSizes>
): { sizes: FormatSizes; measuring: boolean } {
  const [sizes, setSizes] = useState<FormatSizes>({});
  const [measuring, setMeasuring] = useState(false);
  const cacheRef = useRef<{ key: unknown; sizes: FormatSizes } | null>(null);
  const measureRef = useRef(measure);
  measureRef.current = measure;

  useEffect(() => {
    if (!enabled || cacheKey == null) return;
    if (Object.is(cacheRef.current?.key, cacheKey)) {
      setSizes(cacheRef.current!.sizes);
      setMeasuring(false);
      return;
    }
    let cancelled = false;
    setSizes({});
    setMeasuring(true);
    measureRef
      .current()
      .then((next) => {
        if (cancelled) return;
        cacheRef.current = { key: cacheKey, sizes: next };
        setSizes(next);
        setMeasuring(false);
      })
      .catch(() => {
        if (!cancelled) setMeasuring(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, cacheKey]);

  return { sizes, measuring };
}
