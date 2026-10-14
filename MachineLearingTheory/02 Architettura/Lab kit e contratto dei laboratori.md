---
tags: [architettura, laboratori, lab-kit]
---

# Lab kit e contratto dei laboratori

## Il contratto (uguale per tutti i laboratori)
Ogni laboratorio vive in `src/labs/<id>/`:
- `Lab.tsx`: `export default function Lab(props: LabProps)`, con `LabProps = { mode: 'preview' | 'full'; lang; initialScenario? }`
- `model.ts`: **solo matematica pura**, deterministica, senza React né DOM, con test Vitest
- `scenarios.ts`: **3 scenari** `easy`, `medium`, `hard`, ciascuno con parametri iniziali ed **esempi guidati** (`text`, `apply`, `explanation`)
- `scenarios.test.ts`: verifica che **ogni esempio guidato produca davvero** il comportamento che descrive
- `strings.ts`: testi del laboratorio in IT/EN
- facoltativi: componenti propri (`*Plot.tsx`), CSS proprio, `data.schema.ts` per i dati precalcolati

DOM richiesto (verificato dal test end-to-end generico):
- radice `data-testid="lab"` con `data-lab-id` e `data-mode`;
- **full**:
  - 3 schede di scenario e almeno 1 slider;
  - `Readout` (`data-testid="lab-readout"`) che **cambia** quando si muove il primo slider;
  - esempi guidati, almeno 1 per scenario e almeno 3 in totale;
  - legenda e testo "come leggere il grafico";
- **preview**: al massimo 1 controllo, un grafico (svg o canvas), niente legenda né esempi guidati.

Montaggio: `src/components/lesson/LabMount.astro` importa staticamente tutti i 12 laboratori e rende quello giusto con `client:visible`. Un id nuovo va aggiunto sia a `src/labs/registry.ts` sia a `LabMount` (c'è un test che lo controlla).

## Il lab kit (`src/components/lab-kit/`)
| Componente | Funzione |
|---|---|
| `Slider` | scala lineare o logaritmica; frecce della tastiera che passano sempre al valore distinto successivo; id unici automatici |
| `StepControls` | ricomincia · un passo · avvia/pausa · velocità 1×/2×/4× |
| `ScenarioPicker` | schede Facile / Medio / Difficile (`role="tablist"`) |
| `GuidedPrompt` | scheda «Prova a…» con «Provalo» e poi «Cosa è successo» |
| `Readout` | valori correnti con etichette in TeX (KaTeX, caricato in modo pigro) |
| `Legend` | legenda e "come leggere il grafico" |
| `ContourPlot` | curve di livello (d3-contour, viridis, livelli a spaziatura uniforme) con percorsi e marcatori |
| `Plot2D` | linee con assi, scala lineare o logaritmica, cursore (anche su tutte le serie), bande ombreggiate |
| `Heatmap` | matrice di celle colorate (viridis o divergente blu–rosso), valori nelle celle, riga o colonna evidenziata, barra dei colori |
| `BarList` | barre orizzontali con etichetta e valore (probabilità, softmax, vettori), anche negative |
| `Histogram` | istogramma di campioni, in densità o conteggi, con curve sovrapposte |
| `tex.tsx` | `Tex`, `renderTex`, `useTex`: formule con KaTeX caricato nel browser solo quando serve |
| `useMeasuredWidth` | larghezza reale del contenitore, per disegnare i grafici su misura |
| `Surface3D` | superficie 3D con three.js e OrbitControls, caricata in modo pigro |
| `EpochPlayer` + `precomputed.ts` | riproduzione dei dati precalcolati (`useScenarioData`) |
| `useAnimation.ts` | `usePrefersReducedMotion`, `useStepper` (con passo iniziale) |
| `scale.ts`, `grid.ts`, `format.ts`, `svg-utils.ts` | funzioni pure e testate (scale, griglie, formattazione con `∞` e notazione scientifica) |

## Regole trasversali
- Solo **token CSS** (`--path`, `--start`, `--good`, `--bad`, …), tranne le scale viridis per le mappe di calore.
- **Accessibilità:** ogni controllo usabile da tastiera e con un'etichetta; con `prefers-reduced-motion` niente autoplay (si mostra lo stato finale); grafici con `role="img"` e `aria-label`.
- **Robustezza:** nessun `NaN` o `Infinity` negli attributi SVG; divergenze segnalate con un badge.
- **Mobile:** layout a una colonna; i grafici si disegnano alla larghezza misurata della colonna (`useMeasuredWidth`); il riquadro scorrevole `.lk-hscroll` resta per i diagrammi che non possono stringersi.
- **Formule:** mai `import katex` in un laboratorio (lo vieta un test): `Tex`, oppure `renderTex` + `useTex` con `suppressHydrationWarning`.
- **Numeri negli attributi:** arrotondati (`px()`), altrimenti Node e browser possono differire nell'ultima cifra.

## Lacune note del kit (→ [[Backlog tecnico]])
Dal 14/10 il kit ha mappa di calore, barre, istogramma, bande e cursore su più serie. I laboratori scritti prima tengono i loro componenti locali (quattro mappe di calore, diversi istogrammi): migrarli non cambierebbe nulla per chi legge. Manca una retta tangente dedicata.

Collegamenti: [[Dati precalcolati]] · [[Template della lezione]] · [[Test e qualità]]
