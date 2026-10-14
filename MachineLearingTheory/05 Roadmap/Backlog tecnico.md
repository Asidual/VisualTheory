---
tags: [roadmap, backlog, debito-tecnico]
aggiornato: 2026-10-14
---

# Backlog tecnico

Punti aperti emersi dalle integrazioni, dalle revisioni e dalla mia verifica finale. Nessuno è bloccante oggi.

## Priorità alta (prima della seconda ondata)
- [ ] **Componenti condivisi mancanti nel lab kit**: istogramma, mappa di calore, bande o zone di saturazione, retta tangente, cursore su più serie in `Plot2D`, classi dei campioni della legenda configurabili, valore iniziale per `useStepper`. Oggi diversi laboratori se li sono costruiti da soli (ActivationPlot, Histogram, Heatmap, WarpPlot…; dal Modulo 2 anche gli istogrammi per strato di `weight-init` e le barre logaritmiche di `vanishing-exploding`; dai Moduli 4–7 quattro mappe di calore diverse in `mnist-live`, `multi-head-attention`, `positional-encoding` e `transformer-block`). Un grafico a barre del kit dovrebbe misurare la larghezza del contenitore come `vanishing-exploding/BarChart.tsx`, invece di scorrere su telefono.
- [ ] **Peso di KaTeX nei laboratori**: il chunk condiviso dello Slider (circa 75 KB gzip) include KaTeX tramite `Readout`. Possibile soluzione: pre-renderizzare al build le etichette TeX del Readout, oppure caricare KaTeX in modo pigro.
- [ ] **Minuti di partenza dei video**: tutti i video hanno `start: 0`. La specifica chiede il punto rilevante del video, verificato.
- [ ] **Test `@slow` di tutti gli esercizi di codice nel vero Pyodide**: oggi in automatico c'è solo quello della pilota. Dal 13/10 c'è lo script `.claude/skills/scrivi-lezione/scripts/verify-pyodide.mjs` (da Node), usato dalla skill; resta da agganciarlo a `npm run verify`/CI.

## Priorità media
- [ ] **Ricerca nel sito** con Pagefind (bilingue): prevista in SP2, non ancora fatta.
- [ ] **`PrecomputedFile<T>` con `meta` tipizzato** (generico): oggi `space-warping` e `overfitting` fanno un cast.
- [ ] **Dichiarare in `package.json`** `@codemirror/language` e `@lezer/highlight`, importati ma presenti solo come dipendenze transitive.
- [x] **`word-embeddings`** e **`mnist-live`** non seguono lo schema `easy`/`medium`/`hard.json`: documentati come eccezioni in [[Dati precalcolati]].
- [x] **Test e2e instabili** (13/10): due test dei laboratori fallivano nella suite completa. Causa: Playwright riusava un `astro dev` già aperto sulla porta 4321 (più lento della build). Ora la porta è configurabile con `E2E_PORT` e la skill controlla la porta prima dei test.
- [ ] **Avviso Vite per i chunk sopra 500 KB** (three.js, CodeMirror): sono caricati in modo pigro, ma si può alzare la soglia o dividerli meglio.
- [ ] **Test del cambio lingua lento sotto carico**: nella suite completa del 14/10 `language switch from a theory sub-section` (lezione 2.2, EN) ha superato i 30 s una volta. Da tenere d'occhio; eventualmente alzare il timeout di quel test.
- [ ] **Durata della suite**: con 36 lezioni la suite end-to-end supera i 1300 test e richiede più di 12 minuti; con le prossime lezioni conviene dividerla (per esempio laboratori e lezioni in due esecuzioni) o aumentare i worker.

## Priorità bassa
- [ ] I `.lab-subtitle` hanno `text-transform: uppercase`, che trasforma le lettere greche (θ → Θ). Nel Modulo 2 i titoli sono stati riscritti a parole; si potrebbe togliere il maiuscolo CSS e scrivere i titoli già in maiuscolo, oppure aggiungere un controllo nei test.
- [ ] A 320 px di larghezza, `sampling` e `loss-functions` scorrono orizzontalmente di qualche pixel (a 360 px e oltre va bene).
- [ ] Linee guida di stile scritte per i laboratori futuri (colori dei dati, densità delle etichette), ricavate dai 12 attuali.

## Git e pubblicazione
- [x] Repository collegato a GitHub (13/10): `Asidual/VisualTheory`, branch `main`, primo commit con tutto il progetto. `.gitattributes` forza LF; `.gitignore` esclude anche log, `.env*`, `workspace.json` di Obsidian e `.claude/settings.local.json`.
- [x] **JSON precalcolati** in `public/data/` versionati.
- [x] Commit dei lotti su richiesta dell'utente: `457a7a9` (2.4–2.8, 1.5, 3.2–3.5), `edaaa30` (4.2–4.4, 5.1–5.2, 6.2, 7.2–7.4), `4f762a0` (knowledge base a 36/52).
- [ ] Valutare una CI (GitHub Actions) che lanci `npm run verify`, `verify-pyodide.mjs` e i test `@slow`.

Collegamenti: [[Roadmap]] · [[Lab kit e contratto dei laboratori]] · [[Stato attuale]]
