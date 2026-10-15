---
tags: [progetto, stato]
aggiornato: 2026-10-14
---

# Stato attuale

## Cosa c'è oggi
| Elemento | Stato |
|---|---|
| Piattaforma (layout, template, componenti, i18n) | ✅ completa |
| Home, mappa dell'area, pagina Notazione | ✅ IT + EN |
| Lezioni pubblicate | ✅ **44/52**: percorso MVP, seconda ondata completa e lotto D delle avanzate. Moduli 0–3 completi, CNN 4.1–4.6, reti ricorrenti 5.1–5.3, 6.2–6.3, Transformer 7.1–7.5, modelli generativi 8.1–8.3. Restano 7.6–7.8, 8.4, 9.1–9.4 |
| Laboratori interattivi | ✅ 44, ciascuno con 3 scenari ed esempi guidati verificati da test |
| Esercizi di codice eseguibili (Pyodide) | ✅ 56, tutti verificati nel vero Pyodide |
| Dati precalcolati | ✅ space-warping, overfitting, word-embeddings, residual-connections (paesaggi della loss), mnist-live (pesi di una CNN addestrata su MNIST con NumPy, 92 KB), vae (tre VAE addestrati su MNIST con NumPy, 1,1 MB), latent-spaces (600 cifre MNIST per PCA e t-SNE, 308 KB); 3.6 e 4.6 riusano in sola lettura le cifre della 8.1 e la CNN della 4.4; il dataset resta fuori dal repository |
| Aree Reinforcement Learning e Frontiera | 🕓 visibili in home come "In arrivo" |
| Blocco «In breve» (spiegazione semplice + esempio) | ✅ in tutte le lezioni |
| Skill `scrivi-lezione` | ✅ `.claude/skills/scrivi-lezione/` |
| Ricerca nel sito (Pagefind) | ⏳ non ancora fatta |
| Deploy pubblico | ⏳ non ancora (solo locale) |
| Repository git | ✅ [github.com/Asidual/VisualTheory](https://github.com/Asidual/VisualTheory), branch `main` (primo commit `b16c5f2`, ultimo `5cd4a21`) |

## Verifiche (ultima esecuzione: 14 ottobre 2026, dopo il lotto D)
| Verifica | Risultato |
|---|---|
| `astro check` (tipi) | 0 errori, 0 avvisi |
| Vitest (unitari) | **185 file, 4392 test** superati |
| `astro build` | **95 pagine** (44 lezioni × 2 lingue + home, area, notazione, redirect) |
| Playwright end-to-end (esclusi i lenti) | **1668 test**: 1667 al primo giro (4,0 minuti build inclusa); un test di trascinamento della 6.3 non portava la nuvola nello schermo, corretto e ripetuto 48 volte su 48 |
| Esercizi di codice nel vero Pyodide | **56/56** (`npm run verify:exercises`): soluzioni OK, versioni di partenza falliscono |
| CI (GitHub Actions) | `.github/workflows/ci.yml`: job `verify`, `exercises`, `slow` a ogni push su `main` |

## Peso delle pagine (gzip)
- JS iniziale escluse le isole dei laboratori: circa **71 KB** (React, circa 67 KB, più il quiz). L'obiettivo era meno di 100 KB.
- Ogni laboratorio aggiunge circa 3 KB di chunk condiviso più 8–12 KB propri. KaTeX (77 KB) ora è un chunk a parte, caricato dopo l'idratazione solo se il laboratorio mostra formule → [[Backlog tecnico]]
- CodeMirror (149 KB) e three.js (137 KB) si caricano solo quando servono.

## Come vederlo
```
npx.cmd astro dev --port 4400
```
Poi apri http://localhost:4400/it/deep-learning/ → [[Comandi utili]]

Collegamenti: [[Mappa del curriculum]] · [[Roadmap]] · [[Backlog tecnico]]
