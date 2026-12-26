'use client';

import { useState } from 'react';
import { CloudOff, ImageOff, RefreshCw, WifiOff } from 'lucide-react';

interface AssetGridSkeletonProps {
  count?: number;
  columns?: 2 | 3 | 4;
  showLabel?: boolean;
  tileClassName?: string;
}

/** Shimmer placeholder grid matching Studio asset drawer tiles. */
export function AssetGridSkeleton({
  count = 12,
  columns = 3,
  showLabel = true,
  tileClassName = '',
}: AssetGridSkeletonProps) {
  const gridCols =
    columns === 4 ? 'grid-cols-4' : columns === 2 ? 'grid-cols-2' : 'grid-cols-3';

  return (
    <div
      role="status"
      aria-label="Loading assets"
      className={`grid gap-2 ${gridCols}`}
    >
      {Array.from({ length: count }, (_, idx) => (
        <div
          key={idx}
          className={`flex flex-col items-center gap-1.5 rounded-[12px] border border-[#242429] bg-[#17171b] p-2 ${tileClassName}`}
        >
          <div className="aspect-square w-full animate-pulse rounded-[8px] bg-[#24242c]" />
          {showLabel && (
            <div className="h-2.5 w-3/4 animate-pulse rounded-full bg-[#24242c]" />
          )}
        </div>
      ))}
    </div>
  );
}

interface AssetErrorNoticeProps {
  isOnline: boolean;
  assetLabel?: string;
  onRetry?: () => void;
}

/** Friendly, jargon-free error state (never exposes raw HTTP codes or file paths). */
export function AssetErrorNotice({
  isOnline,
  assetLabel = 'these assets',
  onRetry,
}: AssetErrorNoticeProps) {
  const offline = !isOnline;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center gap-2 rounded-[14px] border px-4 py-6 text-center ${
        offline
          ? 'border-amber-500/30 bg-amber-500/10'
          : 'border-[#2e2e36] bg-[#16161a]'
      }`}
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-full ${
          offline
            ? 'bg-amber-500/20 text-amber-300'
            : 'bg-white/10 text-[#d4d4d8]'
        }`}
        aria-hidden="true"
      >
        {offline ? <WifiOff size={16} /> : <CloudOff size={16} />}
      </span>
      <div className="space-y-1">
        <p className="text-[12px] font-semibold text-white">
          {offline ? "You're offline" : `Couldn't load ${assetLabel}`}
        </p>
        <p className="text-[11px] leading-relaxed text-[#a1a1aa]">
          {offline
            ? `Connect to the internet to browse ${assetLabel}. Your canvas work stays saved on this device.`
            : 'Something interrupted the connection to our asset library. Please try again in a moment.'}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#34343e] bg-[#22222a] px-3 text-[11px] font-medium text-white transition hover:border-[#4b4b58] hover:bg-[#2a2a34] active:scale-[0.98]"
        >
          <RefreshCw size={12} />
          Try again
        </button>
      )}
    </div>
  );
}

interface AssetTileImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
}

/** Thumbnail image with built-in shimmer skeleton and quiet broken-image fallback. */
export function AssetTileImage({
  src,
  fallbackSrc,
  alt,
  className = '',
}: AssetTileImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);

  const activeSrc = triedFallback && fallbackSrc ? fallbackSrc : src;

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className="flex h-full w-full items-center justify-center text-[#52525b]"
      >
        <ImageOff size={16} />
      </span>
    );
  }

  return (
    <>
      {!loaded && (
        <span
          aria-hidden="true"
          className="absolute inset-0 animate-pulse rounded-[8px] bg-[#23232b]"
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={activeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (!triedFallback && fallbackSrc && fallbackSrc !== activeSrc) {
            setTriedFallback(true);
            return;
          }
          setFailed(true);
          setLoaded(true);
        }}
        className={`${className} transition-opacity duration-200 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </>
  );
}
