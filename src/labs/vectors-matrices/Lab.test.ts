import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { langs } from '../../i18n';
import Lab from './Lab';
import { scenarios } from './scenarios';

// Server rendering shows the first frame of each mode: enough to pin the DOM contract of plan §3.8.
describe('Lab (server render)', () => {
  for (const lang of langs) {
    it(`preview (${lang}): one chart, one slider, no buttons, legend or prompts`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'preview', lang }));
      expect(markup).toContain('data-testid="lab"');
      expect(markup).toContain('data-lab-id="vectors-matrices"');
      expect(markup).toContain('data-mode="preview"');
      expect(markup).toContain('<svg');
      expect(markup).toContain('role="img"');
      expect((markup.match(/type="range"/g) ?? []).length).toBe(1);
      expect(markup).not.toContain('<button');
      expect(markup).not.toContain('lab-legend');
      expect(markup).not.toContain('guided-prompt');
      expect(markup).not.toContain('role="tablist"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full (${lang}): scenarios, four sliders, readout, status, prompts and legend`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang }));
      expect(markup).toContain('data-mode="full"');
      expect((markup.match(/role="tab"/g) ?? []).length).toBe(3);
      expect((markup.match(/type="range"/g) ?? []).length).toBe(4);
      expect(markup).toContain('data-testid="lab-readout"');
      expect(markup).toContain('data-testid="lab-status"');
      expect(markup).toContain('data-testid="lab-legend"');
      expect(markup).toContain('data-testid="lab-chart"');
      expect((markup.match(/data-testid="guided-prompt"/g) ?? []).length).toBe(scenarios[0].prompts.length);
      expect(markup).not.toContain('guided-explanation');
      expect(markup).not.toContain('data-testid="vm-compose"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full hard (${lang}): offers the composition buttons`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: 'hard' }));
      expect(markup).toContain('data-testid="vm-compose"');
      expect(markup).toContain('data-testid="vm-order-afterF"');
      expect(markup).toContain('data-testid="vm-order-beforeF"');
      expect(markup).toContain('data-regime="preserved"');
      expect(markup).not.toMatch(/NaN|Infinity/);
    });

    it(`full medium (${lang}) shows the image of (1, 2) in the readout`, () => {
      const markup = renderToStaticMarkup(h(Lab, { mode: 'full', lang, initialScenario: 'medium' }));
      // Base matrix is the 90 degree rotation: (1, 2) goes to (-2, 1).
      expect(markup).toContain('(-2, 1)');
    });
  }
});
