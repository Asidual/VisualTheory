import { useState } from 'react';
import { StepControls } from 'visual-theory-ui';

/** Play / step / reset with the speed toggle, paused part-way through a run. */
export function Paused() {
  const [step, setStep] = useState(12);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  return (
    <div className="lab">
      <StepControls
        lang="it"
        playing={playing}
        atEnd={step >= 40}
        step={step}
        total={40}
        speed={speed}
        onPlayPause={() => setPlaying((p) => !p)}
        onStep={() => setStep((s) => Math.min(40, s + 1))}
        onReset={() => setStep(0)}
        onSpeed={setSpeed}
      />
    </div>
  );
}

/** Playing at 4x speed (English labels). */
export function PlayingFast() {
  return (
    <div className="lab">
      <StepControls lang="en" playing atEnd={false} step={27} total={60} speed={4} onPlayPause={() => {}} onStep={() => {}} onReset={() => {}} onSpeed={() => {}} />
    </div>
  );
}

/** At the end of the run: stepping is no longer possible. */
export function AtEnd() {
  return (
    <div className="lab">
      <StepControls lang="it" playing={false} atEnd step={40} total={40} speed={1} onPlayPause={() => {}} onStep={() => {}} onReset={() => {}} onSpeed={() => {}} />
    </div>
  );
}
