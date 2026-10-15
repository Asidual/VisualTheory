import numpy as np


def log_sigmoid(x):
    """it: log(sigma(x)) senza overflow, anche per |x| enorme.
    en: log(sigma(x)) without overflow, even for a huge |x|."""
    # TODO: use a numerically stable form (hint: np.logaddexp) / usa una forma numericamente stabile
    return 0.0


def dpo_loss(logp_w, logp_l, ref_w, ref_l, beta):
    """it: loss DPO di una coppia: -log sigma(beta * [(logp_w - ref_w) - (logp_l - ref_l)]).
    en: DPO loss of one pair: -log sigma(beta * [(logp_w - ref_w) - (logp_l - ref_l)]).

    logp_w, logp_l: log-probabilita' sotto la politica / log-probabilities under the policy
    ref_w, ref_l:   log-probabilita' sotto il modello di riferimento / under the reference model
    beta:           forza della penalita' KL / strength of the KL penalty
    """
    # TODO: compute the margin and return -log_sigmoid(margin) / calcola il margine e restituisci -log_sigmoid(margine)
    return 0.0


def optimal_policy(ref, rewards, beta):
    """it: politica ottima pi*(y) = ref(y) * exp(r(y) / beta) / Z, normalizzata.
    en: optimal policy pi*(y) = ref(y) * exp(r(y) / beta) / Z, normalized.

    ref:     probabilita' del modello di riferimento (sommano a 1) / reference probabilities (sum to 1)
    rewards: ricompensa di ogni risposta / reward of each answer
    beta:    forza della penalita' KL / strength of the KL penalty
    """
    # TODO: weight the reference by exp(r / beta) and normalize / pesa il riferimento con exp(r / beta) e normalizza
    return np.asarray(ref, dtype=float)


# Prova / Try it: una coppia con la politica che alza la risposta migliore / a pair where the policy raises the winner
print(dpo_loss(-1.2, -2.5, -1.5, -2.0, beta=0.5))
print(optimal_policy([0.5, 0.3, 0.2], [1.0, 0.0, 0.0], beta=1.0))
