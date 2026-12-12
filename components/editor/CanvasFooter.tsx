'use client';

import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Grid,
  ListTree,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Rows3,
  Scan,
  Square,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { EditorMode, PageFlowMode, StudioPage } from '@/lib/studioTypes';
import { FONT_FAMILIES } from '@/components/bgremove/DesignAssets';

interface CanvasFooterProps {
  pages: StudioPage[];
  pageIndex: number;
  pageFlow: PageFlowMode;
  zoom: number;
  mode: EditorMode;
  width: number;
  height: number;
  docMode?: 'auto' | null;
  outlineOpen?: boolean;
  hasSafeZone?: boolean;
  showSafeZones?: boolean;
  notice: string;
  onSelectPage: (index: number) => void;
  onAddPage: () => void;
  onDeletePage: (index: number) => void;
  onPageFlowChange: (flow: PageFlowMode) => void;
  onZoomChange: (zoom: number) => void;
  onUpdatePageNotes: (pageId: string, notes: string) => void;
  onToggleSafeZones?: () => void;
  onToggleOutline?: () => void;
  onOpenPresent: () => void;
  onOpenGrid: () => void;
}

export function PageMiniPreview({
  page,
  width,
  height,
  className = '',
}: {
  page: StudioPage;
  width: number;
  height: number;
  className?: string;
}) {
  const aspect = Math.max(0.35, Math.min(2.6, width / Math.max(1, height)));
  return (
    <span
      className={`relative block overflow-hidden rounded-[4px] border border-white/10 ${className}`}
      style={{
        background: page.background === 'transparent' ? '#1a1a1f' : page.background,
        aspectRatio: `${aspect}`,
      }}
    >
      {page.layers
        .filter((l) => l.visible !== false)
        .slice(0, 12)
        .map((layer) => {
          const style: React.CSSProperties = {
            position: 'absolute',
            left: `${layer.x * 100}%`,
            top: `${layer.y * 100}%`,
            width: `${layer.w * 100}%`,
            height: `${layer.h * 100}%`,
            opacity: layer.opacity ?? 1,
            transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
          };
          if (layer.kind === 'image' && layer.src) {
            return (
              <img
                key={layer.id}
                src={layer.src}
                alt=""
                draggable={false}
                style={{
                  ...style,
                  objectFit: layer.objectFit || 'contain',
                  clipPath:
                    layer.imageMask === 'circle'
                      ? 'circle(50%)'
                      : layer.imageMask === 'hexagon'
                        ? 'polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)'
                        : undefined,
                }}
              />
            );
          }
          if (layer.kind === 'text') {
            const matchedFont = FONT_FAMILIES.find((f) => f.id === layer.fontFamily);
            return (
              <span
                key={layer.id}
                style={{
                  ...style,
                  color: layer.color,
                  fontFamily: matchedFont?.css || layer.fontFamily || 'Inter',
                  fontWeight: layer.fontWeight || '700',
                  fontSize: `${Math.max(3, Math.round(((layer.fontSize || 32) / Math.max(1, width)) * 42))}px`,
                  lineHeight: 1.05,
                  textAlign: layer.align || 'center',
                  overflow: 'hidden',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {layer.text}
              </span>
            );
          }
          if (layer.kind === 'rect' || layer.kind === 'circle') {
            return (
              <span
                key={layer.id}
                style={{
                  ...style,
                  background: layer.gradientFill || layer.color,
                  borderRadius: layer.kind === 'circle' ? '9999px' : `${Math.min(8, (layer.borderRadius || 0) * 0.12)}px`,
                }}
              />
            );
          }
          if (layer.kind === 'line') {
            return (
              <span
                key={layer.id}
                style={{
                  ...style,
                  height: '1px',
                  top: `${(layer.y + layer.h / 2) * 100}%`,
                  background: layer.color,
                }}
              />
            );
          }
          return null;
        })}
    </span>
  );
}

export default function CanvasFooter({
  pages,
  pageIndex,
  pageFlow,
  zoom,
  mode,
  width,
  height,
  docMode,
  outlineOpen = false,
  hasSafeZone = false,
  showSafeZones = false,
  notice,
  onSelectPage,
  onAddPage,
  onDeletePage,
  onPageFlowChange,
  onZoomChange,
  onUpdatePageNotes,
  onToggleSafeZones,
  onToggleOutline,
  onOpenPresent,
  onOpenGrid,
}: CanvasFooterProps) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const zoomMenuRef = useRef<HTMLDivElement>(null);

  const activePage = pages[pageIndex] || pages[0];

  useEffect(() => {
    if (!zoomMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!zoomMenuRef.current?.contains(e.target as Node)) setZoomMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [zoomMenuOpen]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const mins = Math.floor(timerSeconds / 60);
  const secs = timerSeconds % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <footer className="relative z-20 shrink-0 border-t border-[#262626] bg-[#141414] text-white">
      {notesOpen && activePage && (
        <div className="border-b border-[#262626] bg-[#090909] px-4 py-3">
          <div className="mx-auto flex max-w-3xl items-start gap-3">
            <div className="flex-1">
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#999999]">
                <span>Presenter notes · Page {pageIndex + 1}</span>
                <button
                  type="button"
                  onClick={() => setNotesOpen(false)}
                  className="text-[#777777] hover:text-white"
                >
                  <X size={13} />
                </button>
              </div>
              <textarea
                rows={2}
                value={activePage.notes || ''}
                disabled={mode === 'viewing'}
                onChange={(e) => onUpdatePageNotes(activePage.id, e.target.value)}
                placeholder="Write notes for this page…"
                className="w-full resize-none rounded-[10px] border border-[#262626] bg-[#141414] px-3 py-2 text-[12px] text-white outline-none placeholder:text-[#555555] focus:border-[#0099ff]"
              />
            </div>
          </div>
        </div>
      )}

      {timerOpen && (
        <div className="studio-popover origin-bottom-left absolute bottom-[calc(100%+8px)] left-4 z-40 w-60 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-white">Focus Timer</span>
            <button type="button" onClick={() => setTimerOpen(false)} className="text-[#888888] hover:text-white">
              <X size={13} />
            </button>
          </div>
          <div className="my-2.5 text-center font-mono text-[26px] font-bold tracking-tight text-white">
            {formattedClock}
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((v) => !v)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white px-3 text-[11px] font-semibold text-black active:scale-[0.97]"
            >
              {timerRunning ? <Pause size={12} /> : <Play size={12} />}
              <span>{timerRunning ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(300);
              }}
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-[#262626] bg-[#1c1c1c] text-[#cccccc] hover:text-white active:scale-[0.97]"
              title="Reset to 5:00"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Page Thumbnails Strip (hidden in continuous rich-text Doc mode for cleaner vertical scroll) */}
      {docMode !== 'auto' && (
      <div className="flex items-center justify-center gap-2 overflow-x-auto border-b border-[#1f1f1f] px-4 py-1.5">
        {pages.map((page, index) => {
          const active = index === pageIndex;
          return (
            <div key={page.id} className="group relative shrink-0">
              <button
                type="button"
                onClick={() => onSelectPage(index)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-11 min-w-[68px] max-w-[92px] cursor-pointer items-center gap-1.5 rounded-[8px] border bg-[#090909] px-1.5 py-1 text-[9.5px] font-semibold transition-[border-color,transform] duration-150 active:scale-[0.97] ${
                  active
                    ? 'border-[#0099ff] ring-1 ring-[#0099ff]'
                    : 'border-[#262626] text-[#999999] hover:border-[#3a3a3a]'
                }`}
              >
                <span className="shrink-0">{index + 1}</span>
                <PageMiniPreview
                  page={page}
                  width={width}
                  height={height}
                  className="max-h-8 min-w-[26px] max-w-[52px]"
                />
              </button>
              {mode === 'editing' && pages.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePage(index);
                  }}
                  title={`Delete page ${index + 1}`}
                  aria-label={`Delete page ${index + 1}`}
                  className="absolute -right-1 -top-1 hidden h-4 w-4 cursor-pointer place-items-center rounded-full bg-[#ff5577] text-white group-hover:grid"
                >
                  <Trash2 size={9} />
                </button>
              )}
            </div>
          );
        })}
        {mode === 'editing' && pageFlow === 'single' && (
          <button
            type="button"
            onClick={onAddPage}
            aria-label="Add page"
            title="Add page"
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-[8px] border border-dashed border-[#262626] bg-[#1c1c1c] text-[#cccccc] transition-[border-color,color,transform] duration-150 hover:border-[#0099ff] hover:text-white active:scale-[0.97]"
          >
            <Plus size={15} />
          </button>
        )}
      </div>
      )}

      {/* Bottom Status & Layout Bar */}
      <div className="flex h-10 items-center justify-between gap-2 px-3 text-[11.5px] text-[#999999] sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors active:scale-[0.97] ${
              notesOpen ? 'bg-[#1c1c1c] text-white' : 'hover:text-white'
            }`}
          >
            <FileText size={13} />
            <span className="hidden sm:inline">Notes</span>
          </button>
          {docMode === 'auto' && onToggleOutline && (
            <button
              type="button"
              onClick={onToggleOutline}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors active:scale-[0.97] ${
                outlineOpen ? 'bg-[#1c1c1c] text-[#0099ff]' : 'hover:text-white'
              }`}
            >
              <ListTree size={13} />
              <span className="hidden sm:inline">Outline</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setTimerOpen((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors active:scale-[0.97] ${
              timerOpen || timerRunning ? 'bg-[#1c1c1c] text-[#0099ff]' : 'hover:text-white'
            }`}
          >
            <Timer size={13} />
            <span className="hidden sm:inline">{timerRunning ? formattedClock : 'Timer'}</span>
          </button>
          {hasSafeZone && onToggleSafeZones && (
            <button
              type="button"
              onClick={onToggleSafeZones}
              title="Toggle platform safe-zone overlay"
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 transition-colors active:scale-[0.97] ${
                showSafeZones ? 'bg-[#0099ff]/15 text-[#0099ff]' : 'hover:text-white'
              }`}
            >
              <Scan size={13} />
              <span className="hidden lg:inline">Safe guide</span>
            </button>
          )}
          <span className="hidden text-[10.5px] text-[#666666] md:inline">
            {docMode === 'auto' ? 'Auto-size Document' : `${width} × ${height} px`}
          </span>
          {notice && (
            <span role="status" className="hidden truncate text-[11px] font-medium text-[#0099ff] lg:inline">
              · {notice}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          <div ref={zoomMenuRef} className="relative hidden items-center gap-2 sm:flex">
            <input
              type="range"
              min={25}
              max={250}
              step={5}
              value={Math.round(zoom * 100)}
              onChange={(e) => onZoomChange(Number(e.target.value) / 100)}
              aria-label="Canvas zoom"
              className="w-24 cursor-pointer accent-[#0099ff]"
            />
            <button
              type="button"
              onClick={() => setZoomMenuOpen((v) => !v)}
              title="Zoom presets (Fit / 50% / 100% / 200%)"
              className="min-w-[42px] cursor-pointer rounded-md px-1.5 py-0.5 text-right font-mono text-[11px] font-medium text-white transition-colors hover:bg-[#1c1c1c] hover:text-[#0099ff] active:scale-[0.97]"
            >
              {Math.round(zoom * 100)}%
            </button>
            {zoomMenuOpen && (
              <div className="studio-popover origin-bottom-right absolute bottom-[calc(100%+8px)] right-0 z-50 w-28 rounded-[12px] border border-[#262626] bg-[#141414] p-1 shadow-[0_18px_45px_rgba(0,0,0,0.8)]">
                {[
                  { label: 'Fit (100%)', val: 1 },
                  { label: '50%', val: 0.5 },
                  { label: '75%', val: 0.75 },
                  { label: '125%', val: 1.25 },
                  { label: '150%', val: 1.5 },
                  { label: '200%', val: 2 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      onZoomChange(opt.val);
                      setZoomMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-1.5 text-[11px] transition-colors ${
                      Math.abs(zoom - opt.val) < 0.02
                        ? 'bg-[#0099ff]/15 font-semibold text-[#0099ff]'
                        : 'text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white'
                    }`}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Single / Vertical Page Flow Switcher */}
          <div className="flex items-center rounded-full border border-[#262626] bg-[#090909] p-0.5">
            {([
              { id: 'single' as const, label: 'Single page', Icon: Square },
              { id: 'vertical' as const, label: 'Vertical pages', Icon: Rows3 },
            ]).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onPageFlowChange(id)}
                title={label}
                aria-label={label}
                className={`grid h-6 w-6 cursor-pointer place-items-center rounded-full transition-colors active:scale-[0.95] ${
                  pageFlow === id
                    ? 'bg-[#0099ff] text-black'
                    : 'text-[#888888] hover:text-white'
                }`}
              >
                <Icon size={12} />
              </button>
            ))}
          </div>

          <span className="hidden text-[11px] font-medium text-[#cccccc] md:inline">
            Pages {pageIndex + 1} / {pages.length}
          </span>

          <button
            type="button"
            onClick={onOpenGrid}
            title="Grid view (all pages)"
            aria-label="Open grid view"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white active:scale-[0.97]"
          >
            <Grid size={14} />
          </button>

          <button
            type="button"
            onClick={onOpenPresent}
            title="Present fullscreen"
            aria-label="Present fullscreen"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-[#cccccc] hover:bg-[#1c1c1c] hover:text-white active:scale-[0.97]"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>
    </footer>
  );
}
