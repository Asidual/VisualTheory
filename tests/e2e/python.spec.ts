import { expect, test, type Page } from '@playwright/test';
import { hydrated, lessonUrl, publishedLessons, ui } from './helpers';

const it = ui.it;

const pilot = publishedLessons().find((lesson) => lesson.slug === 'gradient-descent');
const url = pilot ? lessonUrl('it', pilot) : '/it/deep-learning/gradient-descent/';

function exercise(page: Page) {
  return page.getByTestId('code-exercise').first();
}

async function replaceCode(page: Page, code: string): Promise<void> {
  const editor = exercise(page).locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
}

test.beforeEach(() => {
  test.skip(!pilot, 'pilot lesson not published yet');
});

test('Pyodide CDN unreachable: shows the load error and re-enables the buttons', async ({ page, context }) => {
  await context.route('**/cdn.jsdelivr.net/**', (route) => route.abort());
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(url);
  const runner = exercise(page);
  await hydrated(runner.getByTestId('code-runner'));
  const run = runner.getByRole('button', { name: it['code.run'], exact: true });
  await run.click();

  await expect(runner.getByRole('alert')).toContainText(it['code.loadFailed']);
  await expect(run).toBeEnabled();
  await expect(runner.getByRole('button', { name: it['code.check'], exact: true })).toBeEnabled();
  // Activating Run must not drop the keyboard focus to <body>.
  await expect(run).toBeFocused();
  expect(errors).toEqual([]);
});

test('@slow reference solution passes all tests', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto(url);
  const runner = exercise(page);
  await hydrated(runner.getByTestId('code-runner'));

  await runner.getByRole('button', { name: it['code.showSolution'] }).click();
  await runner.getByRole('button', { name: it['code.useSolution'] }).click();
  await runner.getByRole('button', { name: it['code.check'], exact: true }).click();

  await expect(runner.getByTestId('code-tests')).toContainText(it['code.allPassed'], { timeout: 120_000 });
});

test('@slow infinite loop times out, then the next run works', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(url);
  const runner = exercise(page);
  await hydrated(runner.getByTestId('code-runner'));

  await replaceCode(page, 'while True: pass');
  await runner.getByRole('button', { name: it['code.run'], exact: true }).click();
  await expect(runner.getByTestId('code-result')).toContainText('Tempo scaduto', { timeout: 140_000 });

  await replaceCode(page, 'print(1)');
  await runner.getByRole('button', { name: it['code.run'], exact: true }).click();
  await expect(runner.getByTestId('code-result')).toContainText('1', { timeout: 140_000 });
  await expect(runner.getByTestId('code-result')).not.toContainText('Tempo scaduto');
});

test('@slow a runaway print loop keeps the page short and the output scrollable', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto(url);
  const runner = exercise(page);
  await hydrated(runner.getByTestId('code-runner'));

  await replaceCode(page, 'for i in range(300000): print("step", i, "loss", 1.0 / (i + 1))');
  await runner.getByRole('button', { name: it['code.run'], exact: true }).click();
  const output = runner.locator('.ex-output pre');
  await expect(output).toContainText('step 0 loss', { timeout: 140_000 });
  await expect(output).toContainText('characters omitted');
  const height = await output.evaluate((el) => el.getBoundingClientRect().height);
  expect(height).toBeLessThan(600);
  await expect(runner.getByRole('button', { name: it['code.run'], exact: true })).toBeFocused();
});

test('@slow a crashed interpreter is reported as a crash, not as a connection problem', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(url);
  const runner = exercise(page);
  await hydrated(runner.getByTestId('code-runner'));

  await replaceCode(page, 'import sys\nsys.setrecursionlimit(10**6)\ndef f(n): return f(n + 1)\nf(0)');
  await runner.getByRole('button', { name: it['code.run'], exact: true }).click();
  const alert = runner.getByRole('alert');
  await expect(alert).toBeVisible({ timeout: 140_000 });
  await expect(alert).toContainText(it['code.crashed']);
  await expect(alert).not.toContainText(it['code.loadFailed']);

  await replaceCode(page, 'print("again")');
  await runner.getByRole('button', { name: it['code.run'], exact: true }).click();
  await expect(runner.getByTestId('code-result')).toContainText('again', { timeout: 140_000 });
});
