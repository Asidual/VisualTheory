# Contratti di una lezione

Tutto ciò che segue è verificato da test automatici (`tests/unit/lessons.test.ts`, `src/lib/content-rules.ts`,
`tests/unit/labs-registry.test.ts`, `tests/e2e/lesson.spec.ts`). Il modello concreto è `gradient-descent`: aprilo sempre.

## File di una lezione

```
src/content/deep-learning/lessons/<slug>/
  meta.yaml
  it.nutshell.mdx   en.nutshell.mdx     ← "In breve": prima di tutto il resto
  it.theory.mdx     en.theory.mdx
  it.exercises.mdx  en.exercises.mdx
  code/<nome>.starter.py  <nome>.solution.py  <nome>.tests.py   (uno o più esercizi)
src/labs/<slug>/
  Lab.tsx  strings.ts  scenarios.ts  scenarios.test.ts  [model.ts model.test.ts]  [data.schema.ts + test]
[scripts/precompute/<slug>.py → public/data/<slug>/{easy,medium,hard}.json]
[tests/e2e/labs/<slug>.spec.ts]   (facoltativo, per interazioni specifiche)
```
La lezione è "pubblicata" quando esiste `meta.yaml`: da quel momento pagina e test e2e la includono automaticamente.

Ordine dei blocchi nella pagina (fissato in `src/layouts/LessonLayout.astro`, non dagli autori):
header (prerequisiti, conoscenze) → **#nutshell** (In breve) → #preview → #theory → #exercises → #references → #lab → navigazione.

## meta.yaml
```yaml
slug: <slug>                    # = nome cartella, presente in modules.yaml
level: base | intermediate | advanced
readingMinutes: 25
oneLiner: { it: "...", en: "..." }
prerequisites: [slug, ...]       # slug del curriculum (anche non pubblicati: diventano "in arrivo"), mai sé stessa
knowledge: { it: [...], en: [...] }   # stesse quantità nelle due lingue
lab: <slug>                      # deve essere in src/labs/registry.ts
videos:                          # 2–4, ID verificati
  - youtubeId: "xxxxxxxxxxx"     # 11 caratteri
    title: "titolo esatto restituito da oEmbed"
    channel: "nome canale"
    lang: en | it
    start: 0                     # secondi
    why: { it: "...", en: "..." }
readings:                        # 1–3
  - { title: "...", url: "https://...", kind: book | article | course | interactive | video }
```
**Video**: ogni ID va verificato con
`curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json"` e il titolo deve
corrispondere. Mai ID inventati o non verificati. Il `why` descrive davvero il contenuto del video.

## In breve (`<lang>.nutshell.mdx`) — `checkNutshell`
- Prima una spiegazione semplicissima (1–2 paragrafi brevi): di cosa parla la lezione e perché conta, per un principiante
  curioso. 1–2 termini chiave in **grassetto**; in italiano il termine inglese in corsivo tra parentesi alla prima occorrenza.
- Poi **esattamente un** `<Example title="...">` (titolo: poche parole minuscole che nominano l'analogia), con riga vuota
  dopo il tag di apertura e prima della chiusura. Una situazione quotidiana concreta, numeri piccoli e tondi se servono,
  che si chiude ricollegandosi al concetto della lezione. L'analogia deve essere corretta, non fuorviante.
- **Vietati**: formule e qualsiasi carattere `$`, titoli `#`, altri componenti, import.
- 60–220 parole in totale (obiettivo 90–190). Stessa struttura ed esempio in IT ed EN. Modello: `gradient-descent/it.nutshell.mdx`.

## Teoria (`<lang>.theory.mdx`) — `checkTheory`
- Sezioni `##` esatte e in quest'ordine: IT `Intuizione` → `Formalizzazione` → `Derivazione` → `Riepilogo`;
  EN `Intuition` → `Formalization` → `Derivation` → `Summary`. Altre sezioni `##` in mezzo sono ammesse.
- Almeno un `<Callout type="notation">` e un `<Callout type="mistake">` (altri tipi: `insight`, `deep-dive` che è richiudibile).
- Titoli `##`/`###` **appaiati per posizione** tra IT ed EN (stessa sequenza di profondità): serve al cambio lingua.
- L'Intuizione può richiamare l'anteprima ("Nell'anteprima in cima alla pagina…"), ma non ripetere l'In breve.
- Almeno un esempio numerico svolto; ogni numero nei callout e negli esempi deve essere ricalcolato (errore già visto).
- Notazione (spec §9.2, pagina `/it/notation/`): scalari $x$, vettori $\mathbf{x}$, matrici $\mathbf{W}$, parametri
  $\boldsymbol{\theta}$, loss $\mathcal{L}$, learning rate $\eta$, gradiente $\nabla_{\boldsymbol{\theta}}\mathcal{L}$, strato $\mathbf{W}^{(l)}$, indice di passo in basso $t$.
- Niente tabelle markdown (GFM): usare liste o array KaTeX. Formule in `$…$` e `$$…$$` (KaTeX).

## Esercizi (`<lang>.exercises.mdx`) — `checkExercises`, `checkQuizEscapes`
- Tre gruppi in ordine: `<ExerciseGroup kind="conceptual">`, `kind="pen-paper"`, `kind="code"`.
- ≥ 3 `<Quiz>` (props `question`, `options={[{ text, correct?, explanation }]}`, `multiple` per scelta multipla);
  ogni opzione ha una spiegazione. **Dentro `options={[...]}` il TeX vuole backslash doppi** (`\\theta`); in `question="..."` singoli.
  Niente markdown nelle opzioni (passano da `renderMathText`, solo `$…$`). Le opzioni vengono mescolate al build.
- ≥ 2 `<PenPaper title="...">` ciascuno con `<Hint>` facoltativi e **una** `<Solution>` completa e passo-passo.
- ≥ 1 `<CodeExercise title="..." starter={starter} solution={solution} tests={tests} />` con
  `import starter from './code/<nome>.starter.py?raw';` (idem solution, tests) in cima al file.

## Esercizi di codice (`code/*.py`) — eseguiti nei test con la `.venv` e poi in Pyodide
- Python 3 + NumPy (Pyodide 314.0.7, NumPy 2.x). Niente rete, file, input().
- `starter.py`: firma della funzione e docstring bilingue, corpo da completare (deve **fallire** i test).
- `solution.py`: soluzione di riferimento (deve **passare** tutti i test).
- `tests.py`: funzioni `def test_<nome>():` con docstring che contiene righe `it: ...` e `en: ...`;
  ogni `assert` ha un messaggio con due righe `"it: ...\nen: ..."`. Il codice dell'utente è già eseguito nello stesso
  namespace (le funzioni sono disponibili senza import).

## Laboratorio (`src/labs/<slug>/`) — contratto §3.8
- `Lab.tsx`: `export default function Lab({ mode, lang, initialScenario }: LabProps)`; radice
  `<div data-testid="lab" data-lab-id="<slug>" data-mode={mode} className="lab">`.
- `full`: `ScenarioPicker` (3 tab easy/medium/hard), ≥ 1 `Slider`, `Readout` (`data-testid="lab-readout"`) oppure
  `[data-testid="lab-status"]`, i `GuidedPrompt` dello scenario, `Legend` con testo "come leggere il grafico".
  **Muovere il primo `input[type=range]` deve cambiare il testo del readout/status** (test e2e generico).
- `preview`: al massimo 1 controllo, un grafico (`svg` o `canvas`), niente Legend né prompt.
- `scenarios.ts`: 3 scenari con `title`/`description` bilingui, `params`, `prompts` (≥ 3 in totale, ≥ 1 per scenario);
  ogni prompt `{ text, apply, explanation }`. `scenarios.test.ts` **verifica l'esito dichiarato di ogni prompt** usando `model.ts`.
- `strings.ts`: tutte le stringhe del lab in IT/EN.
- Accessibilità: ogni controllo con etichetta e usabile da tastiera; `role="img"` + `aria-label` sui grafici; con
  `prefers-reduced-motion` niente animazione automatica (mostra lo stato finale); contrasto AA in entrambi i temi.
- Colori: **solo token CSS** (`--bg --surface --surface-2 --text --muted --border --accent --path --start --good --bad --warn`),
  mai colori fissi (eccezione: scala viridis per heatmap). Stili del lab in un file CSS? No: usare le classi esistenti di
  `src/styles/lab.css`; se servono classi nuove, prefisso `lab-<slug>-` e aggiungerle in fondo a `lab.css` segnalandolo.
- Mobile: niente scorrimento orizzontale a 360–390 px; niente testo sotto ~11 px reali (diagrammi larghi → riquadro scorrevole).
- Valori non finiti: mai `NaN`/`Infinity` negli attributi SVG; segnalare la divergenza con un badge.

### Lab kit (`src/components/lab-kit/`)
`Slider`, `StepControls`, `ScenarioPicker`, `GuidedPrompt`, `Readout` (etichette TeX), `Legend`, `ContourPlot`, `Plot2D`,
`Surface3D` (sempre con `React.lazy`), `EpochPlayer`, `precomputed.ts` (`useScenarioData`), `useAnimation.ts`
(`usePrefersReducedMotion`, `useStepper`), `scale.ts`, `grid.ts`, `format.ts` (`formatNumber`, `formatVec`), `svg-utils.ts`.
Firme complete: piano `docs/superpowers/plans/2026-10-12-fondazione-mvp.md` §3.7.

Grafici comuni (dal 14/10, tutti disegnati alla larghezza misurata della colonna: niente riquadri scorrevoli su telefono).
**Usali invece di riscriverli nel laboratorio**:
- `Heatmap` — matrice di celle colorate: `scheme` `'sequential'` (viridis) o `'diverging'` (blu < 0 < rosso), `domain`
  fisso consigliato se la matrice cambia nel tempo, etichette di righe e colonne, valori nelle celle solo se il più lungo ci sta (`heatValuesFit`, dal 15/10; altrimenti nessuna cella li mostra),
  `selected` (riga/colonna evidenziata), `onSelect` (clic; dare la stessa scelta da tastiera con cursori o pulsanti),
  `scaleLabel` per la barra dei colori. Funzioni pure `heatColor`, `heatDomain`, `darkTextOn`.
- `BarList` — barre orizzontali con etichetta e valore (probabilità, softmax, componenti di un vettore); valori negativi a
  sinistra di una linea dello zero; `reference` (contorno tratteggiato), `highlight`, `domain` (per probabilità `[0, 1]`). Dal 15/10 la colonna dei valori è
  larga quanto il valore più lungo e le etichette troppo lunghe finiscono con «…» (`barLayout`, `fitLabel`): restano
  comunque da preferire etichette brevi.
- `Histogram` — istogramma di campioni (`yMode` `'density'` confrontabile con una curva in `curves`), `yMax` fisso per
  non far saltare l'asse mentre arrivano campioni; funzione pura `binSamples`.
  Barre e `BarList` sono `--accent` come `lk-series-loss`: per una curva sopra le barre usare un altro colore (`lk-path`).
- `Plot2D` — anche `bands` (zone ombreggiate sull'asse x, es. saturazione) e `cursorAll` (punto su ogni serie).
- `useMeasuredWidth(initial, min, max)` → `{ ref, width }`: larghezza reale di un contenitore per i grafici su misura.
- `useStepper(total, { playing, speed, onEnd, initial })`: `initial` per partire da un passo diverso da 0.
- **TeX nei laboratori**: mai `import katex from 'katex'` (un test lo vieta). Usare `lab-kit/tex`: `<Tex tex=… />`
  (con `as`, `display`, `output`), oppure `renderTex(tex)` nelle funzioni di disegno più `useTex()` in cima al
  componente `Lab` e `suppressHydrationWarning` sull'elemento che riceve l'HTML (React in sviluppo confronta l'innerHTML). KaTeX (~250 KB) si carica così solo quando serve; il server lo usa sempre, quindi l'HTML statico ha
  già le formule. Niente formule calcolate a livello di modulo (`const F = renderTex(…)`): nel browser sarebbero vuote.
- `Legend`: forme generiche `lk-swatch-line`, `lk-swatch-dashed`, `lk-swatch-bar` (barre piene: `BarList`, grafici a barre),
  `lk-swatch-hist` (barre di `Histogram`, opacità 0,55), `lk-swatch-band` (solo bande traslucide, opacità 0,3) da combinare con una classe di colore
  (`lk-series-loss`, `lk-bar-default` o una del laboratorio che imposta `color`).
Manca ancora la retta tangente come componente: disegnarla come serie di `Plot2D`.

### Stub (creato dall'orchestratore prima degli agenti)
```tsx
import { t } from '../../i18n';
import type { LabProps } from '../types';

export default function Lab({ mode, lang }: LabProps) {
  return (
    <div data-testid="lab" data-lab-id="<slug>" data-mode={mode} className="lab lab-stub">
      <p>{t(lang, 'lab.comingSoon')}</p>
    </div>
  );
}
```

## Dati precalcolati (solo se il lab mostra un addestramento)
- `scripts/precompute/<slug>.py`: solo NumPy, **seed fisso**, eseguito con `.venv/Scripts/python -I scripts/precompute/<slug>.py`.
- Scrive `public/data/<slug>/{easy,medium,hard}.json` nel formato `PrecomputedFile`
  (`{ lab, scenario, seed, version, meta, frames: [{ epoch, trainLoss, valLoss?, ... }] }`), ≤ 500 KB ciascuno.
  Conviene salvare **solo i pesi per epoca** e rifare il forward nel browser.
- `src/labs/<slug>/data.schema.ts` (Zod da `'astro/zod'`) + test che valida i 3 file.
- Registrare lo script in `scripts/precompute/run-all.mjs` (lo fa l'orchestratore).
