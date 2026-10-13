import type { LangText } from '../i18n';

export interface NotationRow {
  object: LangText;
  /** TeX of the symbol itself. */
  tex: string;
  /** TeX of a short expression using the symbol. */
  example: string;
}

/** Site-wide notation conventions (spec §9.2). Identical in both languages. */
export const notationRows: NotationRow[] = [
  {
    object: { it: 'Scalari (corsivo minuscolo)', en: 'Scalars (lowercase italic)' },
    tex: 'x,\\ w,\\ b',
    example: 'y = wx + b',
  },
  {
    object: { it: 'Vettori (grassetto minuscolo)', en: 'Vectors (lowercase bold)' },
    tex: '\\mathbf{x},\\ \\mathbf{w}',
    example: 'z = \\mathbf{w}^{\\top}\\mathbf{x} + b',
  },
  {
    object: { it: 'Matrici (grassetto maiuscolo)', en: 'Matrices (uppercase bold)' },
    tex: '\\mathbf{W},\\ \\mathbf{X}',
    example: '\\mathbf{Y} = \\mathbf{X}\\mathbf{W}',
  },
  {
    object: { it: 'Parametri del modello', en: 'Model parameters' },
    tex: '\\boldsymbol{\\theta}',
    example: '\\boldsymbol{\\theta} = (\\mathbf{W}, \\mathbf{b})',
  },
  {
    object: { it: 'Funzione di perdita (loss)', en: 'Loss function' },
    tex: '\\mathcal{L}',
    example: '\\mathcal{L}(\\boldsymbol{\\theta})',
  },
  {
    object: { it: 'Learning rate', en: 'Learning rate' },
    tex: '\\eta',
    example: '\\eta = 0.1',
  },
  {
    object: { it: 'Gradiente', en: 'Gradient' },
    tex: '\\nabla_{\\boldsymbol{\\theta}} \\mathcal{L}',
    example: '\\boldsymbol{\\theta} \\leftarrow \\boldsymbol{\\theta} - \\eta\\,\\nabla_{\\boldsymbol{\\theta}} \\mathcal{L}',
  },
  {
    object: {
      it: 'Attivazione (generica; nomi espliciti per ReLU, tanh, ecc.)',
      en: 'Activation (generic; explicit names for ReLU, tanh, etc.)',
    },
    tex: '\\sigma(\\cdot)',
    example: '\\mathbf{h} = \\sigma(\\mathbf{W}\\mathbf{x} + \\mathbf{b})',
  },
  {
    object: { it: 'Indice dello strato (apice tra parentesi)', en: 'Layer index (parenthesized superscript)' },
    tex: '\\mathbf{W}^{(l)}',
    example: '\\mathbf{h}^{(l)} = \\sigma(\\mathbf{W}^{(l)}\\mathbf{h}^{(l-1)} + \\mathbf{b}^{(l)})',
  },
];
