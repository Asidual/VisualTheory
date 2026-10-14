import { useMemo } from 'react';
import katex from 'katex';

interface Props {
  tex: string;
  display?: boolean;
  className?: string;
}

/** A TeX formula rendered with KaTeX (the same renderer the lab-kit Readout uses). */
export default function Tex({ tex, display = false, className }: Props) {
  const html = useMemo(
    () => katex.renderToString(tex, { throwOnError: false, displayMode: display, output: 'htmlAndMathml' }),
    [tex, display],
  );
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
