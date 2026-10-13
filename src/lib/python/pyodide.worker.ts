import driver from './driver.py?raw';
import { PYODIDE_CDN } from './types';
import type { RunResult, WorkerRequest, WorkerResponse } from './types';

/** The few Pyodide members used here; Pyodide itself is loaded from the CDN at runtime. */
interface PyodideLike {
  loadPackage(names: string[]): Promise<unknown>;
  runPython(code: string): unknown;
  globals: { get(name: string): ((code: string, tests: string) => string) & { destroy?: () => void } };
}

interface WorkerScope {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
}

const scope = self as unknown as WorkerScope;
let pyodide: Promise<PyodideLike> | null = null;

async function loadPyodideRuntime(): Promise<PyodideLike> {
  scope.postMessage({ type: 'status', status: 'loading' });
  const module = await import(/* @vite-ignore */ PYODIDE_CDN + 'pyodide.mjs');
  const instance: PyodideLike = await module.loadPyodide({ indexURL: PYODIDE_CDN });
  await instance.loadPackage(['numpy']);
  instance.runPython(driver);
  scope.postMessage({ type: 'status', status: 'ready' });
  return instance;
}

scope.onmessage = async (event) => {
  const request = event.data;
  if (request.type !== 'run') return;
  try {
    pyodide ??= loadPyodideRuntime();
    const instance = await pyodide;
    const vtRun = instance.globals.get('vt_run');
    const raw = vtRun(request.code, request.tests);
    vtRun.destroy?.();
    const result = JSON.parse(raw) as RunResult;
    scope.postMessage({ type: 'result', id: request.id, result });
  } catch (error) {
    // Forget the failed load so that the next run (on a new worker) starts clean.
    pyodide = null;
    const message = error instanceof Error ? error.message : String(error);
    scope.postMessage({ type: 'fatal', message });
  }
};
