/** Local, editable image projects, studio uploads, and custom fonts.
 * Image bytes and font binaries live in IndexedDB on this browser; only small
 * metadata and layer state are read while pickers are open. */

import type {
  StudioCustomFontRecord,
  StudioDocContent,
  StudioLayer,
  StudioPage,
  StudioProjectState,
  StudioUploadSummary,
} from './studioTypes';

const DB_NAME = 'pixelify-local-projects';
const DB_VERSION = 2;
const PROJECTS = 'projects';
const ASSETS = 'assets';
const STUDIO_UPLOADS = 'studio_uploads';
const STUDIO_FONTS = 'studio_fonts';

export const STUDIO_STORAGE_LABEL = 'Browser IndexedDB (pixelify-local-projects) on this device';

export interface LocalProjectSummary {
  id: string;
  name: string;
  sourceName: string;
  updatedAt: number;
  hasResult: boolean;
  signature?: string;
  width?: number;
  height?: number;
  pageCount?: number;
  layerCount?: number;
}

export interface LocalProjectPayload<T = unknown> extends LocalProjectSummary {
  source: Blob;
  result?: Blob;
  customBackground?: Blob;
  state: T;
}

export interface SaveProjectReceipt {
  id: string;
  name: string;
  updatedAt: number;
  byteSize: number;
  storageLocation: string;
}

export type LocalProjectKind = 'studio' | 'cutout' | 'user-template';

/**
 * Kind filter over a stored record's `state.editorType` discriminator.
 * 'user-template' is a stored field value only (Task 7, ruling R4) —
 * no new object store and no DB version bump. Legacy cutout records
 * without a studio editorType still match 'cutout'; user templates
 * never leak into studio/cutout lists.
 */
export function matchesLocalProjectKind(state: unknown, kind?: LocalProjectKind): boolean {
  if (!kind) return true;
  const editorType = (state as { editorType?: string } | null)?.editorType;
  if (kind === 'user-template') return editorType === 'user-template';
  if (kind === 'studio') return editorType === 'studio';
  return editorType !== 'studio' && editorType !== 'user-template';
}

interface ProjectRecord extends LocalProjectSummary {
  state: unknown;
}

interface AssetRecord {
  projectId: string;
  source: Blob;
  result?: Blob;
  customBackground?: Blob;
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !window.indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(ASSETS)) db.createObjectStore(ASSETS, { keyPath: 'projectId' });
      if (!db.objectStoreNames.contains(STUDIO_UPLOADS)) db.createObjectStore(STUDIO_UPLOADS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STUDIO_FONTS)) db.createObjectStore(STUDIO_FONTS, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Project storage failed.'));
    tx.onabort = () => reject(tx.error || new Error('Project storage was cancelled.'));
  });
}

export async function listLocalProjects(kind?: LocalProjectKind): Promise<LocalProjectSummary[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(PROJECTS, 'readonly');
    const records = await new Promise<ProjectRecord[]>((resolve, reject) => {
      const request = tx.objectStore(PROJECTS).getAll();
      request.onsuccess = () => resolve(request.result as ProjectRecord[]);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    return records
      .filter((record) => matchesLocalProjectKind(record.state, kind))
      .map(({ id, name, sourceName, updatedAt, hasResult, signature, width, height, pageCount, layerCount }) => ({
        id,
        name,
        sourceName,
        updatedAt,
        hasResult,
        signature,
        width,
        height,
        pageCount,
        layerCount,
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export async function findDuplicateStudioProject(
  name: string,
  signature: string,
  excludeId?: string | null
): Promise<LocalProjectSummary | null> {
  const projects = await listLocalProjects('studio');
  const normalizedName = name.trim().toLowerCase();
  return (
    projects.find(
      (project) =>
        project.id !== excludeId &&
        ((project.signature && project.signature === signature) ||
          (normalizedName && project.name.trim().toLowerCase() === normalizedName && project.signature === signature))
    ) || null
  );
}

export async function saveLocalProject<T>(project: LocalProjectPayload<T>): Promise<SaveProjectReceipt> {
  const db = await openDb();
  if (!db) throw new Error('This browser does not support local project storage.');
  try {
    const tx = db.transaction([PROJECTS, ASSETS], 'readwrite');
    tx.objectStore(PROJECTS).put({
      id: project.id,
      name: project.name,
      sourceName: project.sourceName,
      updatedAt: project.updatedAt,
      hasResult: Boolean(project.result),
      signature: project.signature,
      width: project.width,
      height: project.height,
      pageCount: project.pageCount,
      layerCount: project.layerCount,
      state: project.state,
    } satisfies ProjectRecord);
    tx.objectStore(ASSETS).put({
      projectId: project.id,
      source: project.source,
      result: project.result,
      customBackground: project.customBackground,
    } satisfies AssetRecord);
    await transactionDone(tx);
    const byteSize =
      (project.source?.size || 0) +
      (project.result?.size || 0) +
      (project.customBackground?.size || 0);
    return {
      id: project.id,
      name: project.name,
      updatedAt: project.updatedAt,
      byteSize,
      storageLocation: STUDIO_STORAGE_LABEL,
    };
  } finally {
    db.close();
  }
}

export async function readLocalProject<T = unknown>(id: string): Promise<LocalProjectPayload<T> | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction([PROJECTS, ASSETS], 'readonly');
    const metadataRequest = tx.objectStore(PROJECTS).get(id);
    const assetsRequest = tx.objectStore(ASSETS).get(id);
    const [metadata, assets] = await Promise.all([
      new Promise<ProjectRecord | undefined>((resolve, reject) => {
        metadataRequest.onsuccess = () => resolve(metadataRequest.result as ProjectRecord | undefined);
        metadataRequest.onerror = () => reject(metadataRequest.error);
      }),
      new Promise<AssetRecord | undefined>((resolve, reject) => {
        assetsRequest.onsuccess = () => resolve(assetsRequest.result as AssetRecord | undefined);
        assetsRequest.onerror = () => reject(assetsRequest.error);
      }),
    ]);
    await transactionDone(tx);
    if (!metadata || !assets) return null;
    return {
      ...metadata,
      source: assets.source,
      result: assets.result,
      customBackground: assets.customBackground,
      state: metadata.state as T,
    };
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function deleteLocalProject(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([PROJECTS, ASSETS], 'readwrite');
    tx.objectStore(PROJECTS).delete(id);
    tx.objectStore(ASSETS).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------------------
// User Templates (save-as-template, Task 7 — ruling R4: stored in the existing
// projects store under editorType 'user-template'; no DB version bump, no new
// asset pipeline. Page snapshots only: embedded layer Blobs are dropped and
// assets stay referenced by uploadId / durable src, exactly as today.)
// ---------------------------------------------------------------------------

export interface UserTemplateSnapshot {
  editorType: 'user-template';
  name: string;
  pages: StudioPage[];
  width: number;
  height: number;
  docMode?: 'auto' | null;
  docContent?: StudioDocContent;
  createdAt: number;
}

export type UserTemplateSourceState = Pick<
  StudioProjectState,
  'pages' | 'width' | 'height' | 'docMode' | 'docContent'
>;

function cloneTemplateValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      // fall through to JSON clone (snapshot layers are plain data by now)
    }
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function snapshotTemplateLayer(layer: StudioLayer): StudioLayer {
  const { blob: _droppedBlob, ...rest } = layer;
  const copy = cloneTemplateValue(rest) as StudioLayer;
  if (typeof copy.src === 'string' && copy.src.startsWith('blob:')) copy.src = undefined;
  if (typeof copy.originalSrc === 'string' && copy.originalSrc.startsWith('blob:')) copy.originalSrc = undefined;
  return copy;
}

/**
 * Builds the stored user-template snapshot from a project state:
 * deep-cloned pages with embedded `blob` bytes removed (assets are
 * referenced by `uploadId` / durable `src` as today) and dead
 * `blob:` object URLs stripped. The input state is never mutated.
 */
export function buildUserTemplateSnapshot(
  name: string,
  state: UserTemplateSourceState,
  createdAt: number = Date.now()
): UserTemplateSnapshot {
  if (!state?.pages?.length) {
    throw new Error('Save-as-template needs at least one page.');
  }
  return {
    editorType: 'user-template',
    name: name.trim() || 'Untitled template',
    pages: state.pages.map((page) => ({
      ...cloneTemplateValue(page),
      layers: page.layers.map((layer) => snapshotTemplateLayer(layer)),
    })),
    width: state.width,
    height: state.height,
    ...(state.docMode !== undefined ? { docMode: state.docMode } : {}),
    ...(state.docContent !== undefined ? { docContent: cloneTemplateValue(state.docContent) } : {}),
    createdAt,
  };
}

function newUserTemplateId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function saveAsUserTemplate(
  name: string,
  state: UserTemplateSourceState
): Promise<SaveProjectReceipt> {
  const snapshot = buildUserTemplateSnapshot(name, state);
  const firstImage = state.pages
    .flatMap((page) => page.layers)
    .find((layer) => layer.kind === 'image' && layer.blob);
  const layerCount = state.pages.reduce((total, page) => total + page.layers.length, 0);
  return saveLocalProject<UserTemplateSnapshot>({
    id: `user-template-${newUserTemplateId()}`,
    name: snapshot.name,
    sourceName: snapshot.name,
    updatedAt: snapshot.createdAt,
    hasResult: false,
    width: snapshot.width,
    height: snapshot.height,
    pageCount: snapshot.pages.length,
    layerCount,
    // saveLocalProject requires a source Blob; previews are not rendered
    // for templates (the snapshot pages are the payload), so reuse the
    // first image layer's blob when present, else an empty PNG blob.
    source: firstImage?.blob ?? new Blob([], { type: 'image/png' }),
    state: snapshot,
  });
}

export async function listUserTemplates(): Promise<LocalProjectSummary[]> {
  return listLocalProjects('user-template');
}

// ---------------------------------------------------------------------------
// Studio Uploads Library (persisted images reusable & deletable by the user)
// ---------------------------------------------------------------------------
export async function listStudioUploads(): Promise<StudioUploadSummary[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(STUDIO_UPLOADS, 'readonly');
    const records = await new Promise<StudioUploadSummary[]>((resolve, reject) => {
      const request = tx.objectStore(STUDIO_UPLOADS).getAll();
      request.onsuccess = () => resolve((request.result as StudioUploadSummary[]) || []);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    return records.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export async function saveStudioUpload(upload: StudioUploadSummary): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STUDIO_UPLOADS, 'readwrite');
    const { url: _unusedUrl, ...record } = upload;
    tx.objectStore(STUDIO_UPLOADS).put(record);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteStudioUpload(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STUDIO_UPLOADS, 'readwrite');
    tx.objectStore(STUDIO_UPLOADS).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------------------
// Studio Custom Fonts (persisted .ttf/.otf/.woff/.woff2, deletable by user)
// ---------------------------------------------------------------------------
export async function listStudioFonts(): Promise<StudioCustomFontRecord[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(STUDIO_FONTS, 'readonly');
    const records = await new Promise<StudioCustomFontRecord[]>((resolve, reject) => {
      const request = tx.objectStore(STUDIO_FONTS).getAll();
      request.onsuccess = () => resolve((request.result as StudioCustomFontRecord[]) || []);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    return records.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export async function saveStudioFont(font: StudioCustomFontRecord): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STUDIO_FONTS, 'readwrite');
    tx.objectStore(STUDIO_FONTS).put(font);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteStudioFont(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STUDIO_FONTS, 'readwrite');
    tx.objectStore(STUDIO_FONTS).delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}
