import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../components/BGRemoveWorkspace.tsx', import.meta.url), 'utf8');
const navSrc = readFileSync(new URL('../components/Navbar.tsx', import.meta.url), 'utf8');
const appSrc = readFileSync(new URL('../components/AppProvider.tsx', import.meta.url), 'utf8');
const compSrc = readFileSync(new URL('../components/BGComparator.tsx', import.meta.url), 'utf8');
const upSrc = readFileSync(new URL('../components/UpscaleWorkspace.tsx', import.meta.url), 'utf8');
const aiStripSrc = readFileSync(new URL('../components/ai/AiJobStrip.tsx', import.meta.url), 'utf8');
const frameSrc = readFileSync(new URL('../components/ai/AiWorkspaceFrame.tsx', import.meta.url), 'utf8');

test('mobile nav header is the old single menu button', () => {
  const mobileBar = navSrc.slice(navSrc.indexOf('sticky top-0 inset-x-0'), navSrc.indexOf('DESKTOP CENTERED'));
  assert.match(mobileBar, /h-11/);
  assert.doesNotMatch(mobileBar, /Select Language/);
  assert.doesNotMatch(mobileBar, /Language quick switch/);
  assert.doesNotMatch(mobileBar, /ModelDownloadIndicator/);
});

test('site navbar stays visible in every tool workspace on mobile', () => {
  assert.match(appSrc, /const mobileHidden = false;/);
  assert.doesNotMatch(appSrc, /workspaceEditing && activeTab !== 'bg_remove'/);
});

test('erase canvas hides the native cursor, brush ring only', () => {
  assert.doesNotMatch(compSrc, /'cursor-crosshair'/);
  assert.match(compSrc, /'cursor-none'/);
});

test('upscaler mobile workspace has no duplicate top bar under the navbar', () => {
  assert.doesNotMatch(upSrc, /flex h-12 w-full shrink-0/);
  assert.match(upSrc, /lg:hidden fixed inset-x-0 top-\[72px\]/);
});

test('add-section tiles are 56px on mobile and 68px on PC everywhere', () => {
  for (const [name, content] of [['BG dock', src], ['Upscaler strip', upSrc], ['AI job strip', aiStripSrc]]) {
    assert.match(content, /h-14\s+w-14/, `${name}: mobile 56px tiles`);
    assert.match(content, /lg:h-\[68px\]\s+lg:w-\[68px\]/, `${name}: PC 68px tiles`);
  }
});

test('AI workspace main action is fixed to the mobile bottom, static in the desktop rail', () => {
  assert.match(frameSrc, /fixed inset-x-0 bottom-0 z-40/);
  assert.match(frameSrc, /lg:static/);
  assert.match(frameSrc, /pb-\[max\(0\.75rem,env\(safe-area-inset-bottom\)\)\]/);
  assert.match(frameSrc, /pb-28/);
  assert.match(frameSrc, /pb-28 lg:pb-0/);
});

test('PC workspaces never add scroll-only bottom padding while processing', () => {
  // Desktop has no fixed bottom bar to clear (those are lg:hidden
  // mobile bars), so lg:pb-20 while processing only manufactured an
  // 80px outer scrollbar mid-job. Mobile pb-28/pb-24 clearance stays.
  assert.doesNotMatch(src, /lg:pb-20/);
  assert.doesNotMatch(upSrc, /lg:pb-20/);
  assert.doesNotMatch(frameSrc, /lg:pb-20/);
});

test('PC add sections match BG Remover tile design', () => {
  for (const [name, content] of [['Upscaler strip', upSrc], ['AI job strip', aiStripSrc]]) {
    assert.match(content, /lg:rounded-\[15px\]/, `${name}: PC 15px radius`);
    assert.match(content, /lg:border-solid/, `${name}: PC solid tile border`);
    assert.match(content, /lg:border-0 lg:bg-transparent/, `${name}: PC no strip box`);
  }
  assert.match(aiStripSrc, /hidden[^>]*lg:block[^>]*>\s*\+/);
  // Strip padding must exceed the 6px delete-button overflow (-right-1.5),
  // otherwise a scrollbar shows even with only a couple of tiles.
  assert.doesNotMatch(aiStripSrc, /lg:p-1\b/);
  assert.match(aiStripSrc, /bg-\[#141414\] p-2 lg:border-0/);
});

test('PC right panels level with the canvas column top like BG Remover', () => {
  const upAside = upSrc.slice(upSrc.indexOf('RIGHT CONTROL PANEL'), upSrc.indexOf('RIGHT CONTROL PANEL') + 1200);
  assert.match(upAside, /top-\[var\(--px-workspace-sticky-top\)\]/);
  const frameAside = frameSrc.slice(frameSrc.indexOf('<aside'));
  assert.match(frameAside, /lg:top-\[var\(--px-workspace-sticky-top\)\]/);
  assert.doesNotMatch(frameSrc, /lg:-mt-6/);
});

test('mobile sheet starts closed', () => {
  assert.match(src, /const \[mobileSheetOpen, setMobileSheetOpen\] = useState\(false\)/);
});

test('mobile bottom nav has Background/Cutout/Crop/Effects tabs', () => {
  // Cutout stays on mobile: its sheet holds the erase/restore brush size.
  // The transform/crop panel is labelled Crop (not Adjust) on mobile.
  // Scoped to the bottom-nav block: labels elsewhere in the file (desktop
  // rail, panel sub-panels) are out of scope for the mobile nav contract.
  const nav = src.slice(src.indexOf('MOBILE BOTTOM NAVIGATION BAR'));
  assert.ok(nav.length > 0, 'bottom nav block not found');
  for (const label of ['Background', 'Cutout', 'Crop', 'Effects']) {
    assert.match(nav, new RegExp(`label: '${label}'`), `missing tab ${label}`);
  }
  assert.doesNotMatch(nav, /label: '(Adjust|Design|Brushes|Text|Elements|Layers)'/);
  assert.match(nav, /label: 'Crop', Icon: CropIcon/);
});

test('sheet back button is replaced by the left pill tabs', () => {
  // Navigation back to Cutout is now the Cutout pill in the left tab rail;
  // the old hidden-on-mobile back chevron is gone.
  assert.doesNotMatch(src, /aria-label="Back"/);
});

test('AI image tools strip is removed from the canvas column', () => {
  assert.doesNotMatch(src, /aria-label="AI image tools"/);
});

test('mobile top toolbar gone; compare/history pill lives in the stage header', () => {
  assert.doesNotMatch(src, /title="Layers & Design"/);
  assert.doesNotMatch(src, /MOBILE TOP TOOLBAR/);
  const stage = src.slice(src.indexOf('STAGE HEADER BAR'), src.indexOf('THE UNIFIED STAGE'));
  assert.equal(stage.split('aria-label="Toggle Before/After Compare"').length - 1, 1);
  // Export stays desktop-only (mobile uses the bottom Download button).
  assert.match(stage, /relative hidden lg:block/);
});

test('stage header rows are centered on mobile', () => {
  const stage = src.slice(src.indexOf('STAGE HEADER BAR'), src.indexOf('THE UNIFIED STAGE'));
  assert.match(stage, /\bjustify-center\b/);
  assert.match(stage, /\blg:justify-between\b/);
  assert.match(stage, /lg:ml-auto/);
  assert.doesNotMatch(stage, /z-30 ml-auto/);
});

test('right panel left vertical pill tabs replace title; Re-run fixed on every tab', () => {
  const panel = src.slice(src.indexOf('PANEL HEADER'), src.indexOf('MOBILE BACKDROP FOR FEATURE BOTTOM SHEET'));
  const header = panel.slice(0, panel.indexOf('aria-label="Panel menus"'));
  // 4-pill menu as a vertical tab rail on the left (Cutout default =
  // current menu, Backdrop, Effects, Crop), not a top row.
  for (const label of ['Cutout', 'Backdrop', 'Effects', 'Crop']) {
    assert.ok(panel.includes(`'${label}'`), `side pill: ${label}`);
  }
  assert.match(panel, /aria-label="Panel menus"[^>]*flex-col/);
  assert.match(panel, /w-\[68px\]/);
  // Rail icons are the larger h-5 size inside an icon tile (reference
  // style): active tab highlights the tile, not a full white pill.
  const rail = panel.slice(panel.indexOf('aria-label="Panel menus"'), panel.indexOf('ACTIVE TAB CONTENT'));
  assert.match(rail, /h-5 w-5/);
  assert.match(rail, /h-11 w-11/);
  assert.match(rail, /rounded-\[12px\]/);
  assert.doesNotMatch(rail, /bg-white font-medium text-black/);
  // Old text title (incl. "Crop & Transform") and back chevron are gone.
  assert.doesNotMatch(header, /Crop & Transform/);
  assert.doesNotMatch(header, /aria-label="Back"/);
  // Old in-tab MORE TOOLS pill row removed from the Cutout tab body.
  assert.doesNotMatch(src, /MORE TOOLS: BACKDROP \/ EFFECTS \/ CROP/);
  // Default panel menu is Cutout (current menu shown first).
  assert.match(src, /useState<TabType>\('cutout'\)/);
  // Re-run cutout is pinned visible on every tab (no activeTab gate).
  const rerunAt = src.indexOf('Re-run cutout');
  assert.ok(rerunAt > 0, 'Re-run cutout button not found');
  assert.doesNotMatch(src.slice(Math.max(0, rerunAt - 500), rerunAt), /activeTab === 'cutout'/);
});

test('mobile bottom nav tabs fit without horizontal scroll', () => {
  const nav = src.slice(src.indexOf('MOBILE BOTTOM NAVIGATION BAR'));
  assert.match(nav, /min-w-0/);
  assert.doesNotMatch(nav, /overflow-x-auto/);
  // Download block keeps shrink-0 intentionally; tab buttons must not.
  assert.doesNotMatch(nav.slice(nav.indexOf('FEATURE TABS')), /shrink-0/);
});

test('panel headers show icon + title (BG, Upscaler, AI frame)', () => {
  // BG Remover: Eraser icon (not the Cutout tab's Scissors) + "BG Remover"
  // at the panel top-left. No boxed tile — bare bigger icon, blue.
  const bgHeader = src.slice(src.indexOf('PANEL HEADER'), src.indexOf('aria-label="Panel menus"'));
  assert.ok(bgHeader.includes('BG Remover'), 'BG panel title missing');
  assert.ok(bgHeader.includes('<Eraser'), 'BG panel icon missing');
  assert.match(bgHeader, /text-\[#60a5fa\]/, 'BG icon+title blue');
  assert.doesNotMatch(bgHeader, /h-8 w-8 shrink-0 items-center justify-center rounded-\[8px\] border/, 'BG icon tile box removed');
  // AI frame: the icon prop views pass must actually render beside the title.
  assert.doesNotMatch(frameSrc, /icon: _icon/, 'AI frame drops the icon prop');
  assert.ok(frameSrc.includes('{icon}'), 'AI frame does not render icon');
  assert.match(frameSrc, /text-\[#60a5fa\]/, 'AI icon+title blue');
  // Upscaler: overlapping-images (Images) icon beside the panel title.
  assert.ok(upSrc.includes('<Images'), 'Upscaler panel icon missing');
  assert.match(upSrc, /text-\[#60a5fa\]/, 'Upscaler icon+title blue');
});

test('panel Reset only resets the active tab', () => {
  const resetSlice = src.slice(src.indexOf('const handleResetPanelSettings'), src.indexOf('const updateFontComboScroll'));
  assert.ok(resetSlice.length > 0, 'reset handler not found');
  const bgBranch = resetSlice.slice(resetSlice.indexOf("activeTab === 'background'"), resetSlice.indexOf("activeTab === 'effects'"));
  const fxBranch = resetSlice.slice(resetSlice.indexOf("activeTab === 'effects'"), resetSlice.indexOf("activeTab === 'adjust'"));
  assert.match(bgBranch, /setSelectedBg\(COLOR_PRESETS\[0\]\)/);
  assert.doesNotMatch(bgBranch, /setEffects|setAdjustments/, 'Backdrop reset must not touch Effects');
  assert.match(fxBranch, /setEffects\(/);
  assert.match(fxBranch, /setAdjustments\(/);
  assert.doesNotMatch(fxBranch, /setSelectedBg/, 'Effects reset must not touch Backdrop');
  assert.match(resetSlice, /activeTab === 'adjust'/, 'Crop branch missing');
  const cropBranch = resetSlice.slice(resetSlice.indexOf("activeTab === 'adjust'"), resetSlice.indexOf('setCutoutTool'));
  assert.match(cropBranch, /setCropZoom\(100\)/, 'Crop reset must reset zoom');
  assert.match(cropBranch, /setCropTarget\('frame'\)/, 'Crop reset must reset target');
  // Reset-button disabled state is likewise scoped to the active tab.
  const defaultsSlice = src.slice(src.indexOf('const isPanelAtDefaults'), src.indexOf('const handleResetPanelSettings'));
  assert.match(defaultsSlice, /activeTab === 'background'/);
  assert.match(defaultsSlice, /activeTab === 'effects'/);
  assert.match(defaultsSlice, /cropZoom === 100/, 'Crop zoom counts toward at-defaults');
  assert.match(defaultsSlice, /cropTarget === 'frame'/, 'Crop target counts toward at-defaults');
});

test('desktop shelf opens on wide screens, panel stays hidden on mobile when closed', () => {
  // Mount effect opens the shelf at >=1024px; mobile (<1024px) starts closed.
  assert.match(src, /if \(window\.innerWidth >= 1024\) setMobileSheetOpen\(true\)/);
  // Current panel architecture: closed branch is 'hidden lg:flex ...'
  // (hidden below lg, docked column at lg) — no HEAD panel-* grid classes.
  const panel = src.slice(src.indexOf('bgremove-settings-column'));
  assert.match(panel.slice(0, 900), /: 'hidden lg:flex/);
});

test('small laptop screens scale BG workspace elements down', () => {
  const css = readFileSync(new URL('../styles/index.css', import.meta.url), 'utf8');
  // Stage header carries the hook class the scaling rules target.
  assert.match(src, /bgremove-stage-header/);
  // Panel width is one fluid token at every desktop size (the same
  // clamp the Upscaler/AI asides use), and the settings column +
  // stage header scale proportionally via zoom at laptop widths.
  const laptop = css.slice(css.indexOf('@media (min-width: 1024px) and (max-width: 1439px)'));
  assert.match(css, /--px-panel-width: clamp\(360px, 34vw, 460px\)/);
  assert.match(css, /--bgremove-settings-width: var\(--px-panel-width\)/);
  assert.match(laptop.slice(0, 900), /zoom: 0\.92/);
  // 1024-1279px scales one step further down.
  const small = css.slice(css.indexOf('@media (min-width: 1024px) and (max-width: 1279px)'));
  assert.match(small.slice(0, 300), /zoom: 0\.85/);
  // The canvas column must never be zoomed (Fabric measures it).
  assert.doesNotMatch(laptop.slice(0, 900), /\.bgremove-canvas-column[^}]*zoom/);
});

test('all workspaces scale elements down on small laptop screens', () => {
  const css = readFileSync(new URL('../styles/index.css', import.meta.url), 'utf8');
  const studioSrc = readFileSync(new URL('../components/StudioEditor.tsx', import.meta.url), 'utf8');
  const topBarSrc = readFileSync(new URL('../components/editor/EditorTopBar.tsx', import.meta.url), 'utf8');

  // Shared zoom hook is wired into every workspace's panel/header:
  // BG Remover (bgremove-* classes), Upscaler + AI frame (pw-scale),
  // Studio top bar + side drawer (pw-scale).
  for (const [name, content] of [['BG Remover', src], ['Upscaler', upSrc], ['AI frame', frameSrc], ['Studio drawer', studioSrc], ['Studio top bar', topBarSrc]]) {
    assert.match(content, /pw-scale/, `${name}: pw-scale hook`);
  }
  assert.match(upSrc, /lg:w-\[var\(--px-panel-width\)\]/, 'Upscaler panel width shares the token');
  assert.match(frameSrc, /lg:w-\[var\(--px-panel-width\)\]/, 'AI frame panel width shares the token');

  // Both laptop zoom steps cover the shared hook.
  const laptop = css.slice(css.indexOf('@media (min-width: 1024px) and (max-width: 1439px)'));
  assert.match(laptop.slice(0, 1200), /\.pw-scale[^}]*zoom: 0\.92/);
  const small = css.slice(css.indexOf('@media (min-width: 1024px) and (max-width: 1279px)'));
  assert.match(small.slice(0, 400), /\.pw-scale[^}]*zoom: 0\.85/);
});

test('desktop BG workspace fits the viewport without outer page scroll', () => {
  // Canonical budget shared by every workspace at >=1024px: sticky
  // header 72 + top pad 10 + column calc(100vh-88px) = 100vh-6, with
  // nothing below the column (grid bottom pad and root pb are 0).
  const css = readFileSync(new URL('../styles/index.css', import.meta.url), 'utf8');
  const col = src.slice(src.indexOf('bgremove-canvas-column'), src.indexOf('bgremove-canvas-column') + 300);
  assert.match(col, /lg:h-\[var\(--px-workspace-column-height\)\]/);
  assert.doesNotMatch(col, /100vh_-_124px/);
  assert.match(css, /--px-workspace-column-height: calc\(100vh - 88px\)/);
  assert.match(css, /--px-workspace-sticky-top: 88px/);
  assert.match(src, /pb-24 lg:pb-0/);
});

test('tool view roots do not stack min-h-screen under the sticky navbar', () => {
  // app-shell already stacks the 72px sticky header above main; a
  // min-h-screen (100vh) view root makes the document 100vh+72px ->
  // permanent outer scrollbar on every workspace. Views must reserve
  // only the space below the navbar.
  for (const f of ['BgRemoveView.tsx', 'UpscalerView.tsx', 'FaceEnhancerView.tsx', 'ObjectRemoverView.tsx', 'PhotoColorizerView.tsx']) {
    const view = readFileSync(new URL(`../components/views/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(view, /min-h-screen/, `${f}: no min-h-screen`);
    assert.match(view, /min-h-\[calc\(100vh-72px\)\]/, `${f}: reserves navbar height`);
  }
  // AI frame column uses the shared column-height token; the AI views
  // no longer add pb-6 below the frame.
  assert.match(frameSrc, /lg:h-\[var\(--px-workspace-column-height\)\]/);
});


test('other workspaces fit the viewport without outer page scroll', () => {
  const css = readFileSync(new URL('../styles/index.css', import.meta.url), 'utf8');
  const bwSrc = src;

  // Canonical budget (header 72 + top pad 10 = column calc(100vh-88px),
  // nothing below it): BOTH the AI frame sticky column and its aside
  // rail use -88px, matching the Upscaler exactly.
  assert.match(frameSrc, /lg:h-\[var\(--px-workspace-column-height\)\]/);
  assert.match(frameSrc, /lg:max-h-\[var\(--px-workspace-column-height\)\]/);
  assert.match(upSrc, /lg:max-h-\[var\(--px-workspace-column-height\)\]/);

  // BG panel max-height uses the same -88px budget in the Tailwind
  // class and the >=1024 CSS rule.
  assert.match(bwSrc, /lg:max-h-\[var\(--px-workspace-column-height\)\]/);
  assert.doesNotMatch(bwSrc, /lg:max-h-\[calc\(100vh-124px\)\]/);
  assert.match(css, /max-height: var\(--px-workspace-column-height\)/);
  assert.doesNotMatch(css, /calc\(100vh - 124px\)/);

  // Same canvas box everywhere: BG grid gap/padding matches the other
  // workspaces (24px), AI views add no pb-6 below the frame, and the
  // Upscaler desktop stage uses the shared p-2 padding.
  assert.doesNotMatch(css, /padding: 10px 24px 18px/);
  assert.match(upSrc, /padClass="p-2"/);
  assert.doesNotMatch(upSrc, /padClass="p-4"/);
  for (const f of ['FaceEnhancerView.tsx', 'ObjectRemoverView.tsx', 'PhotoColorizerView.tsx']) {
    const view = readFileSync(new URL(`../components/views/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(view, /pb-6/, `${f}: no pb-6 below frame`);
  }

  // Studio is viewport-locked by construction (fixed inset-0, no page
  // scroll); its internal regions scroll instead.
  const studio = readFileSync(new URL('../components/StudioEditor.tsx', import.meta.url), 'utf8');
  assert.match(studio, /ai-studio fixed inset-0[^"]*overflow-hidden/);
});

test('.ai-studio CSS does not override Tailwind min-height utilities', () => {
  // ai-studio.css loads after the Tailwind utilities; its
  // `min-height: 100vh` silently beat min-h-[calc(100vh-72px)] on the
  // Face/Object/Colorize view roots, restoring the +72px navbar
  // stacking overflow. Every .ai-studio element supplies its own
  // height utility (views: calc, CreateHub: min-h-screen, Studio:
  // fixed h-screen), so the CSS rule must stay absent.
  const css = readFileSync(new URL('../styles/ai-studio.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.ai-studio\s*\{[^}]*min-height:\s*100vh/);
});

test('upscale model dropdown portals out of the zoomed panel', () => {
  // The menu is position:fixed anchored to the trigger rect, but the
  // panel sits under a CSS zoom ancestor (pw-scale at 1024-1439px):
  // rect coords are already zoomed, and rendering them inside the
  // zoomed subtree multiplies again, shifting/narrowing the menu.
  // Portalling to <body> keeps the anchor exact. Click-outside must
  // treat the portal subtree as inside.
  assert.match(upSrc, /createPortal\(/);
  assert.match(upSrc, /document\.body/);
  assert.match(upSrc, /menuRef\.current\?\.contains/);
});

test('upscaler advanced settings switch animates like BG Remover tabs', () => {
  // BG pattern: AnimatePresence mode="wait" + keyed motion.div
  // (initial y:6/opacity 0 -> animate -> exit y:-6), exit completes
  // before the next view enters. Both Upscaler panel switches
  // (desktop rail + mobile sheet) must use it.
  assert.match(upSrc, /from "framer-motion"/);
  assert.match(upSrc, /<AnimatePresence mode="wait">/);
  assert.match(upSrc, /key="advanced"[^>]*initial=\{\{ opacity: 0, y: 6 \}\}/s);
  assert.match(upSrc, /key="main"[^>]*exit=\{\{ opacity: 0, y: -6 \}\}/s);
  // The old enter-only CSS slide must not double-animate.
  assert.doesNotMatch(upSrc, /slide-in-from-right-2/);
});

test('mobile stages are full-size (not the old capped 32vh upscaler)', () => {
  // BG mobile canvas is 460px tall (sm:540px); the upscaler mobile
  // stage was capped at 32vh/max-300px and the AI frame at 320px,
  // making their canvases visibly smaller on phones.
  assert.match(upSrc, /h-\[52dvh\] max-h-\[460px\] min-h-\[300px\]/);
  assert.match(frameSrc, /min-h-\[420px\]/);
  assert.match(frameSrc, /lg:min-h-\[320px\]/);
});

test('stage header Download button sits at the far right, after zoom', () => {
  // Renamed Export -> Download and moved to the right end of the
  // canvas upper section (after StageZoomControls); its menu sits
  // flush centered directly below the button (button wrap +
  // left-1/2 -translate-x-1/2 top-full), not hanging down-left.
  const slices = [
    ['BG', src.slice(src.indexOf('STAGE HEADER BAR'), src.indexOf('THE UNIFIED STAGE'))],
    ['Upscaler', upSrc.slice(upSrc.indexOf('const stageHeaderBar'), upSrc.indexOf('const isProcessing'))],
    ['AI frame', frameSrc.slice(frameSrc.indexOf('const stageHeader'), frameSrc.indexOf('return (', frameSrc.indexOf('const stageHeader')))],
  ];
  for (const [name, slice] of slices) {
    const zoomAt = slice.indexOf('<StageZoomControls');
    const downloadAt = slice.search(/'Download'|\n\s*Download\s*\n/);
    assert.ok(zoomAt > 0 && downloadAt > zoomAt, `${name}: Download after zoom controls`);
    assert.doesNotMatch(slice, />\s*Export\s*</, `${name}: no Export label`);
    assert.match(slice, /absolute left-1\/2 top-full[^"]*-translate-x-1\/2/, `${name}: menu centered flush below button`);
    // Menu must paint above the settings panel: pw-scale (zoom) traps
    // the menu inside the header stacking context, so the header itself
    // is lifted (relative z-40) and the menu sits at z-[100].
    assert.match(slice, /relative z-40/, `${name}: stage header lifted above panel`);
    // The sticky canvas column is itself a stacking context at level 0,
    // so the column must carry lg:z-40 or the later sticky panel still
    // paints over the menu (header z-40 alone is trapped inside it).
    const fileSrc = name === 'BG' ? src : name === 'Upscaler' ? upSrc : frameSrc;
    assert.match(fileSrc, /lg:sticky[^"]*lg:z-40|lg:z-40[^"]*lg:sticky/, `${name}: canvas column lifted above panel`);
    assert.match(slice, /z-\[100\]/, `${name}: menu above panel stacking`);
    // Highlighted elevated surface, distinct from page/panel colors.
    assert.match(slice, /bg-\[#26262e\]\/95/, `${name}: menu highlighted surface`);
    assert.match(slice, /border-\[#454552\]/, `${name}: menu highlighted border`);
    // Same simple menu everywhere (BG/AI style): PNG Image / WebP Format /
    // JPG Photo single-line rows with HD/Web/Solid tags — no elaborate
    // badge+hint variant (Upscaler previously differed).
    for (const label of ['PNG Image', 'WebP Format', 'JPG Photo']) {
      assert.ok(slice.includes(label), `${name}: simple menu row ${label}`);
    }
    assert.doesNotMatch(slice, /~7x smaller|Master ·|Recommended|Lossless/, `${name}: no elaborate hint menu`);
    // Each row shows the exact encoded file size for its format.
    assert.match(slice, /<DownloadFormatRow/, `${name}: size row component`);
    assert.match(slice, /(?:formatSizes|headerFormatSizes)\[option\.format\]/, `${name}: per-format size wired`);
    // Each tag gets its own highlight color: HD mint, Web sky, Solid amber.
    for (const color of ['#00FF85', '#38bdf8', '#fbbf24']) {
      assert.ok(slice.includes(color), `${name}: tag color ${color}`);
    }
  }
});

test('BG left tab rail hidden on mobile; compact feature bars; mobile advanced gap', () => {
  // Left rail is desktop-only (mobile switches via the bottom nav tabs).
  const railAt = src.indexOf('aria-label="Panel menus"');
  assert.ok(railAt > 0, 'panel rail not found');
  const railTag = src.slice(railAt, railAt + 220);
  assert.match(railTag, /\bhidden\b/);
  assert.match(railTag, /lg:flex/);
  // Feature bars downsized to 40px rows in both shared slider components.
  const tune = readFileSync(new URL('../components/TuneControls.tsx', import.meta.url), 'utf8');
  const param = readFileSync(new URL('../components/ParameterSlider.tsx', import.meta.url), 'utf8');
  for (const [name, file] of [['TuneControls', tune], ['ParameterSlider', param]]) {
    assert.match(file, /h-\[40px\]/, `${name}: 40px rows`);
    assert.doesNotMatch(file, /h-\[46px\]/, `${name}: old 46px rows gone`);
  }
  // Upscaler mobile advanced sliders get the wider gap.
  assert.ok(upSrc.includes('<div className="flex flex-col gap-3">{advancedControls}</div>'), 'mobile advanced gap-3 wrapper missing');
});
