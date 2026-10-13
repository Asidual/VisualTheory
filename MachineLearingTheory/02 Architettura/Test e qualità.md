---
tags: [architettura, test, qualità]
---

# Test e qualità

| Livello | Strumento | Cosa verifica | Numeri (13 ottobre) |
|---|---|---|---|
| Matematica dei laboratori | Vitest | `model.ts` di ogni laboratorio: valori noti, differenze finite, condizioni di convergenza e divergenza, esiti degli esempi guidati | inclusi nei 1359 |
| Contenuti | Vitest (`lessons.test.ts`, `content-data.test.ts`) | regole di [[Modello dei contenuti]], soluzioni ed esercizi di partenza eseguiti con la `.venv` | inclusi |
| i18n e percorsi | Vitest | chiavi e segnaposto IT/EN, `switchLangPath` anche con `base` diverso da `/` | inclusi |
| Runner Python | Vitest | `driver.py` eseguito con CPython; `runner.ts` con un worker finto e timer simulati (timeout, crash, stop, caricamento) | inclusi |
| Dati precalcolati | Vitest | schema Zod, peso massimo, coerenza tra NumPy e il forward in TypeScript | inclusi |
| Tipi | `astro check` | tutto il progetto | 0 errori |
| Build | `astro build` | build statica | 31 pagine |
| End-to-end | Playwright | `site.spec`, `lesson.spec` (data-driven su **tutte** le lezioni pubblicate × 2 lingue), `labs/<id>.spec` (interazioni specifiche), `python.spec` | **451** |
| Python reale | Playwright `@slow` | Pyodide vero: la soluzione passa, un ciclo infinito va in timeout e poi si riprende, output enorme limitato, crash segnalato | 4 |

## Cosa controlla il test end-to-end della lezione (per ogni lezione e lingua)
- nessun errore in console;
- blocchi nell'ordine verticale giusto;
- anteprima con al massimo un controllo; il laboratorio completo rispetta il contratto (3 schede, esempi guidati, legenda, readout);
- il primo slider cambia il readout; frecce della tastiera su ogni slider; nessun id duplicato;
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
