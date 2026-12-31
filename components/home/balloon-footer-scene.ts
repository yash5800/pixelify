import {
  initBalloonPlayground,
  type BalloonAnnouncement,
  type BalloonPlaygroundSceneApi,
} from './balloon-playground-scene';

/**
 * Footer balloon wordmark: delegates to the shared interactive balloon scene
 * with the footer variant (one tight straight row, no rest tilt/lift, shared
 * drag/bounce/auto-reset/touch behaviour). Loaded lazily only when the footer
 * approaches the viewport.
 */

export type { BalloonAnnouncement };

export interface FooterBalloonsSceneOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  interactionRoot?: HTMLElement | null;
  homeAnchor?: HTMLElement | null;
  reduceMotion: boolean;
  onReady: () => void;
  onFailure: () => void;
  onAnnounce: (event: BalloonAnnouncement, index?: number) => void;
}

export type FooterBalloonsSceneApi = BalloonPlaygroundSceneApi;

export function initFooterBalloons(
  options: FooterBalloonsSceneOptions
): FooterBalloonsSceneApi {
  return initBalloonPlayground({ ...options, variant: 'footer' });
}
