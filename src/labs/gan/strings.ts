import type { Lang, LangText } from '../../i18n';
import type { Regime } from './model';

/** Replaces `{name}` placeholders in a lab string. */
export function fill(text: LangText, lang: Lang, vars: Record<string, string | number> = {}): string {
  return text[lang].replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

export const strings = {
  // chart labels
  density: { it: 'densità', en: 'density' },
  discriminator: { it: 'D(x): probabilità «reale»', en: 'D(x): probability “real”' },
  axisX: { it: 'x', en: 'x' },
  axisStep: { it: 'passo del generatore', en: 'generator step' },
  lossDLine: { it: 'perdita D', en: 'D loss' },
  lossGLine: { it: 'perdita G', en: 'G loss' },

  // titles
  chartTitle1d: { it: 'Dati, generatore e discriminatore', en: 'Data, generator and discriminator' },
  chartTitle2d: { it: 'Il piano: dati, generati e D', en: 'The plane: data, generated points and D' },
  lossTitle: { it: 'Perdite', en: 'Losses' },
  trainTitle: { it: 'Addestramento', en: 'Training' },
  settingsTitle: { it: 'Parametri', en: 'Settings' },
  readoutTitle: { it: 'Misure', en: 'Measurements' },
  promptsTitle: { it: 'Esempi guidati', en: 'Guided examples' },

  // transport
  step10: { it: '+10 passi', en: '+10 steps' },
  atEnd: { it: 'Fine della corsa: premi «Ricomincia» per rifarla.', en: 'End of the run: press “Restart” to run it again.' },

  // sliders
  lrG: { it: 'Learning rate di G (ηG)', en: 'Generator learning rate (ηG)' },
  lrD: { it: 'Learning rate di D (ηD)', en: 'Discriminator learning rate (ηD)' },
  kD: { it: 'Passi di D per passo di G (k)', en: 'D steps per G step (k)' },
  seed: { it: 'Seed del rumore', en: 'Noise seed' },
  headStart: { it: 'Vantaggio di D (passi)', en: 'D head start (steps)' },
  headStartValue: { it: '{n} passi', en: '{n} steps' },
  restartNote: { it: 'Seed e vantaggio di D fanno ripartire da zero; gli altri parametri valgono subito.', en: 'Seed and D head start restart from zero; the other settings apply immediately.' },

  // toggles
  lossGroup: { it: 'Loss del generatore', en: 'Generator loss' },
  nonSaturating: { it: 'Non saturante', en: 'Non-saturating' },
  saturating: { it: 'Saturante', en: 'Saturating' },
  lossFormula: {
    nonsaturating: { it: 'G minimizza −log D(G(z)).', en: 'G minimizes −log D(G(z)).' },
    saturating: { it: 'G minimizza log(1 − D(G(z))).', en: 'G minimizes log(1 − D(G(z))).' },
  },
  arrows: { it: 'Mostra le frecce del gradiente di G', en: 'Show the arrows of the G gradient' },
  optimal: { it: 'Mostra il discriminatore ottimo D*', en: 'Show the optimal discriminator D*' },

  // readout
  rowModes: { it: 'modi', en: 'modes' },
  rowGradient: { it: 'gradiente di G', en: 'G gradient' },

  // preview
  previewSlider: { it: 'Learning rate di D (ηD)', en: 'Discriminator learning rate (ηD)' },
  previewHint: {
    it: 'Il generatore parte vicino a 0 e impara la gaussiana dei dati (blu). Cambia ηD: un discriminatore più veloce guida meglio.',
    en: 'The generator starts near 0 and learns the Gaussian of the data (blue). Change ηD: a faster discriminator guides better.',
  },

  // aria
  ariaDensity: {
    it: 'Densità in 1D al passo {step} di {total}. Dati reali: media {realMean}, deviazione standard {realStd}. Punti generati: media {mean}, deviazione standard {std}. D vale {dReal} sui dati reali e {dGen} sui generati.',
    en: '1D densities at step {step} of {total}. Real data: mean {realMean}, standard deviation {realStd}. Generated points: mean {mean}, standard deviation {std}. D is {dReal} on real data and {dGen} on generated points.',
  },
  ariaPlane: {
    it: 'Piano 2D al passo {step} di {total}. I punti generati coprono {modes} modi su 8. D vale {dReal} sui dati reali e {dGen} sui generati.',
    en: '2D plane at step {step} of {total}. The generated points cover {modes} of 8 modes. D is {dReal} on real data and {dGen} on generated points.',
  },
  ariaLoss: {
    it: 'Perdite al passo {step}: perdita di D {lossD}, perdita di G {lossG}.',
    en: 'Losses at step {step}: D loss {lossD}, G loss {lossG}.',
  },

  // legend
  legendReal1d: { it: 'Linea blu: densità dei dati reali', en: 'Blue line: density of the real data' },
  legendGen1d: { it: 'Barre arancioni: istogramma dei punti generati', en: 'Orange bars: histogram of the generated points' },
  legendD: { it: 'Linea continua: D(x) del discriminatore (½ = non sa decidere)', en: 'Solid line: D(x) of the discriminator (½ = cannot decide)' },
  legendDStar: { it: 'Linea tratteggiata: discriminatore ottimo D* per il generatore di adesso', en: 'Dashed line: optimal discriminator D* for the current generator' },
  legendArrows: { it: 'Frecce: dove il gradiente spinge i punti generati (nessuna freccia = nessuna spinta)', en: 'Arrows: where the gradient pushes the generated points (no arrow = no push)' },
  legendRamp: { it: 'Sfondo: D(x), arancione dove D dice «generato», neutro a ½, blu dove dice «reale»', en: 'Background: D(x), orange where D says “generated”, neutral at ½, blue where it says “real”' },
  legendRealDots: { it: 'Punti blu: dati reali', en: 'Blue dots: real data' },
  legendGenCross: { it: 'Croci arancioni: punti generati', en: 'Orange crosses: generated points' },
  legendModes: { it: 'Cerchi tratteggiati: gli 8 modi (raggio 3σ)', en: 'Dashed circles: the 8 modes (radius 3σ)' },
  legendLossD: { it: 'Linea continua: perdita di D', en: 'Solid line: D loss' },
  legendLossG: { it: 'Linea verde a tratti: perdita di G, −log D(G(z))', en: 'Green dashed line: G loss, −log D(G(z))' },
  howToRead1d: {
    it: 'In alto: la linea blu è la densità dei dati reali (una gaussiana) e le barre arancioni sono l’istogramma di 400 punti prodotti dal generatore; quando coincidono, il generatore ha imparato. In mezzo: D(x) è la probabilità che il discriminatore assegna a «x è reale»; la linea tratteggiata è il discriminatore ottimo per il generatore di adesso, cioè densità dei dati diviso (densità dei dati più densità dei generati), e D dovrebbe seguirla. Le frecce dicono dove e di quanto il gradiente della loss spinge alcuni punti generati (la lunghezza è compressa). In basso: la perdita di D (continua) e la perdita di G (a tratti); le linee sottili sono i valori all’equilibrio, 2 ln 2 ≈ 1.39 e ln 2 ≈ 0.69. Premi «Avvia» per addestrare.',
    en: 'Top: the blue line is the density of the real data (a Gaussian) and the orange bars are the histogram of 400 points produced by the generator; when they coincide, the generator has learned. Middle: D(x) is the probability that the discriminator gives to “x is real”; the dashed line is the optimal discriminator for the current generator, that is the data density divided by (data density plus generated density), and D should follow it. The arrows show where, and how strongly, the gradient of the loss pushes some generated points (the length is compressed). Bottom: the D loss (solid) and the G loss (dashed); the thin lines are the equilibrium values, 2 ln 2 ≈ 1.39 and ln 2 ≈ 0.69. Press “Play” to train.',
  },
  howToRead2d: {
    it: 'Il colore di sfondo è D(x) in ogni punto del piano: blu dove il discriminatore pensa «reale», arancione dove pensa «generato», neutro dove vale ½. I punti blu sono dati reali, le croci arancioni sono punti prodotti dal generatore; i cerchi tratteggiati sono gli otto modi dei dati. «Modi» conta quanti degli otto modi contengono almeno il 2% dei punti generati: se resta basso mentre i punti sono nitidi, è mode collapse. Le frecce mostrano dove e di quanto il gradiente della loss spinge alcuni punti generati (lunghezza compressa). In basso la perdita di D (continua) e quella di G (a tratti), con i valori all’equilibrio 2 ln 2 e ln 2. Premi «Avvia» per addestrare.',
    en: 'The background color is D(x) at every point of the plane: blue where the discriminator thinks “real”, orange where it thinks “generated”, neutral where it is ½. Blue dots are real data, orange crosses are points produced by the generator; the dashed circles are the eight modes of the data. “Modes” counts how many of the eight modes hold at least 2% of the generated points: if it stays low while the points are sharp, that is mode collapse. The arrows show where, and how strongly, the gradient of the loss pushes some generated points (compressed length). At the bottom, the D loss (solid) and the G loss (dashed), with the equilibrium values 2 ln 2 and ln 2. Press “Play” to train.',
  },

  // diagnosis
  regime: {
    starting: {
      label: { it: 'All’inizio', en: 'At the start' },
      hint: { it: 'Meno di 100 passi: è presto per dire come andrà. Premi «Avvia».', en: 'Fewer than 100 steps: too early to tell. Press “Play”.' },
    },
    learning: {
      label: { it: 'In corso', en: 'In progress' },
      hint: { it: 'I punti generati non coincidono ancora con i dati reali.', en: 'The generated points do not match the real data yet.' },
    },
    matched: {
      label: { it: 'Vicino all’equilibrio', en: 'Close to equilibrium' },
      hint: { it: 'La distribuzione generata è vicina a quella dei dati.', en: 'The generated distribution is close to the data.' },
    },
    vanishing: {
      label: { it: 'D vince', en: 'D wins' },
      hint: {
        it: 'D vale quasi 1 sui dati reali e quasi 0 sui generati. Con la loss saturante il gradiente di G è quasi nullo.',
        en: 'D is close to 1 on real data and close to 0 on generated points. With the saturating loss the gradient of G is almost zero.',
      },
      hintNonSaturating: {
        it: 'D vale quasi 1 sui dati reali e quasi 0 sui generati: separa perfettamente le due nuvole. Con la loss non saturante G riceve comunque un gradiente, ma D sta imparando più in fretta di lui.',
        en: 'D is close to 1 on real data and close to 0 on generated points: it separates the two clouds perfectly. With the non-saturating loss G still gets a gradient, but D is learning faster than G.',
      },
    },
    oscillating: {
      label: { it: 'Oscilla', en: 'Oscillating' },
      hint: { it: 'La media dei generati va avanti e indietro attorno ai dati senza fermarsi.', en: 'The mean of the generated points swings back and forth around the data without settling.' },
    },
    collapsed: {
      label: { it: 'Mode collapse', en: 'Mode collapse' },
      hint: { it: 'Il generatore concentra i punti su pochi modi (al più 4 su 8).', en: 'The generator concentrates its points on a few modes (at most 4 of 8).' },
    },
    away: {
      label: { it: 'Lontano dai dati', en: 'Away from the data' },
      hint: {
        it: 'Quasi nessun punto generato cade vicino ai dati reali, e alcuni possono essere fuori dal grafico: il generatore si è allontanato invece di avvicinarsi.',
        en: 'Almost no generated point falls near the real data, and some may be off the chart: the generator has moved away instead of closer.',
      },
    },
    diverged: {
      label: { it: 'Divergenza', en: 'Diverged' },
      hint: { it: 'Un valore non è più finito: l’addestramento si è fermato. Ricomincia con learning rate più piccoli.', en: 'A value is no longer finite: training stopped. Restart with smaller learning rates.' },
    },
  } satisfies Record<Regime, { label: LangText; hint: LangText; hintNonSaturating?: LangText }>,
} as const;
