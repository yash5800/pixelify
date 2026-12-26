import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('app toasts run on the Base UI toast component (shadcn nova)', () => {
  assert.ok(existsSync(new URL('../components/ui/toast.tsx', import.meta.url)), 'components/ui/toast.tsx exists');
  const toastUi = read('components/ui/toast.tsx');
  assert.match(toastUi, /@base-ui\/react\/toast/);
  assert.match(toastUi, /createToastManager/);
  assert.match(toastUi, /ToastPrimitive\.Portal/);
  // Above full-screen workspaces (Studio z-90, inline overlays z-120).
  assert.match(toastUi, /z-\[200\]/);

  const layout = read('app/layout.tsx');
  assert.match(layout, /Toaster.*from '@\/components\/ui\/toast'/);
  assert.doesNotMatch(layout, /from 'sonner'/);

  const provider = read('components/AppProvider.tsx');
  assert.doesNotMatch(provider, /className="toasts"/);
  assert.match(provider, /toast\.add\(\{ title: text, type \}\)/);

  const studio = read('components/StudioEditor.tsx');
  assert.doesNotMatch(studio, /from 'sonner'/);
  assert.match(studio, /toast\.add\(\{/);

  const appCss = read('styles/app.css');
  assert.doesNotMatch(appCss, /\.toasts\s*\{/);
  assert.doesNotMatch(appCss, /\.toast-glyph/);
});

test('points reward popup sits top-right in the toast design language', () => {
  const reward = readFileSync(new URL('../components/LeaderboardRewardFeedback.tsx', import.meta.url), 'utf8');
  // Just below the 72px navbar (fixed-position anchor, unaffected by
  // workspace scroll), not bottom-anchored.
  assert.doesNotMatch(reward, /fixed bottom-5/);
  assert.match(reward, /fixed top-\[80px\] right-4/);
  assert.match(reward, /fixed top-\[80px\] right-5/);
  // Surface matches the Base UI toast card (dark panel, hairline border).
  assert.match(reward, /rounded-2xl border border-\[#262626\] bg-\[#141414\]\/90/);

  const css = readFileSync(new URL('../styles/leaderboard.css', import.meta.url), 'utf8');
  assert.match(css, /@keyframes reward-point-enter/);
  assert.match(css, /\.reward-point-popup \{[^}]*animation:/);
});

test('points popup is compact, especially on mobile', () => {
  const reward = readFileSync(new URL('../components/LeaderboardRewardFeedback.tsx', import.meta.url), 'utf8');
  assert.match(reward, /max-w-\[min\(15rem,calc\(100vw-2rem\)\)\]/);
  assert.match(reward, /text-base font-bold/);
  assert.doesNotMatch(reward, /sm:text-lg/);
  assert.doesNotMatch(reward, /text-lg font-bold text-\[#fdcb6e\]/);
});

test('points popup stays until sync resolves (no waiting-pill flash or repeat popup)', () => {
  const reward = readFileSync(new URL('../components/LeaderboardRewardFeedback.tsx', import.meta.url), 'utf8');
  // The 3s dismiss must not fire while the popup is still pending sync:
  // dismissing it revealed the "waiting to sync" pill, and the late synced
  // event then resurrected a second "+1 point earned" popup.
  assert.match(reward, /popup\.status !== 'saved' && pendingCount > 0/);
  assert.match(reward, /\}, \[popup\?\.id, popup\?\.status, pendingCount\]\);/);
});

test('toast card is compact (smaller on PC)', () => {
  const toastUi = read('components/ui/toast.tsx');
  assert.match(toastUi, /w-\[min\(260px,calc\(100vw-2rem\)\)\]/);
  assert.match(toastUi, /sm:max-w-\[320px\]/);
  assert.doesNotMatch(toastUi, /max-w-sm/);
  assert.match(toastUi, /px-3 py-2/);
  assert.match(toastUi, /sm:px-3\.5 sm:py-3/);
  // Reduced display time (was 4.2s).
  assert.match(toastUi, /timeout = 2800/);
  // Bold title with larger desktop size; compact 13px on mobile.
  assert.match(toastUi, /text-\[13px\] font-bold/);
  assert.match(toastUi, /sm:text-\[15px\]/);
  assert.match(toastUi, /sm:text-\[14px\]/);
});

test('mobile toasts sit at the top, below the points popup', () => {
  const toastUi = read('components/ui/toast.tsx');
  // Viewport anchored below the points popup (top 80px + ~52px height
  // + gap) on mobile; bottom-right on sm+.
  assert.match(toastUi, /top-\[140px\]/);
  // Right-aligned under the points popup (same right-4 edge), not centered.
  assert.match(toastUi, /fixed right-4 top-\[140px\]/);
  assert.doesNotMatch(toastUi, /inset-x-4 top-\[140px\]|mx-auto w-auto max-w-\[260px\]/);
  assert.match(toastUi, /sm:bottom-4/);
  // Base UI stacking math is bottom-anchored; mobile overrides flip it.
  const css = read('styles/index.css');
  assert.match(css, /@media \(max-width: 639px\)/);
  assert.match(css, /\[data-slot="toast-viewport"\] \[data-slot="toast"\]/);
  assert.match(css, /--offset-y:/);
});
