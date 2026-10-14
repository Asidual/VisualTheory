---
tags: [guida, checklist, lezione]
---

# Guida: aggiungere una lezione

> [!tip] Automatizzata
> In Claude Code basta chiedere "scrivi la lezione 2.4" (o un modulo, o un'ondata): la skill di progetto **`scrivi-lezione`** (`.claude/skills/scrivi-lezione/`) esegue tutta questa checklist con agenti Sonnet in parallelo, revisione indipendente, verifica finale e aggiornamento di questa knowledge base.

## 1. Prerequisiti
- [ ] La lezione è già in `src/content/deep-learning/modules.yaml` (slug, codice, ondata, titolo IT/EN).
- [ ] L'id del laboratorio (= slug) è in `src/labs/registry.ts` ed è montato in `src/components/lesson/LabMount.astro`. Per le 12 lezioni MVP è già fatto; per le nuove va aggiunto.

## 2. Contenuti (`src/content/deep-learning/lessons/<slug>/`)
- [ ] `meta.yaml`: livello, minuti, `oneLiner` IT/EN, prerequisiti (slug esistenti), conoscenze necessarie, `lab`, **2–4 video con ID verificato**, **1–3 letture**.
- [ ] `it.nutshell.mdx` ed `en.nutshell.mdx` (**In breve**): spiegazione molto semplice + un solo `<Example title="...">` quotidiano; niente `$`, titoli o altri componenti; 60–220 parole.
- [ ] `it.theory.mdx` ed `en.theory.mdx`:
  - [ ] sezioni `## Intuizione` / `## Formalizzazione` / `## Derivazione` / `## Riepilogo` (EN `Intuition` / `Formalization` / `Derivation` / `Summary`), in ordine;
  - [ ] almeno un `<Callout type="notation">` e un `<Callout type="mistake">`;
  - [ ] titoli `###` appaiati tra le due lingue; termine inglese tra parentesi alla prima occorrenza nel testo italiano.
- [ ] `it.exercises.mdx` ed `en.exercises.mdx`, con i tre `<ExerciseGroup>`:
  - [ ] **≥ 3 quiz**, con backslash doppi dentro `options={[...]}`;
  - [ ] **≥ 2 esercizi carta e penna**, ognuno con `<Solution>`;
  - [ ] **≥ 1 esercizio di codice**.
- [ ] `code/<nome>.starter.py`, `.solution.py`, `.tests.py`: docstring e `assert` con righe `it:`/`en:`; la soluzione passa, la versione di partenza no.

## 3. Laboratorio (`src/labs/<slug>/`)
- [ ] `model.ts` (solo matematica) + `model.test.ts`
- [ ] `scenarios.ts`: 3 scenari, almeno 3 esempi guidati (almeno 1 per scenario) + `scenarios.test.ts` che ne verifica gli esiti
- [ ] `strings.ts` (IT/EN), `Lab.tsx` con modalità `preview` e `full`, nel rispetto del [[Lab kit e contratto dei laboratori|contratto]]
- [ ] se servono dati: `scripts/precompute/<slug>.py` (seed fisso) → `public/data/<slug>/*.json` (≤ 500 KB) + `data.schema.ts` e test → [[Dati precalcolati]]
- [ ] `tests/e2e/labs/<slug>.spec.ts` (obbligatorio dal 14/10): i tre scenari, almeno un esempio guidato seguito alla lettera, l’anteprima, nessuno scorrimento orizzontale a 360 px

## 4. Verifica
```
npx.cmd vitest run src/labs/<slug> tests/unit/lessons.test.ts
npm.cmd run verify
npm.cmd run test:e2e:slow
node .claude/skills/scrivi-lezione/scripts/verify-pyodide.mjs
```
- [ ] Non modificare i sorgenti mentre gira `astro build` (errore di idratazione #418) → [[Lezioni apprese]]
- [ ] Guardare la lezione nel browser in IT ed EN, a 1280 px e a 390 px, in tema chiaro e scuro.
- [ ] Aggiornare questa knowledge base: riga del laboratorio in `.claude/skills/scrivi-lezione/scripts/lab-summaries.json` e poi `kb-lesson-notes.mjs` (rigenera le note in `03 Curriculum/Lezioni/`), [[Mappa del curriculum]], [[Stato attuale]], [[Cronologia]], [[Revisioni e correzioni]].

Collegamenti: [[Modello dei contenuti]] · [[Template della lezione]] · [[Comandi utili]]
