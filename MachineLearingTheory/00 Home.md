---
tags: [moc, home]
aggiornato: 2026-10-14
---

# Visual Theory — Knowledge base

> [!info] Cos'è
> **Visual Theory** è un sito statico bilingue (IT/EN) che spiega la matematica dell'intelligenza artificiale rendendola **visibile e manipolabile**. Ogni lezione ha sempre teoria, esercizi, video e un laboratorio interattivo. La prima area è *Deep Learning & Neural Networks*.

## Stato in breve (14 ottobre 2026)
- ✅ Piattaforma completa: template delle lezioni, componenti, i18n, Python nel browser, test; tema giorno «Quaderno» e notte «Lavagna».
- ✅ **39 lezioni su 52 pubblicate** in italiano e inglese: tutte le 12 MVP e tutte le 27 della seconda ondata → [[Mappa del curriculum]]
- ✅ Verifiche: 3891 test unitari, 1456 test end-to-end, 85 pagine, 51/51 esercizi di codice nel vero Pyodide.
- ✅ Codice su GitHub ([Asidual/VisualTheory](https://github.com/Asidual/VisualTheory)), ultimo commit `4f762a0`.
- ⏭️ Prossimo passo: le 13 lezioni avanzate, possibilmente dopo i punti del backlog che riguardano tutte le lezioni → [[Roadmap]]

Dettagli → [[Stato attuale]]

## Mappa della knowledge base

### 01 · Progetto
- [[Visione e obiettivi]]: perché esiste e cosa deve ottenere.
- [[Decisioni]]: tutte le scelte prese (D1–D7 e quelle successive).
- [[Cronologia]]: cosa è stato fatto, in che ordine.
- [[Stato attuale]]: cosa funziona oggi, numeri e verifiche.

### 02 · Architettura
- [[Stack tecnico]]
- [[Struttura del repository]]
- [[Modello dei contenuti]]
- [[Template della lezione]]
- [[Internazionalizzazione]]
- [[Esercizi e runner Python]]
- [[Lab kit e contratto dei laboratori]]
- [[Dati precalcolati]]
- [[Test e qualità]]

### 03 · Curriculum
- [[Mappa del curriculum]]: le 52 lezioni previste, con stato e ondata.
- Lezioni pubblicate (39), con una nota ciascuna generata dai file reali:
  - Modulo 0 · Fondamenta matematiche: [[0.1 Vettori e matrici come trasformazioni]] · [[0.2 Prodotto scalare e similarità]] · [[0.3 Derivate e regola della catena]] · [[0.4 Gradiente e derivate parziali]] · [[0.5 Probabilità e informazione]]
  - Modulo 1 · Il neurone e le reti feedforward: [[1.1 Il percettrone]] · [[1.2 Funzioni di attivazione]] · [[1.3 Reti multistrato (MLP)]] · [[1.4 Le reti deformano lo spazio]] · [[1.5 Approssimazione universale]]
  - Modulo 2 · Come impara una rete: [[2.1 Funzioni di perdita]] · [[2.2 Discesa del gradiente]] · [[2.3 Backpropagation]] · [[2.4 SGD, mini-batch ed epoche]] · [[2.5 Ottimizzatori]] · [[2.6 Learning rate schedule]] · [[2.7 Inizializzazione dei pesi]] · [[2.8 Gradienti che svaniscono o esplodono]]
  - Modulo 3 · Generalizzazione e regolarizzazione: [[3.1 Overfitting e underfitting]] · [[3.2 Regolarizzazione L1L2]] · [[3.3 Dropout]] · [[3.4 Normalizzazione]] · [[3.5 Connessioni residue]]
  - Modulo 4 · Reti convoluzionali (CNN): [[4.1 La convoluzione]] · [[4.2 Padding, stride, dilation, campo recettivo]] · [[4.3 Pooling e architettura CNN completa]] · [[4.4 Disegna una cifra (MNIST nel browser)]]
  - Modulo 5 · Sequenze: RNN, LSTM, GRU: [[5.1 Reti ricorrenti (RNN)]] · [[5.2 LSTM e GRU]]
  - Modulo 6 · Rappresentazioni ed embedding: [[6.1 Word embedding]] · [[6.2 Tokenizzazione (BPE)]]
  - Modulo 7 · Transformer e Large Language Model: [[7.1 Self-attention]] · [[7.2 Multi-head attention]] · [[7.3 Codifica posizionale]] · [[7.4 Il blocco Transformer completo]] · [[7.5 Generazione temperatura, top-k, top-p]]
  - Modulo 8 · Modelli generativi: [[8.1 Autoencoder e VAE]] · [[8.2 GAN]] · [[8.3 Modelli di diffusione]]

### 04 · Processo
- [[Metodo di sviluppo con agenti]]: come il lavoro è stato parallelizzato (skill `scrivi-lezione`, un workflow per lotto).
- [[Revisioni e correzioni]]: i problemi trovati dai revisori in ogni lotto e come sono stati risolti.
- [[Lezioni apprese]]: insidie tecniche da ricordare.

### 05 · Roadmap
- [[Roadmap]]: le prossime fasi.
- [[Backlog tecnico]]: miglioramenti aperti.
- [[Aree future]]: Reinforcement Learning e Frontiera.
- [[Guida - aggiungere una lezione]]: checklist operativa.

### 06 · Riferimenti
- [[Comandi utili]]
- [[Fonti e canali]]
- [[Documenti del repository]]
