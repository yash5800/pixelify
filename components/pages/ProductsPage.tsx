import React from 'react';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, UL, Callout } from './PageShell';

interface Props {
  onTabChange: (tab: ViewTab) => void;
}

const TOC = [
  { id: 'lineup', label: 'The lineup' },
  { id: 'upscaler', label: 'AI Image Upscaler' },
  { id: 'bgremove', label: 'Background Remover' },
  { id: 'creative-suite', label: 'Creative Enhancement Suite' },
  { id: 'blog', label: 'Blog & Guides' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'pricing', label: 'Pricing' },
];

const MODELS = [
  {
    key: 'vitality',
    name: 'Vitality',
    size: '1.9 MB',
    speed: '~120 ms',
    best: 'Fast previews, illustrations, anime, portraits',
  },
  {
    key: 'pixel-dance',
    name: 'Pixel-Dance',
    size: '67 MB',
    speed: '~650 ms',
    best: 'Photography, architecture, fine texture, 8K prints',
  },
  {
    key: 'alpha-satoru',
    name: 'Alpha-Satoru',
    size: '65 MB',
    speed: '~450 ms',
    best: 'Portraits, heavy compression artifacts, restoration',
  },
];

export default function ProductsPage({ onTabChange }: Props) {
  return (
    <PageShell
      eyebrow="Products"
      title="Pixelify Products"
      description="Five neural image tools and a publication, everything running locally in your browser,
      free, with no account and no watermark."
      updated="Last updated: December 24, 2026"
      toc={TOC}
      documentTitle="Pixelify Products: Upscaler, Background Remover, Colorizer, Object Remover & Face Enhancer"
      metaDescription="The full Pixelify lineup: AI Image Upscaler, Background Remover, Photo Colorizer, Object Remover and Face Enhancer — free, on-device in your browser, no account and no watermark. Specs, limits and pricing."
      onTabChange={onTabChange}
    >
      <Section id="lineup" num={1} title="The lineup">
        <P>
          Pixelify is one site with five tools and a publication. All five share the same rules: your
          images never leave your device, output is never watermarked, and there is no account to create.
        </P>
        <UL
          items={[
            <>
              <strong>AI Image Upscaler:</strong> 2× / 4× / 8× super-resolution with three neural
              models and per-image enhancement controls.
            </>,
            <>
              <strong>Background Remover:</strong> automatic subject segmentation with a
              full canvas editor on top.
            </>,
            <>
              <strong>Photo Colorizer:</strong> turn black-and-white and faded photos into colour
              while keeping the original detail.
            </>,
            <>
              <strong>Object Remover:</strong> brush over an unwanted object, person or blemish
              and the area behind it is rebuilt.
            </>,
            <>
              <strong>Face Enhancer:</strong> restore detail and sharpness to soft faces in old
              or blurry photos.
            </>,
            <>
              <strong>Blog &amp; Guides:</strong> deep-dives on the models, the privacy story and
              the practical limits of local AI.
            </>,
          ]}
        />
      </Section>

      <Section id="upscaler" num={2} title="AI Image Upscaler">
        <P>
          Drop in a PNG, JPEG or WebP up to 15 MB and choose how far to push it. Upscaling is
          tiled, so large images are processed in chunks that fit your GPU memory, and each pass
          is cancellable mid-run. The result is post-processed through optional enhancement passes
          and exported losslessly.
        </P>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-white/40">
                <th className="py-3 pr-4 font-bold">Model</th>
                <th className="py-3 pr-4 font-bold">Download</th>
                <th className="py-3 pr-4 font-bold">Per image</th>
                <th className="py-3 font-bold">Best for</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((m) => (
                <tr key={m.key} className="border-b border-white/5 align-top">
                  <td className="py-3.5 pr-4 font-semibold text-white">{m.name}</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-muted">{m.size}</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-muted">{m.speed}</td>
                  <td className="py-3.5 text-[14px] text-muted">{m.best}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <P>
          <em>Times are typical for a mid-range desktop GPU; the small model is so light it runs
          comfortably even on WASM-only devices.</em>
        </P>
        <UL
          items={[
            'Scales: 2×, 4× and 8× (8× is a two-pass pipeline).',
            'Presets per model (Standard, Fast, Crisp, Illustration, Photography, Landscape, Portrait, Artwork), each mapping to concrete denoise / sharpen / colour / HDR values.',
            'Per-image controls: face restoration, noise removal, sharpening, colour enhancement, HDR boost, brightness and contrast.',
            'Input: PNG, JPEG, WebP up to 15 MB. Output: PNG, WebP or JPEG, no watermark, up to 16,384 × 16,384 px.',
            'Runs batch-style: queue several images, each processing independently in the background, with progress, cancel and completion chime per image.',
          ]}
        />
        <Callout title="Try it">
          <p>
            Open the <a href="/upscaler/">AI Image Upscaler</a>. No sign-up; the engine badge shows
            whether you are on WebGPU or WASM in real time.
          </p>
        </Callout>
      </Section>

      <Section id="bgremove" num={3} title="Background Remover">
        <P>
          The remover uses the Chopper neural segmentation model, an architecture
          trained specifically to hold on to hair, fur, glass and other semi-transparent edges that
          colour-key tools destroy. It runs in a background Web Worker, so the page stays
          responsive while the model loads and segments.
        </P>
        <UL
          items={[
            'One-click automatic cutout; no masks or green screen.',
            'Canvas editor on top: erase/restore brushes, crop, zoom lens, and a full undo/redo history.',
            'Replace backgrounds with transparent, solid colour, gradient presets, or your own photo, plus drop shadows, outlines and brightness/contrast/saturation adjustments.',
            'Input: PNG, JPEG, WebP up to 15 MB (drag, paste or picker). Output: transparent PNG, WebP with alpha, or JPG on a solid background.',
            'Hair- and fur-level precision is the default, not a premium tier.',
          ]}
        />
        <Callout title="Try it">
          <p>
            Open the <a href="/bg_remove/">Background Remover</a>. The first image downloads the
            model (~40 MB) once; every image after that is fast.
          </p>
        </Callout>
      </Section>

      <Section id="creative-suite" num={4} title="Creative Enhancement Suite">
        <P>
          Three more on-device tools for old and scanned photos. Each downloads its model once,
          runs entirely in your browser, and is free with no account and no watermark.
        </P>
        <UL
          items={[
            'Photo Colorizer (Mjolnir, ~110 MB): predicts colour for black-and-white and faded photos while preserving the original luminance, grain and detail. Input up to 25 MB, longest side up to 2,560 px. Colour is predicted, not recovered.',
            'Object Remover (Eren, ~101 MB): paint over an unwanted object, person or blemish and the model rebuilds the background behind it. Input up to 25 MB, longest side up to 3,072 px.',
            'Face Enhancer (Visage, ~162 MB): a face detector aligns each face and the model restores detail, sharpness and natural skin texture. Input up to 25 MB, longest side up to 3,072 px. Restored faces can differ from the real person — keep the original scan.',
          ]}
        />
        <Callout title="Try them">
          <p>
            Open the <a href="/photo-colorizer/">Photo Colorizer</a>,{' '}
            <a href="/object-remover/">Object Remover</a> or{' '}
            <a href="/face-enhancer/">Face Enhancer</a>. Full instructions are in the{' '}
            <a href="/docs/">docs</a>.
          </p>
        </Callout>
      </Section>

      <Section id="blog" num={5} title="Blog & Guides">
        <P>
          The <a href="/blog/">blog</a> is where we write at length: how the models work, what
          super-resolution actually reconstructs versus invents, how WebGPU differs from WASM on
          this hardware, and how a site that processes images locally handles privacy. Articles are published in
          English, French, Chinese, Japanese, Hindi and Russian, with read-time estimates and
          tag-based search.
        </P>
      </Section>

      <Section id="requirements" num={6} title="Requirements">
        <UL
          items={[
            'Any modern browser. WebGPU (Chrome/Edge 113+, Safari 17+ over HTTPS) gives full speed; everything else falls back to WebAssembly automatically.',
            'Firefox works via WASM. It is functional, but expect slower large-image runs.',
            'Mobile browsers are supported; WebAssembly is used there deliberately, because mobile WebGPU memory limits can crash the tab on large models.',
            'A desktop-class GPU and 8 GB+ RAM is recommended for 8× runs on large images; output is capped at 16,384 px per side regardless of hardware.',
            'First visit downloads the model you pick (1.9MB to 162MB depending on the tool). Your browser caches it, so subsequent visits start instantly.',
          ]}
        />
      </Section>

      <Section id="pricing" num={7} title="Pricing">
        <Callout title="Free, genuinely">
          <p>
            All five tools are free with unlimited use: no credits, no subscription, no trial timer,
            no watermark, no account. There is nothing to upgrade to, because the compute is yours.
            See the <a href="/pricing/">pricing page</a> for the full terms and per-tool limits.
          </p>
        </Callout>
        <P>
          If the site ever changes that model, the <a href="/terms/">Terms of Service</a> will be
          updated before any paid feature takes effect, and this page will say so plainly. Comparing
          tools? See the <a href="/compare/">comparisons</a> and the{' '}
          <a href="/restore-old-photos/">guide to restoring old scanned photos</a>.
        </P>
      </Section>
    </PageShell>
  );
}
