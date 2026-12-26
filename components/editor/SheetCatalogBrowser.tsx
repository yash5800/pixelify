'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { SheetSpec } from '@/components/bgremove/elementSpecs';
import {
  SHEET_TEMPLATE_CATEGORIES,
  STUDIO_SHEET_TEMPLATES,
  type SheetTemplateCategory,
  type StudioSheetTemplate,
} from '@/lib/studioSheetCatalog';
import { renderSheetToSvgString } from '@/lib/studioSheets';
import HorizontalPillScroll from './HorizontalPillScroll';

const BATCH_SIZE = 14;

interface SheetCatalogBrowserProps {
  onSelectSheet: (sheet: SheetSpec, name: string) => void;
}

function SheetPreviewCard({
  tpl,
  onSelect,
}: {
  tpl: StudioSheetTemplate;
  onSelect: () => void;
}) {
  const previewSvg = useMemo(
    () =>
      renderSheetToSvgString(
        tpl.sheet,
        360,
        210,
        tpl.sheet.theme === 'light' ? '#f8fafc' : '#0f1116'
      ),
    [tpl.sheet]
  );

  return (
    <button
      type="button"
      onClick={onSelect}
      title={`Insert ${tpl.name}${tpl.source ? ` · inspired by ${tpl.source}` : ''}`}
      className="group flex cursor-pointer flex-col gap-1.5 rounded-[12px] border border-[#262626] bg-[#16161a] p-2 text-left transition hover:border-[#22c55e]/70 hover:bg-[#1e1e24] active:scale-[0.98]"
    >
      <div
        className="flex h-[98px] w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#0b0d11] [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: previewSvg }}
      />
      <div className="flex min-w-0 items-center justify-between gap-1 px-0.5">
        <span className="truncate text-[10.5px] font-medium text-[#e4e4e7] group-hover:text-white">
          {tpl.name}
        </span>
        {tpl.source && (
          <span className="shrink-0 rounded bg-[#262626] px-1 py-0.5 text-[8px] font-medium text-[#a1a1aa]">
            {tpl.source}
          </span>
        )}
      </div>
    </button>
  );
}

export default function SheetCatalogBrowser({ onSelectSheet }: SheetCatalogBrowserProps) {
  const [category, setCategory] = useState<SheetTemplateCategory>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [category, query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STUDIO_SHEET_TEMPLATES.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        (tpl.source || '').toLowerCase().includes(q) ||
        tpl.sheet.columns.some((col) => col.toLowerCase().includes(q))
      );
    });
  }, [category, query]);

  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const remaining = Math.max(0, filtered.length - visible.length);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || remaining <= 0 || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + BATCH_SIZE);
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [remaining]);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#777]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${STUDIO_SHEET_TEMPLATES.length} sheets (CRM, budget...)`}
            className="w-full rounded-[9px] border border-[#262626] bg-[#141418] py-1.5 pl-8 pr-3 text-[11.5px] text-white placeholder-[#777] outline-none transition focus:border-[#22c55e]"
          />
        </div>
        <span className="shrink-0 rounded-full border border-[#262626] bg-[#141418] px-2 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
          {filtered.length}
        </span>
      </div>

      <HorizontalPillScroll ariaLabel="Sheet categories">
        {SHEET_TEMPLATE_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition ${
                active
                  ? 'border-[#22c55e] bg-[#22c55e]/20 text-white'
                  : 'border-[#262626] bg-[#18181c] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </HorizontalPillScroll>

      {filtered.length === 0 ? (
        <p className="py-6 text-center text-[11px] text-[#777]">
          No sheet templates match “{query}”.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2">
            {visible.map((tpl) => (
              <SheetPreviewCard
                key={tpl.id}
                tpl={tpl}
                onSelect={() => onSelectSheet(tpl.sheet, tpl.name)}
              />
            ))}
          </div>

          {remaining > 0 && (
            <div ref={sentinelRef} className="pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + BATCH_SIZE)}
                className="w-full cursor-pointer rounded-[9px] border border-[#262626] bg-[#18181c] py-1.5 text-[11px] font-medium text-[#d4d4d8] transition hover:border-[#22c55e]/60 hover:text-white"
              >
                Show more ({remaining} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
