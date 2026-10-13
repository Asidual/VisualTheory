---
tags: [architettura, repository]
---

# Struttura del repository

Radice: `C:\Users\alaudisa\Documents\repo\Personali\Visual Theory`

```
Visual Theory/
├─ astro.config.mjs · package.json · tsconfig.json · vitest.config.ts · playwright.config.ts
├─ README.md                      # comandi, struttura, come aggiungere lezioni e laboratori
├─ docs/
│  ├─ piano-v1-deep-learning.md    # piano dei contenuti v1 (con le risposte D1–D7)
│  └─ superpowers/
│     ├─ specs/2026-10-12-visual-theory-deep-learning-design.md   # specifica approvata
│     └─ plans/2026-10-12-fondazione-mvp.md                      # piano con le interfacce comuni
├─ src/
│  ├─ content.config.ts           # collezioni: areas, modules, lessons, lessonBodies
│  ├─ content/
│  │  ├─ schemas.ts               # schemi Zod (da 'astro/zod')
│  │  ├─ areas.yaml               # deep-learning (attiva), reinforcement-learning, frontier
│  │  ├─ notation.ts              # le convenzioni di notazione
│  │  └─ deep-learning/
│  │     ├─ modules.yaml          # 10 moduli, 52 lezioni (anche quelle non scritte)
│  │     └─ lessons/<slug>/       # meta.yaml, {it,en}.{theory,exercises}.mdx, code/*.py
│  ├─ i18n/                       # it.json, en.json, index.ts → t()
│  ├─ layouts/                    # BaseLayout, LessonLayout
│  ├─ components/
│  │  ├─ site/                    # SiteHeader (logo, IT|EN, tema), LogoMark, SiteFooter (notazione)
│  │  ├─ lesson/                  # LessonHeader, Prerequisites, VideoEmbed, ReadingList, LessonNav, Toc, LabMount
│  │  ├─ content/Callout.astro
│  │  ├─ exercises/               # Quiz(+Island), PenPaper, Hint, Solution, ExerciseGroup, CodeExercise, CodeRunner
│  │  ├─ lab-kit/                 # componenti condivisi dei laboratori
│  │  └─ mdx-components.ts        # componenti disponibili nell'MDX senza import
│  ├─ labs/
│  │  ├─ registry.ts              # labIds (12)
│  │  ├─ types.ts                 # LabProps, ScenarioData, GuidedPromptData
│  │  └─ <id>/                    # Lab.tsx, model.ts, scenarios.ts, strings.ts, test…
│  ├─ lib/                        # paths, curriculum, content-rules, anchors, math-text, site-data, python/
│  ├─ pages/
│  │  ├─ index.astro              # sceglie /it/ o /en/ dalla lingua del browser
│  │  └─ [lang]/                  # index (home), notation, [area]/index (mappa), [area]/[lesson]
│  └─ styles/                     # global.css (token), content.css, exercises.css, lab.css
├─ public/data/<lab>/             # JSON precalcolati
├─ scripts/precompute/            # <lab>.py, run-all.mjs, requirements.txt
├─ tests/
│  ├─ unit/                       # i18n, paths, curriculum, content-rules, lessons, python-*, lab-kit/…
│  ├─ e2e/                        # site, lesson (data-driven), python (@slow), labs/<id>.spec.ts
│  └─ helpers/
├─ .venv/                         # Python con numpy (non versionare)
└─ MachineLearingTheory/          # questa knowledge base Obsidian
```

Collegamenti: [[Modello dei contenuti]] · [[Stack tecnico]] · [[Documenti del repository]]
