'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  ChevronDown,
  CloudCheck,
  CloudUpload,
  Code2,
  Download,
  Eye,
  FileImage,
  FileJson,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Globe,
  HelpCircle,
  Home,
  Image as ImageIcon,
  LayoutTemplate,
  Maximize2,
  MessageSquare,
  Pencil,
  Play,
  Presentation,
  Wifi,
  WifiOff,
  Printer,
  Redo2,
  Save,
  Shapes,
  Share2,
  Sparkles,
  Undo2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { EditorMode } from '@/lib/studioTypes';
import type { ExportRecommendation, RecommendedExportFormat } from '@/lib/exportRecommendations';
import { STUDIO_STORAGE_LABEL } from '@/lib/localProjects';
import { RAIL_THEMES } from '@/lib/studioRailTheme';
import { getKitDisplayName, type UserKit } from '@/lib/yourKit';

interface EditorTopBarProps {
  fileName: string;
  onFileNameChange: (name: string) => void;
  onHome: () => void;
  onNewDesign: () => void;
  onOpenResize: () => void;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  currentProjectId: string | null;
  pageCount: number;
  layerCount: number;
  width: number;
  height: number;
  docMode?: 'auto' | null;
  onSave: (asCopy?: boolean) => void;
  onExport: (format: 'png' | 'jpeg' | 'webp' | 'svg' | 'pdf' | 'gif' | 'mp4', quality: number) => void;
  /** Multi-page ZIP export (Task 13); omitted hides the ZIP section. */
  onExportAllPagesZip?: (format: 'png' | 'svg' | 'pdf', quality: number) => void;
  /** Print PDF with bleed + crop marks + TrimBox (Task 14, RGB);
   *  omitted hides the menu item. Distinct from the screen PDF above. */
  onExportPrintPdf?: () => void;
  onExportDoc?: (format: 'docx' | 'pdf' | 'md' | 'html') => void;
  onExportXlsx?: () => void;
  onExportPptx?: () => void;
  hasSheetOrTable?: boolean;
  exportRecommendation?: ExportRecommendation;
  /** True when any visible layer has non-neutral image filters/vignette,
   *  which SVG export drops — badges the SVG entries (final-fix Item 3). */
  svgFilterWarning?: boolean;
  onExportProjectJson: () => void;
  onImportProjectJson: () => void;
  onSaveAsTemplate?: () => void;
  onOpenShortcuts: () => void;
  commentsOpen: boolean;
  onToggleComments: () => void;
  unresolvedCommentCount: number;
  onOpenShare: () => void;
  onOpenPresent: () => void;
  userKit?: UserKit;
  onOpenYourKit?: () => void;
}

/** Raster export quality presets (Task 12 audit): JPEG/WebP trade size vs
 *  artifacts; PNG is lossless and ignores the value. `best` preserves the
 *  previous hard-coded 0.94 default. */
const EXPORT_QUALITY_PRESETS = [
  { id: 'low', label: 'Low', quality: 0.6 },
  { id: 'balanced', label: 'Balanced', quality: 0.8 },
  { id: 'best', label: 'Best', quality: 0.94 },
] as const;
type ExportQualityPresetId = (typeof EXPORT_QUALITY_PRESETS)[number]['id'];

const MODE_OPTIONS: {
  id: EditorMode;
  label: string;
  description: string;
  Icon: typeof Pencil;
}[] = [
  {
    id: 'editing',
    label: 'Editing',
    description: 'Make direct edits to layers, text, and pages',
    Icon: Pencil,
  },
  {
    id: 'viewing',
    label: 'Viewing',
    description: 'Clean read-only preview with edits locked',
    Icon: Eye,
  },
  {
    id: 'commenting',
    label: 'Commenting',
    description: 'Click canvas to pin feedback & review threads',
    Icon: MessageSquare,
  },
];

export default function EditorTopBar({
  fileName,
  onFileNameChange,
  onHome,
  onNewDesign,
  onOpenResize,
  mode,
  onModeChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  hasUnsavedChanges,
  isSaving,
  lastSavedAt,
  currentProjectId,
  pageCount,
  layerCount,
  width,
  height,
  docMode,
  onSave,
  onExport,
  onExportAllPagesZip,
  onExportPrintPdf,
  onExportDoc,
  onExportXlsx,
  onExportPptx,
  hasSheetOrTable = false,
  exportRecommendation,
  svgFilterWarning,
  onExportProjectJson,
  onImportProjectJson,
  onSaveAsTemplate,
  onOpenShortcuts,
  commentsOpen,
  onToggleComments,
  unresolvedCommentCount,
  onOpenShare,
  onOpenPresent,
  userKit,
  onOpenYourKit,
}: EditorTopBarProps) {
  const { isOnline, justReconnected } = useOnlineStatus();
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportQuality, setExportQuality] = useState<ExportQualityPresetId>('best');
  const exportQualityValue =
    EXPORT_QUALITY_PRESETS.find((preset) => preset.id === exportQuality)?.quality ?? 0.94;
  const [saveInfoOpen, setSaveInfoOpen] = useState(false);
  const [betaMenuOpen, setBetaMenuOpen] = useState(false);

  const fileMenuRef = useRef<HTMLDivElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const saveInfoRef = useRef<HTMLDivElement>(null);
  const betaMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!fileMenuRef.current?.contains(target)) setFileMenuOpen(false);
      if (!modeMenuRef.current?.contains(target)) setModeMenuOpen(false);
      if (!exportMenuRef.current?.contains(target)) setExportMenuOpen(false);
      if (!saveInfoRef.current?.contains(target)) setSaveInfoOpen(false);
      if (!betaMenuRef.current?.contains(target)) setBetaMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFileMenuOpen(false);
        setModeMenuOpen(false);
        setExportMenuOpen(false);
        setSaveInfoOpen(false);
        setBetaMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const runRecommendedExport = (fmt: RecommendedExportFormat) => {
    setExportMenuOpen(false);
    if (fmt === 'docx' && onExportDoc) {
      onExportDoc('docx');
    } else if (fmt === 'xlsx' && onExportXlsx) {
      onExportXlsx();
    } else if (fmt === 'pptx' && onExportPptx) {
      onExportPptx();
    } else if (fmt === 'pdf' && docMode === 'auto' && onExportDoc) {
      onExportDoc('pdf');
    } else if (fmt !== 'docx' && fmt !== 'xlsx' && fmt !== 'pptx') {
      onExport(fmt, exportQualityValue);
    }
  };

  const activeMode = MODE_OPTIONS.find((item) => item.id === mode) || MODE_OPTIONS[0];
  const ActiveModeIcon = activeMode.Icon;

  const closeAllMenus = () => {
    setFileMenuOpen(false);
    setModeMenuOpen(false);
    setExportMenuOpen(false);
    setSaveInfoOpen(false);
    setBetaMenuOpen(false);
  };

  return (
    <header className="pw-scale relative z-50 flex h-[54px] shrink-0 select-none items-center justify-between gap-2 border-b border-[#262626] bg-[#141414] px-2.5 text-white sm:px-4">
      {/* Left Cluster: Home, File, Resize, Mode, Undo/Redo, Save Status */}
      <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
        <button
          type="button"
          onClick={onHome}
          aria-label="Back to Pixelify"
          title="Back to Pixelify"
          className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-white transition-colors hover:border-[#3a3a3a] hover:bg-[#242424]"
        >
          <Home size={15} />
        </button>

        {/* Beta badge & feedback popover */}
        <div ref={betaMenuRef} className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => setBetaMenuOpen((v) => !v)}
            aria-expanded={betaMenuOpen}
            aria-label="Pixelify Studio Beta info and feedback"
            title="Pixelify Studio is in Beta — share feedback or report an issue"
            className={`inline-flex h-6 cursor-pointer items-center rounded-full border px-2 text-[9.5px] font-semibold uppercase tracking-[0.09em] transition-colors ${
              betaMenuOpen
                ? 'border-[#38bdf8]/70 bg-[#38bdf8]/20 text-[#bae6fd]'
                : 'border-[#38bdf8]/35 bg-[#38bdf8]/10 text-[#7dd3fc] hover:border-[#38bdf8]/60 hover:bg-[#38bdf8]/15'
            }`}
          >
            Beta
          </button>

          {betaMenuOpen && (
            <div
              style={{ ['--studio-popover-origin' as string]: 'top left' }}
              className="studio-popover absolute left-0 top-[calc(100%+10px)] z-[60] w-[min(288px,calc(100vw-24px))] rounded-[15px] border border-[#303036] bg-[#16161a] p-3.5 text-left shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 items-center rounded-full border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 text-[9px] font-semibold uppercase tracking-[0.09em] text-[#7dd3fc]">
                  Beta
                </span>
                <span className="text-[12.5px] font-semibold text-white">New Studio Editor</span>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#a1a1aa]">
                This editor is newly built and actively being tested. Your designs stay saved locally in your browser.
              </p>
              <a
                href="/contact/?topic=studio-beta"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setBetaMenuOpen(false)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-[10px] bg-white px-3 py-2 text-[12px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.98]"
              >
                <MessageSquare size={13} />
                Send feedback or report issue
              </a>
              <p className="mt-2 text-center text-[10px] text-[#71717a]">
                Opens in a new tab so your canvas stays safe.
              </p>
            </div>
          )}
        </div>

        {/* File Menu */}
        <div ref={fileMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setFileMenuOpen((v) => !v)}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-[10px] px-2.5 text-[12px] font-medium transition-colors ${
              fileMenuOpen ? 'bg-[#1c1c1c] text-white' : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
            }`}
          >
            <span>File</span>
            <ChevronDown size={12} className={`text-[#777777] transition-transform ${fileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {fileMenuOpen && (
            <div className="studio-popover-center absolute top-[calc(100%+8px)] z-50 w-64 rounded-[15px] border border-[#303036] bg-[#16161a] p-1.5">
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  onNewDesign();
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[12px] text-white transition-colors hover:bg-[#1c1c1c] active:scale-[0.98]"
              >
                <FilePlus2 size={14} className="text-[#0099ff]" />
                <span>Create new design</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  onSave(false);
                }}
                disabled={isSaving}
                className="flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-[12px] text-white transition-colors hover:bg-[#1c1c1c] active:scale-[0.98] disabled:opacity-50"
              >
                <span className="flex items-center gap-2.5">
                  <Save size={14} className="text-[#22c55e]" />
                  <span>{currentProjectId ? 'Save changes' : 'Save project'}</span>
                </span>
                <kbd className="rounded bg-[#090909] px-1.5 py-0.5 text-[10px] text-[#777777]">Ctrl+S</kbd>
              </button>
              {currentProjectId && (
                <button
                  type="button"
                  onClick={() => {
                    setFileMenuOpen(false);
                    onSave(true);
                  }}
                  disabled={isSaving || !hasUnsavedChanges}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white active:scale-[0.98] disabled:opacity-40"
                >
                  <FolderOpen size={14} className="text-[#999999]" />
                  <span>Save as new copy</span>
                </button>
              )}
              {onSaveAsTemplate && (
                <button
                  type="button"
                  onClick={() => {
                    setFileMenuOpen(false);
                    onSaveAsTemplate();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white active:scale-[0.98]"
                >
                  <LayoutTemplate size={14} style={{ color: RAIL_THEMES.templates.color }} />
                  <span>Save as template</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  onExportProjectJson();
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white active:scale-[0.98]"
              >
                <FileJson size={14} className="text-[#0099ff]" />
                <span>Backup project (.pixelify.json)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFileMenuOpen(false);
                  onImportProjectJson();
                }}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white active:scale-[0.98]"
              >
                <Upload size={14} className="text-[#22c55e]" />
                <span>Import project (.pixelify.json)</span>
              </button>
              <div className="my-1.5 h-px bg-[#262626]" />
              <div className="px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-[#666666]">
                Download
              </div>
              {docMode === 'auto' && onExportDoc
                ? (['docx', 'pdf', 'md', 'html'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        setFileMenuOpen(false);
                        onExportDoc(fmt);
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] px-3 py-1.5 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white"
                    >
                      <span>Export as {fmt.toUpperCase()}</span>
                      <span className="text-[10px] text-[#0099ff]">
                        {fmt === 'docx' ? 'Word' : fmt === 'pdf' ? 'Selectable' : 'Text'}
                      </span>
                    </button>
                  ))
                : (['png', 'jpeg', 'webp', 'svg', 'gif', 'mp4', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => {
                        setFileMenuOpen(false);
                        onExport(fmt, exportQualityValue);
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] px-3 py-1.5 text-left text-[12px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white"
                    >
                      <span>Export as {fmt.toUpperCase()}</span>
                      {fmt === 'svg' && svgFilterWarning ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#ff9bb0]">
                          <AlertTriangle size={11} aria-hidden="true" /> Filters dropped
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#666666]">{width}×{height}</span>
                      )}
                    </button>
                  ))}
              <div className="mt-1.5 rounded-[10px] border border-[#262626] bg-[#090909] px-2.5 py-2 text-[10px] leading-relaxed text-[#777777]">
                Storage: <span className="text-[#cccccc]">{STUDIO_STORAGE_LABEL}</span>
              </div>
            </div>
          )}
        </div>

        {/* Resize */}
        <button
          type="button"
          onClick={onOpenResize}
          disabled={mode !== 'editing'}
          className="hidden h-8 cursor-pointer items-center gap-1 rounded-[10px] px-2.5 text-[12px] font-medium text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
          title="Resize canvas"
        >
          <Maximize2 size={13} className="text-[#0099ff]" />
          <span>Resize</span>
        </button>

        {/* Editing / Viewing / Commenting Mode Selector */}
        <div ref={modeMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setModeMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={modeMenuOpen}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors ${
              mode === 'editing'
                ? 'border-[#262626] bg-[#1c1c1c] text-white hover:border-[#3a3a3a]'
                : mode === 'commenting'
                  ? 'border-[#0099ff]/50 bg-[#0099ff]/15 text-[#66c2ff]'
                  : 'border-[#22c55e]/45 bg-[#22c55e]/15 text-[#86efac]'
            }`}
          >
            <ActiveModeIcon size={13} />
            <span className="hidden md:inline">{activeMode.label}</span>
            <ChevronDown size={12} className={`opacity-70 transition-transform ${modeMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {modeMenuOpen && (
            <div
              role="menu"
              aria-label="Editor interaction mode"
              className="studio-popover-center absolute top-[calc(100%+8px)] z-50 w-64 rounded-[15px] border border-[#303036] bg-[#16161a] p-1.5"
            >
              {MODE_OPTIONS.map(({ id, label, description, Icon }) => {
                const selected = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onModeChange(id);
                      setModeMenuOpen(false);
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-[10px] px-3 py-2 text-left transition-colors ${
                      selected ? 'bg-[#1c1c1c] text-white' : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-[7px] ${
                        selected ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'bg-[#090909] text-[#888888]'
                      }`}
                    >
                      <Icon size={13} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between text-[12px] font-medium">
                        {label}
                        {selected && <Check size={13} className="text-[#0099ff]" />}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] leading-snug text-[#777777]">
                        {description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="mx-0.5 hidden h-5 w-px bg-[#262626] sm:block" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo || mode !== 'editing'}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-[10px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo || mode !== 'editing'}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-[10px] text-[#cccccc] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
        >
          <Redo2 size={15} />
        </button>

        {/* Live Offline / Back Online Badge */}
        {(!isOnline || justReconnected) && (
          <span
            role="status"
            aria-live="polite"
            title={
              isOnline
                ? 'Connection restored — online assets are available again'
                : "You're offline — local edits stay saved in your browser. Online assets require a connection."
            }
            className={`inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2 text-[10px] font-semibold tracking-[0.02em] transition-colors ${
              isOnline
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
            }`}
          >
            {isOnline ? <Wifi size={11} /> : <WifiOff size={11} />}
            <span className="hidden md:inline">{isOnline ? 'Back online' : 'Offline'}</span>
          </span>
        )}

        {/* Cloud / Local Save Status */}
        <div ref={saveInfoRef} className="relative">
          <button
            type="button"
            onClick={() => {
              if (hasUnsavedChanges || !currentProjectId) {
                onSave(false);
              } else {
                setSaveInfoOpen((v) => !v);
              }
            }}
            disabled={isSaving}
            aria-label={hasUnsavedChanges ? 'Save project locally' : 'Project saved'}
            title={
              hasUnsavedChanges
                ? 'Unsaved changes — click to save in Browser IndexedDB'
                : 'Saved locally in Browser IndexedDB — click for details'
            }
            className={`relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] px-2 text-[11px] font-medium transition-colors ${
              hasUnsavedChanges
                ? 'text-[#0099ff] hover:bg-[#0099ff]/12'
                : 'text-[#22c55e] hover:bg-[#1c1c1c]'
            }`}
          >
            {hasUnsavedChanges ? <CloudUpload size={15} /> : <CloudCheck size={15} />}
            <span className="hidden xl:inline">
              {isSaving ? 'Saving…' : hasUnsavedChanges ? 'Save' : 'Saved'}
            </span>
          </button>

          {saveInfoOpen && (
            <div className="studio-popover-center absolute top-[calc(100%+8px)] z-50 w-72 rounded-[15px] border border-[#303036] bg-[#16161a] p-3 text-left">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
                <CloudCheck size={14} className="text-[#22c55e]" />
                <span>{hasUnsavedChanges ? 'Unsaved changes' : 'All changes saved'}</span>
              </div>
              <dl className="mt-2.5 space-y-1.5 text-[11px] text-[#999999]">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#666666]">Design:</dt>
                  <dd className="truncate font-medium text-white">{fileName || 'Untitled design'}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#666666]">Contents:</dt>
                  <dd className="text-white">{pageCount} {pageCount === 1 ? 'page' : 'pages'} · {layerCount} layers</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#666666]">Dimensions:</dt>
                  <dd className="text-white">{width} × {height} px</dd>
                </div>
                <div>
                  <dt className="text-[#666666]">Location:</dt>
                  <dd className="mt-0.5 text-[10.5px] text-[#cccccc]">{STUDIO_STORAGE_LABEL}</dd>
                </div>
                {lastSavedAt && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#666666]">Last saved:</dt>
                    <dd className="text-[#cccccc]">{new Date(lastSavedAt).toLocaleTimeString()}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Right Cluster: Kit Preview Chip, Design Title, Comments, Share, Present, Export */}
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
        {userKit && onOpenYourKit && mode === 'editing' && (
          <button
            type="button"
            onClick={onOpenYourKit}
            title={`${getKitDisplayName(userKit)} — Open your kit`}
            className="hidden h-7 max-w-[185px] cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11px] font-medium text-white transition-colors hover:border-[#0099ff]/60 hover:bg-[#242424] md:inline-flex"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
              style={{
                background:
                  userKit.primaryColor ||
                  userKit.backgroundColor ||
                  'transparent',
              }}
            />
            <span
              className="truncate"
              style={userKit.headingFont ? { fontFamily: userKit.headingFont } : undefined}
            >
              {userKit.headingFont || getKitDisplayName(userKit)}
            </span>
          </button>
        )}
        <input
          value={fileName}
          onChange={(event) => onFileNameChange(event.target.value)}
          disabled={mode === 'viewing'}
          aria-label="Design title"
          className="hidden w-[120px] truncate rounded-[10px] border border-transparent bg-transparent px-2.5 py-1 text-right text-[12.5px] font-medium text-white outline-none transition-colors hover:border-[#262626] focus:border-[#0099ff] focus:bg-[#090909] sm:block md:w-[175px]"
        />

        <button
          type="button"
          onClick={onOpenShortcuts}
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          className="hidden h-8 w-8 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#cccccc] transition-[background-color,border-color,color,transform] duration-150 hover:border-[#3a3a3a] hover:text-white active:scale-[0.97] md:grid"
        >
          <HelpCircle size={14} />
        </button>

        <button
          type="button"
          onClick={onToggleComments}
          aria-pressed={commentsOpen}
          title="Comments & feedback"
          className={`relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors ${
            commentsOpen
              ? 'border-[#0099ff]/60 bg-[#0099ff]/15 text-white'
              : 'border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:border-[#3a3a3a] hover:text-white'
          }`}
        >
          <MessageSquare size={13} className={commentsOpen ? 'text-[#0099ff]' : ''} />
          {unresolvedCommentCount > 0 && (
            <span className="grid h-4 min-w-4 place-items-center rounded-full bg-[#0099ff] px-1 text-[10px] font-bold text-black">
              {unresolvedCommentCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPresent}
          title="Present design"
          className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-3 text-[12px] font-medium text-[#cccccc] transition-colors hover:border-[#3a3a3a] hover:text-white lg:inline-flex"
        >
          <Play size={11} className="fill-current" />
          <span>Present</span>
        </button>

        <button
          type="button"
          onClick={onOpenShare}
          title="Share design"
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 text-[12px] font-medium text-[#cccccc] transition-colors hover:border-[#3a3a3a] hover:text-white sm:px-3"
        >
          <Share2 size={13} />
          <span className="hidden sm:inline">Share</span>
        </button>

        <div ref={exportMenuRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !exportMenuOpen;
              closeAllMenus();
              setExportMenuOpen(next);
            }}
            aria-expanded={exportMenuOpen}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-black shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] sm:px-3.5"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown size={11} className={`transition-transform ${exportMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {exportMenuOpen && (
            <div className="studio-popover studio-templates-scroll origin-top-right absolute right-0 top-[calc(100%+10px)] z-[60] max-h-[calc(100dvh-76px)] w-[min(352px,calc(100vw-20px))] overflow-y-auto rounded-[18px] border border-[#2e2e36] bg-[#141417] shadow-[0_28px_80px_rgba(0,0,0,0.78)]">
              {/* Header */}
              <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#24242b] bg-[#141417] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[7px] bg-white/10 text-white">
                    <Download size={13} />
                  </span>
                  <span className="text-[13.5px] font-semibold tracking-tight text-white">
                    Export
                  </span>
                  <span className="truncate rounded-full border border-[#2a2a33] bg-[#1c1c22] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#a1a1aa]">
                    {docMode === 'auto' ? 'Document' : `${width} × ${height} px`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExportMenuOpen(false)}
                  aria-label="Close export menu"
                  className="grid h-7 w-7 shrink-0 cursor-pointer place-items-center rounded-full text-[#8e8e98] transition-colors hover:bg-[#23232a] hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="space-y-3.5 p-3.5">
                {/* Smart Recommendation Hero Card */}
                {exportRecommendation && (
                  <button
                    type="button"
                    onClick={() => runRecommendedExport(exportRecommendation.format)}
                    className="group flex w-full cursor-pointer items-start justify-between gap-3 rounded-[14px] border border-[#f0c142]/40 bg-gradient-to-br from-[#f0c142]/14 via-[#f0c142]/8 to-transparent p-3 text-left transition hover:border-[#f0c142]/80 hover:from-[#f0c142]/20"
                  >
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#f0c142]/20 text-[#f0c142]">
                        <Sparkles size={15} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[#f0c142] px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-black">
                            Recommended
                          </span>
                          <span className="text-[12px] font-semibold text-white">
                            {exportRecommendation.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-[10.5px] leading-snug text-[#c7c7d1]">
                          {exportRecommendation.reason}
                        </p>
                      </div>
                    </div>
                    <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#f0c142]/15 text-[#f0c142] transition group-hover:bg-[#f0c142] group-hover:text-black">
                      <Download size={13} />
                    </span>
                  </button>
                )}

                {docMode === 'auto' && onExportDoc ? (
                  <div className="space-y-1.5">
                    <div className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                      Document formats
                    </div>
                    {(
                      [
                        { id: 'docx' as const, label: 'DOCX', desc: 'Microsoft Word', Icon: FileText, tint: 'bg-[#3b82f6]/15 text-[#60a5fa]' },
                        { id: 'pdf' as const, label: 'PDF', desc: 'Selectable text', Icon: FileText, tint: 'bg-[#f43f5e]/15 text-[#fb7185]' },
                        { id: 'md' as const, label: 'Markdown', desc: 'Plain text (.md)', Icon: Code2, tint: 'bg-[#a1a1aa]/15 text-[#e4e4e7]' },
                        { id: 'html' as const, label: 'HTML', desc: 'Standalone web page', Icon: Globe, tint: 'bg-[#10b981]/15 text-[#34d399]' },
                      ]
                    ).map(({ id, label, desc, Icon, tint }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setExportMenuOpen(false);
                          onExportDoc(id);
                        }}
                        className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a]"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] ${tint}`}>
                            <Icon size={15} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[12px] font-semibold text-white">{label}</span>
                            <span className="block truncate text-[10px] text-[#8f8f9c]">{desc}</span>
                          </span>
                        </span>
                        <Download size={13} className="shrink-0 text-[#6e6e7a] transition group-hover:text-white" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <>
                    {/* Images */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between px-0.5">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                          Images
                        </span>
                        {svgFilterWarning && (
                          <span className="inline-flex items-center gap-1 text-[9.5px] font-medium text-[#ff9bb0]">
                            <AlertTriangle size={10} /> SVG skips filters
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'png' as const, label: 'PNG', desc: 'Lossless · Alpha', Icon: ImageIcon, tint: 'bg-[#0ea5e9]/15 text-[#38bdf8]' },
                            { id: 'jpeg' as const, label: 'JPEG', desc: 'Compact photo', Icon: FileImage, tint: 'bg-[#f59e0b]/15 text-[#fbbf24]' },
                            { id: 'webp' as const, label: 'WebP', desc: 'Modern web', Icon: Globe, tint: 'bg-[#10b981]/15 text-[#34d399]' },
                            { id: 'svg' as const, label: 'SVG', desc: 'Crisp vector', Icon: Shapes, tint: 'bg-[#8b5cf6]/15 text-[#a78bfa]' },
                          ]
                        ).map(({ id, label, desc, Icon, tint }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onExport(id, exportQualityValue);
                            }}
                            className={`group flex cursor-pointer items-center gap-2.5 rounded-[12px] border px-2.5 py-2 text-left transition active:scale-[0.98] ${
                              id === 'svg' && svgFilterWarning
                                ? 'border-[#ff5577]/40 bg-[#ff5577]/[0.06] hover:border-[#ff5577]/70'
                                : 'border-[#24242c] bg-[#1a1a20] hover:border-[#3b3b48] hover:bg-[#22222a]'
                            }`}
                          >
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] ${tint}`}>
                              <Icon size={15} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[12px] font-semibold leading-tight text-white">
                                {label}
                              </span>
                              <span className="block truncate text-[9.5px] text-[#8f8f9c]">
                                {desc}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Motion */}
                    <div className="space-y-1.5">
                      <span className="block px-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                        Motion &amp; Video
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'gif' as const, label: 'GIF', desc: 'Animated loop', Icon: Film, tint: 'bg-[#ec4899]/15 text-[#f472b6]' },
                            { id: 'mp4' as const, label: 'MP4', desc: 'HD video', Icon: Video, tint: 'bg-[#6366f1]/15 text-[#818cf8]' },
                          ]
                        ).map(({ id, label, desc, Icon, tint }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onExport(id, exportQualityValue);
                            }}
                            className="group flex cursor-pointer items-center gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a] active:scale-[0.98]"
                          >
                            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-[9px] ${tint}`}>
                              <Icon size={15} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[12px] font-semibold leading-tight text-white">
                                {label}
                              </span>
                              <span className="block truncate text-[9.5px] text-[#8f8f9c]">
                                {desc}
                              </span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Documents, Print & Decks */}
                    <div className="space-y-1.5">
                      <span className="block px-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                        Documents &amp; Print
                      </span>
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setExportMenuOpen(false);
                            onExport('pdf', exportQualityValue);
                          }}
                          className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a]"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#f43f5e]/15 text-[#fb7185]">
                              <FileText size={15} />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[12px] font-semibold text-white">PDF Standard</span>
                              <span className="block truncate text-[10px] text-[#8f8f9c]">
                                All visible pages · Best for sharing
                              </span>
                            </span>
                          </span>
                          <Download size={13} className="shrink-0 text-[#6e6e7a] transition group-hover:text-white" />
                        </button>

                        {onExportPrintPdf && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onExportPrintPdf();
                            }}
                            aria-label="Print PDF with bleed, crop marks, and TrimBox (RGB)"
                            className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a]"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#06b6d4]/15 text-[#22d3ee]">
                                <Printer size={15} />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[12px] font-semibold text-white">PDF Print</span>
                                <span className="block truncate text-[10px] text-[#8f8f9c]">
                                  3 mm bleed · Crop marks · RGB
                                </span>
                              </span>
                            </span>
                            <Download size={13} className="shrink-0 text-[#6e6e7a] transition group-hover:text-white" />
                          </button>
                        )}

                        {hasSheetOrTable && onExportXlsx && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onExportXlsx();
                            }}
                            className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a]"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#22c55e]/15 text-[#4ade80]">
                                <FileSpreadsheet size={15} />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[12px] font-semibold text-white">XLSX Workbook</span>
                                <span className="block truncate text-[10px] text-[#8f8f9c]">
                                  Microsoft Excel spreadsheet
                                </span>
                              </span>
                            </span>
                            <Download size={13} className="shrink-0 text-[#6e6e7a] transition group-hover:text-white" />
                          </button>
                        )}

                        {onExportPptx && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onExportPptx();
                            }}
                            className="group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[12px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-left transition hover:border-[#3b3b48] hover:bg-[#22222a]"
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#f97316]/15 text-[#fb923c]">
                                <Presentation size={15} />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[12px] font-semibold text-white">PPTX Deck</span>
                                <span className="block truncate text-[10px] text-[#8f8f9c]">
                                  Editable slides (.pptx)
                                </span>
                              </span>
                            </span>
                            <Download size={13} className="shrink-0 text-[#6e6e7a] transition group-hover:text-white" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Batch ZIP */}
                    {onExportAllPagesZip && (
                      <div className="space-y-1.5">
                        <span className="block px-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                          All Pages Bundle
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(['png', 'svg'] as const).map((fmt) => (
                            <button
                              key={fmt}
                              type="button"
                              onClick={() => {
                                setExportMenuOpen(false);
                                onExportAllPagesZip(fmt, exportQualityValue);
                              }}
                              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#24242c] bg-[#1a1a20] px-2.5 py-2 text-[11.5px] font-medium text-[#e4e4e7] transition hover:border-[#0099ff]/50 hover:bg-[#22222a] hover:text-white"
                            >
                              <Archive size={13} className="text-[#38bdf8]" />
                              <span>{fmt.toUpperCase()} .zip</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quality Selector */}
                    <div className="rounded-[12px] border border-[#24242c] bg-[#101014] p-2.5">
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7c7c88]">
                          Quality · JPEG / WebP
                        </span>
                        <span className="text-[10.5px] font-semibold tabular-nums text-[#d4d4dc]">
                          {Math.round(exportQualityValue * 100)}%
                        </span>
                      </div>
                      <div
                        className="flex gap-1 rounded-[9px] border border-[#24242c] bg-[#18181f] p-0.5"
                        role="group"
                        aria-label="Export quality"
                      >
                        {EXPORT_QUALITY_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            aria-pressed={exportQuality === preset.id}
                            onClick={() => setExportQuality(preset.id)}
                            className={`h-8 flex-1 cursor-pointer rounded-[7px] text-[11.5px] transition-colors ${
                              exportQuality === preset.id
                                ? 'bg-[#0099ff] font-semibold text-white shadow-sm'
                                : 'text-[#9b9ba8] hover:text-white'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[10px] leading-snug text-[#6e6e7a]">
                        PNG exports stay lossless. Exact file size shows after export.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
