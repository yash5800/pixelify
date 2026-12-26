import type { StudioCollageCell, StudioCollageSpec } from './studioTypes';

export interface CollageLayoutPreset {
  id: string;
  label: string;
  category: 'Basic' | 'Bento' | 'Editorial';
  cells: Omit<StudioCollageCell, 'id' | 'fit'>[];
}

export const COLLAGE_LAYOUT_PRESETS: CollageLayoutPreset[] = [
  {
    id: '2-col',
    label: '2-Column Split',
    category: 'Basic',
    cells: [
      { x: 0, y: 0, w: 0.5, h: 1 },
      { x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
  },
  {
    id: '3-col',
    label: '3-Column Strip',
    category: 'Basic',
    cells: [
      { x: 0, y: 0, w: 1 / 3, h: 1 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
    ],
  },
  {
    id: '2x2',
    label: '2×2 Grid',
    category: 'Basic',
    cells: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: '3x3',
    label: '3×3 Grid',
    category: 'Basic',
    cells: Array.from({ length: 9 }, (_, i) => ({
      x: (i % 3) / 3,
      y: Math.floor(i / 3) / 3,
      w: 1 / 3,
      h: 1 / 3,
    })),
  },
  {
    id: '4x4',
    label: '4×4 Mosaic',
    category: 'Basic',
    cells: Array.from({ length: 16 }, (_, i) => ({
      x: (i % 4) * 0.25,
      y: Math.floor(i / 4) * 0.25,
      w: 0.25,
      h: 0.25,
    })),
  },
  {
    id: 'split-screen',
    label: 'Split + Stack',
    category: 'Editorial',
    cells: [
      { x: 0, y: 0, w: 0.55, h: 1 },
      { x: 0.55, y: 0, w: 0.45, h: 0.5 },
      { x: 0.55, y: 0.5, w: 0.45, h: 0.5 },
    ],
  },
  {
    id: 'bento-3',
    label: 'Bento Hero',
    category: 'Bento',
    cells: [
      { x: 0, y: 0, w: 1, h: 0.58 },
      { x: 0, y: 0.58, w: 0.5, h: 0.42 },
      { x: 0.5, y: 0.58, w: 0.5, h: 0.42 },
    ],
  },
  {
    id: 'bento-4',
    label: 'Bento 4-Tile',
    category: 'Bento',
    cells: [
      { x: 0, y: 0, w: 0.62, h: 0.56 },
      { x: 0.62, y: 0, w: 0.38, h: 0.38 },
      { x: 0, y: 0.56, w: 0.62, h: 0.44 },
      { x: 0.62, y: 0.38, w: 0.38, h: 0.62 },
    ],
  },
  {
    id: 'bento-5',
    label: 'Bento 5-Tile',
    category: 'Bento',
    cells: [
      { x: 0, y: 0, w: 0.42, h: 0.65 },
      { x: 0.42, y: 0, w: 0.29, h: 0.35 },
      { x: 0.71, y: 0, w: 0.29, h: 0.35 },
      { x: 0.42, y: 0.35, w: 0.58, h: 0.3 },
      { x: 0, y: 0.65, w: 1, h: 0.35 },
    ],
  },
  {
    id: 'masonry-4',
    label: 'Masonry 4',
    category: 'Editorial',
    cells: [
      { x: 0, y: 0, w: 0.5, h: 0.62 },
      { x: 0.5, y: 0, w: 0.5, h: 0.38 },
      { x: 0, y: 0.62, w: 0.5, h: 0.38 },
      { x: 0.5, y: 0.38, w: 0.5, h: 0.62 },
    ],
  },
  {
    id: 'asymmetric-hero',
    label: 'Asymmetric',
    category: 'Editorial',
    cells: [
      { x: 0, y: 0, w: 0.66, h: 0.66 },
      { x: 0.66, y: 0, w: 0.34, h: 0.33 },
      { x: 0.66, y: 0.33, w: 0.34, h: 0.33 },
      { x: 0, y: 0.66, w: 0.34, h: 0.34 },
      { x: 0.34, y: 0.66, w: 0.66, h: 0.34 },
    ],
  },
  {
    id: 'magazine-6',
    label: 'Magazine 6',
    category: 'Editorial',
    cells: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.25, h: 0.5 },
      { x: 0.75, y: 0, w: 0.25, h: 0.5 },
      { x: 0, y: 0.5, w: 0.25, h: 0.5 },
      { x: 0.25, y: 0.5, w: 0.25, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
];

export function createCollageSpec(layoutId: string): StudioCollageSpec {
  const preset =
    COLLAGE_LAYOUT_PRESETS.find((p) => p.id === layoutId) || COLLAGE_LAYOUT_PRESETS[2];
  return {
    layoutId: preset.id,
    gap: 10,
    padding: 0,
    borderRadius: 12,
    backgroundColor: 'transparent',
    cells: preset.cells.map((c, idx) => ({
      id: `cell-${idx + 1}`,
      x: c.x,
      y: c.y,
      w: c.w,
      h: c.h,
      fit: 'cover',
    })),
  };
}

export function changeCollageLayout(
  current: StudioCollageSpec,
  nextLayoutId: string
): StudioCollageSpec {
  const fresh = createCollageSpec(nextLayoutId);
  return {
    ...fresh,
    gap: current.gap,
    padding: current.padding,
    borderRadius: current.borderRadius,
    backgroundColor: current.backgroundColor,
    cells: fresh.cells.map((cell, idx) => {
      const prev = current.cells[idx];
      if (!prev) return cell;
      return {
        ...cell,
        src: prev.src,
        fit: prev.fit,
        offsetX: prev.offsetX,
        offsetY: prev.offsetY,
        zoom: prev.zoom,
        rotation: prev.rotation,
        mask: prev.mask,
        bgColor: prev.bgColor,
      };
    }),
  };
}

export function swapCollageCells(
  current: StudioCollageSpec,
  idA: string,
  idB: string
): StudioCollageSpec {
  if (idA === idB) return current;
  const idxA = current.cells.findIndex((c) => c.id === idA);
  const idxB = current.cells.findIndex((c) => c.id === idB);
  if (idxA === -1 || idxB === -1) return current;
  const a = current.cells[idxA];
  const b = current.cells[idxB];
  const nextCells = [...current.cells];
  nextCells[idxA] = {
    ...a,
    src: b.src,
    fit: b.fit,
    offsetX: b.offsetX,
    offsetY: b.offsetY,
    zoom: b.zoom,
    rotation: b.rotation,
  };
  nextCells[idxB] = {
    ...b,
    src: a.src,
    fit: a.fit,
    offsetX: a.offsetX,
    offsetY: a.offsetY,
    zoom: a.zoom,
    rotation: a.rotation,
  };
  return { ...current, cells: nextCells };
}

export function computeCollageCellPxRects(
  collage: StudioCollageSpec,
  boxW: number,
  boxH: number,
  scale = 1
): { cell: StudioCollageCell; x: number; y: number; w: number; h: number }[] {
  const pad = Math.max(0, collage.padding * scale);
  const gap = Math.max(0, collage.gap * scale);
  const innerW = Math.max(8, boxW - pad * 2);
  const innerH = Math.max(8, boxH - pad * 2);

  return collage.cells.map((cell) => {
    const halfGap = gap / 2;
    const leftInset = cell.x > 0.001 ? halfGap : 0;
    const topInset = cell.y > 0.001 ? halfGap : 0;
    const rightInset = cell.x + cell.w < 0.999 ? halfGap : 0;
    const bottomInset = cell.y + cell.h < 0.999 ? halfGap : 0;

    const x = pad + cell.x * innerW + leftInset;
    const y = pad + cell.y * innerH + topInset;
    const w = Math.max(4, cell.w * innerW - leftInset - rightInset);
    const h = Math.max(4, cell.h * innerH - topInset - bottomInset);
    return { cell, x, y, w, h };
  });
}
