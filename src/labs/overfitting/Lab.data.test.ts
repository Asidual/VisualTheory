import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { langs } from '../../i18n';
import type { ScenarioId } from '../types';

// Replace the network fetch with the real precomputed files, so the server render shows a loaded lab.
vi.mock('../../components/lab-kit/precomputed', () => ({
  useScenarioData: (lab: string, scenario: ScenarioId) => {
    const file = join(import.meta.dirname, '..', '..', '..', 'public', 'data', lab, `${scenario}.json`);
    return { data: JSON.parse(readFileSync(file, 'utf8')), error: false };
  },
}));

const { default: Lab } = await import('./Lab');

const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));

describe('Lab (server render, data loaded)', () => {
  for (const lang of langs) {
    it(`full (${lang}): draws data, a fitted curve, both charts and finite numbers`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'medium' });
      expect((markup.match(/class="ov-train-dot"/g) ?? []).length).toBe(28);
      expect((markup.match(/class="ov-val-square"/g) ?? []).length).toBe(50);
      expect(markup).toContain('class="ov-fit-line"');
      expect(markup).toContain('data-testid="lab-error-chart"');
      expect(markup).toContain('ov-series-val');
      expect(markup).toContain('ov-series-train');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      expect(markup).not.toMatch(/ d="[^"]*(?:NaN|Infinity)/);
    });

    it(`full (${lang}): the status badge is visible and reports a good fit at the base degree`, () => {
      const markup = render({ mode: 'full', lang, initialScenario: 'medium' });
      expect(markup).toMatch(/data-testid="lab-status" class="lk-badge lk-badge-converged"/);
      expect(markup).toContain('data-outcome="good"');
    });

    it(`preview (${lang}): shows the training and validation error of the current degree`, () => {
      const markup = render({ mode: 'preview', lang });
      expect(markup).toContain('data-testid="lab-caption"');
      expect(markup).toMatch(/0\.0943/); // medium, degree 3: training error
      expect(markup).toMatch(/0\.0718/); // medium, degree 3: validation error
    });
  }

  it('readout carries the numbers of the data file', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(markup).toMatch(/data-testid="readout-train">0\.158</);
    expect(markup).toMatch(/data-testid="readout-val">0\.164</);
    expect(markup).toMatch(/data-testid="readout-floor">0\.16</);
    expect(markup).toMatch(/data-testid="readout-params">4</);
  });

  it('the hard scenario tells that 16 parameters can pass through 18 points only after degree 17, so no interpolation note at degree 3', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(markup).toContain('4 parameters for 18 training points');
    expect(markup).not.toContain('can pass through all of them');
  });
});
