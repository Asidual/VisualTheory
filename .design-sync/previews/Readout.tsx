import { Readout } from 'visual-theory-ui';

/** Live values of one gradient-descent step; labels are TeX rendered with KaTeX. */
export function GradientStep() {
  return (
    <div className="lab">
      <Readout
        items={[
          { label: String.raw`\boldsymbol{\theta}_k`, value: '(1.28, 0.96)' },
          { label: String.raw`\mathcal{L}(\boldsymbol{\theta}_k)`, value: '2.56' },
          { label: String.raw`\nabla\mathcal{L}`, value: '(2.56, 1.92)' },
          { label: String.raw`\eta\,\nabla\mathcal{L}`, value: '(0.256, 0.192)' },
        ]}
      />
    </div>
  );
}

/** Information-theory quantities with units (probability-information lab). */
export function EntropyBits() {
  return (
    <div className="lab">
      <Readout
        items={[
          { label: 'H(P)', value: '0.469 bit' },
          { label: 'H(P,Q)', value: '1 bit' },
          { label: String.raw`D_{\mathrm{KL}}(P\,\|\,Q)`, value: '0.531 bit' },
        ]}
      />
    </div>
  );
}

/** Diverging run: huge and infinite values use the kit's number formatting. */
export function Divergence() {
  return (
    <div className="lab">
      <Readout
        items={[
          { label: String.raw`\mathcal{L}(\boldsymbol{\theta}_k)`, value: '3.71e12' },
          { label: String.raw`\|\nabla\mathcal{L}\|`, value: '∞' },
        ]}
      />
    </div>
  );
}
