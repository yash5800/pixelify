export interface UploadFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface UploadMetaEntry {
  starred?: boolean;
  folderId?: string | null;
}

export type UploadMetaMap = Record<string, UploadMetaEntry>;

const UPLOAD_META_KEY = 'pixelify.studio.upload_meta.v1';
const UPLOAD_FOLDERS_KEY = 'pixelify.studio.upload_folders.v1';

export function loadUploadMeta(): UploadMetaMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(UPLOAD_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as UploadMetaMap) : {};
  } catch {
    return {};
  }
}

export function saveUploadMeta(meta: UploadMetaMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UPLOAD_META_KEY, JSON.stringify(meta));
  } catch {
    /* ignore storage errors */
  }
}

export function loadUploadFolders(): UploadFolder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(UPLOAD_FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UploadFolder[]) : [];
  } catch {
    return [];
  }
}

export function saveUploadFolders(folders: UploadFolder[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(UPLOAD_FOLDERS_KEY, JSON.stringify(folders));
  } catch {
    /* ignore storage errors */
  }
}

export function createUploadFolderRecord(name: string): UploadFolder {
  return {
    id: `uf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim().slice(0, 40) || 'New Folder',
    createdAt: Date.now(),
  };
}
