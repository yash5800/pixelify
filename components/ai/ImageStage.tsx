'use client';

import type { CSSProperties, PointerEventHandler, ReactNode, RefObject } from 'react';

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
 * Shared media stage. The in-flow image defines the exact rendered bounds, so
 * every overlay (mask canvas, boxes, cursor) can map client coordinates with a
 * single scale factor instead of guessing at letterboxing.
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
  return (
    <div
      role={ariaLabel ? 'group' : undefined}
      aria-label={ariaLabel}
      className={`relative inline-block max-w-full touch-none select-none overflow-hidden rounded-[15px] bg-[#090909] ${className}`}
      style={{ cursor, ...style }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imageRef}
        src={src}
        alt={alt}
        draggable={false}
        className="pointer-events-none block h-auto max-h-[52vh] w-auto max-w-full sm:max-h-[min(828px,calc(88vh-2rem))]"
      />
      {children}
    </div>
  );
}
