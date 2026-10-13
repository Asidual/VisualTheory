---
tags: [architettura, esercizi, python, pyodide]
---

# Esercizi e runner Python

## Componenti MDX (usabili senza import)
```mdx
<ExerciseGroup kind="conceptual">
  <Quiz question="Testo con $math$" multiple={false} options={[
    { text: "...", correct: true, explanation: "..." },
    { text: "...", explanation: "..." }
  ]} />
</ExerciseGroup>

<ExerciseGroup kind="pen-paper">
  <PenPaper title="facoltativo">
  Testo dell'esercizio
  <Hint>facoltativo</Hint>
  <Solution>soluzione passo per passo</Solution>
  </PenPaper>
</ExerciseGroup>

<ExerciseGroup kind="code">
  <CodeExercise title="..." starter={starter} solution={solution} tests={tests}>
  Testo dell'esercizio
  </CodeExercise>
</ExerciseGroup>
```
`starter`, `solution` e `tests` si importano in cima all'MDX: `import starter from './code/gd.starter.py?raw';`

## Quiz
- `Quiz.astro` **valida al build** (almeno 2 opzioni, almeno 1 corretta, esattamente 1 se non è a scelta multipla, nessun carattere di controllo) e pre-renderizza le formule con KaTeX. L'isola React non scarica KaTeX.
- Le **opzioni sono mescolate** con un seed deterministico (il testo della domanda): stesso ordine tra server e browser, build riproducibili.
- Dopo «Verifica» vengono mostrate le spiegazioni di **tutte** le opzioni; il focus si sposta su «Riprova».

> [!warning] Backslash
> Nell'attributo `question="..."` un backslash è letterale (`$\mathbf{x}$`), ma **dentro `options={[...]}`** è una stringa JavaScript e va raddoppiato (`"$\\mathbf{x}$"`). Un backslash singolo diventa un carattere di controllo (`\b`, `\t`…). Un test e il build lo intercettano.

## Carta e penna
`<PenPaper>` con `<Hint>` (facoltativo) e `<Solution>` (obbligatoria, come `<details>`): funziona senza JavaScript.

## Esercizi di codice: architettura
```mermaid
sequenceDiagram
  participant U as CodeRunner (React)
  participant R as PythonRunner (runner.ts)
  participant W as Web Worker (pyodide.worker.ts)
  participant P as Pyodide 314 + NumPy
  U->>R: run(code, tests)
  R->>W: {type: run}
  W->>P: loadPyodide (solo la prima volta, da CDN)
  W-->>R: status loading → ready
  Note over R: il timer di 10 s parte solo quando Python è pronto
  W->>P: vt_run(code, tests)  (driver.py)
  W-->>R: {type: result, RunResult}
  R-->>U: esito, stdout, test ✓/✗
```

- **`driver.py`** esegue il codice dello studente in un namespace pulito, poi le funzioni `test_*`. Restituisce un JSON `{status, stdout, error{line,message}, tests[]}`. Dopo ogni esecuzione ripristina builtins, moduli e limite di ricorsione, e limita l'output a 40.000 caratteri.
- **`runner.ts`**:
  - un runner condiviso per pagina; timeout di **10 s** (worker terminato e ricreato);
  - pulsante «Interrompi»;
  - errori distinti tra **caricamento** (`code.loadFailed`, per esempio CDN irraggiungibile) e **crash** dell'interprete (`code.crashed`);
  - timeout di caricamento di 120 s.
- **`CodeRunner.tsx`**:
  - editor CodeMirror (Python) con pulsanti Esegui, Verifica, Reset, Mostra soluzione, Usa nell'editor, Interrompi;
  - test con ✓/✗ e messaggi nella lingua della pagina.

## Convenzioni per i file Python
- `*.tests.py`: funzioni `test_*` con docstring di una riga per lingua (`it: …` / `en: …`) e `assert` con messaggio bilingue.
- La **soluzione deve superare** tutti i test e la **versione di partenza deve fallirne almeno uno**: verificato con la `.venv` (CPython) in `lessons.test.ts` e, il 13 ottobre, anche nel vero Pyodide per tutti i 13 esercizi.

Collegamenti: [[Template della lezione]] · [[Test e qualità]] · [[Lezioni apprese]]
