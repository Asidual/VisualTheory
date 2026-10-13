// Runs every code exercise of every lesson in the real Pyodide (same version as the site):
// the solution must pass all tests and the starter must fail at least one.
// Usage (from the project root): node .claude/skills/scrivi-lezione/scripts/verify-pyodide.mjs [slug ...]
// Pyodide is looked up in $VT_PYODIDE_DIR (default: <tmp>/vt-pyodide); if missing, the install command is printed.
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PYODIDE_VERSION = '314.0.7';
const root = process.cwd();
const pyodideDir = process.env.VT_PYODIDE_DIR ?? join(tmpdir(), 'vt-pyodide');
const moduleFile = join(pyodideDir, 'node_modules', 'pyodide', 'pyodide.mjs');

if (!existsSync(join(root, 'src', 'lib', 'python', 'driver.py'))) {
  console.error('Run this script from the Visual Theory project root.');
  process.exit(2);
}
if (!existsSync(moduleFile)) {
  console.error(`Pyodide not found in ${pyodideDir}. Install it once with:\n` +
    `  npm.cmd install --prefix "${pyodideDir}" pyodide@${PYODIDE_VERSION}`);
  process.exit(2);
}

const { loadPyodide } = await import(pathToFileURL(moduleFile).href);
const cacheDir = join(pyodideDir, 'cache');
mkdirSync(cacheDir, { recursive: true });
const py = await loadPyodide({
  packageBaseUrl: `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`,
  packageCacheDir: cacheDir,
});
await py.loadPackage(['numpy']);
py.runPython(readFileSync(join(root, 'src/lib/python/driver.py'), 'utf8'));
const run = py.globals.get('vt_run');

const only = new Set(process.argv.slice(2));
const contentRoot = resolve(root, 'src/content');
let failures = 0;
let count = 0;

for (const area of readdirSync(contentRoot, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  const lessonsDir = join(contentRoot, area.name, 'lessons');
  if (!existsSync(lessonsDir)) continue;
  for (const slug of readdirSync(lessonsDir)) {
    if (only.size > 0 && !only.has(slug)) continue;
    const codeDir = join(lessonsDir, slug, 'code');
    if (!existsSync(codeDir)) continue;
    for (const solutionFile of readdirSync(codeDir).filter((f) => f.endsWith('.solution.py'))) {
      const stem = solutionFile.slice(0, -'.solution.py'.length);
      const read = (kind) => readFileSync(join(codeDir, `${stem}.${kind}.py`), 'utf8');
      const tests = read('tests');
      const solved = JSON.parse(run(read('solution'), tests));
      const started = JSON.parse(run(read('starter'), tests));
      const solutionOk = solved.status === 'ok' && solved.tests.length > 0 && solved.tests.every((t) => t.passed);
      const starterFails = started.status !== 'ok' || started.tests.length === 0 || started.tests.some((t) => !t.passed);
      const ok = solutionOk && starterFails;
      count += 1;
      if (!ok) failures += 1;
      const passed = solved.tests.filter((t) => t.passed).length;
      const detail = solved.error ? ` · ${solved.error.message}` : '';
      console.log(`${ok ? 'OK ' : 'BAD'} ${area.name}/${slug}/${stem}: solution ${passed}/${solved.tests.length}${detail} · starter fails: ${starterFails}`);
    }
  }
}

console.log(`\n${count - failures}/${count} exercises OK in Pyodide ${PYODIDE_VERSION}`);
process.exit(failures > 0 || count === 0 ? 1 : 0);
