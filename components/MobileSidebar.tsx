import React, { useEffect, useState } from 'react';
import { X, Home, Eraser, Maximize, Wand2, ScanFace, Palette, ChevronRight, Trash2, ExternalLink, Pencil } from 'lucide-react';
import type { ViewTab } from '../types';
import Logo from './Logo';
import { useTranslation } from '../locales';
import { getSavedDisplayName, requestDisplayNameEdit, VISITOR_PROFILE_UPDATED_EVENT } from '@/lib/visitor-profile';
import Link from 'next/link';

interface MobileSidebarProps {
  open: boolean;
  onClose: () => void;
  activeTab: ViewTab;
  onTabChange: (tab: ViewTab) => void;
  isClearingModelCache?: boolean;
  canClearModelCache?: boolean;
  onClearModelCache?: () => void;
}

const NAV_ITEMS: { tab: ViewTab; label: string; Icon: React.ElementType }[] = [
  { tab: 'home', label: 'Home', Icon: Home },
  { tab: 'bg_remove', label: 'BG Remover', Icon: Eraser },
  { tab: 'upscaler', label: 'AI Upscaler', Icon: Maximize },
];

/**
 * MOBILE NAVIGATION SIDEBAR (shadcn-style dark sidebar, < md only).
 * Near-black flat panel: brand header with icon square + subtitle, a
 * "Platform" section label, flat icon rows with right chevrons, and a
 * profile-style footer. Slides in from the left over a dimmed backdrop;
 * closes on backdrop tap, X button, Escape key or after navigating.
 */
export default function MobileSidebar({
  open,
  onClose,
  activeTab,
  onTabChange,
  isClearingModelCache = false,
  canClearModelCache = true,
  onClearModelCache,
}: MobileSidebarProps) {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState('Anonymous player');

  useEffect(() => {
    const syncDisplayName = () => setDisplayName(getSavedDisplayName() || 'Anonymous player');
    syncDisplayName();
    window.addEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncDisplayName);
    return () => window.removeEventListener(VISITOR_PROFILE_UPDATED_EVENT, syncDisplayName);
  }, []);

  const navItems = [
    { tab: 'home' as ViewTab, label: t.nav.home, Icon: Home },
    { tab: 'bg_remove' as ViewTab, label: t.nav.bgRemove, Icon: Eraser },
    { tab: 'upscaler' as ViewTab, label: t.nav.upscaler, Icon: Maximize },
    { tab: 'objectRemover' as ViewTab, label: t.nav.objectRemover, Icon: Wand2 },
    { tab: 'faceEnhancer' as ViewTab, label: t.nav.faceEnhancer, Icon: ScanFace },
    { tab: 'photoColorizer' as ViewTab, label: t.nav.photoColorizer, Icon: Palette },
  ];

  // Close on Escape while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  /* Navigate, close, and always land at the TOP of the new page -
     the router keeps the previous scroll position otherwise. */
  const go = (tab: ViewTab) => {
    onTabChange(tab);
    onClose();
    requestAnimationFrame(() => window.scrollTo(0, 0));
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      {/* DIMMED BACKDROP */}
      <div
        className="absolute inset-0 bg-black/80 animate-fade-in"
        onClick={onClose}
      />

      {/* SLIDING PANEL (flat near-black, rounded on the right edge) */}
      <aside className="animate-slide-in-left absolute left-0 top-0 flex h-full w-[300px] max-w-[85vw] flex-col overflow-y-auto rounded-r-2xl border-r border-white/10 bg-[#0A0A0C] shadow-[0_0_60px_rgba(0,0,0,0.9)]">

        {/* HEADER: PIXELIFY LOGO + CLOSE */}
        <div className="flex items-center justify-between px-4 pt-5 pb-3.5">
          <button
            type="button"
            onClick={() => go('home')}
            className="flex cursor-pointer items-center bg-transparent p-0 transition-transform duration-200 active:scale-95"
            aria-label="Go to home"
          >
            <Logo size="xs" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-95"
          >
            <X size={18} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => { onClose(); requestDisplayNameEdit(); }}
          className="mx-2.5 mb-3 flex min-h-14 items-center gap-3 px-2 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-sky-200/20 bg-sky-200/[0.08] text-sm font-semibold text-sky-100" aria-hidden="true">
            {displayName.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white/90">{displayName}</span>
            <span className="mt-0.5 block text-[10px] text-white/40">Display name</span>
          </span>
          <Pencil size={14} className="shrink-0 text-white/45" aria-hidden="true" />
        </button>

        {/* SECTION LABEL */}
        <span className="px-4 pb-1 pt-4 text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
          Platform
        </span>

        {/* NAV LINKS (flat rows: icon + label + right chevron) */}
        <nav className="flex flex-col gap-1 px-3" aria-label="Mobile sidebar navigation">
          {navItems.map(({ tab, label, Icon }) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => go(tab)}
                className={`group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition-all ${isActive
                    ? 'bg-white/[0.1] font-semibold text-white shadow-sm border border-white/10'
                    : 'font-medium text-neutral-300 hover:bg-white/[0.04] hover:text-white border border-transparent'
                  }`}
              >
                <Icon
                  size={17}
                  strokeWidth={2}
                  className={isActive ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-200'}
                />
                <span className="flex-1 text-left">{label}</span>
                <ChevronRight
                  size={14}
                  className={isActive ? 'text-neutral-300' : 'text-neutral-500 group-hover:text-neutral-400'}
                />
              </button>
            );
          })}
        </nav>

        {/* FOOTER: SETTINGS */}
        <div className="mt-auto flex flex-col gap-2.5 border-t border-white/[0.08] px-4 pb-8 pt-4">
          {onClearModelCache && (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onClearModelCache}
                disabled={isClearingModelCache || !canClearModelCache}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-[11px] font-semibold text-neutral-300 transition-colors hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]"
                title={!canClearModelCache && !isClearingModelCache ? (t.nav?.noModelsCached || 'No models currently cached') : t.nav.clearModelsDesc}
              >
                <Trash2 size={13} className={isClearingModelCache ? 'animate-pulse text-white/50' : 'text-white/50'} />
                <span>{isClearingModelCache ? t.nav.clearing : t.nav.clearModels}</span>
              </button>
              <Link
                href={"/blog/enable_webgpu_guide_b5c9e8"}
                onClick={onClose}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/20 bg-violet-400/[0.07] px-3 py-2.5 text-[11px] font-medium text-violet-200 transition-colors hover:bg-violet-400/[0.14] hover:text-violet-100 active:scale-[0.98]"
                title={t.nav.learnWebgpu}
              >
                <ExternalLink size={13} className="shrink-0 text-violet-300" />
                <span>{t.nav.learnWebgpu}</span>
              </Link>
            </div>
          )}
        </div>

      </aside>
    </div>
  );
}
