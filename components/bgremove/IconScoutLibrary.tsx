'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, ArrowRight, BadgeCheck, ExternalLink, Image as ImageIcon, LoaderCircle, Plus, Search, Sparkles, Video, X } from 'lucide-react';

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

type Kind = IconScoutAsset['asset'];
type SearchResponse = { items: IconScoutAsset[]; page: number; hasMore: boolean; total: number };

const TYPES: { id: Kind; label: string }[] = [
  { id: 'icon', label: 'Icons' },
  { id: 'illustration', label: 'Illustrations' },
  { id: '3d', label: '3D' },
  { id: 'lottie', label: 'Motion' },
  { id: 'ai-image', label: 'AI images' },
];

function previewSource(url: string) {
  return url ? `/api/iconscout/preview?${new URLSearchParams({ url })}` : '';
}

function captureMotionFrame(url: string) {
  return new Promise<string>((resolve, reject) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const cleanup = () => {
      window.clearTimeout(timeout);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('error', onError);
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
    const onReady = () => {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (!context || !canvas.width || !canvas.height) {
        cleanup();
        reject(new Error('Could not capture a frame from this motion preview.'));
        return;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const frame = canvas.toDataURL('image/png');
      cleanup();
      resolve(frame);
    };
    const onError = () => {
      cleanup();
      reject(new Error('Could not load this motion preview.'));
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('The motion preview took too long to load.'));
    }, 12_000);
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('error', onError, { once: true });
    video.src = previewSource(url);
    video.load();
  });
}

function addLabel(asset: IconScoutAsset) {
  if (asset.asset === 'lottie') return 'Add still';
  if (asset.asset === 'icon') return 'Add HD · 1 cr';
  if (asset.asset === 'illustration' || asset.asset === '3d') return 'Add HD · 5 cr';
  return 'Add HD';
}

function toDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the downloaded asset.'));
    reader.onerror = () => reject(new Error('Could not read the downloaded asset.'));
    reader.readAsDataURL(blob);
  });
}

interface IconScoutLibraryProps {
  onAdd: (asset: IconScoutAsset, imageDataUrl: string) => void;
}

export default function IconScoutLibrary({ onAdd }: IconScoutLibraryProps) {
  const [kind, setKind] = useState<Kind>('icon');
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

  const search = useCallback(async (nextKind: Kind, nextQuery: string, nextPage: number, nextStickerStyle: boolean, signal: AbortSignal) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ asset: nextKind, page: String(nextPage), sort: nextQuery ? 'relevant' : 'popular' });
      if (nextQuery) params.set('query', nextQuery);
      if (nextStickerStyle && (nextKind === 'icon' || nextKind === 'illustration')) params.set('style', 'sticker');
      const response = await fetch(`/api/iconscout/search?${params}`, { headers: { Accept: 'application/json' }, signal });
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
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void search(kind, submittedQuery, page, stickerStyle, controller.signal);
    return () => controller.abort();
  }, [kind, submittedQuery, page, stickerStyle, search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSubmittedQuery(query.trim());
  }

  async function addToCanvas(asset: IconScoutAsset) {
    if (added.has(asset.uuid)) return;
    if (asset.asset === 'lottie' && !asset.preview && !asset.previewVideo && !asset.previewAnimated) {
      setError('IconScout returned this result without a preview image. Try another asset.');
      return;
    }
    setAdding(asset.uuid);
    setError('');
    try {
      let imageDataUrl: string;
      if (asset.asset === 'lottie') {
        if (asset.preview || asset.previewAnimated) {
          const preview = asset.preview || asset.previewAnimated!;
          const response = await fetch(previewSource(preview), { headers: { Accept: 'image/png, image/jpeg, image/webp, image/gif, application/json' } });
          if (!response.ok) {
            const payload = await response.json().catch(() => ({}));
            throw new Error(payload.error || 'Could not add this motion preview.');
          }
          imageDataUrl = await toDataUrl(await response.blob());
        } else {
          imageDataUrl = await captureMotionFrame(asset.previewVideo!);
        }
      } else {
        const response = await fetch('/api/iconscout/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'image/png, application/json' },
            body: JSON.stringify({ uuid: asset.uuid, asset: asset.asset }),
          });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new Error(payload.error || 'Could not add this asset.');
        }
        imageDataUrl = await toDataUrl(await response.blob());
      }
      onAdd(asset, imageDataUrl);
      setAdded((current) => new Set(current).add(asset.uuid));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add this asset.');
    } finally {
      setAdding(null);
    }
  }

  return (
    <section className="overflow-hidden rounded-[16px] border border-[#262626] bg-[#141414]">
      <div className="border-b border-[#262626] px-3.5 pb-3 pt-3.5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-[#0099ff]/25 bg-[#0099ff]/10 text-[#66c2ff]">
              <Sparkles size={14} />
            </span>
            <div className="min-w-0">
              <div className="text-[8.5px] font-semibold uppercase tracking-[.14em] text-[#0099ff]">IconScout · free library</div>
              <h3 className="mt-0.5 truncate text-[12.5px] font-semibold tracking-[-0.02em] text-white">Find your next layer</h3>
            </div>
          </div>
          <a href="https://iconscout.com" target="_blank" rel="noreferrer" aria-label="Open IconScout" className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] border border-[#262626] bg-[#090909] text-[#888888] transition-colors hover:border-[#3a3a3a] hover:text-white">
            <ExternalLink size={12} />
          </a>
        </div>

        <div className="mb-2.5 flex flex-wrap gap-1 rounded-[11px] border border-[#262626] bg-[#090909] p-1" role="tablist" aria-label="IconScout asset type">
          {TYPES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              aria-selected={kind === entry.id}
              onClick={() => { setKind(entry.id); setStickerStyle(false); setPage(1); }}
              className={`cursor-pointer rounded-[8px] px-2 py-1 text-[10px] font-medium transition-colors ${kind === entry.id ? 'bg-white text-black' : 'text-[#999999] hover:text-white'}`}
            >{entry.label}</button>
          ))}
        </div>

        {(kind === 'icon' || kind === 'illustration') && (
          <button type="button" aria-pressed={stickerStyle} onClick={() => { setStickerStyle((value) => !value); setPage(1); }} className={`mb-2.5 inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[9.5px] font-medium transition-colors ${stickerStyle ? 'border-fuchsia-200/25 bg-fuchsia-200/10 text-fuchsia-100' : 'border-white/[0.08] bg-white/[0.025] text-white/45 hover:text-white/75'}`}>
            <Sparkles size={10} /> Sticker look {stickerStyle ? 'on' : 'off'}
          </button>
        )}

        <form onSubmit={submitSearch} className="flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Find ${kind === '3d' ? '3D assets' : kind === 'lottie' ? 'motion graphics' : kind === 'ai-image' ? 'AI images' : `${kind}s`}`}
              aria-label="Search IconScout assets"
              className="studio-no-focus-ring h-9 w-full rounded-[10px] border border-[#262626] bg-[#090909] pl-9 pr-3 text-[12px] text-white outline-none transition-colors placeholder:text-[#666666] focus:border-[#0099ff]"
            />
          </label>
          <button type="submit" className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-indigo-300/25 bg-indigo-300/[0.13] px-3 text-[10.5px] font-semibold text-indigo-100 transition-[background-color,transform] hover:bg-indigo-300/20 active:scale-[0.97]">
            Search
          </button>
        </form>
        <div className="mt-2 flex min-h-4 items-center justify-between gap-2 text-[9.5px] text-white/35">
          <span>{submittedQuery ? <>Results for <strong className="font-medium text-white/65">{submittedQuery}</strong></> : 'Popular picks, refreshed from IconScout'}</span>
          <span className="shrink-0">{data?.total ? `${data.total.toLocaleString()} free` : 'Search is free'}</span>
        </div>
      </div>

      {error && (
        <div role="alert" className="mx-3.5 mt-3 flex items-start gap-2 rounded-[11px] border border-rose-300/20 bg-rose-400/[0.08] px-3 py-2.5 text-[10.5px] leading-relaxed text-rose-100/90">
          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <div className="px-3.5 pb-3.5 pt-3">
        {loading ? (
          <div className="grid grid-cols-2 gap-2" aria-label="Loading IconScout assets">
            {Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-square animate-pulse rounded-[12px] border border-[#262626] bg-[#1c1c1c]" />)}
          </div>
        ) : data?.items.length ? (
          <div className="grid grid-cols-2 gap-2.5">
            {data.items.map((asset, index) => (
              <article key={asset.uuid} className="group relative min-w-0 overflow-hidden rounded-[15px] border border-white/[0.075] bg-[#17171d]/90 transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-indigo-200/25 hover:shadow-[0_10px_26px_rgba(0,0,0,.3)]" style={{ animationDelay: `${Math.min(index, 5) * 24}ms` }}>
                <button type="button" onClick={() => setFocusedAsset(asset)} className="block w-full cursor-zoom-in text-left" aria-label={`Preview ${asset.name}`}>
                  <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,255,255,.09),transparent_68%),linear-gradient(145deg,#25252e,#17171c)] p-4">
                    {asset.preview && !failedPreviews.has(asset.uuid) ? (
                      <img src={previewSource(asset.preview)} alt="" loading="lazy" onError={() => setFailedPreviews((current) => new Set(current).add(asset.uuid))} className="h-full w-full object-contain drop-shadow-[0_8px_13px_rgba(0,0,0,.38)]" />
                    ) : asset.previewVideo || asset.previewAnimated ? (
                      <span className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-black/20 text-white/50"><Video size={17} /></span>
                    ) : (
                      asset.preview ? <span className="text-[9px] text-white/35">Preview unavailable</span> : <ImageIcon size={24} className="text-white/25" />
                    )}
                    <span className="absolute left-2 top-2 rounded-full border border-white/10 bg-black/40 px-2 py-1 text-[8px] font-semibold uppercase tracking-[.09em] text-white/65 backdrop-blur">{asset.asset === '3d' ? '3D' : asset.asset === 'lottie' ? 'Motion' : asset.asset === 'ai-image' ? 'AI image' : asset.asset}</span>
                    <span className="absolute bottom-2 right-2 grid h-6 w-6 translate-y-1 place-items-center rounded-full border border-white/15 bg-black/50 text-white/0 opacity-0 backdrop-blur transition-[opacity,transform,color] group-hover:translate-y-0 group-hover:text-white/80 group-hover:opacity-100"><ImageIcon size={12} /></span>
                  </div>
                </button>
                <div className="px-2.5 pb-2.5 pt-2.5">
                  <div className="truncate text-[10.5px] font-semibold text-white/85" title={asset.name}>{asset.name}</div>
                  <div className="mt-1 flex min-w-0 items-center gap-1 text-[9px] text-white/40">
                    <span className="truncate">{asset.contributor}</span>
                    {asset.attributionRequired && <BadgeCheck size={10} className="shrink-0 text-amber-200/70" aria-label="Attribution required" />}
                  </div>
                  <button
                    type="button"
                    onClick={() => void addToCanvas(asset)}
                    disabled={adding !== null || added.has(asset.uuid) || (asset.asset === 'lottie' && !asset.preview && !asset.previewVideo && !asset.previewAnimated)}
                    className="mt-2.5 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-[9px] border border-indigo-200/15 bg-indigo-200/[0.07] text-[9.5px] font-semibold text-indigo-50/80 transition-[background-color,border-color,color,transform] hover:border-indigo-100/30 hover:bg-indigo-200/[0.13] hover:text-white active:scale-[0.98] disabled:cursor-wait disabled:opacity-55"
                    title={asset.asset === 'lottie' ? 'Place the motion preview as a still frame' : 'Add a high-quality PNG to the canvas; API download credits may apply'}
                  >
                    {adding === asset.uuid ? <LoaderCircle size={11} className="animate-spin" /> : asset.asset === 'lottie' ? <Video size={11} /> : <Plus size={11} />}
                    {adding === asset.uuid ? 'Adding…' : added.has(asset.uuid) ? 'Added' : addLabel(asset)}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : !error ? (
          <div className="grid min-h-[166px] content-center justify-items-center rounded-[12px] border border-dashed border-white/[0.09] px-5 text-center">
            <Search size={18} className="text-white/25" />
            <p className="mt-2 text-[11px] font-medium text-white/70">No matches this time</p>
            <p className="mt-1 text-[9.5px] text-white/40">Try a shorter phrase or another asset type.</p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-end border-t border-white/[0.07] px-3.5 py-2.5 text-[9.5px] text-white/40">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="grid h-7 w-7 place-items-center rounded-[8px] border border-white/[0.07] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-25" aria-label="Previous page"><ArrowLeft size={12} /></button>
          <span className="min-w-10 text-center tabular-nums">{page}{data?.hasMore ? ' +' : ''}</span>
          <button type="button" onClick={() => setPage((value) => value + 1)} disabled={!data?.hasMore || loading} className="grid h-7 w-7 place-items-center rounded-[8px] border border-white/[0.07] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-25" aria-label="Next page"><ArrowRight size={12} /></button>
        </div>
      </div>

      {focusedAsset && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFocusedAsset(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="iconscout-preview-title" className="relative grid w-full max-w-[650px] overflow-hidden rounded-[20px] border border-white/10 bg-[#141419] shadow-[0_30px_100px_rgba(0,0,0,.55)] sm:grid-cols-[1fr_230px]">
            <button type="button" onClick={() => setFocusedAsset(null)} aria-label="Close preview" className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-black/40 text-white/70 backdrop-blur transition-colors hover:bg-white/10 hover:text-white"><X size={15} /></button>
            <div className="grid min-h-[260px] place-items-center bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,255,255,.08),transparent_65%),linear-gradient(145deg,#202027,#17171c)] p-8">
              {focusedAsset.previewVideo ? <video src={previewSource(focusedAsset.previewVideo)} poster={focusedAsset.preview && !failedPreviews.has(focusedAsset.uuid) ? previewSource(focusedAsset.preview) : undefined} autoPlay muted loop playsInline controls preload="metadata" className="max-h-[360px] max-w-full object-contain" /> : focusedAsset.previewAnimated ? <img src={previewSource(focusedAsset.previewAnimated)} alt={focusedAsset.name} onError={() => setFailedPreviews((current) => new Set(current).add(focusedAsset.uuid))} className="max-h-[360px] max-w-full object-contain" /> : focusedAsset.preview && !failedPreviews.has(focusedAsset.uuid) ? <img src={previewSource(focusedAsset.preview)} alt={focusedAsset.name} onError={() => setFailedPreviews((current) => new Set(current).add(focusedAsset.uuid))} className="max-h-[360px] max-w-full object-contain" /> : <div className="grid justify-items-center gap-2 text-white/35"><ImageIcon size={28} /><span className="text-[10px]">Preview unavailable</span></div>}
            </div>
            <div className="flex flex-col justify-center border-t border-white/[0.07] p-5 sm:border-l sm:border-t-0">
              <span className="w-fit rounded-full border border-indigo-200/15 bg-indigo-200/[0.07] px-2 py-1 text-[9px] font-semibold uppercase tracking-[.1em] text-indigo-100/75">{focusedAsset.asset === '3d' ? '3D asset' : focusedAsset.asset === 'lottie' ? 'Motion asset' : focusedAsset.asset}</span>
              <h4 id="iconscout-preview-title" className="mt-3 text-[15px] font-semibold leading-snug text-white">{focusedAsset.name}</h4>
              <p className="mt-1 text-[10px] text-white/45">by {focusedAsset.contributor}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">{focusedAsset.formats.slice(0, 4).map((format) => <span key={format} className="rounded-md border border-white/[0.08] bg-white/[0.035] px-1.5 py-1 text-[8.5px] uppercase text-white/45">{format}</span>)}</div>
              <p className="mt-4 text-[9.5px] leading-relaxed text-white/40">{focusedAsset.attributionRequired ? 'IconScout marks this item as requiring creator credit. Check its item license before publishing. ' : 'Check this item’s license for its use and attribution terms. '}{focusedAsset.asset === 'lottie' ? 'The animation is previewed here; the canvas gets a still frame.' : 'The original PNG is added to the canvas for a sharper export.'} High-quality placement can use API download credits.</p>
              <button type="button" onClick={() => void addToCanvas(focusedAsset)} disabled={adding !== null || added.has(focusedAsset.uuid) || (focusedAsset.asset === 'lottie' && !focusedAsset.preview && !focusedAsset.previewVideo && !focusedAsset.previewAnimated)} className="mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-[10px] bg-white text-[10.5px] font-semibold text-[#111116] transition-[transform,background-color] hover:bg-indigo-100 active:scale-[0.98] disabled:opacity-55">
                {adding === focusedAsset.uuid ? <LoaderCircle size={13} className="animate-spin" /> : focusedAsset.asset === 'lottie' ? <Video size={13} /> : <Plus size={13} />}
                {adding === focusedAsset.uuid ? 'Adding to canvas…' : added.has(focusedAsset.uuid) ? 'Added to canvas' : addLabel(focusedAsset)}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
