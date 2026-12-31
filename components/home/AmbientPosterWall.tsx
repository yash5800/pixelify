'use client';

import { getWallRowDuration, type GalleryItem } from './galleryData';

interface AmbientPosterWallProps {
  rows: GalleryItem[][];
}

/** Static brick-pattern offsets (fractions of one card height) per row. */
const ROW_OFFSET_CLASSES = [
  'fh-wall-row--offset-0',
  'fh-wall-row--offset-1',
  'fh-wall-row--offset-2',
  'fh-wall-row--offset-3',
];

/**
 * Full-bleed Netflix-inspired tilted ambient poster wall.
 * - Every card renders at its TRUE natural aspect ratio (zero cropping, full image visible).
 * - Equal row heights + proportional durations lock all 4 rows to the exact same px/s speed.
 * - Zero text/titles/tags, non-clickable, zero hover scaling, no pause on hover.
 * - Checkerboard background preserved cleanly on transparent BG Remover cutouts.
 * - Single unified inline SVG horizon curve + downward bloom (zero cut line, zero glow above).
 */
export function AmbientPosterWall({ rows }: AmbientPosterWallProps) {
  return (
    <div className="fh-wall-outer">
      <div className="fh-wall-viewport" aria-label="Studio gallery showcase">
        <div className="fh-wall-stage">
          <div className="fh-wall-grid">
            {rows.map((row, rowIndex) => (
              <div
                key={rowIndex}
                className={`fh-wall-row ${ROW_OFFSET_CLASSES[rowIndex % ROW_OFFSET_CLASSES.length]}`}
              >
                <div
                  className="fh-wall-row-track"
                  style={{ animationDuration: getWallRowDuration(row) }}
                >
                  {[0, 1, 2].map((copyIndex) => (
                    <div
                      key={copyIndex}
                      className="fh-wall-copy"
                      aria-hidden={copyIndex > 0 ? true : undefined}
                    >
                      {row.map((item) => (
                        <div
                          key={`${rowIndex}-${copyIndex}-${item.src}`}
                          className={`fh-wall-card${item.checker ? ' fh-gallery-checker fh-wall-card--checker' : ''}`}
                          style={{ aspectRatio: String(item.naturalRatio) }}
                        >
                          <img
                            src={item.src}
                            alt={copyIndex === 0 ? item.alt : ''}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Soft edge vignettes fading the tilted wall into #090909 */}
        <div className="fh-wall-vignette" aria-hidden="true" />
      </div>

      {/* Single unified SVG horizon arc + smooth downward glow (no seam, no box above curve). */}
      <div className="fh-wall-horizon" aria-hidden="true">
        <svg
          className="fh-wall-horizon-svg"
          viewBox="0 0 1440 165"
          preserveAspectRatio="none"
        >
          <defs>
            <clipPath id="fh-wall-arc-clip">
              <path d="M0,96 Q720,-42 1440,96 L1440,165 L0,165 Z" />
            </clipPath>
            <linearGradient id="fh-wall-arc-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#0099ff" stopOpacity="0" />
              <stop offset="14%" stopColor="#0099ff" stopOpacity="0.14" />
              <stop offset="33%" stopColor="#0099ff" stopOpacity="0.72" />
              <stop offset="50%" stopColor="#9b5cf6" stopOpacity="1" />
              <stop offset="67%" stopColor="#d44df0" stopOpacity="0.72" />
              <stop offset="86%" stopColor="#d44df0" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#d44df0" stopOpacity="0" />
            </linearGradient>
            <radialGradient
              id="fh-wall-arc-glow"
              cx="720"
              cy="34"
              r="640"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(720 34) scale(1 0.19) translate(-720 -34)"
            >
              <stop offset="0%" stopColor="#6a4cf5" stopOpacity="0.48" />
              <stop offset="32%" stopColor="#0099ff" stopOpacity="0.22" />
              <stop offset="68%" stopColor="#6a4cf5" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#090909" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Solid #090909 canvas strictly below the curve */}
          <path d="M0,96 Q720,-42 1440,96 L1440,165 L0,165 Z" fill="#090909" />
          {/* One continuous downward aura fading cleanly to 0 before y=165 */}
          <rect
            x="0"
            y="0"
            width="1440"
            height="165"
            fill="url(#fh-wall-arc-glow)"
            clipPath="url(#fh-wall-arc-clip)"
          />
          {/* Crisp dimmed-edge glowing curve line */}
          <path
            d="M0,96 Q720,-42 1440,96"
            fill="none"
            stroke="url(#fh-wall-arc-stroke)"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
    </div>
  );
}
