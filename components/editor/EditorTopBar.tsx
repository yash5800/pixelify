'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  ChevronDown,
  CloudCheck,
  CloudUpload,
  Download,
  Eye,
  FileJson,
  FilePlus2,
  FolderOpen,
  HelpCircle,
  Home,
  LayoutTemplate,
  Maximize2,
  MessageSquare,
  Pencil,
  Play,
  Printer,
  Redo2,
  Save,
  Share2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { EditorMode } from '@/lib/studioTypes';
import { STUDIO_STORAGE_LABEL } from '@/lib/localProjects';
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
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportQuality, setExportQuality] = useState<ExportQualityPresetId>('best');
  const exportQualityValue =
    EXPORT_QUALITY_PRESETS.find((preset) => preset.id === exportQuality)?.quality ?? 0.94;
  const [saveInfoOpen, setSaveInfoOpen] = useState(false);

  const fileMenuRef = useRef<HTMLDivElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const saveInfoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!fileMenuRef.current?.contains(target)) setFileMenuOpen(false);
      if (!modeMenuRef.current?.contains(target)) setModeMenuOpen(false);
      if (!exportMenuRef.current?.contains(target)) setExportMenuOpen(false);
      if (!saveInfoRef.current?.contains(target)) setSaveInfoOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFileMenuOpen(false);
        setModeMenuOpen(false);
        setExportMenuOpen(false);
        setSaveInfoOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeMode = MODE_OPTIONS.find((item) => item.id === mode) || MODE_OPTIONS[0];
  const ActiveModeIcon = activeMode.Icon;

  return (
    <header className="z-30 flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[#262626] bg-[#141414] px-2.5 text-white sm:px-4">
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
            <div className="studio-popover origin-top-left absolute left-0 top-[calc(100%+8px)] z-50 w-64 rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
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
                  <LayoutTemplate size={14} className="text-[#0099ff]" />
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
              className="absolute left-0 top-[calc(100%+8px)] z-50 w-64 rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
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
            <div className="absolute left-0 top-[calc(100%+8px)] z-50 w-72 rounded-[15px] border border-[#262626] bg-[#141414] p-3 text-left shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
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
            onClick={() => setExportMenuOpen((v) => !v)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-black shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] sm:px-3.5"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Export</span>
            <ChevronDown size={11} />
          </button>

          {exportMenuOpen && (
            <div className="studio-popover origin-top-right absolute right-0 top-[calc(100%+8px)] z-50 max-h-[calc(100dvh-72px)] w-56 overflow-y-auto rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
              <div className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-[#666666]">
                {docMode === 'auto' ? 'Export Document' : `Export (${width}×${height})`}
              </div>
              {docMode === 'auto' && onExportDoc
                ? ([
                    { id: 'docx' as const, label: 'DOCX · Microsoft Word' },
                    { id: 'pdf' as const, label: 'PDF · Selectable text' },
                    { id: 'md' as const, label: 'Markdown (.md)' },
                    { id: 'html' as const, label: 'HTML Document (.html)' },
                  ]).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onExportDoc(item.id);
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-[12px] text-white transition-colors hover:bg-[#1c1c1c]"
                    >
                      <span>{item.label}</span>
                      <Download size={12} className="text-[#0099ff]" />
                    </button>
                  ))
                : (
                  <>
                    {([
                    { id: 'png' as const, label: 'PNG · Lossless' },
                    { id: 'jpeg' as const, label: 'JPEG · High quality' },
                    { id: 'webp' as const, label: 'WebP · Compact' },
                    { id: 'svg' as const, label: 'SVG · Editable vectors' },
                    { id: 'gif' as const, label: 'GIF · Animated loop' },
                    { id: 'mp4' as const, label: 'MP4 · Video animation' },
                    { id: 'pdf' as const, label: 'PDF · All visible pages' },
                  ]).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onExport(item.id, exportQualityValue);
                      }}
                      className="flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-[12px] text-white transition-colors hover:bg-[#1c1c1c]"
                    >
                      <span>{item.label}</span>
                      {item.id === 'svg' && svgFilterWarning ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ff5577]/50 bg-[#ff5577]/15 px-2 py-0.5 text-[10px] font-semibold text-[#ff9bb0]">
                          <AlertTriangle size={11} aria-hidden="true" /> Filters dropped
                        </span>
                      ) : (
                        <Download size={12} className="text-[#0099ff]" />
                      )}
                    </button>
                    ))}
                    {svgFilterWarning && (
                      <p className="mx-1 mt-1.5 rounded-[10px] border border-[#ff5577]/40 bg-[#ff5577]/10 px-2.5 py-2 text-[10.5px] leading-snug text-[#ff9bb0]" role="status">
                        SVG export does not apply image filters or vignette. Use PNG, JPEG, or WebP for the filtered look.
                      </p>
                    )}
                  {onExportPrintPdf && (
                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        onExportPrintPdf();
                      }}
                      aria-label="Print PDF with bleed, crop marks, and TrimBox (RGB)"
                      className="mt-1.5 flex min-h-[44px] w-full items-start justify-between gap-2 rounded-[10px] border border-[#262626] bg-[#090909] px-3 py-2 text-left text-[12px] text-white transition-colors duration-150 ease-out hover:bg-[#1c1c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
                    >
                      <span>
                        <span className="block font-medium">Print PDF (bleed + crop marks)</span>
                        <span className="mt-0.5 block text-[10.5px] leading-snug text-[#999999]">
                          Edge-extended bleed (≈3 mm) · TrimBox · RGB — for print shops
                        </span>
                      </span>
                      <Printer size={13} className="mt-0.5 shrink-0 text-[#0099ff]" aria-hidden="true" />
                    </button>
                  )}
                  {onExportAllPagesZip && (
                    <div className="mt-1.5 border-t border-[#262626] px-1 pb-1 pt-2">
                      <div className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-[#999999]">
                        Download all pages (.zip)
                      </div>
                      {(['png', 'svg'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setExportMenuOpen(false);
                            onExportAllPagesZip(fmt, exportQualityValue);
                          }}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-3 py-2 text-left text-[12px] text-white transition-colors duration-150 ease-out hover:bg-[#1c1c1c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff]"
                        >
                          <span>All pages · {fmt.toUpperCase()} (.zip)</span>
                          {fmt === 'svg' && svgFilterWarning ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#ff5577]/50 bg-[#ff5577]/15 px-2 py-0.5 text-[10px] font-semibold text-[#ff9bb0]">
                              <AlertTriangle size={11} aria-hidden="true" /> Filters dropped
                            </span>
                          ) : (
                            <Archive size={12} className="text-[#0099ff]" aria-hidden="true" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="mt-1.5 border-t border-[#262626] px-3 pb-1.5 pt-2.5">
                    <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-[#666666]">
                      Quality · JPEG/WebP
                    </div>
                    <div className="flex gap-1 rounded-[10px] border border-[#262626] bg-[#1c1c1c] p-1" role="group" aria-label="Export quality">
                      {EXPORT_QUALITY_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={exportQuality === preset.id}
                          onClick={() => setExportQuality(preset.id)}
                          className={`h-11 flex-1 rounded-[8px] text-[12px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0099ff] ${
                            exportQuality === preset.id
                              ? 'bg-[#262626] font-medium text-white'
                              : 'text-[#999999] hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[10px] leading-snug text-[#666666]">
                      PNG stays lossless. Exact file size is shown after export.
                    </p>
                  </div>
                  </>
                )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
