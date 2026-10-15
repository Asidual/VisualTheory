# Revisione indipendente

Due revisori in parallelo, **sola lettura** (non modificano file), con output strutturato. Poi un agente Fix per lezione
verifica in modo scettico ogni segnalazione (riproducendola o ricalcolando) prima di correggerla.

Schema di output dei revisori:
```js
{ type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: {
  slug: { type: 'string' }, file: { type: 'string' }, severity: { enum: ['high', 'medium', 'low'] },
  problem: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' } },
  required: ['slug', 'file', 'severity', 'problem', 'evidence'] } } }, required: ['findings'] }
```

## Revisore A — matematica e contenuti
Per ogni lezione nuova, IT ed EN:
- **Ricalcola ogni numero** di teoria, callout, quiz, soluzioni carta e penna (con `.venv/Scripts/python -I -c`).
  Errore già visto: numeri di un callout presi da un'altra distribuzione; affermazione vera solo per il coseno e non per il prodotto scalare.
- Le derivazioni sono complete e corrette; nessun passaggio "si vede facilmente" che nasconde un salto.
- **In breve**: semplice davvero, l'esempio quotidiano è corretto e non fuorviante, si ricollega al concetto; IT ed EN equivalenti.
- Coerenza tra teoria, esercizi, laboratorio ed esempi guidati (stessi simboli, stessi valori, stesse conclusioni).
- Quiz: una sola risposta giusta (o tutte quelle marcate se `multiple`), distrattori plausibili, spiegazioni che dicono *perché*.
  Errore già visto: risposta giusta quasi sempre in prima posizione (ora le opzioni si mescolano, ma i testi non devono tradirla, es. "tutte le precedenti").
- Esercizio di codice: l'enunciato corrisponde ai test; i test non accettano soluzioni sbagliate ovvie; nessuna affermazione
  falsa nel testo (errore già visto: "η = 0.1 dà la stessa retta" falso per i pareggi). Prova a **mutare** la soluzione
  (es. aggiornare `x` sul posto e fare `history.append(x)`): almeno un test deve fallire (errore già visto nella 2.5).
- Notazione coerente con le lezioni precedenti: stesso simbolo, stesso indice (errore già visto: `g_k` spostato di uno tra 2.4 e 2.5).
- Video: il `why` descrive davvero il video (controllare titolo/canale con oEmbed); letture pertinenti.
- Lingua: italiano naturale, termini inglesi tra parentesi alla prima occorrenza; inglese naturale; terminologia coerente con le lezioni precedenti.
- Prerequisiti e conoscenze necessarie realistici.
- Rimandi: le lezioni dello **stesso lotto** escono insieme, quindi non sono «in arrivo» (errore visto in 7.6, 7.7 e 7.8);
  un rimando deve puntare a una lezione che tratta davvero quell'argomento. Numeri su modelli reali: devono coincidere
  con la fonte citata, non con un ricalcolo da costanti arrotondate presentato come risultato dell'articolo (7.6).
- IT ed EN devono dire la stessa cosa anche nelle frasi descrittive di una formula (in 9.2 righe e colonne di CLIP erano
  invertite solo in italiano). Un esempio guidato che **riaddestra** da capo non dimostra una proprietà che vale a modello
  fisso (in 9.2 l'invarianza dell'argmax a τ): un nuovo addestramento dà un risultato empirico, da presentare come tale.

## Revisore B — laboratorio, interfaccia, accessibilità
Per ogni laboratorio nuovo (leggere codice e test; se serve, fare screenshot con Playwright su una build già fatta, porta ≠ 4321):
- Contratto §3.8 rispettato in `preview` e `full`; il primo slider cambia readout/status.
- Ogni esempio guidato produce davvero l'esito che dichiara, ed è coperto da `scenarios.test.ts`.
- Valori estremi dei cursori: niente NaN/Infinity nell'SVG, divergenza segnalata con badge, nessun blocco.
- Tastiera: frecce sui cursori passano sempre a un valore distinto; focus visibile; etichette su ogni controllo;
  `aria-label` non deve nascondere testo visibile (WCAG 2.5.3).
- Mobile 360–390 px: niente scorrimento orizzontale (attenzione a vettori KaTeX in linea larghi), niente testo di ~7 px
  (diagrammi larghi in riquadro scorrevole), etichette non tagliate ai bordi (errore già visto: «gatto» tagliato a destra). Liste di numeri in una sola formula
  KaTeX in linea (`$a, b, c$`) non vanno a capo: una formula per numero. Un grafico in riquadro scorrevole non deve
  nascondere l'informazione chiave fuori schermo: meglio disegnarlo alla larghezza misurata del contenitore
  (es. `BarChart` di `vanishing-exploding`).
- Testi semplici (non KaTeX): niente indici col trattino basso (`η_max`, `r_δ`): usare caratteri Unicode (`ηₘₐₓ`, `ηₜ`)
  o un nome a parole. I `.lab-subtitle` sono in maiuscolo: niente lettere greche (θ diventa Θ, η diventa H).
- Esponenti delle tacche logaritmiche: il font mono non ha ⁰ e ⁴–⁹, quindi niente caratteri in apice; usare `10` più un
  `<tspan dy="-4" fontSize="80%">` con cifre normali e il vero segno meno (errore già visto in 2.8 e 3.5).
- Readout: etichette brevi, perché a 360 px etichette lunghe spezzano i numeri a metà (errore già visto in 3.3).
- Tema chiaro e scuro: solo token CSS, contrasto AA, legenda coerente con i colori reali. `lk-swatch-band` (opacità 0,3)
  è solo per le bande: barre piene → `lk-swatch-bar`, barre di `Histogram` → `lk-swatch-hist` (errore visto nei lotti D ed E).
- `Heatmap` e `BarList` si adattano da sole dal 15/10 (numeri nascosti se non stanno nelle celle, colonna dei valori su
  misura, etichette lunghe con «…»): controllare comunque che un'etichetta accorciata resti comprensibile a 360 px.
- Colori di categorie (classi, item, gruppi): una tavolozza per tema, mai campioni fissi di viridis presi agli estremi
  (in 9.2 il viola scuro spariva sul fondo notte e il giallo sul fondo giorno). Ogni vista ha **un solo**
  `data-testid="lab-readout"` (il test comune lo cerca; in 9.4 due `Readout` lo facevano fallire).
- Animazioni: `prefers-reduced-motion` → stato finale senza autoplay; cleanup di timer/rAF/three.js allo smontaggio.
- Dati precalcolati: seed fisso, ≤ 500 KB per file, schema Zod validato, errore di caricamento mostrato (non attesa infinita).
- Prestazioni: niente ricalcoli pesanti a ogni render senza `useMemo`; Surface3D sempre lazy.
- Tabelle di colori: si convertono con `d3.rgb(...)`, mai con regex sulle stringhe esadecimali (in 4.4 tutte le mappe
  viridis erano rosse, verdi e nere). Nel tema notte `--warn` e `--accent` sono lo stesso giallo: non usarli per distinguere
  due cose (errore già visto in 4.2).
- Esempi guidati: seguire il testo alla lettera (numero di clic e di tocchi) e controllare l'esito annunciato (in 5.2 «tocca
  due volte» toglieva il flag invece di capovolgerlo).
- Accenti combinanti (c̃, q̃) nel font mono finiscono staccati dalla lettera: usare il font del corpo o KaTeX.
- Testi EN in inglese americano (center, recognize, color), come il resto del sito.
- Ogni laboratorio ha `tests/e2e/labs/<slug>.spec.ts`. Nei test controllare che le regex non contengano caratteri di
  controllo (in 4.3 `\b` era diventato un vero backspace) e che le letture aspettino il caricamento dei dati.
- Colori citati nei testi (legende, «Come leggere»): devono essere quelli disegnati in **entrambi** i temi. Un elemento
  disegnato con `var(--text)` non è «scuro» né «arancione» (in 8.2 la «linea scura» era bianca nel tema notte).
- Nomi citati nei suggerimenti: uguali alle etichette dei readout (in 8.1 il suggerimento parlava di «acc. 5-NN» e il
  readout diceva «classi, 5 vicini»).
- Badge e spiegazione di un esempio guidato devono dire la stessa cosa: se la spiegazione dice «sui dati», il cursore deve
  cadere su un punto (in 8.1 il centro di un arco di punti cadeva nel vuoto). I regimi del badge devono coprire anche gli
  stati lontani dai dati, non solo «in corso» (in 8.2 un generatore uscito dal grafico risultava «in corso»).
- Readout prima del primo passo: «—», non 0 (una loss 0.00 al passo 0 fa pensare a un modello perfetto).
- Traiettorie rumorose (campionatori stocastici come DDPM): disegnare solo la coda, o coprono il grafico.
- Un esempio guidato che dice «aspetta il passo N» deve fermare la corsa al passo N, o descrivere lo stato finale.
- Numeri negli attributi SVG e negli stili: arrotondati (`px()` del kit o `Math.round(v * 100) / 100`). Node e il browser
  possono differire nell'ultima cifra di `Math.log10`/`Math.exp`: in sviluppo React segnala una differenza di idratazione
  (in `rnn` e `residual-connections` succedeva). Controllo: aprire il laboratorio con `astro dev` e guardare la console.
- Algoritmi iterativi e caotici (t-SNE, addestramenti lunghi dal vivo): quelle differenze di un ulp crescono fino a
  cambiare i risultati. Gli esempi guidati non devono promettere cifre esatte calcolate in Node: intervalli o «circa»,
  verificati con una tolleranza nel test (in 6.3 un rapporto 0.50 in Node era 0.68 in Chromium). Grad-CAM, metodi di
  spiegazione e simili: controllare che un'osservazione su un esempio non sia in realtà vera per tutti gli ingressi.
- Formule nei laboratori: solo con `lab-kit/tex` (`Tex`, oppure `renderTex` + `useTex` e `suppressHydrationWarning`
  sull'elemento), mai `import katex` (vedi `contratti.md`).

## Agente Fix
Per ogni segnalazione: riproducila o ricalcola. Se non è reale, scrivi perché e non toccare nulla. Se è reale, correggi nel
minimo necessario, aggiungi un test quando il difetto era verificabile, rilancia
`npx vitest run src/labs/<slug> tests/unit/lessons.test.ts`. Riporta l'esito di ogni segnalazione (fixed / not-real + motivo).
Non usare `sed` o regex da shell su file con TeX: in 8.3 un `s/\\log/\\ln/` scritto male ha trasformato ogni «log» in «n»
(Riepilogo → Riepino). Per sostituzioni con barre rovesciate scrivi uno script su file e controlla il diff.
