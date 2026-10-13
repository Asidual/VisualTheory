import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RunResult } from '../../src/lib/python/types';
import { pythonExecutable } from '../helpers/python-driver';

const driver = readFileSync(resolve(__dirname, '../../src/lib/python/driver.py'), 'utf8');

type DriverResult = RunResult;

/** Runs the driver in a fresh CPython process; `calls` is a list of [code, tests] pairs. */
function runDriver(calls: [string, string][]): DriverResult[] {
  const harness = `
import json, sys
calls = json.loads(sys.argv[1])
print(json.dumps([json.loads(vt_run(code, tests)) for code, tests in calls]))
`;
  const out = execFileSync(pythonExecutable(), ['-I', '-c', driver + harness, JSON.stringify(calls)], {
    encoding: 'utf8',
  });
  return JSON.parse(out.trim().split('\n').pop() as string);
}

const run = (code: string, tests = ''): DriverResult => runDriver([[code, tests]])[0];

describe('python driver', () => {
  it('captures stdout', () => {
    const r = run('print("ciao")\nprint(1 + 1)');
    expect(r.status).toBe('ok');
    expect(r.stdout).toBe('ciao\n2\n');
    expect(r.error).toBeNull();
    expect(r.tests).toEqual([]);
  });

  it('reports a runtime error with its line number', () => {
    const r = run('x = 1\ny = 2\nz = 1 / 0\n');
    expect(r.status).toBe('error');
    expect(r.error?.line).toBe(3);
    expect(r.error?.message).toContain('ZeroDivisionError');
  });

  it('reports the line of the innermost user frame', () => {
    const r = run('def f():\n    return undefined_name\n\nf()\n');
    expect(r.status).toBe('error');
    expect(r.error?.line).toBe(2);
    expect(r.error?.message).toContain('NameError');
  });

  it('reports a SyntaxError on line 1', () => {
    const r = run('def broken(:\n    pass\n');
    expect(r.status).toBe('error');
    expect(r.error?.line).toBe(1);
    expect(r.error?.message).toContain('SyntaxError');
  });

  it('keeps stdout printed before an error', () => {
    const r = run('print("prima")\nraise ValueError("boom")');
    expect(r.status).toBe('error');
    expect(r.stdout).toBe('prima\n');
    expect(r.error?.message).toContain('boom');
  });

  it('runs test_* functions and reports pass/fail with the assertion message', () => {
    const tests = [
      'def test_ok():',
      '    "it: va bene\\nen: fine"',
      '    assert double(2) == 4, "double(2) should be 4"',
      '',
      'def test_bad():',
      '    assert double(3) == 7, "double(3) should be 6"',
      '',
      'def helper():',
      '    pass',
    ].join('\n');
    const r = run('def double(x):\n    return 2 * x\n', tests);
    expect(r.status).toBe('ok');
    expect(r.tests.map((t) => t.name)).toEqual(['test_ok', 'test_bad']);
    expect(r.tests[0]).toMatchObject({ passed: true, message: '', doc: 'it: va bene\nen: fine' });
    expect(r.tests[1]).toMatchObject({ passed: false, message: 'double(3) should be 6' });
  });

  it('does not run the tests when the learner code fails', () => {
    const r = run('raise RuntimeError("no")', 'def test_x():\n    assert True\n');
    expect(r.status).toBe('error');
    expect(r.tests).toEqual([]);
  });

  it('records a non-assert exception in a test as a failed test', () => {
    const r = run('def f():\n    return 1\n', 'def test_boom():\n    f()[0]\n');
    expect(r.status).toBe('ok');
    expect(r.tests).toHaveLength(1);
    expect(r.tests[0].passed).toBe(false);
    expect(r.tests[0].message).toContain('TypeError');
  });

  it('ignores test_* names defined by the learner code', () => {
    const r = run('def test_mine():\n    assert False\n', 'def test_real():\n    assert True\n');
    expect(r.tests.map((t) => t.name)).toEqual(['test_real']);
  });

  it('reports an error in the tests file against the tests', () => {
    const r = run('x = 1', 'def test_x(:\n    pass\n');
    expect(r.status).toBe('error');
    expect(r.error?.message).toContain('SyntaxError');
  });

  it('uses a fresh namespace across two calls in the same process', () => {
    const [first, second] = runDriver([
      ['leaked = 42\nprint(leaked)', ''],
      ['print("leaked" in globals() and "x" or "clean")\nprint(leaked)', ''],
    ]);
    expect(first.stdout).toBe('42\n');
    expect(second.status).toBe('error');
    expect(second.error?.message).toContain('NameError');
    expect(second.stdout).toBe('clean\n');
  });

  it('restores sys.stdout after a run', () => {
    const harness = `
import sys, json
original = sys.stdout
vt_run("print('inside')", "")
print(sys.stdout is original)
`;
    const out = execFileSync(pythonExecutable(), ['-I', '-c', driver + harness], { encoding: 'utf8' });
    expect(out.trim()).toBe('True');
  });
});

describe('python driver: isolation and output limits', () => {
  it('puts builtins back after a run', () => {
    const [first, second] = runDriver([
      ['import builtins\nbuiltins.abs = lambda x: 42\nbuiltins.leaked_builtin = 1\nprint(abs(-3))', ''],
      ['print(abs(-3))\nprint(hasattr(__import__("builtins"), "leaked_builtin"))', ''],
    ]);
    expect(first.stdout).toBe('42\n');
    expect(second.stdout).toBe('3\nFalse\n');
  });

  it('puts replaced sys.modules entries back', () => {
    const [, second] = runDriver([
      ['import sys, types\nsys.modules["json"] = types.ModuleType("fake")', ''],
      ['import sys\nprint(hasattr(sys.modules["json"], "dumps"))', ''],
    ]);
    expect(second.stdout).toBe('True\n');
  });

  it('puts the recursion limit back', () => {
    const [, second] = runDriver([
      ['import sys\nsys.setrecursionlimit(5000)', ''],
      ['import sys\nprint(sys.getrecursionlimit())', ''],
    ]);
    expect(Number(second.stdout.trim())).not.toBe(5000);
  });

  it('resets NumPy error and print settings (needs NumPy, like Pyodide)', () => {
    const [first, second] = runDriver([
      ['import numpy as np\nnp.seterr(all="ignore")\nnp.set_printoptions(precision=1)\nprint(np.geterr()["divide"])', ''],
      ['import numpy as np\nprint(np.geterr()["divide"], np.get_printoptions()["precision"])', ''],
    ]);
    expect(first.stdout).toBe('ignore\n');
    expect(second.stdout).toBe('warn 8\n');
  });

  it('keeps the head and the tail of very long output', () => {
    const r = run('for i in range(20000):\n    print("line", i)\n');
    expect(r.status).toBe('ok');
    expect(r.stdout.length).toBeLessThan(41_000);
    expect(r.stdout.startsWith('line 0\n')).toBe(true);
    expect(r.stdout.trimEnd().endsWith('line 19999')).toBe(true);
    expect(r.stdout).toContain('characters omitted');
  });

  it('does not truncate normal output', () => {
    expect(run('print("x" * 1000)').stdout).toBe('x'.repeat(1000) + '\n');
  });
});
