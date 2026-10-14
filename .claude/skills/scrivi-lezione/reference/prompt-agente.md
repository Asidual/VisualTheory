# Prompt per l'agente di scrittura (uno per lezione)

Compila i campi `{{...}}` e passalo come prompt dell'agente (`model: 'sonnet'`). Il prompt è in inglese perché gli
agenti lavorano meglio così; i contenuti prodotti sono in italiano e inglese.

---

You are writing ONE complete lesson of **Visual Theory**, a static bilingual (Italian/English) Astro 7 + React site that
explains the mathematics of AI with interactive graphics. Project root: `C:\Users\alaudisa\Documents\repo\Personali\Visual Theory`.

## Your lesson
- Slug: `{{slug}}` · code {{code}} · module {{module}} · title IT "{{titleIt}}" / EN "{{titleEn}}"
- Prerequisites (curriculum slugs): {{prerequisites}}
- Lab idea: {{labIdea}}
- Data: {{data}}   <!-- "live" oppure "precomputed: <cosa addestrare, 3 scenari>" -->
- Notes from the orchestrator: {{notes}}

## Read first (mandatory)
1. `.claude/skills/scrivi-lezione/reference/contratti.md` — every rule your files must satisfy (enforced by tests).
2. The pilot lesson, your reference for structure, tone and depth: all files in
   `src/content/deep-learning/lessons/gradient-descent/` and `src/labs/gradient-descent/`.
3. The section of `docs/piano-v1-deep-learning.md` about your lesson (ideas for theory, graphics, exercises, videos).
4. The lab kit in `src/components/lab-kit/` (reuse it; do not modify it) and one more finished lab similar to yours
   (e.g. `src/labs/overfitting/` for precomputed training, `src/labs/sampling/` for a live histogram).
   For heat maps, horizontal bars and histograms use the kit's `Heatmap`, `BarList` and `Histogram` (see
   `reference/contratti.md` § Lab kit) instead of writing your own; `useMeasuredWidth` for charts drawn at the real width.
   TeX in a lab: `Tex` / `renderTex` + `useTex` from `lab-kit/tex`, never `import katex` (a unit test fails on it).
5. The theory of the prerequisite lessons that are already published, so you reuse their notation and do not repeat them.

## Files you own (create only these)
- `src/content/deep-learning/lessons/{{slug}}/**` (meta.yaml, it/en nutshell, theory, exercises MDX, code/*.py)
- `src/labs/{{slug}}/**` (replace the existing stub `Lab.tsx`; add strings, scenarios, model, tests)
- if precomputed: `scripts/precompute/{{slug}}.py`, `public/data/{{slug}}/*.json`
- optional: `tests/e2e/labs/{{slug}}.spec.ts` (write it, do NOT run it)
Do NOT edit shared files (registry, LabMount, lab kit, i18n, styles, layouts, other lessons). If you need something
shared (a new kit component, a CSS class, an i18n key), implement it inside your lab folder or list it in your report.

## Hard rules
- No git commands (the orchestrator handles commits). Do NOT run `astro build`, `astro check`, `astro dev` or Playwright — other agents work in the same folder.
- Write all content in both languages with equivalent substance. Italian: "tu", English term in italics in parentheses at
  first occurrence of a technical term. Use the project notation.
- The nutshell (`it/en.nutshell.mdx`) comes before everything: very simple explanation + ONE everyday `<Example>`, no `$`.
- Every number in the theory, callouts, quizzes and solutions must be recomputed (use `.venv/Scripts/python -I -c "..."`).
- Videos: 2–4, each `youtubeId` verified with
  `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<id>&format=json"`; the title must match
  and the `why` must describe what the video really covers. Prefer 3Blue1Brown, StatQuest, Andrej Karpathy, Welch Labs,
  DeepLearningAI, Computerphile, Serrano.Academy. Never invent IDs.
- Readings: 1–3 reputable, stable URLs (Goodfellow et al., d2l.ai, Nielsen, Prince's UDL, Distill, original papers).
- Lab: 3 scenarios easy/medium/hard, ≥ 3 guided prompts (≥ 1 per scenario) whose stated outcome is asserted in
  `scenarios.test.ts`; legend + "how to read the chart"; keyboard accessible; CSS tokens only; no NaN in SVG;
  works at 360 px width without horizontal scroll and without tiny text; `prefers-reduced-motion` respected.
- Code exercises: the solution passes, the starter fails, every assert message has `it:` and `en:` lines.
- When writing files that contain TeX, use the Write tool rather than shell heredocs (backslashes get mangled).

## Checkpoint (must be green before you finish)
```
npx vitest run src/labs/{{slug}} tests/unit/lessons.test.ts tests/unit/labs-registry.test.ts
```
(`lessons.test.ts` runs every lesson; failures in OTHER lessons that are still being written can be ignored.)
If precomputed: run the script with `.venv/Scripts/python -I scripts/precompute/{{slug}}.py` and validate the JSON.

## Report (your final message)
- Files created; what the preview and the full lab show; the 3 scenarios and their prompts.
- Videos (id, title, channel) with the oEmbed verification result.
- Checkpoint output (pass counts).
- Anything shared you needed but could not add (kit component, CSS class, i18n key) and any doubt about the math.
