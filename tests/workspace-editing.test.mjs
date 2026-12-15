import test from 'node:test';
import assert from 'node:assert/strict';
import { isWorkspaceEditing } from '../lib/workspaceEditing.ts';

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

test('other tabs never hide the navbar via workspace state', () => {
  for (const activeTab of ['home', 'blog', 'static']) {
    assert.equal(
      isWorkspaceEditing({ ...base, activeTab, aiWorkspaceEditing: true, bgJobCount: 3 }),
      false,
      `${activeTab} must keep the navbar`
    );
  }
});
