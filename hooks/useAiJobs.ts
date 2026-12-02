'use client';

import { useCallback, useSyncExternalStore } from 'react';
import {
  loadSourceImage,
  releaseSource,
  validateImageFile,
  type SourceImage,
} from '../utils/ai/image';

export type AiJobStatus = 'idle' | 'processing' | 'completed' | 'error';

export interface AiJob<TResult, TSettings> {
  id: string;
  source: SourceImage;
  settings: TSettings;
  result: TResult | null;
  status: AiJobStatus;
  progress: number;
  progressText: string;
  error: string | null;
  errorCode?: string | null;
}

export interface AddAiFilesResult {
  added: number;
  /** Ids of the jobs created by this call, in file order. */
  ids: string[];
  errors: string[];
}

type JobPatch<TResult, TSettings> = Partial<
  Omit<AiJob<TResult, TSettings>, 'id' | 'source'>
>;

interface UseAiJobsOptions<TSettings> {
  /** Stable id so the open images survive route changes, one per tool. */
  storeKey: string;
  maxSide: number;
  maxFileMB: number;
  createSettings: () => TSettings;
}

interface AiJobsStore {
  jobs: AiJob<any, any>[];
  selectedId: string | null;
  loading: boolean;
  version: number;
  listeners: Set<() => void>;
  maxSide: number;
  maxFileMB: number;
  createSettings: () => unknown;
}

let jobCounter = 0;

function nextJobId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `ai-job-${crypto.randomUUID()}`;
  }
  jobCounter += 1;
  return `ai-job-${Date.now()}-${jobCounter}`;
}

/**
 * Module-level stores keyed by tool. The workspaces unmount on route changes,
 * but their images (and finished canvases) must stay alive like the BG Remover
 * jobs do, so ownership lives here instead of in component state. Page reloads
 * still start clean; the browser reclaims the object URLs with the document.
 */
const stores = new Map<string, AiJobsStore>();

function getStore(
  key: string,
  options: Pick<UseAiJobsOptions<unknown>, 'maxSide' | 'maxFileMB' | 'createSettings'>
): AiJobsStore {
  let store = stores.get(key);
  if (!store) {
    store = {
      jobs: [],
      selectedId: null,
      loading: false,
      version: 0,
      listeners: new Set(),
      maxSide: options.maxSide,
      maxFileMB: options.maxFileMB,
      createSettings: options.createSettings,
    };
    stores.set(key, store);
  }
  store.maxSide = options.maxSide;
  store.maxFileMB = options.maxFileMB;
  store.createSettings = options.createSettings;
  return store;
}

function emit(store: AiJobsStore) {
  store.version += 1;
  for (const listener of store.listeners) listener();
}

/**
 * Owns the uploaded images for a tool workspace: decoding, per-image settings
 * and status, selection, removal and object-URL cleanup. Jobs live in a shared
 * store so switching pages and coming back keeps every image and result.
 * Inference itself stays in the tool component so each pipeline keeps its own
 * guardrails.
 */
export function useAiJobs<TResult, TSettings>({
  storeKey,
  maxSide,
  maxFileMB,
  createSettings,
}: UseAiJobsOptions<TSettings>) {
  const store = getStore(storeKey, { maxSide, maxFileMB, createSettings });

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      store.listeners.add(onStoreChange);
      return () => {
        store.listeners.delete(onStoreChange);
      };
    },
    [store]
  );
  const getSnapshot = useCallback(() => store.version, [store]);
  const getServerSnapshot = useCallback(() => 0, []);

  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const jobs = store.jobs as AiJob<TResult, TSettings>[];
  const selectedId = jobs.some((job) => job.id === store.selectedId)
    ? store.selectedId
    : (jobs[0]?.id ?? null);

  const addFiles = useCallback(
    async (input: FileList | File[]): Promise<AddAiFilesResult> => {
      const files = Array.from(input);
      if (files.length === 0) return { added: 0, ids: [], errors: [] };

      store.loading = true;
      emit(store);

      const errors: string[] = [];
      const created: AiJob<TResult, TSettings>[] = [];

      for (const file of files) {
        const validation = validateImageFile(file, store.maxFileMB);
        if (validation) {
          errors.push(`${file.name}: ${validation}`);
          continue;
        }
        try {
          const source = await loadSourceImage(file, store.maxSide);
          created.push({
            id: nextJobId(),
            source,
            settings: store.createSettings() as TSettings,
            result: null,
            status: 'idle',
            progress: 0,
            progressText: '',
            error: null,
            errorCode: null,
          });
        } catch {
          errors.push(`${file.name}: Could not read that image.`);
        }
      }

      if (created.length > 0) {
        store.jobs = [...store.jobs, ...created];
        store.selectedId = store.selectedId ?? created[0].id;
      }
      store.loading = false;
      emit(store);
      return { added: created.length, ids: created.map((job) => job.id), errors };
    },
    [store]
  );

  const updateJob = useCallback(
    (
      id: string,
      patch:
        | JobPatch<TResult, TSettings>
        | ((job: AiJob<TResult, TSettings>) => JobPatch<TResult, TSettings>)
    ) => {
      let changed = false;
      store.jobs = store.jobs.map((job) => {
        if (job.id !== id) return job;
        changed = true;
        const next =
          typeof patch === 'function' ? patch(job) : patch;
        return { ...job, ...next };
      });
      if (changed) emit(store);
    },
    [store]
  );

  const removeJob = useCallback(
    (id: string) => {
      const match = store.jobs.find((job) => job.id === id);
      if (!match) return;
      releaseSource(match.source);
      store.jobs = store.jobs.filter((job) => job.id !== id);
      if (store.selectedId === id) {
        store.selectedId = store.jobs[0]?.id ?? null;
      }
      emit(store);
    },
    [store]
  );

  const clearJobs = useCallback(() => {
    store.jobs.forEach((job) => releaseSource(job.source));
    store.jobs = [];
    store.selectedId = null;
    emit(store);
  }, [store]);

  return {
    jobs,
    selectedId,
    activeJob:
      jobs.find((job) => job.id === selectedId) ?? jobs[0] ?? null,
    loading: store.loading,
    addFiles,
    updateJob,
    removeJob,
    clearJobs,
    selectJob: useCallback(
      (id: string | null) => {
        store.selectedId = id;
        emit(store);
      },
      [store]
    ),
  };
}
