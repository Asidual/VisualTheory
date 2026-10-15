import numpy as np


def log_sigmoid(x):
    """it: log(sigma(x)) senza overflow, anche per |x| enorme.
    en: log(sigma(x)) without overflow, even for a huge |x|."""
    return -np.logaddexp(0.0, -x)


def dpo_loss(logp_w, logp_l, ref_w, ref_l, beta):
    """it: loss DPO di una coppia: -log sigma(beta * [(logp_w - ref_w) - (logp_l - ref_l)]).
    en: DPO loss of one pair: -log sigma(beta * [(logp_w - ref_w) - (logp_l - ref_l)]).

    logp_w, logp_l: log-probabilita' sotto la politica / log-probabilities under the policy
    ref_w, ref_l:   log-probabilita' sotto il modello di riferimento / under the reference model
    beta:           forza della penalita' KL / strength of the KL penalty
    """
    margin = beta * ((logp_w - ref_w) - (logp_l - ref_l))
    return float(-log_sigmoid(margin))


def optimal_policy(ref, rewards, beta):
    """it: politica ottima pi*(y) = ref(y) * exp(r(y) / beta) / Z, normalizzata.
    en: optimal policy pi*(y) = ref(y) * exp(r(y) / beta) / Z, normalized.

    ref:     probabilita' del modello di riferimento (sommano a 1) / reference probabilities (sum to 1)
    rewards: ricompensa di ogni risposta / reward of each answer
    beta:    forza della penalita' KL / strength of the KL penalty
    """
    ref = np.asarray(ref, dtype=float)
    rewards = np.asarray(rewards, dtype=float)
    logits = np.log(ref) + rewards / beta
    logits = logits - logits.max()  # numerically stable softmax
    weights = np.exp(logits)
    return weights / weights.sum()


# Prova / Try it: una coppia con la politica che alza la risposta migliore / a pair where the policy raises the winner
print(dpo_loss(-1.2, -2.5, -1.5, -2.0, beta=0.5))
print(optimal_policy([0.5, 0.3, 0.2], [1.0, 0.0, 0.0], beta=1.0))
