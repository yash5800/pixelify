'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Cpu,
  Eraser,
  FolderOpen,
  FolderPlus,
  History,
  RotateCcw,
  HardDrive,
  Heart,
  Image as ImageIcon,
  Maximize2,
  MoreHorizontal,
  Palette,
  PenLine,
  Save,
  ScanFace,
  Scissors,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { StudioDepthTextPreset } from '@/lib/depthTextCatalog';
import DepthTextPreview from './DepthTextPreview';
import SignaturePad, { type SignatureResult } from '@/components/bgremove/SignaturePad';
import IconScoutLibrary, { type IconScoutAsset } from '@/components/bgremove/IconScoutLibrary';
import {
  createFolder,
  deleteFolder,
  deleteVersion,
  listFolders,
  listLocalProjects,
  listUserTemplates,
  listVersions,
  readLocalProject,
  moveProjectToFolder,
  purgeExpiredTrash,
  purgeProject,
  renameFolder,
  restoreProject,
  setProjectStarred,
  STUDIO_STORAGE_LABEL,
  trashProject,
  type LocalProjectSummary,
  type StudioFolder,
  type StudioProjectVersion,
  type UserTemplateSnapshot,
} from '@/lib/localProjects';
import type { StudioLayer, StudioUploadSummary } from '@/lib/studioTypes';
import type { StudioFormatPlatform, StudioFormatPreset } from '@/lib/studioFormats';
import HorizontalPillScroll from './HorizontalPillScroll';
import {
  buildTemplatePreviewPage,
  getTemplateAspectRatio,
  getTemplatePages,
  getTemplatePreviewCacheKey,
  getTemplatePreviewSize,
  matchesTemplateSearchTag,
  STUDIO_TEMPLATES,
  TEMPLATE_SEARCH_FILTER_OPTIONS,
  type StarterTemplateId,
} from '@/Real_Assests/templates/studioTemplates';
import { renderStudioPageThumbnail } from '@/lib/studioRenderer';
import {
  extractTemplateFields,
  type TemplateField,
} from '@/lib/templateFields';
import {
  BULK_CSV_ROW_CAP,
  parseBulkCsv,
  type BulkFillProgress,
  type BulkFillResult,
} from '@/lib/csvBulkFill';

export { STUDIO_TEMPLATES, type StarterTemplateId };

/**
 * Completed preview thumbnails, keyed by template id + width bucket, plus
 * the renders currently in flight (Task 22). Module-level so scrolling a
 * template back into view reuses its render instead of repainting canvas.
 */
const templateThumbnailCache = new Map<string, string>();
const templateThumbnailInflight = new Map<string, Promise<string | null>>();

function loadTemplateThumbnail(
  template: (typeof STUDIO_TEMPLATES)[number],
  maxSide: number
): Promise<string | null> {
  const key = getTemplatePreviewCacheKey(template.id, maxSide);
  const cached = templateThumbnailCache.get(key);
  if (cached) return Promise.resolve(cached);
  const inflight = templateThumbnailInflight.get(key);
  if (inflight) return inflight;
  const promise = (async () => {
    try {
      const size = getTemplatePreviewSize(template);
      const page = buildTemplatePreviewPage(template, size.width);
      const dataUrl = await renderStudioPageThumbnail(page, 0, 1, size.width, size.height, maxSide);
      templateThumbnailCache.set(key, dataUrl);
      return dataUrl;
    } catch {
      // Graceful degradation (Task 22): a failed render (e.g. an image layer
      // that cannot load) falls back to the template bg only — no crash and
      // no <img> element, so no broken-image icon either.
      return null;
    } finally {
      templateThumbnailInflight.delete(key);
    }
  })();
  templateThumbnailInflight.set(key, promise);
  return promise;
}

function TemplateArtwork({
  template,
  className = '',
  style,
  lazy = false,
  thumbnailMaxSide = 320,
}: {
  template: (typeof STUDIO_TEMPLATES)[number];
  className?: string;
  style?: CSSProperties;
  /** Grid cards only: defer rendering until the card nears the viewport,
   *  so a 551-template library never mounts every preview eagerly. */
  lazy?: boolean;
  /** Longest thumbnail side in px (width bucket). Grid cards use 320;
   *  the preview modal passes a larger bucket. */
  thumbnailMaxSide?: number;
}) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = useState(!lazy);
  const cacheKey = getTemplatePreviewCacheKey(template.id, thumbnailMaxSide);
  const [rendered, setRendered] = useState<{ key: string; url: string } | null>(() => {
    const cached = templateThumbnailCache.get(cacheKey);
    return cached ? { key: cacheKey, url: cached } : null;
  });
  useEffect(() => {
    if (!lazy) return;
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setMounted(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMounted(true);
          io.disconnect();
        }
      },
      { rootMargin: '320px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [lazy]);
  // Paint with the real renderer once mounted (Task 22): element paths,
  // table cells, and editor-anchored text all come from
  // renderStudioPageThumbnail instead of the former CSS approximation.
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    void loadTemplateThumbnail(template, thumbnailMaxSide).then((url) => {
      if (cancelled) return;
      setRendered(url ? { key: cacheKey, url } : null);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, mounted, template, thumbnailMaxSide]);
  // object-contain: grid containers are a fixed 4:3 for every ratio, so
  // cover would crop tall/wide artwork; contain shows the full design over
  // the template bg. In the modal the container already matches the
  // template aspect, where contain and cover coincide.
  const thumbnail = rendered?.key === cacheKey ? rendered.url : null;
  return <span ref={hostRef} className={`relative isolate block overflow-hidden ${className}`} style={{ background: template.bg, color: template.ink, ...style }}>
    {thumbnail && (
      <img src={thumbnail} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
    )}
  </span>;
}

/**
 * Thumbnail for a saved user template ("My templates", Item 2). The
 * stored snapshot pages are already StudioPages — unlike the library's
 * StudioTemplateDefinitions they need no buildTemplatePreviewPage
 * adapter — so the real renderer paints page 1 directly. A failed
 * render (e.g. a blanked blob-only image) falls back to the plain
 * surface with no broken-image icon, mirroring TemplateArtwork.
 */
function UserTemplateArtwork({ summary }: { summary: LocalProjectSummary }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const payload = await readLocalProject<UserTemplateSnapshot>(summary.id);
        const page = payload?.state.pages?.[0];
        if (!page || cancelled) return;
        const dataUrl = await renderStudioPageThumbnail(
          page,
          0,
          payload.state.pages.length,
          payload.state.width || summary.width || 1080,
          payload.state.height || summary.height || 1080,
          320
        );
        if (!cancelled) setUrl(dataUrl);
      } catch {
        // Keep the plain surface fallback.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [summary.id, summary.width, summary.height]);
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-[10px] bg-[#090909]">
      {url && (
        <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />
      )}
    </span>
  );
}

const TEMPLATE_FILTER_PILLS: { id: string; label: string; platform?: StudioFormatPlatform }[] = [
  { id: 'for-format', label: 'For this format' },
  { id: 'All', label: 'All' },
  { id: 'Motion & Video', label: 'Motion' },
  { id: 'docs', label: 'Docs', platform: 'docs' },
  { id: 'instagram', label: 'Instagram', platform: 'instagram' },
  { id: 'youtube', label: 'YouTube', platform: 'youtube' },
  { id: 'facebook', label: 'Facebook', platform: 'facebook' },
  { id: 'whatsapp', label: 'WhatsApp', platform: 'whatsapp' },
  { id: 'x', label: 'X', platform: 'x' },
  { id: 'pinterest', label: 'Pinterest', platform: 'pinterest' },
  { id: 'linkedin', label: 'LinkedIn', platform: 'linkedin' },
  { id: 'presentation', label: 'Slides', platform: 'presentation' },
  { id: 'resume', label: 'Resume', platform: 'resume' },
  // Converted Canvix categories (matched against `category` below).
  { id: 'social', label: 'Social' },
  { id: 'print', label: 'Print' },
  { id: 'document', label: 'Document' },
  { id: 'thumbnail', label: 'Thumbnail' },
  { id: 'logo', label: 'Logo' },
  { id: 'Favorites', label: 'Favorites' },
  { id: 'Recent', label: 'Recent' },
];

export function TemplatesDrawer({
  query,
  activeFormat,
  docMode,
  onQueryChange,
  onApplyTemplate,
  onBulkFillTemplate,
  onApplyUserTemplate,
}: {
  query: string;
  activeFormat?: StudioFormatPreset | null;
  docMode?: 'auto' | null;
  onQueryChange: (q: string) => void;
  onApplyTemplate: (templateId: StarterTemplateId) => void;
  onBulkFillTemplate?: (templateId: StarterTemplateId) => void;
  /** Apply a saved user template by its local-project id (Item 2). */
  onApplyUserTemplate?: (templateId: string) => void;
}) {
  const hasContext = Boolean(activeFormat || docMode === 'auto');
  const matchesContext = (t: (typeof STUDIO_TEMPLATES)[number]) => {
    if (docMode === 'auto') return t.ratio === 'doc' || Boolean(t.platforms?.includes('docs'));
    if (!activeFormat) return true;
    const platMatch = Boolean(t.platforms?.includes(activeFormat.platform));
    const ratioMatch = t.ratio === activeFormat.ratio;
    return platMatch || ratioMatch;
  };
  const formatMatchCount = useMemo(() => {
    if (!hasContext) return 0;
    return STUDIO_TEMPLATES.filter((t) => {
      if (docMode === 'auto') return t.ratio === 'doc' || Boolean(t.platforms?.includes('docs'));
      if (!activeFormat) return true;
      return Boolean(t.platforms?.includes(activeFormat.platform)) || t.ratio === activeFormat.ratio;
    }).length;
  }, [activeFormat, docMode, hasContext]);
  const hasMatchingContext = hasContext && formatMatchCount > 0;
  const [filterId, setFilterId] = useState<string>(hasMatchingContext ? 'for-format' : 'All');
  const [searchTagFilter, setSearchTagFilter] = useState<string>('all');
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [infoCardId, setInfoCardId] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [userTemplates, setUserTemplates] = useState<LocalProjectSummary[]>([]);
  const searchDropdownRef = useRef<HTMLDivElement>(null);
  const infoPopoverRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [filterId, searchTagFilter, query]);

  useEffect(() => {
    setFilterId(hasMatchingContext ? 'for-format' : 'All');
  }, [activeFormat?.id, docMode, hasMatchingContext]);

  useEffect(() => {
    try {
      setFavorites(JSON.parse(localStorage.getItem('pixelify.studio.template_favorites') || '[]'));
      setRecent(JSON.parse(localStorage.getItem('pixelify.studio.template_recent') || '[]'));
    } catch { /* local template preferences are optional */ }
  }, []);

  // Saved user templates ("My templates", Item 2): the drawer remounts
  // each time the Templates tab opens, so a fresh list picks up anything
  // saved since the last open. Mount-only (via ref) — the apply prop is
  // an inline callback whose identity changes every editor render.
  const applyUserTemplateRef = useRef(onApplyUserTemplate);
  applyUserTemplateRef.current = onApplyUserTemplate;
  useEffect(() => {
    if (!applyUserTemplateRef.current) return;
    let cancelled = false;
    void listUserTemplates()
      .then((list) => {
        if (!cancelled) setUserTemplates(list);
      })
      .catch(() => {
        // Section simply stays hidden when storage is unavailable.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!searchDropdownOpen && !infoCardId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (searchDropdownOpen && !searchDropdownRef.current?.contains(target)) {
        setSearchDropdownOpen(false);
      }
      if (infoCardId && !infoPopoverRef.current?.contains(target)) {
        setInfoCardId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchDropdownOpen(false);
        setInfoCardId(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [infoCardId, searchDropdownOpen]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const selectedPill = TEMPLATE_FILTER_PILLS.find((p) => p.id === filterId);
    const list = STUDIO_TEMPLATES.filter((t) => {
      const matchesQuery =
        !needle ||
        [t.title, t.headline, t.category, ...(t.tags || []), ...(t.platforms || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(needle);
      if (!matchesQuery) return false;
      if (!matchesTemplateSearchTag(t, searchTagFilter)) return false;
      if (filterId === 'All') return true;
      if (filterId === 'Favorites') return favorites.includes(t.id);
      if (filterId === 'Recent') return recent.includes(t.id);
      if (filterId === 'for-format') return matchesContext(t);
      if (selectedPill?.platform) return Boolean(t.platforms?.includes(selectedPill.platform));
      return t.category === filterId;
    });

    if (filterId === 'for-format' && activeFormat) {
      return [...list].sort((a, b) => {
        const aExact = Number(Boolean(a.platforms?.includes(activeFormat.platform)) && a.ratio === activeFormat.ratio);
        const bExact = Number(Boolean(b.platforms?.includes(activeFormat.platform)) && b.ratio === activeFormat.ratio);
        if (aExact !== bExact) return bExact - aExact;
        const aPlat = Number(Boolean(a.platforms?.includes(activeFormat.platform)));
        const bPlat = Number(Boolean(b.platforms?.includes(activeFormat.platform)));
        return bPlat - aPlat;
      });
    }
    return list;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFormat, docMode, favorites, filterId, query, recent, searchTagFilter]);

  const visibleUserTemplates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle
      ? userTemplates.filter((t) => t.name.toLowerCase().includes(needle))
      : userTemplates;
  }, [query, userTemplates]);

  const preview = previewId ? STUDIO_TEMPLATES.find((t) => t.id === previewId) : null;
  const previewAspect = preview ? getTemplateAspectRatio(preview.ratio) : null;
  const previewSmartFields = preview
    ? extractTemplateFields(getTemplatePages(preview).flatMap((page) => page.layers), preview.fields)
    : [];
  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((v) => v !== id) : [id, ...favorites];
    setFavorites(next);
    try { localStorage.setItem('pixelify.studio.template_favorites', JSON.stringify(next)); } catch { /* optional */ }
  };
  const applyTemplate = (id: StarterTemplateId) => {
    const next = [id, ...recent.filter((v) => v !== id)].slice(0, 12);
    setRecent(next);
    try { localStorage.setItem('pixelify.studio.template_recent', JSON.stringify(next)); } catch { /* optional */ }
    onApplyTemplate(id);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-3.5">
        <div ref={searchDropdownRef} className="relative">
          <div className="flex items-center gap-1.5">
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 transition-colors focus-within:border-[#f0c142]">
              <Search size={14} className="shrink-0 text-[#999999]" />
              <input
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Search YouTube outro card"
                className="studio-no-focus-ring min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#666666]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => onQueryChange('')}
                  aria-label="Clear template search"
                  className="studio-no-focus-ring grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#999999] transition-colors hover:text-white"
                >
                  <X size={13} />
                </button>
              )}
            </label>
            <button
              type="button"
              onClick={() => setSearchDropdownOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={searchDropdownOpen}
              aria-label="Filter templates by type"
              className={`studio-no-focus-ring flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border px-2.5 text-[11.5px] font-medium transition-colors ${
                searchTagFilter !== 'all' || searchDropdownOpen
                  ? 'border-[#f0c142] bg-[#f0c142]/15 text-[#f0c142]'
                  : 'border-[#262626] bg-[#1c1c1c] text-white hover:border-[#f0c142]/60 hover:bg-[#262626]'
              }`}
            >
              <SlidersHorizontal size={13} className="shrink-0" />
              <span className="max-w-[58px] truncate">
                {searchTagFilter === 'all' ? 'Filter' : searchTagFilter}
              </span>
              <ChevronDown
                size={12}
                className={`shrink-0 opacity-75 transition-transform duration-150 ${
                  searchDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>
          {searchDropdownOpen && (
            <div
              role="listbox"
              aria-label="Template type filters"
              className="studio-popover origin-top-right absolute right-0 top-[calc(100%+6px)] z-30 w-40 rounded-[12px] border border-[#303036] bg-[#16161a] p-1"
            >
              <button
                type="button"
                role="option"
                aria-selected={searchTagFilter === 'all'}
                onClick={() => {
                  setSearchTagFilter('all');
                  setSearchDropdownOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                  searchTagFilter === 'all'
                    ? 'bg-[#1c1c1c] font-medium text-white'
                    : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
                }`}
              >
                <span>All types</span>
                {searchTagFilter === 'all' && <Check size={12} className="text-[#0099ff]" />}
              </button>
              {TEMPLATE_SEARCH_FILTER_OPTIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  role="option"
                  aria-selected={searchTagFilter === tag}
                  onClick={() => {
                    setSearchTagFilter((cur) => (cur === tag ? 'all' : tag));
                    setSearchDropdownOpen(false);
                  }}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[12px] transition-colors ${
                    searchTagFilter === tag
                      ? 'bg-[#1c1c1c] font-medium text-white'
                      : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
                  }`}
                >
                  <span>{tag}</span>
                  {searchTagFilter === tag && <Check size={12} className="text-[#0099ff]" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <HorizontalPillScroll
          ariaLabel="Template categories"
          className="mt-2.5"
          arrowVariant="plain"
          stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {TEMPLATE_FILTER_PILLS.filter((p) => p.id !== 'for-format' || hasMatchingContext).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilterId(item.id)}
              aria-pressed={filterId === item.id}
              className={`inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors active:scale-[0.98] ${
                filterId === item.id
                  ? 'bg-[#f0c142] font-semibold text-[#0a0a0a]'
                  : 'bg-[#1b1b20] text-[#b4b4bc] hover:bg-[#26262d] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </HorizontalPillScroll>
      </div>
      <div ref={scrollContainerRef} className="studio-templates-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5">
        {onApplyUserTemplate && visibleUserTemplates.length > 0 && searchTagFilter === 'all' && (filterId === 'All' || filterId === 'for-format') && (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#999999]">My templates</p>
            <div className="grid grid-cols-2 gap-2.5">
              {visibleUserTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-[15px] border border-[#262626] bg-[#141414] p-2 text-left transition-colors duration-150 hover:border-[#3a3a3a]"
                >
                  <button
                    type="button"
                    onClick={() => onApplyUserTemplate(tpl.id)}
                    aria-label={`Apply template ${tpl.name}`}
                    className="block w-full cursor-pointer overflow-hidden rounded-[10px] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff]"
                  >
                    <UserTemplateArtwork summary={tpl} />
                  </button>
                  <span
                    className="mt-1.5 block truncate text-[12.5px] font-medium tracking-[-0.01em] text-white"
                    title={tpl.name}
                  >
                    {tpl.name}
                  </span>
                  <span className="block text-[11px] text-[#999999]">
                    {tpl.pageCount ?? 1} page{(tpl.pageCount ?? 1) === 1 ? '' : 's'}
                    {tpl.width && tpl.height ? ` · ${tpl.width}×${tpl.height}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => onApplyUserTemplate(tpl.id)}
                    className="mt-2 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full bg-[#f0c142] px-4 text-[12px] font-semibold text-black transition duration-150 hover:brightness-110 active:scale-[0.98]"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
        {recent.length > 0 && !query && searchTagFilter === 'all' && filterId === 'All' && (
          <>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8c8c96]">Recently used</p>
            <div className="flex flex-wrap gap-1.5">
              {recent.slice(0, 4).map((id) => {
                const item = STUDIO_TEMPLATES.find((t) => t.id === id);
                return item ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => applyTemplate(item.id)}
                    className="rounded-full border border-[#303038] px-2.5 py-1 text-[11px] text-[#d4d4dc] hover:border-[#3b82f6] hover:text-white"
                  >
                    {item.title}
                  </button>
                ) : null;
              })}
            </div>
          </>
        )}
        <div className="flex items-center justify-between text-[12px] font-medium text-[#b4b4bc]">
          <span>
            {filterId === 'for-format'
              ? docMode === 'auto'
                ? 'Doc templates'
                : 'For this format'
              : TEMPLATE_FILTER_PILLS.find((p) => p.id === filterId)?.label || 'Browse'}
          </span>
          <span className="tabular-nums text-[#7c7c88]">{filtered.length}</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {filtered.map((tpl, idx) => {
            const isInfoOpen = infoCardId === tpl.id;
            const isRightCol = idx % 2 === 1;
            return (
              <div
                key={tpl.id}
                className={`group relative rounded-[12px] border-[1.5px] bg-[#1e1f24] p-1.5 text-left transition-[border-color,background-color,box-shadow] duration-150 ${
                  isInfoOpen
                    ? 'border-[#3b82f6] bg-[#25272e] shadow-[0_0_0_1px_rgba(59,130,246,0.45)]'
                    : 'border-[#2c2c34] hover:border-[#3b82f6] hover:bg-[#25272e] hover:shadow-[0_0_0_1px_rgba(59,130,246,0.45),0_8px_20px_rgba(0,0,0,0.45)]'
                }`}
              >
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => applyTemplate(tpl.id)}
                    aria-label={`Apply ${tpl.title}`}
                    className="block w-full cursor-pointer overflow-hidden rounded-[8px] text-left focus-visible:outline-none"
                  >
                    <TemplateArtwork template={tpl} lazy className="aspect-[4/3] rounded-[8px]" />
                  </button>
                  <div ref={isInfoOpen ? infoPopoverRef : undefined}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInfoCardId((cur) => (cur === tpl.id ? null : tpl.id));
                      }}
                      aria-label={`Template details for ${tpl.title}`}
                      aria-expanded={isInfoOpen}
                      title="Template info"
                      className={`absolute right-1.5 top-1.5 z-10 grid h-6 w-6 cursor-pointer place-items-center rounded-md bg-black/70 text-white backdrop-blur-sm transition-opacity duration-150 hover:bg-black/90 ${
                        isInfoOpen
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                      }`}
                    >
                      <MoreHorizontal size={13} />
                    </button>
                    {isInfoOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`studio-popover absolute top-8 z-30 w-52 rounded-[11px] border border-[#34343f] bg-[#17171c] p-2.5 text-left ${
                          isRightCol ? 'right-1.5 origin-top-right' : 'left-1.5 origin-top-left'
                        }`}
                      >
                        <p className="text-[12px] font-semibold leading-snug text-white">
                          {tpl.title}
                        </p>
                        <p className="mt-1 text-[11px] text-[#9c9ca8]">
                          Ratio: <span className="font-medium text-[#e4e4ea]">{tpl.ratio || '1:1'}</span>
                          {tpl.category ? ` · ${tpl.category}` : ''}
                        </p>
                        {tpl.platforms && tpl.platforms.length > 0 && (
                          <p className="mt-0.5 text-[10.5px] capitalize text-[#8c8c98]">
                            Formats: {tpl.platforms.join(', ')}
                          </p>
                        )}
                        {tpl.degraded?.length ? (
                          <p className="mt-1 text-[10.5px] leading-relaxed text-[#999999]">
                            Some elements were simplified: {tpl.degraded.join(', ')} arrive as editable placeholders.
                          </p>
                        ) : null}
                        {tpl.tags && tpl.tags.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {tpl.tags.slice(0, 6).map((tag) => (
                              <span
                                key={tag}
                                className="rounded-md border border-[#2c2c35] bg-[#222229] px-1.5 py-0.5 text-[10px] text-[#c8c8d2]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <span className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                  <span className="block truncate text-[12.5px] font-medium tracking-[-0.01em] text-[#f4f4f6]" title={tpl.title}>
                    {tpl.title}
                  </span>
                  <span className="flex shrink-0 items-center">
                    <button
                      type="button"
                      onClick={() => setPreviewId(tpl.id)}
                      aria-label={`Preview ${tpl.title}`}
                      title="Preview"
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#9c9ca8] transition-colors hover:bg-[#32343e] hover:text-white"
                    >
                      <Maximize2 size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.id)}
                      aria-label={favorites.includes(tpl.id) ? `Remove ${tpl.title} from favorites` : `Favorite ${tpl.title}`}
                      aria-pressed={favorites.includes(tpl.id)}
                      title="Favorite"
                      className={`grid h-6 w-6 cursor-pointer place-items-center rounded transition-colors hover:bg-[#32343e] ${favorites.includes(tpl.id) ? 'text-pink-400' : 'text-[#9c9ca8] hover:text-white'}`}
                    >
                      <Heart size={12} fill={favorites.includes(tpl.id) ? 'currentColor' : 'none'} />
                    </button>
                  </span>
                </span>
              </div>
            );
          })}
        </div>
        {filtered.length > 0 && (
          <p className="rounded-[10px] border border-dashed border-[#262626] bg-[#141414] px-3 py-3 text-center text-[11.5px] leading-relaxed text-[#999999]">
            More templates are coming soon — we&apos;re adding new designs regularly.
          </p>
        )}
        {filtered.length === 0 && <p className="py-8 text-center text-[12.5px] text-[#999999]">No templates match this search.</p>}
      </div>
      {preview && previewAspect && (
        <div
          className="fixed inset-0 z-[120] grid place-items-center bg-black/80 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewId(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${preview.title} preview`}
            className="studio-modal w-full max-w-[680px] rounded-[20px] border border-[#262626] bg-[#141414] p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-[14px] font-semibold text-white">{preview.title}</h3>
                <p className="text-[11.5px] text-[#999999]">
                  {preview.category || 'Studio template'} · {preview.ratio || '1:1'}
                  {preview.additionalPages?.length
                    ? ` · ${1 + preview.additionalPages.length} pages`
                    : ''}
                </p>
                {preview.degraded?.length ? (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#999999]">
                    Simplified elements: {preview.degraded.join(', ')} arrive as editable placeholders.
                  </p>
                ) : null}
                {previewSmartFields.length > 0 && (
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#999999]">
                    Fillable template — fields: {previewSmartFields.map((f) => f.label).join(', ')}. Applying opens a fill form first.
                  </p>
                )}
                {previewSmartFields.length > 0 && onBulkFillTemplate && (
                  <button
                    type="button"
                    onClick={() => {
                      const templateId = preview.id;
                      setPreviewId(null);
                      onBulkFillTemplate(templateId);
                    }}
                    className="mt-2.5 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40"
                  >
                    <Upload size={13} />
                    <span>Bulk fill from CSV</span>
                  </button>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewId(null);
                    applyTemplate(preview.id);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]"
                >
                  Use template
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewId(null)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors hover:border-white/40"
                >
                  Close
                </button>
              </div>
            </div>
            <div className="flex max-h-[70vh] w-full items-center justify-center overflow-hidden rounded-[15px] bg-[#090909] p-2">
              <TemplateArtwork
                template={preview}
                thumbnailMaxSide={720}
                className="rounded-lg shadow-lg"
                style={{
                  aspectRatio: `${previewAspect.w} / ${previewAspect.h}`,
                  width: `min(100%, calc(66vh * ${(previewAspect.w / previewAspect.h).toFixed(4)}))`,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Smart-template fill form (Task 6): shown instead of applying a
 * template whose layers carry `{{key}}` markers directly. Apply
 * hands the entered (non-blank) values to the caller, which fills
 * a deep copy of the template layers — the stored template
 * definition is never written back. Blank fields leave their
 * markers visible on the applied copy.
 */
export function TemplateFillDialog({
  template,
  fields,
  onCancel,
  onApply,
}: {
  template: (typeof STUDIO_TEMPLATES)[number];
  fields: TemplateField[];
  onCancel: () => void;
  onApply: (values: Record<string, string>) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-fill-title"
        className="studio-modal flex max-h-[85vh] w-full max-w-[440px] flex-col rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          const filled: Record<string, string> = {};
          for (const field of fields) {
            const value = values[field.key];
            if (value !== undefined && value !== '') filled[field.key] = value;
          }
          onApply(filled);
        }}
      >
        <h3 id="template-fill-title" className="truncate text-[14px] font-semibold text-white">
          {template.title}
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-[#999999]">
          Add your details, then apply. Fields left blank keep their placeholders.
        </p>
        <div className="mt-4 min-h-0 space-y-3.5 overflow-y-auto">
          {fields.map((field, index) => (
            <label key={field.key} className="block" htmlFor={`template-fill-${field.key}`}>
              <span className="block text-[12px] font-medium text-white">{field.label}</span>
              <input
                id={`template-fill-${field.key}`}
                type="text"
                autoFocus={index === 0}
                value={values[field.key] ?? ''}
                placeholder={field.example || field.label}
                onChange={(e) =>
                  setValues((cur) => ({ ...cur, [field.key]: e.target.value }))
                }
                className="mt-1.5 h-11 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[13px] text-white outline-none transition-colors duration-150 placeholder:text-[#666666] focus:border-[#0099ff]"
              />
            </label>
          ))}
        </div>
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98]"
          >
            Apply
          </button>
        </div>
      </form>
    </div>
  );
}

/** Controls handed to the caller's bulk-fill runner (Task 7). */
export interface BulkFillRunControls {
  onProgress: (progress: BulkFillProgress) => void;
  shouldCancel: () => boolean;
  /** Original CSV data-row number per parsed row (parallel to rows). */
  rowNumbers?: readonly number[];
}

/**
 * CSV bulk-fill dialog (Task 7): pick a CSV whose headers provide
 * every field key, preview valid rows + per-row errors (hard header
 * errors block the run), then create one project per row — max
 * BULK_CSV_ROW_CAP (100), saved sequentially. Cancelling mid-run
 * keeps the projects already created; the summary says so.
 */
export function BulkFillDialog({
  template,
  fields,
  onClose,
  onRunBulkFill,
}: {
  template: (typeof STUDIO_TEMPLATES)[number];
  fields: TemplateField[];
  onClose: () => void;
  onRunBulkFill: (
    rows: Record<string, string>[],
    controls: BulkFillRunControls
  ) => Promise<BulkFillResult>;
}) {
  const [fileName, setFileName] = useState('');
  const [parsed, setParsed] = useState<ReturnType<typeof parseBulkCsv> | null>(null);
  const [hardError, setHardError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BulkFillProgress | null>(null);
  const [result, setResult] = useState<BulkFillResult | null>(null);
  const cancelRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const requestCancelOrClose = () => {
    if (running) cancelRef.current = true;
    else onClose();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestCancelOrClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
    // requestCancelOrClose reads current running/close state via refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, onClose]);

  const handleFile = async (file: File) => {
    setFileName(file.name);
    setHardError(null);
    setResult(null);
    setProgress(null);
    setParsed(null);
    try {
      const text = await file.text();
      setParsed(parseBulkCsv(text, fields));
    } catch (error) {
      setHardError(error instanceof Error ? error.message : 'Could not read that CSV file.');
    }
  };

  const handleStart = async () => {
    if (!parsed || parsed.rows.length === 0 || running) return;
    cancelRef.current = false;
    setRunning(true);
    setResult(null);
    setProgress(null);
    try {
      const outcome = await onRunBulkFill(parsed.rows, {
        onProgress: (next) => setProgress(next),
        shouldCancel: () => cancelRef.current,
        rowNumbers: parsed.rowNumbers,
      });
      setResult(outcome);
    } catch (error) {
      setHardError(error instanceof Error ? error.message : 'Bulk fill could not finish.');
    } finally {
      setRunning(false);
    }
  };

  const progressPct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestCancelOrClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-fill-title"
        className="studio-modal flex max-h-[85vh] w-full max-w-[480px] flex-col rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-2xl"
      >
        <h3 id="bulk-fill-title" className="truncate text-[14px] font-semibold text-white">
          Bulk fill from CSV — {template.title}
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-[#999999]">
          Creates one project per row (up to {BULK_CSV_ROW_CAP}). Projects already created stay saved if you cancel.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          aria-label="Choose a CSV file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleFile(file);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={running}
          onClick={() => fileInputRef.current?.click()}
          className="mt-4 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40 disabled:opacity-50"
        >
          <Upload size={14} />
          <span className="max-w-full truncate">{fileName || 'Choose CSV file'}</span>
        </button>
        <p className="mt-2 text-[11px] leading-relaxed text-[#999999]">
          Headers needed: <span className="text-[#cccccc]">{fields.map((f) => f.key).join(', ')}</span>
        </p>

        {hardError && (
          <p className="mt-3 rounded-[10px] border border-[#ff5577]/40 bg-[#ff5577]/10 px-3 py-2.5 text-[11.5px] leading-relaxed text-[#ff9bb0]" role="alert">
            {hardError}
          </p>
        )}

        {parsed && (
          <div className="mt-3 min-h-0">
            <p className="text-[12px] leading-relaxed text-white">
              {parsed.rows.length} valid row{parsed.rows.length === 1 ? '' : 's'} ready
              {parsed.truncated ? ` — truncated at the ${BULK_CSV_ROW_CAP}-row cap; extra rows are skipped` : ''}
              {parsed.errors.length ? ` · ${parsed.errors.length} row${parsed.errors.length === 1 ? '' : 's'} skipped` : ''}
            </p>
            {parsed.errors.length > 0 && (
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-[10px] border border-[#262626] bg-[#090909] p-2.5 text-[11px] leading-relaxed text-[#999999]">
                {parsed.errors.map((error) => (
                  <li key={`${error.row}-${error.message}`}>
                    <span className="font-medium text-[#cccccc]">Row {error.row}:</span> {error.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {running && (
          <div className="mt-4">
            <p className="text-[12px] text-[#999999]" aria-live="polite">
              Creating projects… {progress ? `${progress.done} of ${progress.total}` : ''}
            </p>
            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#090909]">
              <span
                className="block h-full rounded-full bg-white transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </span>
          </div>
        )}

        {result && !running && (
          <div className="mt-4 rounded-[10px] border border-[#262626] bg-[#090909] p-3 text-[12px] leading-relaxed text-[#999999]" aria-live="polite">
            <p className="text-white">
              Created {result.created} project{result.created === 1 ? '' : 's'}
              {result.failed.length ? ` · ${result.failed.length} failed` : ''}
              {result.cancelled ? ' · cancelled' : ''}
            </p>
            {result.cancelled && (
              <p className="mt-1">Cancelled — the {result.created} already-created project{result.created === 1 ? '' : 's'} remain in Projects.</p>
            )}
            {result.failed.length > 0 && (
              <ul className="mt-1.5 space-y-1">
                {result.failed.map((failure) => (
                  <li key={`${failure.row}-${failure.message}`}>
                    <span className="font-medium text-[#cccccc]">Row {failure.row}:</span> {failure.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={requestCancelOrClose}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40"
          >
            {running ? 'Cancel bulk fill' : 'Close'}
          </button>
          {result && !running ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98]"
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              disabled={!parsed || parsed.rows.length === 0 || running}
              onClick={() => void handleStart()}
              className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? 'Creating…' : 'Create projects'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Save-as-template name dialog (Task 7): the File menu entry hands
 * the trimmed name to the caller, which stores a page snapshot via
 * saveAsUserTemplate in lib/localProjects.
 */
export function SaveAsTemplateDialog({
  initialName,
  onCancel,
  onSave,
}: {
  initialName: string;
  onCancel: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(initialName.trim());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-as-template-title"
        className="studio-modal flex w-full max-w-[440px] flex-col rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = name.trim();
          if (trimmed) onSave(trimmed);
        }}
      >
        <h3 id="save-as-template-title" className="text-[14px] font-semibold text-white">
          Save as template
        </h3>
        <p className="mt-1 text-[12px] leading-relaxed text-[#999999]">
          Stores a snapshot of the current pages on this device — apply it later from Templates → My templates.
          Images kept in your uploads library or at a saved web address are reused; images that only exist as
          temporary in-memory copies will be left blank in the template.
        </p>
        <label className="mt-4 block" htmlFor="save-as-template-name">
          <span className="block text-[12px] font-medium text-white">Template name</span>
          <input
            id="save-as-template-name"
            type="text"
            autoFocus
            value={name}
            placeholder="My template"
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[13px] text-white outline-none transition-colors duration-150 placeholder:text-[#666666] focus:border-[#0099ff]"
          />
        </label>
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save template
          </button>
        </div>
      </form>
    </div>
  );
}

export function UploadsDrawer({
  uploads,
  onTriggerUpload,
  onInsertUpload,
  onDeleteUpload,
}: {
  uploads: StudioUploadSummary[];
  onTriggerUpload: () => void;
  onInsertUpload: (upload: StudioUploadSummary) => void;
  onDeleteUpload: (id: string) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Uploads</h2>
        <button
          type="button"
          onClick={onTriggerUpload}
          className="mt-3 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[12.5px] font-semibold text-black transition hover:bg-white/90"
        >
          <Upload size={14} />
          <span>Upload files</span>
        </button>
        <p className="mt-2 text-[10.5px] text-[#777777]">
          PNG, JPEG, WebP, AVIF · Stored locally on this device.
        </p>
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {uploads.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#141414] p-6 text-center">
            <ImageIcon size={24} className="mx-auto mb-2 text-[#555555]" />
            <p className="text-[12px] font-medium text-white">No uploaded images yet</p>
            <p className="mt-1 text-[11px] text-[#777777]">
              Uploaded images appear here so you can reuse or delete them anytime.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {uploads.map((upload) => (
              <div
                key={upload.id}
                className="group relative overflow-hidden rounded-[12px] border border-[#262626] bg-[#1c1c1c]"
              >
                <button
                  type="button"
                  draggable={Boolean(upload.url)}
                  onDragStart={(e) => {
                    if (!upload.url) return;
                    e.dataTransfer.effectAllowed = 'copy';
                    e.dataTransfer.setData('application/x-pixelify-image', upload.url);
                  }}
                  onClick={() => onInsertUpload(upload)}
                  className="block aspect-square w-full cursor-pointer overflow-hidden bg-[#090909]"
                  title={`Click to add or drag ${upload.name} onto a frame/mockup`}
                >
                  {upload.url && (
                    <img
                      src={upload.url}
                      alt={upload.name}
                      className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                    />
                  )}
                </button>
                <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                  <span className="truncate text-[10px] text-[#cccccc]" title={upload.name}>
                    {upload.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteUpload(upload.id)}
                    aria-label={`Delete uploaded image ${upload.name}`}
                    title="Delete upload"
                    className="grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded text-[#888888] hover:bg-[#ff5577]/20 hover:text-[#ff5577]"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Version history dialog (Task 17): labelled manual snapshots plus
 * automatic snapshots (oldest autos pruned at the 30/version cap in
 * lib/localProjects). Restore is handled by the editor: it auto-versions
 * the current state first, then writes the restored state back through
 * saveLocalProject, so a restore never destroys the pre-restore design.
 */
export function VersionHistoryDialog({
  project,
  onClose,
  onSaveSnapshot,
  onRestoreVersion,
}: {
  project: LocalProjectSummary;
  onClose: () => void;
  onSaveSnapshot?: (projectId: string, label: string) => Promise<void>;
  onRestoreVersion?: (projectId: string, version: StudioProjectVersion) => Promise<void>;
}) {
  const [versions, setVersions] = useState<StudioProjectVersion[]>([]);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [confirmDeleteVersionId, setConfirmDeleteVersionId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    setVersions(await listVersions(project.id));
  };
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setNotice('');
    try {
      await action();
      await refresh();
      setNotice(done);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Version action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="version-history-title"
        className="studio-modal flex max-h-[85vh] w-full max-w-[480px] flex-col rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="version-history-title" className="truncate text-[14px] font-semibold text-white">
              Version history
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#999999]">{project.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close version history"
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none"
          >
            <X size={16} />
          </button>
        </div>

        {onSaveSnapshot && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const clean = label.trim();
              if (!clean || busy) return;
              setLabel('');
              void run(() => onSaveSnapshot(project.id, clean), 'Snapshot saved.');
            }}
          >
            <label className="sr-only" htmlFor="version-snapshot-label">Snapshot label</label>
            <input
              id="version-snapshot-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label this snapshot"
              disabled={busy}
              className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[13px] text-white outline-none transition-colors duration-150 placeholder:text-[#666666] focus:border-[#0099ff] motion-reduce:transition-none"
            />
            <button
              type="submit"
              disabled={busy || !label.trim()}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full bg-white px-4 text-[12px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
            >
              Save snapshot
            </button>
          </form>
        )}

        {notice && (
          <p className="mt-3 text-[11.5px] leading-relaxed text-[#999999]" role="status">{notice}</p>
        )}

        <div className="studio-hover-scroll mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">
          {versions.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[#262626] bg-[#090909] px-3 py-4 text-center text-[12px] text-[#999999]">
              No snapshots yet. Save one above, or keep editing — automatic snapshots are kept while you work.
            </p>
          ) : (
            versions.map((version) => (
              <div key={version.id} className="rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-[12.5px] font-medium text-white">{version.label}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                      version.manual ? 'bg-white text-black' : 'bg-[#090909] text-[#999999]'
                    }`}
                  >
                    {version.manual ? 'Manual' : 'Auto'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#999999]">
                  {new Date(version.createdAt).toLocaleString()}
                </p>
                {confirmRestoreId === version.id ? (
                  <div className="mt-2.5 text-[11px]">
                    <p className="leading-relaxed text-[#999999]">
                      Restore this snapshot? The current design is saved as an automatic version first.
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy || !onRestoreVersion}
                        onClick={() => {
                          setConfirmRestoreId(null);
                          if (onRestoreVersion) void run(() => onRestoreVersion(project.id, version), 'Restored. The previous design was kept as an automatic version.');
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-white px-4 text-[11.5px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 motion-reduce:transition-none"
                      >
                        Restore snapshot
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(null)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#090909] px-4 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : confirmDeleteVersionId === version.id ? (
                  <div className="mt-2.5 rounded-[10px] border border-[#ff5577]/40 bg-[#ff5577]/10 p-2.5 text-[11px]">
                    <p className="font-medium text-[#ff9bb0]">Delete snapshot “{version.label}” permanently?</p>
                    <div className="mt-2 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmDeleteVersionId(null)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#141414] px-3.5 text-[10.5px] font-medium text-[#cccccc] hover:text-white disabled:opacity-40"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setConfirmDeleteVersionId(null);
                          void run(() => deleteVersion(version.id), 'Snapshot deleted.');
                        }}
                        className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#ff5577] px-4 text-[10.5px] font-semibold text-white hover:bg-[#ff4066] disabled:opacity-40"
                      >
                        Delete snapshot
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || !onRestoreVersion}
                      onClick={() => setConfirmRestoreId(version.id)}
                      aria-label={`Restore ${version.label}`}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#090909] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 disabled:opacity-40 motion-reduce:transition-none"
                    >
                      <RotateCcw size={13} />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteVersionId(version.id)}
                      aria-label={`Delete ${version.label}`}
                      className="grid h-11 w-11 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors duration-150 hover:bg-[#ff5577]/20 hover:text-[#ff5577] motion-reduce:transition-none"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export function ProjectsDrawer({
  projects,
  currentProjectId,
  projectBusy,
  hasUnsavedChanges,
  lastSaveMessage,
  onSave,
  onOpenProject,
  onDeleteProject,
  onBulkFillFromCsv,
  onProjectsRefresh,
  onTrashProject,
  onSaveProjectVersion,
  onRestoreProjectVersion,
}: {
  projects: LocalProjectSummary[];
  currentProjectId: string | null;
  projectBusy: boolean;
  hasUnsavedChanges: boolean;
  lastSaveMessage: string;
  onSave: (asCopy?: boolean) => void;
  onOpenProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onBulkFillFromCsv?: (templateId: StarterTemplateId) => void;
  onProjectsRefresh?: () => void | Promise<void>;
  onTrashProject?: (id: string) => void | Promise<void>;
  onSaveProjectVersion?: (projectId: string, label: string) => Promise<void>;
  onRestoreProjectVersion?: (projectId: string, version: StudioProjectVersion) => Promise<void>;
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [bulkTemplateId, setBulkTemplateId] = useState('');
  // Organisation (Task 17): folders / starred / trash live in the v3
  // stores; the drawer owns fetching them and asks the editor to refresh
  // its project list after every mutation.
  const [folders, setFolders] = useState<StudioFolder[]>([]);
  const [trashed, setTrashed] = useState<LocalProjectSummary[]>([]);
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [historyProject, setHistoryProject] = useState<LocalProjectSummary | null>(null);
  const [orgNotice, setOrgNotice] = useState('');
  const [orgBusy, setOrgBusy] = useState(false);
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderName, setRenameFolderName] = useState('');
  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkMoveFolderId, setBulkMoveFolderId] = useState('');
  const [bulkCreateOpen, setBulkCreateOpen] = useState(false);

  const refreshOrg = async () => {
    // Auto-purge permanent trash past the 30-day retention window on list.
    await purgeExpiredTrash().catch(() => 0);
    const [nextFolders, nextTrashed] = await Promise.all([
      listFolders(),
      listLocalProjects('studio', { trashedOnly: true }),
    ]);
    setFolders(nextFolders);
    setTrashed(nextTrashed);
  };

  useEffect(() => {
    void refreshOrg();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runOrg = async (action: () => Promise<void>, done: string) => {
    setOrgBusy(true);
    setOrgNotice('');
    try {
      await action();
      await refreshOrg();
      await onProjectsRefresh?.();
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      setOrgNotice(done);
    } catch (error) {
      setOrgNotice(error instanceof Error ? error.message : 'Could not update projects.');
    } finally {
      setOrgBusy(false);
    }
  };

  const inTrashView = orgFilter === 'trash';
  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const project of projects) {
      if (project.folderId) counts.set(project.folderId, (counts.get(project.folderId) || 0) + 1);
    }
    return counts;
  }, [projects]);
  const savedCount = projects.filter((p) => p.starred).length;
  const unfiledCount = projects.filter((p) => !p.folderId).length;
  const visibleProjects = projects.filter((project) => {
    if (orgFilter === 'all') return true;
    if (orgFilter === 'starred') return Boolean(project.starred);
    if (orgFilter === 'unfiled') return !project.folderId;
    if (orgFilter === 'trash') return false;
    return project.folderId === orgFilter;
  });
  const visibleSet = inTrashView ? trashed : visibleProjects;
  const activeFolder = folders.find((f) => f.id === orgFilter) || null;

  useEffect(() => {
    if (!inTrashView) setConfirmBulkDelete(false);
  }, [inTrashView]);

  const toggleSelected = (id: string) => {
    setSelectedIds((cur) => (cur.includes(id) ? cur.filter((v) => v !== id) : [...cur, id]));
  };
  const orgDisabled = projectBusy || orgBusy;

  const trashOne = (id: string) =>
    runOrg(
      async () => {
        if (onTrashProject) await onTrashProject(id);
        else await trashProject(id);
      },
      'Moved to trash. Restorable for 30 days.'
    );

  const folderNameFor = (id?: string | null) => folders.find((f) => f.id === id)?.name || null;

  const renderProjectRow = (project: LocalProjectSummary, trashedView: boolean) => {
    const isCurrent = project.id === currentProjectId && !trashedView;
    const isConfirming = confirmDeleteId === project.id;
    const isSelected = selectedIds.includes(project.id);
    const folderName = folderNameFor(project.folderId);
    return (
      <div
        key={project.id}
        className={`group rounded-[12px] border px-2.5 py-2 transition-colors duration-150 motion-reduce:transition-none ${
          isCurrent
            ? 'border-[#0099ff]/60 bg-[#0099ff]/10'
            : 'border-[#262626] bg-[#1a1a1f] hover:border-[#3a3a3a]'
        }`}
      >
        {/* Row 1: Checkbox + Full Project Name + Open badge */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={isSelected}
            disabled={orgDisabled}
            aria-label={`Select ${project.name} for bulk actions`}
            onChange={() => toggleSelected(project.id)}
            className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#0099ff]"
          />
          <button
            type="button"
            disabled={projectBusy || trashedView}
            onClick={() => onOpenProject(project.id)}
            title={project.name}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left disabled:opacity-50"
          >
            <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-white">
              {project.name}
            </span>
            {isCurrent && (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#0099ff]/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#66c2ff]">
                <Check size={9} /> Open
              </span>
            )}
          </button>
        </div>

        {/* Row 2: Compact metadata + crisp action icons */}
        <div className="mt-1.5 flex items-center justify-between gap-2 pl-5">
          <p className="min-w-0 truncate text-[10.5px] text-[#888888]">
            {project.width && project.height ? `${project.width}×${project.height}` : ''}
            {project.pageCount ? ` · ${project.pageCount}p` : ''}
            {folderName ? ` · ${folderName}` : ''}
            {trashedView && project.trashedAt
              ? ` · Trashed ${new Date(project.trashedAt).toLocaleDateString()}`
              : ` · ${new Date(project.updatedAt).toLocaleDateString()}`}
          </p>
          <div className="flex shrink-0 items-center gap-0.5">
            {!trashedView && (
              <button
                type="button"
                disabled={orgDisabled}
                onClick={() => void runOrg(() => setProjectStarred(project.id, !project.starred), project.starred ? 'Removed from saved.' : 'Saved.')}
                aria-pressed={Boolean(project.starred)}
                aria-label={project.starred ? `Unsave ${project.name}` : `Save ${project.name}`}
                title={project.starred ? 'Unsave' : 'Bookmark'}
                className={`grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md transition-colors duration-150 hover:bg-white/10 motion-reduce:transition-none ${
                  project.starred ? 'text-[#0099ff]' : 'text-[#888888] hover:text-white'
                }`}
              >
                <Bookmark size={13} fill={project.starred ? 'currentColor' : 'none'} />
              </button>
            )}
            <button
              type="button"
              disabled={orgDisabled}
              onClick={() => setHistoryProject(project)}
              aria-label={`Version history for ${project.name}`}
              title="Version history"
              className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#888888] transition-colors duration-150 hover:bg-white/10 hover:text-white motion-reduce:transition-none"
            >
              <History size={13} />
            </button>
            {trashedView ? (
              <>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => void runOrg(() => restoreProject(project.id), 'Restored to projects.')}
                  aria-label={`Restore ${project.name}`}
                  title="Restore"
                  className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#888888] transition-colors duration-150 hover:bg-white/10 hover:text-white motion-reduce:transition-none"
                >
                  <RotateCcw size={13} />
                </button>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => setConfirmDeleteId(isConfirming ? null : project.id)}
                  aria-label={`Delete ${project.name} forever`}
                  title="Delete forever"
                  className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#888888] transition-colors duration-150 hover:bg-[#ff5577]/20 hover:text-[#ff5577] motion-reduce:transition-none"
                >
                  <Trash2 size={13} />
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={orgDisabled}
                onClick={() => setConfirmDeleteId(isConfirming ? null : project.id)}
                aria-label={`Move ${project.name} to trash`}
                title="Move to trash"
                className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-md text-[#888888] transition-colors duration-150 hover:bg-[#ff5577]/20 hover:text-[#ff5577] motion-reduce:transition-none"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        </div>

        {isConfirming && trashedView && (
          <div className="mt-2.5 rounded-[10px] border border-[#ff5577]/40 bg-[#ff5577]/10 p-2.5 text-[11px]">
            <p className="font-medium text-[#ff9bb0]">Delete “{project.name}” permanently from this device?</p>
            <div className="mt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#141414] px-3.5 text-[10.5px] font-medium text-[#cccccc] hover:text-white">
                Cancel
              </button>
              <button
                type="button"
                disabled={orgDisabled}
                onClick={() => {
                  setConfirmDeleteId(null);
                  void runOrg(() => purgeProject(project.id), 'Deleted forever.');
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#ff5577] px-4 text-[10.5px] font-semibold text-white hover:bg-[#ff4066] disabled:opacity-40"
              >
                Delete forever
              </button>
            </div>
          </div>
        )}
        {isConfirming && !trashedView && (
          <div className="mt-2.5 rounded-[10px] border border-[#262626] bg-[#090909] p-2.5 text-[11px]">
            <p className="leading-relaxed text-[#999999]">
              {isCurrent
                ? 'This project is currently open. Moving it to trash clears it from Projects and resets your canvas; you can restore it from Trash for 30 days.'
                : 'Move this project to trash? You can restore it from Trash for 30 days.'}
            </p>
            <div className="mt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setConfirmDeleteId(null)} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#141414] px-3.5 text-[10.5px] font-medium text-[#cccccc] hover:text-white">
                Cancel
              </button>
              <button
                type="button"
                disabled={orgDisabled}
                onClick={() => {
                  setConfirmDeleteId(null);
                  void trashOne(project.id);
                }}
                className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-4 text-[10.5px] font-semibold text-white hover:border-white/40 disabled:opacity-40"
              >
                Move to trash
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };
  const smartTemplates = useMemo(
    () =>
      STUDIO_TEMPLATES.filter(
        (t) => extractTemplateFields(getTemplatePages(t).flatMap((page) => page.layers), t.fields).length > 0
      ),
    []
  );
  const selectedBulkTemplateId = (bulkTemplateId || smartTemplates[0]?.id || '') as StarterTemplateId | '';

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold tracking-tight text-white">Projects</h2>
          <span
            className="inline-flex items-center gap-1 text-[10.5px] text-[#7c7c88]"
            title={STUDIO_STORAGE_LABEL}
          >
            <HardDrive size={11} className="text-[#0099ff]" />
            <span>Saved locally</span>
          </span>
        </div>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            disabled={projectBusy}
            onClick={() => onSave(false)}
            className="flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[12px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-50"
          >
            <Save size={12} />
            <span>{projectBusy ? 'Saving…' : currentProjectId ? 'Save changes' : 'Save project'}</span>
          </button>
          {currentProjectId && (
            <button
              type="button"
              disabled={projectBusy || !hasUnsavedChanges}
              onClick={() => onSave(true)}
              title="Save as a separate copy"
              className="h-8 cursor-pointer rounded-full border border-[#262626] bg-[#1c1c1c] px-3 text-[11px] font-medium text-white hover:border-[#3a3a3a] disabled:opacity-40"
            >
              Copy
            </button>
          )}
        </div>
        {lastSaveMessage && (
          <p className="mt-2 truncate text-[10.5px] text-[#4ade80]" title={lastSaveMessage}>
            {lastSaveMessage.split('→')[0]?.trim()}
          </p>
        )}
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-3.5">
        <div className="flex items-center gap-1.5">
          <div className="flex min-w-0 flex-1 flex-wrap gap-1" role="group" aria-label="Filter projects">
            {[
              { id: 'all', label: `All (${projects.length})` },
              { id: 'starred', label: `Saved (${savedCount})` },
              ...folders.map((f) => ({ id: f.id, label: `${f.name} (${folderCounts.get(f.id) || 0})` })),
              { id: 'unfiled', label: `Unfiled (${unfiledCount})` },
              { id: 'trash', label: `Trash (${trashed.length})` },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setOrgFilter(chip.id);
                  setSelectedIds([]);
                  setConfirmDeleteId(null);
                }}
                aria-pressed={orgFilter === chip.id}
                className={`inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-2.5 text-[11px] font-medium transition-colors duration-150 motion-reduce:transition-none ${
                  orgFilter === chip.id
                    ? 'bg-white font-semibold text-black'
                    : 'bg-[#1c1c1c] text-[#999999] hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={orgDisabled}
            onClick={() => setCreatingFolder((v) => !v)}
            aria-label="Create folder"
            title="New folder"
            className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-white transition-colors duration-150 hover:border-white/40 disabled:opacity-40 motion-reduce:transition-none"
          >
            <FolderPlus size={13} />
          </button>
        </div>

        {/* Collapsible Batch Create (CSV mail-merge) — tucked neatly out of the way */}
        {onBulkFillFromCsv && smartTemplates.length > 0 && (
          <div className="rounded-[10px] border border-[#262626] bg-[#141418]">
            <button
              type="button"
              onClick={() => setBulkCreateOpen((v) => !v)}
              aria-expanded={bulkCreateOpen}
              className="flex w-full cursor-pointer items-center justify-between px-2.5 py-2 text-left text-[11px] font-medium text-[#b4b4bc] hover:text-white"
            >
              <span className="flex items-center gap-1.5">
                <Upload size={12} className="text-[#0099ff]" />
                <span>Batch create from CSV</span>
              </span>
              <span className="text-[10px] text-[#666672]">{bulkCreateOpen ? 'Hide' : 'Show'}</span>
            </button>
            {bulkCreateOpen && (
              <div className="space-y-2 border-t border-[#222228] px-2.5 pb-2.5 pt-2">
                <p className="text-[10.5px] leading-snug text-[#888894]">
                  Generate one project per CSV row (up to {BULK_CSV_ROW_CAP}) from a template with placeholder fields (e.g. name, date).
                </p>
                <select
                  id="bulk-fill-template"
                  value={selectedBulkTemplateId}
                  onChange={(e) => setBulkTemplateId(e.target.value)}
                  disabled={projectBusy}
                  className="h-8 w-full cursor-pointer rounded-[8px] border border-[#2c2c34] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none [color-scheme:dark] focus:border-[#0099ff] disabled:opacity-50"
                >
                  {smartTemplates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={projectBusy || !selectedBulkTemplateId}
                  onClick={() => selectedBulkTemplateId && onBulkFillFromCsv(selectedBulkTemplateId)}
                  className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#2c2c34] bg-[#1e1e26] px-3 text-[11.5px] font-medium text-white transition-colors hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Upload size={12} />
                  <span>Upload CSV &amp; create</span>
                </button>
              </div>
            )}
          </div>
        )}

        {creatingFolder && (
          <form
            className="flex gap-2 rounded-[12px] border border-[#262626] bg-[#141414] p-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              const clean = newFolderName.trim();
              if (!clean || orgDisabled) return;
              setCreatingFolder(false);
              setNewFolderName('');
              void runOrg(async () => {
                const folder = await createFolder(clean);
                setOrgFilter(folder.id);
              }, 'Folder created.');
            }}
          >
            <label className="sr-only" htmlFor="new-folder-name">Folder name</label>
            <input
              id="new-folder-name"
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name"
              disabled={orgDisabled}
              className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[12.5px] text-white outline-none transition-colors duration-150 placeholder:text-[#666666] focus:border-[#0099ff] motion-reduce:transition-none"
            />
            <button type="submit" disabled={orgDisabled || !newFolderName.trim()} className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full bg-white px-4 text-[11.5px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 motion-reduce:transition-none">
              Create
            </button>
            <button type="button" onClick={() => setCreatingFolder(false)} className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none">
              Cancel
            </button>
          </form>
        )}

        {activeFolder && (
          <div className="rounded-[12px] border border-[#262626] bg-[#141414] p-2.5">
            {renamingFolderId === activeFolder.id ? (
              <form
                className="flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const clean = renameFolderName.trim();
                  if (!clean || orgDisabled) return;
                  setRenamingFolderId(null);
                  void runOrg(() => renameFolder(activeFolder.id, clean), 'Folder renamed.');
                }}
              >
                <label className="sr-only" htmlFor="rename-folder-name">Folder name</label>
                <input
                  id="rename-folder-name"
                  autoFocus
                  value={renameFolderName}
                  onChange={(e) => setRenameFolderName(e.target.value)}
                  disabled={orgDisabled}
                  className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[12.5px] text-white outline-none transition-colors duration-150 focus:border-[#0099ff] motion-reduce:transition-none"
                />
                <button type="submit" disabled={orgDisabled || !renameFolderName.trim()} className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full bg-white px-4 text-[11.5px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 motion-reduce:transition-none">
                  Rename
                </button>
                <button type="button" onClick={() => setRenamingFolderId(null)} className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none">
                  Cancel
                </button>
              </form>
            ) : confirmDeleteFolderId === activeFolder.id ? (
              <div className="text-[11px]">
                <p className="leading-relaxed text-[#999999]">
                  Delete folder “{activeFolder.name}”? Its projects stay saved and become unfiled — they are not deleted.
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={orgDisabled}
                    onClick={() => {
                      const folderId = activeFolder.id;
                      setConfirmDeleteFolderId(null);
                      setOrgFilter('all');
                      void runOrg(() => deleteFolder(folderId), 'Folder deleted. Projects kept, now unfiled.');
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#ff5577] px-4 text-[11px] font-semibold text-white hover:bg-[#ff4066] disabled:opacity-40"
                  >
                    Delete folder
                  </button>
                  <button type="button" onClick={() => setConfirmDeleteFolderId(null)} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[12px] font-medium text-white">{activeFolder.name}</span>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => {
                    setRenameFolderName(activeFolder.name);
                    setRenamingFolderId(activeFolder.id);
                  }}
                  className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 disabled:opacity-40 motion-reduce:transition-none"
                >
                  Rename
                </button>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => setConfirmDeleteFolderId(activeFolder.id)}
                  className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-[#ff9bb0] transition-colors duration-150 hover:border-[#ff5577]/50 disabled:opacity-40 motion-reduce:transition-none"
                >
                  Delete folder
                </button>
              </div>
            )}
          </div>
        )}

        {orgNotice && (
          <p className="text-[11.5px] leading-relaxed text-[#999999]" role="status">{orgNotice}</p>
        )}

        {selectedIds.length > 0 && (
          <div className="rounded-[12px] border border-[#262626] bg-[#141414] p-2.5">
            <p className="text-[11.5px] font-medium text-white" aria-live="polite">
              {selectedIds.length} selected
            </p>
            {inTrashView ? (
              <>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => void runOrg(async () => {
                    for (const id of selectedIds) await restoreProject(id);
                  }, 'Restored selected projects.')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-white px-4 text-[11.5px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 motion-reduce:transition-none"
                >
                  Restore selected
                </button>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => setConfirmBulkDelete((v) => !v)}
                  aria-expanded={confirmBulkDelete}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#ff5577] px-4 text-[11.5px] font-semibold text-white hover:bg-[#ff4066] disabled:opacity-40"
                >
                  Delete forever
                </button>
                <button type="button" onClick={() => { setSelectedIds([]); setConfirmBulkDelete(false); }} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none">
                  Clear
                </button>
              </div>
              {confirmBulkDelete && (
              <div className="mt-2.5 rounded-[10px] border border-[#ff5577]/40 bg-[#ff5577]/10 p-2.5 text-[11px]">
                <p className="font-medium text-[#ff9bb0]">
                  Delete {selectedIds.length} {selectedIds.length === 1 ? 'project' : 'projects'} forever? This permanently removes them from this device.
                </p>
                <div className="mt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={orgDisabled}
                    onClick={() => setConfirmBulkDelete(false)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#141414] px-3.5 text-[10.5px] font-medium text-[#cccccc] hover:text-white disabled:opacity-40"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={orgDisabled}
                    onClick={() => {
                      setConfirmBulkDelete(false);
                      void runOrg(async () => {
                        for (const id of selectedIds) await purgeProject(id);
                      }, 'Deleted selected projects forever.');
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#ff5577] px-4 text-[10.5px] font-semibold text-white hover:bg-[#ff4066] disabled:opacity-40"
                  >
                    Delete forever
                  </button>
                </div>
              </div>
              )}
              </>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="bulk-move-folder">Move selected to folder</label>
                <select
                  id="bulk-move-folder"
                  value={bulkMoveFolderId}
                  onChange={(e) => setBulkMoveFolderId(e.target.value)}
                  disabled={orgDisabled}
                  className="h-11 cursor-pointer rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none transition-colors duration-150 [color-scheme:dark] focus:border-[#0099ff] disabled:opacity-50 motion-reduce:transition-none"
                >
                  <option value="">Move to…</option>
                  <option value="__unfiled">Unfiled</option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>{folder.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={orgDisabled || !bulkMoveFolderId}
                  onClick={() => {
                    const target = bulkMoveFolderId === '__unfiled' ? null : bulkMoveFolderId;
                    const name = target ? folders.find((f) => f.id === target)?.name || 'folder' : 'Unfiled';
                    void runOrg(async () => {
                      for (const id of selectedIds) await moveProjectToFolder(id, target);
                    }, `Moved selected to ${name}.`);
                  }}
                  className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-white px-4 text-[11.5px] font-semibold text-black transition duration-150 hover:bg-white/90 active:scale-[0.98] disabled:opacity-40 motion-reduce:transition-none"
                >
                  Move
                </button>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => void runOrg(async () => {
                    for (const id of selectedIds) await setProjectStarred(id, true);
                  }, 'Saved selected projects.')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#090909] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 disabled:opacity-40 motion-reduce:transition-none"
                >
                  <Bookmark size={13} /> Save
                </button>
                <button
                  type="button"
                  disabled={orgDisabled}
                  onClick={() => void runOrg(async () => {
                    for (const id of selectedIds) {
                      if (onTrashProject) await onTrashProject(id);
                      else await trashProject(id);
                    }
                  }, 'Moved selected to trash. Restorable for 30 days.')}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#090909] px-3.5 text-[11.5px] font-medium text-[#ff9bb0] transition-colors duration-150 hover:border-[#ff5577]/50 disabled:opacity-40 motion-reduce:transition-none"
                >
                  <Trash2 size={13} /> Trash
                </button>
                <button type="button" onClick={() => setSelectedIds([])} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[11.5px] font-medium text-white transition-colors duration-150 hover:border-white/40 motion-reduce:transition-none">
                  Clear
                </button>
              </div>
            )}
            <p className="mt-2 text-[10.5px] text-[#777777]">
              Selection applies to the currently visible set ({visibleSet.length} shown).
            </p>
          </div>
        )}

        {inTrashView ? (
          trashed.length === 0 ? (
            <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#141414] p-6 text-center">
              <Trash2 size={22} className="mx-auto mb-2 text-[#555555]" />
              <p className="text-[12px] font-medium text-white">Trash is empty</p>
              <p className="mt-1 text-[11px] text-[#777777]">
                Trashed projects stay restorable for 30 days, then are deleted automatically.
              </p>
            </div>
          ) : (
            trashed.map((project) => renderProjectRow(project, true))
          )
        ) : visibleProjects.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-[#262626] bg-[#141414] p-6 text-center">
            <FolderOpen size={22} className="mx-auto mb-2 text-[#555555]" />
            <p className="text-[12px] font-medium text-white">
              {projects.length === 0 ? 'No saved projects yet' : 'No projects in this view'}
            </p>
            <p className="mt-1 text-[11px] text-[#777777]">
              {projects.length === 0
                ? 'Save your design to keep all pages, layers, comments, and custom assets locally.'
                : 'Try another folder, or save a project to find it under Saved.'}
            </p>
          </div>
        ) : (
          visibleProjects.map((project) => renderProjectRow(project, false))
        )}
      </div>
      {historyProject && (
        <VersionHistoryDialog
          project={historyProject}
          onClose={() => setHistoryProject(null)}
          onSaveSnapshot={onSaveProjectVersion}
          onRestoreVersion={onRestoreProjectVersion}
        />
      )}
    </div>
  );
}

export function AppsDrawer({
  selectedImageLayer,
  backgroundRemovalRunning,
  backgroundRemovalProgress,
  onRunBackgroundRemoval,
  onOpenAiTool,
  onAddDepthText,
  onOpenDepthTextDrawer,
  onAddSignature,
  onAddIconScout,
}: {
  selectedImageLayer: StudioLayer | null;
  backgroundRemovalRunning: boolean;
  backgroundRemovalProgress: number;
  onRunBackgroundRemoval: () => void;
  onOpenAiTool: (tool: 'upscaler' | 'face-enhancer' | 'object-remover' | 'photo-colorizer') => void;
  onAddDepthText: (preset: StudioDepthTextPreset) => void;
  onOpenDepthTextDrawer?: () => void;
  onAddSignature: (result: SignatureResult) => void;
  onAddIconScout: (asset: IconScoutAsset, imageDataUrl: string) => void;
}) {
  const [subApp, setSubApp] = useState<'ai' | 'depth' | 'signature' | 'iconscout'>('ai');

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#262626] p-4">
        <h2 className="text-[15px] font-semibold tracking-tight text-white">Apps &amp; AI Tools</h2>
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {([
            { id: 'ai' as const, label: 'AI Studio' },
            { id: 'depth' as const, label: 'DepthText' },
            { id: 'signature' as const, label: 'Signature' },
            { id: 'iconscout' as const, label: 'IconScout' },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'depth' && onOpenDepthTextDrawer) {
                  onOpenDepthTextDrawer();
                  return;
                }
                setSubApp(tab.id);
              }}
              className={`cursor-pointer rounded-full border py-1.5 text-[11px] font-medium transition ${
                subApp === tab.id
                  ? 'border-[#e879f9] bg-[#e879f9]/18 font-semibold text-white'
                  : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {subApp === 'ai' && (
          <div className="space-y-2.5">
            <p className="text-[11px] leading-relaxed text-[#888888]">
              Run on-device AI directly on the selected image layer and apply back to this canvas.
            </p>
            <button
              type="button"
              disabled={!selectedImageLayer || backgroundRemovalRunning}
              onClick={onRunBackgroundRemoval}
              className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3 text-left transition hover:border-[#0099ff] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                <Scissors size={14} className="text-[#0099ff]" />
                <span>BG Remover (Chopper AI)</span>
              </div>
              <p className="mt-1 text-[10.5px] text-[#888888]">
                {backgroundRemovalRunning
                  ? `Removing background… ${Math.round(backgroundRemovalProgress)}%`
                  : selectedImageLayer
                    ? 'Isolate subject on-device'
                    : 'Select or upload an image first'}
              </p>
              {backgroundRemovalRunning && (
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-[#090909]">
                  <span
                    className="block h-full rounded-full bg-[#0099ff] transition-[width]"
                    style={{ width: `${backgroundRemovalProgress}%` }}
                  />
                </span>
              )}
            </button>

            {([
              { id: 'upscaler' as const, label: 'AI Upscaler', detail: 'Enlarge 4× with Vitality / Pixel-Dance', Icon: Cpu },
              { id: 'face-enhancer' as const, label: 'Face Restore', detail: 'Recover sharp portrait detail', Icon: ScanFace },
              { id: 'object-remover' as const, label: 'Magic Eraser', detail: 'Paint away unwanted objects', Icon: Eraser },
              { id: 'photo-colorizer' as const, label: 'Photo Colorizer', detail: 'Colorize black & white photos', Icon: Palette },
            ]).map(({ id, label, detail, Icon }) => (
              <button
                key={id}
                type="button"
                disabled={!selectedImageLayer || backgroundRemovalRunning}
                onClick={() => onOpenAiTool(id)}
                className="w-full cursor-pointer rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-3 text-left transition hover:border-[#0099ff] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                  <Icon size={14} className="text-[#0099ff]" />
                  <span>{label}</span>
                </div>
                <p className="mt-1 text-[10.5px] text-[#888888]">
                  {selectedImageLayer ? detail : 'Select or upload an image first'}
                </p>
              </button>
            ))}
          </div>
        )}

        {subApp === 'depth' && (
          <DepthTextPreview onSelect={onAddDepthText} />
        )}

        {subApp === 'signature' && (
          <div className="-m-4">
            <SignaturePad fullBleed onInsert={onAddSignature} />
          </div>
        )}

        {subApp === 'iconscout' && <IconScoutLibrary onAdd={onAddIconScout} />}
      </div>
    </div>
  );
}
