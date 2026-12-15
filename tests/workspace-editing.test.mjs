import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorkspaceEditing, navbarStripNeedsSolidBg } from '../lib/workspaceEditing.ts';

const base = {
  activeTab: 'home',
  bgJobCount: 0,
  upscalerStep: 'upload',
  aiWorkspaceEditing: false,
};

test('studio tools show the navbar on their landing (no active job)', () => {
  for (const activeTab of ['objectRemover', 'faceEnhancer', 'photoColorizer']) {
    assert.equal(
      isWorkspaceEditing({ ...base, activeTab }),
      false,
      `${activeTab} landing must not hide the navbar`
    );
  }
});

test('studio tools hide the navbar while editing an image', () => {
  for (const activeTab of ['objectRemover', 'faceEnhancer', 'photoColorizer']) {
    assert.equal(
      isWorkspaceEditing({ ...base, activeTab, aiWorkspaceEditing: true }),
      true,
      `${activeTab} workspace must hide the navbar`
    );
  }
});

test('bg remover hides the navbar only once a job exists', () => {
  assert.equal(isWorkspaceEditing({ ...base, activeTab: 'bg_remove' }), false);
  assert.equal(
    isWorkspaceEditing({ ...base, activeTab: 'bg_remove', bgJobCount: 1 }),
    true
  );
});

test('upscaler hides the navbar only after the upload step', () => {
  assert.equal(isWorkspaceEditing({ ...base, activeTab: 'upscaler' }), false);
  assert.equal(
    isWorkspaceEditing({ ...base, activeTab: 'upscaler', upscalerStep: 'config' }),
    true
  );
});

test('upscaler/bg remover navbar strip needs a solid bg matching their page canvas', () => {
  // Their page roots paint opaque #090909 below the transparent navbar, while
  // the app shell behind the navbar strip is #050507 — without a solid header
  // bg a visible seam shows. AI-studio tabs are already seamless (fixed
  // #090909 canvas covers the viewport incl. the strip); other tabs sit on
  // the continuous shell canvas.
  assert.equal(navbarStripNeedsSolidBg('upscaler'), true);
  assert.equal(navbarStripNeedsSolidBg('bg_remove'), true);
  for (const activeTab of ['objectRemover', 'faceEnhancer', 'photoColorizer', 'home', 'blog', 'static']) {
    assert.equal(navbarStripNeedsSolidBg(activeTab), false, `${activeTab} strip is already seamless`);
  }
});

test('other tabs never hide the navbar via workspace state', () => {
  for (const activeTab of ['home', 'blog', 'static']) {
    assert.equal(
      isWorkspaceEditing({ ...base, activeTab, aiWorkspaceEditing: true, bgJobCount: 3 }),
      false,
      `${activeTab} must keep the navbar`
    );
  }
});
