'use client';

import { useState, type CSSProperties, type PointerEventHandler, type ReactNode, type RefObject } from 'react';
import { STAGE_ARTBOARD_CLASS, useFitSize } from '@/components/StageShell';

interface ImageStageProps {
  src: string;
  alt: string;
  imageRef?: RefObject<HTMLImageElement>;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  cursor?: string;
  ariaLabel?: string;
  onPointerDown?: PointerEventHandler<HTMLDivElement>;
  onPointerMove?: PointerEventHandler<HTMLDivElement>;
  onPointerUp?: PointerEventHandler<HTMLDivElement>;
  onPointerCancel?: PointerEventHandler<HTMLDivElement>;
  onPointerEnter?: PointerEventHandler<HTMLDivElement>;
  onPointerLeave?: PointerEventHandler<HTMLDivElement>;
}

/**
 * Shared media stage, BG-Remover style: the image is fitted into the
 * stage (scaled up or down to fill it, 8px inset inside the stage's
 * own padding) as an explicit-size artboard, so every overlay (mask
 * canvas, boxes, cursor) maps client coordinates against the exact
 * rendered image bounds with a single scale factor.
 */
export default function ImageStage({
  src,
  alt,
  imageRef,
  children,
  className = '',
  style,
  cursor = 'default',
  ariaLabel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
}: ImageStageProps) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [rootRef, fit] = useFitSize(natural?.w, natural?.h);

  return (
    <div
      ref={rootRef}
      role={ariaLabel ? 'group' : undefined}
      aria-label={ariaLabel}
      className={`relative flex h-full w-full touch-none select-none items-center justify-center ${className}`}
      style={{ cursor, ...style }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div
        className={STAGE_ARTBOARD_CLASS}
        style={fit ? { width: fit.w, height: fit.h } : undefined}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className={fit ? 'block h-full w-full' : 'block h-auto max-h-full w-auto max-w-full'}
        />
        {children}
      </div>
    </div>
  );
}
