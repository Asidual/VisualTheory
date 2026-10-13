import { useState } from 'react';
import { EpochPlayer } from 'visual-theory-ui';

/** Scrubbing through precomputed training epochs (space-warping and overfitting labs). */
export function MidTraining() {
  const [frame, setFrame] = useState(120);
  const [playing, setPlaying] = useState(false);
  return (
    <div className="lab">
      <EpochPlayer lang="it" frame={frame} total={300} playing={playing} onFrame={setFrame} onPlayPause={() => setPlaying((p) => !p)} />
    </div>
  );
}

/** Playing, English labels, first epoch. */
export function PlayingFromStart() {
  return (
    <div className="lab">
      <EpochPlayer lang="en" frame={0} total={200} playing onFrame={() => {}} onPlayPause={() => {}} />
    </div>
  );
}
