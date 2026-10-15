---
tags: [roadmap, backlog, debito-tecnico]
aggiornato: 2026-10-14
---

# Backlog tecnico

Punti aperti emersi dalle integrazioni, dalle revisioni e dalla mia verifica finale. Nessuno è bloccante oggi.

## Priorità alta (prima della seconda ondata)
- [x] **Componenti condivisi nel lab kit** (14/10): `Heatmap` (sequenziale viridis o divergente, valori nelle celle, riga/colonna evidenziata, barra dei colori), `BarList` (barre orizzontali con etichetta e valore, anche negative), `Histogram` (campioni in densità o conteggi, curve sovrapposte), `Plot2D` con `bands` e `cursorAll`, forme generiche della legenda (`lk-swatch-line`, `-dashed`, `-band`), `useStepper` con `initial`, `useMeasuredWidth` (5 copie identiche nei laboratori sostituite dal kit). I laboratori esistenti tengono i loro grafici: i nuovi si usano dalle lezioni avanzate in poi. Resta fuori la retta tangente (si disegna come serie di `Plot2D`).
- [x] **Peso di KaTeX nei laboratori** (14/10): KaTeX non è più nel chunk condiviso dello Slider (da 263 KB a 6,6 KB, 2,8 KB gzip). Il modulo `lab-kit/tex` lo carica con un `import()` dinamico dopo l'idratazione; il server lo usa sempre, quindi l'HTML statico contiene già le formule. Un test vieta `import katex` nei laboratori. Il chunk di KaTeX (77 KB gzip) si scarica ancora sulle pagine dove un laboratorio mostra formule, ma non ritarda più l'interattività. Possibile passo successivo: caricarlo solo alla prima interazione (attenzione alle formule che cambiano senza interazione).
- [ ] **Minuti di partenza dei video**: tutti i video hanno `start: 0`. La specifica chiede il punto rilevante del video, verificato.
- [x] **Esercizi di codice nel vero Pyodide in automatico** (14/10): `npm run verify:exercises` e il job `exercises` della CI.

## Priorità media
- [ ] **Ricerca nel sito** con Pagefind (bilingue): prevista in SP2, non ancora fatta.
- [x] **`PrecomputedFile<T, M>` con `meta` tipizzato** (14/10): `space-warping` non fa più il cast; `overfitting` lo tiene dove valida i dati a run time.
- [x] **Dichiarate in `package.json`** (14/10) `@codemirror/language` 6.13.1 e `@lezer/highlight` 1.2.5.
- [x] **`word-embeddings`** e **`mnist-live`** non seguono lo schema `easy`/`medium`/`hard.json`: documentati come eccezioni in [[Dati precalcolati]].
- [x] **Test e2e instabili** (13/10): due test dei laboratori fallivano nella suite completa. Causa: Playwright riusava un `astro dev` già aperto sulla porta 4321 (più lento della build). Ora la porta è configurabile con `E2E_PORT` e la skill controlla la porta prima dei test.
- [x] **Avviso Vite per i chunk sopra 500 KB** (14/10): soglia a 600 KB in `astro.config.mjs`, con il motivo (three.js 575 KB e CodeMirror 470 KB si caricano solo quando servono). Un chunk più grande è una novità da guardare.
- [x] **Test del cambio lingua instabile sotto carico** (14/10): la causa era nel test. `lang` sull'`<html>` è impostato appena il browser legge il tag, prima del corpo; il conteggio dell'id arrivava troppo presto. Ora è un'asserzione che riprova (`toHaveCount(1)`).
- [x] **Durata della suite** (14/10): `fullyParallel: true` in `playwright.config.ts`. Prima i test di uno stesso file giravano in serie: i ~1100 di `lesson.spec.ts` occupavano un solo worker per 13 minuti. Ora la suite completa dura circa 3,6 minuti build inclusa (prima 14,7). Script mirati: `npm run test:e2e:labs`, `npm run test:e2e:lessons`.

- [ ] **Avvisi di idratazione in sviluppo**: numeri non arrotondati negli attributi SVG o negli stili differiscono nell'ultima cifra tra Node e browser (corretti il 14/10 in `rnn` e `residual-connections`). La regola è nella checklist dei revisori; un controllo automatico richiederebbe gli end-to-end su `astro dev`.
- [ ] **`astro dev` esaurisce la memoria** dopo aver aperto tutte le 39 lezioni di fila (heap di Node pieno, 14/10): per sessioni lunghe `NODE_OPTIONS=--max-old-space-size=8192`.

- [x] **Kit: valori nelle celle di `Heatmap`** (15/10): ora si stampano solo se il numero più lungo ci sta (`heatValuesFit`). `cnn-interpretability` tiene ancora il suo `cellValuesFit`, equivalente.
- [x] **Kit: colonne di `BarList`** (15/10): la colonna dei valori è larga quanto il valore più lungo; le etichette lasciano alle barre almeno il 35% e, se non stanno, finiscono con «…» (testo intero nel `title`).
- [x] **Kit: campione di legenda per barre piene** (15/10): `lk-swatch-bar` (piene) e `lk-swatch-hist` (istogrammi, opacità 0,55); `lk-swatch-band` resta per le bande. Corretto il campione dell'istogramma della 8.4; i laboratori più vecchi che usano `lk-swatch-band` per barre piene vanno ripassati.

## Priorità bassa
- [ ] I `.lab-subtitle` hanno `text-transform: uppercase`, che trasforma le lettere greche (θ → Θ). Nel Modulo 2 i titoli sono stati riscritti a parole; si potrebbe togliere il maiuscolo CSS e scrivere i titoli già in maiuscolo, oppure aggiungere un controllo nei test.
- [ ] A 320 px di larghezza, `sampling` e `loss-functions` scorrono orizzontalmente di qualche pixel (a 360 px e oltre va bene).
- [ ] Linee guida di stile scritte per i laboratori futuri (colori dei dati, densità delle etichette), ricavate dai 12 attuali.

## Git e pubblicazione
- [x] Repository collegato a GitHub (13/10): `Asidual/VisualTheory`, branch `main`, primo commit con tutto il progetto. `.gitattributes` forza LF; `.gitignore` esclude anche log, `.env*`, `workspace.json` di Obsidian e `.claude/settings.local.json`.
- [x] **JSON precalcolati** in `public/data/` versionati.
- [x] Commit dei lotti su richiesta dell'utente: `457a7a9` (2.4–2.8, 1.5, 3.2–3.5), `edaaa30` (4.2–4.4, 5.1–5.2, 6.2, 7.2–7.4), `4f762a0` (knowledge base a 36/52).
- [x] **CI con GitHub Actions** (14/10): `.github/workflows/ci.yml` con tre job a ogni push su `main` e nelle pull request: `verify` (tipi, unitari, build ed end-to-end, con un nuovo tentativo e il report in caso di errore), `exercises` (tutti gli esercizi nel vero Pyodide), `slow` (i test `@slow`). Node 22 su Ubuntu; controllato che nessun import dipenda da maiuscole e minuscole (Linux le distingue).

Collegamenti: [[Roadmap]] · [[Lab kit e contratto dei laboratori]] · [[Stato attuale]]
