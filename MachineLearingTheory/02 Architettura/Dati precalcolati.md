---
tags: [architettura, dati, precalcolo]
---

# Dati precalcolati

Interpretazione della decisione D5 ([[Decisioni]]):
- la **matematica leggera** si calcola **dal vivo** in TypeScript: passi del gradiente, convoluzioni, softmax, attenzione, campionamento;
- l'**addestramento di reti** si **precalcola** in Python e il browser lo riproduce epoca per epoca;
- in entrambi i casi ogni laboratorio ha **3 scenari** di difficoltà crescente.

## Pipeline
```mermaid
graph LR
  P[scripts/precompute/&lt;lab&gt;.py<br/>numpy, seed fisso] -->|.venv/Scripts/python| J[public/data/&lt;lab&gt;/easy, medium, hard.json]
  J -->|fetch + useScenarioData| L[Lab.tsx + EpochPlayer]
  S[data.schema.ts Zod] -->|test| J
```
- Tutto si rigenera con `npm run precompute` (`scripts/precompute/run-all.mjs`): esegue ogni script con la `.venv` e si ferma al primo errore.
- Formato comune `PrecomputedFile`: `{ lab, scenario, seed, version, meta, frames: [{ epoch, trainLoss, valLoss?, …payload }] }`.
- Budget: **≤ 500 KB** per file. I file attuali pesano tra 1 e 50 KB.
- I JSON generati vanno **versionati**, così il sito si costruisce senza Python.

## Laboratori con dati precalcolati
| Laboratorio | Cosa c'è nei dati | Peso |
|---|---|---|
| [[1.4 Le reti deformano lo spazio]] | pesi di una rete tanh addestrata con Adam (seed 20261012) per ogni epoca salvata, sui 3 dataset separabile, XOR e due spirali; il browser ricalcola il forward per deformare la griglia | 25 / 29 / 40 KB |
| [[3.1 Overfitting e underfitting]] | fit polinomiali di grado 1–15 ed errori train/validation su 3 dataset (rumore e dimensione diversi) | circa 7 KB ciascuno |
| [[3.5 Connessioni residue]] | sezioni del paesaggio della loss (con e senza connessioni residue) per i 3 scenari, calcolate con NumPy (`scripts/precompute/residual-connections.py`) | 45–50 KB |
| [[4.4 Disegna una cifra (MNIST nel browser)]] | pesi di una piccola CNN (5 994 parametri) addestrata su MNIST con NumPy (seed 4404, 98,77% sul test), curva di addestramento, accuratezza con le cifre spostate, cifre di esempio; il browser fa l'inferenza in TypeScript. Il dataset si scarica una volta in una cache nella cartella temporanea di sistema, **mai** nel repository | 44 + 35 + 1 + 1 KB (92 KB in tutto) |
| [[8.1 Autoencoder e VAE]] | tre VAE con spazio latente 2D (MLP 784→256→2, seed 8101, 12 epoche) addestrati su MNIST con NumPy (`scripts/precompute/vae.py`) con β = 0.005, 1 e 12: per ciascuno il decoder (matrice grande quantizzata int8 in base64), μ e σ delle prime 600 cifre di test, curve di addestramento e decodifiche di riferimento che il decoder TypeScript deve riprodurre; `digits.json` con etichette, 10 cifre per classe e immagini medie | 337–339 KB per modello + 117 KB (1,1 MB in tutto) |
| [[6.1 Word embedding]] | spazio didattico di circa 60 parole (`src/labs/word-embeddings/embeddings.ts` + copia in `public/data/word-embeddings/embeddings.json`) | circa 9 KB |

> [!note] Eccezione
> `word-embeddings` non segue lo schema `easy`/`medium`/`hard.json`: ha un unico insieme di vettori condiviso dai 3 scenari. Lo stesso vale per `mnist-live`: una sola rete (`weights.json`, `samples.json`, `curve.json`, `accuracy.json`) per tutti gli scenari, con schema Zod (`data.schema.ts`) e un test che confronta l'inferenza TypeScript con le probabilità calcolate in Python. Anche `vae` ha un file per modello (`model-low`, `model-standard`, `model-high.json`) più `digits.json`, condivisi dai 3 scenari.

Collegamenti: [[Lab kit e contratto dei laboratori]] · [[Comandi utili]]
