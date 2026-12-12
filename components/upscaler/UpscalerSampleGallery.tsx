'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { useTranslation } from '@/locales';

export type UpscalerSample = {
  id: 'portrait' | 'nature' | 'product' | 'artwork' | 'political';
  title: string;
  description: string;
  category: string;
  image: string;
};

const SAMPLES: UpscalerSample[] = [
  {
    id: 'portrait',
    title: 'Portrait detail',
    description: 'Bring out fine facial and hair details.',
    category: 'PORTRAIT',
    image: '/upscaler/demo/jcc.webp',
  },
  {
    id: 'nature',
    title: 'Nature & textures',
    description: 'Recover detail in textures and landscapes.',
    category: 'PHOTOGRAPHY',
    image: '/upscaler/demo/nature.webp',
  },
  {
    id: 'product',
    title: 'Product photography',
    description: 'Make product images sharper and cleaner.',
    category: 'PRODUCT',
    image: '/upscaler/demo/nike.webp',
  },
  {
    id: 'artwork',
    title: 'Digital artwork',
    description: 'Enhance illustrations and creative assets.',
    category: 'ILLUSTRATION',
    image: '/upscaler/demo/art.webp',
  },
  {
    id: 'political',
    title: 'Political posters',
    description: 'Enhance posters for editorial use.',
    category: 'POLITICAL',
    image: '/upscaler/demo/political.webp',
  },
];

type Props = {
  onSampleSelect: (file: File, sample: UpscalerSample) => void;
};

export function UpscalerSampleGallery({
  onSampleSelect,
}: Props) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function handleTrySample(sample: UpscalerSample) {
    if (loadingId) return;

    setLoadingId(sample.id);
    setError('');

    try {
      const response = await fetch(sample.image);

      if (!response.ok) {
        throw new Error(t.upscaleSamples?.fetchError || 'Could not load sample.');
      }

      const blob = await response.blob();

      const extension = blob.type.split('/')[1] || 'jpg';

      const file = new File(
        [blob],
        `${sample.id}-sample.${extension}`,
        {
          type: blob.type || 'image/jpeg',
        },
      );

      await onSampleSelect(file, sample);
    } catch {
      setError(
        t.upscaleSamples?.loadError || 'Unable to load this sample right now. Please try again.',
      );
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <section
      className="up-samples"
      aria-labelledby="up-samples-heading"
    >
      <div className="up-samples-header">
        <div className="up-samples-heading-copy">
          <motion.h2
            id="up-samples-heading"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            {t.upscaleSamples?.titleLead || 'See what a little'}
            <br />
            <span>{t.upscaleSamples?.titleAccent || 'extra detail can do.'}</span>
          </motion.h2>

          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.08 }}
          >
            {t.upscaleSamples?.subtitle ||
              "No upload required to explore. Pick a sample and experience Pixelify's upscaling workflow."}
          </motion.p>
        </div>
      </div>

      {/* Expanding horizontal gallery */}
      <div
        className="up-reveal-gallery"
        onMouseLeave={() => setActiveId(null)}
      >
        {SAMPLES.map((sample, index) => {
          const isActive = activeId === sample.id;
          const isLoading = loadingId === sample.id;
          const localizedItem = t.upscaleSamples?.items?.[sample.id];
          const localizedSample: UpscalerSample = {
            ...sample,
            title: localizedItem?.title || sample.title,
            description: localizedItem?.description || sample.description,
            category: localizedItem?.category || sample.category,
          };

          return (
            <motion.article
              key={localizedSample.id}
              className={`up-reveal-card ${
                isActive ? 'is-active' : ''
              } ${activeId && !isActive ? 'is-inactive' : ''}`}
              style={{
                backgroundImage: `url("${localizedSample.image}")`,
              }}
              initial={
                reduceMotion
                  ? false
                  : {
                      opacity: 0,
                      y: 24,
                    }
              }
              whileInView={
                reduceMotion
                  ? undefined
                  : {
                      opacity: 1,
                      y: 0,
                    }
              }
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: reduceMotion ? 0 : 0.5,
                delay: reduceMotion ? 0 : index * 0.08,
              }}
              onMouseEnter={() => setActiveId(localizedSample.id)}
              onFocus={() => setActiveId(localizedSample.id)}
            >
              <button
                type="button"
                className="up-reveal-card-hitarea"
                aria-label={`${t.upscaleSamples?.explorePrefix || 'Explore'} ${localizedSample.title}`}
                onClick={() => setActiveId(localizedSample.id)}
              />

              <div className="up-reveal-image-overlay" />

              <div className="up-reveal-top">
                <span className="up-reveal-category">
                  {localizedSample.category}
                </span>
              </div>

              <div className="up-reveal-content">
                <div className="up-reveal-title-wrap">
                  <span className="up-reveal-index">
                    0{index + 1}
                  </span>

                  <h3>{localizedSample.title}</h3>
                </div>

                <div className="up-reveal-details">
                  <p>{localizedSample.description}</p>

                  <button
                    type="button"
                    className="up-reveal-try"
                    disabled={!!loadingId}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleTrySample(localizedSample);
                    }}
                  >
                    {isLoading ? (
                      <>
                        <Loader2
                          size={15}
                          className="up-sample-spinner"
                        />
                        <span>{t.upscaleSamples?.loadingSample || 'Loading sample'}</span>
                      </>
                    ) : (
                      <>
                        <span>{t.upscaleSamples?.trySample || 'Try sample'}</span>
                        <ArrowUpRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </div>

              <span className="up-reveal-card-number">
                0{index + 1}
              </span>
            </motion.article>
          );
        })}
      </div>

      {error && (
        <motion.p
          className="up-samples-error"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          {error}
        </motion.p>
      )}
    </section>
  );
}