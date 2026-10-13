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

Collegamenti: [[Metodo di sviluppo con agenti]] · [[Test e qualità]] · [[Lezioni apprese]]
