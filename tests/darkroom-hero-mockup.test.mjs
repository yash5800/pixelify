import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const sha256 = (relativePath) =>
  createHash('sha256')
    .update(readFileSync(new URL(relativePath, import.meta.url)))
    .digest('hex');

test('darkroom mockup assets exist and clip is unmodified', () => {
  assert.ok(existsSync(new URL('../public/hero-mockup/darkroom.mp4', import.meta.url)));
  assert.ok(existsSync(new URL('../public/hero-mockup/darkroom-poster.jpg', import.meta.url)));
  assert.equal(
    sha256('../public/hero-mockup/darkroom.mp4'),
    '7fc4de2c22e5b581f9aa2d087c761fa256532e97163bca6648a3b7e27806a998'
  );
  assert.equal(
    sha256('../public/hero-mockup/darkroom-poster.jpg'),
    '9ab3e7375b4a5bcffdedeb6bcd0c5f5cba5d21fbb0df3913af190871c6857f97'
  );
});
