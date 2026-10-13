# Visual Theory — Specifica di design
**Area:** Deep Learning & Neural Network · **Data:** 2026-10-12 · **Stato:** approvata (revisione 1)
**Documento di origine:** [docs/piano-v1-deep-learning.md](../../piano-v1-deep-learning.md) (piano dei contenuti v1, domande D1–D7 risolte)

---

## 1. Obiettivo e criteri di successo

Visual Theory è un sito che spiega l'intelligenza artificiale rendendo **visibili** i meccanismi matematici. La prima area è *Deep Learning & Neural Network*. Altre aree arriveranno in seguito: la piattaforma deve accoglierle senza essere riprogettata. L'obiettivo a lungo termine è un unico sito che raccolga tutto e aiuti a restare aggiornati sulle nuove tecniche.

**Il progetto riesce quando:**
1. ogni pagina-lezione ha sempre gli stessi blocchi, nello stesso ordine: intestazione con prerequisiti → In breve (spiegazione semplice + esempio) → anteprima interattiva → teoria → esercizi → referenze → laboratorio interattivo → navigazione;
2. ogni lezione esiste in **italiano e inglese** con contenuti equivalenti;
3. un concetto astratto si può *manipolare*: cursori, trascinamenti, esecuzione passo-passo e 3 scenari guidati di difficoltà crescente;
4. gli esercizi di codice si **eseguono nel browser** e vengono verificati da test automatici;
5. il sito è statico (nessun backend), gira in locale e si può pubblicare in seguito su qualunque hosting statico senza modifiche.

**Decisioni prese (dal piano v1)**

| # | Decisione |
|---|-----------|
| D1 | Anteprima interattiva in cima alla teoria **e** laboratorio completo in fondo |
| D2 | Video YouTube **incorporati** nella pagina |
| D3 | Il Modulo 0 (matematica) si fa come pagine vere, con in più riferimenti a risorse esterne |
| D4 | Esercizi di codice **eseguibili** nel browser |
| D5 | Gli addestramenti di reti sono **precalcolati**, con 3 scenari (facile / medio / difficile) |
| D6 | Stack scelto da me, pensando a un deploy futuro → **Astro + React** (vedi §3) |
| D7 | Il Reinforcement Learning diventa un'**area separata**; il sito è pensato per più aree |
| — | Contenuti bilingue IT/EN; prerequisiti espliciti per ogni argomento; nessun backend per ora, ma senza scelte che lo escludano in futuro |

---

## 2. Ambito

**Questa specifica copre:**
- la piattaforma completa: struttura, modello dei contenuti, template di lezione, componenti, internazionalizzazione, runner Python, pipeline dei dati precalcolati, test;
- gli standard di contenuto, validi per tutte le ~50 lezioni;
- la **lezione pilota 2.2 Discesa del gradiente**, in dettaglio.

**Scomposizione in sotto-progetti** (ognuno con il proprio piano di implementazione):

| # | Sotto-progetto | Contenuto |
|---|---|---|
| **SP1** | **Fondazione + lezione pilota** *(oggetto del primo piano)* | Setup del progetto, i18n, layout, componenti, runner Pyodide, home/area/mappa dei moduli, lezione 2.2 IT+EN, test |
| SP2 | MVP restante | Le altre 11 lezioni ★, pipeline dei dati precalcolati (serve per la prima volta in 1.4 / 3.1), ricerca nel sito |
| SP3 | Seconda ondata | Lezioni ● e Modulo 0 |
| SP4 | Avanzati e nuove aree | Lezioni ○, area Reinforcement Learning, area "Frontiera" (novità) |

**Fuori ambito per ora:** account e login, salvataggio dei progressi lato server, commenti, CMS, analytics, deploy pubblico.

---

## 3. Stack tecnico

**Scelta: Astro (sito statico) + MDX per i contenuti + "isole" React per le parti interattive.**

Così si prendono entrambe le opzioni che avevi indicato. Astro genera HTML statico, veloce e indicizzabile, e gestisce bene decine di pagine dallo stesso template. React viene caricato **solo** dove serve interazione (anteprima, laboratorio, quiz, esercizi di codice). Il risultato è una cartella `dist/` statica, pubblicabile su GitHub Pages, Netlify, Cloudflare Pages o Vercel. Se in futuro servirà un backend, Astro supporta endpoint server e adapter senza riscrivere nulla.

| Ambito | Scelta | Motivo |
|---|---|---|
| Framework | Astro (ultima stabile), `output: 'static'` | Template comune, content collections tipizzate, i18n nativo |
| Interattività | React + TypeScript, idratato con `client:visible` | Il JS si carica solo quando il laboratorio entra nello schermo |
| Contenuti | MDX + YAML, content collections con schema Zod | Validazione dei contenuti già durante il build |
| Formule | `remark-math` + `rehype-katex` (al build); `katex` nei laboratori | Nessun costo a runtime per la teoria |
| Grafici 2D | D3 (scale, forme, curve di livello) + SVG / Canvas | Pieno controllo sulla grafica didattica |
| Grafici 3D | Three.js, caricato in modo pigro (*lazy*) solo nei laboratori che lo usano | Superfici di loss |
| Python nel browser | Pyodide (versione fissata, da CDN) in un Web Worker + NumPy | Esercizi eseguibili senza server |
| Editor di codice | CodeMirror 6 (modalità Python) | Leggero e accessibile |
| Stile | CSS con design token (custom properties), tema chiaro/scuro | Nessuna dipendenza pesante |
| Precalcolo | Script Python (NumPy / PyTorch) → JSON in `public/data/` | Allenamenti realistici senza calcolo nel browser |
| Test | Vitest (unità e contenuti), Playwright (end-to-end), `astro check` | Vedi §11 |
| Ricerca (SP2) | Pagefind | Ricerca full-text statica, bilingue |

---

## 4. Struttura del repository

```
Visual Theory/
├─ astro.config.mjs              # i18n (it, en), MDX, KaTeX, base configurabile per il deploy
├─ package.json
├─ src/
│  ├─ content.config.ts          # collezioni + schemi Zod (vedi §5)
│  ├─ content/
│  │  ├─ areas.yaml              # registro delle aree
│  │  └─ deep-learning/
│  │     ├─ modules.yaml         # moduli 0–9 e lezioni pianificate (anche non ancora scritte)
│  │     └─ lessons/
│  │        └─ gradient-descent/
│  │           ├─ meta.yaml      # dati indipendenti dalla lingua + titoli it/en
│  │           ├─ it.theory.mdx
│  │           ├─ it.exercises.mdx
│  │           ├─ en.theory.mdx
│  │           └─ en.exercises.mdx
│  ├─ i18n/                      # it.json, en.json, index.ts (funzione t())
│  ├─ layouts/                   # BaseLayout.astro, LessonLayout.astro
│  ├─ components/
│  │  ├─ lesson/                 # LessonHeader, Prerequisites, VideoEmbed, ReadingList, LessonNav, Callout
│  │  ├─ exercises/              # Quiz.tsx, PenPaper.astro, CodeExercise.tsx
│  │  └─ lab-kit/                # Slider, StepControls, ScenarioPicker, GuidedPrompt, Readout, Plot2D, ContourPlot, Surface3D
│  ├─ labs/
│  │  ├─ registry.ts             # id del laboratorio → import dinamico
│  │  └─ gradient-descent/       # Lab.tsx, model.ts, scenarios.ts, strings.ts, model.test.ts
│  ├─ lib/
│  │  ├─ python/                 # pyodide.worker.ts, runner.ts
│  │  └─ math/                   # utilità numeriche condivise (testate)
│  └─ pages/
│     ├─ index.astro             # scelta della lingua / redirect a /it/
│     └─ [lang]/
│        ├─ index.astro          # home: elenco delle aree
│        └─ [area]/
│           ├─ index.astro       # mappa dei moduli dell'area
│           └─ [lesson].astro    # pagina-lezione
├─ public/data/<lezione>/<scenario>.json   # dati precalcolati (da SP2)
├─ scripts/precompute/                     # script Python + requirements.txt (da SP2)
├─ tests/                                  # content.test.ts, i18n.test.ts, e2e/*.spec.ts
└─ docs/
```

**URL:** `/{lang}/{area}/{slug}`, ad esempio `/it/deep-learning/gradient-descent` e `/en/deep-learning/gradient-descent`. Lo *slug* è inglese e uguale nelle due lingue, così il cambio lingua porta sempre alla stessa lezione.

---

## 5. Modello dei contenuti

### 5.1 Aree (`areas.yaml`)
```yaml
- id: deep-learning
  status: active
  title: { it: "Deep Learning e Reti Neurali", en: "Deep Learning & Neural Networks" }
  summary: { it: "...", en: "..." }
- id: reinforcement-learning
  status: planned
- id: frontier
  status: planned            # novità e nuove tecnologie
```
Le aree `planned` compaiono in home come "in arrivo".

### 5.2 Moduli (`modules.yaml`)
Elenca **tutti** i moduli e le lezioni del piano, anche quelle non ancora scritte. La mappa dei moduli mostra quindi fin da subito l'intero percorso; le lezioni senza contenuto appaiono come "in arrivo" e non sono cliccabili.
```yaml
- id: m2
  order: 2
  title: { it: "Come impara una rete", en: "How a network learns" }
  lessons:
    - { slug: loss-functions,   code: "2.1", wave: mvp }
    - { slug: gradient-descent, code: "2.2", wave: mvp }
    - { slug: backpropagation,  code: "2.3", wave: mvp }
    - { slug: sgd-minibatch,    code: "2.4", wave: second }
```

### 5.3 Metadati della lezione (`meta.yaml`)
```yaml
slug: gradient-descent
code: "2.2"
module: m2
level: base                     # base | intermediate | advanced
readingMinutes: 25
title:   { it: "Discesa del gradiente", en: "Gradient descent" }
oneLiner:
  it: "Per minimizzare una funzione, fai piccoli passi nella direzione in cui scende più ripida."
  en: "To minimize a function, take small steps in the direction of steepest descent."
prerequisites: [derivatives-chain-rule, gradient, loss-functions]   # slug di altre lezioni
knowledge:                      # conoscenze necessarie non coperte da una lezione
  it: ["Concetto di funzione di due variabili"]
  en: ["Functions of two variables"]
lab: gradient-descent           # id in src/labs/registry.ts
videos:                         # 2–4
  - youtubeId: "<id verificato>"
    title: "Gradient descent, how neural networks learn"
    channel: "3Blue1Brown"
    lang: en
    start: 0                    # secondi
    why: { it: "Intuizione visiva del gradiente nello spazio dei pesi", en: "..." }
readings:                       # 1–3
  - { title: "Deep Learning, cap. 4.3", url: "https://www.deeplearningbook.org/", kind: book }
```
Lo schema Zod fa fallire il build se un campo manca o è malformato: per esempio `videos` deve avere da 2 a 4 elementi e `youtubeId` deve essere di 11 caratteri.

### 5.4 Corpo della lezione (file MDX)
- **`{lang}.theory.mdx`**: solo teoria. Sezioni obbligatorie (`##`): *Intuizione*, *Formalizzazione*, *Derivazione*, *Riepilogo*. Deve contenere almeno un `<Callout type="notation">` e un `<Callout type="mistake">`.
- **`{lang}.exercises.mdx`**: solo esercizi, con i componenti `<Quiz>`, `<PenPaper>`, `<CodeExercise>`.

Teoria ed esercizi stanno in file separati perché così il **layout impone l'ordine dei blocchi**: chi scrive non può dimenticarne uno né metterli nell'ordine sbagliato. Anche la traduzione diventa un compito ben delimitato.

---

## 6. Template della pagina-lezione (`LessonLayout.astro`)

L'ordine è fisso e generato dal layout, non da chi scrive:

| # | Blocco | Origine | Note |
|---|---|---|---|
| 0 | **Intestazione** | `meta.yaml` | Codice, titolo, livello, minuti, "in una frase", **prerequisiti** (link alle lezioni + elenco delle conoscenze necessarie), selettore lingua |
| 0b | **In breve** | `{lang}.nutshell.mdx` | Aggiunto il 13/10/2026 su richiesta dell'utente: prima di qualsiasi introduzione, una spiegazione molto semplice del contenuto e **un** esempio quotidiano (`<Example>`), senza formule, 60–220 parole |
| 1 | **Anteprima interattiva** | `<Lab mode="preview">` | Versione ridotta del laboratorio: un solo controllo, nessun pannello laterale. Link "Apri il laboratorio completo ↓" |
| 2 | **Teoria** | `{lang}.theory.mdx` | Indice laterale delle sezioni su desktop |
| 3 | **Esercizi** | `{lang}.exercises.mdx` | Raggruppati per livello: ① Concettuali ② Carta e penna ③ Codice |
| 4 | **Referenze** | `meta.yaml` | Video incorporati (§7.4) e letture |
| 5 | **Laboratorio interattivo** | `<Lab mode="full">` | Scenari, esempi guidati, legenda, spiegazione |
| 6 | **Navigazione** | `modules.yaml` | Lezione precedente · mappa del modulo · lezione successiva (solo tra lezioni pubblicate) |

Ogni blocco ha un'ancora stabile (`#theory`, `#exercises`, `#references`, `#lab`), condivisa tra le lingue.

---

## 7. Componenti

### 7.1 Contratto dei laboratori
Ogni laboratorio è un modulo in `src/labs/<id>/` con questa struttura:

```ts
// Lab.tsx
export interface LabProps {
  mode: 'preview' | 'full';
  lang: 'it' | 'en';
  initialScenario?: 'easy' | 'medium' | 'hard';
}

// scenarios.ts — sempre 3 scenari
export interface Scenario {
  id: 'easy' | 'medium' | 'hard';
  title: Record<Lang, string>;
  description: Record<Lang, string>;
  params: Record<string, number | string>;   // stato iniziale del laboratorio
  prompts: GuidedPrompt[];                    // almeno 1 per scenario, almeno 3 in totale
}

export interface GuidedPrompt {
  text: Record<Lang, string>;     // "Porta il learning rate a 1.05: cosa succede?"
  apply?: Record<string, number | string>;   // pulsante "Provalo" che imposta i parametri
  explanation: Record<Lang, string>;         // mostrata dopo aver provato
}
```

**Regola di separazione:** `model.ts` contiene **solo matematica pura**, senza React né DOM: è deterministica e testata con Vitest. `Lab.tsx` si occupa solo di presentazione e stato dell'interfaccia. Così la correttezza matematica delle visualizzazioni è verificabile.

**Calcolo dal vivo o precalcolato (interpretazione di D5):**
- la matematica leggera (passi di discesa su una funzione analitica, una convoluzione su un'immagine piccola, softmax) si calcola **dal vivo** in TypeScript: è istantanea e permette di manipolare liberamente;
- l'**addestramento di reti** (es. 1.4, 3.1, 4.4, 8.x) viene **precalcolato** in Python e riprodotto con un "player" di epoche (play / pausa / scorrimento);
- in entrambi i casi ogni laboratorio offre **3 scenari: facile, medio, difficile**.

### 7.2 Lab kit condiviso (`components/lab-kit/`)
| Componente | Funzione |
|---|---|
| `Slider` | Valore numerico con etichetta, unità, scala lineare o logaritmica; utilizzabile da tastiera; ARIA |
| `StepControls` | ⏮ reset · ⏭ un passo · ▶/⏸ play · velocità |
| `ScenarioPicker` | Schede Facile / Medio / Difficile |
| `GuidedPrompt` | Scheda "Prova a…" con pulsante "Provalo" e spiegazione |
| `Readout` | Valori correnti affiancati alla formula (KaTeX), es. `θ = 0.42 · ∇L = −1.3` |
| `Plot2D` | Assi, linee e punti (D3 + SVG) |
| `ContourPlot` | Curve di livello di f(x, y) con percorsi sovrapposti |
| `Surface3D` | Superficie 3D (Three.js, caricata in modo pigro) |
| `EpochPlayer` | Riproduzione dei dati precalcolati (da SP2) |

### 7.3 Esercizi
- **`<Quiz>`**: una domanda per componente, a scelta singola o multipla. Feedback immediato con una **spiegazione per ogni opzione**, anche quelle sbagliate. Pulsante "Riprova".
- **`<PenPaper>`**: testo dell'esercizio in KaTeX, suggerimento opzionale a scomparsa e soluzione a scomparsa **con tutti i passaggi** (elementi `<details>` annidati, senza JS).
- **`<CodeExercise>`**: editor CodeMirror precompilato con uno scheletro. Pulsanti *Esegui*, *Verifica*, *Reset* e *Mostra soluzione*. *Verifica* esegue test nascosti (`assert` in Python) e mostra ✓/✗ per ciascun test, con un messaggio in lingua.

### 7.4 Video (`VideoEmbed`)
Il video è incorporato con una "facciata": si vede subito la miniatura con il pulsante play, e l'iframe `youtube-nocookie.com` viene caricato solo al clic, partendo dal secondo `start`. Così la pagina resta veloce anche con 4 video e il video resta comunque nella pagina, come richiesto in D2. Sotto il video compaiono canale, lingua del video (badge EN/IT) e il motivo per cui guardarlo.

### 7.5 Runner Python (`lib/python/`)
- Pyodide gira in un **Web Worker** e viene caricato al primo clic su *Esegui* (~10 MB, poi in cache nel browser). NumPy è precaricato.
- Viene mostrato lo stato: "Caricamento di Python… / Pronto / In esecuzione".
- `stdout` e `stderr` vengono catturati; gli errori Python vengono mostrati con traceback leggibile.
- **Timeout di 10 s:** il worker viene terminato e ricreato (protegge da cicli infiniti). C'è anche un pulsante *Interrompi*.
- Ogni esecuzione parte da un namespace pulito, così gli esercizi non si influenzano a vicenda.

### 7.6 Callout
`<Callout type="notation | mistake | insight | deep-dive">`. Il tipo `deep-dive` è un approfondimento matematico facoltativo, chiuso per default, per chi vuole il rigore completo senza appesantire la lettura principale.

---

## 8. Internazionalizzazione

- Routing i18n nativo di Astro: lingue `it` (predefinita) ed `en`, prefisso sempre presente nell'URL.
- **Testi dell'interfaccia** in `src/i18n/{it,en}.json`. Un test fallisce se una chiave esiste in una sola lingua.
- **Testi dei laboratori** in `strings.ts` di ciascun laboratorio, tipizzati come `Record<Lang, string>`: TypeScript impedisce traduzioni mancanti.
- **Contenuti:** ogni lezione pubblicata deve avere tutti e 4 i file MDX (verificato da test).
- **Video:** quasi tutti in inglese. Il badge lingua lo segnala; se esiste un buon video in italiano, si aggiunge come video in più.
- **Notazione matematica:** identica nelle due lingue (§9.2).
- Il selettore lingua porta alla stessa lezione e alla stessa ancora nell'altra lingua.

---

## 9. Standard di contenuto (definizione di "lezione completa")

### 9.1 Checklist
Una lezione è **pubblicabile** quando:
- [ ] `meta.yaml` è valido; i prerequisiti puntano a lezioni esistenti in `modules.yaml`
- [ ] ci sono In breve, teoria ed esercizi in **IT ed EN**; In breve = spiegazione semplice + un `<Example>`, senza formule
- [ ] la teoria contiene *Intuizione*, *Formalizzazione*, *Derivazione* passo-passo, *Riepilogo*, almeno un callout di notazione e uno di errore comune
- [ ] esercizi: **≥ 3 quiz**, **≥ 2 carta e penna** con soluzione completa, **≥ 1 esercizio di codice eseguibile con test**
- [ ] referenze: **2–4 video** verificati (l'id esiste, il timestamp è controllato) e **1–3 letture**; il Modulo 0 include anche risorse esterne (Khan Academy, 3Blue1Brown, ecc.)
- [ ] laboratorio: modalità anteprima e completa, **3 scenari**, **≥ 3 esempi guidati**, legenda e spiegazione di ciò che si vede
- [ ] `model.ts` del laboratorio coperto da test unitari
- [ ] test end-to-end della lezione superati in entrambe le lingue

### 9.2 Convenzioni di notazione (valide in tutto il sito)
| Oggetto | Notazione |
|---|---|
| Scalari | corsivo minuscolo: $x, w, b$ |
| Vettori | grassetto minuscolo: $\mathbf{x}, \mathbf{w}$ |
| Matrici | grassetto maiuscolo: $\mathbf{W}, \mathbf{X}$ |
| Parametri del modello | $\boldsymbol{\theta}$ |
| Loss | $\mathcal{L}$ |
| Learning rate | $\eta$ |
| Gradiente | $\nabla_{\boldsymbol{\theta}} \mathcal{L}$ |
| Attivazione | $\sigma(\cdot)$ (generica), con nomi espliciti per ReLU, tanh, ecc. |
| Indice dello strato | apice tra parentesi: $\mathbf{W}^{(l)}$ |

Una pagina "Notazione" (IT/EN) raccoglie queste convenzioni ed è linkata da ogni callout di notazione.

### 9.3 Stile
- Prima l'intuizione, poi la formula: ogni formula nuova è preceduta da una frase che dice cosa calcola.
- Derivazioni senza passaggi saltati: se un passaggio è lungo va in un `deep-dive`, ma va scritto.
- Termini tecnici: nella versione italiana il termine inglese compare tra parentesi alla prima occorrenza.

---

## 10. Lezione pilota: 2.2 Discesa del gradiente

Questa lezione mette alla prova tutto il template e il lab kit.

**Prerequisiti:** 0.3 Derivate e regola della catena, 0.4 Gradiente, 2.1 Funzioni di perdita. Finché queste lezioni non esistono, il link appare come "in arrivo" e restano visibili le conoscenze necessarie.

**Teoria (struttura):**
1. *Intuizione*: scendere da una montagna nella nebbia, guardando solo la pendenza sotto i piedi.
2. *Formalizzazione*: $\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta \nabla \mathcal{L}(\boldsymbol{\theta}_t)$; perché il gradiente indica la direzione di massima salita.
3. *Derivazione*: approssimazione di Taylor al primo ordine → il passo nella direzione $-\nabla\mathcal{L}$ riduce la loss se $\eta$ è abbastanza piccolo; caso quadratico $f(x)=\tfrac{\lambda}{2}x^2$ → convergenza se e solo se $0<\eta<2/\lambda$ (da qui gli scenari di divergenza).
4. *Problemi*: valli allungate e zig-zag (numero di condizionamento), minimi locali, punti di sella, plateau.
5. Callout di errore comune: "un learning rate più grande non vuol dire sempre convergenza più veloce".
6. Deep-dive: convergenza per funzioni convesse con gradiente L-Lipschitz.
7. *Riepilogo* e rimando a 2.4 SGD e 2.5 Ottimizzatori.

**Laboratorio `gradient-descent`:**
- *Anteprima:* curve di livello di una "ciotola" con il percorso della pallina e un solo slider per $\eta$.
- *Completo:* curve di livello 2D trascinabili (si sceglie il punto di partenza) + vista 3D attivabile; slider per $\eta$ in scala logaritmica (0.001–2); StepControls; grafico di $\mathcal{L}$ per iterazione; Readout di $\boldsymbol{\theta}$, $\nabla\mathcal{L}$ e $\eta\nabla\mathcal{L}$ con le formule.
- *Scenari:*
  - **Facile:** $f(x,y)=x^2+y^2$. Convergenza pulita; esempio guidato: "porta η a 1.0: cosa succede?" → oscillazione; poi "a 1.05" → divergenza.
  - **Medio:** valle allungata $f(x,y)=x^2+10y^2$. Zig-zag; esempio guidato: trovare il η massimo che non diverge ($2/20 = 0.1$, verificabile nel laboratorio).
  - **Difficile:** funzione non convessa con due minimi locali e un punto di sella. Esempio guidato: lo stesso η, partendo da due punti diversi, porta a minimi diversi.
- `model.ts`: `step(f, grad, θ, η)`, `run(f, grad, θ0, η, nSteps)`, `classify(run)` → `converged | oscillating | diverged`. Test: un passo su $x^2$ con η=0.1 da 1 → 0.8; divergenza per η > 2/λ nel caso quadratico; convergenza al minimo noto entro una tolleranza.

**Esercizi:**
- Quiz (≥ 3): direzione del gradiente; effetto di η troppo grande; perché lo zig-zag nella valle allungata.
- Carta e penna (≥ 2): due passi su $f(x)=x^2$ con $\eta=0.1$ da $x_0=1$; ricavare la condizione $\eta<2/\lambda$ per $f(x)=\tfrac{\lambda}{2}x^2$.
- Codice (≥ 1): implementare `gradient_descent(grad, x0, lr, steps)` con NumPy. I test verificano il risultato su $x^2+y^2$ e la storia dei punti.

**Referenze (da verificare durante l'implementazione):** 3Blue1Brown – *Gradient descent, how neural networks learn*; StatQuest – *Gradient Descent, Step-by-Step*; letture: Goodfellow et al. cap. 4.3, d2l.ai "Gradient Descent", Distill *Why Momentum Really Works*.

---

## 11. Pipeline dei dati precalcolati (costruita in SP2)

- Uno script per laboratorio: `scripts/precompute/<lab>.py`, con seed fisso, che genera `public/data/<lab>/{easy,medium,hard}.json`.
- Formato comune:
```json
{ "lab": "overfitting", "scenario": "easy", "seed": 42, "version": 1,
  "meta": { "epochs": 200, "architecture": "..." },
  "frames": [ { "epoch": 0, "trainLoss": 0.69, "valLoss": 0.70, "payload": {} } ] }
```
- `payload` dipende dal laboratorio (es. predizioni su una griglia, pesi, attivazioni) ed è tipizzato da uno schema Zod in `src/labs/<id>/data.schema.ts`.
- **Budget di dimensione:** ≤ 500 KB per scenario (compresso); i frame si sottocampionano se necessario.
- I JSON generati vengono committati, così il sito si costruisce senza Python. Un test verifica che ogni file rispetti lo schema.

---

## 12. Strategia di test

| Livello | Strumento | Cosa verifica |
|---|---|---|
| Matematica | Vitest | `model.ts` di ogni laboratorio e `lib/math`: valori noti, casi limite, condizioni di convergenza o divergenza |
| Contenuti | Vitest | Ogni lezione pubblicata ha i 4 file MDX; i prerequisiti esistono; il `lab` è nel registro; numero di video e letture nei limiti; ≥ 3 `<Quiz`, ≥ 2 `<PenPaper`, ≥ 1 `<CodeExercise` per lingua; sezioni obbligatorie della teoria presenti |
| i18n | Vitest | Stesse chiavi in `it.json` ed `en.json` |
| Dati precalcolati | Vitest | Ogni JSON rispetta lo schema e il budget di dimensione (da SP2) |
| Tipi e build | `astro check`, `astro build` | Nessun errore di tipo e build statico riuscito |
| End-to-end | Playwright | Per ogni lezione e lingua: la pagina si carica senza errori in console; tutte le ancore sono presenti; l'anteprima viene disegnata; uno slider del laboratorio cambia il Readout; il cambio lingua porta alla stessa lezione; un quiz dà feedback |
| Python | Playwright (test lento, eseguito separatamente) | Un `CodeExercise` esegue la soluzione e tutti i test risultano ✓ |

---

## 13. Qualità trasversale

- **Prestazioni:** sulla pagina-lezione, il JS iniziale escluso il laboratorio deve restare sotto ~100 KB compressi. Laboratori con `client:visible`; Three.js e Pyodide si caricano solo quando servono; video con facciata.
- **Accessibilità:** controlli utilizzabili da tastiera con ARIA; palette leggibile anche da chi ha difficoltà con i colori; con `prefers-reduced-motion` niente autoplay; ogni laboratorio ha un testo che descrive cosa si vede; contrasto AA nei due temi.
- **Responsive:** su mobile i laboratori passano a un layout verticale con i controlli sotto il grafico; nessuno scroll orizzontale della pagina.
- **Deploy futuro:** `base` e `site` configurabili in `astro.config.mjs`. Il comando `npm run build` produce `dist/` pronto per qualsiasi hosting statico.

---

## 14. Rischi e mitigazioni

| Rischio | Mitigazione |
|---|---|
| Il bilinguismo raddoppia il lavoro sui contenuti | File separati per lingua, test di completezza, notazione condivisa; ogni lezione si scrive in IT e si traduce in EN nello stesso ciclo |
| Pyodide è pesante (~10 MB) | Caricamento pigro al primo *Esegui*, cache del browser, stato di caricamento visibile |
| Link YouTube che spariscono | `youtubeId` validato; verifica dei link come attività di manutenzione (script in SP2) |
| Laboratori complessi difficili da mantenere | Contratto unico, lab kit condiviso, matematica separata e testata |
| 50 lezioni producono incoerenza di stile | Template imposto dal layout, checklist §9.1, lezione pilota come riferimento |

---

## 15. Decisioni della revisione

1. **Slug:** in inglese e uguali per entrambe le lingue (`/it/deep-learning/gradient-descent`). ✅
2. **Area "Frontiera"** (`frontier`): approvata come contenitore futuro delle novità. ✅
3. **Repository git:** lo crea l'utente in un secondo momento. Fino ad allora non si eseguono `git init` né commit. ✅
