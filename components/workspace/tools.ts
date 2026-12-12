/**
 * The five Pixelify workspaces and how they relate.
 *
 * The registry is the single source of truth for the workspace chrome: names,
 * routes, grouping, and — most importantly — which workspaces are a sensible
 * continuation of the current one. "Related" is directional: it answers
 * "what would someone do with this result next?", not "what else exists?".
 */
export type WorkspaceId =
  | 'upscaler'
  | 'bg_remove'
  | 'face-enhancer'
  | 'object-remover'
  | 'photo-colorizer';

export interface WorkspaceTool {
  id: WorkspaceId;
  /** Route suffix after the optional locale prefix. */
  path: string;
  label: string;
  /** One-line promise shown under the name in the switcher. */
  tagline: string;
  /** Short verb used in "Continue in …" actions. */
  action: string;
  group: 'Enhance' | 'Studio' | 'Restore' | 'Repair' | 'Color';
  /** Related workspaces, in the order they should be offered. */
  related: WorkspaceId[];
}

export const WORKSPACES: Record<WorkspaceId, WorkspaceTool> = {
  upscaler: {
    id: 'upscaler',
    path: '/upscaler',
    label: 'Upscaler',
    tagline: 'Enlarge four times without losing detail',
    action: 'Upscale',
    group: 'Enhance',
    related: ['face-enhancer', 'bg_remove'],
  },
  bg_remove: {
    id: 'bg_remove',
    path: '/bg_remove',
    label: 'Pixelify Studio',
    tagline: 'Edit images, cutouts and designs on one canvas',
    action: 'Edit',
    group: 'Studio',
    related: ['upscaler', 'object-remover'],
  },
  'face-enhancer': {
    id: 'face-enhancer',
    path: '/face-enhancer',
    label: 'Face Restore',
    tagline: 'Recover natural faces in old or soft photos',
    action: 'Restore',
    group: 'Restore',
    related: ['upscaler', 'photo-colorizer'],
  },
  'object-remover': {
    id: 'object-remover',
    path: '/object-remover',
    label: 'Object Remover',
    tagline: 'Paint over anything and repair the texture',
    action: 'Remove',
    group: 'Repair',
    related: ['face-enhancer', 'bg_remove'],
  },
  'photo-colorizer': {
    id: 'photo-colorizer',
    path: '/photo-colorizer',
    label: 'Colorizer',
    tagline: 'Bring believable color to black & white photos',
    action: 'Colorize',
    group: 'Color',
    related: ['upscaler', 'face-enhancer'],
  },
};

export const WORKSPACE_ORDER: WorkspaceId[] = [
  'upscaler',
  'bg_remove',
  'face-enhancer',
  'object-remover',
  'photo-colorizer',
];

/** Workspaces listed after the current one in the switcher. */
export function relatedWorkspaces(current: WorkspaceId): WorkspaceTool[] {
  return WORKSPACES[current].related.map((id) => WORKSPACES[id]);
}

/**
 * English lives at the unprefixed routes. The chrome keeps the visitor inside
 * whichever locale they are already browsing.
 */
export function workspaceHref(
  id: WorkspaceId,
  locale?: string | null,
  query?: Record<string, string>
): string {
  const prefix = locale && locale !== 'en' ? `/${locale}` : '';
  const search = query ? `?${new URLSearchParams(query).toString()}` : '';
  return `${prefix}${WORKSPACES[id].path}${search}`;
}
