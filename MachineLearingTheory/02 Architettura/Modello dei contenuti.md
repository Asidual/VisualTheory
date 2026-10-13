---
tags: [architettura, contenuti]
---

# Modello dei contenuti

I contenuti sono **collezioni Astro** validate con Zod durante il build: un campo mancante o malformato fa fallire la build.

```mermaid
graph TD
  A[areas.yaml<br/>aree del sito] --> M[deep-learning/modules.yaml<br/>moduli e lezioni pianificate]
  M --> L[lessons/&lt;slug&gt;/meta.yaml<br/>lezione pubblicata]
  L --> T[it/en.theory.mdx]
  L --> E[it/en.exercises.mdx]
  E --> C[code/*.py<br/>starter, solution, tests]
  L --> LAB[src/labs/&lt;id&gt;/]
```

## Collezioni (`src/content.config.ts`)
| Collezione | Sorgente | ID |
|---|---|---|
| `areas` | `file('src/content/areas.yaml')` | `id` dell'area |
| `modules` | `glob('*/modules.yaml')` | nome della cartella dell'area |
| `lessons` | `glob('*/lessons/*/meta.yaml')` | slug (nome della cartella) |
| `lessonBodies` | `glob('*/lessons/*/*.mdx')` | `<slug>/<lang>.theory`, `<slug>/<lang>.exercises` |

## Aree (`areas.yaml`)
- `deep-learning`: **attiva**
- `reinforcement-learning`: pianificata
- `frontier` (Frontiera): pianificata

Le aree pianificate compaiono in home come "In arrivo" → [[Aree future]]

## Moduli (`modules.yaml`)
Elenca **tutte** le lezioni del piano, anche quelle non ancora scritte, con `slug`, `code` (es. `2.2`), `wave` (`mvp`, `second`, `advanced`) e titolo IT/EN. La mappa dell'area mostra così fin da subito l'intero percorso: una lezione è **pubblicata** quando esiste la sua cartella con `meta.yaml`. → [[Mappa del curriculum]]

> [!note] Scelta DRY
> Titolo, codice e modulo stanno **solo** in `modules.yaml`; il `meta.yaml` della lezione non li ripete.

## Metadati della lezione (`meta.yaml`)
- `slug`, `level` (`base`, `intermediate`, `advanced`), `readingMinutes`, `oneLiner` (IT/EN)
- `prerequisites`: slug di altre lezioni. Se non sono pubblicate vengono mostrate come testo con "(in arrivo)".
- `knowledge`: conoscenze necessarie non coperte da una lezione (IT/EN, stessa lunghezza)
- `lab`: id del laboratorio (uno dei `labIds`)
- `videos`: da 2 a 4, ciascuno con `youtubeId` di 11 caratteri, titolo, canale, lingua, `start` e `why` in IT/EN
- `readings`: da 1 a 3, ciascuna con titolo, URL e tipo (`book`, `article`, `course`, `interactive`, `video`)

## Corpo della lezione
- `{lang}.theory.mdx`: solo teoria, con le sezioni obbligatorie `## Intuizione`, `## Formalizzazione`, `## Derivazione`, `## Riepilogo` (EN `Intuition`, `Formalization`, `Derivation`, `Summary`) in quest'ordine; sono ammesse sezioni extra in mezzo. Contiene almeno un `<Callout type="notation">` e un `<Callout type="mistake">`.
- `{lang}.exercises.mdx`: solo esercizi, nei tre `<ExerciseGroup>` → [[Esercizi e runner Python]]
- `code/<nome>.{starter,solution,tests}.py`: importati nell'MDX con `?raw`.

## Regole verificate automaticamente
Le controllano `src/lib/content-rules.ts` e `tests/unit/lessons.test.ts`:
- schema del `meta.yaml` valido, slug uguale al nome della cartella, slug presente in `modules.yaml`;
- prerequisiti esistenti e diversi dalla lezione stessa;
- i 4 file MDX presenti; sezioni e callout obbligatori; titoli della teoria appaiati tra IT ed EN;
- almeno 3 quiz, 2 esercizi carta e penna (ognuno con `<Solution>`) e 1 esercizio di codice, nei 3 gruppi nell'ordine giusto;
- import `?raw` esistenti; **la soluzione supera i test, la versione di partenza no** (eseguite con la `.venv`);
- messaggi di `assert` e docstring con le righe `it:`/`en:`;
- nessun backslash singolo nelle stringhe JS dei quiz.

Collegamenti: [[Template della lezione]] · [[Guida - aggiungere una lezione]]
