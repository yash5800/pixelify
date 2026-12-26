'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ExternalLink,
  Image as ImageIcon,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export type IconScoutAsset = {
  uuid: string;
  slug: string;
  name: string;
  asset: 'icon' | 'illustration' | '3d' | 'lottie' | 'ai-image';
  contributor: string;
  preview: string;
  previewVideo?: string;
  previewAnimated?: string;
  formats: string[];
  dimensions: { width: number; height: number };
  attributionRequired: boolean;
};

type SearchResponse = { items: IconScoutAsset[]; page: number; hasMore: boolean; total: number };

function previewSource(url: string) {
  return url ? `/api/iconscout/preview?${new URLSearchParams({ url })}` : '';
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === 'string'
        ? resolve(reader.result)
        : reject(new Error('Could not read the downloaded asset.'));
    reader.onerror = () => reject(new Error('Could not read the downloaded asset.'));
    reader.readAsDataURL(blob);
  });
}

interface IconScoutLibraryProps {
  onAdd: (asset: IconScoutAsset, imageDataUrl: string) => void;
}

export default function IconScoutLibrary({ onAdd }: IconScoutLibraryProps) {
  const [stickerStyle, setStickerStyle] = useState(false);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState('');
  const [focusedAsset, setFocusedAsset] = useState<IconScoutAsset | null>(null);
  const [failedPreviews, setFailedPreviews] = useState<Set<string>>(() => new Set());

  const search = useCallback(
    async (nextQuery: string, nextPage: number, nextStickerStyle: boolean, signal: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          asset: 'icon',
          page: String(nextPage),
          sort: nextQuery ? 'relevant' : 'popular',
        });
        if (nextQuery) params.set('query', nextQuery);
        if (nextStickerStyle) params.set('style', 'sticker');
        const response = await fetch(`/api/iconscout/search?${params}`, {
          headers: { Accept: 'application/json' },
          signal,
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'IconScout search failed.');
        setFailedPreviews(new Set());
        setData(payload as SearchResponse);
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === 'AbortError') return;
        setData(null);
        setError(reason instanceof Error ? reason.message : 'IconScout search failed.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    void search(submittedQuery, page, stickerStyle, controller.signal);
    return () => controller.abort();
  }, [submittedQuery, page, stickerStyle, search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  }

  async function addToCanvas(asset: IconScoutAsset) {
    if (added.has(asset.uuid)) return;
    setAdding(asset.uuid);
    setError('');
    try {
      const response = await fetch('/api/iconscout/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'image/png, application/json' },
        body: JSON.stringify({ uuid: asset.uuid, asset: 'icon' }),
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || 'Could not add this icon.');
      }
      const imageDataUrl = await toDataUrl(await response.blob());
      onAdd(asset, imageDataUrl);
      setAdded((current) => new Set(current).add(asset.uuid));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add this icon.');
    } finally {
      setAdding(null);
    }
  }

  return (
    <section className="space-y-3">
      {/* Clean, minimal header */}
      <div className="space-y-2.5 border-b border-[#262626] pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] bg-[#0099ff]/15 text-[#66c2ff]">
              <Sparkles size={13} />
            </span>
            <h3 className="truncate text-[12.5px] font-semibold text-white">IconScout Icons</h3>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-pressed={stickerStyle}
              onClick={() => {
                setStickerStyle((value) => !value);
                setPage(1);
              }}
              className={`inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2 text-[10px] font-medium transition-colors ${
                stickerStyle
                  ? 'border-[#0099ff]/60 bg-[#0099ff]/15 text-[#66c2ff]'
                  : 'border-[#262626] bg-[#1c1c1e] text-[#a1a1aa] hover:text-white'
              }`}
            >
              Sticker
            </button>
            <a
              href="https://iconscout.com/icons"
              target="_blank"
              rel="noreferrer"
              aria-label="Open IconScout Icons"
              className="grid h-6 w-6 place-items-center rounded-[7px] border border-[#262626] bg-[#111114] text-[#888888] transition-colors hover:border-[#3f3f46] hover:text-white"
            >
              <ExternalLink size={11} />
            </a>
          </div>
        </div>

        <form onSubmit={submitSearch} className="flex gap-1.5">
          <label className="relative min-w-0 flex-1">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#71717a]"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search free icons..."
              aria-label="Search IconScout icons"
              className="studio-no-focus-ring h-8 w-full rounded-[9px] border border-[#262626] bg-[#0b0b0d] pl-8 pr-2.5 text-[11.5px] text-white outline-none transition-colors placeholder:text-[#666666] focus:border-[#0099ff]"
            />
          </label>
          <button
            type="submit"
            className="inline-flex h-8 cursor-pointer items-center rounded-[9px] bg-[#0099ff] px-2.5 text-[11px] font-semibold text-white transition hover:bg-[#0088e6] active:scale-[0.97]"
          >
            Go
          </button>
        </form>

        <div className="flex items-center justify-between text-[10px] text-[#71717a]">
          <span className="truncate">
            {submittedQuery ? (
              <>
                “<strong className="font-medium text-[#d4d4d8]">{submittedQuery}</strong>”
              </>
            ) : (
              'Popular icons'
            )}
          </span>
          <span className="shrink-0 tabular-nums">
            {data?.total ? `${data.total.toLocaleString()} free` : ''}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[10px] border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[10.5px] leading-relaxed text-rose-200"
        >
          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-2" aria-label="Loading IconScout icons">
          {Array.from({ length: 6 }, (_, index) => (
            <div
              key={index}
              className="aspect-square animate-pulse rounded-[12px] border border-[#262626] bg-[#1c1c1e]"
            />
          ))}
        </div>
      ) : data?.items.length ? (
        <div className="grid grid-cols-2 gap-2">
          {data.items.map((asset) => (
            <article
              key={asset.uuid}
              className="group overflow-hidden rounded-[12px] border border-[#262626] bg-[#16161a] transition-all hover:border-[#0099ff]/50 hover:bg-[#1c1c22]"
            >
              <button
                type="button"
                onClick={() => setFocusedAsset(asset)}
                className="grid aspect-square w-full cursor-zoom-in place-items-center bg-[#1c1c20] p-3"
                aria-label={`Preview ${asset.name}`}
              >
                {asset.preview && !failedPreviews.has(asset.uuid) ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewSource(asset.preview)}
                    alt={asset.name}
                    loading="lazy"
                    onError={() =>
                      setFailedPreviews((current) => new Set(current).add(asset.uuid))
                    }
                    className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.3)] transition-transform group-hover:scale-105"
                  />
                ) : (
                  <ImageIcon size={20} className="text-[#52525b]" />
                )}
              </button>
              <div className="space-y-1.5 p-2">
                <div className="flex items-center gap-1">
                  <span
                    className="min-w-0 flex-1 truncate text-[10.5px] font-medium text-[#e4e4e7]"
                    title={asset.name}
                  >
                    {asset.name}
                  </span>
                  {asset.attributionRequired && (
                    <BadgeCheck
                      size={10}
                      className="shrink-0 text-amber-300/80"
                      aria-label="Attribution required"
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void addToCanvas(asset)}
                  disabled={adding !== null || added.has(asset.uuid)}
                  className="inline-flex h-7 w-full cursor-pointer items-center justify-center gap-1 rounded-[8px] border border-[#303036] bg-[#1c1c20] text-[10px] font-semibold text-[#e4e4e7] transition hover:border-[#0099ff]/60 hover:bg-[#0099ff]/15 hover:text-white active:scale-[0.98] disabled:cursor-wait disabled:opacity-55"
                >
                  {adding === asset.uuid ? (
                    <LoaderCircle size={11} className="animate-spin" />
                  ) : (
                    <Plus size={11} />
                  )}
                  {adding === asset.uuid
                    ? 'Adding...'
                    : added.has(asset.uuid)
                      ? 'Added'
                      : 'Add icon'}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : !error ? (
        <div className="grid min-h-[150px] content-center justify-items-center rounded-[12px] border border-dashed border-[#262626] px-4 text-center">
          <Search size={18} className="text-[#52525b]" />
          <p className="mt-2 text-[11px] font-medium text-[#d4d4d8]">No icons found</p>
          <p className="mt-0.5 text-[10px] text-[#71717a]">Try a shorter keyword.</p>
        </div>
      ) : null}

      <div className="flex items-center justify-between border-t border-[#262626] pt-2.5 text-[10px] text-[#a1a1aa]">
        <span className="text-[#71717a]">Page {page}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPage((value) => Math.max(1, value - 1))}
            disabled={page <= 1 || loading}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] border border-[#262626] bg-[#16161a] text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-white disabled:opacity-30"
            aria-label="Previous page"
          >
            <ArrowLeft size={12} />
          </button>
          <button
            type="button"
            onClick={() => setPage((value) => value + 1)}
            disabled={!data?.hasMore || loading}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-[8px] border border-[#262626] bg-[#16161a] text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-white disabled:opacity-30"
            aria-label="Next page"
          >
            <ArrowRight size={12} />
          </button>
        </div>
      </div>

      {focusedAsset && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setFocusedAsset(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="iconscout-preview-title"
            className="relative grid w-full max-w-[580px] overflow-hidden rounded-[20px] border border-[#303036] bg-[#141416] shadow-2xl sm:grid-cols-[1fr_220px]"
          >
            <button
              type="button"
              onClick={() => setFocusedAsset(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-[#303036] bg-black/50 text-[#d4d4d8] transition-colors hover:text-white"
            >
              <X size={15} />
            </button>
            <div className="grid min-h-[240px] place-items-center bg-[#1c1c20] p-8">
              {focusedAsset.preview && !failedPreviews.has(focusedAsset.uuid) ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewSource(focusedAsset.preview)}
                  alt={focusedAsset.name}
                  className="max-h-[300px] max-w-full object-contain"
                />
              ) : (
                <ImageIcon size={28} className="text-[#52525b]" />
              )}
            </div>
            <div className="flex flex-col justify-center border-t border-[#262626] p-5 sm:border-l sm:border-t-0">
              <h4
                id="iconscout-preview-title"
                className="text-[15px] font-semibold leading-snug text-white"
              >
                {focusedAsset.name}
              </h4>
              <p className="mt-1 text-[11px] text-[#a1a1aa]">by {focusedAsset.contributor}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {focusedAsset.formats.slice(0, 4).map((format) => (
                  <span
                    key={format}
                    className="rounded-md border border-[#262626] bg-[#1c1c20] px-1.5 py-0.5 text-[9px] uppercase text-[#a1a1aa]"
                  >
                    {format}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-[#71717a]">
                {focusedAsset.attributionRequired
                  ? 'Attribution required — check the icon license before publishing. '
                  : 'Check this icon’s license before publishing. '}
                High-resolution PNG placement uses IconScout API credits.
              </p>
              <button
                type="button"
                onClick={() => void addToCanvas(focusedAsset)}
                disabled={adding !== null || added.has(focusedAsset.uuid)}
                className="mt-4 inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#0099ff] text-[11.5px] font-semibold text-white transition hover:bg-[#0088e6] disabled:opacity-50"
              >
                {adding === focusedAsset.uuid ? (
                  <LoaderCircle size={13} className="animate-spin" />
                ) : (
                  <Plus size={13} />
                )}
                {adding === focusedAsset.uuid
                  ? 'Adding...'
                  : added.has(focusedAsset.uuid)
                    ? 'Added to canvas'
                    : 'Add HD icon · 1 cr'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
