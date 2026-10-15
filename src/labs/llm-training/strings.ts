import type { Lang, LangText } from '../../i18n';
import type { PrefRegime, ScalingRegime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

const regimeBadge = <K extends string>(entries: Record<K, { label: LangText; hint: LangText }>) => entries;

export const strings = {
  /* controls */
  controlsTitle: { it: 'Parametri', en: 'Parameters' },
  readoutTitle: { it: 'Valori correnti', en: 'Current values' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },
  budget: { it: 'Budget di calcolo C', en: 'Compute budget C' },
  modelSize: { it: 'Parametri N del modello', en: 'Model parameters N' },
  beta: { it: 'Penalità KL β', en: 'KL penalty β' },
  stepSize: { it: 'Passo del gradiente η = 0.6/β² = {eta}', en: 'Gradient step η = 0.6/β² = {eta}' },
  previewHint: {
    it: 'Sposta il budget C: la linea verticale tratteggiata e i cerchi mostrano la loss prevista dal fit di Hoffmann et al. per ogni dimensione del modello.',
    en: 'Move the budget C: the dashed vertical line and the circles show the loss predicted by the Hoffmann et al. fit for every model size.',
  },

  /* scaling view */
  curvesTitle: { it: 'Loss prevista contro calcolo (assi logaritmici)', en: 'Predicted loss against compute (log axes)' },
  planeTitle: { it: 'Il piano (N, D): quanti parametri, quanti token', en: 'The (N, D) plane: how many parameters, how many tokens' },
  curvesX: { it: 'calcolo C (FLOP)', en: 'compute C (FLOP)' },
  curvesY: { it: 'loss prevista', en: 'predicted loss' },
  planeX: { it: 'parametri N', en: 'parameters N' },
  planeY: { it: 'token di addestramento D', en: 'training tokens D' },
  floor: { it: 'E = 1.69', en: 'E = 1.69' },
  optimalShort: { it: 'ottimo', en: 'optimal' },
  chosenShort: { it: 'scelto (N · D)', en: 'chosen (N · D)' },
  optimalPair: { it: 'ottimo (N* · D*)', en: 'optimal (N* · D*)' },
  fitRange: { it: 'range dei modelli del fit', en: 'range of the fitted models' },
  ruleLabel: { it: '20 token per parametro', en: '20 tokens per parameter' },
  scalingNote: {
    it: 'Il fit vale per i dati e il tokenizzatore dell’articolo: la loss non è confrontabile tra modelli diversi. Fuori da 70 milioni–16 miliardi di parametri e 5–500 miliardi di token è un’estrapolazione. Una replica del 2024 (Besiroglu et al.) ha trovato costanti diverse.',
    en: 'The fit refers to the paper’s data and tokenizer: the loss is not comparable across different models. Outside 70 million–16 billion parameters and 5–500 billion tokens it is an extrapolation. A 2024 replication (Besiroglu et al.) found different constants.',
  },
  runsSource: {
    it: 'Budget reali: GPT-3 (175B parametri, 300B token), Gopher (280B, 300B) e Chinchilla (70B, 1.4T) da Hoffmann et al. (2022), Tabella 1; LLaMA 65B (65.2B, 1.4T) e Llama 2 70B (70B, 2T) dagli articoli di Touvron et al. (2023).',
    en: 'Real budgets: GPT-3 (175B parameters, 300B tokens), Gopher (280B, 300B) and Chinchilla (70B, 1.4T) from Hoffmann et al. (2022), Table 1; LLaMA 65B (65.2B, 1.4T) and Llama 2 70B (70B, 2T) from the papers of Touvron et al. (2023).',
  },
  curvesAria: {
    it: 'Grafico logaritmico della loss prevista contro il calcolo per modelli da 100 milioni a mille miliardi di parametri, con l’inviluppo dei minimi. Al budget C = {c} FLOP il modello ottimo ha {n} parametri e loss {loss}.',
    en: 'Log-log chart of the predicted loss against compute for models from 100 million to a trillion parameters, with the envelope of the minima. At budget C = {c} FLOP the optimal model has {n} parameters and loss {loss}.',
  },
  curvesAriaChosen: {
    it: ' Il modello scelto ha {m} parametri, vede {d} token e ha loss {chosen}.',
    en: ' The chosen model has {m} parameters, sees {d} tokens and has loss {chosen}.',
  },
  planeAria: {
    it: 'Piano logaritmico dei parametri N e dei token D. Con C = {c} FLOP la scelta ({m} parametri, {d} token) ha loss {chosen}; l’ottimo è {n} parametri e {dd} token con loss {best}. Sono disegnati anche GPT-3, Gopher, Chinchilla, LLaMA 65B e Llama 2 70B.',
    en: 'Log-log plane of parameters N and tokens D. At C = {c} FLOP the choice ({m} parameters, {d} tokens) has loss {chosen}; the optimum is {n} parameters and {dd} tokens with loss {best}. GPT-3, Gopher, Chinchilla, LLaMA 65B and Llama 2 70B are also drawn.',
  },

  /* scaling readout */
  none: { it: '—', en: '—' },

  /* preference view */
  promptTitle: { it: 'Domanda', en: 'Prompt' },
  policiesTitle: { it: 'π (barre piene) e π* (contorno)', en: 'π (solid bars) and π* (outline)' },
  refTitle: { it: 'π_ref: il modello SFT', en: 'π_ref: the SFT model' },
  rewardTitle: { it: 'Ricompensa implicita β·ln(π/π_ref) contro quella vera', en: 'Implicit reward β·ln(π/π_ref) against the true one' },
  klTitle: { it: 'Distanze durante l’addestramento (nat)', en: 'Distances during training (nats)' },
  klX: { it: 'passo k', en: 'step k' },
  klY: { it: 'KL (nat)', en: 'KL (nats)' },
  tableTitle: { it: 'Numeri per risposta', en: 'Numbers per answer' },
  tableCaption: {
    it: 'Ricompensa r (numeri inventati), probabilità sotto π_ref, sotto l’ottimo π* e sotto la politica π al passo corrente.',
    en: 'Reward r (invented numbers), probability under π_ref, under the optimum π* and under the policy π at the current step.',
  },
  colAnswer: { it: 'Risposta', en: 'Answer' },
  colReward: { it: 'r', en: 'r' },
  colRef: { it: 'π_ref', en: 'π_ref' },
  colStar: { it: 'π*', en: 'π*' },
  colPi: { it: 'π', en: 'π' },
  prefAria: {
    it: 'Barre delle probabilità delle cinque risposte alla domanda «{prompt}» al passo {k}. Con β = {beta} la risposta più probabile sotto π* è «{top}» con {p}.',
    en: 'Probability bars of the five answers to “{prompt}” at step {k}. With β = {beta} the most probable answer under π* is “{top}” with {p}.',
  },
  refAria: {
    it: 'Probabilità delle risposte sotto la politica di riferimento (il modello SFT).',
    en: 'Probabilities of the answers under the reference policy (the SFT model).',
  },
  rewardAria: {
    it: 'Ricompensa implicita (barre) e ricompensa vera (contorno tratteggiato) di ciascuna risposta, entrambe centrate sulla media.',
    en: 'Implicit reward (bars) and true reward (dashed outline) of each answer, both centered on their mean.',
  },
  klAria: {
    it: 'KL della politica dalla politica di riferimento e da π* in funzione del passo di addestramento.',
    en: 'KL of the policy from the reference policy and from π* against the training step.',
  },

  /* pipeline */
  pipelineTitle: { it: 'La pipeline in tre stadi', en: 'The pipeline in three stages' },
  stageLabel: { it: 'Stadio {k} di 3', en: 'Stage {k} of 3' },
  nextStage: { it: 'Stadio successivo', en: 'Next stage' },
  prevStage: { it: 'Stadio precedente', en: 'Previous stage' },
  stages: [
    {
      name: { it: 'Pre-addestramento', en: 'Pretraining' },
      meta: {
        it: 'Testo grezzo, trilioni di token (Chinchilla: 1.4T; Llama 2: 2T). Predice il token successivo.',
        en: 'Raw text, trillions of tokens (Chinchilla: 1.4T; Llama 2: 2T). Predicts the next token.',
      },
      detail: {
        it: 'Ogni posizione conta: il modello è addestrato a predire il token successivo in tutto il testo, quindi la loss è la media su tutti i token (tranne il primo, che non ha contesto). È lo stadio che costa quasi tutto il calcolo.',
        en: 'Every position counts: the model is trained to predict the next token across all the text, so the loss is the mean over all tokens (except the first, which has no context). This stage costs almost all of the compute.',
      },
    },
    {
      name: { it: 'Fine-tuning supervisionato (SFT)', en: 'Supervised fine-tuning (SFT)' },
      meta: {
        it: 'Coppie istruzione–risposta. InstructGPT: circa 13 mila prompt con risposte scritte da persone.',
        en: 'Instruction–answer pairs. InstructGPT: about 13 thousand prompts with human-written answers.',
      },
      detail: {
        it: 'Stessa loss, ma solo sui token della risposta (e sulla fine della sequenza): i token dell’istruzione fanno da contesto e hanno peso zero. I token mascherati sono attenuati e tratteggiati.',
        en: 'Same loss, but only on the answer tokens (and the end of sequence): the instruction tokens serve as context and have weight zero. Masked tokens are faded and dashed.',
      },
    },
    {
      name: { it: 'Ottimizzazione delle preferenze', en: 'Preference tuning' },
      meta: {
        it: 'Confronti tra risposte. InstructGPT: circa 33 mila prompt per il modello di ricompensa, circa 31 mila per PPO.',
        en: 'Comparisons between answers. InstructGPT: about 33 thousand prompts for the reward model, about 31 thousand for PPO.',
      },
      detail: {
        it: 'Una persona sceglie la risposta migliore tra due. RLHF addestra un modello di ricompensa e poi ottimizza la politica con PPO e una penalità KL verso il modello SFT; il DPO salta il modello di ricompensa e usa direttamente le coppie. Lo provi nello scenario «Allineamento».',
        en: 'A person picks the better of two answers. RLHF trains a reward model and then optimizes the policy with PPO and a KL penalty toward the SFT model; DPO skips the reward model and uses the pairs directly. You try it in the “Alignment” scenario.',
      },
    },
  ],
  stripLegendCounted: { it: 'Token conteggiato nella loss (riquadro pieno)', en: 'Token counted in the loss (solid box)' },
  stripLegendMasked: { it: 'Token mascherato, peso 0 (tratteggiato, attenuato)', en: 'Masked token, weight 0 (dashed, faded)' },
  stripTokens: { it: 'Token conteggiati', en: 'Tokens counted' },
  stripLoss: { it: 'Loss media (nat)', en: 'Mean loss (nats)' },
  stripNote: {
    it: 'Sotto ogni token: −ln p, con probabilità p inventate per illustrare. Il primo token è solo contesto.',
    en: 'Under each token: −ln p, with invented probabilities p for illustration. The first token is only context.',
  },
  stripAria: {
    it: 'Sequenza di 14 token con la perdita di ciascuno. Token conteggiati: {n}; loss media {loss} nat.',
    en: 'Sequence of 14 tokens with the loss of each. Tokens counted: {n}; mean loss {loss} nats.',
  },
  pairWinner: { it: 'preferita', en: 'preferred' },
  pairLoser: { it: 'scartata', en: 'rejected' },
  pairPrompt: { it: 'Domanda', en: 'Prompt' },

  /* legends */
  legendCurve: { it: 'Curva grigia: un modello di dimensione fissa (etichettata con N)', en: 'Gray curve: a model of fixed size (labeled with N)' },
  legendChosen: { it: 'Linea spessa continua: il modello scelto con lo slider N', en: 'Thick solid line: the model chosen with the N slider' },
  legendEnvelope: { it: 'Linea tratteggiata spessa: inviluppo dei minimi (modello ottimo per ogni C)', en: 'Thick dashed line: envelope of the minima (optimal model for each C)' },
  legendFloor: { it: 'Linea punteggiata: termine irriducibile E', en: 'Dotted line: irreducible term E' },
  legendCursorDots: { it: 'Cerchi: il budget C corrente su ogni curva, sul modello scelto e sull’inviluppo', en: 'Circles: the current budget C on every curve, on the chosen model and on the envelope' },
  legendIso: { it: 'Linea continua sottile: tutte le scelte con 6ND = C', en: 'Thin solid line: all the choices with 6ND = C' },
  legendChosenDot: { it: 'Cerchio grande: il modello scelto', en: 'Large circle: the chosen model' },
  legendDiamond: { it: 'Rombo: l’ottimo N*, D* del fit per questo C', en: 'Diamond: the fit’s optimum N*, D* for this C' },
  legendOptLine: { it: 'Linea spessa: curva degli ottimi al variare di C', en: 'Thick line: curve of the optima as C varies' },
  legendRule: { it: 'Linea tratteggiata sottile: la regola dei 20 token per parametro', en: 'Thin dashed line: the rule of 20 tokens per parameter' },
  legendFit: { it: 'Rettangolo punteggiato: intervallo dei modelli usati per il fit', en: 'Dotted rectangle: range of the models used for the fit' },
  legendRun: { it: 'Punto pieno con nome: budget reale pubblicato', en: 'Filled dot with a name: published real budget' },
  legendPi: { it: 'Barra piena: probabilità di π al passo corrente', en: 'Solid bar: probability under π at the current step' },
  legendStar: { it: 'Contorno tratteggiato: l’ottimo π* (nel terzo grafico, la ricompensa vera)', en: 'Dashed outline: the optimum π* (in the third chart, the true reward)' },
  legendRef: { it: 'Barra del secondo grafico: la politica di riferimento (il modello SFT)', en: 'Bar of the second chart: the reference policy (the SFT model)' },
  legendImplicit: { it: 'Barra del terzo grafico: ricompensa implicita (centrata)', en: 'Bar of the third chart: implicit reward (centered)' },
  legendKlRef: { it: 'Linea che sale: KL tra π e la politica di riferimento', en: 'Rising line: KL between π and the reference policy' },
  legendKlStar: { it: 'Linea che scende: KL tra π e l’ottimo π*', en: 'Falling line: KL between π and the optimum π*' },

  howToRead: {
    easy: {
      it: 'Ogni curva grigia è un modello con N parametri: andando a destra (più calcolo C) vede più token e la loss prevista scende, ma sempre più lentamente. Le curve dei modelli grandi iniziano più tardi e più in alto: hanno bisogno di più dati. La linea tratteggiata spessa è l’inviluppo: per ogni budget, il modello migliore. Sotto non si scende mai oltre E. Con lo slider N evidenzi un modello (linea continua spessa) e con C sposti il cursore verticale; il distintivo dice se la scelta è vicina all’ottimo.',
      en: 'Each gray curve is a model with N parameters: moving right (more compute C) it sees more tokens and the predicted loss falls, but ever more slowly. The curves of large models start later and higher: they need more data. The thick dashed line is the envelope: for each budget, the best model. You never go below E. The N slider highlights a model (thick solid line) and C moves the vertical cursor; the badge says whether the choice is near the optimum.',
    },
    medium: {
      it: 'Gli assi sono logaritmici: N sull’asse orizzontale, D su quello verticale. Con il budget C fissato, le scelte possibili stanno sulla retta continua sottile (6ND = C, pendenza −1): spostare lo slider N sposta il cerchio grande lungo di essa. Il rombo è l’ottimo del fit; la linea spessa è dove si trova l’ottimo al variare di C. La retta tratteggiata sottile è la regola dei 20 token per parametro. I punti con nome sono budget reali pubblicati.',
      en: 'The axes are logarithmic: N on the horizontal axis, D on the vertical one. With the budget C fixed, the possible choices lie on the thin solid line (6ND = C, slope −1): moving the N slider moves the large circle along it. The diamond is the fit’s optimum; the thick line is where the optimum sits as C varies. The thin dashed line is the rule of 20 tokens per parameter. The named dots are published real budgets.',
    },
    hard: {
      it: 'Ogni riga è una delle cinque risposte. Nel primo grafico la barra piena è la probabilità di π (parte uguale alla politica di riferimento) e il contorno tratteggiato è l’ottimo π*; nel secondo c’è la politica di riferimento. Premi Avvia: il DPO sposta π verso π* usando solo coppie di preferenze. Il terzo grafico mette a confronto la ricompensa implicita (β per il logaritmo del rapporto tra π e la politica di riferimento) con quella vera: coincidono a meno di una costante. Le linee in basso mostrano quanto π si allontana dalla politica di riferimento e quanto resta da π*. Con β piccolo π* insegue la ricompensa; con β grande resta vicina alla politica di riferimento.',
      en: 'Each row is one of the five answers. In the first chart the solid bar is the probability under π (it starts equal to the reference policy) and the dashed outline is the optimum π*; the second shows the reference policy. Press Play: DPO moves π toward π* using preference pairs only. The third chart compares the implicit reward (β times the logarithm of the ratio between π and the reference policy) with the true one: they agree up to a constant. The lines at the bottom show how far π has moved from the reference policy and how far it still is from π*. With a small β, π* chases the reward; with a large β it stays close to the reference policy.',
    },
  },

  regimes: {
    scaling: regimeBadge<ScalingRegime>({
      near: {
        label: { it: 'Vicino all’ottimo', en: 'Near the optimum' },
        hint: {
          it: 'La loss prevista supera l’ottimo di {x}: meno di 0.01. Attorno a N* la curva è molto piatta.',
          en: 'The predicted loss exceeds the optimum by {x}: less than 0.01. Around N* the curve is very flat.',
        },
      },
      large: {
        label: { it: 'Modello troppo grande per questo budget', en: 'Model too large for this budget' },
        hint: {
          it: 'Vede solo {t} token per parametro. Un modello più piccolo con più dati fa meglio di {x} (secondo il fit).',
          en: 'It sees only {t} tokens per parameter. A smaller model with more data does better by {x} (according to the fit).',
        },
      },
      small: {
        label: { it: 'Modello troppo piccolo per questo budget', en: 'Model too small for this budget' },
        hint: {
          it: 'Vede {t} token per parametro: il termine del modello limita la loss. Un modello più grande fa meglio di {x} (secondo il fit).',
          en: 'It sees {t} tokens per parameter: the model term limits the loss. A larger model does better by {x} (according to the fit).',
        },
      },
    }),
    preference: regimeBadge<PrefRegime>({
      start: {
        label: { it: 'Politica di riferimento', en: 'Reference policy' },
        hint: { it: 'La politica è ancora quella di riferimento. Premi Avvia o «Un passo» per addestrare il DPO.', en: 'The policy is still the reference one. Press Play or “One step” to train DPO.' },
      },
      training: {
        label: { it: 'DPO in corso', en: 'DPO running' },
        hint: { it: 'π si sta avvicinando a π*: distanza TV {tv}.', en: 'π is approaching π*: TV distance {tv}.' },
      },
      converged: {
        label: { it: 'Convergenza a π*', en: 'Converged to π*' },
        hint: {
          it: 'π coincide con π* entro l’1% (distanza TV {tv}), senza aver mai usato un modello di ricompensa.',
          en: 'π matches π* within 1% (TV distance {tv}), without ever using a reward model.',
        },
      },
    }),
  },
} as const;
