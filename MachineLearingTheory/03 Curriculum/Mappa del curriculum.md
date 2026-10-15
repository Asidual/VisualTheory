---
tags: [curriculum, moc]
aggiornato: 2026-10-15
---

# Mappa del curriculum: Deep Learning & Neural Networks

> [!summary] Avanzamento
> **52 / 52 lezioni pubblicate: area Deep Learning completa**: le 12 lezioni MVP e tutte le 27 della seconda ondata. I Moduli 0, 1 e 2 completi, il Modulo 3 fino alla 3.5 (13/10), le CNN 4.2–4.4 e le reti ricorrenti 5.1–5.2 (14/10), la tokenizzazione 6.2 e il Transformer 7.2–7.4 (14/10), i modelli generativi 8.1–8.3 (14/10), il lotto D delle avanzate 3.6, 4.5, 4.6, 5.3 e 6.3 (14/10), il lotto E 7.6–7.8 e 8.4 (15/10), il lotto F 9.1–9.4 (15/10). Tutti i moduli 0–9 sono completi.
> La fonte di verità è `src/content/deep-learning/modules.yaml`; la 9.5 *Deep Reinforcement Learning* è stata spostata nell'area [[Aree future|Reinforcement Learning]].

Legenda: ★ MVP (prima ondata) · ● seconda ondata · ○ avanzato / futuro

## Fondamenta (Modulo 0)
[[0.1 Vettori e matrici come trasformazioni]] → [[0.2 Prodotto scalare e similarità]] → [[0.3 Derivate e regola della catena]] → [[0.4 Gradiente e derivate parziali]] → [[0.5 Probabilità e informazione]]

## Percorso MVP (ordine di lettura e navigazione precedente/successiva)
[[1.1 Il percettrone]] → [[1.2 Funzioni di attivazione]] → [[1.3 Reti multistrato (MLP)]] → [[1.4 Le reti deformano lo spazio]] → [[2.1 Funzioni di perdita]] → [[2.2 Discesa del gradiente]] → [[2.3 Backpropagation]] → [[3.1 Overfitting e underfitting]] → [[4.1 La convoluzione]] → [[6.1 Word embedding]] → [[7.1 Self-attention]] → [[7.5 Generazione temperatura, top-k, top-p]]

Dal singolo neurone fino a come un LLM genera testo.

## Modulo 0 · Fondamenta matematiche
*Mathematical foundations*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 0.1 | [[0.1 Vettori e matrici come trasformazioni]] <br/><small>`vectors-matrices` · Vectors and matrices as transformations</small> | ● 2ª ondata | ✅ pubblicata |
| 0.2 | [[0.2 Prodotto scalare e similarità]] <br/><small>`dot-product` · Dot product and similarity</small> | ● 2ª ondata | ✅ pubblicata |
| 0.3 | [[0.3 Derivate e regola della catena]] <br/><small>`derivatives-chain-rule` · Derivatives and the chain rule</small> | ● 2ª ondata | ✅ pubblicata |
| 0.4 | [[0.4 Gradiente e derivate parziali]] <br/><small>`gradient` · Gradient and partial derivatives</small> | ● 2ª ondata | ✅ pubblicata |
| 0.5 | [[0.5 Probabilità e informazione]] <br/><small>`probability-information` · Probability and information</small> | ● 2ª ondata | ✅ pubblicata |

## Modulo 1 · Il neurone e le reti feedforward
*The neuron and feedforward networks*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 1.1 | [[1.1 Il percettrone]] <br/><small>`perceptron` · The perceptron</small> | ★ MVP | ✅ pubblicata |
| 1.2 | [[1.2 Funzioni di attivazione]] <br/><small>`activation-functions` · Activation functions</small> | ★ MVP | ✅ pubblicata |
| 1.3 | [[1.3 Reti multistrato (MLP)]] <br/><small>`mlp` · Multilayer networks (MLP)</small> | ★ MVP | ✅ pubblicata |
| 1.4 | [[1.4 Le reti deformano lo spazio]] <br/><small>`space-warping` · Networks warp space</small> | ★ MVP | ✅ pubblicata |
| 1.5 | [[1.5 Approssimazione universale]] <br/><small>`universal-approximation` · Universal approximation</small> | ● 2ª ondata | ✅ pubblicata |

## Modulo 2 · Come impara una rete
*How a network learns*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 2.1 | [[2.1 Funzioni di perdita]] <br/><small>`loss-functions` · Loss functions</small> | ★ MVP | ✅ pubblicata |
| 2.2 | [[2.2 Discesa del gradiente]] <br/><small>`gradient-descent` · Gradient descent</small> | ★ MVP | ✅ pubblicata |
| 2.3 | [[2.3 Backpropagation]] <br/><small>`backpropagation` · Backpropagation</small> | ★ MVP | ✅ pubblicata |
| 2.4 | [[2.4 SGD, mini-batch ed epoche]] <br/><small>`sgd-minibatch` · SGD, mini-batches and epochs</small> | ● 2ª ondata | ✅ pubblicata |
| 2.5 | [[2.5 Ottimizzatori]] <br/><small>`optimizers` · Optimizers</small> | ● 2ª ondata | ✅ pubblicata |
| 2.6 | [[2.6 Learning rate schedule]] <br/><small>`lr-schedules` · Learning rate schedules</small> | ● 2ª ondata | ✅ pubblicata |
| 2.7 | [[2.7 Inizializzazione dei pesi]] <br/><small>`weight-init` · Weight initialization</small> | ● 2ª ondata | ✅ pubblicata |
| 2.8 | [[2.8 Gradienti che svaniscono o esplodono]] <br/><small>`vanishing-exploding` · Vanishing and exploding gradients</small> | ● 2ª ondata | ✅ pubblicata |

## Modulo 3 · Generalizzazione e regolarizzazione
*Generalization and regularization*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 3.1 | [[3.1 Overfitting e underfitting]] <br/><small>`overfitting` · Overfitting and underfitting</small> | ★ MVP | ✅ pubblicata |
| 3.2 | [[3.2 Regolarizzazione L1L2]] <br/><small>`l1-l2-regularization` · L1/L2 regularization</small> | ● 2ª ondata | ✅ pubblicata |
| 3.3 | [[3.3 Dropout]] <br/><small>`dropout` · Dropout</small> | ● 2ª ondata | ✅ pubblicata |
| 3.4 | [[3.4 Normalizzazione]] <br/><small>`normalization` · Normalization</small> | ● 2ª ondata | ✅ pubblicata |
| 3.5 | [[3.5 Connessioni residue]] <br/><small>`residual-connections` · Residual connections</small> | ● 2ª ondata | ✅ pubblicata |
| 3.6 | Data augmentation ed early stopping <br/><small>`augmentation-early-stopping` · Data augmentation and early stopping</small> | ○ avanzato | ✅ pubblicata |

## Modulo 4 · Reti convoluzionali (CNN)
*Convolutional networks (CNN)*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 4.1 | [[4.1 La convoluzione]] <br/><small>`convolution` · Convolution</small> | ★ MVP | ✅ pubblicata |
| 4.2 | [[4.2 Padding, stride, dilation, campo recettivo]] <br/><small>`padding-stride-receptive-field` · Padding, stride, dilation, receptive field</small> | ● 2ª ondata | ✅ pubblicata |
| 4.3 | [[4.3 Pooling e architettura CNN completa]] <br/><small>`pooling-cnn` · Pooling and the complete CNN architecture</small> | ● 2ª ondata | ✅ pubblicata |
| 4.4 | [[4.4 Disegna una cifra (MNIST nel browser)]] <br/><small>`mnist-live` · Draw a digit (MNIST in the browser)</small> | ● 2ª ondata | ✅ pubblicata |
| 4.5 | Storia delle architetture <br/><small>`cnn-architectures` · A history of architectures</small> | ○ avanzato | ✅ pubblicata |
| 4.6 | Cosa "vede" una CNN <br/><small>`cnn-interpretability` · What a CNN "sees"</small> | ○ avanzato | ✅ pubblicata |

## Modulo 5 · Sequenze: RNN, LSTM, GRU
*Sequences: RNN, LSTM, GRU*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 5.1 | [[5.1 Reti ricorrenti (RNN)]] <br/><small>`rnn` · Recurrent networks (RNN)</small> | ● 2ª ondata | ✅ pubblicata |
| 5.2 | [[5.2 LSTM e GRU]] <br/><small>`lstm-gru` · LSTM and GRU</small> | ● 2ª ondata | ✅ pubblicata |
| 5.3 | Seq2seq e prima attenzione <br/><small>`seq2seq-attention` · Seq2seq and early attention</small> | ○ avanzato | ✅ pubblicata |

## Modulo 6 · Rappresentazioni ed embedding
*Representations and embeddings*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 6.1 | [[6.1 Word embedding]] <br/><small>`word-embeddings` · Word embeddings</small> | ★ MVP | ✅ pubblicata |
| 6.2 | [[6.2 Tokenizzazione (BPE)]] <br/><small>`tokenization-bpe` · Tokenization (BPE)</small> | ● 2ª ondata | ✅ pubblicata |
| 6.3 | Spazi latenti <br/><small>`latent-spaces` · Latent spaces</small> | ○ avanzato | ✅ pubblicata |

## Modulo 7 · Transformer e Large Language Model
*Transformers and Large Language Models*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 7.1 | [[7.1 Self-attention]] <br/><small>`self-attention` · Self-attention</small> | ★ MVP | ✅ pubblicata |
| 7.2 | [[7.2 Multi-head attention]] <br/><small>`multi-head-attention` · Multi-head attention</small> | ● 2ª ondata | ✅ pubblicata |
| 7.3 | [[7.3 Codifica posizionale]] <br/><small>`positional-encoding` · Positional encoding</small> | ● 2ª ondata | ✅ pubblicata |
| 7.4 | [[7.4 Il blocco Transformer completo]] <br/><small>`transformer-block` · The complete Transformer block</small> | ● 2ª ondata | ✅ pubblicata |
| 7.5 | [[7.5 Generazione temperatura, top-k, top-p]] <br/><small>`sampling` · Generation: temperature, top-k, top-p</small> | ★ MVP | ✅ pubblicata |
| 7.6 | Addestramento degli LLM <br/><small>`llm-training` · Training LLMs</small> | ○ avanzato | ✅ pubblicata |
| 7.7 | Efficienza <br/><small>`efficiency` · Efficiency</small> | ○ avanzato | ✅ pubblicata |
| 7.8 | Vision Transformer <br/><small>`vision-transformer` · Vision Transformer</small> | ○ avanzato | ✅ pubblicata |

## Modulo 8 · Modelli generativi
*Generative models*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 8.1 | Autoencoder e VAE <br/><small>`vae` · Autoencoders and VAEs</small> | ● 2ª ondata | ✅ pubblicata |
| 8.2 | GAN <br/><small>`gan` · GANs</small> | ● 2ª ondata | ✅ pubblicata |
| 8.3 | Modelli di diffusione <br/><small>`diffusion` · Diffusion models</small> | ● 2ª ondata | ✅ pubblicata |
| 8.4 | Normalizing flows e flow matching <br/><small>`flows` · Normalizing flows and flow matching</small> | ○ avanzato | ✅ pubblicata |

## Modulo 9 · Temi avanzati
*Advanced topics*

| Codice | Lezione | Ondata | Stato |
|---|---|---|---|
| 9.1 | Esempi avversari <br/><small>`adversarial-examples` · Adversarial examples</small> | ○ avanzato | ✅ pubblicata |
| 9.2 | Apprendimento contrastivo e self-supervised <br/><small>`contrastive-learning` · Contrastive and self-supervised learning</small> | ○ avanzato | ✅ pubblicata |
| 9.3 | Graph Neural Networks <br/><small>`graph-neural-networks` · Graph Neural Networks</small> | ○ avanzato | ✅ pubblicata |
| 9.4 | Interpretabilità meccanicistica <br/><small>`mechanistic-interpretability` · Mechanistic interpretability</small> | ○ avanzato | ✅ pubblicata |

## Idee di laboratorio per le lezioni da fare
Le idee per ogni lezione futura (teoria, grafica interattiva, esercizio d'esempio, video) sono nel piano dei contenuti `docs/piano-v1-deep-learning.md` → [[Roadmap]]

Collegamenti: [[Modello dei contenuti]] · [[Roadmap]] · [[00 Home]]
