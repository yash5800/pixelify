import type { Step, ViewTab } from '../types';

export interface WorkspaceEditingInput {
  activeTab: ViewTab;
  /** BG Remover jobs currently open in the workspace. */
  bgJobCount: number;
  /** Upscaler wizard step ('upload' is the landing step). */
  upscalerStep: Step;
  /**
   * Whether the active studio tool (Object Remover / Face Enhancer /
   * Photo Colorizer) has an image open. Those workspaces own their jobs
   * locally, so they report this flag up to AppProvider.
   */
  aiWorkspaceEditing: boolean;
}

/**
 * True while a tool workspace owns the screen (image loaded, editing) —
 * the shared Navbar/MobileSidebar stay hidden then, and return on the
 * tool's landing state. Mirrors the BG Remover (`bgJobCount > 0`) and
 * Upscaler (`step !== 'upload'`) rules for the three studio tools.
 */
export function isWorkspaceEditing({
  activeTab,
  bgJobCount,
  upscalerStep,
  aiWorkspaceEditing,
}: WorkspaceEditingInput): boolean {
  if (activeTab === 'bg_remove') return bgJobCount > 0;
  if (activeTab === 'upscaler') return upscalerStep !== 'upload';
  if (
    activeTab === 'objectRemover' ||
    activeTab === 'faceEnhancer' ||
    activeTab === 'photoColorizer'
  ) {
    return aiWorkspaceEditing;
  }
  return false;
}

/**
 * True when the transparent navbar strip would show the app-shell canvas
 * (#050507) above a page that paints its own opaque #090909 canvas below it
 * (Upscaler / BG Remover roots) — the header then paints #090909 itself so
 * no seam shows. AI-studio tabs need nothing: their fixed #090909 canvas
 * already covers the viewport behind the strip. Other tabs sit directly on
 * the continuous shell canvas.
 */
export function navbarStripNeedsSolidBg(activeTab: ViewTab): boolean {
  return activeTab === 'upscaler' || activeTab === 'bg_remove';
}
