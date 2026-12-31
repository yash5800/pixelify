'use client';

import { useState } from 'react';
import { Reveal } from './Reveal';
import { useTranslation } from '@/locales';
import { AmbientPosterWall } from './AmbientPosterWall';
import {
  RESULTS,
  WALL_ROWS,
  type GalleryCategory,
  type GalleryItem,
  type GalleryTag,
} from './galleryData';

type TabKey = 'all' | GalleryCategory;

function getTagLabel(tag: GalleryTag, t: ReturnType<typeof useTranslation>['t']): string {
  switch (tag) {
    case 'Cutout':
      return t.resultsGallery?.tags?.cutout || 'Cutout';
    case 'Upscaled':
      return t.resultsGallery?.tags?.upscaled || 'Upscaled';
    case 'Removed':
      return t.resultsGallery?.tags?.removed || 'Removed';
    case 'Enhanced':
      return t.resultsGallery?.tags?.enhanced || 'Enhanced';
    case 'Colorized':
      return t.resultsGallery?.tags?.colorized || 'Colorized';
  }
}

function getTagClass(tag: GalleryTag): string {
  switch (tag) {
    case 'Cutout':
      return 'fh-gallery-tag fh-gallery-tag--cutout';
    case 'Removed':
      return 'fh-gallery-tag fh-gallery-tag--removed';
    case 'Enhanced':
      return 'fh-gallery-tag fh-gallery-tag--enhanced';
    case 'Colorized':
      return 'fh-gallery-tag fh-gallery-tag--colorized';
    default:
      return 'fh-gallery-tag';
  }
}

/** Framer-style results gallery with on-device AI renders. */
export function ResultsGallery() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [peekingSrc, setPeekingSrc] = useState<string | null>(null);

  const countFor = (cat: GalleryCategory) =>
    RESULTS.filter((r) => r.category === cat).length;

  const filteredResults =
    activeTab === 'all'
      ? RESULTS
      : RESULTS.filter((item) => item.category === activeTab);

  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setPeekingSrc(null);
  };

  const tabs: Array<{ key: TabKey; label: string; count: number; activeClass: string }> = [
    {
      key: 'all',
      label: t.resultsGallery?.tabs?.all || 'All Work',
      count: RESULTS.length,
      activeClass: 'bg-[#0099ff] text-white shadow-[0_0_18px_rgba(0,153,255,0.4)]',
    },
    {
      key: 'bgremove',
      label: t.resultsGallery?.tabs?.cutouts || 'Cutouts · BG Remover',
      count: countFor('bgremove'),
      activeClass: 'bg-emerald-500 text-white shadow-[0_0_18px_rgba(16,185,129,0.4)]',
    },
    {
      key: 'upscaler',
      label: t.resultsGallery?.tabs?.upscaler || 'AI Upscaler · 8× Detail',
      count: countFor('upscaler'),
      activeClass: 'bg-[#0099ff] text-white shadow-[0_0_18px_rgba(0,153,255,0.4)]',
    },
    {
      key: 'object_remover',
      label: t.resultsGallery?.tabs?.objectRemover || 'Object Remover',
      count: countFor('object_remover'),
      activeClass: 'bg-cyan-500 text-white shadow-[0_0_18px_rgba(6,182,212,0.4)]',
    },
    {
      key: 'face_enhancer',
      label: t.resultsGallery?.tabs?.faceEnhancer || 'Face Enhancer',
      count: countFor('face_enhancer'),
      activeClass: 'bg-[#6a4cf5] text-white shadow-[0_0_18px_rgba(106,76,245,0.45)]',
    },
    {
      key: 'colorizer',
      label: t.resultsGallery?.tabs?.photoColorizer || 'Photo Colorizer',
      count: countFor('colorizer'),
      activeClass: 'bg-[#d44df0] text-white shadow-[0_0_18px_rgba(212,77,240,0.45)]',
    },
  ];

  const isSingle = activeTab !== 'all' && filteredResults.length === 1;
  const beforeLabel = t.resultsGallery?.tags?.before || 'Before';

  const renderCard = (item: GalleryItem) => {
    const hasCompare = Boolean(item.beforeSrc);
    const isPeeking = hasCompare && peekingSrc === item.src;

    return (
      <div
        key={item.src}
        className={`fh-gallery-item${item.checker ? ' fh-gallery-checker' : ''}${
          hasCompare ? ' fh-gallery-item--compare' : ''
        }`}
        style={{ aspectRatio: item.aspectRatio }}
        data-peek={isPeeking ? 'true' : undefined}
        tabIndex={hasCompare ? 0 : undefined}
        role={hasCompare ? 'button' : undefined}
        aria-label={hasCompare ? `${item.title} — hover or tap to view original` : undefined}
        aria-pressed={hasCompare ? isPeeking : undefined}
        onClick={
          hasCompare
            ? () => setPeekingSrc((prev) => (prev === item.src ? null : item.src))
            : undefined
        }
        onKeyDown={
          hasCompare
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setPeekingSrc((prev) => (prev === item.src ? null : item.src));
                }
              }
            : undefined
        }
      >
        <img
          src={item.src}
          alt={item.alt}
          loading="lazy"
          decoding="async"
          className={hasCompare ? 'fh-gallery-after-img' : undefined}
          style={item.position ? { objectPosition: item.position } : undefined}
        />

        {hasCompare && item.beforeSrc && (
          <>
            <img
              src={item.beforeSrc}
              alt={`${item.title} original before ${item.meta.split(' · ')[0]}`}
              loading="lazy"
              decoding="async"
              className="fh-gallery-before-img"
              style={item.position ? { objectPosition: item.position } : undefined}
            />
            <span className="fh-gallery-before-pill" aria-hidden="true">
              {beforeLabel}
            </span>
          </>
        )}

        <div className="fh-gallery-label">
          <div>
            <strong>{item.title}</strong>
            <span>{item.meta}</span>
          </div>
          <span className={getTagClass(item.tag)}>{getTagLabel(item.tag, t)}</span>
        </div>
      </div>
    );
  };

  return (
    <section
      className={`fh-section fh-gallery${activeTab === 'all' ? ' fh-gallery--wall' : ''}`}
      id="gallery"
    >
      <div className="fh-container" style={{ maxWidth: '1280px' }}>
        <Reveal className="fh-section-header">
          <div className="fh-section-header-copy">
            <p className="fh-eyebrow">{t.resultsGallery?.eyebrow || 'Results · Studio Gallery'}</p>
            <h2 className="fh-h2">{t.resultsGallery?.title || 'See the detail in every finished image'}</h2>
            <p className="fh-section-lede">
              {t.resultsGallery?.lede || 'Sample renders from the on-device AI models. Upscales, alpha mattes and backdrops, all processed locally in the browser tab.'}
            </p>
          </div>
        </Reveal>

        {/* Filter Navigation Tabs */}
        <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabChange(tab.key)}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-colors duration-200 cursor-pointer ${
                activeTab === tab.key
                  ? tab.activeClass
                  : 'bg-white/[0.04] text-white/70 hover:bg-white/[0.08] hover:text-white border border-white/10'
              }`}
            >
              {tab.label} <span className="opacity-60 ml-1">({tab.count})</span>
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'all' ? (
        <AmbientPosterWall rows={WALL_ROWS} />
      ) : (
        <div className="fh-container" style={{ maxWidth: '1280px' }}>
          <div
            className={
              isSingle
                ? 'fh-gallery-masonry fh-gallery-masonry--single'
                : 'fh-gallery-masonry'
            }
            key={activeTab}
          >
            {filteredResults.map(renderCard)}
          </div>
        </div>
      )}
    </section>
  );
}
