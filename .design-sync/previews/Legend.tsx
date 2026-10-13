import { Legend } from 'visual-theory-ui';

/** Legend of the gradient-descent contour chart, with the "how to read the chart" text. */
export function DescentChart() {
  return (
    <div className="lab">
      <Legend
        lang="it"
        items={[
          { swatchClass: 'lk-swatch-path', label: 'Percorso della discesa' },
          { swatchClass: 'lk-swatch-start', label: 'Punto di partenza' },
          { swatchClass: 'lk-swatch-end', label: 'Posizione attuale' },
          { swatchClass: 'lk-swatch-min', label: 'Minimo' },
          { swatchClass: 'lk-swatch-saddle', label: 'Punto di sella' },
        ]}
        howToRead="Ogni curva unisce i punti con la stessa loss: curve fitte significano terreno ripido. Il percorso parte dal cerchio blu e a ogni passo scende perpendicolarmente alle curve."
      />
    </div>
  );
}

/** English legend with only two entries. */
export function Minimal() {
  return (
    <div className="lab">
      <Legend
        lang="en"
        items={[
          { swatchClass: 'lk-swatch-path', label: 'Descent path' },
          { swatchClass: 'lk-swatch-min', label: 'Minimum' },
        ]}
        howToRead="Level curves join points with the same loss; the path always crosses them at a right angle."
      />
    </div>
  );
}
