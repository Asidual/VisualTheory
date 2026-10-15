---
tags: [riferimenti, comandi]
---

# Comandi utili

> [!warning] PowerShell su Windows
> PowerShell blocca `npm.ps1` ("L'esecuzione di script è disabilitata"). Usa **`npm.cmd` / `npx.cmd`**, oppure il Prompt dei comandi o Git Bash.
> In alternativa, una volta sola: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Vedere il sito in locale
```
npx.cmd astro dev --port 4400
```
- Home: http://localhost:4400/it/ (oppure `/en/`)
- Mappa del Deep Learning: http://localhost:4400/it/deep-learning/
- Lezione pilota: http://localhost:4400/it/deep-learning/gradient-descent/
- Fermare il server: `Ctrl+C`

Usa una porta diversa da **4321**: la usano i test end-to-end.

> [!warning] Laboratori che non si caricano in `astro dev`
> Se un laboratorio resta vuoto e la console dice «Failed to fetch dynamically imported module», la cache delle dipendenze di Vite del server è vecchia (risposta 504 su `node_modules/.vite/deps/d3.js`): succede dopo aver aggiunto lezioni con il server già acceso. Basta **riavviare `astro dev`** (e ricaricare la pagina).

> [!note] Un secondo `astro dev` accanto al primo
> Astro 7 rifiuta un secondo server di sviluppo nello stesso progetto (`--force` chiuderebbe il primo). Per un controllo separato: `npx astro dev --ignore-lock --port 4410`, meglio con una configurazione temporanea che imposta `vite.cacheDir` fuori dal progetto, così le due istanze non si contendono la cache delle dipendenze.

## Comandi del progetto (da `package.json`)
| Comando | Cosa fa |
|---|---|
| `npm.cmd run dev` | server di sviluppo (porta 4321) |
| `npm.cmd run build` | build statica in `dist/` |
| `npm.cmd run preview` | serve la build |
| `npm.cmd run check` | controllo dei tipi (`astro check`) |
| `npm.cmd test` | test unitari (Vitest) |
| `npm.cmd run test:e2e` | test end-to-end Playwright (esclusi quelli lenti) |
| `npm.cmd run test:e2e:slow` | test con Pyodide vero (servono rete e CDN) |
| `npm.cmd run test:e2e:labs` | solo gli end-to-end dei laboratori |
| `npm.cmd run test:e2e:lessons` | solo il test data-driven di tutte le lezioni |
| `npm.cmd run verify:exercises` | tutti gli esercizi di codice nel vero Pyodide |
| `npm.cmd run precompute` | rigenera i JSON precalcolati con la `.venv` |
| `npm.cmd run verify` | check + test + build + e2e |

## Test mirati
```
npx.cmd vitest run src/labs/gradient-descent
npx.cmd vitest run tests/unit/lessons.test.ts
npx.cmd playwright test tests/e2e/labs/convolution.spec.ts
```

## Python
```
.venv\Scripts\python -I scripts\precompute\space-warping.py
.venv\Scripts\python -m pip install -r scripts\precompute\requirements.txt
```

## Pubblicare in una sottocartella (futuro)
In PowerShell:
```
$env:BASE_PATH="/visual-theory"; $env:SITE_URL="https://<utente>.github.io"; npx.cmd astro build
```

Collegamenti: [[Lezioni apprese]] · [[Test e qualità]]

## Git (repository [Asidual/VisualTheory](https://github.com/Asidual/VisualTheory))
```
git status
git add -A
git commit -m "Lezioni 2.4–2.8"
git push
```
Branch `main`, remoto `origin`. I fine riga sono forzati a LF da `.gitattributes`.
