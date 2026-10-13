import type { RunResult, RunnerStatus, WorkerRequest, WorkerResponse } from './types';

export const RUN_TIMEOUT_MS = 10_000;
export const LOAD_TIMEOUT_MS = 120_000;

/**
 * Why a run was rejected: `load` = Pyodide could not be downloaded or started (network, CDN);
 * `crash` = the interpreter died while executing the learner's code (e.g. unbounded recursion).
 */
export class RunnerError extends Error {
  constructor(
    message: string,
    readonly kind: 'load' | 'crash',
  ) {
    super(message);
    this.name = 'RunnerError';
  }
}

type Listener = (status: RunnerStatus, error?: string) => void;

interface Pending {
  id: number;
  resolve(result: RunResult): void;
  reject(error: Error): void;
}

function createPyodideWorker(): Worker {
  return new Worker(new URL('./pyodide.worker.ts', import.meta.url), { type: 'module' });
}

const emptyResult = (status: RunResult['status']): RunResult => ({
  status,
  stdout: '',
  error: null,
  tests: [],
});

/**
 * Runs Python in a Pyodide Web Worker, one run at a time.
 *
 * The execution timeout is armed only once the worker is ready, so a slow first download of
 * Pyodide never counts against the learner. A timed-out or stopped worker is terminated and
 * recreated lazily by the next run.
 */
export class PythonRunner {
  status: RunnerStatus = 'idle';

  private worker: Worker | null = null;
  private workerReady = false;
  private pending: Pending | null = null;
  private nextId = 1;
  private runTimer: ReturnType<typeof setTimeout> | undefined;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private lastError: string | undefined;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly createWorker: () => Worker = createPyodideWorker,
    private readonly timeoutMs: number = RUN_TIMEOUT_MS,
    private readonly loadTimeoutMs: number = LOAD_TIMEOUT_MS,
  ) {}

  /** Calls `fn` immediately with the current status, then on every change. */
  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.status, this.lastError);
    return () => {
      this.listeners.delete(fn);
    };
  }

  run(code: string, tests = ''): Promise<RunResult> {
    if (this.pending) return Promise.reject(new Error('busy'));

    return new Promise<RunResult>((resolve, reject) => {
      const id = this.nextId++;
      this.pending = { id, resolve, reject };
      this.lastError = undefined;

      let worker: Worker;
      try {
        worker = this.ensureWorker();
      } catch (error) {
        this.fail(error instanceof Error ? error.message : String(error));
        return;
      }

      if (this.workerReady) {
        this.setRunning();
      } else {
        this.setStatus('loading');
        this.loadTimer = setTimeout(() => this.fail('Python load timed out'), this.loadTimeoutMs);
      }

      const request: WorkerRequest = { type: 'run', id, code, tests };
      worker.postMessage(request);
    });
  }

  /** Aborts the current run (if any): the worker is terminated and the run resolves as `stopped`. */
  stop(): void {
    const pending = this.pending;
    if (!pending) return;
    this.discardWorker();
    this.pending = null;
    this.setStatus('idle');
    pending.resolve(emptyResult('stopped'));
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      if (this.worker === worker) this.handleMessage(event.data);
    };
    worker.onerror = (event: ErrorEvent) => {
      if (this.worker === worker) this.fail(event.message || 'Worker error');
    };
    this.worker = worker;
    this.workerReady = false;
    return worker;
  }

  private handleMessage(message: WorkerResponse): void {
    switch (message.type) {
      case 'status':
        if (message.status === 'loading') {
          if (this.pending) this.setStatus('loading');
        } else {
          this.workerReady = true;
          clearTimeout(this.loadTimer);
          if (this.pending) this.setRunning();
        }
        break;
      case 'result': {
        const pending = this.pending;
        if (!pending || pending.id !== message.id) return;
        this.clearTimers();
        this.pending = null;
        this.setStatus('ready');
        pending.resolve(message.result);
        break;
      }
      case 'fatal':
        this.fail(message.message);
        break;
    }
  }

  private setRunning(): void {
    this.setStatus('running');
    clearTimeout(this.runTimer);
    this.runTimer = setTimeout(() => this.timeOut(), this.timeoutMs);
  }

  private timeOut(): void {
    const pending = this.pending;
    this.discardWorker();
    this.pending = null;
    this.setStatus('idle');
    pending?.resolve(emptyResult('timeout'));
  }

  private fail(message: string): void {
    const pending = this.pending;
    // A worker that was already ready was executing the learner's code when it died.
    const kind = this.workerReady ? 'crash' : 'load';
    this.discardWorker();
    this.pending = null;
    this.lastError = message;
    this.setStatus('failed', message);
    pending?.reject(new RunnerError(message, kind));
  }

  private discardWorker(): void {
    this.clearTimers();
    const worker = this.worker;
    this.worker = null;
    this.workerReady = false;
    worker?.terminate();
  }

  private clearTimers(): void {
    clearTimeout(this.runTimer);
    clearTimeout(this.loadTimer);
    this.runTimer = undefined;
    this.loadTimer = undefined;
  }

  private setStatus(status: RunnerStatus, error?: string): void {
    if (status === this.status && error === undefined) return;
    this.status = status;
    for (const listener of [...this.listeners]) listener(status, error);
  }
}

let shared: PythonRunner | null = null;

/** One runner (and one Pyodide instance) per page. */
export function getSharedRunner(): PythonRunner {
  shared ??= new PythonRunner();
  return shared;
}
