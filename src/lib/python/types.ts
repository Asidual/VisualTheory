export const PYODIDE_VERSION = '314.0.7';
export const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

export interface PyError {
  line: number | null;
  message: string;
}

export interface TestResult {
  name: string;
  doc: string;
  passed: boolean;
  message: string;
}

export interface RunResult {
  status: 'ok' | 'error' | 'timeout' | 'stopped';
  stdout: string;
  error: PyError | null;
  tests: TestResult[];
}

export type RunnerStatus = 'idle' | 'loading' | 'ready' | 'running' | 'failed';

export type WorkerRequest = { type: 'run'; id: number; code: string; tests: string };

export type WorkerResponse =
  | { type: 'status'; status: 'loading' | 'ready' }
  | { type: 'result'; id: number; result: RunResult }
  | { type: 'fatal'; message: string };
