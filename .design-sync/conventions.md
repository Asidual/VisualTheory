# Visual Theory — how to build with this kit

Visual Theory is a bilingual (Italian/English) site that explains the mathematics of AI with interactive "labs".
These components are the lab kit: controls, charts and quiz. They are styled by plain CSS classes and CSS custom
properties from `styles.css` (no CSS-in-JS, no provider).

## Wrapping and setup
- Put every lab UI inside `<div className="lab">`. It sets the surface background, border, padding, body font and
  the `lab` container query that switches `.lab-grid` to two columns at 56rem. Without it controls lose spacing.
- Components with UI text take `lang: 'it' | 'en'` (EpochPlayer, GuidedPrompt, Legend, ScenarioPicker,
  StepControls, Quiz). Default to `'it'`; never mix languages on one screen.
- All components are controlled: keep state in the parent (`useState`) and pass `value`/`onChange`,
  `playing`/`onPlayPause`, `step`/`onStep`, etc.
- Dark theme: set `data-theme="dark"` on `<html>`; tokens switch automatically.

## Styling idiom (use these names, do not invent new ones)
- Look: day theme "Quaderno" (warm paper, blue ink, correction red), night theme "Lavagna" (chalkboard green,
  yellow chalk). Square corners (`--radius: 2px`, no pills), 2px ink borders with offset "stamp" shadows.
- Tokens: `var(--bg)`, `--surface`, `--surface-2`, `--text`, `--text-2` (secondary long text), `--muted`, `--border`,
  `--accent`, `--accent-hover`, `--accent-contrast`, `--kicker` (mono overlines), `--stamp` (2px borders and button
  shadows), `--rule-2` (separators), `--path` (descent path), `--start`, `--good`, `--bad`, `--warn`; fonts
  `--font-body` (Source Serif 4), `--font-serif` (Instrument Serif, headings 28px and up only), `--font-mono`
  (JetBrains Mono: numbers, labels, buttons); `--radius`, `--gap`.
- Lab layout: `.lab-grid` > `.lab-chart-col` (charts) + `.lab-side-col` (controls); inside the side column
  `.lab-controls` (sliders), `.lab-prompts` (GuidedPrompt list); text: `.lab-description`, `.lab-subtitle`.
- Buttons: `.lk-btn`, `.lk-btn-primary` (stamp buttons, uppercase mono), `.lk-btn-small` (adjacent ones merge into a
  segmented control; use `aria-pressed` for the selected one). Status badges: `.lk-badge` + `.lk-badge-converged` |
  `.lk-badge-slow` | `.lk-badge-oscillating` | `.lk-badge-diverged`.
- Chart series classes (`className` of Plot2D `series` / ContourPlot `paths`): `lk-path` (descent path),
  `lk-series-loss` (accent line), `lk-line` (neutral dark line).
- Legend swatches (`swatchClass`): `lk-swatch-path`, `lk-swatch-start`, `lk-swatch-end`, `lk-swatch-min`,
  `lk-swatch-saddle` — they match ContourPlot marker kinds `start | end | min | saddle`.
- Lesson text outside labs: `.prose`; callouts `.callout` + `.callout-notation` | `.callout-insight` |
  `.callout-mistake` with `.callout-title` and `.callout-body`.
- Readout labels are TeX strings (rendered with KaTeX): write `String.raw\`\nabla\mathcal{L}\``. Quiz takes
  pre-rendered HTML strings (`questionHtml`, `html`, `explanationHtml`).

## Where the truth lives
`styles.css` → `_ds_bundle.css` holds the site stylesheets (global, content, exercises, lab) plus KaTeX. Read the
`lab.css` section before styling a lab; each component's `.d.ts` and `.prompt.md` give the exact props.

## Example
```tsx
const [lr, setLr] = useState(0.1);
<div className="lab">
  <ScenarioPicker lang="it" scenarios={[{ id: 'easy', title: { it: 'La ciotola', en: 'The bowl' } }]} value="easy" onChange={() => {}} />
  <div className="lab-grid">
    <div className="lab-chart-col">
      <ContourPlot f={(x, y) => x * x + y * y} domain={{ x: [-2, 2], y: [-2, 2] }}
        markers={[{ at: [0, 0], kind: 'min', label: 'Minimo' }]} ariaLabel="Curve di livello" />
    </div>
    <div className="lab-side-col">
      <div className="lab-controls">
        <Slider id="lr" label="Tasso di apprendimento η" value={lr} min={0.001} max={1.2} scale="log" onChange={setLr} />
      </div>
      <Readout items={[{ label: String.raw`\eta`, value: String(lr) }]} />
      <Legend lang="it" items={[{ swatchClass: 'lk-swatch-min', label: 'Minimo' }]} howToRead="Curve fitte = terreno ripido." />
    </div>
  </div>
</div>
```
