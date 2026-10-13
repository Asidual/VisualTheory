import { useState } from 'react';
import { ScenarioPicker } from 'visual-theory-ui';

type ScenarioId = 'easy' | 'medium' | 'hard';

/** The three difficulty tabs of every lab (Italian labels). */
export function ThreeScenarios() {
  const [value, setValue] = useState<ScenarioId>('easy');
  return (
    <div className="lab">
      <ScenarioPicker
        lang="it"
        scenarios={[
          { id: 'easy', title: { it: 'La ciotola', en: 'The bowl' } },
          { id: 'medium', title: { it: 'La valle stretta', en: 'The narrow valley' } },
          { id: 'hard', title: { it: 'Più minimi', en: 'Several minima' } },
        ]}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}

/** Same picker in English with the hard scenario selected. */
export function HardSelected() {
  const [value, setValue] = useState<ScenarioId>('hard');
  return (
    <div className="lab">
      <ScenarioPicker
        lang="en"
        scenarios={[
          { id: 'easy', title: { it: 'La moneta truccata', en: 'The biased coin' } },
          { id: 'medium', title: { it: 'Il dado', en: 'The die' } },
          { id: 'hard', title: { it: 'Modello contro realtà', en: 'Model versus truth' } },
        ]}
        value={value}
        onChange={setValue}
      />
    </div>
  );
}
