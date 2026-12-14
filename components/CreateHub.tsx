'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight, Camera, Check, ChevronDown, ChevronRight, CircleHelp, Cpu, FileImage, FileText, FolderOpen, Image as ImageIcon,
  LayoutGrid, LayoutTemplate, MonitorPlay, Play, Plus, Printer, Ruler, Search, Shapes, Smartphone, Upload, X,
} from 'lucide-react';
import { stageHandoff } from '@/lib/workspaceHandoff';
import { ICON_TOTAL } from '@/data/icons';
import {
  buildStudioEditorUrlParams,
  filterPresetGroups,
  findMatchingStudioFormat,
  findStudioFormatById,
  loadSizePresetGroups,
  MAX_STUDIO_PIXELS,
  MAX_STUDIO_SIDE,
  QUICK_PRESET_GROUP_SLUG,
  STUDIO_FORMAT_PRESETS,
  STUDIO_PLATFORM_LABELS,
  type SizePresetGroup,
  type StudioFormatPreset,
} from '@/lib/studioFormats';
import {
  capGroupedRenderCounts,
  capRenderWindow,
  CREATE_NAV_ITEMS,
  CREATE_QUICK_ACTIONS,
  DASHBOARD_PROJECT_RAIL_CAP,
  DASHBOARD_TEMPLATE_RAIL_CAP,
  DASHBOARD_TAXONOMY_SEARCH_CAP,
  dashboardHasAnyResults,
  filterDashboardTemplates,
  nextAllSizesToggleState,
  resolveAllSizesVisible,
  TEMPLATE_CATEGORY_PILLS,
  type CreateNavItem,
  type DashboardCategoryId,
} from '@/lib/createDashboard';
import { listLocalProjects, readLocalProject, type LocalProjectSummary } from '@/lib/localProjects';
import { PREMIUM_PILOT_TEMPLATES } from '@/Real_Assests/templates/premiumPilot';
import type { StudioFormatPlatform } from '@/lib/studioFormats';

type CategoryId = DashboardCategoryId;
type Ratio = string;
type StudioTemplatesModule = typeof import('@/Real_Assests/templates/studioTemplates');
type StudioTemplateItem = StudioTemplatesModule['STUDIO_TEMPLATES'][number];

const SOCIAL_PLATFORMS: ('all' | StudioFormatPlatform)[] = [
  'all',
  'instagram',
  'youtube',
  'facebook',
  'whatsapp',
  'x',
  'pinterest',
  'linkedin',
];

const STARTERS = [
  { id: 'product-spotlight', title: 'Product spotlight', width: 1080, height: 1080, formatId: 'instagram-post', ratio: '1:1', label: 'NEW ARRIVAL', headline: 'Made to stand out', color: '#141414', ink: '#ffffff', accent: '#00ff85' },
  { id: 'event-flyer', title: 'Event flyer', width: 1080, height: 1350, formatId: 'instagram-portrait', ratio: '4:5', label: 'SAVE THE DATE', headline: 'A night to remember', color: '#1c1826', ink: '#ffffff', accent: '#d44df0' },
  { id: 'creator-cover', title: 'Creator cover', width: 1920, height: 1080, formatId: 'presentation-16-9', ratio: '16:9', label: 'THE CREATOR EDITION', headline: 'Make it memorable', color: '#0e1726', ink: '#ffffff', accent: '#0099ff' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909]';

const QUICK_ACTION_ICONS: Record<string, typeof Camera> = {
  'quick-instagram-post': Camera,
  'quick-instagram-story': Smartphone,
  'quick-youtube-thumbnail': Play,
  'quick-presentation': MonitorPlay,
  'quick-flyer': Printer,
  'quick-resume': FileText,
  'quick-custom-size': Ruler,
};

const MAX_SIDE = MAX_STUDIO_SIDE;
const MAX_PIXELS = MAX_STUDIO_PIXELS;

/**
 * Lane G real-template thumbnails (pattern from
 * components/editor/StudioSideDrawers.tsx TemplateArtwork): the real
 * renderer paints buildTemplatePreviewPage output, cached per
 * template+width-bucket, deferred until the card nears the viewport so
 * the 551-template library never mounts every preview eagerly. The
 * templates module itself is dynamic-imported by CreateHub after mount.
 */
const templateThumbnailCache = new Map<string, string>();
const templateThumbnailInflight = new Map<string, Promise<string | null>>();

function loadTemplateThumbnail(
  mod: StudioTemplatesModule,
  template: StudioTemplateItem,
  maxSide: number
): Promise<string | null> {
  const key = mod.getTemplatePreviewCacheKey(template.id, maxSide);
  const cached = templateThumbnailCache.get(key);
  if (cached) return Promise.resolve(cached);
  const inflight = templateThumbnailInflight.get(key);
  if (inflight) return inflight;
  const promise = (async () => {
    try {
      const size = mod.getTemplatePreviewSize(template);
      const page = mod.buildTemplatePreviewPage(template, size.width);
      const { renderStudioPageThumbnail } = await import('@/lib/studioRenderer');
      const dataUrl = await renderStudioPageThumbnail(page, 0, 1, size.width, size.height, maxSide);
      templateThumbnailCache.set(key, dataUrl);
      return dataUrl;
    } catch {
      // Graceful degradation: a failed render falls back to the template
      // bg only — no crash and no broken-image icon.
      return null;
    } finally {
      templateThumbnailInflight.delete(key);
    }
  })();
  templateThumbnailInflight.set(key, promise);
  return promise;
}

function TemplateArtwork({
  mod,
  template,
  className = '',
  thumbnailMaxSide = 320,
}: {
  mod: StudioTemplatesModule | null;
  template: StudioTemplateItem;
  className?: string;
  thumbnailMaxSide?: number;
}) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = useState(false);
  const cacheKey = mod ? mod.getTemplatePreviewCacheKey(template.id, thumbnailMaxSide) : `${template.id}@${thumbnailMaxSide}`;
  const [rendered, setRendered] = useState<{ key: string; url: string } | null>(() => {
    const cached = templateThumbnailCache.get(cacheKey);
    return cached ? { key: cacheKey, url: cached } : null;
  });
  useEffect(() => {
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
  }, []);
  useEffect(() => {
    if (!mounted || !mod) return;
    let cancelled = false;
    void loadTemplateThumbnail(mod, template, thumbnailMaxSide).then((url) => {
      if (cancelled) return;
      setRendered(url ? { key: cacheKey, url } : null);
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey, mod, mounted, template, thumbnailMaxSide]);
  const thumbnail = rendered?.key === cacheKey ? rendered.url : null;
  return (
    <span ref={hostRef} className={`relative isolate block overflow-hidden ${className}`} style={{ background: template.bg, color: template.ink } as CSSProperties}>
      {thumbnail && <img src={thumbnail} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />}
    </span>
  );
}

/** Project card thumbnail from the stored result/source blob (object URL,
 *  revoked on unmount); plain surface fallback while loading/on failure. */
function ProjectArtwork({ project }: { project: LocalProjectSummary }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    void (async () => {
      try {
        const payload = await readLocalProject(project.id);
        const blob = payload?.result || payload?.source;
        if (!blob || cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setUrl(objectUrl);
      } catch {
        // Keep the plain surface fallback.
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [project.id]);
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-[15px] border border-[#262626] bg-[#1c1c1c]">
      {url && <img src={url} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain" />}
    </span>
  );
}

export default function CreateHub() {
  const pathname = usePathname() || '/create/';
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<CategoryId>('for-you');
  const [socialPlatform, setSocialPlatform] = useState<'all' | StudioFormatPlatform>('all');
  const [query, setQuery] = useState('');
  const [customSizeOpen, setCustomSizeOpen] = useState(false);
  const [width, setWidth] = useState('1200');
  const [height, setHeight] = useState('900');
  const [opening, setOpening] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');
  // Grouped taxonomy picker (Task 9): loaded lazily via dynamic import only
  // after interaction (expanding "All sizes", typing a search, or opening a
  // non-default category) so the 43-preset first paint is unchanged.
  const [taxonomyGroups, setTaxonomyGroups] = useState<SizePresetGroup[] | null>(null);
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);
  const [taxonomyError, setTaxonomyError] = useState('');
  const [allSizesOpen, setAllSizesOpen] = useState(false);
  // Collapse override for the force-open state (search/category): the
  // All-sizes toggle collapses the section even while forced visible;
  // a fresh search or category resets it (final-fix2 Item 4).
  const [sizesCollapsed, setSizesCollapsed] = useState(false);
  const [openTaxonomySlugs, setOpenTaxonomySlugs] = useState<ReadonlySet<string>>(new Set());
  const taxonomyLoadingRef = useRef(false);
  // Lane G template library: the 551-template module is dynamic-imported
  // after mount (never in the first-paint chunk); thumbnails then lazy-mount
  // per card via IntersectionObserver + the shared cache above.
  const [templateMod, setTemplateMod] = useState<StudioTemplatesModule | null>(null);
  const [templateLoadFailed, setTemplateLoadFailed] = useState(false);
  // Your projects rail: summaries from the existing local-projects API.
  const [projects, setProjects] = useState<LocalProjectSummary[] | null>(null);
  const locale = pathname.split('/').filter(Boolean)[0];
  const prefix = locale && /^[a-z]{2}$/.test(locale) && locale !== 'create' ? `/${locale}` : '';

  // Locale-prefix a route; for `?tab=` deep-links the trailing slash goes
  // before the query (`/editor/?tab=brand`), never after the param value.
  const routeHref = (href: string) => {
    if (href === '/') return `${prefix}/`;
    const queryAt = href.indexOf('?');
    return queryAt >= 0 ? `${prefix}${href.slice(0, queryAt)}/${href.slice(queryAt)}` : `${prefix}${href}/`;
  };

  useEffect(() => {
    let cancelled = false;
    import('@/Real_Assests/templates/studioTemplates')
      .then((mod) => {
        if (!cancelled) setTemplateMod(mod);
      })
      .catch(() => {
        if (!cancelled) setTemplateLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    listLocalProjects('studio')
      .then((items) => {
        if (!cancelled) setProjects(items);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return STUDIO_FORMAT_PRESETS.filter((preset) => {
      const inCategory = category === 'for-you' || preset.category === category;
      const inPlatform =
        category !== 'social' ||
        socialPlatform === 'all' ||
        preset.platform === socialPlatform;
      const platformLabel = STUDIO_PLATFORM_LABELS[preset.platform] || preset.platform;
      const inSearch =
        !needle ||
        `${preset.title} ${preset.description} ${platformLabel} ${preset.width}x${preset.height} ${preset.ratio}`
          .toLocaleLowerCase()
          .includes(needle);
      return inCategory && inPlatform && inSearch;
    });
  }, [category, query, socialPlatform]);
  const filteredPilot = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return PREMIUM_PILOT_TEMPLATES.filter((item) => !needle || [item.title, item.headline, item.category, ...(item.tags || [])].filter(Boolean).join(' ').toLocaleLowerCase().includes(needle));
  }, [query]);
  const filteredTemplates = useMemo(
    () => (templateMod ? filterDashboardTemplates(templateMod.STUDIO_TEMPLATES, query, category) : []),
    [templateMod, query, category]
  );
  const visibleTemplates = useMemo(
    () => capRenderWindow(filteredTemplates, DASHBOARD_TEMPLATE_RAIL_CAP),
    [filteredTemplates]
  );
  const filteredProjects = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const items = (projects || []).filter((project) => !needle || project.name.toLocaleLowerCase().includes(needle));
    return capRenderWindow(items, DASHBOARD_PROJECT_RAIL_CAP);
  }, [projects, query]);

  async function ensureTaxonomy() {
    if (taxonomyGroups || taxonomyLoadingRef.current) return;
    taxonomyLoadingRef.current = true;
    setTaxonomyLoading(true);
    setTaxonomyError('');
    try {
      setTaxonomyGroups(await loadSizePresetGroups());
    } catch {
      setTaxonomyError('Could not load the full size list. The quick formats above still work.');
    } finally {
      taxonomyLoadingRef.current = false;
      setTaxonomyLoading(false);
    }
  }

  // Search typing and category browsing are interactions: only then fetch
  // the taxonomy chunk (never on mount / first paint).
  useEffect(() => {
    if (query.trim() || category !== 'for-you') void ensureTaxonomy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, category]);

  const taxonomyForCategory = useMemo(() => {
    if (!taxonomyGroups) return [] as SizePresetGroup[];
    if (category === 'for-you') return taxonomyGroups;
    return taxonomyGroups
      .map((group) => ({ ...group, presets: group.presets.filter((p) => p.category === category) }))
      .filter((group) => group.presets.length > 0);
  }, [taxonomyGroups, category]);

  const searching = query.trim().length > 0;
  const taxonomySearchGroups = useMemo(
    () =>
      searching && taxonomyGroups
        ? filterPresetGroups(query, taxonomyForCategory).filter((g) => g.slug !== QUICK_PRESET_GROUP_SLUG)
        : [],
    [searching, query, taxonomyGroups, taxonomyForCategory]
  );
  const taxonomyVisibleGroups = searching ? taxonomySearchGroups : taxonomyForCategory;
  const taxonomyPresetTotal = useMemo(
    () => taxonomyVisibleGroups.reduce((sum, g) => sum + g.presets.length, 0),
    [taxonomyVisibleGroups]
  );
  const forcedSizesOpen = searching || category !== 'for-you';
  // A new search session / category reopens the forced section (the
  // collapse override only lasts for the current search/category).
  useEffect(() => {
    setSizesCollapsed(false);
  }, [searching, category]);
  const sizesVisible = resolveAllSizesVisible({ manualOpen: allSizesOpen, forcedOpen: forcedSizesOpen, collapsed: sizesCollapsed });
  const quickSizeItems = searching || category !== 'for-you' ? filtered : STUDIO_FORMAT_PRESETS;
  // Broad searches can match most of the taxonomy (~282 presets) and groups
  // render expanded while searching — cap the total mounted cards.
  const taxonomyRenderCounts = useMemo(
    () => (searching ? capGroupedRenderCounts(taxonomyVisibleGroups, DASHBOARD_TAXONOMY_SEARCH_CAP) : []),
    [searching, taxonomyVisibleGroups]
  );
  const taxonomyRenderGroups = useMemo(
    () =>
      (searching
        ? taxonomyVisibleGroups.map((group, index) => ({
            ...group,
            presets: group.presets.slice(0, taxonomyRenderCounts[index] ?? 0),
          }))
        : taxonomyVisibleGroups
      ).filter((group) => group.presets.length > 0),
    [searching, taxonomyRenderCounts, taxonomyVisibleGroups]
  );
  const taxonomyTruncated = searching && taxonomyPresetTotal > DASHBOARD_TAXONOMY_SEARCH_CAP;

  function toggleTaxonomyGroup(slug: string) {
    setOpenTaxonomySlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  function openPreset(preset: StudioFormatPreset, template?: string) {
    const params = buildStudioEditorUrlParams({
      width: preset.width,
      height: preset.height,
      formatId: preset.id,
      docMode: preset.docMode || null,
      template: template || preset.defaultTemplate || null,
    });
    setOpening(true);
    router.push(`${prefix}/editor/?${params.toString()}`);
  }

  function openCanvasDimensions(w: number, h: number, formatId?: string | null, template?: string | null) {
    const params = buildStudioEditorUrlParams({
      width: w,
      height: h,
      formatId: formatId || null,
      template: template || null,
    });
    setOpening(true);
    router.push(`${prefix}/editor/?${params.toString()}`);
  }

  function openIconStudio() {
    const params = buildStudioEditorUrlParams({
      width: 1080,
      height: 1080,
      formatId: 'instagram-post',
    });
    params.set('elements', 'photos');
    params.set('photosTab', 'standard');
    setOpening(true);
    router.push(`${prefix}/editor/?${params.toString()}`);
  }

  function openTemplateRatio(ratio: Ratio, template?: string) {
    if (ratio === 'A4') return openCanvasDimensions(2480, 3508, 'resume-a4', template);
    if (ratio === '4:5') return openCanvasDimensions(1080, 1350, 'instagram-portrait', template);
    if (ratio === '16:9') return openCanvasDimensions(1920, 1080, 'presentation-16-9', template);
    if (ratio === '9:16') return openCanvasDimensions(1080, 1920, 'instagram-story', template);
    return openCanvasDimensions(1080, 1080, 'instagram-post', template);
  }

  /**
   * Real-template apply reuses the existing `?template=` deep-link: the
   * editor resolves dims from width/height params and the template id.
   * Smart templates ({{markers}}) are intercepted there — starter pages
   * are deferred blank and the Task 6 fill dialog opens on load; cancelling
   * discards them, so raw markers never reach a savable design.
   */
  function openStudioTemplate(template: StudioTemplateItem) {
    if (!templateMod) return;
    const size = templateMod.getTemplatePreviewSize(template);
    const matched = findMatchingStudioFormat(size.width, size.height);
    const params = buildStudioEditorUrlParams({
      width: size.width,
      height: size.height,
      formatId: matched?.id || null,
      docMode: template.docContent ? 'auto' : matched?.docMode || null,
      template: template.id,
    });
    setOpening(true);
    router.push(`${prefix}/editor/?${params.toString()}`);
  }

  function openProjectCard(project: LocalProjectSummary) {
    setOpening(true);
    router.push(`${prefix}/editor/?project=${encodeURIComponent(project.id)}`);
  }

  async function openImage(file: File) {
    setUploading(true);
    try {
      const token = await stageHandoff(file, file.name, file.type);
      if (!token) throw new Error('Could not prepare this image for the editor.');
      router.push(`${prefix}/editor/?${new URLSearchParams({ handoff: token })}`);
    } catch {
      setFormError('Could not open that image. Try another file.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function createCustom(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const w = Number(width);
    const h = Number(height);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 64 || h < 64 || w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_PIXELS) {
      setFormError('Use dimensions from 64 to 8,192 px and keep the canvas under 24 megapixels.');
      return;
    }
    setOpening(true);
    router.push(`${prefix}/editor/?width=${w}&height=${h}`);
  }

  function openQuickAction(actionId: string) {
    const action = CREATE_QUICK_ACTIONS.find((item) => item.id === actionId);
    if (!action) return;
    if (action.customSize) {
      setCustomSizeOpen(true);
      return;
    }
    const preset = findStudioFormatById(action.presetId);
    if (preset) openPreset(preset);
  }

  const NavLink = ({ item, className = '' }: { item: CreateNavItem; className?: string }) => {
    const active = item.id === 'create';
    const classes = `flex min-h-[44px] items-center gap-3 rounded-[12px] px-3 text-left text-[13px] transition-colors duration-150 motion-reduce:transition-none active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING} ${
      active
        ? 'bg-[#1c1c1c] font-medium text-white'
        : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
    } ${className}`;
    if (item.anchor) {
      return (
        <a href={item.href} aria-current={active ? 'page' : undefined} className={classes}>
          <span className="flex-1">{item.label}</span>
          {active ? <Check size={14} className="text-[#0099ff]" /> : null}
        </a>
      );
    }
    return (
      <a href={routeHref(item.href)} aria-current={active ? 'page' : undefined} className={classes}>
        <span className="flex-1">{item.label}</span>
        {active ? <Check size={14} className="text-[#0099ff]" /> : null}
      </a>
    );
  };

  const Section = ({ title, items }: { title: string; items: StudioFormatPreset[] }) => items.length ? (
    <section className="mb-9" aria-label={title}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">{title}</h2>
        <span className="text-xs text-[#999999]">{items.length} formats</span>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => (item.id === 'photo-edit' ? fileRef.current?.click() : openPreset(item))}
            className={`group min-w-0 text-left motion-reduce:active:scale-100 active:scale-[0.98] ${FOCUS_RING}`}
          >
            <span className="relative flex h-[132px] items-center justify-center overflow-hidden rounded-[15px] border border-[#262626] bg-[#141414] transition-[border-color,background-color,box-shadow] duration-150 group-hover:border-[#3a3a3a] group-hover:bg-[#1c1c1c] group-hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] motion-reduce:transition-none sm:h-[154px]">
              <span
                className="relative grid h-[76px] w-[76px] place-items-center rounded-[17px] border border-white/15 text-white shadow-[0_8px_24px_rgba(0,0,0,.45)] transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                style={{ background: `linear-gradient(145deg, ${item.colors[0]}, ${item.colors[1]})` }}
              >
                {item.platform === 'youtube' && item.id === 'youtube-thumbnail' ? (
                  <span className="text-3xl">▶</span>
                ) : item.id === 'logo' ? (
                  <span className="text-[26px] font-extrabold tracking-[-.08em]">CO</span>
                ) : (
                  <span className="px-1 text-center text-[10px] font-bold leading-tight tracking-[.08em]">{item.badge}</span>
                )}
              </span>
              <span className="absolute left-2.5 top-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-medium text-[#cccccc]">
                {STUDIO_PLATFORM_LABELS[item.platform]}
              </span>
              {item.docMode === 'auto' ? (
                <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                  AUTO SIZE
                </span>
              ) : item.safeZone ? (
                <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                  SAFE GUIDE
                </span>
              ) : item.category === 'print' ? (
                <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                  PRINT
                </span>
              ) : null}
            </span>
            <span className="mt-2 block truncate text-[13px] font-medium text-white">{item.title}</span>
            <span className="mt-0.5 block truncate text-[11px] text-[#999999]">{item.description}</span>
          </button>
        ))}
      </div>
    </section>
  ) : null;

  // Taxonomy cards mirror the quick-card style, except the chip shows the
  // group label — never STUDIO_PLATFORM_LABELS[preset.platform], whose
  // taxonomy values are lossy nearest-union mappings (e.g. Twitch -> YouTube).
  const TaxonomyGroupSection = ({ group }: { group: SizePresetGroup }) => {
    const open = searching || openTaxonomySlugs.has(group.slug);
    const header = (
      <>
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-semibold tracking-[-.02em] text-white">{group.label}</span>
          <span className="shrink-0 text-xs text-[#999999]">{group.presets.length} sizes</span>
        </span>
        <ChevronDown
          size={17}
          aria-hidden
          className={`shrink-0 text-[#999999] transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
        />
      </>
    );
    return (
      <section className="mb-3 overflow-hidden rounded-[15px] border border-[#262626] bg-[#141414]" aria-label={group.label}>
        {searching ? (
          <div className="flex min-h-[44px] items-center justify-between px-4" aria-expanded={open}>{header}</div>
        ) : (
          <button
            type="button"
            onClick={() => toggleTaxonomyGroup(group.slug)}
            aria-expanded={open}
            className="flex min-h-[44px] w-full items-center justify-between px-4 text-left transition-colors duration-150 hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0099ff] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            {header}
          </button>
        )}
        {open && (
          <div className="grid grid-cols-2 gap-3 px-3 pb-3 pt-1 md:grid-cols-3 xl:grid-cols-4">
            {group.presets.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openPreset(item)}
                className={`group min-w-0 text-left motion-reduce:active:scale-100 active:scale-[0.98] ${FOCUS_RING}`}
              >
                <span className="relative flex h-[132px] items-center justify-center overflow-hidden rounded-[15px] border border-[#262626] bg-[#141414] transition-[border-color,background-color,box-shadow] duration-150 group-hover:border-[#3a3a3a] group-hover:bg-[#1c1c1c] group-hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] motion-reduce:transition-none sm:h-[154px]">
                  <span
                    className="relative grid h-[76px] w-[76px] place-items-center rounded-[17px] border border-white/15 text-white shadow-[0_8px_24px_rgba(0,0,0,.45)] transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    style={{ background: `linear-gradient(145deg, ${item.colors[0]}, ${item.colors[1]})` }}
                  >
                    <span className="px-1 text-center text-[10px] font-bold leading-tight tracking-[.08em]">{item.badge}</span>
                  </span>
                  <span className="absolute left-2.5 top-2.5 max-w-[80%] truncate rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-medium text-[#cccccc]">
                    {group.label}
                  </span>
                  {item.docMode === 'auto' ? (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                      AUTO SIZE
                    </span>
                  ) : item.safeZone ? (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                      SAFE GUIDE
                    </span>
                  ) : item.category === 'print' ? (
                    <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#262626] bg-[#090909]/85 px-2 py-0.5 text-[9px] font-semibold text-[#999999]">
                      PRINT
                    </span>
                  ) : null}
                </span>
                <span className="mt-2 block truncate text-[13px] font-medium text-white">{item.title}</span>
                <span className="mt-0.5 block truncate text-[11px] text-[#999999]">{item.description}</span>
              </button>
            ))}
          </div>
        )}
      </section>
    );
  };

  const mainNavItems = CREATE_NAV_ITEMS.filter((item) => item.section === 'main');
  const aiToolItems = CREATE_NAV_ITEMS.filter((item) => item.section === 'ai-tools');
  const showNoResults =
    searching &&
    templateMod !== null &&
    taxonomyGroups !== null &&
    !dashboardHasAnyResults({
      templates: filteredTemplates.length,
      quickPresets: filtered.length,
      taxonomyPresets: taxonomyPresetTotal,
      pilotTemplates: filteredPilot.length,
      projects: filteredProjects.length,
    });

  return (
    <div className="ai-studio min-h-screen bg-[#090909] text-white">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-[#262626] bg-[#141414] px-4 py-5 lg:flex xl:w-[264px]" aria-label="Pixelify dashboard">
          <a
            href={routeHref('/')}
            className={`mb-6 flex min-h-[44px] items-center gap-2 px-2 text-[19px] font-semibold tracking-[-.03em] text-white ${FOCUS_RING} rounded-[12px]`}
            aria-label="Pixelify home"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-[13px] font-extrabold text-black">P</span>
            Pixelify
          </a>
          <nav className="space-y-1" aria-label="Dashboard">
            {mainNavItems.map((item) => <NavLink key={item.id} item={item} />)}
          </nav>
          <div className="mt-auto pt-6">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[.13em] text-[#666666]">AI tools</p>
            <nav className="space-y-1" aria-label="AI tools">
              {aiToolItems.map((item) => <NavLink key={item.id} item={item} />)}
            </nav>
            <div className="mt-5 flex items-center gap-2 border-t border-[#262626] px-3 pt-4 text-[11px] text-[#999999]">
              <CircleHelp size={14} className="text-[#999999]" /> Edits stay in your browser
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex min-h-[56px] items-center gap-3 border-b border-[#262626] bg-[#141414]/95 px-4 backdrop-blur lg:hidden">
            <a href={routeHref('/')} className={`flex min-h-[44px] items-center gap-2 text-[16px] font-semibold tracking-[-.02em] text-white ${FOCUS_RING} rounded-[10px]`} aria-label="Pixelify home">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-[11px] font-extrabold text-black">P</span>
              Pixelify
            </a>
            <span className="flex-1" />
            <button
              type="button"
              onClick={() => setCustomSizeOpen(true)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING}`}
            >
              <Plus size={15} /> Create
            </button>
          </header>

          <main className="mx-auto w-full max-w-[1240px] min-w-0 px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-10" aria-label="Create a design">
            <section aria-labelledby="create-hero-title">
              <h1 id="create-hero-title" className="text-[30px] font-semibold leading-[1.05] tracking-[-.04em] text-white sm:text-[38px]">
                What will you design today?
              </h1>
              <p className="mt-2 max-w-[560px] text-[14px] leading-relaxed text-[#999999]">
                Start from a size, a template, or a blank canvas — everything stays editable and on your device.
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <label className="flex h-[52px] min-w-0 flex-1 items-center gap-3 rounded-full border border-[#262626] bg-[#141414] px-4 transition focus-within:border-[#0099ff] focus-within:ring-2 focus-within:ring-[#0099ff]/15">
                  <Search size={18} className="shrink-0 text-[#999999]" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search templates and sizes…"
                    className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-[#666666]"
                    aria-label="Search templates and sizes"
                  />
                  {query && (
                    <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#999999] hover:text-white ${FOCUS_RING}`}>
                      <X size={16} />
                    </button>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => setCustomSizeOpen(true)}
                  className={`inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 text-[14px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING}`}
                >
                  <Plus size={16} /> Create a design
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className={`inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#141414] px-5 text-[14px] font-medium text-white transition hover:bg-[#1c1c1c] active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-60 ${FOCUS_RING}`}
                >
                  <Upload size={16} className="text-[#999999]" /> {uploading ? 'Opening…' : 'Upload'}
                </button>
              </div>
            </section>

            <nav className="-mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden" aria-label="Dashboard">
              {CREATE_NAV_ITEMS.map((item) => {
                const active = item.id === 'create';
                const cls = `flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-[12px] transition active:scale-[0.97] motion-reduce:active:scale-100 ${active ? 'bg-white font-semibold text-black' : 'bg-[#1c1c1c] text-[#999999] hover:text-white'} ${FOCUS_RING}`;
                return item.anchor ? (
                  <a key={item.id} href={item.href} aria-current={active ? 'page' : undefined} className={cls}>{item.label}</a>
                ) : (
                  <a key={item.id} href={routeHref(item.href)} aria-current={active ? 'page' : undefined} className={cls}>{item.label}</a>
                );
              })}
            </nav>

            <section className="mt-7" aria-label="Quick actions">
              <h2 className="text-[13px] font-semibold tracking-[-.01em] text-white">Quick start</h2>
              <div className="-mx-4 mt-3 flex gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {CREATE_QUICK_ACTIONS.map((action) => {
                  const Icon = QUICK_ACTION_ICONS[action.id] || LayoutGrid;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => openQuickAction(action.id)}
                      className={`group flex w-[76px] shrink-0 flex-col items-center gap-2 ${FOCUS_RING} rounded-[15px]`}
                      aria-label={action.customSize ? 'Create a custom size design' : `Create ${action.label}`}
                    >
                      <span className="grid h-14 w-14 place-items-center rounded-full border border-[#262626] bg-[#141414] text-white transition-[background-color,border-color,transform] duration-150 group-hover:border-[#3a3a3a] group-hover:bg-[#1c1c1c] group-hover:scale-105 group-active:scale-95 motion-reduce:transition-none motion-reduce:group-hover:scale-100">
                        <Icon size={22} />
                      </span>
                      <span className="text-center text-[11px] leading-tight text-[#999999] group-hover:text-white">{action.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="mt-7 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Browse categories">
              {TEMPLATE_CATEGORY_PILLS.map((pill) => {
                const active = category === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setCategory(pill.id)}
                    aria-pressed={active}
                    className={`flex min-h-[44px] shrink-0 items-center rounded-full px-4 text-[12px] transition-[background-color,color,transform] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 ${active ? 'bg-white font-semibold text-black' : 'bg-[#1c1c1c] text-[#999999] hover:text-white'} ${FOCUS_RING}`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {formError ? (
              <p role="alert" className="mt-5 rounded-[12px] border border-[#ff5577]/30 bg-[#ff5577]/10 px-3.5 py-2.5 text-xs text-[#ff8fa3]">
                {formError}
              </p>
            ) : null}

            <div className="mt-8">
              <section aria-label="Recommended templates">
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">Recommended for you</h2>
                    <p className="mt-1 text-[11px] text-[#999999]">
                      {searching ? `Results for “${query}”` : 'Start from a ready-made design, then make it yours.'}
                    </p>
                  </div>
                  <a
                    href={routeHref('/editor')}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-medium text-[#0099ff] hover:text-white ${FOCUS_RING}`}
                  >
                    See all <ChevronRight size={14} />
                  </a>
                </div>
                {!templateMod && !templateLoadFailed ? (
                  <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 scrollbar-none [mask-image:linear-gradient(to_right,transparent_0,black_28px,black_calc(100%-28px),transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,transparent_0,black_28px,black_calc(100%-28px),transparent_100%)]" aria-busy="true" aria-label="Loading templates">
                    {[0, 1, 2, 3, 4].map((index) => (
                      <span key={index} className="block aspect-[4/3] w-[220px] shrink-0 animate-pulse rounded-[15px] border border-[#262626] bg-[#141414] motion-reduce:animate-none" />
                    ))}
                  </div>
                ) : templateLoadFailed ? (
                  <p className="rounded-[15px] border border-[#262626] bg-[#141414] px-4 py-5 text-[13px] text-[#999999]">
                    Templates could not load here.{' '}
                    <a href={routeHref('/editor')} className="font-medium text-white underline decoration-[#0099ff] underline-offset-4">Open the full library in the editor</a>.
                  </p>
                ) : filteredTemplates.length === 0 ? (
                  searching ? null : (
                    <p className="text-[13px] text-[#999999]">No templates in this category yet — try “For you”.</p>
                  )
                ) : (
                  <>
                    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 scrollbar-none [mask-image:linear-gradient(to_right,transparent_0,black_28px,black_calc(100%-28px),transparent_100%)] [-webkit-mask-image:linear-gradient(to_right,transparent_0,black_28px,black_calc(100%-28px),transparent_100%)]">
                      {visibleTemplates.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          onClick={() => openStudioTemplate(template)}
                          className={`group w-[220px] shrink-0 text-left motion-reduce:active:scale-100 active:scale-[0.98] ${FOCUS_RING} rounded-[15px]`}
                          aria-label={`Use template ${template.title}`}
                        >
                          <TemplateArtwork mod={templateMod} template={template} className="aspect-[4/3] w-full rounded-[15px] border border-[#262626] transition-[border-color] duration-150 group-hover:border-[#3a3a3a]" />
                          <span className="mt-2 block truncate text-[13px] font-medium text-white">{template.title}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-[#999999]">
                            {template.category || 'Studio template'} · {template.ratio || '1:1'}
                          </span>
                        </button>
                      ))}
                    </div>
                    {filteredTemplates.length > visibleTemplates.length ? (
                      <p className="mt-2 text-[11px] text-[#999999]">
                        Showing {visibleTemplates.length} of {filteredTemplates.length} templates.{' '}
                        <a href={routeHref('/editor')} className="font-medium text-white underline decoration-[#0099ff] underline-offset-4">See all in the editor</a>.
                      </p>
                    ) : null}
                  </>
                )}
              </section>

              <section id="your-projects" className="mt-10 scroll-mt-24" aria-label="Your projects">
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">Your projects</h2>
                    <p className="mt-1 text-[11px] text-[#999999]">Designs saved on this device.</p>
                  </div>
                  <LayoutTemplate size={17} className="text-[#999999]" aria-hidden />
                </div>
                {projects === null ? (
                  <p className="text-[13px] text-[#999999]" aria-busy="true">Loading your projects…</p>
                ) : filteredProjects.length === 0 ? (
                  <div className="flex flex-wrap items-center gap-4 rounded-[15px] border border-dashed border-[#262626] bg-[#141414] px-5 py-5">
                    <span className="grid h-11 w-11 place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#999999]">
                      <FolderOpen size={18} />
                    </span>
                    <span className="min-w-[200px] flex-1">
                      <span className="block text-[13px] font-medium text-white">
                        {projects.length === 0 ? 'No projects yet' : 'No projects match your search'}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[#999999]">
                        {projects.length === 0 ? 'Your designs will appear here once you create one.' : 'Try a different search term.'}
                      </span>
                    </span>
                    {projects.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setCustomSizeOpen(true)}
                        className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white px-5 text-[12px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING}`}
                      >
                        <Plus size={14} /> Create a design
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        className={`inline-flex min-h-[44px] items-center rounded-full border border-[#262626] bg-[#1c1c1c] px-5 text-[12px] font-medium text-white transition hover:border-white/40 active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING}`}
                      >
                        Clear search
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                    {filteredProjects.map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => openProjectCard(project)}
                        className={`group w-[200px] shrink-0 text-left motion-reduce:active:scale-100 active:scale-[0.98] ${FOCUS_RING} rounded-[15px]`}
                        aria-label={`Open project ${project.name}`}
                      >
                        <ProjectArtwork project={project} />
                        <span className="mt-2 block truncate text-[13px] font-medium text-white">{project.name}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-[#999999]">
                          {project.width && project.height ? `${project.width} × ${project.height} · ` : ''}
                          {new Date(project.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="mt-10" aria-label="Try a starter layout">
                <div className="mb-3 flex items-end justify-between">
                  <div>
                    <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">Try a starter layout</h2>
                    <p className="mt-1 text-[11px] text-[#999999]">Editable text and design layers on the same canvas.</p>
                  </div>
                  <LayoutTemplate size={18} className="text-[#999999]" aria-hidden />
                </div>
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                  {STARTERS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openCanvasDimensions(item.width, item.height, item.formatId, item.id)}
                      className={`group w-[260px] shrink-0 rounded-[15px] border border-[#262626] bg-[#141414] p-2.5 text-left transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] ${FOCUS_RING}`}
                    >
                      <span
                        className="flex aspect-[4/3] w-full flex-col justify-between rounded-[10px] border border-white/5 p-3.5 transition group-hover:scale-[.99]"
                        style={{ backgroundColor: item.color, color: item.ink }}
                      >
                        <span className="text-[8px] font-bold tracking-[.16em]" style={{ color: item.accent }}>
                          {item.label}
                        </span>
                        <span className="max-w-[180px] text-[21px] font-semibold leading-[.98] tracking-[-.04em]">
                          {item.headline}
                        </span>
                        <span className="flex justify-between text-[8px] font-medium text-[#999999]">
                          <span>PIXELIFY STUDIO</span>
                          <span>{item.ratio}</span>
                        </span>
                      </span>
                      <span className="mt-2 block text-[12px] font-medium text-white">{item.title}</span>
                    </button>
                  ))}
                </div>
              </section>

              {filteredPilot.length ? (
                <section className="mt-10" aria-label="Art-directed templates">
                  <div className="mb-3 flex items-end justify-between">
                    <div>
                      <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">Art-directed templates</h2>
                      <p className="mt-1 text-[11px] text-[#999999]">20 original, fully editable compositions</p>
                    </div>
                    <LayoutTemplate size={17} className="text-[#999999]" aria-hidden />
                  </div>
                  <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                    {filteredPilot.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openTemplateRatio(item.ratio || '1:1', item.id)}
                        className={`group w-[230px] shrink-0 text-left ${FOCUS_RING} rounded-[15px]`}
                        aria-label={`Use template ${item.title}`}
                      >
                        <span className="flex aspect-[4/3] w-full flex-col justify-between overflow-hidden rounded-[15px] border border-[#262626] p-3 transition group-hover:border-[#3a3a3a]" style={{ background: item.bg, color: item.ink }}>
                          <span className="text-[8px] font-bold tracking-[.13em]" style={{ color: item.accent }}>{item.eyebrow}</span>
                          <span className="whitespace-pre-line text-[clamp(17px,2vw,26px)] font-bold leading-[.92]" style={{ fontFamily: item.headlineFont }}>{item.headline}</span>
                          <span className="flex justify-between text-[8px] opacity-70"><span>{item.category}</span><span>{item.ratio}</span></span>
                        </span>
                        <span className="mt-2 block truncate text-[12px] font-medium text-white">{item.title}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-[#888888]">{item.tags?.join(' · ')}</span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}

              <button
                type="button"
                onClick={openIconStudio}
                className={`mt-10 flex w-full items-center gap-4 rounded-[15px] border border-[#262626] bg-[#141414] p-4 text-left transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] ${FOCUS_RING}`}
              >
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[13px] border border-[#262626] bg-[#1c1c1c] text-[#999999]">
                  <Shapes size={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-[14px] font-semibold text-white">
                    Photos &amp; Icons
                    <span className="rounded-full border border-[#262626] bg-[#1c1c1c] px-1.5 py-0.5 text-[8px] font-bold tracking-[.08em] text-white">
                      NEW
                    </span>
                  </span>
                  <span className="mt-1 block text-[11px] text-[#999999]">
                    {ICON_TOTAL.toLocaleString()} open-source icons — offline, recolourable and vector-clean.
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-[#666666]" />
              </button>

              <button
                type="button"
                onClick={() => setCustomSizeOpen(true)}
                className={`mt-4 flex w-full items-center gap-3 rounded-[15px] border border-dashed border-[#262626] bg-[#141414] p-4 text-left transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] ${FOCUS_RING}`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-[11px] border border-[#262626] bg-[#1c1c1c] text-[#999999]">
                  <FileImage size={19} />
                </span>
                <span className="flex-1">
                  <span className="block text-[13px] font-semibold text-white">Custom canvas size</span>
                  <span className="mt-0.5 block text-[11px] text-[#999999]">Set exact dimensions up to 24 megapixels</span>
                </span>
                <ChevronRight size={17} className="text-[#666666]" />
              </button>

              <section className="mt-10" aria-label="All sizes by group">
                <button
                  type="button"
                  aria-expanded={sizesVisible}
                  onClick={() => {
                    const next = nextAllSizesToggleState({ manualOpen: allSizesOpen, forcedOpen: forcedSizesOpen, collapsed: sizesCollapsed });
                    setAllSizesOpen(next.manualOpen);
                    setSizesCollapsed(next.collapsed);
                    if (resolveAllSizesVisible(next)) void ensureTaxonomy();
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[15px] border border-[#262626] bg-[#141414] px-4 py-3 text-left transition-colors duration-150 hover:border-[#3a3a3a] hover:bg-[#1c1c1c] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS_RING}`}
                >
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-white">All sizes by group</span>
                    <span className="mt-0.5 block text-[11px] text-[#999999]">
                      {taxonomyLoading
                        ? 'Loading sizes…'
                        : taxonomyGroups
                          ? `${taxonomyPresetTotal} more sizes — paper, passport, merch, ads and more`
                          : 'Paper, passport, merch, ads and hundreds more'}
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    aria-hidden
                    className={`shrink-0 text-[#999999] transition-transform duration-150 motion-reduce:transition-none ${sizesVisible ? 'rotate-180' : ''}`}
                  />
                </button>
                {taxonomyError ? (
                  <p role="alert" className="mt-3 rounded-[12px] border border-[#ff5577]/30 bg-[#ff5577]/10 px-3.5 py-2.5 text-xs text-[#ff8fa3]">
                    {taxonomyError}
                  </p>
                ) : null}
                {sizesVisible ? (
                  <div className="mt-4">
                    {category === 'social' && !query && (
                      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by platform">
                        {SOCIAL_PLATFORMS.map((plat) => {
                          const active = socialPlatform === plat;
                          return (
                            <button
                              key={plat}
                              type="button"
                              onClick={() => setSocialPlatform(plat)}
                              className={`min-h-[44px] rounded-full border px-3 py-1 text-[11px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] motion-reduce:active:scale-100 ${
                                active
                                  ? 'border-white bg-white text-black'
                                  : 'border-[#262626] bg-[#141414] text-[#999999] hover:border-[#3a3a3a] hover:text-white'
                              } ${FOCUS_RING}`}
                            >
                              {plat === 'all' ? 'All platforms' : STUDIO_PLATFORM_LABELS[plat]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {taxonomyLoading && !taxonomyGroups ? (
                      <div className="space-y-3 py-2" aria-busy="true" aria-label="Loading sizes">
                        {[0, 1, 2].map((index) => (
                          <span key={index} className="block h-[52px] animate-pulse rounded-[15px] border border-[#262626] bg-[#141414] motion-reduce:animate-none" />
                        ))}
                        <span className="sr-only">Loading sizes…</span>
                      </div>
                    ) : null}
                    <Section
                      title={searching ? 'Matching formats' : category !== 'for-you' ? 'Available designs' : 'Quick picks'}
                      items={quickSizeItems}
                    />
                    {taxonomyRenderGroups.length > 0 ? (
                      <div aria-label={searching ? 'More sizes matching your search' : 'All sizes by group'}>
                        <div className="mb-3 flex items-center justify-between">
                          <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">
                            {searching ? 'More sizes' : 'All sizes by group'}
                          </h2>
                          <span className="text-xs text-[#999999]">{taxonomyPresetTotal} sizes</span>
                        </div>
                        {taxonomyRenderGroups.map((group) => (
                          <TaxonomyGroupSection key={group.slug} group={group} />
                        ))}
                        {taxonomyTruncated ? (
                          <p className="mb-2 text-[11px] text-[#999999]">
                            Showing the first {DASHBOARD_TAXONOMY_SEARCH_CAP} matching sizes — refine your search to narrow the list.
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>

              {showNoResults ? (
                <div className="mt-8 rounded-[15px] border border-[#262626] bg-[#141414] px-5 py-12 text-center">
                  <ImageIcon className="mx-auto mb-3 text-[#666666]" size={24} aria-hidden />
                  <p className="text-sm font-medium text-white">No matching templates or sizes</p>
                  <p className="mt-1 text-xs text-[#999999]">Try another search, or clear it to see everything again.</p>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className={`mt-4 inline-flex min-h-[44px] items-center rounded-full bg-white px-5 text-[12px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] motion-reduce:active:scale-100 ${FOCUS_RING}`}
                  >
                    Clear search
                  </button>
                </div>
              ) : null}

              <div className="mt-8 flex items-center gap-2 border-t border-[#262626] pt-4 text-[10px] text-[#999999]">
                <Cpu size={13} className="text-[#999999]" aria-hidden /> On-device AI image tools are integrated inside Pixelify Studio Editor.
              </div>
            </div>
          </main>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void openImage(file);
        }}
      />

      {customSizeOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCustomSizeOpen(false);
          }}
        >
          <form
            onSubmit={createCustom}
            className="w-full max-w-[390px] rounded-[20px] border border-[#262626] bg-[#141414] p-5 shadow-[0_24px_70px_rgba(0,0,0,.7)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="custom-title"
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="custom-title" className="text-lg font-semibold text-white">Custom size</h2>
                <p className="mt-1 text-xs text-[#999999]">Choose the pixel dimensions for your canvas.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCustomSizeOpen(false);
                  setFormError('');
                }}
                aria-label="Close custom size"
                className={`grid h-11 w-11 place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white ${FOCUS_RING}`}
              >
                <X size={17} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] font-medium text-[#999999]">
                Width (px)
                <input
                  type="number"
                  min={64}
                  max={MAX_SIDE}
                  value={width}
                  onChange={(event) => setWidth(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
                />
              </label>
              <label className="text-[11px] font-medium text-[#999999]">
                Height (px)
                <input
                  type="number"
                  min={64}
                  max={MAX_SIDE}
                  value={height}
                  onChange={(event) => setHeight(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
                />
              </label>
            </div>
            <p className="mt-3 text-[10px] leading-4 text-[#666666]">
              Canvas size is limited to 8,192 px per side and 24 MP to protect browser memory.
            </p>
            {formError ? <p role="alert" className="mt-3 text-xs text-[#ff5577]">{formError}</p> : null}
            <button
              disabled={opening}
              type="submit"
              className={`mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.97] motion-reduce:active:scale-100 disabled:opacity-60 ${FOCUS_RING}`}
            >
              Create canvas <ArrowRight size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
