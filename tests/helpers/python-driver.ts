import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RunResult } from '../../src/lib/python/types';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const driver = readFileSync(resolve(projectRoot, 'src/lib/python/driver.py'), 'utf8');

/** The project venv (it has NumPy, like Pyodide), else whatever `python` is on the PATH. */
export function pythonExecutable(): string {
  for (const candidate of ['.venv/Scripts/python.exe', '.venv/bin/python']) {
    const path = resolve(projectRoot, candidate);
    if (existsSync(path)) return path;
  }
  return 'python';
}

const harness = `
import json, sys
code, tests = json.loads(sys.argv[1])
print(vt_run(code, tests))
`;

/** Runs `code` and its `tests` through the same driver Pyodide uses, in a fresh CPython process. */
export function runExercise(code: string, tests: string): RunResult {
  const out = execFileSync(pythonExecutable(), ['-I', '-c', driver + harness, JSON.stringify([code, tests])], {
    encoding: 'utf8',
    timeout: 60_000,
  });
  return JSON.parse(out.trim().split('\n').pop() as string);
}
