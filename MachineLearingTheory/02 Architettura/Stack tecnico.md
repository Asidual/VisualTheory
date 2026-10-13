---
tags: [architettura, stack]
---

# Stack tecnico

**Scelta: Astro (sito statico) + MDX per i contenuti + isole React per le parti interattive.**
Astro genera HTML statico, veloce e indicizzabile. React viene caricato solo dove serve interazione (anteprima, laboratorio, quiz, esercizi di codice) con `client:visible`. Il risultato è una cartella `dist/` pubblicabile su GitHub Pages, Netlify, Cloudflare Pages o Vercel. Un backend futuro si può aggiungere con gli endpoint server di Astro.

## Versioni fisse (in `package.json`)
| Ambito | Pacchetto | Versione |
|---|---|---|
| Framework | astro | 7.3.8 |
| Integrazioni | @astrojs/react · @astrojs/mdx · @astrojs/markdown-remark | 7.0.1 · 8.0.3 · 7.3.2 |
| UI | react · react-dom | 19.3.0 |
| Formule | remark-math · rehype-katex · katex | 6.0.0 · 7.0.1 · 0.16.47 |
| Grafici 2D | d3 | 7.9.0 |
| Grafici 3D | three | 0.186.1 (caricato in modo pigro) |
| Editor di codice | codemirror · @codemirror/lang-python | 6.0.2 · 6.2.1 |
| Python nel browser | Pyodide (CDN jsDelivr) | 314.0.7 (Python 3.14, NumPy 2.4.6) |
| Test | vitest · @playwright/test | 5.0.4 · 1.64.0 |
| Tipi | typescript · @astrojs/check | 5.9.3 · 0.9.10 |
| Dati | yaml | 2.9.1 |
| Precalcolo | Python `.venv` + numpy | 2.5.4 |

Requisito: **Node ≥ 22.12** (sulla macchina c'è Node 24.19).

## Configurazione chiave (`astro.config.mjs`)
- `output: 'static'`, `trailingSlash: 'always'`: ogni URL interno finisce con `/`.
- `site` e `base` letti da `SITE_URL` e `BASE_PATH`: per pubblicare in una sottocartella basta una variabile d'ambiente.
- `markdown.processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] })`. In Astro 7 il processore predefinito è Sätteri; per i plugin remark/rehype serve `unified()`.
- `i18n`: lingue `it` (predefinita) ed `en`, prefisso sempre presente, `redirectToDefaultLocale: false` (la radice `/` ha una pagina propria che sceglie la lingua dal browser).

## Perché non un'altra soluzione
- **HTML/JS a mano**: con circa 50 pagine il template comune diventerebbe ingestibile.
- **Next.js/React puro**: più JS lato client e più complessità per un sito di contenuti.
- **Astro + React** unisce le due opzioni indicate dall'utente.

Collegamenti: [[Struttura del repository]] · [[Lezioni apprese]] · [[Decisioni]]
