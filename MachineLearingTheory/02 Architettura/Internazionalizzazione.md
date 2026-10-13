---
tags: [architettura, i18n]
---

# Internazionalizzazione

- Lingue **`it`** (predefinita) ed **`en`**, prefisso sempre presente: `/it/...`, `/en/...`.
- **Slug in inglese, uguali** nelle due lingue: `/it/deep-learning/gradient-descent/` ↔ `/en/deep-learning/gradient-descent/`.
- La radice `/` sceglie la lingua da `navigator.language` (inglese se inizia con `en`, altrimenti italiano).

## Testi dell'interfaccia
- `src/i18n/it.json` ed `en.json`, con le stesse chiavi e gli stessi segnaposto `{nome}` (verificato da TypeScript e da `i18n.test.ts`).
- `t(lang, key, vars)` in `src/i18n/index.ts`.
- **Regola:** i laboratori **non** aggiungono chiavi; i loro testi stanno in `src/labs/<id>/strings.ts` come `Record<Lang, string>`, così una traduzione mancante è un errore di compilazione.

## Contenuti
Ogni lezione pubblicata ha **4 file MDX**: teoria ed esercizi, in IT ed EN. I titoli della teoria devono appaiarsi per posizione tra le due lingue (test).

## Cambio lingua
- Il link è generato con `switchLangPath()` (`src/lib/paths.ts`), che rispetta anche un `base` diverso da `/`.
- Al clic conserva l'ancora (`#theory`, `#lab`, …).
- Dentro la teoria le ancore delle sottosezioni sono tradotte tramite una **mappa delle ancore** (`src/lib/anchors.ts`, attributo `data-anchor-map`): da "Passo 3" in italiano si arriva a "Step 3" in inglese.

## Video
Quasi tutti in inglese: un badge EN/IT segnala la lingua del video.

Collegamenti: [[Template della lezione]] · [[Decisioni]]
