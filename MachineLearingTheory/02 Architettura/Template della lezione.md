---
tags: [architettura, template, lezione]
---

# Template della lezione

L'ordine dei blocchi è **fisso e generato dal layout** (`src/layouts/LessonLayout.astro`), non da chi scrive: non si può dimenticare un blocco né invertirne l'ordine.

| # | Blocco | Ancora | Origine | Note |
|---|---|---|---|---|
| 0 | **Intestazione** | — | `meta.yaml` + `modules.yaml` | Modulo e codice, titolo, "in una frase", livello, minuti, **prerequisiti** (link o "in arrivo") e **conoscenze necessarie** |
| 0b | **In breve** | `#nutshell` | `{lang}.nutshell.mdx` | Prima di qualsiasi introduzione: spiegazione molto semplice del contenuto + **un** esempio quotidiano (`<Example title="...">`). Niente formule né `$`, niente titoli, 60–220 parole. Controllato da `checkNutshell` |
| 1 | **Anteprima interattiva** | `#preview` | `<LabMount mode="preview">` | Versione ridotta: al massimo un controllo; link "Apri il laboratorio completo ↓" |
| 2 | **Teoria** | `#theory` | `{lang}.theory.mdx` | Indice laterale (TOC) su desktop |
| 3 | **Esercizi** | `#exercises` | `{lang}.exercises.mdx` | ① Concettuali · ② Carta e penna · ③ Codice |
| 4 | **Referenze** | `#references` | `meta.yaml` | Video incorporati con facciata e letture |
| 5 | **Laboratorio interattivo** | `#lab` | `<LabMount mode="full">` | Scenari, esempi guidati, legenda, "come leggere il grafico" |
| 6 | **Navigazione** | — | `modules.yaml` | Precedente · mappa del modulo · successiva (solo tra lezioni pubblicate) |

## Stile dei contenuti (spec §9.3)
- Prima l'intuizione, poi la formula: ogni formula nuova è preceduta da una frase che dice cosa calcola.
- Derivazioni senza passaggi saltati. I passaggi lunghi vanno in un `<Callout type="deep-dive">`, ma vanno scritti.
- Nella versione italiana il termine inglese compare tra parentesi alla prima occorrenza.
- Le spiegazioni rimandano al laboratorio ("nello scenario *Difficile*…").

## Callout disponibili
`notation` (con link alla pagina Notazione) · `mistake` (errore comune) · `insight` (intuizione chiave) · `deep-dive` (approfondimento matematico, chiuso per default)

## Convenzioni di notazione (uguali in tutto il sito)
| Oggetto | Notazione |
|---|---|
| Scalari | corsivo minuscolo: $x, w, b$ |
| Vettori | grassetto minuscolo: $\mathbf{x}, \mathbf{w}$ |
| Matrici | grassetto maiuscolo: $\mathbf{W}, \mathbf{X}$ |
| Parametri del modello | $\boldsymbol{\theta}$ |
| Loss | $\mathcal{L}$ |
| Learning rate | $\eta$ |
| Gradiente | $\nabla_{\boldsymbol{\theta}} \mathcal{L}$ |
| Attivazione | $\sigma(\cdot)$ |
| Indice dello strato | $\mathbf{W}^{(l)}$ |

Collegamenti: [[Modello dei contenuti]] · [[Lab kit e contratto dei laboratori]] · [[Esercizi e runner Python]] · [[Internazionalizzazione]]
