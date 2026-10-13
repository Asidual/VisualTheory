import { ContourPlot } from 'visual-theory-ui';

type Point = readonly [number, number];

function descend(grad: (x: number, y: number) => Point, start: Point, lr: number, steps: number): Point[] {
  const points: Point[] = [start];
  let [x, y] = start;
  for (let k = 0; k < steps; k++) {
    const [gx, gy] = grad(x, y);
    x -= lr * gx;
    y -= lr * gy;
    points.push([x, y]);
  }
  return points;
}

const bowl = (x: number, y: number) => x * x + y * y;
const valley = (x: number, y: number) => x * x + 10 * y * y;
const saddle = (x: number, y: number) => x * x - y * y;

/** Gradient descent on the bowl: path, start/end markers and the minimum (gradient-descent lab, easy scenario). */
export function DescentOnBowl() {
  const path = descend((x, y) => [2 * x, 2 * y], [1.6, 1.2], 0.1, 25);
  return (
    <div className="lab">
      <ContourPlot
        f={bowl}
        domain={{ x: [-2, 2], y: [-2, 2] }}
        paths={[{ points: path, className: 'lk-path', label: 'Percorso della discesa' }]}
        markers={[
          { at: path[0], kind: 'start', label: 'Partenza' },
          { at: path[path.length - 1], kind: 'end', label: 'Arrivo' },
          { at: [0, 0], kind: 'min', label: 'Minimo' },
        ]}
        ariaLabel="Curve di livello della ciotola x² + y² con il percorso della discesa del gradiente"
      />
    </div>
  );
}

/** Narrow valley: the path zig-zags across the level curves (gradient-descent lab, medium scenario). */
export function ZigZagValley() {
  const path = descend((x, y) => [2 * x, 20 * y], [-1.8, 0.6], 0.09, 30);
  return (
    <div className="lab">
      <ContourPlot
        f={valley}
        domain={{ x: [-2, 2], y: [-1, 1] }}
        paths={[{ points: path, className: 'lk-path', label: 'Percorso della discesa' }]}
        markers={[
          { at: path[0], kind: 'start', label: 'Partenza' },
          { at: [0, 0], kind: 'min', label: 'Minimo' },
        ]}
        ariaLabel="Valle allungata x² + 10y²: il percorso rimbalza tra le pareti"
      />
    </div>
  );
}

/** Saddle point marker and level curves with no path (gradient lesson). */
export function SaddlePoint() {
  return (
    <div className="lab">
      <ContourPlot
        f={saddle}
        domain={{ x: [-2, 2], y: [-2, 2] }}
        markers={[{ at: [0, 0], kind: 'saddle', label: 'Punto di sella' }]}
        ariaLabel="Sella x² − y²: il gradiente è nullo nell'origine ma non è un minimo"
      />
    </div>
  );
}
