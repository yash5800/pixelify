import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { SHOWCASE_RESULTS, SHOWCASE_VIDEO_SECONDS } from '../components/home/ai-showcase-data.ts';
import {
  expectedVideoTime,
  videoNeedsSync,
} from '../components/home/ai-showcase-video-sync.ts';

const EXPECTED_IDS = [
  'red-cup', 'bright-portrait', 'forest-path', 'green-bicycle',
  'studio-headshot', 'city-street', 'red-tricycle', 'golden-field',
  'crosswalk', 'lake-pavilion', 'park-bench', 'coastal-lighthouse',
];
const publicFile = (path) => new URL(`../public${path}`, import.meta.url);
const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const readMp4Duration = (file) => {
  const buf = readFileSync(file);
  const idx = buf.indexOf('mvhd');
  assert.ok(idx > 0, `mvhd missing in ${file}`);
  const version = buf[idx + 4];
  const timescale = buf.readUInt32BE(idx + (version === 1 ? 24 : 16));
  const duration = version === 1
    ? Number(buf.readBigUInt64BE(idx + 28))
    : buf.readUInt32BE(idx + 20);
  return duration / timescale;
};

test('all 12 showcase videos exist as 6-second MP4 loops', () => {
  for (const id of EXPECTED_IDS) {
    const file = publicFile(`/showcase/videos/${id}.mp4`);
    assert.ok(existsSync(file), `missing /showcase/videos/${id}.mp4`);
    assert.ok(readFileSync(file).length > 20_000, `${id}.mp4 too small`);
    assert.ok(Math.abs(readMp4Duration(file) - 6) < 0.01, `${id}.mp4 duration`);
  }
});

test('showcase keeps exact order and maps each result to an existing 6s video', () => {
  assert.deepEqual(SHOWCASE_RESULTS.map((r) => r.id), EXPECTED_IDS);
  assert.equal(SHOWCASE_VIDEO_SECONDS, 6);
  for (const result of SHOWCASE_RESULTS) {
    assert.equal(result.video, `/showcase/videos/${result.id}.mp4`);
    assert.ok(existsSync(publicFile(result.video)));
  }
});

test('shared clock wraps cleanly and detects drift including loop boundary', () => {
  assert.equal(expectedVideoTime(0, 6), 0);
  assert.ok(Math.abs(expectedVideoTime(6.5, 6) - 0.5) < 1e-9);
  assert.ok(Math.abs(expectedVideoTime(12.25, 6) - 0.25) < 1e-9);
  assert.equal(expectedVideoTime(3, 0), 0);
  assert.equal(videoNeedsSync(1.0, 1.05, 6), false);
  assert.equal(videoNeedsSync(1.0, 1.2, 6), true);
  assert.equal(videoNeedsSync(5.99, 0.01, 6), false);
  assert.equal(videoNeedsSync(0.01, 5.9, 6), true);
});

test('component mounts video overlays only when motion is allowed and shares one sync loop', () => {
  const tsx = read('../components/home/AIToolsShowcaseSection.tsx');
  assert.match(tsx, /SHOWCASE_VIDEO_SECONDS/);
  assert.match(tsx, /expectedVideoTime/);
  assert.match(tsx, /videoNeedsSync/);
  assert.match(tsx, /const showVideos = !reduced;/);
  assert.match(tsx, /\{showVideos \? \(/);
  assert.match(tsx, /<video/);
  assert.match(tsx, /data-showcase-video/);
  assert.match(tsx, /src=\{result\.video\}/);
  assert.match(tsx, /muted/);
  assert.match(tsx, /loop/);
  assert.match(tsx, /playsInline/);
  assert.match(tsx, /preload="none"/);
  assert.match(tsx, /aria-hidden="true"/);
  assert.match(tsx, /querySelectorAll<HTMLVideoElement>\('video\[data-showcase-video\]'\)/);
  assert.match(tsx, /currentTime = expected/);
  assert.match(tsx, /videoNeedsSync\(/);
  assert.match(tsx, /cancelAnimationFrame/);
  assert.match(tsx, /video\.pause\(\)/);
  assert.match(tsx, /onPlaying=/);
  assert.match(tsx, /dataset\.playing = 'true'/);
  assert.ok(tsx.includes('[reduced, inView, hidden]'), 'sync effect cleanup dependencies');
  assert.match(tsx, /try\s*{[\s\S]{0,120}\.play\(\)[\s\S]{0,160}catch/);
  assert.ok(tsx.indexOf('<img') < tsx.indexOf('<video'), 'img stays before video');
  assert.ok(tsx.includes('alt={result.afterAlt}'), 'accessible image alt kept');
});

test('stylesheet scopes video overlay fill and playback visibility rules', () => {
  const css = read('../styles/ai-tools-showcase.css');
  assert.match(css, /\.ait-card video\s*\{[^}]*position:\s*absolute/s);
  assert.match(css, /\.ait-card video\s*\{[^}]*object-fit:\s*cover/s);
  assert.match(css, /\.ait-card video\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(css, /\.ait-card video\[data-playing='true'\]\s*\{[^}]*opacity:\s*1/s);
});
