import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (relativePath) =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf8');

const homePage = read('../components/HomePage.tsx');
const data = read('../components/home/balloon-letter-data.ts');
const geometry = read('../components/home/balloon-letter-geometry.ts');
const scene = read('../components/home/balloon-playground-scene.ts');
const logo = read('../components/Logo.tsx');
const footer = read('../components/Footer.tsx');
const footerComponent = read('../components/home/FooterBalloons.tsx');
const footerScene = read('../components/home/balloon-footer-scene.ts');
const footerCss = read('../styles/footer-balloons.css');
const layout = read('../app/layout.tsx');

test('home page omits the balloon playground so balloons only live in the footer', () => {
  assert.ok(!homePage.includes('BalloonPlayground'), 'home page should not mount the top balloon playground');
  assert.ok(!homePage.includes('balloon-playground.css'), 'home page should not load playground-only CSS');
  assert.ok(!homePage.includes('pixel-playground'), 'the top playground section should be removed');
  assert.match(homePage, /<CustomerLogos \/>/);
  assert.match(homePage, /<StudioIntro \/>/);
  assert.match(homePage, /<Footer onTabChange=\{onTabChange\} \/>/);
});

test('letter palette and gradient stops match Logo.tsx exactly', () => {
  const logoRe =
    /char:\s*"(\w)",\s*gradient:\s*"linear-gradient\(180deg, (#[0-9a-fA-F]{6}) 0%, (#[0-9a-fA-F]{6}) (\d+)%, (#[0-9a-fA-F]{6}) 100%\)",\s*shadow:\s*"(#[0-9a-fA-F]{6})"/g;
  const logoLetters = [...logo.matchAll(logoRe)].map((m) => ({
    char: m[1],
    top: m[2],
    mid: m[3],
    midStop: Number(m[4]),
    bottom: m[5],
    shadow: m[6],
  }));
  assert.equal(logoLetters.length, 8);

  const dataRe =
    /char: '(\w)',\s*gradient: '[^']*',\s*top: '(#[0-9a-fA-F]{6})',\s*mid: '(#[0-9a-fA-F]{6})',\s*midStop: (\d+),\s*bottom: '(#[0-9a-fA-F]{6})',\s*shadow: '(#[0-9a-fA-F]{6})'/g;
  const dataLetters = [...data.matchAll(dataRe)].map((m) => ({
    char: m[1],
    top: m[2],
    mid: m[3],
    midStop: Number(m[4]),
    bottom: m[5],
    shadow: m[6],
  }));
  assert.equal(dataLetters.length, 8);
  assert.deepEqual(dataLetters, logoLetters);
  assert.equal(
    dataLetters.map((l) => l.char).join(''),
    'PIXELIFY'
  );
});

test('footer balloon wordmark is interactive, lazy and accessible like the playground', () => {
  assert.match(footer, /import \{ FooterBalloons \} from '\.\/home\/FooterBalloons';/);
  assert.match(footer, /<FooterBalloons \/>/);
  assert.ok(!footer.includes('footer-giant-title'));
  assert.ok(!/>\s*PIXELIFY\s*</.test(footer), 'footer should not render the plain PIXELIFY wordmark');

  assert.match(footerComponent, /await import\('\.\/balloon-footer-scene'\)/);
  assert.ok(!/from ['"]three/.test(footerComponent));
  assert.ok(!/from ['"]\.\/balloon-footer-scene['"]/.test(footerComponent.replace(/import type[\s\S]*?;/, '')));
  assert.match(footerComponent, /new IntersectionObserver/);
  assert.match(footerComponent, /rootMargin: '400px 0px'/);
  assert.match(footerComponent, /prefers-reduced-motion: reduce/);
  assert.match(footerComponent, /reduceMotion/);
  assert.match(footerComponent, /onAnnounce/);
  assert.match(footerComponent, /<canvas[\s\S]*role="img"[\s\S]*aria-label=\{canvasLabel\}/);
  assert.ok(!footerComponent.includes('aria-hidden="true"'), 'footer canvas must not be hidden from assistive tech');
  assert.match(footerComponent, /aria-live="polite"/);
  assert.match(footerComponent, /announceSelected/);
  assert.match(footerComponent, /announceHomed/);
  assert.match(footerComponent, /announceReset/);
  assert.match(footerComponent, /fallbackNote/);
  assert.match(footerComponent, /<h1 className="footer-balloons-sr">PIXELIFY<\/h1>/);
  assert.match(footerComponent, /footer-giant-title/);
  assert.ok(!footerComponent.includes("components/Logo"), 'loading placeholder should use the old giant title wordmark, not the colorful Logo');
  assert.match(footerComponent, /api\??\.dispose\(\)/);
  assert.match(footerComponent, /const anchorRef = useRef<HTMLDivElement>\(null\)/);
  assert.match(footerComponent, /className="fb-anchor" ref=\{anchorRef\}/);
  assert.match(footerComponent, /interactionRoot:\s*stage\.closest\('footer'\)/);
  assert.match(footerComponent, /homeAnchor:\s*anchorRef\.current/);

  assert.match(footerScene, /initBalloonPlayground/);
  assert.match(footerScene, /variant:\s*'footer'/);
  assert.match(footerScene, /interactionRoot/);
  assert.match(footerScene, /homeAnchor/);
  assert.match(footerScene, /reduceMotion/);
  assert.match(footerScene, /onAnnounce/);
  assert.ok(!footerScene.includes('buildBalloonLetter'), 'footer scene should reuse the shared playground scene');
});

test('shared scene footer variant lays out one tight straight row without rest tilt or mobile wrapping', () => {
  assert.match(scene, /variant\?: BalloonSceneVariant/);
  assert.match(scene, /const isFooter = /);
  assert.match(scene, /if \(isFooter\)\s*\{/);
  assert.match(scene, /homeAnchor/);
  assert.match(scene, /homeAnchor\.getBoundingClientRect\(\)/);
  assert.match(scene, /anchorWidth \* 0\.96/);
  assert.match(scene, /anchorHeight \* 0\.98/);
  assert.match(scene, /sidePad = isFooter \? 0\.12 : 0\.34/);
  assert.match(scene, /verticalPad = isFooter \? 0\.12 : 0\.3/);
  assert.match(scene, /isFooter \? 0 : BALLOON_LETTERS\[letter\.index\]\.restTilt/);
  assert.match(scene, /const narrow = !isFooter && aspect < 1\.45/);
});

test('footer interactions span the whole footer while keeping links usable', () => {
  assert.match(scene, /interactionRoot/);
  assert.match(scene, /const interactionRoot = options\.interactionRoot \?\? canvas/);
  assert.match(scene, /interactionRoot\.addEventListener\('pointerdown'/);
  assert.match(scene, /interactionRoot\.addEventListener\('pointermove'/);
  assert.match(scene, /interactionRoot\.addEventListener\('pointerup'/);
  assert.match(scene, /interactionRoot\.addEventListener\('touchstart'/);
  assert.match(scene, /interactionRoot\.addEventListener\('dblclick'/);
  assert.match(scene, /interactionRoot\.addEventListener\('click'/);
  assert.ok(!/canvas\.addEventListener\('pointerdown'/.test(scene), 'footer-wide pointer handling must live on the footer root');
  assert.match(scene, /interactionRoot\.setPointerCapture/);
  assert.match(scene, /suppressClick/);

  const containerRule = footerCss.match(/\.footer-balloons\s*\{[^}]*\}/)?.[0] ?? '';
  assert.ok(containerRule.length > 0, 'footer-balloons rule should be present');
  assert.ok(!/position:\s*relative/.test(containerRule), 'stage overlay must anchor to the footer, not the wordmark wrapper');

  const stageRule = footerCss.match(/\.fb-stage\s*\{[^}]*\}/)?.[0] ?? '';
  assert.ok(stageRule.length > 0, 'fb-stage rule should be present');
  assert.match(stageRule, /position:\s*absolute/);
  assert.match(stageRule, /inset:\s*0/);
  assert.match(stageRule, /pointer-events:\s*none/);
  assert.ok(!/aspect-ratio/.test(stageRule), 'stage overlay should cover everything without reserving layout space');

  const anchorRule = footerCss.match(/\.fb-anchor\s*\{[^}]*\}/)?.[0] ?? '';
  assert.ok(anchorRule.length > 0, 'fb-anchor rule should be present');
  assert.match(anchorRule, /aspect-ratio:\s*21\s*\/\s*5/);

  const canvasRule = footerCss.match(/\.fb-canvas\s*\{[^}]*\}/)?.[0] ?? '';
  assert.ok(canvasRule.length > 0, 'fb-canvas rule should be present');
  assert.match(canvasRule, /pointer-events:\s*none/);
  assert.match(footerCss, /\.fb-cursor-grab/);
  assert.match(footerCss, /\.fb-cursor-grabbing/);
});

test('footer wordmark removes surrounding padding and exposes a pointer-friendly tight stage', () => {
  const middle = footer.match(/\{\/\* MIDDLE SECTION[\s\S]*?<\/div>/)?.[0] ?? '';
  assert.ok(middle.length > 0, 'footer middle section should be present');
  assert.ok(!middle.includes('py-3 sm:py-5'), 'balloon wordmark wrapper should not add vertical padding');
  assert.match(footer, /flex flex-col gap-8 sm:gap-10/, 'footer gaps around the wordmark should be tighter');

  assert.match(footerCss, /\.fb-stage/);
  assert.match(footerCss, /aspect-ratio:\s*21\s*\/\s*5/);
  assert.match(footerCss, /data-phase='ready'/);
  assert.match(footerCss, /data-phase='failed'/);
  assert.match(footerCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(layout, /import '@\/styles\/footer-balloons\.css';/);
});

test('mobile footer fallback compacts the flat logo and note inside the short stage', () => {
  const mobileCss = footerCss.match(/@media \(max-width: 640px\)\s*\{[\s\S]*?\n\}/)?.[0] ?? '';
  assert.ok(mobileCss.length > 0, 'mobile footer CSS block should be present');

  const mobileLogo = mobileCss.match(/\.fb-flat-logo\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(mobileLogo, /font-size:\s*2\.2rem/, 'mobile fallback logo should shrink its layout box, not only transform it');
  assert.match(mobileLogo, /line-height:\s*1/);
  assert.ok(!/transform:\s*scale\(/.test(mobileLogo), 'transform-only scaling leaves the tall logo box in flex layout');

  const mobileNote = mobileCss.match(/\.fb-fallback-note\s*\{[^}]*\}/)?.[0] ?? '';
  assert.match(mobileNote, /font-size:\s*10px/);
  assert.match(mobileNote, /line-height:\s*1\.15/);
});

test('geometry is procedural SDF surface-nets inflation with logo vertex colours', () => {
  assert.ok(!/\b(document|window)\b/.test(geometry), 'geometry module must stay DOM-free');
  assert.match(geometry, /function sdRoundedBox/);
  assert.match(geometry, /function sdCapsule/);
  assert.match(geometry, /function smin/);
  assert.match(geometry, /function glyphSdf/);
  assert.match(geometry, /function surfaceNets/);
  assert.match(geometry, /letterD3/);
  assert.match(geometry, /colorAtY/);
  assert.match(geometry, /GLYPH_HALF_HEIGHT/);
  assert.match(geometry, /PUFF_P/);
  assert.match(geometry, /def\.midStop/);
  assert.match(geometry, /'color'/);
  assert.match(geometry, /computeBoundingBox/);
  assert.ok(!geometry.includes('BoxGeometry'), 'highlight box tiles must stay removed');
  assert.ok(!geometry.includes('balloon-highlight'), 'highlight meshes must stay removed');
});

test('scene owns physical clearcoat materials, studio environment, interaction, pause and cleanup', () => {
  assert.match(scene, /from 'three'/);
  assert.match(scene, /RoomEnvironment/);
  assert.match(scene, /PMREMGenerator/);
  assert.match(scene, /MeshPhysicalMaterial/);
  assert.match(scene, /clearcoat/);
  assert.match(scene, /vertexColors: true/);
  assert.match(scene, /OrthographicCamera/);
  assert.match(scene, /touchstart[\s\S]*passive: false/);
  assert.match(scene, /setPointerCapture/);
  assert.match(scene, /dblclick/);
  assert.match(scene, /webglcontextlost/);
  assert.match(scene, /ResizeObserver/);
  assert.match(scene, /IntersectionObserver/);
  assert.match(scene, /visibilitychange/);
  assert.match(scene, /clampTarget/);
  assert.match(scene, /aspect < 1\.45/);
  assert.match(scene, /reduceMotion/);
  assert.match(scene, /resetAll/);
  assert.match(scene, /INACTIVITY_RESET_MS = 5000/);
  assert.match(scene, /setTimeout\(/);
  assert.match(scene, /clearTimeout\(/);
  assert.match(scene, /scheduleInactivityReset/);
  assert.match(scene, /function dispose\(\)/);
  assert.match(scene, /cancelAnimationFrame/);
  assert.match(scene, /removeEventListener/);
  assert.match(scene, /disconnect\(\)/);
  assert.match(scene, /geometry\.dispose\(\)/);
  assert.match(scene, /balloonMaterial\.dispose\(\)/);
  assert.match(scene, /environment\.dispose\(\)/);
  assert.match(scene, /pmrem\.dispose\(\)/);
  assert.match(scene, /renderer\.dispose\(\)/);
});

test('all nine locales include the balloonPlayground copy block', () => {
  const languages = ['en', 'es', 'fr', 'pt', 'zh', 'ja', 'ko', 'hi', 'ru'];
  const required = ['canvasLabel', 'fallbackNote', 'announceSelected', 'announceHomed', 'announceReset'];
  for (const lang of languages) {
    const json = JSON.parse(read(`../locales/${lang}.json`));
    const block = json.balloonPlayground;
    assert.ok(block, `${lang} is missing balloonPlayground`);
    for (const key of required) {
      assert.equal(typeof block[key], 'string', `${lang}.balloonPlayground.${key} missing`);
      assert.ok(block[key].length > 0, `${lang}.balloonPlayground.${key} empty`);
    }
    for (const key of ['eyebrow', 'title', 'instruction', 'reset', 'resetAria', 'dockLabel', 'dockHelp']) {
      assert.equal(block[key], undefined, `${lang}.balloonPlayground.${key} should be removed with the header/dock`);
    }
  }
  const en = JSON.parse(read('../locales/en.json')).balloonPlayground;
  assert.equal(en.canvasLabel, 'Interactive 3D PIXELIFY balloon letters');
});
