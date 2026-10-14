import { Tex as KitTex } from '../../components/lab-kit/tex';

interface Props {
  tex: string;
  display?: boolean;
  className?: string;
}

/** A TeX formula rendered with KaTeX (the same renderer the lab-kit Readout uses). */
export default function Tex({ tex, display = false, className }: Props) {
  return <KitTex tex={tex} display={display} className={className} output="htmlAndMathml" />;
}
