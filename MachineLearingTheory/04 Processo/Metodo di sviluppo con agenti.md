---
tags: [processo, agenti, workflow]
---

# Metodo di sviluppo con agenti

Su richiesta dell'utente lo sviluppo è stato **parallelizzato con agenti Sonnet specializzati**, uno per area di lavoro o capitolo, seguiti da un **controllo** indipendente.

## Il flusso
```mermaid
graph TD
  B[Brainstorming e piano dei contenuti] --> S[Specifica approvata]
  S --> SP[Verifiche tecniche + simulazioni]
  SP --> P[Piano con interfacce comuni<br/>e assegnazione dei file]
  P --> F1a[Fase 1a: WS-A, WS-B, WS-C in parallelo]
  F1a --> F1b[Fase 1b: WS-D pagine + WS-E lezione pilota]
  F1b --> F1c[Integrazione]
  F1c --> F1d[Controllo: 3 revisori → correzioni verificate]
  F1d --> V1[Mia verifica + screenshot]
  V1 --> F2a[Fase 2a: 6 agenti, uno per capitolo]
  F2a --> F2b[Integrazione]
  F2b --> F2c[Controllo: 2 revisori → correzioni verificate]
  F2c --> V2[Mia verifica finale + Pyodide reale]
```

## Perché funziona senza git
Fino al 13/10 la cartella non era un repository git, quindi gli agenti non potevano lavorare su copie isolate (worktree). Soluzione:
- **file assegnati in modo esclusivo**: ogni agente può creare o modificare solo i propri file (tabella nel piano, §2);
- **interfacce fissate prima**: chiavi i18n complete, schemi, firme delle funzioni, props dei componenti, `data-testid`, contratto dei laboratori (piano, §3);
- **build e Playwright riservati a un solo agente per fase**: scrivono in `.astro/` e `dist/` e andrebbero in conflitto. Gli altri usano solo `vitest` sui propri file;
- **staging** per la lezione pilota: scritta in `drafts/` e copiata al suo posto solo a lavoro finito, per non rompere la build di chi lavorava sulle pagine.

## Gli agenti
| Fase | Agente | Compito |
|---|---|---|
| 1a | WS-A | i18n, percorsi, schemi, `modules.yaml`, curriculum, regole dei contenuti |
| 1a | WS-B | quiz, carta e penna, callout, runner Python (driver, worker, runner), CodeRunner |
| 1a | WS-C | lab kit, laboratorio della discesa del gradiente, segnaposto per gli altri 11 laboratori |
| 1b | WS-D | layout, header, pagine, LabMount, e2e |
| 1b | WS-E | lezione 2.2 in IT/EN con esercizi e codice |
| 1c | WS-I | integrazione, README, `run-all.mjs` |
| 2a | CH-1 … CH-7 | lezioni per capitolo (1, 2, 3, 4, 6, 7) |
| 1d / 2c | revisori | aderenza alla specifica, matematica e contenuti, robustezza, accessibilità, qualità dei laboratori |
| 1d / 2c | correzioni | verifica scettica di ogni segnalazione, correzione alla radice, test |

## Numeri
- Fase 1: 10 agenti, circa 48 minuti, 20 segnalazioni corrette.
- Fase 2: 10 agenti, circa 5,3 ore (il capitolo 1, con 4 lezioni, è stato il più lungo), 15 segnalazioni corrette.

## Come riusarlo per le prossime ondate
> [!tip] Skill `scrivi-lezione`
> Dal 13 ottobre il processo è codificato nella skill di progetto `.claude/skills/scrivi-lezione/`: `SKILL.md` (procedura), `reference/contratti.md` (regole dei file), `reference/prompt-agente.md` (prompt per ogni agente Sonnet), `reference/revisione.md` (checklist dei revisori ed errori già visti), `scripts/verify-pyodide.mjs` (esercizi nel vero Pyodide).

1. Aggiornare il piano: lezioni, assegnazione dei file, eventuali nuove interfacce del kit.
2. Prima i componenti condivisi che mancano (vedi [[Backlog tecnico]]), da un solo agente.
3. Poi un agente per capitolo in parallelo, solo `vitest` sui propri file.
4. Integrazione → controllo con revisori su lenti diverse → correzioni verificate → mia verifica.

Collegamenti: [[Revisioni e correzioni]] · [[Lezioni apprese]] · [[Roadmap]]
