import type { ToolTab } from './studioTypes';

export interface RailThemeToken {
  id: Exclude<ToolTab, 'position'>;
  label: string;
  color: string;
  /** Soft translucent fill for active buttons/pills. */
  softBg: string;
  /** Subtle border tint for active states. */
  border: string;
  /** High-contrast foreground text when rendered on a solid `color` background. */
  onColor: string;
}

export const RAIL_THEMES: Record<Exclude<ToolTab, 'position'>, RailThemeToken> = {
  templates: {
    id: 'templates',
    label: 'Templates',
    color: '#f0c142',
    softBg: 'rgba(240, 193, 66, 0.14)',
    border: 'rgba(240, 193, 66, 0.45)',
    onColor: '#0a0a0a',
  },
  elements: {
    id: 'elements',
    label: 'Elements',
    color: '#38bdf8',
    softBg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
    onColor: '#0a0a0a',
  },
  text: {
    id: 'text',
    label: 'Text',
    color: '#a855f7',
    softBg: 'rgba(168, 85, 247, 0.15)',
    border: 'rgba(168, 85, 247, 0.48)',
    onColor: '#ffffff',
  },
  brand: {
    id: 'brand',
    label: 'Your Kit',
    color: '#f472b6',
    softBg: 'rgba(244, 114, 182, 0.14)',
    border: 'rgba(244, 114, 182, 0.45)',
    onColor: '#0a0a0a',
  },
  uploads: {
    id: 'uploads',
    label: 'Uploads',
    color: '#22c55e',
    softBg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.45)',
    onColor: '#0a0a0a',
  },
  tools: {
    id: 'tools',
    label: 'Tools',
    color: '#fb923c',
    softBg: 'rgba(251, 146, 60, 0.15)',
    border: 'rgba(251, 146, 60, 0.45)',
    onColor: '#0a0a0a',
  },
  projects: {
    id: 'projects',
    label: 'Projects',
    color: '#0099ff',
    softBg: 'rgba(0, 153, 255, 0.14)',
    border: 'rgba(0, 153, 255, 0.45)',
    onColor: '#0a0a0a',
  },
  apps: {
    id: 'apps',
    label: 'Apps',
    color: '#e879f9',
    softBg: 'rgba(232, 121, 249, 0.14)',
    border: 'rgba(232, 121, 249, 0.45)',
    onColor: '#0a0a0a',
  },
};

export function getRailTheme(tab: Exclude<ToolTab, 'position'>): RailThemeToken {
  return RAIL_THEMES[tab];
}
