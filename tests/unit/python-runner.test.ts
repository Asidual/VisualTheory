import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOAD_TIMEOUT_MS, PythonRunner, RUN_TIMEOUT_MS, RunnerError } from '../../src/lib/python/runner';
import type { RunResult, RunnerStatus, WorkerRequest, WorkerResponse } from '../../src/lib/python/types';

class FakeWorker {
  posted: WorkerRequest[] = [];
  terminated = false;
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;

  postMessage(message: WorkerRequest): void {
    this.posted.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(message: WorkerResponse): void {
    this.onmessage?.({ data: message } as MessageEvent<WorkerResponse>);
  }
  get lastId(): number {
    return this.posted[this.posted.length - 1].id;
  }
}

const okResult = (stdout = ''): RunResult => ({ status: 'ok', stdout, error: null, tests: [] });

function setup() {
  const workers: FakeWorker[] = [];
  const runner = new PythonRunner(() => {
    const w = new FakeWorker();
    workers.push(w);
    return w as unknown as Worker;
  });
  const statuses: RunnerStatus[] = [];
  runner.subscribe((s) => statuses.push(s));
  return { runner, workers, statuses };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PythonRunner', () => {
  it('subscribe calls the listener immediately with the current status', () => {
    const { statuses } = setup();
    expect(statuses).toEqual(['idle']);
  });

  it('first run goes loading -> running -> ready and resolves with the result', async () => {
    const { runner, workers, statuses } = setup();
    const promise = runner.run('print(1)', 'tests');
    expect(workers).toHaveLength(1);
    expect(workers[0].posted).toEqual([{ type: 'run', id: expect.any(Number), code: 'print(1)', tests: 'tests' }]);

    workers[0].emit({ type: 'status', status: 'loading' });
    workers[0].emit({ type: 'status', status: 'ready' });
    expect(runner.status).toBe('running');
    workers[0].emit({ type: 'result', id: workers[0].lastId, result: okResult('1\n') });

    await expect(promise).resolves.toEqual(okResult('1\n'));
    expect(statuses).toEqual(['idle', 'loading', 'running', 'ready']);
  });

  it('sends an empty string, never null, when there are no tests', () => {
    const { runner, workers } = setup();
    void runner.run('x = 1');
    expect(workers[0].posted[0].tests).toBe('');
  });

  it('reuses the ready worker and arms the timer immediately', async () => {
    const { runner, workers } = setup();
    const first = runner.run('a');
    workers[0].emit({ type: 'status', status: 'ready' });
    workers[0].emit({ type: 'result', id: workers[0].lastId, result: okResult() });
    await first;

    const second = runner.run('b');
    expect(workers).toHaveLength(1);
    expect(runner.status).toBe('running');
    await vi.advanceTimersByTimeAsync(RUN_TIMEOUT_MS);
    await expect(second).resolves.toMatchObject({ status: 'timeout' });
  });

  it('times out after 10 s of execution, terminates the worker and goes idle', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('while True: pass');
    workers[0].emit({ type: 'status', status: 'ready' });

    await vi.advanceTimersByTimeAsync(RUN_TIMEOUT_MS - 1);
    expect(runner.status).toBe('running');
    await vi.advanceTimersByTimeAsync(1);

    await expect(promise).resolves.toEqual({ status: 'timeout', stdout: '', error: null, tests: [] });
    expect(workers[0].terminated).toBe(true);
    expect(runner.status).toBe('idle');
  });

  it('does not count Pyodide loading time against the execution timeout', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('print(2)');
    workers[0].emit({ type: 'status', status: 'loading' });

    await vi.advanceTimersByTimeAsync(15_000);
    expect(runner.status).toBe('loading');
    expect(workers[0].terminated).toBe(false);

    workers[0].emit({ type: 'status', status: 'ready' });
    await vi.advanceTimersByTimeAsync(5_000);
    workers[0].emit({ type: 'result', id: workers[0].lastId, result: okResult('2\n') });
    await expect(promise).resolves.toMatchObject({ status: 'ok', stdout: '2\n' });
  });

  it('creates a new worker for the run after a timeout', async () => {
    const { runner, workers } = setup();
    const first = runner.run('while True: pass');
    workers[0].emit({ type: 'status', status: 'ready' });
    await vi.advanceTimersByTimeAsync(RUN_TIMEOUT_MS);
    await first;

    const second = runner.run('print(1)');
    expect(workers).toHaveLength(2);
    expect(runner.status).toBe('loading');
    workers[1].emit({ type: 'status', status: 'ready' });
    workers[1].emit({ type: 'result', id: workers[1].lastId, result: okResult('1\n') });
    await expect(second).resolves.toMatchObject({ status: 'ok' });
    expect(runner.status).toBe('ready');
  });

  it('rejects with a fatal message, goes to failed and recovers on the next run', async () => {
    const { runner, workers } = setup();
    const errors: (string | undefined)[] = [];
    runner.subscribe((_s, e) => errors.push(e));

    const promise = runner.run('x');
    workers[0].emit({ type: 'fatal', message: 'Failed to fetch' });
    await expect(promise).rejects.toThrow('Failed to fetch');
    expect(runner.status).toBe('failed');
    expect(workers[0].terminated).toBe(true);
    expect(errors).toContain('Failed to fetch');

    const retry = runner.run('x');
    expect(workers).toHaveLength(2);
    workers[1].emit({ type: 'status', status: 'ready' });
    workers[1].emit({ type: 'result', id: workers[1].lastId, result: okResult() });
    await expect(retry).resolves.toMatchObject({ status: 'ok' });
  });

  it('tags a fatal error before Pyodide was ready as a load failure', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('x');
    workers[0].emit({ type: 'fatal', message: 'Failed to fetch' });
    await expect(promise).rejects.toMatchObject({ kind: 'load' });
    await expect(promise).rejects.toBeInstanceOf(RunnerError);
  });

  it('tags a fatal error after Pyodide was ready as a crash of the learner code, and recovers', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('def f(n): return f(n + 1)\nf(0)');
    workers[0].emit({ type: 'status', status: 'ready' });
    workers[0].emit({ type: 'fatal', message: 'Pyodide has suffered a fatal error: Maximum call stack size exceeded' });
    await expect(promise).rejects.toMatchObject({ kind: 'crash' });
    expect(workers[0].terminated).toBe(true);

    const retry = runner.run('print(1)');
    expect(workers).toHaveLength(2);
    workers[1].emit({ type: 'status', status: 'ready' });
    workers[1].emit({ type: 'result', id: workers[1].lastId, result: okResult('1\n') });
    await expect(retry).resolves.toMatchObject({ status: 'ok' });
  });

  it('tags a worker error event after ready as a crash', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('x');
    workers[0].emit({ type: 'status', status: 'ready' });
    workers[0].onerror?.({ message: 'boom' } as ErrorEvent);
    await expect(promise).rejects.toMatchObject({ kind: 'crash' });
  });

  it('treats a worker error event as fatal', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('x');
    workers[0].onerror?.({ message: 'script failed' } as ErrorEvent);
    await expect(promise).rejects.toThrow('script failed');
    expect(runner.status).toBe('failed');
  });

  it('rejects with a load timeout if Pyodide never becomes ready', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('x');
    const assertion = expect(promise).rejects.toThrow(/load/i);
    workers[0].emit({ type: 'status', status: 'loading' });
    await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS);
    await assertion;
    expect(runner.status).toBe('failed');
    expect(workers[0].terminated).toBe(true);
  });

  it('stop terminates the worker and resolves the pending run as stopped', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('while True: pass');
    workers[0].emit({ type: 'status', status: 'ready' });
    runner.stop();

    await expect(promise).resolves.toEqual({ status: 'stopped', stdout: '', error: null, tests: [] });
    expect(workers[0].terminated).toBe(true);
    expect(runner.status).toBe('idle');

    // The old run timer must not fire afterwards.
    await vi.advanceTimersByTimeAsync(RUN_TIMEOUT_MS * 2);
    expect(runner.status).toBe('idle');
  });

  it('stop without a pending run does nothing', () => {
    const { runner, workers } = setup();
    runner.stop();
    expect(runner.status).toBe('idle');
    expect(workers).toHaveLength(0);
  });

  it('rejects a second run while busy', async () => {
    const { runner, workers } = setup();
    const first = runner.run('a');
    await expect(runner.run('b')).rejects.toThrow('busy');
    workers[0].emit({ type: 'status', status: 'ready' });
    workers[0].emit({ type: 'result', id: workers[0].lastId, result: okResult() });
    await first;
  });

  it('ignores results with a stale id', async () => {
    const { runner, workers } = setup();
    const promise = runner.run('a');
    workers[0].emit({ type: 'status', status: 'ready' });
    workers[0].emit({ type: 'result', id: workers[0].lastId + 99, result: okResult('stale') });
    expect(runner.status).toBe('running');
    workers[0].emit({ type: 'result', id: workers[0].lastId, result: okResult('fresh') });
    await expect(promise).resolves.toMatchObject({ stdout: 'fresh' });
  });

  it('unsubscribe stops notifications', () => {
    const { runner } = setup();
    const seen: RunnerStatus[] = [];
    const off = runner.subscribe((s) => seen.push(s));
    off();
    void runner.run('x');
    expect(seen).toEqual(['idle']);
  });
});
