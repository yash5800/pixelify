/**
 * Notification and Audio Sound utilities for Pixelify Upscaler.
 * Uses the Web Audio API for zero-dependency, zero-latency sound synthesis
 * and the Web Notifications API for background desktop alerts.
 */

// v2: sound is on by default — processing only starts from a user
// click, which primes the AudioContext and satisfies autoplay
// policies — while an explicit speaker-toggle choice persists under
// this key and is always respected.
const SOUND_PREF_KEY = 'pixelify_sound_enabled:v2';

let audioCtx: AudioContext | null = null;

/**
 * Get or initialize the singleton AudioContext.
 */
function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtxClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioCtxClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Prime audio context on user gestures (e.g. clicking the Upscale button)
 * to satisfy modern browser autoplay policies.
 */
export function primeAudio(): void {
  getAudioContext();
}

/**
 * Check whether sound effects are enabled. On by default: every
 * processing run starts from a user click that primes the
 * AudioContext, so the completion chime can play — including while
 * the tab is in the background. The speaker toggle persists an
 * explicit opt-out, which is respected here.
 */
export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const val = localStorage.getItem(SOUND_PREF_KEY);
  return val === null ? true : val === 'true';
}

/**
 * Set sound effects preference.
 */
export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SOUND_PREF_KEY, String(enabled));
}

/**
 * Synthesize an elegant, futuristic two-tone completion chime.
 * Note progression: D5 (587 Hz) gliding to E5 -> A5 (880 Hz) with soft harmonic overtone.
 */
export function playSuccessChime(): void {
  void playSuccessChimeInternal();
}

async function playSuccessChimeInternal(): Promise<void> {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    // A context primed at Run-click time is normally running by now,
    // but one that is still suspended (or interrupted, e.g. iOS after
    // the tab was hidden) schedules its tones on a frozen clock and
    // stays silent. Await resume() and only schedule once the clock
    // is actually moving.
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        // Fall through to the state check below.
      }
      if (ctx.state !== 'running') return;
    }

    const now = ctx.currentTime;

    // --- TONE 1: Warm Foundation (D5 -> E5, 587.33 Hz) ---
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.1);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.12, now + 0.025);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.36);

    // --- TONE 2: Bright Resolution Chime (A5, 880 Hz) ---
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1);

    gain2.gain.setValueAtTime(0.0001, now + 0.1);
    gain2.gain.linearRampToValueAtTime(0.16, now + 0.13);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.66);

    // --- TONE 3: High-frequency crystalline shimmer (E6, 1318.5 Hz) ---
    const osc3 = ctx.createOscillator();
    const gain3 = ctx.createGain();
    osc3.type = 'triangle';
    osc3.frequency.setValueAtTime(1318.51, now + 0.12);

    gain3.gain.setValueAtTime(0.0001, now + 0.12);
    gain3.gain.linearRampToValueAtTime(0.04, now + 0.14);
    gain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);

    osc3.connect(gain3);
    gain3.connect(ctx.destination);
    osc3.start(now + 0.12);
    osc3.stop(now + 0.51);
  } catch (err) {
    console.warn('Could not play upscale success chime:', err);
  }
}

/**
 * Hidden-tab completion badge.
 *
 * When a task finishes while the user is on another tab (or the
 * browser is minimized), count it on the site favicon itself: a red
 * count bubble drawn over the tab icon, a "(N)" prefix on the tab
 * title, and the OS-level app badge where the Badging API exists.
 * Returning to the tab (visibilitychange / window focus) clears all
 * three. Completions that happen in the foreground are not counted —
 * the user just watched them finish.
 */
const FAVICON_URL = '/pixelify-p-favicon-circle-solid-white.png';
const BADGE_TITLE_RE = /^\(\d{1,3}\+?\)\s+/;

let hiddenCompletedCount = 0;
let badgeResetInstalled = false;
let originalFaviconHref: string | null = null;
let badgeBaseImage: HTMLImageElement | null = null;
let badgeImageRequested = false;

function getFaviconLinks(): HTMLLinkElement[] {
  // The layout declares both `icon` and `shortcut` links; update every
  // icon link so the browser cannot fall back to an unbadged one.
  return Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'),
  );
}

function stripBadgeTitle(title: string): string {
  return title.replace(BADGE_TITLE_RE, '');
}

function clearCompletedBadge(): void {
  hiddenCompletedCount = 0;
  if (originalFaviconHref) {
    for (const link of getFaviconLinks()) link.href = originalFaviconHref;
  }
  document.title = stripBadgeTitle(document.title);
  const nav = navigator as Navigator & {
    clearAppBadge?: () => Promise<void>;
  };
  const clearing = nav.clearAppBadge?.();
  clearing?.catch(() => {});
}

function installBadgeResetListeners(): void {
  if (badgeResetInstalled) return;
  badgeResetInstalled = true;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) clearCompletedBadge();
  });
  window.addEventListener('focus', () => clearCompletedBadge());
}

function drawBadgeFavicon(): void {
  const links = getFaviconLinks();
  if (links.length === 0) return;
  if (!originalFaviconHref) {
    originalFaviconHref = links[0].getAttribute('href') || FAVICON_URL;
  }

  const draw = (img: HTMLImageElement) => {
    // The user may have returned to this tab (clearing the badge)
    // while the base image was still loading.
    if (hiddenCompletedCount === 0) return;
    try {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return;
      ctx2d.drawImage(img, 0, 0, size, size);
      const label =
        hiddenCompletedCount > 99 ? '99+' : String(hiddenCompletedCount);
      const radius = label.length > 1 ? 14 : 11;
      const cx = size - radius;
      const cy = radius;
      ctx2d.beginPath();
      ctx2d.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx2d.fillStyle = '#e02424';
      ctx2d.fill();
      ctx2d.lineWidth = 3;
      ctx2d.strokeStyle = '#ffffff';
      ctx2d.stroke();
      ctx2d.fillStyle = '#ffffff';
      ctx2d.font = `700 ${label.length > 1 ? 16 : 20}px system-ui, sans-serif`;
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(label, cx, cy + 1);
      const dataUrl = canvas.toDataURL('image/png');
      for (const link of getFaviconLinks()) link.href = dataUrl;
    } catch {
      // The title prefix and app badge still communicate the count.
    }
  };

  if (badgeBaseImage) {
    draw(badgeBaseImage);
    return;
  }
  if (badgeImageRequested) return;
  badgeImageRequested = true;
  const img = new Image();
  img.onload = () => {
    badgeBaseImage = img;
    draw(img);
  };
  img.onerror = () => {
    badgeBaseImage = null;
    badgeImageRequested = false;
  };
  img.src = originalFaviconHref;
}

/**
 * Announce a finished task: play the success chime, and — only when
 * the tab is hidden — increment the favicon/title/app badge so the
 * user can see completed tasks from their other tab.
 */
export function notifyTaskCompleted(): void {
  playSuccessChime();
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (!document.hidden) return;

  hiddenCompletedCount += 1;
  installBadgeResetListeners();
  const label =
    hiddenCompletedCount > 99 ? '99+' : String(hiddenCompletedCount);
  document.title = `(${label}) ${stripBadgeTitle(document.title)}`;
  drawBadgeFavicon();
  const nav = navigator as Navigator & {
    setAppBadge?: (count?: number) => Promise<void>;
  };
  const setting = nav.setAppBadge?.(hiddenCompletedCount);
  setting?.catch(() => {});
}

/**
 * Request notification permission from the browser.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') {
    return true;
  }
  if (Notification.permission !== 'denied') {
    try {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Send a native browser desktop notification if permitted.
 */
export function sendDesktopNotification(
  title: string,
  body: string,
  iconUrl?: string
): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      const notification = new Notification(title, {
        body,
        icon: iconUrl || '/pixelify-p-favicon.png',
        badge: '/image-circle.svg',
        silent: true, // We already play our synthesized Web Audio chime
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
      };
    } catch (err) {
      console.warn('Failed to send desktop notification:', err);
    }
  }
}
