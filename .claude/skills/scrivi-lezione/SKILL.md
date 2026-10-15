---
name: scrivi-lezione
description: Use when writing, creating or completing one or more lessons ("capitoli", "lezioni", a whole module or wave) of the Visual Theory site — e.g. "scrivi la lezione 2.4", "proseguiamo con la teoria", "crea il modulo 0", "fai la seconda ondata". Automates the full pipeline - preparation of shared files, one Sonnet agent per lesson, integration, independent review, fixes, final verification and knowledge-base update.
---

# Scrivere una lezione di Visual Theory

Pipeline completa per pubblicare lezioni nuove (IT + EN) rispettando tutte le regole del progetto.
Il riferimento di stile, tono e profondità è sempre la lezione pilota **`gradient-descent`** (2.2).

## Regole fisse (non negoziabili)
- **Git**: repository collegato a `https://github.com/Asidual/VisualTheory` (branch `main`). Gli agenti non usano mai git. Tu fai commit e push **solo se l'utente lo chiede**; a fine lotto proponi un commit (messaggio in italiano che elenca le lezioni pubblicate).
- Rispondere all'utente **in italiano**. I contenuti sono sempre in **italiano e inglese**.
- Ogni lezione ha sempre: **In breve** (spiegazione semplice + esempio), anteprima interattiva, teoria, esercizi (quiz, carta e penna, codice eseguibile), referenze (video YouTube verificati + letture), laboratorio completo con 3 scenari.
- Sviluppo **parallelo con agenti Sonnet**, uno per lezione (o per capitolo), con **file disgiunti**; poi integrazione e **controllo indipendente**.
- Su Windows/PowerShell usare `npx.cmd` / `npm.cmd`. In Git Bash `npx` funziona.
- La porta **4321** è quella predefinita dei test e2e, ma l'utente può avere un `astro dev` aperto lì: Playwright lo **riuserebbe** (pagine nuove in 404, test lenti e instabili). Prima di Playwright controlla con `netstat -ano | grep :4321`; se è occupata **non chiudere il processo dell'utente**: lancia i test con `E2E_PORT=4331 npx playwright test ...`. Per far vedere il sito all'utente: `npx.cmd astro dev --port 4400`.

## Input
Uno o più slug (o codici, es. `2.4`), un modulo (`m0`) oppure un'ondata (`second`). Le lezioni devono già esistere in
`src/content/deep-learning/modules.yaml` (slug, codice, ondata, titolo IT/EN). Se l'utente chiede una lezione non in curriculum,
aggiungila prima lì (chiedendo conferma del titolo e della posizione).

Per un lotto grande (più di ~6 lezioni) proponi all'utente di dividerlo in lotti per modulo e procedi un lotto alla volta.

## Procedura

### 1. Preparazione (la fai tu, in linea, prima degli agenti)
1. Leggi `modules.yaml` e verifica quali slug richiesti **non** sono già pubblicati (`src/content/deep-learning/lessons/<slug>/meta.yaml` assente).
2. Per ogni lezione decidi in breve: prerequisiti (slug del curriculum), idea del laboratorio (da `docs/piano-v1-deep-learning.md`, sezione della lezione), se servono **dati precalcolati** (addestramenti) o se il lab è **live**.
3. Modifica tu i **file condivisi** (gli agenti non devono toccarli, per evitare conflitti):
   - `src/labs/registry.ts`: aggiungi gli slug a `labIds`;
   - `src/components/lesson/LabMount.astro`: import statico + un ramo `{id === '<slug>' && <X client:visible mode={mode} lang={lang} />}` per ciascuno;
   - crea per ciascuno uno **stub** `src/labs/<slug>/Lab.tsx` (vedi `reference/contratti.md` § Stub) così il progetto compila mentre gli agenti lavorano;
   - se serve un componente generico nuovo del lab kit o una chiave i18n nuova, aggiungili tu ora (o chiedi agli agenti di implementarli dentro la cartella del loro lab e segnalarlo).
4. Lancia `npx vitest run tests/unit/labs-registry.test.ts` per confermare che registro e LabMount sono coerenti.

### 2. Scrittura (Workflow, un agente Sonnet per lezione)
Esegui un **Workflow** (l'utente ha chiesto esplicitamente lo sviluppo con agenti paralleli per questo progetto) con queste fasi:

| Fase | Agenti | Compito |
|---|---|---|
| Write | 1 per lezione, `model: 'sonnet'` | prompt da `reference/prompt-agente.md`, compilato con slug, codice, titolo, prerequisiti, idea del lab, dati sì/no |
| Integrate | 1 | `npx astro check`, `npx vitest run`, `npx astro build`, `E2E_PORT=<porta libera> npx playwright test --grep-invert @slow`, **tutti in primo piano** (nel lotto A l'agente ha lanciato Playwright in background e ha chiuso senza esito); corregge solo errori di integrazione, elenca il resto |
| Review | 2 in parallelo, sola lettura | (a) matematica e contenuti, (b) laboratorio, UI, accessibilità, mobile — checklist in `reference/revisione.md`; output strutturato con `findings` |
| Fix | 1 per lezione con segnalazioni | verifica scettica di ogni segnalazione, poi corregge quelle reali e rilancia i test della propria lezione |

Nello schema delle segnalazioni il campo `slug` deve essere un **`enum` con gli slug del lotto**: nel lotto C un revisore ha scritto un id della segnalazione al posto dello slug e 10 segnalazioni non sono arrivate a nessun agente Fix. A fine workflow controlla che ogni segnalazione abbia un esito nelle correzioni.
Usa `pipeline()` per Write → (nessuna barriera) e una barriera solo prima di Integrate (serve tutto il codice). Le fasi Review e Fix possono andare in pipeline per lezione.
Nel prompt comune di ogni agente Write di' quali lezioni sono pubblicate e quali escono **nello stesso lotto**: queste ultime non vanno indicate come «in arrivo» (nel lotto E tre lezioni l'hanno fatto).
Nel prompt di ogni agente Write **non** incollare le regole: rimanda a `reference/prompt-agente.md` e passa solo i valori dei campi (slug, codice, titoli, prerequisiti, idea del lab, dati, note). Esempio di riferimento: il workflow del Modulo 0 (13/10/2026), 13 agenti, circa 53 minuti, 15 segnalazioni tutte corrette.
Solo **un agente alla volta** può lanciare `astro build`, `astro check`, `astro dev` o Playwright: gli agenti Write usano solo `npx vitest run <percorsi propri>`.

### 3. Verifica finale (la fai tu)
```
npx astro check
npx vitest run
npx astro build
E2E_PORT=4331 npx playwright test --grep-invert @slow     # build + preview su una porta libera, circa 4 minuti
npm run verify:exercises                                  # = node .claude/skills/scrivi-lezione/scripts/verify-pyodide.mjs
```
- Gli end-to-end girano in parallelo anche dentro lo stesso file (`fullyParallel`): circa 4 minuti per tutta la suite.
  Per ripetere solo una parte: `npm run test:e2e:labs`, `npm run test:e2e:lessons` o il percorso di uno spec.
- Dopo il push la CI di GitHub (`.github/workflows/ci.yml`) ripete verifica completa, esercizi e test lenti: se fallisce, guardala con `gh run list` / `gh run view`.
- `verify-pyodide.mjs` esegue **ogni** esercizio di codice nel vero Pyodide 314.0.7 (soluzione deve passare, starter deve fallire). Se manca il pacchetto, lo script stampa il comando per installarlo in una cartella temporanea.
- Guarda almeno una lezione nuova nel browser (Playwright screenshot) a 1280 px e 390 px, tema chiaro e scuro, e controlla etichette tagliate e testi minuscoli.
- Se qualcosa fallisce, correggilo o rilancia un agente Fix mirato; non dichiarare finito con test rossi.

### 4. Knowledge base Obsidian (`MachineLearingTheory/`)
Aggiorna sempre:
- le note delle lezioni: aggiungi una riga per ogni laboratorio nuovo in `scripts/lab-summaries.json` (descrizione in italiano: cosa si vede, cosa si controlla, i 3 scenari), poi lancia
  `node .claude/skills/scrivi-lezione/scripts/kb-lesson-notes.mjs` dalla radice: rigenera `03 Curriculum/Lezioni/<codice> <Titolo>.md` per **tutte** le lezioni pubblicate (In breve, prerequisiti collegati, struttura della teoria, scenari ed esempi guidati, esercizi, video, letture, chi la richiede) dai file reali;
- `03 Curriculum/Mappa del curriculum.md` (stato pubblicato), `01 Progetto/Stato attuale.md` (numeri: lezioni, test, pagine), `01 Progetto/Cronologia.md`, `04 Processo/Revisioni e correzioni.md` (segnalazioni del lotto), `05 Roadmap/Roadmap.md` e `Backlog tecnico.md` se cambia qualcosa.
- Controlla che non ci siano wikilink rotti.

### 5. Resoconto all'utente
In italiano: lezioni pubblicate (con URL locali `http://localhost:4400/it/deep-learning/<slug>/`), cosa fa ogni laboratorio, numeri della verifica, segnalazioni della revisione e come sono state risolte, eventuali punti aperti.

## File di riferimento
- `reference/contratti.md` — file di una lezione, schema di `meta.yaml`, regole di In breve / teoria / esercizi / codice, contratto del laboratorio, lab kit, dati precalcolati.
- `reference/prompt-agente.md` — prompt da dare a ogni agente di scrittura.
- `reference/revisione.md` — checklist e prompt dei revisori, errori già visti da non ripetere.
- `scripts/verify-pyodide.mjs` — verifica degli esercizi in Pyodide.
- `scripts/kb-lesson-notes.mjs` + `scripts/lab-summaries.json` — rigenerazione delle note di lezione della knowledge base.
- Documenti di progetto: `docs/superpowers/specs/2026-10-12-visual-theory-deep-learning-design.md` (spec), `docs/superpowers/plans/2026-10-12-fondazione-mvp.md` (§3 contratti), `MachineLearingTheory/05 Roadmap/Guida - aggiungere una lezione.md`.
