// Create dashboard (Canva-layout rebuild, Task 1): pure config + filtering.
// Every sidebar href must resolve to a real app route (or the on-page
// projects anchor); every quick-action presetId must exist in
// STUDIO_FORMAT_PRESETS so no control can dead-end on a stale id.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  capGroupedRenderCounts,
  capRenderWindow,
  CREATE_NAV_ITEMS,
  CREATE_QUICK_ACTIONS,
  DASHBOARD_PROJECT_RAIL_CAP,
  DASHBOARD_TEMPLATE_RAIL_CAP,
  DASHBOARD_TAXONOMY_SEARCH_CAP,
  dashboardHasAnyResults,
  filterDashboardTemplates,
  nextAllSizesToggleState,
  resolveAllSizesVisible,
} from '../lib/createDashboard.ts';
import { STUDIO_FORMAT_PRESETS, resolveStudioTabFromSearch } from '../lib/studioFormats.ts';

function routeFileExists(href) {
  const route = href.split('?')[0];
  if (route === '/') return existsSync(join(process.cwd(), 'app/page.tsx'));
  return existsSync(join(process.cwd(), 'app', route.replace(/^\//, ''), 'page.tsx'));
}

test('nav items: clean non-redundant sidebar with existing routes', () => {
  assert.equal(CREATE_NAV_ITEMS.length, 6, 'clean sidebar: Create, Social media, Presentations, Templates, Your projects, Brand Kit');
  for (const item of CREATE_NAV_ITEMS) {
    assert.ok(item.id && item.label, `nav item ${item.id} has id+label`);
    assert.ok(item.href.startsWith('/'), `${item.id} href is a route`);
    assert.ok(routeFileExists(item.href), `${item.id} href ${item.href} resolves to an existing page`);
  }
  const ids = CREATE_NAV_ITEMS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, 'nav ids unique');
  assert.deepEqual(ids, ['create', 'social', 'presentations', 'templates', 'projects', 'brand-kit']);
  assert.ok(!ids.includes('home'), 'home removed — Pixelify logo navigates home');
  assert.ok(!ids.includes('apps-ai'), 'apps-ai removed from /create sidebar');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'create').href, '/create');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'social').href, '/create?category=social');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'presentations').href, '/create?category=presentation');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'projects').href, '/projects');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'templates').href, '/editor?tab=templates');
  assert.equal(CREATE_NAV_ITEMS.find((i) => i.id === 'brand-kit').href, '/editor?tab=brand');
});

test('document & resume A4 portrait presets exist with 21 × 29.7 cm descriptions', () => {
  const docA4 = STUDIO_FORMAT_PRESETS.find((p) => p.id === 'doc-a4');
  const resumeA4 = STUDIO_FORMAT_PRESETS.find((p) => p.id === 'resume-a4');
  assert.ok(docA4, 'doc-a4 preset exists');
  assert.ok(resumeA4, 'resume-a4 preset exists');
  assert.equal(docA4.title, 'Document (A4, Portrait)');
  assert.equal(resumeA4.title, 'Resume (A4, Portrait)');
  assert.ok(docA4.description.includes('21 × 29.7 cm'));
  assert.ok(resumeA4.description.includes('21 × 29.7 cm'));
  assert.equal(docA4.width, 2480);
  assert.equal(docA4.height, 3508);
  assert.equal(resumeA4.width, 2480);
  assert.equal(resumeA4.height, 3508);
});

test('resolveStudioTabFromSearch: only templates/brand/apps deep-link; unknown/absent ignored', () => {
  const search = (s) => new URLSearchParams(s);
  assert.equal(resolveStudioTabFromSearch(search('tab=templates')), 'templates');
  assert.equal(resolveStudioTabFromSearch(search('tab=brand')), 'brand');
  assert.equal(resolveStudioTabFromSearch(search('tab=apps')), 'apps');
  assert.equal(resolveStudioTabFromSearch(search('tab=elements')), null, 'non-deep-link tabs do not resolve');
  assert.equal(resolveStudioTabFromSearch(search('tab=nope')), null, 'unknown values ignored (default Elements drawer)');
  assert.equal(resolveStudioTabFromSearch(search('')), null);
  assert.equal(resolveStudioTabFromSearch(search('width=1200&height=900&tab=brand')), 'brand', 'coexists with size params');
});

test('all-sizes visibility: toggle overrides forced-open while searching; manual otherwise (Item 4)', () => {
  const base = { manualOpen: false, forcedOpen: false, collapsed: false };
  assert.equal(resolveAllSizesVisible(base), false);
  assert.equal(resolveAllSizesVisible({ ...base, manualOpen: true }), true);
  assert.equal(resolveAllSizesVisible({ ...base, forcedOpen: true }), true, 'search/category force-opens');
  assert.equal(resolveAllSizesVisible({ ...base, forcedOpen: true, collapsed: true }), false, 'user collapse overrides forced visibility');
  // Toggle while forced flips only the override; manual flag untouched.
  const collapsed = nextAllSizesToggleState({ ...base, forcedOpen: true });
  assert.deepEqual(collapsed, { manualOpen: false, forcedOpen: true, collapsed: true });
  assert.deepEqual(nextAllSizesToggleState(collapsed), { manualOpen: false, forcedOpen: true, collapsed: false });
  // Toggle while not forced flips only the manual flag.
  assert.deepEqual(nextAllSizesToggleState(base), { manualOpen: true, forcedOpen: false, collapsed: false });
  assert.deepEqual(nextAllSizesToggleState({ manualOpen: true, forcedOpen: false, collapsed: true }), { manualOpen: false, forcedOpen: false, collapsed: true });
});

test('quick actions: every presetId exists in STUDIO_FORMAT_PRESETS; exactly one custom-size action', () => {
  const presetIds = new Set(STUDIO_FORMAT_PRESETS.map((p) => p.id));
  assert.ok(CREATE_QUICK_ACTIONS.length >= 7);
  const ids = CREATE_QUICK_ACTIONS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, 'quick action ids unique');
  let customCount = 0;
  for (const action of CREATE_QUICK_ACTIONS) {
    assert.ok(action.label, `${action.id} has a label`);
    if (action.customSize) {
      customCount += 1;
      assert.equal(action.presetId, undefined, `${action.id} custom-size action carries no presetId`);
    } else {
      assert.ok(action.presetId, `${action.id} is preset-bound`);
      assert.ok(presetIds.has(action.presetId), `${action.id} presetId ${action.presetId} exists in STUDIO_FORMAT_PRESETS`);
    }
  }
  assert.equal(customCount, 1, 'exactly one custom-size quick action');
});

const FIXTURES = [
  { id: 't-ig', title: 'Instagram Launch', headline: 'Big Sale', category: 'Social media', tags: ['sale', 'promo'], platforms: ['instagram'] },
  { id: 't-doc', title: 'Project Brief', headline: 'Q4 Plan', category: 'document', tags: ['brief'], platforms: ['docs'] },
  { id: 't-deck', title: 'Pitch Deck Cover', headline: 'Scale Up', category: 'Slide Cover', tags: ['pitch'], platforms: ['presentation'] },
  { id: 't-cert', title: 'Certificate of Excellence', headline: 'Awarded To', category: 'print', tags: ['certificate'], platforms: ['print'] },
  { id: 't-yt', title: 'Video Thumbnail', headline: '10X Workflow', category: 'thumbnail', tags: ['youtube'], platforms: ['youtube'] },
];

test('filterDashboardTemplates: empty query + for-you returns all in order', () => {
  const all = filterDashboardTemplates(FIXTURES, '', 'for-you');
  assert.deepEqual(all.map((t) => t.id), FIXTURES.map((t) => t.id));
  assert.deepEqual(filterDashboardTemplates(FIXTURES, '   ', 'for-you').map((t) => t.id), FIXTURES.map((t) => t.id));
});

test('filterDashboardTemplates: query matches title/headline/tags/category case-insensitively', () => {
  assert.deepEqual(filterDashboardTemplates(FIXTURES, 'INSTAGRAM', 'for-you').map((t) => t.id), ['t-ig']);
  assert.deepEqual(filterDashboardTemplates(FIXTURES, 'scale up', 'for-you').map((t) => t.id), ['t-deck'], 'headline match');
  assert.deepEqual(filterDashboardTemplates(FIXTURES, 'Certificate', 'for-you').map((t) => t.id), ['t-cert'], 'tag/category/title match');
  assert.deepEqual(filterDashboardTemplates(FIXTURES, 'no-such-thing-xyzzy', 'for-you'), [], 'no matches returns []');
});

test('capRenderWindow: caps mounted cards so broad results never mount hundreds at once', () => {
  const many = Array.from({ length: 551 }, (_, i) => ({ id: `t-${i}` }));
  const capped = capRenderWindow(many, DASHBOARD_TEMPLATE_RAIL_CAP);
  assert.equal(capped.length, DASHBOARD_TEMPLATE_RAIL_CAP);
  assert.ok(DASHBOARD_TEMPLATE_RAIL_CAP > 0 && DASHBOARD_TEMPLATE_RAIL_CAP <= 48, 'template rail cap is a small render window');
  assert.deepEqual(capped.map((t) => t.id), many.slice(0, DASHBOARD_TEMPLATE_RAIL_CAP).map((t) => t.id), 'order preserved');
  assert.equal(capRenderWindow(many, 0).length, 0);
  assert.equal(capRenderWindow(many, -3).length, 0);
  assert.equal(capRenderWindow(FIXTURES, 100).length, FIXTURES.length, 'cap above length returns all');
  assert.ok(DASHBOARD_PROJECT_RAIL_CAP > 0 && DASHBOARD_PROJECT_RAIL_CAP <= 24, 'project rail cap bounded');
  // Input never mutated.
  assert.equal(many.length, 551);
});

test('filterDashboardTemplates: platform-only and logo/photo mapping', () => {
  const extra = [
    { id: 't-platform-only', title: 'Feed Post', headline: '', category: '', tags: [], platforms: ['facebook'] },
    { id: 't-logo', title: 'Logo Mark', headline: '', category: 'logo', tags: ['brand'], platforms: [] },
  ];
  assert.deepEqual(filterDashboardTemplates(extra, '', 'social').map((t) => t.id), ['t-platform-only']);
  assert.deepEqual(filterDashboardTemplates(extra, '', 'photo').map((t) => t.id), ['t-logo']);
});

test('dashboardHasAnyResults: combined search across templates, quick presets, taxonomy, pilot, projects', () => {
  assert.equal(dashboardHasAnyResults({ templates: 0, quickPresets: 0, taxonomyPresets: 0, pilotTemplates: 0, projects: 0 }), false);
  assert.equal(dashboardHasAnyResults({ templates: 1, quickPresets: 0, taxonomyPresets: 0, pilotTemplates: 0, projects: 0 }), true, 'template-only match counts');
  assert.equal(dashboardHasAnyResults({ templates: 0, quickPresets: 0, taxonomyPresets: 5, pilotTemplates: 0, projects: 0 }), true, 'taxonomy-only match counts');
  assert.equal(dashboardHasAnyResults({ templates: 0, quickPresets: 0, taxonomyPresets: 0, pilotTemplates: 0, projects: 2 }), true, 'project-only match counts');
  // Clearing the search restores defaults: empty query returns every template.
  assert.equal(filterDashboardTemplates(FIXTURES, '', 'for-you').length, FIXTURES.length);
});

test('capGroupedRenderCounts: taxonomy search results capped across groups, order preserved', () => {
  const groups = [
    { slug: 'a', label: 'A', presets: Array.from({ length: 40 }, (_, i) => ({ id: `a-${i}` })) },
    { slug: 'b', label: 'B', presets: Array.from({ length: 40 }, (_, i) => ({ id: `b-${i}` })) },
    { slug: 'c', label: 'C', presets: [] },
  ];
  const counts = capGroupedRenderCounts(groups, DASHBOARD_TAXONOMY_SEARCH_CAP);
  assert.equal(counts.reduce((sum, n) => sum + n, 0), DASHBOARD_TAXONOMY_SEARCH_CAP, 'total rendered equals cap');
  assert.ok(DASHBOARD_TAXONOMY_SEARCH_CAP > 0 && DASHBOARD_TAXONOMY_SEARCH_CAP <= 120, 'cap bounds a broad search render window');
  assert.deepEqual(counts, [40, DASHBOARD_TAXONOMY_SEARCH_CAP - 40, 0]);
  assert.deepEqual(capGroupedRenderCounts(groups, 0), [0, 0, 0]);
  assert.deepEqual(capGroupedRenderCounts(groups, 1000), [40, 40, 0], 'cap above total renders everything');
  assert.equal(groups[0].presets.length, 40, 'input groups unmutated');
});

test('filterDashboardTemplates: category pill matches by platform/category mapping', () => {
  assert.deepEqual(filterDashboardTemplates(FIXTURES, '', 'social').map((t) => t.id), ['t-ig']);
  assert.deepEqual(filterDashboardTemplates(FIXTURES, '', 'docs-resume').map((t) => t.id), ['t-doc']);
  assert.deepEqual(filterDashboardTemplates(FIXTURES, '', 'presentation').map((t) => t.id), ['t-deck']);
  assert.deepEqual(filterDashboardTemplates(FIXTURES, '', 'print').map((t) => t.id), ['t-cert']);
  // Query and category intersect.
  assert.deepEqual(filterDashboardTemplates(FIXTURES, 'instagram', 'presentation'), []);
});
