import { validatePageSize } from './studioPageSize';
import type { StudioProjectState } from './studioTypes';

export interface PortableStudioProjectFile {
  schema: 'pixelify.studio.project.v1';
  exportedAt: number;
  name: string;
  docMode?: 'auto' | null;
  formatId?: string | null;
  state: StudioProjectState;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Failed to encode media blob'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob | undefined> {
  if (!dataUrl.startsWith('data:')) return undefined;
  try {
    const res = await fetch(dataUrl);
    return await res.blob();
  } catch {
    return undefined;
  }
}

export async function exportStudioProjectJson(options: {
  name: string;
  state: StudioProjectState;
  docMode?: 'auto' | null;
  formatId?: string | null;
}): Promise<Blob> {
  const serializedPages = await Promise.all(
    options.state.pages.map(async (page) => ({
      ...page,
      layers: await Promise.all(
        page.layers.map(async (layer) => {
          const { blob, ...rest } = layer;
          let embeddedSrc = layer.src;
          if (blob) {
            try {
              embeddedSrc = await blobToDataUrl(blob);
            } catch {
              // Keep existing src fallback
            }
          }
          return {
            ...rest,
            src: embeddedSrc && !embeddedSrc.startsWith('blob:') ? embeddedSrc : undefined,
          };
        })
      ),
    }))
  );

  const payload: PortableStudioProjectFile = {
    schema: 'pixelify.studio.project.v1',
    exportedAt: Date.now(),
    name: options.name || 'Untitled design',
    docMode: options.docMode ?? null,
    formatId: options.formatId ?? null,
    state: {
      ...options.state,
      pages: serializedPages,
    },
  };

  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export async function parseStudioProjectJson(file: File): Promise<PortableStudioProjectFile> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<PortableStudioProjectFile>;
  if (
    parsed?.schema !== 'pixelify.studio.project.v1' ||
    !parsed.state ||
    !Array.isArray(parsed.state.pages) ||
    typeof parsed.state.width !== 'number' ||
    typeof parsed.state.height !== 'number'
  ) {
    throw new Error('Invalid Pixelify project file (.pixelify.json).');
  }

  const restoredPages = await Promise.all(
    parsed.state.pages.map(async (rawPage) => {
      // Additive per-page size fields (Task 10): keep them only when the
      // pair is a valid studio size, so old files parse unchanged and a
      // corrupt/hand-edited size falls back to the project size instead
      // of breaking every render of that page.
      const { width: pageWidth, height: pageHeight, unit: pageUnit, ...page } = rawPage;
      const keepPageSize =
        validatePageSize({ width: pageWidth, height: pageHeight }) &&
        (pageUnit === undefined || pageUnit === 'px');
      return {
      ...page,
      ...(keepPageSize
        ? { width: pageWidth, height: pageHeight, ...(pageUnit === 'px' ? { unit: 'px' as const } : {}) }
        : {}),
      layers: await Promise.all(
        (page.layers || []).map(async (layer) => {
          if (layer.kind === 'image' && layer.src?.startsWith('data:')) {
            const blob = await dataUrlToBlob(layer.src);
            if (blob) {
              return {
                ...layer,
                blob,
                src: URL.createObjectURL(blob),
              };
            }
          }
          return layer;
        })
      ),
      };
    })
  );

  return {
    schema: 'pixelify.studio.project.v1',
    exportedAt: parsed.exportedAt || Date.now(),
    name: parsed.name || file.name.replace(/\.pixelify\.json$|\.json$/i, '') || 'Imported design',
    docMode: parsed.docMode ?? null,
    formatId: parsed.formatId ?? null,
    state: {
      ...parsed.state,
      pages: restoredPages,
    },
  };
}
