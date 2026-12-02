'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadSourceImage,
  releaseSource,
  validateImageFile,
  type SourceImage,
} from '../utils/ai/image';

/**
 * Owns one decoded source image for a workspace: validation, EXIF-aware
 * decoding, downscaling, object-URL cleanup and replacement.
 */
export function useSourceImage(maxSide: number, maxFileMB: number) {
  const [source, setSource] = useState<SourceImage | null>(null);
  const [loading, setLoading] = useState(false);
  const sourceRef = useRef<SourceImage | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      releaseSource(sourceRef.current);
      sourceRef.current = null;
    };
  }, []);

  const load = useCallback(
    async (file: File): Promise<SourceImage> => {
      const validation = validateImageFile(file, maxFileMB);
      if (validation) throw new Error(validation);

      setLoading(true);
      try {
        const next = await loadSourceImage(file, maxSide);
        if (!mountedRef.current) {
          releaseSource(next);
          throw new Error('The workspace was closed.');
        }
        releaseSource(sourceRef.current);
        sourceRef.current = next;
        setSource(next);
        return next;
      } finally {
        if (mountedRef.current) setLoading(false);
      }
    },
    [maxSide, maxFileMB]
  );

  const reset = useCallback(() => {
    releaseSource(sourceRef.current);
    sourceRef.current = null;
    setSource(null);
  }, []);

  return { source, loading, load, reset };
}
