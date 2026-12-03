'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Download, X } from 'lucide-react';
import type { ModelDownloadItem } from '../types';
import { useTranslation } from '@/locales';

/**
 * Navbar download indicator. Rendered only while a model is actually
 * downloading (first-time automatic cache fill or a manual load); once every
 * model is available the icon is not rendered at all. The badge shows how
 * many model downloads remain; clicking opens:
 * - Desktop: the original right-aligned dropdown attached to the indicator button.
 * - Compact (mobile quick bar): a small viewport-clamped popover portaled to
 *   <body>, so it isn't clipped by the transformed sticky header.
 */
export default function ModelDownloadIndicator({
  items,
  compact = false,
}: {
  items: ModelDownloadItem[];
  /** Square button matching the mobile quick bar's 40px controls. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  // Close on click outside (handles both the desktop dropdown and the
  // portaled compact popover, which is not a descendant of containerRef).
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (containerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  // Close on Escape key (desktop and mobile)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // The compact popover is anchored to the viewport; close it when the page
  // scrolls so it doesn't detach from the auto-hiding quick bar.
  useEffect(() => {
    if (!open || !compact) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, { passive: true });
    return () => window.removeEventListener('scroll', close);
  }, [open, compact]);

  // Every model just finished: drop the panel with it (icon disappears too).
  useEffect(() => {
    if (!items.length) setOpen(false);
  }, [items.length]);

  if (!items.length) return null;

  const panelContent = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-1 py-0.5 pb-2">
        <div className="flex min-w-0 items-center gap-2 text-xs font-bold text-white">
          {compact && <Download size={14} className="shrink-0 text-[#00FF85]" />}
          <span className="truncate">{t.modelLoading?.downloadingTitle || 'Downloading AI models'}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono text-[10px] font-bold text-[#00FF85]">
            {items.length} {t.modelLoading?.leftBadge || 'LEFT'}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="-mr-0.5 rounded-lg p-1 text-neutral-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className={`flex flex-col gap-2.5 overflow-y-auto pr-0.5 ${compact ? 'max-h-[50vh]' : 'max-h-[60vh]'}`}>
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col gap-1.5 px-1 ${item.status === 'paused' ? 'opacity-70' : ''}`}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="truncate pr-2 font-semibold text-neutral-200">{item.name}</span>
              <span className="shrink-0 font-mono text-[10px] font-bold text-[#00FF85]">
                {item.status === 'paused'
                  ? `${t.modelLoading?.paused || 'Paused'} · ${item.progress}%`
                  : `${item.progress}%`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#00FF85] to-[#72FFB4]"
                initial={false}
                animate={{ width: `${Math.max(2, Math.min(100, item.progress))}%` }}
                transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3, ease: 'easeOut' }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="border-t border-white/5 px-1 pt-2 text-[9.5px] leading-relaxed text-neutral-400">
        Saved in your browser cache and reused automatically on your next visit.
      </p>
    </>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`${items.length} AI model${items.length === 1 ? '' : 's'} downloading`}
        aria-label={`Model downloads in progress: ${items.length}`}
        className={`relative flex rounded-full bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-xl text-white items-center justify-center transition-all shadow-xl active:scale-95 ${compact ? 'w-10 h-10' : 'w-10 h-10 sm:w-11 sm:h-11'}`}
      >
        <Download size={compact ? 18 : 19} className="relative text-gray-300" />

        {/* COUNT BADGE: how many model downloads remain */}
        <span
          aria-hidden="true"
          className={`absolute rounded-full bg-[#00FF85] text-[#052012] font-black flex items-center justify-center border border-black/40 shadow-[0_0_10px_rgba(0,255,133,0.45)] ${compact
              ? '-top-1 -right-1 min-w-[16px] h-4 px-1 text-[9px]'
              : '-top-1.5 -right-1.5 min-w-[20px] h-5 px-1.5 text-[10.5px]'
            }`}
        >
          {items.length}
        </span>
      </button>

      {open && items.length > 0 && (
        compact ? (
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Model download progress"
              className="fixed left-4 sm:left-8 top-[4.25rem] z-[100] flex w-[calc(100vw-2rem)] max-w-[18rem] flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#121218] p-3 shadow-2xl animate-fade-in"
            >
              {panelContent}
            </div>,
            document.body,
          )
        ) : (
          <div
            role="dialog"
            aria-label="Model download progress"
            className="absolute right-0 top-full z-50 mt-3 flex w-72 flex-col gap-3 rounded-2xl border border-white/15 bg-[#121218] p-3.5 shadow-2xl animate-fade-in"
          >
            {panelContent}
          </div>
        )
      )}
    </div>
  );
}
