import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (relativePath) =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf8');

const homePage = read('../components/HomePage.tsx');
const component = read('../components/home/BalloonPlayground.tsx');
const data = read('../components/home/balloon-letter-data.ts');
const geometry = read('../components/home/balloon-letter-geometry.ts');
const scene = read('../components/home/balloon-playground-scene.ts');
const logo = read('../components/Logo.tsx');
const css = read('../styles/balloon-playground.css');
const footer = read('../components/Footer.tsx');
const footerComponent = read('../components/home/FooterBalloons.tsx');
const footerScene = read('../components/home/balloon-footer-scene.ts');
const footerCss = read('../styles/footer-balloons.css');
const layout = read('../app/layout.tsx');

test('BalloonPlayground is mounted on the home page after CustomerLogos and before StudioIntro', () => {
  assert.match(homePage, /import \{ BalloonPlayground \} from '\.\/home\/BalloonPlayground';/);
  assert.match(homePage, /import '@\/styles\/balloon-playground\.css';/);
  const logos = homePage.indexOf('<CustomerLogos />');
  const playground = homePage.indexOf('<BalloonPlayground />');
  const studio = homePage.indexOf('<StudioIntro />');
  assert.ok(logos >= 0 && playground >= 0 && studio >= 0);
  assert.ok(logos < playground && playground < studio);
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

test('the component keeps three.js lazy and renders only the stage, fallback and live region', () => {
  assert.ok(!/from ['"]three/.test(component), 'component must not statically import three');
  assert.ok(
    !/from ['"]\.\/balloon-playground-scene['"]/.test(component.replace(/import type[\s\S]*?;/, '')),
    'scene must be dynamically imported, not statically bundled'
  );
  assert.match(component, /await import\('\.\/balloon-playground-scene'\)/);
  assert.match(component, /new IntersectionObserver/);
  assert.match(component, /rootMargin: '500px 0px'/);
  assert.match(component, /prefers-reduced-motion: reduce/);
  assert.match(component, /<section[\s\S]*id="pixel-playground"/);
  assert.match(component, /<canvas[\s\S]*role="img"[\s\S]*aria-label=\{canvasLabel\}/);
  assert.match(component, /aria-live="polite"/);
  assert.match(component, /<Logo size="lg"/);
  assert.match(component, /phase === 'failed'/);
  assert.match(component, /api\??\.dispose\(\)/);
  for (const removed of ['bl-dock', 'bl-key', 'bl-header', 'bl-reset', 'bl-container', 'aria-pressed', 'Reset word', 'handleDockKeyDown']) {
    assert.ok(!component.includes(removed), `component should not render removed chrome: ${removed}`);
  }
});

test('footer replaces the PIXELIFY wordmark with lazy straight-line balloon letters', () => {
  assert.match(footer, /import \{ FooterBalloons \} from '\.\/home\/FooterBalloons';/);
  assert.match(footer, /<FooterBalloons \/>/);
  assert.ok(!footer.includes('footer-giant-title'));
  assert.ok(!/>\s*PIXELIFY\s*</.test(footer), 'footer should not render the plain PIXELIFY wordmark');

  assert.match(footerComponent, /await import\('\.\/balloon-footer-scene'\)/);
  assert.ok(!/from ['"]three/.test(footerComponent));
  assert.ok(!/from ['"]\.\/balloon-footer-scene['"]/.test(footerComponent.replace(/import type[\s\S]*?;/, '')));
  assert.match(footerComponent, /new IntersectionObserver/);
  assert.match(footerComponent, /rootMargin: '400px 0px'/);
  assert.match(footerComponent, /<h1 className="footer-balloons-sr">PIXELIFY<\/h1>/);
  assert.match(footerComponent, /<Logo size="xl"/);

  assert.match(footerScene, /buildBalloonLetter/);
  assert.match(footerScene, /BALLOON_LETTERS/);
  assert.match(footerScene, /MeshPhysicalMaterial/);
  assert.match(footerScene, /OrthographicCamera/);
  assert.match(footerScene, /letter\.group\.position\.set\(cursor \+ w \/ 2, 0, 0\)/);
  assert.match(footerScene, /letter\.group\.rotation\.set\(0, 0, 0\)/);
  assert.match(footerScene, /ResizeObserver/);
  assert.match(footerScene, /webglcontextlost/);
  assert.match(footerScene, /function dispose\(\)/);
  assert.match(footerScene, /geometry\.dispose\(\)/);
  assert.match(footerScene, /renderer\.dispose\(\)/);
  assert.ok(!/addEventListener\('pointerdown'/.test(footerScene), 'footer balloons are decorative/static');

  assert.match(footerCss, /\.fb-stage/);
  assert.match(footerCss, /aspect-ratio: 17 \/ 5/);
  assert.match(footerCss, /data-phase='ready'/);
  assert.match(footerCss, /data-phase='failed'/);
  assert.match(footerCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(layout, /import '@\/styles\/footer-balloons\.css';/);
  assert.ok(!css.includes('.footer-giant-title'));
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

test('CSS is scoped under .bl- with no stage frame and reduced-motion/responsive rules', () => {
  assert.ok(!css.includes('.pixelify-hero'));
  assert.ok(!css.includes('.fh-page'));
  assert.match(css, /^\.bl-section/m);
  assert.match(css, /\.bl-stage/);
  assert.match(css, /background:\s*transparent/);
  assert.match(css, /border:\s*0/);
  assert.match(css, /touch-action:\s*pan-y/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(max-width: 820px\)/);
  assert.match(css, /@media \(max-width: 460px\)/);
  assert.match(css, /data-phase='failed'/);
  assert.match(css, /\.bl-canvas/);
  assert.match(css, /\.bl-sr-only/);
  for (const removed of ['.bl-dock', '.bl-key', '.bl-reset', '.bl-header', '.bl-ambient']) {
    assert.ok(!css.includes(removed), `CSS should not keep removed chrome: ${removed}`);
  }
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
