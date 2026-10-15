---
tags: [progetto, cronologia]
---

# Cronologia

## 12 ottobre 2026: pianificazione
1. **Brief letto**: pagine sull'IA con supporto grafico ai meccanismi matematici.
2. **Piano dei contenuti v1** (`docs/piano-v1-deep-learning.md`):
   - template fisso di pagina;
   - mappa di circa 50 lezioni in 10 moduli;
   - percorso MVP di 12 lezioni;
   - 7 domande aperte.
3. **Risposte dell'utente** alle domande D1–D7, più bilinguismo e prerequisiti espliciti → [[Decisioni]]
4. **Specifica di design** (`docs/superpowers/specs/2026-10-12-visual-theory-deep-learning-design.md`): obiettivi, stack, modello dei contenuti, template, componenti, standard, lezione pilota, test, rischi. Approvata con le scelte: slug in inglese, area Frontiera, git creato più tardi dall'utente.
5. **Verifiche tecniche** con progetti di prova:
   - Astro 7 + MDX + KaTeX + isole React + i18n funziona;
   - in Astro 7 i plugin markdown passano da `unified()`;
   - `z` va importato da `astro/zod`;
   - Pyodide 314.0.7 è raggiungibile dal CDN e include NumPy;
   - ID dei video verificati.
6. **Simulazione Python** dei 3 scenari del laboratorio della discesa del gradiente, per fissare gli esiti degli esempi guidati.
7. **Base del progetto**: dipendenze a versioni fisse, configurazione Astro/Vitest/Playwright, `.venv` con NumPy.
8. **Piano di implementazione con interfacce comuni** (`docs/superpowers/plans/2026-10-12-fondazione-mvp.md`) → [[Metodo di sviluppo con agenti]]

## 12 ottobre 2026: fase 1, fondazione e lezione pilota
- **1a, 3 agenti Sonnet in parallelo:**
  - WS-A: contenuti e i18n;
  - WS-B: esercizi e runner Python;
  - WS-C: lab kit e laboratorio della discesa del gradiente.
- **1b, 2 agenti in parallelo:**
  - WS-D: layout e pagine;
  - WS-E: testo della lezione 2.2.
- **1c, integrazione**: tutto verde al primo colpo; README e script `run-all.mjs`.
- **1d, controllo**: 3 revisori indipendenti, **20 segnalazioni** (1 grave), tutte corrette → [[Revisioni e correzioni]]
- Mia verifica: 323 test unitari e 51 end-to-end verdi, screenshot della pagina pilota.

## 12–13 ottobre 2026: fase 2, capitoli MVP
- **6 agenti Sonnet in parallelo**, uno per capitolo (1, 2, 3, 4, 6, 7): 11 lezioni.
- **Integrazione**: precalcoli rigenerati; 1342 test unitari e 444 end-to-end verdi al primo colpo.
- **Controllo**: 2 revisori, matematica e contenuti da un lato, qualità dei laboratori dall'altro. **15 segnalazioni**, tutte confermate e corrette.
- **Mia verifica finale**:
  - controllo dei tipi senza errori;
  - **1359 test unitari**, **451 end-to-end** (compresi quelli lenti con Pyodide);
  - **13/13 esercizi di codice** eseguiti nel vero Pyodide (le soluzioni passano, le versioni di partenza falliscono);
  - screenshot dei laboratori.
- Ho corretto io un'etichetta tagliata nel piano dei vettori della self-attention.

## 13 ottobre 2026
- Avvio locale su Windows: risolto il blocco degli script di PowerShell (`npm.ps1`) → [[Comandi utili]]
- Creata questa knowledge base Obsidian.
- Nuova regola dell'utente: ogni lezione si apre con **In breve**, una spiegazione molto semplice più un esempio quotidiano. Aggiunti la sezione `#nutshell`, il componente `<Example>`, il controllo `checkNutshell` e i testi per le 12 lezioni (scritti da 3 agenti Sonnet e riletti).
- Creata la skill di progetto **`scrivi-lezione`** per automatizzare la scrittura delle lezioni → [[Metodo di sviluppo con agenti]]
- **Modulo 0 pubblicato** con la skill (workflow di 13 agenti, circa 53 minuti): [[0.1 Vettori e matrici come trasformazioni]], [[0.2 Prodotto scalare e similarità]], [[0.3 Derivate e regola della catena]], [[0.4 Gradiente e derivate parziali]], [[0.5 Probabilità e informazione]]. 15 segnalazioni dei revisori, tutte corrette → [[Revisioni e correzioni]]
- Verifica finale: tipi 0 errori, 1766 unitari, 41 pagine, 624 end-to-end, 19/19 esercizi in Pyodide.
- Repository collegato a GitHub ([Asidual/VisualTheory](https://github.com/Asidual/VisualTheory)): `git init`, `.gitattributes` (LF), primo commit `b16c5f2` e push su `main`.
- Test end-to-end: porta configurabile con `E2E_PORT` (un `astro dev` aperto sulla 4321 veniva riusato dai test).
- Componenti del lab kit sincronizzati su **Claude Design** (progetto «Visual Theory»).
- **Redesign da Claude Design** (pacchetto `Design Change/2026_10_13_Visual Theory.zip`) → [[Decisioni]]:
  - tema giorno **Quaderno** (carta rigata, inchiostro blu, rosso da correzione) e tema notte **Lavagna** (verde, gesso giallo); un solo meccanismo, `data-theme` sempre impostato dallo script in `<head>`;
  - font self-hosted: Source Serif 4 (corpo), Instrument Serif (titoli da 28px in su), JetBrains Mono (etichette e bottoni);
  - nuovo logo «Rete neurale» (`LogoMark.astro`) e favicon giorno/notte;
  - header con selettore IT | EN e pulsante ☾/☀; il link alla Notazione è passato nel footer;
  - nuova home: hero e sezione Aree con i moduli e i pallini delle lezioni, calcolati da `modules.yaml`;
  - bottoni del lab «timbro» (bordo 2px e ombra sfalsata); i `.lk-btn-small` diventano controlli segmentati;
  - `areas.yaml` ha un campo `order`: il loader non conserva l'ordine del file.
  - Verifica: tipi 0 errori, 1767 unitari, 41 pagine, 626 end-to-end.
- **Modulo 2 completato** con la skill (workflow di 12 agenti, circa 58 minuti): [[2.4 SGD, mini-batch ed epoche]], [[2.5 Ottimizzatori]], [[2.6 Learning rate schedule]], [[2.7 Inizializzazione dei pesi]], [[2.8 Gradienti che svaniscono o esplodono]]. Tutti i laboratori calcolano dal vivo nel browser, senza dati precalcolati. 11 segnalazioni dei revisori più 4 mie, tutte corrette → [[Revisioni e correzioni]]
  - Verifica finale: tipi 0 errori, 2209 unitari, 51 pagine, 806 end-to-end, 26/26 esercizi in Pyodide, screenshot a 1280/390/360 px nei due temi.
- **Lezione 1.5 e Modulo 3 fino alla 3.5** (workflow di 13 agenti, circa 74 minuti): [[1.5 Approssimazione universale]], [[3.2 Regolarizzazione L1L2]], [[3.3 Dropout]], [[3.4 Normalizzazione]], [[3.5 Connessioni residue]]. Quattro laboratori calcolano dal vivo (la 3.3 addestra una piccola rete nel browser); la 3.5 usa paesaggi della loss precalcolati con NumPy. 15 segnalazioni dei revisori più 1 mia, tutte corrette → [[Revisioni e correzioni]]
  - Verifica finale: tipi 0 errori, 2681 unitari, 61 pagine, 985 end-to-end, 33/33 esercizi in Pyodide, screenshot a 1280/390/360 px nei due temi.

## 14 ottobre 2026
- **Moduli 4 e 5 della seconda ondata** (workflow di 13 agenti, circa 71 minuti): [[4.2 Padding, stride, dilation, campo recettivo]], [[4.3 Pooling e architettura CNN completa]], [[4.4 Disegna una cifra (MNIST nel browser)]], [[5.1 Reti ricorrenti (RNN)]], [[5.2 LSTM e GRU]]. La 4.4 classifica nel browser la cifra disegnata con una vera CNN (5 994 parametri, 98,77% sul test di MNIST): pesi addestrati una volta con NumPy (`scripts/precompute/mnist-live.py`), inferenza in TypeScript senza nuove dipendenze, dataset in una cache fuori dal repository. Gli altri quattro laboratori calcolano dal vivo. 12 segnalazioni dei revisori più 3 mie, tutte corrette → [[Revisioni e correzioni]]
  - Verifica finale: tipi 0 errori, 3251 unitari, 71 pagine, 1176 end-to-end (6 fallimenti iniziali dovuti a due test scritti male e a una build fatta mentre cambiavo i testi, tutti corretti e rilanciati), 39/39 esercizi in Pyodide, screenshot a 1280/390/360 px nei due temi.
- **Tokenizzazione e Transformer** (workflow di 10 agenti, circa 65 minuti, avviato subito dopo il lotto precedente su richiesta dell'utente): [[6.2 Tokenizzazione (BPE)]], [[7.2 Multi-head attention]], [[7.3 Codifica posizionale]], [[7.4 Il blocco Transformer completo]]. Tutti i laboratori calcolano dal vivo: BPE addestrato nel browser, teste di attenzione con pesi scritti a mano, codifica sinusoidale e RoPE, un piccolo Transformer con pesi casuali. 18 segnalazioni dei revisori più 3 mie, tutte corrette → [[Revisioni e correzioni]]
  - Verifica finale: tipi 0 errori, 3572 unitari, 79 pagine, 46/46 esercizi in Pyodide, screenshot a 1280/390/360 px nei due temi. 1340 end-to-end (1339 al primo giro; l’unico fallito, un timeout del cambio lingua sotto carico nella lezione 2.2, rilanciato passa).
- Commit `edaaa30` con i due lotti (9 lezioni) e push su GitHub, su richiesta dell’utente. Knowledge base riallineata: Home, Test e qualità, Dati precalcolati, Decisioni, Lezioni apprese, Metodo di sviluppo con agenti, Backlog, Roadmap e Guida.
- Commit `4f762a0` con la knowledge base riallineata (36/52) e push, su richiesta dell’utente.
- **Modulo 8, modelli generativi** (workflow di 8 agenti, circa 89 minuti; l’utente aveva chiesto di proseguire con il lotto C subito dopo il commit): [[8.1 Autoencoder e VAE]], [[8.2 GAN]], [[8.3 Modelli di diffusione]]. Con questo lotto la **seconda ondata è completa** (27/27). La 8.1 usa tre VAE con spazio latente 2D addestrati una volta su MNIST con NumPy (`scripts/precompute/vae.py`, β = 0.005, 1 e 12), decoder in TypeScript; la 8.2 addestra una GAN nel browser; la 8.3 è esatta, perché su una miscela di gaussiane il denoiser ideale ha forma chiusa. 20 segnalazioni dei revisori: 10 sui contenuti corrette dagli agenti, 10 sui laboratori corrette da me (non erano arrivate agli agenti di correzione) → [[Revisioni e correzioni]]
  - Verifica finale: tipi 0 errori, 3891 unitari, 85 pagine, 51/51 esercizi in Pyodide, screenshot a 1280/390/360 px nei due temi. 1456 end-to-end (tutti superati al primo giro nella suite completa (14,7 minuti)).
- Commit `06b1da9` con il lotto C e push, su richiesta dell'utente; poi, sempre su richiesta, **rafforzamento della base prima delle lezioni avanzate** → [[Backlog tecnico]]:
  - suite end-to-end in parallelo anche dentro i file (da 14,7 a circa 3,6 minuti) e test del cambio lingua reso stabile;
  - KaTeX fuori dal chunk condiviso dei laboratori (`lab-kit/tex`, caricamento pigro, un test vieta `import katex`);
  - nuovi grafici del kit: `Heatmap`, `BarList`, `Histogram`, bande e cursore su più serie in `Plot2D`; `useMeasuredWidth` al posto di 5 copie locali;
  - CI con GitHub Actions (verifica completa, esercizi in Pyodide, test lenti); `npm run verify:exercises`;
  - corretti due avvisi di idratazione in sviluppo (`rnn`, `residual-connections`: numeri non arrotondati);
  - `PrecomputedFile` con `meta` tipizzato, dipendenze CodeMirror dichiarate, soglia dei chunk motivata.
  - Verifica: tipi 0 errori, 3906 unitari, 85 pagine, tutti superati al primo giro (3,7 minuti build inclusa; prima 14,7), 51/51 esercizi in Pyodide.
- **Lotto D, prime 5 lezioni avanzate (44/52)**: 3.6 data augmentation ed early stopping, 4.5 storia delle architetture (numeri di torchvision), 4.6 cosa «vede» una CNN (salienza, occlusione, Grad-CAM sulla CNN della 4.4), 5.3 seq2seq e prima attenzione, 6.3 spazi latenti (PCA e t-SNE esatto nel browser).
  - Workflow: 13 agenti, circa 102 minuti; 27 segnalazioni, tutte corrette dagli agenti (l'`enum` degli slug nello schema ha evitato segnalazioni perse).
  - Lezione nuova: gli esempi guidati con t-SNE non possono promettere cifre esatte calcolate in Node, perché in Chromium cambiano → [[Revisioni e correzioni]].
  - Verifica: tipi 0 errori, 4392 unitari, 95 pagine, 1668 end-to-end (uno spec corretto), 56/56 esercizi in Pyodide, console pulita in sviluppo.

## 15 ottobre 2026
- Commit e push del lotto D (`01ba611`).
- **Lotto E, Moduli 7 e 8 completi (48/52)**: 7.6 addestramento degli LLM (leggi di scala di Chinchilla, allocazione ottima, DPO contro l'ottimo RLHF), 7.7 efficienza (KV cache, LoRA, quantizzazione, Mixture of Experts), 7.8 Vision Transformer (un piccolo ViT addestrato su MNIST con NumPy, 97,7%), 8.4 normalizing flows e flow matching (esatto su miscele di gaussiane).
  - Workflow: 11 agenti, circa 84 minuti; 24 segnalazioni, tutte corrette dagli agenti.
  - Verifica: tipi 0 errori, 4859 unitari, 103 pagine, 1825/1825 end-to-end al primo giro (4,6 minuti), console pulita in sviluppo, 62/62 esercizi in Pyodide.
- Commit e push del lotto E (`898ca6a`).
- **Lab kit**: `Heatmap` stampa i numeri nelle celle solo se il più lungo ci sta (`heatValuesFit`); `BarList` dimensiona la colonna dei valori sul testo e accorcia le etichette troppo lunghe con «…» (`barLayout`, `fitLabel`); nuovi campioni di legenda `lk-swatch-bar` (barre piene) e `lk-swatch-hist` (istogrammi).
- **Lotto F, area Deep Learning completa (52/52)**: 9.1 esempi avversari (FGSM e PGD sulla vera CNN di MNIST, argomento lineare, addestramento avversario), 9.2 apprendimento contrastivo (InfoNCE, SimCLR dal vivo, CLIP), 9.3 Graph Neural Networks (club di karate di Zachary, GCN con due etichette, oversmoothing e 1-WL), 9.4 interpretabilità meccanicistica (superposition, autoencoder sparso).
  - Workflow: 11 agenti, circa 102 minuti; 23 segnalazioni, tutte corrette dagli agenti.
  - Verifica: tipi 0 errori, 5229 unitari, 111 pagine, 1985/1985 end-to-end al primo giro (4,8 minuti), console pulita in sviluppo, 66/66 esercizi in Pyodide.

Collegamenti: [[Stato attuale]] · [[Roadmap]]
