'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import { Reveal, RevealGroup, RevealItem } from './Reveal';
import { useApp } from '../AppProvider';
import { useTranslation } from '@/locales';
import { HANDOFF_PARAM, stageHandoff } from '@/lib/workspaceHandoff';

type DemoType =
  | 'bg_remove'
  | 'upscaler'
  | 'object_remover'
  | 'face_enhancer'
  | 'photo_colorizer';

type DemoKey = 'sports' | 'ocean' | 'objectRemover' | 'faceEnhancer' | 'colorizer';

interface DemoSample {
  id: string;
  key: DemoKey;
  name: string;
  tag: string;
  src: string;
  type: DemoType;
  model: string;
  description: string;
  href: string;
}

const DEMO_SAMPLES: DemoSample[] = [
  {
    id: 's1',
    key: 'sports',
    name: 'Sports Cutout',
    tag: 'Cutout',
    src: '/home/demo/ronaldo.webp',
    type: 'bg_remove',
    model: 'Chopper',
    description: 'Sub-pixel edge matting and background removal with zero upload latency.',
    href: '/bg_remove/',
  },
  {
    id: 's2',
    key: 'ocean',
    name: 'Ocean Life',
    tag: 'Upscale',
    src: '/home/demo/turtle.webp',
    type: 'upscaler',
    model: 'Vitality',
    description: 'High-frequency micro-texture reconstruction for fine organic details.',
    href: '/upscaler/',
  },
  {
    id: 's3',
    key: 'objectRemover',
    name: 'Clean Frame',
    tag: 'Object Remover',
    src: '/home/demo/food.webp',
    type: 'object_remover',
    model: 'Eren',
    description: 'Paint out distracting items and refill the scene seamlessly on-device.',
    href: '/object-remover/',
  },
  {
    id: 's4',
    key: 'faceEnhancer',
    name: 'Portrait Restore',
    tag: 'Face Enhancer',
    src: '/home/demo/lady.webp',
    type: 'face_enhancer',
    model: 'Visage',
    description: 'Recover crisp facial detail, skin texture, and natural sharpness locally.',
    href: '/face-enhancer/',
  },
  {
    id: 's5',
    key: 'colorizer',
    name: 'Vivid Color',
    tag: 'Colorizer',
    src: '/home/demo/peter_griffin.webp',
    type: 'photo_colorizer',
    model: 'Mjolnir',
    description: 'Bring monochrome frames to life with balanced, natural AI colorization.',
    href: '/photo-colorizer/',
  },
];

export function InstantDemos() {
  const router = useRouter();
  const { onSelectSample } = useApp();
  const { t, lang } = useTranslation();
  const idSection = t.instantDemos;
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleTryDemo = async (sample: DemoSample) => {
    if (loadingId) return;
    setLoadingId(sample.id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('pixelify:navigation-start'));
    }
    try {
      if (sample.type === 'bg_remove' || sample.type === 'upscaler') {
        await onSelectSample(sample.src, sample.type === 'bg_remove' ? 'bg_remove' : 'upscale');
        return;
      }

      const prefix = lang && lang !== 'en' ? `/${lang}` : '';
      const targetPath = `${prefix}${sample.href}`;
      const res = await fetch(sample.src);
      if (!res.ok) throw new Error('Failed to load sample');
      const blob = await res.blob();
      const rawName = sample.src.split('/').pop() || 'sample.webp';
      const token = await stageHandoff(blob, rawName, blob.type || 'image/webp');
      if (typeof window !== 'undefined') window.scrollTo(0, 0);
      if (token) {
        router.push(`${targetPath}?${new URLSearchParams({ [HANDOFF_PARAM]: token })}`);
      } else {
        router.push(targetPath);
      }
    } catch {
      const prefix = lang && lang !== 'en' ? `/${lang}` : '';
      router.push(`${prefix}${sample.href}`);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <section className="fh-section fh-demos" id="instant-demos">
      <div className="fh-container">
        <Reveal className="fh-section-header">
          <div className="fh-section-header-copy">
            <p className="fh-eyebrow">{idSection?.eyebrow || 'Instant Demos'}</p>
            <h2 className="fh-h2">{idSection?.title || 'Try sample assets with a single click'}</h2>
            <p className="fh-section-lede">
              {idSection?.lede ||
                'Test on-device AI models on real pre-loaded images. Nothing uploaded, no waitlist, zero account required.'}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Link href="/upscaler/" className="fh-pill fh-pill-secondary">
              {idSection?.openStudio || 'Open studio'}
            </Link>
          </div>
        </Reveal>

        <RevealGroup className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5" stagger={0.06}>
          {DEMO_SAMPLES.map((sample) => {
            const sampleTrans = idSection?.samples?.[sample.key];
            const sampleName = sampleTrans?.name || sample.name;
            const sampleTag = sampleTrans?.tag || sample.tag;
            const sampleDesc = sampleTrans?.description || sample.description;

            return (
              <RevealItem
                key={sample.id}
                className="group relative flex flex-col justify-between overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] hover:border-white/20 hover:bg-[#181818] transition-all duration-300 min-h-[340px]"
              >
                <div className="relative h-48 w-full overflow-hidden bg-black/60">
                  <img
                    src={sample.src}
                    alt={sampleName}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-80 group-hover:opacity-95"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-transparent to-black/30 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-medium text-white/90">
                    {sampleTag}
                  </span>
                </div>

                <div className="p-5 flex flex-col justify-start flex-1">
                  <h3 className="text-base font-semibold text-white tracking-tight">
                    {sampleName}
                  </h3>
                  <p className="mt-1.5 text-xs text-neutral-400 leading-relaxed font-normal">
                    {sampleDesc}
                  </p>
                </div>

                <div className="w-full border-t border-white/[0.08] px-5 py-3.5 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-neutral-400">{sample.model}</span>
                  <button
                    type="button"
                    onClick={() => handleTryDemo(sample)}
                    disabled={loadingId !== null}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#0099ff] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {loadingId === sample.id ? (
                      <>
                        <Loader2 size={12} className="animate-spin text-[#0099ff]" />
                        <span>{idSection?.loading || 'Loading...'}</span>
                      </>
                    ) : (
                      <>
                        <span>{idSection?.tryDemo || 'Try demo'}</span>
                        <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
                      </>
                    )}
                  </button>
                </div>
              </RevealItem>
            );
          })}
        </RevealGroup>
      </div>
    </section>
  );
}
