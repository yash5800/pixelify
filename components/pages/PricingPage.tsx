import React from 'react';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, UL, Callout } from './PageShell';

interface Props {
  onTabChange: (tab: ViewTab) => void;
}

const TOC = [
  { id: 'free', label: 'Free, genuinely' },
  { id: 'included', label: 'What is included' },
  { id: 'collect', label: 'What we collect' },
  { id: 'faq', label: 'FAQ' },
];

const TOOLS = [
  {
    name: 'AI Image Upscaler',
    route: '/upscaler/',
    limits: 'PNG/JPEG/WebP up to 15 MB; 2×/4×/8×; exports up to 16,384 × 16,384 px. Models (1.9–67 MB) download once and are cached.',
  },
  {
    name: 'Background Remover',
    route: '/bg_remove/',
    limits: 'Up to 20 MB per image; edge quality varies on hair, fur and transparent items.',
  },
  {
    name: 'Photo Colorizer',
    route: '/photo-colorizer/',
    limits: 'JPG/PNG/WebP/AVIF up to 25 MB, longest side up to 2,560 px. Model is about 110 MB, downloaded once. Colour is predicted, not recovered.',
  },
  {
    name: 'Object Remover',
    route: '/object-remover/',
    limits: 'JPG/PNG/WebP/AVIF up to 25 MB, longest side up to 3,072 px. Model is about 101 MB, downloaded once. Results depend on the background behind the object.',
  },
  {
    name: 'Face Enhancer',
    route: '/face-enhancer/',
    limits: 'JPG/PNG/WebP/AVIF up to 25 MB, longest side up to 3,072 px. Models are about 162 MB, downloaded once. Restored faces can differ from the real person.',
  },
];

export default function PricingPage({ onTabChange }: Props) {
  return (
    <PageShell
      eyebrow="Pricing"
      title="Pixelify pricing: free, unlimited, no account"
      description="Pixelify is free to use. There is no subscription, no credit system, no watermark and
      no account to create, and the tools run in your browser so your photos are not uploaded."
      updated="Last updated: December 24, 2026"
      toc={TOC}
      documentTitle="Pixelify pricing: free, unlimited, no account | Pixelify"
      metaDescription="Pixelify is free with unlimited use: no subscription, no credits, no watermark, no account. All five tools run on your device in the browser. See included tools and limits."
      onTabChange={onTabChange}
    >
      <Section id="free" num={1} title="Free, genuinely">
        <Callout title="No paid plan">
          <p>
            Every tool is free with unlimited use: no credits, no subscription, no trial timer, no
            watermark, no account. There is nothing to upgrade to, because the compute is yours —
            the models run on your own device, so there is no per-image cost to pass on.
          </p>
        </Callout>
        <P>
          The trade-off is the first download: each model is fetched once (see the table below)
          and reused from your browser cache afterwards. Processing speed depends on your device;
          WebGPU is fastest and everything falls back to WebAssembly automatically.
        </P>
      </Section>

      <Section id="included" num={2} title="What is included">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-white/40">
                <th className="py-3 pr-4 font-bold">Tool</th>
                <th className="py-3 pr-4 font-bold">Price</th>
                <th className="py-3 pr-4 font-bold">Account</th>
                <th className="py-3 pr-4 font-bold">Watermark</th>
                <th className="py-3 font-bold">Limits</th>
              </tr>
            </thead>
            <tbody>
              {TOOLS.map((tool) => (
                <tr key={tool.route} className="border-b border-white/5 align-top">
                  <td className="py-3.5 pr-4 font-semibold text-white">
                    <a href={tool.route}>{tool.name}</a>
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-muted">Free, unlimited</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-muted">No</td>
                  <td className="py-3.5 pr-4 font-mono text-[13px] text-muted">No</td>
                  <td className="py-3.5 text-[14px] text-muted">{tool.limits}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <P>
          Processing for every tool runs in your browser (WebGPU with a WASM fallback). Your photos
          are not uploaded to a server.
        </P>
      </Section>

      <Section id="collect" num={3} title="What we collect">
        <UL
          items={[
            'No accounts, so no account data. An anonymous browser ID records page views and leaderboard points.',
            'Google AdSense ads set their own cookies.',
            'Preferences and downloaded models stay in your browser storage.',
          ]}
        />
        <P>
          Full details are in the <a href="/privacy/">Privacy Policy</a>. If a paid plan is ever
          introduced, the <a href="/terms/">Terms of Service</a> will be updated before any paid
          feature takes effect, and this page will say so plainly.
        </P>
      </Section>

      <Section id="faq" num={4} title="FAQ">
        <UL
          items={[
            'Is Pixelify really free? Yes — unlimited use of all five tools, no subscription and no credits.',
            'Do I need an account? No. There is no sign-up anywhere on the site.',
            'Is there a watermark on exports? No.',
            'Are my photos uploaded? No. Processing runs on your device in the browser.',
            'Do I need a GPU? No. WebGPU is used when available; otherwise the tools fall back to WebAssembly, more slowly.',
            'What is the catch? The model downloads once per tool on first use, and speed depends on your device.',
          ]}
        />
      </Section>
    </PageShell>
  );
}
