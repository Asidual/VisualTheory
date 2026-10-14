---
tags: [architettura, test, qualità]
---

# Test e qualità

| Livello | Strumento | Cosa verifica | Numeri (14 ottobre) |
|---|---|---|---|
| Matematica dei laboratori | Vitest | `model.ts` di ogni laboratorio: valori noti, differenze finite, condizioni di convergenza e divergenza, esiti degli esempi guidati | inclusi nei 3572 (148 file) |
| Contenuti | Vitest (`lessons.test.ts`, `content-data.test.ts`) | regole di [[Modello dei contenuti]], soluzioni ed esercizi di partenza eseguiti con la `.venv` | inclusi |
| i18n e percorsi | Vitest | chiavi e segnaposto IT/EN, `switchLangPath` anche con `base` diverso da `/` | inclusi |
| Runner Python | Vitest | `driver.py` eseguito con CPython; `runner.ts` con un worker finto e timer simulati (timeout, crash, stop, caricamento) | inclusi |
| Dati precalcolati | Vitest | schema Zod, peso massimo, coerenza tra NumPy e il forward in TypeScript | inclusi |
| Tipi | `astro check` | tutto il progetto | 0 errori |
| Build | `astro build` | build statica | 79 pagine |
| End-to-end | Playwright | `site.spec`, `lesson.spec` (data-driven su **tutte** le lezioni pubblicate × 2 lingue), `labs/<id>.spec` (interazioni specifiche), `python.spec` | **1340** |
| Python reale | Playwright `@slow` | Pyodide vero: la soluzione passa, un ciclo infinito va in timeout e poi si riprende, output enorme limitato, crash segnalato | 4 |
| Esercizi di codice | `npm run verify:exercises` (`verify-pyodide.mjs` della skill) | ogni esercizio nel vero Pyodide 314.0.7: la soluzione passa, la versione di partenza fallisce | **46/46** |

## Velocità e CI
- `fullyParallel: true`: anche i test dello stesso file si distribuiscono sui worker (12 su questa macchina). La suite completa dura circa 3,6 minuti build inclusa; prima, con i test di `lesson.spec.ts` in serie, 14,7.
- Script mirati: `npm run test:e2e:labs`, `npm run test:e2e:lessons`.
- CI (`.github/workflows/ci.yml`): job `verify`, `exercises` e `slow` a ogni push su `main`. Sulla CI un test fallito si riprova una volta e risulta «flaky», non nascosto.

## Cosa controlla il test end-to-end della lezione (per ogni lezione e lingua)
Ogni laboratorio ha anche il proprio `tests/e2e/labs/<slug>.spec.ts` con i tre scenari, almeno un esempio guidato, l'anteprima e l'assenza di scorrimento orizzontale a 360 px.

- nessun errore in console;
- blocchi nell'ordine verticale giusto;
- anteprima con al massimo un controllo; il laboratorio completo rispetta il contratto (3 schede, esempi guidati, legenda, readout);
- il primo slider cambia il readout; frecce della tastiera su ogni slider (ritrovato per id, perché un cursore può nasconderne un altro, come in 7.2); nessun id duplicato;
- quiz con feedback, soluzione apribile, facciata del video → iframe `youtube-nocookie`;
- prerequisiti non pubblicati mostrati come testo con "in arrivo";
- il cambio lingua mantiene lezione e sottosezione.

## I 5 punti di attenzione del piano (Review Focus)
1. Codice con ciclo infinito → timeout di 10 s, il worker viene ricreato e l'esecuzione successiva funziona.
2. Discesa del gradiente divergente → nessun NaN/Infinity nell'SVG, badge "Divergenza".
3. CDN di Pyodide irraggiungibile → messaggio visibile e pulsanti riattivati.
4. Cambio lingua da qualsiasi pagina → stessa pagina nell'altra lingua.
5. Prerequisiti non pubblicati → testo con "in arrivo", nessun link rotto.

Tutti e 5 hanno un test dedicato.

Collegamenti: [[Revisioni e correzioni]] · [[Comandi utili]]
