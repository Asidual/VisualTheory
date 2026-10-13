import { Quiz } from 'visual-theory-ui';

/** Single-answer quiz (question and options are pre-rendered HTML; KaTeX in the site). */
export function SingleAnswer() {
  return (
    <Quiz
      lang="it"
      multiple={false}
      questionHtml="In un punto il gradiente della loss è (3, −4). In quale direzione si sposta un passo di discesa del gradiente con η &gt; 0?"
      options={[
        { html: 'Verso (3, −4), la direzione del gradiente.', correct: false, explanationHtml: 'No: il gradiente indica la direzione di massima salita.' },
        { html: 'Verso (−3, 4), la direzione opposta al gradiente.', correct: true, explanationHtml: 'Giusto: il passo è −η·(3, −4), parallelo a (−3, 4).' },
        { html: 'Verso (4, 3), perpendicolare al gradiente.', correct: false, explanationHtml: 'No: lungo la curva di livello la loss non cambia.' },
        { html: 'Dipende dal valore di η.', correct: false, explanationHtml: 'No: η cambia la lunghezza del passo, non la direzione.' },
      ]}
    />
  );
}

/** Multiple-answer quiz ("select all that apply"). */
export function MultipleAnswers() {
  return (
    <Quiz
      lang="en"
      multiple
      questionHtml="In the elongated valley f(x, y) = x² + 10y² the path zig-zags. Which statements explain it? Select all that apply."
      options={[
        { html: 'The gradient is perpendicular to the elongated level curves, so it points across the valley.', correct: true, explanationHtml: 'Right: on a squashed ellipse that direction points at the nearest wall.' },
        { html: 'The curvature is 10 times larger along y than along x.', correct: true, explanationHtml: 'Right: a step size that is safe for y is tiny for x.' },
        { html: 'The learning rate is negative.', correct: false, explanationHtml: 'No: η is always positive in gradient descent.' },
      ]}
    />
  );
}
