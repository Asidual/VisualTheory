import { useState } from 'react';
import { Slider } from 'visual-theory-ui';

/** Learning rate on a log scale, as in the gradient-descent lab. */
export function LearningRateLog() {
  const [lr, setLr] = useState(0.1);
  return (
    <div className="lab">
      <Slider id="lr" label="Tasso di apprendimento η" value={lr} min={0.001} max={1.2} scale="log" onChange={setLr} />
    </div>
  );
}

/** Linear slider with a fixed step and a custom formatter (starting point of the descent). */
export function StartingPoint() {
  const [x, setX] = useState(1.6);
  const [y, setY] = useState(1.2);
  return (
    <div className="lab">
      <Slider id="start-x" label="Partenza x₀" value={x} min={-2} max={2} step={0.01} format={(v) => v.toFixed(2)} onChange={setX} />
      <Slider id="start-y" label="Partenza y₀" value={y} min={-2} max={2} step={0.01} format={(v) => v.toFixed(2)} onChange={setY} />
    </div>
  );
}

/** Integer slider (model capacity in the overfitting lab). */
export function PolynomialDegree() {
  const [degree, setDegree] = useState(3);
  return (
    <div className="lab">
      <Slider id="degree" label="Grado del polinomio" value={degree} min={1} max={15} step={1} format={(v) => String(v)} onChange={setDegree} />
    </div>
  );
}
