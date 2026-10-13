# Visual Theory

Sito statico bilingue (italiano / English) che insegna la matematica del deep learning con
laboratori interattivi, esercizi (quiz, carta e penna, codice Python che gira nel browser) e
riferimenti verificati. Costruito con Astro 7, MDX, React (isole `client:visible`) e Pyodide.

Stato attuale: fondazione (template di lezione, lab kit, runner Python) e le 12 lezioni MVP, ciascuna con
laboratorio completo, esercizi e test: 1.1 `perceptron`, 1.2 `activation-functions`, 1.3 `mlp`, 1.4 `space-warping`,
2.1 `loss-functions`, 2.2 `gradient-descent` (lezione pilota), 2.3 `backpropagation`, 3.1 `overfitting`,
4.1 `convolution`, 6.1 `word-embeddings`, 7.1 `self-attention`, 7.5 `sampling`. Le altre lezioni sono in
`src/content/deep-learning/modules.yaml` ma non ancora pubblicate (compaiono come "in arrivo").

Documenti di riferimento:

- Specifica: `docs/superpowers/specs/2026-10-12-visual-theory-deep-learning-design.md`
- Piano di implementazione e contratti: `docs/superpowers/plans/2026-10-12-fondazione-mvp.md`
- Piano dei contenuti: `docs/piano-v1-deep-learning.md`

## Requisiti

- Node >= 22.12
- Python 3 con un virtualenv `.venv` nella radice (solo per gli script di precalcolo e per
  verificare le soluzioni degli esercizi di codice): `python -m venv .venv` e poi
  `.venv/Scripts/pip install -r scripts/precompute/requirements.txt` (Windows) oppure
  `.venv/bin/pip install ...` (Linux/macOS).
- Chromium per Playwright: `npx playwright install chromium`

```
npm install
```

## Comandi

| Comando | Cosa fa |
|---|---|
| `npm run dev` | server di sviluppo su http://localhost:4321 |
| `npm run build` | build statica in `dist/` |
| `npm run preview` | serve `dist/` (usato dai test e2e) |
| `npm run check` | `astro check`: tipi di `.astro`, `.ts`, `.tsx` |
| `npm test` | test unitari (vitest), inclusa la validazione di tutti i contenuti |
| `npm run test:e2e` | test end-to-end Playwright, esclusi i `@slow` (fa prima la build) |
| `npm run test:e2e:slow` | test `@slow`: scaricano davvero Pyodide dalla CDN (circa 25 s) |
| `npm run precompute` | esegue ogni `scripts/precompute/*.py` con `.venv` (deterministico: rigenera `public/data/**` e `src/labs/word-embeddings/embeddings.ts`) |
| `npm run verify` | `check` + `test` + `build` + `test:e2e` |

Prima di considerare un cambiamento concluso: `npm run verify` e `npm run test:e2e:slow`.

Per pubblicare in una sottocartella (ad esempio GitHub Pages) imposta `BASE_PATH` e `SITE_URL`
prima della build, ad esempio `BASE_PATH=/visual-theory/ SITE_URL=https://utente.github.io npm run build`.
Tutti i link interni passano da `withBase()` in `src/lib/paths.ts`. Con Git Bash su Windows
`BASE_PATH=/x` viene alterato da MSYS: usa PowerShell oppure `MSYS_NO_PATHCONV=1`.

## Struttura

```
src/
  content/
    areas.yaml                       aree del sito (active / planned)
    notation.ts                      tabella delle convenzioni di notazione
    schemas.ts                       schemi Zod di meta.yaml, modules.yaml, areas.yaml
    deep-learning/
      modules.yaml                   curriculum: moduli e lezioni (slug, codice, wave, titoli IT/EN)
      lessons/<slug>/                una cartella per lezione pubblicata
        meta.yaml                    metadati, prerequisiti, video, letture
        it.theory.mdx  en.theory.mdx
        it.exercises.mdx  en.exercises.mdx
        code/                        starter, soluzione e test Python degli esercizi di codice
  content.config.ts                  content collections di Astro
  i18n/                              it.json, en.json (tutti i testi dell'interfaccia), t()
  lib/
    paths.ts                         withBase, percorsi di lezioni/aree, switchLangPath
    curriculum.ts                    navigazione tra lezioni, prerequisiti, stato "pubblicata"
    content-rules.ts                 regole sui contenuti (sezioni della teoria, esercizi)
    math-text.ts                     testo con $...$ per quiz e risultati
    python/                          runner Pyodide in Web Worker, driver dei test, timeout 10 s
    site-data.ts                     accesso ai dati dalle pagine
  components/
    lab-kit/                         Slider, ContourPlot, Plot2D, Surface3D, Readout, ...
    exercises/                       Quiz, PenPaper, Hint, Solution, CodeExercise, ...
    content/                         Callout
    lesson/                          LessonHeader, VideoEmbed, Toc, LabMount, ...
    site/                            SiteHeader, SiteFooter
    mdx-components.ts                mappa dei componenti disponibili in MDX
  labs/
    registry.ts                      elenco degli id dei laboratori
    types.ts                         tipi condivisi dei laboratori
    <id>/                            Lab.tsx, strings.ts, scenarios.ts, model.ts, model.test.ts
  layouts/                           BaseLayout, LessonLayout (ordine fisso dei blocchi)
  pages/[lang]/                      home, area, notazione, lezione
  styles/                            global.css (token), content.css, exercises.css, lab.css
public/data/<lab-id>/                dati precalcolati dei laboratori (JSON)
scripts/precompute/                  script Python che producono i JSON; run-all.mjs li esegue tutti
tests/
  unit/                              vitest
  e2e/                               Playwright (site, lesson, python, labs/<id>.spec.ts)
  helpers/                           utilità condivise dai test
```

Ordine dei blocchi di ogni lezione: intestazione, In breve (`#nutshell`: spiegazione semplice + un esempio
quotidiano, da `<lang>.nutshell.mdx`), anteprima (`#preview`), teoria (`#theory`),
esercizi (`#exercises`), referenze (`#references`), laboratorio completo (`#lab`), navigazione.

Convenzioni fisse: URL sempre con prefisso lingua e barra finale (`/it/deep-learning/gradient-descent/`),
slug in inglese e identici nelle due lingue, testi dell'interfaccia solo tramite chiavi i18n o
`strings.ts` del laboratorio, colori solo tramite i token CSS di `global.css`, notazione matematica
come in `src/content/notation.ts` (pagina "Notazione").

## Come aggiungere una lezione

Checklist della specifica (§9.1). Una lezione è pubblicabile quando:

1. `modules.yaml` contiene già la lezione (slug, codice, wave, titoli IT/EN); in caso contrario aggiungila nel modulo giusto.
2. Crea `src/content/deep-learning/lessons/<slug>/meta.yaml` con `slug`, `level`, `readingMinutes`,
   `oneLiner` (IT/EN), `prerequisites` (slug presenti in `modules.yaml`, anche se non ancora pubblicati),
   `knowledge`, `lab` (un id di `src/labs/registry.ts`), `videos` e `readings`.
   L'esistenza di `meta.yaml` è ciò che rende la lezione pubblicata.
3. Scrivi i quattro file MDX: `it.theory.mdx`, `en.theory.mdx`, `it.exercises.mdx`, `en.exercises.mdx`.
   - Teoria: sezioni `## ` con questi nomi esatti, nell'ordine *Intuizione, Formalizzazione, Derivazione, Riepilogo*
     (EN: *Intuition, Formalization, Derivation, Summary*). Sono ammesse sezioni extra in mezzo, ad esempio
     "Quando le cose vanno storte". Almeno un callout `notation` e uno `mistake`; l'intuizione prima della formula.
   - Esercizi: almeno 3 `<Quiz>`, almeno 2 `<PenPaper>` ciascuno con la sua `<Solution>`, almeno 1 `<CodeExercise>`
     con `starter`, `solution` e `tests` importati con `?raw` da `./code/*.py`.
   - Nelle stringhe di `<Quiz question="...">` un solo backslash; dentro `options={[...]}` backslash raddoppiati.
   - I test Python usano docstring `it: ...` / `en: ...` per le etichette; verifica che la soluzione li superi
     (`.venv/Scripts/python`, concatenando soluzione e test).
4. Referenze: 2-4 video con id YouTube verificato e timestamp controllato, 1-3 letture.
5. Il laboratorio indicato in `lab` deve essere completo (vedi sotto).
6. `npm run verify` e `npm run test:e2e:slow`. `tests/unit/lessons.test.ts` e `tests/e2e/lesson.spec.ts` sono guidati
   dai dati: scoprono da soli le nuove lezioni e le controllano in entrambe le lingue.

## Come aggiungere un laboratorio

1. Aggiungi l'id a `src/labs/registry.ts` (se non c'è già).
2. Crea `src/labs/<id>/` con `Lab.tsx` (`export default function Lab(props: LabProps)`), `strings.ts`,
   `scenarios.ts` e, se c'è matematica non banale, `model.ts` puro con `model.test.ts`.
   Il laboratorio di riferimento è `src/labs/gradient-descent/`.
3. DOM obbligatorio: radice `<div data-testid="lab" data-lab-id="<id>" data-mode="preview|full">`.
   - `full`: `ScenarioPicker` con 3 scenari (`easy`, `medium`, `hard`), almeno uno `Slider`, `Readout`
     (`data-testid="lab-readout"`), almeno 3 `GuidedPrompt` in totale (almeno uno per scenario), `Legend` con
     la spiegazione "come leggere il grafico". Muovere il primo `input[type=range]` deve cambiare il testo di
     `lab-readout` (o di `lab-status`).
   - `preview`: al massimo un controllo, un grafico (`svg` o `canvas`), niente legenda né prompt.
4. Accessibilità: ogni controllo usabile da tastiera e con etichetta, `role="img"` + `aria-label` sui grafici,
   con `prefers-reduced-motion` niente autoplay (mostrare lo stato finale), valori non finiti mai negli attributi SVG.
5. Registra il laboratorio in `src/components/lesson/LabMount.astro` (un ramo esplicito per id, con `client:visible`);
   `tests/unit/labs-registry.test.ts` verifica che ogni id abbia `Lab.tsx` e compaia in `LabMount.astro`.
6. Se serve un precalcolo (addestramenti, risultati pesanti): scrivi `scripts/precompute/<id>.py` (solo NumPy,
   seed fisso) che scrive JSON in `public/data/<id>/<scenario>.json`; nel lab leggili con `useScenarioData`
   di `lab-kit/precomputed.ts`. Genera con `npm run precompute` e versiona i JSON.
7. Test e2e specifico in `tests/e2e/labs/<id>.spec.ts`, riusando gli helper di `tests/e2e/helpers.ts`
   (in particolare `hydrated()`: le isole `client:visible` perdono i click fatti prima dell'idratazione).

## Python nel browser

Gli esercizi di codice usano Pyodide 314.0.7 dalla CDN jsDelivr, caricato solo al primo uso in un Web Worker,
con NumPy precaricato. L'esecuzione ha un timeout di 10 s (il timer parte solo quando Pyodide è pronto): al
timeout il worker viene ricreato e compare "Tempo scaduto". Se la CDN non è raggiungibile compare un messaggio
di errore e i pulsanti restano utilizzabili.

## Note

- La build segnala chunk oltre 500 kB: sono three.js (vista 3D del laboratorio gradient-descent, lazy) e CodeMirror
  (`CodeRunner`, caricato solo quando l'esercizio di codice diventa visibile). Nessuno dei due è nel JS iniziale.
- Laboratori con dati precalcolati (JSON in `public/data/<id>/`): `space-warping`, `overfitting`. `word-embeddings`
  usa invece un insieme statico unico: `scripts/precompute/word-embeddings.py` genera `src/labs/word-embeddings/embeddings.ts`
  (importato dal lab, niente fetch) e una copia scaricabile `public/data/word-embeddings/embeddings.json`.
- Il kit non ha ancora heat map, istogrammi o grafici con bande: ogni lab ne ha di propri nella sua cartella, con
  stili locali (`*.css` o `styles.ts`) che usano solo i token globali.
- Repository: https://github.com/Asidual/VisualTheory (branch `main`). `.gitattributes` forza i fine riga LF.
