# Visual Theory — Area "Deep Learning & Neural Network"
## Piano dei contenuti · Versione 1 (bozza da revisionare)

> Obiettivo della repo (dal brief): pagine web sull'intelligenza artificiale che, grazie a un supporto
> grafico interattivo, facciano capire a fondo i meccanismi matematici, accompagnate da video.

---

## 1. Cosa ho capito (da correggere se sbagliato)

**Detto da te**
- Ogni pagina di spiegazione deve contenere sempre: **teoria**, **esercizi**, **referenze video YouTube**, **grafica interattiva** con esempi.
- La grafica deve rendere *visibili e chiari* concetti astratti.
- Quest'area copre Deep Learning e Reti Neurali (altre aree IA verranno dopo successivamente amplieremo).
- le parti devono essere sia in inglese che in italiano

**Mie assunzioni**
- Pubblico: persona motivata con basi da scuola superiore / primo anno universitario. Le basi matematiche mancanti vengono coperte dal Modulo 0 con approfondimenti e per ogni argomento si esplicitano le conoscenze necessarie da avere per comprenderlo appieno.
- Tutto gira **nel browser**, senza backend: niente server, niente login. (Per ora. Se valutiamo possibili servizi utili nel futro implementeremo)
- Si cerca la profondità matematica, non solo l'intuizione: formule vere, derivazioni passo-passo.

---

## 2. Template fisso di ogni pagina

Ogni pagina segue la stessa struttura, così chi legge sa sempre dove trovare cosa.

| # | Blocco | Contenuto |
|---|--------|-----------|
| 0 | **Intestazione** | Titolo, livello (base/intermedio/avanzato), tempo di lettura, prerequisiti (link alle pagine), "in una frase" |
| 1 | **Teoria** | Intuizione/analogia → formalizzazione con formule (KaTeX) → derivazione passo-passo → riquadro "notazione" → riquadro "errore comune" |
| 2 | **Esercizi** | 3 livelli: ① *Concettuali* (quiz a risposta multipla, corretti in automatico) ② *Carta e penna* (calcoli a mano, soluzione a scomparsa con passaggi) ③ *Codice* (piccoli snippet Python/NumPy da completare, con soluzione) |
| 3 | **Referenze** | 2–4 video YouTube selezionati (con timestamp del punto rilevante) + 1–3 letture (articoli, libri, demo esterne) |
| 4 | **Laboratorio interattivo** | Grafica manipolabile (slider, trascinamento, pulsanti step-by-step) + **esempi guidati** ("Prova a mettere learning rate = 1.5: cosa succede?") + legenda e spiegazione di ciò che si vede |
| 5 | **Navigazione** | ← pagina precedente · mappa del modulo · pagina successiva → |

> **Proposta da valutare:** mettere un'*anteprima* della grafica interattiva già in cima alla Teoria (piccola, non manipolabile o con un solo slider), lasciando il laboratorio completo in fondo come da tua richiesta. Vedere un concetto prima di leggerne la formula aiuta molto. Vedi domanda aperta D1. APPROVATA

---

## 3. Mappa degli argomenti

Legenda priorità: **★ MVP** (prima ondata) · **●** (seconda ondata) · **○** (avanzato / futuro)

### Modulo 0 — Fondamenta matematiche (prerequisiti)

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ● 0.1 Vettori e matrici come trasformazioni | vettore, combinazione lineare, matrice = trasformazione dello spazio, prodotto matrice-vettore | Griglia 2D che si deforma mentre modifichi i 4 valori della matrice | Calcolare dove finisce (1,2) con una matrice data | 3Blue1Brown – *Essence of Linear Algebra* |
| ● 0.2 Prodotto scalare e similarità | dot product, norma, coseno, proiezione | Due frecce trascinabili, il valore del coseno si aggiorna in tempo reale | Quando il prodotto scalare è 0? | 3Blue1Brown – *Dot products and duality* |
| ● 0.3 Derivate e regola della catena | derivata come pendenza, chain rule, funzioni composte | Retta tangente che scorre sulla curva; "ingranaggi" che mostrano come le variazioni si propagano | Derivare σ(wx+b) rispetto a w | 3Blue1Brown – *Essence of Calculus* |
| ● 0.4 Gradiente e derivate parziali | campo vettoriale, direzione di massima salita, Jacobiano | Superficie 3D con freccia-gradiente che segue il cursore | Calcolare ∇f per f(x,y)=x²+3y² | Khan Academy – *Gradient* |
| ● 0.5 Probabilità e informazione | distribuzione, entropia, cross-entropy, divergenza KL | Due istogrammi modificabili: entropia e KL ricalcolati al volo | Calcolare l'entropia di una moneta truccata | StatQuest – *Entropy*; *Cross Entropy* |

### Modulo 1 — Il neurone e le reti feedforward

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 1.1 Il percettrone | somma pesata, bias, soglia, confine di decisione lineare, regola di apprendimento | Punti colorati sul piano: trascini w₁, w₂, b e la retta di separazione si muove; pulsante "allena un passo" | Trovare pesi che realizzano AND; perché XOR è impossibile? | 3Blue1Brown – *But what is a neural network?* |
| ★ 1.2 Funzioni di attivazione | sigmoid, tanh, ReLU, Leaky ReLU, GELU, softmax; derivate e saturazione | Grafico della funzione + derivata sovrapposta; zona di saturazione evidenziata | Calcolare softmax([2,1,0]) | StatQuest – *ReLU in action* |
| ★ 1.3 Reti multistrato (MLP) | layer, forward pass in forma matriciale, dimensioni dei tensori | Rete disegnata: passando sopra un neurone vedi il calcolo; animazione della moltiplicazione matriciale con le dimensioni | Contare i parametri di una rete 784-128-10 | Welch Labs – *Neural Networks Demystified* |
| ★ 1.4 Le reti deformano lo spazio | composizione di trasformazioni lineari + non linearità, separabilità | Griglia 2D che si piega strato dopo strato finché le classi diventano separabili da una retta (stile Olah) | Perché senza attivazione la rete collassa a un solo strato lineare? | Chris Olah – *Neural Networks, Manifolds, and Topology* (articolo) |
| ● 1.5 Approssimazione universale | teorema di approssimazione universale, costruire funzioni con "gradini" ReLU | Disegni una curva; aggiungi neuroni uno per uno e vedi l'approssimazione migliorare | Con quante ReLU approssimi un triangolo? | Nielsen – *A visual proof that neural nets can compute any function* (cap. 4) |

### Modulo 2 — Come impara una rete

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 2.1 Funzioni di perdita | MSE, MAE, cross-entropy binaria e categoriale, perché si usa il log | Trascini la predizione e vedi la loss e il suo gradiente; confronto MSE vs CE su un classificatore | Calcolare la CE per predizione 0.9 vs 0.1 | StatQuest – *Neural Networks Part 6: Cross Entropy* |
| ★ 2.2 Discesa del gradiente | aggiornamento θ ← θ − η∇L, learning rate, minimi locali, punti di sella | Pallina che scende su una superficie di loss 2D/3D; slider per learning rate e punto di partenza; esempi guidati di divergenza e oscillazione | Due passi a mano su f(x)=x² con η=0.1 | 3Blue1Brown – *Gradient descent, how neural networks learn*; StatQuest – *Gradient Descent, Step-by-Step* |
| ★ 2.3 Backpropagation | grafo computazionale, chain rule sul grafo, gradienti locali, accumulo | Grafo stile *micrograd*: "forward" mostra i valori sui nodi, "backward" fa scorrere i gradienti all'indietro nodo per nodo | Backprop a mano su L=(wx+b−y)² | Karpathy – *Building micrograd*; 3Blue1Brown – *Backpropagation* (DL3) e *Backpropagation calculus* (DL4) |
| ● 2.4 SGD, mini-batch ed epoche | rumore stocastico, dimensione del batch, epoca | Confronto in parallelo di traiettorie full-batch e mini-batch sulla stessa superficie | Quante iterazioni per epoca con N=10.000, batch=64? | Andrew Ng – *Mini-batch gradient descent* |
| ● 2.5 Ottimizzatori | Momentum, Nesterov, RMSProp, Adam, AdamW | "Gara" tra ottimizzatori sulla funzione di Rosenbrock e su un punto di sella | Due passi di Adam a mano | Distill – *Why Momentum Really Works* (interattivo); Andrew Ng – *Adam* |
| ● 2.6 Learning rate schedule | warmup, step decay, cosine annealing | Curva dello schedule + curva di loss risultante | Disegnare un cosine schedule con warmup | — |
| ● 2.7 Inizializzazione dei pesi | simmetria, varianza delle attivazioni, Xavier/Glorot, He | Istogrammi delle attivazioni strato per strato al variare dell'inizializzazione | Ricavare Var(w)=2/n per ReLU | Karpathy – *makemore Part 3: Activations & Gradients, BatchNorm* |
| ● 2.8 Gradienti che svaniscono o esplodono | prodotti di derivate < 1 o > 1, profondità, gradient clipping | Barre della norma del gradiente per strato; slider per la profondità e per l'attivazione | Perché la sigmoid peggiora il problema? | Andrew Ng – *Vanishing/Exploding Gradients* |

### Modulo 3 — Generalizzazione e regolarizzazione

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 3.1 Overfitting e underfitting | train/val/test, bias-varianza, capacità del modello, double descent | Slider della capacità del modello → curva che si adatta ai punti + curve train/test | Riconoscere l'overfitting da curve di loss date | StatQuest – *Machine Learning Fundamentals: Bias and Variance* |
| ● 3.2 Regolarizzazione L1/L2 | weight decay, sparsità, vista geometrica | Rombo (L1) vs cerchio (L2) che intersecano le curve di livello della loss | Gradiente della loss con termine L2 | StatQuest – *Ridge / Lasso Regression* |
| ● 3.3 Dropout | spegnimento casuale, ensemble implicito, scalatura in inferenza | Rete con neuroni che si spengono a ogni passo + confronto delle curve di loss | Perché si scala per 1/(1−p)? | Andrew Ng – *Dropout Regularization* |
| ● 3.4 Normalizzazione | BatchNorm, LayerNorm, RMSNorm; train vs inferenza | Distribuzione delle attivazioni prima e dopo la normalizzazione, animata durante il training | Normalizzare a mano un batch di 4 valori | Andrew Ng – *Normalizing Activations*; Karpathy – makemore Part 3 |
| ● 3.5 Connessioni residue | skip connection, flusso del gradiente, ResNet | Paesaggio della loss con e senza residui (stile Li et al.) + gradiente per strato | Derivata di y = x + F(x) | Yannic Kilcher – *ResNet explained* |
| ○ 3.6 Data augmentation ed early stopping | invarianze, arresto anticipato | Immagine con trasformazioni casuali; curva di validazione con punto di stop | — | — |

### Modulo 4 — Reti convoluzionali (CNN)

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 4.1 La convoluzione | kernel, feature map, condivisione dei pesi, cross-correlation | Kernel 3×3 modificabile che scorre su un'immagine; preset "bordi", "sfocatura", "nitidezza" | Calcolare a mano un output 3×3 | 3Blue1Brown – *But what is a convolution?* |
| ● 4.2 Padding, stride, dilation, campo recettivo | formula delle dimensioni di output, campo recettivo cumulativo | Calcolatore visivo: cambi padding e stride e vedi le dimensioni; campo recettivo evidenziato attraverso gli strati | Dimensioni di output per input 32, k=5, s=2, p=1 | Andrew Ng – *Padding*, *Strided Convolutions* |
| ● 4.3 Pooling e architettura CNN completa | max/avg pooling, dalle feature al classificatore | Pipeline completa animata: conv → ReLU → pool → fully connected | Contare i parametri di LeNet-5 | StatQuest – *Neural Networks Part 8: Image Classification with CNNs* |
| ● 4.4 Disegna una cifra (MNIST nel browser) | inferenza reale, attivazioni intermedie | Disegni una cifra, una piccola CNN (TensorFlow.js) la classifica e mostra le feature map di ogni strato | Interpretare le feature map del primo strato | — (ispirazione: *CNN Explainer*, Polo Club) |
| ○ 4.5 Storia delle architetture | LeNet, AlexNet, VGG, Inception, ResNet, EfficientNet | Linea del tempo interattiva con profondità e accuratezza su ImageNet | — | Welch Labs – *The moment we stopped understanding AI [AlexNet]* |
| ○ 4.6 Cosa "vede" una CNN | feature visualization, saliency map, Grad-CAM | Mappa di calore sovrapposta all'immagine | — | Distill – *Feature Visualization* (articolo) |

### Modulo 5 — Sequenze: RNN, LSTM, GRU

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ● 5.1 Reti ricorrenti (RNN) | stato nascosto, unrolling nel tempo, BPTT | Rete "srotolata" nel tempo; lo stato nascosto viene visualizzato come colore a ogni passo | Due passi di RNN a mano | StatQuest – *Recurrent Neural Networks (RNNs), Clearly Explained!!!* |
| ● 5.2 LSTM e GRU | gate (forget, input, output), cella di memoria | Diagramma della cella con i gate come "valvole" animate e i valori in tempo reale | Calcolare un passo di forget gate | StatQuest – *Long Short-Term Memory (LSTM), Clearly Explained*; Colah – *Understanding LSTM Networks* |
| ○ 5.3 Seq2seq e prima attenzione | encoder-decoder, collo di bottiglia, attenzione di Bahdanau | Traduzione parola per parola con la matrice di allineamento | — | StatQuest – *Attention for Neural Networks, Clearly Explained!!!* |

### Modulo 6 — Rappresentazioni ed embedding

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 6.1 Word embedding | one-hot vs denso, word2vec (skip-gram), similarità coseno, aritmetica vettoriale | Spazio 2D/3D delle parole: cerchi i vicini, calcoli re − uomo + donna | Similarità coseno tra due vettori dati | StatQuest – *Word Embedding and Word2Vec, Clearly Explained!!!*; Jay Alammar – *The Illustrated Word2vec* |
| ● 6.2 Tokenizzazione (BPE) | vocabolario, sub-word, algoritmo BPE | Scrivi una frase e vedi le fusioni BPE passo per passo | Eseguire 3 merge BPE a mano | Karpathy – *Let's build the GPT Tokenizer* |
| ○ 6.3 Spazi latenti | manifold, riduzione dimensionale (PCA, t-SNE, UMAP) | Proiezione interattiva di embedding con PCA vs t-SNE | — | StatQuest – *t-SNE, Clearly Explained* |

### Modulo 7 — Transformer e Large Language Model

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ★ 7.1 Self-attention | Query, Key, Value, softmax(QKᵀ/√d)V, perché si divide per √d | Frase di esempio: clicchi una parola e vedi pesi di attenzione, mappa di calore e i vettori Q·K | Calcolare l'attenzione su 3 token con d=2 | 3Blue1Brown – *Attention in transformers, step-by-step* (DL6) |
| ● 7.2 Multi-head attention | teste multiple, concatenazione, proiezione | Selettore di testa: ogni testa mostra pattern diversi (sintattici, posizionali) | Dimensioni dei tensori in MHA | StatQuest – *Transformer Neural Networks, ChatGPT's foundation* |
| ● 7.3 Codifica posizionale | sinusoidale, appresa, RoPE | Onde sinusoidali per dimensione; RoPE come rotazione di vettori nel piano | Perché senza posizione l'attenzione è invariante alle permutazioni? | Umar Jamil – *Attention is all you need (Transformer)* |
| ● 7.4 Il blocco Transformer completo | residual stream, LayerNorm, MLP, maschera causale | Diagramma navigabile: un token attraversa i blocchi, e a ogni stadio vedi il vettore | Contare i parametri di un blocco | Karpathy – *Let's build GPT: from scratch*; 3Blue1Brown – *Transformers* (DL5) |
| ★ 7.5 Generazione: temperatura, top-k, top-p | distribuzione sul vocabolario, campionamento, greedy vs sampling | Istogramma delle probabilità del token successivo che cambia con gli slider di temperatura, top-k e top-p | Applicare la temperatura T=0.5 a logit dati | — (ispirazione: *Transformer Explainer*, Polo Club) |
| ○ 7.6 Addestramento degli LLM | pretraining, scaling laws, fine-tuning, RLHF, DPO | Grafico log-log delle scaling laws; pipeline di addestramento a stadi | — | 3Blue1Brown – *How might LLMs store facts* (DL7); Karpathy – *Intro to Large Language Models* |
| ○ 7.7 Efficienza | KV cache, Mixture of Experts, quantizzazione, LoRA | KV cache che si riempie durante la generazione; router MoE | — | Umar Jamil – *LoRA* |
| ○ 7.8 Vision Transformer | patch embedding, token [CLS] | Immagine divisa in patch che diventano token | — | Yannic Kilcher – *An Image is Worth 16x16 Words* |

### Modulo 8 — Modelli generativi

| Pagina | Teoria — concetti chiave | Grafica interattiva | Esercizio d'esempio | Video |
|---|---|---|---|---|
| ● 8.1 Autoencoder e VAE | encoder/decoder, collo di bottiglia, ELBO, reparameterization trick | Griglia 2D dello spazio latente: muovi il cursore e vedi l'immagine generata | Perché serve il reparameterization trick? | Arxiv Insights – *Variational Autoencoders* |
| ● 8.2 GAN | generatore vs discriminatore, gioco minimax, mode collapse | Distribuzioni 1D/2D: il generatore insegue i dati reali, con il confine del discriminatore visibile | Loss ottima del discriminatore | Serrano.Academy – *A Friendly Introduction to GANs* (ispirazione: *GAN Lab*) |
| ● 8.3 Modelli di diffusione | processo di noising in avanti, denoising all'indietro, score, scheduler | Nuvola di punti 2D che si dissolve in rumore e poi si ricostruisce; slider sul timestep | Calcolare x_t dato x_0 e ᾱ_t | Outlier – *Diffusion Models: Paper Explanation, Math Explained* (ispirazione: *Diffusion Explainer*) |
| ○ 8.4 Normalizing flows e flow matching | cambio di variabile, campi di velocità | Campo vettoriale che trasporta una gaussiana sui dati | — | — |

### Modulo 9 — Temi avanzati

| Pagina | Teoria — concetti chiave | Grafica interattiva | Video |
|---|---|---|---|
| ○ 9.1 Esempi avversari | FGSM, robustezza | Slider di ε: l'immagine sembra uguale ma la predizione cambia | — |
| ○ 9.2 Apprendimento contrastivo / self-supervised | SimCLR, CLIP, InfoNCE | Coppie positive che si avvicinano e negative che si allontanano nello spazio degli embedding | — |
| ○ 9.3 Graph Neural Networks | message passing, aggregazione | Grafo in cui i messaggi si propagano tra i nodi a ogni round | — |
| ○ 9.4 Interpretabilità meccanicistica | feature, superposition, sparse autoencoder, circuiti | Toy model di superposition (5 feature in 2 dimensioni) | — |
| ○ 9.5 Deep Reinforcement Learning | DQN, policy gradient | Agente su griglia con la value function come mappa di calore | — (forse da spostare in un'area RL dedicata) |

**Totale:** circa 50 pagine (≈14 ★ MVP, ≈24 ●, ≈12 ○).

---

## 4. Percorso MVP proposto (prima ondata, in ordine di lettura)

1.1 Percettrone → 1.2 Attivazioni → 1.3 MLP → 1.4 Deformazione dello spazio → 2.1 Loss → 2.2 Discesa del gradiente → 2.3 Backpropagation → 3.1 Overfitting → 4.1 Convoluzione → 6.1 Embedding → 7.1 Self-attention → 7.5 Generazione

Questo percorso porta da "che cos'è un neurone" a "come genera testo un LLM", ed è un arco narrativo completo. Possiamo partire con **una sola pagina pilota** (proposta: 2.2 Discesa del gradiente) per validare template e stile prima di produrre le altre.

---

## 5. Fonti di riferimento

**Canali YouTube principali:** 3Blue1Brown · StatQuest (Josh Starmer) · Andrej Karpathy (*Neural Networks: Zero to Hero*) · Welch Labs · DeepLearning.AI (Andrew Ng) · Umar Jamil · Yannic Kilcher · Serrano.Academy · Arxiv Insights · MIT 6.S191 · Stanford CS231n.

**Letture:** Nielsen – *Neural Networks and Deep Learning* (gratuito) · Goodfellow, Bengio, Courville – *Deep Learning* · Prince – *Understanding Deep Learning* (2023, gratuito) · *Dive into Deep Learning* (d2l.ai) · Distill.pub · blog di Chris Olah · Jay Alammar – *The Illustrated Transformer*.

**Ispirazione per le interazioni:** TensorFlow Playground · CNN Explainer · Transformer Explainer · GAN Lab · Diffusion Explainer · LLM Visualization (bbycroft.net) · Distill.

> Nota: i titoli dei video sono indicativi. In fase di realizzazione ogni link verrà verificato e corredato del timestamp esatto.

---

## 6. Domande aperte (da decidere insieme)

- **D1 – Ordine dei blocchi:** grafica interattiva solo in fondo (come da richiesta), oppure anche un'anteprima in cima alla teoria? Anteprima in cima
- **D2 – Video:** incorporati nella pagina (player YouTube) o come link/schede con miniatura? Incorporati alla pagina
- **D3 – Modulo 0 (matematica):** lo includiamo come pagine vere o ci limitiamo a link esterni? Includiamolo e mettiamo riferimenti a pagine estere
- **D4 – Esercizi di codice:** solo testo con soluzione, oppure eseguibili nel browser (Pyodide, più pesante ma molto efficace)? Anche eseguibili deve avere il massimo per apprendere 
- **D5 – Training reale nel browser:** in alcune pagine (4.4, 2.2, 3.1) la rete si allena davvero (TensorFlow.js) oppure le animazioni sono simulate/precalcolate? Facciamole precalcolate con 3 esempi con difficoltà diverse
- **D6 – Stack tecnico:** (a) HTML/JS statico, una pagina per argomento; (b) **Astro + MDX** con componenti interattivi riutilizzabili e template comune (*la mia raccomandazione per circa 50 pagine*); (c) React/Next.js. Deploy previsto su GitHub Pages o Netlify? andrei o con Astro o con React. Lascio a te la scelta considere in un possibile deploy futuro. Per ora è solo mio
- **D7 – Modulo 9 / RL:** resta qui o diventa un'area separata? Area separata dovremmo ampliare questa sezione. L'obbiettivo è avere un sito che racchiuda tutto quello visto fino ad ora dando una mano a stare al passo con le nuove innovazioni e tecnologie

