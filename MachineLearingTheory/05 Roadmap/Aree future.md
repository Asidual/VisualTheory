---
tags: [roadmap, aree]
---

# Aree future

Il sito è pensato per **più aree** (decisione D7). Oggi le aree sono registrate in `src/content/areas.yaml`; quelle `planned` compaiono in home con il badge "In arrivo".

| Area | id | Stato | Contenuto |
|---|---|---|---|
| Deep Learning e Reti Neurali | `deep-learning` | ✅ attiva | → [[Mappa del curriculum]] |
| Reinforcement Learning | `reinforcement-learning` | 🕓 pianificata | agenti che imparano per tentativi: ricompense, policy, value function, Deep RL (DQN, policy gradient). Include la ex 9.5 *Deep RL* (per esempio un agente su griglia con la value function come mappa di calore) |
| Frontiera | `frontier` | 🕓 pianificata | novità della ricerca e nuove tecnologie, spiegate con lo stesso metodo visuale; serve a "restare al passo" |

## Come si attiva un'area
1. Mettere `status: active` in `areas.yaml`.
2. Creare `src/content/<area>/modules.yaml` con moduli e lezioni (un test richiede che ogni area attiva lo abbia).
3. Scrivere le lezioni in `src/content/<area>/lessons/<slug>/`. Gli slug devono essere **unici in tutto il sito**.
4. Le pagine `/{lang}/<area>/` e `/{lang}/<area>/<slug>/` si generano da sole.

## Da decidere più avanti
- Curriculum dell'area Reinforcement Learning (moduli e lezioni), con lo stesso processo del piano v1.
- Formato dell'area Frontiera: lezioni stabili come le altre, oppure schede più brevi e aggiornate spesso (per esempio una per paper o tecnica)? Andrà deciso con l'utente.

Collegamenti: [[Roadmap]] · [[Visione e obiettivi]] · [[Decisioni]]
