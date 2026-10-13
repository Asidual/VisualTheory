---
tags: [processo, lezioni-apprese, insidie]
---

# Lezioni apprese

## Astro 7
- I plugin markdown si passano a `markdown.processor: unified({ remarkPlugins, rehypePlugins })` di `@astrojs/markdown-remark`. Le opzioni `remarkPlugins` dirette sono deprecate e il processore predefinito è Sätteri.
- `import { z } from 'astro/zod'` (Zod v4). Importarlo da `astro:content` è deprecato.
- Le direttive `client:*` **non funzionano** sui componenti passati all'MDX tramite la mappa `components`. Serve un **wrapper `.astro`** che renda l'isola React con `client:visible`.
- Un wrapper `.astro` deve **tipizzare le props**, altrimenti `astro check` fallisce.
- `Astro.params.lang` è disponibile anche nei componenti resi dentro l'MDX.
- L'import `?raw` di file `.py` dentro l'MDX funziona.
- Il loader `file()` legge direttamente lo YAML.

## Contenuti
- Nelle stringhe JS dei quiz (`options={[...]}`) il TeX vuole **backslash doppi**; negli attributi stringa (`question="..."`) basta uno solo.
- Il testo dei quiz passa da `renderMathText` (solo `$…$`), quindi niente markdown dentro le opzioni.
- Evitare la sintassi solo GFM (tabelle markdown) nell'MDX delle lezioni: usare array KaTeX o liste.
- I titoli `##` della teoria devono essere **esatti** (`Intuizione`, `Formalizzazione`, `Derivazione`, `Riepilogo`).

## Laboratori
- Ogni esempio guidato deve avere un **test che ne verifica l'esito**: diversi errori di contenuto sono emersi proprio così.
- Il cursore logaritmico non può raggiungere valori "tondi" come 0.5: serve un esempio guidato apposito.
- Arrotondare i valori dei cursori può bloccare le frecce della tastiera: serve un passo nello spazio dei valori.
- Per mostrare reti addestrate conviene salvare **solo i pesi** per epoca e rifare il forward nel browser: file piccoli e deformazioni fluide.

## Ambiente Windows
- PowerShell blocca `npm.ps1` → usare `npm.cmd` / `npx.cmd`, oppure `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` → [[Comandi utili]]
- In Windows PowerShell 5.1 il `--` di `npm run dev -- --port` può andare perso: meglio `npx.cmd astro dev --port 4400`.
- In Git Bash (MSYS) le variabili come `BASE_PATH=/vt` vengono trasformate in percorsi Windows: usare PowerShell oppure `MSYS_NO_PATHCONV=1`.
- I heredoc di Bash possono rovinare backslash e apostrofi: per i file con TeX meglio scrivere i file direttamente.
- Il Python di sistema non ha NumPy: si usa la `.venv` del progetto.
- Per eseguire Pyodide da Node serve `packageCacheDir` su un percorso locale.

## Test end-to-end
- Le isole con `client:visible` ignorano i clic prima dell'idratazione: c'è un helper `hydrated()` in `tests/e2e/helpers.ts`.
- Playwright (ESM) non importa JSON senza attributo `with { type: 'json' }`: le stringhe i18n si leggono con `fs`.
- Un server rimasto aperto sulla 4321 (anche `astro dev`) viene **riusato** da Playwright (`reuseExistingServer`): le lezioni nuove risultano 404 e i test diventano lenti e instabili. Usare `E2E_PORT=<porta libera> npx playwright test` e la porta 4400 per vedere il sito.

Collegamenti: [[Stack tecnico]] · [[Comandi utili]] · [[Revisioni e correzioni]]
