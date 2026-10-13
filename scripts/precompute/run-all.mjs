// Runs every scripts/precompute/*.py with the project's virtualenv.
// Exits non-zero as soon as one script fails; with no scripts it is a no-op.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');

const scripts = readdirSync(here)
  .filter((name) => name.endsWith('.py'))
  .sort();

if (scripts.length === 0) {
  console.log('precompute: nessuno script in scripts/precompute/*.py, niente da fare.');
  process.exit(0);
}

const python =
  process.platform === 'win32'
    ? join(root, '.venv', 'Scripts', 'python.exe')
    : join(root, '.venv', 'bin', 'python');

if (!existsSync(python)) {
  console.error(
    `precompute: interprete Python non trovato in ${python}.\n` +
      'Crea il venv: python -m venv .venv && .venv/Scripts/pip install -r scripts/precompute/requirements.txt',
  );
  process.exit(1);
}

for (const name of scripts) {
  console.log(`precompute: ${name}`);
  // -I: isolated mode, so a stray module in the cwd cannot shadow the stdlib.
  const result = spawnSync(python, ['-I', join(here, name)], { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(`precompute: impossibile avviare ${name}: ${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`precompute: ${name} è fallito (exit ${result.status ?? result.signal}).`);
    process.exit(result.status ?? 1);
  }
}

console.log(`precompute: ${scripts.length} script completati.`);
