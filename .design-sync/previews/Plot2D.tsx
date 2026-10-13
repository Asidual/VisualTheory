import { Plot2D } from 'visual-theory-ui';

const lossCurve = Array.from({ length: 40 }, (_, k) => [k, 4 * Math.pow(0.82, k) + 0.002] as const);
const oscillating = Array.from({ length: 40 }, (_, k) => [k, 3 * Math.pow(0.93, k) * (1.2 + Math.cos(k * 2.6)) + 0.01] as const);
const sigmoid = Array.from({ length: 81 }, (_, i) => {
  const x = -6 + i * 0.15;
  return [x, 1 / (1 + Math.exp(-x))] as const;
});
const sigmoidSlope = sigmoid.map(([x, s]) => [x, s * (1 - s)] as const);

/** Training loss on a log axis with the step cursor (gradient-descent lab). */
export function LossLogScale() {
  return (
    <div className="lab">
      <Plot2D
        series={[{ points: lossCurve, className: 'lk-series-loss', label: 'Loss' }]}
        xLabel="Passo t"
        yLabel="Loss"
        yScale="log"
        cursorX={12}
        ariaLabel="La loss scende rapidamente nei primi passi e poi si appiattisce"
      />
    </div>
  );
}

/** Two series on a linear axis: a function and its derivative (activation-functions lab). */
export function FunctionAndDerivative() {
  return (
    <div className="lab">
      <Plot2D
        series={[
          { points: sigmoid, className: 'lk-line', label: 'σ(x)' },
          { points: sigmoidSlope, className: 'lk-series-loss', label: "σ′(x)" },
        ]}
        xLabel="x"
        yLabel="valore"
        cursorX={0}
        ariaLabel="La sigmoide e la sua derivata, massima in x = 0"
      />
    </div>
  );
}

/** An oscillating, slowly converging run (learning rate close to the stability limit). */
export function OscillatingRun() {
  return (
    <div className="lab">
      <Plot2D
        series={[{ points: oscillating, className: 'lk-series-loss', label: 'Loss' }]}
        xLabel="Passo t"
        yLabel="Loss"
        yScale="log"
        ariaLabel="La loss oscilla mentre scende"
      />
    </div>
  );
}
