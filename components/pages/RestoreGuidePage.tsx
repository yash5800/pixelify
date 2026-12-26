import React from 'react';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, UL, Callout } from './PageShell';

interface Props {
  onTabChange: (tab: ViewTab) => void;
}

const TOC = [
  { id: 'scan', label: '1. Scan well first' },
  { id: 'clean', label: '2. Clean up and enlarge' },
  { id: 'faces', label: '3. Faces and colour' },
  { id: 'print', label: '4. Print size' },
  { id: 'limits', label: 'Honest limits' },
];

export default function RestoreGuidePage({ onTabChange }: Props) {
  return (
    <PageShell
      eyebrow="Guide"
      title="How to restore a faded scanned photo without uploading it"
      description="You can restore a faded, grainy scanned photo at home without sending it to a website: scan it well, clean it up and enlarge it on-device, then fix faces and colour. Pixelify.me runs every step in your browser — free, no account, no upload."
      updated="Last updated: December 24, 2026"
      toc={TOC}
      documentTitle="Restore a faded scanned photo without uploading it | Pixelify.me"
      metaDescription="Restore old scanned family photos at home without uploading them: scan at high quality, clean up faded scans, sharpen faces, add colour and print. Free on-device steps in your browser."
      onTabChange={onTabChange}
    >
      <Section id="scan" num={1} title="Scan well first">
        <P>
          If the original print still exists, scan it yourself before doing anything else —
          ideally 600 dpi TIFF, or the highest quality your scanner offers, with dust and scratch
          removal in the scanner software if available. Upscaling a low-resolution JPEG mostly
          invents detail; a good scan gives every later step real information to work with. Keep
          the scan as an untouched master and always work on a copy.
        </P>
      </Section>

      <Section id="clean" num={2} title="Clean up and enlarge">
        <P>
          Open the copy in Pixelify&apos;s <a href="/upscaler/">AI Image Upscaler</a>. It runs in
          your browser via WebGPU (WebAssembly fallback), so the photo is never uploaded. Start
          with 2× or 4× rather than jumping straight to 8×, and use the enhancement controls:
        </P>
        <UL
          items={[
            'Colour correction and brightness/contrast for faded, washed-out scans.',
            'Denoiser for grain and JPEG artefacts.',
            'Sharpening for soft scans — check the result at 100% zoom, not just fit-to-screen.',
          ]}
        />
        <P>
          Input up to 15 MB; exports up to 16,384 × 16,384 px, no watermark. Free and unlimited,
          no account. See the <a href="/docs/ai-upscaler/">AI Upscaler docs</a>.
        </P>
      </Section>

      <Section id="faces" num={3} title="Faces and colour">
        <UL
          items={[
            'Soft faces: run the Face Enhancer (/face-enhancer/). Compare carefully — restored faces move toward a learned ideal and can differ from the real person. Input up to 25 MB.',
            'Black-and-white scans: add colour with the Photo Colorizer (/photo-colorizer/). It predicts colour from the original luminance, so grain and detail survive; the colours themselves are a plausible guess, not recovered fact.',
            'Unwanted objects or blemishes: brush over them with the Object Remover (/object-remover/). Include shadows, and work in small areas on busy backgrounds.',
          ]}
        />
        <Callout title="Order of operations">
          <p>
            A practical order is: colourise black-and-white scans first, remove unwanted objects,
            enhance faces, then upscale and clean up last — so each step works on the clearest
            version of the photo. Always keep the untouched scan.
          </p>
        </Callout>
      </Section>

      <Section id="print" num={4} title="Print size">
        <P>
          How big you can print depends on the pixels you actually have, not the enlargement
          factor. As a rough guide at 300 pixels per inch: 1,800 × 1,200 px prints about
          6 × 4 inches, and 3,600 × 2,400 px about 12 × 8 inches. Upscaling makes a larger file
          and a smoother print, but it cannot recreate detail that was never in the scan — for
          very soft originals, a smaller print usually looks better than a big one.
        </P>
      </Section>

      <Section id="limits" num={5} title="Honest limits">
        <UL
          items={[
            'No tool here repairs tears, creases or missing pieces of a damaged print; prepare the cleanest scan you can first.',
            'Face restoration and colourisation invent plausible detail. They are for enjoying and sharing, not as a record of what someone looked like.',
            'Every step runs on your device (WebGPU with WebAssembly fallback). Model files download once per tool and are cached; a desktop or laptop is recommended for speed.',
            'Everything is free and unlimited, with no account and no watermark — see /pricing/.',
          ]}
        />
      </Section>
    </PageShell>
  );
}
