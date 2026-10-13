import { Surface3D } from 'visual-theory-ui';

type Point = readonly [number, number];

const valley = (x: number, y: number) => x * x + 3 * y * y;

function descentPath(): Point[] {
  const points: Point[] = [];
  let x = 1.7;
  let y = 1.1;
  for (let k = 0; k <= 20; k++) {
    points.push([x, y]);
    x -= 0.12 * 2 * x;
    y -= 0.12 * 6 * y;
  }
  return points;
}

/** Rotatable 3D loss surface (three.js) with the descent path drawn on it. */
export function LossSurface() {
  return (
    <div className="lab">
      <Surface3D f={valley} domain={{ x: [-2, 2], y: [-2, 2] }} path={descentPath()} ariaLabel="Superficie 3D di x² + 3y² con il percorso della discesa" />
    </div>
  );
}
