---
tags: [roadmap, pianificazione]
aggiornato: 2026-10-13
---

# Roadmap

Sotto-progetti della specifica (§2), aggiornati con lo stato reale.

| # | Sotto-progetto | Contenuto | Stato |
|---|---|---|---|
| **SP1** | Fondazione + lezione pilota | setup, i18n, layout, componenti, runner Pyodide, home, area e mappa, lezione 2.2, test | ✅ fatto |
| **SP2** | MVP restante | 11 lezioni ★, pipeline dei dati precalcolati, ~~ricerca nel sito~~ | ✅ lezioni e pipeline · ⏳ ricerca (Pagefind) |
| **SP3** | Seconda ondata | 27 lezioni ● e Modulo 0 | ⏳ prossimo |
| **SP4** | Avanzati e nuove aree | 13 lezioni ○, area Reinforcement Learning, area Frontiera | ⏳ |
| — | Pubblicazione | git, deploy statico, dominio | ⏳ quando lo deciderà l'utente |

```mermaid
gantt
  title Visual Theory: fasi (indicativo)
  dateFormat YYYY-MM-DD
  section Fatto
  Pianificazione e specifica        :done, 2026-10-12, 1d
  SP1 Fondazione + pilota           :done, 2026-10-12, 1d
  SP2 Capitoli MVP                  :done, 2026-10-12, 2d
  section Prossimo
  Rafforzamento kit + backlog       :active, 2026-10-14, 3d
  SP3 Modulo 0                      :2026-10-17, 4d
  SP3 Seconda ondata (moduli 1–8)   :2026-10-21, 10d
  section Dopo
  SP4 Avanzati                      :2026-11-01, 10d
  Aree RL e Frontiera               :2026-11-11, 14d
```
*Le date future sono solo indicative: dipendono dalle priorità dell'utente.*

## Prossimo passo consigliato: rafforzare la base prima di SP3
Prima di lanciare altri agenti per capitolo conviene chiudere i punti che riguardano **tutte** le lezioni future (dettagli in [[Backlog tecnico]]):
1. Componenti condivisi mancanti nel kit: istogramma, mappa di calore, bande o zone, cursore su più serie, legenda flessibile.
2. Alleggerire KaTeX nei laboratori: circa 75 KB in più per ogni laboratorio.
3. Minuti di partenza dei video verificati: oggi `start: 0` ovunque.
4. Ricerca nel sito con Pagefind (bilingue).
5. Un test `@slow` che esegua tutti gli esercizi di codice nel vero Pyodide (oggi fatto a mano).

## SP3: seconda ondata (27 lezioni)
- ✅ **Modulo 0, matematica** (5, pubblicato il 13/10 con la skill `scrivi-lezione`): vettori e matrici, prodotto scalare, derivate e regola della catena, gradiente, probabilità e informazione.
- ✅ **Modulo 1**: 1.5 approssimazione universale (13/10).
- ✅ **Modulo 2** (5, pubblicato il 13/10 con la skill `scrivi-lezione`): 2.4 SGD e mini-batch, 2.5 ottimizzatori (gara su Rosenbrock), 2.6 schedule del learning rate, 2.7 inizializzazione dei pesi, 2.8 gradienti che svaniscono o esplodono.
- ✅ **Modulo 3** (13/10): 3.2 L1/L2, 3.3 dropout, 3.4 normalizzazione, 3.5 connessioni residue.
- ✅ **Modulo 4** (14/10): 4.2 padding, stride, dilatazione e campo recettivo; 4.3 pooling e CNN completa; 4.4 MNIST nel browser (CNN addestrata in NumPy, inferenza in TypeScript, mappe delle feature).
- ✅ **Modulo 5** (14/10): 5.1 RNN, 5.2 LSTM e GRU.
- ✅ **Modulo 6** (14/10): 6.2 tokenizzazione BPE.
- ✅ **Modulo 7** (14/10): 7.2 multi-head, 7.3 codifica posizionale (RoPE), 7.4 blocco Transformer completo.
- **Modulo 8**: 8.1 VAE, 8.2 GAN, 8.3 diffusione.

## SP4: avanzati (13 lezioni) e nuove aree
- 3.6 augmentation ed early stopping · 4.5 storia delle architetture · 4.6 cosa vede una CNN · 5.3 seq2seq · 6.3 spazi latenti · 7.6 addestramento degli LLM · 7.7 efficienza (KV cache, MoE, LoRA) · 7.8 Vision Transformer · 8.4 flows · 9.1–9.4 (esempi avversari, apprendimento contrastivo, GNN, interpretabilità meccanicistica).
- Nuove aree → [[Aree future]]

Le idee di dettaglio (teoria, grafica, esercizio d'esempio, video) di ogni lezione sono in `docs/piano-v1-deep-learning.md`.

Collegamenti: [[Mappa del curriculum]] · [[Backlog tecnico]] · [[Metodo di sviluppo con agenti]] · [[Guida - aggiungere una lezione]]
