# Visual Theory — Fondazione + MVP: piano di implementazione

> **For agentic workers:** this plan is executed by parallel Sonnet agents, one per workstream (WS). Each WS **owns** a disjoint set of files: never create or edit files outside your ownership list. Interfaces between workstreams are fixed in §3 *Contracts*: implement them **exactly** (names, parameters, return types, testids). If a contract seems wrong, do not change other workstreams' files: report it in your final summary.

**Goal:** an Astro static site (IT/EN) with a complete lesson template, reusable interactive components, Python running in the browser, the pilot lesson *2.2 Gradient descent*, and then the 11 remaining MVP lessons.

**Architecture:** Astro 7 static output + MDX content collections (Zod-validated) + React islands (`client:visible`) for labs, quizzes and code runners. The math of each lab lives in pure, unit-tested TypeScript modules (`model.ts`); React handles only presentation. Python exercises run in Pyodide inside a Web Worker.

**Tech stack (already installed — exact versions in `package.json`):** astro 7.3.8 · @astrojs/react 7.0.1 · @astrojs/mdx 8.0.3 · @astrojs/markdown-remark 7.3.2 (`unified()` processor) · react 19.3 · remark-math 6 · rehype-katex 7 · katex 0.16.47 · d3 7.9 · three 0.186.1 · codemirror 6 + @codemirror/lang-python · vitest 5.0.4 · @playwright/test 1.64 (chromium installed) · yaml 2.9 · typescript 5.9.3 · Pyodide 314.0.7 (CDN) · Python venv `.venv` with numpy 2.5.4.

**Spec:** [docs/superpowers/specs/2026-10-12-visual-theory-deep-learning-design.md](../specs/2026-10-12-visual-theory-deep-learning-design.md) · content plan: [docs/piano-v1-deep-learning.md](../../piano-v1-deep-learning.md)

## Global Constraints

- Node ≥ 22.12. Do not add dependencies beyond those in `package.json` without explicit need; if you need one, report it instead of installing it.
- Static output (`output: 'static'`), no backend. `trailingSlash: 'always'`: **every internal URL ends with `/`**.
- Languages `it` (default) and `en`; prefix always present in URLs (`/it/...`, `/en/...`). Slugs in English, identical in both languages.
- Every internal link goes through `withBase()` (`src/lib/paths.ts`): the site must work under a non-root `BASE_PATH`.
- Import `z` from `'astro/zod'` (Zod v4), **not** from `astro:content`.
- An Astro component that wraps a React island must type its props (`type Props = ...`): `astro check` fails otherwise.
- Interactive components inside MDX are **Astro wrappers** that render the island with `client:visible`, passed via the `components` map (client directives do not work on components passed through the map).
- Fixed lesson block order: header → preview (`#preview`) → theory (`#theory`) → exercises (`#exercises`) → references (`#references`) → full lab (`#lab`) → navigation.
- Every lab: modes `preview` | `full`, **3 scenarios** `easy`/`medium`/`hard`, **≥ 3 guided prompts** in total (≥ 1 per scenario), legend, and "how to read the chart" text.
- Pyodide `314.0.7` from `https://cdn.jsdelivr.net/pyodide/v314.0.7/full/`, loaded lazily in a Web Worker, NumPy preloaded, **10 s timeout** on execution (the timer does not run while Pyodide is loading).
- YouTube: `youtube-nocookie.com` with a facade (iframe only on click), `?start=<s>&autoplay=1`.
- Math notation (spec §9.2): scalars $x$, vectors $\mathbf{x}$, matrices $\mathbf{W}$, parameters $\boldsymbol{\theta}$, loss $\mathcal{L}$, learning rate $\eta$, gradient $\nabla_{\boldsymbol{\theta}}\mathcal{L}$, layer $\mathbf{W}^{(l)}$.
- Accessibility: every control usable from the keyboard, with a label; `prefers-reduced-motion` → no autoplay (show the final state); AA contrast in both themes; `role="img"` + `aria-label` on charts.
- Color: only CSS tokens from §3.9 (never hard-coded colors in components, except viridis scales for heat maps).
- **No git (at the time of this plan):** the folder was not a repository; the user created it later (2026-10-13, github.com/Asidual/VisualTheory). Every "Checkpoint" = tests green.
- Commands: unit tests `npx vitest run <path>`; types `npx astro check`; build `npx astro build`; e2e `npx playwright test`; Python `.venv/Scripts/python` (Windows).
- **Running in parallel with other agents in the same folder:** during Phases 1a and 2a do NOT run `astro build`, `astro check`, `astro dev` or Playwright (they write to `.astro/` and `dist/` and would conflict). Only `npx vitest run <your files>`. In Phase 1b only WS-D runs builds. The full build is done by the integration agent.

## Review Focus

1. **Python code with an infinite loop** (`while True: pass`) → after 10 s the message "Tempo scaduto" appears, the worker is recreated and the next run works. Test: `tests/unit/python-runner.test.ts` (fake worker) + `tests/e2e/python.spec.ts` (@slow).
2. **Diverging gradient descent** (η = 1.05 on the bowl) → no `NaN`/`Infinity` in SVG attributes, readout shows `∞` or large numbers in scientific notation, "Divergenza" badge. Test: `model.test.ts` (run stops at the divergence limit), `format.test.ts`, e2e lesson spec (prompt 3 of the easy scenario).
3. **Pyodide CDN unreachable** → visible error message (`code.loadFailed`), buttons re-enabled, no unhandled exceptions. Test: `python-runner.test.ts` (fatal) + e2e `python.spec.ts` with `page.route('**/cdn.jsdelivr.net/**', r => r.abort())` (not @slow).
4. **Language switch** from any page (home, area, notation, lesson with `#anchor`) → same page in the other language. Test: `paths.test.ts` (incl. non-root base) + e2e.
5. **Prerequisites pointing to unpublished lessons** (the pilot has 3 of them) → plain text with "(in arrivo)", no broken link, build OK. Test: `curriculum.test.ts` + e2e lesson spec.

---

## 1. Phases and orchestration

| Phase | Workstreams (parallel) | Depends on |
|---|---|---|
| 0 — Scaffold *(done)* | `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `src/pages/index.astro`, `.venv` | — |
| 1a — Foundation | **WS-A** content & i18n · **WS-B** exercises & Python · **WS-C** lab kit & gradient-descent lab | Phase 0 |
| 1b — Pages & pilot | **WS-D** layouts & pages · **WS-E** pilot lesson content | 1a |
| 1c — Integration | **WS-I** build, check, unit + e2e, cross-WS fixes | 1b |
| 1d — Check | independent reviewers → verified fixes | 1c |
| 2a — Chapters | **CH-1** (1.1–1.4) · **CH-2** (2.1, 2.3) · **CH-3** (3.1) · **CH-4** (4.1) · **CH-6** (6.1) · **CH-7** (7.1, 7.5) | 1d |
| 2b — Integration + check | integration, review, fixes | 2a |

## 2. File ownership

| WS | Owned files (create/edit only these) |
|---|---|
| **A** | `src/i18n/**`, `src/lib/paths.ts`, `src/lib/curriculum.ts`, `src/lib/content-rules.ts`, `src/lib/astro-lang.ts`, `src/content/schemas.ts`, `src/content.config.ts`, `src/content/areas.yaml`, `src/content/deep-learning/modules.yaml`, `src/content/notation.ts`, `src/labs/registry.ts`, `tests/helpers/**`, `tests/unit/{i18n,paths,curriculum,content-rules,content-data,lessons}.test.ts` |
| **B** | `src/lib/math-text.ts`, `src/components/exercises/**`, `src/components/content/**`, `src/lib/python/**`, `src/styles/exercises.css`, `tests/unit/{math-text,quiz-logic,python-driver,python-runner,python-results}.test.ts` |
| **C** | `src/components/lab-kit/**`, `src/labs/types.ts`, `src/labs/<id>/**` for **all** lab ids (gradient-descent complete, the other 11 as stubs §3.8), `src/styles/lab.css`, `tests/unit/lab-kit/**` (tests colocated in `src/labs/gradient-descent/*.test.ts` are also allowed) |
| **D** | `src/layouts/**`, `src/components/site/**`, `src/components/lesson/**`, `src/components/mdx-components.ts`, `src/lib/site-data.ts`, `src/pages/[lang]/**`, `src/styles/global.css`, `src/styles/content.css`, `tests/e2e/**`, `tests/unit/labs-registry.test.ts` |
| **E** | `drafts/gradient-descent/**` (staging) → `src/content/deep-learning/lessons/gradient-descent/**` |
| **CH-n** | `src/content/deep-learning/lessons/<own slugs>/**`, `src/labs/<own ids>/**` (replaces the stub), `scripts/precompute/<own id>.py`, `public/data/<own id>/**`, `tests/e2e/labs/<own id>.spec.ts` |
| **I** | any file (integration only, minimal fixes) + `scripts/precompute/run-all.mjs` |

## 3. Contracts (shared interfaces)

### 3.1 i18n — `src/i18n/index.ts` (WS-A)

```ts
export const langs = ['it', 'en'] as const;
export type Lang = (typeof langs)[number];
export const defaultLang: Lang = 'it';
export type LangText = Record<Lang, string>;
export type UiKey = keyof typeof import('./it.json');
export function isLang(value: unknown): value is Lang;
export function otherLang(lang: Lang): Lang;
/** Replaces {name} placeholders; unknown placeholders are left unchanged. */
export function t(lang: Lang, key: UiKey, vars?: Record<string, string | number>): string;
```
`en.json` must have the same keys and the same placeholders (TS typing `Record<UiKey, string>` + test). **Complete keys (verbatim content of the two files):**

`src/i18n/it.json`
```json
{
  "site.title": "Visual Theory",
  "site.tagline": "La matematica dell'intelligenza artificiale, resa visibile",
  "site.footer": "Progetto personale · contenuti in italiano e inglese",
  "nav.home": "Home",
  "nav.notation": "Notazione",
  "nav.switchLang": "English",
  "nav.theme": "Cambia tema",
  "nav.skip": "Vai al contenuto",
  "home.areasTitle": "Aree",
  "home.comingSoon": "In arrivo",
  "home.explore": "Esplora",
  "area.module": "Modulo {n}",
  "area.lessonCount": "{n} lezioni",
  "area.published": "{n} disponibili",
  "lesson.level.base": "Base",
  "lesson.level.intermediate": "Intermedio",
  "lesson.level.advanced": "Avanzato",
  "lesson.minutes": "{n} min",
  "lesson.prerequisites": "Prerequisiti",
  "lesson.knowledge": "Conoscenze necessarie",
  "lesson.noPrerequisites": "Nessun prerequisito",
  "lesson.comingSoon": "in arrivo",
  "lesson.preview": "Anteprima",
  "lesson.openLab": "Apri il laboratorio completo ↓",
  "lesson.theory": "Teoria",
  "lesson.exercises": "Esercizi",
  "lesson.references": "Referenze",
  "lesson.lab": "Laboratorio interattivo",
  "lesson.toc": "In questa pagina",
  "lesson.prev": "← Precedente",
  "lesson.next": "Successiva →",
  "lesson.moduleMap": "Mappa del modulo",
  "exercises.conceptual": "① Concettuali",
  "exercises.penPaper": "② Carta e penna",
  "exercises.code": "③ Codice",
  "refs.videos": "Video",
  "refs.readings": "Letture",
  "refs.play": "Riproduci il video: {title}",
  "refs.why": "Perché guardarlo",
  "refs.kind.book": "Libro",
  "refs.kind.article": "Articolo",
  "refs.kind.course": "Corso",
  "refs.kind.interactive": "Interattivo",
  "refs.kind.video": "Video",
  "callout.notation": "Notazione",
  "callout.mistake": "Errore comune",
  "callout.insight": "Intuizione chiave",
  "callout.deepDive": "Approfondimento matematico",
  "callout.notationLink": "Tutte le convenzioni di notazione",
  "quiz.selectOne": "Scegli una risposta",
  "quiz.selectAll": "Seleziona tutte le risposte corrette",
  "quiz.check": "Verifica",
  "quiz.retry": "Riprova",
  "quiz.correct": "Corretto!",
  "quiz.incorrect": "Non proprio: leggi le spiegazioni.",
  "pen.hint": "Suggerimento",
  "pen.solution": "Soluzione completa",
  "code.editorLabel": "Editor di codice Python",
  "code.run": "Esegui",
  "code.check": "Verifica",
  "code.reset": "Reset",
  "code.showSolution": "Mostra soluzione",
  "code.hideSolution": "Nascondi soluzione",
  "code.useSolution": "Usa nell'editor",
  "code.stop": "Interrompi",
  "code.loading": "Caricamento di Python…",
  "code.ready": "Python pronto",
  "code.running": "In esecuzione…",
  "code.timeout": "Tempo scaduto (10 s): l'esecuzione è stata interrotta.",
  "code.stopped": "Esecuzione interrotta.",
  "code.error": "Errore alla riga {line}",
  "code.errorNoLine": "Errore",
  "code.output": "Output",
  "code.tests": "Test",
  "code.allPassed": "Tutti i test superati!",
  "code.someFailed": "{n} test non superati",
  "code.loadFailed": "Impossibile caricare Python. Controlla la connessione e riprova.",
  "lab.play": "Avvia",
  "lab.pause": "Pausa",
  "lab.step": "Un passo",
  "lab.reset": "Ricomincia",
  "lab.speed": "Velocità",
  "lab.stepOf": "Passo {k} di {n}",
  "lab.epochOf": "Epoca {k} di {n}",
  "lab.scenario": "Scenario",
  "lab.scenario.easy": "Facile",
  "lab.scenario.medium": "Medio",
  "lab.scenario.hard": "Difficile",
  "lab.tryPrompt": "Prova a…",
  "lab.tryIt": "Provalo",
  "lab.whatHappened": "Cosa è successo",
  "lab.legend": "Legenda",
  "lab.howToRead": "Come leggere il grafico",
  "lab.view2d": "Vista 2D",
  "lab.view3d": "Vista 3D",
  "lab.loading": "Caricamento…",
  "lab.loadError": "Impossibile caricare i dati del laboratorio.",
  "lab.comingSoon": "Laboratorio in arrivo",
  "notation.title": "Notazione",
  "notation.intro": "Le stesse convenzioni valgono in tutte le lezioni, in italiano e in inglese.",
  "notation.object": "Oggetto",
  "notation.symbol": "Notazione",
  "notation.example": "Esempio"
}
```

`src/i18n/en.json`
```json
{
  "site.title": "Visual Theory",
  "site.tagline": "The mathematics of artificial intelligence, made visible",
  "site.footer": "Personal project · content in Italian and English",
  "nav.home": "Home",
  "nav.notation": "Notation",
  "nav.switchLang": "Italiano",
  "nav.theme": "Toggle theme",
  "nav.skip": "Skip to content",
  "home.areasTitle": "Areas",
  "home.comingSoon": "Coming soon",
  "home.explore": "Explore",
  "area.module": "Module {n}",
  "area.lessonCount": "{n} lessons",
  "area.published": "{n} available",
  "lesson.level.base": "Beginner",
  "lesson.level.intermediate": "Intermediate",
  "lesson.level.advanced": "Advanced",
  "lesson.minutes": "{n} min",
  "lesson.prerequisites": "Prerequisites",
  "lesson.knowledge": "Required knowledge",
  "lesson.noPrerequisites": "No prerequisites",
  "lesson.comingSoon": "coming soon",
  "lesson.preview": "Preview",
  "lesson.openLab": "Open the full lab ↓",
  "lesson.theory": "Theory",
  "lesson.exercises": "Exercises",
  "lesson.references": "References",
  "lesson.lab": "Interactive lab",
  "lesson.toc": "On this page",
  "lesson.prev": "← Previous",
  "lesson.next": "Next →",
  "lesson.moduleMap": "Module map",
  "exercises.conceptual": "① Conceptual",
  "exercises.penPaper": "② Pen and paper",
  "exercises.code": "③ Code",
  "refs.videos": "Videos",
  "refs.readings": "Readings",
  "refs.play": "Play video: {title}",
  "refs.why": "Why watch it",
  "refs.kind.book": "Book",
  "refs.kind.article": "Article",
  "refs.kind.course": "Course",
  "refs.kind.interactive": "Interactive",
  "refs.kind.video": "Video",
  "callout.notation": "Notation",
  "callout.mistake": "Common mistake",
  "callout.insight": "Key insight",
  "callout.deepDive": "Mathematical deep dive",
  "callout.notationLink": "All notation conventions",
  "quiz.selectOne": "Choose one answer",
  "quiz.selectAll": "Select all correct answers",
  "quiz.check": "Check",
  "quiz.retry": "Try again",
  "quiz.correct": "Correct!",
  "quiz.incorrect": "Not quite: read the explanations.",
  "pen.hint": "Hint",
  "pen.solution": "Full solution",
  "code.editorLabel": "Python code editor",
  "code.run": "Run",
  "code.check": "Check",
  "code.reset": "Reset",
  "code.showSolution": "Show solution",
  "code.hideSolution": "Hide solution",
  "code.useSolution": "Use in editor",
  "code.stop": "Stop",
  "code.loading": "Loading Python…",
  "code.ready": "Python ready",
  "code.running": "Running…",
  "code.timeout": "Time limit reached (10 s): execution was stopped.",
  "code.stopped": "Execution stopped.",
  "code.error": "Error on line {line}",
  "code.errorNoLine": "Error",
  "code.output": "Output",
  "code.tests": "Tests",
  "code.allPassed": "All tests passed!",
  "code.someFailed": "{n} tests failed",
  "code.loadFailed": "Could not load Python. Check your connection and try again.",
  "lab.play": "Play",
  "lab.pause": "Pause",
  "lab.step": "One step",
  "lab.reset": "Restart",
  "lab.speed": "Speed",
  "lab.stepOf": "Step {k} of {n}",
  "lab.epochOf": "Epoch {k} of {n}",
  "lab.scenario": "Scenario",
  "lab.scenario.easy": "Easy",
  "lab.scenario.medium": "Medium",
  "lab.scenario.hard": "Hard",
  "lab.tryPrompt": "Try this…",
  "lab.tryIt": "Try it",
  "lab.whatHappened": "What happened",
  "lab.legend": "Legend",
  "lab.howToRead": "How to read the chart",
  "lab.view2d": "2D view",
  "lab.view3d": "3D view",
  "lab.loading": "Loading…",
  "lab.loadError": "Could not load the lab data.",
  "lab.comingSoon": "Lab coming soon",
  "notation.title": "Notation",
  "notation.intro": "The same conventions apply to every lesson, in Italian and in English.",
  "notation.object": "Object",
  "notation.symbol": "Notation",
  "notation.example": "Example"
}
```
**Rule:** no workstream adds keys to these files. Lab-specific texts live in `src/labs/<id>/strings.ts` as `LangText`.

### 3.2 Paths — `src/lib/paths.ts` (WS-A)

```ts
export function withBase(path: string, base?: string): string;       // base default = import.meta.env.BASE_URL; withBase('/it/') → '/it/' (base '/'), '/vt/it/' (base '/vt')
export function homePath(lang: Lang): string;                         // '/it/'
export function areaPath(lang: Lang, area: string): string;           // '/it/deep-learning/'
export function lessonPath(lang: Lang, area: string, slug: string): string; // '/it/deep-learning/gradient-descent/'
export function notationPath(lang: Lang): string;                     // '/it/notation/'
/** Same page in another language; pathname may include base. Always ends with '/'. */
export function switchLangPath(pathname: string, target: Lang, base?: string): string;
```
The `*Path` functions return paths **without** base; always wrap them with `withBase()` in `href`s.
`switchLangPath` cases to test: `'/'`→`'/en/'`; `'/it/'`→`'/en/'`; `'/it'`→`'/en/'`; `'/it/deep-learning/gradient-descent/'`→`'/en/deep-learning/gradient-descent/'`; with base `'/vt/'`: `'/vt/it/notation/'`→`'/vt/en/notation/'`.

`src/lib/astro-lang.ts`: `export function langFromParams(params: Record<string, string | undefined>): Lang` (fallback `defaultLang`).

### 3.3 Content: collections and schemas (WS-A)

`src/content/schemas.ts` exports (Zod v4 from `astro/zod`):
```ts
langText = z.object({ it: z.string().min(1), en: z.string().min(1) })
slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
areaSchema = { id: slug, status: 'active'|'planned', title: langText, summary: langText }
curriculumLessonSchema = { slug, code: /^\d+\.\d+$/, wave: 'mvp'|'second'|'advanced', title: langText }
moduleSchema = { id: /^m\d+$/, order: int ≥ 0, title: langText, lessons: curriculumLesson[] (min 1) }
modulesFileSchema = { area: slug, modules: module[] (min 1) }
videoSchema = { youtubeId: /^[A-Za-z0-9_-]{11}$/, title, channel, lang: 'it'|'en', start: int ≥ 0 default 0, why: langText }
readingSchema = { title, url: z.url(), kind: 'book'|'article'|'course'|'interactive'|'video' }
lessonMetaSchema = {
  slug, level: 'base'|'intermediate'|'advanced', readingMinutes: int > 0, oneLiner: langText,
  prerequisites: slug[] default [], knowledge: { it: string[], en: string[] } (same length),
  lab: z.enum(labIds), videos: video[] (2..4), readings: reading[] (1..3)
}
types: Area, ModulesFile, ModuleData, CurriculumLessonData, LessonMeta, Video, Reading (z.infer)
```
> Deviation from spec §5.3 (DRY): **title, code and module live only in `modules.yaml`**; `meta.yaml` does not repeat them.

`src/content.config.ts` — collections (names are a contract):
```ts
areas:        file('src/content/areas.yaml'), schema areaSchema
modules:      glob({ pattern: '*/modules.yaml', base: './src/content', generateId: ({entry}) => entry.split('/')[0] }), schema modulesFileSchema
lessons:      glob({ pattern: '*/lessons/*/meta.yaml', base: './src/content', generateId: ({entry}) => entry.split('/')[2] }), schema lessonMetaSchema
lessonBodies: glob({ pattern: '*/lessons/*/*.mdx', base: './src/content', generateId: ({entry}) => { const p = entry.split('/'); return `${p[2]}/${p[3].replace(/\.mdx$/, '')}`; } })
```
MDX entry ids: `gradient-descent/it.theory`, `gradient-descent/it.exercises`, `gradient-descent/en.theory`, `gradient-descent/en.exercises`.

`src/content/areas.yaml`: `deep-learning` (active), `reinforcement-learning` (planned), `frontier` (planned), with titles/summaries IT/EN (spec §5.1; Frontier = "Frontiera"/"Frontier": research news and new technologies).

`src/content/deep-learning/modules.yaml`: `area: deep-learning` + modules m0–m9 with **all** lessons from the content plan (except 9.5 Deep RL, moved to the RL area). Slugs (contract — the chapters use them):

| Mod | Lessons (code slug wave) |
|---|---|
| m0 Mathematical foundations | 0.1 vectors-matrices · 0.2 dot-product · 0.3 derivatives-chain-rule · 0.4 gradient · 0.5 probability-information — all `second` |
| m1 Neuron & feedforward | 1.1 perceptron mvp · 1.2 activation-functions mvp · 1.3 mlp mvp · 1.4 space-warping mvp · 1.5 universal-approximation second |
| m2 How a network learns | 2.1 loss-functions mvp · 2.2 gradient-descent mvp · 2.3 backpropagation mvp · 2.4 sgd-minibatch · 2.5 optimizers · 2.6 lr-schedules · 2.7 weight-init · 2.8 vanishing-exploding (second) |
| m3 Generalization | 3.1 overfitting mvp · 3.2 l1-l2-regularization · 3.3 dropout · 3.4 normalization · 3.5 residual-connections (second) · 3.6 augmentation-early-stopping advanced |
| m4 CNN | 4.1 convolution mvp · 4.2 padding-stride-receptive-field · 4.3 pooling-cnn · 4.4 mnist-live (second) · 4.5 cnn-architectures · 4.6 cnn-interpretability (advanced) |
| m5 Sequences | 5.1 rnn · 5.2 lstm-gru (second) · 5.3 seq2seq-attention advanced |
| m6 Representations | 6.1 word-embeddings mvp · 6.2 tokenization-bpe second · 6.3 latent-spaces advanced |
| m7 Transformers & LLMs | 7.1 self-attention mvp · 7.2 multi-head-attention · 7.3 positional-encoding · 7.4 transformer-block (second) · 7.5 sampling mvp · 7.6 llm-training · 7.7 efficiency · 7.8 vision-transformer (advanced) |
| m8 Generative models | 8.1 vae · 8.2 gan · 8.3 diffusion (second) · 8.4 flows advanced |
| m9 Advanced topics | 9.1 adversarial-examples · 9.2 contrastive-learning · 9.3 graph-neural-networks · 9.4 mechanistic-interpretability (advanced) |

IT/EN titles of modules and lessons: from the content plan (`docs/piano-v1-deep-learning.md`), translated into EN.

`src/labs/registry.ts` (WS-A):
```ts
export const labIds = ['perceptron','activation-functions','mlp','space-warping','loss-functions','gradient-descent','backpropagation','overfitting','convolution','word-embeddings','self-attention','sampling'] as const;
export type LabId = (typeof labIds)[number];
```

### 3.4 Curriculum and content rules (WS-A)

`src/lib/curriculum.ts`:
```ts
export interface CurriculumLesson { area: string; moduleId: string; moduleOrder: number; moduleTitle: LangText; slug: string; code: string; wave: 'mvp'|'second'|'advanced'; title: LangText; published: boolean }
export function compareCodes(a: string, b: string): number;   // '2.10' > '2.2'
export function flattenCurriculum(file: ModulesFile, published: ReadonlySet<string>): CurriculumLesson[]; // modules by order, lessons by code
export function findLesson(all: CurriculumLesson[], slug: string): CurriculumLesson; // throws Error(`Unknown lesson slug: ${slug}`)
export function lessonNeighbors(all: CurriculumLesson[], slug: string): { prev: CurriculumLesson | null; next: CurriculumLesson | null }; // published only, same area
export function resolvePrerequisites(all: CurriculumLesson[], slugs: readonly string[]): CurriculumLesson[];
```

`src/lib/content-rules.ts`:
```ts
export const requiredTheorySections: Record<Lang, string[]> = { it: ['Intuizione','Formalizzazione','Derivazione','Riepilogo'], en: ['Intuition','Formalization','Derivation','Summary'] };
export const exerciseMinimums = { Quiz: 3, PenPaper: 2, CodeExercise: 1 } as const;
export const exerciseGroups = ['conceptual', 'pen-paper', 'code'] as const;
export function checkTheory(src: string, lang: Lang): string[];   // `## <Section>` headings in order; <Callout type="notation"> and <Callout type="mistake"> present
export function checkExercises(src: string): string[];            // minimums; #<Solution> ≥ #<PenPaper>; the 3 <ExerciseGroup kind="..."> present and in order
export function rawImports(src: string): string[];                // relative paths imported with ?raw
```
`tests/unit/lessons.test.ts` (data-driven, runs on **every** folder `src/content/*/lessons/*/`): meta valid; `slug` = folder name; slug present in the area's `modules.yaml`; prerequisites exist in the curriculum and are ≠ itself; the 4 MDX files exist; `checkTheory`/`checkExercises` with no problems; `?raw` imports exist on disk. `tests/unit/content-data.test.ts`: valid areas and modules, unique slugs and codes, a code's prefix = module `order`, every `active` area has `modules.yaml`.

### 3.5 Lesson MDX components (WS-B) — props contract for authors

Available in MDX **without import** (map `src/components/mdx-components.ts`, built by WS-D):

```mdx
<Callout type="notation|mistake|insight|deep-dive" title="optional">markdown + $math$</Callout>

<ExerciseGroup kind="conceptual">
  <Quiz question="Text with $math$" multiple={false} options={[
    { text: "...", correct: true,  explanation: "..." },
    { text: "...", explanation: "..." }
  ]} />
</ExerciseGroup>

<ExerciseGroup kind="pen-paper">
  <PenPaper title="optional">
  Statement (markdown + math)
  <Hint>optional</Hint>
  <Solution>step-by-step solution (markdown + math)</Solution>
  </PenPaper>
</ExerciseGroup>

<ExerciseGroup kind="code">
  <CodeExercise title="..." starter={starter} solution={solution} tests={tests}>
  Statement (markdown)
  </CodeExercise>
</ExerciseGroup>
```
`starter`/`solution`/`tests` are imported at the top of the MDX file with `import starter from './code/<name>.starter.py?raw';` (MDX imports are allowed). Python test convention: functions `test_*`, docstring with one line per language `it: ...` / `en: ...`; they use `assert` with a message.

Implementation files (WS-B):
- `src/lib/math-text.ts`: `renderMathText(text: string): string` — escapes HTML, renders `$...$` with KaTeX (`throwOnError: false`), `\$` = literal dollar, unbalanced `$` left as is.
- `src/components/exercises/quiz-logic.ts`: `type OptionVerdict = 'correct-selected'|'wrong-selected'|'missed'|'neutral'`; `gradeQuiz(correct: boolean[], selected: number[]): { correct: boolean; perOption: OptionVerdict[] }`; `validateQuiz(correct: boolean[], multiple: boolean): string[]` (≥ 2 options, ≥ 1 correct, exactly 1 if `!multiple`).
- `Quiz.astro` (validates and **throws** at build time if `validateQuiz` reports problems; pre-renders the HTML with `renderMathText` → the island does **not** import katex) + `QuizIsland.tsx` (props `{ lang, questionHtml, multiple, options: {html, correct, explanationHtml}[] }`; after "Check" shows the explanations of **all** options; testids `quiz`, `quiz-feedback`).
- `PenPaper.astro` (testid `penpaper`), `Hint.astro` (`<details>`), `Solution.astro` (`<details data-testid="solution">`), `ExerciseGroup.astro` (`<section id="ex-<kind>">` + localized `<h3>`), `CodeExercise.astro` + `CodeRunner.tsx` (testids `code-exercise`, `code-runner`, `code-status`, `code-result`, `code-tests`), `src/components/content/Callout.astro` (`deep-dive` → `<details>`; `notation` → link `withBase(notationPath(lang))`; testid `callout-<type>`).
- `src/styles/exercises.css`: styles for all of the above (tokens §3.9 only).

### 3.6 Python runner (WS-B)

`src/lib/python/types.ts`:
```ts
export const PYODIDE_VERSION = '314.0.7';
export const PYODIDE_CDN = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
export interface PyError { line: number | null; message: string }
export interface TestResult { name: string; doc: string; passed: boolean; message: string }
export interface RunResult { status: 'ok' | 'error' | 'timeout' | 'stopped'; stdout: string; error: PyError | null; tests: TestResult[] }
export type RunnerStatus = 'idle' | 'loading' | 'ready' | 'running' | 'failed';
export type WorkerRequest = { type: 'run'; id: number; code: string; tests: string };
export type WorkerResponse = { type: 'status'; status: 'loading' | 'ready' } | { type: 'result'; id: number; result: RunResult } | { type: 'fatal'; message: string };
```
`src/lib/python/driver.py` — reference implementation (tested with CPython in `tests/unit/python-driver.test.ts` via `execFileSync('python', ['-I','-c', driver + harness, userCode, tests])`; the harness prints `vt_run(...)`):
```python
"""Visual Theory exercise driver: runs learner code and test functions in a fresh namespace.

Loaded once into Pyodide; called as vt_run(user_code, tests_code) -> JSON string.
"""
import io
import json
import sys
import traceback

USER_FILE = "<exercise>"
TESTS_FILE = "<tests>"


def _error_info(exc, filename):
    frames = [f for f in traceback.extract_tb(exc.__traceback__) if f.filename == filename]
    line = frames[-1].lineno if frames else getattr(exc, "lineno", None)
    message = "".join(traceback.format_exception_only(type(exc), exc)).strip()
    return {"line": line, "message": message}


def vt_run(user_code, tests_code=""):
    buffer = io.StringIO()
    saved = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = buffer
    namespace = {"__name__": "__main__"}
    result = {"status": "ok", "stdout": "", "error": None, "tests": []}
    try:
        try:
            exec(compile(user_code, USER_FILE, "exec"), namespace)
        except BaseException as exc:
            result["status"] = "error"
            result["error"] = _error_info(exc, USER_FILE)
        if result["status"] == "ok" and tests_code:
            before = set(namespace)
            try:
                exec(compile(tests_code, TESTS_FILE, "exec"), namespace)
            except BaseException as exc:
                result["status"] = "error"
                result["error"] = _error_info(exc, TESTS_FILE)
            else:
                tests = [(n, f) for n, f in namespace.items()
                         if n.startswith("test_") and callable(f) and n not in before]
                for name, fn in tests:
                    entry = {"name": name, "doc": (fn.__doc__ or "").strip(), "passed": True, "message": ""}
                    try:
                        fn()
                    except AssertionError as exc:
                        entry["passed"] = False
                        entry["message"] = str(exc)
                    except BaseException as exc:
                        entry["passed"] = False
                        entry["message"] = _error_info(exc, USER_FILE)["message"]
                    result["tests"].append(entry)
    finally:
        sys.stdout, sys.stderr = saved
    result["stdout"] = buffer.getvalue()
    return json.dumps(result)
```
`src/lib/python/pyodide.worker.ts`: imports `driver.py?raw`; at the first `run` posts `status: loading`, `import(/* @vite-ignore */ PYODIDE_CDN + 'pyodide.mjs')`, `loadPyodide({ indexURL: PYODIDE_CDN })`, `loadPackage(['numpy'])`, `runPython(driver)`, posts `status: ready`; then `globals.get('vt_run')(code, tests)` → `result`. Errors → `fatal` (and the next run reloads). Pass `tests` as a string (`''` = no tests), never `null`.

`src/lib/python/runner.ts`:
```ts
export const RUN_TIMEOUT_MS = 10_000;
export const LOAD_TIMEOUT_MS = 120_000;
export class PythonRunner {
  constructor(createWorker?: () => Worker, timeoutMs?: number, loadTimeoutMs?: number);
  status: RunnerStatus;
  subscribe(fn: (status: RunnerStatus, error?: string) => void): () => void; // calls fn immediately with the current status
  run(code: string, tests?: string): Promise<RunResult>; // rejects Error('busy') if a run is in progress; rejects on fatal/load timeout
  stop(): void;   // terminates the worker, resolves the pending run with status 'stopped'
}
export function getSharedRunner(): PythonRunner; // singleton per page
```
Timer semantics: the 10 s timer is armed **only** once the worker is `ready` (immediately if already ready, otherwise on receiving `status: ready`). Timeout → `terminate()`, worker discarded, status `idle`, resolves `{status:'timeout', stdout:'', error:null, tests:[]}`. Fatal → status `failed`, reject. `tests/unit/python-runner.test.ts` uses a fake worker (injected) + `vi.useFakeTimers()`: first run (loading→running→ready), timeout, no timeout during loading (ready after 15 s), fatal, stop, busy, load timeout, new worker after timeout.
`src/lib/python/results.ts`: `testLabel(test: TestResult, lang: Lang): string` (line `it:`/`en:` of the docstring, otherwise first line, otherwise `name`); `summarizeTests(tests): { passed: number; failed: number; total: number; allPassed: boolean }`.

### 3.7 Lab kit (WS-C)

`src/labs/types.ts`:
```ts
export type ScenarioId = 'easy' | 'medium' | 'hard';
export const scenarioIds: readonly ScenarioId[] = ['easy', 'medium', 'hard'];
export type LabMode = 'preview' | 'full';
export interface LabProps { mode: LabMode; lang: Lang; initialScenario?: ScenarioId }
export interface GuidedPromptData<P> { text: LangText; apply: Partial<P>; explanation: LangText }
export interface ScenarioData<P, Q extends GuidedPromptData<P> = GuidedPromptData<P>> { id: ScenarioId; title: LangText; description: LangText; params: P; prompts: Q[] }
```
`src/components/lab-kit/` (all `.tsx` components export default; helpers are pure and tested in `tests/unit/lab-kit/`):

| File | Export |
|---|---|
| `scale.ts` | `type SliderScale = 'linear'\|'log'`; `SLIDER_STEPS = 1000`; `toPosition(value, min, max, scale): number`; `fromPosition(pos, min, max, scale, step?): number` (rounds to `step` or to 3 significant digits); `roundSig(v, digits = 3)` |
| `grid.ts` | `interface Domain { x: [number, number]; y: [number, number] }`; `interface Grid { nx; ny; values: number[] }`; `sampleGrid(f: (x,y)=>number, d: Domain, nx: number, ny = nx): Grid` (cell centers, row-major `j*nx+i`, increasing y); `contourThresholds(values: number[], count: number): number[]` (quantiles of finite values, strictly increasing) |
| `format.ts` | `formatNumber(v, digits = 3): string` (`NaN`, `∞`, `−∞`; scientific notation if \|v\| ≥ 1e4 or < 1e-3, e.g. `12345`→`1.23e4`, `0.0001`→`1.00e-4`; otherwise `toPrecision` without trailing zeros, `0.8`→`0.8`); `formatVec(v: readonly number[], digits = 3)` → `(0.8, 0)` |
| `Slider.tsx` | `{ id; label; value; min; max; scale?; step?; format?: (v)=>string; onChange(v) }` — `<input type="range" min=0 max=SLIDER_STEPS>` + `aria-valuetext` + `<output data-testid="{id}-value">` |
| `StepControls.tsx` | `{ lang; playing; atEnd; step; total; speed: 1\|2\|4; onPlayPause(); onStep(); onReset(); onSpeed(s) }` — text `lab.stepOf` |
| `ScenarioPicker.tsx` | `{ lang; scenarios: {id: ScenarioId; title: LangText}[]; value; onChange(id) }` — `role="tablist"`, tabs `role="tab"` `aria-selected`, label `"<Facile> · <title>"` |
| `GuidedPrompt.tsx` | `{ lang; text: string; explanation: string; applied: boolean; onApply() }` — testid `guided-prompt`, button `lab.tryIt`, after applying shows `lab.whatHappened` + explanation (testid `guided-explanation`) |
| `Readout.tsx` | `{ items: { label: string /* TeX */; value: string; testId?: string }[] }` — `<dl data-testid="lab-readout">`, labels rendered with katex |
| `Legend.tsx` | `{ lang; items: { swatchClass: string; label: string }[]; howToRead: string }` — `lab.legend` + `lab.howToRead` |
| `ContourPlot.tsx` | `{ f; domain: Domain; paths?: { points: readonly (readonly [number, number])[]; className: string; label: string }[]; markers?: { at: readonly [number, number]; kind: 'start'\|'end'\|'min'\|'saddle'; label: string }[]; onPick?(x, y); ariaLabel; levels? = 14; resolution? = 80; testId? }` — SVG viewBox 400×400, d3-contour + viridis fill at 0.35 opacity, clipPath, non-finite points discarded and coordinates clamped to ±1e5 px |
| `Plot2D.tsx` | `{ series: { points: readonly (readonly [number, number])[]; className: string; label: string }[]; xLabel; yLabel; yScale?: 'linear'\|'log'; cursorX?: number; ariaLabel; testId? }` — viewBox 400×220, axes with ticks, filters non-finite (and ≤ 0 on log) |
| `Surface3D.tsx` | `{ f; domain: Domain; path: readonly (readonly [number, number])[]; ariaLabel }` — three.js + OrbitControls (`three/addons/controls/OrbitControls.js`), height normalized between min and the 95th percentile, viridis vertex colors, path color from `--path`; full cleanup on unmount. **Always loaded with `React.lazy`.** |
| `EpochPlayer.tsx` | `{ lang; frame; total; playing; onFrame(i); onPlayPause() }` — play/pause + epoch slider + `lab.epochOf` |
| `precomputed.ts` | `interface PrecomputedFile<T> { lab: string; scenario: ScenarioId; seed: number; version: number; meta: Record<string, unknown>; frames: ({ epoch: number; trainLoss: number; valLoss?: number } & T)[] }`; `precomputedUrl(lab, scenario): string` (= `withBase(\`data/${lab}/${scenario}.json\`)`); `useScenarioData<T>(lab, scenario): { data: PrecomputedFile<T> \| null; error: boolean }` (fetch + cache per URL) |
| `useAnimation.ts` | `usePrefersReducedMotion(): boolean`; `useStepper(total: number, opts: { playing: boolean; speed: number; onEnd(): void }): [step: number, setStep]` (requestAnimationFrame, ~20 steps/s × speed) |

### 3.8 Lab contract and LabMount

Every lab `src/labs/<id>/` contains `Lab.tsx` (`export default function Lab(props: LabProps)`), `strings.ts`, `scenarios.ts`, and when it has nontrivial math `model.ts` + `model.test.ts`. Required DOM:
- root `<div data-testid="lab" data-lab-id="<id>" data-mode="preview|full">`;
- `full`: `ScenarioPicker` (3 tabs), ≥ 1 `Slider`, `Readout` (`data-testid="lab-readout"`), the scenario's `GuidedPrompt`s, `Legend`; changing the first `input[type=range]` must change the text of `lab-readout` (or of the `[data-testid="lab-status"]` element);
- `preview`: at most 1 control, a chart (`svg` or `canvas`), no Legend or prompts.

**Stub** (WS-C creates it for the 11 labs other than gradient-descent; CH-n replaces it):
```tsx
import { t } from '../../i18n';
import type { LabProps } from '../types';
export default function Lab({ mode, lang }: LabProps) {
  return <div data-testid="lab" data-lab-id="<id>" data-mode={mode} className="lab lab-stub"><p>{t(lang, 'lab.comingSoon')}</p></div>;
}
```
`src/components/lesson/LabMount.astro` (WS-D): props `{ id: LabId; mode: LabMode; lang: Lang }`; statically imports all 12 `src/labs/<id>/Lab.tsx` and renders the right one with `client:visible` (one explicit branch per id). `tests/unit/labs-registry.test.ts`: every `labIds` has `src/labs/<id>/Lab.tsx` and is mentioned in `LabMount.astro`.

### 3.9 CSS tokens (WS-D defines them in `global.css`; B/C use them)

`--bg --surface --surface-2 --text --muted --border --accent --accent-contrast --path --start --good --bad --warn --font-body --font-serif --font-mono --radius --gap --content (46rem) --wide (72rem)`. Light theme on `:root`; dark under `:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) }`. The theme is persisted in `localStorage['vt-theme']` (try/catch).

### 3.10 Pages (WS-D)

- `src/layouts/BaseLayout.astro` (`{ lang; title; description? }`): imports `katex/dist/katex.min.css` and all styles (`global.css`, `content.css`, `exercises.css`, `lab.css`); inline anti-flash theme script; skip link; `SiteHeader` (home, notation, language switch with `switchLangPath` + hash preserved on click, theme toggle `data-theme-toggle` with `aria-pressed`); `SiteFooter`.
- `src/lib/site-data.ts`: `getAreas()`, `getPublishedSlugs()`, `getCurriculum()` (all areas, flattened), `getModulesFile(area)`.
- `src/pages/[lang]/index.astro` (home: areas, `planned` → "In arrivo" badge), `[lang]/[area]/index.astro` (only `active` areas; module map; published lessons = link, others = text + "in arrivo"), `[lang]/notation.astro` (table from `src/content/notation.ts`, rendered with katex), `[lang]/[area]/[lesson].astro` (published lessons × languages).
- `src/layouts/LessonLayout.astro` + `src/components/lesson/{LessonHeader,Prerequisites,VideoEmbed,ReadingList,LessonNav,Toc,LabMount}.astro`. Section ids: `preview`, `theory`, `exercises`, `references`, `lab`. `VideoEmbed`: button with the thumbnail `https://i.ytimg.com/vi/<id>/hqdefault.jpg`, `aria-label` = `refs.play`; click → `<iframe src="https://www.youtube-nocookie.com/embed/<id>?start=<s>&autoplay=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen>` (testid `video-embed`, `video-iframe`).
- `src/content/notation.ts` (WS-A): `export const notationRows: { object: LangText; tex: string; example: string }[]` — the 9 rows from spec §9.2.
- `tests/e2e/site.spec.ts`, `tests/e2e/lesson.spec.ts` (**data-driven** over all published lessons: reads the folders in `src/content/*/lessons/`), `tests/e2e/python.spec.ts`. Required lesson checks for each lesson × language: no console errors before clicking videos; sections in the correct vertical order; preview `[data-testid="lab"][data-mode="preview"]` with svg/canvas; full lab: changing the first slider changes `lab-readout`/`lab-status`; first `guided-prompt` → `guided-explanation` visible; a quiz → `quiz-feedback`; `solution` opens; video facade → iframe `youtube-nocookie`; prerequisites: unpublished → text with "in arrivo"; language switch → same lesson.
- `python.spec.ts`: **@slow** — on the pilot: "Show solution" → "Use in editor" → "Check" → "Tutti i test superati!" within 120 s; `while True: pass` → "Tempo scaduto" within 140 s and then `print(1)` works. **Not slow:** CDN blocked with `page.route` → `code.loadFailed` visible.

## 4. Workstream tasks — Phase 1a

### WS-A — Content & i18n
1. **i18n:** write `it.json`/`en.json` verbatim (§3.1), `index.ts`; `tests/unit/i18n.test.ts` (same keys, same placeholders per key, no empty strings, `t` with vars and unknown placeholder, `isLang`, `otherLang`). TDD: test first, then run it.
2. **paths + astro-lang:** `paths.ts`, `astro-lang.ts`; `tests/unit/paths.test.ts` with all the cases in §3.2 (including non-root base).
3. **schemas + config + data:** `schemas.ts`, `content.config.ts`, `areas.yaml`, `modules.yaml` (full table §3.3, IT/EN titles), `registry.ts`, `notation.ts`; `tests/helpers/content-fs.ts` (`contentRoot`, `readYaml(path)`, `listLessonDirs(): { area: string; slug: string; dir: string }[]`); `tests/unit/content-data.test.ts`.
4. **curriculum:** `curriculum.ts` + `tests/unit/curriculum.test.ts` (fixture `ModulesFile`: code ordering including `2.10`, neighbors only among published ones and null at the ends, `findLesson` throws, prerequisites resolved with `published` false).
5. **content-rules + lessons test:** `content-rules.ts` + `tests/unit/content-rules.test.ts` (inline MDX fixtures: OK, missing section, wrong order, missing callout, too few quizzes, PenPaper without Solution, missing group) + `tests/unit/lessons.test.ts` (§3.4; must pass even with 0 lessons: include a baseline test).
- Checkpoint: `npx vitest run tests/unit/i18n.test.ts tests/unit/paths.test.ts tests/unit/content-data.test.ts tests/unit/curriculum.test.ts tests/unit/content-rules.test.ts tests/unit/lessons.test.ts` all green.

### WS-B — Exercises & Python
1. `math-text.ts` + test (plain text escaped, `$x^2$` → contains `katex`, `\$5` → `$5`, unbalanced `$`).
2. `quiz-logic.ts` + test (single correct/incorrect choice, multiple with missed option, `validateQuiz`).
3. Astro/React components §3.5 + `exercises.css` (Quiz, QuizIsland, PenPaper, Hint, Solution, ExerciseGroup, Callout, CodeExercise, CodeRunner). `CodeRunner`: CodeMirror (`EditorView` + `basicSetup` from `codemirror`, `python()`, aria-label `code.editorLabel`), buttons Run/Check/Reset/Show solution/Use in editor/Stop (only while busy), `role="status"` line, result (timeout/stopped/error with line/stdout/tests with ✓/✗ and `testLabel`), `role="alert"` on `code.loadFailed`. Busy = `loading`|`running` of the shared runner.
4. `driver.py` (verbatim §3.6) + `tests/unit/python-driver.test.ts` (stdout, runtime error with line, SyntaxError line 1, tests pass/fail with message, tests not run if the code fails, non-assert error in a test, fresh namespace across two calls in the same process).
5. `types.ts`, `results.ts` + test, `runner.ts` + `tests/unit/python-runner.test.ts` (§3.6 cases), `pyodide.worker.ts`.
- Checkpoint: `npx vitest run tests/unit/math-text.test.ts tests/unit/quiz-logic.test.ts tests/unit/python-driver.test.ts tests/unit/python-runner.test.ts tests/unit/python-results.test.ts` green.

### WS-C — Lab kit & gradient-descent lab
1. Helpers `scale.ts`, `grid.ts`, `format.ts` with tests in `tests/unit/lab-kit/`.
2. Kit components §3.7 + `src/styles/lab.css` (lab layout: `full` = 2 columns ≥ 900px chart|controls, 1 column on mobile; classes `.lk-path`, `.lk-marker-*`, `.lk-badge-{converged,slow,oscillating,diverged}`).
3. `src/labs/types.ts`.
4. **Model** `src/labs/gradient-descent/model.ts` (reference below) + `model.test.ts`.
5. **Scenarios** `scenarios.ts` (data below, **verified by simulation**) + `scenarios.test.ts`: exactly `easy, medium, hard`; ≥ 1 prompt per scenario; for every prompt `run(objectives[merged.objective], merged.start, merged.lr)` has `outcome === expect.outcome` and, if `expect.end`, final point within 1e-3; every base scenario `converged`.
6. **Strings** `strings.ts` and **Lab** `Lab.tsx` (behavior below).
7. **Stubs** for the other 11 lab ids (§3.8).
- Checkpoint: `npx vitest run tests/unit/lab-kit src/labs` green.

**`model.ts` (reference):**
```ts
import type { Domain } from '../../components/lab-kit/grid';
export type Vec2 = readonly [number, number];
export type ObjectiveId = 'bowl' | 'valley' | 'twoWells';
export type Outcome = 'converged' | 'slow' | 'oscillating' | 'diverged';
export interface Landmark { at: Vec2; kind: 'min' | 'saddle' }
export interface Objective { id: ObjectiveId; f(p: Vec2): number; grad(p: Vec2): Vec2; domain: Domain; tex: string; landmarks: Landmark[] }
export const objectives: Record<ObjectiveId, Objective> = {
  bowl:     { id: 'bowl',     f: ([x, y]) => x * x + y * y,           grad: ([x, y]) => [2 * x, 2 * y],             domain: { x: [-2, 2], y: [-2, 2] }, tex: 'x^2 + y^2',        landmarks: [{ at: [0, 0], kind: 'min' }] },
  valley:   { id: 'valley',   f: ([x, y]) => x * x + 10 * y * y,      grad: ([x, y]) => [2 * x, 20 * y],            domain: { x: [-2, 2], y: [-2, 2] }, tex: 'x^2 + 10\\,y^2',   landmarks: [{ at: [0, 0], kind: 'min' }] },
  twoWells: { id: 'twoWells', f: ([x, y]) => (x * x - 1) ** 2 + y * y, grad: ([x, y]) => [4 * x * (x * x - 1), 2 * y], domain: { x: [-2, 2], y: [-2, 2] }, tex: '(x^2 - 1)^2 + y^2', landmarks: [{ at: [-1, 0], kind: 'min' }, { at: [1, 0], kind: 'min' }, { at: [0, 0], kind: 'saddle' }] },
};
export const DEFAULT_RUN = { maxSteps: 500, tolerance: 1e-6, divergenceLimit: 1e6 } as const;
export interface Run { points: Vec2[]; losses: number[]; gradients: Vec2[]; outcome: Outcome }
export function step(obj: Objective, p: Vec2, lr: number): Vec2;   // p − η∇f(p)
export function norm(v: Vec2): number;
/** Loop: if ‖∇f(p)‖ < tol → converged; otherwise step; if loss non-finite or > divergenceLimit → diverged (stop).
 *  After maxSteps: converged if ‖∇f‖ < tol, otherwise isOscillating(points) ? 'oscillating' : 'slow'.
 *  points/losses/gradients always have the same length (gradients[k] = ∇f(points[k])). */
export function run(obj: Objective, start: Vec2, lr: number, options?: Partial<typeof DEFAULT_RUN>): Run;
/** Last 11 points → 10 displacements → 9 consecutive pairs; oscillating if ≥ 8 pairs have a negative dot product. */
export function isOscillating(points: readonly Vec2[], window?: number /* 10 */, minFlips?: number /* 8 */): boolean;
export function stabilityLimit(curvature: number): number; // 2 / curvature
```
Required tests: step bowl `(1,0)`, η=0.1 → `(0.8,0)`, two steps → `(0.64,0)`; analytic gradients = central finite differences (3 points per objective, tolerance 1e-4); the outcomes in the table below; `stabilityLimit(2) = 1`, `stabilityLimit(20) = 0.1`; equal lengths; diverged run has last loss > 1e6 and length ≤ 501; `isOscillating` false on a monotone path.

Verified outcomes (Python simulation of the same algorithm, maxSteps 500):

| Objective | Start | η | Outcome | End / note |
|---|---|---|---|---|
| bowl | (1.6, 1.2) | 0.1 | converged | (0,0), 69 steps |
| bowl | (1.6, 1.2) | 0.01 | slow | distance from the minimum ≈ 8.2e-5 after 500 steps |
| bowl | (1.6, 1.2) | 1.0 | oscillating | (x,y) ↔ (−x,−y) |
| bowl | (1.6, 1.2) | 1.05 | diverged | after 66 steps |
| valley | (1.8, 0.8) | 0.05 | converged | 144 steps |
| valley | (1.8, 0.8) | 0.09 | converged | 77 steps (zig-zag along y) |
| valley | (1.8, 0.8) | 0.1 | oscillating | y ↔ ±0.8 |
| valley | (1.8, 0.8) | 0.11 | diverged | 33 steps |
| twoWells | (0.1, 1.5) | 0.05 | converged | (1, 0) |
| twoWells | (−0.1, 1.5) | 0.05 | converged | (−1, 0) |
| twoWells | (0, 1.5) | 0.05 | converged | (0, 0) = **saddle** |
| twoWells | (0.1, 1.5) | 0.3 | oscillating | 2-cycle x ≈ 0.731 ↔ 1.140 |

**`scenarios.ts` (data):**
```ts
export interface GdParams { objective: ObjectiveId; lr: number; start: Vec2 }
export interface GdPrompt extends GuidedPromptData<GdParams> { expect: { outcome: Outcome; end?: Vec2 } }
export type GdScenario = ScenarioData<GdParams, GdPrompt>;
export const LR_RANGE = { min: 0.001, max: 2 } as const;
```
- **easy** — *La ciotola / The bowl*: `{ objective: 'bowl', lr: 0.1, start: [1.6, 1.2] }`. Description: f(x,y) = x² + y², a single round valley; the gradient always points away from the center, the step goes toward it.
  1. `{lr: 0.01}` → slow. IT: "Abbassa il learning rate a 0.01: quanti passi servono adesso?" — explanation: each step multiplies the distance by 1 − 2η = 0.98; after 500 steps it is still descending: too small an η is safe but very slow.
  2. `{lr: 1.0}` → oscillating. "Porta il learning rate esattamente a 1.0." — factor 1 − 2η = −1: every step sends (x, y) to (−x, −y); it bounces forever.
  3. `{lr: 1.05}` → diverged. "Ora prova 1.05, appena sopra il limite." — factor −1.1: the distance grows by 10% per step; for x² + y² we need η < 2/λ = 2/2 = 1.
- **medium** — *La valle allungata / The elongated valley*: `{ objective: 'valley', lr: 0.05, start: [1.8, 0.8] }`. Description: x² + 10y², 10× steeper along y; one η must work in both directions.
  1. `{lr: 0.09}` → converged. "Aumenta η a 0.09." — along y the factor is 1 − 20η = −0.8: zig-zag between the walls, but each bounce is smaller; along x it descends faster: 77 steps instead of 144.
  2. `{lr: 0.1}` → oscillating. "Prova η = 0.1." — factor along y = −1: y bounces between +0.8 and −0.8 while x reaches 0; the steepest direction sets the limit η < 2/20 = 0.1.
  3. `{lr: 0.11}` → diverged. "E con η = 0.11?" — factor −1.2 along y: it explodes even though x would be fine. This is ill-conditioning: the ratio of curvatures (10) limits the speed.
- **hard** — *Due valli e un passo di montagna / Two valleys and a mountain pass*: `{ objective: 'twoWells', lr: 0.05, start: [0.1, 1.5] }`. Description: (x² − 1)² + y², minima at (±1, 0), saddle at (0, 0); where you end up depends on where you start.
  1. `{start: [-0.1, 1.5]}` → converged, end (−1, 0). "Sposta il punto di partenza a x = −0.1." — moving 0.2 is enough to land in the other valley: gradient descent is local, it only sees the slope under its feet.
  2. `{start: [0, 1.5]}` → converged, end (0, 0). "Parti esattamente da x = 0." — on x = 0 the derivative in x is always 0: the point slides along y only and stops at the saddle. The gradient is zero, but it is not a minimum; any tiny perturbation (or noise, like SGD's) gets it out.
  3. `{start: [0.1, 1.5], lr: 0.3}` → oscillating. "Riparti da x = 0.1 con η = 0.3." — near the minima the curvature along x is f″ = 12x² − 4 = 8, so η < 2/8 = 0.25; with 0.3 the point never settles and keeps jumping between x ≈ 0.73 and x ≈ 1.14.
(EN texts: faithful translations.)

**`Lab.tsx` behavior:**
- State: `scenarioId`, `params: GdParams`, `step` (index into `run.points`), `playing`, `speed`, `view: '2d'|'3d'`, `appliedPrompt: number | null`. `runResult = useMemo(() => run(objectives[params.objective], params.start, params.lr))`.
- Changing scenario → that scenario's params, step 0, paused. "Try it" on a prompt → `params = {...scenario.params, ...prompt.apply}`, step 0, **autoplay** (unless reduced motion → last step). Changing η or the start → step 0.
- `preview`: `ContourPlot` (bowl, easy scenario) + `Slider` η only; on mount autoplay of the path (reduced motion → whole path). No other controls.
- `full`: `ScenarioPicker`; `ContourPlot` with `onPick` (sets the start), path `points.slice(0, step+1)` (`lk-path`), markers start/end/landmarks; toggle 2D/3D (`Surface3D` lazy + `Suspense` with `lab.loading`); `Slider` η (log, `LR_RANGE`), `Slider`s start x and start y (linear, domain, step 0.01) for keyboard access; `StepControls`; `Plot2D` of the loss (log) with `cursorX = step`; `Readout`: `\boldsymbol{\theta}_k`, `\mathcal{L}(\boldsymbol{\theta}_k)`, `\nabla\mathcal{L}`, `\eta\,\nabla\mathcal{L}`, `k`; outcome badge (`data-testid="lab-status"`, visible when step = last); the scenario's `GuidedPrompt`s; `Legend` (path, start, minimum, saddle) + "how to read the chart" text.

## 5. Workstream tasks — Phase 1b

### WS-D — Layouts & pages
1. `global.css` (tokens §3.9 + base: body, link, focus-visible, `.visually-hidden`, reduced motion), `content.css` (prose, tables, katex display overflow-x auto, lesson grid with TOC ≥ 1100px).
2. `BaseLayout`, `SiteHeader`, `SiteFooter`, `site-data.ts`, pages home/area/notation + `tests/e2e/site.spec.ts` (redirect `/` with `locale: 'it-IT'` → `/it/` and `'en-US'` → `/en/`; home cards with "In arrivo" for RL/Frontier; area map with 10 modules and pilot link; language switch; theme toggle; notation with `.katex`).
3. `mdx-components.ts` (`Callout, Quiz, PenPaper, Hint, Solution, ExerciseGroup, CodeExercise`), `LessonLayout` + lesson components + `[lesson].astro` + `LabMount.astro` + `tests/unit/labs-registry.test.ts` + `tests/e2e/lesson.spec.ts` + `tests/e2e/python.spec.ts` (§3.10).
- Checkpoint (WS-D is the only one running builds in Phase 1b, in parallel with WS-E, which writes content only): `npx astro check`, `npx astro build`, `npx playwright test --grep-invert @slow` green. The pilot lesson appears in `src/content/deep-learning/lessons/gradient-descent/` only when WS-E has finished: if it is not there yet, `lesson.spec.ts` must still be complete (data-driven) and will be validated by WS-I; if build errors come from that folder, they are not yours: report them.

### WS-E — Pilot lesson content (gradient-descent)
**Staging:** WS-D is building at the same time. To avoid breaking its build with half-written files, write everything in `drafts/gradient-descent/` (outside `src/`) and only at the end, once complete, copy it in one shot into `src/content/deep-learning/lessons/gradient-descent/` (`cp -r drafts/gradient-descent src/content/deep-learning/lessons/`), then delete `drafts/`. After the copy, run `npx vitest run tests/unit/lessons.test.ts` and fix in place.
Files: `meta.yaml`, `it.theory.mdx`, `it.exercises.mdx`, `en.theory.mdx`, `en.exercises.mdx`, `code/gd.starter.py`, `code/gd.solution.py`, `code/gd.tests.py`.
- `meta.yaml`: `slug: gradient-descent`, `level: base`, `readingMinutes: 25`, `oneLiner` IT/EN, `prerequisites: [derivatives-chain-rule, gradient, loss-functions]`, `knowledge` (IT/EN: functions of two variables; partial derivatives at an intuitive level), `lab: gradient-descent`, **verified** videos: `IHZwWFHWa-w` (3Blue1Brown, "Gradient descent, how neural networks learn | Deep Learning Chapter 2", en), `sDv4f4s2SB8` (StatQuest, "Gradient Descent, Step-by-Step", en) with `why` IT/EN; readings: Goodfellow et al. *Deep Learning* ch. 4.3 (`https://www.deeplearningbook.org/contents/numerical.html`, book), d2l.ai *Gradient Descent* (`https://d2l.ai/chapter_optimization/gd.html`, book), Distill *Why Momentum Really Works* (`https://distill.pub/2017/momentum/`, interactive).
- Theory (spec §10): Intuition (mountain in the fog) → Formalization ($\boldsymbol{\theta}_{t+1} = \boldsymbol{\theta}_t - \eta\nabla\mathcal{L}(\boldsymbol{\theta}_t)$, why the gradient is the direction of steepest ascent) → Derivation (first-order Taylor → $\mathcal{L}(\boldsymbol{\theta} - \eta\nabla\mathcal{L}) \approx \mathcal{L}(\boldsymbol{\theta}) - \eta\|\nabla\mathcal{L}\|^2$; quadratic case $f(x)=\tfrac{\lambda}{2}x^2$ → $x_{t+1} = (1-\eta\lambda)x_t$ → convergence iff $0<\eta<2/\lambda$; extension to $x^2 + 10y^2$ with two curvatures → limit set by the largest) → section "Quando le cose vanno storte / When things go wrong" (zig-zag and condition number, local minima, saddle points, plateaus) → Summary. Callouts: `notation` (θ, η, ∇, 𝓛), `mistake` ("a larger η is not always faster"), `insight` (the gradient is perpendicular to level curves), `deep-dive` (convergence for convex functions with L-Lipschitz gradient: $\eta \le 1/L$ → $f(\boldsymbol{\theta}_t) - f^* \le \frac{\|\boldsymbol{\theta}_0-\boldsymbol{\theta}^*\|^2}{2\eta t}$). Explicit references to the lab ("in the *hard* scenario of the lab…").
- Exercises: 3 quizzes (direction of the gradient; effect of too large an η; why the zig-zag in the elongated valley — multiple choice), 2 pen-and-paper (two steps on $f(x)=x^2$ with η=0.1 from $x_0=1$ → 0.8, 0.64; derive $\eta<2/\lambda$ for $f=\tfrac{\lambda}{2}x^2$), 1 code (`gradient_descent(grad, x0, lr, steps)` → list of `steps + 1` NumPy points).
- `code/gd.starter.py`: signature + docstring + `history = [x.copy()]` + comment "update x moving against the gradient" + `return history`; `gd.solution.py`: complete loop; `gd.tests.py`: `test_length` (6 points for steps=5), `test_first_step` (x1 = 0.8 on grad 2x), `test_converges` (→ (0,0) with atol 1e-6 after 200 steps from (1.6, 1.2) with η=0.1), with IT/EN docstrings.
- Checkpoint: `npx vitest run tests/unit/lessons.test.ts` green; the solution passes the tests with `.venv/Scripts/python` (concatenate solution + tests + call to the `test_*` functions).

## 6. Phase 1c — Integration (WS-I)
`npm run verify` (check + vitest + build + e2e not slow) and `npm run test:e2e:slow`. Fix minimal cross-WS integration bugs, respecting the contracts. Write `README.md` (commands, structure, how to add a lesson/lab). Output: list of fixes and final state of the commands.

## 7. Phase 1d — Check
Independent reviewers (different lenses: spec conformance and template; correctness of math/content; robustness/accessibility/Review Focus) → findings verified by a skeptic → fixes → `npm run verify` again.

## 8. Phase 2 — MVP chapters

One Sonnet agent per chapter, in parallel. Each lesson must satisfy the spec §9.1 checklist and the lab contract §3.8, follow the style of the pilot `gradient-descent` (reference for structure, tone, depth), and use the props in §3.5.

| Agent | Lessons (slug → lab id = slug) | Lab (from the content plan) | Data |
|---|---|---|---|
| CH-1 | 1.1 perceptron · 1.2 activation-functions · 1.3 mlp · 1.4 space-warping | movable decision line + "train one step"; function+derivative with saturation zone; network with forward computation and matrix dimensions; grid that warps layer by layer | 1.4: **precomputed** (training of a small 2-layer tanh network in numpy, 3 datasets: linearly separable / XOR / two spirals) |
| CH-2 | 2.1 loss-functions · 2.3 backpropagation | drag the prediction → MSE/CE loss and gradient; micrograd-style graph with forward/backward step by step | live |
| CH-3 | 3.1 overfitting | model capacity slider → fit + train/val curves | **precomputed** (polynomial / small MLP regression, 3 noise levels/sizes) |
| CH-4 | 4.1 convolution | editable 3×3 kernel sliding over an image, presets edges/blur/sharpen | live |
| CH-6 | 6.1 word-embeddings | 2D word space, neighbors, analogy arithmetic | small precomputed static data set (2D/3D vectors of ~60 words) in `public/data/word-embeddings/` or in `scenarios.ts` |
| CH-7 | 7.1 self-attention · 7.5 sampling | sentence with Q·K, softmax, attention heatmap; next-token histogram with temperature/top-k/top-p | live (small hand-made vectors and logits) |

Common rules for CH agents:
- Do not edit kit components, i18n or shared files: if you need something generic, write it inside your lab folder and report it in the summary.
- Videos: verify each `youtubeId` with `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json"` (must return the expected title). No unverified IDs.
- Precompute: `scripts/precompute/<id>.py` with a fixed seed (numpy only), run with `.venv/Scripts/python scripts/precompute/<id>.py`, writes `public/data/<id>/{easy,medium,hard}.json` (format `PrecomputedFile`, ≤ 500 KB each); `src/labs/<id>/data.schema.ts` (Zod) + test validating the 3 files.
- The guided prompts with a verifiable result must have a test (like `scenarios.test.ts` of the pilot).
- Checkpoint: `npx vitest run src/labs/<id> tests/unit/lessons.test.ts`. No builds (Phase 2 integration does them).

Phase 2b: integration agent (`npm run verify`, the generic e2e test automatically covers all new lessons) → reviewers → fixes → final verification.
