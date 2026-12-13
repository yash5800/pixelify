'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight, Camera, Check, ChevronDown, ChevronRight, CircleHelp, FileImage, FileText, Image as ImageIcon,
  LayoutTemplate, MonitorPlay, Palette, Plus, Printer, Search, Shapes, Sparkles, Upload, X,
} from 'lucide-react';
import { stageHandoff } from '@/lib/workspaceHandoff';
import { ICON_TOTAL } from '@/data/icons';
import {
  buildStudioEditorUrlParams,
  filterPresetGroups,
  loadSizePresetGroups,
  MAX_STUDIO_PIXELS,
  MAX_STUDIO_SIDE,
  QUICK_PRESET_GROUP_SLUG,
  STUDIO_FORMAT_PRESETS,
  STUDIO_PLATFORM_LABELS,
  type SizePresetGroup,
  type StudioFormatCategory,
  type StudioFormatPlatform,
  type StudioFormatPreset,
} from '@/lib/studioFormats';
import { PREMIUM_PILOT_TEMPLATES } from '@/Real_Assests/templates/premiumPilot';

type CategoryId = 'for-you' | StudioFormatCategory;
type Ratio = string;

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

const CATEGORIES: { id: CategoryId; label: string; icon: typeof Sparkles }[] = [
  { id: 'for-you', label: 'For you', icon: Sparkles },
  { id: 'social', label: 'Social media', icon: Palette },
  { id: 'presentation', label: 'Presentations', icon: MonitorPlay },
  { id: 'docs-resume', label: 'Resume & Docs', icon: FileText },
  { id: 'photo', label: 'Photo editor', icon: Camera },
  { id: 'print', label: 'Printables', icon: Printer },
];

const MAX_SIDE = MAX_STUDIO_SIDE;
const MAX_PIXELS = MAX_STUDIO_PIXELS;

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
  const [openTaxonomySlugs, setOpenTaxonomySlugs] = useState<ReadonlySet<string>>(new Set());
  const taxonomyLoadingRef = useRef(false);
  const locale = pathname.split('/').filter(Boolean)[0];
  const prefix = locale && /^[a-z]{2}$/.test(locale) && locale !== 'create' ? `/${locale}` : '';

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
  const taxonomyHasResults = taxonomyVisibleGroups.some((g) => g.presets.length > 0);
  const taxonomyPresetTotal = useMemo(
    () => taxonomyVisibleGroups.reduce((sum, g) => sum + g.presets.length, 0),
    [taxonomyVisibleGroups]
  );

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

  function close() {
    router.push(prefix ? `/${prefix.slice(1)}/` : '/');
  }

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
            className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] active:scale-[0.98]"
          >
            <span className="relative flex h-[132px] items-center justify-center overflow-hidden rounded-[15px] border border-[#262626] bg-[#141414] transition-[border-color,background-color,box-shadow] duration-150 group-hover:border-[#3a3a3a] group-hover:bg-[#1c1c1c] group-hover:shadow-[0_12px_36px_rgba(0,0,0,0.45)] sm:h-[154px]">
              <span
                className="relative grid h-[76px] w-[76px] place-items-center rounded-[17px] border border-white/15 text-white shadow-[0_8px_24px_rgba(0,0,0,.45)] transition-transform duration-150 group-hover:scale-105"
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
                <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#0099ff]/40 bg-[#0099ff]/15 px-2 py-0.5 text-[9px] font-semibold text-[#66c2ff]">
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

  const PilotSection = ({ title }: { title: string }) => filteredPilot.length ? (
    <section className="mb-9" aria-label={title}>
      <div className="mb-3 flex items-end justify-between"><div><h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">{title}</h2><p className="mt-1 text-[11px] text-[#999]">20 original, fully editable compositions</p></div><LayoutTemplate size={17} className="text-[#0099ff]" /></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {filteredPilot.map((item) => <button key={item.id} type="button" onClick={() => openTemplateRatio(item.ratio || '1:1', item.id)} className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff]">
          <span className="flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-[14px] border border-[#262626] p-3 transition group-hover:border-[#0099ff]/60" style={{ background: item.bg, color: item.ink }}>
            <span className="text-[8px] font-bold tracking-[.13em]" style={{ color: item.accent }}>{item.eyebrow}</span><span className="whitespace-pre-line text-[clamp(17px,2vw,26px)] font-bold leading-[.92]" style={{ fontFamily: item.headlineFont }}>{item.headline}</span><span className="flex justify-between text-[8px] opacity-70"><span>{item.category}</span><span>{item.ratio}</span></span>
          </span><span className="mt-2 block truncate text-[12px] font-medium text-white">{item.title}</span><span className="mt-0.5 block truncate text-[10px] text-[#888]">{item.tags?.join(' · ')}</span>
        </button>)}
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
                className="group min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#090909] active:scale-[0.98] motion-reduce:active:scale-100"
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
                    <span className="absolute bottom-2.5 right-2.5 rounded-full border border-[#0099ff]/40 bg-[#0099ff]/15 px-2 py-0.5 text-[9px] font-semibold text-[#66c2ff]">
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

  return (
    <main className="ai-studio fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-0 backdrop-blur-md sm:p-4 lg:p-7" aria-label="Create a design">
      <div className="relative flex h-full max-h-[920px] w-full max-w-[1480px] overflow-hidden border border-[#262626] bg-[#090909] text-white shadow-[0_24px_90px_rgba(0,0,0,.85)] sm:rounded-[22px]">
        <aside className="hidden w-[258px] shrink-0 flex-col border-r border-[#262626] bg-[#141414] p-5 sm:flex lg:w-[306px] lg:p-8">
          <div className="mb-7 flex items-center justify-between">
            <div>
              <h1 className="text-[28px] font-semibold leading-tight tracking-[-.045em] text-white">
                Create a<br />design
              </h1>
              <p className="mt-1 text-[11px] text-[#999999]">Pixelify Studio</p>
            </div>
            <button
              onClick={close}
              type="button"
              className="grid h-9 w-9 place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#999999] transition-colors hover:bg-[#262626] hover:text-white"
              aria-label="Close create dialog"
            >
              <X size={18} />
            </button>
          </div>
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto" aria-label="Design categories">
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                aria-current={category === id ? 'page' : undefined}
                className={`flex min-h-[43px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[13px] transition ${
                  category === id
                    ? 'border border-[#0099ff]/40 bg-[#0099ff]/12 font-medium text-white'
                    : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
                }`}
              >
                <Icon size={17} className={category === id ? 'text-[#0099ff]' : ''} />
                <span className="flex-1">{label}</span>
                {category === id && <Check size={14} className="text-[#0099ff]" />}
              </button>
            ))}
            <div className="my-3 border-t border-[#262626]" />
            <button
              type="button"
              onClick={() => setCustomSizeOpen(true)}
              className="flex min-h-[43px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[13px] text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white"
            >
              <Plus size={17} className="text-[#0099ff]" /> Custom size
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="flex min-h-[43px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[13px] text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white disabled:opacity-60"
            >
              <Upload size={17} className="text-[#0099ff]" /> {uploading ? 'Opening image…' : 'Upload an image'}
            </button>
            <button
              type="button"
              onClick={openIconStudio}
              className="flex min-h-[43px] w-full items-center gap-3 rounded-[12px] px-3 text-left text-[13px] text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white"
            >
              <Shapes size={17} className="text-[#0099ff]" /> Photos &amp; Icons
            </button>
            <p className="px-3 pt-5 text-[10px] leading-4 text-[#666666]">
              Still-image canvases run locally on-device with full layers, smart elements, and AI tools.
            </p>
          </nav>
          <div className="mt-4 flex items-center gap-2 border-t border-[#262626] pt-4 text-[11px] text-[#999999]">
            <CircleHelp size={14} className="text-[#0099ff]" /> Edits stay in your browser
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col bg-[#090909]">
          <header className="flex items-center gap-3 border-b border-[#262626] bg-[#141414] px-4 py-3 sm:hidden">
            <span className="flex-1 text-[17px] font-semibold text-white">Create a design</span>
            <button
              onClick={close}
              type="button"
              className="grid h-9 w-9 place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
              aria-label="Close create dialog"
            >
              <X size={20} />
            </button>
          </header>
          <nav className="flex gap-1.5 overflow-x-auto border-b border-[#262626] bg-[#141414] px-3 py-2 sm:hidden" aria-label="Design categories">
            {CATEGORIES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                aria-pressed={category === id}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] ${
                  category === id
                    ? 'bg-white font-semibold text-black'
                    : 'bg-[#1c1c1c] text-[#999999] hover:text-white'
                }`}
              >
                <Icon size={13} />
                {label}
              </button>
            ))}
          </nav>
          <div className="border-b border-[#262626] px-4 py-4 sm:px-6 lg:px-8">
            <label className="flex h-[48px] items-center gap-3 rounded-[12px] border border-[#262626] bg-[#141414] px-3.5 transition focus-within:border-[#0099ff] focus-within:ring-2 focus-within:ring-[#0099ff]/15">
              <Search size={18} className="shrink-0 text-[#999999]" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="What would you like to create?"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-[#666666]"
                aria-label="Search design formats"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-[#999999] hover:text-white">
                  <X size={16} />
                </button>
              )}
            </label>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            {formError ? (
              <p role="alert" className="mb-4 rounded-[12px] border border-[#ff5577]/30 bg-[#ff5577]/10 px-3.5 py-2.5 text-xs text-[#ff8fa3]">
                {formError}
              </p>
            ) : null}
            {category === 'for-you' && !query && (
              <>
                <Section
                  title="Frequently used"
                  items={STUDIO_FORMAT_PRESETS.filter((item) =>
                    ['instagram-story', 'youtube-thumbnail', 'presentation-16-9', 'docs-auto', 'resume-a4', 'pinterest-pin', 'linkedin-background', 'x-post'].includes(item.id)
                  )}
                />
                <Section
                  title="Social platforms & covers"
                  items={STUDIO_FORMAT_PRESETS.filter((item) =>
                    ['instagram-post', 'youtube-banner', 'facebook-post', 'facebook-cover', 'whatsapp-status', 'linkedin-post', 'instagram-portrait', 'photo-edit'].includes(item.id)
                  )}
                />
                <PilotSection title="Art-directed template pilot" />
                <button
                  type="button"
                  onClick={openIconStudio}
                  className="mb-8 flex w-full items-center gap-4 rounded-[15px] border border-[#262626] bg-gradient-to-r from-[#141414] to-[#101a24] p-4 text-left transition hover:border-[#0099ff]/60 hover:from-[#161616]"
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[13px] border border-[#0099ff]/30 bg-[#0099ff]/10 text-[#66c2ff]">
                    <Shapes size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[14px] font-semibold text-white">
                      Photos &amp; Icons
                      <span className="rounded-full border border-[#00ff85]/30 bg-[#00ff85]/10 px-1.5 py-0.5 text-[8px] font-bold tracking-[.08em] text-[#00ff85]">
                        NEW
                      </span>
                    </span>
                    <span className="mt-1 block text-[11px] text-[#999999]">
                      {ICON_TOTAL.toLocaleString()} open-source icons — offline, recolourable and vector-clean.
                    </span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-[#666666]" />
                </button>
                <section className="mb-8">
                  <div className="mb-3 flex items-end justify-between">
                    <div>
                      <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">Try a starter layout</h2>
                      <p className="mt-1 text-[11px] text-[#999999]">Editable text and design layers on the same canvas.</p>
                    </div>
                    <LayoutTemplate size={18} className="text-[#0099ff]" />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {STARTERS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openCanvasDimensions(item.width, item.height, item.formatId, item.id)}
                        className="group rounded-[15px] border border-[#262626] bg-[#141414] p-2.5 text-left transition hover:border-[#0099ff]/60 hover:bg-[#1c1c1c]"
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
                <button
                  type="button"
                  onClick={() => setCustomSizeOpen(true)}
                  className="flex w-full items-center gap-3 rounded-[15px] border border-dashed border-[#262626] bg-[#141414] p-4 text-left transition hover:border-[#0099ff]/60 hover:bg-[#1c1c1c]"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-[11px] border border-[#0099ff]/30 bg-[#0099ff]/10 text-[#0099ff]">
                    <FileImage size={19} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-[13px] font-semibold text-white">Custom canvas size</span>
                    <span className="mt-0.5 block text-[11px] text-[#999999]">Set exact dimensions up to 24 megapixels</span>
                  </span>
                  <ChevronRight size={17} className="text-[#666666]" />
                </button>
                <section className="mt-6" aria-label="All sizes by group">
                  <button
                    type="button"
                    aria-expanded={allSizesOpen}
                    onClick={() => {
                      const next = !allSizesOpen;
                      setAllSizesOpen(next);
                      if (next) void ensureTaxonomy();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-[15px] border border-[#262626] bg-[#141414] px-4 py-3 text-left transition-colors duration-150 hover:border-[#3a3a3a] hover:bg-[#1c1c1c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0099ff] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100"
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
                      className={`shrink-0 text-[#999999] transition-transform duration-150 motion-reduce:transition-none ${allSizesOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {taxonomyError ? (
                    <p role="alert" className="mt-3 rounded-[12px] border border-[#ff5577]/30 bg-[#ff5577]/10 px-3.5 py-2.5 text-xs text-[#ff8fa3]">
                      {taxonomyError}
                    </p>
                  ) : null}
                  {allSizesOpen && taxonomyLoading && !taxonomyGroups ? (
                    <p className="px-1 py-4 text-[12px] text-[#999999]">Loading sizes…</p>
                  ) : null}
                  {allSizesOpen && taxonomyGroups
                    ? taxonomyVisibleGroups.map((group) => <TaxonomyGroupSection key={group.slug} group={group} />)
                    : null}
                </section>
              </>
            )}
            {(category !== 'for-you' || query) && (
              <>
                <div className="mb-5">
                  <p className="text-[10px] font-semibold uppercase tracking-[.13em] text-[#666666]">
                    {query ? 'Search results' : 'Browse formats'}
                  </p>
                  <h2 className="mt-1 text-[22px] font-semibold tracking-[-.04em] text-white">
                    {query ? `Results for “${query}”` : CATEGORIES.find((item) => item.id === category)?.label}
                  </h2>
                  {category === 'social' && !query && (
                    <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by platform">
                      {SOCIAL_PLATFORMS.map((plat) => {
                        const active = socialPlatform === plat;
                        return (
                          <button
                            key={plat}
                            type="button"
                            onClick={() => setSocialPlatform(plat)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                              active
                                ? 'border-white bg-white text-black'
                                : 'border-[#262626] bg-[#141414] text-[#999999] hover:border-[#3a3a3a] hover:text-white'
                            }`}
                          >
                            {plat === 'all' ? 'All platforms' : STUDIO_PLATFORM_LABELS[plat]}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <Section title="Available designs" items={filtered} />
                {taxonomyVisibleGroups.length > 0 ? (
                  <section className="mb-9" aria-label={searching ? 'More sizes matching your search' : 'All sizes by group'}>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[17px] font-semibold tracking-[-.02em] text-white">
                        {searching ? 'More sizes' : 'All sizes by group'}
                      </h2>
                      <span className="text-xs text-[#999999]">{taxonomyPresetTotal} sizes</span>
                    </div>
                    {taxonomyVisibleGroups.map((group) => (
                      <TaxonomyGroupSection key={group.slug} group={group} />
                    ))}
                  </section>
                ) : taxonomyLoading ? (
                  <p className="mb-6 text-[12px] text-[#999999]">Loading more sizes…</p>
                ) : null}
                {taxonomyError ? (
                  <p role="alert" className="mb-4 rounded-[12px] border border-[#ff5577]/30 bg-[#ff5577]/10 px-3.5 py-2.5 text-xs text-[#ff8fa3]">
                    {taxonomyError}
                  </p>
                ) : null}
                <PilotSection title="Art-directed templates" />
                {filtered.length === 0 && !taxonomyHasResults && filteredPilot.length === 0 && (
                  <div className="rounded-[15px] border border-[#262626] bg-[#141414] px-5 py-12 text-center">
                    <ImageIcon className="mx-auto mb-3 text-[#666666]" size={24} />
                    <p className="text-sm font-medium text-white">No matching formats</p>
                    <p className="mt-1 text-xs text-[#999999]">Try another search or choose a category.</p>
                  </div>
                )}
              </>
            )}
            <div className="mt-8 flex items-center gap-2 border-t border-[#262626] pt-4 text-[10px] text-[#999999]">
              <Sparkles size={13} className="text-[#0099ff]" /> On-device AI image tools are integrated inside Pixelify Studio Editor.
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
        </div>
        {customSizeOpen && (
          <div
            className="absolute inset-0 z-10 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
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
                  className="grid h-8 w-8 place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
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
                    className="mt-1.5 h-10 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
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
                    className="mt-1.5 h-10 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-sm text-white outline-none focus:border-[#0099ff]"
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
                className="mt-5 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-60"
              >
                Create canvas <ArrowRight size={15} />
              </button>
            </form>
          </div>
        )}
      </div>
      <button
        onClick={close}
        type="button"
        aria-label="Close create dialog"
        className="absolute right-2 top-2 hidden h-11 w-11 place-items-center rounded-full border border-[#262626] bg-[#141414] text-white shadow-md hover:bg-[#1c1c1c] sm:grid lg:right-4 lg:top-4"
      >
        <X size={20} />
      </button>
    </main>
  );
}
