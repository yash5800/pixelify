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
const DB_VERSION = 3;
const PROJECTS = 'projects';
const ASSETS = 'assets';
const FOLDERS = 'folders';
const VERSIONS = 'versions';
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
  folderId?: string | null;
  starred?: boolean;
  trashedAt?: number | null;
}

export interface StudioFolder {
  id: string;
  name: string;
  parentId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface StudioProjectVersion {
  id: string;
  projectId: string;
  label: string;
  /** New snapshots: structured-clone-native state stored directly by
   *  IndexedDB (may contain Blobs). Preferred over `stateJson`. */
  state?: StudioProjectState;
  /** Legacy snapshots (Task 16 dev usage): exported-project JSON string.
   *  Read defensively via resolveVersionState / the legacy parse path. */
  stateJson?: string;
  /** Estimated stored size in bytes at save time (see estimateVersionBytes). */
  bytes?: number;
  createdAt: number;
  manual: boolean;
}

export interface LocalProjectOrgFilter {
  folderId?: string | null;
  starredOnly?: boolean;
  includeTrashed?: boolean;
  trashedOnly?: boolean;
}

export const VERSION_CAP = 30;
/**
 * Total version-snapshot byte budget per design (final-fix Item 4): 25 MiB.
 * Photo-heavy snapshots (data URLs / Blobs) otherwise accumulate to hundreds
 * of MB across 30 slots and starve the main project save. Autos are pruned
 * oldest-first under this cap; manuals are never pruned by the guard.
 */
export const VERSION_BYTE_CAP = 25 * 1024 * 1024;
export const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

type OrgFields = { folderId?: string | null; starred?: boolean; trashedAt?: number | null };

/**
 * v2 -> v3 record migration (pure): organisation fields default on read
 * (`folderId: null`, `starred: false`, `trashedAt: null`) without touching
 * `state` — layers stay byte-identical, so a v2 project opens and renders
 * exactly as before (Review Focus #1). Idempotent; input never mutated.
 */
export function migrateProjectRecord<T extends OrgFields>(rec: T): T & Required<OrgFields> {
  return {
    ...rec,
    folderId: rec.folderId ?? null,
    starred: rec.starred ?? false,
    trashedAt: rec.trashedAt ?? null,
  };
}

/** True when a trashed record has passed the 30-day retention window. */
export function isTrashExpired(trashedAt: number | null | undefined, now: number = Date.now()): boolean {
  return trashedAt != null && now - trashedAt >= TRASH_RETENTION_MS;
}

/**
 * Pure version prune: cap the total at `cap` (default 30/design). Manual
 * versions are always kept; auto versions fill the remaining slots newest
 * first and the oldest autos are dropped. Survivors newest-first.
 */
export function pruneVersions<T extends { createdAt: number; manual: boolean }>(versions: T[], cap = VERSION_CAP): T[] {
  const sorted = [...versions].sort((a, b) => b.createdAt - a.createdAt);
  if (sorted.length <= cap) return sorted;
  const manuals = sorted.filter((v) => v.manual);
  const autos = sorted.filter((v) => !v.manual);
  const kept = [...manuals, ...autos.slice(0, Math.max(0, cap - manuals.length))];
  return kept.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Estimated serialized size (final-fix Item 4, measured method): strings via
 * TextEncoder UTF-8 byte length (data URLs counted at full length), Blobs via
 * `.size`, arrays/objects by summing children (+2 brackets, +key+quotes per
 * entry), other primitives via String(value) length. A conservative proxy
 * for the IndexedDB payload — exact IDB overhead varies by engine.
 */
export function estimateVersionBytes(value: unknown): number {
  if (value === undefined) return 0;
  if (value === null) return 4;
  if (typeof value === 'string') return new TextEncoder().encode(value).length;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).length;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value.size;
  if (Array.isArray(value)) {
    return 2 + value.reduce((sum, item) => sum + estimateVersionBytes(item) + 1, 0);
  }
  if (typeof value === 'object') {
    return (
      2 +
      Object.entries(value as Record<string, unknown>).reduce(
        (sum, [key, entry]) => sum + estimateVersionBytes(key) + 2 + estimateVersionBytes(entry) + 1,
        0
      )
    );
  }
  return String(value).length;
}

/** Stored/requested size of a version: recorded `bytes` wins, else estimate. */
export function versionByteSize(version: Pick<StudioProjectVersion, 'state' | 'stateJson' | 'bytes'>): number {
  if (typeof version.bytes === 'number' && Number.isFinite(version.bytes) && version.bytes >= 0) {
    return version.bytes;
  }
  return estimateVersionBytes(version.state ?? version.stateJson ?? '');
}

/**
 * Pure byte-cap prune selection: oldest AUTO versions first until
 * (total - pruned + incoming) <= capBytes or no autos remain. Manuals are
 * never selected. Returns pruned versions oldest-first; input unmutated.
 */
export function selectAutoVersionsToPruneForBytes<T extends { createdAt: number; manual: boolean }>(
  versions: readonly T[],
  incomingBytes: number,
  capBytes: number = VERSION_BYTE_CAP,
  sizeOf: (version: T) => number = (version) => versionByteSize(version as unknown as StudioProjectVersion)
): T[] {
  let total = versions.reduce((sum, version) => sum + sizeOf(version), 0);
  const autosOldestFirst = versions
    .filter((version) => !version.manual)
    .sort((a, b) => a.createdAt - b.createdAt);
  const prune: T[] = [];
  for (const auto of autosOldestFirst) {
    if (total + incomingBytes <= capBytes) break;
    prune.push(auto);
    total -= sizeOf(auto);
  }
  return prune;
}

/**
 * Pure snapshot-state resolution: a deep clone of an object snapshot, or a
 * defensively parsed legacy string (portable file unwraps `.state`, raw
 * state used as-is). Null when neither shape yields pages. Note: legacy
 * string snapshots keep data: srcs — callers needing Blob rehydration use
 * the parseStudioProjectJson path instead (StudioEditor restore).
 */
export function resolveVersionState(
  version: Pick<StudioProjectVersion, 'state' | 'stateJson'>
): StudioProjectState | null {
  const asState = (candidate: unknown): StudioProjectState | null => {
    if (!candidate || typeof candidate !== 'object') return null;
    const record = candidate as { pages?: unknown; state?: unknown };
    if (Array.isArray(record.pages)) return candidate as StudioProjectState;
    if (record.state && typeof record.state === 'object') return asState(record.state);
    return null;
  };
  if (version.state) {
    const found = asState(version.state);
    if (found) {
      return cloneTemplateValue(found);
    }
  }
  if (typeof version.stateJson === 'string' && version.stateJson) {
    try {
      const parsed = asState(JSON.parse(version.stateJson));
      return parsed ? cloneTemplateValue(parsed) : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Pure deleteFolder semantics: projects filed in `folderId` become
 * unfiled (`folderId: null`); the projects themselves are never removed
 * and other fields/state stay untouched.
 */
export function unfileProjectsFromFolder<T extends OrgFields>(records: T[], folderId: string): T[] {
  return records.map((rec) => {
    const migrated = migrateProjectRecord(rec);
    return (migrated.folderId === folderId ? { ...migrated, folderId: null } : migrated) as T;
  });
}

/** Organisation filter over a (migrated) record; trashed hidden by default. */
export function matchesProjectOrgFilter(rec: OrgFields, filter?: LocalProjectOrgFilter): boolean {
  if (!filter) return rec.trashedAt == null;
  const trashed = rec.trashedAt != null;
  if (filter.trashedOnly) {
    if (!trashed) return false;
  } else if (!filter.includeTrashed && trashed) {
    return false;
  }
  if (filter.starredOnly && !rec.starred) return false;
  if (filter.folderId !== undefined && (rec.folderId ?? null) !== filter.folderId) return false;
  return true;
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
      // v3 (additive only): folders + versions stores; existing stores and
      // their records are never deleted or rewritten by the upgrade.
      if (!db.objectStoreNames.contains(FOLDERS)) db.createObjectStore(FOLDERS, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(VERSIONS)) db.createObjectStore(VERSIONS, { keyPath: 'id' });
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

export async function listLocalProjects(
  kind?: LocalProjectKind,
  filter?: LocalProjectOrgFilter
): Promise<LocalProjectSummary[]> {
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
      .map((record) => migrateProjectRecord(record))
      .filter((record) => matchesLocalProjectKind(record.state, kind) && matchesProjectOrgFilter(record, filter))
      .map(({ id, name, sourceName, updatedAt, hasResult, signature, width, height, pageCount, layerCount, folderId, starred, trashedAt }) => ({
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
        folderId,
        starred,
        trashedAt,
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

async function getStoredProjectRecord(id: string): Promise<ProjectRecord | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const tx = db.transaction(PROJECTS, 'readonly');
    const record = await new Promise<ProjectRecord | undefined>((resolve, reject) => {
      const request = tx.objectStore(PROJECTS).get(id);
      request.onsuccess = () => resolve(request.result as ProjectRecord | undefined);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    return record ? migrateProjectRecord(record) : null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function saveLocalProject<T>(project: LocalProjectPayload<T>): Promise<SaveProjectReceipt> {
  const db = await openDb();
  if (!db) throw new Error('This browser does not support local project storage.');
  // Preserve organisation fields across ordinary saves unless the caller
  // explicitly supplies them (a canvas save must not unfile/unstar/trash).
  const existing = project.folderId === undefined && project.starred === undefined && project.trashedAt === undefined
    ? await getStoredProjectRecord(project.id)
    : null;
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
      folderId: project.folderId ?? existing?.folderId ?? null,
      starred: project.starred ?? existing?.starred ?? false,
      trashedAt: project.trashedAt ?? existing?.trashedAt ?? null,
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
      ...migrateProjectRecord(metadata),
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
    const stores = db.objectStoreNames.contains(VERSIONS) ? [PROJECTS, ASSETS, VERSIONS] : [PROJECTS, ASSETS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(PROJECTS).delete(id);
    tx.objectStore(ASSETS).delete(id);
    if (stores.includes(VERSIONS)) {
      const request = tx.objectStore(VERSIONS).getAll();
      request.onsuccess = () => {
        for (const version of (request.result as StudioProjectVersion[]) || []) {
          if (version.projectId === id) tx.objectStore(VERSIONS).delete(version.id);
        }
      };
    }
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

// ---------------------------------------------------------------------------
// Project Organisation (Task 16, IndexedDB v3): folders, star, trash,
// versions. Deleting a folder unfiles its projects (never deletes them);
// trashing keeps the record restorable for 30 days; versions cap at
// VERSION_CAP per design with manual snapshots preserved.
// ---------------------------------------------------------------------------

function newStorageId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function getAllFromStore<T>(store: string): Promise<T[]> {
  const db = await openDb();
  if (!db) return [];
  try {
    const tx = db.transaction(store, 'readonly');
    const records = await new Promise<T[]>((resolve, reject) => {
      const request = tx.objectStore(store).getAll();
      request.onsuccess = () => resolve((request.result as T[]) || []);
      request.onerror = () => reject(request.error);
    });
    await transactionDone(tx);
    return records;
  } catch {
    return [];
  } finally {
    db.close();
  }
}

async function patchProjectRecord(id: string, patch: Partial<OrgFields>): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(PROJECTS, 'readwrite');
    const store = tx.objectStore(PROJECTS);
    const request = store.get(id);
    request.onsuccess = () => {
      const record = request.result as ProjectRecord | undefined;
      if (record) store.put({ ...migrateProjectRecord(record), ...patch });
    };
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function listFolders(): Promise<StudioFolder[]> {
  const folders = await getAllFromStore<StudioFolder>(FOLDERS);
  return folders.sort((a, b) => a.name.localeCompare(b.name) || a.createdAt - b.createdAt);
}

export async function createFolder(name: string, parentId?: string): Promise<StudioFolder> {
  const clean = name.trim();
  if (!clean) throw new Error('Folder name is required.');
  const now = Date.now();
  const folder: StudioFolder = {
    id: `folder-${newStorageId()}`,
    name: clean,
    ...(parentId ? { parentId } : {}),
    createdAt: now,
    updatedAt: now,
  };
  const db = await openDb();
  if (!db) throw new Error('This browser does not support local project storage.');
  try {
    const tx = db.transaction(FOLDERS, 'readwrite');
    tx.objectStore(FOLDERS).put(folder);
    await transactionDone(tx);
  } finally {
    db.close();
  }
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const clean = name.trim();
  if (!clean) throw new Error('Folder name is required.');
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(FOLDERS, 'readwrite');
    const store = tx.objectStore(FOLDERS);
    const request = store.get(id);
    request.onsuccess = () => {
      const folder = request.result as StudioFolder | undefined;
      if (folder) store.put({ ...folder, name: clean, updatedAt: Date.now() });
    };
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteFolder(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction([FOLDERS, PROJECTS], 'readwrite');
    const folderStore = tx.objectStore(FOLDERS);
    const projectStore = tx.objectStore(PROJECTS);
    const foldersRequest = folderStore.getAll();
    const projectsRequest = projectStore.getAll();
    const [folders, projects] = await Promise.all([
      new Promise<StudioFolder[]>((resolve, reject) => {
        foldersRequest.onsuccess = () => resolve((foldersRequest.result as StudioFolder[]) || []);
        foldersRequest.onerror = () => reject(foldersRequest.error);
      }),
      new Promise<ProjectRecord[]>((resolve, reject) => {
        projectsRequest.onsuccess = () => resolve((projectsRequest.result as ProjectRecord[]) || []);
        projectsRequest.onerror = () => reject(projectsRequest.error);
      }),
    ]);
    const deleted = folders.find((f) => f.id === id);
    for (const record of unfileProjectsFromFolder(projects.map((r) => migrateProjectRecord(r)), id)) {
      if (record.folderId === null) {
        const original = projects.find((p) => p.id === record.id);
        if (original && original.folderId === id) projectStore.put(record);
      }
    }
    // Child folders are promoted to the deleted folder's parent (never deleted).
    for (const folder of folders) {
      if (folder.parentId === id) {
        folderStore.put(deleted?.parentId ? { ...folder, parentId: deleted.parentId, updatedAt: Date.now() } : { ...folder, parentId: undefined, updatedAt: Date.now() });
      }
    }
    folderStore.delete(id);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function moveProjectToFolder(id: string, folderId: string | null): Promise<void> {
  await patchProjectRecord(id, { folderId });
}

export async function setProjectStarred(id: string, starred: boolean): Promise<void> {
  await patchProjectRecord(id, { starred });
}

export async function trashProject(id: string): Promise<void> {
  await patchProjectRecord(id, { trashedAt: Date.now() });
}

export async function restoreProject(id: string): Promise<void> {
  await patchProjectRecord(id, { trashedAt: null });
}

/** Permanent removal: project, its assets and all of its versions. */
export async function purgeProject(id: string): Promise<void> {
  await deleteLocalProject(id);
}

/** Permanently removes trash older than the 30-day retention window. */
export async function purgeExpiredTrash(now: number = Date.now()): Promise<number> {
  const records = await getAllFromStore<ProjectRecord>(PROJECTS);
  const expired = records.filter((r) => isTrashExpired(migrateProjectRecord(r).trashedAt, now));
  for (const record of expired) await deleteLocalProject(record.id);
  return expired.length;
}

export async function listVersions(projectId: string): Promise<StudioProjectVersion[]> {
  const versions = await getAllFromStore<StudioProjectVersion>(VERSIONS);
  return versions
    .filter((v) => v.projectId === projectId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveVersion(
  projectId: string,
  label: string,
  state: StudioProjectState | string,
  options?: { manual?: boolean; id?: string; createdAt?: number }
): Promise<StudioProjectVersion> {
  // Clone synchronously (before any await) so later live-state edits cannot
  // leak into this snapshot. Object snapshots store natively in IndexedDB;
  // the legacy string form is kept only for defensive compatibility.
  const storedState =
    typeof state === 'string' ? undefined : cloneTemplateValue(state) as StudioProjectState;
  const storedJson = typeof state === 'string' ? state : undefined;
  const bytes = estimateVersionBytes(storedState ?? storedJson ?? '');
  const version: StudioProjectVersion = {
    id: options?.id || `version-${newStorageId()}`,
    projectId,
    label: label.trim() || 'Untitled snapshot',
    ...(storedState ? { state: storedState } : {}),
    ...(storedJson !== undefined ? { stateJson: storedJson } : {}),
    bytes,
    createdAt: options?.createdAt ?? Date.now(),
    manual: options?.manual ?? false,
  };
  // Byte guard (best-effort, before the put frees quota first): prune
  // oldest autos until total + incoming <= VERSION_BYTE_CAP. Manuals are
  // never pruned; if manuals alone exceed the cap the save still succeeds
  // and concern is reported via console.warn.
  try {
    const existing = await listVersions(projectId);
    const pruneIds = selectAutoVersionsToPruneForBytes(existing, bytes).map((v) => v.id);
    const prunedBytes = existing
      .filter((v) => pruneIds.includes(v.id))
      .reduce((sum, v) => sum + versionByteSize(v), 0);
    const totalAfter = existing.reduce((sum, v) => sum + versionByteSize(v), 0) - prunedBytes + bytes;
    if (totalAfter > VERSION_BYTE_CAP) {
      // eslint-disable-next-line no-console
      console.warn(
        `Version snapshots for ${projectId} exceed the ${VERSION_BYTE_CAP}-byte budget (${totalAfter} bytes); manual snapshots are preserved — consider deleting some.`
      );
    }
    if (pruneIds.length) {
      const pruneDb = await openDb();
      if (pruneDb) {
        try {
          const tx = pruneDb.transaction(VERSIONS, 'readwrite');
          for (const id of pruneIds) tx.objectStore(VERSIONS).delete(id);
          await transactionDone(tx);
        } finally {
          pruneDb.close();
        }
      }
    }
  } catch {
    // Guard is best-effort; the snapshot put below may still succeed.
  }
  const db = await openDb();
  if (!db) throw new Error('This browser does not support local project storage.');
  try {
    const tx = db.transaction(VERSIONS, 'readwrite');
    tx.objectStore(VERSIONS).put(version);
    await transactionDone(tx);
  } finally {
    db.close();
  }
  // Auto-prune oldest autos beyond the cap; manuals always kept.
  const all = await listVersions(projectId);
  const keptIds = new Set(pruneVersions(all).map((v) => v.id));
  const pruned = all.filter((v) => !keptIds.has(v.id));
  if (pruned.length) {
    const pruneDb = await openDb();
    if (pruneDb) {
      try {
        const tx = pruneDb.transaction(VERSIONS, 'readwrite');
        for (const old of pruned) tx.objectStore(VERSIONS).delete(old.id);
        await transactionDone(tx);
      } finally {
        pruneDb.close();
      }
    }
  }
  return version;
}

export async function deleteVersion(id: string): Promise<void> {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(VERSIONS, 'readwrite');
    tx.objectStore(VERSIONS).delete(id);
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

/**
 * Working pages for applying a stored user template (Item 2): a deep
 * clone of the snapshot pages (the stored snapshot is never mutated or
 * aliased), with image layers rehydrated from the uploads library by
 * `uploadId` when that upload is still present. Layers whose snapshot
 * entry has no durable source (blob-only images, whose blob bytes and
 * `blob:` URLs were stripped at save time) stay blank — the save dialog
 * discloses this; no asset pipeline is invented here.
 */
export function buildUserTemplateWorkingPages(
  snapshot: UserTemplateSnapshot,
  uploads: readonly Pick<StudioUploadSummary, 'id' | 'url' | 'blob'>[] = []
): StudioPage[] {
  if (!snapshot?.pages?.length) {
    throw new Error('This template has no pages to apply.');
  }
  const uploadById = new Map(uploads.map((upload) => [upload.id, upload]));
  const pages = cloneTemplateValue(snapshot.pages) as StudioPage[];
  return pages.map((page) => ({
    ...page,
    layers: page.layers.map((layer) => {
      if (!layer.uploadId) return layer;
      const upload = uploadById.get(layer.uploadId);
      if (!upload) return layer;
      return {
        ...layer,
        src: upload.url ?? layer.src,
        blob: upload.blob,
      };
    }),
  }));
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
