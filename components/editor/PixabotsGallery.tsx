'use client';

import { useEffect, useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import {
  filterPixabotsIds,
  getPixabotsAssetUrl,
  type PixabotsInsertPayload,
} from '@/lib/pixabotsAssets';

interface PixabotsGalleryProps {
  mode: 'gif' | 'png';
  query: string;
  onSelect: (asset: PixabotsInsertPayload) => void;
}

const PAGE_SIZE = 30;

export default function PixabotsGallery({
  mode,
  query,
  onSelect,
}: PixabotsGalleryProps) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  useEffect(() => {
    setLimit(PAGE_SIZE);
  }, [mode, query, shuffleSeed]);

  const filteredIds = useMemo(() => {
    const base = filterPixabotsIds(query);
    if (!shuffleSeed) return base;
    const copy = [...base];
    let s = shuffleSeed;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [query, shuffleSeed]);

  const visibleIds = useMemo(() => filteredIds.slice(0, limit), [filteredIds, limit]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-white">
            {mode === 'gif' ? 'Animated Pixel Graphics' : 'HD Pixel Character PNGs'}
          </p>
          <p className="text-[10px] text-[#888888]">
            {filteredIds.length.toLocaleString()} Pixabots ·{' '}
            {mode === 'gif' ? '480px Animated GIF' : '1920px Transparent PNG'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShuffleSeed((s) => (s ? 0 : Date.now() & 0xfffffff))}
          title={shuffleSeed ? 'Restore default order' : 'Shuffle characters'}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition ${
            shuffleSeed
              ? 'border-[#0099ff]/60 bg-[#0099ff]/15 text-[#66c2ff]'
              : 'border-[#262626] bg-[#1c1c1c] text-[#999999] hover:text-white'
          }`}
        >
          <Shuffle size={11} />
          <span>{shuffleSeed ? 'Shuffled' : 'Shuffle'}</span>
        </button>
      </div>

      {visibleIds.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-[#262626] p-6 text-center text-[11.5px] text-[#777777]">
          No Pixabots match hex ID “{query}”.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            {visibleIds.map((id) => {
              const url = getPixabotsAssetUrl(id, mode);
              const px = mode === 'gif' ? 480 : 1920;
              return (
                <button
                  key={`${mode}-${id}`}
                  type="button"
                  onClick={() =>
                    onSelect({
                      id,
                      kind: mode,
                      url,
                      label: `Pixabot #${id}`,
                      width: px,
                      height: px,
                    })
                  }
                  title={`Add Pixabot #${id} (${mode.toUpperCase()})`}
                  className="group flex cursor-pointer flex-col items-center gap-1 rounded-[12px] border border-[#262626] bg-[#1c1c1c] p-2 text-center transition-[border-color,background-color,transform] duration-150 hover:border-[#0099ff]/60 hover:bg-[#242424] active:scale-[0.97]"
                >
                  <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-[8px] bg-[#0e0e0e] p-1">
                    <img
                      src={url}
                      alt={`Pixabot #${id}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                    />
                  </span>
                  <span className="w-full truncate font-mono text-[9.5px] text-[#999999] group-hover:text-white">
                    #{id}
                  </span>
                </button>
              );
            })}
          </div>

          {visibleIds.length < filteredIds.length && (
            <button
              type="button"
              onClick={() => setLimit((c) => c + PAGE_SIZE)}
              className="h-9 w-full cursor-pointer rounded-[10px] border border-[#262626] bg-[#141414] text-[11.5px] font-medium text-[#cccccc] transition hover:border-[#3a3a3a] hover:bg-[#1c1c1c] hover:text-white"
            >
              Load more ({(filteredIds.length - visibleIds.length).toLocaleString()} remaining)
            </button>
          )}
        </>
      )}
    </div>
  );
}
