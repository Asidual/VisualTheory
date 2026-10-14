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
| Lezioni pubblicate | ✅ **39/52**: percorso MVP e seconda ondata completa. Moduli 0, 1 e 2 completi, Modulo 3 fino alla 3.5, CNN 4.1–4.4, reti ricorrenti 5.1–5.2, tokenizzazione 6.2, Transformer 7.1–7.5, modelli generativi 8.1–8.3 |
| Laboratori interattivi | ✅ 39, ciascuno con 3 scenari ed esempi guidati verificati da test |
| Esercizi di codice eseguibili (Pyodide) | ✅ 51, tutti verificati nel vero Pyodide |
| Dati precalcolati | ✅ space-warping, overfitting, word-embeddings, residual-connections (paesaggi della loss), mnist-live (pesi di una CNN addestrata su MNIST con NumPy, 92 KB), vae (tre VAE addestrati su MNIST con NumPy, 1,1 MB); il dataset resta fuori dal repository |
| Aree Reinforcement Learning e Frontiera | 🕓 visibili in home come "In arrivo" |
| Blocco «In breve» (spiegazione semplice + esempio) | ✅ in tutte le lezioni |
| Skill `scrivi-lezione` | ✅ `.claude/skills/scrivi-lezione/` |
| Ricerca nel sito (Pagefind) | ⏳ non ancora fatta |
| Deploy pubblico | ⏳ non ancora (solo locale) |
| Repository git | ✅ [github.com/Asidual/VisualTheory](https://github.com/Asidual/VisualTheory), branch `main` (primo commit `b16c5f2`, ultimo `4f762a0`) |

## Verifiche (ultima esecuzione: 14 ottobre 2026, dopo il rafforzamento del kit e dei test)
| Verifica | Risultato |
|---|---|
| `astro check` (tipi) | 0 errori, 0 avvisi |
| Vitest (unitari) | **163 file, 3906 test** superati |
| `astro build` | **85 pagine** (39 lezioni × 2 lingue + home, area, notazione, redirect) |
| Playwright end-to-end (esclusi i lenti) | **1456 test**: tutti superati al primo giro (3,7 minuti build inclusa; prima 14,7) |
| Esercizi di codice nel vero Pyodide | **51/51** (`npm run verify:exercises`): soluzioni OK, versioni di partenza falliscono |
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
