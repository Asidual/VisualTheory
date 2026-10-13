import { useState } from 'react';
import { GuidedPrompt } from 'visual-theory-ui';

/** A "Try this…" card before it is applied. */
export function NotApplied() {
  const [applied, setApplied] = useState(false);
  return (
    <div className="lab">
      <GuidedPrompt
        lang="it"
        text="Porta η a 1.05 e premi Avvia."
        explanation="Oltre il limite 2/λ = 1 ogni passo scavalca il minimo e atterra più in alto: la loss esplode e compare il badge Divergenza."
        applied={applied}
        onApply={() => setApplied(true)}
      />
    </div>
  );
}

/** After "Try it": the explanation of what happened is shown. */
export function Applied() {
  return (
    <div className="lab">
      <GuidedPrompt
        lang="en"
        text="Make the coin fair: P(Heads) = 0.5."
        explanation="Entropy reaches its maximum, 1 bit: with a fair coin every toss is as unpredictable as it can be."
        applied
        onApply={() => {}}
      />
    </div>
  );
}
