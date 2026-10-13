---
tags: [progetto, decisioni, adr]
---

# Decisioni

Registro delle scelte prese, con il motivo. Le decisioni D1–D7 vengono dalle domande aperte del piano dei contenuti v1.

## Decisioni dell'utente (piano v1)
| # | Domanda | Decisione |
|---|---|---|
| D1 | Dove mettere la grafica interattiva | **Anteprima in cima alla teoria** e **laboratorio completo in fondo** |
| D2 | Video | **Incorporati** nella pagina |
| D3 | Modulo 0 (matematica) | Pagine vere **più** riferimenti a risorse esterne |
| D4 | Esercizi di codice | **Eseguibili nel browser** ("il massimo per apprendere") |
| D5 | Addestramenti di reti | **Precalcolati**, con **3 esempi** di difficoltà crescente |
| D6 | Stack | "Astro o React, scegli tu pensando al deploy futuro" → **Astro + isole React** |
| D7 | Reinforcement Learning | **Area separata**; il sito è pensato per più aree |
| — | Lingue | **Italiano e inglese**, contenuti equivalenti |
| — | Indirizzi | **Slug in inglese, uguali** nelle due lingue (`/it/deep-learning/gradient-descent/`) |
| — | Area per le novità | **"Frontiera"** (`frontier`), approvata |
| — | Git | Il repository l'ha creato l'utente: collegato il 13/10 a [github.com/Asidual/VisualTheory](https://github.com/Asidual/VisualTheory), branch `main`. Commit e push solo su richiesta |
| — | Apertura di ogni lezione (13/10) | Prima di qualsiasi introduzione, un blocco **In breve**: spiegazione molto semplice + un esempio quotidiano → [[Template della lezione]] |
| — | Automazione (13/10) | Skill di progetto **`scrivi-lezione`** (`.claude/skills/scrivi-lezione/`) per scrivere le lezioni con la pipeline completa → [[Metodo di sviluppo con agenti]] |
| — | Metodo di sviluppo | **Agenti Sonnet in parallelo**, uno per capitolo o area di lavoro, poi **controllo** indipendente |

## Decisioni tecniche (specifica e piano)
- **Astro 7 statico + MDX + isole React** (`client:visible`): HTML veloce, il JS si carica solo dove serve. → [[Stack tecnico]]
- **Teoria ed esercizi in file separati** (`it.theory.mdx`, `it.exercises.mdx`): così è il layout a imporre l'ordine dei blocchi. → [[Template della lezione]]
- **Titolo, codice e modulo solo in `modules.yaml`**, non ripetuti nel `meta.yaml` della lezione (un solo punto da aggiornare). → [[Modello dei contenuti]]
- **Matematica dei laboratori separata dalla grafica**: `model.ts` puro e testato, `Lab.tsx` solo presentazione. → [[Lab kit e contratto dei laboratori]]
- **Calcolo dal vivo o precalcolato** (interpretazione di D5): la matematica leggera si calcola dal vivo in TypeScript; solo l'addestramento di reti è precalcolato in Python. → [[Dati precalcolati]]
- **Pyodide in un Web Worker**, caricato al primo clic su «Esegui», con timeout di 10 s che non conta durante il caricamento. → [[Esercizi e runner Python]]
- **Video con "facciata"**: si vede la miniatura e l'iframe `youtube-nocookie` si carica al clic, partendo dal secondo indicato.
- **Formule KaTeX renderizzate al build** (remark-math + rehype-katex), nessun costo a runtime per la teoria.

## Decisioni emerse durante lo sviluppo
- **Curve di livello a spaziatura uniforme**, non per quantili: altrimenti la regola "linee vicine = pendenza ripida" non vale.
- **Opzioni dei quiz mescolate al build** con un seed deterministico (il testo della domanda): la risposta giusta era quasi sempre la prima.
- **Messaggi dei test Python bilingui** (`it: …` / `en: …`): lo studente vede l'errore nella sua lingua.
- **Chiave `code.crashed`** aggiunta alle stringhe: distingue un crash di Python da un errore di caricamento.
- **Mappa delle ancore tra lingue**: cambiando lingua da una sottosezione della teoria si arriva alla sottosezione corrispondente.
- **Quarto esempio guidato (η = 0.5)** nella lezione pilota: il cursore logaritmico non riesce a impostare esattamente 0.5.

## Identità visiva (redesign del 13 ottobre 2026)
- **Quaderno di giorno, Lavagna di notte**: cambiano solo i colori, font e struttura restano uguali. Token nuovi: `--text-2`, `--kicker`, `--accent-hover`, `--stamp`, `--rule-line`, `--margin-line`, `--rule-2`; `--radius: 2px` (niente pillole).
- **Rigatura solo su home e lezioni** (`ruled` su `BaseLayout`), mai dietro i grafici: `.lab` ha sfondo pieno.
- **Instrument Serif solo da 28px in su**: `h3`/`h4` usano Source Serif 4 in grassetto.
- **Testo della hero** proposto dal design («da toccare con mano»); `site.tagline` resta come meta description.
- «Come funzionano i lab» porta per ora al laboratorio della prima lezione (`#lab`): non esiste ancora una pagina dedicata.

Collegamenti: [[Cronologia]] · [[Revisioni e correzioni]]
