---
tags: [processo, revisione, qualità]
---

# Revisioni e correzioni

Ogni fase si è chiusa con **revisori indipendenti** (senza permesso di modificare i file) e poi con un agente che **verificava in modo scettico** ogni segnalazione prima di correggerla. Nessuna segnalazione è stata respinta: tutte erano reali.

## Fase 1: fondazione e lezione pilota (20 segnalazioni, 4 doppie)
**Laboratorio e componenti**
- 🔴 **Frecce della tastiera bloccate** sugli slider: i valori vicini venivano arrotondati allo stesso numero. Ora le frecce passano sempre al valore distinto successivo.
- Due input con lo stesso `id="slider-lr"` (anteprima e completo): ora gli id sono unici automaticamente.
- Con η tra circa 0.39 e 0.48 nello scenario Difficile la corsa veniva etichettata "lenta" con il consiglio di alzare η, sbagliato: la dinamica era caotica. Ora una corsa limitata con loss in risalita è "oscillazione".
- Suggerimenti di oscillazione e divergenza in contraddizione con la teoria: riscritti.
- Curve di livello per quantili in contraddizione con "linee vicine = ripido": ora a spaziatura uniforme.
- η = 0.5 impossibile da impostare con il cursore: aggiunto un esempio guidato apposito.
- Vista 3D non controllabile da tastiera.

**Esercizi e Python**
- Un crash di Python veniva presentato come "impossibile caricare Python": ora c'è il messaggio `code.crashed`.
- Output illimitato: ora limitato a 40.000 caratteri, con scorrimento.
- Focus perso su Esegui, Verifica e Interrompi; risultati non annunciati agli screen reader.
- Esecuzioni non isolate: builtins e moduli restavano modificati tra un'esecuzione e l'altra.
- Messaggi dei test solo in inglese: ora bilingui.
- Nessun controllo automatico che soluzione e test funzionino: aggiunto in `lessons.test.ts`.
- Backslash singoli nei quiz che diventavano caratteri di controllo: due controlli aggiunti.

**Specifica e contenuti**
- Il contratto dei laboratori non era verificato in automatico: aggiunto un test end-to-end generico.
- Il cambio lingua perdeva la sottosezione della teoria: aggiunta la mappa delle ancore.
- Mancavano termini inglesi tra parentesi nel testo italiano; un errore grammaticale («circa» chiamato verbo).

## Fase 2: capitoli MVP (15 segnalazioni)
**Matematica e contenuti**
- Percettrone: l'esercizio di codice affermava che η = 0.1 dà la stessa retta, ma è falso per arrotondamenti nei pareggi. Ora usa η = 0.5 e spiega perché una potenza di 2 è meglio.
- **Quiz prevedibili**: la risposta giusta era quasi sempre la prima. Ora le opzioni sono mescolate al build in modo deterministico.
- Self-attention: descrizione sbagliata del video di StatQuest, e affermazione vera solo per il coseno, non per il prodotto scalare.
- Campionamento: numeri del callout presi da un'altra distribuzione.
- Overfitting: "sbaglia di più di 100" confondeva la MSE con l'errore.

**Laboratori e interfaccia**
- Spirali (space-warping): grafico illeggibile e confine disegnato male. Corretto con raffinamento per bisezione, retta di lettura esatta all'ultimo stadio e conteggio "×N" dei punti sovrapposti.
- Testi di circa 7 px su telefono (diagramma MLP, istogramma, grafo della backprop): ora scorrono dentro un riquadro.
- L'anteprima della backprop su mobile nascondeva la fine del grafo: ora segue il nodo attivo.
- L'anteprima dell'overfitting attendeva per sempre se i dati non si caricavano: ora mostra un errore.
- La backprop arrivava a NaN senza segnale: ora c'è un badge di divergenza e l'aggiornamento viene bloccato.
- Mappa delle parole: etichette sovrapposte e legenda incoerente.
- `aria-label` che nascondeva il testo visibile (WCAG 2.5.3); un'etichetta sovrapposta a una tacca dell'asse; scorrimento orizzontale a 360 px dovuto a un vettore KaTeX in linea.

## Modulo 0 (13 ottobre, 15 segnalazioni)
**Matematica e contenuti**
- 0.1: un'opzione di quiz segnata giusta ("conserva le rette") era falsa per le matrici singolari, che la lezione stessa usa: ora "rette in rette, o in un punto se det = 0", anche nell'Intuizione.
- 0.1: la derivazione "det = area" usava il prodotto scalare della lezione successiva e un passaggio impreciso: riscritta per scorrimento (stessa base e altezza) e con quadratini di lato ε.
- 0.1: norma scritta |u| invece di ‖u‖ come nel resto del sito.
- 0.3: un secondo uso della regola della catena nascosto nella derivata della sigmoide; la parola inglese "nudge" nel testo italiano; un rimando alla lezione 0.1 formulato come se venisse dopo.
- 0.4: mancava `dot-product` tra i prerequisiti e la conoscenza necessaria citava la lezione sbagliata.
- 0.2: un esempio guidato confrontava con lo stato iniziale invece che con quello lasciato dall'esempio precedente.

**Laboratori e interfaccia**
- 0.4: freccia del gradiente tagliata fuori dal grafico nell'anteprima; nello stato iniziale due frecce si sovrapponevano.
- 0.3 e 0.1: testi dei grafici sotto gli 11 px su telefono → viewBox e caratteri ridimensionati.
- 0.3: legenda con "dx" nello scenario in cui la variabile è w.
- 0.2: legenda che non corrispondeva ai simboli delle frecce.
- 0.5: la curva dell'entropia incrociata, tagliata al bordo, sembrava un altopiano: ora si interrompe con una freccia verso l'alto (va a ∞).
- Integrazione: derivata direzionale mostrata come 4.44e-16 invece di 0; clic sul grafico arrotondati a una griglia leggibile.

## Mia verifica finale (13 ottobre)
- Tutto verde: tipi, 1359 unitari, build, 451 end-to-end.
- **13/13 esercizi eseguiti nel vero Pyodide**: prima solo l'esercizio della pilota era verificato nel browser.
- Corretto un ultimo difetto: l'etichetta «gatto» tagliata nel piano dei vettori della self-attention.

## Modulo 2, lezioni 2.4–2.8 (13 ottobre, 11 segnalazioni + 4 mie)
**Integrazione**
- 2.6: scorrimento orizzontale a 390 px per due liste di numeri scritte come un'unica formula KaTeX in linea: ora una formula per numero.

**Matematica e contenuti**
- 2.6: «poco meno del rapporto 5» per un rapporto di 5.21 (l'inglese diceva correttamente «poco più»).
- 2.6: fondo di rumore del warmup citato come ≈ 0.066 (formula del caso quadratico) mentre nello scenario con il termine quartico il lab dà circa 0.05; corretti teoria ed esempio guidato.
- 2.5: il test «i punti sono indipendenti» di Adam e Momentum controllava solo `history[0]` e non poteva fallire: ora controlla anche `history[1]` e una soluzione con aliasing viene respinta.
- 2.5: l'indice di `g_k` era spostato di uno rispetto alla 2.4 senza dirlo: aggiunta la spiegazione nel callout di notazione.
- 2.8: r_δ = 1.43·10⁻¹² invece di 1.42·10⁻¹²; «(18 a 30 strati)» ambiguo in italiano → «18 ordini di grandezza con 30 strati».

**Laboratori e interfaccia**
- 2.4: scorrimento orizzontale a 360 px per una lista di sei numeri in KaTeX.
- 2.4: al learning rate minimo il badge diceva «rumore residuo» anche per il batch intero, che è solo lento: ora è «lento».
- 2.8: il badge verde diceva «stesso ordine di grandezza» mentre il primo esempio guidato ha r ≈ 0.047: ora parla di due ordini di grandezza, tra le soglie 0.01 e 100.
- 2.6: lettere greche nei sottotitoli in maiuscolo (η → H) e la parola inglese «afterwards» nella formula della pagina italiana; la formula ora va a capo su telefono.

**Mia verifica finale**
- 2.4 e 2.8: altri due sottotitoli in maiuscolo con lettere greche (θ_k, δ), riscritti a parole.
- 2.8: su telefono il grafico a barre (larghezza minima 520 px in un riquadro scorrevole) nascondeva lo strato 3 e la barra del totale: ora si disegna alla larghezza misurata del contenitore.
- 2.6 e 2.8: indici scritti col trattino basso nel testo semplice (η_max, η_t, r_δ) → ηₘₐₓ, ηₜ, rδ.
- Le regole nuove sono finite nella checklist della skill (`reference/revisione.md`).

## Lezione 1.5 e Modulo 3, lezioni 3.2–3.5 (13 ottobre, 15 segnalazioni + 1 mia)
L'integrazione è passata al primo colpo, senza modifiche.

**Matematica e contenuti**
- 3.4: nell'esempio sul condizionamento l'hessiana era sbagliata di un fattore 2 (con la MSE del sito è 2·Cov): ora autovalori 2 e 200, η < 0.01, η* = 1/101, un passo con η = 0.5 dopo la standardizzazione.
- 3.5: «mai per meno di 1» era falso (un blocco riduce l'errore fino al 2%); il simbolo r_δ era usato senza definirlo nel callout di notazione.
- 3.2: un esempio guidato citava un valore che il readout non mostrava.

**Laboratori e interfaccia**
- 3.3: su telefono i numeri del readout andavano a capo a metà (etichette troppo lunghe); il badge verde prometteva un divario piccolo che non controllava; la legenda mostrava la curva di confronto anche quando non c'era; passo della didascalia diverso da quello del cursore.
- 3.5: le frecce sul cursore β non cambiavano il valore mostrato; badge «simili» con rapporti 0.047 e 0.21, in contrasto con l'esempio guidato; un indice r_δ nel testo semplice; esponenti delle tacche nel font mono senza ⁰ e ⁴–⁹ (10⁰ sembrava 10°), ora disegnati con un tspan rialzato.
- 3.4: lo stato di RMSNorm parlava di media; la riga del flusso confondeva il B corrente con quello dell'addestramento e sbagliava il singolare.
- 1.5: su 360 px la formula andava a capo dentro ReLU(x − tᵢ).

**Mia verifica finale**
- Lo stesso difetto degli esponenti c'era nel grafico a barre della 2.8: corretto allo stesso modo (`exponentText` e tspan rialzato al posto dei caratteri in apice).

## Moduli 4 e 5, lezioni 4.2–4.4 e 5.1–5.2 (14 ottobre, 12 segnalazioni + 3 mie)
L'agente di integrazione si è fermato senza attendere la fine dei test end-to-end: li ho rilanciati io nella verifica finale.

**Matematica e contenuti**
- 5.2: nella derivata della GRU a un'unità mancava il peso ricorrente del candidato (w_h); ora è scritto, con w_h = 1 nel laboratorio.
- 5.2: notazione diversa dalla 5.1 (W_h, W_x, m, d, a_t contro W_hh, W_xh, n_h, n_x, z_t); ora riusa i simboli della 5.1 e il callout spiega che z_t qui è la porta di aggiornamento.
- 5.1: ρ significava cose diverse nella 2.8 (fattore misurato per strato) e qui (scala di W_hh); il callout lo chiarisce.
- 4.4: inglese britannico (centre, recognise) in un sito scritto in inglese americano.
- 5.2: la docstring italiana di un test diceva chiusa la porta d'uscita, che invece è aperta.

**Laboratori e interfaccia**
- 4.4 (grave): tutte le mappe di attivazione erano rosse, verdi e nere invece che viridis: la tabella dei colori estraeva cifre decimali dai codici esadecimali. Ora usa `d3.rgb`, con un test sui colori agli estremi.
- 5.2: un esempio guidato diceva di toccare il passo 1 «due volte», ma basta una (con due il flag sparisce); il badge riportava metà dello spostamento dell'uscita.
- 4.3: i segni (cerchio = valore invariato, croce = cambiato) erano illeggibili sulle mappe piccole; numeri della tabella delle forme spezzati a capo su 360 px.
- 4.2: nel tema notte le celle d'avanzo e quelle già calcolate avevano lo stesso colore.
- 5.2: la tilde combinante di c̃ₜ nel font mono finiva staccata dalla lettera.

**Mia verifica finale**
- 4.4: altre grafie britanniche nei testi inglesi del laboratorio (`scenarios.ts`, `strings.ts`), non toccate dalla correzione.
- 5.2: mancava il test end-to-end del laboratorio; scritto (`tests/e2e/labs/lstm-gru.spec.ts`).
- Controllato che il dataset MNIST resti fuori dal repository (cache nella cartella temporanea di sistema): nel repo ci sono solo pesi e campioni, 92 KB.

## Moduli 6 e 7, lezioni 6.2 e 7.2–7.4 (14 ottobre, 18 segnalazioni + 3 mie)
L'integrazione ha corretto quattro test end-to-end (un'importazione inutilizzata, una frase attesa diversa da quella del laboratorio, un clic fuori schermo) e il test generico dei cursori di `lesson.spec.ts`, che si rompeva quando un cursore ne nasconde un altro (in 7.2 il cursore della parola sparisce se la dimensione del modello non è 8).

**Matematica e contenuti**
- 7.3: nella spiegazione di un esempio guidato un segnaposto era stato sostituito con un numero («qualunque sia 12» invece della posizione comune m = n).
- 7.3: n era insieme il numero di token e una posizione, e m in 7.2 numerava le teste; la descrizione della curva del prodotto scalare faceva pensare a una discesa monotona fino a distanza 16.
- 7.4: un quiz diceva che i token successivi cambiano «in qualunque stadio», falso prima della prima attenzione: ora la domanda parla dell'uscita del modello.
- 7.2: una frase con due proposizioni attaccate e un esempio che chiamava «il» con due ruoli diversi.

**Laboratori e interfaccia**
- 7.2 e 7.4: nel tema notte le celle delle mappe erano disegnate con opacità 0.6 sullo sfondo scuro, quindi il giallo della legenda diventava verde oliva.
- 7.2: la formula di MultiHead usciva dallo schermo su telefono; un readout andava a capo a metà; «divise in 1 blocchi» con una testa sola.
- 7.4: con la maschera spenta varie etichette dicevano ancora «mascherata»; due stadi diversi avevano lo stesso nome nel cursore; «1 diversi»; 31.6% nel testo e 31.7% nel pannello (la riga include la LayerNorm finale); un valore spezzato su due righe a 360 px.
- 7.3: numeri con precisione mista nella matrice di attenzione e nei testi degli esempi rispetto al readout.

**Mia verifica finale**
- 7.3: la correzione aveva chiamato L il numero di token, ma nel sito L è il numero di strati: ora è T, come la lunghezza delle sequenze in 5.1.
- 7.3: anche qui le celle della matrice di attenzione avevano opacità 0.7 (stesso difetto di 7.2 e 7.4, fuori dai file dell'agente che l'aveva notato).
- 7.3: il readout chiamava T il periodo 2π/ωₖ, in conflitto con la nuova T (numero di token): ora l'etichetta è solo 2π/ωₖ.

## Modulo 8, lezioni 8.1–8.3 (14 ottobre, 20 segnalazioni)
L'integrazione ha corretto un solo test end-to-end: in 8.1 il trascinamento sulla mappa partiva fuori dallo schermo (mancava `scrollIntoViewIfNeeded`).

**Matematica e contenuti** (corrette dagli agenti)
- 8.2: il video di Computerphile sulle GAN era attribuito a Mike Pound; lo presenta Rob Miles. Il video di Luis Serrano era descritto come «senza formule».
- 8.2: l'esercizio di codice in italiano diceva che la perdita non deve cambiare scambiando le etichette, il contrario del test.
- 8.2: «−V è la BCE di D» era sbagliato di un fattore 2: è la somma delle BCE medie su dati reali e generati (per questo il livello del caso è ln 4 e non ln 2).
- 8.2: la loss saturante −0.23 «sembra già a posto»: in realtà è vicina al valore peggiore (0), solo piatta.
- 8.2: la discesa del gradiente era attribuita alla lezione 2.5 invece che alla 2.2.
- 8.3: β voleva dire due cose (peso del KL nel β-VAE della 8.1, varianza del rumore nella 8.3) senza spiegarlo: ora il callout di notazione lo dice.
- 8.3: score e formula di Tweedie usavano `\log`, che nel sito vuol dire «base qualsiasi»: valgono solo con il logaritmo naturale, ora `\ln`.
- 8.3: un prerequisito attribuiva alla lezione 2.1 un risultato (il minimo della MSE è la media condizionata) che si dimostra nella 8.3 stessa.
- 8.3 e 8.2: genere degli acronimi uniformato: «il VAE», «la GAN».

**Laboratori e interfaccia** (corrette da me)
- 8.2: il badge «D vince» incolpava la loss saturante anche con quella non saturante; un generatore uscito dal grafico risultava «in corso» (nuovo regime «Lontano dai dati»); legenda «linea scura» e testo «frecce arancioni» per elementi disegnati col colore del testo; titolo del pannello di D coperto dalle curve e etichette delle loss sovrapposte; loss 0.00 al passo 0; l'esempio dell'oscillazione diceva «aspetta il passo 1500» ma la corsa andava avanti fino a 2000 (ora si ferma a 1500); i valori di equilibrio «2 log 2» e «log 2» ora sono scritti con ln, come nella teoria.
- 8.1: il suggerimento dei readout usava nomi diversi dalle etichette; il primo esempio guidato portava il cursore al centro dell'arco degli 1, dove non ci sono punti (ora su un punto vicino, e il badge dice «Sui dati»).
- 8.3: con DDPM le traiettorie dei punti numerati coprivano la nuvola e le frecce dello score: ora si disegnano solo gli ultimi 12 passi.

**Incidenti**
- Lo schema delle segnalazioni del revisore dei laboratori accettava qualsiasi stringa come slug: il revisore ha scritto l'id della segnalazione e nessun agente Fix l'ha ricevuta. Ora la skill chiede un `enum` degli slug del lotto.
- Un agente Fix ha usato `sed` per sostituire `\log` con `\ln` e ha trasformato ogni «log» in «n» (Riepilogo → Riepino); ha ripristinato i file e io ho confrontato le parole con la build precedente: nessun danno residuo.

## Lotto D, lezioni 3.6, 4.5, 4.6, 5.3, 6.3 (14 ottobre, 27 segnalazioni)
L'integrazione ha corretto: un `%` non protetto in una formula della 3.6 (KaTeX lo leggeva come commento), elenchi di numeri scritti come una sola formula che allargavano la pagina di 49 px a 360 px, uno spec della 3.6 che si aspettava il contatore sbagliato, e due test unitari lenti sotto carico (timeout a 30 s, uno nella GAN).

**Matematica e contenuti** (tutte corrette dagli agenti)
- 4.6: il Grad-CAM vuoto per la classe 9 era spiegato come effetto della cifra ambigua 4/9; in questa rete è vuoto su quasi tutte le cifre, anche su un 9 pulito, perché gli α della classe 9 non dipendono dall'immagine e 12 su 16 sono negativi. Ora la lezione lo dice come limite del metodo.
- 4.6: nella formula della convoluzione all'indietro `c` indicava sia la classe sia il canale d'ingresso; «pixel di inchiostro» aveva due definizioni (125 pixel sopra 0.1 contro 136 non nulli).
- 4.5: ConvNeXt-B ed EfficientNet-B7 comparivano entrambe a 84.1%, e la frontiera dell'efficienza non si poteva verificare dalla tabella: ora 84.06 e 84.12.
- 6.3: **i numeri degli esempi guidati di t-SNE venivano da Node** e in Chromium cambiavano (un rapporto 0.50 diventava 0.68): t-SNE amplifica differenze di un ulp in `Math.exp`/`Math.log`. Gli esempi ora dichiarano intervalli o valori «circa» validi in ogni motore; i numeri della PCA, deterministici, restano esatti.
- 6.3: la 8.1 (VAE) era un prerequisito di una lezione che viene prima; l'autoencoder lineare impara il sottospazio della PCA a meno di una trasformazione lineare invertibile, non di una rotazione; una frase non consequenziale sulla perplessità minima del lab.
- 3.6: `H` (hessiana) si scontrava con la matrice cappello della 3.1; il double descent «nelle epoche» era attribuito alla 3.1, che lo mostra rispetto alla capacità; il testo dell'esercizio di codice non corrispondeva allo starter.
- 5.3: il test di stabilità della softmax accettava anche una versione che sottrae il minimo invece del massimo.

**Laboratori e interfaccia** (corrette dagli agenti)
- 5.3: sottotitoli con α, e, n diventavano Α, E, N in maiuscolo; la formula dello scenario finiva in un riquadro a scorrimento su telefono (ora va a capo per parti); legenda delle barre diversa dalle barre; etichetta in grassetto tagliata a sinistra; il passo «sleeps → dorme» era classificato come salto anche se la parola saltata era già usata; l'etichetta di h₃ toccava la tacca dell'asse.
- 4.6: valori della mappa 8×8 più larghi delle celle su telefono (ora nascosti quando non stanno); campione della legenda della patch illeggibile nel tema chiaro.
- 4.5: titolo del blocco con il nome del modello ripetuto; un esempio guidato indicava un punto senza etichetta; esponenti scritti con `^` nel testo semplice.
- 3.6: pedici con il trattino basso nel testo semplice, «grey» britannico, simboli della legenda ripetuti, etichetta «σ ingresso» ridondante (ora σₓ).
- 6.3: «labelled» britannico; il test sull'inglese americano ora controlla tutte le stringhe, non solo gli scenari.

**Processo**
- Lo schema con l'`enum` degli slug ha funzionato: tutte le 27 segnalazioni sono arrivate a un agente Fix e hanno un esito.
## Lotto E, lezioni 7.6, 7.7, 7.8, 8.4 (15 ottobre, 24 segnalazioni)
L'integrazione ha corretto una sola cosa: nella 7.7 un vettore scritto come un'unica formula in linea era largo 434 px e allargava la pagina a 360 px (ora ha un punto di a capo).

**Matematica e contenuti** (tutte corrette dagli agenti)
- 7.6: l'allocazione ottima era calcolata con le costanti arrotondate pubblicate da Hoffmann et al. e presentata come la previsione dell'articolo, che dà un N* più alto di circa il 20% (40 miliardi di parametri per il budget di Gopher). Ora la lezione distingue le due cose.
- 7.6: il callout di notazione diceva che β aveva «un terzo significato» dopo 8.1 e 8.3, che vengono dopo; prima ci sono già i β di Adam (2.5) e della LayerNorm (7.4). Un logaritmo scritto 27.964 invece di 27.967.
- 7.6, 7.7, 7.8: **rimandi «in arrivo» a lezioni dello stesso lotto**, che escono insieme. La 7.8 mandava «avanti» alla 7.7 per l'attenzione efficiente, che la 7.7 non tratta.
- 7.7: lo starter dell'esercizio sulla KV cache (`return 0`) superava un test (0 = 8·0).

**Laboratori e interfaccia** (corrette dagli agenti)
- 7.6: cursore di β in scala logaritmica che mostrava lo stesso valore a più pressioni di tasto; etichette dei modelli sovrapposte nel piano (N, D); etichetta «1T» tagliata; campioni della legenda sbiaditi; «Prova» invece di «Provalo».
- 7.7: etichetta del valore tagliata nel `BarList` (spazio fisso di 58 px); la generazione non rispettava `prefers-reduced-motion`; secondo grafico MoE senza legenda; campioni sbiaditi; formula di LoRA nascosta in un riquadro a scorrimento a 360 px.
- 7.8: separatori delle migliaia all'americana nella pagina italiana; numeri sovrapposti nella matrice 17×17 (il `Heatmap` del kit stampa i valori quando la cella è larga almeno 30 px, senza guardare la lunghezza del testo); didascalia «0 = nero» su una mappa viridis; «centre» britannico; «entries» nella formula italiana; stato di errore che diceva ancora «In attesa del modello».
- 8.4: «(1 steps)» al singolare.

**Ricorrenze da sistemare nel kit** → [[Backlog tecnico]]
- Campioni della legenda con `lk-swatch-band` (opacità 0,3) usati per barre piene: visti nei lotti D ed E.
- `Heatmap` che stampa valori più larghi delle celle (4.6 e 7.8) e `BarList` con colonne di larghezza fissa che tagliano etichette e valori (5.3 e 7.7).
## Lotto F, lezioni 9.1, 9.2, 9.3, 9.4 (15 ottobre, 23 segnalazioni)
L'integrazione ha corretto: un errore di tipo in un test della 9.4; un import inutilizzato nella 9.1; il timeout dei test di addestramento della 9.2; due `Readout` nella stessa vista della 9.4 (il test comune ne vuole uno); il test comune «il laboratorio reagisce al primo cursore», che aspettava 30 s un `lab-status` assente; il test della mappa dell'area, che pretendeva almeno una lezione «in arrivo» (con 52/52 non ce ne sono più).

**Matematica e contenuti** (tutte corrette dagli agenti)
- 9.2: nel testo italiano righe e colonne di CLIP erano invertite rispetto alla formula, agli esercizi e all'inglese.
- 9.2: un esempio guidato spiegava con la proprietà dell'argmax (vera cambiando τ a encoder fissi) l'accuratezza simile di un **nuovo addestramento** con τ = 1: ora è presentata come risultato empirico.
- 9.2: margini confrontati in unità diverse (somiglianze e logit) in una soluzione; una frase poco chiara su τ.
- 9.3: «si divide per λ₂⁶⁴ ≈ 9·10⁻⁴» invece di «si moltiplica» (l'energia di Dirichlet decresce); il socio 9 mal classificato attribuito a Wikipedia invece che a Zachary (1977).

**Laboratori e interfaccia** (corrette dagli agenti)
- 9.1: le tre immagini non allineate a 390 px (titoli su un numero diverso di righe → subgrid); l'anteprima senza riprova dopo un errore di rete; «w_i» con il trattino basso; PGD troppo veloce per seguirlo passo per passo.
- 9.2: colori viridis fissi quasi invisibili nel tema notte (ora una tavolozza per tema); la «linea verde» al positivo coperta dai marcatori; i prompt di CLIP non rimettevano l'immagine di prova; legenda senza le forme dei marcatori; sottotitolo con le lettere a e p in maiuscolo.
- 9.3: il badge contraddiceva il terzo esempio guidato (sorgente = nodo osservato senza self-loop); testi che citavano un pulsante «Passo» che si chiama «Un passo»; «nel piano a destra» per un grafico che sta sotto; prompt che citavano valori a k = 0 con il cursore che partiva da 1.
- 9.4: con `prefers-reduced-motion` «Avvia» animava comunque l'addestramento; un esempio guidato prometteva circa 5 latenti morti (nel browser 2); «α^(i−1)» con l'accento circonflesso nel testo semplice; «pentagono tratteggiato» per raggi tratteggiati.

Collegamenti: [[Metodo di sviluppo con agenti]] · [[Test e qualità]] · [[Lezioni apprese]]
