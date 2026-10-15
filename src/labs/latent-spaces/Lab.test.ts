import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

const render = (props: Parameters<typeof Lab>[0]) => renderToStaticMarkup(h(Lab, props));
const readout = (markup: string, id: string) => markup.match(new RegExp(`data-testid="readout-${id}">([^<]*)<`))?.[1];

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = render({ mode: 'preview', lang });
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="latent-spaces"');
      expect(markup).toContain('data-mode="preview"');
      expect((markup.match(/<svg/g) ?? []).length).toBe(1);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('<select');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
      // 500 coloured points of the roll, drawn from the PCA map (iteration 0)
      expect((markup.match(/class="ls-dot"/g) ?? []).length).toBe(500);
      expect(markup).toContain('data-iteration="0"');
    });

    it(`full (${lang}): scenarios, sliders, readout, status, prompts, legend and both charts`, () => {
      const markup = render({ mode: 'full', lang });
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBeGreaterThanOrEqual(4);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-chart"');
      expect(markup).toContain('data-testid="lab-cloud"');
      expect(markup).toContain('data-testid="lab-bars"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    });
  }

  it('easy: the first range input is the thickness and the variance readouts are filled at once (no t-SNE yet: —)', () => {
    const markup = render({ mode: 'full', lang: 'en' });
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-thin"/);
    // σ₃ = 0.8: variances 9, 2.25 and 0.64 → 75.7 %, 18.9 %, 94.6 % together
    expect(readout(markup, 'pc1')).toBe('75.7 %');
    expect(readout(markup, 'pc2')).toBe('18.9 %');
    expect(readout(markup, 'pc12')).toBe('94.6 %');
    for (const id of ['iteration', 'kl', 'nn-tsne']) expect(readout(markup, id), id).toBe('—');
    expect(readout(markup, 'nn-pca')).toMatch(/^\d+\.\d %$/);
    expect(markup).toContain('data-view="pca"');
    expect(markup).not.toContain('data-testid="lab-step-count"'); // the t-SNE controls only appear with the t-SNE view
    expect(markup).toContain('PCA: PC1 explains 75.7 % of the variance');
  });

  it('medium: the roll, with the noise slider first', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'medium' });
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-noise"/);
    expect(markup).toContain('data-dataset="roll"');
    expect(markup).toContain('data-view="pca"');
    expect(readout(markup, 'pc1')).toMatch(/^\d+\.\d %$/);
  });

  it('hard: clusters with t-SNE, the perplexity slider first, the data choice, and the step controls showing "—" before the first step', () => {
    const markup = render({ mode: 'full', lang: 'en', initialScenario: 'hard' });
    expect(markup.match(/<input[^>]*type="range"[^>]*>/)?.[0]).toMatch(/id="[^"]+-perplexity"/);
    expect(markup).toContain('data-dataset="clusters"');
    expect(markup).toContain('data-view="tsne"');
    expect(markup).toContain('data-testid="dataset-toggle"');
    expect(markup).toContain('data-testid="lab-step-count"');
    expect(markup).toContain('Step 0 of 500');
    for (const id of ['iteration', 'kl', 'nn-tsne', 'class-tsne']) expect(readout(markup, id), id).toBe('—');
    expect(readout(markup, 'class-pca')).toMatch(/^\d+\.\d %$/);
    // the cluster readouts: ratios in the map shown (here the PCA starting map) and, in parentheses, in the data
    expect(readout(markup, 'radius-ratio')).toBe('4.00 (4.00)');
    expect(readout(markup, 'gap-ratio')).toMatch(/^\d+\.\d\d \(2\.43\)$/);
    // the digits are not loaded until the learner asks for them: the clusters render on the server
    expect(markup).not.toContain('Loading the digits');
    expect((markup.match(/class="ls-class"/g) ?? []).length).toBe(3);
  });

  it('every formula of the readouts is valid TeX (KaTeX would draw an error in red instead of throwing)', () => {
    for (const initialScenario of ['easy', 'hard'] as const) {
      const markup = render({ mode: 'full', lang: 'en', initialScenario });
      expect(markup).toContain('class="katex"');
      expect(markup).not.toContain('katex-error');
    }
  });

  it('honours initialScenario and writes the interface in the right language', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = render({ mode: 'full', lang: 'it', initialScenario });
      expect(markup).toMatch(new RegExp(`id="scenario-tab-${initialScenario}"[^>]*aria-selected="true"`));
      expect(markup).toContain('Il laboratorio non calcola UMAP');
      expect(markup).not.toMatch(/NaN|Infinity|undefined/);
    }
    expect(render({ mode: 'full', lang: 'en' })).toContain('The lab does not compute UMAP');
  });

  it('every number written into the SVG is rounded (Node and the browser can differ in the last digit)', () => {
    for (const initialScenario of ['easy', 'medium', 'hard'] as const) {
      const markup = render({ mode: 'full', lang: 'en', initialScenario });
      const attributes = markup.match(/\b(?:cx|cy|x1|x2|y1|y2|x|y)="-?[\d.]+"/g) ?? [];
      expect(attributes.length).toBeGreaterThan(100);
      for (const attribute of attributes) expect(attribute).toMatch(/^[a-z0-9]+="-?\d+(\.\d{1,2})?"$/);
      // opacities are rounded too
      for (const match of markup.matchAll(/opacity:([\d.]+)/g)) expect(match[1]).toMatch(/^\d(\.\d{1,2})?$/);
    }
  });
});
