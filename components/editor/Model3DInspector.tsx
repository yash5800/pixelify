'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  Camera,
  Check,
  ChevronDown,
  Layers,
  Palette,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { resolveHfAssetUrl } from '@/lib/studioAssetsCdn';
import ToggleSwitch from './ToggleSwitch';
import {
  DEFAULT_MODEL3D_LOOK,
  MODEL3D_ANGLE_PRESETS,
  MODEL3D_BACKGROUND_SWATCHES,
  MODEL3D_COLOR_CONTROLS,
  MODEL3D_ENV_PRESETS,
  MODEL3D_LOOK_PRESETS,
  MODEL3D_NOISE_TYPES,
  MODEL3D_PRESET_CATEGORIES,
  MODEL3D_PRESET_LIBRARY,
  MODEL3D_QUICK_ENV_IDS,
  MODEL3D_QUICK_PRESET_IDS,
  MODEL3D_SURFACE_LIBRARY,
  getLibraryPreset,
  resolveLookSettings,
  resolveModel3DScene,
  surfaceTextureRef,
  type EnvPresetDef,
  type MaterialPresetDef,
} from '@/lib/model3dPresets';
import { resolveEffectiveLayer, type EffectiveLayerSettings } from '@/lib/model3dResolve';
import type {
  Model3DColorAdjustments,
  Model3DFillSettings,
  Model3DLookSettings,
  Model3DMaterialOverride,
  Model3DRenderLook,
  Model3DSceneSettings,
  Model3DTextureRef,
  StudioModel3DSpec,
} from '@/lib/studioTypes';
import HorizontalPillScroll from './HorizontalPillScroll';

interface Model3DInspectorProps {
  spec: StudioModel3DSpec;
  onUpdateSpec: (patch: Partial<StudioModel3DSpec>, commit?: boolean) => void;
  onBeginHistoryStep?: () => void;
  onClose?: () => void;
}

type InspectorTab = 'material' | 'scene' | 'look';

/* -------------------------------------------------------------------------- */
/*  Small UI primitives                                                       */
/* -------------------------------------------------------------------------- */

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
  onBegin,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (v: number) => void;
  onBegin?: () => void;
}) {
  const safe = Number.isFinite(value) ? value : min;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11.5px] leading-none">
        <span className="font-medium text-[#d4d4d8]">{label}</span>
        <span className="tabular-nums text-white">{display ?? safe}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, safe))}
        onPointerDown={onBegin}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer accent-[#0099ff]"
      />
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return <ToggleSwitch checked={checked} onChange={onChange} ariaLabel={label} />;
}

function ColorField({
  label,
  value,
  onChange,
  onBegin,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  onBegin?: () => void;
}) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#ffffff';
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[11.5px] font-medium text-[#d4d4d8]">{label}</span>
      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#303036] bg-[#111114] px-1.5 py-1 hover:border-[#3f3f46]">
        <span
          className="h-4 w-4 rounded-md border border-white/15"
          style={{ backgroundColor: safe }}
        />
        <span className="font-mono text-[10.5px] uppercase text-[#a1a1aa]">{safe}</span>
        <input
          type="color"
          value={safe}
          onPointerDown={onBegin}
          onChange={(e) => onChange(e.target.value)}
          className="h-0 w-0 opacity-0"
        />
      </label>
    </div>
  );
}

function Section({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-[#262626] bg-[#16161a]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left"
      >
        <span className="text-[12px] font-semibold text-white">{title}</span>
        <span className="flex items-center gap-1.5 text-[10.5px] text-[#a1a1aa]">
          {summary}
          <ChevronDown
            size={13}
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-[#262626] px-3 pb-3 pt-2.5">{children}</div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T, commit?: boolean) => void;
}) {
  return (
    <div className="flex rounded-lg border border-[#262626] bg-[#111114] p-0.5">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value, true)}
            className={`flex-1 cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
              active ? 'bg-[#0099ff] text-white shadow-sm' : 'text-[#a1a1aa] hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function SwatchSphere({
  swatch,
  imageUrl,
  size = 34,
}: {
  swatch?: string;
  imageUrl?: string;
  size?: number;
}) {
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-full border border-white/15 bg-cover bg-center shadow-inner"
      style={{
        width: size,
        height: size,
        background: imageUrl ? `center / cover no-repeat url(${imageUrl})` : swatch,
      }}
    >
      <span
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle at 32% 26%, rgba(255,255,255,0.75), rgba(255,255,255,0) 46%, rgba(0,0,0,0.18) 100%)',
        }}
      />
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*  Preset library modal                                                      */
/* -------------------------------------------------------------------------- */

function PresetLibraryModal({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (def: MaterialPresetDef) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const q = query.trim().toLowerCase();
  const activeCat = MODEL3D_PRESET_CATEGORIES.find((c) => c.id === category);
  const items = useMemo(
    () =>
      MODEL3D_PRESET_LIBRARY.filter((p) => {
        const matchCat =
          !activeCat ||
          activeCat.match.length === 0 ||
          activeCat.match.includes(p.category as never);
        const matchQuery = !q || p.label.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
        return matchCat && matchQuery;
      }),
    [activeCat, q]
  );

  return (
    <div
      data-studio-modal-root="true"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      style={{ colorScheme: 'dark' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-[min(94vw,640px)] flex-col overflow-hidden rounded-2xl border border-[#303036] bg-[#141416] text-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#262626] px-4 py-3">
          <h2 className="text-[14px] font-semibold text-white">
            Presets <span className="ml-1 font-normal text-[#a1a1aa]">{items.length}</span>
          </h2>
          <button
            type="button"
            aria-label="Close presets"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#a1a1aa] transition-colors hover:bg-[#1c1c20] hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
        <div className="space-y-2.5 border-b border-[#262626] px-4 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#111114] px-3 py-2 focus-within:border-[#0099ff]/60">
            <Search size={14} className="text-[#71717a]" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search presets…"
              className="w-full bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#71717a]"
            />
          </div>
          <HorizontalPillScroll
            ariaLabel="Preset categories"
            arrowVariant="curved"
            arrowSize={14}
            stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {MODEL3D_PRESET_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  category === cat.id
                    ? 'bg-[#0099ff] text-white'
                    : 'bg-[#1c1c20] text-[#a1a1aa] hover:bg-[#26262c] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </HorizontalPillScroll>
        </div>
        <div className="studio-hover-scroll grid grid-cols-3 gap-2 overflow-y-auto p-4 sm:grid-cols-4">
          {items.map((def) => (
            <button
              key={def.id}
              type="button"
              onClick={() => onPick(def)}
              className="group flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-[#262626] bg-[#16161a] px-2 pb-2 pt-3 text-center transition-all hover:-translate-y-0.5 hover:border-[#0099ff]/50 hover:bg-[#1c1c22] hover:shadow-md"
            >
              <SwatchSphere swatch={def.swatch} imageUrl={def.previewUrl} size={46} />
              <span className="w-full truncate text-[10.5px] font-medium text-[#e4e4e7]">
                {def.label}
              </span>
              <span className="text-[9px] uppercase tracking-wide text-[#71717a]">
                {def.category}
              </span>
            </button>
          ))}
          {items.length === 0 && (
            <p className="col-span-full py-8 text-center text-[12px] text-[#71717a]">
              No presets match “{query}”.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Environment modal                                                         */
/* -------------------------------------------------------------------------- */

function envSwatch(env: EnvPresetDef): string {
  const map: Record<string, string> = {
    'studio-basic': 'linear-gradient(160deg,#fafafa,#d4d4d8)',
    'studio-soft': 'linear-gradient(160deg,#fff4e8,#d6c3b2)',
    'studio-contrast': 'linear-gradient(150deg,#f5f5f6 0%,#c7cbd1 45%,#555b64 100%)',
    'studio-warm': 'linear-gradient(150deg,#ffe9cf,#e0ad7c 55%,#8f5f38)',
    'studio-octabox': 'linear-gradient(160deg,#ffffff,#d6deea 60%,#aab7c9)',
    'studio-sculpt': 'linear-gradient(160deg,#f1ede6,#b8aea1 60%,#7b7267)',
    'studio-colorful': 'linear-gradient(135deg,#ffd1dc,#c9d7ff 48%,#b8ffe0)',
    'studio-neon': 'linear-gradient(135deg,#1b1035,#ff2e9a 52%,#2fe6ff)',
    'city-day': 'linear-gradient(160deg,#bfe3ff 0%,#e8f4ff 48%,#8c9aa8 100%)',
    'city-street': 'linear-gradient(160deg,#b7d5f2,#d9d6cf 50%,#7b7d82)',
    'lobby-day': 'linear-gradient(160deg,#f5e6cf,#caa982 55%,#6f5540)',
    apartment: 'linear-gradient(160deg,#fff2df,#d8b28c 55%,#8d6c52)',
    'sky-clear': 'linear-gradient(160deg,#3f95ff,#bfe4ff 60%,#eaf6ff)',
    'sky-cloudy': 'linear-gradient(160deg,#8fa6bd,#dfe7ee 60%,#f6f8fa)',
    dawn: 'linear-gradient(160deg,#273c75,#f78fb3 55%,#ffd8a8)',
    sunset: 'linear-gradient(160deg,#2b2d6e,#ff7e5f 55%,#feb47b)',
    night: 'linear-gradient(160deg,#05060f,#1b2450 60%,#3a4a7a)',
    park: 'linear-gradient(160deg,#7ec8ff,#d9f1ff 45%,#7aaa62 100%)',
    forest: 'linear-gradient(160deg,#bfe6ff,#d7efc9 45%,#38663f 100%)',
    'horizon-dusk': 'linear-gradient(160deg,#352a5e,#ff9a76 55%,#ffd6a5)',
    'sky-fire': 'linear-gradient(150deg,#1b1026,#ff5e3a 55%,#ffc857)',
    'sky-qwantani': 'linear-gradient(160deg,#5d5f9e,#ffb3c6 55%,#ffe3b3)',
    'sky-kloppenheim': 'linear-gradient(160deg,#4d6fa8,#f5c6a5 55%,#fde8cf)',
    'abstract-neon-rim': 'radial-gradient(circle at 30% 30%,#ff4fd8,#2a0f4a 70%)',
    'abstract-ember-rim': 'radial-gradient(circle at 30% 30%,#ffb347,#5b1d0f 70%)',
    'abstract-ice-rim': 'radial-gradient(circle at 30% 30%,#9feeff,#173a5e 70%)',
    'abstract-silver-rim': 'radial-gradient(circle at 30% 30%,#ffffff,#6b7280 70%)',
    'abstract-blue': 'radial-gradient(circle at 30% 30%,#7cb8ff,#132a6b 75%)',
    'abstract-pink': 'radial-gradient(circle at 30% 30%,#ff9ccf,#5c1240 75%)',
    'abstract-violet': 'radial-gradient(circle at 30% 30%,#c6a4ff,#2e165e 75%)',
    'abstract-mint': 'radial-gradient(circle at 30% 30%,#9dffe0,#0f5145 75%)',
  };
  return map[env.id] || 'linear-gradient(160deg,#e4e4e7,#a1a1aa)';
}

function EnvironmentModal({
  selectedId,
  onClose,
  onPick,
  onUpload,
}: {
  selectedId: string;
  onClose: () => void;
  onPick: (env: EnvPresetDef) => void;
  onUpload: (file: File) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | EnvPresetDef['category']>('all');
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const q = query.trim().toLowerCase();
  const cats: Array<{ id: 'all' | EnvPresetDef['category']; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'studio', label: 'Studio' },
    { id: 'urban', label: 'Urban' },
    { id: 'sky', label: 'Sky' },
    { id: 'abstract', label: 'Abstract' },
  ];
  const items = MODEL3D_ENV_PRESETS.filter(
    (e) =>
      (category === 'all' || e.category === category) &&
      (!q || e.label.toLowerCase().includes(q) || e.id.includes(q))
  );
  return (
    <div
      data-studio-modal-root="true"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
      style={{ colorScheme: 'dark' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[82vh] w-[min(94vw,600px)] flex-col overflow-hidden rounded-2xl border border-[#303036] bg-[#141416] text-white shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#262626] px-4 py-3">
          <h2 className="text-[14px] font-semibold text-white">
            Environments <span className="ml-1 font-normal text-[#a1a1aa]">{items.length}</span>
          </h2>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#303036] bg-[#1c1c20] px-2.5 py-1.5 text-[11px] font-medium text-[#d4d4d8] transition-colors hover:border-[#0099ff]/60 hover:text-white"
            >
              <Upload size={12} /> Upload HDR
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".hdr,image/vnd.radiance"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  onUpload(f);
                  onClose();
                }
              }}
            />
            <button
              type="button"
              aria-label="Close environments"
              onClick={onClose}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#a1a1aa] transition-colors hover:bg-[#1c1c20] hover:text-white"
            >
              <X size={15} />
            </button>
          </div>
        </div>
        <div className="space-y-2.5 border-b border-[#262626] px-4 py-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#111114] px-3 py-2 focus-within:border-[#0099ff]/60">
            <Search size={14} className="text-[#71717a]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search environments…"
              className="w-full bg-transparent text-[12.5px] text-white outline-none placeholder:text-[#71717a]"
            />
          </div>
          <HorizontalPillScroll
            ariaLabel="Environment categories"
            arrowVariant="curved"
            arrowSize={14}
            stripClassName="flex gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  category === c.id
                    ? 'bg-[#0099ff] text-white'
                    : 'bg-[#1c1c20] text-[#a1a1aa] hover:bg-[#26262c] hover:text-white'
                }`}
              >
                {c.label}
              </button>
            ))}
          </HorizontalPillScroll>
        </div>
        <div className="studio-hover-scroll grid grid-cols-2 gap-2 overflow-y-auto p-4 sm:grid-cols-3">
          {items.map((env) => {
            const active = env.id === selectedId;
            return (
              <button
                key={env.id}
                type="button"
                onClick={() => onPick(env)}
                className={`group cursor-pointer overflow-hidden rounded-xl border bg-[#16161a] text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  active ? 'border-[#0099ff] ring-1 ring-[#0099ff]' : 'border-[#262626] hover:border-[#3f3f46]'
                }`}
              >
                <div
                  className="h-16 w-full"
                  style={{ background: envSwatch(env), backgroundSize: 'cover' }}
                />
                <div className="flex items-center justify-between px-2 py-1.5">
                  <span className="truncate text-[10.5px] font-medium text-[#e4e4e7]">
                    {env.label}
                  </span>
                  {active && <Check size={12} className="text-[#0099ff]" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Look preview tile                                                         */
/* -------------------------------------------------------------------------- */

function lookPreviewStyle(id: string): string {
  switch (id) {
    case 'toon':
      return 'linear-gradient(135deg,#ffd166 0%,#ffd166 38%,#ef476f 38%,#ef476f 72%,#118ab2 72%)';
    case 'comic':
      return 'radial-gradient(circle at 35% 30%,#fff 0%,#ffd6e0 35%,#ff5d8f 55%,#2b2d42 56%,#2b2d42 100%)';
    case 'soft-glow':
      return 'radial-gradient(circle at 38% 35%,#fff 0%,#ffd9ec 35%,#d6b8ff 70%,#b79cff)';
    case 'neon':
      return 'radial-gradient(circle at 35% 30%,#9dfcff 0%,#4fd1ff 30%,#ff3ea5 60%,#14052b 100%)';
    case 'pixel':
      return 'linear-gradient(135deg,#f8f9fa 0 25%,#ffd166 25% 50%,#118ab2 50% 75%,#ef476f 75%)';
    case 'riso':
      return 'radial-gradient(circle at 35% 30%,#ff5e7e 0%,#ff8a9e 40%,#2b3a8c 85%)';
    case 'line-art':
      return 'repeating-linear-gradient(135deg,#fff 0 6px,#18181b 6px 7px)';
    case 'sketch':
      return 'repeating-linear-gradient(45deg,#f6f1e7 0 4px,#2a2a30 4px 5px)';
    case 'holographic':
      return 'conic-gradient(from 210deg,#9dffcf,#9fd3ff,#d6b3ff,#ffb3d9,#ffe6a7,#9dffcf)';
    case 'wireframe':
      return 'radial-gradient(circle at 50% 50%,#18181b 1.5px,transparent 2px) 0 0/8px 8px, linear-gradient(145deg,#fafafa,#d4d4d8)';
    default:
      return 'radial-gradient(circle at 35% 30%,#fff 0%,#c7d2fe 35%,#6366f1 70%,#312e81)';
  }
}

/* -------------------------------------------------------------------------- */
/*  Inspector                                                                 */
/* -------------------------------------------------------------------------- */

export default function Model3DInspector({
  spec,
  onUpdateSpec,
  onBeginHistoryStep,
  onClose,
}: Model3DInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('material');
  const [selectedLayer, setSelectedLayer] = useState<string>('__all__');
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [envModalOpen, setEnvModalOpen] = useState(false);
  const [bloomOpen, setBloomOpen] = useState(false);
  const [colorOpen, setColorOpen] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const layers = spec.layerNames || [];
  const activeLayerKey =
    selectedLayer === '__all__' || layers.includes(selectedLayer)
      ? selectedLayer
      : '__all__';

  useEffect(() => {
    if (selectedLayer !== '__all__' && !layers.includes(selectedLayer)) {
      setSelectedLayer('__all__');
    }
  }, [layers, selectedLayer]);

  const sceneCfg = resolveModel3DScene(spec.scene);
  const look = resolveLookSettings(sceneCfg.look, sceneCfg.lookSettings);
  const lookPresetDef = MODEL3D_LOOK_PRESETS.find((p) => p.id === sceneCfg.look);

  const sampleLayerName = activeLayerKey === '__all__' ? layers[0] || '__all__' : activeLayerKey;
  const sampleOverride = spec.layerOverrides?.[sampleLayerName] || {};
  const eff: EffectiveLayerSettings = resolveEffectiveLayer(
    sampleLayerName,
    sampleOverride,
    spec
  );

  /* -------------------------- update helpers -------------------------- */

  const targetsForUpdate = (): string[] => {
    if (activeLayerKey === '__all__') return layers;
    return [activeLayerKey];
  };

  const updateMaterial = (patch: Partial<Model3DMaterialOverride>, commit = false) => {
    const targets = targetsForUpdate();
    if (targets.length === 0) {
      onUpdateSpec(
        {
          material: (patch.preset as StudioModel3DSpec['material']) ?? spec.material,
          tintColor: patch.color !== undefined ? patch.color : spec.tintColor,
        },
        commit
      );
      return;
    }
    const nextOverrides: Record<string, Model3DMaterialOverride> = {
      ...(spec.layerOverrides || {}),
    };
    for (const name of targets) {
      const prev = nextOverrides[name] || {};
      const merged: Model3DMaterialOverride = { ...prev, ...patch };
      if (patch.fill !== undefined || prev.fill !== undefined) {
        merged.fill = {
          ...(prev.fill || {}),
          ...(patch.fill || {}),
          ...(prev.fill?.noise || patch.fill?.noise
            ? {
                noise: {
                  ...(prev.fill?.noise || {}),
                  ...(patch.fill?.noise || {}),
                },
              }
            : {}),
        };
      }
      nextOverrides[name] = merged;
    }
    onUpdateSpec({ layerOverrides: nextOverrides }, commit);
  };

  const updateFill = (
    patch: Partial<Omit<Model3DFillSettings, 'noise'>> & {
      noise?: Partial<Model3DFillSettings['noise']>;
    },
    commit = false
  ) => {
    updateMaterial({ fill: patch }, commit);
  };

  const setFillType = (type: Model3DFillSettings['type']) => {
    const patch: Partial<Omit<Model3DFillSettings, 'noise'>> & {
      noise?: Partial<Model3DFillSettings['noise']>;
    } = { type };
    const materialPatch: Partial<Model3DMaterialOverride> = { fill: patch };
    if (type === 'texture' && !eff.texture) {
      const first = MODEL3D_SURFACE_LIBRARY[0];
      materialPatch.texture = surfaceTextureRef(first);
      materialPatch.color = '#ffffff';
    }
    const targets = targetsForUpdate();
    if (targets.length === 0) {
      onUpdateSpec(
        {
          material: spec.material,
          tintColor: type === 'texture' ? '#ffffff' : spec.tintColor,
        },
        true
      );
      return;
    }
    const nextOverrides: Record<string, Model3DMaterialOverride> = {
      ...(spec.layerOverrides || {}),
    };
    for (const name of targets) {
      const prev = nextOverrides[name] || {};
      nextOverrides[name] = {
        ...prev,
        ...materialPatch,
        fill: { ...(prev.fill || {}), ...patch },
      };
    }
    onUpdateSpec({ layerOverrides: nextOverrides }, true);
  };

  const applyPreset = (def: MaterialPresetDef, commit = true) => {
    const targets = targetsForUpdate();
    const nextPatch: Model3DMaterialOverride = {
      preset: def.id,
      ...def.override,
      fill: def.override.fill
        ? {
            ...def.override.fill,
            noise: { ...(def.override.fill.noise || {}) },
          }
        : undefined,
      texture: def.override.texture ? { ...def.override.texture } : def.override.texture,
    };
    if (targets.length === 0) {
      onUpdateSpec(
        {
          material: def.id,
          tintColor: def.override.color,
        },
        commit
      );
      return;
    }
    const nextOverrides: Record<string, Model3DMaterialOverride> = {
      ...(spec.layerOverrides || {}),
    };
    for (const name of targets) {
      nextOverrides[name] = {
        ...nextPatch,
        fill: nextPatch.fill
          ? { ...nextPatch.fill, noise: { ...(nextPatch.fill.noise || {}) } }
          : undefined,
      };
    }
    onUpdateSpec({ layerOverrides: nextOverrides, tintColor: undefined }, commit);
  };

  const restoreMaterials = () => {
    if (activeLayerKey === '__all__' || layers.length === 0) {
      onUpdateSpec({ layerOverrides: {}, material: 'original', tintColor: undefined }, true);
      return;
    }
    const nextOverrides = { ...(spec.layerOverrides || {}) };
    delete nextOverrides[activeLayerKey];
    onUpdateSpec({ layerOverrides: nextOverrides }, true);
  };

  const applyToAllLayers = () => {
    if (layers.length === 0) return;
    if (activeLayerKey === '__all__') {
      onUpdateSpec({}, true);
      return;
    }
    const source = spec.layerOverrides?.[activeLayerKey];
    if (!source) {
      onUpdateSpec({ layerOverrides: {}, material: 'original' }, true);
      return;
    }
    const nextOverrides: Record<string, Model3DMaterialOverride> = {};
    for (const name of layers) {
      nextOverrides[name] = {
        ...source,
        fill: source.fill
          ? { ...source.fill, noise: { ...(source.fill.noise || {}) } }
          : undefined,
        texture: source.texture ? { ...source.texture } : source.texture,
      };
    }
    onUpdateSpec({ layerOverrides: nextOverrides }, true);
  };

  const updateScene = (patch: Partial<Model3DSceneSettings>, commit = false) => {
    onUpdateSpec({ scene: { ...(spec.scene || {}), ...patch } }, commit);
  };

  const updateDirectional = (
    patch: Partial<NonNullable<Model3DSceneSettings['directional']>>,
    commit = false
  ) => {
    const prev = sceneCfg.directional;
    updateScene(
      {
        directional: {
          enabled: patch.enabled ?? prev.enabled,
          color: patch.color ?? prev.color,
          intensity: patch.intensity ?? prev.intensity,
          pad: { ...prev.pad, ...(patch.pad || {}) },
        },
        keyLightEnabled: patch.enabled ?? prev.enabled,
      },
      commit
    );
  };

  const updateLook = (patch: Partial<Model3DLookSettings>, commit = false) => {
    updateScene(
      {
        look: sceneCfg.look,
        lookSettings: {
          ...(sceneCfg.lookSettings || {}),
          preset: sceneCfg.look,
          ...patch,
        },
      },
      commit
    );
  };

  const updateColorAdjustments = (
    patch: Partial<Model3DColorAdjustments>,
    commit = false
  ) => {
    updateLook(
      {
        colorAdjustments: {
          ...look.colorAdjustments,
          ...patch,
        },
      },
      commit
    );
  };

  const pickLook = (id: string) => {
    updateScene({ look: id as Model3DRenderLook, lookSettings: { preset: id } }, true);
  };

  const resetLook = () => {
    updateScene(
      {
        look: 'studio',
        lookSettings: {
          preset: 'studio',
          colorAdjustments: { ...(DEFAULT_MODEL3D_LOOK.colorAdjustments || {}) },
        },
      },
      true
    );
  };

  const selectAngle = (yawDeg: number, pitchDeg: number, rollDeg: number) => {
    onUpdateSpec(
      {
        yawDeg,
        pitchDeg,
        rollDeg,
        zoom: 1,
      },
      true
    );
  };

  const handleTextureUpload = (file: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return;
    }
    if (file.size > 16 * 1024 * 1024) return;
    const url = URL.createObjectURL(file);
    const ref: Model3DTextureRef = {
      id: `upload:${file.name}:${Date.now()}`,
      name: file.name,
      url,
    };
    updateMaterial(
      {
        fill: { type: 'texture', scale: 1, relief: 0.3 },
        texture: ref,
        color: '#ffffff',
      },
      true
    );
  };

  const handleEnvUpload = (file: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    updateScene({ customEnvUrl: url }, true);
  };

  const activePresetId = eff.preset || 'original';

  const quickPresets = MODEL3D_QUICK_PRESET_IDS.map((id) => getLibraryPreset(id)).filter(
    Boolean
  ) as MaterialPresetDef[];

  const quickEnvs = MODEL3D_QUICK_ENV_IDS.map((id) =>
    MODEL3D_ENV_PRESETS.find((e) => e.id === id)
  ).filter(Boolean) as EnvPresetDef[];

  const currentEnvId = sceneCfg.envPreset;
  const currentEnvDef = MODEL3D_ENV_PRESETS.find((e) => e.id === currentEnvId);

  const ior = (1 + 0.4 * eff.reflectivity) / Math.max(0.2, 1 - 0.4 * eff.reflectivity);
  const tintStrength = Number.isFinite(eff.attenuationDistance)
    ? 1 / (1 + Math.max(0, eff.attenuationDistance))
    : 0;

  /* ------------------------------ render ------------------------------ */

  const panelContent = (
    <div
      data-model3d-inspector="true"
      className="flex h-full flex-col bg-[#141414] text-white"
      style={{ colorScheme: 'dark' }}
    >
      {/* Header matching DepthTextDrawer / EffectsDrawer */}
      <div className="flex shrink-0 items-center justify-between border-b border-[#262626] px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] bg-gradient-to-br from-[#0099ff] to-[#6366f1] text-[10px] font-black text-white shadow-sm">
            3D
          </span>
          <h2 className="truncate text-[15px] font-semibold tracking-tight text-white">
            3D Studio
          </h2>
          {spec.label && (
            <span className="max-w-[100px] truncate rounded-full border border-[#262626] bg-[#16161a] px-2 py-0.5 text-[10px] font-medium text-[#a1a1aa]">
              {spec.label}
            </span>
          )}
        </div>
        {onClose && (
          <button
            type="button"
            aria-label="Close 3D Studio"
            onClick={onClose}
            className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Scrollable body */}
      <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-3.5">
        {/* Tab pills */}
        <div className="flex rounded-full border border-[#262626] bg-[#111114] p-1">
          {(
            [
              { id: 'material' as const, label: 'Material', Icon: Palette },
              { id: 'scene' as const, label: 'Scene', Icon: Sun },
              { id: 'look' as const, label: 'Look', Icon: Sparkles },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11.5px] font-semibold transition-all ${
                tab === id
                  ? 'bg-[#0099ff] text-white shadow-sm'
                  : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <Icon size={12.5} />
              {label}
            </button>
          ))}
        </div>

        {/* Layer chips */}
        {layers.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="flex shrink-0 items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-[#71717a]">
              <Layers size={11} />
            </span>
            <HorizontalPillScroll
              ariaLabel="3D model layers"
              arrowVariant="curved"
              arrowSize={13}
              className="flex-1"
              stripClassName="flex items-center gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => setSelectedLayer('__all__')}
                className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
                  activeLayerKey === '__all__'
                    ? 'bg-[#0099ff] text-white'
                    : 'border border-[#262626] bg-[#1c1c20] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                }`}
              >
                All
              </button>
              {layers.map((name) => {
                const active = activeLayerKey === name;
                const hex = spec.layerBaseColors?.[name] || '#ffffff';
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedLayer(name)}
                    title={name}
                    className={`flex max-w-[130px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full py-1 pl-1.5 pr-2.5 text-[10.5px] font-medium transition-colors ${
                      active
                        ? 'bg-[#0099ff] text-white'
                        : 'border border-[#262626] bg-[#1c1c20] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="truncate">{name}</span>
                  </button>
                );
              })}
            </HorizontalPillScroll>
          </div>
        )}

        {/* ============================ MATERIAL ============================ */}
        {tab === 'material' && (
          <div className="mt-3 space-y-3">
            {/* Presets */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#71717a]">
                  Presets
                </span>
                {activePresetId && activePresetId !== 'original' && (
                  <span className="text-[10.5px] text-[#a1a1aa]">
                    {getLibraryPreset(activePresetId)?.label || activePresetId}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-6 gap-x-1 gap-y-1.5">
                {quickPresets.map((def) => {
                  const active = activePresetId === def.id;
                  return (
                    <button
                      key={def.id}
                      type="button"
                      title={def.label}
                      onClick={() => applyPreset(def)}
                      className={`group flex cursor-pointer flex-col items-center gap-1 rounded-xl px-0.5 pb-1 pt-1 transition-all active:scale-95 ${
                        active
                          ? 'bg-[#1c1c22] ring-1 ring-[#0099ff]'
                          : 'hover:bg-[#1c1c20]'
                      }`}
                    >
                      <SwatchSphere swatch={def.swatch} imageUrl={def.previewUrl} size={30} />
                      <span className="w-full truncate text-center text-[9px] font-medium leading-tight text-[#a1a1aa] group-hover:text-white">
                        {def.label}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  title="All presets"
                  onClick={() => setPresetModalOpen(true)}
                  className="group flex cursor-pointer flex-col items-center gap-1 rounded-xl px-0.5 pb-1 pt-1 transition-colors hover:bg-[#1c1c20] active:scale-95"
                >
                  <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full border border-dashed border-[#3f3f46] bg-[#16161a] text-[#a1a1aa] transition-colors group-hover:border-[#0099ff]/70 group-hover:text-white">
                    <SlidersHorizontal size={13} />
                  </span>
                  <span className="text-center text-[9px] font-medium leading-tight text-[#a1a1aa] group-hover:text-white">
                    All
                  </span>
                </button>
              </div>
            </div>

            {/* Fill / Surface */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a] p-2.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">Surface Texture</span>
                <span className="text-[10.5px] text-[#71717a]">Fill</span>
              </div>
              <div className="space-y-3">
                <Segmented
                  options={[
                    { value: 'solid', label: 'Solid' },
                    { value: 'gradient', label: 'Gradient' },
                    { value: 'noise', label: 'Noise' },
                    { value: 'texture', label: 'Texture' },
                  ]}
                  value={eff.fill.type}
                  onChange={(v) => setFillType(v)}
                />

                {eff.fill.type === 'solid' && (
                  <ColorField
                    label="Color"
                    value={eff.color}
                    onBegin={onBeginHistoryStep}
                    onChange={(hex) => updateMaterial({ color: hex }, false)}
                  />
                )}

                {eff.fill.type === 'gradient' && (
                  <div className="space-y-2.5">
                    <div
                      className="h-9 w-full rounded-lg border border-white/10"
                      style={{
                        background: `linear-gradient(${90 - eff.fill.angle}deg, ${eff.color}, ${eff.fill.color2})`,
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <ColorField
                        label="From"
                        value={eff.color}
                        onBegin={onBeginHistoryStep}
                        onChange={(hex) => updateMaterial({ color: hex }, false)}
                      />
                      <ColorField
                        label="To"
                        value={eff.fill.color2}
                        onBegin={onBeginHistoryStep}
                        onChange={(hex) => updateFill({ color2: hex }, false)}
                      />
                    </div>
                    <SliderRow
                      label="Direction"
                      value={eff.fill.angle}
                      min={0}
                      max={360}
                      step={1}
                      display={`${eff.fill.angle}°`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ angle: v }, false)}
                    />
                    <SliderRow
                      label="Scale"
                      value={Math.round(eff.fill.gradientScale * 100)}
                      min={5}
                      max={300}
                      step={5}
                      display={`${Math.round(eff.fill.gradientScale * 100)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ gradientScale: v / 100 }, false)}
                    />
                    <SliderRow
                      label="Offset"
                      value={Math.round(eff.fill.gradientOffset * 100)}
                      min={-100}
                      max={100}
                      step={1}
                      display={`${Math.round(eff.fill.gradientOffset * 100)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ gradientOffset: v / 100 }, false)}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateFill({ angle: 0, gradientScale: 1, gradientOffset: 0 }, true)
                      }
                      className="flex cursor-pointer items-center gap-1 text-[10.5px] font-medium text-[#a1a1aa] hover:text-white"
                    >
                      <RotateCcw size={11} /> Reset placement
                    </button>
                  </div>
                )}

                {eff.fill.type === 'noise' && (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-3 gap-1">
                      {MODEL3D_NOISE_TYPES.map((nt) => (
                        <button
                          key={nt}
                          type="button"
                          onClick={() => updateFill({ noise: { type: nt } }, true)}
                          className={`cursor-pointer rounded-lg border px-1.5 py-1 text-[10.5px] font-medium capitalize transition-colors ${
                            eff.fill.noise.type === nt
                              ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                              : 'border-[#262626] bg-[#111114] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                          }`}
                        >
                          {nt}
                        </button>
                      ))}
                    </div>
                    <div
                      className="h-7 w-full rounded-lg border border-white/10"
                      style={{
                        background: `linear-gradient(135deg, ${eff.color}, ${eff.fill.color2})`,
                      }}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <ColorField
                        label="From"
                        value={eff.color}
                        onBegin={onBeginHistoryStep}
                        onChange={(hex) => updateMaterial({ color: hex }, false)}
                      />
                      <ColorField
                        label="To"
                        value={eff.fill.color2}
                        onBegin={onBeginHistoryStep}
                        onChange={(hex) => updateFill({ color2: hex }, false)}
                      />
                    </div>
                    <SliderRow
                      label="Detail"
                      value={eff.fill.noise.detail}
                      min={1}
                      max={6}
                      step={1}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ noise: { detail: v } }, false)}
                    />
                    <SliderRow
                      label="Contrast"
                      value={Math.round(eff.fill.noise.contrast * 100)}
                      min={0}
                      max={100}
                      display={`${Math.round(eff.fill.noise.contrast * 100)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ noise: { contrast: v / 100 } }, false)}
                    />
                    <SliderRow
                      label="Distortion"
                      value={Math.round(eff.fill.noise.distortion * 100)}
                      min={0}
                      max={100}
                      display={`${Math.round(eff.fill.noise.distortion * 100)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ noise: { distortion: v / 100 } }, false)}
                    />
                    <SliderRow
                      label="Relief"
                      value={Math.round(eff.fill.noise.relief * 50)}
                      min={0}
                      max={100}
                      display={`${Math.round(eff.fill.noise.relief * 50)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ noise: { relief: v / 50 } }, false)}
                    />
                    <SliderRow
                      label="Scale"
                      value={eff.fill.scale}
                      min={0.1}
                      max={4}
                      step={0.05}
                      display={`${eff.fill.scale.toFixed(2)}×`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ scale: v }, false)}
                    />
                    <SliderRow
                      label="Seed"
                      value={eff.fill.noise.seed}
                      min={0}
                      max={999}
                      step={1}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ noise: { seed: Math.round(v) } }, false)}
                    />
                  </div>
                )}

                {eff.fill.type === 'texture' && (
                  <div className="space-y-2.5">
                    <div
                      className="h-9 w-full rounded-lg border border-white/10 bg-cover bg-center"
                      style={{
                        backgroundColor: eff.color,
                        backgroundImage: eff.texture
                          ? `linear-gradient(${eff.color}B8,${eff.color}B8), url(${eff.texture.url})`
                          : undefined,
                      }}
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-medium text-[#d4d4d8]">Material texture</span>
                      <span className="max-w-[150px] truncate text-[10.5px] text-[#a1a1aa]">
                        {eff.texture?.name || eff.texture?.id || 'None'}
                      </span>
                    </div>
                    <div className="studio-hover-scroll grid max-h-[132px] grid-cols-6 gap-1.5 overflow-y-auto pr-0.5">
                      {MODEL3D_SURFACE_LIBRARY.map((s) => {
                        const active = eff.texture?.id === `surface:${s.id}`;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            title={s.label}
                            onClick={() =>
                              updateMaterial(
                                {
                                  texture: surfaceTextureRef(s),
                                  fill: { type: 'texture' },
                                  color: '#ffffff',
                                },
                                true
                              )
                            }
                            className={`relative aspect-square cursor-pointer overflow-hidden rounded-lg border-2 bg-cover bg-center transition-transform hover:scale-105 ${
                              active ? 'border-[#0099ff]' : 'border-transparent'
                            }`}
                            style={{
                              backgroundImage: `url(${resolveHfAssetUrl(`model3d/materials/${s.id}/color.webp`)})`,
                            }}
                          >
                            {active && (
                              <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                                <Check size={13} />
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        title="Upload texture"
                        onClick={() => uploadInputRef.current?.click()}
                        className="flex aspect-square cursor-pointer items-center justify-center rounded-lg border border-dashed border-[#3f3f46] bg-[#111114] text-[#a1a1aa] hover:border-[#0099ff]/70 hover:text-white"
                      >
                        <Upload size={13} />
                      </button>
                      <input
                        ref={uploadInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleTextureUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <ColorField
                        label="Tint"
                        value={eff.color}
                        onBegin={onBeginHistoryStep}
                        onChange={(hex) => updateMaterial({ color: hex }, false)}
                      />
                    </div>
                    <SliderRow
                      label="Relief"
                      value={Math.round(eff.fill.relief * 50)}
                      min={0}
                      max={100}
                      display={`${Math.round(eff.fill.relief * 50)}%`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ relief: v / 50 }, false)}
                    />
                    <SliderRow
                      label="Scale"
                      value={eff.fill.scale}
                      min={0.1}
                      max={6}
                      step={0.05}
                      display={`${eff.fill.scale.toFixed(2)}×`}
                      onBegin={onBeginHistoryStep}
                      onChange={(v) => updateFill({ scale: v }, false)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Surface response */}
            <div className="space-y-2.5 rounded-xl border border-[#262626] bg-[#16161a] p-3">
              <SliderRow
                label={eff.transmission > 0 ? 'Frosting' : 'Roughness'}
                value={Math.round(eff.roughness * 100)}
                min={0}
                max={100}
                display={`${Math.round(eff.roughness * 100)}%`}
                onBegin={onBeginHistoryStep}
                onChange={(v) => updateMaterial({ roughness: v / 100 }, false)}
              />
              <SliderRow
                label="Metalness"
                value={Math.round(eff.metalness * 100)}
                min={0}
                max={100}
                display={`${Math.round(eff.metalness * 100)}%`}
                onBegin={onBeginHistoryStep}
                onChange={(v) => updateMaterial({ metalness: v / 100 }, false)}
              />
              <SliderRow
                label="Reflectivity"
                value={Math.round(eff.reflectivity * 100)}
                min={0}
                max={100}
                display={`${Math.round(eff.reflectivity * 100)}%`}
                onBegin={onBeginHistoryStep}
                onChange={(v) => updateMaterial({ reflectivity: v / 100 }, false)}
              />
            </div>

            {/* Advanced collapsible finishes */}
            <div className="space-y-1.5">
              <Section
                title="Clearcoat"
                summary={eff.clearcoat > 0 ? `${Math.round(eff.clearcoat * 100)}%` : 'Off'}
                defaultOpen={eff.clearcoat > 0}
              >
                <SliderRow
                  label="Amount"
                  value={Math.round(eff.clearcoat * 100)}
                  min={0}
                  max={100}
                  display={`${Math.round(eff.clearcoat * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ clearcoat: v / 100 }, false)}
                />
                <SliderRow
                  label="Roughness"
                  value={Math.round(eff.clearcoatRoughness * 100)}
                  min={0}
                  max={100}
                  display={`${Math.round(eff.clearcoatRoughness * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ clearcoatRoughness: v / 100 }, false)}
                />
              </Section>

              <Section
                title="Iridescence"
                summary={eff.iridescence > 0 ? `${Math.round(eff.iridescence * 100)}%` : 'Off'}
                defaultOpen={eff.iridescence > 0}
              >
                <SliderRow
                  label="Amount"
                  value={Math.round(eff.iridescence * 100)}
                  min={0}
                  max={100}
                  display={`${Math.round(eff.iridescence * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ iridescence: v / 100 }, false)}
                />
              </Section>

              <Section
                title="Emission"
                summary={
                  eff.emissiveIntensity > 0 ? `${eff.emissiveIntensity.toFixed(1)}` : 'Off'
                }
                defaultOpen={eff.emissiveIntensity > 0}
              >
                <ColorField
                  label="Color"
                  value={eff.emissive}
                  onBegin={onBeginHistoryStep}
                  onChange={(hex) =>
                    updateMaterial({ emissive: hex, emissiveColor: hex }, false)
                  }
                />
                <SliderRow
                  label="Intensity"
                  value={eff.emissiveIntensity}
                  min={0}
                  max={10}
                  step={0.1}
                  display={eff.emissiveIntensity.toFixed(1)}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ emissiveIntensity: v }, false)}
                />
              </Section>

              <Section
                title="Glass"
                summary={eff.transmission > 0 ? `${Math.round(eff.transmission * 100)}%` : 'Off'}
                defaultOpen={eff.transmission > 0 || activePresetId.startsWith('glass-')}
              >
                <SliderRow
                  label="Transmission"
                  value={Math.round(eff.transmission * 100)}
                  min={0}
                  max={100}
                  display={`${Math.round(eff.transmission * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ transmission: v / 100 }, false)}
                />
                <SliderRow
                  label="Thickness"
                  value={eff.thickness}
                  min={0}
                  max={2}
                  step={0.01}
                  display={eff.thickness.toFixed(2)}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ thickness: v }, false)}
                />
                <div className="space-y-1">
                  <span className="text-[11.5px] font-medium text-[#d4d4d8]">Volume space</span>
                  <Segmented
                    options={[
                      { value: 'local', label: 'Local' },
                      { value: 'model', label: 'Model' },
                    ]}
                    value={eff.volumeSpace}
                    onChange={(v) => updateMaterial({ volumeSpace: v }, true)}
                  />
                </div>
                <ColorField
                  label="Tint"
                  value={eff.attenuationColor}
                  onBegin={onBeginHistoryStep}
                  onChange={(hex) => updateMaterial({ attenuationColor: hex }, false)}
                />
                <SliderRow
                  label="Tint strength"
                  value={Math.round(tintStrength * 100)}
                  min={0}
                  max={100}
                  display={`${Math.round(tintStrength * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => {
                    const s = Math.max(0.001, Math.min(1, v / 100));
                    updateMaterial(
                      { attenuationDistance: v <= 0 ? Infinity : (1 - s) / s },
                      false
                    );
                  }}
                />
                <SliderRow
                  label="Refraction (IOR)"
                  value={Number(ior.toFixed(3))}
                  min={1}
                  max={2.333}
                  step={0.01}
                  display={ior.toFixed(2)}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) =>
                    updateMaterial(
                      {
                        reflectivity: Math.max(
                          0,
                          Math.min(1, (v - 1) / (v + 1) / 0.4)
                        ),
                      },
                      false
                    )
                  }
                />
                <SliderRow
                  label="Dispersion"
                  value={eff.dispersion}
                  min={0}
                  max={4}
                  step={0.05}
                  display={eff.dispersion.toFixed(2)}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateMaterial({ dispersion: v }, false)}
                />
                {eff.transmission <= 0 && (
                  <SliderRow
                    label="Opacity"
                    value={Math.round(eff.opacity * 100)}
                    min={2}
                    max={100}
                    display={`${Math.round(eff.opacity * 100)}%`}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateMaterial({ opacity: v / 100 }, false)}
                  />
                )}
              </Section>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1.5 border-t border-[#262626] pt-2.5">
              <button
                type="button"
                onClick={applyToAllLayers}
                disabled={layers.length === 0}
                className="flex-1 cursor-pointer rounded-full border border-[#303036] bg-[#1c1c20] px-3 py-2 text-[11.5px] font-semibold text-[#e4e4e7] transition-colors hover:border-[#0099ff]/60 hover:bg-[#24242a] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Apply to all
              </button>
              <button
                type="button"
                onClick={restoreMaterials}
                className="flex-1 cursor-pointer rounded-full border border-[#303036] bg-[#1c1c20] px-3 py-2 text-[11.5px] font-semibold text-[#e4e4e7] transition-colors hover:border-[#0099ff]/60 hover:bg-[#24242a] hover:text-white"
              >
                Restore
              </button>
            </div>
          </div>
        )}

        {/* ============================== SCENE ============================== */}
        {tab === 'scene' && (
          <div className="mt-3 space-y-3">
            {/* Camera */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                  <Camera size={13} /> Camera view
                </span>
                <button
                  type="button"
                  onClick={() => selectAngle(0, 3, 0)}
                  className="flex cursor-pointer items-center gap-1 text-[10.5px] font-medium text-[#a1a1aa] hover:text-white"
                >
                  <RotateCcw size={11} /> Reset
                </button>
              </div>
              <div className="mb-3 grid grid-cols-3 gap-1.5">
                {MODEL3D_ANGLE_PRESETS.map((angle) => {
                  const active =
                    (spec.yawDeg || 0) === angle.yawDeg &&
                    (spec.pitchDeg || 0) === angle.pitchDeg &&
                    (spec.rollDeg || 0) === 0;
                  return (
                    <button
                      key={angle.id}
                      type="button"
                      onClick={() => selectAngle(angle.yawDeg, angle.pitchDeg, angle.rollDeg)}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-[#0099ff] bg-[#0099ff]/20 text-white'
                          : 'border-[#262626] bg-[#111114] text-[#a1a1aa] hover:border-[#3f3f46] hover:text-white'
                      }`}
                    >
                      {angle.label}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-2.5">
                <SliderRow
                  label="Rotation"
                  value={spec.yawDeg || 0}
                  min={-180}
                  max={180}
                  display={`${spec.yawDeg || 0}°`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => onUpdateSpec({ yawDeg: v }, false)}
                />
                <SliderRow
                  label="View tilt"
                  value={spec.pitchDeg || 0}
                  min={-85}
                  max={85}
                  display={`${spec.pitchDeg || 0}°`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => onUpdateSpec({ pitchDeg: v }, false)}
                />
                <SliderRow
                  label="Roll"
                  value={spec.rollDeg || 0}
                  min={-180}
                  max={180}
                  display={`${spec.rollDeg || 0}°`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => onUpdateSpec({ rollDeg: v }, false)}
                />
                <SliderRow
                  label="Zoom"
                  value={Math.round((spec.zoom || 1) * 100)}
                  min={40}
                  max={260}
                  display={`${Math.round((spec.zoom || 1) * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => onUpdateSpec({ zoom: v / 100 }, false)}
                />
                <div className="space-y-1">
                  <span className="text-[11.5px] font-medium text-[#d4d4d8]">Projection</span>
                  <Segmented
                    options={[
                      { value: 'perspective', label: 'Perspective' },
                      { value: 'isometric', label: 'Isometric' },
                    ]}
                    value={sceneCfg.cameraType}
                    onChange={(v) => updateScene({ cameraType: v }, true)}
                  />
                </div>
              </div>
            </div>

            {/* Environment */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                  <Sun size={13} /> Environment
                </span>
                <span className="flex items-center gap-1.5 text-[10.5px] text-[#a1a1aa]">
                  {sceneCfg.customEnvUrl ? 'Custom HDR' : currentEnvDef?.label || 'Studio'}
                  <span title="HDR environments are bundled locally with Pixelify.">
                    <Box size={12} className="text-[#71717a]" />
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {quickEnvs.map((env) => {
                  const active = !sceneCfg.customEnvUrl && sceneCfg.envPreset === env.id;
                  return (
                    <button
                      key={env.id}
                      type="button"
                      onClick={() =>
                        updateScene({ envPreset: env.id, customEnvUrl: undefined }, true)
                      }
                      className={`group cursor-pointer overflow-hidden rounded-lg border bg-[#111114] text-left transition-all active:scale-[0.98] ${
                        active
                          ? 'border-[#0099ff] ring-1 ring-[#0099ff]'
                          : 'border-[#262626] hover:border-[#3f3f46]'
                      }`}
                    >
                      <div
                        className="h-11 w-full"
                        style={{ background: envSwatch(env) }}
                      />
                      <div className="truncate px-1.5 py-1 text-[9.5px] font-medium text-[#d4d4d8]">
                        {env.label}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setEnvModalOpen(true)}
                  className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#3f3f46] bg-[#111114] py-2 text-[10px] font-medium text-[#a1a1aa] transition-colors hover:border-[#0099ff]/70 hover:text-white"
                >
                  <SlidersHorizontal size={13} />
                  All {MODEL3D_ENV_PRESETS.length}
                </button>
              </div>
              <div className="mt-3 space-y-2.5">
                <SliderRow
                  label="Intensity"
                  value={Math.round((sceneCfg.envIntensity ?? 1) * 100)}
                  min={0}
                  max={300}
                  display={`${Math.round((sceneCfg.envIntensity ?? 1) * 100)}%`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateScene({ envIntensity: v / 100 }, false)}
                />
                <SliderRow
                  label="Rotation"
                  value={sceneCfg.envRotationDeg ?? 0}
                  min={0}
                  max={360}
                  display={`${sceneCfg.envRotationDeg ?? 0}°`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateScene({ envRotationDeg: v }, false)}
                />
              </div>
            </div>

            {/* Lighting */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a] p-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">Key light</span>
                <Toggle
                  checked={sceneCfg.directional.enabled}
                  onChange={(v) => updateDirectional({ enabled: v }, true)}
                  label="Key light"
                />
              </div>
              {sceneCfg.directional.enabled && (
                <div className="mt-2.5 space-y-2.5">
                  <ColorField
                    label="Color"
                    value={sceneCfg.directional.color}
                    onBegin={onBeginHistoryStep}
                    onChange={(hex) => updateDirectional({ color: hex }, false)}
                  />
                  <SliderRow
                    label="Intensity"
                    value={sceneCfg.directional.intensity}
                    min={0}
                    max={5}
                    step={0.05}
                    display={sceneCfg.directional.intensity.toFixed(2)}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateDirectional({ intensity: v }, false)}
                  />
                  <SliderRow
                    label="Azimuth"
                    value={Math.round(sceneCfg.directional.pad.x * 100)}
                    min={0}
                    max={100}
                    display={`${Math.round(sceneCfg.directional.pad.x * 100)}%`}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateDirectional({ pad: { x: v / 100, y: sceneCfg.directional.pad.y } }, false)}
                  />
                  <SliderRow
                    label="Elevation"
                    value={Math.round(sceneCfg.directional.pad.y * 100)}
                    min={0}
                    max={100}
                    display={`${Math.round(sceneCfg.directional.pad.y * 100)}%`}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateDirectional({ pad: { x: sceneCfg.directional.pad.x, y: v / 100 } }, false)}
                  />
                </div>
              )}
              <div className="mt-3 space-y-2.5">
                <SliderRow
                  label="Exposure"
                  value={sceneCfg.exposure}
                  min={-2}
                  max={2}
                  step={0.05}
                  display={`${sceneCfg.exposure > 0 ? '+' : ''}${sceneCfg.exposure.toFixed(2)} EV`}
                  onBegin={onBeginHistoryStep}
                  onChange={(v) => updateScene({ exposure: v }, false)}
                />
              </div>
            </div>

            {/* Background & shadow */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">Background</span>
                <span className="font-mono text-[10.5px] text-[#a1a1aa]">
                  {sceneCfg.backgroundColor === 'transparent'
                    ? 'Transparent'
                    : sceneCfg.backgroundColor}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  title="Transparent"
                  onClick={() => updateScene({ backgroundColor: 'transparent' }, true)}
                  className={`h-7 w-7 cursor-pointer rounded-lg border-2 bg-[length:10px_10px] ${
                    sceneCfg.backgroundColor === 'transparent'
                      ? 'border-[#0099ff]'
                      : 'border-[#303036]'
                  }`}
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg,#3f3f46 25%,transparent 25%),linear-gradient(-45deg,#3f3f46 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#3f3f46 75%),linear-gradient(-45deg,transparent 75%,#3f3f46 75%)',
                    backgroundPosition: '0 0,0 5px,5px -5px,-5px 0px',
                    backgroundColor: '#1f1f24',
                  }}
                />
                {MODEL3D_BACKGROUND_SWATCHES.map((swatch) => {
                  const active =
                    sceneCfg.backgroundColor.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      onClick={() => updateScene({ backgroundColor: swatch.hex }, true)}
                      className={`h-7 w-7 cursor-pointer rounded-lg border-2 ${
                        active ? 'border-[#0099ff]' : 'border-white/15'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
                <label
                  title="Custom background color"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-dashed border-[#3f3f46] text-[#a1a1aa] hover:border-[#0099ff]/70 hover:text-white"
                >
                  +
                  <input
                    type="color"
                    className="h-0 w-0 opacity-0"
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(sceneCfg.backgroundColor)
                        ? sceneCfg.backgroundColor
                        : '#ececec'
                    }
                    onChange={(e) => updateScene({ backgroundColor: e.target.value }, true)}
                  />
                </label>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#262626] pt-2.5">
                <span className="text-[11.5px] font-medium text-[#d4d4d8]">Contact shadow</span>
                <Toggle
                  checked={sceneCfg.contactShadow}
                  onChange={(v) => updateScene({ contactShadow: v }, true)}
                  label="Contact shadow"
                />
              </div>
              <div className="mt-3 space-y-1">
                <span className="text-[11.5px] font-medium text-[#d4d4d8]">Preview quality</span>
                <Segmented
                  options={[
                    { value: 'low', label: 'Fast' },
                    { value: 'high', label: 'HQ' },
                  ]}
                  value={sceneCfg.previewQuality}
                  onChange={(v) => updateScene({ previewQuality: v }, true)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#16161a] px-3 py-2">
              <span className="text-[11.5px] font-medium text-[#d4d4d8]">Model check</span>
              <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                <Check size={12} />
                {layers.length > 0 ? `Ready · ${layers.length} material${layers.length > 1 ? 's' : ''}` : 'Ready'}
              </span>
            </div>
          </div>
        )}

        {/* =============================== LOOK ============================== */}
        {tab === 'look' && (
          <div className="mt-3 space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#71717a]">
                  Whole image render looks
                </span>
                {lookPresetDef && (
                  <span className="text-[10.5px] text-[#a1a1aa]">{lookPresetDef.description}</span>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {MODEL3D_LOOK_PRESETS.map((p) => {
                  const active = sceneCfg.look === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      title={p.description}
                      onClick={() => pickLook(p.id)}
                      className={`cursor-pointer overflow-hidden rounded-xl border bg-[#16161a] text-left transition-all active:scale-[0.98] ${
                        active
                          ? 'border-[#0099ff] ring-1 ring-[#0099ff]'
                          : 'border-[#262626] hover:border-[#3f3f46]'
                      }`}
                    >
                      <div
                        className="h-12 w-full"
                        style={{
                          background: lookPreviewStyle(p.id),
                          backgroundSize: p.id === 'wireframe' ? '8px 8px, cover' : 'cover',
                        }}
                      />
                      <div className="truncate px-1.5 py-1 text-[9.5px] font-semibold text-[#e4e4e7]">
                        {p.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bloom */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a]">
              <div className="flex items-center justify-between px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!look.bloom) {
                      updateLook(
                        {
                          bloom: true,
                          bloomStrength: look.bloomStrength || DEFAULT_MODEL3D_LOOK.bloomStrength,
                        },
                        true
                      );
                      setBloomOpen(true);
                    } else {
                      updateLook({ bloom: false }, true);
                    }
                  }}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-[24px] w-[40px] shrink-0 items-center rounded-full transition-colors duration-150 ease-out ${
                      look.bloom ? 'bg-white' : 'bg-[#2a2a30] ring-1 ring-inset ring-white/10'
                    }`}
                  >
                    <span
                      className={`pointer-events-none absolute left-[2px] top-[2px] h-[20px] w-[20px] rounded-full transition-transform duration-150 ease-out ${
                        look.bloom ? 'translate-x-[16px] bg-[#0a0a0c]' : 'translate-x-0 bg-[#a1a1aa]'
                      }`}
                    />
                  </span>
                  <span className="text-[12px] font-semibold text-white">Bloom</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBloomOpen((v) => !v)}
                  className="flex cursor-pointer items-center gap-1.5 text-[10.5px] font-medium text-[#a1a1aa] hover:text-white"
                >
                  {look.bloom
                    ? `On · ${look.bloomStrength.toFixed(2)}`
                    : 'Off'}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${bloomOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
              {bloomOpen && (
                <div className="space-y-2.5 border-t border-[#262626] px-3 pb-3 pt-2.5">
                  <SliderRow
                    label="Strength"
                    value={look.bloomStrength}
                    min={0}
                    max={2.5}
                    step={0.05}
                    display={look.bloomStrength.toFixed(2)}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateLook({ bloom: true, bloomStrength: v }, false)}
                  />
                  <SliderRow
                    label="Radius"
                    value={look.bloomRadius}
                    min={0}
                    max={1}
                    step={0.01}
                    display={look.bloomRadius.toFixed(2)}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateLook({ bloom: true, bloomRadius: v }, false)}
                  />
                  <SliderRow
                    label="Threshold"
                    value={look.bloomThreshold}
                    min={0}
                    max={2}
                    step={0.01}
                    display={look.bloomThreshold.toFixed(2)}
                    onBegin={onBeginHistoryStep}
                    onChange={(v) => updateLook({ bloom: true, bloomThreshold: v }, false)}
                  />
                  <ColorField
                    label="Tint"
                    value={look.bloomTint}
                    onBegin={onBeginHistoryStep}
                    onChange={(hex) => updateLook({ bloomTint: hex }, false)}
                  />
                </div>
              )}
            </div>

            {/* Color adjustments */}
            <div className="rounded-xl border border-[#262626] bg-[#16161a]">
              <div className="flex items-center justify-between px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => updateColorAdjustments({ enabled: !look.colorAdjustments.enabled }, true)}
                  className="flex cursor-pointer items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-[24px] w-[40px] shrink-0 items-center rounded-full transition-colors duration-150 ease-out ${
                      look.colorAdjustments.enabled
                        ? 'bg-white'
                        : 'bg-[#2a2a30] ring-1 ring-inset ring-white/10'
                    }`}
                  >
                    <span
                      className={`pointer-events-none absolute left-[2px] top-[2px] h-[20px] w-[20px] rounded-full transition-transform duration-150 ease-out ${
                        look.colorAdjustments.enabled
                          ? 'translate-x-[16px] bg-[#0a0a0c]'
                          : 'translate-x-0 bg-[#a1a1aa]'
                      }`}
                    />
                  </span>
                  <span className="text-[12px] font-semibold text-white">Color</span>
                </button>
                <button
                  type="button"
                  onClick={() => setColorOpen((v) => !v)}
                  className="flex cursor-pointer items-center gap-1.5 text-[10.5px] font-medium text-[#a1a1aa] hover:text-white"
                >
                  {look.colorAdjustments.enabled
                    ? MODEL3D_COLOR_CONTROLS.some(({ key }) => look.colorAdjustments[key] !== 0)
                      ? 'Adjusted'
                      : 'Neutral'
                    : 'Off'}
                  <ChevronDown
                    size={13}
                    className={`transition-transform ${colorOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
              {colorOpen && (
                <div className="space-y-2.5 border-t border-[#262626] px-3 pb-3 pt-2.5">
                  {MODEL3D_COLOR_CONTROLS.map(({ key, label }) => {
                    const v = look.colorAdjustments[key];
                    return (
                      <SliderRow
                        key={key}
                        label={label}
                        value={v}
                        min={-100}
                        max={100}
                        step={1}
                        display={`${v > 0 ? '+' : ''}${v}`}
                        onBegin={onBeginHistoryStep}
                        onChange={(next) =>
                          updateColorAdjustments({ enabled: true, [key]: next }, false)
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={resetLook}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#303036] bg-[#1c1c20] px-3 py-2 text-[11.5px] font-semibold text-[#e4e4e7] transition-colors hover:border-[#0099ff]/60 hover:bg-[#24242a] hover:text-white"
            >
              <RotateCcw size={12} /> Reset look
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {panelContent}

      {presetModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <PresetLibraryModal
            onClose={() => setPresetModalOpen(false)}
            onPick={(def) => {
              applyPreset(def);
              setPresetModalOpen(false);
            }}
          />,
          document.body
        )}

      {envModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <EnvironmentModal
            selectedId={currentEnvId}
            onClose={() => setEnvModalOpen(false)}
            onPick={(env) => {
              updateScene({ envPreset: env.id, customEnvUrl: undefined }, true);
              setEnvModalOpen(false);
            }}
            onUpload={handleEnvUpload}
          />,
          document.body
        )}
    </>
  );
}
