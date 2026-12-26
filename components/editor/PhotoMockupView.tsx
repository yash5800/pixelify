'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { MockupSpec } from '@/components/bgremove/elementSpecs';
import { resolveMigratedAssetUrl } from '@/lib/studioAssetsCdn';
import {
  computeHomographyMatrix,
  homographyToCssMatrix3d,
} from '@/lib/studioPerspective';

interface PhotoMockupViewProps {
  mockup: MockupSpec;
  className?: string;
}

/**
 * Live GPU-accelerated DOM renderer for photo-backed real-life mockups.
 * Projects `mockup.screenSrc` onto the calibrated 4-corner `photoQuad`
 * using a true 3×3 projective homography mapped to CSS `matrix3d(...)`,
 * with blend mode realism (`multiply` for fabric/paper, `normal` for screens)
 * and optional foreground occlusion (`overlayMaskSrc`).
 */
export default function PhotoMockupView({ mockup, className = '' }: PhotoMockupViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 400, h: 400 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 4 && rect.height > 4) {
        setSize({ w: rect.width, h: rect.height });
      }
    };
    sync();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const srcSize = 400;
  const matrix3d = useMemo(() => {
    if (!mockup.photoQuad || mockup.photoQuad.length !== 4) return undefined;
    const h = computeHomographyMatrix(mockup.photoQuad, srcSize, srcSize, size.w, size.h);
    return homographyToCssMatrix3d(h);
  }, [mockup.photoQuad, size.w, size.h]);

  const blendMode = mockup.screenBlendMode || 'normal';
  const zoom = mockup.screenZoom || 1;
  const ox = mockup.screenOffsetX || 0;
  const oy = mockup.screenOffsetY || 0;

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden rounded-[8px] bg-[#0e0e11] ${className}`}
    >
      {mockup.basePhotoSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolveMigratedAssetUrl(mockup.basePhotoSrc)}
          alt={mockup.label || 'Real-life mockup'}
          draggable={false}
          className="h-full w-full object-cover"
        />
      )}

      {mockup.photoQuad && matrix3d && (
        <div
          className="pointer-events-none absolute left-0 top-0 overflow-hidden"
          style={{
            width: `${srcSize}px`,
            height: `${srcSize}px`,
            transformOrigin: '0 0',
            transform: matrix3d,
            mixBlendMode: blendMode,
            backgroundColor: mockup.screenSrc ? mockup.screenBackground || 'transparent' : 'rgba(99,102,241,0.16)',
            border: mockup.screenSrc ? undefined : '2px dashed rgba(99,102,241,0.65)',
          }}
        >
          {mockup.screenSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={mockup.screenSrc}
              alt="Mockup artwork"
              draggable={false}
              className="h-full w-full"
              style={{
                objectFit: mockup.screenFit === 'contain' ? 'contain' : 'cover',
                transform: `translate(${ox * 100}%, ${oy * 100}%) scale(${zoom})`,
              }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-[#1e1b4b]">
              <span className="rounded-full bg-white/85 px-3 py-1 text-[16px] font-bold shadow-sm">
                Drop design
              </span>
              <span className="mt-2 rounded bg-white/70 px-2 py-0.5 text-[11px] font-medium">
                {mockup.label || mockup.device}
              </span>
            </div>
          )}
        </div>
      )}

      {mockup.overlayMaskSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mockup.overlayMaskSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}
