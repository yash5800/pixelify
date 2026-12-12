'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Eraser,
  Grid2x2,
  Palette,
  Play,
  ScanFace,
  Scissors,
  Share2,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react';
import { stageHandoff } from '@/lib/workspaceHandoff';
import {
  WORKSPACE_ORDER,
  WORKSPACES,
  relatedWorkspaces,
  workspaceHref,
  type WorkspaceId,
} from './tools';
import ShareDialog from './ShareDialog';
import PresentMode, { type PresentSlide } from './PresentMode';

const ICONS: Record<WorkspaceId, LucideIcon> = {
  upscaler: ZoomIn,
  bg_remove: Scissors,
  'face-enhancer': ScanFace,
  'object-remover': Eraser,
  'photo-colorizer': Palette,
};

export interface WorkspaceChromeImage {
  fileName: string;
  /** Displayable image URL, when the workspace has one. */
  url?: string | null;
  blob?: Blob | null;
  /** Canvas result; converted to a blob only when an action needs it. */
  canvas?: HTMLCanvasElement | null;
}

interface WorkspaceChromeProps {
  workspace: WorkspaceId;
  /** The finished image (or the source, when no result exists yet). */
  image?: WorkspaceChromeImage | null;
  /** Multiple results become a presentation deck. */
  slides?: PresentSlide[] | null;
  /** Extra toolbar actions (download, etc.) shown before Share. */
  children?: ReactNode;
  className?: string;
}

async function resolveBlob(
  image: WorkspaceChromeImage | null | undefined
): Promise<Blob | null> {
  if (!image) return null;
  if (image.blob) return image.blob;
  if (image.canvas) {
    return new Promise<Blob | null>((resolve) => {
      try {
        image.canvas!.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  }
  if (image.url) {
    try {
      const response = await fetch(image.url);
      if (!response.ok) return null;
      return await response.blob();
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Shared chrome for every Pixelify workspace.
 *
 * One menu owns workspace switching, and the workspaces that can continue with
 * the current image are surfaced inside it rather than in a second, competing
 * menu. Share and Present are the only two standing actions.
 */
export default function WorkspaceChrome({
  workspace,
  image,
  slides,
  children,
  className = '',
}: WorkspaceChromeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [sendingTo, setSendingTo] = useState<WorkspaceId | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const tool = WORKSPACES[workspace];
  const ToolIcon = ICONS[workspace];
  const related = relatedWorkspaces(workspace);
  // English lives at unprefixed routes; a two-letter first segment is a locale.
  const firstSegment = pathname?.split('/').filter(Boolean)[0];
  const localeCode =
    firstSegment && /^[a-z]{2}$/.test(firstSegment) ? firstSegment : 'en';

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const goToWorkspace = useCallback(
    (target: WorkspaceId) => {
      setMenuOpen(false);
      router.push(workspaceHref(target, localeCode));
    },
    [router, localeCode]
  );

  const sendToWorkspace = useCallback(
    async (target: WorkspaceId) => {
      if (!image || sendingTo) return;
      setSendingTo(target);
      try {
        const blob = await resolveBlob(image);
        if (!blob) {
          setMenuOpen(false);
          router.push(workspaceHref(target, localeCode));
          return;
        }
        const token = await stageHandoff(blob, image.fileName);
        setMenuOpen(false);
        router.push(
          workspaceHref(target, localeCode, token ? { handoff: token } : undefined)
        );
      } finally {
        setSendingTo(null);
      }
    },
    [image, sendingTo, router, localeCode]
  );

  const presentSlides: PresentSlide[] =
    slides && slides.length > 0
      ? slides
      : image?.url
        ? [
            {
              id: workspace,
              label: image.fileName,
              src: image.url,
            },
          ]
        : [];

  const hasCopy = Boolean(slides?.length || image?.url || image?.blob || image?.canvas);
  const canContinue = hasCopy && related.length > 0;
  const getBlob = useCallback(() => resolveBlob(image), [image]);
  const shareLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;

  return (
    <header
      className={`sticky top-0 z-[65] w-full shrink-0 border-b border-[#262626] bg-[#0d0e12]/95 px-2 py-2 backdrop-blur-2xl sm:px-4 lg:px-6 ${className}`}
    >
      <div className="relative flex min-h-10 w-full items-center justify-between gap-2">
        {/* -------------------------------------------------- identity */}
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => router.push(localeCode === 'en' ? '/' : `/${localeCode}/`)}
            aria-label="Back to Pixelify"
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
          >
            <ArrowLeft size={15} />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <div className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[#262626] bg-[#1c1c1c] text-[#0099ff]">
              <ToolIcon size={14} />
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[13px] font-semibold leading-tight tracking-[-0.02em] text-white">
                  {tool.label}
                </span>
                <span className="hidden text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#666666] sm:inline">
                  {tool.group}
                </span>
              </div>
              <p className="hidden truncate text-[11px] leading-tight text-[#777777] sm:block">
                {tool.tagline}
              </p>
            </div>
          </div>
        </div>

        <div className="pointer-events-none absolute left-1/2 hidden max-w-[30vw] -translate-x-1/2 truncate text-center xl:block">
          <div className="truncate text-[12px] font-medium text-white/80">
            {image?.fileName || tool.label}
          </div>
          <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-white/35">
            {tool.label} workspace
          </div>
        </div>

        {/* -------------------------------------------------- actions */}
        <div className="flex items-center gap-1">
          {children}

          {/* One menu for switching: continuing with this image comes first. */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium transition-colors ${
                menuOpen
                  ? 'bg-[#262626] text-white'
                  : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
              }`}
            >
              <Grid2x2 size={13} />
              <span className="hidden sm:inline">Workspace</span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-150 ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Switch or continue in another workspace"
                className="absolute right-0 top-[calc(100%+10px)] z-[70] w-[330px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[16px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
              >
                {canContinue && (
                  <>
                    <p className="px-2.5 pb-1.5 pt-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                      Continue with this image
                    </p>
                    {related.map((entry) => {
                      const Icon = ICONS[entry.id];
                      const sending = sendingTo === entry.id;
                      return (
                        <button
                          key={`continue-${entry.id}`}
                          type="button"
                          role="menuitem"
                          disabled={Boolean(sendingTo)}
                          onClick={() => void sendToWorkspace(entry.id)}
                          className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-[#1c1c1c] disabled:opacity-50"
                        >
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border border-[#0099ff]/30 bg-[#0099ff]/10 text-[#0099ff]">
                            {sending ? (
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                            ) : (
                              <Icon size={13} />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12.5px] font-medium text-white">
                              {entry.action} in {entry.label}
                            </span>
                            <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-[#777777]">
                              {entry.tagline}
                            </span>
                          </span>
                          <ArrowRight size={12} className="shrink-0 text-[#666666]" />
                        </button>
                      );
                    })}
                    <p className="px-2.5 pb-1.5 pt-0.5 text-[10px] leading-snug text-[#666666]">
                      Your image travels with you. Nothing is uploaded.
                    </p>
                    <div className="mx-1 my-1 h-px bg-[#262626]" />
                  </>
                )}
                <p className="px-2.5 pb-1.5 pt-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-[#666666]">
                  All workspaces
                </p>
                {WORKSPACE_ORDER.map((id) => {
                  const entry = WORKSPACES[id];
                  const Icon = ICONS[id];
                  const current = id === workspace;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="menuitem"
                      onClick={() => (current ? setMenuOpen(false) : goToWorkspace(id))}
                      className={`flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors ${
                        current ? 'bg-[#1c1c1c]' : 'hover:bg-[#1c1c1c]'
                      }`}
                    >
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-[8px] border ${
                          current
                            ? 'border-[#0099ff]/40 bg-[#0099ff]/10 text-[#0099ff]'
                            : 'border-[#262626] bg-[#0f0f0f] text-[#999999]'
                        }`}
                      >
                        <Icon size={13} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-white">
                          {entry.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] leading-tight text-[#777777]">
                          {entry.tagline}
                        </span>
                      </span>
                      {current && <Check size={13} className="shrink-0 text-[#0099ff]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="mx-0.5 hidden h-5 w-px bg-[#262626] sm:block" />

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            disabled={!hasCopy}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white disabled:pointer-events-none disabled:opacity-30"
            title="Share this result"
          >
            <Share2 size={13} />
            <span className="hidden sm:inline">Share</span>
          </button>

          <button
            type="button"
            onClick={() => setPresentOpen(true)}
            disabled={!hasCopy}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-[12px] font-semibold text-black transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-30"
          >
            <Play size={12} className="fill-current" />
            <span className="hidden sm:inline">Present</span>
          </button>
        </div>
      </div>

      <ShareDialog
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={tool.label}
        fileName={image?.fileName || 'pixelify-result.png'}
        getBlob={getBlob}
        previewUrl={image?.url ?? null}
        shareUrl={shareLink}
      />

      <PresentMode
        open={presentOpen}
        onClose={() => setPresentOpen(false)}
        slides={presentSlides}
        title={tool.label}
        notesKey={`${workspace}:${image?.fileName || 'result'}`}
      />
    </header>
  );
}
