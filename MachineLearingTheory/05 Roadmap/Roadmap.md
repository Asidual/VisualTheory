---
tags: [roadmap, pianificazione]
aggiornato: 2026-10-14
---

# Roadmap

Sotto-progetti della specifica (§2), aggiornati con lo stato reale.

| # | Sotto-progetto | Contenuto | Stato |
|---|---|---|---|
| **SP1** | Fondazione + lezione pilota | setup, i18n, layout, componenti, runner Pyodide, home, area e mappa, lezione 2.2, test | ✅ fatto |
| **SP2** | MVP restante | 11 lezioni ★, pipeline dei dati precalcolati, ~~ricerca nel sito~~ | ✅ lezioni e pipeline · ⏳ ricerca (Pagefind) |
| **SP3** | Seconda ondata | 27 lezioni ● (Modulo 0 compreso) | ✅ 27/27 (14/10) |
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
  SP3 Moduli 0 e 2, 1.5, 3.2–3.5    :done, 2026-10-13, 1d
  SP3 Moduli 4–7                    :done, 2026-10-14, 1d
  SP3 Modulo 8 (VAE, GAN, diffusione) :done, 2026-10-14, 1d
  section Prossimo
  Rafforzamento kit + backlog       :2026-10-15, 3d
  section Dopo
  SP4 Avanzati                      :2026-10-18, 7d
  Aree RL e Frontiera               :2026-10-25, 14d
```
*Le date future sono solo indicative: dipendono dalle priorità dell'utente.*

## Prossimo passo: SP4 (avanzati), base rafforzata
La seconda ondata è chiusa (14/10, Modulo 8). Prima delle 13 lezioni avanzate conviene chiudere i punti che riguardano **tutte** le lezioni future (dettagli in [[Backlog tecnico]]):
1. ✅ Componenti condivisi nel kit: `Heatmap`, `BarList`, `Histogram`, bande e cursore su più serie in `Plot2D`, forme della legenda (14/10).
2. ✅ KaTeX fuori dal chunk condiviso dei laboratori, caricato in modo pigro (14/10).
3. ✅ Suite end-to-end da 14,7 a circa 3,6 minuti; CI con GitHub Actions; esercizi nel vero Pyodide in automatico (14/10).
4. Minuti di partenza dei video verificati: oggi `start: 0` ovunque.
5. Ricerca nel sito con Pagefind (bilingue).

## SP3: seconda ondata (27 lezioni)
- ✅ **Modulo 0, matematica** (5, pubblicato il 13/10 con la skill `scrivi-lezione`): vettori e matrici, prodotto scalare, derivate e regola della catena, gradiente, probabilità e informazione.
- ✅ **Modulo 1**: 1.5 approssimazione universale (13/10).
- ✅ **Modulo 2** (5, pubblicato il 13/10 con la skill `scrivi-lezione`): 2.4 SGD e mini-batch, 2.5 ottimizzatori (gara su Rosenbrock), 2.6 schedule del learning rate, 2.7 inizializzazione dei pesi, 2.8 gradienti che svaniscono o esplodono.
- ✅ **Modulo 3** (13/10): 3.2 L1/L2, 3.3 dropout, 3.4 normalizzazione, 3.5 connessioni residue.
- ✅ **Modulo 4** (14/10): 4.2 padding, stride, dilatazione e campo recettivo; 4.3 pooling e CNN completa; 4.4 MNIST nel browser (CNN addestrata in NumPy, inferenza in TypeScript, mappe delle feature).
- ✅ **Modulo 5** (14/10): 5.1 RNN, 5.2 LSTM e GRU.
- ✅ **Modulo 6** (14/10): 6.2 tokenizzazione BPE.
- ✅ **Modulo 7** (14/10): 7.2 multi-head, 7.3 codifica posizionale (RoPE), 7.4 blocco Transformer completo.
- ✅ **Modulo 8** (14/10): 8.1 autoencoder e VAE (tre VAE addestrati su MNIST con NumPy), 8.2 GAN (addestrata dal vivo nel browser), 8.3 diffusione (esatta su miscele di gaussiane 2D, DDPM e DDIM).

## SP4: avanzati (13 lezioni) e nuove aree
- ✅ **Lotto D** (14/10): 3.6 augmentation ed early stopping · 4.5 storia delle architetture · 4.6 cosa vede una CNN · 5.3 seq2seq e prima attenzione · 6.3 spazi latenti (PCA e t-SNE nel browser).
- ✅ **Lotto E** (15/10): 7.6 addestramento degli LLM · 7.7 efficienza (KV cache, LoRA, quantizzazione, MoE) · 7.8 Vision Transformer (ViT addestrato su MNIST) · 8.4 normalizing flows e flow matching.
- ✅ **Lotto F** (15/10): 9.1 esempi avversari · 9.2 apprendimento contrastivo e self-supervised · 9.3 Graph Neural Networks · 9.4 interpretabilità meccanicistica. **Area Deep Learning completa (52/52).**
- Nuove aree → [[Aree future]]

Le idee di dettaglio (teoria, grafica, esercizio d'esempio, video) di ogni lezione sono in `docs/piano-v1-deep-learning.md`.

Collegamenti: [[Mappa del curriculum]] · [[Backlog tecnico]] · [[Metodo di sviluppo con agenti]] · [[Guida - aggiungere una lezione]]
