import type { ModelDownloadItem, ModelDownloadStatus } from '../types';

export type { ModelDownloadItem, ModelDownloadStatus } from '../types';

export type ModelDownloadPriority = 'user' | 'page' | 'background';

export interface ModelDownloadRequest {
  id: string;
  name: string;
  priority: ModelDownloadPriority;
  pause: () => Promise<void> | void;
  resume: () => void;
  signal?: AbortSignal;
  cancel?: () => void;
}

export interface ModelDownloadLease {
  id: string;
  release: () => void;
}

export interface ModelDownloadSnapshot {
  version: number;
  items: ModelDownloadItem[];
}

const PRIORITY_RANK: Record<ModelDownloadPriority, number> = {
  user: 3,
  page: 2,
  background: 1,
};

/** How long a preemption waits for the paused transfer to unwind. */
const PAUSE_TIMEOUT_MS = 5_000;

interface DeferredGrant {
  promise: Promise<ModelDownloadLease>;
  resolve: (lease: ModelDownloadLease) => void;
  reject: (reason: unknown) => void;
  settled: boolean;
}

interface Job {
  request: ModelDownloadRequest;
  status: ModelDownloadStatus;
  loaded: number;
  total: number;
  visible: boolean;
  queuedAt: number;
  pausedAt: number;
  grant: DeferredGrant;
  /** Present when a paused job is re-acquired and must wait for activation. */
  activation: DeferredGrant | null;
  lease: ModelDownloadLease;
  signalHandler: (() => void) | null;
  removed: boolean;
}

function createGrant(): DeferredGrant {
  let resolve!: (lease: ModelDownloadLease) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<ModelDownloadLease>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  // A queued grant may be cancelled before any caller awaits it.
  promise.catch(() => {});
  return { promise, resolve, reject, settled: false };
}

function settleGrant(grant: DeferredGrant, lease: ModelDownloadLease): void {
  if (grant.settled) return;
  grant.settled = true;
  grant.resolve(lease);
}

function rejectGrant(grant: DeferredGrant, reason: unknown): void {
  if (grant.settled) return;
  grant.settled = true;
  grant.reject(reason);
}

function canPreempt(incoming: ModelDownloadPriority, active: ModelDownloadPriority): boolean {
  if (PRIORITY_RANK[incoming] > PRIORITY_RANK[active]) return true;
  // A newer explicit user action wins over an older one.
  return incoming === 'user' && active === 'user';
}

function isPausedBeforeQueued(a: Job, b: Job): boolean {
  if (PRIORITY_RANK[a.request.priority] !== PRIORITY_RANK[b.request.priority]) {
    return PRIORITY_RANK[a.request.priority] > PRIORITY_RANK[b.request.priority];
  }
  if ((a.status === 'paused') !== (b.status === 'paused')) {
    return a.status === 'paused';
  }
  const aTime = a.status === 'paused' ? a.pausedAt : a.queuedAt;
  const bTime = b.status === 'paused' ? b.pausedAt : b.queuedAt;
  return aTime > bTime;
}

/**
 * One model-transfer slot shared by every download path in the tab.
 *
 * The scheduler owns ordering only. Each job provides its own pause/resume
 * callbacks, so the transfer implementation (worker, service, page) keeps its
 * fetch loop and cache behavior.
 */
export class ModelDownloadScheduler {
  private readonly jobs = new Map<string, Job>();
  private active: Job | null = null;
  private readonly queue: Array<() => void | Promise<void>> = [];
  private draining = false;
  private preempting = false;
  private version = 0;
  private cachedSnapshot: ModelDownloadSnapshot | null = null;
  private cachedVersion = -1;
  private readonly listeners = new Set<() => void>();

  public acquireModelDownload(request: ModelDownloadRequest): Promise<ModelDownloadLease> {
    const existing = this.jobs.get(request.id);
    if (existing) {
      existing.request.name = request.name;
      if (PRIORITY_RANK[request.priority] > PRIORITY_RANK[existing.request.priority]) {
        existing.request.priority = request.priority;
      }
      if (existing.status === 'active') {
        return Promise.resolve(existing.lease);
      }
      if (existing.status === 'queued') {
        this.enqueue(() => this.reconsider(existing));
        return existing.grant.promise;
      }
      const activation = existing.activation ?? createGrant();
      existing.activation = activation;
      this.enqueue(() => this.reconsider(existing));
      return activation.promise;
    }

    const job = this.createJob(request);
    this.jobs.set(job.request.id, job);
    this.attachSignal(job);
    this.enqueue(() => this.reconsider(job));
    return job.grant.promise;
  }

  public promoteModelDownload(id: string, priority: ModelDownloadPriority): void {
    const job = this.jobs.get(id);
    if (!job) return;
    if (PRIORITY_RANK[priority] <= PRIORITY_RANK[job.request.priority]) return;
    job.request.priority = priority;
    this.bump();
    this.enqueue(() => this.reconsider(job));
  }

  public reportModelDownloadProgress(id: string, loaded: number, total: number): void {
    // Progress is reported from inside fetch loops; keep it synchronous so the
    // Navbar sees every batch instead of waiting behind the scheduling queue.
    const job = this.jobs.get(id);
    if (!job) return;

    const nextLoaded = Math.max(0, Number.isFinite(loaded) ? loaded : 0);
    const nextTotal = Math.max(0, Number.isFinite(total) ? total : 0);
    job.loaded = nextLoaded;
    job.total = nextTotal;
    if (nextLoaded > 0 && nextTotal > 0 && nextLoaded < nextTotal) {
      job.visible = true;
    }

    if (nextTotal > 0 && nextLoaded >= nextTotal) {
      if (this.active === job) this.active = null;
      this.removeJob(job);
      if (!this.preempting) this.pump();
    }
    this.bump();
  }

  public releaseModelDownload(id: string): void {
    // Capture the job now: a queued release must not land on a replacement
    // job acquired under the same id before the queue drains.
    const captured = this.jobs.get(id);
    this.enqueue(() => {
      const job = captured;
      if (!job || this.jobs.get(id) !== job) return;
      if (job.status === 'queued') {
        rejectGrant(job.grant, new DOMException('Download released.', 'AbortError'));
      }
      if (this.active === job) this.active = null;
      this.removeJob(job);
      this.pump();
      this.bump();
    });
  }

  public cancelModelDownload(id: string): void {
    // Capture the job now: switchModel() queues cancels and immediately
    // re-acquires under the same id in the same tick, so a queued cancel
    // must only ever cancel the job that existed when it was requested —
    // never the replacement acquired before the queue drains.
    const captured = this.jobs.get(id);
    this.enqueue(() => {
      if (!captured || this.jobs.get(id) !== captured) return;
      this.cancelJobById(id, new DOMException('Download cancelled.', 'AbortError'));
    });
  }

  public cancelAllModelDownloads(): void {
    const captured = [...this.jobs.values()];
    this.enqueue(() => {
      for (const job of captured) {
        if (this.jobs.get(job.request.id) !== job) continue;
        this.cancelJob(job, new DOMException('Download cancelled.', 'AbortError'));
      }
      this.bump();
    });
  }

  public getSnapshot(): ModelDownloadSnapshot {
    if (this.cachedSnapshot && this.cachedVersion === this.version) {
      return this.cachedSnapshot;
    }
    const items: ModelDownloadItem[] = [];
    for (const job of this.jobs.values()) {
      if (job.status === 'paused' || (job.status === 'active' && job.visible)) {
        items.push({
          id: job.request.id,
          name: job.request.name,
          progress:
            job.total > 0
              ? Math.min(100, Math.max(0, Math.round((job.loaded / job.total) * 100)))
              : 0,
          status: job.status,
        });
      }
    }
    this.cachedSnapshot = { version: this.version, items };
    this.cachedVersion = this.version;
    return this.cachedSnapshot;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private createJob(request: ModelDownloadRequest): Job {
    const job: Job = {
      request: { ...request },
      status: 'queued',
      loaded: 0,
      total: 0,
      visible: false,
      queuedAt: 0,
      pausedAt: 0,
      grant: createGrant(),
      activation: null,
      lease: {
        id: request.id,
        release: () => {
          if (this.jobs.get(request.id) === job) this.releaseModelDownload(request.id);
        },
      },
      signalHandler: null,
      removed: false,
    };
    return job;
  }

  private attachSignal(job: Job): void {
    const signal = job.request.signal;
    if (!signal) return;
    const abort = () => {
      const reason = signal.reason ?? new DOMException('Download cancelled.', 'AbortError');
      this.enqueue(() => {
        if (this.jobs.get(job.request.id) !== job) return;
        this.cancelJobById(job.request.id, reason);
      });
    };
    if (signal.aborted) {
      abort();
      return;
    }
    signal.addEventListener('abort', abort, { once: true });
    job.signalHandler = () => signal.removeEventListener('abort', abort);
  }

  private detachSignal(job: Job): void {
    job.signalHandler?.();
    job.signalHandler = null;
  }

  private enqueue(operation: () => void | Promise<void>): void {
    this.queue.push(operation);
    if (this.draining) return;
    this.draining = true;
    void this.drain();
  }

  private async drain(): Promise<void> {
    try {
      while (this.queue.length > 0) {
        const operation = this.queue.shift()!;
        try {
          await operation();
        } catch {
          // One failed operation must not stall the scheduler.
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private async reconsider(job: Job): Promise<void> {
    if (job.removed) return;

    if (job.status === 'active') return;

    const active = this.active;
    if (!active) {
      this.activate(job, job.status === 'paused');
      return;
    }

    if (canPreempt(job.request.priority, active.request.priority)) {
      await this.preempt(active);
      if (job.removed) return;
      this.activate(job, job.status === 'paused');
      return;
    }

    if (job.status === 'paused') {
      // A paused job that cannot preempt stays paused until the slot frees.
      this.bump();
      return;
    }

    if (job.queuedAt === 0) job.queuedAt = this.nextTimestamp();
    this.bump();
  }

  private activate(job: Job, resume: boolean): void {
    if (job.removed) return;
    job.status = 'active';
    job.pausedAt = 0;
    this.active = job;
    settleGrant(job.grant, job.lease);
    if (job.activation) {
      settleGrant(job.activation, job.lease);
      job.activation = null;
    }
    this.bump();
    if (resume) {
      try {
        job.request.resume();
      } catch {
        // A resume callback must not break the scheduler.
      }
    }
  }

  private async preempt(active: Job): Promise<void> {
    active.status = 'paused';
    active.pausedAt = this.nextTimestamp();
    this.active = null;
    this.preempting = true;
    this.bump();

    try {
      const settled = await this.waitForPause(active);
      if (active.removed) return;
      if (!settled) {
        // Fail open: drop a transfer that will not yield.
        active.request.cancel?.();
        this.removeJob(active);
        this.bump();
      }
    } finally {
      this.preempting = false;
    }
  }

  private waitForPause(job: Job): Promise<boolean> {
    return new Promise((resolve) => {
      let finished = false;
      const finish = (settled: boolean) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        resolve(settled);
      };
      const timer = setTimeout(() => finish(false), PAUSE_TIMEOUT_MS);
      Promise.resolve()
        .then(() => job.request.pause())
        .then(
          () => finish(true),
          () => finish(false)
        );
    });
  }

  private pump(): void {
    if (this.active) return;
    let next: Job | null = null;
    for (const job of this.jobs.values()) {
      if (job.status !== 'queued' && job.status !== 'paused') continue;
      if (!next || isPausedBeforeQueued(job, next)) next = job;
    }
    if (!next) return;
    this.activate(next, next.status === 'paused');
  }

  private cancelJobById(id: string, reason: unknown): void {
    const job = this.jobs.get(id);
    if (!job) return;
    this.cancelJob(job, reason);
    if (this.active === job) this.active = null;
    this.pump();
    this.bump();
  }

  private cancelJob(job: Job, reason: unknown): void {
    // A paused job still owns live resources (a resume waiter, a buffered
    // writer). Cancellation must reach it too, or the transfer can never learn
    // that its job was removed.
    if (job.status === 'active' || job.status === 'paused') {
      job.request.cancel?.();
    }
    this.removeJob(job);
    if (job.status === 'queued' || job.activation) {
      rejectGrant(job.grant, reason);
      if (job.activation) rejectGrant(job.activation, reason);
    }
    if (this.active === job) this.active = null;
  }

  private removeJob(job: Job): void {
    job.removed = true;
    this.jobs.delete(job.request.id);
    this.detachSignal(job);
    if (job.activation) {
      rejectGrant(job.activation, new DOMException('Download cancelled.', 'AbortError'));
      job.activation = null;
    }
  }

  private nextTimestamp(): number {
    return Date.now() + this.version / 1_000_000;
  }

  private bump(): void {
    this.version += 1;
    for (const listener of [...this.listeners]) {
      try {
        listener();
      } catch {
        // Listeners are observers; one failing listener must not stop the rest.
      }
    }
  }
}
