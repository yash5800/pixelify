// Task 23 regression gate: pin the repaired glyph-fit invariants for the
// templates whose overlapping/clipped designs were fixed. Line counts and
// glyph widths below were measured in-browser (canvas measureText at each
// template's true aspect, editor 14px font floor applied) and confirmed by
// before/after editor screenshots. A fit asserts the layer box is tall
// enough for its rendered lines at native size: h*H >= lines*fsEff*lh*0.98
// (2% tolerance for rounding). Collision asserts use measured glyph boxes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STUDIO_TEMPLATES } from '../Real_Assests/templates/studioTemplates.ts';
import { applyLayoutFixes, LAYOUT_FIXES } from './convert-canvix-templates.mjs';

function dims(ratio) {
  if (ratio === 'A4') return [764, 1080];
  const [a, b] = String(ratio || '1:1').split(':').map(Number);
  if (a >= 64 && b >= 64) return [a, b];
  const s = 1080 / Math.max(a, b);
  return [Math.round(a * s), Math.round(b * s)];
}
const byId = (id) => STUDIO_TEMPLATES.find((t) => t.id === id);
function layerByText(id, prefix) {
  const t = byId(id);
  assert.ok(t, `template ${id} exists`);
  const l = (t.layers || []).find((x) => x.kind === 'text' && (x.text || '').startsWith(prefix));
  assert.ok(l, `${id} layer ${JSON.stringify(prefix)} exists`);
  return l;
}
function fsEff(layer, W) {
  return layer.fontSizeScale ? Math.max(14, Math.round(W * layer.fontSizeScale)) : (layer.fontSize || 24);
}
function assertFits(id, prefix, lines) {
  const t = byId(id);
  const [W, H] = dims(t.ratio);
  const l = layerByText(id, prefix);
  const need = lines * fsEff(l, W) * (l.lineHeight || 1.15) * 0.98;
  const have = l.h * H;
  assert.ok(have >= need, `${id} ${JSON.stringify(prefix)}: boxH ${have.toFixed(1)}px < measured text ${need.toFixed(1)}px (${lines} lines)`);
}

// [template, text prefix, measured rendered lines at native size]
const FIT_TABLE = [
  ['premium-pixel-radio', 'TUNE', 3],
  ['premium-orbit-study', 'ONE', 3],
  ['motion-hud-telemetry', '99.4% UPTIME', 2],
  ['motion-animated-kpi-deck', '+148% YoY', 2],
  ['motion-saas-changelog-card', 'Pixelify Studio', 2],
  ['canvix-invoice-clean', 'Studio Fern\nh', 4],
  ['canvix-invoice-clean', 'Meridian Logistics', 4],
  ['canvix-invoice-clean', 'Due within', 3],
  ['canvix-ai-tools-thumb', 'new video every friday', 2],
  ['canvix-prompt-playground', 'PRODUCTIVITY,', 2],
  ['canvix-opt-out-era', 'Opt out', 3],
  ['canvix-minimal-resume', 'ALEX MORGAN', 2],
  ['canvix-minimal-resume', 'UI / UX Design', 6],
  ['canvix-clean-invoice', 'Acme Corporation', 3],
  ['canvix-spa-voucher', 'SERENITY SPA', 2],
  ['canvix-project-proposal-doc', 'Timeline — 8 weeks', 5],
  ['canvix-community-newsletter', 'What’s new', 2],
  ['canvix-whitepaper-tech', '1  Why CRUD breaks', 4],
  ['canvix-school-newsletter', 'Congratulations to Leila', 6],
  ['canvix-school-newsletter', 'The gym turns into', 5],
  ['canvix-school-newsletter', 'New menu starts', 4],
  ['canvix-school-newsletter', 'Mar 10–12', 10],
  ['canvix-school-newsletter', 'Pledges are at', 8],
  ['canvix-resume-creative', 'Led the design system', 6],
  ['canvix-resume-creative', 'Owned onboarding', 5],
  ['canvix-resume-creative', 'BFA Communication', 3],
  ['canvix-project-proposal', 'A full rebuild', 4],
  ['canvix-project-proposal', 'Demolition & site prep', 8],
  ['canvix-project-proposal', 'Kickoff: May 26', 7],
  ['canvix-press-release', 'FOR IMMEDIATE RELEASE', 2],
  ['canvix-press-release', 'Brooklyn, NY', 5],
  ['canvix-press-release', '“Parking is a math problem', 4],
  ['canvix-press-release', 'Fernway’s model uses', 5],
  ['canvix-press-release', 'Founded in 2023', 3],
  ['canvix-yt-podcast-thumb', '“Focus is a', 3],
  ['canvix-webinar-announcement', 'Dana Kim', 2],
  ['canvix-webinar-announcement', 'Host of The Shipping', 2],
  ['canvix-resume-executive', 'CHIEF OPERATING OFFICER', 2],
  ['canvix-resume-executive', 'P&L ownership', 10],
  ['canvix-resume-executive', 'English (native)', 3],
  ['canvix-resume-executive', 'Scaled revenue from', 8],
  ['canvix-resume-executive', 'Owned supply chain', 6],
  ['canvix-resume-executive', 'Introduced S&OP', 4],
  ['canvix-resume-executive', 'Supply Chain Executive', 3],
  ['canvix-cover-letter', 'I noticed Northbay', 5],
  ['canvix-cover-letter', 'What drew me to', 5],
  ['canvix-invoice-smart', 'TOTAL DUE', 2],
  ['canvix-event-flyer-modern', 'TICKETS {{ticket_price}}', 2],
];

test('Task 23: repaired text layers fit their boxes at native size', () => {
  for (const [id, prefix, lines] of FIT_TABLE) assertFits(id, prefix, lines);
});

test('Task 23: cafe emoji glyph box clears the price column', () => {
  // Measured (864px-wide audit): prices "4.0" glyphs start at x=746 (0.863).
  // Emoji glyph width ≈ 1.25 × fontSize (Noto Color Emoji advance).
  const W = 1080;
  const emoji = layerByText('canvix-cafe-menu', '☕');
  const fs = fsEff(emoji, W);
  const center = (emoji.x + emoji.w / 2) * W;
  const glyphRight = center + (fs * 1.25) / 2;
  const priceLeft = 0.863 * W;
  assert.ok(glyphRight < priceLeft, `emoji glyph right ${glyphRight.toFixed(1)}px must clear price glyphs at ${priceLeft.toFixed(1)}px`);
});

test('Task 23: fashion body column clears headline glyphs', () => {
  // Measured: "The Summer" glyphs end at x=595/1080 = 0.551.
  const body = layerByText('canvix-fashion-lookbook', 'Twelve quiet');
  assert.ok(body.x > 0.551, `body x ${body.x} must clear headline glyphs ending 0.551`);
});

test('Task 23: pixel-radio badge clears TOMORROW glyphs, lines separated', () => {
  // Measured post-fix: TOMORROW glyphs span to 0.646 of width.
  const badge = layerByText('premium-pixel-radio', '✦  SIGNAL');
  assert.ok(badge.x >= 0.66, `badge x ${badge.x} must clear TOMORROW glyphs ending 0.646`);
  const head = layerByText('premium-pixel-radio', 'TUNE');
  assert.ok((head.lineHeight || 0) >= 1.1, `headline lineHeight ${head.lineHeight} must separate the 3 lines`);
});

test('Task 23: ctrl-alt headline word does not start at the canvas edge', () => {
  const l = layerByText('premium-ctrl-alt', 'CTRL +');
  assert.ok(l.x >= 0.02, `CTRL + x ${l.x} must be >= 0.02 (was 0.005, clipped)`);
});

test('Task 23: orbit headline glyphs stay inside the Lower panel', () => {
  const t = byId('premium-orbit-study');
  const [W, H] = dims(t.ratio);
  const head = layerByText('premium-orbit-study', 'ONE');
  const panel = (t.layers || []).find((x) => x.kind === 'rect' && Math.abs(x.y - 0.48) < 0.01 && Math.abs(x.h - 0.2) < 0.01);
  assert.ok(panel, 'Lower panel rect exists');
  const totalH = 3 * fsEff(head, W) * (head.lineHeight || 1.15);
  const centerY = (head.y + head.h / 2) * H;
  assert.ok(centerY - totalH / 2 >= panel.y * H, 'headline glyph top must be inside panel');
  assert.ok(centerY + totalH / 2 <= (panel.y + panel.h) * H, 'headline glyph bottom must be inside panel');
});

test('Task 23: gym subtext fits one line in its widened box', () => {
  // Measured unwrapped width at native 620px ≈ 477px.
  const l = layerByText('canvix-gym-flyer', 'No contracts.');
  assert.ok(l.w * 620 >= 485, `subtext box ${l.w * 620}px must fit the 477px unwrapped line`);
});

test('Task 23: linkedin eyebrow fits one line without striking the headline', () => {
  const l = layerByText('canvix-linkedin-banner', 'PRODUCT DESIGN');
  // DM Mono at fs17 + ls2.5: measured unwrapped ≈ 648px at 1080 wide.
  assert.ok(l.w * 1080 >= 660, `eyebrow box ${l.w * 1080}px must fit the unwrapped line`);
  assert.ok((l.letterSpacing ?? 99) <= 2.5, `eyebrow letterSpacing ${l.letterSpacing} must be <= 2.5`);
});

test('Task 23: no left-aligned text layer starts at the canvas edge (corpus-wide)', () => {
  const offenders = [];
  for (const t of STUDIO_TEMPLATES) {
    for (const l of t.layers || []) {
      if (l.kind === 'text' && (l.align === 'left' || !l.align) && l.x < 0.005) {
        offenders.push(`${t.id}: ${JSON.stringify((l.text || '').slice(0, 30))} x=${l.x}`);
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('Task 23: converter layout fixes are keyed and applied', () => {
  assert.ok(Object.keys(LAYOUT_FIXES).length >= 25, 'fix table covers the converted repairs');
  const layers = [{ kind: 'text', text: '☕', x: 0.7, y: 0.28, w: 0.2, h: 0.16, fontSize: 160 }];
  applyLayoutFixes('cafe-menu', layers);
  assert.equal(layers[0].fontSize, 108);
  assert.equal(layers[0].x, 0.65);
  // Unknown slug is a no-op (never throws on hostile input).
  assert.equal(applyLayoutFixes('no-such-template', layers), layers);
});
