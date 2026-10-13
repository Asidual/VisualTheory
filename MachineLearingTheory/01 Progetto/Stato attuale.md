---
tags: [progetto, stato]
aggiornato: 2026-10-13
---

# Stato attuale

## Cosa c'è oggi
| Elemento | Stato |
|---|---|
| Piattaforma (layout, template, componenti, i18n) | ✅ completa |
| Home, mappa dell'area, pagina Notazione | ✅ IT + EN |
| Lezioni pubblicate | ✅ **17/52**: percorso MVP + Modulo 0 (fondamenta matematiche) |
| Laboratori interattivi | ✅ 17, ciascuno con 3 scenari ed esempi guidati verificati da test |
| Esercizi di codice eseguibili (Pyodide) | ✅ 19, tutti verificati nel vero Pyodide |
| Dati precalcolati | ✅ space-warping, overfitting, word-embeddings |
| Aree Reinforcement Learning e Frontiera | 🕓 visibili in home come "In arrivo" |
| Blocco «In breve» (spiegazione semplice + esempio) | ✅ in tutte le lezioni |
| Skill `scrivi-lezione` | ✅ `.claude/skills/scrivi-lezione/` |
| Ricerca nel sito (Pagefind) | ⏳ non ancora fatta |
| Deploy pubblico | ⏳ non ancora (solo locale) |
| Repository git | ✅ [github.com/Asidual/VisualTheory](https://github.com/Asidual/VisualTheory), branch `main` (primo commit `b16c5f2`) |

## Verifiche (ultima esecuzione: 13 ottobre 2026, dopo il Modulo 0)
| Verifica | Risultato |
|---|---|
| `astro check` (tipi) | 0 errori, 0 avvisi |
| Vitest (unitari) | **77 file, 1766 test** superati |
| `astro build` | **41 pagine** (17 lezioni × 2 lingue + home, area, notazione, redirect) |
| Playwright end-to-end (esclusi i lenti) | **624 test** superati |
| Esercizi di codice nel vero Pyodide | **19/19** (`verify-pyodide.mjs`): soluzioni OK, versioni di partenza falliscono |

## Peso delle pagine (gzip)
- JS iniziale escluse le isole dei laboratori: circa **71 KB** (React, circa 67 KB, più il quiz). L'obiettivo era meno di 100 KB.
- Ogni laboratorio aggiunge circa 75 KB (chunk condiviso che include KaTeX) più 8–12 KB propri → [[Backlog tecnico]]
- CodeMirror (149 KB) e three.js (137 KB) si caricano solo quando servono.

## Come vederlo
```
npx.cmd astro dev --port 4400
```
Poi apri http://localhost:4400/it/deep-learning/ → [[Comandi utili]]

Collegamenti: [[Mappa del curriculum]] · [[Roadmap]] · [[Backlog tecnico]]
