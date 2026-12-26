'use client';

import { useRef, useState } from 'react';
import { ArrowLeftRight, ImagePlus, Trash2 } from 'lucide-react';
import type { StudioCollageSpec } from '@/lib/studioTypes';
import { swapCollageCells } from '@/lib/studioCollageGrids';
import { getImageMaskCssClipPath } from '@/lib/studioMasks';

interface CollageElementProps {
  collage: StudioCollageSpec;
  isSelected: boolean;
  isEditable: boolean;
  visualScale: number;
  zoom: number;
  selectedCellId: string | null;
  onSelectCell: (cellId: string | null) => void;
  onUpdateCollage: (next: StudioCollageSpec) => void;
}

export default function CollageElement({
  collage,
  isSelected,
  isEditable,
  visualScale,
  zoom,
  selectedCellId,
  onSelectCell,
  onUpdateCollage,
}: CollageElementProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingCellIdRef = useRef<string | null>(null);
  const [dragOverCellId, setDragOverCellId] = useState<string | null>(null);
  const [swapSourceCellId, setSwapSourceCellId] = useState<string | null>(null);

  const scale = visualScale * zoom;
  const padPx = Math.max(0, collage.padding * scale);
  const gapPx = Math.max(0, collage.gap * scale);
  const radiusPx = Math.max(0, collage.borderRadius * scale);

  const assignFileToCell = (cellId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      onUpdateCollage({
        ...collage,
        cells: collage.cells.map((c) =>
          c.id === cellId ? { ...c, src: dataUrl, offsetX: 0, offsetY: 0, zoom: 1 } : c
        ),
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      style={{
        padding: `${padPx}px`,
        backgroundColor: collage.backgroundColor || 'transparent',
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          const targetId = pendingCellIdRef.current;
          if (f && targetId) assignFileToCell(targetId, f);
          e.target.value = '';
        }}
      />

      <div className="relative h-full w-full">
        {collage.cells.map((cell) => {
          const halfGap = gapPx / 2;
          const insetL = cell.x > 0.001 ? halfGap : 0;
          const insetT = cell.y > 0.001 ? halfGap : 0;
          const insetR = cell.x + cell.w < 0.999 ? halfGap : 0;
          const insetB = cell.y + cell.h < 0.999 ? halfGap : 0;
          const cellSelected = isSelected && selectedCellId === cell.id;
          const isSwapOrigin = swapSourceCellId === cell.id;
          const isDragOver = dragOverCellId === cell.id;

          return (
            <div
              key={cell.id}
              data-collage-cell-id={cell.id}
              onClick={(e) => {
                if (!isEditable) return;
                e.stopPropagation();
                if (swapSourceCellId && swapSourceCellId !== cell.id) {
                  onUpdateCollage(swapCollageCells(collage, swapSourceCellId, cell.id));
                  setSwapSourceCellId(null);
                  onSelectCell(cell.id);
                  return;
                }
                onSelectCell(cell.id);
              }}
              onDoubleClick={(e) => {
                if (!isEditable) return;
                e.stopPropagation();
                pendingCellIdRef.current = cell.id;
                fileInputRef.current?.click();
              }}
              onDragOver={(e) => {
                if (!isEditable) return;
                const hasImg =
                  e.dataTransfer.types.includes('Files') ||
                  e.dataTransfer.types.includes('application/x-pixelify-image');
                if (hasImg) {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverCellId(cell.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverCellId === cell.id) setDragOverCellId(null);
              }}
              onDrop={(e) => {
                setDragOverCellId(null);
                if (!isEditable) return;
                const draggedUrl = e.dataTransfer.getData('application/x-pixelify-image');
                if (draggedUrl) {
                  e.preventDefault();
                  e.stopPropagation();
                  onUpdateCollage({
                    ...collage,
                    cells: collage.cells.map((c) =>
                      c.id === cell.id
                        ? { ...c, src: draggedUrl, offsetX: 0, offsetY: 0, zoom: 1 }
                        : c
                    ),
                  });
                  onSelectCell(cell.id);
                  return;
                }
                const file = Array.from(e.dataTransfer.files || []).find((f) =>
                  f.type.startsWith('image/')
                );
                if (file) {
                  e.preventDefault();
                  e.stopPropagation();
                  assignFileToCell(cell.id, file);
                  onSelectCell(cell.id);
                }
              }}
              style={{
                left: `calc(${cell.x * 100}% + ${insetL}px)`,
                top: `calc(${cell.y * 100}% + ${insetT}px)`,
                width: `calc(${cell.w * 100}% - ${insetL + insetR}px)`,
                height: `calc(${cell.h * 100}% - ${insetT + insetB}px)`,
                borderRadius: `${radiusPx}px`,
                clipPath: getImageMaskCssClipPath(cell.mask),
                backgroundColor: cell.bgColor || '#1c1c20',
              }}
              className={`group/cell absolute overflow-hidden transition-shadow ${
                isDragOver
                  ? 'ring-2 ring-[#22c55e]'
                  : isSwapOrigin
                    ? 'ring-2 ring-[#f59e0b]'
                    : cellSelected
                      ? 'ring-2 ring-[#0099ff]'
                      : 'ring-1 ring-white/10'
              }`}
            >
              {cell.src ? (
                <img
                  src={cell.src}
                  alt="Collage cell"
                  draggable={false}
                  className="pointer-events-none h-full w-full"
                  style={{
                    objectFit: cell.fit || 'cover',
                    transform: `translate(${(cell.offsetX ?? 0) * 100}%, ${(cell.offsetY ?? 0) * 100}%) scale(${cell.zoom ?? 1}) rotate(${cell.rotation ?? 0}deg)`,
                  }}
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-[#777777]">
                  <span className="flex flex-col items-center gap-1 text-[10px]">
                    <ImagePlus size={14} />
                    <span className="hidden sm:inline">Drop photo</span>
                  </span>
                </div>
              )}

              {isEditable && (isSelected || isDragOver) && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute right-1.5 top-1.5 z-20 flex items-center gap-1 opacity-0 transition-opacity group-hover/cell:opacity-100"
                  style={cellSelected ? { opacity: 1 } : undefined}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      pendingCellIdRef.current = cell.id;
                      fileInputRef.current?.click();
                    }}
                    title="Replace cell image"
                    className="grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-black/75 text-white hover:bg-[#0099ff] hover:text-black"
                  >
                    <ImagePlus size={11} />
                  </button>
                  {collage.cells.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSwapSourceCellId((cur) => (cur === cell.id ? null : cell.id));
                      }}
                      title={isSwapOrigin ? 'Click another cell to swap' : 'Swap with another cell'}
                      className={`grid h-6 w-6 cursor-pointer place-items-center rounded-full ${
                        isSwapOrigin
                          ? 'bg-[#f59e0b] text-black'
                          : 'bg-black/75 text-white hover:bg-[#0099ff] hover:text-black'
                      }`}
                    >
                      <ArrowLeftRight size={11} />
                    </button>
                  )}
                  {cell.src && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateCollage({
                          ...collage,
                          cells: collage.cells.map((c) =>
                            c.id === cell.id ? { ...c, src: undefined } : c
                          ),
                        });
                      }}
                      title="Clear cell image"
                      className="grid h-6 w-6 cursor-pointer place-items-center rounded-full bg-black/75 text-[#ff5577] hover:bg-[#ff5577] hover:text-white"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
